# Review: PR #6424, AG7-IMPORTCASE (R1.35, import), round 2 (diff only)

Reviewed commit: `fb33869fcb41fe8257168ce0dabaef80ddb222c3` (branch `claude/youthful-mayer-qxuev2`). Per REVIEW.md §6 and P-277 I read only `git diff ed6b01318d..fb33869fcb`: 8 files. The code is in `api/src/case-import.ts`, `api/src/runtime.ts`, `rollback.sql` and `tests/check_ag7_importcase.ts`, and the rest is records. `migration.sql` is unchanged.
This is a risky PR (schema and migration, REVIEW.md §5). Each round-1 Important is checked below as fixed, or resolved with a reason.

**0 Important, 2 Nit, 0 Pre-existing**

## What I ran (isolated copy `rev2_ag7` on :4753, started and stopped in the same command; never :4400)
* `tests/check_ag7_importcase.ts 4753 xr_studio_rev2_ag7`: **19/19 PASS**, exit 0. This matches the builder's run on dc074741.
* A probe of my own, on a fresh copy. It ran as an untracked temporary file and was removed afterwards, so the tree is clean. **8/8 PASS**:
  * P1: I added a trigger that fails the proposal's `UPDATE`, so the confirm fails after the answer row is written. The confirm got 500, 0 answer rows were left, and the proposal was still PROPOSED. With the trigger removed, a retry got 200.
  * P2: a confirm with no body got 400 "Send the id of the answer you saw, or null when there was none."
  * P3: `putAnswer`, which passes no `inTx`, still saved (200), and a stale second save still got 409.
  * P4: `case.uses_representative` was refused at the import with 422.
  * P5: the nested blank `[" ", {}]` got 400, and `false` is not treated as blank.
* Rollback, run for real on the same copy:
  * `psql -1 -f rollback.sql` gave `DELETE 1` and `COMMIT`. The migration's `_prisma_migrations` row went 1 → 0 and `runtime_case.origin` was gone.
  * `prisma migrate deploy` then re-applied the migration: row back to 1, column back.

