Title: deploy: SA7-AUTH-STG1 grant — staging's task role may call AdminInitiateAuth and AdminRespondToAuthChallenge on the own-staff pool only (founder merges)

Hand-over: (15 Dec) done: the grant, its check, its tests (deploy `npm test` 301/301), five mutations caught (eight by round 2, M1–M8), and the template diff below. Next step: a fresh exact-head reviewer plus the breaker (permissions path), then the Lead read and the founder's merge (deploy files). Head: the commit that adds this file (named in a PR comment once the opener has made the PR).

Deploy files: **the founder merges** (`deploy/cdk/`). Permissions path (an IAM grant on our own staff's pool): Lead read before ready. No migration, no app code, no changed shared contract.

## Explainer
What changed: on **staging only**, the service's task role may now call exactly two Cognito actions on **our own staff's pool** (`xr-staging-own-staff`): `cognito-idp:AdminInitiateAuth` and `cognito-idp:AdminRespondToAuthChallenge`. They are in one statement of their own, on that one pool's ARN. Production gets nothing new: its template is byte-for-byte the same.

Why: the tech lead's ruling 3 on https://github.com/expat-ready/xpatready/pull/7282 (Lead 4, 15 Dec): "staging task role only, AdminInitiateAuth and AdminRespondToAuthChallenge on the one own-staff pool ARN, update the "never own-staff" comment with the reason, put cdk diff in the PR, breaker on it." Without this grant, the console sign-in door from #7282 (`api/src/platform/system-identity/cognito-door.ts`, through `identity/session/cognito-sign-in.ts`) is refused by AWS on its first call, and it answers 503 on staging. These two actions are the only ones that door calls that need IAM: the password step and the code step. Its other Cognito calls on that path (`AssociateSoftwareToken`, `VerifySoftwareToken` for setting up the authenticator app, and `SetUserMFAPreference` with the person's own access token) need no IAM permission (AWS: "you can't use IAM credentials to authorize requests"), as `SIGN_IN_ACTIONS`' own comment already says.

How it is held:
* `lib/service.ts`: `SYSTEM_SIGN_IN_ACTIONS` (the two actions). The grant is added only where `SYSTEM_IDENTITY_STAGES` names the stage, which today means `["staging"]`, the same list that already gives staging our staff's `PLATFORM_SYSTEM_*` settings. The old comment "PF-4bs: the staff pool only (never own-staff or clients)" now names this one exception and its reason.
* `lib/service-checks.ts` `signInTaskFindings(t, stage, stages = SYSTEM_IDENTITY_STAGES)`: on a stage in the list, the one other Cognito statement it accepts is exactly `{Action: those two, Effect: Allow, Resource: GetAtt <the pool the service's PLATFORM_SYSTEM_COGNITO_USER_POOL_ID names, the only pool named xr-<stage>-own-staff>.Arn}`, and it must be there once. Anything else is still "not the sign-in grant": a third action, a wildcard, another pool, every resource, a condition, a deny, a second copy, or the same grant on production.
* `lib/checks.ts` `ECS_TASK_ACTIONS` is unchanged: both actions are already among the eight.
* `test/edge.test.ts` PF-8cf "nothing else moves": the hash filter takes out only this exact statement (as STAGING-SYSTEM-POOL did for its three settings). Any other action, pool or shape still changes the hash, so the frozen hashes are unchanged.
* `deploy/cdk/README.md` (Sign-in) names the exception.

What could break: nothing on production (its template is unchanged). On staging, one IAM policy is updated in place (`AppTaskTaskRoleDefaultPolicy…`); no resource is replaced.

## Template diff (cdk diff)
`cdk diff` needs AWS credentials, and a lane has none (the README also says never `npx cdk synth`). This is the same comparison from a synth with no AWS account: every stack from `buildApp()` (with a domain) on `origin/main` 513db05b79 against this branch, resource by resource.

