#!/usr/bin/env node
// Which journeys .github/workflows/walks.yml walks (P-700; A274, QA-702, QA-698). Its plan step called this rule in
// shell, walked every journey on a pull request and refused it with "journeys: at most 20" once main held more than 20.
//   * workflow_dispatch: the journeys named (ids or numbers, space-separated), empty = every j_<n>.ts; at most 20
//     (a refusal, exit 1, as before).
//   * pull_request: only the journeys whose own file, or a file it imports (relative imports, followed through), the PR
//     changes, plus each journey of an item on the body's "Completes: R1.n" line (item-proof.mjs detect and journeyOf).
//     At most 20 (tech lead, Lead 17 on #2860): past 20, only the journeys whose own file changed or that a Completes
//     line names are walked (all of them, even past 20), the rest skipped by name in a warning; the count never fails
//     the plan. The walk machinery (walk.mjs, record.ts,
//     video-size.ts, fixtures/, walks.yml, this file, check_journey_recording.ts) is proved by the two failing
//     fixtures, so a change to it walks the fixtures, not every journey that imports it.
//   * push to main (ENF-733, P-733, P-728 (3)): the merged PR's journeys, walked on main's new head: each R1 item its
//     title names ("R1.29", "(R1 row 42)") or its body's "Completes:" line names, mapped as item-proof.mjs journeyOf
//     (R1.40 -> j_38), when j_<n>.ts is on main. Skipped with a reason when the PR names no item, or changes nothing the
//     app runs (no file under APP: a records-only PR leaves main's walk as it was), except a qa PR (title starting
//     "qa:"; LR-055, OS-07): its verdict is about main as it stands, so the items it names walk on main's head even
//     when it changes only qa records. Throughput change 2 (30 Nov): each journey file the merged PR adds or changes
//     (tests/journeys/j_<n>.ts, still on main) walks too, named by "journey file", even when no item is named: a journey
//     that lands after its item's merge no longer waits for a dispatch by hand. At most 20. No
//     fixtures: they ran on the PR; the comment counts real journeys only. walk-report.yml posts the result.
//   * nightly (QA-J1, P-919; journey scorecard §C-4): every R1 row whose Status is Works in qa/CAPABILITIES.md (the file
//     given, main's in nightly.yml), mapped to its journey as item-proof.mjs journeyOf (R1.40 -> j_38), one entry a
//     journey (its rows together). A Works row with no j_<n>.ts is an entry too, "no journey", that fails (P-405), never
//     skipped, except the rows in NO_JOURNEY_YET (Lead 26's ruling, 5 Dec: the 14 Works rows with no journey on that day):
//     listed in the plan's reason and the nightly summary as "no journey yet: <rows>", not walked, not failing the run.
//     A row that becomes Works later without a journey is still a FAIL; a listed row whose j_<n>.ts lands walks as usual.
//     The rows in PROVEN_ELSEWHERE (NIGHTLY-RED-1211: proven only by a keyed walk or a deploy) are not walked either,
//     journey or not: "proven elsewhere: <row> in <workflow>" in the reason and the warning, "proven in <workflow>" in the
//     report (red nights 0, listed in proven_elsewhere). No cap on the plan: the entries go in batches of 20, one nightly job a batch. No fixtures (walks.yml's
//     own self-test proves the machinery). `verdict` judges one walk.json (exit 0 and no FAIL step, else FAIL: a FAIL
//     step fails the nightly job, unlike push); `nightly-report` writes walks-nightly.json (nightly.yml uploads it as the
//     artifact "walks-nightly"; nothing is written to qa/): rows (row, journey, verdict, run id, sha) and the nights each
//     row has been red, counted from the previous scheduled night's file (`previous-night` picks that run: see below).
//   * The fixtures j_0_fails and j_0_throws join every non-empty pull_request and dispatch matrix (the workflow's own
//     self-test). Zero journeys and no machinery change: an empty matrix with a reason; walks.yml then skips the walk
//     job and the check passes.
// Usage (from the repository root):
//   node <studio>/tools/walk-plan.mjs --event pull_request|workflow_dispatch|push --journeys <dir> [--want "j_6 9"]
//        [--changed <file of changed paths>] [--body-file <PR body>] [--title-file <PR title>] [--pr <n>] [--sha <s>]
//   → stdout {"matrix":[{name,file,expect[,items,via]}],"reason":"...","warn":"..."[,"pr","sha"]}; exit 1 on a refusal.
//   node <studio>/tools/walk-plan.mjs --event nightly --journeys <dir> --capabilities <qa/CAPABILITIES.md> [--sha <s>]
//   → stdout {"matrix":[{batch,names,rows}],"entries":[{name,items,journey}],"reason","warn","sha"}; exit 1 on a refusal.
//   node <studio>/tools/walk-plan.mjs verdict --walk <walk.json> [--name j_6]   prints PASS or FAIL; exit 0 PASS, 1 FAIL.
//   node <studio>/tools/walk-plan.mjs nightly-report --plan <plan.json> --results <dir> --run-id <id> --sha <s>
//        [--previous <last night's walks-nightly.json>]   → stdout walks-nightly.json (<dir>/<journey>/walk.json read).
//   node <studio>/tools/walk-plan.mjs previous-night --runs <runs.json> --run-id <this run> [--now <ISO>]
//   → stdout the id of the newest scheduled, completed nightly run other than this one, started 12-36 h before now
//     (else nothing): only the night before counts, never a hand-started run or an older night across a gap.
//   node <studio>/tools/walk-plan.mjs comment --plan <plan.json> --results <dir> --run-id <id> --run-url <u> --sha <s>
//        [--attempt <n>]
//   → stdout the merged PR's comment (walk-report.yml): per journey PASS (exit 0 and no FAIL step) or FAIL with its
//     PASS/FAIL/HELD step counts, from <dir>/walk-result-<journey>/walk.json; a journey with no walk.json is FAIL ("no
//     result"); a plan entry not shaped as a journey id with R1 ids is not shown (named as such). Exit 3 and nothing
//     printed when the plan walked nothing or names no PR.
//   node <studio>/tools/walk-plan.mjs selftest   the rules on a made-up tree (walks.yml runs it first, every run).
// Test: studio/tests/check_walk_plan.ts. No dependency (the plan job installs nothing); US$0.
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { join, resolve, dirname, relative, sep } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { detect, journeyOf } from "./item-proof.mjs";

export const CAP = 20;
/** What the app and its journeys run: walks.yml's pull_request paths without walks.yml itself (check_walk_plan W10). */
const PROTO = "ai-workers/problem-1-pathway-setup-and-form-filling/prototype";
export const APP = [`${PROTO}/studio/`, `${PROTO}/contracts/`, `${PROTO}/p2/`, `${PROTO}/p5/`];
const ID = /^j_([1-9]\d{0,2})$/;
const posix = (p) => p.split(sep).join("/");
const byNum = (a, b) => Number(a.slice(2)) - Number(b.slice(2));

