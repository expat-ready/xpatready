runtime: FO-8-f1 — "Open a case?" refuses a principal that is not the offer's (422, nothing opened)

**FO-8-f1 (BACKLOG row, new; Lead 33, 6 Dec), runtime lane.** `POST /api/runtime/clients/:id/open-case`, the "Open a case?" offer on a client made from a won prospect (FO-8), no longer accepts a body `principal` that names someone other than the offer's own principal. It answers 422 `PRINCIPAL_NOT_OFFERED` in plain words and opens nothing. No schema, no migration (no migration slot taken), no shared contract changed. Live AI off, US$0.

## Explainer
What changed: when staff open a case from the "Open a case?" offer, the case is always for the person the prospect was won for. Before, the request could name a different principal applicant and the case opened for that other name, on this client's offer. Now such a request is refused with 422 and the words "A case opened from this offer is for <name>, the person the prospect was won for. Leave the principal out and it is filled in for you. Nothing was opened."
Why: FO-8-f1 (Lead 33). The offer is the won prospect's person; a case for anyone else goes through the client's ordinary opening.
What could break: (1) a caller that sent its own principal on this route now gets 422; the web app's "Open the case" button (`web/src/runtime/clients.tsx`) sends no principal, and no other caller or suite sends one. (2) When the client's name is outside the opening's limits (`principalNameOf` gives null: a name under 2 characters), the offer pre-fills no principal and the body's is still taken, as before (without one: 400 naming principal). The screen sends no principal, so such a client cannot be opened from the screen (unchanged; Question 2).

## What and why
* `api/src/case-clients/prospect-won.ts` `openCaseFromOffer`: after the offer is read and before `createCase` (so before the plan-limit check, the case number and any write), a body principal whose `displayName` is not exactly the offer's pre-filled name (`principalNameOf(client.displayName)`) is refused 422 `PRINCIPAL_NOT_OFFERED`. The body was already read through its strict schema (`OpenCaseFromOffer`: trimmed, 2 to 120), so spaces round the offer's own name pass; another letter case, another name, a longer name, a look-alike letter or a no-break space inside is refused (exact comparison, never folded).
* The module card `api/src/MODULE.cases.md`: the FO-8 invariant gains the rule (entry points, tables and tests lines unchanged; the test file is already FO-8's row file's).

## Plan
1. Duplicate check (below). 2. The refusal in `openCaseFromOffer` (done). 3. Pass and fail checks in `tests/check_fo8_prospect_won.ts` (done). 4. Mutation (done). 5. Reviewer and breaker (permissions) on the exact head.

## Done when; stop after 3 tries on any step
* **FO-8-f1 fail:** a body principal that differs from the offer's (another name, another letter case, a longer name) → 422 `PRINCIPAL_NOT_OFFERED` naming the offer's person; nothing opened, no `case.opened`, no case number spent. Check "FO-8-f1 fail: …" in `tests/check_fo8_prospect_won.ts`.
* **FO-8-f1 pass:** a body principal that is the offer's own (spaces round it trimmed) opens the case with that principal. Check "FO-8-f1 pass: …" in the same file.
* **FO-8-f1 short name (review r1):** an offer whose client's name is under 2 characters pre-fills no principal: without one → 400 naming principal, nothing opened (fail); with one → the case opens with it (pass). Checks "FO-8-f1 fail (review r1)" and "FO-8-f1 pass (review r1)".
* Both pass twice on fresh isolated copies; pr-suites and ci green; gate staged; pushed.

Mutation: prospect-won.ts the PRINCIPAL_NOT_OFFERED check removed (`if (false)`) -> "FO-8-f1 fail" and "FO-8 DW3 pass" fail (exit 1)
Mutation: prospect-won.ts the check without `name &&` (every body principal compared, even when the offer has none) -> "FO-8-f1 pass (review r1)" fails, 47/48 (exit 1)

## Checks and results (on cedfd93c1)
* `tests/check_fo8_prospect_won.ts` on fresh isolated copies, live AI off: run 1 (copy rt_fo8fin1, :4651) 48/48, exit 0; run 2 (copy rt_fo8fin2, :4652) 48/48, exit 0; each copy started and stopped around its run. (On 3cc759c80, before review r1: 46/46 twice.)
* `run-suites.sh --changed origin/main..HEAD` selected 719 suites (the module card is read by many), in effect ALL: per `/next` §4 only the touched suite was run here (above); pr-suites runs the rest on GitHub.
* `node product/tools/graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 at base 413 (no rise).
* Walk: none by screens; this row is API only and changes no screen (the "Open the case" button sends no principal, unchanged).

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (FO-8-f1, PRINCIPAL_NOT_OFFERED, "open-case" with principal), the open PRs (records PRs too), main's code (`openCaseFromOffer`, `OpenCaseFromOffer`) and qa/BUGS.md; none. Note: the row FO-8-f1 is not on main's BACKLOG.md yet (`task-spec.py FO-8-f1`: no row); built from the Lead's brief.
Docs read: none (no new library API)
Card unchanged: no; MODULE.cases.md's FO-8 invariant names the new refusal.
Reviewer and breaker: round 1 on 3cc759c80: reviewer Changes (1 Important: the short-name path untested; 2 Nits: the message, a comment), all three fixed in cedfd93c1; breaker Approve (0 Blocker, 0 Major; m1 and m2 Minor, answered in Questions; look-alikes, NFD, zero-width, wrong shapes, idempotency key, 4 concurrent calls and a rename race all held with nothing written). Round 2 (diff 3cc759c80..cedfd93c1): reviewer **Approve cedfd93c195613ffaa53922fa55c70a5c2871a82**, 0 Important, 0 Nit. Every commit after cedfd93c1 is records only (this file and the comments file).

On the demo: nothing to see on a screen; on :4400, `POST /api/runtime/clients/<a won client's id>/open-case` with `"principal": {"displayName": "Someone Else"}` answers 422 `PRINCIPAL_NOT_OFFERED`.
Cost: US$0. Context share: about 25%.

## Questions (also as 'Question for the tech lead' PR comments)
1. **The persona route (outside this row):** outside production, `POST /api/runtime/cases` (x-actor) with an offer client's `clientId` still opens a case with any principal, writes no `case.opened`, and uses up the offer (OFFER_USED afterwards). Production closes that door (QA-621). Recommendation: a small follow-up row that refuses an offer client's `clientId` on that route while its offer is OPEN (409, pointing to open-case).
2. **Short names (breaker m2):** when the client's name is under 2 characters, the offer takes any body principal, but the screen sends none, so a click gets 400 with no way forward. Recommendation: leave the API as it is and add a principal field to the screen's offer card only in that case (a screens row).
3. **Nested unknown keys (breaker m1, existed before this row; shared contract):** `principal: { displayName, surprise }` is taken with `surprise` dropped, although `OpenCaseFromOffer`'s comment promises refusal by name. Recommendation: `.strict()` on `NewCase.principal` in `contracts/runtime.ts`, as its own row (a shared contract, so not in this PR).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSijYsrjgGypvhMBAv
