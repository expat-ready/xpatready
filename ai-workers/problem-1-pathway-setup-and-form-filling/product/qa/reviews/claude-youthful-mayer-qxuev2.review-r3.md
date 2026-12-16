# Review round 3: PR #6424, R1.35 AG7-IMPORTCASE (API only, risky: schema/migration)

Reviewer: Claude (same reviewer as rounds 1 and 2). Round 3 allowed by the tech lead (diff only, scope: break r2 N1, plus
N2, the two r2 Nits and DW9). Head reviewed: `bf854630d93efdc4f22336fba4a6a27c54413c75`. Read only
`git diff fb33869fcb..bf854630d9` (8 files; 4 are round-2 records and the PR body, skipped by REVIEW.md §2).

**0 Important, 1 Nit, 0 Pre-existing**

## Run (mine, never :4400)
`zsh tools/isolated.sh rev3_ag7 4755 start --ttl 60` then `tsx tests/check_ag7_importcase.ts 4755 xr_studio_rev3_ag7`:
**22/22 passed, exit 0** (DW9 fail: 409 `imported_values_wait`, stages `CURRENT…`; DW9 pass: confirm 200, start 201,
`ENDED_NEXT_STARTED,CURRENT`; DW8 fail: 500, 0 answers, still PROPOSED, retry 200). The isolated copy was stopped after.
(The copy needs the demo cluster on 54329; I started only that database with `pg_ctl` and stopped it after, no app on
:4400.) I did not rerun c617 or bk17; the builder reports 32/32 and 26/26.

## Earlier findings, checked
* **Break r2 N1 (proposal about the application stranded by Start next stage): fixed, at the root cause.**
  `api/src/case-stages.ts:250-253`: inside the start's `$transaction`, after `SELECT … FOR UPDATE` on the case row and
  the current-stage re-read, it counts `case_imported_value` rows for `cur.applicationSubjectId` in state PROPOSED and
  throws 409 `imported_values_wait` in words. Nothing has been written at that point (only reads after the lock), and the
  throw rolls the transaction back, so "Nothing was started" holds. No race: proposals are only created at the opening,
  and a confirm that is in flight leaves the row PROPOSED until it commits, so the start refuses rather than ending a
  stage under it. Principal proposals are rightly left out (the person carries over to the next stage). DW9
  (`tests/check_ag7_importcase.ts:210-232`) has a fail and a pass case on a real two-stage route, and its fail case would
  give 201 without the change, so it proves the fix.
* **Break r2 N2 (`importedBy` was caller text): fixed.** `case-import.ts:28-29` drops the field (strict object, so a
  body that sends it is refused 400); `writeProposals` takes `importedBy` from the opening's `by` (`case-import.ts:55,67`;
  `runtime.ts:461`), the same actor as the audit line. DW6's "markup" row now sends `importedBy: "staff:someone-else"`
  and expects 400 (`check_ag7_importcase.ts:156`); DW3 still checks the line reads "by staff:ag7-check" when `by` is passed
  (`:83,112`).
* **Reviewer r2 Nit 1 (DW8 proved nothing about the one-transaction claim): fixed.** `check_ag7_importcase.ts:191-200`
  makes the proposal's move fail with a temporary trigger, dropped in `finally`, then checks no answer was saved, the row is
  still PROPOSED and a retry confirms.
* **Reviewer r2 Nit 2 (the refusal rules exist in two places): fixed.** `runtime.ts:824-825`: saveAnswer's doc comment
  points to `proposalProblem`.

## Findings
1. **Nit** (preview and start disagree): `api/src/case-stages.ts:252`. The new refusal is checked only on POST; the
   preview (GET `…/stages/next`, `compute`) still offers the start with `refused: null`, so the officer fills in key
   details and a reason and only then learns that a proposal is waiting. Fix: have `compute` set `refused` to the same
   words when the application has PROPOSED imported values, and keep the check under the lock as the final word.
   (Not blocking: API only, and the 409 is in words.)

## Questions (left-out work, for the tech lead's register)
* This diff turns "a proposal no confirm can save" from a stranded row into a **blocked stage start**. If
  `proposalProblem` ever misses a saveAnswer refusal (the duplicated rules r2 Nit 2 flagged), the case cannot move on,
  because PROPOSED only ever moves to CONFIRMED. The per-value Dismiss already listed under AG7-IMPORTCASE-HARDEN (AG-7-117
  §6's Dismissed state) is the way out; I suggest it is a row before AG18-START puts imported cases through stages.

Reviewer: Approve bf854630d93efdc4f22336fba4a6a27c54413c75
