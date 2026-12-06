Title: runtime: R1.3 CS-W3 part 4 export and Studio: six files off ALLOW (25 to 19); the activity feed reads its firm's cases in that firm

Started by Lead 33 (6 Dec IST): "CS-W3 ALLOW group 'export' (3 files) plus 'Studio' (6 files)". Lead 34's ruling (6 Dec, 06:44 IST onward), "go (a)": the six clean files go in this PR. `health` is (b), its own small PR. `where-used` and `form-library` are (c), a third PR after this one, and stay on ALLOW until then. Based on main. #5139 (money) and #5284 (documents) also edit `tests/check_csw3_firm_scope.ts`: whichever merges second merges main in and settles the census counts.

**R1.3 Walls between firms, CS-W3 part 4, fifth area: export and Studio.** App code: one start-up registration moves word for word to a feature file, and one defect fix in `studio.ts` (the walls test found it). No schema, no migration, no permission change, no new bypass use.

## What and why
Six ALLOW files move:
* `case-export/exporter` (one person's case-side export) → PROVEN. It runs only in PF-26's export job transaction, and PlatformJobs runs every firm job inside `withFirm(job.firmId)`. Each case-table read already names `firmId` (#4936). This follows the precedent of `core`, `clients` and `documents/reupload-ask` on PROVEN.
* `case-reports` (the dashboard's case figures: cases by stage, opened and closed per month, stage times, open count) → PROVEN. Its reads run only in `POST /api/platform/reports/query`, a staff request in the session's firm. Its start-up registration (`CaseReports.onModuleInit`) moves word for word to `features/case-reports.ts`, the shape of `features/client-money-metrics.ts` on #5139. The census allows no start-up entry in a PROVEN file.
* `case-count` (CaseCountPort's adapter: a firm's active cases) → PROVEN, once its three callers are proven:
  * `Runtime.createCase`: the case-opening request, behind the door, in the opener's firm.
  * `PlanBookings`: a booking request, then `checkDowngrade` on the firm's own transaction, with the daily job inside `withFirm(f)`.
  * `SystemFirms` (the system console's firm read): runs on the declared, audited bypass use `FIRM_READ` (per-firm `platform.bypass` line), with the firm key in the SQL.
  The suite proves that each caller's figure counts its own firm's cases only.
* `routes-data` (`writeOpeningStages`: a new case's stage rows, written in the case-opening transaction) → PROVEN. The route loader reads no case table.
* `sample-validated` (the Sample case's validated copies) → PROVEN. It runs only from `sample-case` and `fill-case` (both SETS_FIRM: the Sample firm, the copy's case firm) and from the checkpoint's finished story, which runs as the Sample firm.
* `studio` (`Studio.activity`, the activity feed's "own firm's cases") → **SETS_FIRM, with a fix.** `GET /api/activity` is not behind the case firm door (`features/case-firm-door.ts` scopes `/api/runtime/*` and `/api/link/*` only). So the read of the firm's cases ran with no firm set. With the case walls forced it read nothing, and a firm's staff would lose every case line in their feed. The first run of the new section showed it (the officer's feed had no line of their own case). The read now runs in `withFirm(firmId, …)`, the firm the method already resolves from the person (configuration people still pass no firm and read every line, as before).

## Plan
1. Move `CaseReports`'s registration to `features/case-reports.ts`; `case-reports.ts` keeps `caseMetrics` and the reads.
2. Walls: scratch fixture `tests/fixtures/csw3/csw3-part4-export-walls.sql` for the tables this area reads that are not walled yet (never a migration). Its setup line asserts that they read nothing as xr_app with no firm.
3. New section `exportAndStudio` in `check_csw3_firm_scope.ts`: two Sample firms, walls on. A pass line and a fail line each:
   * person export (case-side part): each firm's package holds its own client's case, never the other firm's.
   * dashboard case figures: each firm's figures count its own case and none of the other firm's.
   * case count: opening a case counts the opener's firm; the booking downgrade check and the console's firm read each count only that firm's cases.
   * opening stages: a case opened with the walls on has its CURRENT stage in its own firm.
   * Sample validated copies: read in the Sample case's firm; nothing with no firm.
   * activity feed: each firm's case officer sees its own case's lines and none of the other firm's.
4. Census: ALLOW 25 → 19, PROVEN 39 → 44, SETS_FIRM 5 → 6 (studio). The suite's usage line adds `PLATFORM_SYSTEM_IDENTITY=local` (the console's local sign-in; run-suites passes usage-line settings to the copy).

Done when: on a fresh isolated copy, `check_csw3_firm_scope` passes twice with the new section (export, dashboard case figures, case count by its three callers, opening stages, Sample validated copies, activity feed: each firm's own and never the other's, walls on); `check_csr1_reports`, `check_features_registry`, `check_case_feed`, `check_csw1_part2b`, `check_csx1_export`, `check_pf17_console`, `check_pf15_cases` and `check_qa285_validated_files` pass; the census holds ALLOW at 19, PROVEN at 44 and SETS_FIRM at 6.

Stop after 3 tries.

Duplicate check: searched the open PRs (#5139 money, #5284 documents, #5094 CS-W4 challenge, and every open PR's files for the six files and `check_csw3_firm_scope.ts`), remote branches `*csw3*` and `*allow*`, BACKLOG.md (CS-W3, CS-X1, CS-C1b rows) and qa/BUGS.md; none.

Requirement text: `task-spec.py CS-W3` answers "no Release 1 row". The row text used is BACKLOG.md's CS-W3 row plus Lead 33's and Lead 34's instructions.

Mutation: with `studio.ts`'s new `withFirm` removed (restored after), on a fresh copy, 111/113: the activity feed pass line fails (the officer's feed has no line of their own case), and the census SETS_FIRM line fails (`unset: api/src/studio.ts`). The census NO_ENTRY line fails if `CaseReports` returns to `case-reports.ts`. The setup line asserts that the 14 newly walled tables read nothing as xr_app with no firm, and each fail line includes the same read with no firm set. So each pass line reads rows only a firm-scoped read can give.

## Checks
To be filled with exit codes as each step runs.

Docs read: none (no new library API; the moved class is the same code)

Card unchanged: no module gains or loses an entry point, table or test file. The fragment `MODULE.cases.rows/CS-R1.md` now names `CaseReports` in `features/case-reports.ts`. `module-cards.py pr` names only MODULE.cases.md's 41 lines, already over 40 on main (pre-existing, as #5284 noted).

Explainer: nothing visible changes on the demo. A person's case-side export, the dashboard's case figures, the plan limits' case count, a new case's stages, the Sample case and the activity feed keep working once CS-W4 forces the walls.

Cost: US$0, live AI off.

## Questions
None yet.

---
_Generated by [Claude Code](https://claude.ai/code)_
