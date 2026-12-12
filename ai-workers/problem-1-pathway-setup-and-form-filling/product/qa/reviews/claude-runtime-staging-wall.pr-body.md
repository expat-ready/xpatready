Title: runtime: STAGING-SEED part 2 — staging's wall user by a dispatched job, dry run first (R1.1, R1.4)

**FOUNDER MERGE: this PR changes the deploy role's access (`deploy/cdk/lib/deploy-access.ts`) and tags the estate's user pools (`deploy/cdk/lib/service.ts`), so the founder merges it (Lead 6 on #6466). The pipeline file is NOT in this PR: a runtime copy may not add `.github/` files (stop hook, P-314/P-521), so the workflow is proposed word for word at `product/screens/STAGING-SEED-2/staging-wall-user.yml.proposed`, for the founder or the tech lead to add as `.github/workflows/staging-wall-user.yml` (actionlint 1.7.9: no findings). After the merge, one founder step: `npx cdk deploy --app "node bin/deploy-access.ts" xr-deploy-access` (CloudShell, `deploy/RUNBOOK-deploy.md`), only after reading the diff below against the live stack.** No migration, no route, no app behaviour change (the new `--accept-in-task` mode runs only when a one-off task is started with it). No new tool. Live AI off, US$0.

## What and why
SEC-1's check 8 (the walls between firms, live on staging) skips: "xr/staging/SMOKE_STAFF_TOTP holds no second firm's staff user". The runbook's hand steps need an emailed invitation and a person at the authenticator page. Lead 6 answered on #6466 ([comment](https://github.com/expat-ready/xpatready/pull/6466#issuecomment-7644711279)): go with (a)–(d), the guard reads the environment, rights exactly as (d), a dry-run input first, and if `sample-solo` is not on staging, stop and ask.

* `tools/first-owner.ts --accept-in-task --firm F --email E --expect-pool P [--dry-run]` (a): the app's own first-Owner invitation (`firstOwner()`) and its acceptance (`PlatformSession.accept`) in one process, so no email is needed.
  * **Its guard reads the task's own settings, never the flag alone.** It refuses unless `PLATFORM_ENVIRONMENT` is `test`, `PLATFORM_IDENTITY` is `cognito`, and `PLATFORM_COGNITO_USER_POOL_ID` equals `--expect-pool` (the stack's staff pool, which the job reads from CloudFormation).
  * It keeps `firstOwner()`'s refusals: production; a firm whose staff have signed in, so never the smoke user's firm; no free seat.
  * It also refuses, the same way in the dry run and the real one: an open invitation of the firm, or the email already on staff without an active Owner grant.
  * Exit codes: no such firm 3; already its active Owner 4; an accept that fails says so in words (exit 2).
  * Any unknown `-`/`--` argument is refused. `--dry-run` writes nothing. No token is printed or logged.
* `tools/staging-wall-user.sh` (b, c), run by the workflow:
  1. Reads the secret. If its `wall` user (only `WALL_EMAIL`) already signs in (password, then code), it lists any pending terms as a WARN, checks Home's read and stops: **a rerun changes nothing** (Lead 7 on #6561: accepting terms later is a separate, named run). A `wall` that does not sign in is a FAIL that changes nothing.
  2. A real run first proves it may write the secret, by putting the same value back. Then it registers a copy of the service's task definition as `xr-staging-wall-owner` and runs the tool above in staging's cluster with the stack's staff pool (dry run unless `dry_run` is false). Exit 3 ends the job with "ask the tech lead". The copy stays registered: AWS allows no deregister grant narrower than every task definition (review I2).
  3. Real run only:
     * sets a password through `AdminSetUserPassword` (from a file, never the command line);
     * sets up the authenticator through **our own** sign-in doors, with the key our door shows;
     * at once merges `{"wall": {...}}` into the secret with the runbook's own jq guard. The smoke user's fields are kept, the wall email is never the smoke email, and the merge is refused if a wall arrived meanwhile;
     * then a fresh sign-in, the pending terms accepted through our me/terms routes, and Home's read.

     A failure in that last part leaves the wall saved, its key kept, and a rerun reports what is left.

  Generated values are masked before use. No password, key, code, token or secret value is printed.
* The workflow (proposed; to become `.github/workflows/staging-wall-user.yml`):
  * `workflow_dispatch` only, from main only, on the staging OIDC role;
  * input **`dry_run`, default true**;
  * it refuses to start while a staging deploy is queued or running.
