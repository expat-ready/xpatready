# Review: STAGING-DEMO-FIRM (R1.5): the wall job's task adds the Sample firm sample-demo

1 Important, 1 Nit, 0 Pre-existing

* PR branch `claude/runtime-staging-demo-firm`. Reviewed commit `c189d260ea2cabe6612ff4e8d8af04ff9772d02e`. Diff: `git diff origin/main...c189d260ea` (3 files: `tools/first-owner.ts`, `tests/check_staging_demo_firm.ts`, the PR body).
* Round 1, full review. This is a runtime and tooling change with no screen, so the screen walk and the journey test do not apply (journey score: not applicable, no UI).
* Live AI off, US$0. Scratch databases on 127.0.0.1:54329 only; :4400 was not used.

## What I ran
| Command (from `prototype/studio`) | Result |
|---|---|
| `./node_modules/.bin/tsx --tsconfig api/tsconfig.json tests/check_staging_demo_firm.ts` | 10/10, exit 0 |
| `./node_modules/.bin/tsx --tsconfig api/tsconfig.json tests/check_staging_wall_owner.ts` | 22/22, exit 0 (no regression) |
| Mutation A: `demoFirmStep`'s production refusal turned off | 6/10: the "production refuses and writes nothing" line fails (`{"added":true}`) |
| Mutation B: the dry run with the firm missing calls `demoFirmStep` (it writes) | 8/10: the "dry run writes nothing" line fails |

Both mutations were restored afterwards (`git checkout -- tools/first-owner.ts`), and the working tree is clean.

## Done when, line by line
| Done when | Proved by | Holds? |
|---|---|---|
| The route adds sample-demo once, and a second run adds nothing | "pass: the route adds sample-demo once" plus "idempotent". `plan` is read after both runs, so a second subscription would show as `internal,internal` and fail the check. A second firm would hit the unique key and land in the catch. | Yes |
| Production refuses and writes nothing | `demoFirmStep(db,"production")` with `demoFirms()===0`. Mutation A shows the check is real. The task-level line is refused earlier by `inTaskSettingsRefusal` (exit 2), and the test name says so. | Yes |
| sample-solo's and sample-firm's seat counts unchanged | `seatsUsed` and `seatLimitOf` before and after, plus an md5 of the other firms' staff, invitations, subscriptions and grants | Yes |
| The wall job's dry run then exits 0 on sample-demo | Part 4, and part 2 for the firm-missing case. Mutation B shows the dry run's "writes nothing" check is real. | Yes, at the task level. See finding 1 for what the job prints. |
| The PR body names the founder's one step after the staging deploy | PR body lines 37–41: dispatch staging-wall-user on `main` with dry_run unticked | Yes |

## Rules that must hold
* No new AWS grant: the step runs inside the existing `first-owner.ts --accept-in-task` command override on the existing `xr-staging-wall-owner` task definition copy. Holds.
* No gate file: the diff touches none of `.claude/`, `.githooks/`, `approvals.yml` or the workflows. Holds.
* Never production: `demoFirmStep` refuses it, and `inTaskSettingsRefusal` refuses it before that (`PLATFORM_ENVIRONMENT` must be `test`). Holds.

## The three things asked about

**Row-level security and the firm walls.** seedDemoFirm in the task's `Db` works on staging as it does in the test:
* The test does not use a privileged client for the step. `new Db()` goes through `walledPool` → `appDatabaseUrl`, which rewrites the user to `xr_app` when `APP_DATABASE_URL` is unset (`api/src/platform/firm-scope.ts:467-472`). So the check already connects as `xr_app`, as staging does through `APP_DATABASE_URL`.
* Neither process calls `wallUnscopedQueries()`. Only `api/src/features/platform-firm-walls.ts:14,25` calls it, and that file is loaded by the API's feature registration, never by `first-owner.ts`. So in both places an unscoped checkout runs in direct mode as `SET ROLE xr_staff_bypass` (`firm-scope.ts:587-603`). That means `firmInTransaction`'s "never the app's role" guard (`firm-scope.ts:101-102`) passes, and the `platform_firm` insert passes the walls.
* The existing pre-PR lookup `platform_firm_of_key` already ran on this same path on staging.
* `touchFirm` writes no audit line here because there is no bypass scope. That matches the start-up seed, and the PR body's claim ("only seedDemoFirm's own two rows") is accurate.

