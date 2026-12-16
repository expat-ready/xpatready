// SCAN-MULTIPART (R1.66, virus scan; the tech lead's option 1, 7 Dec): a file stored by the multipart routes
// (POST /runtime/cases/:id/documents and POST /runtime/checklist-lines/:id/documents) goes through PF-F3's scan like every
// upload: queued for scanning, never served until clean, quarantined if infected, never left "Not scanned yet".
// On this copy the local stand-in scanner is bound (EICAR = infected). A pass and a fail each:
//   SM1 a clean PDF stored by the multipart route has its scan record (plat_file, door STAFF) and is CLEAN when the route
//       answers (scanned at once); its bytes are served (200) and its preview link opens
//   SM2 the same on a checklist line (the second multipart route)
//   SM3 nothing is served before its scan: with the file's record back at SCANNING (the scanner not answered yet), its
//       bytes and its preview link answer 409 with the gate's type; no document stored here is ever without a scan record
//   SM4 a PDF holding the EICAR test string is stored (201) and QUARANTINED at once, with one file.quarantined event; its
//       bytes and its preview link answer 410 with the gate's held type, never the bytes
//   SM5 the same EICAR file stored on a checklist line is QUARANTINED at once and answers 410
// Synthetic Sample documents only. No model call, US$0, live AI off.
//   zsh studio/tools/isolated.sh scanmp 4473 start PLATFORM_IDENTITY=local && tsx studio/tests/check_scan_multipart.ts 4473 xr_studio_scanmp
import "reflect-metadata";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { EICAR } from "../ports/scan.ts";
import { textPdf, upload } from "../acceptance/lib/fixtures.ts";
import { FAMILY, OFFICER, PORT, DB, call, main, ok, openCase, sql } from "../acceptance/lib/m3.ts";

const STUDIO = join(import.meta.dirname, "..");
const CHECKING = "https://expatready.local/problems/file-still-checking", HELD = "https://expatready.local/problems/file-removed-unsafe";
const typeOf = (x: unknown) => (x as { type?: unknown } | null)?.type;
const run = Date.now().toString(36);
const scanOf = (doc: string) => sql(`select f.door || '|' || f.scan_state from plat_file f join case_document d on d.storage_key = f.key and d.firm_id = f.firm_id where d.id = '${doc}'`);
const bytesOf = async (doc: string) => {
  const res = await fetch(`http://127.0.0.1:${PORT}/api/runtime/documents/${doc}/file`, { headers: { "x-actor": OFFICER } });
  const text = res.ok ? "" : await res.text();
  return { status: res.status, type: (() => { try { return typeOf(JSON.parse(text)); } catch { return undefined; } })() };
};
const link = (doc: string) => call("POST", `/runtime/documents/${doc}/preview-link`, {}, OFFICER);

