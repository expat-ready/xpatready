// SE-1 (founder A629 "impressing"; design/sample-estate-2026-12.md §3): every Sample document the golden copy shows has
// visible content: a title naming the document kind, Sample fields laid out like the real thing and a large diagonal
// watermark "SAMPLE — NOT A REAL DOCUMENT". Each line has a pass and a fail twin:
//   part 1 (no server): each kind's specimen has the watermark and its title as page text, and the old blank page
//   (IR-2d's, words only in a comment) is named FAIL by the same reader; no name field matches a residue pattern and a
//   residue-like name is caught; no file holds a 9-digit number and one that does is caught; each specimen passes the case
//   upload door's PDF check (CS-D1t checkedCaseFile) and a damaged one is refused.
//   part 2 (with a port): tools/demo-golden.sh on that fresh isolated copy, then every received file of the family case,
//   read through the case API as the case officer, has page 1 text with the watermark and its kind's title (the one
//   exception, QA-1080's statement whose saved AI read fixes its bytes, has its own synthetic words as page text).
// Text read with pdfjs-dist@6.5.438 (already pinned). Never the demo (:4400). No model call (US$0).
//   npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_se1_specimens.ts            # part 1 only
//   zsh studio/tools/isolated.sh rt_se1 4481 start && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_se1_specimens.ts 4481
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { checkedCaseFile } from "../api/src/case-checklist.ts";
import { specimen, storySample } from "../api/src/finished-story.ts";

const STUDIO = join(import.meta.dirname, ".."), PORT = process.argv[2] ? Number(process.argv[2]) : null;
if (PORT === 4400) { console.log("refused: this check runs demo-golden.sh, which resets the copy; run it on an isolated copy, never the demo (:4400)"); process.exit(2); }
let pass = 0, fail = 0;
const ok = (name: string, c: boolean, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };
const s = storySample(), sp = s.specimens;
const residue = (JSON.parse(readFileSync(join(STUDIO, "samples", "demo-residue-names.json"), "utf8")) as { patterns: string[] }).patterns.map((p) => new RegExp(p, "i"));
const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
const FONTS = join(STUDIO, "node_modules", "pdfjs-dist", "standard_fonts") + "/";

