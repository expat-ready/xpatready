runtime: FO-8-f2 — POST /api/runtime/cases refuses a client whose "Open a case?" offer is open (409, nothing opened)

**FO-8-f2 (Lead 34, #5309 question 3), runtime lane.** On local and test copies, the persona route `POST /api/runtime/cases` (x-actor) no longer opens a case on a client while that client's "Open a case?" offer (FO-8) is OPEN. It answers 409 `OFFER_OPEN` in plain words, pointing to `POST /api/runtime/clients/<id>/open-case`. Nothing is opened and the offer stays open. No schema, no migration, no shared contract changed. Live AI off, US$0.

## Explainer
What changed: a client made from a won prospect gets its first case from the "Open a case?" offer. Before this change, the simulated-person route could open that client's case with any principal applicant, write no `case.opened`, and use up the offer. Now that route refuses while the offer is open, with the words "This client came from a won prospect and its "Open a case?" offer is still open, so open the case from the offer (POST /api/runtime/clients/<id>/open-case). Nothing was opened."
Why: FO-8-f2 (Lead 34, from #5309 question 3). The offer is the one way a won client's case opens with the right principal and the `case.opened` event.
What could break: (1) a caller that opened a won client's first case through `POST /api/runtime/cases` with its `clientId` now gets 409. The web app's Open a case dialog (`web/src/runtime/cases.tsx`) sends no `clientId`, and Demo › Sample case sends none either. (2) Once the offer is USED, WITHDRAWN or CHANGED, or for a client from no prospect, the route opens as before. (3) Production is unchanged: QA-621 already refuses the route there, before this check runs.

## What and why
* `api/src/runtime.ts` `createCase`: inside the opening's transaction, after the firm's opening lock and the plan-limit check, a given client (`clientId`) is read once. If the opening is not the offer's own (no `inTx`: `openCaseFromOffer` is the only caller that passes it) and `offerOf(tx, client).state` is `OPEN`, the call is refused with 409 `OFFER_OPEN` (`openCase` names the route). The transaction rolls back, so no case, no number and no party are left. The check runs after the lock, so it reads the offer as of this commit: a client that a re-won prospect is updating reads OPEN once the update commits.
* The module card `api/src/MODULE.cases.md` adds the rule to the FO-8 invariant. Its entry points, tables and tests lines are unchanged.
* `tests/check_fo8_prospect_won.ts`: two new checks. One existing check (DW2 review N2) is updated: its direct-route call now ends 409 `OFFER_OPEN`, not 201, because the client's offer is OPEN again after the update it waited for. Before the update commits the offer reads CHANGED, which would have let the call through, so the 409 still shows that the call waited on the lock. `tDirect >= tChanged` is kept.

## Plan
1. Duplicate check (below). 2. The refusal in `createCase` (done). 3. Pass and fail checks (done). 4. Mutation (done). 5. Opus reviewer on the exact head.

## Done when; stop after 3 tries on any step
* **FO-8-f2 pass:** `POST /api/runtime/cases` with an offer client's `clientId` while the offer is OPEN → 409 `OFFER_OPEN`, pointing to open-case. No case, no `case.opened`, no case number spent, and `offerOf` still reads OPEN. Check "FO-8-f2 pass: …" in `tests/check_fo8_prospect_won.ts`.
* **FO-8-f2 fail:** a client with no open offer still opens on that route: one from no prospect, and one whose offer was used. Check "FO-8-f2 fail: …" in the same file.
* Both pass twice on fresh isolated copies, and my own Opus reviewer approves the head.

Mutation: runtime.ts the OFFER_OPEN check disabled (`if (false && …)`) -> "FO-8-f2 pass", "FO-8 DW2 fail (review N2 …; FO-8-f2)" and "FO-8 DW3 pass" fail (exit 1)

## Checks and results (on 43d0f6b02)
* `tests/check_fo8_prospect_won.ts` on fresh isolated copies, live AI off, poll at its 1-hour maximum (the suite's usage line). Run 1 (copy rt_fo8f2a, :4661): 50/50, exit 0. Run 2 (copy rt_fo8f2b, :4662): 50/50, exit 0. Each copy was started and stopped around its run. The mutation ran on its own copy (rt_fo8f2m, :4663).
* The other suites that send `clientId` to `POST /api/runtime/cases`: `check_csk1_client.ts` 64/64, exit 0 (copy rt_csk1, :4664); `check_qa621_persona_door_production.ts` 16 passed, 0 failed, exit 0.
* `run-suites.sh --changed origin/main..HEAD` selects 698 suites (runtime.ts and the module card are read by many), which is in effect ALL. Per `/next` §4, only the touched and nearest suites were run here (above); pr-suites runs the rest on GitHub.
* `node product/tools/graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413 at base 413 (no rise). `tsc -p api/tsconfig.check.json`: no error in the changed files.
* Walk: none by screens. This row is API only and changes no screen: the Open a case dialog sends no `clientId`.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (FO-8-f2, OFFER_OPEN, "open-case" on the persona route), the open PRs and branches (fo8-f2), main's code (`createCase`, `offerOf` callers) and qa/BUGS.md; none. Note: row FO-8-f2 is not in main's BACKLOG.md yet (`task-spec.py FO-8-f2`: no row), so it was built from the Lead's brief.
Docs read: none (no new library API)
Card unchanged: no; MODULE.cases.md's FO-8 invariant names the new refusal.
Reviewer: round 1 on 43d0f6b02, the Opus reviewer **Approve 43d0f6b021ce0ea460c321a5bfbd53826d6d60fb**, 0 Important, 3 Nits (answered in the comments file with no code change), 0 Pre-existing; its own run 50/50. No breaker (not risky: no screen, money, permission or schema). Every commit after 43d0f6b02 is records only.

On the demo: nothing changes on a screen. On :4400, `POST /api/runtime/cases` (x-actor user-O) with a won client's `clientId`, before its offer is used, answers 409 `OFFER_OPEN`.
Cost: US$0.

## Questions (also as 'Question for the tech lead' PR comments)
1. **CHANGED window (the reviewer's):** while an offer reads CHANGED, the persona route still opens that client's case (no case.opened, and the client then keeps its old type). This was already so before this change. Recommendation: a follow-up row that refuses CHANGED on that route too (409 OFFER_CHANGED).
2. **The row:** FO-8-f2 is not in main's BACKLOG.md yet. Please add it in a records PR.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPQKCcWZJvJWDdEK37
