// A274, QA-702, QA-698: walks.yml on a pull request walks only the journeys the PR touches (their files or what they
// import) plus those its "Completes: R1.n" line names; the 20 cap stays for dispatches; zero journeys skips the walk
// job with a reason. Checks tools/walk-plan.mjs's self-test (a made-up tree), the real tree (more than 20 journeys: a PR
// changing one journey walks that one, never "journeys: at most 20"), and walks.yml's shape. No server; US$0.
// ENF-733 (P-733, W10-W13): a merge to main walks the merged PR's named journeys (title or Completes) on main's head,
// and walk-report.yml, main's code with the only write token, posts the run id and the PASS/FAIL counts on that PR.
// QA-J1 (P-919, W15-W16): nightly.yml walks every Works row's journey in batches of 20; a FAIL step fails the job; a Works
// row with no journey is a FAIL entry (P-405).
// Run from prototype/:
//   tsx studio/tests/check_walk_plan.ts
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { walkPlan, CAP, APP, importsOf, worksRows, NO_JOURNEY_YET, PROVEN_ELSEWHERE } from "../tools/walk-plan.mjs";
import { journeyOf } from "../tools/item-proof.mjs";

const ROOT = join(import.meta.dirname, "..", "..", "..", "..", "..");
const J = "ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/journeys";
const TOOL = join(import.meta.dirname, "..", "tools", "walk-plan.mjs");
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

const st = spawnSync("node", [TOOL, "selftest"], { encoding: "utf8" });
ok("W1 walk-plan.mjs selftest (T1-T9: imports followed, Completes read, machinery walks the fixtures only, no PR cap, dispatch cap and input checks; T10-T19: the push plan and the comment; T20-T27: nightly plan, verdict, report, previous night, no journey yet, proven elsewhere) exits 0", st.status === 0 && /T1-T27 hold/.test(st.stdout), st.stdout + st.stderr);

const real = readdirSync(join(ROOT, J)).filter((f) => /^j_[1-9]\d*\.ts$/.test(f));
const p = walkPlan({ event: "pull_request", jdir: J, changed: [`${J}/j_6.ts`], body: "Done when: x\n", root: ROOT });
ok(`W2 QA-702 on this tree (${real.length} journeys, over ${CAP}): a PR changing j_6.ts walks j_6 and the two fixtures, no refusal`, real.length > CAP && p.matrix.map((m: { name: string }) => m.name).join(" ") === "j_6 j_0_fails j_0_throws", p);
const z = walkPlan({ event: "pull_request", jdir: J, changed: ["somewhere/else/not-read-by-a-journey.txt"], root: ROOT });
ok("W3 a PR touching no journey and nothing one imports: empty matrix, a \"skipped:\" reason", z.matrix.length === 0 && /^skipped: /.test(z.reason), z);
let refused = ""; try { walkPlan({ event: "workflow_dispatch", jdir: J, want: "", root: ROOT }); } catch (e) { refused = (e as Error).message; }
ok("W4 a dispatch of every journey on this tree is still refused at 20", /at most 20/.test(refused), refused);

