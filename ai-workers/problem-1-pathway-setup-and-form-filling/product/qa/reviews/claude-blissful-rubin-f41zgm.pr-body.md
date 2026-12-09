Title: runtime: DEPLOY-ENV-PRECHECK — deploy.yml checks the live task definition for every setting the new image requires, before it migrates (pipeline: .github/ gate files, founder merges)

**What and why.** Staging deploy #8 (run 48194129203, 9 Dec ~05:5x IST) ran the migration on the staging database. Then the new image (8fe8b97, #5684) refused to start: "ConfigRefused … missing PLATFORM_SES_SENDER" (`settings.ts`). `deploy.yml` copies the live task definition and swaps only the image, so a setting that a new image requires can be missing from it, and the deploy only finds out after the database has changed. This PR checks first: before the migration step, the deploy compares the live service task definition with the new image's required settings. If one is missing, the run stops before anything changes and names each missing setting.

**As built:**
- **`studio/tools/deploy-settings-check.mjs`** (new; plain Node, no dependency, no network). It reads the `describe-task-definition` JSON and the new image's `api/src/platform/config/settings.ts`. The settings list is read with the same pattern as deploy/cdk's `loaderSettings`, the list `taskSettingFindings` uses, and a test proves both give the same list: `s(...)` is required, `opt(...)` never. Findings:
  - each required setting that is in neither `environment` nor `secrets` (a blank plain value counts as missing, as the loader trims it);
  - `PLATFORM_ENVIRONMENT` unset, or not the stage's value (staging `test`, production `production`);
  - half of the Google or the Meta pair (the loader takes both or neither).
  It prints names only, never a value. Exit 0 on a pass; exit 1 with one `::error::` line per finding plus "refused before anything changed … add it to the stack first (cdk deploy), then run the deploy again"; exit 2 on bad input.
- **`.github/workflows/deploy.yml`**: a new step, "the new image's required settings are in the live task definition (before anything changes)", in both the staging and the production job, right before the migration task. It finds the stack's one service task definition (the task definition whose logical id is not `AppMigrate…`; exactly one, or the step stops), runs `aws ecs describe-task-definition`, then runs the tool. It uses the same two read calls the migration step already makes (`cloudformation list-stack-resources`, `ecs describe-task-definition`), so the deploy role needs no new permission. The gate job's Python now lists this step among the shared steps: the step must be identical in staging and production (6 shared steps, was 5), and it must come right before the migration task.
- **`.github/workflows/deploy-synth.yml`**: the PR trigger paths add the tool and `deploy.yml`, so a change to either runs the new test. `deploy/cdk/test/estate.test.ts` pins that path list and is updated to match.
- **`deploy/RUNBOOK-deploy.md`**: §2 step 3 names the check, and §5 (a required setting goes stack first) quotes the new error.

**Plan.** This is one tool, one test, one step in each deploy job and the gate order. The tool does not check values' shapes: secrets are ARNs in the task definition, so only names can be compared. The loader still refuses a malformed value at start-up, and the circuit breaker still rolls back.

**Done when → the test that proves it** (`studio/deploy/cdk/test/deploy-settings-check.test.ts`, run by `npm test` in deploy-synth):
- A test task definition with PLATFORM_SES_SENDER removed stops the deploy before migrate, with that name in the error: test "DEPLOY-ENV-PRECHECK fail: PLATFORM_SES_SENDER removed…". The live task definition is xr-staging's synthesized service task in the ECS API's shape. The tool exits 1 and prints `::error::PLATFORM_SES_SENDER: required by the new image, not in the live task definition`, with no value and no ARN printed. Test "…deploy.yml: in staging and production the check runs before the migration task" shows the step comes before the migration in both jobs, and the gate job refuses any other order.
- The full one passes: test "DEPLOY-ENV-PRECHECK pass: the full live task definition of each stage passes (exit 0)", for xr-staging and xr-production.
- More fails: test "…each missing one named; a blank plain value, a missing secret, a wrong environment, half a pair".
- Same list as cdk: test "…the tool reads the same settings as cdk's loaderSettings".
- check-workflow-security passes: `bash product/tools/check-workflow-security.sh` → 24 passed, 0 failed, exit 0.

Stop rule: stop after 3 tries on any one failing check, and report the exact error on this PR.

**Checks and results** (on 68817fe8dc):
- `deploy/cdk`: `npm test` → 265 pass, 0 fail (the new file alone: 5/5).
- The gate job's Python, run locally on the new `deploy.yml` → exit 0.
- `check-workflow-security.sh` → exit 0 (24/24).
- `graph.mjs --check` → exit 0.
- `count-any --against origin/main` → 413, at the base's 413.
- `run-suites.sh --changed origin/main..HEAD` → see the result line below.
- actionlint is not installed in this cloud copy; `workflow-lint.yml` runs it on GitHub.

Mutation: (1) the required-setting rule turned off in the tool (`if (false && x.required …)`) → the new test file fails 2 of 5. (2) The settings step deleted from the production job → the gate job's Python exits 1 ("the jobs' shared credential, migration and deploy steps differ") and the order test fails 1 of 5. Both were restored.

Explainer: before a deploy touches the database, it now checks that the running stack already has every setting the new version needs. If one is missing, it stops and names it, so the fix is "update the stack first", not "repair a half-done deploy".

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, qa/BUGS.md, main's code (`describe-task-definition`, `deploy-settings`) and open PRs ("deploy settings", "PLATFORM_SES_SENDER"); none.

Docs read: none (no new library API; the AWS CLI calls `cloudformation list-stack-resources` and `ecs describe-task-definition` are the ones deploy.yml already makes).

On the demo: nothing changes on :4400 (pipeline only).

Cost: US$0 (two read-only AWS API calls per deploy job; GitHub minutes on a public repository).

Context share: about 35% of one session.

**Questions**
- Question for the tech lead: row DEPLOY-ENV-PRECHECK is not in main's BACKLOG.md (`task-spec.py DEPLOY-ENV-PRECHECK`: no row). It was built from the Lead's brief. Recommendation: add the row in a records PR.
- Question for the tech lead: the check reads the service's task definition only. The migration task (`prisma migrate deploy`) does not run the settings loader, so it is not checked. Recommendation: keep it that way.
- Note: `.github/` holds gate files, so the founder merges this PR (P-214, P-975 (c)). GitHub Actions is billing-locked until the founder's card is in, so CI shows red ("account is locked due to a billing issue"). That red has no code cause.

**Review** (record: `product/qa/reviews/claude-blissful-rubin-f41zgm.review.md`): see below.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpXsnotp8pvfZYjupd
