runtime: FO-8-f1 — "Open a case?" refuses a principal that is not the offer's (422, nothing opened)

**FO-8-f1 (BACKLOG row, new; Lead 33, 6 Dec), runtime lane.** `POST /api/runtime/clients/:id/open-case`, the "Open a case?" offer on a client made from a won prospect (FO-8), no longer accepts a body `principal` that names someone other than the offer's own principal. It answers 422 `PRINCIPAL_NOT_OFFERED` in plain words and opens nothing. No schema, no migration (no migration slot taken), no shared contract changed. Live AI off, US$0.

## Explainer
What changed: when staff open a case from the "Open a case?" offer, the case is always for the person the prospect was won for. Before, the request could name a different principal applicant and the case opened for that other name, on this client's offer. Now such a request is refused with 422 and the words "A case opened from this offer is for <name>, the person the prospect was won for. Leave the principal out, or open a case for the client instead. Nothing was opened."
Why: FO-8-f1 (Lead 33). The offer is the won prospect's person; a case for anyone else goes through the client's ordinary opening.
What could break: (1) a caller that sent its own principal on this route now gets 422; the web app's "Open the case" button (`web/src/runtime/clients.tsx`) sends no principal, and no other caller or suite sends one. (2) When the client's name is outside the opening's limits (`principalNameOf` gives null, under 2 characters), the offer pre-fills no principal and the body's is still taken, as before (the opening asks for one).

## What and why
* `api/src/case-clients/prospect-won.ts` `openCaseFromOffer`: after the offer is read and before `createCase` (so before the plan-limit check, the case number and any write), a body principal whose `displayName` is not exactly the offer's pre-filled name (`principalNameOf(client.displayName)`) is refused 422 `PRINCIPAL_NOT_OFFERED`. The body was already read through its strict schema (`OpenCaseFromOffer`: trimmed, 2 to 120), so spaces round the offer's own name pass; another letter case, another name or a longer name is refused.
* The module card `api/src/MODULE.cases.md`: the FO-8 invariant gains the rule (entry points, tables and tests lines unchanged; the test file is already FO-8's row file's).

## Plan
1. Duplicate check (below). 2. The refusal in `openCaseFromOffer` (done). 3. Pass and fail checks in `tests/check_fo8_prospect_won.ts` (done). 4. Mutation (done). 5. Reviewer and breaker (permissions) on the exact head.

## Done when; stop after 3 tries on any step
* **FO-8-f1 fail:** a body principal that differs from the offer's (another name, another letter case, a longer name) → 422 `PRINCIPAL_NOT_OFFERED` naming the offer's person; nothing opened, no `case.opened`, no case number spent. Check "FO-8-f1 fail: …" in `tests/check_fo8_prospect_won.ts`.
* **FO-8-f1 pass:** a body principal that is the offer's own (spaces round it trimmed) opens the case with that principal. Check "FO-8-f1 pass: …" in the same file.
* Both pass twice on fresh isolated copies; pr-suites and ci green; gate staged; pushed.

Mutation: prospect-won.ts the PRINCIPAL_NOT_OFFERED check removed (`if (false)`) -> "FO-8-f1 fail" and "FO-8 DW3 pass" fail (exit 1)

## Checks and results (on 3cc759c80)
* `tests/check_fo8_prospect_won.ts` on fresh isolated copies, live AI off: run 1 (copy rt_fo8f1, :4642) 46/46, exit 0; run 2 (copy rt_fo8f1b, :4643, started and stopped in the same command) 46/46, exit 0.
* `run-suites.sh --changed origin/main..HEAD`: RESULT_SUITES
* `node product/tools/graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 at base 413 (no rise).
* Walk: none by screens; this row is API only and changes no screen (the "Open the case" button sends no principal, unchanged).

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (FO-8-f1, PRINCIPAL_NOT_OFFERED, "open-case" with principal), the open PRs (records PRs too), main's code (`openCaseFromOffer`, `OpenCaseFromOffer`) and qa/BUGS.md; none. Note: the row FO-8-f1 is not on main's BACKLOG.md yet (`task-spec.py FO-8-f1`: no row); built from the Lead's brief.
Docs read: none (no new library API)
Card unchanged: no; MODULE.cases.md's FO-8 invariant names the new refusal.
Reviewer and breaker: RESULT_REVIEW

On the demo: nothing to see on a screen; on :4400, `POST /api/runtime/clients/<a won client's id>/open-case` with `"principal": {"displayName": "Someone Else"}` answers 422 `PRINCIPAL_NOT_OFFERED`.
Cost: US$0. Context share: about 25%.

## Questions
None for the tech lead. (Not in this row: the direct `POST /api/runtime/cases` with a `clientId` can still name any principal for an existing client; that is the client's ordinary opening, which the message points to.)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSijYsrjgGypvhMBAv
