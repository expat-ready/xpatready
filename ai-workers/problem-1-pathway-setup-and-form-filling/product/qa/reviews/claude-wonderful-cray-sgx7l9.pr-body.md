Title: runtime: R1.3 CS-W3 part 4 export and Studio: five files off ALLOW (9 to 4); the activity feed reads its firm's cases in that firm

Started by Lead 33 (6 Dec IST): "CS-W3 ALLOW group 'export' (3 files) plus 'Studio' (6 files)". Lead 34's ruling (6 Dec, 06:44 IST onward), "go (a)": the six clean files go in this PR. `health` is (b), its own small PR. `where-used` and `form-library` are (c), a third PR after this one, and stay on ALLOW until then. Based on main. #5139 (money) and #5284 (documents) merged meanwhile and also edit `tests/check_csw3_firm_scope.ts`, so main is merged in (77cc2753e9, the conflict only in the census file). The clients and access part then merged too and moved `case-reports`'s registration to `features/case-reports.ts` word for word, as this branch did; main is merged again (24ce35c738): main's three case-reports files are taken as they are, and the census combines both parts. Overall, ALLOW goes from main's 9 to 4, PROVEN from 51 to 54 and SETS_FIRM from 9 to 11.

**R1.3 Walls between firms, CS-W3 part 4, fifth area: export and Studio.** App code: one start-up registration moves word for word to a feature file, and two defect fixes: `studio.ts` (the walls test found it) and `sample-validated.ts` (review round 1, I1). No schema, no migration, no permission change, no new bypass use.