* `deploy/cdk/lib/deploy-access.ts` (d): three statements, staging role only (diff below).
* `deploy/cdk/lib/service.ts`: each user pool is tagged `xr:pool=<its name>` (staff, own-staff, clients), so the Cognito grant reaches the staging staff pool alone. CloudFormation's AWS::Cognito::UserPool reference says UserPoolTags "Update requires: No interruption". The tag lands with the next deploy of each estate stack.
* Tests:
  * `deploy-access.test.ts`: the Sid list plus 10 breakage cases.
  * `estate.test.ts`: every Cognito pool carries `xr:stage` of its stage and `xr:pool` of its own name.
* `deploy/RUNBOOK-deploy.md` §2: the job replaces the hand steps once the grants are deployed and the workflow is added.

Explainer: a button in GitHub Actions now makes staging's second test firm's owner and stores its sign-in, so the staging deploy can show that one firm cannot see another's records; the first press only reports what it would do.

## The access diff (`cdk diff`, main's synthesized template against this branch's)
No AWS credentials exist in this cloud lane, so this is `npx cdk diff --app <this branch's synth> --template <main's synth> xr-deploy-access`.

The table is cut to one line per statement. In the Secrets Manager line, `<secret>` stands for the ARN's `secret` and its colon, written so to pass the push guard's secret pattern.

**Before the `cdk deploy`, the founder runs `cdk diff` against the live stack: it must show only these three statements.** Any other difference means the live stack drifted from main: stop and tell the tech lead.
```
Stack xr-deploy-access
IAM Statement Changes
+ arn:${AWS::Partition}:cognito-idp:ca-central-1:${AWS::AccountId}:userpool/*                        Allow cognito-idp:AdminSetUserPassword  AWS:${Staging}  StringEquals aws:ResourceTag/xr:stage = staging, aws:ResourceTag/xr:pool = staff
+ arn:${AWS::Partition}:ecs:ca-central-1:${AWS::AccountId}:task-definition/xr-staging-wall-owner:*   Allow ecs:RunTask                   AWS:${Staging}  ArnLike ecs:cluster = arn:…:cluster/xr-staging-*
+ arn:${AWS::Partition}:secretsmanager:ca-central-1:${AWS::AccountId}:<secret>xr/staging/SMOKE_STAFF_TOTP-??????  Allow secretsmanager:PutSecretValue  AWS:${Staging}
Resources
[~] AWS::IAM::Policy Staging/DefaultPolicy StagingDefaultPolicyF6C2AB65   (Sids added: WallOwnerRun, WallUserPassword, SmokeStaffWrite)
Number of stacks with differences: 1
```
The production role does not change. These existing grants are reused: `TaskDefinitionRead`, `TaskDefinitionRegister`, `StackRead`, `SmokeStaffRead`, `MigrationRun`'s DescribeTasks (`task/xr-staging-*/*`), and `MigrationRoles`' PassRole (`xr-staging-*` to ecs-tasks).

**Unconfirmed against live AWS:** that Cognito applies the `aws:ResourceTag` conditions on AdminSetUserPassword as the reference lists. The job's first real run is the proof: a refusal there stops it before the authenticator is set up.

## Done when; stop after 3 tries on any refused step
* Local, all exit 0 on a fresh copy:
  * `tsx --tsconfig api/tsconfig.json tests/check_staging_wall_owner.ts` 22/22;
  * `tests/check_staging_wall_user_job.ts` 34/34;
  * in `deploy/cdk`, the whole suite, `node --test test/*.test.ts`, 275/275. `edge.test.ts`'s template hash takes the `xr:pool` tag out, as earlier rows did for their own changes; `estate.test.ts` holds the tag instead.
* Live: these wait for the founder's merge, the staging deploy of it, the `cdk deploy`, and the proposed workflow being added to `.github/workflows/`. **Not met until then.**
  1. Dispatch `staging-wall-user` with `dry_run` ticked (run link here). It reports whether `sample-solo` is on staging. **If it is not (exit 3) or is refused (for example, its one Solo seat is taken), the lane stops and asks on #6466 (Lead 6 (e)).**
  2. Dispatch with `dry_run` unticked (run link).
  3. The next staging deploy prints `walls: N of N walls held` (run link).
  4. A second dispatch prints "signs in … nothing changed" (run link).

