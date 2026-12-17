# SA7-AUTH-STG1 deploy grant: fresh exact-head review (round 1)

Branch `claude/runtime-ownstaff-grant`, head **414797f2ff50390d75cc12df714c1a50d935ac9a**, against `origin/main` 513db05b79
(`git diff 513db05b79..414797f2ff`: 7 files, one commit). Root `REVIEW.md` applies. This is a risky PR (§5: permissions, an IAM grant on a sign-in
pool). It changes deploy files only, so the founder merges it. The brief is the tech lead's ruling 3 on #7282 (Lead 4, 15 Dec).

**0 Important, 2 Nit, 0 Pre-existing**

## What I checked, with evidence

1. **The suite.** `cd deploy/cdk && npm test` at the head: **300 tests, 300 pass, 0 fail** (38 s).
2. **Production is byte-for-byte unchanged.** I ran an offline synth (no AWS call, `buildApp()` only, in a scratch copy of each tree). It covered
   both modes: with a domain, and F3 no-domain with a sender and a certificate. I compared every stack's template between 513db05b79 and 414797f2ff:
   * `xr-production`, `xr-production-copy` and `xr-staging-copy` are identical in both modes. So are the no-domain copies of `xr-production` and `xr-production-copy`.
   * `xr-staging` (both modes) gains exactly one statement in `AppTaskTaskRoleDefaultPolicy7B7ECC25`, whose only role is `AppTaskTaskRole1DF2509A`.
     That is the service task's role: the migration task runs as `AppMigrateTaskRole85236FBC`, which is untouched. The statement is
     `{Action: [cognito-idp:AdminInitiateAuth, cognito-idp:AdminRespondToAuthChallenge], Effect: Allow, Resource: {Fn::GetAtt: [AppPoolownstaff0D412439, Arn]}}`,
     and that pool is the one named `xr-staging-own-staff`.
3. **The grant matches the brief.** `lib/service.ts:356` adds it only where `SYSTEM_IDENTITY_STAGES` names the stage (`["staging"]`, pinned by
   `test/sign-in-task.test.ts:120`). It grants exactly `SYSTEM_SIGN_IN_ACTIONS` (`lib/service.ts:117`) on `pools["own-staff"].userPoolArn` alone,
   as a statement of its own. The "never own-staff" comment (`lib/service.ts:351-354`) now names the exception and its reason (the door answers 503 without it).
4. **The two actions are all the door needs from IAM.** I read `cognito-door.ts` and `cognito-sign-in.ts` at
   `origin/claude/runtime-staffdoor` ebadece9cd. The door's `Port` type exposes only `password()` and `code()`; it never calls `refresh()`, and
   it imports nothing from `provider.ts`. The adapter's calls on that path are:
   * `AdminInitiateAuth` (ADMIN_USER_PASSWORD_AUTH): needs IAM, and is granted;
   * `AdminRespondToAuthChallenge` (SOFTWARE_TOKEN_MFA, MFA_SETUP): needs IAM, and is granted;
   * `AssociateSoftwareToken` and `VerifySoftwareToken`: authorised by the Session, not by IAM;
   * `SetUserMFAPreference`: authorised by the access token, not by IAM (it runs after a set-up, `cognito-sign-in.ts:165`).

   The guard's `CognitoIdentity.verify` uses `aws-jwt-verify`, which needs the pool's public key set and no IAM. `system-identity/admin.ts`
   (`CognitoStaffFactors`) makes no Cognito call (R1.5, held). So the door makes no call to `AdminGetUser`, `AdminSetUserMFAPreference`,
   `AdminCreateUser`, `AdminUserGlobalSignOut` or any other admin action on our staff's pool.
5. **`signInTaskFindings` cannot be fooled.** I planted each case below on a copy of the real templates. Each was run through
   `signInTaskFindings`, `bypassFindings`, `poolFindings` and `systemIdentityFindings`, counting only findings the real stack does not already have:
   * **Caught on staging:**
     * a `Sid`;
     * `NotResource` added;
     * the `NotAction` form;
     * `cognito-idp:Admin*`;
     * the Resource as a one-item list;
     * a second statement (`AdminGetUser` on the own-staff pool);
     * the same grant in an inline policy as well, which makes two ("found 2");
     * a managed policy on the task role;
     * a second pool with the same name `xr-staging-own-staff` and the grant moved to it (`poolFindings`: "not the three separate", "0 app clients");
     * a pool named `xr-staging-own-staff2` holding the grant;
     * the exact grant on a new role that backup.amazonaws.com may assume (`bypassFindings`: "not on the allow list").
   * **Caught on production:**
     * the exact grant on the service task role;
     * the same on the migration task role ("only the service's task role may call Cognito");
     * the same on the execution role, and on a new Lambda role (`bypassFindings`).
   * **Accepted, correctly:** the same grant moved, not copied, into an inline policy on the service task role. That is the same permission,
     read as the existing PF-4bs inline rule reads it.

   The comparison is exact JSON over every statement key, so any extra key (`Condition`, `Sid`, `NotAction`, `NotResource`) fails. On a stage
   not in `stages` the own-staff grant is never accepted (`wantOwn` is null).
