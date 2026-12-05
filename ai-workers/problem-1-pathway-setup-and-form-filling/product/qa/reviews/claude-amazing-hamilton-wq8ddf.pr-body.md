Title: screens: R1.91-2 — Change plan on Plan and billing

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
* `tests/check_pf16_billing_rules.ts`: **58 passed, 0 failed** (41 before; 17 new R1.91-2 lines, each pass and fail: overdue and cancel refused, renewsAt for raise / yearly / renewal / trial, lower + yearly booked at the renewal, the GET state for a booking, a Stripe-only booking, nothing booked, Admin 403). The new lines failed first (38 passed, 2 failed before the service change).
* `tests/check_pf16_plan_change_browser.ts` on an isolated copy (:4437, `PLATFORM_IDENTITY=local`): **31/31 passed** (two runs on fresh copies at the last commit; the keyboard line now waits up to 3 s for focus to come back, after it read focus a frame early in 2 of 8 runs). BR-1..BR-9 a pass and a fail each, plus keyboard (Enter opens, Escape closes, focus back) and axe WCAG 2.2 A/AA with no sideways scroll at 400, 1024 and 1440 px, no page error, no stripe.com request. Harness (challenge B1, Lead Q2): the copy serves the built app, sign-in, the guard, our record and the public plans; the Owner's plan-change routes are answered in the check's process by PF-16's own `PlanChanges` over the copy's database with `fakePlanChange` (Sample prices); an Admin's calls reach the copy (403).
* Type check (`typecheck.mjs`): no new type errors (15 known, 0 fixed). `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0. `count-any.mjs --against origin/main`: 415 = 415. `run-suites.sh --changed` selects every suite (a shared contract), so only the touched files' suites ran here (`/next` §4); GitHub's check runs the rest: the billing page's own `tests/check_pf5s2_billing_browser.ts` on an isolated copy (:4700): **55/55 passed, exit 0**.
* Size: 17 files, about 1,070 changed lines: about 750 code (tests about 420, app about 330) and about 320 records (concept, challenge, board, review and break reports, this body). Over the 800 line: said to the Lead (A588); the Lead decides whether it stays one PR.

Mutation: the new rules' fail lines were run against the code before the change (2 failed, as above); each BR in the browser check has its own fail line.
Explainer: none (no explainer page for the billing screens).
Docs read: none (no new library API: zod, React Query, Radix Panel and Playwright calls as already used on this page and in check_pf16_banner_browser.ts; the Stripe fields `cancel_at_period_end` and a schedule phase's `duration.interval` are as the adapter already reads them, stripe 23.1.0's types).
Card: `api/src/platform/MODULE.rows/R1-91-2.md` (the new GET, the refusals, the test). `features/platform-billing-rules.ts`: the no-key words (`NO_KEY`).

## Review and break, round 1 (both at 1b2efb718: Changes) → fixed in 7b10ef507 and b79e53fbc
Reports: `screens/PF-5s/review-change-plan.md` (4 Important, 2 Nit), `screens/PF-5s/break-report-change-plan.md` (2 Major, 10 Minor). Each fixed with a fail test first, or answered, in `challenge-change-plan.md` "Build discoveries": the higher-plan half of monthly → yearly tested (a mutation forcing `lower()` now fails the check); the adapter's cancel flag and renewal interval tested on recorded Stripe answers; a booked change naming no plan shown with Withdraw; **break M1 (money): a monthly-only plan to a yearly-only cheaper plan now compares a year's cost and books at the renewal instead of charging now**; Stripe's past_due and a cancel set by date (`cancel_at`) refuse; a server with no Stripe key: Change plan off with "Plan changes need our billing provider, which is not set up on this server." (`features/platform-billing-rules.ts`); arrow keys and one Tab stop in the radio groups; focus to the result; the panel locked while paying; "Nothing is booked any more" when withdrawn elsewhere; the renewal date clamps to the month's last day. Left open, said: tax inside Stripe's "Due now" (Unverified, for j_91 on test mode); a same-price plan with fewer seats counts as lower (founder question, recommendation yes). **Round 2 (diff 1b2efb718..b79e53fbc, `review-change-plan.md`): Approve at b79e53fbc1d9be0b060d670c90afed96e6086e64, no open Important**; each round-1 fix reverted one at a time made a check fail. Three Nits left for a follow-up (missing tests only, no behaviour change): the page side of a booked change naming no plan has no browser test; `cancel_at` in the adapter has no recorded-answer test; the month-end clamp of the renewal date has no test. Commits after b79e53fbc are records only (this body, the review file).

## On the demo
http://localhost:4400 → sign in as the Sample firm's Owner → Plan and billing: the Change plan button opens the panel and lists the plans; a preview answers "Billing is not set up here" on a copy with no Stripe key (Lead Q2). The full flow runs in the browser check and, on Stripe test mode, in j_91 (R1.91-4).

## P-897 (founder, 3 Dec; relayed by Lead 7, 17:2x IST)
"A SAME-PRICE plan with FEWER seats is a downgrade: it takes effect at the END of the paid period, like every other reduction; the firm keeps its paid seats until renewal and nobody is locked out mid-period." (Replaces Lead 7's 14:1x working rule, which said the same.)
* **Same period (the common case): met.** A move applies now only when the price is higher (`plan-change/service.ts`, the kind rule, SA4-D24); a same-price move is booked for the renewal: a Stripe subscription schedule whose second phase starts at the current phase's end, `proration_behavior: "none"`, `end_behavior: "release"` (`stripe-plan-change.ts` `scheduleAtRenewal`), after SA-3-58's usage check, so nobody seated is locked out (a booking needs usage to fit already).
* **Monthly → yearly at the same year's cost with fewer seats: met since 93831e1bd** (P-897's edge): `lower()` counts an equal price with a lower seat limit (null is no limit) as lower, so the move is booked for the renewal, nothing due; as many seats or more stays a move now. Fail test first (`check_pf16_billing_rules.ts`: before the fix both came back `now`); the panel's limits line follows (`whatHappens`, browser check). Review round 3 (diff only, `review-change-plan.md`): **Approve** at 93831e1bd, 0 Important, Nit 1 (a `<=` mutation passed) answered by a same-seats fail test, which the `<=` mutation now fails. `seats_limit` is NOT NULL, so the unlimited cases the Nit names cannot occur; the null guard stays as a defence. Round 3 allowed by the Lead (Lead 8, 3 Dec 18:4x IST, PR comment: "Lead allows round 3: be36539bf…").
* **Provider documentation (P-897 asks for it):** docs.stripe.com is not reachable from this cloud session (proxy 403; DNS ENOTFOUND through the fetch tool, 3 Dec 17:3x IST), so the source is Stripe's own SDK documentation, `stripe` 23.1.0 (the lockfile's; API `2026-10-28.endive`), `node_modules/stripe/cjs/resources/`, read 3 Dec:
  * `SubscriptionSchedules.d.ts` (`phases`): "If there are multiple phases, the `end_date` of one phase will always equal the `start_date` of the next phase."; (`end_behavior`): "`release` will end the subscription schedule and keep the underlying subscription running."
  * `Subscriptions.d.ts` (`proration_behavior`): "Determines how to handle prorations when the billing cycle changes (e.g., when switching plans, …)"; we send `none` for a renewal move.
  * `Subscriptions.d.ts` (`cancel_at_period_end`): "Whether this subscription will (if `status=active`) or did (if `status=canceled`) cancel at the end of the current billing period."; (`cancel_at`): "A date in the future at which the subscription will automatically get canceled".
  * To be confirmed on Stripe test mode by j_91 (R1.91-4) and on docs.stripe.com once a lane can reach it.

## Copilot's review (#4781, 12:02 UTC)
* **"Disable Change plan until billing state finishes loading"**: fixed. Change plan is now off until the change state (the firm's period) has loaded (`billing-page.tsx`), so the panel never opens on a guessed period. Browser check: the state read held → off; released → on. Before the fix it failed (`offWhileLoading: false`).

## CI (pr-suites at 4be1a65b9)
* `check_pf28_inputs.ts` failed: with no Stripe key on CI, `POST change-plan/withdraw` with no body answered 503 (the no-key refusal this PR added). Fixed: with no billing provider, a withdraw with nothing booked changes nothing and answers 200 `withdrawn: false` (as with a key); with a booking open it still refuses 503 `BILLING_NOT_SET_UP`. Fail test first (`check_pf16_billing_rules.ts`, PF-28 line); `check_pf28_inputs.ts` 51/51 on a copy (`PLATFORM_IDENTITY=local`); no allow-list entry added.

## CI (pr-suites at be36539bf)
* `parts (2)`: `check_runtime_r1c.cjs` (forms runtime, no billing code) 130/131, its one failure a full-page screenshot timing out at 30 s on the runner ("forms-stale"); every other part green, PF-28 included. Not this PR's; this push runs it again.

## Questions for the tech lead
1. **P-897 vs SA-3-59 / SA4-D28 (b) ("from booking, the lower plan's limits apply"):** the build follows SA-3-59 (PF-15b, on main): once a lower plan is booked, new invites past its seat limit are refused at once, and the panel says "Solo's limits apply from today". P-897 says "the firm keeps its paid seats until renewal". Nobody already seated is locked out either way (a booking needs usage to fit). Recommendation: the founder confirms which holds; if P-897 wins, the limits rule is PF-15b's (runtime lane), and this screen's line changes to "Solo's limits apply from <date>" in the same change. Not settled here (AGENTS rule 2).
Size: over 800 changed lines (about 750 code, 320 records), said to the Lead (A588).

Gate (Lead 7, 3 Dec): paid Code Review on request only; the screen-reviewer's Approve at b79e53fbc plus Copilot's answers are the gate.

Cost: US$0 (live AI off; no priced button pressed). Context share: about 55 %.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJnyrgRWJ4V5pkvwcdx