```
xr-production       changed resources: none   other sections changed: no
xr-production-copy  changed resources: none   other sections changed: no
xr-staging-copy     changed resources: none   other sections changed: no
xr-staging          changed resources: AppTaskTaskRoleDefaultPolicy7B7ECC25   other sections changed: no
--- main   AppTaskTaskRoleDefaultPolicy7B7ECC25
+++ branch AppTaskTaskRoleDefaultPolicy7B7ECC25
@@ (after the staff pool's eight-action statement) @@
+    {
+     "Action": [
+      "cognito-idp:AdminInitiateAuth",
+      "cognito-idp:AdminRespondToAuthChallenge"
+     ],
+     "Effect": "Allow",
+     "Resource": { "Fn::GetAtt": [ "AppPoolownstaff0D412439", "Arn" ] }
+    },
```
The no-domain build (`xr:domain` = none) was compared the same way by the reviewer: `xr-staging` gains the same one statement, and every other stack is unchanged.
The founder can run the real `cdk diff` before deploying (`deploy/RUNBOOK*.md`). It should show only this statement on `xr-staging`.

## Plan
1. The grant, the check and the tests (done, this push).
2. A fresh exact-head reviewer plus the breaker (permissions), then each Important fixed with a fail test.
3. The Lead read, then ready. The founder merges (deploy files).

## Done when; stop after 3 tries
* `cd deploy/cdk && npm test`: **301/301, exit 0** (298 on main, plus 3 new tests).
  * `sign-in-task.test.ts`:
    * PF-4bs pass: staging has exactly 2 Cognito statements, and the second is exactly the own-staff grant; production has 1.
    * New "SA7-AUTH-STG1": the list is `["staging"]`, the two actions are pinned, and production names the own-staff pool in no Cognito grant.
    * New "SA7-AUTH-STG1 fail": each of the following is caught on a broken copy, with "lacks our own staff's sign-in grant":
      * a third action;
      * `AdminCreateUser`;
      * `cognito-idp:*`;
      * the clients pool;
      * the firm staff pool;
      * every resource;
      * a condition;
      * a deny;
      * one action missing.
    * It also catches a second copy ("found 2"), no grant on staging, and the exact grant on production. That last one is caught only because production is not on the list, so the check is not blind.
  * The existing production fail cases ("the own-staff pool … not the sign-in grant") are unchanged and still pass.
* The template diff above shows only `xr-staging`'s task-role policy changed.

