// AS-2c: the default template of an assessment's client copy (en-CA), until PF-19c's firm template store lands (BACKLOG
// row AS-2c: "a fixed template file until then"). One paragraph per line, docxtemplater placeholders (FO-5's
// renderer: paragraph loops on). The wording is Sample and Unconfirmed: no counsel; the disclaimer is the run's own,
// stamped from the release (AG-3-32: never dismissible, never separate from the result), not written here.
import type { EligibilityOutcome } from "../../../../ports/eligibility.port.ts";
import PizZip from "pizzip";
import { PDF, PDF_TIMEOUT_MS, refuseBeforeSending, plainBytes, type DocumentPdfPort, type PdfResult, type RenderedDocument } from "../../../../ports/render.ts";
import { buildDocx, DocxRender } from "../retainers/docx.ts";

export const CLIENT_COPY_TEMPLATE = "assessment.client_copy";

/** The outcome in plain words (BR-11: plain language, no engine label). Sample wording. */
export const outcomeWords = (o: EligibilityOutcome): string => ({
  LIKELY_ELIGIBLE: "Likely eligible",
  POSSIBLY_ELIGIBLE: "Possibly eligible: some answers need a closer look",
  NOT_ELIGIBLE: "Not eligible",
} as const)[o];

export const CLIENT_COPY_LINES: readonly string[] = [
  "# Your assessment: {program}",
  "Prepared by {firm} for {client}.",
  "Outcome: {outcome}",
  "{#overridden}",
  "This outcome is your consultant's assessment.",
  "{/overridden}",
  "{#has_note}",
  "Consultant's note: {note}",
  "{/has_note}",
  "# The rules this outcome rests on",
  "{#factors}",
  "- {words}: {state}. {source}",
  "{/factors}",
  "{more_factors}",
  "{#has_needed}",
  "# Answers still needed",
  "{/has_needed}",
  "{#needed}",
  "- {words}",
  "{/needed}",
  "# Important",
  "{disclaimer}",
  "# About this copy",
  "Rules: {release}. Rules as of: {rules_as_of}.",
  "Assessed on {run_on}. Reviewed by {reviewed}. Copy made on {shared_on}.",
];

/** The template's .docx (built once per process). */
let frame: Uint8Array | null = null;
export const clientCopyFrame = (): Uint8Array => (frame ??= buildDocx([...CLIENT_COPY_LINES]));

/** The DocumentRenderPort adapter the app binds: FO-5's DocxRender resolving this one template key. */
export const clientCopyRender = () => new DocxRender(async (k) => (k === CLIENT_COPY_TEMPLATE ? clientCopyFrame() : null));
export type { RenderedDocument };

/** The Word file's paragraphs as plain text (the client copy's own frame: one run per paragraph). */
export function docxParagraphs(docx: Uint8Array): string[] {
  const xml = new PizZip(docx).file("word/document.xml")?.asText() ?? "";
  const ent = (t: string) => t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&apos;/g, "'").replace(/&amp;/g, "&");
  return xml.split("</w:p>").map((p) => ent([...p.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map((m) => m[1]).join(""))).filter((l) => l.trim());
}

/** Lines of at most `width` characters, broken at spaces (a longer word is cut). */
export function wrap(line: string, width = 92): string[] {
  const out: string[] = []; let cur = "";
  for (const w of line.split(/\s+/).filter(Boolean)) {
    for (let word = w; word.length; ) {
      const room = cur ? width - cur.length - 1 : width;
      if (word.length <= room) { cur = cur ? `${cur} ${word}` : word; word = ""; }
      else if (!cur) { out.push(word.slice(0, width)); word = word.slice(width); }
      else { out.push(cur); cur = ""; }
    }
  }
  if (cur) out.push(cur);
  return out;
}

