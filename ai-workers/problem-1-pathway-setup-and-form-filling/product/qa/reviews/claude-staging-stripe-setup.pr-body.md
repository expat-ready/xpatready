Title: pipeline: TRIAL-START staging part — a stripe_setup input on staging-reset (default off, a dry run by default) runs the Stripe set-up as staging's task

**What and why.**
Staging's plans have no Stripe price ids. Migration `20261217130100_shared__pricing_apply_bands` set them to null, so on staging the TRIAL-START door answers 503 `TRIAL_NOT_SET_UP` (#7890). Lead 21 asked on #7890 for one `stripe_setup` input on `staging-reset.yml` and nothing else: default off, a dry run by default, main only, the same guards.

With the box ticked, the same staging task runs the same refusals inside the task (environment `test`, the staging account, the staging task role). It then runs `api/src/platform/billing/stripe-setup.ts` in place of the reset. That makes or finds each active plan's test-mode monthly and yearly prices and the portal configuration, and writes the price ids to `platform_plan`. While dry_run stays ticked (the default), it passes `--dry-run`: Stripe and the plans are read; nothing is made or written. The set-up keeps its own refusals: a test key only, and never `PLATFORM_ENVIRONMENT=production`. It signs no content staff in and passes no session to the task. **Nothing was run on staging.** This is a pipeline file, so only the founder merges it.

**Plan.** The smallest path that keeps the guards:
* `.github/workflows/staging-reset.yml`: the `stripe_setup` input (boolean, default false), `RESET_STRIPE_SETUP` passed to the job, and the step summary also shows the set-up's lines.
* `tools/staging-reset-task.sh`: with `RESET_STRIPE_SETUP=1`, no content-staff sign-in and no session; the task command gets `--stripe-setup`.
* `tools/staging-reset.ts`: `--stripe-setup` is parsed. After `stagingResetRefusal` passes, the script runs the set-up as a child (`stripeSetupArgs`, with the content sessions removed from its environment), exits with the set-up's code, and does none of the reset's steps.
* Two tests extended.

The TRIAL-START lookup key v2 (`xr-plan-<code>-<interval>-v2`) is in #7890. The job runs the `stripe-setup.ts` in staging's deployed image (`staging-reset-task.sh` starts the staging service's own task definition), not the copy on main. #7890 merged on 19 Dec, but the first dry run must wait until staging has been deployed from a main that includes it. Otherwise the run makes v1 prices instead of v2 (round-3 reviewer's Nit).

**Checks and results** (each command and its exit code):
* `tsx tests/check_staging_reset_refusals.ts`: 35 passed, exit 0. New in round 2: the real process with `--stripe-setup` is refused before the set-up starts (production → exit 2 "Refused (environment)"; not an ECS task → exit 2 "Refused (account)"; no `stripe set-up:` line). New: `--stripe-setup` parses and passes the dry run on as `--dry-run`, and without `--dry-run` passes none. Fail cases: `--stripe-setup` alone (no expectations) and a misspelt `-stripe-setup` are refused. Without the flag the arguments are exactly as before.
* `tsx tests/check_staging_reset_actor.ts`: 35 passed, exit 0. Check 7 now also holds: a Stripe set-up run hands the task no session. New in round 2: the job run with a stub `aws` and the box ticked makes no Secrets Manager or Cognito call, gives the task no environment, and puts `--stripe-setup` on the command (`--dry-run` only on a dry run); unticked, there is no `--stripe-setup`.
* `PLATFORM_ENVIRONMENT=test tsx tools/staging-reset.ts --expect-account 123456789012 --expect-role xr-staging-AppTaskTaskRoleX --dry-run --stripe-setup` (not an ECS task) → "Refused (account): this task's AWS account is not readable … Nothing was written.", exit 2. With `PLATFORM_ENVIRONMENT=production` → "Refused (environment) …", exit 2. The set-up never starts.
* `bash -n tools/staging-reset-task.sh`: exit 0. The workflow parses as YAML (workflow-lint runs actionlint in CI).
* `npm run -s typecheck`: PASS, no new type errors (15 known).

Mutation: a Stripe set-up run hands the task the content sessions (`if $dry == 1 then {} else` restored) -> tests/check_staging_reset_actor.ts fails (exit 1)
Mutation: --stripe-setup dropped from the known flags -> tests/check_staging_reset_refusals.ts fails (exit 1)
Mutation: the set-up started before the refusals (staging-reset.ts) -> tests/check_staging_reset_refusals.ts fails (exit 1)
Mutation: the content-staff sign-in done with the box ticked (staging-reset-task.sh `if true`) -> tests/check_staging_reset_actor.ts fails (exit 1)

**Before and after:** nothing visible. The Actions form gains one checkbox, "The Stripe set-up instead of the reset", unticked.

**On the demo:** nothing.

**Cost:** US$0. Stripe test mode charges nothing; one Fargate task of a minute or two when run; GitHub minutes on a public repository.

**Risk:** low. Off by default and a dry run by default. It runs only from main, as the staging role, after the reset's own refusals and the set-up's own refusals. Without the box, the reset runs exactly as before.

