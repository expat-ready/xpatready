Title: runtime: NIGHTLY-FIX-1215 — LMIA-file routes answer 404 to a malformed id before the body (J-10 W5, QA-1292); J-22 W6 finds Branding in the settings hub

Fixes two failures in nightly run 49569948994 (job 152632937287, main a16091a9e8). US$0, live AI off. Touches `api/src/case-delivery/corporate/routes.ts`, `tests/check_cs98b_lmia_setup.ts`, `tests/journeys/j_22.ts`. No schema, contract or web change.

## Explainer
What changed:
(1) The LMIA-file routes (CS-98b part 1) read the body before the id. So a malformed id with an empty or bad body answered 400, where the contract (R1.10, J-10 W5) wants 404. Each route with a body now checks its `:id` is a UUID first, as `form-additions.ts` does ("a malformed id is the one not-found, before the body"). A malformed id gives 404 NOT_FOUND ("No such client / LMIA file in your firm."). The body check is not changed: with a well-formed id, a bad body is still 400 naming its field. The firm lookup stays in the service.
The tech lead named four routes. Walking j_10 with only those four fixed, W5 still failed on two more on the same controllers: `POST cases/:id/corporate/warnings/:code/waive` and `PUT cases/:id/corporate/step-override` (the nightly log cut them off at "PO…"). They had the same cause, so they got the same one-line fix, plus `…/acknowledge` beside waive. Without them J-10 W5 cannot pass.
The fix is in `routes.ts`, not `setup.ts`, because open PRs #7083 and #7192 both edit `setup.ts`. No baton is needed.
(2) J-22 W6 looked for Branding in My account's menu, which ADOPT-13 (#6813) left. It now opens the settings hub through Settings in the side menu, and finds Branding there with no address typed, as j_23 W1 does (`tests/lib/settings-hub.ts`). It is as strict as before: the entry must be found, and the Branding form must open.
What could break: nothing for a well-formed id. Only a malformed id changes, from 400 to 404.

## Red 2 nights running
* J-22 W6 failed on both nights: tonight's run and the run before it (49249587212, 14 Dec, f1ef4a0286, walks batch 1 job 151536788858: "FAIL J-22 W6 … My account's menu").
* J-10 W5 passed on 14 Dec (129 routes) and is red only tonight (148 routes), after CS-98b part 1 merged.

## Plan
1. Duplicate check. 2. id-first check in routes.ts, plus a pass/fail pair in the CS-98b suite. 3. J-22 W6 to the settings hub. 4. j_10 once and j_22 twice on fresh copies, the touched route suites, the fast sweep. 5. Fresh exact-head review. 6. The tech lead reads the diff before ready.

## Done when; stop after 3 tries
J-10 W5 passes, and j_22 runs 12/12 twice on a fresh copy (`tests/journeys/walk.mjs j_10` and `j_22`). The touched route suite (`check_cs98b_lmia_setup.ts`) and the fast sweep exit 0. After 3 failed tries on the same test: stop and post "Question for the tech lead".

## Checks and results
* `check_cs98b_lmia_setup.ts` on fresh copy rt_cs98b :4698: **49/49, exit 0**. Its new pair:
  * Fail: 7 routes × malformed id + unknown field → `[404×7]`.
  * Pass: the firm's own ids → 400 with a field error on each; PATCH job and acknowledge name `pf28Unknown`; nothing written.
* `walk.mjs j_10` with only the tech lead's four routes fixed: **20/21, exit 1**. W5 named just waive and step-override → 400. This is why they are in this PR.
* On code head effacf8e3e, fresh copies, `node studio/tests/journeys/walk.mjs`:
  * **j_10: 21 PASS, 0 FAIL, exit 0.** "J-10 W5 case side (148 routes, 147 probes) … a malformed id answers 404 — []".
  * **j_22 run 1: 12 PASS, 0 FAIL, exit 0.**
  * **j_22 run 2: 12 PASS, 0 FAIL, exit 0.**
  * W6 on both j_22 runs: `{"hub":true,"hasEntry":true,"url":".../platform/branding"}`.
* Fast sweep (`static-sweeps.mjs`, ci.yml's "fast"): **exit 0**, 23 PASS.
* `graph.mjs --check`: **exit 0**. `count-any.mjs --against origin/main`: **exit 0** (413 = 413).
* `run-suites.sh --changed origin/main..HEAD` chose 221 suites, because many suites name a `routes.ts` file. I stopped it at about 35/221 after ~22 min (about 2 h in all), with **0 FAIL** so far. The touched route suite above passes, and the PR's GitHub check runs the rest (skill `next` §4).
* Mutation: `idOf` passing every id → mutant **48/49, exit 1**. The fail case FAILs with `[400×7]`. Restored: 49/49.

Mutation: routes.ts idOf() made to pass every id through → the NIGHTLY-FIX-1215 fail case FAILs (the 7 routes answer 400) (run: 48/49, exit 1; restored 49/49)
Duplicate check: searched BACKLOG.md, history/BACKLOG-done-*.md, open PRs (58; #7083 and #7192 touch corporate/setup.ts, not these files; none fixes this), main's code, qa/BUGS.md; found QA-1292 (the bug record of failure (1), which this PR fixes; no second fix); none for J-22 W6
Docs read: none (no new library API)
Card unchanged: no entry point, invariant, table or test line of MODULE.cases.md changes (a malformed-id answer only)

On the demo: nothing visible changes on :4400.
Cost: US$0.

## Review
Not yet: a fresh exact-head review after the walks pass.

## Questions
None yet. Two more routes than the brief named are fixed (see Explainer). Tell me if they should go in a separate row.

## Hand-over
Hand-over: (account switch, Lead 4, 15 Dec) **Done:** the fix (7 routes, `corporate/routes.ts`), the CS-98b pair, J-22 W6 to the settings hub, and every Done-when check on code head **effacf8e3ede40bfeda3ef2cba546aac68d3fe37**: j_10 21/21, j_22 12/12 twice, CS-98b 49/49, fast sweep exit 0, mutation shown. Commits after it change only this body file. **Next step:** a fresh exact-head review, then `Reviewer: <verdict> <full head SHA>` on the PR. The tech lead reads the diff before ready (no label until then). Tries used: 1 of 3.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKKqvRbRab2P4ozRPNk
