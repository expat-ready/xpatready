## What and why
R1.91 (Plans, change, cancel, invoices, card update, yearly plans, refunds, billing emails), part 2 of `screens/R1.91/shape.md`: an Owner changes plan or period on our own page, sees the price and timing first (Stripe's proration), confirms, and sees a booked lower move with Withdraw. The API exists (PF-16 part 1a); the screen does not.

**Stage: concept.** First commit is the concept addendum `screens/PF-5s/concept-change-plan.md` and its board `screens/PF-5s/design/change-plan-board.html`; the independent challenge is `screens/PF-5s/challenge-change-plan.md`. **Waiting for the Lead's approval in this PR (P-223 (4)) before any build commit.**

## Plan (after approval)
1. `GET /api/platform/billing/change-plan` (Owner only, read; concept Q1) with its pass/fail lines in `tests/check_pf16_billing_rules.ts`.
2. `web/src/modules/platform/saas/plan-change-contract.ts` (shapes and words, Node-readable) and `plan-change-panel.tsx` (side panel), mounted in `billing-page.tsx`.
3. `tests/check_pf16_plan_change_browser.ts`: BR-1..BR-9, a pass and a fail each, on the fake ports and the Sample plans; keyboard and axe at 400/1024/1440 px.
4. Walk at 1440 px, screen-reviewer + screen-breaker (money, new screen part).

Done when: the concept is approved by the Lead in this PR, then every R1.91-2 line in `screens/R1.91/shape.md` has a passing and a failing check on the Sample data (`tests/check_pf16_plan_change_browser.ts`), and ci is green.
Stop after 3 tries on any one failing check: then a "Question for the tech lead" and stop.

Duplicate check: searched BACKLOG*.md (R1.91, PF-16, PF-5s), the open PRs (none on R1.91-2; read origin/main c2ed00c1e and fb3168220), main's code (`change-plan`, `PlanChanges`, `plan-change-panel`, `Change plan` in `web/src`) and qa/BUGS.md; none.

## Checks and results
Concept stage: no app code changed; no suites run.

Mutation: none yet (concept only).
Explainer: none yet (concept only).
Docs read: none (no new library API).

## On the demo
Nothing yet (concept only). After the build: http://localhost:4400 → sign in as the Sample firm's Owner → Plan and billing → Change plan.

## Questions for the tech lead (recommendation first; concept §7)
1. The page's current period and booked move: a new Owner-only `GET /api/platform/billing/change-plan` in PF-16's module (recommended) vs two fields on `GET billing`.
2. Change plan while a cancel is set: blocked with words, undo the cancel in the portal first (recommended) vs allowed.
3. The period switch starts on the firm's current period (recommended) vs on Yearly.
Plus the challenger's Blockers and Majors, answered in `challenge-change-plan.md` ("Lead response").

Cost: US$0 (live AI off; no priced button pressed). Context share: about 25 %.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJnyrgRWJ4V5pkvwcdx
