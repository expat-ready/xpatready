// GOLDEN-4OF4 (R1.80, Film 1 blocker, 16 Dec): the golden demo copy passes where the Paper IMM 5257's validated copy IS
// kept (the Mac). There the finished story reads it back, prints and signs it, and before this fix the fourth filing was
// recorded with the others: "4 of 4 filings submitted … readiness: open: none … FAIL golden demo copy" (the desk, calm
// Mac, e1dd516889, 10:57 IST). QA-1081 and the demo script's scene 10 need the family case finished with ONE filing open,
// waiting only for the representative. In the cloud and CI the validated file is absent (QA-285: it stays on the Mac),
// so check_pl2_golden.ts never saw this path.
// TEST ONLY: Adobe is not here, so this copy's "validated" file is the acceptance helpers' adobeValidated
// (tests/runtime/validated.ts), kept in this copy's own folder (STUDIO_VALIDATED_DIR) with its own saved read-back
// (STUDIO_VALIDATED_PAPER), as tests/check_c102_paper_readback.ts does; never in demo data, never under samples/.
//   pass (both states on one copy, Lead 2 on #7351): without the file (CI), demo-golden.sh exits 0 with 3 of 4 and the
//         Paper filing waiting for its validated copy and the representative's review; with the validated copy kept (the
//         Mac), it exits 0 with "3 of 4 filings submitted", the Paper stage reads the copy back (done), and the one open
//         filing is the Paper person's, waiting only for the representative's review.
//   fail: before the fix the same run prints "4 of 4", readiness "open: none" and FAIL (exit 1).
// Two story loads (about 8 minutes). No browser, no model call (US$0). GOLDEN_KEEP_DIR=1 keeps the test folder, so a later
// check on the same copy (acceptance/C10.2.test.ts's validated path) finds the kept copy too.
//   zsh studio/tools/isolated.sh g4of4 4702 start PLATFORM_IDENTITY=local STUDIO_VALIDATED_DIR=/tmp/xr_g4of4 STUDIO_VALIDATED_PAPER=/tmp/xr_g4of4/paper.json && tsx studio/tests/check_golden_validated_paper.ts 4702 xr_studio_g4of4
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { adobeValidated } from "./runtime/validated.ts";

