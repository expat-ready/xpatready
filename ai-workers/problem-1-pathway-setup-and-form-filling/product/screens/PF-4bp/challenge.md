# PF-4bp: fresh challenge of concept r1 (skill screen-concept B)

Challenger: a fresh agent that did not write the concept, 6 Dec 2026. Read: concept.md r1, design/board.html, PF-4bs concept r3
(git e21a76b18c), the session code named below, `deploy/cdk/lib/service.ts` + `service-checks.ts`, the installed SDK
`@aws-sdk/client-cognito-identity-provider@3.1161.0` dist-types and dist-cjs, and the trace for PF-4b (AG-1-40, -42, -55).
`ai-workers/tools/freshness.sh` cannot run in the cloud copy (no `code/`), so team code is Unverified here. It is not needed: this row only touches our own files.

## Verdict
**Build after these changes.** The shape is right: our own door, Cognito's server-side USER_AUTH on a second client that has a secret,
token-authorized registration, step-up, and a stand-in that checks WebAuthn itself. But four Majors would break the proof or the
door's own rules. Each one is a contained fix to §3, §5 and §7. Nothing needs a rethink.

## Objections
### Blocker
None.

### Major
**M1. `passkey/start` tells a stranger which emails have a passkey (account enumeration).** *Needed for the proof.*
What breaks: a known email that has a passkey gets `200 {attempt, options}`. Unknown or passkey-less emails get `401 PASSKEY_NONE`. Anyone can
type an email and learn whether it belongs to a staff member here. That breaks BR-5's own promise ("never says whether the email has an account
or a passkey") and PF-4bs's one-answer rule (sign-in.ts header: "Wrong password, unknown person ...: one answer, 401 SIGN_IN_REFUSED";
MIN_REFUSAL_MS evens out timing). Fact: §5 and §6 give `PASSKEY_NONE` its own words, "No passkey is set up for that email here".
Fix: `start` always answers `200 {attempt, options}` after the same minimum time. For an unknown email, a non-staff email or a passkey-less
email, the server makes decoy options: a random challenge, our rpId, and `allowCredentials` with one stable fake id, HMAC(email) under a server key.
It seals the attempt as `decoy`. `passkey` then answers `401 PASSKEY_REFUSED` for a decoy. Drop `PASSKEY_NONE`. The browser shows its own
"no passkey" dialog, which ends in `NotAllowedError`, so §6's cancelled words should become: "No passkey for that email on this device, or the
sign-in was cancelled. Try again, or sign in with your password." Test: unknown, passkey-less and passkey emails give the same status and body shape,
with timing inside the settle window. (Judgement: the real person's credential ids still show in `allowCredentials`. Every email-first WebAuthn
start does that, and the per-email limit bounds it.)

**M2. A passkey session cannot refresh: the refresh cookie and `refresh()` know only the first client.** *Needed for the proof.*
Facts: `CognitoSignIn.refresh` calls AdminInitiateAuth REFRESH_TOKEN_AUTH with `this.clientId` (cognito-sign-in.ts). The sealed cookie
holds `{v, via, s, a, r, l}` and no client (refresh.ts:91). The SDK model says: "Add a `SECRET_HASH` parameter if your app client has a client
secret" (models_0.d.ts, AdminInitiateAuthRequest.AuthParameters). A refresh token from the Passkey client sent to the App client is refused, and
refresh.ts then signs the person out (`SIGN_IN_AGAIN`). So a passkey sign-in lasts one access-token life and drops PF-4br's 28 days.
Fix: put the issuing client (`c: "app"|"passkey"`) and the pool username in the sealed cookie. `refresh()` picks that client and adds SECRET_HASH
for the Passkey client. Contract test: a passkey sign-in, then a refresh on recorded answers, sends the Passkey client id and a SECRET_HASH.
Unconfirmed until staging: which username Cognito wants in a refresh's SECRET_HASH in an email-alias pool.