## What and why
Six ALLOW files were planned; `case-reports` reached main first through the clients and access part (the same move), so five move here:
* `case-export/exporter` (one person's case-side export) → PROVEN. It runs only in PF-26's export job transaction, and PlatformJobs runs every firm job inside `withFirm(job.firmId)`. Each case-table read already names `firmId` (#4936). This follows the precedent of `core`, `clients` and `documents/reupload-ask` on PROVEN.
* `case-reports` (the dashboard's case figures: cases by stage, opened and closed per month, stage times, open count) → PROVEN. Its reads run only in `POST /api/platform/reports/query`, a staff request in the session's firm. Its start-up registration (`CaseReports.onModuleInit`) moves word for word to `features/case-reports.ts`, the shape of `features/client-money-metrics.ts` on #5139. The census allows no start-up entry in a PROVEN file.
* `case-count` (CaseCountPort's adapter: a firm's active cases) → PROVEN, once its three callers are proven:
  * `Runtime.createCase`: the case-opening request, behind the door, in the opener's firm.
  * `PlanBookings`: a booking request, then `checkDowngrade` on the firm's own transaction, with the daily job inside `withFirm(f)`.
  * `SystemFirms` (the system console's firm read): runs on the declared, audited bypass use `FIRM_READ` (per-firm `platform.bypass` line), with the firm key in the SQL.
  The suite proves each caller's figure is its own firm's whole active count and never the two firms' sum, and that the console read writes its platform.bypass line in that firm's trail.
* `routes-data` (`writeOpeningStages`: a new case's stage rows, written in the case-opening transaction) → PROVEN. The route loader reads no case table.
* `sample-validated` (the Sample case's validated copies) → **SETS_FIRM, with a fix (review I1).** `sample-case` and `fill-case` call it in their case's firm. But the checkpoint's finished story (`features/checkpoint/200-finished-story.ts`) calls `storyValidatedFile` from the demo's background run, which carries no firm. With the walls forced, it would silently find no copy (DEMO.md row 14). It now finds the case's firm by the database's narrow lookup `case_lookup.case_firm_of_case` (as the form-copy queue does, `fill-case.ts`) and reads inside `withFirm`.
* `studio` (`Studio.activity`, the activity feed's "own firm's cases") → **SETS_FIRM, with a fix.** `GET /api/activity` is not behind the case firm door (`features/case-firm-door.ts` scopes `/api/runtime/*` and `/api/link/*` only). So the read of the firm's cases ran with no firm set. With the case walls forced it read nothing, and a firm's staff would lose every case line in their feed. The first run of the new section showed it (the officer's feed had no line of their own case). The read now runs in `withFirm(firmId, …)`, the firm the method already resolves from the person (configuration people still pass no firm and read every line, as before).

## Plan
1. Move `CaseReports`'s registration to `features/case-reports.ts`; `case-reports.ts` keeps `caseMetrics` and the reads.
2. Walls: scratch fixture `tests/fixtures/csw3/csw3-part4-export-walls.sql` for the tables this area reads that are not walled yet (never a migration). Its setup line asserts that they read nothing as xr_app with no firm.
3. New section `exportAndStudio` in `check_csw3_firm_scope.ts`: two Sample firms, walls on. A pass line and a fail line each:
   * person export (case-side part): each firm's package holds its own client's case, never the other firm's.
   * dashboard case figures: each firm's figures count its own case and none of the other firm's.
   * case count: opening a case counts the opener's firm; the booking downgrade check and the console's firm read each count only that firm's cases.
   * opening stages: a case opened with the walls on has its CURRENT stage in its own firm.
   * Sample validated copies: read in the case's firm; nothing in the other firm or with no firm. The finished story's `storyValidatedFile`, called as the checkpoint calls it (no firm set), finds the case's copy; for an unknown case, no copy.
   * activity feed: each firm's case officer sees its own case's lines and none of the other firm's.
4. Census (this PR's share): ALLOW −6, PROVEN +4, SETS_FIRM +2 (studio, sample-validated). On main before the merge: 25 → 19 / 43 / 7; with main's money and documents parts merged in: 15 → 9, PROVEN 51, SETS_FIRM 9. The suite's usage line adds `PLATFORM_SYSTEM_IDENTITY=local` (the console's local sign-in; run-suites passes usage-line settings to the copy).

Done when: on a fresh isolated copy, `check_csw3_firm_scope` passes twice with the new section (export, dashboard case figures, case count by its three callers, opening stages, Sample validated copies, activity feed: each firm's own and never the other's, walls on); `check_csr1_reports`, `check_features_registry`, `check_case_feed`, `check_csw1_part2b`, `check_csx1_export`, `check_pf17_console`, `check_pf15_cases` and `check_qa285_validated_files` pass; `check_c102_story_validated_match` and `check_forms_b99_family_hash` pass; the census holds ALLOW at 4, PROVEN at 54 and SETS_FIRM at 11 (after main's money, documents, and clients and access parts; this PR's own share: ALLOW −5, PROVEN +3, SETS_FIRM +2; `case-reports` came through clients and access).

Stop after 3 tries.

Duplicate check: searched the open PRs (#5139 money, #5284 documents, #5094 CS-W4 challenge, and every open PR's files for the six files and `check_csw3_firm_scope.ts`), remote branches `*csw3*` and `*allow*`, BACKLOG.md (CS-W3, CS-X1, CS-C1b rows) and qa/BUGS.md; none.

Requirement text: `task-spec.py CS-W3` answers "no Release 1 row". The row text used is BACKLOG.md's CS-W3 row plus Lead 33's and Lead 34's instructions.

Mutation: (1) with `storyValidatedFile`'s new `withFirm` removed (restored after), on a fresh copy, 113/115: the finished-story pass line fails ("Sample Client has no copy of IMM 5257 yet.") and the census SETS_FIRM line fails (`unset: api/src/sample-validated.ts`). (2) With `studio.ts`'s new `withFirm` removed, on a fresh copy (before the I1 fix), 111/113: the activity feed pass line fails (the officer's feed has no line of their own case), and the census SETS_FIRM line fails (`unset: api/src/studio.ts`). The census NO_ENTRY line fails if `CaseReports` returns to `case-reports.ts`. The setup line asserts that the 14 newly walled tables read nothing as xr_app with no firm, and each fail line includes the same read with no firm set. So each pass line reads rows only a firm-scoped read can give.

## Checks
On 0919faeaf0 (the code head). Each fresh copy was built from the branch, then started and stopped around its run.
* `check_csw3_firm_scope` on fresh isolated copies, twice on the second merge 24ce35c738 (with main's clients and access section): exit 0, 160/160 and exit 0, 160/160 (ports 4496 and 4495). Twice on the merge 77cc2753e9 (with main's money and documents sections): exit 0, 138/138 and exit 0, 138/138 (ports 4496 and 4495). Before the merge, twice on 0919faeaf0: 115/115, 115/115. Earlier, on a7e69f6115: 113/113; the reviewer's own copy 113/113; the breaker's copy 113/113. Baseline before the section: 96/96. Mutations above: 113/115 and 111/113.
* `check_csr1_reports` 43/43, `check_features_registry` 27/27, `check_case_feed` 42/42, `check_csw1_part2b` 14/14, `check_csx1_export` 13/13, `check_pf17_console` 50/50, `check_pf15_cases` 53/53, `check_qa285_validated_files` 15/15 (run-suites --only, exit 0, on a7e69f6115). On 0919faeaf0, for the sample-validated change: `check_qa285_validated_files` 15/15, `check_c102_story_validated_match` 15/15, `check_forms_b99_family_hash` 8/8 (exit 0).
* `--changed` selects nearly every suite (studio.ts is read by most of them), so only the suites of the touched files ran here; the PR's check runs the rest.
* eslint on the changed files: no new problem (`studio.ts` 43 and `check_csw3_firm_scope.ts` 5 pre-existing, the same counts as main; the other changed files clean). `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 at base, 413 now. `pr-body-check.py`: exit 0.
* No screen changes, so no walk at 1440 px is owed; the activity feed, export and dashboard run through the API in the suite (the breaker also walked them by persona).

Docs read: none (no new library API; the moved class is the same code)

Card unchanged: no module gains or loses an entry point, table or test file. The fragment `MODULE.cases.rows/CS-R1.md` now names `CaseReports` in `features/case-reports.ts`. `module-cards.py pr` names only MODULE.cases.md's 41 lines, already over 40 on main (pre-existing, as #5284 noted).

Explainer: nothing visible changes on the demo. A person's case-side export, the dashboard's case figures, the plan limits' case count, a new case's stages, the Sample case and the activity feed keep working once CS-W4 forces the walls.

Cost: US$0, live AI off.

## Review and break
* Review round 1 on a7e69f6115: Changes, 1 Important, 3 Nits. I1 (the finished story read `sample-validated` with no firm; the PROVEN claim was false for that caller): fixed in 0919faeaf0, with a fail test that calls it as the checkpoint does. N1 (the Sample plan's clean-up in a finally) and N2 (PROVEN's definition names a declared bypass use for one firm): fixed in 0919faeaf0. N3 (the case-count and plan-change lines build those objects in the test rather than going through the routes): not changed; the real callers were confirmed by reading, and the breaker drove case opening and the console through the routes.
* Breaker on a7e69f6115: Approve, no Blocker, Major or Minor. What held: export, dashboard, case count (plan limit by firm, console), opening stages and activity feed by every Sample persona, across firms, with malformed ids, and with 20 interleaved pairs. Ungraded note: below, question 2.
* Review round 2 on 0919faeaf0 (the diff since a7e69f6115): Approve, 0 Important, 0 Nits; I1, N1 and N2 confirmed fixed; its own fresh copy 115/115. Gate lines staged in `qa/reviews/claude-wonderful-cray-sgx7l9.pr-comments.md` (`Reviewer: Approve` on 0919faeaf0; the commits after it hold records only).
* Merge of main (77cc2753e9), a third round: a fresh reviewer's whole-head review (REVIEW.md §6), Approve, 0 Important, 2 Nits carried, not fixed (optional; a fix would need a fourth round). N1: `SystemFirms.list` also counts each firm's cases on the FIRMS_LIST bypass, bound to that firm's key (correct), and the case-count entry names only FIRM_READ. N2: `storyValidatedFile` takes its case's firm with no check against a caller's firm; safe for its one, firm-less caller (the checkpoint), and a later caller inside a request should be refused when `currentFirm()` differs. Both go with question 2's follow-up row.

* Second merge of main (24ce35c738, clients and access), a fourth round: a fresh reviewer's whole-head review, Approve, 0 Important, 2 comment-only Nits carried: the section's header comment still says six files and names case-reports (now main's; its dashboard line stays as extra cover), and the export fixture's comment labels review_finding "case-reports" (walled first by the access fixture). Gate line staged: `Fresh reviewer: Approve 24ce35c738…`.

## Questions
1. Question for the tech lead: case-count's system-console caller (`SystemFirms.one`) does not run in the firm's own scope. It runs on the declared bypass use `FIRM_READ`, audited with one `platform.bypass` line in that firm's trail, and counts by the firm's key. The suite proves that its figure is that firm's own count and never the sum. I count this as "the right firm's scope" for a platform-level read. If you want it to run as the firm instead (`firmInTransaction` in `SystemFirms.figures`), that is a small change to the platform console: say so, and I'll do it as a follow-up.
2. Question for the tech lead (breaker's ungraded note): on that bypass, the count's only firm boundary is `runtime_case.firm_key` (`case-count.ts:25`). This holds because firm keys are unique and never change. Adding `firm_id` to the adapter's binding would close it for good. My recommendation: a follow-up row with case-count's CS-W4 work, not this PR.

---
_Generated by [Claude Code](https://claude.ai/code)_
