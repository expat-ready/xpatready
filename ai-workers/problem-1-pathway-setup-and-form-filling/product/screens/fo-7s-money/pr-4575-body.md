**What and why.** This adds `tests/journeys/j_111.ts`, the gate A journey for R1.111 (client statement and period exports for the accountant). It is the one missing part that qa named in its Partial verdict (#4573). Every other part of R1.111 is merged: FO-7r parts 1-3 (#3634, #3753, #3887) and FO-7s5 (#4403). The journey is seeded from qa's walk `tests/qa/qa_r111_walk.ts` W1-W3. Unlike `check_fo7s5_statements_browser.ts`, which exports an empty period only, it exports a **non-empty** period and checks that the period's sums equal the statement's running balance. Tests only: no app code changes.

Completes: R1.111

**Plan.**
* W1 (clause 1): as the Billing person, open the client's Money view and click Send statement. In each block (INVOICES CAD, INVOICES USD, TRUST CAD), every running balance on screen matches the API's. Each is the line before plus the line's amount, and the closing equals the ledger. Fail case: the same chain with one amount planted CAD 0.01 off is caught.
* W2: Send says "Statement sent to <client>".
* W3 (clause 2): start an export for today from Money › Exports and wait for READY with 7 files. Download Invoices, Payments, Refunds and Trust ledger with the screen's buttons. For each currency, invoices − payments into operating (+ refunds) must equal the statement's closing − opening for the same day (CAD 1,200.00, USD 400.00). The trust deposit row must equal the TRUST change (CAD 200.00). The screen's row counts must equal the files' rows, and Refunds is header-only with "No records in this period". Fail case: CAD invoices alone, with the payment left out, do not equal the change.
* W4 (the next capability's first step, P-348): the concept's next step is Getting paid (`concept-settings.md` walk step 1), which has no screen on main. So the walk ends at Money › Invoices filtered to the same day, which lists the client's 3 invoices, the same number as the export's Invoices file.

**Checks and results** (each command and its exit code), all on head 9d9351a:
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_111.ts j111 4613` on the isolated copy (header line, started and stopped in the same command): exit 0, 18/18. Try 1 stopped at W3 because `/money` is not a route; fixed in 9d9351a.
* `node studio/tests/journeys/walk.mjs 111` (the way walks.yml and item-proof run it): exit 0, 18 PASS, 0 FAIL.
* The reviewer re-ran it twice on its own copy (j111r :4614): exit 0, 18/18. Three planted mutations each turned the right checks red (16/18, 15/18, 15/18).
* `run-suites.sh --changed` chose 34 suites, almost all through walk-plan.mjs's journeys scan. I stopped it and ran the journey suites the file touches: check_walk_plan 14/14, check_launch_options 30/30, check_journey_recording 18/18, check_item_proof 56/56, each exit 0. CI runs the rest.
* `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: exit 0.
* Review: Opus reviewer (fresh context), 0 Important, 2 Nit, verdict Approve on 9d9351a9079b82f7d75efc39134ace3d499c169c (review comment on this PR).

**Before and after:** nothing visible (tests only). The journey's screenshots go to `product/screens/J-111/` (git-ignored).

**On the demo:** nothing.

**Cost:** US$0, no model call, live AI off.

**Risk:** low. A new journey file only; walks.yml and item-proof run it on its own isolated copy.

**How to revert:** revert this PR.

**Questions** (each with your recommendation): Question for the tech lead: W4 cannot end at Getting paid, the concept's next step, because that screen is not on main. It ends at Money › Invoices for the same day instead. My recommendation: accept this now, and move W4 to Getting paid when FO-7s1 part 3 or FO-7s2 lands.

**Done when:** `j_111` exports a non-empty period and the period's sums equal the statement's running balance (W3 pass lines), each clause with a failing case (W1 fail, W3 fail). It ends at the next capability's first step (W4). It passes on this lane's isolated copy, and an Opus reviewer's `Reviewer: Approve <head sha>` is on the head. Stop after 3 tries on any step.

Docs read: none (no new library API; the same Playwright and axe calls as qa_r111_walk.ts and check_fo7s5_statements_browser.ts)

Duplicate check: searched open PRs (#4573 qa only; no j_111), `main`'s tests/journeys (no j_111.ts), BACKLOG*.md and qa/BUGS.md; none.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MXNda8RdMTZxZ2sfCxCbjD