**M3. After a two-step reset, an old (lost or stolen) passkey comes back to life on the next "Add a passkey".** *Needed for the proof.*
Facts: provider.ts resetTwoStep turns passkey MFA off, and its own comment says "the passkey itself stays: deleting one needs the person's own token".
The SDK has no Admin form of List or DeleteWebAuthnCredential(s) (commands/ holds only the four token forms). BR-4 says "The first passkey turns that
person's passkey MFA on". So after a reset, the person adds one new passkey, MFA goes back on, and every old credential on the lost device signs in again.
Fix (BR-4): before MFA is turned back on, `me/passkeys` start or complete lists the person's credentials with their own token and deletes each one
`CreatedAt` before their last second-step reset. That reset time is already recorded as a `platform_session_revocation` row (refresh.ts header).
Write one audit line per removal. Test: reset, then add, and the older passkey is refused.

**M4. The row's fail test cannot be made the way §7 says.** *Needed for the proof.*
Judgement, high confidence (WebAuthn: a page may only ask for an rpId that is its own host or a parent of it). On http://localhost a page cannot request
an assertion for `evil.example`: `get()` throws SecurityError. A virtual authenticator that holds only an `evil.example` credential is never offered for
rpId `localhost`, so it ends in `NotAllowedError`. Nothing reaches our server, so `401 PASSKEY_REFUSED` is never produced in the browser.
Fix: split the fail test into two parts. (a) API: an assertion built in the test over node:crypto with rpIdHash = SHA-256("evil.example"), signed by a key
that is registered, gives `401 PASSKEY_REFUSED`, writes no session, and writes the refusal line. (b) Browser: an authenticator holding only an
evil.example credential gives §6's no-passkey words, and nothing is signed in. Cognito side: a recorded `WebAuthnRelyingPartyMismatchException`
(errors.d.ts: "associated with a different relying party ID than the user pool relying party ID") maps to PASSKEY_REFUSED. The real pool's refusal
stays a staging-proof item, as §8 already says.

