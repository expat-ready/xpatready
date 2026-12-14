// XFA-ENGINE-SURVEY harness only (not app code). pdf.js XFA mode on the blank IRCC forms.
// node pdfjs-probe.mjs <pdfjs-dist dir> <forms dir> <out dir>   prints one JSON line per form; exit 1 when any form fails to open or shows no box
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const [pdfjsDir, formsDir, outDir] = process.argv.slice(2);
const pdfjs = await import(pathToFileURL(path.join(pdfjsDir, 'legacy/build/pdf.mjs')).href);
fs.mkdirSync(outDir, { recursive: true });
function walk(n, acc) { if (!n || typeof n !== 'object') return;
  const cls = n.attributes?.class || []; const nm = n.name;
  if (nm === 'input' || nm === 'textarea' || nm === 'select') acc.inputs++;
  if (nm === 'button') acc.buttons++;
  if (cls.includes('xfaField')) acc.fields++;
  (n.children || []).forEach(c => walk(c, acc)); }
let bad = 0;
for (const f of fs.readdirSync(formsDir).filter(f => f.endsWith('.pdf')).sort()) {
  const r = { form: f };
  try {
    const data = new Uint8Array(fs.readFileSync(path.join(formsDir, f)));
    const doc = await pdfjs.getDocument({ data, enableXfa: true, verbosity: 0 }).promise;
    r.isPureXfa = doc.isPureXfa; r.numPages = doc.numPages;
    const acc = { fields: 0, inputs: 0, buttons: 0 };
    if (doc.isPureXfa) for (let i = 1; i <= doc.numPages; i++) { const p = await doc.getPage(i); walk(await p.getXfa(), acc); }
    else for (let i = 1; i <= doc.numPages; i++) { // static XFA: pdf.js shows the AcroForm widgets instead
      const an = await (await doc.getPage(i)).getAnnotations();
      for (const a of an) if (a.subtype === 'Widget') { acc.fields++; if (a.fieldType === 'Btn' && a.pushButton) acc.buttons++; else acc.inputs++; } }
    Object.assign(r, acc);
    r.hasJSActions = Object.keys((await doc.getJSActions()) || {}).length;
  } catch (e) { r.error = String(e.message || e).slice(0, 200); }
  if (r.error || !r.fields) bad++;
  console.log(JSON.stringify(r));
}
process.exit(bad ? 1 : 0);