/** Repository-relative files a journey reads through relative imports, itself included (followed through, bounded). */
export function importsOf(file, root) {
  const seen = new Set(), todo = [resolve(root, file)];
  while (todo.length && seen.size < 2000) {
    const f = todo.pop();
    if (seen.has(f) || !existsSync(f) || !statSync(f).isFile()) continue;
    seen.add(f);
    if (!/\.(m|c)?(t|j)sx?$/.test(f)) continue;
    const text = readFileSync(f, "utf8");
    for (const m of text.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)["'](\.{1,2}\/[^"']+)["']/g)) {
      const base = resolve(dirname(f), m[1]);
      const hit = [base, base.replace(/\.(m?)js$/, ".$1ts"), `${base}.ts`, `${base}.tsx`, `${base}.mjs`, `${base}.js`, join(base, "index.ts")].find((c) => existsSync(c) && statSync(c).isFile());
      if (hit) todo.push(hit);
    }
  }
  return new Set([...seen].map((f) => posix(relative(root, f))));
}

/** The walk machinery: proved by the failing fixtures, never a reason to walk every journey that imports it. */
export function machinery(jdir) {
  const d = posix(jdir).replace(/\/$/, ""), studio = d.replace(/\/tests\/journeys$/, "");
  return (f) => f === ".github/workflows/walks.yml" || f === `${studio}/tools/walk-plan.mjs` || f === `${studio}/tests/check_journey_recording.ts`
    || f === `${studio}/tools/item-proof.mjs` || [`${d}/walk.mjs`, `${d}/record.ts`, `${d}/video-size.ts`].includes(f) || f.startsWith(`${d}/fixtures/`);
}

/** The R1 items a PR title names, any kind of PR: "R1.29", "(R1 row 42)" (item-proof.mjs claim's reading). */
export function titleItems(title) {
  const t = String(title ?? ""), ids = new Set([...t.matchAll(/\bR1\.([1-9]\d{0,2})(?![\d.]*\d)/g)].map((m) => `R1.${m[1]}`));
  for (const m of t.matchAll(/\(R1 row ([1-9]\d{0,2})\)/gi)) ids.add(`R1.${m[1]}`);
  return [...ids].sort((a, b) => Number(a.slice(3)) - Number(b.slice(3)));
}

/** A qa lane's PR, by its title's first word ("qa:", as /qa titles its PRs): LR-055 walks its named items on main. */
export const isQaTitle = (title) => /^\s*qa\s*:/i.test(String(title ?? ""));

/** push to main: the merged PR's named items' journeys (see the header). */
function pushPlan({ d, all, title, body, changed, pr }) {
  const named = new Map(), add = (i, via) => named.set(i, named.has(i) && named.get(i) !== via ? "title and Completes" : via);
  for (const i of titleItems(title)) add(i, "title");
  for (const i of detect(body).items) add(i, "Completes");
  const who = pr ? `#${pr}` : "this push";
  if (!pr) return { matrix: [], reason: "skipped: this push to main is no PR's merge commit (a direct push): nothing to walk", warn: "" };
  const ch = changed.map((f) => f.trim()).filter(Boolean), app = ch.filter((f) => APP.some((a) => f.startsWith(a)));
  const own = all.filter((id) => ch.includes(`${d}/${id}.ts`));   // journey files the PR adds or changes, still on main
  if (!named.size && !own.length) return { matrix: [], reason: `skipped: ${who}'s title names no R1 item, its body has no Completes line and it changes no journey file`, warn: "" };
  const items = [...named.keys()].sort((a, b) => Number(a.slice(3)) - Number(b.slice(3)));
  const qa = isQaTitle(title);
  if (!app.length && !qa && !own.length) return { matrix: [], reason: `skipped: ${who} names ${items.join(" ")} but changes nothing the app or a journey runs (${ch.length} file(s), none under studio/, contracts/, p2/ or p5/): main's walk is as before`, warn: "" };
  const by = new Map(), why = [];
  for (const item of items) {
    const id = journeyOf(item).replace(/^tests\/journeys\/|\.ts$/g, "");
    if (!all.includes(id)) { why.push(`${item} (${named.get(item)}): no ${id}.ts on main, nothing to walk`); continue; }
    const e = by.get(id) ?? { name: id, file: id, expect: "pass", items: [], via: [] };
    e.items.push(item); e.via.push(named.get(item)); by.set(id, e);
  }
  for (const id of own) { const e = by.get(id) ?? { name: id, file: id, expect: "pass", items: [], via: [] }; e.via.push("journey file"); by.set(id, e); }
  let matrix = [...by.values()].sort((a, b) => byNum(a.name, b.name)).map((e) => ({ ...e, items: e.items.join(" "), via: [...new Set(e.via)].join(", ") }));
  for (const e of matrix) why.push(`${e.name}: ${e.items || "its own file changed"} (${e.via})`);
  let warn = "";
  if (matrix.length > CAP) { warn = `${matrix.length} journeys named (over ${CAP}): walking the first ${CAP}; not walked: ${matrix.slice(CAP).map((e) => e.name).join(" ")}`; matrix = matrix.slice(0, CAP); }
  if (!matrix.length) return { matrix, reason: `skipped: ${who}: ${why.join("; ")}`, warn };
  const how = !app.length ? "a qa PR changing only records (LR-055): main as it stands" : "no fixtures: they ran on the PR";
  return { matrix, reason: `${matrix.length} journey(s) of ${who} on main's head (${how}): ${why.join("; ")}`, warn };
}

/** The R1 rows whose Status cell (the 4th) is Works, from qa/CAPABILITIES.md's text, in row order (P-314: qa sets it). */
export function worksRows(text) {
  const rows = [];
  for (const line of String(text ?? "").split(/\r?\n/)) {
    const c = line.split("|").map((x) => x.trim());
    if (c.length < 6 || !/^R1\.[1-9]\d{0,2}$/.test(c[1])) continue;
    if (/^Works\b/.test(c[4]) && !rows.includes(c[1])) rows.push(c[1]);
  }
  return rows.sort((a, b) => Number(a.slice(3)) - Number(b.slice(3)));
}

/** Lead 26's ruling (5 Dec 2026): the Works rows with no journey on that day. Listed, not failing; frozen (only shrinks). */
export const NO_JOURNEY_YET = Object.freeze(["R1.2", "R1.11", "R1.12", "R1.14", "R1.16", "R1.47", "R1.63", "R1.73", "R1.80", "R1.82", "R1.83", "R1.84", "R1.99", "R1.101"]);

/** NIGHTLY-RED-1211 (Lead's OK asked on the PR): the Works rows whose proof cannot run on a nightly machine, each with the
 *  workflow that proves it. j_57 and j_91 walk keyed only in walks-stripe.yml (environment stripe-test, main only); with no
 *  key here j_91 prints its steps HELD and j_57 FAILs them, so the nightly was red on them every night by design. R1.1 is
 *  hosting in Canada, proven by deploy.yml's staging smoke (P-988), not by a local walk. Listed in the plan's reason and
 *  the report as "proven in <where>", not walked, not failing. Frozen: a row leaves only by a Lead ruling. */
export const PROVEN_ELSEWHERE = Object.freeze({
  "R1.1": "deploy.yml (staging smoke, P-988)",
  "R1.57": "walks-stripe.yml (j_57 keyed, test mode)",
  "R1.91": "walks-stripe.yml (j_91 keyed, test mode)",
});

