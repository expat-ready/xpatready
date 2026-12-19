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

Round 1 verdict, kept in prose: the reviewer approved `7bb055d4609d121b3fd1bbb4a0e5362f4207e0cf` with m1 to m3 open as follow-ups.

## Round 2 (diff only)

Reviewer: a new Claude session with a fresh context. It did not build this PR or write round 1. I read only `git diff 7bb055d4609d121b3fd1bbb4a0e5362f4207e0cf f1653b91a3beb67aa10e3ce22e22549be296de72` (P-277, round 2 is diff only). Head reviewed: `f1653b91a3beb67aa10e3ce22e22549be296de72`.

**Summary: 0 Important, 3 Nit, 0 Pre-existing.** All three round-1 findings are fixed, and each new test fails on the mutant it guards. This is a risky-path PR (CI or merge rules: a workflow file), so the founder merges it. There is no open Important to resolve first (LR-133).

### What I ran (offline, US$0, nothing on AWS, staging or Stripe)

From `prototype/studio`:
* `tsx --tsconfig api/tsconfig.json tests/check_staging_reset_refusals.ts`: 35 passed, 0 failed, exit 0.
* `tsx --tsconfig api/tsconfig.json tests/check_staging_reset_actor.ts`: 35 passed, 0 failed, exit 0.
* The workflow step "the staging reset as one task": I extracted its run block and ran `bash -n` on it. Exit 0.
* I then ran the same block with the task script swapped for a fake that prints `INFO`/`stripe set-up:`/`CONFLICT` lines and exits with a code I chose. I tried all 12 combinations: `RESET_STRIPE_SETUP` 0 or 1, `RESET_DRY_RUN` 0 or 1, and exit 0, 1 or 2. The runs used `set -uo pipefail`.
  * Headers: `### staging-reset (real run)`, `(dry run)`, `### staging-reset: stripe set-up (real run)` and `(dry run)`, each where it should be.
  * Exit 1 gives the set-up message only when the box is ticked. Otherwise it gives the reset message, unchanged.
  * Exit 0 and exit 2 are unchanged.
  * `RESET_STRIPE_SETUP` is in the job env (`staging-reset.yml:55`, `inputs.stripe_setup && '1' || '0'`), so `set -u` cannot trip on it.
* Mutants. I backed both files up to the scratchpad first, restored them by copy afterwards, and confirmed the restore with `sha256sum -c`. `git status` was clean after.
  * **m1 mutant:** the `if (args.stripeSetup)` block moved above `stagingResetRefusal` in `tools/staging-reset.ts`. Result: the refusals file fails 1 check (34/35, exit 1). The child refused on its own first (production, then no `DATABASE_URL`), so no network call was made. Its `stripe set-up:` line and the missing `Refused (environment)` line both trip the check.
  * **m2 mutant:** `if [ "$STRIPE" = 0 ]` changed to `if true` in `tools/staging-reset-task.sh`. Result: the actor file fails both ticked checks (33/35, exit 1). The failure detail's `calls` list shows `secretsmanager get-secret-value`, so the stub's call log really records the call; the check is not passing vacuously.

### Round-1 findings

* **m1: fixed.** `tests/check_staging_reset_refusals.ts:82-91` runs the real `tools/staging-reset.ts` with `--stripe-setup` twice:
  * production: exit 2 with "Refused (environment)";
  * not an ECS task: exit 2 with "Refused (account)";
  * no `stripe set-up:` line in either run.
  The environment is scrubbed to `PATH` and `HOME`, so no ECS credentials endpoint or database is reached. The fake `sk_test_` key is built with `join`, so no real-looking key sits in the file. This is stronger than the fix round 1 asked for.
* **m2: fixed.** `tests/check_staging_reset_actor.ts:177-185` runs the job with `RESET_STRIPE_SETUP=1`, once as a dry run and once as a real run. It asserts four things:
  * no `secretsmanager`/`cognito-idp` call in the stub's log;
  * no `environment` override;
  * `--stripe-setup` is on the command;
  * `--dry-run` is there only on the dry run.
  An unticked run is also asserted to carry no `--stripe-setup`.
* **m3: fixed.** `.github/workflows/staging-reset.yml:94` puts "stripe set-up" in the header. `:97-98` gives the ticked run its own exit-1 message, which points at the `stripe set-up:` and `CONFLICT` lines. The reset's message is unchanged otherwise.

**The stub change does not weaken the old checks.**
* The stub gains one line (`check_staging_reset_actor.ts:140`). It appends `"$1 $2"` to a file and changes neither the output nor the exit status. The stub has no `set -e`, so a false `[ -n … ]` there is harmless.
* The old check-8 assertions (`:165-175`) are untouched.
* One small change: the old runs now pass `RESET_STRIPE_SETUP=0` explicitly where it was unset before. The unset default (`${RESET_STRIPE_SETUP:-0}`, `staging-reset-task.sh:32`) is therefore no longer exercised by check 8. The workflow always sets the variable, so this changes no real path. I am not raising it.

