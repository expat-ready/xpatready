# Break report: STAGING-SYSTEM-POOL (PR #7186, commit d4e21fe), permissions and infrastructure

Scope: the PR's diff only. Nothing ran against AWS; all runs were in a detached worktree of d4e21fe, on postgres
127.0.0.1:54329 (throwaway databases, dropped). PR's own checks pass: job harness 35/35, CDK 67/67.
- Attack drivers (outside the repo): `/tmp/claude-0/s/705190884499/scratchpad/atk/zz_attack.ts` (`intask` | `job`; PR's
  fake aws plus a jq wrapper that logs jq's arguments) and `/tmp/claude-0/s/705190884499/scratchpad/atk/template-attack.ts`
  (runs every exported `*Findings` on a modified copy of the synthesised xr-staging / xr-production template).

## Findings

**M1 (Major): the job adopts an existing content-staff row that holds other roles, including platform-owner.**
- Did (T1): inserted an ACTIVE `content.author.sample@…` row with an open `platform-owner` grant and no
  `identity_subject`, then ran `linkContentStaff` for real.
- Expected: refused (not "the three content roles"), or at least the extra role reported.
- Actual: exit 0, "link … and grant … platform-content-author: done". Row now
  `content.author…:<sub>:ACTIVE:platform-content-author+platform-owner`.
- Its password and TOTP key are in xr/staging/CONTENT_STAFF, readable by the staging deploy role (any main workflow).
- Step 4 (sh:111, `index($r) != null`) only asks that the content role is present, so it reports PASS. Nothing mentions
  the owner role.
- Precondition: someone first granted that Sample email another role on staging.
- Where: staging-content-staff.ts:74,81 (open grants are already read, but used only for `addGrant`).

**m1 (Minor): refusals that still write; the in-task refusal comes after every Cognito and secret write.**
- Did (J1): DEACTIVATED reviewer row, then a real job run.
- Actual: AdminCreateUser, AdminSetUserPassword and TOTP enrolment for all three, all three written into the secret;
  only then the task refused ("not active"). Exit 1: "No row was written; the secret keeps the people made".
- The PR's own case "4 fail: the task refuses when its own pool is not the stack's" shows the same order.
- Effect: a live pool credential for a person the platform deactivated. It has no linked row, so the guard refuses it.
- yml header line 7 says "refuses a person … not active, writing nothing": true for rows only. No dry task runs before
  sh:204-238.

**m2 (Minor): passwords, TOTP keys, codes and subs go on process command lines.**
- Did (J2): logged every jq call's arguments during a real run.
- Found on jq argv: passwords (sh:96, 214, 217, 234), TOTP keys (sh:234), 6-digit codes (sh:102, 227), subs (sh:252).
- Subs are also in the RunTask container `command` override (sh:252-256): visible in ECS DescribeTasks and in
  CloudTrail's RunTask request, for the life of the trail.
- yml:73 passes the OIDC token as `--web-identity-token "$tok"` (same as deploy.yml:113).
- The header's claim (sh:22-24) covers the AWS CLI only; check_…job.ts:203 ignores jq. Runner exposure is low
  (single-use VM); the CloudTrail copy of the subs is durable.

**m3 (Minor): no audit line, and a check-then-write race.**
- Audit: rows, `identity_subject` links and role grants (ts:88-96) get no `plat_system_audit` line. Console staff changes
  are audited (system-identity/staff.ts:86), and so is the staging reset (staging-reset.ts:17).
- Race (T3): reads (ts:74-82) are outside the transaction. A proxy deactivated the reviewer between read and
  transaction; the run still linked the DEACTIVATED row, added an open content-reviewer grant, reported "done", exit 0.

**m4 (Minor): `systemIdentityFindings` checks only the service's task definition.**
- Did (S4): in xr-production, put the three settings exactly as built (`cognito`, Ref to the own-staff pool, Ref to its
  App client) on the migration task definition.
- Actual: no `*Findings` output changed. The hash freeze misses it too: edge.test.ts:250 strips these as-built values from
  every task definition, not only the service's.
- Docstring overclaims "Elsewhere none of PLATFORM_SYSTEM_* is set" (service-checks.ts:575-588). Small effect today
  (the migration task only runs `prisma migrate deploy`); S12 (staging, firm pool value) is caught only by the hash.

**m5 (Minor): a partial run can lose a working authenticator key.**
- The key is saved only after AdminRespondToAuthChallenge(MFA_SETUP) succeeds (sh:228-235). If Verify succeeded and the
  respond or the save fails, the key is discarded (sh:232, 235).
- Real Cognito probably registers the TOTP at Verify, so the rerun refuses (sh:187): manual reset. The fake marks MFA
  only at respond (fake-aws-content-staff.mjs:85), so the harness cannot show it. Unconfirmed against Cognito.

**m6 (Minor): incomplete busy check.** yml:56 checks deploy, reset and walk only;
staging-wall-user.yml and load-sec3.yml also use the staging role. It is a one-time look: a deploy or reset can start
during the ~15-minute task wait. A reset mid-run wipes the rows; a rerun puts them back.

**m7 (Minor): ContentStaffPool covers every user in staging's own-staff pool.**
- deploy-access.ts:129: AdminSetUserPassword, AdminCreateUser and AdminInitiateAuth on any user of that pool. IAM cannot
  narrow Cognito actions to a username.
- Any main workflow with the role can reset any own-staff person's password, and take over anyone whose two-step is not
  set up yet (AssociateSoftwareToken and VerifySoftwareToken need no IAM).
- Adds little (ResetRun already runs any command with the database; StackUpdate plus PassRole can rewrite the stack
  and its tags), but should be stated in the PR as an accepted risk.

## What held
- **Pool grant reach.** No firm staff pool, clients pool or production. Needs xr:stage=staging and xr:pool=own-staff;
  mistagged templates (S1-S3, S8) slip past every `*Findings`, but estate.test.ts:200 fails on any source change that
  mistags a pool. No cognito-idp:TagResource (retag only via the existing StackUpdate). Fail closed if Cognito ignores
  the condition. Production holds none of these grants.
- **Secret wildcard.** `CONTENT_STAFF-??????` matches only that name plus AWS's suffix; no Create/DeleteSecret.
- **Template check catches:** firm pool, firm client, pool id typed as text, stand-in and its key, missing or doubled
  setting, MFA OPTIONAL, own-staff client with a secret (S11), password flow on it (S5), swapped pool names (S7), id as a
  Secrets entry (S9), production setting only the pool id (S10), PLATFORM_ENVIRONMENT=production on staging (S6).
  Adding production to SYSTEM_IDENTITY_STAGES fails service.test.
- **Roles and people.** Roles come only from CONTENT_STAFF. The secret's keys must be the three emails (sh:150).
  `--staff` refuses other emails, normalises case and spaces, and ignores a second `--staff` (the first is validated).
  `-dry-run` and `--dry-run=false` are refused; one sub given twice is refused.
- **Sub linking.** No link to another's sub (`taken` check, unique `identity_subject`); status never written.
- **In-task guard.** Environment test, cognito and pool = `--expect-pool` come from the process's own settings. The job
  reads the pool from the stack and checks the task definition before any write.
- **Printed output.** No password, key, session, token or sub printed (PR's check plus mine); bearer tokens go through
  `curl -H @file`.
- **Reruns.** Two runs at once (T2): unique email fails one, no partial rows. A complete rerun changes nothing; an
  unknown-authenticator user is refused first; put_checked avoids lost writes. mawk 1.3.4 accepts `{8}`; real ids match.

## Verdict
- No Blocker. Fix M1 before merge: refuse a row holding any open grant other than its content role, and have step 4
  require exactly that role.
- Fix the Minors or state them in the PR: m1 (dry task before Cognito writes), m2 (jq values through files or the
  environment), m3 (audit line; re-read inside the transaction), m4 (check every task definition).
- The infra grants are as narrow as IAM allows. Cognito accepting aws:ResourceTag on all five actions is still
  unconfirmed; if not, the job fails closed.