**How to revert:** revert this PR.

**Explainer**
What changed: the staging-reset job can, with one more checkbox, set staging's plans up with Stripe test-mode prices in place of the Sample-data reset.
Why: staging has no price ids, so a firm there cannot start its free trial (TRIAL-START, #7890).
What could break: nothing unless the box is ticked; then only staging's `platform_plan` price ids and Stripe test-mode objects.

**Questions** (each with your recommendation):

(a) **May the service task's database role update `platform_plan`; if not, which task's role may?** Yes, from the code.
* The set-up writes through `DATABASE_URL` (stripe-setup.ts, the CLI block).
* In the service's task definition, `DATABASE_URL` is the owner's address, secret `xr/staging/DATABASE_OWNER_URL`. See `deploy/cdk/lib/service.ts:68-69` ("the service's DATABASE_URL is the owner's address, as the migration task's") and line 251 (`DATABASE_URL: ownerUrl`). `service-checks.ts:177` fails the stack otherwise. The owner owns the table.
* Even the app role would do. `xr_app` inherits `xr_data`. `xr_data` is granted `SELECT, INSERT, UPDATE, DELETE ON ALL TABLES` (`20261116013000_pf12_firm_walls/migration.sql:172`), and no later migration revokes it on `platform_plan`. `platform_plan` has no row security. Read on a migrated copy: `has_table_privilege('xr_app','platform_plan','UPDATE')` = true; `relrowsecurity` = false.
* Its two triggers do not stop the set-up:
  * `platform_plan_seats_by_change` fires only on `seats_limit`, which the set-up never writes.
  * `platform_plan_demo_kept_free` refuses a price on a plan a demo firm is on. A free plan gets nulls, which it allows. A paid plan with a demo firm on it would be refused, and the run would fail and say so.

(b) **Does the repository show a Stripe test webhook for `/api/hooks/stripe` with the events this needs?** Cannot tell from the code.
* No code or runbook creates a Stripe webhook endpoint for staging.
* The service requires `PLATFORM_STRIPE_WEBHOOK_SECRET` (a `whsec_…`, `api/src/platform/config/settings.ts:58`, required) from `xr/staging/PLATFORM_STRIPE_WEBHOOK_SECRET` (`deploy/cdk/lib/service.ts:72`, `deploy/RUNBOOK-secrets.md:19`). So staging holds some `whsec_` value, but the code cannot say which endpoint it signs for.
* The page to look at: Stripe Dashboard, **test mode** › Developers › Webhooks (Workbench › Webhooks). There should be an endpoint `https://<staging host>/api/hooks/stripe` whose signing secret is the value in `xr/staging/PLATFORM_STRIPE_WEBHOOK_SECRET`.
* It needs these events (`webhook.ts:91` handles `customer.subscription.*`, `invoice.*` and `checkout.session.*`):
  * for TRIAL-START: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`;
  * for the hold and its end: `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`.
* Recommendation: the founder checks that page once before the first real run, and if there is no endpoint, adds it there and stores its `whsec_` in that secret.

(c) **Order of runs.** Recommendation: after #7890 merges, a dry run first (`stripe_setup` ticked, `dry_run` ticked). Read its `price …` and `CONFLICT` lines in the step summary, then one real run (`dry_run` unticked). All three are the founder's steps; this lane runs nothing on staging.

**Review rounds.**
* Round 1 on `7bb055d4609d121b3fd1bbb4a0e5362f4207e0cf`: a fresh reviewer gave Approve, with 0 Major and 3 minor findings (`claude-staging-stripe-setup.review.md`). They also ran the parent end to end with ECS's credentials faked: the refusals passed, the child set-up started and refused a missing key and a live key (exit 2), and the parent passed the code on.
* Fixed in round 2:
  * m1: a process test for refusals before the set-up.
  * m2: the job run with the box ticked: nobody signed in, no environment.
  * m3: the workflow's summary header names the set-up, and its exit-1 message speaks of the set-up, not of a reset step.
  * Also: the settings path in (b) corrected.

**Follow-up (pre-existing, not this PR):** the manual start (`workflow_dispatch`, main only) has no environment and no required reviewer, by design, because an environment would break the AWS sign-in. So anyone with write access, an agent lane included, can start the reset, with or without this box. A real run needs both boxes changed from their defaults, but which person starts it rests on process, not code. Suggested fix: an allow-list of people checked at the start of the job (round-3 reviewer, P1).

**Done when:** the input is on main (founder merge); a dry run on staging lists each plan's two prices with no conflict; a real run writes the price ids; and on staging a new firm's "Start free trial" reaches Stripe's page (the TRIAL-START staging walk).

Duplicate check: no open PR touches `staging-reset.yml` or `staging-reset-task.sh`. #7865 (SE-5b) changes `tools/staging-reset.ts`'s reset steps (step e). This PR touches only the argument parser, `ResetArgs` and the main block's start, so no clash is expected. #7890 changes `stripe-setup.ts` (the lookup key); this PR does not touch that file.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiReYkvzRvXJM2YhcYc
