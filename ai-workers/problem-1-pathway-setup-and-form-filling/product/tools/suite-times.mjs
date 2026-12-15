#!/usr/bin/env node
// Refreshes tools/suite-times.tsv, the seconds per suite that run-suites.sh --shard deals the parts by (longest first),
// from the suite tables CI's parts already print (SUITE-SHARD-BALANCE, Lead 3, 15 Dec: 3 parts ran past their 50 minutes
// on 15 Dec because the longest suites there, check_pl2_golden.ts ~480 s and check_all_screens_sweep_browser.ts ~470 s,
// had no row and were dealt as 30 s each).
//   node product/tools/suite-times.mjs --runs <run-id>[,<run-id>...] [--write]   main's pr-suites or nightly runs (gh api;
//        their "parts" / "suites" jobs; ci.yml's merge-queue "shard" jobs are not read)
//   node product/tools/suite-times.mjs --logs <file>...  [--write]               part logs already on disk (tests)
// Each part's table row "| check_x.ts | PASS | 123 s | ... |" counts once per part (a retry's FAIL row or a part stopped
// at its limit gives none); a suite's time is the median of its PASS rows. A suite with no PASS row keeps its old row (the
// quarantined ones: CI's checks skip them, and their rows weigh only in the nightly full set); a row whose suite file is
// gone is dropped. Without --write it prints the new file; with --write it writes it and prints a one-line summary on
// stderr. SUITE_TIMES_FILE=<tsv> reads (and with --write writes) that file instead (check-flaky.sh 7f's old-file fixture). Reads logs only: no suite runs; US$0. Test: product/tools/check-flaky.sh 7f.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
const P = "ai-workers/problem-1-pathway-setup-and-form-filling", S = `${P}/prototype/studio`;
const FILE = process.env.SUITE_TIMES_FILE || join(ROOT, P, "product/tools/suite-times.tsv");
const args = process.argv.slice(2), WRITE = args.includes("--write");
const after = (flag) => { const i = args.indexOf(flag); if (i < 0) return []; const out = []; for (let k = i + 1; k < args.length && !args[k].startsWith("--"); k++) out.push(args[k]); return out; };
const runs = after("--runs").flatMap((r) => r.split(",")).filter(Boolean), logs = after("--logs");
if (!runs.length && !logs.length) { console.error("suite-times.mjs: give --runs <id>[,<id>...] or --logs <file>...; nothing written"); process.exit(2); }
if (runs.some((r) => !/^[0-9]+$/.test(r))) { console.error("suite-times.mjs: a run id is digits only; nothing written"); process.exit(2); }

// One text per part: its job log.
const texts = logs.map((f) => readFileSync(f, "utf8"));
let missing = 0;
const gh = (path) => execFileSync("gh", ["api", path], { encoding: "utf8", maxBuffer: 256 << 20, stdio: ["ignore", "pipe", "ignore"] });
const repo = process.env.GITHUB_REPOSITORY || "expat-ready/xpatready";
for (const run of runs) {
  const jobs = [];
  for (let page = 1; ; page++) {
    const j = JSON.parse(gh(`repos/${repo}/actions/runs/${run}/jobs?per_page=100&page=${page}`)).jobs;
    jobs.push(...j); if (j.length < 100) break;
  }
  // A part that was skipped or cancelled before it started has no log (404): it has no table either.
  for (const job of jobs.filter((x) => /^(parts|suites)\b/i.test(x.name) && x.conclusion !== "skipped")) { try { texts.push(gh(`repos/${repo}/actions/jobs/${job.id}/logs`)); } catch { missing++; } }
}

const seen = new Map();   // suite -> PASS seconds, one per part
for (const t of texts) {
  const mine = new Set();
  for (const m of t.matchAll(/\| (check_[A-Za-z0-9_.-]+\.(?:ts|cjs)) \| PASS \| ([0-9]+) s \|/g)) {
    if (mine.has(m[1])) continue; mine.add(m[1]);
    seen.set(m[1], [...(seen.get(m[1]) ?? []), Number(m[2])]);
  }
}
const median = (a) => { const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : Math.round((s[h - 1] + s[h]) / 2); };

const QUAR = new Set((readFileSync(join(ROOT, P, "product/tools/run-suites.sh"), "utf8").match(/^QUARANTINE="([^"]*)"/m)?.[1] ?? "").split(/\s+/).filter(Boolean));
const old = new Map();
for (const l of (existsSync(FILE) ? readFileSync(FILE, "utf8") : "").split("\n")) {
  if (!l || l.startsWith("#")) continue; const [n, v] = l.split("\t"); if (n && /^[0-9]+$/.test(v ?? "")) old.set(n, Number(v));
}
const onDisk = (n) => [`${S}/tests/${n}`, `${S}/tests/runtime/${n}`, `${P}/prototype/tests/${n}`].some((f) => existsSync(join(ROOT, f)));
const rows = new Map();
for (const [n, v] of old) if (onDisk(n)) rows.set(n, v);
let measured = 0, added = 0;
for (const [n, a] of seen) if (onDisk(n) && !(QUAR.has(n) && rows.has(n))) { if (!rows.has(n)) added++; rows.set(n, median(a)); measured++; }
const dropped = [...old.keys()].filter((n) => !rows.has(n)).length;

const today = new Date().toISOString().slice(0, 10);
const head = [
  `# Seconds per suite on GitHub's 2-core Linux machine: run-suites.sh --shard deals the parts by these, longest first into`,
  `# the part with the least time so far; a suite missing here weighs 30 s. Written by product/tools/suite-times.mjs`,
  `# (${today}) from the PASS rows of the parts' suite tables: the median per suite of ${texts.length} part logs` + (runs.length ? " of the runs:" : "."),
  ...(runs.length ? runs.join(", ").match(/.{1,110}(, |$)/g).map((x) => `# ${x.trim()}`) : []),
  `# ${measured} suites measured (${added} new), ${rows.size - measured} kept from the earlier file (no PASS row, or on run-suites.sh's`,
  `# QUARANTINE list: CI's checks skip those and their time weighs only in the nightly full set), ${dropped} dropped (file gone).`,
  ...(QUAR.has("check_b78_section_names.ts") && rows.has("check_b78_section_names.ts")
    ? [`# check_b78_section_names.ts keeps ${rows.get("check_b78_section_names.ts")} s, its measured hang (see QUARANTINE): set it to its pass time when it leaves.`] : []),
  `# Refresh from main's latest green runs when many suites are new or a part nears its limit (git history: earlier files).`,
];
const out = head.join("\n") + "\n" + [...rows].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([n, v]) => `${n}\t${v}`).join("\n") + "\n";
if (WRITE) { writeFileSync(FILE, out); console.error(`suite-times.mjs: ${rows.size} rows (${measured} measured, ${added} new, ${dropped} dropped) from ${texts.length} part logs${missing ? ` (${missing} without a log)` : ""}`); }
else process.stdout.write(out);
