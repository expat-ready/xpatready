# Review, round 1: RQ-07 part 1 (linked cases: case_link table and API)

Branch `claude/runtime-rq07-links`, reviewed commit **885d972ecc45ec1e830f949149e1e771a91c89c8** (full diff `git diff origin/main...885d972ecc`).
Rules followed: root `REVIEW.md` (§3 tags, §5 risky PR: schema, migration and permissions) and the judgement rules in
`product/rules/review-judgement-rules.md`. This row is API and schema only, with no screen, so there are no screenshots
and no journey score (as the brief says).

**2 Important, 3 Nit, 0 Pre-existing**

This is a risky PR (§5: schema, migration, permissions). Each Important must be fixed, or resolved with a one-line reason
the reviewer accepts, before Approve. Both Importants are missing test lines. The code they cover is correct today (checked
below), so each fix is a few lines in the check.

## What I ran
* `check_case_rq07_case_links.ts` on isolated copy `rq07rv` :4741 (`xr_studio_rq07rv`): **20/20 PASS**, matching the author's run.
* `check_pf12_walls.ts`: **111 passed, 0 failed**. The new table is walled: its policy is the forced `platform_session_firm()` policy, the `0_pf12_firm_first` trigger fires first, and both trigger functions are SECURITY DEFINER, owned by `xr_wall_reader`, with search_path pinned and pg_temp last.
* `check_pf11x_case_firm_export.ts`: **18 passed, 0 failed**.
* Scratch database (a throwaway, dropped afterwards): a guard with the same shape as `case_link_kept` lets a case's FK cascade delete its links (`links left: 0`), so the `pg_trigger_depth() < 2` rule works as the comment says.
* I did not re-run `check_csw3_firm_scope.ts`. The census line was read by hand: 70 files, 58 PROVEN.

## Findings

### I1 (Important): the "number only" rule is not tested on the end route's response
* **Where:** `api/src/case-links.ts:96-98` (end: `id: sees ? otherId : null`). The DW4 lines are at `tests/check_case_rq07_case_links.ts:125-138`.
* **Bug class:** claim the tests do not prove (permission path).
* **The problem:** the Done-when line "a user without access to the other case sees its number only" is proven only for `list()`. `end()` also returns the other case, and it allows a reader who can open only *this* case. That is the author's own choice: ending needs this case in scope; linking needs both. The code is correct today. But if line 98 returned `otherId` unconditionally, all 20 lines would still pass. DW4's "fail" line only tests `own` ending from A3, which is outside scope (404). It never tests `own` ending from A1, which is inside scope, a link whose other end (A3) they cannot open.
* **Fix:** in DW4, have `all` make one more A1 → A3 link (another kind, e.g. `STREAM_CHANGED`). Then `own` ends it from A1. Assert 200, `other.id === null`, `other.canOpen === false`, `other.caseNumber === A3.no`, and that A3's id is nowhere in the response. Update the DW5 audit counts to match.

