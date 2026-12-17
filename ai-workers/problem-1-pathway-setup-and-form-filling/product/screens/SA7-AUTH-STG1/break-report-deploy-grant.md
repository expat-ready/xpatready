# SA7-AUTH-STG1 break report: the staging own-staff sign-in grant (deploy, permissions)

Branch `claude/runtime-ownstaff-grant` at 414797f2ff (diff `513db05b79..414797f2ff`). Scope: `deploy/cdk` lib/service.ts,
lib/service-checks.ts `signInTaskFindings`, lib/checks.ts `bypassFindings`, test/edge.test.ts hash filter,
test/sign-in-task.test.ts. Only synthesized templates (`buildApp()`), copied and edited in memory. No AWS calls, no network.
Scripts: `/tmp/claude-0/s/857538749959/scratchpad/attack.mts` and `hash.mts` (run with `node <script>` from `deploy/cdk`).
Baseline: `node --test test/sign-in-task.test.ts test/edge.test.ts` gives 48/48 pass; both checks return [] on the real
staging and production templates.

**Result: no Blocker, no Major.** I found no template shape that passes both checks *and* the sibling checks the same
suites run while granting more than the two actions on the real own-staff pool, or granting them on production.
There are two Minor findings.

## Findings

### Minor 1: `signInTaskFindings` picks the own-staff pool by name (the first match), not by the pool the service uses
- Code: `lib/service-checks.ts:556`. `ownPool` is the **first** `AWS::Cognito::UserPool` whose `UserPoolName` is
  `xr-<stage>-own-staff`, in template key order. It is not tied to `PLATFORM_SYSTEM_COGNITO_USER_POOL_ID` (the setting
  that tells the service which pool is the own-staff pool).
- Repro A (attack.mts, "decoy: clients pool renamed"): on a copy of xr-staging, set the clients pool's `UserPoolName` to
  `xr-staging-own-staff`, move that resource to the front of `Resources`, and change the own grant's Resource to
  `{"Fn::GetAtt":[<clients pool>,"Arn"]}`.
- Expected: `signInTaskFindings` refuses it, because staging's task role would get AdminInitiateAuth and
  AdminRespondToAuthChallenge on the clients' pool, which the service.ts comment rules out ("never the clients pool").
- Actual: `signInTaskFindings` = [] and `bypassFindings` = [] (**the pair passes**).
- Repro B: add a new pool named `xr-staging-own-staff` ahead of the real one and point the grant at it. Again the pair
  passes.
- Why only Minor: the same suites also run `poolFindings` (test/passkey-client.test.ts:59) and `systemIdentityFindings`
  (test/service.test.ts:572), and both catch it. They report "pools are [...] not the three separate [...]" and
  "2 pools named xr-staging-own-staff, not one". The frozen staging hash in edge.test.ts also changes, because the pool
  name changes.
- So `signInTaskFindings` alone does not hold what its docstring claims ("the pool named xr-<stage>-own-staff"). It holds
  only together with those two checks.
- Possible tightening (not done here): use the pool that `PLATFORM_SYSTEM_COGNITO_USER_POOL_ID` refers to, or refuse when
  more than one pool has the name.

### Minor 2: edge.test.ts's hash filter is not limited to staging, to one copy, or to the task role
- Code: `test/edge.test.ts:244` (`ownPool` = the first pool matching `/-own-staff$/`, on every template) and
  `test/edge.test.ts:251-255`. The filter deletes every statement equal to the exact grant, from every
  `AWS::IAM::Policy`, on every stack, production included.
- Repro (hash.mts): on a copy of xr-production, append the exact own-staff grant twice to every IAM policy (task role,
  execution role, and the rest), then run the filter.
- Expected: production's frozen hash changes. Production must not carry this grant, and the hash is the "nothing else
  moves" guard.
- Actual: the filtered result equals the unplanted template (`filtered equals unplanted: true`), so production's hash
  stays the same.
- Other checks still catch every variant:
  - on production, `signInTaskFindings` says "not the sign-in grant" (attack.mts, "production: exact own-staff grant
    added");
  - on the execution role, `bypassFindings` says "allows cognito-idp:AdminInitiateAuth, not on the allow list";
  - two copies on staging: "found 2";
  - built production: sign-in-task.test.ts asserts no own-staff Cognito statement.
- So no shape gets through. But the hash guard adds nothing for this statement on production, although the row says
  "production unchanged".
- Possible tightening (not done here): filter only on `xr-staging*` templates and only the task role's default policy.

## What held (each tried on a copy; finding text in brackets)
- On staging's own grant, each of these is refused by `signInTaskFindings` ["not the sign-in grant"] and leaves
  "lacks our own staff's sign-in grant":
  - `Sid` added;
  - `Condition` added;
  - Resource as a list `[GetAtt]`;
  - Resource as an `Fn::Join` ARN of the own pool;
  - `Fn::GetAtt [ownPool, ProviderURL]`.
- `NotResource` is refused by both checks; `bypassFindings` reports "a statement uses NotResource". `Fn::Sub` ARN:
  `bypassFindings` reports "not a resource this stack defines".
- Action widening is refused by both checks: `cognito-idp:Admin*`, an extra `*idp:ListUsers` (`signInTaskFindings`
  reads the statement because another action starts with cognito; `bypassFindings` refuses the glob), and an upper-case
  `COGNITO-IDP:AdminCreateUser`.
- The existing sign-in-task.test.ts cases also hold: a third action, AdminCreateUser, `cognito-idp:*`, the clients or
  staff pool, `*`, Deny, one action missing, a second copy ("found 2"), and the grant removed.
- Production:
  - the exact grant on production's own-staff pool is refused ["not the sign-in grant"];
  - production's own-staff pool renamed `xr-staging-own-staff` plus the grant is refused (the lookup uses the
    `stage` argument; `poolFindings` also fires);
  - `SYSTEM_IDENTITY_STAGES` is pinned to `["staging"]` (sign-in-task.test.ts), and service.ts uses the same constant,
    so production cannot gain the grant without a failing test.
- Stage argument mismatch: checking xr-staging as "production", or xr-production as "staging", fails on the firm staff
  pool's name. Tests take the stage from the stack name.
- Other ways in:
  - `AWS::IAM::RolePolicy` on the task role (a type `signInTaskFindings` does not read): `bypassFindings` refuses it,
    because no `Roles` means `ROLE_ACTIONS` = kms:Decrypt only; `typeFindings` also says it is not an estate type;
  - the exact grant on the execution role: `bypassFindings` refuses it;
  - a migration or other task role: already refused (only the service's task role may call Cognito);
  - managed policies by ARN: `MANAGED_ALLOW`;
  - NotAction-only statements: `statementsOf` refuses them (Action is not a literal).
- False refusal (not a finding): the same grant with its keys in another order (`Effect` first) is refused, because the
  comparison is on exact JSON. That is safe; CDK always writes Action, Effect, Resource.

## Not tested
- Live IAM evaluation (whether AdminInitiateAuth on the own-staff pool lets someone do more than the app client's flows
  allow): out of scope, since there are no AWS calls.
- Runtime code (cognito-door.ts).