**The dry run's exit-0 wording in `tools/staging-wall-user.sh`.** It is now wrong when the firm is missing, and I judge that Important. See finding 1.

**Are the test's assertions real?** Yes. Each of the four rules fails when broken (mutations A and B above, plus the idempotency and seat reasoning in the table). The PR body's own mutation line (step removed → the dry-run and one-dispatch lines fail) agrees: without the step the firm-missing dry run exits 3.

## Findings

### 1. Important: the job's dry run tells the founder "sample-demo is on staging" when it is not
* Bug class: misleading operator message (a claim the tests do not prove).
* Where:
  * `tools/first-owner.ts:97` now returns code 0 for "dry run, sample-demo missing".
  * `tools/staging-wall-user.sh` maps every dry code 0 to `pass "DRY RUN: $FIRM is on staging and may take its first Owner. …"`. That is line 224 on #6625's branch `origin/claude/runtime-staging-wall-firm` and line 223 here.
  * The task's own words ("not here yet; a real run first adds it") reach only CloudWatch. The code-0 branch does not print them or even point to `$logs`.
* Effect: the dry run the founder or Desk 25 runs first (Lead 6 (e)) states a false fact about staging, the opposite of what the task found. Before this PR, the same state gave exit 3 and a true message.
* PR body line 43 says the dry run "now exits 0 with 'sample-demo is not here yet; a real run first adds it'". The job output will not say that, so the founder-facing instruction does not match what they will see.
* The real run is unaffected; it adds the firm. That is why this is a wording fault rather than a blocker of the approach.
* Fix (either is fine, with the PR body line 43 corrected to match):
  * (a) Make the script's dry code-0 line neutral and point to the task's words, for example `pass "DRY RUN: the first-Owner task found nothing in the way on staging for $FIRM (if $FIRM was missing, a real run adds it first; the task's words: $logs) …"`.
  * (b) Give "dry, would add sample-demo" its own exit code (for example 5), with its own branch in the script that says "sample-demo is not on staging yet; a real run adds it first".
* The script is in #6625's diff, so do one of these:
  * put the change in #6625 before this PR merges, or
  * rebase this PR on #6625 once it merges and change the script here.
* Add or extend a wall-script check line so that a dry code 0 with the firm missing does not print "is on staging". `tools/` is not a gate file.

### 2. Nit: the PR body promises suite and graph results that are not there
* Bug class: missing evidence.
* Where: `product/qa/reviews/claude-runtime-staging-demo-firm.pr-body.md:26-27` say "see the line below" for `run-suites.sh --changed` and for `graph.mjs --check` / `count-any.mjs`, but no such lines follow.
* Fix: paste the actual result lines, or drop the two bullets.

## Questions (left-out work, REVIEW.md §1)
* The firm is added on staging with no audit line (direct mode, no bypass scope). That is the same as the start-up seed, so it is not a finding. If the Lead wants a firm's creation on AWS always audited, that is an X-row, not this PR.
* `demoFirmStep`'s production refusal cannot be reached through `acceptInTask`, because the settings guard refuses first. It is kept as defence in depth, and only the exported function exercises it. That is fine as is.

Reviewer: Changes c189d260ea2cabe6612ff4e8d8af04ff9772d02e

Verdict: Changes c189d260ea2cabe6612ff4e8d8af04ff9772d02e

---

# Round 2 (diff only, P-277): head `99b83ae4a29707a1190a41c4368420204c98dfb0`

0 Important, 1 Nit, 0 Pre-existing