const y = readFileSync(join(ROOT, ".github", "workflows", "walks.yml"), "utf8"), code = y.replace(/^\s*#.*$/gm, "");
const plan = code.slice(code.indexOf("\n  plan:"), code.indexOf("\n  walk:")), walk = code.slice(code.indexOf("\n  walk:"));
ok("W5 the plan step runs the self-test first, then walk-plan.mjs (no shell copy of the rule, no \"at most 20\" left in the workflow)",
  /walk-plan\.mjs" selftest/.test(plan) && /walk-plan\.mjs" --event "\$EVENT"/.test(plan) && plan.indexOf("selftest") < plan.indexOf('--event "$EVENT"') && !/at most 20/.test(code), plan.slice(0, 1600));
ok("W6 on a pull_request the changed files come from the PR's file list under pipefail (both sides of a rename), the body only through env and a file",
  /pulls\/\$PR\/files/.test(plan) && /previous_filename/.test(plan) && /set -o pipefail/.test(plan) && /BODY: \$\{\{ github\.event\.pull_request\.body \}\}/.test(plan) && /--body-file/.test(plan) && /pull-requests: read/.test(plan) && !/run:[^\n]*github\.event\.pull_request\.body/.test(code));
ok("W7 an empty matrix skips the walk job (the check passes) and the reason goes to the summary",
  /needs: plan\s*\n\s*if: \$\{\{ needs\.plan\.outputs\.matrix != '\[\]' \}\}/.test(walk) && /reason[\s\S]*GITHUB_STEP_SUMMARY/.test(plan));

// Review round 1 (Major): the trigger must start walks for every file a journey reads, or the import rule never runs.
const STUDIO = "ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/";
const paths = [...y.slice(y.indexOf("    paths:"), y.indexOf("permissions:")).matchAll(/^\s*- (\S+)$/gm)].map((m) => m[1]);
const covers = (f: string) => paths.some((g) => g === f || (g.endsWith("/**") && f.startsWith(g.slice(0, -2))));
const read = [...new Set(real.flatMap((f) => [...importsOf(`${J}/${f}`, ROOT)]))], missed = read.filter((f) => !covers(f));
ok(`W8 walks.yml's pull_request paths cover every file the ${real.length} journeys read (${read.length} files): a PR changing any of them starts the plan`, read.length > real.length && !missed.length && covers(`${STUDIO}api/src/front-office/firm-seed.ts`), { paths, missed: missed.slice(0, 5) });

// Lead 17 on #2860: at most 20 on a PR. Past 20, only own-file and Completes journeys walk; the rest are skipped by name
// in a warning; the count never fails the plan. Real tree: tests/runtime/api.ts and front-office/firm-seed.ts reach
// more than 20 journeys through imports; j_6's own file changes; Completes: R1.40 names j_38.
const shared = [`${STUDIO}tests/runtime/api.ts`, `${STUDIO}api/src/front-office/firm-seed.ts`];
const touched = real.filter((f) => [...importsOf(`${J}/${f}`, ROOT)].some((x) => shared.includes(x))).length;
let big: { matrix: { name: string }[]; warn: string } | null = null, bigErr = "";
try { big = walkPlan({ event: "pull_request", jdir: J, changed: [...shared, `${J}/j_6.ts`], body: "Done when: x\nCompletes: R1.40\n", root: ROOT }); } catch (e) { bigErr = (e as Error).message; }
ok(`W9 over 20 on a PR (${touched} journeys reached through two shared files): walks j_6 (own file) and j_38 (Completes: R1.40) only, warns naming the skipped ones, never fails`,
  touched > CAP && !bigErr && big?.matrix.map((m) => m.name).join(" ") === "j_6 j_38 j_0_fails j_0_throws" && /over 20\): walking only the 2 /.test(big.warn) && /skipped \(reached through imports only\): j_\d/.test(big.warn) && !/\bj_6\b|\bj_38\b/.test(big.warn.split("skipped")[1] ?? ""), bigErr || big);

// ENF-733: walks on merge. W10 the push plan on this tree; W11 walks.yml's push shape; W12 walk-report.yml's shape.
const appFile = `${STUDIO}api/src/front-office/firm-seed.ts`, ids = (q: { matrix: { name: string }[] }) => q.matrix.map((m) => m.name).join(" ");
const m1 = walkPlan({ event: "push", jdir: J, title: "runtime: R1.29 — FO-9b part 3", body: "Completes: R1.40\n", changed: [appFile], pr: "3174", sha: "c".repeat(40), root: ROOT });
const m2 = walkPlan({ event: "push", jdir: J, title: "qa: R1.29 re-run on main (25/25)", changed: ["records-elsewhere/notes.md"], pr: "3516", root: ROOT });
const m3 = walkPlan({ event: "push", jdir: J, title: "records: R1.29 notes", changed: ["records-elsewhere/notes.md"], pr: "3517", root: ROOT });
const pathsApp = paths.filter((g) => g !== ".github/workflows/walks.yml").map((g) => g.replace(/\*\*$/, ""));
ok("W10 on this tree a merged PR naming R1.29 (title) and R1.40 (Completes) walks j_29 and j_38 only, no fixtures; a qa PR changing only records and naming R1.29 walks j_29 (LR-055); any other records PR naming it walks nothing; APP equals walks.yml's paths",
  ids(m1) === "j_29 j_38" && m1.pr === "3174" && m1.matrix[1].items === "R1.40" && ids(m2) === "j_29" && /LR-055/.test(m2.reason) && m3.matrix.length === 0 && /changes nothing the app/.test(m3.reason) && JSON.stringify(pathsApp) === JSON.stringify(APP), { m1, m2, m3, pathsApp, APP });
