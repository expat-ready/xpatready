# Review: STAGING-RESET-PROVINCIAL (R1.1), PR #7521, round 1

Reviewed: `claude/stoic-meitner-qnc8bf` at `40060ad56b0cdecd4dfc7fb81efe2f828b586e3f` (`git diff origin/main...40060ad56b`), per root `REVIEW.md`.
Reviewer: Opus 5.5, a fresh context (not the builder). Not a screen: tools only, so the screen-review walk and the
journey test do not apply (no UI changed; **journey score: n/a**, nothing to walk until staging has the streams).
Risky PR (REVIEW.md §5: it touches sign-in and session handling for staging staff): every Important must be fixed or
resolved with a one-line reason before Approve.

**1 Important, 1 Nit, 0 Pre-existing**

Fix PR: the change fixes the **root cause** (the reset's loopback calls named simulated people in `x-actor`; they now carry
real content staff sessions in `x-system-session`), not the symptom. The refusal is not opened on staging (check 6).

## What I checked against the app (all hold)
* **Studio door accepts the tokens.** `api/src/features/studio-staff-door.ts:46-63`: `x-system-session` → `SystemIdentity.authenticate`
  (`platform/system-identity/service.ts:94-125`) → Cognito port (`PLATFORM_SYSTEM_IDENTITY=cognito`, the own-staff pool and client, which the job
  checks it reads from the task definition, `staging-reset-task.sh:120-123`). The second step is done (`SOFTWARE_TOKEN_MFA`), the domain
  `expatready.example.com` is approved on staging by STAGING-SAMPLE-DOMAIN (`tools/staging-content-staff.ts:15-23`).
* **Duties match the loader.** Migration `…ij4_content_roles`: author [author, review], reviewer [review, sme], approver [review, approve], exactly
  the local personas user-A, user-C, user-B (`core.ts:49-51`) that `tools/provincial-streams-load.ts:39` maps. Three distinct staff ids
  (`ourstaff:<id>`) keep the second-person rules (proposer ≠ library approver, author ≠ sign-off ≠ release approver) as locally.
  The loader's actor-less read (`provincial-streams-load.ts:69`) takes the author's session (`staging-reset.ts` `callHeaders`, `actor ?? "user-A"`), which has `review`.
* **PF-116 (staff session time-out policy).** `system-identity/session-policy.ts:64-80`: a Cognito session gets a row keyed by `cognito:<staff>:<authTime>`;
  idle 60 min, maximum 720 min; every stream call resets the idle clock. The job's 35-minute wait sits inside both and inside the
  Cognito access token's default 60 minutes.
* **Ending sessions works.** `service.ts:118`: a token whose `auth_time` is at or before `sessionsEndedAt` is refused `SESSION_REVOKED`; the next
  reset signs in afresh, after it, so reruns work. `endContentSessions` touches only the three Sample emails (check 5).
* **Secrets in the job.** Passwords and TOTP keys reach `jq` through the environment and `openssl` through stdin; `sign_in` is a shell function
  (no exec, no argv); tokens go to files under `umask 077`, are masked, and never echoed; `task.json` (which holds the overrides) is never printed;
  the reset deletes `STAGING_RESET_CONTENT_SESSIONS` from its own environment before spawning the loopback server. The overrides stay far under
  ECS's 8,192-character override limit (three access tokens ~1.1 k each).
* **IAM.** `deploy/cdk/lib/deploy-access.ts:129-130`: ContentStaffPool (AdminInitiateAuth, AdminRespondToAuthChallenge on the staging own-staff pool)
  and ContentStaffSecret are already on `xr-github-deploy-staging`, the role staging-reset assumes.
* **Checks run.** `tests/check_staging_reset_actor.ts` on this head: 27 passed, exit 0. With origin/main's `tools/staging-reset.ts` put back
  (a scratch worktree): 0 passed, 2 failed, exit 1, as the PR says. `tests/check_staging_reset_refusals.ts`: 31 passed, exit 0.

## Findings

### 1. Important: every run is refused, because the sign-in loop overwrites the task role name (bug class: variable shadowing; test proves nothing about the job)
`tools/staging-reset-task.sh:129` sets `role=${p%%=*}` inside the people loop at top level. That overwrites `role`, the task role name read at
`:115` (`xr-staging-AppTaskTaskRole…`). After the loop `role` is `approver`, so `:139` logs "role approver" and `:142` builds
`--expect-role approver`. Inside the task, `tools/staging-reset.ts:58` compares it with the task's real role and returns
`Refused (role) … Nothing was written.` (exit 2). That happens on **both** dispatches (dry run ticked and unticked), so the founder's two runs fail
and staging still has no provincial streams. Reproduced:
```
role=xr-staging-AppTaskTaskRole-ABC; PEOPLE="author=a@x reviewer=r@x approver=p@x"
for p in $PEOPLE; do role=${p%%=*}; email=${p#*=}; done; echo "$role"   # → approver
```
`check_staging_reset_actor.ts` check 7 only greps the script's text, so it passes. No check runs the job's argument building.
**Fix:** give the loop its own name (for example `who=${p%%=*}`, also at `:135` `--arg k "$who"`). Write the failing test first: for example,
check 7 runs `staging-reset-task.sh` with stub `aws` and `jq` on `PATH` (or extracts and runs the steps that build the overrides) and checks that `overrides.json`'s
command carries `--expect-role` equal to the task definition's role. At the least, check that `role=` is assigned only once in the script.