const PORT = Number(process.argv[2] ?? 4702), DB = process.argv[3] ?? "xr_studio_g4of4";
const DIR = "/tmp/xr_g4of4", PAPER = join(DIR, "paper.json"), STUDIO = join(import.meta.dirname, "..");
let pass = 0, fail = 0;
const ok = (name: string, c: boolean, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };
if (PORT === 4400 || DB === "xr_studio_demo") { console.log("refused: this check resets the golden story and writes a test-only validated file; run it on an isolated copy, never the demo (:4400, xr_studio_demo)"); process.exit(2); }
const sql = (q: string) => execFileSync(process.env.PSQL ?? "/opt/homebrew/opt/postgresql@18/bin/psql", [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const golden = () => { const r = spawnSync("bash", [join(STUDIO, "tools", "demo-golden.sh"), String(PORT)], { encoding: "utf8", timeout: 1_200_000 }); return { code: r.status, out: `${r.stdout}${r.stderr}` }; };
const line = (out: string, key: string) => out.split("\n").find((l) => l.startsWith(`${key}:`)) ?? "";
type Stage = { key: string; status: string; shows: string; why: string | null };
// The first read after a long spawnSync can meet a closed keep-alive socket ("fetch failed"): read twice.
const status = async () => { try { return await fetch(`http://localhost:${PORT}/api/demo/status`, { headers: { "x-actor": "user-A" } }); } catch { return fetch(`http://localhost:${PORT}/api/demo/status`, { headers: { "x-actor": "user-A" } }); } };
const paperStage = async () => ((await (await status()).json()) as { story?: { stages?: Stage[] } }).story?.stages?.find((s) => s.key === "paper");

try {
  rmSync(DIR, { recursive: true, force: true }); mkdirSync(DIR, { recursive: true });
  const paperPerson: string = JSON.parse(readFileSync(join(STUDIO, "samples", "finished-story.json"), "utf8")).paper_line.person;

  // 1. The cloud's world (no validated file): the golden copy passes as before, the Paper filing waits for its copy.
  let g = golden();
  // The CI state (Lead 2 on #7351): 3 of 4, the Paper filing waiting for its validated copy (never simulated) and the
  // representative's review, PASS. The Mac state is step 3: 3 of 4, waiting only for the representative's review.
  ok("CI state: without a validated file demo-golden.sh exits 0 with 3 of 4 filings submitted", g.code === 0 && g.out.split("\n").some((l) => l.startsWith("PASS  golden demo copy")) && /^case: 3 of 4 filings submitted/.test(line(g.out, "case")), g.out.split("\n").slice(-10));
  ok("CI state: the one open filing is the Paper person's, waiting for its validated copy and the representative's review",
    line(g.out, "readiness") === `readiness: open: Visitor visa: ${paperPerson}; waits for the validated copy and the representative's review`, line(g.out, "readiness"));

  // 2. A person validates the Paper copy (here, TEST ONLY: adobeValidated) and the read-back is recorded with --paper into
  //    this copy's own saved file: the Mac's world.
  const caseId = sql("select id from runtime_case where reference='SAMPLE-VV-FAMILY-1'");
  const people: { label: string; subject_id: string }[] = (await (await fetch(`http://localhost:${PORT}/api/runtime/cases/${caseId}`, { headers: { "x-actor": "user-O" } })).json()).people ?? [];
  const subject = people.find((p) => p.label === paperPerson)?.subject_id;
  const copyId = sql(`select id from form_instance where case_id='${caseId}' and subject_id='${subject}' and form_number='IMM 5257' and status='GENERATED' order by created_at desc limit 1`);
  const bytes = Buffer.from(await (await fetch(`http://localhost:${PORT}/api/runtime/form-copies/${copyId}/file`, { headers: { "x-actor": "user-O" } })).arrayBuffer());
  const validated = adobeValidated(bytes);
  writeFileSync(join(DIR, "paper-validated-test.pdf"), validated);
  const fd = new FormData(); fd.append("file", new Blob([new Uint8Array(validated)], { type: "application/pdf" }), "paper-validated-test.pdf");
  const up = await fetch(`http://localhost:${PORT}/api/runtime/form-copies/${copyId}/validated`, { method: "POST", headers: { "x-actor": "user-O" }, body: fd });
  ok("setup: the validated copy is read back through the upload door (201)", up.status === 201, up.status);
  execFileSync(process.execPath, ["--import", "tsx", "tools/record-validated-samples.ts", "--paper", "a check on an isolated copy (TEST ONLY: adobeValidated, never Adobe)"],
    { cwd: STUDIO, encoding: "utf8", env: { ...process.env, DATABASE_URL: `postgresql://xr_studio@127.0.0.1:54329/${DB}`, TSX_TSCONFIG_PATH: "api/tsconfig.json", STUDIO_VALIDATED_DIR: DIR, STUDIO_VALIDATED_PAPER: PAPER } });
  const saved = JSON.parse(readFileSync(PAPER, "utf8"));
  ok("setup: one saved read-back, for the Paper person", saved.copies?.length === 1 && saved.copies[0].person === paperPerson, saved.copies?.map((c: { person: string }) => c.person));

  // 3. The golden reset again, now with the validated copy kept (the Mac).
  g = golden();
  ok("GOLDEN-4OF4: demo-golden.sh exits 0 with the validated copy kept", g.code === 0 && g.out.split("\n").some((l) => l.startsWith("PASS  golden demo copy")), g.out.split("\n").slice(-10));
  ok("GOLDEN-4OF4: 3 of 4 filings submitted (QA-1081), never 4 of 4", /^case: 3 of 4 filings submitted/.test(line(g.out, "case")), line(g.out, "case"));
  ok("GOLDEN-4OF4: the one open filing is the Paper person's and waits only for the representative's review (scene 10)",
    line(g.out, "readiness") === `readiness: open: Visitor visa: ${paperPerson}; waits for the representative's review`, line(g.out, "readiness"));
  const paper = await paperStage();
  ok("the Paper stage finds the kept copy and reads it back (done)", paper?.status === "done" && /read back/.test(paper?.shows ?? ""), paper);
} catch (e) { ok(`the check ran to its end (crashed: ${(e as Error).message})`, false); }
finally { if (process.env.GOLDEN_KEEP_DIR !== "1") rmSync(DIR, { recursive: true, force: true }); }
console.log(`\n${pass} passed, ${fail} failed`);
process.exitCode = fail ? 1 : 0;