await main("SCAN-MULTIPART", "a file stored by the multipart routes is scanned like every upload, and never served before its scan (US$0)", async () => {
  const vvOf = () => sql("select id from combination where combination_key='vv.single'") || null;
  if (!vvOf()) for (const f of ["tests/runtime/setup_visitor_visa.ts", "acceptance/lib/setup_vv_m3.ts"])
    try { execFileSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, f), String(PORT), DB], { stdio: ["ignore", "ignore", "inherit"], timeout: 900_000 }); }
    catch { /* the setups exit 1 on their own known gaps; what this check needs is asked below */ }
  ok("SCAN-MULTIPART setup: the Visitor visa is released on this copy", !!vvOf());
  const c = await openCase(vvOf() ?? "", FAMILY);
  const stored: string[] = [];
  const onCase = async (bytes: Buffer, name: string) => {
    const r = await upload(PORT, `/runtime/cases/${c.id}/documents`, bytes, name, OFFICER, { subjectId: c.caseSubject, documentType: "letter_of_invitation" });
    const id = (r.body?.document?.id as string | undefined) ?? "";
    if (id) stored.push(id);
    return { status: r.status, id };
  };

  // ---- SM1: the case's multipart route
  const a = await onCase(Buffer.from(textPdf(["SYNTHETIC SPECIMEN - SCAN-MULTIPART clean file", run])), `smp-clean-${run}.pdf`);
  ok("SCAN-MULTIPART SM1 pass: a clean PDF stored by the multipart route (201) has its scan record, door STAFF, CLEAN when the route answers", a.status === 201 && scanOf(a.id) === "STAFF|CLEAN", { status: a.status, scan: scanOf(a.id) });
  const a1 = await bytesOf(a.id), a2 = await link(a.id);
  // The preview link's scan label reads this record (FILE-PROBLEMS, #5577): "CLEAN", never "NOT_SCANNED".
  ok("SCAN-MULTIPART SM1 pass: once CLEAN its bytes are served (200) and its preview link opens (200) saying CLEAN, not NOT_SCANNED", a1.status === 200 && a2.status === 200 && a2.body?.scan === "CLEAN", { bytes: a1.status, link: a2.status, scan: a2.body?.scan });

  // ---- SM2: the checklist line's multipart route
  type Line = { id: string; state: string; version: number; documents: { id: string; current: boolean }[] };
  const A = c.subjects["Sample Client A"];
  const lines = async () => ((await call("GET", `/runtime/cases/${c.id}/checklist`, undefined, OFFICER)).body?.people as { subject: string; lines: Line[] }[] | undefined)?.find((p) => p.subject === A)?.lines ?? [];
  const line = (await lines()).find((l) => l.state === "not_requested");
  ok("SCAN-MULTIPART setup: Client A has a document line not yet requested", !!line);
  if (line) {
    const r = await upload(PORT, `/runtime/checklist-lines/${line.id}/documents`, Buffer.from(textPdf(["SYNTHETIC SPECIMEN - SCAN-MULTIPART line file", run])), `smp-line-${run}.pdf`, OFFICER, { version: String(line.version) });
    const b = (await lines()).find((l) => l.id === line.id)?.documents.find((d) => d.current)?.id ?? "";
    if (b) stored.push(b);
    ok("SCAN-MULTIPART SM2 pass: a PDF stored on a checklist line by the multipart route has its scan record, door STAFF, CLEAN when the route answers", r.status < 300 && scanOf(b) === "STAFF|CLEAN", { status: r.status, scan: scanOf(b) });
    ok("SCAN-MULTIPART SM2 pass: once CLEAN the line's file is served (200)", (await bytesOf(b)).status === 200);
  }

  // ---- SM3: nothing served before its scan
  sql(`update plat_file set scan_state = 'SCANNING', scanned_at = null where key = (select storage_key from case_document where id = '${a.id}') and firm_id = (select firm_id from case_document where id = '${a.id}')`);
  ok("SCAN-MULTIPART setup: the clean file's record is back at SCANNING (as before its scanner answered)", scanOf(a.id) === "STAFF|SCANNING", scanOf(a.id));
  const w1 = await bytesOf(a.id), w2 = await link(a.id);
  ok("SCAN-MULTIPART SM3 fail: while its scan has not answered, its bytes answer 409 with the gate's type, never the file", w1.status === 409 && w1.type === CHECKING, w1);
  ok("SCAN-MULTIPART SM3 fail: while its scan has not answered, its preview link answers 409 with the gate's type", w2.status === 409 && typeOf(w2.body) === CHECKING, { status: w2.status, body: w2.body });
  const bare = stored.filter((d) => !scanOf(d));
  ok("SCAN-MULTIPART SM3 pass: no document stored here by the multipart routes is without a scan record (never \"Not scanned yet\")", stored.length >= 2 && bare.length === 0, { stored: stored.length, bare });

  // ---- SM4: an infected file
  const eicar = Buffer.concat([Buffer.from(textPdf(["SYNTHETIC SPECIMEN - SCAN-MULTIPART infected test file", run])), Buffer.from(`\n%${EICAR}\n`)]);
  const e = await onCase(eicar, `smp-held-${run}.pdf`);
  ok("SCAN-MULTIPART SM4 pass: the EICAR test file is stored (201) and QUARANTINED when the route answers", e.status === 201 && scanOf(e.id) === "STAFF|QUARANTINED", { status: e.status, scan: scanOf(e.id) });
  const events = sql(`select count(*) from module_event where type = 'file.quarantined' and subject_id = (select f.id::text from plat_file f join case_document d on d.storage_key = f.key and d.firm_id = f.firm_id where d.id = '${e.id}')`);
  ok("SCAN-MULTIPART SM4 pass: one file.quarantined event for it (the Owners' notice and the door's ask ride on it)", events === "1", events);
  const h1 = await bytesOf(e.id), h2 = await link(e.id);
  ok("SCAN-MULTIPART SM4 fail: its bytes answer 410 with the gate's held type, never the file", h1.status === 410 && h1.type === HELD, h1);
  ok("SCAN-MULTIPART SM4 fail: its preview link answers 410 with the gate's held type", h2.status === 410 && typeOf(h2.body) === HELD, { status: h2.status, body: h2.body });

  // ---- SM5: an infected file on a checklist line (the second route)
  const again = line ? (await lines()).find((l) => l.id === line.id) : undefined;
  ok("SCAN-MULTIPART setup: the line from SM2 is still there", !!again);
  if (again) {
    const r = await upload(PORT, `/runtime/checklist-lines/${again.id}/documents`, eicar, `smp-line-held-${run}.pdf`, OFFICER, { version: String(again.version) });
    const held = (await lines()).find((l) => l.id === again.id)?.documents.find((d) => d.current)?.id ?? "";
    ok("SCAN-MULTIPART SM5 pass: the EICAR test file stored on a checklist line is QUARANTINED when the route answers", r.status < 300 && !!held && scanOf(held) === "STAFF|QUARANTINED", { status: r.status, scan: held && scanOf(held) });
    ok("SCAN-MULTIPART SM5 fail: its bytes answer 410 with the gate's held type, never the file", held !== "" && (await bytesOf(held)).status === 410);
  }
});