const onPush = /\n  push:\s*\n\s*branches: \[main\]/.test(code) && !/\n  push:[\s\S]*?branches: \[(?!main\])/.test(code);
const planIf = (plan.match(/\n    if: (.*)/) ?? [])[1] ?? "";
ok("W11 walks.yml runs on a push to main: the plan finds the merged PR from this commit (commits/$SHA/pulls, merged, merge_commit_sha, base main; the fallback checks merged and merge_commit_sha too), reads title and body into files, passes --event push with --pr; the walk checks out this commit; the plan kept on every push, walk.json on a push; on a push a FAIL step never fails the job (review M1); no write scope in walks.yml",
  onPush && /github\.event_name == 'push'/.test(planIf) && /commits\/\$SHA\/pulls/.test(plan) && /merge_commit_sha == \\"\$SHA\\" and \.base\.ref == \\"main\\"/.test(plan)
  && /pulls\/\$n" --jq "select\(\.merged_at != null and \.merge_commit_sha == \\"\$SHA\\"\) \| \.number"/.test(plan)
  && /continue-on-error: \$\{\{ matrix\.j\.expect == 'fail' \|\| github\.event_name == 'push' \}\}/.test(walk)
  && /--title-file "\$RUNNER_TEMP\/title\.txt" --pr "\$PRN"/.test(plan) && /echo "pr=\$PRN"/.test(plan) && /pr: \$\{\{ steps\.p\.outputs\.pr \}\}/.test(code)
  && /if: github\.event_name == 'push'\s*\n\s*uses: actions\/upload-artifact@[0-9a-f]{40} # v4\.\d+\.\d+\s*\n\s*with: \{ name: walk-plan,/.test(plan)
  && /if: always\(\) && github\.event_name == 'push'\s*\n\s*uses: actions\/upload-artifact@[0-9a-f]{40} # v4\.\d+\.\d+\s*\n\s*with:\s*\n\s*name: walk-result-\$\{\{ matrix\.j\.name \}\}\s*\n\s*path: \$\{\{ runner\.temp \}\}\/walk\/walk\.json/.test(walk)
  && /- if: github\.event_name != 'pull_request'\s*\n\s*uses: actions\/checkout@[0-9a-f]{40} # v4\.\d+\.\d+\s*\n/.test(walk) && !/:\s*write\b/.test(code), { planIf, onPush });
const r = readFileSync(join(ROOT, ".github", "workflows", "walk-report.yml"), "utf8"), rc = r.replace(/^\s*#.*$/gm, "");
ok("W12 walk-report.yml: main's copy on walks' completed runs, only for a push to main of this repository; write scopes on its one job only; main's checkout without the token; artifacts from that run; the PR checked as merged with that commit before one comment",
  /on:\s*\n\s*workflow_run:\s*\n\s*workflows: \[walks\]\s*\n\s*types: \[completed\]/.test(rc) && !/\n  (push|pull_request|pull_request_target|issue_comment|workflow_dispatch):/.test(rc)
  && /\npermissions: \{\}/.test(rc) && /if: \$\{\{ github\.event\.workflow_run\.event == 'push' && github\.event\.workflow_run\.head_branch == 'main' && github\.event\.workflow_run\.head_repository\.full_name == github\.repository \}\}/.test(rc)
  && /permissions: \{ contents: read, actions: read, pull-requests: write, issues: write \}/.test(rc) && (rc.match(/write/g) ?? []).length === 2
  && /uses: actions\/checkout@[0-9a-f]{40} # v4\.\d+\.\d+\s*\n\s*with: \{ persist-credentials: false \}/.test(rc) && !/\bref:/.test(rc) && (rc.match(/run-id: "\$\{\{ github\.event\.workflow_run\.id \}\}"/g) ?? []).length === 2
  && /\[\[ "\$PR" =~ \^\[1-9\]\[0-9\]\{0,6\}\$ \]\]/.test(rc) && /merge_commit_sha == "'"\$SHA"'"/.test(rc) && /\n\s*\[ "\$m" = true \] \|\| \{ [^}\n]*exit 1; \}\n/.test(rc) && rc.indexOf('[ "$m" = true ]') < rc.indexOf("issues/$PR/comments")
  && /walk-plan\.mjs" comment --plan/.test(rc) && /--attempt "\$ATTEMPT"/.test(rc) && !/secrets\./.test(rc)
  // review m4: a download that failed is red (exit 1), never "merged no PR"; the paths read are the paths downloaded to
  && /id: plan\s*\n\s*continue-on-error: true\s*\n\s*uses: actions\/download-artifact@[0-9a-f]{40} # v4\.\d+\.\d+\s*\n\s*with: \{ name: walk-plan, path: "\$\{\{ runner\.temp \}\}\/walk-data\/plan"/.test(rc)
  && /id: results\s*\n\s*continue-on-error: true\s*\n\s*uses: actions\/download-artifact@[0-9a-f]{40} # v4\.\d+\.\d+\s*\n\s*with: \{ pattern: "walk-result-\*", path: "\$\{\{ runner\.temp \}\}\/walk-data\/results"/.test(rc)
  && /d="\$RUNNER_TEMP\/walk-data"/.test(rc) && /--plan "\$d\/plan\/plan\.json" --results "\$d\/results"/.test(rc)
  && /if \[ "\$PLAN_DL" != success \] \|\| \[ ! -f "\$d\/plan\/plan\.json" \]; then\n[^\n]*exit 1\n\s*fi/.test(rc) && /\[ "\$RESULTS_DL" = success \] \|\| \{ [^}\n]*exit 1; \}/.test(rc)
  && /PLAN_DL: "\$\{\{ steps\.plan\.outcome \}\}", RESULTS_DL: "\$\{\{ steps\.results\.outcome \}\}"/.test(rc) && !/run:[^\n]*\$\{\{/.test(rc) && !/\$\{\{[^}]*(head_branch|display_title|head_commit)[^}]*\}\}/.test(rc.replace(/\n    if: .*/, "")), rc.slice(0, 800));
// W13: the comment walk-report.yml posts, built here from two made-up walk.json files and one missing.
const tmp = mkdtempSync(join(tmpdir(), "walk-report-"));
try {
  mkdirSync(join(tmp, "walk-result-j_29")); writeFileSync(join(tmp, "walk-result-j_29", "walk.json"), JSON.stringify({ exit: 0, pass: 25, fail: 0, held: 0, seconds: 120, failed: [] }));
  const out = spawnSync("node", [TOOL, "comment", "--plan", join(tmp, "plan.json"), "--results", tmp, "--run-id", "45444030492", "--run-url", "https://github.com/o/r/actions/runs/45444030492", "--sha", "c".repeat(40)], { encoding: "utf8", input: "" });
  writeFileSync(join(tmp, "plan.json"), JSON.stringify(m1));
  const c = spawnSync("node", [TOOL, "comment", "--plan", join(tmp, "plan.json"), "--results", tmp, "--run-id", "45444030492", "--run-url", "https://github.com/o/r/actions/runs/45444030492", "--sha", "c".repeat(40)], { encoding: "utf8" });
  ok("W13 walk-plan.mjs comment: no plan exits 3 with nothing printed; with the plan, the headline counts (1 PASS, 1 FAIL of 2), the run id and link, j_29's 25 PASS 0 FAIL, j_38 FAIL (no result)",
    out.status === 3 && out.stdout === "" && c.status === 0 && c.stdout.startsWith("## Walks on merge (ENF-733, P-733): 1 PASS, 1 FAIL of 2 journeys\n") && c.stdout.includes("run [45444030492](https://github.com/o/r/actions/runs/45444030492)")
    && c.stdout.includes("| j_29 | R1.29 (title) | PASS | 25 | 0 | 0 | 0 | 120 |") && c.stdout.includes("| j_38 | R1.40 (Completes) | FAIL (no result) |"), { out: out.status, c: c.stdout + c.stderr });
} finally { rmSync(tmp, { recursive: true, force: true }); }

// Throughput change 2 (30 Nov): a merge that changes tests/journeys walks those journeys. walks.yml's push trigger is main
// with no paths filter (a filter would have to list tests/journeys), and the push plan walks a changed journey file even
// when the PR names no item; comment-run.yml's "/run walks" dispatches with a request, named in the run's title.
const pushOn = (() => { const i = code.indexOf("\n  push:"); return code.slice(i, code.indexOf("\n", code.indexOf("branches:", i)) + 1); })();
const jf = walkPlan({ event: "push", jdir: J, title: "qa: journey for the next item", changed: [`${J}/j_76.ts`], pr: "4400", sha: "d".repeat(40), root: ROOT });
ok("W14 a push to main under tests/journeys starts walks.yml (push: branches [main], no paths or paths-ignore) and its plan walks the changed j_76 on main (\"journey file\"); a dispatch takes a request and names its run by it",
  /\n  push:\s*\n\s*branches: \[main\]/.test(pushOn) && !/paths/.test(code.slice(code.indexOf("\n  push:"), code.indexOf("\npermissions:")))
  && ids(jf) === "j_76" && jf.matrix[0].via === "journey file" && /request:\s*\n\s*description:/.test(code) && /run-name: "\$\{\{ inputs\.request && format\('walks · \{0\}', inputs\.request\) \|\| '' \}\}"/.test(code), { pushOn, jf });

// QA-J1: nightly. W15 the plan on a table built from this tree's journeys; W16 nightly.yml's walks jobs; W17 the verdict CLI.
// The live qa/CAPABILITIES.md is not read here: a suite that reads it turns every qa verdict PR into "code" (change-kind.sh,
// records queue; check-queue-rules.py). The table is built instead from this tree's journeys: a Works row for every j_<n>.ts
// (j_38 also for R1.40, item-proof's SHARED_JOURNEY), every NO_JOURNEY_YET row, a Partial row and a Not built row.
const capRow = (r: string, st: string) => `| ${r} | ${r} row | Module | ${st} | x | y | z | e |`;
const fromJ = real.map((f) => `R1.${f.slice(2, -3)}`).filter((r) => r !== "R1.40" || real.includes("j_38.ts"));
const capsText = ["| # | Map row | Module | Status | Tested on | Case side | Done when | Evidence |", "|---|---|---|---|---|---|---|---|",
  ...fromJ.map((r) => capRow(r, "Works")), capRow("R1.40", "Works"), ...NO_JOURNEY_YET.map((r) => capRow(r, "Works")), capRow("R1.198", "Partial"), capRow("R1.197", "Not built")].join("\n");
const works = worksRows(capsText);
const ny = walkPlan({ event: "nightly", jdir: J, caps: capsText, sha: "a".repeat(40), root: ROOT });
const nNames = ny.matrix.flatMap((b: { names: string }) => b.names.split(" ")), nRows = ny.entries.flatMap((e: { items: string }) => e.items.split(" "));
type NE = { name: string; items: string; journey: boolean; yet?: boolean; elsewhere?: string };
const noJ = (ny.entries as NE[]).filter((e) => !e.journey), expectJ = (r: string) => journeyOf(r).replace(/^tests\/journeys\/|\.ts$/g, "");
const walked = (ny.entries as NE[]).filter((e) => !e.yet && !e.elsewhere);   // NIGHTLY-RED-1211: PROVEN_ELSEWHERE rows are listed, not walked
ok(`W15 nightly on this tree's journeys (a table of ${works.length} Works rows built from them, not the live file): every Works row (${works.length}) is in the plan once, on its journey (R1.40 -> j_38); the walked entries go in batches of at most 20 (${ny.matrix.map((b: { names: string }) => b.names.split(" ").length).join(", ")}), no cap, no fixtures; a Works row with no j_<n>.ts not on Lead 26's list is a FAIL entry in the matrix`,
  works.length > CAP && JSON.stringify([...nRows].sort()) === JSON.stringify([...works].sort()) && nNames.length === new Set(nNames).size && ny.matrix.every((b: { names: string }) => b.names.split(" ").length <= CAP)
  && !nRows.includes("R1.198") && !nRows.includes("R1.197") && JSON.stringify(nNames) === JSON.stringify(walked.map((e) => e.name)) && ny.matrix.length === Math.ceil(walked.length / CAP) && !nNames.some((x: string) => x.startsWith("j_0"))
  && (ny.entries as NE[]).every((e) => e.items.split(" ").every((r) => expectJ(r) === e.name) && e.journey === real.includes(`${e.name}.ts`))
  && (works.includes("R1.40") ? (ny.entries as NE[]).some((e) => e.name === "j_38" && e.items.split(" ").includes("R1.40")) : true)
  && noJ.filter((e) => !e.yet && !e.elsewhere).every((e) => nNames.includes(e.name) && ny.reason.includes(`${e.items} (${e.name})`)), { reason: ny.reason, matrix: ny.matrix });
// Lead 26's ruling (5 Dec): the Works rows with no journey that day are listed as "no journey yet", not walked, not failing;
// a row that becomes Works later with no journey is still a FAIL. W18 on this tree plus a made-up newly Works row.
const yetNow = noJ.filter((e) => e.yet).flatMap((e) => e.items.split(" "));
const fresh = [...Array(200).keys()].map((i) => `R1.${i + 1}`).find((r) => !works.includes(r) && !NO_JOURNEY_YET.includes(r) && !Object.hasOwn(PROVEN_ELSEWHERE, r) && !real.includes(`${expectJ(r)}.ts`) && !(ny.entries as NE[]).some((e) => e.name === expectJ(r))) ?? "R1.199";
const ny3 = walkPlan({ event: "nightly", jdir: J, caps: `${capsText}\n| ${fresh} | made-up | M | Works | x | y | z | e |`, root: ROOT });
const fe = (ny3.entries as NE[]).find((e) => e.items.split(" ").includes(fresh));
// The list as Lead 26 ruled it (5 Dec): pinned here, so adding a row needs a visible test edit (round 3 Nit 2); a row whose
// journey has landed may leave the list (it walks either way). Round 4 Important: W18 must fail if the list is emptied or
// not wired into the plan, so every listed row with no journey file must be in yetNow and the set must not be empty.
const RULED = ["R1.2", "R1.11", "R1.12", "R1.14", "R1.16", "R1.47", "R1.63", "R1.73", "R1.80", "R1.82", "R1.83", "R1.84", "R1.99", "R1.101"];
const listedNoFile = NO_JOURNEY_YET.filter((r) => !real.includes(`${expectJ(r)}.ts`));
ok(`W18a NO_JOURNEY_YET is Lead 26's list or a subset of it (${NO_JOURNEY_YET.length} of ${RULED.length}), and the ${listedNoFile.length} listed rows with no journey file are all marked "no journey yet" by the plan's default wiring`,
  NO_JOURNEY_YET.every((r) => RULED.includes(r)) && listedNoFile.length > 0 && listedNoFile.every((r) => yetNow.includes(r)) && listedNoFile.every((r) => !nNames.includes(expectJ(r))), { NO_JOURNEY_YET, listedNoFile, yetNow });
ok(`W18 Lead 26's ruling on this tree: the ${yetNow.length} listed Works rows with no journey (${yetNow.join(" ")}) are named "no journey yet" in the reason, not walked, not a FAIL; a row that becomes Works with no journey (${fresh}, made up) is still a FAIL entry in the matrix`,
  yetNow.every((r) => NO_JOURNEY_YET.includes(r)) && noJ.filter((e) => e.yet).every((e) => !nNames.includes(e.name)) && (yetNow.length === 0 || ny.reason.includes(`no journey yet: ${yetNow.join(" ")}`))
  && !!fe && fe.journey === false && !fe.yet && ny3.matrix.flatMap((b: { names: string }) => b.names.split(" ")).includes(fe.name) && ny3.reason.includes(`${fresh} (${fe.name})`) && Object.isFrozen(NO_JOURNEY_YET), { yetNow, fresh, fe, reason: ny3.reason });
// NIGHTLY-RED-1211 (review round 1, Nit 4): the plan's default wiring uses PROVEN_ELSEWHERE: on this tree's table, every
// listed row whose journey exists is marked elsewhere and not walked (j_57 and j_91 today), and the reason names them.
const listedJ = Object.keys(PROVEN_ELSEWHERE).filter((r) => works.includes(r)).map(expectJ);
ok(`W18b PROVEN_ELSEWHERE is wired into the plan by default: ${listedJ.join(" ") || "none"} on this tree's table are marked elsewhere, not walked, and named in the reason`,
  listedJ.length > 0 && listedJ.every((j) => (ny.entries as NE[]).find((e) => e.name === j)?.elsewhere && !nNames.includes(j)) && /proven elsewhere: /.test(ny.reason), { listedJ, reason: ny.reason });
