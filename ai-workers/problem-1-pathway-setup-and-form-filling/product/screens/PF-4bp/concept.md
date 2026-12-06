# PF-4bp: passkeys on Cognito ("Sign in with a passkey", adding one after sign-in) — concept r2

Row PF-4bp (R1.5, QA-643; Lead 32's brief, 6 Dec). New sign-in option: concept first, a fresh
challenge (`challenge.md`: Build after changes; r2 answers M1-M4, m1-m7, each tagged), then the founder's early look. Board: `design/board.html` (self-contained).
Requirements: AG-1-40 ("choose a **passkey** (WebAuthn) or an **authenticator app** (TOTP)"; contracts §7 §1.2: two-step for
all staff), AG-1-55 (one session), AG-1-41/AG1-D20 (PF-4br), AG-1-42 (step-up "code or passkey": named, not built here). Builds on PF-4bs (our own page, sealed attempt, limits,
audit; `screens/PF-4bs/concept.md` r3 in git e21a76b18c) and QA-643 (the pools' passkey half, already on main).

## 1. Job and journey
A staff member who signs in with password and code adds a passkey in My account › Profile, then signs in with email and
the passkey alone (it verifies the person, so it counts as both steps). Persona: any starter role. Journey: sign in (password + code) → Profile › Passkeys › Add a passkey → sign out → email → "Sign in with a passkey" → Home.

## 2. Facts (AWS's API model text, `@aws-sdk/client-cognito-identity-provider@3.1161.0`, read 5 Dec; not my words)
* F1 Start/CompleteWebAuthnRegistration (and List/DeleteWebAuthnCredential): "Authorize this action with a signed-in user's
  access token" (scope `aws.cognito.signin.user.admin`); no Admin form: our server passes the person's own bearer token.
* F2 USER_AUTH takes `USERNAME` (required) and `PREFERRED_CHALLENGE`; the reply to challenge `WEB_AUTHN` carries `{USERNAME,
  CREDENTIAL, SECRET_HASH}`, USERNAME the pool username (m3). So email first: no email-less start. Needs `ALLOW_USER_AUTH` (§5).
* F3 RelyingPartyId must be the custom domain only when the pool has one or uses managed login; ours has neither, so
  staging names `app.staging.lab.expatready.com` (part 1). Unconfirmed until the staging proof: Cognito accepts that id.
* F4 (QA-643, on main): `MULTI_FACTOR_WITH_USER_VERIFICATION`; each person's `WebAuthnMfaSettings.Enabled` on, plus "at least one other MFA method" (the app, PF-4bs).

## 3. Business rules
* BR-1 "Sign in with a passkey" shows only when the browser can use passkeys; it needs the email first. Source: AG-1-40, F2.
* BR-2 A passkey sign-in passes the password door's rules: its per email+address and per-address counters (m1), the sealed
  attempt, `authenticate` (one session, AG-1-55), the audit line ("Signed in with a passkey"), the refresh cookie (PF-4br).
* BR-3 Only a signed-in person adds or removes their own passkey, after a fresh step-up (`requireStepUp`, 5 min), checked at
  `start` before the browser dialog, with the existing "Confirm it's you" ask (staff/step-up.tsx). Source: AG-1-42 ("changes to
  one's own two-step settings"; m6).
* BR-4 One idempotent step, rerun by list and add (m5): passkey MFA on when a passkey exists, off when none. Before it turns
  on, passkeys created before the person's last two-step reset (`platform_session_revocation`) are deleted with their own token
  (no Admin delete exists), one audit line each, so a lost device's passkey never comes back (M3).
* BR-5 A passkey Cognito refuses (another relying party, unknown, failed check) is refused in our words. `start` answers the
  same for every email (M1): an unknown or passkey-less email gets decoy options (random challenge, our rpId, one stable fake
  id = HMAC(email)) after the same minimum time, sealed as a decoy, refused at the finish as `PASSKEY_REFUSED`.
* BR-6 Added, removed and refused passkeys each write one audit line (no credential id, no email in system logs).

## 4. Layout (board `design/board.html`; EXPERIENCE §3 "one card, one next step"; team tokens; Sample data)
* **Sign-in card (password step):** Email; Password; **Next** (primary); under a rule "or", secondary **Sign in with a passkey**
  (key icon). Empty email: focus Email with the words (§6). While the browser dialog is open: busy, the rest read-only.
* **Profile › Passkeys row** (beside "Two-step sign-in"): each passkey on one line, name from Cognito (`FriendlyCredentialName`)
  and "Added 5 Dec 2026", **Remove**; **Add a passkey** (secondary). None: "No passkeys yet. A passkey signs you in with your
  fingerprint, face or device PIN, without your password or code." Remove the last: confirm "You'll sign in with your password
  and authenticator code again."
* **Best in class (4b):** GitHub and banks: passkeys in security settings and on the sign-in page; Google also prompts after sign-in (founder's question).

## 5. Contract (both adapters behind `SignInPort` and a new `PasskeyPort`; part 2)
* `POST /api/platform/session/passkey/start {email}` → `200 {attempt, options}` (AdminInitiateAuth USER_AUTH,
  PREFERRED_CHALLENGE WEB_AUTHN; options = Cognito's CREDENTIAL_REQUEST_OPTIONS; attempt sealed, step "passkey"), or decoy
  options (BR-5); any other challenge Cognito offers is a decoy, never answered, so this door never takes a password (m3).
* `POST /api/platform/session/passkey {attempt, credential}` → `200 {token, expiresIn}` + `xr_staff_refresh`, the sealed cookie
  now naming its client and pool username so refresh uses that client with SECRET_HASH (M2, PF-4br's refresh.ts);
  refused → `401 PASSKEY_REFUSED`; expired → `401 ATTEMPT_EXPIRED`.
* `GET /api/platform/me/passkeys` → `[{id, name, addedAt}]`; `POST me/passkeys/start` → `{options}`; `POST me/passkeys
  {credential}` → `201`; `DELETE me/passkeys/:id` → `204` (step-up on the last three).
* **The client (question 1):** `ALLOW_USER_AUTH` on today's public client lets anyone sign in at Cognito around our door. Recommend a second staff client `Passkey` with a client secret (only our server can compute `SECRET_HASH`), flows exactly
  `ALLOW_USER_AUTH` + refresh, its secret `xr/<stage>/PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET` supplied at deploy (RUNBOOK-secrets
  step; while a placeholder only the passkey door answers 503, m4); the guard accepts both ids; `passkeyFindings` checks every
  staff-pool client (m2). Part 2's CDK change, not part 1's.
* **Local stand-in (question 2):** the Done-when browser test runs on the local stand-in, which must then check WebAuthn
  itself. Recommend our own small verifier over `node:crypto` (ES256 and RS256, attestation "none", rpIdHash, origin,
  challenge, UV required, sign count), no new package; passkeys kept in memory (lost on restart: no migration), origin from the
  lane's STUDIO_PUBLIC_URL (m7). The alternative is a library through STANDARDS §1's gate.

## 6. Copy (our words; every refusal says what to do next)
* No email: "Type your email first, then choose Sign in with a passkey."
* `PASSKEY_REFUSED` (another site's passkey, unknown, failed check): "That passkey isn't one you added to ExpatReady. Use a
  passkey you added in My account › Profile, or sign in with your password."
* `NotAllowedError` (no passkey on this device, or cancelled; M1): "No passkey for that email on this device, or the sign-in
  was cancelled. Try again, or sign in with your password."
* Add, already on this device (`InvalidStateError`): "This device already has a passkey for your account."
* Add, cancelled: "Adding the passkey was cancelled or timed out. Nothing was changed." Added: "Passkey added." Browser without
  passkeys (Profile): "This browser can't use passkeys. Try a current version of Chrome, Edge, Safari or Firefox." Expired attempt,
  limits, server unreachable: PF-4bs's existing words.

## 7. Tests (one pass + one fail per rule; Done when = the row's)
* BR-1 browser: the button shows with WebAuthn, is hidden without (`PublicKeyCredential` removed); empty email → the words.
* BR-2 API: passkey sign-in records the session, ends the older one, writes the audit line, sets the cookie, and a refresh sends
  the Passkey client with SECRET_HASH (pass, M2); the 26th try from one address → 429, a tampered attempt → 401 (fail, m1).
* BR-3: add without a fresh step-up → 401 (fail), with it 201 (pass). BR-4: first add turns MFA on, last remove off; reset then
  add → the older passkey refused (M3); MFA call failing then a list → on (m5). BR-6: lines.
* BR-5 **row's fail test (M4):** API: an assertion built over node:crypto with rpIdHash of `evil.example`, signed by a registered
  key → 401 `PASSKEY_REFUSED`, no session, the refusal line; browser: an authenticator holding only an `evil.example` passkey →
  §6's no-passkey words, nothing signed in; Cognito: a recorded `WebAuthnRelyingPartyMismatchException` → `PASSKEY_REFUSED`. Unknown,
  passkey-less and passkey emails: same status and body shape at `start`, inside the timing window.
* **Row's pass test:** Playwright virtual authenticator (CDP, UV on), 1440 and 375 px, axe: password + code → add a passkey → sign out → passkey → Home; QA-643 re-tested.

## 8. Capability or scaffolding; PRs
All capability (R1.5), needed for the proof. **PRs:** 1 pool (this branch: `xr:passkeyRp`, checks); 2 API + client
(`PasskeyPort` both adapters, second client, guard, doors, contract suite on recorded answers); 3 page (button, Profile row,
browser suite). The row says 2; question 3 asks to split. **Staging proof (after merge, founder's yes):** the in-place pool update applies (Cognito refused some passkey
changes in the 22 Nov rollback), register and sign in on https://app.staging.lab.expatready.com, a passkey from another site refused.

## 9. Questions
For the founder (one, through the desk): **Where is "Add a passkey" offered?** (A, recommended) only in My account ›
Profile, beside two-step sign-in: no new card, no other screen moves; (B) also a one-time card after a password sign-in
("Sign in faster next time", Not now remembered): more people adopt it, but it touches Home.
For the tech lead (recommendation first): 1. a second staff client with a secret for USER_AUTH (§5); 2. our own WebAuthn
verifier for the local stand-in, no new package (§5); 3. split the row's page PR into API then page (3 PRs in all)?

**Definition of ready:** acceptance test named (§7), row text unchanged, the founder's and the tech lead's answers recorded here.
