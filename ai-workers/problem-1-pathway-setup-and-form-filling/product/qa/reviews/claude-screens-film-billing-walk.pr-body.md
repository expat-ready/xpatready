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
2. Propose the staging-walk workflow change (`screens/FILM-BILLING-WALK/staging-walk.yml.proposed`, the founder's merge). Desk 4 dispatches it after expat-ready/xpatready#7530 is deployed.
3. Put the four screenshots in this PR, then ask for review.

Duplicate check: I searched BACKLOG*.md, open PRs and tests/ for "film", "staging walk" and "checkout". I found `check_r15_staging_walk.ts` (sign-in and settings only, no billing), and reused its stdin secret reading and its TOTP. No other match.

## Done when; stop after 3 tries
Done when a staging walk shows the four steps, with screenshots in this PR (Lead 8). Stop after 3 tries a step; a refused step is quoted to the Lead word for word (P-892).

## Blockers (said at once: Fri 12:00 IST is at risk)
- **The staging secret is read only inside a job (P-1003).** This lane's read was refused ("Unauthorized Access"), and nothing went around it. The walk runs in the staging-walk workflow once the proposed change is merged (the founder).
- **There is no "no plan" firm on staging.** Sign-up's verification email does not arrive on staging (lane STAGING-SIGNUP-EMAIL), so the walk cannot start from a new firm. Its "before" is the sample firm's billing page.
- **Sign-up's trial Checkout asks for no card.** The test card is entered only through the billing page's card button, which is Stripe's setup mode. So "after" reads "Stripe confirmed your card." with the plan as it was (Trial or Active), not a newly Active plan. A paid plan Checkout comes with PRICING-APPLY / PL-22c.
- **Until expat-ready/xpatready#7530 deploys,** the sample firm (Active, no Stripe customer) answers with the old untrue words, so step 2 fails there.

## Checks
- `npx eslint tests/film_billing_walk.ts`: exit 0.
- Proposed workflow vs main's `staging-walk.yml`: +32 lines (the input, its env, one refusal, the film_billing branch, one upload step) and one changed `if:` (the walk's screenshots upload skips a billing film run). Diff command in `screens/FILM-BILLING-WALK/workflow-change.md`.
- A failed walk deletes its video (as the sign-in film, break M1); the Stripe screenshot masks the email.
- Refusals, run here: no secret → `FAIL film: the secret on stdin is not a JSON object …: nothing was opened`, exit 1. A non-staging expatready.com address → refused before opening anything.
- Not run on staging: it runs only in the staging-walk workflow once the founder merges the proposed change. The proposed YAML parses (`yaml.safe_load`).

Mutation: n/a — a filming walk, no check of app code; its own failure paths (no secret, no card button, not a cs_test_ page) each print FAIL and exit 1.
On the demo: nothing changes in the app.
Cost: US$0. Stripe test mode and test card only; live AI off; no priced button pressed.
Docs read: Stripe's testing page (test card 4242 4242 4242 4242, any future expiry, any CVC: https://docs.stripe.com/testing).

## Hand-over (17 Dec, 11:4x IST)
Done:
- the walk script, which runs only inside the staging-walk workflow (Lead 8, 11:25 IST; P-1003);
- the workflow change, proposed as `product/screens/FILM-BILLING-WALK/staging-walk.yml.proposed`, with its note `workflow-change.md`. It is not in `.github/`: workflows are the founder's merge.

Next step:
1. Desk 4 puts the proposed file to the founder.
2. After expat-ready/xpatready#7530 is deployed, desk 4 dispatches staging-walk on main with `film_billing` ticked.
3. Artifact `film-billing-<run>` holds the four screenshots, which become line 28's evidence. They go into this PR.

The lane stops here (Lead 8).

## Answers (Lead 8, 17 Dec 11:45 IST)
- **After-state:** "Card saved" with the plan unchanged is accepted for line 28 until PL-22c.
- **Smoke user's role:** desk 4 checks on staging that the smoke staff user is the Owner or an Admin of `sample-firm` before it starts the run. If the user is neither, the fix is a role change through the product's own screens, never the database.

## Follow-ups
- Re-film line 28 once PL-22c (expat-ready/xpatready#7443) brings a paid plan Checkout: before (no plan) → choose a plan → Stripe test checkout → plan Active (Lead 8, 11:45 IST).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJsN9EXjbC4JWYK7wKQ
