# qa capability R1.5 c3 on staging — "a passkey signs in on the real pool" (QA-1059)

Asked by: the session that started this lane (for Lead 81), after the founder's typed go; 9 Dec IST. Mac qa lane, Opus 5.5 medium. Live AI off, no AWS call, US$0.
Tested: **https://app.staging.lab.expatready.com**, serving main 3d90364 by deploy #9 ([run 48197048709](https://github.com/expat-ready/xpatready/actions/runs/48197048709), green). `/api/health` answers `status ok`, database, disk and fill queue ok, but `sha: "unknown"` (the image does not report its commit, so the serving commit is taken from the deploy run, not read from the app). Records written on main b4c30999f1.

## Verdict: c3 still **not** confirmed — everything up to the authenticator is proven on staging; the one step left is the founder's

R1.5 stays **Partial, 4 of 5 clauses**. No password, code or passkey was used by qa (none may be: a staff sign-in is the person's own).

## What is proven on staging (built-in browser, Chrome, 9 Dec)

| Step | Result | Evidence |
|---|---|---|
| Sign-in card offers passkeys | `/home` with no session shows "Sign in to your firm" with Email, Password, Next, then "or" and **Sign in with a passkey** (shown only where WebAuthn works). The browser reports `PublicKeyCredential` present and a user-verifying platform authenticator available | screen read on `/home` |
| The passkey door is switched on | `POST /api/platform/session/passkey/start` answers **200** `{attempt, options}`, not 503 `PASSKEYS_NOT_SET_UP`: the Passkey client id and its secret are loaded on the staging server (the 9 Dec secret move took) | 4 calls, 200 each |
| A challenge is issued | `options.challenge` is 43 base64url characters = 32 random bytes; a new one each call; `userVerification: "required"`; `timeout: 300000`; `allowCredentials` 1 entry; the attempt is a sealed `sb1.v1.` token | the same calls |
| Inputs checked | `email: "not-an-email"` and `email: ""` → **422** Problem Details (`application/problem+json`) | 2 calls |
| Not signed in is refused | `GET /api/platform/me/passkeys` with no session → **401** `NOT_SIGNED_IN`, "Sign in first: this needs a staff member's session (a bearer token)." | 1 call |
| The page's ceremony starts | Typing a made-up address (`qa-probe-nobody@example.invalid`) and clicking **Sign in with a passkey** calls the door and then `navigator.credentials.get({publicKey})` with a 32-byte challenge, UV required, 1 allowed credential. qa stopped it there (the call was wrapped in the page for inspection and answered `NotAllowedError`, as a person pressing Cancel would): the card says, in a red box, **"Not signed in — No passkey for that email on this device, or the sign-in was cancelled. Try again, or sign in with your password."** | network list: start → 200; page script record |
| Timing | decoy answers 525–564 ms (the door's settle), the 422s ~277 ms | browser timings |
| Relying-party id | Configured, not read: the pool takes passkeys only on a domain stack, with `passkeyRelyingPartyId: domain` and `PasskeyUserVerification.REQUIRED`, `webAuthnFactorConfiguration MULTI_FACTOR_WITH_USER_VERIFICATION` (`prototype/studio/deploy/cdk/lib/service.ts:232-250`). Staging's domain is `staging.lab.expatready.com`; the app is at `app.staging.lab.expatready.com`, a subdomain of it, so that id is valid for this origin. The pool itself was not read (no AWS access on this lane, and none needed beyond this) | source + host |

## The one step that needs the founder (his sign-in, never qa's)

On his own device (a Mac with Touch ID, or a phone), on https://app.staging.lab.expatready.com/home, as a staff member of a staging firm:
1. Sign in with email and password, then the authenticator code (first time: the set-up the card shows).
2. **Profile → Passkeys → Add a passkey** (within 5 minutes of signing in), and complete the device prompt. Expected: the passkey listed with its date; audit line `platform.staff.passkey_added`.
3. Sign out. On the sign-in card type the same email, **Sign in with a passkey**, and complete the device prompt. Expected: signed in; audit line `platform.staff.passkey_sign_in`. **This step is c3.**
4. Optional, same sitting: Remove that passkey on Profile, then try it again: refused in words.

After it, qa reads (no sign-in): the audit lines, `GET me/passkeys` shape from the founder's session screenshot, and the decoy check below. If step 2 or 3 fails, the exact words on the card (or the Cognito exception, e.g. `WebAuthnRelyingPartyMismatchException`, `WebAuthnOriginNotAllowedException`) go into QA-1059.

## New finding

**QA-1060 (Bug · Major, suspected, R1.5 BR-5 decoys):** on a server task where no real passkey start has run yet, the decoy's options are `{challenge, timeout: 300000, userVerification, allowCredentials}` with **no `rpId`** (seen on staging now). The decoy copies the shape of the last real start only after one has happened on that same task (`passkey-door.ts` `this.shape`, held in memory, per task, lost at each deploy). Cognito's real `CREDENTIAL_REQUEST_OPTIONS`, as our own fake records it (`tests/fixtures/pf4bp-passkey/fake-cognito-passkey.ts:112`), carries `rpId` and `timeout: 180000`. If the real pool answers that way, an unknown email (no `rpId`, 300000) is told apart from a real staff email (`rpId`, 180000) after each deploy, which is the account-existence leak the decoy exists to stop. To confirm in the founder's run: one real start's option keys and timeout (no values). Owner: runtime. Fix direction (theirs to choose): the decoy's default shape is Cognito's, from configuration (rpId = the stack's domain), not learned at run time.

## Underneath
* Suites: not rerun (no code changed since 2026-12-09-capability-R1.5.md; j_5 41/41 on run 48155112596 stands for c1, c2, c4, c5).
* Coverage: not run (staging walk only).
* Shared demo :4400: not walked (not this item).

## Questions for the Lead
1. Book the founder's 5-minute device step above (Profile add, sign out, passkey sign-in) through the desk, with qa watching the audit lines? Recommendation: yes; it is the only thing between R1.5 and Works.
2. QA-1060 to runtime as a Major before the founder's run, or confirm it in that run first? Recommendation: confirm in the run (one start's keys), then fix; the run itself is not blocked by it.

## Suggestions
* `/api/health` reports the image's commit (`sha` is `"unknown"` on staging) — *Needed for the proof* (a qa verdict should read what is served), *Scaffolding*.
