Title: screens: R1.35, PL-14, PL-6 — TEST-FLAKES-C: the checks that fail on a second run wait on the copy's own state (QA-799, QA-1118, QA-1117)

Test only: 3 files under `studio/tests/`. No app code, schema, contract or shared file. US$0, live AI off.

## Explainer
What changed: three checks that broke when run a second time, or on a copy someone had already used, now read the copy's state first and expect what that state means. No retry and no timer is added. j_35 (Contacts import, R1.35) reads how many imports and owner confirmations the firm already has before it walks. On a used copy it expects the earlier imports in the list instead of the empty page, and it expects the confirmation not to be asked again. The PL-14 check resets a copy that holds a Structure but no release before it loads the sample, as PL-1's and PL-20's checks do. The PL-6 capture reads `name=… port=…`, as its usage line says, and still reads the positional form.
Why: the founder's ask TEST-FLAKES-C: one PR of the retry-only or not-re-runnable test checks, each fixed with a wait on a real condition.
What could break: nothing in the app. A check could now fail where it used to pass by luck; that would be a real fault.

## Plan
Read each named BUGS row and its check on origin/main (3bc0a01d70). Skip files that open PRs touch. Where main already has the fix, change nothing. For each remaining class: fix the check, show a test line that passes on the branch, and run main's check on the same kind of copy to show it fails (the mutation).

| Row | Check | On main | This PR |
|---|---|---|---|
| QA-799 | journeys/j_35.ts W1, W3 | a second run on one copy: 19/21 (W1 wants the empty state, W3 wants the confirmation asked again) | reads `plat_import_batch` and `plat_import_attestation` before the walk. Used copy: W1 waits for the listed imports. W3 takes the API's `current` confirmation as the reason the box is absent |
| QA-1118 | check_pl14_proof_numbers_browser.ts setup | a copy holding a Structure and no release: load 409, 7/8 | `POST /api/demo/reset` first when `program_def` has rows (its own counted step) |
| QA-1117 | tests/demo/capture-demo.ts args | `name=qapl6cap port=4476` refused, exit 2 | `name=`/`port=` and positional both read; `--print-args` prints what was read and stops |
| QA-864 | check_pf22s_views_browser.ts keyboard | fixed on main by QA-929 (waits on the focus) | none |
| QA-818 | journeys/j_20.ts W9 | fixed on main by QA-1085 (fc14683fc4) | none |
| QA-865, QA-1079 | check_tk7_record_tasks_browser.ts, check_ag9_reject.ts | in #6921 (TEST-FLAKES-17, in the merge queue) | skipped (an open PR's files) |
| QA-1086 | check_csw3_firm_scope.ts | in open PRs #6805, #6796, #6780, #6749, #6741, #6661 | skipped (an open PR's files) |
| QA-173, QA-202 | check_forms_c34_masters.ts; check_gcore_b4/b5, check_forms_qa193 | #6897 (MINOR-BATCH-F2) fixes or closes them | skipped (duplicate) |
| QA-1146 | tests/runtime/check_runtime_r1c.cjs, check_runtime_r1a.ts | red on a fresh copy too (parents tab; "FIX Major 3") | not taken: not a flake (see Questions) |

## Done when; stop after 3 tries
* QA-799: `journeys/j_35.ts` passes twice in a row on one isolated copy (21/21, 21/21), and main's j_35 fails W1 and W3 on that used copy.
* QA-1118: `check_pl14_proof_numbers_browser.ts` passes on a copy holding a Structure and no release, and main's check stops at 7/8 on the same copy.
* QA-1117: `capture-demo.ts name=qapl6cap port=4476 --print-args` prints `name=qapl6cap port=4476` and exits 0. On main the same command is refused with exit 2.