/** WinAnsiEncoding (PDF 1.7 Annex D) beyond Latin-1's own codes: the typographic marks a name or an official page uses. */
const WIN_ANSI: Record<string, number> = { "€": 0x80, "‚": 0x82, "ƒ": 0x83, "„": 0x84, "…": 0x85, "†": 0x86, "‡": 0x87, "ˆ": 0x88, "‰": 0x89, "Š": 0x8a, "‹": 0x8b, "Œ": 0x8c, "Ž": 0x8e,
  "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97, "˜": 0x98, "™": 0x99, "š": 0x9a, "›": 0x9b, "œ": 0x9c, "ž": 0x9e, "Ÿ": 0x9f };
const FROM_WIN_ANSI = new Map(Object.entries(WIN_ANSI).map(([c, n]) => [n, c]));
const codeOf = (ch: string): number | null => { const c = ch.codePointAt(0)!; return (c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff) ? c : WIN_ANSI[ch] ?? null; };
/** The text as the copy prints it: a character Helvetica's WinAnsi set lacks is printed "?" (review N3: accented names,
 *  "·" and "–" print as themselves). */
export const asPrinted = (s: string): string => [...s].map((ch) => (codeOf(ch) === null ? "?" : ch)).join("");
/** A PDF string literal body: printable ASCII as itself (\\, ( and ) escaped), any other WinAnsi code as an octal escape,
 *  so the file stays ASCII and every byte offset is its character offset. "/" is written \\057 (AG17-OFFER, break m3 on
 *  #6780): printed text never reads as a PDF name such as /XFA or /Encrypt in the file's bytes. */
const literal = (s: string) => [...s].map((ch) => { const c = codeOf(ch); if (c === null) return "?"; if (c > 0x7e || ch === "/") return `\\${c.toString(8).padStart(3, "0")}`; return /[\\()]/.test(ch) ? `\\${ch}` : ch; }).join("");

/** A PDF of these lines, 44 to a page (Helvetica 11, WinAnsiEncoding), every offset exact. */
export function textPdf(lines: string[]): Uint8Array {
  const pages: string[][] = [];
  for (let i = 0; i < Math.max(lines.length, 1); i += 44) pages.push(lines.slice(i, i + 44));
  const objs: string[] = ["<< /Type /Catalog /Pages 2 0 R >>", "", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"];
  const kids: string[] = [];
  for (const pg of pages) {
    const text = `BT /F1 11 Tf 56 760 Td 16 TL ${pg.map((l) => `(${literal(l)}) '`).join(" ")} ET`;
    objs.push(`<< /Length ${text.length} >>\nstream\n${text}\nendstream`);
    const content = objs.length;
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${content} 0 R >>`);
    kids.push(`${objs.length} 0 R`);
  }
  objs[1] = `<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${pages.length} >>`;
  let out = "%PDF-1.4\n";
  const at: number[] = [];
  objs.forEach((o, i) => { at.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${at.map((n) => `${String(n).padStart(10, "0")} 00000 n \n`).join("")}`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(out);
}

/** The text a textPdf prints, in order, decoded back from WinAnsi (the checks read a copy back with it). */
export const textPdfLines = (pdf: Uint8Array): string[] => [...new TextDecoder().decode(pdf).matchAll(/\(((?:[^()\\]|\\.)*)\) '/g)]
  .map((m) => m[1].replace(/\\([0-7]{3}|.)/g, (_x, e: string) => { if (e.length === 1) return e; const n = parseInt(e, 8); return FROM_WIN_ANSI.get(n) ?? String.fromCharCode(n); }));

/** The demo's and CI's Word to PDF for the client copy: the copy's paragraphs as a plain text PDF (the PF-Fp fake prints
 *  only a fingerprint, so a person walking the demo could not read the copy). The real converter replaces it in FO-5p part 2
 *  (features/front-office-assessment-share.ts). Never throws, as the port asks. */
export const UNPRINTABLE = "the text has characters this PDF cannot print";
export function docxTextPdf(opts: { timeoutMs?: number; delayMs?: number; refuseUnprintable?: boolean } = {}): DocumentPdfPort & { readonly calls: number } {
  // The port's time limit, as every adapter keeps it (DocumentPdfPort's contract, PF-Fp); delayMs is the contract's slow
  // converter only. `calls` counts the files that passed the checks and reached the conversion (the contract's sent()).
  let calls = 0;
  const limit = opts.timeoutMs ?? PDF_TIMEOUT_MS;
  return {
    async toPdf(input) {
      const docx = plainBytes(input) as Uint8Array, refused = refuseBeforeSending(docx);
      if (refused) return refused;
      calls++;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const late = new Promise<PdfResult>((res) => { timer = setTimeout(() => res({ pdf: null, failure: "TIMEOUT", detail: `no answer within ${limit} ms` }), limit); });
      const convert = (async (): Promise<PdfResult> => {
        if (opts.delayMs) await new Promise((r) => setTimeout(r, opts.delayMs));
        try {
          const lines = docxParagraphs(docx).flatMap((l) => wrap(l));
          // AG17-OFFER (break m4 on #6780): a document that is signed must print what the Word file says; a character this
          // font lacks (it would print "?") is no PDF, said so, rather than a different text. Checked on the lines as printed
          // (after wrap), so a tab or a line ending the PDF never prints is no refusal (review I6, round 2).
          if (opts.refuseUnprintable && lines.some((l) => asPrinted(l) !== l)) return { pdf: null, failure: "FAILED", detail: UNPRINTABLE };
          return { pdf: { bytes: textPdf(lines), contentType: PDF }, failure: null };
        }
        catch (e) { return { pdf: null, failure: "FAILED", detail: String(e).slice(0, 200) }; }
      })();
      try { return await Promise.race([convert, late]); } finally { clearTimeout(timer); }
    },
    get calls() { return calls; },
  };
}