/** nightly (QA-J1): every Works row's journey, no cap, in batches of `size` (see the header). */
export function nightlyPlan({ d, all, caps, sha = "", size = CAP, yet = NO_JOURNEY_YET, elsewhere = PROVEN_ELSEWHERE }) {
  const rows = worksRows(caps);
  if (!rows.length) throw new Error("nightly: no R1 row with Status Works in the capabilities file (wrong file, or the table moved)");
  const by = new Map();
  for (const row of rows) {
    const id = journeyOf(row).replace(/^tests\/journeys\/|\.ts$/g, "");
    const e = by.get(id) ?? { name: id, items: [], journey: all.includes(id) };
    e.items.push(row); by.set(id, e);
  }
  const away = (e) => e.items.every((r) => Object.hasOwn(elsewhere, r));
  const entries = [...by.values()].sort((a, b) => byNum(a.name, b.name)).map((e) => ({ ...e, items: e.items.join(" "),
    ...(away(e) ? { elsewhere: [...new Set(e.items.map((r) => elsewhere[r]))].join("; ") } : !e.journey && e.items.every((r) => yet.includes(r)) ? { yet: true } : {}) }));
  const walked = entries.filter((e) => !e.yet && !e.elsewhere), matrix = [];
  for (let i = 0; i < walked.length; i += size) {
    const b = walked.slice(i, i + size);
    matrix.push({ batch: String(matrix.length + 1), names: b.map((e) => e.name).join(" "), rows: b.map((e) => e.items).join(" ") });
  }
  const none = entries.filter((e) => !e.journey && !e.yet && !e.elsewhere), later = entries.filter((e) => e.yet).flatMap((e) => e.items.split(" "));
  const away2 = entries.filter((e) => e.elsewhere).map((e) => `${e.items} in ${e.elsewhere}`);
  const reason = `${rows.length} Works row(s) -> ${walked.length} journey entr${walked.length === 1 ? "y" : "ies"} in ${matrix.length} batch(es) of up to ${size}`
    + (none.length ? `; ${none.length} with no journey file, each a FAIL ("no journey", P-405): ${none.map((e) => `${e.items} (${e.name})`).join(", ")}` : "")
    + (later.length ? `; no journey yet: ${later.join(" ")} (Lead 26's ruling: listed, not walked, not failing)` : "")
    + (away2.length ? `; proven elsewhere: ${away2.join(", ")} (NIGHTLY-RED-1211: listed, not walked, not failing)` : "");
  const warn = [none.length ? `Works rows with no journey (FAIL, P-405): ${none.map((e) => e.items).join(" ")}` : "", later.length ? `no journey yet: ${later.join(" ")}` : "", away2.length ? `proven elsewhere: ${away2.join(", ")}` : ""].filter(Boolean).join("; ");
  return { matrix, entries, reason, warn, sha: String(sha || "") };
}

/** One walk.json's verdict: PASS only with exit 0, no FAIL step, no HELD step (P-405: a HELD line is never green; Copilot on
 *  #5092) and a PASS count. */
export function walkVerdict(w) {
  if (!w || typeof w !== "object") return "FAIL (no result)";
  if (!(w.exit === 0 && w.fail === 0 && Number.isInteger(w.pass))) return "FAIL";
  return w.held === 0 || w.held === undefined ? "PASS" : "FAIL (held)";
}

/** walks-nightly.json from a nightly plan, the walks' walk.json files and last night's file (red_nights counts nights). */
export function nightlyReport({ plan, results, runId, sha, previous = null, date = new Date().toISOString() }) {
  if (!plan || !Array.isArray(plan.entries)) throw new Error("nightly-report: no nightly plan (entries)");
  const prev = new Map();
  for (const r of Array.isArray(previous?.rows) ? previous.rows : []) {
    if (r && /^R1\.[1-9]\d{0,2}$/.test(String(r.row)) && Number.isInteger(r.red_nights) && r.red_nights >= 0) prev.set(r.row, r.red_nights);
  }
  const rows = [];
  for (const e of plan.entries) {
    if (!ID.test(String(e.name))) continue;
    let verdict = e.elsewhere ? `proven in ${e.elsewhere}` : e.yet ? "no journey yet" : "FAIL (no journey)";
    if (e.journey && !e.elsewhere) {
      let w = null;
      try { w = JSON.parse(readFileSync(join(results, e.name, "walk.json"), "utf8")); } catch { w = null; }
      verdict = walkVerdict(w);
    }
    for (const row of String(e.items).split(" ").filter((r) => /^R1\.[1-9]\d{0,2}$/.test(r))) {
      const red = verdict === "PASS" || verdict === "no journey yet" || !!e.elsewhere ? 0 : (prev.get(row) ?? 0) + 1;
      rows.push({ row, journey: e.name, verdict, run_id: String(runId), sha: String(sha), red_nights: red });
    }
  }
  rows.sort((a, b) => Number(a.row.slice(3)) - Number(b.row.slice(3)));
  const red_twice = rows.filter((r) => r.red_nights >= 2).map((r) => r.row);
  return { run_id: String(runId), sha: String(sha), date, pass: rows.filter((r) => r.verdict === "PASS").length, fail: rows.filter((r) => r.verdict.startsWith("FAIL")).length,
    no_journey_yet: rows.filter((r) => r.verdict === "no journey yet").map((r) => r.row), proven_elsewhere: rows.filter((r) => r.verdict.startsWith("proven in ")).map((r) => r.row), red_twice, rows };
}

/** The night before's run id from nightly.yml's runs list (GitHub's /runs JSON), or "": scheduled runs only (a hand-started
 *  full nightly is no night), the newest one only (no fall-back across a gap), started 12-36 h before `now`. */
export function previousNight({ runs, runId, now = new Date().toISOString() }) {
  const t = Date.parse(now), list = (Array.isArray(runs?.workflow_runs) ? runs.workflow_runs : [])
    .filter((r) => r && r.event === "schedule" && r.status === "completed" && /^[1-9]\d{0,14}$/.test(String(r.id)) && String(r.id) !== String(runId) && Number.isFinite(Date.parse(r.created_at)) && Date.parse(r.created_at) < t)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  if (!list.length) return "";
  const age = (t - Date.parse(list[0].created_at)) / 3_600_000;
  return age >= 12 && age <= 36 ? String(list[0].id) : "";
}

