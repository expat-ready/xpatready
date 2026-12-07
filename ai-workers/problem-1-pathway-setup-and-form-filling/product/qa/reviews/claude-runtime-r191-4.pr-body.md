Title: runtime: R1.91-4 — the keyed j_91 walks the Owner to a cancel in Stripe's hosted portal ("Cancels on <date>", one email) (QA-878)

Completes: R1.91

**What and why.** QA-878 (Gap, Major; Lead 44's ruling YES, founder's order 7 Dec): R1.91 (plans, change, cancel, invoices, card update, yearly plans, billing emails) cannot reach Works. Nothing walks the Owner through the cancel in Stripe's hosted portal (P-916: card, invoices and cancel through the portal), and `check_pf16_billing_emails` skips its live portal case "(the keyed j_91 run, R1.91-4, proves it)". On main, j_91 already walks:
* W6, the firm's own trialing subscription;
* W7, Change plan by screens, US$0 due now;
* W8, Monthly → Yearly;
* W9, one email per change;
* W10, Manage plan and billing → a portal session on billing.stripe.com, nothing clicked inside.

This PR adds the missing step.

**What it does.** Tests only; no app code.
* `tests/journeys/j_91.ts` **W12 (cancel):** in W10's portal session the Owner clicks Stripe's own "Cancel plan / subscription / trial" control, then confirms. The portal is configured with `subscription_cancel` at the period's end and no reason survey (`ports/billing.ts` PORTAL_FEATURES). The walk then checks:
  * Stripe reads back cancel at the period's end, still trialing, with the trial end unchanged;
  * the relay delivers a new `customer.subscription.updated` (not W7's or W8's: the ids delivered before the click are left out), and our side writes exactly one `platform.subscription.cancel_set` line;
  * that line's billing email is sent once (one `platform.billing.email_sent` line keyed `billing-email:<line id>`). A portal cancel is emailed by the billing-email sweep (every 5 minutes, `billing-emails.ts`), so the walk waits up to 7 minutes. It is still one after 10 s more of relayed updates;
  * Plan and billing (`[data-billing-dates]`, 1440 px) says exactly `Cancels on <the trial's end>`, formatted in the browser as the page does.
* The header names W12. W12 is HELD by name wherever the key is absent, like W1–W10, so walks.yml on a PR or a merge still runs only W11 and W10's recorded-landings rule.
* Same walk, same order as the shape (`screens/R1.91/shape.md` §2 R1.91-4): change plan → yearly → emails → portal → cancel. The card update (Checkout's hosted setup page) and invoices are R1.91-3's and R1.91-5's, already on main. No refund on cancel (SA-4-49).

**Plan (as built).** W12 in j_91.ts after W10, before W11's fail line (which needs no Stripe call); the header and the HELD line name it.

**Done when:**
* j_91 is green on the walks-stripe run on main after the merge (the keyed run, W1–W12). **Keyed run needed:** the desk starts walks-stripe on main after the merge; this lane dispatches nothing.
* Unkeyed (a PR's walks.yml, a lane): j_91 exits 0 with W11's pass and fail lines and W1–W10, W12 HELD by name.
* Stop after 3 tries on the same test: a failing keyed run counts as one try; its log and shots come back to this lane.

Mutation: our side writing the cancel line on every update that has cancel_at_period_end, not only when it turns (webhook.ts `cancelling !== (lastCancel …)` dropped) -> tests/journeys/j_91.ts W12 "sent once" fails on the keyed run (two cancel lines or two emails); not run here (no key in a cloud lane), and the same rule is checked keyless by check_pf16_billing_emails' cancel-line cases

**Checks and results** (isolated copies, never :4400; live AI off; US$0: test mode, no card, trial only):
* Unkeyed j_91 on an isolated copy (`isolated.sh j91u 4691`): 3/3, exit 0 (W10 rule, W11 pass and fail; HELD W1–W10, W12).
* The keyed W12 has not run: this cloud lane holds no Stripe key, by design (only walks-stripe.yml on main, environment stripe-test). Its selectors for Stripe's page are by visible words, not by testids. If the portal's wording differs, the keyed run says so and that is try 1.
* eslint on j_91.ts: clean.

**Review round 1 (7a2cf28):** fresh reviewer **Changes**, `qa/reviews/claude-runtime-r191-4.review.md`. Answers:
* I1 (a portal cancel is emailed by the 5-minute sweep; the 30 s wait would fail when the app is right): fixed in 3cb8636, the walk waits up to 7 minutes.
* I2 (the relay is never started, so the update awaited could be W7's, and the re-check delivered nothing): fixed in 3cb8636. The ids delivered before the click are recorded, only a new update counts, and the re-check polls 5 times.
* Nit 3 (the confirm control could be the first one again): fixed in 3cb8636, the walk waits for the confirm page first.

**Round 2 (3cb8636, diff-only):** **Approve 3cb86366c00b481c6b130b9ff054acbc2b09a213**. Unkeyed j_91 on 3cb8636: 3/3, exit 0.
**Left open:** Nit 4: a failed poll before the click is swallowed, so W7's update could count as new. Left because the cancel is also proved by Stripe's read-back (cancel_at_period_end) and by exactly one cancel line: an old event cannot make that line. A third round would need the Lead.

Duplicate check: fresh `git fetch` at 07 Dec 06:30 IST, origin/main `bc0cb3d2a28367c65b8eb1312487ea7985521479`. Searched open PRs (titles and branches) for R1.91, j_91, QA-878, Stripe, billing: only #5483 (qa, R1.57's re-walk; firms charging clients, a different Stripe use); BACKLOG.md: no other R1.91-4 row; qa/BUGS.md: QA-878 (this row).
Docs read: none (no new library API: `stripe.subscriptions.retrieve` and Playwright's `getByRole(...).or(...)` as used already in tests).

**Question for the tech lead.** The portal is Stripe's page, so W12 finds its controls by their words. If the keyed run shows other words, may the next try widen the words? The alternative is setting cancel through the API, which would no longer prove the portal step. Recommendation: widen the words; keep the portal click.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowRsmo78ZLx9xvHvWi