**PR body:** the counts (35 and 35), the two new mutation lines and the "Review rounds" block match what I ran and saw. The settings path is corrected to `api/src/platform/config/settings.ts:58`.

### Findings (round 2)

1. **Nit: the exit-1 message claims more than the code guarantees.** `.github/workflows/staging-reset.yml:97`, "platform_plan was not written".
   * Bug class: misleading operator text.
   * `applyToPlans` (`api/src/platform/billing/stripe-setup.ts:159`) writes one plan at a time with no transaction. If the second `update` throws (for example `platform_plan_demo_kept_free`), the first plan's ids are already written, and the run still exits 1.
   * The set-up's own catch line makes the same claim. That line is outside this diff and I am not raising it.
   * Fix: say "see its last 'stripe set-up:' line for what was written". Or drop the clause.
2. **Nit: no positive control for the call log.** `tests/check_staging_reset_actor.ts:184`.
   * Bug class: a test that could pass vacuously.
   * The ticked checks assert that a call is absent. If the call log ever stopped reaching the stub (for example, the task script starts scrubbing the environment), they would still pass.
   * The m2 mutant shows the log works today.
   * Fix: in the unticked check, also assert that `calls` contains `secretsmanager get-secret-value`.
3. **Nit: the comment names the wrong finding.** `tests/check_staging_reset_actor.ts:177` says "review m1 on #7899". This block fixes m2.
   * Bug class: a wrong cross-reference.
   * Fix: change it to "review m2".

Journey test: not applicable. This PR changes no screen; it is a pipeline workflow and offline tests. So there is no journey score for this check.

**Verdict: Approve.** m1 to m3 are fixed and held by tests that fail without the code they guard. The workflow block is valid bash under `set -uo pipefail`. No Important is open. The three Nits can go in a follow-up or in this PR, at the builder's choice.

Reviewer: Approve f1653b91a3beb67aa10e3ce22e22549be296de72

## Round 3 (independent, full head)