### Minor
* m1. *Needed.* §3 BR-2 and §7: "an 11th try in 15 min → 429" matches no existing limit. The real limits are 5 per email+address (the same 401),
  25 per address (429) and 10 wrong codes per person (429), each per task (sign-in.ts header). Name the counters a passkey refusal uses (recommend:
  the password door's per email+address and per address) and fix the test numbers.
* m2. *Needed.* `passkeyFindings` finds "the" staff client with `.find(...)` (service-checks.ts:287). With two clients it checks only one. PR 2 must
  check every staff-pool client: App has exactly admin-password + refresh and no secret; Passkey has exactly `ALLOW_USER_AUTH` + refresh, a secret,
  PreventUserExistenceErrors, a 15-minute session and no OAuth.
* m3. *Needed.* F2 mixes up two answers. `"ANSWER": "WEB_AUTHN"` is the SELECT_CHALLENGE answer. With PREFERRED_CHALLENGE WEB_AUTHN, the
  answer is `ChallengeName "WEB_AUTHN"` with `{USERNAME, CREDENTIAL}` (models_0.d.ts:2212-2217), plus SECRET_HASH. USERNAME must be the pool username,
  not the email alias (PF-4bs review r1 #1). Any other challenge (PASSWORD, SELECT_CHALLENGE) is a decoy (M1). It is never answered, so this door can
  never take a password.
* m4. *Needed.* The secret placeholder: `xr/<stage>/…PASSKEY_CLIENT_SECRET` is created as the placeholder JSON (service.ts `secret()`), and only
  a person can copy in Cognito's generated secret. Until then, only the passkey door may answer 503 "not set up". Password sign-in and app start
  must not depend on the secret. Add the copy step to deploy/RUNBOOK-secrets.md.
* m5. *Needed.* BR-4 is not atomic. If CompleteWebAuthnRegistration succeeds but AdminSetUserMFAPreference fails, a passkey exists that cannot sign in.
  Make "MFA on when a passkey exists, off when none" an idempotent step that the list and the add both rerun.
* m6. *Needed.* The step-up is checked at `me/passkeys/start`, before the browser dialog opens. The board has no step-up frame: name the existing
  "Confirm it's you" ask (staff/step-up.tsx, person-panel.tsx) as the component for Add and Remove. Source correction: AG-1-42 itself says
  "The same step-up SHALL keep protecting changes to one's own two-step settings", so this is required, not "by analogy".
* m7. *Needed.* Local stand-in: say where it keeps passkeys (memory, lost on restart, is enough for a stand-in; a table means a migration). Its origin
  check takes the lane's STUDIO_PUBLIC_URL, because each copy has its own port. It enforces UV required, like the pool.

## What is sound
* Second client with a secret. Facts: the WebAuthn token operations need no IAM (dist-cjs auth scheme `smithy.api#noAuth` for Start, Complete and
  Delete WebAuthn…). USER_AUTH is still `cognito-idp:AdminInitiateAuth`, already in SIGN_IN_ACTIONS (service.ts:83). So the task role needs no new
  action. Only our server can compute SECRET_HASH, so the public client id goes around nothing.
* The guard taking two client ids is fine: aws-jwt-verify's `clientId` takes a list. AdminUserGlobalSignOut ends both clients' refresh tokens.
* F1 is right: registration, list and delete have no Admin form. They use the bearer we already verify. Cognito refuses a Complete whose token is for
  another client (`WebAuthnClientMismatchException`), which is harmless because Start and Complete use one bearer.
* F4 and BR-4's need are right: "passkey sign-in is available when MFA is required" only when `WebAuthnMfaSettings.Enabled` is on (models_0.d.ts:3227ff).
* F3 matches the model text (the custom-domain condition). Part 1's `xr:passkeyRp` guards (staging only, no-domain only, not behind CloudFront) are sound.
* Our own verifier over node:crypto avoids a new package (STANDARDS §1). It runs only on the stand-in. The cloud path is Cognito's.
* The scope matches the row. Three PRs instead of two is a fair split. The founder's question (A: Profile only) is the smaller choice.

## Back-end plan (element → record → API → rule → test)
| Element | Record | API | Rule | Test |
|---|---|---|---|---|
| Sign in with a passkey | sealed attempt `{session, username, step:"passkey"\|"decoy"}`, no table | `POST session/passkey/start`, `POST session/passkey`; Cognito AdminInitiateAuth USER_AUTH + AdminRespondToAuthChallenge WEB_AUTHN on the Passkey client with SECRET_HASH | BR-1, BR-2, BR-5, M1 | same answer for unknown, passkey-less and passkey emails; session recorded, older one ended, audit line, cookie; tampered or expired attempt 401 |
| Refresh after passkey sign-in | cookie gains `c` and the username | `POST session/refresh` | M2 | recorded: Passkey client id + SECRET_HASH sent |
| Profile › Passkeys list | Cognito (ListWebAuthnCredentials, person's token) | `GET me/passkeys` | BR-4 reconcile (m5) | list shape; MFA reconciled |
| Add a passkey | Cognito + an audit row | `POST me/passkeys/start`, `POST me/passkeys` | BR-3 step-up first, M3 prune, BR-4 on, BR-6 | no step-up 401; old passkey after reset refused; InvalidState words |
| Remove | Cognito + an audit row | `DELETE me/passkeys/:id` | BR-3, BR-4 off at last, BR-6 | last removal turns MFA off |
| Pool and clients | CDK | n/a | m2, m4 | passkeyFindings on both clients |
| Other RP refused | n/a | as above | BR-5 | M4 (a) API and (b) browser |

## Questions for the founder
1. The concept's one question stands. Recommend **A** (Profile only). No new question: M1 to M4 are fixes with no choice the founder needs to make.

## Lead response

## Agreement

## Build discoveries
