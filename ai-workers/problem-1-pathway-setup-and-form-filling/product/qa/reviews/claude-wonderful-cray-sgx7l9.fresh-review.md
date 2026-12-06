# Fresh review: claude/wonderful-cray-sgx7l9 at 77cc2753e9 (CS-W3 part 4, export and Studio; R1.3, walls between firms)

0 Important, 2 Nit, 0 Pre-existing

Whole head against main (`git diff fb0f945a2d..77cc2753e9`; merge base = origin/main tip). This is a risky PR (permissions: walls
between firms), so I read every caller of the six files myself. I formed my view before reading the round 1 and round 2
reviews and the breaker's report.

## What I checked
* **The hand merge.** I compared the census lists in both parents and in the merge. ALLOW is main's 15 minus the six,
  which leaves 9, and every name is correct. PROVEN is main's 47 plus case-export/exporter, case-reports, case-count and
  routes-data, which makes 51. SETS_FIRM is main's 7 plus studio and sample-validated, which makes 9. The total of 69
  matches the census, and no name is on two lists. The diff against main shows nothing of the money or documents
  sections lost or duplicated. The header comment's "then documents" sentence is mended (its full stop became a comma).
  The count line matches the lists.
* **The PROVEN definition covers each entry** (check_csw3_firm_scope.ts:1015-1020):
  * exporter: run only by PF-26's build job, `withFirm(j.firmId)` (platform/person-export/service.ts:331).
  * case-reports: its metrics are queried only by platform/reports/routes.ts:82 and :108, both staff routes. It no longer
    has a start-up entry: `CaseReports` moved to features/case-reports.ts.
  * case-count has three callers, all in a firm or on a declared use:
    * The case opening (runtime.ts:355-364) runs in `inFirm`, and sample-case calls it from inside `withFirm`.
    * PlanBookings `book` and `conflicts` run in the caller's request; `daily` runs `withFirm(f)`.
    * SystemFirms `one` runs on FIRM_READ, and its count is bound by the firm's key.
  * routes-data: only `writeOpeningStages` touches a case table, and it does so on the opening's transaction.
    `loadSampleRoutes` writes `route` and `combination` only.
* **The SETS_FIRM fixes.**
  * studio.ts:1274 is the file's only case-table read, and it now runs in `withFirm(firmId)`.
  * sample-validated: `storyValidatedFile` is called only by features/checkpoint/200-finished-story.ts, and it reads in
    the case's firm. `replaySavedReadBacks` is reached only from sample-case's `withFirm`.
* **The sections do not interfere.** The export fixture skips any table that is already forced (only case_document,
  which the documents part walls). The setup line asserts that all 14 tables are forced. The order is money, documents,
  background, exportAndStudio, then W1 and reset, and those still pass with the extra walls on.
* **The new lines fail without the property.** Each fail line would pass the other firm's rows if the wall were absent.
  The activity feed and `storyValidatedFile` pass lines would fail without their fixes: with no firm set the read returns
  no case, so you get no case line, or the words "has no copy".
* **Run.** `check_csw3_firm_scope.ts` on a fresh copy (fr_csw3, port 4494): **138/138 passed**. That covers the 22 new
  export and Studio lines and the 5 census lines. Live AI was off; nothing was spent.

## Nit
**N1. The case-count entry and the PROVEN definition name only the console's FIRM_READ caller.** Bug class: incomplete
claim. `SystemFirms.list` (GET /api/system/firms, system-console/firms.ts:144 and :152) also calls `PgCaseCount` for each
firm, on the FIRMS_LIST bypass. Each count is bound by that firm's key, so the result is correct. But the entry at
check_csw3_firm_scope.ts:1035 and the definition at :1019 do not name this caller, and no test line covers it. Fix: name
FIRMS_LIST in the entry's words. A test line is optional.

**N2. `storyValidatedFile` takes its firm from the case id with no check against the caller's firm.** Bug class:
unguarded scope switch. At sample-validated.ts:167-168 the function looks up the case's firm itself and then reads in
that firm. That is right for its one caller, the checkpoint's background run, which has no firm. A future caller inside
a request could pass another firm's case id and read across the wall. Fix: either refuse when `currentFirm()` is set and
differs from the looked-up firm, or say in the doc comment that only a firm-less run may call it.

## Questions
Left out, already named by the PR: none beyond the 9 files still on ALLOW, which are for later parts.

Fresh reviewer: Approve 77cc2753e9d1e54fb6b2836bee1838c19b3833ae

Verdict: Approve 77cc2753e9

## Round 4: merge of main with the clients and access part (24ce35c738), fresh reviewer, 6 Dec

Verdict: Approve on 24ce35c738a0c752589a5e761c2fb59e7b6a8665. 0 Important.
- Merge: nothing lost or duplicated; main's PROVEN and SETS_FIRM entries, widened NO_ENTRY, clientsAndAccess section and usage line kept; the branch adds exporter, case-count, routes-data to PROVEN, studio and sample-validated to SETS_FIRM. Live census (csw3-spike.sh census): 69 files = ALLOW 4 + PROVEN 54 + SETS_FIRM 11, no extra, no stale. The three new PROVEN files have no NO_ENTRY match; studio.ts and sample-validated.ts carry withFirm(. The two walls fixtures coexist (export-walls skips a table already forced; policy names differ).
- App changes: studio.ts's firm comes from the authenticated actor (main.ts:103); storyValidatedFile's one caller is the checkpoint's background run, with no request input.
- Suite: not re-run (no Postgres in the reviewer's shell); the builder's two fresh copies at 24ce35c738: 160/160, 160/160.
- Nits, carried (comment-only; a fix would need another round): N1 `tests/check_csw3_firm_scope.ts:693-694` still says "six files" and names case-reports (now main's); its dashboard line still runs, as extra cover. N2 `tests/fixtures/csw3/csw3-part4-export-walls.sql:7` labels review_finding "case-reports"; access-walls walls it first, so it is skipped there.
