Title: runtime: R1.80 NIGHTLY-J10-IDS — the recruitment routes answer 404 to a malformed id before the body (J-10 W5)

Fixes the one red walk of nightly run 49761613234 (16 Dec, main 50420f7555, job 153298054370, walk j_10). US$0, live AI off. Touches `api/src/case-delivery/corporate/recruitment.ts` (the controller's id check only) and `tests/check_cs98c_recruitment.ts`. No schema, contract, web or service change.

## Explainer
What changed: the four recruitment routes that take a body (CS-98c: `POST cases/:id/corporate/recruitment/channels`, `PATCH …/channels/:channelId`, `POST …/candidates`, `PATCH …/candidates/:candidateId`) read the body before the id. So a malformed id with an empty or bad body answered 400, where the rule (R1.10, J-10 W5) is 404. Each now checks that its `:id`, `:channelId` and `:candidateId` are UUIDs first, the same one-line check `corporate/routes.ts` got on 15 Dec (NIGHTLY-FIX-1215). A malformed id gives 404 NOT_FOUND ("No such LMIA file / channel / candidate in your firm."). The body check is not changed: with well-formed ids, a bad body is still 400 naming its field. The firm lookup stays in the service.
What could break: nothing for a well-formed id. Only a malformed id changes, from 400 to 404.

**The row names other routes than the ones that are red (not a silent deviation).** The BACKLOG row and the brief name the client routes `POST clients/:id/corporate/locations` and `…/stream-proposal`. Those were fixed on 15 Dec (commit effacf8e3e, NIGHTLY-FIX-1215) and answer 404 on main. The 16 Dec nightly log names the recruitment routes instead: "POST /api/runtime/cases/:id/corporate/recruitment/channels id:id → 400", "PATCH …/channels/:channelId id:id → 400", "PATCH …/channels/:channelId id:channelId → 400", "POST /ap…" (the log cuts off). They merged with CS-98c after the 15 Dec fix (J-10 W5 went from 148 to 154 routes). They are in the same folder, have the same cause and take the same id-parsing-only fix, and J-10 cannot pass without them, so this PR fixes them.

## Plan
1. Duplicate check. 2. Read the nightly log for the routes that are red. 3. The id-first check in the recruitment controller, with a pass/fail pair in the CS-98c suite. 4. j_10 on a fresh isolated copy, the touched suite, the mutation, typecheck, lint, graph, any count, the changed suites. 5. Fresh exact-head review.

## Done when; stop after 3 tries
The nightly walk j_10 passes on an isolated copy and a malformed id answers 404 (`tests/journeys/walk.mjs j_10`; `tests/check_cs98c_recruitment.ts`, whose new fail case fails before the fix); the api tests and typecheck exit 0; the PR has its hand-over comment. Stop after 3 tries at any refused or red step, and write the refusal word for word in a PR comment.

## Checks and results
On code head 6a1b0b803b497741a69a5fb7f5e4c75f9fc06aab, fresh isolated copies, never :4400, no request to staging:
* `node studio/tests/journeys/walk.mjs j_10`: **21 PASS, 0 FAIL, exit 0.** "J-10 W5 case side (154 routes, 155 probes): an unknown field answers 400 naming it; a malformed id answers 404 — []".
* `check_cs98c_recruitment.ts` on copy rt_cs98c :4699: **55/55, exit 0.** Its new pair:
  * Fail: 8 probes (a malformed case id on the 4 routes; a malformed channel or candidate id under a random and under the firm's own case id) with an unknown field in the body → `[404×8]`, code NOT_FOUND.
  * Pass: the firm's own well-formed ids with an unknown field → 400 with a field error on each; nothing written.
* Typecheck (`npm run typecheck`): **exit 0** (no new type errors; 15 known, as on main).
* Lint on the two files: **exit 0**. `graph.mjs --check`: **exit 0**. `count-any.mjs --against origin/main`: **exit 0** (413 = 413).
* `run-suites.sh --changed origin/main..HEAD`: 86 suites chosen; result in the hand-over comment.

Mutation: recruitment.ts idOf() made to pass every id through → the NIGHTLY-J10-IDS fail case FAILs (the 8 probes answer 400) (run: 54/55, exit 1; restored 55/55)
Duplicate check: searched BACKLOG.md, history/BACKLOG-done-*.md, open PRs (51; none touches corporate/recruitment.ts or check_cs98c_recruitment.ts), main's code, qa/BUGS.md; found QA-1292 and NIGHTLY-FIX-1215 (the 15 Dec fix of the routes the row names, already on main); none for the recruitment routes
Docs read: none (no new library API)
Card unchanged: no entry point, invariant, table or test line of MODULE.cases.md changes (a malformed-id answer only)

On the demo: nothing visible changes on :4400.
Cost: US$0.

## Review
Not yet: a fresh exact-head review comes next.

## Questions
Question for the tech lead: the row's two client routes were already green; the red ones are CS-98c's recruitment routes, fixed here (see Explainer). Recommendation: keep this as the row's PR and close the row at merge. Say if you want a separate row instead.

## Hand-over
Hand-over: in the PR comment.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoCKn5n3GmrgTbAAhw