const n = readFileSync(join(ROOT, ".github", "workflows", "nightly.yml"), "utf8"), nc = n.replace(/^\s*#.*$/gm, "");
const job = (name: string) => { const i = nc.indexOf(`\n  ${name}:`); const j = nc.slice(i + 1).search(/\n  [a-z][a-z-]*:\n/); return i < 0 ? "" : nc.slice(i, j < 0 ? undefined : i + 1 + j); };
const wp = job("walks-plan"), wk = job("walks"), wr = job("walks-report");
ok("W16 nightly.yml: walks-plan runs the self-test then --event nightly on qa/CAPABILITIES.md (full nightly only); walks takes the batches as its matrix (fail-fast off), JOURNEY_STRICT=1, no continue-on-error, a FAIL verdict or a missing journey sets st=1 and the step exits $st; walks-report writes walks-nightly.json from last night's artifact and fails on red 2 nights; uploads overwrite on a re-run; the previous night is the newest scheduled run only; read-only tokens",
  /needs: plan\s*\n\s*if: \$\{\{ needs\.plan\.outputs\.caps == '\[\]' \}\}/.test(wp) && /walk-plan\.mjs" selftest\n[\s\S]*walk-plan\.mjs" --event nightly --journeys "\$S\/tests\/journeys" --capabilities "\$P\/qa\/CAPABILITIES\.md"/.test(wp)
  && /needs: walks-plan/.test(wk) && /b: \$\{\{ fromJSON\(needs\.walks-plan\.outputs\.matrix\) \}\}/.test(wk) && /fail-fast: false/.test(wk) && /JOURNEY_STRICT: "1"/.test(wk) && !/continue-on-error/.test(wk)
  && /walk-plan\.mjs" verdict --walk "\$out\/walk\.json" --name "\$n"\) \|\| \{ st=1;/.test(wk) && /no journey \(P-405\)"; st=1; continue; fi/.test(wk) && /\n\s*exit "\$st"\n/.test(wk)
  && /needs: \[walks-plan, walks\]/.test(wr) && /if: \$\{\{ always\(\) && needs\.walks-plan\.result == 'success' \}\}/.test(wr) && /nightly-report --plan[\s\S]*--previous "\$prev"/.test(wr) && /name: walks-nightly, path:/.test(wr) && /-n walks-nightly/.test(wr)
  && /\[ ! -f "\$RUNNER_TEMP\/red" \]/.test(wr)
  // review round 1: every upload of a fixed name overwrites (a re-run uploads again); results always upload (marker file);
  // the previous night is the newest scheduled run, picked by walk-plan.mjs previous-night (no loop over older runs).
  && /name: walks-nightly-plan, path: [^\n]*overwrite: true/.test(wp) && /name: walks-nightly, path: [^\n]*overwrite: true/.test(wr) && /name: walks-nightly-results-[\s\S]*?overwrite: true/.test(wk)
  && /batch-(\$\{\{ matrix\.b\.batch \}\}|\$BATCH)\.txt/.test(wk) && /walks-nightly-results-[\s\S]*?if-no-files-found: error/.test(wk)
  && /runs\?branch=main&event=schedule&status=completed/.test(wr) && /walk-plan\.mjs" previous-night --runs/.test(wr) && !/for id in/.test(wr) && ![wp, wk, wr].some((x) => /:\s*write\b/.test(x)), { wp: wp.slice(0, 300), wk: wk.slice(0, 300), wr: wr.slice(0, 300) });
const tv = mkdtempSync(join(tmpdir(), "walk-verdict-"));
try {
  writeFileSync(join(tv, "pass.json"), JSON.stringify({ exit: 0, pass: 4, fail: 0, held: 0 })); writeFileSync(join(tv, "failstep.json"), JSON.stringify({ exit: 0, pass: 4, fail: 1, held: 0 }));
  const v = (f: string) => spawnSync("node", [TOOL, "verdict", "--walk", join(tv, f), "--name", "j_6"], { encoding: "utf8" });
  const [a, b, c] = [v("pass.json"), v("failstep.json"), v("missing.json")];
  ok("W17 the walks job's verdict: PASS exits 0; a FAIL step (even with exit 0) exits 1, so the job fails; no walk.json exits 1 (no result)",
    a.status === 0 && /^PASS  j_6: PASS/.test(a.stdout) && b.status === 1 && /^FAIL  j_6: FAIL \(exit 0, 4 PASS, 1 FAIL/.test(b.stdout) && c.status === 1 && /no result/.test(c.stdout), [a.stdout, b.stdout, c.stdout]);
} finally { rmSync(tv, { recursive: true, force: true }); }

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
