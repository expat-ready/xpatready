Title: screens: FILM-BILLING-WALK — Film 1 line 28: a staging walk that films billing before → Stripe test checkout → after

## Explainer
What changed: a new walk, `tests/film_billing_walk.ts`, films the firm's billing on staging in four steps. It records a video and four screenshots:
1. **Before:** Plan and billing, as the firm's Owner.
2. **Choose:** the billing page's card button.
3. **Stripe:** the Stripe test-mode Checkout, with Stripe's published test card 4242 4242 4242 4242.
4. **After:** back in the app, the page's own words for what Stripe did.

The walk refuses any page that is not a Stripe test-mode Checkout (no `cs_test_` in the address). It types the card nowhere else and refuses a production address.
Why: Film 1 ready line 28 (Lead 8, 17 Dec 10:5x IST). The founder wants live connections filmed as before → action → after.
What could break: nothing in the app. The script lives under tests/ and no suite runs it. It needs the staging persona secret on stdin, as `check_r15_staging_walk.ts` does.

## What and why
This is ready line 28 of Film 1, shared with PRICING-APPLY. The P-1044 prices come after PL-22c (expat-ready/xpatready#7443). If they are not in by Fri 12:00 IST, this films test-mode billing on its own, as the Lead allowed.

## Plan
1. Write the walk (done; lint clean; its refusals tested: no secret → "nothing was opened", exit 1).
2. Run it on staging with the secret on stdin, once expat-ready/xpatready#7530 is deployed. Until then staging still shows the old untrue words on the Active sample firm.
3. Put the four screenshots in this PR, then ask for review.

Duplicate check: I searched BACKLOG*.md, open PRs and tests/ for "film", "staging walk" and "checkout". I found `check_r15_staging_walk.ts` (sign-in and settings only, no billing), and reused its stdin secret reading and its TOTP. No other match.

## Done when; stop after 3 tries
Done when a staging walk shows the four steps, with screenshots in this PR (Lead 8). Stop after 3 tries a step; a refused step is quoted to the Lead word for word (P-892).

## Blockers (said at once: Fri 12:00 IST is at risk)
- **This lane cannot read the staging secret.** Reading `xr/staging/SMOKE_STAFF_TOTP` was refused by the session's safety check ("Unauthorized Access"). Nothing went around it. The walk needs someone, or the staging-walk workflow, to run it with the secret on stdin.
- **There is no "no plan" firm on staging.** Sign-up's verification email does not arrive on staging (lane STAGING-SIGNUP-EMAIL), so the walk cannot start from a new firm. Its "before" is the sample firm's billing page.
- **Sign-up's trial Checkout asks for no card.** The test card is entered only through the billing page's card button, which is Stripe's setup mode. So "after" reads "Stripe confirmed your card." with the plan as it was (Trial or Active), not a newly Active plan. A paid plan Checkout comes with PRICING-APPLY / PL-22c.
- **Until expat-ready/xpatready#7530 deploys,** the sample firm (Active, no Stripe customer) answers with the old untrue words, so step 2 fails there.

## Checks
- `npx eslint tests/film_billing_walk.ts`: exit 0.
- Refusals, run here: no secret → `FAIL film: the secret on stdin is not a JSON object …: nothing was opened`, exit 1. A non-staging expatready.com address → refused before opening anything.
- Not yet run on staging. Screenshots will follow in this PR.

Mutation: n/a — a filming walk, no check of app code; its own failure paths (no secret, no card button, not a cs_test_ page) each print FAIL and exit 1.
On the demo: nothing changes in the app.
Cost: US$0. Stripe test mode and test card only; live AI off; no priced button pressed.
Docs read: Stripe's testing page (test card 4242 4242 4242 4242, any future expiry, any CVC: https://docs.stripe.com/testing).

## Hand-over (17 Dec, 11:1x IST)
Done: the walk script, pushed. Next step: once expat-ready/xpatready#7530 is on staging, run
`aws secretsmanager get-secret-value --secret-id xr/staging/SMOKE_STAFF_TOTP --query SecretString --output text | npx tsx --tsconfig api/tsconfig.json tests/film_billing_walk.ts https://app.staging.lab.expatready.com`
from `prototype/studio`, when no deploy or staging walk is running. Then attach `var/film-billing/01…04.png` to this PR.

## Questions
Question for the tech lead: who can run the walk with the staging secret, since this lane was refused? Recommendation: the staging-walk workflow, or a Lead or desk session that holds the secret.
Question for the tech lead: is "after = Stripe confirmed your card, plan unchanged" acceptable for line 28 until PL-22c brings a paid plan Checkout? Recommendation: yes. Film before (no card) → Add a card → Stripe test checkout → "Card saved", and re-film plan → Active once PL-22c is in.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJsN9EXjbC4JWYK7wKQ
