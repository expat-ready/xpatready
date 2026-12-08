#!/usr/bin/env node
// L-PIPE8 P3 (Lead 56, 8 Dec; 3 of the 9 failed merge batches of 7 Dec 15:36Z-19:11Z were a K13 plain-words clash: one
// PR added a word, another the scan that forbids it; each was green alone and only the batch held both). ci.yml's job
// "fast" runs this on the tree it already tests, the PR merged onto today's main (pr-base.sh merge), on every PR and
// batch, in seconds, so the clash fails the PR, not the batch. Two scans, each read from its own suite (one source):
//   * K13 (studio/tests/check_k13_names_browser.cjs, its static part): the old Smart questionnaire names (OLD, KEYS,
//     sourceWords, oldIn, read from the suite's text, never copied here) in every string literal and JSX text of
//     web/src, api/src, contracts and engine; the browser part stays in the suite;
//   * IR-9 (studio/tests/check_ir9_plain_words.ts): the whole suite (no server, no database), run with the studio's tsx.
//   node product/tools/plain-words-merged.mjs [--studio <dir>] [--base <rev> | --base-studio <dir>]
// --base (ci: HEAD^1, today's main side of the test merge; review I1 of L-PIPE8): when a scan fails, the same scans run on
// main's own tree (a git worktree, node_modules linked); a scan that fails on main too is a warning and exit 0, so a red
// main never turns every open PR red (as static-sweeps.mjs does). --base-studio <dir> gives that tree directly (tests).
// Exit 0 clean · 1 a scan found an old word (FAIL lines name the file and the word) · 2 could not run (a suite's block
// not found, tsx missing): ci fails on any exit but 0 (LR-043, fails closed). US$0, no network, no model call.
// Test: product/tools/check-plain-words-merged.sh (a fixture adding a forbidden word fails).
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));
const i = process.argv.indexOf("--studio");
const STUDIO = resolve(i > 0 ? process.argv[i + 1] : join(here, "..", "..", "prototype", "studio"));
let fails = 0;
const stop = (why) => { console.log(`STOP  plain-words-merged: ${why} (could not run: fails closed)`); process.exit(2); };

// ── K13: the suite's own list and readers, taken from its text between "const OLD = [" and the walk's "(async () => {".
const K13 = join(STUDIO, "tests", "check_k13_names_browser.cjs");
if (!existsSync(K13)) stop(`${relative(STUDIO, K13)} is missing`);
const src = readFileSync(K13, "utf8");
const a = src.indexOf("const OLD = ["), b = src.indexOf("\n(async () => {", a);
if (a < 0 || b < 0) stop("the K13 suite has no `const OLD = [` … `(async () => {` block to read its old names from");
let k13;
try { k13 = vm.runInNewContext(`${src.slice(a, b)}\n;({ OLD, sourceWords, oldIn })`, {}, { timeout: 5000 }); }
catch (e) { stop(`the K13 block does not evaluate (${e.message.slice(0, 120)})`); }
if (!Array.isArray(k13?.OLD) || k13.OLD.length < 3 || typeof k13.sourceWords !== "function" || typeof k13.oldIn !== "function") stop("the K13 block gives no OLD list, sourceWords or oldIn");
const files = [];
const walk = (d) => { if (!existsSync(d)) return; for (const f of readdirSync(d, { withFileTypes: true })) { const p = join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.(ts|tsx)$/.test(f.name)) files.push(p); } };
for (const d of ["web/src", "api/src", "contracts", "engine"]) walk(join(STUDIO, d));
if (files.length < 50) stop(`only ${files.length} source files under web/src, api/src, contracts and engine`);
const hits = [];
for (const f of files) for (const t of k13.sourceWords(readFileSync(f, "utf8"), f.endsWith(".tsx"))) for (const h of k13.oldIn(t)) hits.push(`${relative(STUDIO, f)}: ${h}`);
if (hits.length) { fails++; console.log(`FAIL  K13 (merged with main): ${hits.length} old name(s) in the code\n      ${hits.slice(0, 30).join("\n      ")}`); }
else console.log(`PASS  K13 (merged with main): no old Smart questionnaire name in ${files.length} source files`);