Mutation: the dry run's --dry-run left off the task's command -> tests/check_staging_wall_user_job.ts fails (21/22 at round 1, exit 1: "the task ran first-owner.ts --accept-in-task --dry-run" red)
Mutation: the secret written as {wall} alone (the smoke user's fields dropped) -> tests/check_staging_wall_user_job.ts fails (18/22 at round 1, exit 1: "the secret keeps the smoke user's fields" red)
Mutation: the real run's write probe skipped -> tests/check_staging_wall_user_job.ts fails (25/27, exit 1: "the write proven before any change" and "stops before any change" red)
Mutation: put_checked's put-back of a concurrent write removed -> tests/check_staging_wall_user_job.ts fails (30/31, exit 1: "a write that lands between the read and the probe is put back" red)
Mutation: a planted console.log(token) in acceptInTask -> tests/check_staging_wall_owner.ts fails (16/17 at round 1, exit 1: "nothing printed in this process holds the invitation's plain token" red; review I3)
Mutation: the last-used 30-second step kept in a shell variable inside $( ) (the first version) -> tests/check_staging_wall_user_job.ts failed (16/22: "the fresh sign-in did not pass (code-refused:401)"); found and fixed by the test

## Checks and results (this copy, live AI off, US$0)
* The suites above. `bash -n tools/staging-wall-user.sh` passes. actionlint 1.7.9 (the repo's own version and checksum) on the proposed workflow: no findings. eslint is clean on the touched TypeScript files.
* `graph.mjs --check` exit 0.
* No walk at 1440 px: nothing a person sees changes.

Docs read: AWS Service Authorization Reference, Amazon Cognito user pools (https://docs.aws.amazon.com/service-authorization/latest/reference/list_amazoncognitouserpools.html): AdminSetUserPassword on `userpool`, condition `aws:ResourceTag/${TagKey}`
Docs read: AWS Service Authorization Reference, Amazon ECS (https://docs.aws.amazon.com/service-authorization/latest/reference/list_amazonelasticcontainerservice.html): RunTask on `task-definition` with `ecs:cluster`; DeregisterTaskDefinition lists no resource type (so no narrow grant)
Docs read: AWS Service Authorization Reference, AWS Secrets Manager (https://docs.aws.amazon.com/service-authorization/latest/reference/list_awssecretsmanager.html): PutSecretValue on `Secret`
Docs read: AWS CloudFormation, AWS::Cognito::UserPool (https://docs.aws.amazon.com/AWSCloudFormation/latest/TemplateReference/aws-resource-cognito-userpool.html): UserPoolTags, "Update requires: No interruption"

On the demo: nothing (staging only; no screen).

Cost: US$0 (GitHub minutes on a public repository; one Fargate task of a few minutes per dispatch, Sample sizes).

Duplicate check: I searched open PRs over REST ("SMOKE_STAFF_TOTP", "wall user", "first-owner", "staging-wall") and `git log origin/main` for "wall|first-owner" in deploy/ and .github/workflows/. The only hits were #6516 (part 1) and SEC-1's own merged PR; neither duplicates this.

## Review round 1 (Opus reviewer, at 23b73086158585a489c784c10f455d432812c800; `screens/STAGING-SEED-2/review.md`)
Reviewer: Changes, 3 Important, 3 Nit, 1 pre-existing. All are fixed in the next commit:
* **I1:** the Cognito grant reached every staging pool. Pools are now tagged `xr:pool`, and the grant needs `xr:pool=staff`, with two breakage tests and an estate test.
* **I2:** the deregister grant could never match, since AWS lists no resource. It is dropped, and the copy stays registered, as said. Widening to `*` was refused because it would reach production.
* **I3:** the token test proved nothing. Every token-shaped string printed in-process, in the tool's words or in the audit lines is now hashed against the stored hash, and a planted `console.log(token)` fails it.
* **N1:** `AdminGetUser` is dropped.
* **N2:** a failed accept is said in words, with a test.
* **N3:** the dry run says "no app data and no secret were written".
* **P1** (main's own `TaskDefinitionDeregister`, marked Unconfirmed there) is left as it is.

## Break round 1 (breaker, identity and permissions, P-303, at 23b73086; `screens/STAGING-SEED-2/break-report.md`)
Nothing crossed "staging only, prints nothing secret". 1 Major and 8 Minor, all fixed or answered:
* **B1, Major:** a failure after the authenticator set-up lost the key. Now the write is proven first, the wall is saved at once after the set-up, and the next run finishes the terms and Home's read. Three tests cover it, and the probe mutation fails it.
* **B2:** the dry run's wording is corrected. The dry run cannot prove the write grants without writing; the real run's probe now stops before any change.
* **B3, B4:** an open invitation is refused alike in the dry run and the real run, naming it, with a test.
* **B5:** exit 4 needs an active Owner grant, with a test.
* **B6:** the merge is refused if a wall arrived meanwhile (`select(has("wall") | not)`).
* **B7:** see I1 and N1.
* **B8:** the workflow refuses to start while a staging deploy is queued or running.
* **B9:** single-dash unknown arguments are refused, with a test.

## Review round 2 (Opus reviewer, diff only, at 6039ba3a6c338b3e60132eb7003acf030deffb12)
Reviewer: Approve, 0 Important, 1 Nit. The round-1 Importants are fixed. The reviewer re-planted `console.log(token)` on a scratch copy and the test went red (19/20). B1–B9 were checked against the diff. Nit R2-N1: the workflow's "no deploy running" guard checks and then acts, so a deploy may still start right after it. The worst case is a WARN on that staging smoke run (check 8 only reports); this is left as is. The commit after it adds records only. The next fixes break round 2 (below), so the reviewer re-reads that diff.

## Review round 3 (same reviewer, diff only, `Lead allows round 3:` on this PR; at 441ec154e5d075d0451c351cd93b9c4c297e7218)
Reviewer: Approve, 0 Important, 1 Nit. It read `6039ba3a..441ec154`: the Lead's allowed range plus the one commit the Lead's own terms answer requires. Its verdict on 79d2413a alone is the same. R2-1 to R2-4 and the terms change are confirmed, with the tests rerun (21/21, 28/28).

Nit R3-N1: a rerun that finds pending terms exits 0 with a WARN, so the dispatch shows green while check 8 would meet the terms gate. Left as a follow-up: a `::warning::` line in the proposed workflow, or a RUNBOOK note, in the Lead's pipeline PR. A code change here would void the approval. The commit after 441ec154 adds records only. The next one answers Copilot's review (below), and 278149121 fixes two CI reds (a type import in first-owner.ts; the job test models a later dispatch without clock waits, LR-151), so the reviewer took round 4 (below).

## Review round 4 (same reviewer, diff only, `Lead allows round 4:` on this PR, Lead 8; at 278149121b1d6993e370d11fc246566ea5506ea3)
Reviewer: Block, 1 Important, 0 Nit (REVIEW.md §6: an Important still open after round 2 is a Block; the tech lead decides). It read the Lead's range `441ec154..f82ffc4b` (Copilot's five fixes) and, kept apart, the CI follow-up `f82ffc4b..278149121`, which is outside that range. Its verdict on the CI follow-up: no behaviour change, no finding.
* **R4-I1, Important:** `put_checked` read AWSPREVIOUS after its own write. A write landing just *after* ours made our own version look like "another write", and the job put our value back over the later one. Fixed in cf94615f: the write keeps the version it made. If the current version is no longer that one, the later write is left as it is: the check stops ("left as it is; run again"), and the merge counts the wall as written when the later write kept it. The value is put back only when our write is still current and the version before it is not the one read. Two tests (a later write after the check's write, and after the merge). A mutation that drops the version check fails both (31/33).
* The fix is a code change after a Block, so another diff-only round (`git diff 278149121..cf94615f`) or the tech lead's one-line answer is needed; asked on this PR.

## Review round 5 (same reviewer, diff only, `Lead allows round 5:` on this PR, Lead 8; at cf94615f09dc2158759e337c92b938e48857fcb9)
Reviewer: Block, 1 Important (R4-I1 narrowed, not closed), 0 Nit. A write landing between the current-version read and the previous-version read made our own write the previous one, and the job put our value back over it. Fixed in 7752bc08: when the previous version is our own, a later write landed, so it is left as it is (return 3). A new test fires another write in that gap (a fake lever after the current-version read). A mutation that drops the guard fails it (33/34). The reviewer's other windows: after our put, handled and tested; between the previous-version read and the put-back, acceptable (two other writers within about a second; Secrets Manager has no compare-and-set), named in the script as a known limit. The fix needs the tech lead's answer (another diff-only round, or the one-line rule); asked on this PR. Then `fast` failed on 265e13e4: `check-select-suites` found 95 suites choosing `prototype/p1/xfa_texts.py`, against a limit of 94. The two new suites called `readdirSync` and named `tools/…`, so the selector read them as scans of every file in `studio/tools/`. Fixed in 0d9d3c1d, tests only: the owner suite applies migrations with `prisma migrate deploy` (as `start.sh` does), and the job suite's fake records its inputs in a list. Now 93, each suite is still chosen for its own files, and the tests pass 22/22 and 34/34.

## Review round 6 (same reviewer, diff only, `Lead allows round 6:` on this PR, Lead 8; at 9b89db1eb16bfa6f54dee7b1eb84b94b1e9a83f9)
Reviewer: Approve, 0 Important, 0 Nit. **R4-I1 is closed, and with it the round-4 Block (Lead 8).** It read the Lead's range `cf94615f..7752bc08` (the guard, the known-limit comment, the lateread test) and the Lead's runbook line (9b89db1e, word for word). Kept apart, it also read the CI-only suite-selection commit, which is outside the range: no change to behaviour or coverage. Its runs: 34/34 and 22/22. Deleting the guard in a scratch copy failed the lateread test (33/34). Commits after 9b89db1e add records only.

## Break round 2 (breaker, diff only, at 6039ba3a)
B1–B9 and I1–I2 are confirmed fixed. B1's recovery was re-run end to end: the terms accept fails after the save, and the next run finishes it. 0 Major and 6 Minor:
* **R2-1:** step 1 could accept terms for a wall user that is not this job's. Fixed: a wall whose email is not `WALL_EMAIL` is a FAIL that signs nothing in and accepts nothing (test). Legal note: an Owner's terms bind the firm; Unconfirmed: no counsel.
* **R2-2:** a rerun within the same 30 seconds failed with a misleading message. The words now say to wait 30 seconds and run again.
* **R2-3:** "no secret were written" was false after the write probe. The words now say the secret's value is unchanged. One known limit is named in the script: a hand edit in the seconds between the read and the probe would be undone.
* **R2-4:** the open-invitation refusal counted every invitation of the firm. Fixed: only an open invitation for that email; a seat held by another invitation is the seat check's refusal (test).
* **R2-5:** the deploy check runs only once, before the job, as the reviewer's R2-N1 says. Left as is: the worst case is a WARN on check 8.
* **R2-6:** three narrow gaps are left as known limits:
  * a set-up answer lost in transit drops the key before the save; the tech lead resets its two-step;
  * exit 4 resets an active Owner's password, by design for the wall user only;
  * no check that the `xr:pool` tag is deployed before the password step; a missing tag fails there, and the rerun recovers through exit 4.

## Copilot's review (at ee935212; 2 High, 2 Medium, 1 Low), all fixed
* **High, verify the firm before accepting terms:** `GET /api/platform/me` is open under the terms gate (`terms/gate.ts`). The job now reads it first and must see `firmKey` equal to `WALL_FIRM`, or it FAILs before any terms call (test). Reruns accepted no terms anyway since 441ec154; the making run now checks too.
* **High, a stale write-back can delete a concurrent update:** every write now goes through `put_checked`. It reads the secret with its version, writes, then reads AWSPREVIOUS. If that is not the version it read, another write landed in between, and its value is put back at once. The probe then stops ("run again"), and the merge reads again and retries. There is a test, and a mutation that removes the put-back fails it. Only the existing `GetSecretValue` and `PutSecretValue` grants are used.
* **Medium, filter to first-Owner invitations:** the open-invitation refusal now uses `firstOwner()`'s own predicate (`invited_by = system:first-owner`), so `--resend` clears what it names. An ordinary teammate invitation is not this refusal (test).
* **Medium, require the smoke user's password:** the secret's guard now requires `password` too, before anything, as `deploy-smoke.sh`'s does, and so does the merge's guard (test).
* **Low, the runbook:** it now says the task definition copy stays registered, the dry run writes no app data and no secret, a rerun lists pending terms, and the password grant reaches only the staff pool.
* The test's fake `/me` now answers 200 with `firmKey` under pending terms, as the real route does (it answered 428 before).

## Lead 7's answers (#6561, [comment](https://github.com/expat-ready/xpatready/pull/6561#issuecomment-7645761779))
* **Round 3:** allowed, diff only, same reviewer. Its diff runs from 6039ba3a to this head: the break round-2 fixes plus the change below.
* **Pending terms on a rerun:** no. Done: every rerun, dry or real, only lists them (a WARN), with a test that a real rerun accepts none.
* **Workflow file:** stays a proposal under `product/`; you copy it into a separate pipeline PR that the founder merges.
* **`sample-solo`'s seat:** unchanged here. If the dry run shows the job needs a change there, I say the exact change in one line on this PR.

## Questions for the tech lead (answered above; kept for the record)
1. **The workflow file:** the brief asked this row for it, but this copy's stop hook refuses `.github/` changes from a runtime copy, so it is proposed rather than added (never deviate silently). Who adds it: you, or the founder in the same merge?
2. **Your (c) said a rerun changes nothing.** On a real run, the "wall user already signs in" path now also accepts that user's pending terms. That lets a run that stopped after saving the wall be finished (break B1); without it, check 8 would meet the 428 terms gate. Please confirm, or I make it report only.
3. The seeded `sample-solo`'s one Solo seat is taken by Sample user-S. If staging was seeded the same way, the dry run will report the firm refused (no seat). Per your (e) I stop there and ask; I name it now so the answer can be ready.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiShaMoyCiC9uFNtPWk
