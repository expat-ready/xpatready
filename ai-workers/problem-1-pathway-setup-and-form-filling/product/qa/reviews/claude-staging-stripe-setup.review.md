# Review: PR #7899, pipeline: TRIAL-START staging part (`stripe_setup` on staging-reset)

Reviewer: an independent Claude session with a fresh context, which did not build this PR. Head reviewed: `7bb055d4609d121b3fd1bbb4a0e5362f4207e0cf` (branch `claude/staging-stripe-setup`). Diff: `git diff origin/main...7bb055d460`. Round 1.

**Summary: 0 Major, 3 minor.** This is a risky-path PR (CI or merge rules: a workflow file), so the founder merges it. No finding blocks it.

## What I ran (all offline, US$0, nothing on AWS, staging or Stripe)

From `prototype/studio`:
* `tsx --tsconfig api/tsconfig.json tests/check_staging_reset_refusals.ts`: 34 passed, 0 failed, exit 0.
* `tsx --tsconfig api/tsconfig.json tests/check_staging_reset_actor.ts`: 32 passed, 0 failed, exit 0.
* `bash -n tools/staging-reset-task.sh`: exit 0.
* `PLATFORM_ENVIRONMENT=production tsx tools/staging-reset.ts … --dry-run --stripe-setup`: "Refused (environment) …", exit 2. Run with `PLATFORM_ENVIRONMENT=test` outside a task: "Refused (account) … not readable", exit 2. In both runs the set-up did not start.
* An end-to-end run of the parent, with my own preload in the scratchpad faking only ECS's credentials endpoint (role `xr-staging-AppTaskTaskRoleX`, account 123456789012) and `STAGING_RESET_CONTENT_SESSIONS` set. The refusals passed, the child `stripe-setup.ts` started, and it refused on its own terms: no key gave "stripe set-up: refused — no key", exit 2; `sk_live_…` gave "a live key is refused", exit 2. The parent exited 2 both times. This shows three things: the child's main-block check works when it is given the relative path; the set-up's own refusals still run; and the child's exit code reaches the task's exit code.

## The checks asked for

1. **The plain reset's guards and behaviour are unchanged.** Yes.
   * `staging-reset-task.sh`: `jq -n '{}' >sessions.json` moves above the sign-in block. That is the same file, written earlier, and nothing reads it in between.
   * With `STRIPE=0` the sign-in block runs exactly as before.
   * `cmd` gains `+ []`, so the array is identical.
   * The overrides condition becomes `$dry == 1 or $stripe == 1`. With stripe 0 that is the old condition.
   * The `info` line adds nothing.
   * `RESET_STRIPE_SETUP` is checked to be 0 or 1, the same way as `RESET_DRY_RUN`.
   * `staging-reset.ts`: `resetArgsOf` adds `stripeSetup` only when the flag is present. The test "without --stripe-setup … no stripeSetup field" holds this. The new block is skipped when the flag is absent.
   * Workflow: the input defaults to false, the job's guard steps (main only, staging only, concurrency group) are untouched, and the grep only widens.
   * Actor check 8, which runs the job with a stub `aws`, still passes on the default path.
2. **The refusals run before the set-up.** Yes. In `tools/staging-reset.ts:257-263`, `stagingResetRefusal` runs and exits 2 before `if (args.stripeSetup)`, and the database is not opened on that path. I confirmed this by running it (above). It is not held by a test (minor m1).
3. **No session or secret on the command line or in the logs.**
   * With the flag, no content staff are signed in, so no session exists. `containerOverrides` gets no `environment` when stripe is 1 (`staging-reset-task.sh:153-154`).
   * The child gets `withoutSessions(process.env)` (`staging-reset.ts:261`, helper at `:143`).
   * The command line holds the account id, the role name and flags only. The account id was already on it before this PR.
   * The child reads `PLATFORM_STRIPE_SECRET_KEY` and `DATABASE_URL` from the task definition's secrets, not from arguments.
   * `stripe-setup.ts` prints the key's variable name, never the key itself (`:178`). On an error it prints only the error class and code, never the message (`:193-195`).
