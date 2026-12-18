// NIGHTLY-RED-1218 (nightly 18 Dec 2026, run 50185395768 part 7): check_screen01_api's "source-trust race: repeated
// unapproved edition uploads remain held once" failed because one of four uploads of one readable form was held as "we
// could not read the form code and edition": each upload of a file stores it at the same path and the form reader runs as
// its own process, so another upload rewriting the path (truncate, then write) could hand a reader an empty or partial
// file. The intake now stores through storeWhole (api/src/intake-store.ts: its own file, then a rename onto the path).
// This forces the window: the real reader (tools/read_form_identity.py) runs 40 times on one path while the path is
// rewritten every few milliseconds. Pass: through storeWhole every read is whole (the code and edition read). Fail case:
// the same loop with a plain writeFileSync, the intake's old store, gives the reader partial files (on this machine 4 of
// 40, twice, 18 Dec); it is timing-bound, so its count is an INFO line, never a pass condition. A Sample PDF; no server,
// no database, no model call, US$0.
//   tsx studio/tests/check_intake_store_whole.ts
import { execFile } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { storeWhole } from "../api/src/intake-store.ts";
import { PY, STUDIO } from "../api/src/core.ts";

const run = promisify(execFile);
let pass = 0, fail = 0;
const ok = (name: string, c: boolean, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };

/** A one-page PDF whose title and text carry a form code and edition (the shape check_screen01_api uploads). */
function pdf(title: string, text: string) {
  const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    "", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>", `<< /Title (${title}) >>`];
  const stream = `BT /F1 12 Tf 72 720 Td (${text}) Tj ET`;
  objs[3] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  let out = "%PDF-1.4\n"; const offs: number[] = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${x}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}

const EDITION = "IMM 9983 (01-2026)", bytes = pdf("IMM 9983 E: Store race test form (Sample)", `${EDITION} E`);
const READER = join(STUDIO, "tools", "read_form_identity.py");
const dir = mkdtempSync(join(tmpdir(), "xr-store-whole-"));

/** Readers on `path` while `put` rewrites it every 3 ms; how many reads were not whole, and the first such answer. */
async function hammer(path: string, put: () => void) {
  put();
  let bad = 0, first: unknown = null; const reads: Promise<void>[] = [];
  for (let i = 0; i < 40; i++) {
    reads.push(run(PY, ["-I", READER, path], { timeout: 60_000 }).then(({ stdout }) => {
      const j = JSON.parse(stdout.trim().split("\n").pop()!) as { ok?: boolean; edition_label?: string };
      if (!j.ok || j.edition_label !== EDITION) { bad++; first ??= j; }
    }));
    for (let k = 0; k < 5; k++) { await new Promise((r) => setTimeout(r, 3)); put(); }
  }
  await Promise.all(reads);
  return { bad, first };
}

try {
  const whole = join(dir, "whole.pdf"), plain = join(dir, "plain.pdf");
  const a = await hammer(whole, () => storeWhole(whole, bytes));
  ok("NIGHTLY-RED-1218 pass: while one upload's path is rewritten through storeWhole every 3 ms, all 40 reads by the form reader get the whole file (code and edition read)", a.bad === 0, a);
  storeWhole(whole, bytes);
  ok("NIGHTLY-RED-1218 pass: storeWhole leaves only the file at its path (no .part file stays)", (await import("node:fs")).readdirSync(dir).filter((f) => f.startsWith("whole.pdf")).join() === "whole.pdf");
  const b = await hammer(plain, () => writeFileSync(plain, bytes));
  console.log(`INFO  NIGHTLY-RED-1218 fail case (the old store): with a plain writeFileSync, ${b.bad} of 40 reads got a partial file${b.first ? ` (${JSON.stringify(b.first)})` : ""}`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