/** Page 1's text as PDF.js reads it (the preview's reader), one space between items; "" for a page with none. */
async function pageText(bytes: Uint8Array): Promise<string> {
  const task = pdfjs.getDocument({ data: new Uint8Array(bytes), standardFontDataUrl: FONTS, disableFontFace: true, verbosity: 0 }), doc = await task.promise;
  try { const tc = await (await doc.getPage(1)).getTextContent(); return tc.items.map((i) => ("str" in i ? i.str : "")).join(" ").replace(/\s+/g, " ").trim(); }
  finally { await task.destroy(); }
}
const kindOf = (t: string) => [...sp.kinds, sp.other].find((k) => k.match.some((m) => t.toLowerCase().includes(m.toLowerCase()))) ?? sp.other;
/** The row's page rule: the watermark words and the kind's title on page 1 (the title read as the page's first line). */
const shows = (text: string, title: string) => text.includes(sp.watermark) && title.length > 0 && text.includes(title);
const nineDigits = (t: string) => /(?<!\d)\d{9}(?!\d)/.test(t);
const residueHit = (v: string) => residue.some((r) => r.test(v));
// IR-2d's blank page (words only in a comment), byte for byte the specimen before SE-1: the mutation's twin.
const blank = (text: string) => {
  const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>"];
  let out = `%PDF-1.4\n% ${text}\n`; const offs: number[] = [];
  objs.forEach((o, i) => { offs.push(Buffer.byteLength(out, "latin1")); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = Buffer.byteLength(out, "latin1");
  out += `xref\n0 4\n0000000000 65535 f \n${offs.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
};

// ---- Part 1: the specimens themselves, by kind, as the story writes their words ----
const person = "Kiran Raman";
const made: { kind: string; title: string; text: string; bytes: Buffer }[] = [
  { kind: "passport", title: "Passport: information page", text: `${s.passport.words}: ${person}` },
  { kind: "fee_receipt", title: "IRCC payment: Transaction Approved", text: s.fee_receipt_page.words },
  { kind: "fee_receipt", title: "IRCC payment: Transaction Approved", text: `${s.fee_receipt_page.words}: ${person}` },
  { kind: "signed_scan", title: "Signed form (scan)", text: `${s.signed_scan_words}: IMM 5476` },
  { kind: "bank_statement", title: "Bank statement (proof of financial support)", text: `${s.documents.words}: Proof of financial support, ${person}` },
  { kind: "purpose_letter", title: "Letter: purpose of travel", text: `${s.documents.words}: Purpose of travel, ${person}` },
  { kind: "employment_letter", title: "Employment letter (Sample stand-in)", text: `${s.documents.words}: Employment letter, ${person}` },
  { kind: "marriage_certificate", title: "Marriage certificate", text: `${s.documents.words}: Marriage certificate, ${person}` },
  { kind: "other", title: "Travel history", text: `${s.documents.words}: Travel history, ${person}` },
].map((x) => ({ ...x, bytes: specimen(x.text) }));
const kinds = new Set(made.map((m) => m.kind));
ok("SE1-1 pass: every kind in samples/finished-story.json is made here", [...sp.kinds.map((k) => k.key), sp.other.key].every((k) => kinds.has(k)), [...kinds]);
for (const m of made) {
  const t = await pageText(m.bytes);
  ok(`SE1-2 pass: the ${m.kind} specimen shows the watermark and its title "${m.title}" on page 1`, shows(t, m.title), t.slice(0, 200));
  const kind = sp.kinds.find((k) => k.key === m.kind) ?? sp.other, nameField = kind.fields.find((f) => f.name_field);
  if (nameField && m.text.endsWith(person)) ok(`SE1-3 pass: the ${m.kind} specimen's name field "${nameField.label}" holds the person's name`, t.includes(`${nameField.label} ${person}`), t.slice(0, 300));
  ok(`SE1-4 pass: no 9-digit number on the ${m.kind} specimen`, !nineDigits(t) && !nineDigits(m.bytes.toString("latin1")));
  const door = await checkedCaseFile({ buffer: m.bytes, originalname: `${m.kind}-sample.pdf`, mimetype: "application/pdf" } as Parameters<typeof checkedCaseFile>[0]).then(() => "stored", (e: Error) => e.message);
  ok(`SE1-5 pass: the ${m.kind} specimen passes the case upload door's PDF check`, door === "stored", door);
}
const old = await pageText(blank(made[0].text));
ok("SE1-6 fail twin: IR-2d's blank page (words in a comment only) has no page text, so its title and watermark line FAIL", old === "" && !shows(old, made[0].title), old);
ok("SE1-7 fail twin: a page without the watermark FAILs the rule", !shows("Passport: information page Name Kiran Raman", "Passport: information page"));
// No name field holds a residue word; the twin: a residue-like value is caught by the same test.
const nameValues = [...sp.kinds, sp.other].flatMap((k) => k.fields.filter((f) => f.name_field).map((f) => f.value));
ok("SE1-8 pass: every name field is the person's name only ({name}), never a word of its own", nameValues.length > 0 && nameValues.every((v) => v === "{name}"), nameValues);
ok("SE1-9 pass: the person name these specimens carry matches no residue pattern (part 2 reads each real person)", !residueHit(person), person);
ok("SE1-10 fail twin: a name field holding \"Sample Client\" or \"Client A\" is caught by the residue patterns", residueHit("Sample Client") && residueHit("Client A"));
ok("SE1-11 fail twin: a 9-digit passport-like number is caught", nineDigits("Passport number 123456789") && !nineDigits("SAMPLE-P-0001"));
const damaged = Buffer.from(made[0].bytes.toString("latin1").replace(/startxref[\s\S]*$/, "").replace(/\/Root 1 0 R/, "").slice(0, 200), "latin1");
const refused = await checkedCaseFile({ buffer: damaged, originalname: "broken.pdf", mimetype: "application/pdf" } as Parameters<typeof checkedCaseFile>[0]).then(() => "stored", (e: Error) => e.message);
ok("SE1-12 fail twin: a damaged PDF is refused at the same door", refused !== "stored", refused);

// ---- Part 2: the golden copy's family case, read through the case API ----
if (PORT !== null) {
  const golden = spawnSync("bash", [join(STUDIO, "tools", "demo-golden.sh"), String(PORT)], { encoding: "utf8", timeout: 1_200_000 });
  ok("SE1-20 pass: tools/demo-golden.sh passes on this copy", golden.status === 0, (golden.stdout + golden.stderr).trim().split("\n").slice(-3).join(" | "));
  const call = async (path: string, actor = "user-O") => fetch(`http://localhost:${PORT}/api${path}`, { headers: { "x-actor": actor } });
  const status = await (await call("/demo/status", "user-A")).json() as { story?: { cases?: { family?: string } } };
  const caseId = status.story?.cases?.family ?? null;
  ok("SE1-21 pass: the story names its family case", !!caseId, status.story?.cases);
  const cl = caseId ? await (await call(`/runtime/cases/${caseId}/checklist`)).json() as { people: { label: string; lines: { label?: string; document_type: string; state: string; documents: { id: string; file_name?: string; fileName?: string }[] }[] }[] } : { people: [] };
  const files = cl.people.flatMap((p) => p.lines.filter((l) => l.state === "received").flatMap((l) => l.documents.map((d) => ({ person: p.label, line: l, doc: d }))));
  ok(`SE1-22 pass: the family case has received files to read (${files.length})`, files.length >= 5, files.length);
  let blankOnes = 0;
  for (const f of files) {
    const res = await call(`/runtime/documents/${f.doc.id}/file`);
    const bytes = new Uint8Array(await res.arrayBuffer()), name = f.doc.file_name ?? f.doc.fileName ?? f.doc.id;
    const t = res.ok ? await pageText(bytes).catch((e: Error) => `unreadable: ${e.message}`) : `HTTP ${res.status}`;
    if (name === s.saved_read.file_name) { ok(`SE1-23 pass: ${f.person}'s ${name} (QA-1080's fixed statement) shows its synthetic words as page text`, /SYNTHETIC SPECIMEN/.test(t), t.slice(0, 160)); continue; }
    const what = f.line.label ?? f.line.document_type;
    const kind = name === s.fee_receipt_page.file_name || f.line.document_type === s.documents.fee_receipt_type ? sp.kinds.find((k) => k.key === "fee_receipt")!
      : f.line.document_type === s.passport.document_type ? sp.kinds.find((k) => k.key === "passport")! : kindOf(what);
    const title = kind.title.replace(/\{what\}/g, what);
    if (!t) blankOnes++;
    ok(`SE1-24 pass: ${f.person}'s ${what} (${name}) shows the watermark and "${title}" on page 1`, shows(t, title), t ? t.slice(0, 200) : "no page text");
    ok(`SE1-25 pass: ${f.person}'s ${what} holds no 9-digit number`, !nineDigits(t));
    const holder = kind.fields.find((x) => x.name_field);
    if (holder) ok(`SE1-26 pass: ${f.person}'s ${what}: the "${holder.label}" field matches no residue pattern`, !residueHit(f.person) && t.includes(`${holder.label} ${f.person}`), f.person);
  }
  ok("SE1-27 pass: no received file of the family case is a blank page", blankOnes === 0, blankOnes);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
