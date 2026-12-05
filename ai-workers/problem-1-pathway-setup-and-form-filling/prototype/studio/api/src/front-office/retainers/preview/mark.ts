// FO-5p (AG-12-89; BACKLOG row FO-5p): the "Preview — not sent" mark on every page of a rendered retainer or consultation
// agreement. A .docx has no pages of its own: Word and LibreOffice draw a section's header on each of its pages, so the
// mark goes into the headers. Every header part the document already names gets the mark appended (the firm's own header
// stays); a section that would have no header of a kind it shows (default; first page with `titlePg`; even pages with the
// document's `evenAndOddHeaders`) and inherits none from an earlier section gets our header, which holds only the mark.
// The mark is a plain bold line at the top and a diagonal watermark shape (VML `textpath`, the form Word writes for its
// own watermarks). Tracked page-setup changes are dropped from the preview first (see markPreview). It runs on bytes our own render produced (already through the size caps and the allowlist), never on
// an upload. A header that is not a `w:hdr` part is refused (`Unmarkable`), never sent unmarked.
import PizZip from "pizzip";

export const MARK = "Preview — not sent";
export class Unmarkable extends Error { constructor(why: string) { super(`The preview could not be marked (${why}).`); this.name = "Unmarkable"; } }

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const NS = { v: "urn:schemas-microsoft-com:vml", o: "urn:schemas-microsoft-com:office:office", r: R } as const;
const HEADER_TYPE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/header";
const HEADER_CT = "application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml";
const OUR_RID = "rIdXrPreviewMark";

/** The mark as one paragraph: the plain line, then the diagonal watermark anchored behind the text. */
function markParagraph(n: number): string {
  return `<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:b/><w:color w:val="C00000"/></w:rPr><w:t xml:space="preserve">${MARK}</w:t></w:r>`
    + `<w:r><w:pict><v:shapetype id="_x0000_t136" coordsize="21600,21600" o:spt="136" adj="10800" path="m@7,l@8,m@5,21600l@6,21600e"><v:path textpathok="t" o:connecttype="custom"/><v:textpath on="t" fitshape="t"/></v:shapetype>`
    + `<v:shape id="XrPreviewMark${n}" o:spid="_x0000_s${2049 + n}" type="#_x0000_t136" style="position:absolute;margin-left:0;margin-top:0;width:468pt;height:117pt;rotation:315;z-index:-251657216;mso-position-horizontal:center;mso-position-horizontal-relative:margin;mso-position-vertical:center;mso-position-vertical-relative:margin" o:allowincell="f" fillcolor="silver" stroked="f">`
    + `<v:fill opacity=".5"/><v:textpath style="font-family:&quot;Calibri&quot;;font-size:1pt" string="${MARK}"/></v:shape></w:pict></w:r></w:p>`;
}

/** Adds the namespace declarations a root element lacks (prefix → uri). */
function declare(xml: string, root: RegExp, prefixes: (keyof typeof NS)[]): string {
  const m = root.exec(xml);
  if (!m) return xml;
  const tag = m[0], add = prefixes.filter((p) => !new RegExp(`\\sxmlns:${p}=`).test(tag)).map((p) => ` xmlns:${p}="${NS[p]}"`).join("");
  return add ? xml.slice(0, m.index) + tag.replace(/\s*(\/?)>$/, `${add}$1>`) + xml.slice(m.index + tag.length) : xml;
}

const attr = (tag: string, name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];