6. **The PF-8cf hash filter (`test/edge.test.ts:251-258`) takes out only the exact statement.** It matches with `JSON.stringify(st) !== ownGrant`,
   where `ownGrant` is the full statement in CDK's key order. So any other action, key, order, pool or shape stays in the hash. The filter is not
   limited to staging or to the task role. But every place the exact statement could hide (production, another task role, the execution role, a
   non-ECS role) is refused by `signInTaskFindings` or `bypassFindings`, as item 5 shows. A copy on the task role is refused as "found 2". The
   STAGING-SYSTEM-POOL filter above it is built the same way. No finding.
7. **Mutations.** I re-ran two of the PR body's five mutations in a scratch copy:
   * M1, the grant on every stage: `sign-in-task.test.ts` fails "PF-4bs pass (xr-production, with a domain)", "(xr-production, no domain)" and "SA7-AUTH-STG1".
   * M3, the "exactly once" rule weakened to "at most once": "SA7-AUTH-STG1 fail" fails.

   Both match the body.
8. **House rules.**
   * Every file in the diff belongs to the row (judgement rule 12).
   * No personal names, no secrets.
   * No new technology: the same `iam.PolicyStatement` and `addToPrincipalPolicy` calls as the line above it.
   * No immigration value.
   * No AWS call or account was made (rule 80).

## Findings

**N1. Nit: a stale header comment** (bug class: stale comment).
* Where: `deploy/cdk/test/sign-in-task.test.ts:2`.
* Problem: the file's header still says the task role may call the eight actions "on the staff pool's ARN only, and nothing else in the stack
  may call Cognito". On staging that is no longer true.
* Fix: add "(and on staging alone, `SYSTEM_SIGN_IN_ACTIONS` on the own-staff pool: SA7-AUTH-STG1)", as `lib/checks.ts:511` already says.

**N2. Nit: the PR body's door claim and template diff are slightly short** (bug class: incomplete claim).
* Where: `product/qa/reviews/claude-runtime-ownstaff-grant.pr-body.md:10` and `:22`.
* Problem 1, line 10: it says these two actions are "the only ones that door calls". The door also calls `AssociateSoftwareToken`,
  `VerifySoftwareToken` and, after a set-up, `SetUserMFAPreference`. The body names only the first two as needing no IAM.
* Problem 2, line 22: the template comparison covers only `buildApp()` with a domain. The no-domain (F3) `xr-staging` gains the same statement,
  and production is unchanged there too (item 2).
* Fix: say "the only ones it calls that need IAM", add `SetUserMFAPreference` (access-token authorised) to the no-IAM list, and add one line for the no-domain mode.

## Questions (left-out work, named for the Lead, REVIEW.md §1)
* **The real `cdk diff`.** The body gives an offline synth comparison instead, because a lane has no AWS credentials and the README forbids
  `cdk synth`. The founder's `cdk diff` before the deploy should show only this statement on `xr-staging` (as the body says). That run is the founder's step, not this PR's.
* **A live check after the deploy.** Only a sign-in through #7282's door on staging proves the grant there, which needs #7282 merged and deployed.
  It belongs on the staging proof list.
* **No journey test.** This PR is deploy only and changes no screen. The journey for the door belongs to #7282's review
  (`journey-test-reviewer-2026-12-15.md` on that branch).

Reviewer: Approve 414797f2ff50390d75cc12df714c1a50d935ac9a

## Round 2

Diff only (REVIEW.md §6, P-277): `git diff 414797f2ff50390d75cc12df714c1a50d935ac9a..760cdc343e11713c65f3b0207dad743587b12095`. That is 6 files: `lib/service-checks.ts`,
`test/edge.test.ts`, `test/sign-in-task.test.ts`, the PR body, and the round-1 review and break report. Nothing outside that diff is raised.
Still a risky PR (permissions).

**1 Important, 1 Nit, 0 Pre-existing**

### What I checked, with evidence