/** The plan. Throws Error(reason) on a refusal. */
export function walkPlan({ event, jdir, want = "", changed = [], body = "", title = "", pr = "", sha = "", caps = null, root = process.cwd() }) {
  const d = posix(jdir).replace(/\/$/, "");
  const all = existsSync(resolve(root, d)) ? readdirSync(resolve(root, d)).map((f) => f.replace(/\.ts$/, "")).filter((f) => ID.test(f)).sort(byNum) : [];
  let ids = [], why = [], warn = "";
  if (event === "nightly") {
    if (caps === null) throw new Error("nightly: --capabilities <qa/CAPABILITIES.md> is required");
    return nightlyPlan({ d, all, caps, sha });
  }
  if (event === "push") {
    if (pr && !/^[1-9]\d{0,6}$/.test(String(pr))) throw new Error(`pr: not a PR number: ${pr}`);
    return { ...pushPlan({ d, all, title, body, changed, pr: String(pr || "") }), pr: String(pr || ""), sha: String(sha || "") };
  }
  if (event === "workflow_dispatch") {
    if (want.length > 200) throw new Error("journeys: at most 200 characters");
    const words = want.split(/\s+/).filter(Boolean);
    if (!words.length) { ids = all; why.push(`every journey (${all.length})`); }
    else {
      for (const w of words) {
        const m = w.match(/^(?:j_)?([1-9]\d{0,2})$/);
        if (!m) throw new Error(`journeys: '${w}' is not j_<n> or <n>`);
        if (!all.includes(`j_${m[1]}`)) throw new Error(`journeys: no ${d}/j_${m[1]}.ts`);
        ids.push(`j_${m[1]}`);
      }
      ids = [...new Set(ids)].sort(byNum); why.push(`the journeys named: ${ids.join(" ")}`);
    }
    if (ids.length > CAP) throw new Error(`journeys: at most ${CAP} on a dispatch (${ids.length} asked; name them, e.g. "j_6 j_9")`);
  } else if (event === "pull_request") {
    const ch = new Set(changed.map((f) => f.trim()).filter(Boolean)), isMach = machinery(d), keep = new Set();
    for (const id of all) {
      if (ch.has(`${d}/${id}.ts`)) keep.add(id);
      const hit = [...importsOf(`${d}/${id}.ts`, root)].filter((f) => ch.has(f) && !isMach(f));
      if (hit.length) { ids.push(id); why.push(`${id}: the PR changes ${hit.slice(0, 3).join(", ")}${hit.length > 3 ? ` and ${hit.length - 3} more` : ""}`); }
    }
    const det = detect(body);
    for (const item of det.items) {
      const id = journeyOf(item).replace(/^tests\/journeys\/|\.ts$/g, "");
      if (!all.includes(id)) { why.push(`${item} (Completes line): no ${id}.ts on this head, nothing to walk (item-proof fails it at the merge)`); continue; }
      if (!ids.includes(id)) ids.push(id);
      keep.add(id); why.push(`${id}: Completes: ${item}`);
    }
    ids.sort(byNum);
    const mach = [...ch].filter(isMach);
    if (!ids.length && !mach.length) return { matrix: [], reason: `skipped: this PR changes no journey file and nothing a journey imports, and its body completes no R1 item with a journey (${ch.size} file(s) changed)${why.length ? `; ${why.join("; ")}` : ""}`, warn };
    if (mach.length) why.push(`the walk machinery changed (${mach.slice(0, 3).join(", ")}${mach.length > 3 ? " …" : ""}): the failing fixtures prove it`);
    if (ids.length > CAP) {
      const skipped = ids.filter((id) => !keep.has(id));
      ids = ids.filter((id) => keep.has(id));
      warn = `${ids.length + skipped.length} journeys touched (over ${CAP}): walking only the ${ids.length} whose own file changed or that a Completes line names; skipped (reached through imports only): ${skipped.join(" ")}`;
      why.push(`over ${CAP}: ${skipped.length} import-only journey(s) skipped (see the warning)`);
    }
  } else throw new Error(`event: ${event} is not pull_request, workflow_dispatch, push or nightly`);
  const matrix = ids.map((id) => ({ name: id, file: id, expect: "pass" }));
  for (const f of ["j_0_fails", "j_0_throws"]) matrix.push({ name: f, file: `${d}/fixtures/${f}.ts`, expect: "fail" });
  return { matrix, reason: `${ids.length} journey(s) and the 2 failing fixtures: ${why.join("; ")}`, warn };
}

/** The merged PR's comment from a push plan and its walks' walk.json files (walk-report.yml). null: nothing to post. */
const VIA = /^(title|Completes|title and Completes|journey file)(, (title|Completes|title and Completes|journey file))*$/;
/** A plan entry the comment may show: walks' artifact is data, so its values must be what pushPlan writes (review m3);
 *  no item only for a journey walked because its own file changed. */
const shaped = (j) => !!j && ID.test(String(j.name)) && VIA.test(String(j.via))
  && (/^R1\.[1-9]\d{0,2}( R1\.[1-9]\d{0,2})*$/.test(String(j.items)) || (j.items === "" && String(j.via).split(", ").includes("journey file")));
export function walkComment({ plan, results, runId, runUrl, sha, attempt = "" }) {
  if (!plan || !Array.isArray(plan.matrix) || !plan.matrix.length || !/^[1-9]\d{0,6}$/.test(String(plan.pr ?? ""))) return null;
  const bad = plan.matrix.filter((j) => !shaped(j)).length, good = plan.matrix.filter(shaped);
  if (!good.length) return null;
  const rows = good.map((j) => {
    let w = null;
    try { w = JSON.parse(readFileSync(join(results, `walk-result-${j.name}`, "walk.json"), "utf8")); } catch { w = null; }
    const num = (v) => (Number.isInteger(v) ? v : null);
    const ok = !!w && w.exit === 0 && w.fail === 0 && num(w.pass) !== null;
    return { j, w, verdict: !w ? "FAIL (no result)" : ok ? "PASS" : "FAIL", ok };
  });
  const passed = rows.filter((r) => r.ok).length, failed = rows.length - passed, cell = (v) => (Number.isInteger(v) ? String(v) : "-");
  const clean = (t) => String(t).replace(/[\r\n]+/g, " ").replace(/`/g, "'").slice(0, 240);
  const out = [
    `## Walks on merge (ENF-733, P-733): ${passed} PASS, ${failed} FAIL of ${rows.length} journey${rows.length === 1 ? "" : "s"}`,
    "",
    `Walked on main \`${String(sha).slice(0, 9)}\` (this PR's merge commit) by walks run [${runId}](${runUrl})${/^[1-9]\d{0,3}$/.test(String(attempt)) ? `, attempt ${attempt}` : ""}.`,
    "",
    "| Journey | Item (named by) | Verdict | PASS | FAIL | HELD | Exit | Seconds |",
    "|---|---|---|---|---|---|---|---|",
    ...rows.map(({ j, w, verdict }) => `| ${j.name} | ${j.items || "-"} (${j.via ?? "-"}) | ${verdict} | ${cell(w?.pass)} | ${cell(w?.fail)} | ${cell(w?.held)} | ${cell(w?.exit)} | ${cell(w?.seconds)} |`),
  ];
  const lines = rows.flatMap(({ j, w }) => (Array.isArray(w?.failed) ? w.failed.slice(0, 5).map((l) => `${j.name}: ${clean(l)}`) : []));
  const none = rows.filter((r) => !r.w).map((r) => r.j.name);
  if (lines.length) out.push("", "First failing steps (up to 5 a journey):", "```", ...lines, "```");
  if (none.length) out.push("", `No walk.json for ${none.join(" ")}: the walk ended before its verdict (see the run).`);
  if (plan.warn) out.push("", `Note: ${clean(plan.warn)}`);
  if (bad) out.push("", `${bad} plan entr${bad === 1 ? "y" : "ies"} not shown: not a journey id with R1 items (see the run).`);
  out.push("", `Recordings: the run's artifacts walk-<journey>-${sha} (video, trace, a screenshot per step; kept 30 days). This is the journey walk only; an item on a Completes line also gets item-proof's verdict (pack, suites, journey). qa reads this comment instead of waiting for a dispatch.`);
  return out.join("\n") + "\n";
}