### 2. Nit: `code_of` waits for a fresh 30-second step across different people
`tools/staging-reset-task.sh` (`code_of`, copied from `staging-content-staff.sh`): Cognito takes each code once **per user**, but the shared
`last.step` makes the second and third people wait for a new step, so a run is ~30–90 s slower. Harmless; it is left this way because check 7
requires the helper to match the content-staff job's own copy word for word.

## Token-in-overrides trade-off (the PR's reviewer point)
Accepted for this row. Reason: Sample, content-role-only staff on staging; the app refuses the tokens once `sessionsEndedAt` is set; Cognito
lapses them within 60 minutes. Two limits the PR body should state:
(a) `sessionsEndedAt` refuses the tokens **in the app only**. A Cognito access token also carries the `aws.cognito.signin.user.admin` scope, so until
it lapses anyone who reads the task description or CloudTrail can call Cognito's self-service APIs as that Sample person (for example
AssociateSoftwareToken / VerifySoftwareToken, which replace their authenticator).
(b) If the task is killed (the job's 35-minute limit, an out-of-memory stop) the `finally` never runs, so the sessions are not ended.

## Questions for the tech lead (left-out work, P-582)
* **STAGING-GOLDEN-CASE is not built** (the brief's step 2 and part of its Done when). The PR sets out why: client-side portal steps (app code),
  firm staff sessions, Visitor visa not on staging, DEMO-OFF. It asks for a split row. The Lead should add that row; tours 3 and 4 stay empty on
  staging after this PR.
* Optional hardening for limit (a)/(b): the job calls `aws cognito-idp admin-user-global-sign-out` for the three people after the task stops
  (it revokes the access tokens at Cognito too). It needs a new `AdminUserGlobalSignOut` action in ContentStaffPool, which is a CDK change and
  outside this row's touches, so it would be its own row.

Reviewer: Changes 40060ad56b0cdecd4dfc7fb81efe2f828b586e3f

---

# Round 2 (diff only): `git diff 40060ad56b..773b182b43`

**0 Important, 0 Nit, 0 Pre-existing**. I read only the diff since round 1: `tools/staging-reset-task.sh`, `tests/check_staging_reset_actor.ts` and the PR body.

## Round-1 findings
* **1 (Important, `--expect-role` overwritten): fixed.** `tools/staging-reset-task.sh:131` now uses `who=${p%%=*}`, and `:137` uses `--arg k "$who"`. `role` is now
  assigned only at `:117`, from the task definition.
  **Check 8 proves it.** I put the old `role=${p%%=*}` and `--arg k "$role"` back in a scratch worktree and ran the check: 30 passed, 2 failed. Both check-8 lines
  fail with `cmd … "--expect-role","approver"` (dry and real). On the real head the check gives 32 passed, 0 failed, exit 0, in 2.1 s.
* **2 (Nit, `code_of` wait): fixed.** Each key keeps its own last step, in a file named by the first 16 hex characters of its sha256. The key reaches `openssl`
  on stdin, never argv, and the file sits in the `umask 077` temp folder, which is removed on exit. Check 7 now compares only `hexbin`, `b32hex`,
  `hmac_sha1` and `totp` with the content-staff job's copies. `code_of` differs from that job's copy on purpose.
* **Trade-off limits (a) and (b):** now stated in the PR body's "Reviewer point". Cognito global sign-out is listed as its own optional row. Resolved.

## Does the stub `aws` mirror the shapes the script parses?
Yes. The stub ignores `--query`, so it returns what the real CLI prints **after** the script's own `--query`/`--output`:
* `sts get-caller-identity --query Account --output text` prints the bare 12-digit account. Real: the same.
* `cloudformation list-stack-resources --output text --query …[ResourceType,LogicalResourceId,PhysicalResourceId]` prints tab-separated rows, one per
  resource. Real `--output text` of a list of 3-item lists prints the same. The logical ids match the script's awk patterns (`AppTask[0-9A-F]{8}`,
  `AppPoolownstaff[0-9A-F]{8}`).
* `cloudformation describe-stacks --output text` prints the bare output value. `ecs describe-task-definition --query taskDefinition` (JSON by default)
  prints the task-definition object with `family`, `taskRoleArn` and `containerDefinitions[].environment[]`, which is the real shape.
* `secretsmanager get-secret-value --query SecretString --output text` prints the raw secret JSON. Real: the same.
* `cognito-idp admin-initiate-auth` / `admin-respond-to-auth-challenge` print `{ChallengeName, Session}` / `{AuthenticationResult: {AccessToken}}`, as the real
  API does. The stub reads the person from the `--cli-input-json file://` request it is given, so a mix-up of people would show.
* `ecs run-task --query 'tasks[0].taskArn' --output text`: the stub records the overrides file and prints `None`. Real `--output text` prints `None` for
  a null, so the job stops there with exit 3 after the overrides are built. The check reads the overrides and does not depend on the exit code.

The stub does not check the TOTP code (`tests/check_staging_content_staff_job.ts` covers the helpers against the app's `totp()`). It also does not check
the `--query` strings the script sends. Neither weakens what check 8 claims, which is the task's command and its environment, dry and real.

No new finding in the diff. Round 1's Important is fixed with a test that fails without the fix. On this risky PR every Important is now fixed, so
it can be approved.

Reviewer: Approve 773b182b4303c73d321a65b62e9111db91f024de
