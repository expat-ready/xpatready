## What and why
R1.91 (Plans, change, cancel, invoices, card update, yearly plans, refunds, billing emails), part 2 of `screens/R1.91/shape.md`: an Owner changes plan or period on our own page, sees the price and timing first (Stripe's proration), confirms, and sees a booked lower move with Withdraw. The API exists (PF-16 part 1a); the screen does not.

**Concept:** `screens/PF-5s/concept-change-plan.md` (r2), board `screens/PF-5s/design/change-plan-board.html`, independent challenge `screens/PF-5s/challenge-change-plan.md`. **Approved by Lead 6, 3 Dec 12:5x IST** (P-223 (4)); its words are in the challenge's "Lead response": Q1 the plan-change API changes in this PR, Q2 no plan change on a local copy without a Stripe key, Q3 the switch starts on the firm's period.

## What changed
* **Server (money; Lead Q1, each with a failing test first):** `plan-change/service.ts`: OVERDUE refused (409 `BILLING_NOT_ACTIVE`) and a cancel set at period end refused (409 `CANCEL_PENDING`) (SA4-D24, challenge M1); the preview gives `renewsAt` (SA4-D24's renewal date before confirming, M2); a lower plan with monthly → yearly is booked for the renewal, not applied now (SA4-D28 (c), M3); new Owner-only `GET /api/platform/billing/change-plan` (the period, a cancel set, the booked move, also a same-plan yearly → monthly change that is only a Stripe schedule, M4). `ports/plan-change.ts`: `cancelAtPeriodEnd` on the subscription read; `RenewalChange.interval` so the renewal phase runs for the target price's interval (a yearly price no longer scheduled for a month). The Stripe adapter reads `cancel_at_period_end` and uses that interval. No migration.
* **Screen:** `plan-change-panel.tsx` (side panel: period switch, plan cards with Current and Not offered, What happens with Due now / Then, conflicts with Open Team, Confirm naming the move), `plan-change-contract.ts` (shapes and words, Node-readable), `billing-page.tsx` (Change plan button, the booked line with Withdraw and its question, the reason Change plan is off: hold or overdue, cancel set, booked).
* **Found by the browser check:** `GET /api/public/plans` answers 403 when a staff token is sent, so the panel asks it with no token, as the pricing page does.

Done when: the concept is approved by the Lead in this PR, then every R1.91-2 line in `screens/R1.91/shape.md` has a passing and a failing check on the Sample data (`tests/check_pf16_plan_change_browser.ts`), and ci is green.
Stop after 3 tries on any one failing check: then a "Question for the tech lead" and stop.

Duplicate check: searched BACKLOG*.md (R1.91, PF-16, PF-5s), the open PRs (none on R1.91-2; read origin/main c2ed00c1e and fb3168220), main's code (`change-plan`, `PlanChanges`, `plan-change-panel`, `Change plan` in `web/src`) and qa/BUGS.md; none.

## Checks and results
* `tests/check_pf16_billing_rules.ts`: **49 passed, 0 failed** (41 before; 8 new R1.91-2 lines, each pass and fail: overdue and cancel refused, renewsAt for raise / yearly / renewal / trial, lower + yearly booked at the renewal, the GET state for a booking, a Stripe-only booking, nothing booked, Admin 403). The new lines failed first (38 passed, 2 failed before the service change).
* `tests/check_pf16_plan_change_browser.ts` on an isolated copy (:4437, `PLATFORM_IDENTITY=local`): **24/24 passed**. BR-1..BR-9 a pass and a fail each, plus keyboard (Enter opens, Escape closes, focus back) and axe WCAG 2.2 A/AA with no sideways scroll at 400, 1024 and 1440 px, no page error, no stripe.com request. Harness (challenge B1, Lead Q2): the copy serves the built app, sign-in, the guard, our record and the public plans; the Owner's plan-change routes are answered in the check's process by PF-16's own `PlanChanges` over the copy's database with `fakePlanChange` (Sample prices); an Admin's calls reach the copy (403).
* Type check (`typecheck.mjs`): no new type errors (15 known, 0 fixed). `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0. `count-any.mjs --against origin/main`: 415 = 415. `run-suites.sh --changed` selects every suite (a shared contract), so only the touched files' suites ran here (`/next` §4); GitHub's check runs the rest: the billing page's own `tests/check_pf5s2_billing_browser.ts` on an isolated copy (:4700): **55/55 passed, exit 0**.
* Size: 13 files, about 815 changed lines: about 630 code (tests about 330, app about 300) and about 185 records (concept, challenge, board, this body). Over the 800 line: said to the Lead (A588).

Mutation: the new rules' fail lines were run against the code before the change (2 failed, as above); each BR in the browser check has its own fail line.
Explainer: none (no explainer page for the billing screens).
Docs read: none (no new library API: zod, React Query, Radix Panel and Playwright calls as already used on this page and in check_pf16_banner_browser.ts; the Stripe fields `cancel_at_period_end` and a schedule phase's `duration.interval` are as the adapter already reads them, stripe 23.1.0's types).
Card: `api/src/platform/MODULE.rows/R1-91-2.md` (the new GET, the refusals, the test).

## On the demo
http://localhost:4400 → sign in as the Sample firm's Owner → Plan and billing: the Change plan button opens the panel and lists the plans; a preview answers "Billing is not set up here" on a copy with no Stripe key (Lead Q2). The full flow runs in the browser check and, on Stripe test mode, in j_91 (R1.91-4).

## Questions for the tech lead
None open. Size over 800 changed lines with records (code about 630): said to the Lead before marking ready (A588).

Cost: US$0 (live AI off; no priced button pressed). Context share: about 45 %.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJnyrgRWJ4V5pkvwcdx