## Checks and results
All on one isolated copy `fk35` :4461 (`isolated.sh fk35 4461 start --ttl 60 PLATFORM_IDENTITY=local`), on a0d0896d05:
* j_35 run 1 (fresh copy) **21/21, exit 0**. j_35 run 2 (same copy) **21/21, exit 0**.
* Main's j_35 on that used copy: **19/21**, FAIL W1 and FAIL W3 (the mutation, class "re-run on a used copy").
* `POST /api/demo/load {"sample":"six"}` on the copy → `program_def` 17, `config_release` 0. Main's PL-14 check: **7/8, exit 1** ("STOP the configured sample did not load: 409 … The Structure already has names"). This PR's check: **32/32, exit 0**, with the line "PL-14 setup (QA-1118): a copy holding a Structure but no release is reset before the load — {named:17, reset:201}".
* capture-demo `--print-args`: `name=qapl6cap port=4476` → `name=qapl6cap port=4476` exit 0; `qapl6cap 4476` → the same, exit 0; `port=4477` → `name=pl6cap port=4477` exit 0; `name=x port=4400` → refused, exit 2. Main: `name=qapl6cap port=4476` → refused, exit 2.
* `run-suites.sh --changed origin/main..HEAD` chose 441 suites (capture-demo.ts and j_35.ts are reached through shared helpers: cp1-family.ts, walk-plan.mjs). So, per `/next` §4, only the touched files' suites ran here, as listed above, and the PR's GitHub check runs the rest.
* **Review round 1** (b4b5cc8ad8, `Reviewer: Changes`): all four findings are fixed in the next commit and re-run on a fresh copy `fk35b` :4462.
  * I1 (Important): PL-14 now refuses :4400 and `xr_studio_demo` before any call. `… 4400 x` and `… 4470 xr_studio_demo` are both refused, exit 2.
  * N1: capture-demo refuses a mix of `key=` and positional arguments (`name=x 4476` → exit 2), and a port outside 1024–65535 (`port=` → exit 2). `name=a=b` keeps `a=b`.
  * N2: W3 awaits the Columns step's own GET `/imports/attestation` (`attestRead: true` in both runs).
  * P1: the box's leaving after the tick is counted (`attestGone`), no silent catch.
  * Results: j_35 **21/21, 21/21** (fresh copy, then the used copy). PL-14 on Structure 17, release 0: **32/32, exit 0**.
* **Review round 2** (d50a835a06): 0 Important, 0 Nit, 0 Pre-existing. The reviewer re-ran j_35 twice at d50a835a06 on its own copy `rvj35b`: 21/21 both times, the used-copy run with `attestRead` true. It also ran the PL-14 guard and capture-demo's argument refusals, each exit 2.

Reviewer: Approve d50a835a060cf59fa334352b40d3b0bd6fef85b3 (staged for the PR head in `product/qa/reviews/claude-intelligent-lovelace-o65kr7.approve`)

* `graph.mjs --check` **exit 0**; `count-any.mjs --against origin/main` **exit 0** (413 = 413).

Mutation: main's journeys/j_35.ts run a second time on the same isolated copy -> 19/21, W1 and W3 print FAIL; main's check_pl14_proof_numbers_browser.ts on a copy with a Structure and no release -> 7/8, exit 1; main's capture-demo.ts name=qapl6cap port=4476 -> refused, exit 2
Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (TEST-FLAKES, QA929-VIEWS-FOCUS), the open PRs and their files (70 read 14 Dec: #6921 via #6978/#6979, #6897, #6805 and the CS-W3 PRs, #6799), main's tests (QA-929 in check_pf22s_views_browser.ts, QA-1085 in j_20.ts) and qa/BUGS.md; found QA-864 fixed by QA-929 and QA-818 fixed by QA-1085 on main; QA-865 and QA-1079 in #6921; QA-173 and QA-202 in #6897; QA-1086 in the open CS-W3 PRs. None of them is touched here.
Docs read: none (no new library API; Playwright's waitFor and locator count are used as elsewhere in these suites)

On the demo: nothing changes on :4400 (tests only).
Cost: US$0. Context share: low.

## Questions
1. **QA-1146 is not a flake.** On a fresh copy, `check_runtime_r1c.cjs` finds no tab for the parents, and `check_runtime_r1a.ts` finds the duplicate and representative questions still asked ("FIX Major 3"). These steps fail on the first run, not only on a re-run, and "FIX Major 3" may be a real product regression. Recommendation: the runtime lane takes QA-1146 as its own row. It decides whether each step or the product is right, then makes the checks re-runnable and puts them in a CI pack.
2. **qa retest and close.** Recommendation: qa closes QA-864 and QA-818 as fixed on main now, and QA-799, QA-1117 and QA-1118 once this PR merges.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovCaYtFHi6kjLc3HSU