/** The rendered .docx with the mark on every page. Throws Unmarkable. */
export function markPreview(bytes: Uint8Array): Uint8Array {
  const zip = new PizZip(bytes);
  const raw = zip.file("word/document.xml")?.asText();
  if (!raw) throw new Unmarkable("no word/document.xml");
  // Review round 1, Important 1: a tracked page-setup change (`w:sectPrChange`) holds the section's OLD `w:sectPr`, whose
  // close would end the section's match early and lend it the old header references. The preview drops that history
  // (a preview is never sent), so only the live section is read and marked.
  const docXml = raw.replace(/<w:sectPrChange\b[^>]*?(?:\/>|>[^]*?<\/w:sectPrChange>)/g, "");
  if (/<w:sectPrChange\b/.test(docXml)) throw new Unmarkable("a tracked page-setup change could not be read");
  const relsName = "word/_rels/document.xml.rels";
  let rels = zip.file(relsName)?.asText() ?? `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>`;
  const targets = new Map([...rels.matchAll(/<Relationship\b[^>]*>/g)].map((m) => [attr(m[0], "Id") ?? "", m[0]]));
  const evenOdd = /<w:evenAndOddHeaders(?:\s+w:val="(?:1|true|on)")?\s*\/>/.test(zip.file("word/settings.xml")?.asText() ?? "");

  // Each header part the document names: the mark appended once.
  let n = 0;
  const marked = new Set<string>();
  for (const ref of docXml.matchAll(/<w:headerReference\b[^>]*>/g)) {
    const rel = targets.get(attr(ref[0], "r:id") ?? "");
    const target = rel && attr(rel, "Target");
    if (!target || /TargetMode="External"/.test(rel)) throw new Unmarkable("a header the document names is not in the package");
    const part = target.startsWith("/") ? target.slice(1) : `word/${target}`.replace(/\/\.\//g, "/");
    if (marked.has(part)) continue;
    const xml = zip.file(part)?.asText();
    if (!xml || !/<w:hdr\b[^>]*>/.test(xml) || !xml.includes(`"${W}"`) || !/<\/w:hdr>\s*$/.test(xml)) throw new Unmarkable(`header ${part.slice(0, 60)} is not a plain header`);
    zip.file(part, declare(xml, /<w:hdr\b[^>]*>/, ["v", "o"]).replace(/<\/w:hdr>\s*$/, `${markParagraph(++n)}</w:hdr>`));
    marked.add(part);
  }

  // Each section in order: a kind of header it shows that neither it nor an earlier section defines gets ours.
  const defined = new Set<string>();
  let usesOurs = false;
  const doc = docXml.replace(/<w:sectPr\b([^>]*?)(\/>|>([^]*?)<\/w:sectPr>)/g, (whole, attrs: string, _end: string, inner: string | undefined) => {
    const body = inner ?? "";
    const has = new Set([...body.matchAll(/<w:headerReference\b[^>]*>/g)].map((m) => attr(m[0], "w:type") ?? "default"));
    const shows = ["default", ...(/<w:titlePg(?:\s+w:val="(?:1|true|on)")?\s*\/>/.test(body) ? ["first"] : []), ...(evenOdd ? ["even"] : [])];
    const add = shows.filter((t) => !has.has(t) && !defined.has(t));
    for (const t of [...has, ...add]) defined.add(t);
    if (!add.length) return whole;
    usesOurs = true;
    return `<w:sectPr${attrs}>${add.map((t) => `<w:headerReference w:type="${t}" r:id="${OUR_RID}"/>`).join("")}${body}</w:sectPr>`;
  });
  if (!/<w:sectPr\b/.test(docXml)) throw new Unmarkable("the document has no section");

  if (usesOurs) {
    let k = 90; while (zip.file(`word/header${k}.xml`)) k++;
    const part = `header${k}.xml`;
    zip.file(`word/${part}`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr xmlns:w="${W}" xmlns:r="${R}" xmlns:v="${NS.v}" xmlns:o="${NS.o}">${markParagraph(n + 1)}</w:hdr>`);
    rels = rels.replace(/<\/Relationships>\s*$/, `<Relationship Id="${OUR_RID}" Type="${HEADER_TYPE}" Target="${part}"/></Relationships>`);
    zip.file(relsName, rels);
    const types = zip.file("[Content_Types].xml")?.asText() ?? "";
    zip.file("[Content_Types].xml", types.replace(/<\/Types>\s*$/, `<Override PartName="/word/${part}" ContentType="${HEADER_CT}"/></Types>`));
    zip.file("word/document.xml", declare(doc, /<w:document\b[^>]*>/, ["r"]));
  } else if (docXml !== raw) zip.file("word/document.xml", docXml);
  return new Uint8Array(zip.generate({ type: "uint8array", compression: "DEFLATE" }));
}
