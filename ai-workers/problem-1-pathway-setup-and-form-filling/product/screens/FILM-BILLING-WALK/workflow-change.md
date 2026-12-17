# FILM-BILLING-WALK: proposed change to `.github/workflows/staging-walk.yml` (the founder's merge)

Lead 8, 17 Dec 11:25 IST: "the staging-walk workflow runs it, never a Lead session or any agent's own copy. The login secret is read only inside a job (P-1003). If the workflow can't run film_billing_walk.ts yet, propose the workflow change as a file in your screens folder (like #7522 did), not in .github/: workflows are the founder's merge. Desk 4 puts it to him and dispatches the run."

**Today the workflow cannot run it.** `staging-walk.yml` runs only `check_r15_staging_walk.ts` (and with `film`, its `--film` mode) and `check_r15c4_deactivation_walk.ts`.

**The proposed file:** `staging-walk.yml.proposed`. It is main's `staging-walk.yml` (at 299205aa5) plus a new `film_billing` input. Nothing else changes:
- **A new input,** `film_billing` (boolean, default false; start by hand only). When it is ticked, the job runs `tests/film_billing_walk.ts "$URL"` with the secret on stdin, and runs no other walk. It uses the same gate (main only), the same quiet check, the same OIDC role, the same secret read and the same masking.
- **Not with `film`:** ticking `film` and `film_billing` together is refused.
- **New artifact `film-billing-<run>` (7 days):** the four screenshots are uploaded even when a step fails. The video is kept only when every step passed, because the script deletes it on a failure, as the sign-in film does (break M1).
- **Unchanged:** the walk's own masked screenshots artifact is skipped on a billing film run. Runs after a deploy and runs with neither box ticked are exactly as before.

Diff against main: `diff <(git show origin/main:.github/workflows/staging-walk.yml) staging-walk.yml.proposed`. It adds 32 lines and changes 1, all shown in the PR body.

**To apply (founder):** copy `staging-walk.yml.proposed` over `.github/workflows/staging-walk.yml` in a PR of his. Merge it after expat-ready/xpatready#7530 is deployed; before that, step 2 meets the old untrue words on the smoke user's firm. Then desk 4 dispatches: Actions → staging-walk → Run workflow (main), with film_billing ticked.

**Risks the first run will show (stop after 3 tries; a refused step is quoted word for word):**
- **The smoke user's role.** The smoke staff user's firm is `sample-firm` (Active, no Stripe subscription; `design/sample-estate-2026-12.md` row 28). If that user is not its Owner or Admin, there is no card button, and step 2 prints FAIL "no card button".
- **Stripe's field ids.** The Checkout's hosted field ids (`#cardNumber`, `#cardExpiry`, `#cardCvc`) are Stripe's, not an API.
- **What the film shows.** The video shows what a person sees: the email typed at sign-in, dots for the password, and the test card. The screenshots mask the inputs, the staff name and the email.
- **Money.** None. Stripe test mode only: the walk types nothing on an address without `cs_test_`.
