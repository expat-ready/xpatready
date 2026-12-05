# R1.91 part 1: re-confirm after the merge of origin/main (diff only)

**0 Important, 0 Nit, 0 Pre-existing.**

* Head reviewed: `209e85517a4700ecac4df701eb835a69c1983bdc`
* Base (my last Approve): `83862ea40348ad4be574e016483929852fe7712d`
* Scope: diff only (P-277, REVIEW.md §6), `git diff 83862ea4 209e8551`. Since the base there are two commits: ef954096 (records only) and 209e8551 (a merge of origin/main, 179 commits, no conflicts).
* This is a money PR, so LR-133 applies: every Important must be fixed or resolved before Approve. None is open.

## 1. The PR's own files are unchanged by the merge
I listed the PR's files with `git diff --name-only origin/main...209e8551` (19 files). Then I ran `git diff --stat 83862ea4 209e8551` on those files. Only two of them changed, and both are records with lines added and none removed:
* `product/qa/reviews/claude-dazzling-goodall-48oxzy.pr-body.md` (+63)
* `product/screens/R1.91/review-part1-reconfirm-83862ea4.md` (+24)

These files did not change at all: `stripe-setup.ts`, `stripe.ts`, `check_pf16_stripe_setup.ts`, `tests/journeys/stripe-relay.ts` and `MODULE.rows/R1-91-1.md`.

## 2. Main's merged changes do not touch what the PR relies on
* **`api/src/platform/billing/`** (including `stripe.ts` and `stripe-setup.ts`, and the webhook route `POST /api/hooks/stripe` in `billing/webhook.ts` and `routes.ts`): no change.
* **`ports/billing.ts`** (`PORTAL_FEATURES` and the billing port): no change. Main added only `ports/firm-export.ts`, `ports/saved-views.ts` and their contracts.
* **`api/src/platform/firms/runtime-ports.ts`** (the file that builds `StripeBilling`) and **`api/src/main.ts`** (the file that mounts the raw body): no change.
* **Prisma**: main added three migrations:
  * `20261202093000_client-money__fo6j_signing_link`
  * `20261202103000_audit__aud1c_hash_chain`
  * `20261202110000_shared__pf11_firm_export`

  Main also changed four schema files: `audit.prisma`, `client-money.prisma`, `platform-firm-export.prisma`, and `platform.prisma`. In `platform.prisma` the only change is two PF-11 (firm export) back-relations, on PlatformFirm and PlatformStaff. None of these changes touch `platform_plan` or `stripe_monthly_price_id`/`stripe_yearly_price_id`, and none mention stripe.
* **Stripe package**: still `"stripe": "23.1.0"` in `package.json`, as at the base.
* **The checks the PR depends on** (`tests/check_pf5_signup_billing.ts`, `api/src/runtime.ts`, `api/tsconfig.json`): no change.

## 3. Runs on the head
Postgres was on 127.0.0.1:54329. There was no network to Stripe, live Stripe stayed off, and nothing used port 4400.

| Check | Command (from `prototype/studio`) | Result | Exit |
|---|---|---|---|
| PF-16 Stripe set-up (R1.91-1) | `npx tsx tests/check_pf16_stripe_setup.ts` | 69 passed, 0 failed, 1 SKIP (the live test-mode block: there is no `STRIPE_TEST_SECRET_KEY` here, and the GitHub Actions job runs it) | 0 |
| PF-5 sign-up and billing | `npx tsx tests/check_pf5_signup_billing.ts` | did not start: esbuild "Parameter decorators only work when experimental decorators are enabled" in `api/src/runtime.ts` | 1 |
| PF-5 sign-up and billing | `./node_modules/.bin/tsx --tsconfig api/tsconfig.json tests/check_pf5_signup_billing.ts` | 107 passed, 0 failed | 0 |

The PF-5 failure comes from the environment, not from the PR. The studio root has no `tsconfig.json`, so plain `tsx` does not turn on Nest's decorators. The CI workflows (`.github/workflows/safety.yml`, `nightly.yml`) run with `--tsconfig api/tsconfig.json`. Run that way, on the same head, the check passes. The file and its dependencies are unchanged from the base, and none of them is a PR file, so this is outside the diff and is not raised as a finding (P-293).

## Findings
None. The merge brings in no change to the PR's code or to anything it imports. Both checks pass on the head.

Verdict: Approve 209e85517a4700ecac4df701eb835a69c1983bdc