### I2 (Important): nothing tests that a case's removal still takes its links (the delete guard's allowed path)
* **Where:** `prisma/migrations/20261212160000_shared__rq07_case_links/migration.sql:53-61` (`case_link_kept`, `pg_trigger_depth() < 2`). The test is at `tests/check_case_rq07_case_links.ts:115-121`, which only checks refusals.
* **Bug class:** test proves one side only (trigger guard).
* **The problem:** the migration header (lines 10-12), the card row and the PR's "What could break" (2) all say a case's own removal (fixtures, restores, the demo reset's `tx.case.deleteMany` in `api/src/demo.ts:672`) takes its links through the cascade. No line proves it. A guard that refused every DELETE, such as `< 2` changed to `< 3`, or the depth check dropped, would pass all 20 lines. The demo reset would then break the first time a demo case holds a link. My scratch run shows the code is right today, so this is the missing proof, not a bug.
* **Fix:** on the scratch copy, after M3 re-applies the migration and before the MUT lines, insert a link c1 → c2 as firm SA. Then `delete from runtime_case where id = '<c1>'`. Assert no error and `count(*) = 0` links for c1. (It sits next to DW3's refusal lines as their "pass" twin.)

### N1 (Nit): the case export's coverage list leaves out the new area file
* **Where:** `api/src/case-export/firm-sections.ts:87` (`CASE_AREA_FILES`).
* **Bug class:** coverage list gap.
* **The problem:** `CaseLink` is exported (line 43), but `"case-links"` is not in `CASE_AREA_FILES`. So `check_pf11x_case_firm_export.ts:123-125` ("every firm table of the case side's area files is exported or left out") never reads `case-links.prisma`. A firm model added to that file later would not be flagged by that check (`check_pf11x_p2_export_schema` still places it at whole-schema level).
* **Fix:** add `"case-links"` to `CASE_AREA_FILES`.

### N2 (Nit): the case lock is stronger than it needs to be, and its comment gives the wrong reason
* **Where:** `api/src/case-links.ts:74-75` (and the header, lines 12-13).
* **Bug class:** over-strong lock.
* **The problem:** `FOR UPDATE` on both `runtime_case` rows conflicts with the `FOR KEY SHARE` lock that every child-table insert on those cases takes. So while a link is being written, every other case-side write on both cases waits. The comment says the lock stops two links at once from deadlocking. Without it they would not deadlock either: key-share locks do not conflict with each other, and the partial unique index makes the second insert wait, then fail as `LINK_EXISTS`.
* **Fix:** use `FOR NO KEY UPDATE`, as `submission.ts:166` and `filing-record.ts:64` do. Or keep `FOR UPDATE` and change the comment to the real reason (the cases are held while the link and its audit line are written).

### N3 (Nit): the "link ended" audit line stores the other case's id even when the person ending it cannot open that case
* **Where:** `api/src/case-links.ts:97` (`otherCaseId: otherId`).
* **Bug class:** reference data over-shared.
* **The problem:** the API response hides the id (rule 6), but the audit detail on this case keeps it. Whoever reads this case's audit detail gets the id of a case they may not open. This is low impact, because opening that case is still refused by the server.
* **Fix:** record `otherCaseNumber` (which is already read) in place of `otherCaseId`, or store the id only when `sees` is true.

## Checked and fine (focus points from the brief)
* **Migration:** additive. One new table, two functions, and no change to any existing table or row (M2 hashes `runtime_case` before and after). Rollback drops the table, the functions and the migration's own row; M3 re-applies it. Composite FKs `(case, firm_id)` → `runtime_case(id, firm_id)` are ON DELETE CASCADE / ON UPDATE RESTRICT, and the Prisma relations match (same constraint and index names). CHECKs: allowed kinds, status ↔ ended fields, not linked to itself, created_by not blank. The partial unique index on `(firm_id, LEAST, GREATEST, kind) WHERE status = 'ACTIVE'` allows one active link per pair either way round, and allows a new link after one ends (DW3 relink). `case_link_guard` freezes every column except status, ended_at and ended_by, and allows only ACTIVE → ENDED. The CHECK forces ended_at and ended_by to be set when a link ends. The GRANT/REVOKE CREATE around the `xr_wall_reader` ownership follows the PF-8b F4 pattern, and the walls check passes.
* **Races:** link locks both cases in id order. A concurrent duplicate becomes 409 `LINK_EXISTS`, through the index name in the error, as DW1 proves. End locks the link row `FOR UPDATE` with firm and case in the WHERE, then reads it again after the lock (READ COMMITTED, new statement). A second ender gets 409 `LINK_ENDED`, not the trigger's 500.
* **caseScope / caseScopeWhere:** used for the case in the path (all three routes), for the other case when linking, and for `canOpen` in `list` and `end`. `caseScopeWhere` always carries `firmId`. The case-number lookup (`list` line 109, `end` line 95) keeps to `ctx.firmId` and returns the number only.
* **404 vs 403:** a case in the path outside the reader's scope, or in another firm, gets the same 404 "No such case in your firm.". The other case gets the same 404 "No such case to link to in your firm." whether it is outside scope or in another firm (BR-20). A missing key gets PF-4's 403. That matches `features/case-close.ts`, and the routes declare keys, so the firm comes from PF-4's guard (case-firm-door leaves them alone).
* **Leaks when canOpen is false:** the response carries `other.caseNumber` and `canOpen` only, plus `createdBy`/`endedBy` as `staff:<id>`. No client data and no other-case id, as DW4 proves for `list` (I1 covers `end`).
* **Would each test line fail without the change:** yes for DW1-DW6, M1-M3 and MUT. The PR names the wrong builds tried for each fail line. The two gaps are I1 and I2.
* **Judgement rules:** rule 12 is met: every file in the diff belongs to the row. There are no personal names, and no immigration values beyond the requirement's own kind names.

## Questions (work left out, for the Lead to add rows: P-582)
1. `sourceRef` (AG-7-53 §7) is not built. The PR defers it to AG-7-55. It needs a line on that row.
2. Who ends a link (AG-07 D9 Q133) is built as `agent/case:edit`, pending the answer.
3. `.mergify.yml` `case-side` list and the `mig-` slot for `case-links.prisma` (the Lead's file). The migration stays `shared` until then.
4. The backlog's Done-when asks for the migration "on top of the demo data (`check_migrations*`)". No suite by that name exists. M2 proves it on top of three fixture cases on a scratch copy. That is equivalent for a new-table-only migration, but the row's wording should be brought in line.
5. System-made links (AG-7-55 "Create work permit case", AG-7-34 "Change stream") and part 2 (badge, "New case from this case") are separate rows, as the PR says.

## Note for the tech lead (not a finding)
I ran `git checkout 885d972ecc` in the shared working tree to review that exact commit. The author's agent then committed `a5fd1511a2` ("PR body for the qa PR opener") on top of the detached HEAD. I put the branch back with `git checkout claude/runtime-rq07-links && git merge --ff-only a5fd1511a2`: a fast-forward, with no history rewritten. The branch now ends at `a5fd1511a2` locally and has not been pushed. That commit only adds the PR-body record, so it does not change the code reviewed here.

Reviewer: Changes 885d972ecc45ec1e830f949149e1e771a91c89c8

---

# Review, round 2 (diff only): 885d972ecc..711847f269

Scope (REVIEW.md §6): only `git diff 885d972ecc45ec1e830f949149e1e771a91c89c8..711847f269706aa5d706f6651e0901b791650b56`. I read the files in place on the branch, with no checkout this time. Nothing outside that diff is raised.

**0 Important, 2 Nit, 0 Pre-existing**

## What I ran (at 711847f269)
* `check_case_rq07_case_links.ts` on a fresh isolated copy `rq07rv` :4741: **23/23 PASS**.
* `check_pf12_walls.ts`: **111 passed, 0 failed**. The INSERT trigger added to `case_link_guard` still sorts after `0_pf12_firm_first`, and the function's ownership is unchanged. `check_pf11x_case_firm_export.ts`: **18 passed, 0 failed**, now reading `case-links.prisma`.
* Probes on the copy, before stopping it:
  - (a) Run as `xr_app`, the DW3 break line's sequence fails with `permission denied for table case_link`, raised at the trigger's DELETE: the right error.
  - (b) **Mutation:** I granted DELETE back to `xr_data` and ran the same sequence. The link was deleted (rows 0). So the breaker's bypass (a DELETE from the caller's own trigger passes the depth test) was real, and the new `REVOKE` is what closes it. I revoked the grant again afterwards.
  - (c) A case delete run as `xr_app` (the demo reset's role) still takes its link through the cascade (0 links left). The foreign key's cascade runs with the table owner's rights, as the migration comment says.

## Round-1 findings
| # | Status | Evidence in the diff |
|---|---|---|
| I1 | **Fixed** | A new DW4 pass line has `own` end an A1→A3 link from A1 and asserts 200, ENDED, `other.id === null`, `canOpen === false`, A3's number, and A3's id nowhere in the body. If `case-links.ts:99` returned the id, this line would fail. DW5 counts updated (4 created on A1, 1 ended on A1, 6 in total). |
| I2 | **Fixed** (root cause: the allowed path was untested; the code was already right) | New line M4: a direct delete is refused (`never deleted`), deleting case c1 succeeds, and 0 links are left. The MUT insert moved from c1 to c2 because c1 is gone, which is correct. |
| N1 | Fixed | `firm-sections.ts:87` now lists `"case-links"`. |
| N2 | Fixed | `case-links.ts:74-76`: `for no key update`, and the comment now gives the real reason (neither case changes firm or goes away under the insert). |
| N3 | Fixed | `case-links.ts:98`: the audit stores `otherCaseNumber`, never the id. |

## The breaker's additions (in the diff), checked
* `REVOKE DELETE, TRUNCATE ON "case_link" FROM xr_data` (`migration.sql:75`). The app role loses the right (probe a). The cascade still works for the app role (probe c). The comment names the matching kept-table precedents (PF-15b, PF-21b, PF-10a).
* `case_link_guard` now fires on INSERT too (`migration.sql:41-60`). A new link must be ACTIVE and `created_at := now()`. On an end, `ended_at := now()`, reached only after the ACTIVE → ENDED and frozen-columns test. CHECK constraints run after BEFORE triggers, so `case_link_status_ok` still holds. The service's `endedAt: new Date()` is overwritten, and the response reads the stored value back. DW3's break line shows that writing a link as ENDED is refused, and that a back-dated create or end is stamped with the database clock.
* `case_link_by_ok` now requires `^[A-Za-z0-9:._@-]{1,200}$` on `created_by` and, when set, `ended_by`. `staff:<uuid>` matches. A blank or tab value is refused (DW3 break line). `case_link_status_ok`'s ended_by test is now just NOT NULL, because the pattern covers blanks.

## New findings in the diff
### N4 (Nit): the via-trigger assertion matches any "permission denied"
* **Where:** `tests/check_case_rq07_case_links.ts:136` (`/permission denied/.test(viaTrigger)`).
* **Bug class:** loose assertion.
* **The problem:** if `xr_app` ever lost the right to create a temp table or a temp function, the line would still pass without reaching the DELETE.
* **Fix:** match `/permission denied for table case_link/`, which is the text it gives today (probe a).

### N5 (Nit): M4 runs the case delete as the owner, not as the app role
* **Where:** `tests/check_case_rq07_case_links.ts:201` (scratch copy, `xr_studio`).
* **Bug class:** test runs as a stronger role.
* **The problem:** the demo reset deletes cases as `xr_app`, which now has no DELETE on `case_link`. The cascade still passes because it runs with the table owner's rights (probe c), but no line proves that for the app's role.
* **Fix (optional):** in DW3's `asApp` block, delete a spare fixture case that holds a link and assert its links are gone.

## Questions
Unchanged from round 1 (1 to 5). Nothing new is left out in this diff.

Verdict: every round-1 Important is fixed, with a test that fails without the fix. The breaker's changes are sound and tested. No Important is open; the two Nits do not block. The tree is untouched: the branch is still `claude/runtime-rq07-links` at `711847f269`.

Reviewer: Approve 711847f269706aa5d706f6651e0901b791650b56