/** The rules on a made-up tree; returns failure lines (empty: all hold). */
export function selftest() {
  const root = mkdtempSync(join(tmpdir(), "walk-plan-")), J = "s/tests/journeys", out = [];
  const put = (f, t) => { mkdirSync(dirname(join(root, f)), { recursive: true }); writeFileSync(join(root, f), t); };
  try {
    put(`${J}/j_1.ts`, `import { a } from "../../lib/a.ts";\nimport { r } from "./record.ts";\n`);
    put("s/lib/a.ts", `export { b } from "./b";\nconst c = await import("./c.js");\n`); put("s/lib/b.ts", "export const b = 1;\n"); put("s/lib/c.ts", "export const c = 1;\n");
    put(`${J}/record.ts`, "export const r = 1;\n"); put(`${J}/walk.mjs`, ""); put(`${J}/fixtures/j_0_fails.ts`, "");
    put("s/lib/shared.ts", "export const s = 1;\n");
    for (let n = 2; n <= 25; n++) put(`${J}/j_${n}.ts`, `import { r } from "./record.ts";\nimport { s } from "../../lib/shared.ts";\n`);
    const names = (p) => p.matrix.map((m) => m.name).join(" "), t = (name, c, got) => { if (!c) out.push(`${name}: ${JSON.stringify(got).slice(0, 300)}`); };
    const pr = (changed, body = "") => walkPlan({ event: "pull_request", jdir: J, changed, body, root });
    const refused = (f) => { try { f(); return ""; } catch (e) { return e.message; } };
    let p = pr(["s/lib/b.ts"]);
    t("T1 a PR changing a file a journey imports (through a second file) walks that journey and the fixtures", names(p) === "j_1 j_0_fails j_0_throws", p);
    p = pr(["s/lib/c.ts"]);
    t("T1b a dynamic import(\"./c.js\") of a TypeScript file c.ts is followed", names(p) === "j_1 j_0_fails j_0_throws", p);
    const r0 = refused(() => walkPlan({ event: "workflow_dispatch", jdir: J, want: "1 ".repeat(101), root }));
    t("T9b a dispatch input over 200 characters is refused", /at most 200 characters/.test(r0), r0);
    p = pr([`${J}/j_2.ts`], "Done when: x\nCompletes: R1.3\n```\nCompletes: R1.4\n```\n");
    t("T2 a changed journey plus the Completes line's journey; a fenced Completes line is no claim", names(p) === "j_2 j_3 j_0_fails j_0_throws", p);
    p = pr(["s/README.md", "s/web/x.tsx"]);
    t("T3 nothing a journey reads changed: an empty matrix with a reason", p.matrix.length === 0 && /^skipped: /.test(p.reason), p);
    p = pr([`${J}/record.ts`, `${J}/walk.mjs`]);
    t("T4 the walk machinery changed (record.ts is imported by all 25): the fixtures only", names(p) === "j_0_fails j_0_throws" && /machinery/.test(p.reason), p);
    const many = Array.from({ length: 24 }, (_, i) => `${J}/j_${i + 2}.ts`);
    p = pr(many);
    t("T5 a PR changing 24 journeys' own files walks all 24 (own files are never skipped; the count never fails), with a warning", p.matrix.length === 26 && /over 20/.test(p.warn) && /skipped \(reached through imports only\): $/.test(p.warn), { n: p.matrix.length, warn: p.warn });
    p = pr(["s/lib/shared.ts", `${J}/j_5.ts`], "Completes: R1.7\n");
    const skip = Array.from({ length: 24 }, (_, i) => `j_${i + 2}`).filter((j) => j !== "j_5" && j !== "j_7").join(" ");
    t("T5b over 20 through a shared import (24): only the own-file journey and the Completes one walk; the 22 others are listed as skipped", names(p) === "j_5 j_7 j_0_fails j_0_throws" && p.warn.endsWith(`skipped (reached through imports only): ${skip}`) && /24 journeys touched \(over 20\): walking only the 2/.test(p.warn), p);
    p = pr(["s/lib/shared.ts"]);
    t("T5c 24 through a shared import alone: none of them walks (all skipped by name), the fixtures still do, the plan does not fail", names(p) === "j_0_fails j_0_throws" && /walking only the 0/.test(p.warn), p);
    p = pr([], "Completes: R1.99\n");
    t("T6 a Completes item with no journey file is named in the reason, nothing walked", p.matrix.length === 0 && /^skipped: /.test(p.reason) && /R1\.99 \(Completes line\): no j_99\.ts/.test(p.reason), p);
    const r1 = refused(() => walkPlan({ event: "workflow_dispatch", jdir: J, want: "", root }));
    t("T7 a dispatch of every journey (25) is refused: at most 20 on a dispatch", /at most 20/.test(r1), r1);
    p = walkPlan({ event: "workflow_dispatch", jdir: J, want: "2 j_1 j_2", root });
    t("T8 a dispatch naming journeys walks them, sorted and once each, and the fixtures", names(p) === "j_1 j_2 j_0_fails j_0_throws", p);
    const r2 = refused(() => walkPlan({ event: "workflow_dispatch", jdir: J, want: "*", root })), r3 = refused(() => walkPlan({ event: "workflow_dispatch", jdir: J, want: "j_77", root }));
    t("T9 a dispatch input that is not j_<n> or <n>, or names no file, is refused", /not j_<n>/.test(r2) && /no s\/tests\/journeys\/j_77\.ts/.test(r3), [r2, r3]);
    // ENF-733: push to main, the merged PR's named items (title or Completes), only when it changes what the app runs.
    const app = `${APP[0]}api/src/x.ts`, push = (title, body, changed, pr = "7") => walkPlan({ event: "push", jdir: J, title, body, changed, pr, sha: "a".repeat(40), root });
    p = push("runtime: R1.3 — part 2 (R1 row 5); not R1.4.2", "", [app]);
    t("T10 a merged PR whose title names R1.3 and (R1 row 5) walks j_3 and j_5 on main, no fixtures; R1.4.2 is no item", names(p) === "j_3 j_5" && p.matrix[0].items === "R1.3" && p.matrix[0].via === "title" && p.pr === "7", p);
    p = push("screens: R1.2 x", "Completes: R1.2, R1.6\n", [app]);
    t("T11 title and Completes: each journey once, named by both or by Completes", names(p) === "j_2 j_6" && p.matrix[0].via === "title and Completes" && p.matrix[1].via === "Completes", p);
    p = push("qa: R1.3 re-run on main", "", ["records-elsewhere/notes.md"]);
    t("T12 a qa PR naming R1.3 that changes only qa records walks j_3 on main's head (LR-055), saying why", names(p) === "j_3" && p.matrix[0].items === "R1.3" && /a qa PR changing only records \(LR-055\)/.test(p.reason), p);
    const p12 = [push("records: R1.3 notes", "", ["records-elsewhere/notes.md"]), push("Fix qa: R1.3 wording", "", ["records-elsewhere/notes.md"]), push("QA : R1.99 rerun", "", ["records-elsewhere/notes.md"])];
    t("T12b any other PR naming R1.3 that changes nothing the app runs walks nothing (\"qa:\" only as the title's first word); a qa PR's item with no journey is named", p12[0].matrix.length === 0 && /changes nothing the app or a journey runs/.test(p12[0].reason) && p12[1].matrix.length === 0 && /changes nothing the app/.test(p12[1].reason) && p12[2].matrix.length === 0 && /R1\.99 \(title\): no j_99\.ts on main/.test(p12[2].reason), p12);
    const p13 = [push("tooling: no item", "", [app]), push("runtime: R1.99", "", [app]), push("runtime: R1.3", "", [app], "")];
    t("T13 no item named, an item with no journey on main, or a push that merged no PR: nothing walked, each with its reason", p13.every((q) => q.matrix.length === 0) && /names no R1 item/.test(p13[0].reason) && /R1\.99 \(title\): no j_99\.ts on main/.test(p13[1].reason) && /no PR's merge commit/.test(p13[2].reason), p13);
    const rdir = join(root, "results"); put("results/walk-result-j_3/walk.json", JSON.stringify({ exit: 0, pass: 9, fail: 0, held: 1, seconds: 80, failed: [] }));
    put("results/walk-result-j_5/walk.json", JSON.stringify({ exit: 1, pass: 4, fail: 2, held: 0, seconds: 90, failed: ["FAIL W2 the `total` is 0\nmore"] }));
    const plan14 = push("runtime: R1.3, R1.5 and R1.6", "", [app]), c = walkComment({ plan: plan14, results: rdir, runId: "123", runUrl: "https://x/runs/123", sha: "b".repeat(40) }) ?? "";
    t("T14 the comment: 1 PASS 2 FAIL of 3, the run id and link, each journey's step counts, a missing walk.json is FAIL, failing steps fenced",
      /^## Walks on merge \(ENF-733, P-733\): 1 PASS, 2 FAIL of 3 journeys\n/.test(c) && c.includes("run [123](https://x/runs/123)") && c.includes("| j_3 | R1.3 (title) | PASS | 9 | 0 | 1 | 0 | 80 |")
      && c.includes("| j_5 | R1.5 (title) | FAIL | 4 | 2 | 0 | 1 | 90 |") && c.includes("| j_6 | R1.6 (title) | FAIL (no result) |") && c.includes("```\nj_5: FAIL W2 the 'total' is 0 more\n```"), c);
    t("T15 no comment for a plan that walked nothing or names no PR", walkComment({ plan: p13[0], results: rdir, runId: "1", runUrl: "u", sha: "s" }) === null && walkComment({ plan: { ...plan14, pr: "" }, results: rdir, runId: "1", runUrl: "u", sha: "s" }) === null, "");
    put("results/walk-result-j_6/walk.json", JSON.stringify({ exit: 0, pass: 7, fail: 2, held: 0, seconds: 50, failed: [] }));
    const c16 = walkComment({ plan: plan14, results: rdir, runId: "9", runUrl: "u", sha: "s", attempt: "2" }) ?? "";
    t("T16 exit 0 with FAIL steps is FAIL, never PASS (item-proof's review m4); the attempt is named", c16.includes("| j_6 | R1.6 (title) | FAIL | 7 | 2 |") && /run \[9\]\(u\), attempt 2\./.test(c16), c16);
    const forged = { ...plan14, matrix: [{ name: "../../etc", file: "x", expect: "pass", items: "R1.3", via: "title" }, { name: "j_3", file: "j_3", expect: "pass", items: "R1.3 <img>", via: "title" }, { name: "j_5", file: "j_5", expect: "pass", items: "R1.5", via: "@someone" }, plan14.matrix[0]] };
    const c17 = walkComment({ plan: forged, results: rdir, runId: "9", runUrl: "u", sha: "s" }) ?? "";
    t("T17 plan entries not shaped as a journey id, R1 ids and a fixed \"named by\" are not shown, only counted", /: 1 PASS, 0 FAIL of 1 journey\n/.test(c17) && c17.includes("3 plan entries not shown") && !/etc|<img>|@someone/.test(c17), c17);
    // Throughput change 2: a merged PR changing a journey file walks it on main, item named or not.
    const p19 = [push("qa: journey j_4 for R1.4", "", [`${J}/j_4.ts`]), push("tooling: no item", "", [`${J}/j_4.ts`, `${J}/j_99.ts`]), push("runtime: R1.3", "", [app, `${J}/j_3.ts`, `${J}/j_6.ts`])];
    t("T19 a merged PR adding or changing j_<n>.ts walks it on main (named by \"journey file\"), with no item named too; a journey file not on main is not walked; an item's journey whose file also changed is one entry",
      names(p19[0]) === "j_4" && p19[0].matrix[0].via === "title, journey file" && names(p19[1]) === "j_4" && p19[1].matrix[0].items === "" && p19[1].matrix[0].via === "journey file"
      && names(p19[2]) === "j_3 j_6" && p19[2].matrix[0].via === "title, journey file" && p19[2].matrix[1].items === "", p19);
    put("results/walk-result-j_4/walk.json", JSON.stringify({ exit: 0, pass: 3, fail: 0, held: 0, seconds: 20, failed: [] }));
    const c19 = walkComment({ plan: p19[1], results: rdir, runId: "5", runUrl: "u", sha: "s" }) ?? "";
    t("T19b the comment shows a journey-file walk with \"-\" as its item; an item-less entry not named by \"journey file\" is not shown", c19.includes("| j_4 | - (journey file) | PASS | 3 | 0 | 0 | 0 | 20 |")
      && walkComment({ plan: { ...p19[1], matrix: [{ ...p19[1].matrix[0], via: "title" }] }, results: rdir, runId: "5", runUrl: "u", sha: "s" }) === null, c19);
    for (let n = 1; n <= 25; n++) put(`${J}/j_${n}.ts`, "");
    const p18 = push(`runtime: ${Array.from({ length: 25 }, (_, i) => `R1.${i + 1}`).join(", ")}`, "", [app]);
    t("T18 a merged PR naming 25 items walks the first 20 and warns naming the rest", p18.matrix.length === 20 && /25 journeys named \(over 20\): walking the first 20; not walked: j_21 j_22 j_23 j_24 j_25$/.test(p18.warn), { n: p18.matrix.length, warn: p18.warn });
    // QA-J1 (P-919): nightly, every Works row's journey in batches of 20; a Works row with no journey is a FAIL entry.
    for (let n = 26; n <= 45; n++) put(`${J}/j_${n}.ts`, "");
    const capsRow = (n, st) => `| R1.${n} | ${n} Something | Module | ${st} | x | y | z | e |`;
    const caps = ["| # | Map row | Module | Status | Tested on | Case side | Done when | Evidence |", "|---|---|---|---|---|---|---|---|",
      ...Array.from({ length: 45 }, (_, i) => capsRow(i + 1, i + 1 === 7 ? "Partial" : "Works")), capsRow(38, "Works"), capsRow(40, "Works"), capsRow(46, "Not built"), capsRow(47, "Works"),
      "| R1.48 | Works mentioned in a cell only | M | Partial | Works | x | y | z |", "| C1.1 | not R1 | M | Works | x | y | z | e |"].join("\n");
    const ny = nightlyPlan({ d: J, all: readdirSync(join(root, J)).map((f) => f.replace(/\.ts$/, "")).filter((f) => ID.test(f)), caps, sha: "e".repeat(40), yet: [], elsewhere: {} });
    const flat = ny.matrix.flatMap((b) => b.names.split(" "));
    t("T20 nightly: 45 Works rows (R1.7 Partial, R1.46 Not built, R1.48 Works only in another cell, C1.1 not R1) -> 44 journeys (R1.38 and R1.40 share j_38), batches of 20, 20, 4, no fixtures, no cap",
      ny.matrix.length === 3 && ny.matrix.map((b) => b.names.split(" ").length).join(",") === "20,20,4" && flat.length === 44 && new Set(flat).size === 44 && !flat.includes("j_7") && !flat.includes("j_40") && !flat.includes("j_46") && !flat.includes("j_48")
      && !flat.some((f) => f.startsWith("j_0")) && ny.entries.find((e) => e.name === "j_38")?.items === "R1.38 R1.40" && ny.matrix[0].batch === "1" && ny.sha === "e".repeat(40), ny.matrix);
    const nj = ny.entries.find((e) => e.name === "j_47");
    t("T21 nightly: a Works row with no j_<n>.ts (R1.47) is in the plan as an entry with journey false, named in the reason and the warning (P-405), never skipped",
      flat.includes("j_47") && nj?.journey === false && nj.items === "R1.47" && /no journey/.test(ny.reason) && /R1\.47 \(j_47\)/.test(ny.reason) && /R1\.47/.test(ny.warn) && ny.entries.filter((e) => !e.journey).length === 1, ny);
    const r4 = refused(() => walkPlan({ event: "nightly", jdir: J, root })), r5 = refused(() => walkPlan({ event: "nightly", jdir: J, caps: "no table here", root }));
    t("T22 nightly with no capabilities file, or one with no Works row, is refused", /--capabilities/.test(r4) && /no R1 row with Status Works/.test(r5), [r4, r5]);
    const ny2 = nightlyPlan({ d: J, all: readdirSync(join(root, J)).map((f) => f.replace(/\.ts$/, "")).filter((f) => ID.test(f)), caps: caps + "\n" + capsRow(49, "Works"), yet: ["R1.47", "R1.3"], elsewhere: {} });
    const flat2 = ny2.matrix.flatMap((b) => b.names.split(" "));
    t("T26 Lead 26's ruling: a listed row with no journey (R1.47) is not walked and is named \"no journey yet\", not failing; a listed row whose journey exists (R1.3) walks as usual; a row that becomes Works with no journey and is not listed (R1.49) is still a FAIL entry",
      !flat2.includes("j_47") && ny2.entries.find((e) => e.name === "j_47")?.yet === true && /no journey yet: R1\.47 /.test(ny2.reason) && flat2.includes("j_3") && flat2.includes("j_49")
      && ny2.entries.find((e) => e.name === "j_49")?.journey === false && !ny2.entries.find((e) => e.name === "j_49")?.yet && /R1\.49 \(j_49\)/.test(ny2.reason), ny2);
    const rep2 = nightlyReport({ plan: { entries: [{ name: "j_47", items: "R1.47", journey: false, yet: true }] }, results: root, runId: "1", sha: "s", previous: { rows: [{ row: "R1.47", red_nights: 1 }] }, date: "d" });
    t("T26b the report: a \"no journey yet\" row is neither FAIL nor red (red nights 0), listed in no_journey_yet", rep2.rows[0].verdict === "no journey yet" && rep2.rows[0].red_nights === 0 && rep2.fail === 0 && rep2.no_journey_yet.join() === "R1.47" && !rep2.red_twice.length, rep2);
    t("T23 a walk's verdict: exit 0, no FAIL and no HELD step is PASS; a HELD step is FAIL (held) (P-405); a FAIL step with exit 0 is FAIL; a non-zero exit is FAIL; no walk.json is FAIL (no result)",
      walkVerdict({ exit: 0, pass: 3, fail: 0, held: 0 }) === "PASS" && walkVerdict({ exit: 0, pass: 3, fail: 0, held: 1 }) === "FAIL (held)" && walkVerdict({ exit: 0, pass: 3, fail: 0, held: "1" }) === "FAIL (held)" && walkVerdict({ exit: 0, pass: 3, fail: 1 }) === "FAIL" && walkVerdict({ exit: 1, pass: 3, fail: 0 }) === "FAIL" && walkVerdict(null) === "FAIL (no result)", "");
    const nres = join(root, "nres"), small = nightlyPlan({ d: J, all: readdirSync(join(root, J)).map((f) => f.replace(/\.ts$/, "")).filter((f) => ID.test(f)), yet: [], elsewhere: {}, caps: [capsRow(2, "Works"), capsRow(38, "Works"), capsRow(40, "Works"), capsRow(47, "Works"), capsRow(3, "Works")].join("\n") });
    put("nres/j_2/walk.json", JSON.stringify({ exit: 0, pass: 5, fail: 0 })); put("nres/j_38/walk.json", JSON.stringify({ exit: 0, pass: 5, fail: 2 }));
    const prevNight = { rows: [{ row: "R1.2", red_nights: 3 }, { row: "R1.38", red_nights: 1 }, { row: "R1.40", red_nights: 0 }, { row: "R1.47", red_nights: 1 }, { row: "R1.3", red_nights: "x" }] };
    const rep = nightlyReport({ plan: small, results: nres, runId: "77", sha: "f".repeat(40), previous: prevNight, date: "d" });
    const v = Object.fromEntries(rep.rows.map((r) => [r.row, `${r.journey} ${r.verdict} ${r.red_nights}`]));
    t("T24 nightly-report: one row per Works row (row, journey, verdict, run id, sha); PASS resets red nights; red last night and red tonight is 2 (red_twice, a qa bug); a row's first red is 1; no journey and no walk.json are FAILs; a malformed previous count is 0",
      v["R1.2"] === "j_2 PASS 0" && v["R1.38"] === "j_38 FAIL 2" && v["R1.40"] === "j_38 FAIL 1" && v["R1.47"] === "j_47 FAIL (no journey) 2" && v["R1.3"] === "j_3 FAIL (no result) 1"
      && rep.rows.every((r) => r.run_id === "77" && r.sha === "f".repeat(40)) && rep.red_twice.join(" ") === "R1.38 R1.47" && rep.pass === 1 && rep.fail === 4, rep);
    const run = (id, event, at, status = "completed") => ({ id, event, status, created_at: at });
    const now = "2026-12-06T21:00:00Z", runs = { workflow_runs: [run(9, "schedule", "2026-12-06T20:40:00Z"), run(8, "workflow_dispatch", "2026-12-06T18:00:00Z"), run(7, "schedule", "2026-12-05T20:40:00Z"), run(6, "schedule", "2026-12-04T20:40:00Z")] };
    const pn = [previousNight({ runs, runId: 9, now }), previousNight({ runs: { workflow_runs: runs.workflow_runs.filter((r) => r.id !== 7) }, runId: 9, now }), previousNight({ runs: { workflow_runs: [run(8, "workflow_dispatch", "2026-12-05T20:00:00Z")] }, runId: 9, now }), previousNight({ runs: { workflow_runs: [run(7, "schedule", "2026-12-05T20:40:00Z", "in_progress")] }, runId: 9, now }), previousNight({ runs: null, runId: 9, now })];
    t("T25 previous-night: the newest scheduled, completed run other than this one, 12-36 h old (run 7); a hand-started run never counts; no fall-back across a gap to an older night (run 6 is 48 h old: none); unfinished or no runs: none",
      pn.join(",") === "7,,,," , pn);
    // NIGHTLY-RED-1211: a row proven in another workflow (PROVEN_ELSEWHERE) is listed, not walked, not failing, never red;
    // an entry walks when any of its rows is not listed (R1.38 and R1.40 share j_38: listing R1.40 alone keeps j_38 walked).
    const ny3 = nightlyPlan({ d: J, all: readdirSync(join(root, J)).map((f) => f.replace(/\.ts$/, "")).filter((f) => ID.test(f)), caps: caps + "\n" + capsRow(49, "Works"), yet: [], elsewhere: { "R1.5": "walks-stripe.yml (keyed)", "R1.49": "deploy.yml", "R1.40": "x.yml" } });
    const flat3 = ny3.matrix.flatMap((b) => b.names.split(" "));
    const rep3 = nightlyReport({ plan: ny3, results: root, runId: "3", sha: "s", previous: { rows: [{ row: "R1.5", red_nights: 4 }, { row: "R1.49", red_nights: 1 }] }, date: "d" });
    const v3 = Object.fromEntries(rep3.rows.map((r) => [r.row, `${r.verdict}|${r.red_nights}`]));
    t("T27 proven elsewhere: R1.5 (journey on disk) and R1.49 (none) are not walked, named in the reason with their workflow, not a FAIL entry; j_38 still walks (R1.38 is not listed); the report says \"proven in <where>\", red nights 0, listed in proven_elsewhere; the real list names R1.1, R1.57, R1.91 only",
      !flat3.includes("j_5") && !flat3.includes("j_49") && flat3.includes("j_38") && /proven elsewhere: R1\.5 in walks-stripe\.yml \(keyed\), R1\.49 in deploy\.yml/.test(ny3.reason) && !/R1\.49 \(j_49\)/.test(ny3.reason)
      && v3["R1.5"] === "proven in walks-stripe.yml (keyed)|0" && v3["R1.49"] === "proven in deploy.yml|0" && !rep3.red_twice.includes("R1.5") && rep3.proven_elsewhere.join() === "R1.5,R1.49"
      && /proven elsewhere: R1\.5 in walks-stripe\.yml \(keyed\), R1\.49 in deploy\.yml/.test(ny3.warn)
      && JSON.stringify(PROVEN_ELSEWHERE) === JSON.stringify({ "R1.1": "deploy.yml (staging smoke, P-988)", "R1.57": "walks-stripe.yml (j_57 keyed, test mode)", "R1.91": "walks-stripe.yml (j_91 keyed, test mode)" })
      && Object.isFrozen(PROVEN_ELSEWHERE), { reason: ny3.reason, warn: ny3.warn, v3 });
  } finally { rmSync(root, { recursive: true, force: true }); }
  return out;
}

function main(argv) {
  const [cmd] = argv, opt = {};
  for (let i = ["selftest", "comment", "verdict", "nightly-report", "previous-night"].includes(cmd) ? 1 : 0; i < argv.length; i++) if (argv[i].startsWith("--")) opt[argv[i].slice(2)] = argv[++i] ?? "";
  if (cmd === "selftest") { const f = selftest(); for (const l of f) console.log(`FAIL  walk-plan ${l}`); console.log(f.length ? `walk-plan self-test: ${f.length} failed` : "PASS  walk-plan self-test: T1-T27 hold (with T1b, T5b, T5c, T9b, T12b, T19b, T26b)"); return f.length ? 1 : 0; }
  const file = (k) => (opt[k] && existsSync(opt[k]) ? readFileSync(opt[k], "utf8") : "");
  if (cmd === "comment") {
    let plan = null; try { plan = JSON.parse(file("plan")); } catch { plan = null; }
    const c = walkComment({ plan, results: opt.results ?? "", runId: opt["run-id"] ?? "", runUrl: opt["run-url"] ?? "", sha: opt.sha ?? "", attempt: opt.attempt ?? "" });
    if (c === null) { console.error("nothing to post: the plan walked nothing or names no PR"); return 3; }
    process.stdout.write(c); return 0;
  }
  if (cmd === "verdict") {
    let w = null; try { w = JSON.parse(file("walk")); } catch { w = null; }
    const v = walkVerdict(w), name = ID.test(String(opt.name ?? "")) ? `${opt.name}: ` : "";
    console.log(`${v === "PASS" ? "PASS" : "FAIL"}  ${name}${v}${w ? ` (exit ${w.exit}, ${w.pass} PASS, ${w.fail} FAIL, ${w.held} HELD)` : ""}`);
    return v === "PASS" ? 0 : 1;
  }
  if (cmd === "previous-night") {
    let runs = null; try { runs = JSON.parse(file("runs")); } catch { runs = null; }
    const id = previousNight({ runs, runId: opt["run-id"] ?? "", now: opt.now || new Date().toISOString() });
    if (id) console.log(id);
    return 0;
  }
  if (cmd === "nightly-report") {
    let plan = null, previous = null;
    try { plan = JSON.parse(file("plan")); } catch { plan = null; }
    try { previous = JSON.parse(file("previous")); } catch { previous = null; }
    try { console.log(JSON.stringify(nightlyReport({ plan, results: opt.results ?? "", runId: opt["run-id"] ?? "", sha: opt.sha ?? "", previous }), null, 1)); return 0; }
    catch (e) { console.error(e.message); return 1; }
  }
  if (opt.event === "nightly" && !(opt.capabilities && existsSync(opt.capabilities))) { console.error("nightly: --capabilities <qa/CAPABILITIES.md> is required (and must exist)"); return 1; }
  try {
    const p = walkPlan({ event: opt.event, jdir: opt.journeys, want: opt.want ?? "", changed: opt.changed ? readFileSync(opt.changed, "utf8").split("\n") : [], body: file("body-file"), title: file("title-file").trim(), pr: opt.pr ?? "", sha: opt.sha ?? "", caps: opt.event === "nightly" ? file("capabilities") : null });
    console.log(JSON.stringify(p)); return 0;
  } catch (e) { console.error(e.message); return 1; }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
