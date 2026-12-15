# Review: STAGING-SYSTEM-POOL (PR #7186), round 1

Head reviewed: `d4e21feabf79e75e2bc6dddd297ac6f5f04fecc3` (branch `claude/runtime-system-pool`), full diff `origin/main...d4e21feabf`.
Risky PR (REVIEW.md §5: permissions and sign-in): each Important must be fixed or resolved with a one-line reason before Approve.

**1 Important, 3 Nit, 1 Pre-existing**

## Proof run by the reviewer
* `deploy/cdk npm test`: 296 tests, 295 pass, 1 fail: "AWS-WAF: every credential header ... is redacted" (`test/waf.test.ts`; `lib/waf.ts` and its test are untouched by this diff). This matches the PR body.
* `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_staging_content_staff_job.ts` (postgres :54329): **35/35 passed**.
* `cdk.out/xr-staging.template.json`: `AppTask786C7957` (family `xrstagingAppTask7031B6E4`) has `PLATFORM_SYSTEM_IDENTITY=cognito`, `PLATFORM_SYSTEM_COGNITO_USER_POOL_ID={Ref: AppPoolownstaff0D412439}` and `PLATFORM_SYSTEM_COGNITO_CLIENT_ID={Ref: AppPoolownstaffApp718240B9}`. The own-staff pool is tagged `xr:stage=staging`, `xr:pool=own-staff`, with `MfaConfiguration: ON` (TOTP only). Its App client allows `ALLOW_ADMIN_USER_PASSWORD_AUTH` (the flow the job uses). `xr-staging-copy` has no task definition. Production has no `PLATFORM_SYSTEM_*`.

## What holds
* **The template checks** (`service-checks.ts:575-602`). `systemIdentityFindings` requires the three settings exactly once on staging and as plain Refs to `xr-staging-own-staff` and its non-passkey App client. It requires two-step sign-in on that pool and refuses the stand-in and its key on every task definition. Production gets none. All 9 broken copies in `service.test.ts:567-585` are caught. The PR body's mutation (pool pointed at the firm pool) was confirmed to fail the test.
* **The deploy-role grants** (`deploy-access.ts:129-130`) are staging only and limited by both pool tags. There is no AdminDeleteUser and no wildcard. The secret is pinned to `xr/staging/CONTENT_STAFF-??????`. All 9 widening mutations are caught (`deploy-access.test.ts:149-157`). Whether Cognito honours `aws:ResourceTag` is still Unconfirmed (Question 4). The job's first Cognito call is a read, so a refusal stops it before any write.
* **The in-task tool** (`tools/staging-content-staff.ts`):
  * It refuses unless the task's own settings say `test`, `cognito` and `--expect-pool`. A flag alone is not enough.
  * Every refusal comes before any write, and all writes happen in one transaction.
  * A rerun is a no-op, and a lost link or an ended grant is put back.
  * Unique `email` and `identity_subject` mean a concurrent run fails rather than making duplicates (stale read A622: safe).
* **The guard path** is tested through the app's own `CognitoIdentity` and `SystemIdentity.authenticate`. The firm pool, another client, an unknown sub, an ID token and an unapproved domain are all refused.
* **Order and secrecy in the job**:
  * Writes are gated behind a proof that the job may write the secret (`staging-content-staff.sh:196-200`).
  * Each person is saved as soon as they are made.
  * The secret only gains people (`save`, `:135-144`) and never overwrites anyone, and a concurrent write is put back (`put_checked`).
  * The AWS CLI and curl get every value from files (the test at `check_...job.ts` "AWS CLI got no password...").
  * GitHub masks values before anything is printed. Nothing printed contains a password, key, session, token or sub (tested).
* **Running the job again**: once all three sign in and `/api/system/me` returns 200, a rerun writes nothing and starts no task (tested, r2). After a staging reset wipes the rows, a rerun links them again (step 3 runs because `ready<3`).
* **The founder's steps 1-4** are exact and in a workable order: secret, then grants, then stack diff and deploy (after `deploy.yml` has deployed the merge's image), then the workflow. The job refuses to start before the stack is deployed (tested, r4).

## Findings

**1. Important. Secret values passed on process command lines (bug class: secret on argv). Fix the root cause in the job.**
`tools/staging-content-staff.sh` passes secret values to `jq` as `--arg`:
* the password at `:96`, `:214` and `:217`
* the temporary password at `:208`
* the authenticator code at `:102` and `:227`
* the authenticator key and password at `:234`

On the runner, any process can read another process's argv (`/proc/<pid>/cmdline`, `ps`). That breaks the brief's "nothing on command lines". The header comment (`:22-24`) and the test only promise this for the AWS CLI. The test (`check_staging_content_staff_job.ts`, "the AWS CLI got no password, session or code on its command line") records only the fake `aws`'s argv, so it cannot see this. The pattern this job copies, `tools/staging-wall-user.sh:183-199`, keeps the same values off argv by piping them through stdin and files.

Fix: pass each value through the environment or a file, never argv. For example `W="$password" jq -nc '... $ENV.W'`, or `printf '%s' "$password" >"$TMP/w"` followed by `jq --rawfile w "$TMP/w"`. Then add a test: a `jq` shim placed first on `PATH` that records its argv (as the fake `aws` does), with an assertion that no recorded argv contains a value from the secret or `issued`.

**2. Nit. Misplaced doc comment (bug class: comment drift), `deploy/cdk/lib/service.ts:117-119`.**
`SYSTEM_IDENTITY_STAGES` and `SYSTEM_IDENTITY_SETTING` were inserted between the long PF-4br doc comment and `STAFF_REFRESH_DAYS`. That comment now attaches to the wrong constant. Fix: move the two constants above the PF-4br comment.

**3. Nit. Partly-finished runs: the finishing path is untested, and reruns write needlessly (bug class: test gap, extra write).**
* Untested path: `staging-content-staff.sh:188`, and the "a rerun finishes it" messages at `:218`, `:222`, `:229`, plus the workflow header's "a run that stopped is finished on the next" (`.yml.proposed:15`). No test case starts from a pool user with a password but no authenticator. The fake supports that state (`users[e].mfa=false`), so one case would cover it.
* Extra write: a real rerun while the domain is unapproved, or after a reset, has `todo` empty. It still writes the same secret back as a new version (`:196-200`) and starts a task. Step 6's "A rerun changes nothing" is true only once all three pass `/api/system/me`. Fix: skip the write-check when `todo` is empty, and word step 6 accordingly.

**4. Nit. Founder step 5 cannot be done as written (bug class: founder step not actionable), PR body "The founder's steps" 5-6.**
The PR's own Question 1 says nobody on staging can add `expatready.example.com` yet. So step 5 is not something the founder can run, and step 6's real run ends in exit 1 by design. Fix: say plainly that step 6 runs only the dry run and the first real run. The red result at the `/api/system/me` check is expected until Question 1 is decided. After that, rerun for the green proof.

**P1. Pre-existing. Credential header not redacted (bug class: credential header unredacted).**
`deploy/cdk/test/waf.test.ts`: "every credential header ... is redacted" fails because `x-system-session` is not redacted. This also fails on `main` and is not caused by this diff (PR Question 5). It needs its own row.

## Questions (left-out work, P-582)
* `deploy/RUNBOOK-deploy.md` §2 has a paragraph for every other staging job (wall user, reset), but this job has none. Should a row add it, or should it come with the workflow merge?
* Question 1 (the approved Sample domain) blocks the green end of the job. The recommended follow-up, option (a), needs a row from the tech lead.

## Journey test (reviewer role; no screen: an operator journey)
This row has no screen, so the journey is the founder dispatching the job: dry run, then the real run, then a rerun. I walked it against the Cognito double and a stand-in `/api/system/me`, using the run from the job's own test (`check_staging_content_staff_job.ts` part 4).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | ½ | The three people are made, but the run ends FAIL (`EMAIL_DOMAIN_NOT_APPROVED`) until Question 1 is decided |
| Next step obvious | 1 | Each FAIL names its cause and who decides (`:177`, `:187`, `:294`) |
| Plain words | 1 | PASS/INFO/FAIL lines in plain language |
| Feedback and state | 1 | Dry run says what a real run would do (`:279`) |
| Correct data | 1 | Rows linked by sub with one content role each, and the secret holds exactly the three (tested) |
| Error recovery | ½ | Resume path untested (#3). A lost key needs the tech lead (`:232`, `:235`) |
| Speed | 1 | Waits are only the 30-second authenticator steps. Timeout is 30 min |
| Trust and sources | 1 | Sample marked. Unconfirmed IAM point stated (Question 4) |
| Accessibility and screen sizes, visual quality | N/A | No screen |

**Score: 7 of the 8 that apply, 8.8/10 scaled. Pass (8 or more, no 0).** I could not test real AWS (Cognito tag conditions, the real MFA_SETUP sequence) or the GitHub runner. Those stay with the founder's dry run and real run.

**Verdict: Changes.** Fix #1 (or resolve it with a one-line reason, §5), then ask for round 2 on the diff since `d4e21feabf`.

Reviewer: Changes d4e21feabf79e75e2bc6dddd297ac6f5f04fecc3
