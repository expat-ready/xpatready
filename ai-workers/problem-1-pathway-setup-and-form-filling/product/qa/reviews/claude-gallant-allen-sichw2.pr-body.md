Title: evidence: R1.91 — j_91 part 4: plan change, yearly, emails, portal and the Case Officer fail line
Draft: yes (base main, head claude/gallant-allen-sichw2)

evidence: R1.91 (plans and billing) — j_91 part 4 (R1.91-4). No shared contract, no migration: one journey file.

**What and why.** R1.91's last clause is the Owner's billing journey on Stripe's test mode. A cloud lane wrote the plan (8a72e102b7) but could not reach Stripe. Lead 36's ruling A gave the build to a Mac lane with the test key. There is no test key on the Mac, so Lead 36 changed it to ruling C (6 Dec): build W6–W11 here; prove here only what runs without a key; the keyed steps run in walks-stripe.yml on main after the merge (this PR carries `Completes: R1.91`).
Touches `tests/journeys/j_91.ts` only (`api/src/platform/billing/stripe-setup.ts` read, not changed).

**Plan (built).**
- W6 (the firm's own subscription): a firm signs up by the public door. The sign-up makes the firm's Stripe customer (metadata firm_id) on the copy's real adapter. Then a trialing subscription on the team plan's W3 price is made through the API, not Checkout. The relay delivers customer.subscription.created, and webhook.ts links it to the firm (stripe_subscription_id set, status TRIAL). US$0, no card.
- W7 (plan change, by screens at 1440 px): the Owner signs in and opens Plan and billing › Change plan › another plan. What happens shows US$0 due now before Confirm. The trial switch applies at once. Stripe is read back on the new monthly price, still trialing, with the trial end unchanged. Our side is on the new plan.
- W8 (yearly): the same panel, Monthly → Yearly. US$0 due now; Stripe is read back on the yearly price.
- W9 (each email once): each change line has exactly one `platform.billing.email_sent` line. W7's line is still at one after W8's change ran the send again.
- W10 (the portal): the business address is saved first (the page asks for it before any Stripe page). "Manage plan and billing" → POST billing/portal → the tab lands on a `billing.stripe.com/p/session/…` page and on no other outside host. Nothing is clicked inside it.
- W11 (the fail line, no Stripe call, so it also runs unkeyed): on the seeded sample firm, the Owner sees "Manage plan and billing" (the pass, P-606). The Case Officer gets 403 from POST billing/portal and sees no portal button.
- Clean-up adds the firm's subscription and customer, its relay and the browser. The header's copy line adds `PLATFORM_IDENTITY=local` (the sign-in card W7, W10 and W11 use), and walk.mjs reads it from there.
- Unkeyed (walks.yml on a PR or a merge, a lane): W11 runs and W1–W10 are HELD by name; the exit is W11's. Before this PR the unkeyed path ran nothing.

**Checks and results** (each command and its exit code):
- Unkeyed j_91 on fresh isolated copies, one after the other (`isolated.sh <name> <port> start --ttl 40 PLATFORM_IDENTITY=local`, then `tsx … j_91.ts`, then `stop`, which removes the database), at 9ada018675: `j91c :4693` → 2/2 passed, journey exit 0; `j91d :4694` → 2/2 passed, journey exit 0. Again after the round 1 nits, at b270ab42fd: `j91c` 2/2, exit 0; `j91d` 2/2, exit 0 (the Case Officer's page settled on its no-view notice before the count). Each run: W11 pass (the Owner: `ownerButtons 1`), W11 fail (the Case Officer: `status 403, MISSING_PERMISSION, officerButtons 0`), and W1–W10 HELD by name. Both copies stopped; no `xr_studio_j91*` database left.
- How the copy ran on this Mac: the Bash sandbox blocks tsx's local socket and `nohup`, so the walks ran in the app's Terminal panel (outside the sandbox) with Node 24.21.0 from `.tools`. The Mac was loaded (load average about 20): an earlier start took about 4 minutes to answer, past isolated.sh's 30-second wait. The runner script waits up to 10 minutes and then runs isolated.sh's own last step (FO-1a's seed). Both counted runs started inside isolated.sh's own wait, so that path was not used.
- Keyed W1–W10: not run here (no Stripe test key on this Mac; Lead 36's ruling C). Their first run is walks-stripe.yml on main after the merge.
- `eslint tests/journeys/j_91.ts` → exit 0
- Reviews (Opus, static; W6–W10 read against the code they drive, since no key here): round 1 on 3c16ac2b50 → Approve, 0 Important, 3 Nits (`product/screens/R1.91/review-R1.91-4.md`). All three fixed in b270ab42fd: the billing page is settled (summary or no-view notice) before any count; the Owner's portal button is waited for instead of a fixed sleep; the sign-up's unfinished trial Checkout Session (US$0, expires by itself in 24 h) is named in the header.

**Before and after:** no screen changes. The walk's screenshots are in `product/screens/J-91/screenshots/` on this copy (git-ignored).

**On the demo:** nothing changes.

**Cost:** US$0. No model call, no live mail. The keyed walk uses Stripe's test mode only, after the merge.

**Risk:** low. A test file only. The keyed steps have not run anywhere yet: their first run is walks-stripe.yml on main after the merge. A keyed step that fails there is fixed on a follow-up PR.

**How to revert:** revert this PR.

**Explainer**
What changed: j_91 now walks the Owner's plan change, yearly switch, billing emails and Stripe's portal. It also walks the check that a Case Officer cannot open the portal.
Why: R1.91's last clause (P-916): plan change, yearly and Manage plan and billing through Stripe's hosted portal, one email per change.
What could break: nothing in the app. If a keyed step is wrong, the walk is red on main after the merge.

**Questions** (each with your recommendation):
- Question for the tech lead: walks-stripe.yml's trigger paths do not cover everything part 4 now drives (`web/src/modules/platform/saas/**`, `firms/signup.ts`, `entitlements/plan-booking.ts`, `identity/**`, `ports/plan-change.ts`, `ports/mail.ts`), so a selector rename would not re-run the keyed walk. The workflow is a founder-merged file. Recommendation: a backlog row to widen the paths (reviewer round 1).
- Question for the tech lead: the keyed W6–W10 have not run anywhere before this merge (ruling C). Recommendation: dispatch walks-stripe on main right after the merge and read its verdict before marking R1.91 Proven.

**Done when:** j_91 keyed clauses green on walks-stripe dispatched on main after merge (Completes: R1.91). On this branch: the unkeyed j_91 path is green twice on fresh isolated copies, with the fail line (a Case Officer gets 403 from billing/portal and sees no portal button) and its pass (the Owner sees the button). Stop after 3 tries on any one check, then ask.
Completes: R1.91
Mutation: the portal route's guard `@PermissionKeys("agent/subscription:cancel")` swapped for `@AnyStaff(...)` (api/src/platform/billing/routes.ts, reverted) -> j_91 unkeyed on copy j91e fails (exit 1: W11 fail line, the Case Officer got 409 NO_BILLING_ACCOUNT, not 403)

Duplicate check: Lead 36's brief (origin/main fb0f945a2d, 08:29 IST); BACKLOG*.md and open PRs show no other j_91 part 4; none.

Docs read: none (no new library API: Stripe's subscriptions, customers and prices calls and Playwright's waitForURL, as already used in j_91 part 1 and the other journeys).

Card unchanged: a journey file only.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