## Round-1 findings, one by one
1. **I1, a proposal that can never be confirmed: fixed (root cause).** `case-import.ts:74-83` `proposalProblem` checks each value at the import against what `saveAnswer` (`runtime.ts:826-871`) would refuse. The checks use the same `isFilingFact(fact, place)`, `per_row`, declaration and `USES_REPRESENTATIVE` rules, and the same `PutAnswer.shape.value` check. A failure refuses the whole opening, with nothing written. DW6 covers rows, level, blank, markup and control characters on the real release. It also covers the declaration rule through `proposalProblem` with a one-fact snapshot, because the Sample release asks no declaration, and states this. The representative rule is stricter than `saveAnswer`'s: it refuses always, not only when the case has a representative. That is safe, because a refusal at the import is never a proposal that gets stuck. See Nit 2 on drift.
2. **I2, a confirm silently overwrote a newer answer: fixed.**
   * `runtime.ts:474-476`: each list item carries `current: {id, value}`. It is read on the same key `saveAnswer` uses: same subject (for a person or the case, `stored` equals `subjectId`, `runtime.ts:282`), `rowKey` null and not superseded.
   * `runtime.ts:491`: the confirm takes `expectedId` from its body (`ConfirmImported`, `case-import.ts:39`, which is `PutAnswer`'s required, nullable id) and hands it to `saveAnswer` without change, so the stale check at `runtime.ts:896` now applies.
   * DW7 fail case: an answer typed after the import, then a confirm with `null`, gives 409. The answer stays "TypedSince" and the proposal stays PROPOSED. DW7 pass case: the confirm with the id that was shown replaces the answer.
3. **I3, the confirm was not atomic: fixed.**
   * `runtime.ts:899`: `saveAnswer` runs `inTx(tx, newId)` last, inside its own `$transaction`, after the new answer row is created.
   * `runtime.ts:492-496`: the confirm's step locks the proposal (`SELECT … FOR UPDATE`), refuses with 409 unless it is PROPOSED, and records `answerId` as the new answer's id. The id is no longer read back afterwards.
   * My probe P1 shows that a failure in that step leaves neither the answer nor the move.
   * See Nit 1: DW8 alone does not prove this.
4. **I4, the rollback left the migration recorded as applied: fixed.**
   * `rollback.sql:5-16` now has `BEGIN; … COMMIT;`, deletes its own `_prisma_migrations` row, and has a `psql -1 -f` usage line, the same form as cs98a.
   * The real run is quoted above. The `WARNING: there is no transaction in progress` under `psql -1` is harmless and the same as cs98a's.
5. **Nit (round 1), a reused key ignored the batch: fixed.** `runtime.ts:327` puts `imported` (batch, source and values) into the fingerprint only for an import, so a direct request's fingerprint is byte-for-byte the same as before. The test's idempotency line checks that the same key with other values gives 409, and that the same key used as a direct opening gives 409.

## Breaker's findings named in the brief
* **F4, empty-looking values: fixed.** `case-import.ts:18` `isBlank` treats spaces, `{}`, `[]` and nested blanks as empty, and these are refused with 400. It is tested in DW6 and in my P5.
* **F7, `importedBy` is free text: fixed as far as asked.** `case-import.ts:29`: a user-id pattern, so markup gives 400 (DW6). It is still caller text, not tied to the signed-in user. The audit line uses the real `by`, so this is acceptable for an API that only staff call. The PR body's wording about a "key" is corrected.
* **F3, gaps in the database rules for xr_app: the reason is accepted.** It was Minor, not Important, so §5 does not require it. xr_app is the app itself, and the app writes these rows only through `writeProposals` and the confirm. PF-12's firm walls (the per-firm row security) hold: the breaker confirmed it, and round 1's `check_pf12_walls` gave 111/111. A key on `answer_id` needs a back-relation in another area's schema file. The follow-up AG7-IMPORTCASE-HARDEN names all three holes, plus the Dismiss question.

## saveAnswer's other callers
`inTx` is the last, optional argument (`runtime.ts:826`), and it runs only `if (inTx)` (`runtime.ts:899`). There is no early return that would skip it. Every `saveAnswer` path writes one answer row inside the transaction before it runs. The other two callers pass six arguments, so their behaviour does not change: `runtime.ts:809` (`putAnswer`) and `person-link.ts:467` (the person's own link). My P3 run and the unchanged suites confirm this. The confirm route was added in this PR, so making the confirm body required breaks no existing caller.

## Findings (new in this diff)
1. **Nit: DW8 does not prove I3 (test proves nothing).** `tests/check_ag7_importcase.ts:181-188` checks "two at once: one 200, one 409, one answer, linked". The round-1 code also passed this: the breaker ran 6 concurrent confirms and got one success, one answer row and `answer_id` linked, because `saveAnswer`'s own stale and unique checks serialise the two writes. The atomicity is real (I read the code and saw it in my P1), but no committed test would fail if the move went back outside the transaction. *Fix:* add P1's case to the check: a temporary `BEFORE UPDATE` trigger that raises for the value's id, then confirm, and assert 0 answers and PROPOSED, then drop the trigger.
2. **Nit: the import's copy of saveAnswer's rules can drift (rules duplicated).** `case-import.ts:74-83` repeats five rules from `runtime.ts:833-850`. A rule added to `saveAnswer` later would let unconfirmable proposals in again (I1's class). *Fix:* add a one-line comment in `saveAnswer` beside those rules that points to `proposalProblem`, or move the shared checks into one function that both call.

## Journey test (reviewer role)
The journey test does not apply, as in round 1: this PR is API only and builds no screen, so I give no score out of 10. Verify imported values is the follow-up AG7-IMPORTCASE-UI.

## Questions (left-out work, P-582)
* A proposal about the application ("case") is tied to that stage's application subject. If the case moves to its next stage before the confirm, `saveAnswer` refuses it with 409 "moved to its next stage" every time. Nothing can clear it until a per-value Dismiss exists. This belongs to AG7-IMPORTCASE-HARDEN's Dismiss question, which the tech lead decides, and could be noted there.
* The follow-ups AG7-IMPORTCASE-HARDEN and AG7-IMPORTCASE-UI need their rows, as the PR body says.

Reviewer: Approve fb33869fcb41fe8257168ce0dabaef80ddb222c3
