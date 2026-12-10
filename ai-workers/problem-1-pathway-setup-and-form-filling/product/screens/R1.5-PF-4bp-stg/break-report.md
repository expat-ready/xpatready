# Break report: R1.5 PF-4bp-stg (staff App client allows USER_AUTH; synth-only change)

Branch `claude/stoic-turing-7wtlhw` at 0e9e2be675, against origin/main 607c00380. Breaker lane, 10 Dec.
Scope: the change itself, which is CDK synth (`deploy/cdk/lib/service.ts`, `lib/service-checks.ts` `passkeyFindings`, the
pinned tests and the `edge.test.ts` hash exclusion) and the PR body's security claim. No screen changed, so the UI
attacks in the standard list (duplicates, roles, uploads, text, budgets, keyboard, 1024 px, zoom) do not apply.

Method: the shared checkout was being changed by another process during this pass. `lib/service.ts:262` was briefly
rewritten to `{ adminUserPassword: true, user: true }` and later restored. I did not run anything against that tree.
Instead I ran `git archive` of 0e9e2be675 and of 607c00380 into scratch folders, reusing the `node_modules`, and ran
planted templates through `poolFindings` and through a copy of `edge.test.ts` `withoutF3g` + sha256.
`npm test`: 274 passed, 0 failed (one run, in the shared tree before the outside edit).

## Findings