* Scope: this PR's own commits since `c189d260ea`: `8a4448209a` (task exit 5), `639c59ca88` (Nit 2), `99b83ae4a2` (the job script's `5)` case and its two check lines). The merge of origin/main (`b73e6783ff`, which brings in #6625 and others) was read only where this PR's lines touch it: the `case "$code"` block in `tools/staging-wall-user.sh` and `tests/check_staging_wall_user_job.ts`.
* No screen and no UI, so there is no screen walk and no journey test (journey score: not applicable). Not a risky PR (REVIEW.md §5): `git diff f49890085f..HEAD -- .github` is empty. Live AI off, US$0, scratch databases on 127.0.0.1:54329, :4400 not used.

## What I ran (from `prototype/studio`, on 99b83ae)
| Command | Result |
|---|---|
| `bash -n tools/staging-wall-user.sh` | exit 0 |
| `tsx --tsconfig api/tsconfig.json tests/check_staging_wall_user_job.ts` | 36/36, exit 0 |
| `tsx --tsconfig api/tsconfig.json tests/check_staging_demo_firm.ts` | 10/10, exit 0 (the firm-missing dry run now asserts `code === 5`) |
| Mutation C: the `5)` dry PASS reworded to "DRY RUN: $FIRM is on staging…" | 35/36: the "dry-five" line fails (its `!/sample-demo is on staging/` guard is real) |
| Mutation D: the `5)` dry branch disabled (`[ "$DRY" = 9 ]`), so a dry 5 falls to the fail line | 35/36: "dry-five" fails |

Both mutations were restored from a copy, and the working tree is clean.

## Round 1 findings
* **Important 1 (the dry run says sample-demo is on staging when it is not): fixed, at the root cause.**
  * Task: `tools/first-owner.ts:98` returns its own code 5 for "dry run, sample-demo missing" instead of 0. The code-0 dry wording ("is on staging and may take its first Owner", `tools/staging-wall-user.sh:225`) is now reached only when the firm exists, so it is true again.
  * Script: `tools/staging-wall-user.sh:229` maps a dry 5 to `PASS "DRY RUN: $FIRM is not on staging yet; a real run (dry_run false) first adds it through seedDemoFirm…"` and exit 0. A real-run 5 calls `die` (exit 1) and names exit 5 and the CloudWatch stream.
  * Workflow: `.github/workflows/staging-wall-user.yml:82-85` (unchanged by this PR) treats 0 as success and 1 as `::error::the wall-user job failed`. Both are correct for the two new branches, and no gate file was needed.
  * Real-run exit-5 branch: `acceptInTask` returns 5 only when `a.dryRun` is set, and the script passes `--dry-run` from the same `$DRY`. So this branch cannot be reached today, and is kept as defence in depth. If it ever ran, the only write before it is the existing Break B1 probe (`staging-wall-user.sh` §1: the same secret value written back). The task wrote nothing on a 5, and the script stops before AdminSetUserPassword, the doors and the wall merge. So the message "The secret's value is unchanged" is true. The check line "real-five" proves exit 1, no `admin-set-user-password` call and the secret equal to SMOKE.
  * Proved by: `tests/check_staging_wall_user_job.ts:158-166` (two new lines), with mutations C and D above, and `tests/check_staging_demo_firm.ts:98`.
  * PR body: the founder line (body line 44) now quotes the job's real words for both cases, and the "What changes" bullet matches the script. It is true, except for one stale line (Nit 1).
* **Nit 2 (suite and graph result lines): fixed in `639c59ca88`.** Body lines 32-34 hold the run-suites, graph and count-any results, and the one FAIL is explained with its own green rerun.

## Findings (round 2, inside the diff)

### 1. Nit: two leftover "exit 0" lines for the firm-missing dry run
* Bug class: stale evidence wording.
* Where:
  * `product/qa/reviews/claude-runtime-staging-demo-firm.pr-body.md:27` says "Earlier, at 8a44482: … dry run with the firm missing: exit 0, nothing written". But 8a44482 is the commit that made it exit 5, and the suite asserts 5.
  * `prototype/studio/tests/check_staging_demo_firm.ts:96`: the part-2 comment still says "exit 0". The header (lines 8-9) and the assertion say 5.
* Fix: change both to "exit 5". This does not block, because the founder-facing step and the "What changes" bullet are already correct.

## Questions (left-out work, REVIEW.md §1)
* None new. Round 1's two questions stand: no audit line when the firm is added on staging, and the production refusal in `demoFirmStep` is defence in depth.

Reviewer: Approve 99b83ae4a29707a1190a41c4368420204c98dfb0

Verdict: Approve 99b83ae4a29707a1190a41c4368420204c98dfb0
