// XFA-ENGINE-SURVEY harness only (not app code). pdf.js XFA mode: type Sample values into blank IMM 5257, save, re-open.
// node pdfjs-roundtrip.mjs <pdfjs-dist dir> <imm5257e.pdf> <out.pdf>   exit 0 when the saved copy re-opens with the values
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const [pdfjsDir, src, outPdf] = process.argv.slice(2);
const pdfjs = await import(pathToFileURL(path.join(pdfjsDir, 'legacy/build/pdf.mjs')).href);
const SAMPLE = { FamilyName: 'SAMPLE', GivenName: 'TESTER', UCIClientID: '0000000000' }; // made-up, never submit
async function fields(doc) { const m = {};
  const w = n => { if (!n || typeof n !== 'object') return;
    if (['input', 'textarea', 'select'].includes(n.name) && n.attributes?.dataId) m[n.attributes.dataId.replace(/\d+$/, '')] ??= { ...n.attributes, value: n.attributes.value ?? n.attributes.textContent ?? null };
    (n.children || []).forEach(w); };
  for (let i = 1; i <= doc.numPages; i++) w(await (await doc.getPage(i)).getXfa());
  return m; }
const t0 = Date.now();
const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(src)), enableXfa: true, verbosity: 0 }).promise;
const f = await fields(doc);
for (const [k, v] of Object.entries(SAMPLE)) doc.annotationStorage.setValue(f[k].dataId, { value: v });
const saved = await doc.saveDocument();
fs.writeFileSync(outPdf, saved);
const doc2 = await pdfjs.getDocument({ data: new Uint8Array(saved), enableXfa: true, verbosity: 0 }).promise;
const f2 = await fields(doc2);
const back = Object.fromEntries(Object.keys(SAMPLE).map(k => [k, f2[k]?.value ?? null]));
const base = fs.readFileSync(src);
const res = { ms: Date.now() - t0, inBytes: base.length, outBytes: saved.length,
  incremental: Buffer.from(saved.subarray(0, base.length)).equals(base), readBack: back,
  ok: Object.entries(SAMPLE).every(([k, v]) => back[k] === v) };
console.log(JSON.stringify(res)); process.exit(res.ok ? 0 : 1);
