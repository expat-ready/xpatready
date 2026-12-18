// RESET-SIX-TIMING (Lead 5's row, 17 Dec; #7425, #7442): POST /api/demo/reset-to-six sat at the checks' 30 s limit. The
// six's load now reads each official form's fields ahead, a few at a time and once per file (api/src/demo-read-ahead.ts), and
// looks at a background run every 50 ms (Demo.settled, was 400 ms). Part A, no copy: which files are read ahead, and a read
// ahead gives the reader's own answer. Part B, a fresh isolated copy: its first Reset to the six, timed, and every form
// read it recorded equal to the reader's own answer now (nothing shared changes a word); p1/inventory never written.
// No browser, no model call (US$0).
//   zsh studio/tools/isolated.sh runtime_rst6 4435 start && tsx studio/tests/check_reset_six_timing.ts 4435 xr_studio_runtime_rst6
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PY, ROOT } from "../api/src/core.ts";
import { INVENTORY_DIR, readableAhead, readAheadFiles, readForm, readFormArgs, readFormsAhead } from "../api/src/demo-read-ahead.ts";
import { SETTLED_POLL_MS } from "../api/src/demo.ts";

const PORT = Number(process.argv[2] ?? 4435), COPY = process.argv[3] ?? "xr_studio_runtime_rst6";
// The row's target is 20 s (Lead 5); the check fails at the 25 s margin below the callers' 30 s limit, so a slow shared
// runner does not hold the queue on a time it still meets (the three fresh runs in the PR body prove the 20 s).
const LIMIT_S = Number(process.env.RESET_SIX_LIMIT_S ?? 25);
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => { try { readdirSync(b); return true; } catch { return false; } }) ?? "";
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
/** JSON with sorted keys: the database (jsonb) keeps its own key order. */
const canon = (v: unknown): string => JSON.stringify(v, (_k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b))) : x));
const own = (file: string) => execFileSync(PY, readFormArgs(file), { cwd: ROOT, encoding: "utf8", timeout: 120_000, stdio: ["ignore", "pipe", "ignore"] });
const inventories = () => createHash("sha256").update(readdirSync(INVENTORY_DIR).sort().map((f) => `${f}:${createHash("sha256").update(readFileSync(join(INVENTORY_DIR, f))).digest("hex")}`).join("\n")).digest("hex");

// ---- Part A: the read ahead itself
const which = readableAhead(["imm5409e.pdf", "imm5409e.pdf", "imm5483e.pdf", "guide-5256.html", "imm5257e.pdf"]);
ok("RESET-SIX-TIMING pass: a form with its inventory is read ahead, once (imm5409e twice in the list)", which.filter((f) => f === "imm5409e.pdf").length === 1 && which.includes("imm5257e.pdf"), which);
ok("RESET-SIX-TIMING fail: a file with no inventory yet (the checklist IMM 5483) is never read ahead, so it is never written early", !which.includes("imm5483e.pdf"), which);
ok("RESET-SIX-TIMING fail: a guide (HTML) is never read ahead", !which.includes("guide-5256.html"), which);
const invBefore = inventories();
const end = readFormsAhead(["imm5409e.pdf", "imm5483e.pdf"], 1);
ok("RESET-SIX-TIMING pass: during a load, the files read ahead are listed (only the form)", JSON.stringify(readAheadFiles()) === JSON.stringify(["imm5409e.pdf"]), readAheadFiles());
const shared = (await readForm("imm5409e.pdf")).stdout;
ok("RESET-SIX-TIMING pass: the answer read ahead is the reader's own answer, word for word", shared === own("imm5409e.pdf"), { shared: shared.slice(0, 200) });
end(); end();
ok("RESET-SIX-TIMING pass: the load's end forgets every answer read ahead (twice is harmless)", readAheadFiles().length === 0, readAheadFiles());
const after = (await readForm("imm5409e.pdf")).stdout;
ok("RESET-SIX-TIMING pass: with no load, a read runs the reader itself and gives the same answer", after === shared);
// Review r1 Nit 2: a load that ends before its next read ahead starts starts no reader; a read of that file (here while
// another load still holds the answers) is the reader's own, never a refusal or a wait that never ends.
const outer = readFormsAhead([]);
const inner = readFormsAhead(["imm5409e.pdf", "imm5257e.pdf"], 1);
inner();
const cancelled = (await readForm("imm5257e.pdf")).stdout;
ok("RESET-SIX-TIMING pass: a read ahead whose load ended before it started gives the reader's own answer", cancelled === own("imm5257e.pdf"), { cancelled: cancelled.slice(0, 200) });
outer();
ok("RESET-SIX-TIMING pass: the last load's end forgets every answer", readAheadFiles().length === 0, readAheadFiles());
ok("RESET-SIX-TIMING pass: a background run is looked at every 50 ms", SETTLED_POLL_MS === 50, SETTLED_POLL_MS);

// ---- Part B: the copy's first Reset to the six
const t = Date.now();
const res = await fetch(`http://127.0.0.1:${PORT}/api/demo/reset-to-six`, { method: "POST", headers: { "content-type": "application/json", "x-actor": "user-A" }, body: JSON.stringify({ confirm: "RESET" }), signal: AbortSignal.timeout(120_000) });
const wall = (Date.now() - t) / 1000;
const body = await res.json() as { sample?: string; combinations?: unknown[]; timings?: Record<string, number>; seconds?: number };
console.log(`TIMING  first Reset to the six on a fresh copy: ${wall.toFixed(1)} s (load ${Number(body.seconds ?? 0).toFixed(1)} s; ${JSON.stringify(body.timings)})`);
ok("RESET-SIX-TIMING setup: Reset to the six loads the six", res.status < 300 && body.sample === "six" && body.combinations?.length === 6, { status: res.status, body: JSON.stringify(body).slice(0, 300) });
ok(`RESET-SIX-TIMING pass: the first Reset to the six on a fresh copy ends in under ${LIMIT_S} s`, wall < LIMIT_S, { wall });
const jobs = execFileSync(join(BIN, "psql"), [`postgresql://xr_studio@127.0.0.1:54329/${COPY}`, "-X", "-At", "-c", "select json_build_object('file', a.official_file, 'detail', j.detail, 'status', j.status) from drafting_job j join source_attachment a on a.id = j.attachment_id where j.kind = 'read_form' and a.official_file is not null"], { encoding: "utf8" })
  .split("\n").filter(Boolean).map((l) => JSON.parse(l) as { file: string; detail: unknown; status: string });
const files = [...new Set(jobs.map((j) => j.file))];
ok("RESET-SIX-TIMING setup: the six recorded its form reads (36 reads of 19 forms, as on main 76fb8f560f)", jobs.length === 36 && files.length === 19, { reads: jobs.length, forms: files.length });
const answers = new Map(files.map((f) => [f, JSON.parse(own(f).trim().split("\n").pop()!)]));
const differ = jobs.filter((j) => j.status !== "COMPLETED" || canon(j.detail) !== canon(answers.get(j.file)));
ok("RESET-SIX-TIMING pass: every form read the six recorded is the reader's own answer for that file, word for word", differ.length === 0, differ.slice(0, 2));
ok("RESET-SIX-TIMING pass: no inventory in p1/inventory was written or changed", inventories() === invBefore);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