4. **The summary grep prints nothing secret.** I checked each added prefix (`stripe set-up|price |CONFLICT|CHECKLIST|portal configuration`) against `stripe-setup.ts:171-195`. These lines hold price ids, lookup keys, cents, the portal configuration id (`bpc_…`), dashboard checklist text, the error class and code, and the variable name. Price and portal ids are not secrets. The 12-digit mask still applies.
5. **Answer (a) is right.**
   * `deploy/cdk/lib/service.ts:66-70`: the comment says the service's DATABASE_URL is the owner's address.
   * `:235` and `:251`: `DATABASE_URL: ownerUrl`.
   * `service-checks.ts:177` fails the stack otherwise.
   * `20261116013000_pf12_firm_walls/migration.sql:172`: the line is `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES … TO xr_data`. No migration revokes UPDATE on `platform_plan`; the one REVOKE I found is on `platform_plan_limit` (pf15).
   * `platform_plan_seats_by_change` fires `BEFORE UPDATE OF "seats_limit"` only (pf15_limit_changes:140).
   * `platform_plan_demo_kept_free` (`20261205060700_shared__pf118_demo_firm/migration.sql:63-71`) refuses any non-null price id on a plan a demo firm is on. Nulls on a free plan pass.
   * The PR text says `config/settings.ts`; the file is `api/src/platform/config/settings.ts:58`.
6. **Answer (b) is right.** No code, runbook or tool creates a Stripe webhook endpoint; `hooks/stripe` appears only in `tools/safety/route-sweep.ts` and BACKLOG. `settings.ts:58` requires a `whsec_` value, and `RUNBOOK-secrets.md:19` and `service.ts:72` name where it comes from.
   * `webhook.ts:91` matches on the prefixes `customer.subscription.*`, `invoice.*` and `checkout.session.*`. `:101` uses `checkout.session.completed` by name.
   * The list of six events is a sensible recommendation, but it is not something the code dictates. The PR's "Cannot tell from the code" is honest about that.
7. **The tests prove the claims: mostly.**
   * Proven: argument parsing, the dry run passed on as `--dry-run`, the refusal of a misspelt flag, no `stripeSetup` field on the default path, and the session-free overrides (by a regex on the source). Both stated mutations would fail the tests as claimed.
   * Not proven by a test: the ordering (m1), and that the job signs nobody in when `RESET_STRIPE_SETUP=1` (m2).

## Findings

**m1 (minor): no test holds "the refusals run before the set-up".** `tests/check_staging_reset_refusals.ts:75-81`.
* Bug class: a test gap on a guard.
* If `if (args.stripeSetup) {…}` moved above `stagingResetRefusal` in `tools/staging-reset.ts:259`, all 34 checks would still pass, because no process-level check passes `--stripe-setup`.
* Fix: add one process case next to the existing "process: PLATFORM_ENVIRONMENT=production → exit 2". Pass `--stripe-setup`, and expect exit 2 with "Refused (environment)" and no `stripe set-up:` line.

**m2 (minor): "signs no content staff in" is not exercised.** `tests/check_staging_reset_actor.ts:129`; the code under test is `tools/staging-reset-task.sh:124-148`.
* Bug class: a test gap.
* Check 7 matches a regex on the overrides only. Check 8, the stub-`aws` run, runs only with `RESET_STRIPE_SETUP` unset.
* Fix: run check 8 once more with `RESET_STRIPE_SETUP=1`. Assert that the stub saw no `cognito-idp`/`secretsmanager` call, that the overrides have no `environment`, and that the command ends with `--stripe-setup`.

**m3 (minor): the workflow's exit-1 message and summary header describe the reset, not the set-up.** `.github/workflows/staging-reset.yml:94` and `:97`.
* Bug class: misleading operator text.
* Exit 1 from the set-up means a conflict or a Stripe or database error. It prints "stripe set-up: stopped/failed" and no `FAIL` line. The workflow then says "a reset step failed … its FAIL line above names it … provincial streams … route B", which sends the founder to the wrong place on the first real run.
* The header says "### staging-reset (dry run)". The INFO line does say "the Stripe set-up instead of the reset", which softens this.
* Fix: when `RESET_STRIPE_SETUP=1`, put "stripe set-up" in the header and use an exit-1 message such as "the Stripe set-up stopped (its CONFLICT or 'stripe set-up: failed' line above)".

## Verdict

**Approve.** The default path is unchanged in behaviour. The refusals come first, and I verified that by running it. No session or secret reaches the command line, the logs or the summary. Answers (a) and (b) match the code. m1 to m3 are worth a follow-up, ideally before the first real run, but none breaks a guard.

Reviewer: Approve 7bb055d4609d121b3fd1bbb4a0e5362f4207e0cf