Mutation (each reverted; `npm test` in `deploy/cdk`):
* M1, the grant on every stage (`if (SYSTEM_IDENTITY_STAGES.includes(stage))` → `if (true)`): 4 fail (5 since break m2's fix: the PF-8cf hash test too).
* M2, the check accepts the own-staff grant on any stage: 4 fail.
* M3, the check no longer requires the own-staff grant once: 1 fails.
* M4, a third action (`AdminGetUser`) added to `SYSTEM_SIGN_IN_ACTIONS`: 1 fails.
* M5, no grant at all: 5 fail.
* M6 (break m1's fix undone: the first pool by name): `sign-in-task.test.ts` 1 fails.
* M7 (break m2's fix undone: the hash filter everywhere): `edge.test.ts` 1 fails.
* M8 (review r2 I1: only the staging limit dropped, `let ownTaken = false`): `edge.test.ts` 1 fails.

## Checks
* `npm test` (deploy/cdk, `npm ci` from its lockfile): 301/301, exit 0.
* No app code changed: no app suite is selected.

Duplicate check: searched:
* BACKLOG*.md: PF-4s-STG (line 1297) sets our staff's settings and the in-task first Platform Owner; it names no IAM grant. SA7-AUTH keeps passkeys and the rest.
* Open PRs: https://github.com/expat-ready/xpatready/pull/7057 (RDS rotation) touches `deploy/cdk` (`checks.ts`, `service-checks.ts`, `edge.test.ts`, README) on other lines. This row changes no frozen hash, so neither PR moves the other's.
* `main`'s `deploy/cdk` (no Cognito grant on the own-staff pool) and `qa/BUGS.md`.

None found.
Docs read: none (no new library API: the same `iam.PolicyStatement` and `addToPrincipalPolicy` calls as the line above it, aws-cdk-lib as pinned).

On the demo: nothing changes (deploy only).
Cost: US$0 (synth only, no AWS call).
Size: S.

## Review
* Round 1, a fresh reviewer at 414797f2ff50390d75cc12df714c1a50d935ac9a: **Approve**, 0 Important, 2 Nit, 0 Pre-existing (`screens/SA7-AUTH-STG1/review-deploy-grant.md`). It read the door and the adapter: no admin action beyond these two is called on that pool.
  * N1, the test file's opening comment still said "staff pool only": **fixed.** It now names the staging exception.
  * N2, the body said "the only ones that door calls" and covered only the with-domain build: **fixed** (above).
* Breaker at 414797f2ff50390d75cc12df714c1a50d935ac9a: 0 Blocker, 0 Major, 2 Minor (`screens/SA7-AUTH-STG1/break-report-deploy-grant.md`).
  * m1, the check took the first pool named `xr-<stage>-own-staff` in template order, so a renamed or added pool ahead of it could pass `signInTaskFindings` and `bypassFindings` (other checks caught it): **fixed.** The own-staff pool is now the one the service's `PLATFORM_SYSTEM_COGNITO_USER_POOL_ID` names, and it must be the only pool with that name. Fail test "SA7-AUTH-STG1 fail (break m1)": a renamed clients pool, an added pool and a setting naming another pool are each caught.
  * m2, the hash filter took the exact grant out of every policy on every stack, production included: **fixed.** It acts only on staging's template and takes out one copy only. Fail test: a second copy on staging, or the grant on production, still moves the hash (edge.test.ts PF-8cf).
* Round 2, diff-only since 414797f2ff50390d75cc12df714c1a50d935ac9a, at 760cdc343e11713c65f3b0207dad743587b12095: **Block** (REVIEW.md §6: an Important open after round 2). m1 closed; m2 half closed.
  * I1, the production case planted the grant on every IAM policy, so the hash moved even with the staging limit dropped (that mutation passed 301/301): **fixed.** It now plants one copy, on the task role's policy that holds the sign-in grant (as `sign-in-task.test.ts` does), and M8 (only the staging limit dropped) fails `edge.test.ts`.
  * Nit, 300/300 against 301/301 in the body: **fixed.**
* Fresh reviewer, whole head (REVIEW.md §6), at 772b6ef37c27660a99248b3ee0b0c70fbd4d4010: **Approve**, 0 Important, 2 Nit, 0 Pre-existing.
  * What it confirmed:
    * Offline synth in both modes: only `xr-staging` gains the one statement, on the pool its `PLATFORM_SYSTEM_COGNITO_USER_POOL_ID` names. Production and both copies are byte-identical.
    * Five weakenings of the check each fail the suite.
    * `let ownTaken = false` (round 2's I1) now fails PF-8cf at the production assertion.
    * 301/301.
  * N1, stale counts in this body: **fixed** here (records only).
  * N2, the docstring at `lib/service-checks.ts:537-538` (and this body's Explainer) says only "the pool named xr-<stage>-own-staff". Since break m1's fix, the pool must also be the only one with that name and the one the service's setting names. **Fixed** in the eslint push below (comment and Explainer only).
  * Its full section is kept below, as the reviewer wrote it, so the record is committed.
  * Still open, as in round 1: the founder runs the real `cdk diff` before deploying, and a live sign-in through #7282's door on staging goes on the staging proof list.

* `gates` at 6215e653cd9db7a95ccc937d493ed2a845d31d0e: `FAIL eslint: 7 finding(s) beyond the baseline`, all in `test/sign-in-task.test.ts`. The new staging fail test's `Record<string, any>` took the file over its baseline of 5 `no-explicit-any`, so every one in the file was reported. `ownGrantOf(ts0) && (…)` in the break m1 test was an unused expression. **Fixed:**
  * The cases reuse `breakGrant`'s own edit type (`Parameters<typeof breakGrant>[0]`), so no new `any`.
  * The `&&` becomes a plain statement.
  * Checks: `eslint` on the five deploy files exits 0, `count-any` is 413 = 413, and deploy `npm test` passes 301/301.
* Next: a diff-only review of the eslint push, then a new `Reviewer: Approve` on its head.


<details><summary>Fresh reviewer's section (whole head, 772b6ef37c)</summary>

## Fresh reviewer (whole head)

This is a whole-head review under REVIEW.md §6, by a reviewer with no earlier round on this PR. Round 2 ended in a Block on one Important.
* Head: **772b6ef37c27660a99248b3ee0b0c70fbd4d4010**.
* Diff read: `git diff 513db05b79..772b6ef37c` (9 files: 6 under `deploy/cdk`, plus this file, the break report and the PR body).
* Risk: this is a risky PR (§5: permissions, an IAM grant on a sign-in pool). It changes deploy files only, so the founder merges it.
* Brief: the tech lead's ruling 3 on #7282 (Lead 4, 15 Dec).
* Method: no AWS call and no network. Every mutation was made in a scratch copy (`/tmp/claude-0/s/857538749959/scratchpad/fr`), never in the repository.

**0 Important, 2 Nit, 0 Pre-existing**

### What I checked, with evidence

1. **The suite.** `cd deploy/cdk && npm test` at the head gives **301 tests, 301 pass, 0 fail** (53 s). The 3 new tests are the `test()` calls added to
   `sign-in-task.test.ts`, so main has 298, as the body says.
2. **The grant is exactly the ruling, and production is byte-identical.** I ran my own offline synth: `buildApp()` with a domain, and the F3 no-domain build
   with a sender and a certificate. I compared every stack at `513db05b79` and at `772b6ef37c` (`git archive` of main in the scratch folder):
   * `xr-production`, `xr-production-copy` and `xr-staging-copy` are **identical** in both modes.
   * `xr-staging` (both modes) changes in one resource only, `AppTaskTaskRoleDefaultPolicy7B7ECC25`. It gains one statement and loses none; the rest of
     that resource is unchanged, and no other section of the template changes. The added statement is
     `{"Action":["cognito-idp:AdminInitiateAuth","cognito-idp:AdminRespondToAuthChallenge"],"Effect":"Allow","Resource":{"Fn::GetAtt":["AppPoolownstaff0D412439","Arn"]}}`.
   * That policy's only role is `AppTaskTaskRole1DF2509A`, the role the service task `AppTask786C7957` runs as. The migration task runs as
     `AppMigrateTaskRole85236FBC`.
   * `AppPoolownstaff0D412439` is named `xr-staging-own-staff`, and it is the pool that the service's `PLATFORM_SYSTEM_COGNITO_USER_POOL_ID` refers to.
   * The ruling's points are each met:
     * staging only (`lib/service.ts:356`, under `SYSTEM_IDENTITY_STAGES`, which is pinned to `["staging"]`);
     * two actions (`SYSTEM_SIGN_IN_ACTIONS`, `lib/service.ts:116`);
     * one pool ARN;
     * the "never own-staff" comment now gives the exception and why it is needed (`lib/service.ts:351-354`: the door answers 503 without it);
     * an offline stand-in for `cdk diff` is in the body, with the reason the real one is not there (no credentials in a lane). The real `cdk diff` stays the founder's step before the deploy (round 1's Questions).
3. **`signInTaskFindings` passes the real templates in both modes.** It returns `[]` for `xr-staging` and `xr-production`, with a domain and with
   none. `systemIdentityFindings` also returns `[]` in all four cases.
4. **`signInTaskFindings` cannot be fooled.** I planted each case on a copy of staging and ran `signInTaskFindings`, `bypassFindings`, `poolFindings`
   and `systemIdentityFindings`, counting only findings the real stack does not already have:
   * **Caught:**
     * Resource as a `Ref`, a duplicated action, a lower-case action: "not the sign-in grant", plus "lacks … found 0".
     * The pool setting moved into a second container: "setting: null". `wantOwn` is then null, so the grant itself is refused too. The check closes; it does not open.
     * The clients and own-staff pool names swapped, with the setting and the grant moved to the clients pool: `signInTaskFindings` alone passes,
       because the pool is named and set consistently. `poolFindings` refuses it with 5 findings (a staff pool without two-step, the wrong flows,
       passkeys on the clients' pool). That is the same split the break report accepted for m1.
     * Production's template read as `staging`: the staff pool name is wrong, and there is no own-staff pool.
   * **Accepted, correctly:** the two actions written in the other order. The check compares them as a set, and the permission is the same.
   * **Mutations of the check:** each fails the suite:
     * the own-staff grant accepted on any stage: "SA7-AUTH-STG1 fail";
     * "exactly once" weakened to "at most once": "SA7-AUTH-STG1 fail";
     * the first pool by name: "SA7-AUTH-STG1 fail (break m1)";
     * the tie to the setting dropped: "(break m1)" fails;
     * the "only one pool by that name" rule dropped: "(break m1)" fails.
   * **Mutation of the grant:** put on every stage (M1), it makes 5 tests fail in `edge.test.ts` and `sign-in-task.test.ts`: PF-8cf (xr-production) estate,
     PF-8cf hash, PF-4bs pass on production in both modes, and SA7-AUTH-STG1.
5. **The PF-8cf hash filter takes out only the exact statement, on staging only, one copy** (`test/edge.test.ts:256-261`).
   * **Exact statement:** it matches the whole statement as JSON, in CDK's key order, against the own-staff pool's `GetAtt`. Any other key, action,
     order or pool stays in the hash.
   * **Staging only:** `ownTaken` starts as `true` unless the template's own-staff pool is named `xr-staging-own-staff`.
   * **One copy:** `ownTaken` is set after the first match.
   * **Not blind** (mutations in the scratch copy, `edge.test.ts` and `sign-in-task.test.ts`, 49 tests):
     * **A, round 2's I1:** `let ownTaken = …` changed to `let ownTaken = false` makes 1 test fail, PF-8cf. It fails at **`edge.test.ts:290`**, the production
       `assert.notEqual`: the actual hash equals main's `397a1b0a…`, so the planted production grant is hidden. That is exactly the gap I1 named, and it is now caught.
     * **B:** the one-copy limit dropped (`!ownTaken &&` removed) fails at `edge.test.ts:284` (the `twice` case).
     * **A and B together** (M7): PF-8cf fails.
   * **I1 is fixed at the root.** The production plant now goes into one policy only, the task role's policy that holds `cognito-idp:` (`:287-289`).
   * The filter does not limit itself to the task role's policy. An exact copy moved to another `AWS::IAM::Policy` on staging would leave the hash
     unchanged. But `signInTaskFindings` would then report "found 0" on the task role, and `bypassFindings` refuses the grant on any other role (break
     report, "What held"). This is the same design as the STAGING-SYSTEM-POOL filter above it, and the brief's three limits are met. No finding.
6. **Earlier findings.**
   * Round 1: N1 and N2 are fixed.
   * Break: m1 and m2 are fixed (items 4 and 5 above).
   * Round 2: I1 is fixed (item 5), and its Nit is fixed (301/301 at body lines 3, 50 and 79).
7. **The PR body's claims.** Checked true:
   * the explainer;
   * the template diff, and its no-domain line;
   * 301/301, and 298 + 3;
   * the Review section;
   * M3, M6, M7 and M8 as listed.

   Two counts are stale (N1 below).
8. **House rules.**
   * Every file belongs to the row (judgement rule 12).
   * No personal names, no secrets.
   * No new technology (the same `iam.PolicyStatement` call as the line above).
   * No immigration value.
   * No AWS call or account (rule 80).
9. **Journey test: not applicable, no score.** This PR is deploy-only and changes no screen. The door's journey belongs to #7282's review, as round 1 said.

### Findings

**N1 (fresh). Nit: two stale counts in the PR body** (bug class: stale claim).
* Where: `product/qa/reviews/claude-runtime-ownstaff-grant.pr-body.md:3` and `:69`.
* Problem:
  * Line 3 says "five mutations caught", but the body lists eight (M1-M8).
  * Line 69 says M1 makes "4 fail". Since the m2 fix, the PF-8cf hash test also fails under M1, so at least 5 fail (item 4).
* Fix: "eight mutations caught" on line 3, and "M1 … 5 fail" on line 69.

**N2 (fresh). Nit: the pool rule's description predates the m1 fix** (bug class: stale comment).
* Where: `deploy/cdk/lib/service-checks.ts:537-538` (the docstring) and the PR body at `:14`.
* Problem: both still say the grant's pool is "the pool named xr-<stage>-own-staff". Since m1, it must also be the one pool by that name, and the
  pool that the service's `PLATFORM_SYSTEM_COGNITO_USER_POOL_ID` names (the inline comment at `:556-557` says this, and the code does it).
* Fix: add "the only one, and the pool PLATFORM_SYSTEM_COGNITO_USER_POOL_ID names" in both places.

### Questions (left-out work, REVIEW.md §1)
Same as round 1, with nothing new:
* the founder's real `cdk diff` before the deploy;
* a live sign-in through #7282's door on staging, on the staging proof list.

### Verdict
No Important is open. Each earlier Important (round 2's I1) is fixed and proved by a mutation that now fails. The two Nits do not block.

Fresh reviewer: Approve 772b6ef37c27660a99248b3ee0b0c70fbd4d4010

</details>
