Stacked on #5109 (CS-W3 part 4 deadline reminders), which is stacked on #5097: all three edit `tests/check_csw3_firm_scope.ts`. Main merged in 9568ad6a77 (5 Dec, for Lead 30): clean, no conflict, no migration. Started by the desk for Lead 26 (5 Dec IST), from the hand-over `qa/reviews/claude-runtime-csw3p4-handover.md` ("1. Trust money and money reports").

**R1.3 Walls between firms, CS-W3 part 4, third area: trust money and money reports.** App code: one start-up registration moved between two files, word for word. No schema, no migration, no permission change, no new bypass use. Money, so a breaker run is owed (hand-over: "Money, so the breaker runs").

## What and why
Five ALLOW files are moved:
* `client-money/trust/service` (trust requests, deposits, apply, refund; every method takes the staff session) → PROVEN, no edit. A deposit on a case checks the case against the caller's visibility and its client's front-office link (runtime_case, case_client).
* `client-money/visibility-adapter` (MoneyVisibilityPort: the cases in the caller's scope and their linked parties, `caseLinks`) → PROVEN, no edit. Every caller is a staff route or a request-only service (checked: `features/client-money-*`, `reads/parties`, `reports/metrics`, `reports/send`, `trust/move-to-case`, all on a `StaffContext`).
* `client-money/reads/parties` (the party search and invoice labels) → PROVEN, no edit.
* `client-money/reports/metrics` (the dashboard's money figures; a person filter reads the person's cases) → PROVEN. Its start-up registration (`MoneyReports`, `onModuleInit`) moves word for word to `features/client-money-metrics.ts`, which already registered it (the shape of `features/case-at-risk-jobs.ts` on #5109). The figures themselves run only through `POST /api/platform/reports/query`, staff routes whose request middleware sets the session's firm (platform/firm-scope.ts; review r1 Nit 1 corrected this reason). The census allows no start-up entry in a PROVEN file.
* `client-money/reports/exports` (the bookkeeper's period exports) → SETS_FIRM, no edit: its job (`client_money.export`) already runs each export under `withFirm(job.firmId)`.

No real defect found in this area: each file already passed its firm in every query; the walls now prove it.

## Plan (done)
1. The registration move; `tests/check_pfr2cm_metrics.ts` imports `MoneyReports` from the feature file.
2. Walls: none added. The area's case tables (runtime_case, case_client, case_team_member) are walled already (spike and part 4 fixtures).
3. New section in `check_csw3_firm_scope.ts`, `money`, two Sample firms, walls on. Setup as the owner: trust answered Yes for both firms; a new front-office person per firm with no prospect, linked to that firm's test case's client (user-O the file owner of firm A's); one issued invoice on each case on a quiet past day. Then through the API, as each firm's owner (user-R, user-S):
   * trust deposit on the firm's own case for its client: 201, the entry carries the case and the firm. Fail: a deposit naming the other firm's case is 404 both ways and writes nothing.
   * party search by name: each firm finds its client, which only the case link can find (no prospect). Fail: neither finds the other's.
   * "Fees billed" for the day narrowed to the file owner: 1234.56 CAD in firm A, 777.00 in firm B, read through the person's cases. Fail: narrowed to a person with no part in the case, or to the other firm's staff, the figure answers (status OK) and holds none of it (breaker Minor 2).
   * trust ledger export built by the job: the deposit's row names its case's number, in each firm. Fail: neither export holds the other firm's deposit; the other firm's export id is 404.
   * the same case reads as xr_app with no firm read nothing (what each pass line would get without the door's firm).
4. Census: ALLOW 25 → 20, PROVEN 39 → 43, SETS_FIRM 5 → 6.

Done when: on a fresh isolated copy, `check_csw3_firm_scope` passes twice with the new money section (deposit, party search, Fees billed by person and the trust ledger export, each firm's own and never the other's, walls on); `check_pfr2cm_metrics` and `check_pfr1_reports` pass (the moved registration); the census holds ALLOW at 20, PROVEN at 43, SETS_FIRM at 6.

Stop after 3 tries.

Duplicate check: searched open PRs and branches for "CS-W3 part 4", "csw3p4", "client-money" census lines and the five file names (#5097, #5109, #5094 are the earlier areas and the challenge; #4888 FO-7m touches `client-money/monthly-check`, not these files); BACKLOG.md (FO-7t part 1p would later replace `trust/service`'s direct case read with `MoneyVisibilityPort.caseClientOf` and drop its census line; not built, no overlap with this PR, which edits no client-money file but metrics); qa/BUGS.md; none.

Requirement text: `trace-requirements.py --brief CS-W3` and `--brief R1.3` answer "no Release 1 row" in BACKLOG.md; the row text used is BACKLOG.md's CS-W3 row and the hand-over.

Mutation: running the export job's body under another firm (`withFirm("…beef", …)` in `reports/exports.ts`, restored after) made the export pass line and its fail line fail (both exports stay QUEUED, no CSV): 104/106. The deposit, party-search and dashboard pass lines rest on runtime_case and case_client reads that, as xr_app with no firm, read 0 rows (the new "same case reads with no firm" line asserts it). The census count line fails if any of the five files stays on ALLOW; the NO_ENTRY line fails if `MoneyReports` returns to `reports/metrics`.

## Checks
On 5227414a8b; each fresh copy was built from this branch, started and stopped around the run.
* `check_csw3_firm_scope` on fresh isolated copies, twice: run 1 exit 0, 106/106 (the same content, before the commit); run 2 exit 0, 106/106.
* `check_pfr2cm_metrics`: exit 0, 46/46. `check_pfr1_reports` (reads reports/metrics.ts by path): exit 0, 72/72.
* eslint on the three changed code files: exit 0, clean.
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 at base, 413 now.
* After the merge of main, on a fresh isolated copy of 9568ad6a77: `check_csw3_firm_scope` exit 0, 106/106; `check_pfr2cm_metrics` exit 0, 46/46; `check_pfr1_reports` exit 0, 72/72. `migration-slots.py check origin/main..HEAD`: exit 0, 0 new migrations. `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 at base, 413 now.

Docs read: none (no new library API; `Injectable()`/`Inject()` applied as functions exactly as the moved code did)

Card: client-money/MODULE.md and features/MODULE.md unchanged (frozen lines); the existing fragment `client-money/MODULE.rows/PF-R2cm.md` now names `MoneyReports` in the feature file (breaker Minor 1).

Explainer: nothing visible changes on the demo; trust money, the party search, the dashboard's money figures and the exports keep working once CS-W4 forces the walls.

Cost: US$0, live AI off.

## Review and break
* Review round 1 on daed81730d: Approve, 0 Important, 1 Nit. Nit 1 (the reason given for the metrics reads' firm was ports/metrics.ts; it is the staff request's middleware): fixed in 0dcfc9b170.
* Breaker on daed81730d: Approve, no Blocker or Major, 14 attacks held. Minor 1 (card fragment named the old file), Minor 2 (dashboard fail line did not check status OK nor try the other firm's staff), Minor 3 (summary.ts comment said allow-list): all fixed in the next commit; `check_csw3_firm_scope` after them on a fresh copy: exit 0, 106/106. Outside the claim (not fixed here): the demo reset leaves money rows pointing at deleted Sample cases.
* Round 3, after the merge of main, on 9568ad6a77: diff-only reviewer Approve (0 Important, 0 Nit; the PR's files unchanged by the merge, census ALLOW 20 / PROVEN 43 / SETS_FIRM 6 holds). Breaker run 2 (money): Approve, no finding; 10 cross-firm attacks and main's new money code (monthly trust check, card-failure reason, pay link) held.

## Questions
None.

---
_Generated by [Claude Code](https://claude.ai/code)_
