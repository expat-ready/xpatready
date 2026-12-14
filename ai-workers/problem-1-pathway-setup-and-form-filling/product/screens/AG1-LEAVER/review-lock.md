# Review: PR #6796, AG1-LEAVER-LOCK (runtime, no screen), round 1

Reviewed commit: `271a47a420da05abe3e5a5723b12e580d647f8bf`. Scope: only `git diff 8d6d107bcb..271a47a420`. The branch is stacked on #6764, whose head `8d6d107bcb` was already approved, so #6764 is not reviewed again here.
Rules: root `REVIEW.md` (findings tagged Important, Nit or Pre-existing). Risky PR (§5, permissions and sign-in): this changes the authorisation check on a staff change.

**0 Important, 1 Nit, 0 Pre-existing**

## What the diff claims and what proves it
Spec: `WorkHandover.handOver` opened its own `$transaction`, so it skipped `inFirm`'s actor re-check under the lock (#6764 break m2). Done when: a sender deactivated between the guard's read and the hand-over is refused (401 or 403) and nothing is handed over, and the AG1-LEAVER suite still passes.

1. **The move out of `inFirm` changes no behaviour.** `actor-lock.ts:13-20` `lockFirmAsActor` has the same five statements that `service.ts` `inFirm` had before (`git diff 8d6d107bcb..271a47a420`, service.ts hunk @@ -282): the same `firmScope(actor.firmId).firmId`, the same `for no key update` lock, the same staff and revocation reads scoped to the firm, the same 401 `SESSION_REVOKED` and 409 `ROLES_CHANGED` with the same wording, in the same order. `inFirm` (`service.ts:285-290`) now calls it first and then `fn(tx)`, as before. Only comments moved. No lock-timeout handling was added or lost (inFirm had none).
2. **`handOver` takes the lock before the re-check and before every write.** At `work-handover.ts:160` the bare firm lock is replaced by `lockFirmAsActor(tx, s)`. It is the first statement in the transaction: the leaver read (161), the status and body refusals (162-164) and `applyWork` (165: the receiver `for share`, the savepoint and every module's `apply`) all run after it. A refusal throws inside `$transaction`, so nothing commits, and `afterWork` (167) is not reached.
3. **The test exercises the race and fails without the fix.** L11 (`check_ag1_leaver_handover.ts:337-353`) registers a module whose `prepare` deactivates the sending Admin. `prepareWork` runs at `work-handover.ts:158`, which is after the controller guard (`@PermissionKeys`, which read the Admin as ACTIVE) and before the transaction, so this is exactly the window between the read and the hand-over. The test asserts 401 `SESSION_REVOKED`, the lead still belongs to the leaver, and the module did not apply. The pass case (a second active Admin then moves the lead) shows that the refusal is about the sender, not about the leaver.
   * Run at 271a47a: `AG1-LEAVER hand-over: 97 PASS, 0 FAIL`.
   * The mutation, run in a scratch worktree where `work-handover.ts` was restored to its 8d6d107bcb version (the repository source was not edited): `FAIL L11 fail … {"status":200,…"moved":2,…"applied":1}`, giving `96 PASS, 1 FAIL`. The test would fail without the fix, which matches the PR body's mutation line.
4. **Other writes in the hand-over path that skip the check: none found.** `prepareWork` (`work-handover.ts:96-104`) only reads outside data (the booking module's `prepare` at `front-office/booking/work-handover.ts:39` is `handOverBusy`, a calendar read). `afterWork` runs only after a commit that passed the check. The other caller of `applyWork`, deactivate at `service.ts:382-410`, already runs inside `inFirm`. This fix addresses the **root cause**: there is now one copy of the check, and both transactions call it.

## Findings
**N1 (Nit, untested new branch).** `work-handover.ts:160`: the hand-over now also returns 409 `ROLES_CHANGED` when the sender's roles change during the request. The PR body states this under "What could break", but no test covers this path. It is not part of Done-when, and the same code is already tested through `inFirm`, so this is not blocking. Fix: an optional L11b, where the module's `prepare` ends the Admin role grant and the test expects 409 with nothing moved.

## Questions (work this PR leaves out, P-582)
None for this row. Other `for no key update` sites outside identity (for example `billing/plan-change/service.ts:160`, `terms/service.ts:89`) take the firm's lock without re-checking the actor. They are outside this diff and this row. If the Lead wants the same guarantee there, that needs a separate row (it is not raised here as a finding).

## Journey test (reviewer role)
Not applicable. This is a runtime row with no screen change, and the PR body says the staff panel's "Hand over their work" behaves as before for an active sender. No journey score is given for this check.

## House rules (REVIEW.md §9)
Rule 12: every file in the diff belongs to the row (the helper, the two callers, the L11 test and the PR body). The diff contains no personal names, secrets or new technology.

Reviewer: Approve 271a47a420da05abe3e5a5723b12e580d647f8bf

---

# Round 2 (diff only, P-277: `git diff 271a47a420..8b2952d57b`)

Reviewed commit: `8b2952d57b760a630d67e8d32ba42392f42d0104`. Read only the four files in that diff: the L11 test, the PR body, this file and the breaker's report (the last two are records).

**0 Important, 0 Nit, 0 Pre-existing**

## Round-1 findings
* **N1 (Nit, untested new branch) and breaker m2 (only one refusal tested, 403 accepted): fixed.** `check_ag1_leaver_handover.ts:349` now pins 401 for the deactivated case (403 is no longer accepted). `:353-364` adds `midwayCase`: a module whose `prepare` makes the change in the middle of the request. In the **demoted** case it ends the Admin grant and grants CASE_OFFICER, and the test expects 409 `ROLES_CHANGED`. In the **signed-out** case it adds a `sign-out-everywhere` revocation, and the test expects 401 `SESSION_REVOKED`. Each case also asserts that the lead still belongs to the leaver and that nothing was applied. `err` captures any error from the mid-request change and the test requires it to be null. `prepareWork` swallows errors from `prepare`, so without this check a failed set-up would pass silently. This fixes the root cause of the gap: the test now covers every refusal of `lockFirmAsActor` on this path, not just one.
* **Breaker m1 (the calendar read runs before the re-check):** the PR body keeps it with a one-line reason: the order predates this PR, it is deliberate so that no outside call is made under the firm lock, and the read is discarded. I accept that reason. It was a Minor, not an Important.
* **Round-1 Questions (other takers of the firm lock):** the PR body sends them to the tech lead as a possible row. That is consistent with round 1.

## Evidence
* Head `8b2952d57b`: `AG1-LEAVER hand-over: 99 PASS, 0 FAIL`. All three L11 fail cases and the L11 pass case pass.
* Mutation, run in a throwaway `git worktree` at 8b2952d57b that was removed afterwards (the main checkout was not touched): I deleted `await lockFirmAsActor(tx, s);` from `work-handover.ts:160`. Result: `96 PASS, 3 FAIL`. The deactivated, demoted and signed-out cases each fail with `status 200, applied 1`, and the two new cases show `err "null"`, so their mid-request change did happen. Each new case fails on its own status check, whatever the earlier case left behind. This matches the PR body's mutation and checks lines.
* PR body (`product/qa/reviews/claude-dreamy-cannon-0ypmm2.pr-body.md`): the Done-when line, the mutation line and the checks line are updated to 99 / 96+3, and there is one answer for each round-1 finding (N1/m2, m1, Questions). It ends with the attribution lines.

## House rules (REVIEW.md §9)
Nothing new: the change is test-only plus records, with no names, secrets or new technology.

## Journey test (reviewer role)
Not applicable. This is a runtime row with no screen change. No journey score is given.

Reviewer: Approve 8b2952d57b760a630d67e8d32ba42392f42d0104

---

# Round 3 (diff only: d43915442b..b8617465a8, types fix)

Reviewed commit: `b8617465a8f867a7b7a2ad66ed0cb8d4ae1c41fb`. I read only `git diff d43915442b5a10e2160eef3aa74c6c4f62512269..b8617465a8f867a7b7a2ad66ed0cb8d4ae1c41fb`: one line in `prototype/studio/tests/check_ag1_leaver_handover.ts`.

**0 Important, 0 Nit, 0 Pre-existing**

## The change
* `check_ag1_leaver_handover.ts:69` adds `code?: string;` to the test's local `Body` response type. This fixes the root cause of the two TS2339 errors CI reported ("Property 'code' does not exist on type 'Body'"): the round-2 assertions at `:349` (`late11.body.code === "SESSION_REVOKED"`) and `:361` (`r.body.code === code`) read a field that the type did not declare. Those are the only `.code` reads in the file.
* No runtime change: the edit is a type annotation, which is erased at run time. The type matches what the server sends: `actor-lock.ts:18` and `identity/service.ts:192` give `code` as a string (`SESSION_REVOKED`, `ROLES_CHANGED`). Nothing else needs changing.

## Commands (run at b8617465a8)
* `NODE_OPTIONS=--max-old-space-size=12288 node ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/typecheck.mjs` (repo root): exit 0. `PASS no new type errors (15 known, 0 fixed)`. api: 15 errors, which are the known baseline. None is in `check_ag1_leaver_handover.ts`. web: 0.
* `npx tsx --tsconfig api/tsconfig.json tests/check_ag1_leaver_handover.ts` (from `prototype/studio`, local Postgres): exit 0. `AG1-LEAVER hand-over: 99 PASS, 0 FAIL`. This is the same count as round 2.

## Journey test (reviewer role)
Not applicable. The change is a type-only line in a test, with no screen change. No journey score is given.

Verdict: Approve b8617465a8f867a7b7a2ad66ed0cb8d4ae1c41fb
