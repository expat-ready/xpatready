Title: runtime: R1.3 CS-W3 part 4 export and Studio: six clean files proven with the walls on; ALLOW 25 to 19

Started by Lead 33 (6 Dec IST): "CS-W3 ALLOW group 'export' (3 files) plus 'Studio' (6 files)". Lead 34's ruling (6 Dec, 06:44 IST onward), "go (a)": the six clean files go in this PR. `health` is (b), its own small PR. `where-used` and `form-library` are (c), a third PR after this one, and stay on ALLOW until then. Based on main. #5139 (money) and #5284 (documents) also edit `tests/check_csw3_firm_scope.ts`: whichever merges second merges main in and settles the census counts.

**R1.3 Walls between firms, CS-W3 part 4, fifth area: export and Studio.** App code: one start-up registration moves word for word to a feature file. No schema, no migration, no permission change, no new bypass use.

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
* `studio` (`Studio.activity`, the activity feed's "own firm's cases") → PROVEN. Its one case read runs in `GET /api/activity` for a firm's case staff, in that firm.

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
4. Census: ALLOW 25 → 19, PROVEN 39 → 45.

Done when: on a fresh isolated copy, `check_csw3_firm_scope` passes twice with the new section (export, dashboard case figures, case count by its three callers, opening stages, Sample validated copies, activity feed: each firm's own and never the other's, walls on); the suites of the touched files pass (`check_csx1_export`, the case-reports suite, `check_csc1b_*` case count, `check_features_registry`); the census holds ALLOW at 19 and PROVEN at 45.

Stop after 3 tries.

Duplicate check: searched the open PRs (#5139 money, #5284 documents, #5094 CS-W4 challenge, and every open PR's files for the six files and `check_csw3_firm_scope.ts`), remote branches `*csw3*` and `*allow*`, BACKLOG.md (CS-W3, CS-X1, CS-C1b rows) and qa/BUGS.md; none.

Requirement text: `task-spec.py CS-W3` answers "no Release 1 row". The row text used is BACKLOG.md's CS-W3 row plus Lead 33's and Lead 34's instructions.

Mutation: to be run once the section passes. Planned: with the registration moved back into `case-reports.ts`, the census NO_ENTRY line fails; with a firm filter dropped from a case-count read, the console fail line fails.

## Checks
To be filled with exit codes as each step runs.

Docs read: none (no new library API; the moved class is the same code)

Card unchanged: to be confirmed at the end (the registration moves between files the cases module card already names).

Explainer: nothing visible changes on the demo. A person's case-side export, the dashboard's case figures, the plan limits' case count, a new case's stages, the Sample case and the activity feed keep working once CS-W4 forces the walls.

Cost: US$0, live AI off.

## Questions
None yet.

---
_Generated by [Claude Code](https://claude.ai/code)_