Reviewer: a new Claude session with a fresh context. It did not build this PR or write rounds 1 and 2. Head reviewed: `43c3f1ccd9afb017ceef538b0ecf25f8f04e074b`. I read the whole PR diff, `git diff c01ce8b87e..43c3f1ccd9`, plus `api/src/platform/billing/stripe-setup.ts` and `api/src/platform/billing/stripe.ts` (`ensurePortalConfiguration`) on `origin/main` (45416b3440, after #7890). The commits after `f1653b91a3` change records only (`review.md`, `pr-comments.md`), so the code is the code round 2 approved.

**Summary: 0 Important, 1 Nit, 1 Pre-existing.** This is a risky-path PR (CI or merge rules: a workflow file), so the founder merges it. No Important is open (LR-133). I do not repeat the round-2 Nits; round-2 Nit 1 (the set-up writes plan by plan, with no transaction) is referred to below by number.

### What I ran (offline, US$0, nothing on AWS, staging or Stripe, no secret used)

From `prototype/studio`:
* `tsx --tsconfig api/tsconfig.json tests/check_staging_reset_refusals.ts`: 35 passed, 0 failed, exit 0.
* `tsx --tsconfig api/tsconfig.json tests/check_staging_reset_actor.ts`: 35 passed, 0 failed, exit 0.
* `stripe-setup.ts --dry-run` (main's code, the same in this worktree apart from the lookup key), with the environment cleared:
  * no key: "stripe set-up: refused — no key …", exit 2;
  * `PLATFORM_STRIPE_SECRET_KEY=sk_live_…` (a fake): "a live key is refused: test-mode keys only", exit 2;
  * `STRIPE_TEST_SECRET_KEY=sk_test_…` (a fake) with `PLATFORM_ENVIRONMENT=production`: refused, exit 2.
  None of these runs builds a Stripe client, so no network call is made.

### The six questions

1. **Test keys only: holds.** The key is refused before any Stripe call, at three points in turn:
   * the task's own refusals, `tools/staging-reset.ts:257` (`stagingResetRefusal`, `:61-65`): `PLATFORM_ENVIRONMENT` must be `test`, the account must be staging's, and the role must name staging and never prod. The set-up starts only after this, at `:259-263`;
   * `stripe-setup.ts:178-179` (main): `keyProblem` (`:40-45`) refuses `sk_live_`/`rk_live_` and anything not matching `^(sk|rk)_test_[A-Za-z0-9]{8,255}$`, before `new Stripe(…)` (`:188`);
   * `stripe-setup.ts:180`: `PLATFORM_ENVIRONMENT=production` is refused.
   The key comes from the task definition's secret `PLATFORM_STRIPE_SECRET_KEY` (`deploy/cdk/lib/service.ts:72`), never from the command line.
2. **No secret printed: holds.**
   * The set-up prints the variable's name, never the key (`stripe-setup.ts:182`). Errors print only the class and a code matching `^[A-Za-z0-9_]{1,64}$` (`:196-199`).
   * Its other lines hold price ids, lookup keys, cents, the portal configuration id and checklist text (`:189-195`).
   * With the box ticked, nobody is signed in (`staging-reset-task.sh:125`) and the overrides carry no `environment` (`:154`). The child runs with `withoutSessions(process.env)` (`staging-reset.ts:261`).
   * The summary grep (`staging-reset.yml:94`) adds only `stripe set-up|price |CONFLICT|CHECKLIST|portal configuration`, all from the lines above, and keeps the 12-digit mask. The new `echo` lines (`:94`, `:97`) print only fixed text and the two 0/1 flags.
3. **Who can start it: `workflow_dispatch` only.** `staging-reset.yml:28-41` has no `push`, `pull_request`, `schedule` or `workflow_call`, so no other workflow can call it. It runs from main only: the job checks this (`:61`) and AWS enforces it (staging's role trusts `ref:refs/heads/main` alone). There is no GitHub `environment:` and no required reviewers, by design: an environment would change the OIDC subject (`:7-9`). So anyone with write access can dispatch it. See Pre-existing P1.
4. **Dry run first: holds.**
   * `dry_run` defaults to true (`:31-35`). `stripe_setup` defaults to false (`:36-40`).
   * The dry run is passed on as `--dry-run` (`staging-reset.ts:57`; the refusals test checks it).
   * The PR body, question (c), documents a dry run as the first step.
   * In `setUpStripe` (main, `:102-117`), a dry run calls only `prices.list` and returns before `products.list`/`create`, `prices.create` and `ensurePortalConfiguration`. `applyToPlans` (`:163`) skips the `platform_plan` update. A dry run makes no Stripe write and no database write.
5. **Nothing on staging without a person's start: holds, with P1.** No trigger runs it unattended, and a real run needs two choices away from the defaults (tick `stripe_setup`, untick `dry_run`). The concurrency group (`:42`) and the busy check for deploy and walk runs are unchanged. What "a person" means is enforced by process (the founder runs it; lanes run nothing on staging), not by code: P1.
6. **Run twice: idempotent.**
   * Prices are found again by `lookup_key` (`xr-plan-<code>-<interval>-v2`, main `:37`, `:105-108`), so a second run makes none. It reports `created: false` and writes the same ids again.
   * Products: the product of a price that was found, else one found by `metadata.xr_plan`, else a new one (`:120-131`), with idempotency keys on products and prices (`:129`, `:135`).
   * Portal configuration: found by its metadata tag before any create (`stripe.ts:26-29`).
   * Webhooks: the script makes none, so none can be duplicated (PR body (b)).
   * A changed amount under the same key is a conflict. Nothing is written and the run exits 1.
   * One gap: a failure part-way leaves some plans written (round-2 Nit 1). A rerun repairs it.
   * The reset path is unchanged by this PR; its rerun safety is as before.

### Findings (round 3)

1. **Nit: the PR body says the job "runs whichever `stripe-setup.ts` is on main". It runs the one in staging's deployed image.** Files: `product/qa/reviews/claude-staging-stripe-setup.pr-body.md` ("Run it after #7890 merges") and `staging-reset-task.sh:151` (the task uses the service's task definition, so the image is whatever was last deployed to staging).
   * Bug class: an operator instruction that gives the wrong precondition.
   * If staging was not redeployed after #7890 merged, a real run makes v1 prices and writes them. That costs nothing in test mode, but it is not the v2 that Lead 21 ruled. The price lines do not print the lookup key, so a dry run would not show this.
   * Fix: in the PR body (c) and the workflow's header comment (`staging-reset.yml:20-24`), say "after a staging deploy that includes #7890". Or, cheaper, have the set-up's start line print the key version.
2. **Pre-existing P1: no technical gate on who dispatches.** `staging-reset.yml:28-41` (no `environment:`, by design, `:7-9`). `.claude/settings.json` does not deny `gh workflow run`.
   * Bug class: a permission enforced by process only.
   * Any account with write access, including an agent lane's token, could dispatch `stripe_setup=true dry_run=false`. Before this PR the same was true of the Sample-data reset. The harm is bounded: Stripe test mode and staging's `platform_plan` price ids only.
   * Fix (a follow-up, not this PR): a first job step that refuses unless `github.triggering_actor` is in a repository variable of allowed people, or a deny on `gh workflow run staging-*` for lanes.

Journey test (`.claude/skills/journey-test/SKILL.md`): not applicable, with no score. This PR changes no screen: it changes a pipeline workflow, two tools and offline tests.

**Verdict: Approve.** The live-key refusal comes before any call, nothing secret is printed, the only trigger is a manual dispatch from main, the dry run is the default and writes nothing, and a second run is idempotent. The Nit and P1 do not block. Run the dry run only after a staging deploy that includes #7890.

Reviewer: Approve 43c3f1ccd9afb017ceef538b0ecf25f8f04e074b
