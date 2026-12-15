Title: deploy: SA7-AUTH-STG1 grant — staging's task role may call AdminInitiateAuth and AdminRespondToAuthChallenge on the own-staff pool only (founder merges)

Hand-over: (15 Dec) done: the grant, its check, its tests (deploy `npm test` 301/301), five mutations caught, and the template diff below. Next step: a fresh exact-head reviewer plus the breaker (permissions path), then the Lead read and the founder's merge (deploy files). Head: the commit that adds this file (named in a PR comment once the opener has made the PR).

Deploy files: **the founder merges** (`deploy/cdk/`). Permissions path (an IAM grant on our own staff's pool): Lead read before ready. No migration, no app code, no changed shared contract.

## Explainer
What changed: on **staging only**, the service's task role may now call exactly two Cognito actions on **our own staff's pool** (`xr-staging-own-staff`): `cognito-idp:AdminInitiateAuth` and `cognito-idp:AdminRespondToAuthChallenge`. They are in one statement of their own, on that one pool's ARN. Production gets nothing new: its template is byte-for-byte the same.

Why: the tech lead's ruling 3 on https://github.com/expat-ready/xpatready/pull/7282 (Lead 4, 15 Dec): "staging task role only, AdminInitiateAuth and AdminRespondToAuthChallenge on the one own-staff pool ARN, update the "never own-staff" comment with the reason, put cdk diff in the PR, breaker on it." Without this grant, the console sign-in door from #7282 (`api/src/platform/system-identity/cognito-door.ts`, through `identity/session/cognito-sign-in.ts`) is refused by AWS on its first call, and it answers 503 on staging. These two actions are the only ones that door calls that need IAM: the password step and the code step. Its other Cognito calls on that path (`AssociateSoftwareToken`, `VerifySoftwareToken` for setting up the authenticator app, and `SetUserMFAPreference` with the person's own access token) need no IAM permission (AWS: "you can't use IAM credentials to authorize requests"), as `SIGN_IN_ACTIONS`' own comment already says.

How it is held:
* `lib/service.ts`: `SYSTEM_SIGN_IN_ACTIONS` (the two actions). The grant is added only where `SYSTEM_IDENTITY_STAGES` names the stage, which today means `["staging"]`, the same list that already gives staging our staff's `PLATFORM_SYSTEM_*` settings. The old comment "PF-4bs: the staff pool only (never own-staff or clients)" now names this one exception and its reason.
* `lib/service-checks.ts` `signInTaskFindings(t, stage, stages = SYSTEM_IDENTITY_STAGES)`: on a stage in the list, the one other Cognito statement it accepts is exactly `{Action: those two, Effect: Allow, Resource: GetAtt <the pool named xr-<stage>-own-staff>.Arn}`, and it must be there once. Anything else is still "not the sign-in grant": a third action, a wildcard, another pool, every resource, a condition, a deny, a second copy, or the same grant on production.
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
* M1, the grant on every stage (`if (SYSTEM_IDENTITY_STAGES.includes(stage))` → `if (true)`): 4 fail.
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
* Next: a fresh reviewer on the whole head (REVIEW.md §6), posted as `Fresh reviewer: <verdict> <SHA>`.