**M1 (Major): a recorded security decision is reversed without a decision row, and the code contradicts itself.**
The public App client (no secret) now has `ALLOW_USER_AUTH` on every domain stack. That includes production: the synth
diff below shows `xr-production` changing the same way. With `ALLOW_USER_AUTH`, anyone with the public client id can run
Cognito's choice-based sign-in directly, PASSWORD and WEB_AUTHN alike. Two earlier decisions closed exactly this door:
- PF-4bs (Lead 23, 24 Nov): "the public client id goes around nothing".
- PF-4bp part 2 / P-934 (Lead 39 on #5293): the second `Passkey` client was given a secret so that "only our server can
  compute SECRET_HASH".

That reasoning is still in the code at `lib/service.ts:264-266`: "On the public App client it would let anyone sign in
at Cognito around our door (limits, one session, audit)". It now sits right below the line that does just that
(`lib/service.ts:262`). The Passkey client's secret no longer guards anything, because the same passkey sign-in works
without SECRET_HASH on the App client. The PR body calls this "Lead 97's reading" and asks the Lead nothing about it.
Expected: either a DECISIONS row (or a Lead/founder line on the PR) that accepts the trade-off explicitly, with the stale
comment at :264-266 updated, or option (b).
Actual: the trade-off appears only in the PR body's "Why (a) is safe enough".

**M2 (Major): the PR body's account of what the direct path gives up is incomplete.**
Body: "What it gives up: a sign-in done at Cognito directly skips our sign-in door's own attempt limits". The door
(`api/.../identity/session/sign-in.ts:19-21`, `:215`) does more than limit attempts. On a direct USER_AUTH sign-in, all
of the following are skipped:
- (a) the per-address limit (25), the per-person limit (10 wrong codes) and the per-attempt limit (5 wrong codes);
- (b) the `platform.staff.sign_in_refused` audit line. Password-guessing and code-guessing against a staff account
  through the public client id leave no trace in our audit;
- (c) the equal-time refusal. Cognito answers a right password with a SOFTWARE_TOKEN_MFA challenge and a wrong one with
  NotAuthorized, so it confirms whether a password is right, limited only by Cognito's own lockout.

What does hold: on the first API call, a successful token still goes through `authenticate`
(`identity/service.ts:128-160`). That check confirms the person is active, the firm is not locked or closed, and
`auth_time` passes the one-session revocation, and it writes the sign-in audit line. `cognito.ts:22` accepts App-client
access tokens.
Expected: the body names (b) and (c) as well, and the Lead accepts them. Unconfirmed: no counsel.

**m1 (Minor): "SRP stays off" and "no SRP, no plain password … caught" are hollow with USER_AUTH on.**
The staging pool has `AllowedFirstAuthFactors ["PASSWORD","WEB_AUTHN"]`. With that, USER_AUTH offers the PASSWORD and
PASSWORD_SRP challenges itself (Cognito's choice-based sign-in; AWS docs could not be reached, so this is Unconfirmed
from AWS's pages). The new test `PF-4bp part 2 fail: SRP, a plain password flow or custom auth … still caught`
(`test/passkey-client.test.ts`) pins the separate flow names. But the same capability, a password-only first step at
Cognito on the public id, is already granted through USER_AUTH.
Wording to fix: `lib/service.ts:253`, `lib/service-checks.ts:326`, and the body's "What still holds".
The second step is still required (see Held).

**m2 (Minor): the deploy section names only staging, but production's template changes too.**
A synth diff of main against the branch shows the same 2 properties on `xr-production`, in both the default context and
`xr:domain=lab.expatready.com`:
`AppPoolstaffApp1A6E888E` and `AppPoolownstaffApp718240B9` `ExplicitAuthFlows` gain `ALLOW_USER_AUTH`.
The body's Step 3 and deploy steps talk only about `xr-staging`. Its general sentence ("on a stack with a domain") does
cover production, but the next production `cdk deploy` will carry this change, and that is not said where it matters.

## Planted templates (scratch harness; `poolFindings(t, "staging", domain)`; "hash" = `withoutF3g` sha unchanged?)
| Plant | passkeyFindings / poolFindings | hash hides it? | Verdict |
|---|---|---|---|
| USER_AUTH on clients' pool App client (domain) | 0 findings | no (hash changes) | held by edge hash + service.test pin only; pre-existing, not this change |
| USER_PASSWORD_AUTH on clients' pool App client | 0 findings | no | same, pre-existing |
| USER_AUTH on no-domain staff App client | caught: "not the admin password flow and refresh only" | **yes** | held (sign-in-task.test runs poolFindings per mode) |
| 3rd no-secret client on staff pool (with USER_AUTH) | caught: "2 app clients, not its own one" | no | held |
| extra secret client with USER_AUTH on staff pool | caught: "2 Passkey clients, not one" | no | held |
| duplicate `ALLOW_USER_AUTH` in App flows | caught (exact sorted compare) | **yes** (filter drops all copies) | held by passkeyFindings |
| duplicate `ALLOW_ADMIN_USER_PASSWORD_AUTH` | caught | no | held |
| MfaConfiguration OPTIONAL (staff) / OFF (own-staff) | caught: "a staff pool without required two-step sign-in" | no | held |
| WebAuthnFactorConfiguration SINGLE_FACTOR | caught | no | held |
| AllowedFirstAuthFactors + EMAIL_OTP | caught | no | held |
| App client AuthSessionValidity 3 | caught | no | held |
| App client GenerateSecret "true" (string) | 0 findings | no | not a weakening (a secret on App only breaks our door) |
| App client EnableTokenRevocation false / AccessTokenValidity 1440 min | 0 findings | no | not checked by poolFindings; outside this change; hash catches |

The edge exclusion (`test/edge.test.ts:219-223`) removes `ALLOW_USER_AUTH` only from no-secret clients on pools named
`-staff` or `-own-staff`. The `-copy` stacks have no Cognito clients. The only two USER_AUTH plants it hides are both
caught by `passkeyFindings`: on a no-domain staff App client, and a duplicate entry. I found no unrelated USER_AUTH that
it hides.

## Held
- `passkeyFindings`' exact sorted list compare refuses every extra, missing or duplicated flow, in both modes.
- The per-pool count of non-secret clients refuses a third public client, and the Passkey count refuses a second
  secret client.
- MFA ON, SOFTWARE_TOKEN_MFA only, no remembered devices, first factors exactly PASSWORD + WEB_AUTHN, and
  MULTI_FACTOR_WITH_USER_VERIFICATION with `required` are all still enforced on the staging template.
  `xr:domain=lab.expatready.com` gives:
  `{"MfaConfiguration":"ON","EnabledMfas":["SOFTWARE_TOKEN_MFA"],"AllowedFirstAuthFactors":["PASSWORD","WEB_AUTHN"],
  "WebAuthn":["MULTI_FACTOR_WITH_USER_VERIFICATION","required","staging.lab.expatready.com"],"tier":"ESSENTIALS"}`.
  So, as the body says, a direct USER_AUTH sign-in still needs the password plus the TOTP code, or a passkey with user
  verification. That relies on Cognito honouring MfaConfiguration ON for the PASSWORD factor (Unconfirmed from AWS
  docs, not reachable).
- The body's "exactly two properties" claim holds for staging: a synth diff of main against the branch shows only the
  two App clients' `ExplicitAuthFlows`. With no domain, nothing changes.
- The mutation claim matches the code path: `passkeys(staff)` at `lib/service.ts:262`.