1. **The suite.** `cd deploy/cdk && npm test` at 760cdc343e: **301 tests, 301 pass, 0 fail** (46 s). That matches the body's "Done when" (298 + 3).
2. **Break m1 is closed** (`lib/service-checks.ts:556-561`). The own-staff pool is now the pool that the service's `PLATFORM_SYSTEM_COGNITO_USER_POOL_ID`
   names, and it must be the only pool named `xr-<stage>-own-staff`. On a listed stage, anything else is a finding.
   * **Real templates pass.** I ran an offline probe (`buildApp()`, no AWS call). With a domain and with no domain (F3), `signInTaskFindings` returns `[]` for
     both `xr-staging` and `xr-production`.
   * **A missing setting on staging closes, not opens.** I removed `PLATFORM_SYSTEM_COGNITO_USER_POOL_ID` from staging's service container, in both modes. The check
     then gives two findings: "our own staff's pool on staging is not one pool … (setting: null)", and the grant itself "is not the sign-in grant".
     `wantOwn` is null, so the grant can no longer be matched.
   * **Production gains no finding and keeps its refusal.** Production is not in `stages`, so the new line is skipped there. `wantOwn` stays null, so an
     own-staff grant on production is still refused. The new control (`test/sign-in-task.test.ts:150-152`) plants the setting on production. The grant is
     still caught there, and passes only when production is added to the list.
   * **Mutations in a scratch copy** (one at a time, then reverted):
     * D: back to the first pool by name (the PR's M6);
     * E: the setting check dropped (`length === 1` only);
     * F: the "only one pool" check dropped (`includes(ownRef)`);
     * G: the new finding line disabled.

     Each one fails "SA7-AUTH-STG1 fail (break m1)" (`sign-in-task.test.ts:155`). The scratch copy also fails estate "PF-8a" on every run, mutated or not,
     because that test reads `.github/` by a repository-relative path. That is caused by the copy, not by this PR; it passes in the real tree.
   * The new test's three plants (a renamed clients pool moved ahead, an added pool moved ahead, the setting pointed at the clients pool) are realistic. The
     `front()` helper really does put the planted pool first in template order, so it tests the "first match" path that m1 named.
3. **Break m2: half closed.** `test/edge.test.ts:257-261` now takes the exact grant out only when the template's `-own-staff` pool is
   `xr-staging-own-staff`, and only once. As built, that is correct. Mutations in a scratch copy:
   * B: the "one copy" limit dropped → PF-8cf fails (the `twice` assertion, `:281-284`). Held.
   * C: both limits dropped (the PR's M7) → PF-8cf fails. Held.
   * **A: only the staging limit dropped (`let ownTaken = false`) → all 49 tests in `edge` and `sign-in-task` pass.** Not held: see I1.
4. **N1 is fixed.** `test/sign-in-task.test.ts:2-3` now names the staging-only exception.
5. **N2 is fixed.** Body line 10 now says "the only ones that door calls that need IAM" and lists `SetUserMFAPreference` (access token) with the no-IAM calls.
   Body line 41 records the no-domain comparison.
6. **No new hole.** The `lib/` change only narrows: an own-staff grant was accepted for a pool picked by name, and is now accepted only for the one pool that is
   both named and set. The test-side hash filter now takes out less than in round 1. No AWS call was made, and no file other than this one was written.

### Findings

**I1. Important: m2's production half is not held by its test** (bug class: a claim the tests do not prove; on this fix PR, the root cause is the test, not the filter).
* Where: `deploy/cdk/test/edge.test.ts:287`.
* Problem: the body (line 99) says the filter "acts only on staging's template", and that the fail test proves "the grant on production still moves the hash".
  But the production plant pushes the grant into **every** `AWS::IAM::Policy` in `xr-production`, and that template has more than one. The filter takes out
  one copy at most, so the hash moves whether or not the staging limit exists. Mutation A (the filter on every stage, one copy) passes all tests. In a live
  template, then, the filter could hide a single own-staff grant on production from the hash and nothing in `edge.test.ts` would notice. `signInTaskFindings`
  still refuses that grant on production (round 1 item 5, and `sign-in-task.test.ts:148-149`), so no grant is live; the gap is the test's claim.
* Fix (one line): push the grant into one policy only, the one that already holds `cognito-idp:`, as `sign-in-task.test.ts:148` does:
  `(Object.values(prod.Resources!).find((r) => r.Type === "AWS::IAM::Policy" && JSON.stringify(r).includes("cognito-idp:"))!.Properties!.PolicyDocument as { Statement: unknown[] }).Statement.push(...)`.
  I tried that change in a scratch copy: it passes as built, and mutation A then fails PF-8cf. Also add the mutation to the body's list ("M8, the staging limit
  alone dropped: `edge.test.ts` 1 fails").
  * Or resolve it with a one-line reason (REVIEW.md §5): "the production half is held by `signInTaskFindings`, not by the hash". Then the body must stop
    claiming that the edge test proves it.

**N1 (round 2). Nit: the body contradicts itself on the test count** (bug class: stale claim).
* Where: `product/qa/reviews/claude-runtime-ownstaff-grant.pr-body.md:78` (and the hand-over at `:3`).
* Problem: these say 300/300, while the updated `:50` says 301/301.
* Fix: say 301/301 in both places.

### Verdict
One Important is open after round 2. Under REVIEW.md §6 that is a Block, and the tech lead decides: either the one-line fix above, pushed and reviewed diff
only (round 3 needs the tech lead's `Lead allows round 3:` line), or the one-line reason. The `lib/` change (m1), N1 and N2 are accepted as they stand.

Reviewer: Block 760cdc343e11713c65f3b0207dad743587b12095
