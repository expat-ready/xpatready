# PF-4bp part 3 (R1.5 passkeys): break report

Commit c783e3e9ddf68cace9be82a8c1e186f80281caa0 (branch claude/screens-passkey-page; the working tree at 6e0ff4fbff adds
only a PR-body record, so the code is the same). Concept r2.1 §3 BR-1..BR-6, §5, §6. Attacked on the running copy
http://localhost:4441 (db xr_studio_screens_pk, PLATFORM_IDENTITY=local, origin http://localhost:4441, rpId localhost).
I did not stop or restart that copy, used a different X-Forwarded-For for each probe, made no model calls and spent US$0. Tools:
the part 2 software authenticator (tests/fixtures/pf4bp-passkey/authenticator.ts), plus Playwright with Chromium's CDP virtual
authenticator. The probe scripts were scratch files and are not committed. Data changed: passkeys were added in memory for
user-T, user-O and two `pf4bp3-*` test staff. One test staff member was set to SUSPENDED, then DEACTIVATED, and put back to ACTIVE.

## Findings

**M1 Major: the decoy is easy to tell apart from a real start (BR-5, challenge M1). This exposes which emails have a passkey.**
Steps: POST /api/platform/session/passkey/start, once for each of these emails: second.representative@… (has a passkey),
user-o@… (has a passkey), representative@… (Owner, no passkey) and nobody-xyz@example.com (unknown).
Observed: all four answer 200 with the keys `attempt,options`, and all take 253-255 ms. Three things still separate them:
* The length of `attempt`: **297** characters for a real start, **127** for every decoy (the decoy's sealed body is `{k,x,n}` only).
* The order of the keys in `options`: real `challenge,rpId,timeout,userVerification,allowCredentials`; decoy
  `rpId,timeout,userVerification,challenge,allowCredentials`. `decoy()` spreads `shape` first and then adds `challenge`
  (passkey-door.ts:83-87).
* The length of the credential id: real 22 characters (16 bytes), decoy always 43 characters (32 bytes of HMAC).
  The decoy also always lists exactly one credential, while a real start lists one per passkey.
So one request is enough to tell whether an email is a staff account with a passkey. On Cognito the gap grows: the real
attempt also seals Cognito's Session, up to 2,048 characters. Before the first real start after a restart, `shape` is
null, so the decoy carries only the stand-in's own default fields (line 85).
The browser test checks only the keys at the top level (check_pf4bp_passkey_page_browser.ts:135).
Suggested direction (not a fix): pad the decoy's sealed body to the same length, build the options in the same key order,
and use credential ids of the provider's length.

**M2 Major: Profile's "Add a passkey" has no "Confirm it's you" ask. For most people it fails on the first click (BR-3, challenge m6).**
BR-3 and challenge m6 name the existing ask (staff/step-up.tsx `ConfirmItsYou`) as the component to use. Instead,
account-page.tsx:36-44 only prints the server's words.
Steps: open My account › Profile on a sign-in more than 5 minutes old. In the browser I replaced the start's answer with the
server's real 401 STEP_UP_REQUIRED body; through the API I checked the real 401 at 290 s and 305 s (see m3). Then click
Add a passkey.
Observed: "Confirm it's you: sign in again, then try once more. Adding a passkey needs a sign-in in the last 5 minutes."
There is no dialog (count 0) and no "Sign in again" button (`[data-sign-in-again]` count 0). The only way to continue is to sign
out and back in, then find Profile again. People seldom open Profile within 5 minutes of signing in, so this is the usual
first experience on the row's main journey. Screenshot: scratchpad `profile-stepup-1440.png` (not committed).

**m1 Minor: after a passkey refusal, and after adding one, keyboard focus is lost.**
Steps (1440 px, keyboard only): type the email, Tab to "Sign in with a passkey" and press Enter, using an authenticator with no
matching passkey. Separately, in Profile, focus "Add a passkey" and press Enter.
Observed: while busy and after the answer, `document.activeElement` is BODY. The words do appear, but nothing moves focus
back. The password step already fixes this case ("Break r2 m-a", password-sign-in.tsx `sendPassword`), but the passkey path
(password-sign-in.tsx:98-114) and `Passkeys` in account-page.tsx do not.

**m2 Minor: no counter per email + address (BR-2 / challenge m1).** The concept asks for the password door's per email+address
counter and its per-address counter. passkey-door.ts has only `byAddress` (25 tries in 15 minutes, lines 96 and 118).
Steps: 30 starts and refused finishes for user-T, spread over many addresses, then 27 starts from one address.
Observed: all 30 refused finishes gave 401, with no lock on that email. From one address, tries 26 and 27 gave 429, so the
per-address limit holds.

**m3 Minor: a step-up that ends while the browser dialog is open leaves a passkey on the device that the server never registered.**
Steps: sign in with a local token. At 290 s, POST me/passkeys/start gives 200. The authenticator creates the passkey. At 305 s,
POST me/passkeys gives `401 STEP_UP_REQUIRED`.
Observed: the step-up is checked again at the finish (passkey-door.ts `add`), so the passkey is created on the device but
never registered. The person now has a dead passkey in their device's picker. Suggested direction: check the step-up only at
`start`, the moment BR-3 names, or give it CEREMONY_MS of grace.

**m4 Minor: anyone can tell, by timing, which emails have a passkey, and can write audit lines into that person's firm without signing in.**
Steps: 10 refused finishes on a real attempt (credential `{id:"x"}`) and 10 on a decoy attempt.
Observed: real attempt median 12.7 ms (minimum 10.7); decoy median 4.3 ms (maximum 6.8). Each refusal on a real attempt
writes `platform.staff.sign_in_refused` ("passkey refused") into the victim's firm (passkey-door.ts:124-127). My run left
54 such lines on user-T, and the number is bounded only by the per-address limit.

**n1 Nit:** pressing "Sign in with a passkey" empties a password the person already typed (password-sign-in.tsx:98).
**n2 Nit:** every failure of `navigator.credentials.get` shows the no-passkey words, including SecurityError on a wrong
host (password-sign-in.tsx:105).
**n3 Nit:** on the stand-in, the token from a passkey sign-in says `amr: ["pwd","otp"]`. The audit line does say
"passkey, local stand-in".

## What held
* **Signing in as someone else:** user-T's attempt with user-O's passkey gave 401 PASSKEY_REFUSED. User-O's attempt with user-T's
  assertion over user-T's challenge gave 401 PASSKEY_REFUSED.
* **Replaying a successful attempt:** 401 ATTEMPT_EXPIRED.
* **Swapping attempts between doors:** a password-door attempt sent to the passkey door gave 401 PASSKEY_REFUSED; a passkey
  attempt sent to sign-in/code gave 401 SIGN_IN_REFUSED.
* **Sign-in assertions the server must refuse:** another relying party (evil.example rpIdHash), another origin, no user
  verification (UV off), no user presence (UP off) and a flipped signature byte each gave 401 PASSKEY_REFUSED, with no session.
* **Registrations the server must refuse:** UV off, rp evil.example and origin evil.example each gave 422 PASSKEY_ADD_REFUSED.
  A finish with no start gave 409 PASSKEY_ADD_EXPIRED.
* **Adding a passkey to someone else:** not possible. The owner comes only from the bearer token, and with no token both add
  routes give 401 NOT_SIGNED_IN.
* **Staff who are not active:** SUSPENDED and DEACTIVATED staff with a valid passkey get 401 STAFF_NOT_ACTIVE at the finish,
  and their old token is refused too.
* **Malformed bodies:** a null, array or string credential, extra fields, a numeric attempt and an attempt over 3,400
  characters each gave 422; JSON that does not parse gave 400. Bad response types, clientDataJSON that is not base64url,
  JSON arrays or nulls, `__proto__`, short authenticatorData and a bad DER signature each gave 401. A malformed or truncated
  attestationObject gave 422. **No 500 anywhere.**
* **Email input:** uppercase emails get the real answer. Spaces give 422 EMAIL_INVALID, the same as the password door. Empty
  gives 422 and over 320 characters gives 422. A non-English email gets the decoy.
* **Successful passkey sign-in:** it sets the refresh cookie, ends the older session (one session) and writes the sign-in line
  "passkey, local stand-in".
* **Audit lines:** the passkey added, passkey refused and sign-in refused lines carry staff and firm ids only. A search of the
  run's lines for `@` or the credential id found only invitation lines from earlier work, not from this diff.
* **Start timing:** the median start time is the same (±0.5 ms) for a person with a passkey, an unknown email and a person
  with no passkey.
* **Sign-in page:** BR-1 holds (the button is hidden without `PublicKeyCredential`). While busy, Email and Password are
  read-only, Next is disabled and the passkey button is aria-busy. Tab order is Email → Password → Next → Sign in with a passkey.
  An empty authenticator, for both a real and an unknown email, shows §6's no-passkey words, and nothing is signed in.
* **Profile:** "Passkey added." appears, and a second add on the same device shows "This device already has a passkey for your
  account.". There is no sideways overflow at 1440, 1024 or 375 px.

Outside this report's scope: the list and Remove buttons, BR-4's MFA switch and clean-up after a reset, and refresh on
Cognito (part 4, named in passkey-door.ts). I could not test Cognito timing or answers on this copy.

Breaker: Changes c783e3e9ddf68cace9be82a8c1e186f80281caa0

---

# Round 2: head 9be752bc8de9d48568f3be46bf1c0cfa778ffee0 (PR #5767)

Scope: only what `git diff c783e3e9dd..9be752bc8d` changes, which is passkey-door.ts (padding, decoy shape and id length,
a time floor on refused finishes), account-page.tsx (Confirm it's you, focus), password-sign-in.tsx (focus) and passkey.ts
(the `again` words). Tested on the fresh copy http://localhost:4442 (db xr_studio_screens_pk2, PLATFORM_IDENTITY=local),
with one X-Forwarded-For per probe and US$0 spent. I did not stop or restart the copy. Data changed: passkeys added in
memory for user-T, user-O and pf4bp3-mxd5gtsk / pf4bp3-api-mxd5gtsk.

## Round 1 findings re-tested
* **M1 is partly fixed: what round 1 measured now matches.** Starts for a person with a passkey, an unknown email and the
  Owner (no passkey) now all answer 200 in 252-254 ms, with `attempt` 3,247 characters, the same key order
  `challenge,rpId,timeout,userVerification,allowCredentials`, and 22-character ids. Refused finishes now take 252-256 ms
  for a real attempt and 252-255 ms for a decoy (min/max of 10 each). A tampered attempt takes 254 ms. Before any real start
  on a fresh copy, the default shape now has the real order. I could not see a truly fresh state: on 4442 the copy's own test
  had already run a start, and my very first unknown-email start returned a 43-character id, left over from a 32-byte id.
  Three distinguishers remain (R2-M1).
* **M2 is fixed.** STEP_UP_REQUIRED (mocked once with the server's real body) now opens "Confirm it's you". Using only the
  keyboard, I tabbed to "Sign in again" and pressed Enter. The dialog closed, the page said "You signed in again. Choose Add a
  passkey to add it now." and focus was on Add a passkey. Pressing Enter then gave "Passkey added.", with one passkey on the
  virtual authenticator and exactly two start calls (nothing was replayed). This held at 1440 and 375 px; screenshots in my scratchpad: `r2-confirm-375.png`, `r2-added-1440.png`.
* **m1 (focus) is fixed** for both answers: after a sign-in refusal focus is on "Sign in with a passkey", and after adding it
  is on "Add a passkey". The exception is Cancel/Escape on the new dialog (R2-m2).
* **m2, m3, m4 and n1-n3** were kept, with reasons in the PR body. As agreed, I do not raise them again.

## New findings in round 2
**R2-M1 Major: the decoy can still be told apart from a real start (BR-5, challenge M1). Three ways, each cheap and repeatable.**
1. *The decoy's id length follows whoever started last.* The decoy id is HMAC(email) cut to `idBytes`, and `idBytes` is
   taken from the most recent real start's first id (passkey-door.ts:81, 93, 113). Steps: start for nobody-flip@example.com,
   which gives `5yTFbC8rsOu_-B2VlOrlnw`. Then start for any email whose passkey id is 32 bytes (no account is needed: start
   answers show everyone's id lengths). Start for the same unknown email again, which now gives
   `5yTFbC8rsOu_-B2VlOrln5oxhI3La5TAajQq-VgZaA8`: longer, and the first 20 characters match. user-T's two ids did not change
   between the two queries. So an id that changes length, with the same prefix, marks a decoy. Real ids vary in length from
   one device to another: Chrome's virtual authenticator made 32-byte ids on this very copy, and the part 2 software
   authenticator makes 16-byte ids. The cut also stops at 32 bytes, so a provider whose ids are longer still gives itself away.
2. *How many credentials are listed.* A decoy always lists one. A person with two passkeys lists two (user-O
   `[22,22]`, user-T after a second add). Two or more entries mean a real staff member with passkeys.
3. *An old attempt answers differently.* The local ceremony lasts 5 minutes (CEREMONY_MS) and the attempt 15 (ATTEMPT_MS).
   Steps: start for user-T and for nobody-exp@example.com, wait 310 s, then finish each with `{id:"x"}`. Observed: the real
   attempt gave **401 ATTEMPT_EXPIRED in 8 ms**; the decoy gave **401 PASSKEY_REFUSED in 252 ms**. The `expired` branch is not
   floored (passkey-door.ts:137), and a decoy never expires early. Cognito's USER_AUTH session is also shorter than 15
   minutes, so the same will happen there.
Suggested direction (not a fix): make each email's decoy stable on its own (id length and number of ids taken from HMAC(email)
over the lengths seen, never from the last start), and give the decoy the same expiry as the provider's ceremony, floored
the same way.

**R2-m1 Minor: the dialog promises something that does not happen.** It says "After you sign in, the change is sent once more
for you." (staff/step-up.tsx:39), but for a passkey the page deliberately does not resend. After signing in it says
"Choose Add a passkey to add it now." instead. The body also says "Confirm it's you" again (the title, the description and
the server's detail all open with it). The fix is either the `ConfirmItsYou` words for this one ask or a description it is given.

**R2-m2 Minor: cancelling the dialog loses focus.** Steps (375 px, keyboard): Add a passkey answers STEP_UP_REQUIRED, the dialog
opens, press Escape. Observed: the dialog closes, the person stays signed in, and `document.activeElement` is BODY. The
`finally` sets focus on the Add button while the dialog is still open, so nothing puts focus back when the dialog closes.

## What held in round 2
* **Attempt length:** padding gives every attempt the same length (3,247 characters, under ATTEMPT_MAX 3,400).
* **Decoy id per email:** stays the same while no other start changes `idBytes`.
* **Normal sign-in:** a good sign-in is still 200 (36 ms).
* **Replay:** still ATTEMPT_EXPIRED.
* **Another relying party:** evil.example still PASSKEY_REFUSED, at the floored time.
* **Confirm it's you dialog:** opens with focus inside it (nothing outside takes it), and fits at 375 px (screenshot; I did
  not run axe in round 2).

Breaker: Changes 9be752bc8de9d48568f3be46bf1c0cfa778ffee0

---

# Round 3: head 93761559dab3166d58b55059da3bf1f674af533e (PR #5767)

Scope: only `git diff 9be752bc..93761559`: passkey-door.ts (decoy ids from HMAC(email), ceremony expiry floored),
step-up.tsx (`after` words), account-page.tsx (focus on close), passkey.ts (`afterSignIn`). Tested on http://localhost:4442
(db xr_studio_screens_pk2, PLATFORM_IDENTITY=local), not restarted, one X-Forwarded-For per probe, US$0. The row's test
passes 39/39. Data changed: three passkeys added in memory for pf4bp3-api-mxd5gtsk, one via the browser for pf4bp3-mxd5gtsk.

## Round 2 findings re-tested
* **R2-M1.1 (id length follows the last real start) is fixed within one process.** r3-flip@example.com gave the same single
  64-byte id before and after real starts with 16- and 32-byte ids. Over 200 unknown emails the decoys showed 1 or 2 ids,
  every length mix of 16/20/32/64 bytes, one attempt length (3,247) and the real key order.
* **R2-M1.2 (always one id) is partly fixed:** decoys now list 1 or 2. Three or more still means a real person (R3-m1).
* **R2-M1.3 (old attempt) is fixed.** Live: real and decoy started together and finished at 305 s: both 401 ATTEMPT_EXPIRED, 260 ms and 254 ms (replays 255/254 ms).
  The in-process check (fake clock at CEREMONY_MS) gives ATTEMPT_EXPIRED 251 ms real / 250 ms decoy, provider not asked.
  On Cognito the Passkey client's AuthSessionValidity is 15 minutes (deploy/cdk service-checks.ts:347), longer than the
  door's 5-minute ceremony, so Cognito's own expiry cannot answer first.
* **R2-m1 is fixed:** the passkey dialog says "After you sign in, choose Add a passkey again."; the default
  "the change is sent once more for you" stays only on pages that do resend (person-panel.tsx:52, card-payments
  section.tsx:73, set-up section.tsx:47 all call the waiting change again). Residual nit, not raised as a finding: the dialog
  still reads "Confirm it's you" three times (title, description, server detail).
* **R2-m2 is fixed:** keyboard at 1024, 640 (≈200 % zoom) and 375 px. Escape and Cancel both return focus to Add a passkey;
  Enter then adds ("Passkey added.", 2 start calls). Sign in again → "You signed in again. Choose Add a passkey to add it
  now.", focus on Add, nothing resent (1 start call).

## New findings in round 3
**R3-M1 Major: a decoy changes from one server task to the next; a real start never does (BR-5, challenge M1).**
`decoyKey = randomBytes(32)` per process (passkey-door.ts:80), and the fix now makes the id count and lengths come from it
too (lines 96-101). Production always runs 2 tasks behind the load balancer (deploy/cdk/lib/service.ts:150, 344), each with
its own key. Steps (in-process, two PasskeyDoor objects standing in for two tasks, unknown port, same email
nobody@example.com): task A gave `[N-Qccna…xhQ]` (one 16-byte id) twice; task B gave two ids, 32 and 16 bytes. A real
person's ids come from the provider and are the same on both tasks. So asking a few times about one email and seeing the
answer change marks it as having no passkey; every deploy also changes all decoys at once. `shape` is per task as well, so
a task that has not served a real start yet answers decoys with the default shape, which on Cognito has no rpId
(`"rpId" in this.port`, line 102). Not testable here (one process, local port). Suggested direction (not a fix): derive the
decoy key from a secret every task shares (for example the sign-in box's key under its own purpose), not a per-run random.

**R3-m1 Minor: three or more ids still marks a real person.** Decoys list at most 2 (`count = 1 + pick[0] % 2`, line 97).
Steps: add three passkeys for pf4bp3-api-mxd5gtsk, then start: `[16,16,16]`. Any email showing 3+ ids is a staff member
with passkeys. Few people hold three, so this exposes few accounts; the decoy count could follow the same spread as real ones.

## What held in round 3
* Attempt length (3,247) and key order identical for real and decoy; starts 253-254 ms for both.
* Decoy ids stable per email inside one process, whatever real starts come between; no 32-byte cut (64-byte ids seen).
* Refused finishes at t=0: real and decoy both 401 PASSKEY_REFUSED in 254 ms.
* Expired and replayed attempts answer before the rate limit is taken and before the provider is asked.
* Other pages' "Confirm it's you" words unchanged and still true for them.
* Normal passkey sign-in and add still pass (row test 39/39, axe clean at 1440 and 375).

Breaker: Changes 93761559dab3166d58b55059da3bf1f674af533e

# Round 4 (de17e5537c8922b4df0c6306a05d0ffe9e885a8a, :4442, db xr_studio_screens_pk2)
Scope: only the diff 93761559..de17e553 (passkey-door.ts, platform-staff-read.ts `passkeyDecoyKey`, the row test).
Row test 40/40. Working tree's api/ and the test equal de17e553 (`git diff --stat` empty).

## R3-M1 (decoy key random per server task): holds
* Provider exercised directly (scratch script, the module's own factory, two separate processes each time):
  ring `2:K2,1:K1` → `7af897a7…` in both processes; local secret only → `06aa240c…` in both; neither → two different
  keys (random, one local process only, as written at platform-staff-read.ts:40-48).
* Never random in test or production: `PLATFORM_SECRET_BOX_KEYS` is a non-optional setting, so outside `local` a missing
  ring stops the app at start (settings.ts:72, 176-181); a half ring is refused everywhere (settings.ts:212-214).
* No key reuse: the secret box derives with salt `expat-ready secret-box sb1`, info `firm:<id>` (aes-gcm.ts); the decoy
  key with salt `expat-ready passkey decoy`, info `v<n>`. Different HKDF salts give independent keys; the master is
  never used raw. The derived key is held only in DI, never logged or returned (grep: no other reader of PASSKEY_DECOY_KEY).
* Live: one unknown email asked 3 times → the same 3 ids each time.

## R3-m1 (3+ ids marks a real person): holds as asked
`count = 1 + pick[0] % 3` (passkey-door.ts:101). Live, 12 unknown emails: 1 id ×1, 2 ids ×6, 3 ids ×5. Bias of
`% 3` over one byte is 86/85/85, not usable. Residual, not a new finding: 4+ ids still marks a real person (Cognito
allows more than 3 per user); few people hold 4, the same trade-off round 3 accepted for 3.

## New findings in round 4
**R4-m1 Minor: retiring the oldest key-ring version changes every decoy at once; real ids stay.** The key follows the
*oldest held* version (platform-staff-read.ts:45). Steps: ring `2:K2,1:K1` → `7af897a7…`; same K2 with v1 retired
(RUNBOOK-secrets.md §4 step 5) → `cd687da2…`. Someone who recorded the ids for a list of emails before the retirement
and asks again after sees unknown and no-passkey emails change while real people's ids do not: one enumeration per
retirement, plus a few minutes of mixed tasks during that deploy. Rare, engineer-driven, needs a saved baseline, so Minor.
Step 5 and the leaked-key rotation (§5) do not mention it. Suggested direction (not a fix): say it in the runbook, or
take the key from a value that does not rotate with the ring.

**R4-m2 Minor (test gap): the row test checks only that two PasskeyDoors given the *same* Buffer agree**
(check_pf4bp_passkey_page_browser.ts:211-216); `passkeyDecoyKey` itself (same key in two processes, never random
outside `local`) is not run by any test. I checked it by hand above; a regression would pass the row test.

## Cognito default shape before the first real start (round 3 note)
Not testable here (no pool). It does not block part 3: on Cognito this door answers 503 until the passkey client and
its secret exist (part 4). It should be a named check in part 4's staging proof: capture a real Cognito start's
fields and make sure a decoy from a task that has served no real start shows the same fields in the same order
(today the default has no Cognito-only fields, passkey-door.ts:106). Each newly deployed task starts cold, so if
they differ it is a fresh oracle on every deploy.

## What held in round 4
* Same decoy key in every process given the same ring or local secret; never random outside `local`.
* Decoy ids stable per email across repeated starts; 1-3 ids, lengths from DECOY_ID_BYTES.
* No secret-box key reuse; HKDF separation by salt.
* Earlier rounds' timing, padding and field-order fixes untouched by the diff; row test 40/40, axe clean.

Breaker: Approve de17e5537c8922b4df0c6306a05d0ffe9e885a8a