// ── IR-9: the suite itself.
const tsx = join(STUDIO, "node_modules", ".bin", "tsx"), IR9 = join(STUDIO, "tests", "check_ir9_plain_words.ts");
if (!existsSync(IR9)) stop(`${relative(STUDIO, IR9)} is missing`);
if (!existsSync(tsx)) stop("the studio's tsx is missing (npm ci first)");
const r = spawnSync(tsx, [IR9], { cwd: STUDIO, encoding: "utf8", timeout: 120_000 });
const tail = `${r.stdout ?? ""}${r.stderr ?? ""}`.trim().split("\n");
if (r.status === 0) console.log(`PASS  IR-9 (merged with main): ${tail.at(-1)}`);
const ir9Fails = r.status === 0 ? [] : (tail.filter((l) => /^FAIL/.test(l)).length ? tail.filter((l) => /^FAIL/.test(l)) : [`IR-9 exit ${r.status ?? r.signal}`]);
// --print-hits (the base run, review R2-1): every K13 hit and IR-9 FAIL line, one per line, for the head to compare
if (process.argv.includes("--print-hits")) for (const h of [...hits.map((x) => `K13 ${x}`), ...ir9Fails.map((x) => `IR-9 ${x}`)]) console.log(`HIT\t${h}`);
if (r.status !== 0) { fails++; console.log(`FAIL  IR-9 (merged with main): exit ${r.status ?? r.signal}\n      ${tail.filter((l) => /^FAIL|Error/.test(l)).slice(0, 20).join("\n      ") || tail.slice(-10).join("\n      ")}`); }
if (!fails) process.exit(0);
// ── review I1: a failure that main has too is main's, said as a warning, never every PR's red
const arg = (n) => { const k = process.argv.indexOf(n); return k > 0 ? process.argv[k + 1] : null; };
const baseRev = arg("--base"); let baseStudio = arg("--base-studio"), wt = null;
if (!baseRev && !baseStudio) process.exit(1);
const TOP = spawnSync("git", ["rev-parse", "--show-toplevel"], { cwd: here, encoding: "utf8" }).stdout.trim();   // this tool's repository
const compare = () => {
  if (!baseStudio) {
    wt = mkdtempSync(join(tmpdir(), "pwm-base-"));
    const add = spawnSync("git", ["-C", TOP, "worktree", "add", "-q", "--detach", wt, baseRev], { encoding: "utf8" });
    if (add.status !== 0) { console.log(`STOP  plain-words-merged: main's tree ${baseRev} not checked out (${add.stderr.trim().slice(0, 160)}): the failure stands`); return 1; }
    baseStudio = join(wt, "ai-workers", "problem-1-pathway-setup-and-form-filling", "prototype", "studio");
    if (!existsSync(join(baseStudio, "node_modules"))) symlinkSync(join(STUDIO, "node_modules"), join(baseStudio, "node_modules"));
  }
  const b = spawnSync(process.execPath, [fileURLToPath(import.meta.url), "--studio", baseStudio, "--print-hits"], { encoding: "utf8", timeout: 300_000 });
  // review R2-1: compare hit by hit (as static-sweeps.mjs compares FAIL lines): only a failure main has too is a warning
  const onMain = new Set((b.stdout ?? "").split("\n").filter((l) => l.startsWith("HIT\t")).map((l) => l.slice(4)));
  const mine = [...hits.map((x) => `K13 ${x}`), ...ir9Fails.map((x) => `IR-9 ${x}`)], fresh = mine.filter((x) => !onMain.has(x));
  if (b.status === 1 && fresh.length) { console.log(`FAIL  plain-words-merged: main (${baseRev ?? baseStudio}) fails too, but ${fresh.length} failure(s) are new with this change:\n      ${fresh.slice(0, 30).join("\n      ")}`); return 1; }
  if (b.status === 1) { console.log(`WARN  plain-words-merged: the same scan fails on main (${baseRev ?? baseStudio}) too: main is red, not this change; warning only\n      ${(b.stdout ?? "").trim().split("\n").filter((l) => /^FAIL/.test(l)).join("\n      ")}`); console.log("::warning title=plain words (L-PIPE8 P3)::the K13 or IR-9 scan fails on main too: fix main"); return 0; }
  console.log(`FAIL  plain-words-merged: main (${baseRev ?? baseStudio}) passes ${b.status === 0 ? "both scans" : `(exit ${b.status})`}: this change brings the old word`);
  return 1;
};
let code = 1;
try { code = compare(); } catch (e) { console.log(`STOP  plain-words-merged: main's tree not compared (${String(e.message).slice(0, 160)}): the failure stands`); code = 1; } finally {
  if (wt) { spawnSync("git", ["-C", TOP, "worktree", "remove", "--force", wt]); rmSync(wt, { recursive: true, force: true }); }
}
process.exit(code);
