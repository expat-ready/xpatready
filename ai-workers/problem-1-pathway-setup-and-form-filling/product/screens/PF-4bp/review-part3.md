# PF-4bp part 3 review: passkey sign-in and Add a passkey (R1.5 passkeys)

Round 1 · head `c783e3e9ddf68cace9be82a8c1e186f80281caa0` (branch `claude/screens-passkey-page`, diff `origin/main...c783e3e9dd`) · reviewer
with no part in the build · 7 Dec 2026 · copy :4441 (`xr_studio_screens_pk`, PLATFORM_IDENTITY=local; not :4400) · US$0, no model call.
Risky PR (sign-in, REVIEW.md §5): every Important is fixed or resolved with a one-line reason before Approve.

**2 Important, 3 Nit, 0 Pre-existing.** Verdict: Ship after fixes (Changes).

## What I ran
* `tests/check_pf4bp_passkey_page_browser.ts 4441 xr_studio_screens_pk`: **29/29, exit 0** (my run, against the reviewed code; the branch head
  6e0ff4f adds only the PR body file).
* My own walk (scratch script, not committed): a fresh invitee, **keyboard only at 1024 px**: password + set-up code → Profile ›
  Add a passkey (Chrome's virtual authenticator, user verification on) → Sign out → email → Sign in with a passkey (double-clicked)
  → reload; 512 px (1024 at 200 % zoom); a 330-character email; a non-English unknown email; Profile's answer when the server
  says STEP_UP_REQUIRED (answer simulated with a route stub: the copy's clock cannot be moved).
* `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0 (G3, G6 are the repository's standing counts).

## What held
* Done when, pass: register → sign out → sign in with the passkey alone, in the browser (test "row's pass 1/3–3/3"; my keyboard walk
  the same: one sign-in line "signed in (passkey, local stand-in); their older session was ended", still signed in after reload).
* Done when, fail: another relying party refused in our words, at the door (evil.example rpIdHash signed by the person's own key:
  401 PASSKEY_REFUSED, no token, no cookie, one refusal line) and in the browser (evil.example-only authenticator: §6's words).
  Adding an evil.example passkey: 422 PASSKEY_ADD_REFUSED, one refused line.
* BR-1 (button only where the browser can use passkeys; email first), BR-5 decoys (same status and fields; refused at the finish),
  BR-6 (no email or credential id in any audit line), one try per attempt, tampered attempt, AG-1-55 (older session ended).
* Server authorisation: start/finish are `@StaffSignIn` (no session yet), add is `@AnyStaff` and acts only on `staffOf(r)`'s own
  account; step-up checked in `addStart` and `add` before the provider is asked (in-process test, `passkey-door.ts:144,151`).
* The local finish ties the credential to the sealed person (`passkey.ts:107` `s.staffId !== a.username`); Cognito's runs the
  password door's `samePerson` then `authenticate` (`passkey-door.ts:131-137`), so no token leaves for another person.
* Words match concept §6 exactly, and expired/limit words equal PF-4bs's (`SIGN_IN_WORDS`). Tab order Email → Password → Next →
  Sign in with a passkey; double click sent one start; axe clean at 1024 (Profile), 1440 and 375 (the test); no sideways scroll at 512.
* P-934 (Add a passkey only in My account › Profile, no new card): one "Passkeys" row under "Two-step sign-in"; nothing else moved.

## Findings

**1. Important — concept mismatch, dead-end recovery (BR-3).** `web/src/modules/platform/account-page.tsx:36,44`: when the sign-in is
over 5 minutes old (the usual case: a person rarely opens Profile within 5 minutes of signing in), "Add a passkey" only prints the
server's words in red ("Confirm it's you: sign in again, then try once more…"); no "Confirm it's you" dialog, no Sign in again
button (my walk: dialog 0, `[data-sign-in-again]` 0; my screenshot, not committed: `rv-stepup-1024.png` in the reviewer's scratch folder). The person must find Sign out themselves. Concept §3 BR-3
says "with the existing 'Confirm it's you' ask (staff/step-up.tsx)", which `person-panel.tsx:48,52,112` and the card-payments section
already use. Fix: on `StaffApiError` code STEP_UP_REQUIRED open `ConfirmItsYou` (need "add a passkey"); after the new sign-in
(`takeWaiting`) do not replay the POST blindly (`navigator.credentials.create` needs a fresh click in Safari): say "Signed in again:
choose Add a passkey." and focus the button. Test: a browser check that stubs or ages the sign-in and asserts the dialog, then the
add succeeding after Sign in again (fails today).

**2. Important — claim the tests do not prove (BR-2 limit).** `api/.../session/passkey-door.ts:67,96,118,129`: the door's own
per-address counter (25 per 15 minutes, then 429 TOO_MANY_TRIES; a success gives its try back) is new code the PR body states as a
rule, and concept §7 names its fail test ("the 26th try from one address → 429"), but no test reaches it: the file sends
fewer than 10 passkey requests per address and asserts no 429 or TOO_MANY_TRIES anywhere (read, not mutation-run: I did not restart
the shared copy), so deleting both `take` calls would leave it green. Fix: in the API section, 25 starts from one fresh `x-forwarded-for` then the 26th → 429 with
PASSKEY_WORDS.slow and no provider call; and a finish over the limit → 429 (one more line: a success gives its try back).

**3. Nit — focus lost (keyboard).** `account-page.tsx:45` and `password-sign-in.tsx:114`: the busy Button is disabled, so after
"Passkey added." (and after a passkey refusal on the sign-in card) focus falls to `<body>` (my walk: "focus after: BODY"). The live
region and alert still speak. Fix: return focus to the button in `finally`, as `sendPassword` does (break r2 m-a).

**4. Nit — timing not asserted (BR-5).** `tests/check_pf4bp_passkey_page_browser.ts:134`: concept §7 asks for known and unknown
starts "inside the timing window"; the check compares status and fields only. Fix: assert both answers took ≥ `MIN_START_MS`.

**5. Nit — orphan passkey window (BR-3 at both steps).** `passkey-door.ts:151`: a start at 4 min 50 s passes, the dialog creates
the credential on the device, the finish at 5 min 10 s answers STEP_UP_REQUIRED: the device keeps a passkey the server never
learnt. Concept asks for the check at start; either keep the finish check but allow the ceremony's own time since start, or say it
in the module card.

## Journey score (journey-test, reviewer role): 8/10, pass
Task 1 · next step obvious ½ (finding 1) · plain words 1 · feedback and state 1 · correct data 1 · error recovery ½ (finding 1) ·
accessibility and screen sizes ½ (finding 3) · speed 1 (add 95 ms, passkey sign-in 840 ms) · visual quality 1 · trust and sources 1
(no AI; Sample labels kept). Report: `screens/PF-4bp/journey-test-reviewer-part3-2026-12-07.md`. Fixing 1 and 3 raises it to 9½.

## Questions (left-out work, for the Lead's X-row or part 4 row)
* Part 4 as the PR body asks: the Profile list and Remove (concept §4, §5 GET/DELETE), BR-4 MFA on/off and the reset clean-up (M3),
  the Cognito refresh through the Passkey client (M2), and the real-pool half of QA-643 (staging proof, concept §8).
* M2 wording: on Cognito a passkey session has no refresh cookie, yet `password-sign-in.tsx` keeps it `remembered: true` (sets
  the "holds a refresh cookie" mark). So a reload or a new tab also ends it, not only "when the hour ends" as the PR body and
  `qa/built/PF-4bp.md` say. Either pass `remembered: false` on Cognito or correct the words; part 4 removes the gap.
* Stated deviation (not silent): the door keeps its own per-address counter rather than sharing the password door's per-email
  and per-address counters (concept BR-2, m1). The reason holds for me (a per-email counter would let anyone lock a named person
  out of passkeys), but it changes a concept rule on a sign-in PR: the Lead's one line accepts it, or the concept is amended.

## Not checked
A real screen reader; a real platform authenticator (Touch ID, Windows Hello); Cognito (the doors answer 503 until the Passkey
client's secret is supplied); the founder's unaided walk (D17, D20 stay with the founder). BIC scorecard: N/A (staff-side screen).

Reviewer: Changes c783e3e9ddf68cace9be82a8c1e186f80281caa0

## Round 2 (diff only, P-277): `git diff c783e3e9dd..9be752bc8d`, head `9be752bc8de9d48568f3be46bf1c0cfa778ffee0`
**0 Important, 1 Nit, 0 Pre-existing.** Copy :4442 (`xr_studio_screens_pk2`, local stand-in; not restarted, not :4400).
* Builder's test, my run at this head: **36/36, exit 0**. My keyboard walk again at 1024 (stubbed STEP_UP_REQUIRED once): the
  dialog opens with focus inside it; after Add, focus is back on "Add a passkey"; passkey sign-in 854 ms, one start on double
  click, one sign-in line; axe clean; no sideways scroll at 512.
* **Finding 1 (BR-3): fixed, root cause.** `account-page.tsx` opens `ConfirmItsYou` on STEP_UP_REQUIRED and, after the new sign-in
  (`takeWaiting` on ADD_START), says "You signed in again. Choose Add a passkey to add it now." with focus on the button, not
  replayed. Tests "R1.5 BR-3 fail (page)" (dialog, server words, nothing added) and "pass (page)" pass.
* **Finding 2 (BR-2 limit): fixed.** "R1.5 BR-2 fail (m1)": 25 tries from one fresh address, then the 26th start and a finish → 429
  TOO_MANY_TRIES in PF-4bs's words; another address still 200.
* Findings 3 and 4 fixed (focus back on both buttons, `password-sign-in.tsx` guarded by `isConnected`; the 250 ms floor asserted at
  start and at a refused finish). Finding 5 kept with a reason I accept (AG-1-42 checks the change itself; the orphan passkey signs
  nobody in). The Cognito wording question corrected in the door's header, PR body and `qa/built/PF-4bp.md`.
* In the diff, the breaker's M1 fix (`passkey-door.ts`): attempts padded to one length (both 3,247 characters, under ATTEMPT_MAX
  3,400; a Cognito Session of 2,048 still fits the 2,400 pad), decoy keeps the real field order and id length, refused finishes
  floored at 250 ms; the test pins all three. The test-file edits (`exact: true` on "Sign in", the reviewed door list, the
  controller count 4 → 5) only follow the new button and controller.
* **R2-1 Nit, focus after Cancel.** `account-page.tsx` (`Passkeys`, the `finally` focus and `ConfirmItsYou`'s `onClose`): closing
  "Confirm it's you" with Escape or Cancel leaves focus on the page frame, not on "Add a passkey" (my walk: the active element
  after Escape is the page wrapper), because the button was disabled when the dialog opened. Fix: in `onClose`, focus the button.
* Still open for the Lead (Questions above, unchanged): part 4 row; the per-email counter deviation needs the Lead's one line.

Journey score at this head: 9½/10, pass (next step obvious and error recovery now 1 each; accessibility stays ½ for R2-1).

Reviewer: Approve 9be752bc8de9d48568f3be46bf1c0cfa778ffee0

## Round 3 (fresh, whole head): `origin/main...93761559dab3166d58b55059da3bf1f674af533e`
Fresh reviewer (REVIEW.md §6, round limit reached; no earlier round on this PR) · 7 Dec 2026 · copy :4442 (`xr_studio_screens_pk2`,
PLATFORM_IDENTITY=local; not restarted, not :4400) · US$0, no model call. Risky PR (sign-in, §5).

**0 Important, 2 Nit, 0 Pre-existing.**

### What I ran
* Builder's test at this head: **39/39, exit 0** (`tests/check_pf4bp_passkey_page_browser.ts 4442 xr_studio_screens_pk2`).
* My own keyboard walk at 1024 and 512 px, an unknown non-English email, and an API probe of a person with three passkeys
  (journey report below). `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0 (G3, G6 standing counts).
* Read in full: `passkey-door.ts`, the `routes.ts` / `sign-in.ts` / `service.ts` / `platform-staff-read.ts` hunks, `passkey.ts`
  (web), `password-sign-in.tsx`, `account-page.tsx`, `step-up.tsx`, and the test.

### What held
* **Done when, pass:** register → sign out → sign in with the passkey alone (test "row's pass 1/3–3/3"; my keyboard walk the
  same, 796 ms, one start on a double Enter, still signed in after reload). **Fail:** evil.example refused in our words at the
  door (own key over evil.example rpIdHash → 401 PASSKEY_REFUSED, no token, one refusal line) and in the browser.
* **Server authorisation:** start/finish `@StaffSignIn`; add `@AnyStaff` acting only on `staffOf(r)`; `requireStepUp` in
  `addStart` and `add` before the port is asked (`passkey-door.ts:166,173`; in-process test). The local finish ties the
  credential to the sealed staff id; Cognito's runs `samePerson` then `authenticate`. Firm lock / inactive staff are refused by
  `localSessionAfterCode` as on the password door.
* **One try per attempt, no race:** nonce check, address take and nonce set are synchronous (`passkey-door.ts:139-141`, no
  `await` between), so two parallel finishes on one attempt cannot both reach the port.
* **Break r2 fixes (93761559), root cause:** decoy ids now from HMAC(email) only (`:93-104`), stable across real starts
  (test, and my probe); every attempt expires at start + CEREMONY_MS before the port, floored at 250 ms (`:138-139`, `:146`);
  the dialog's `after` words (`step-up.tsx:29,41`, default unchanged for the other three callers); focus back on Add a passkey
  after Escape/Cancel (`account-page.tsx:61`). Earlier rounds' findings 1-5 and R2-1 stay fixed.
* Words exactly concept §6 and pinned by the test; P-934 one "Passkeys" row under "Two-step sign-in", nothing else moved.

### Findings
**R3-1 Nit — residual decoy distinguisher (BR-5, "enumeration by shape").** `passkey-door.ts:97`: a decoy lists 1 or 2 ids,
a real person lists all of theirs, so 3 or more ids still mark a real staff member (my probe: a person with three passkeys
lists 3; 20 unknown emails listed `[1,1,1,1,2,2,…]`, never 3). Within the concept's own bar (BR-5 asks for "one stable fake
id"), so not blocking. Fix: draw the decoy count over 1-4 (or cap the real list sent at the same maximum and let the browser
use the resident credential), and name the remaining limit in the door's header.

**R3-2 Nit — Cognito refusal time not proved (BR-5).** `passkey-door.ts:144-149`: a real attempt's refusal waits for
Cognito's AdminRespondToAuthChallenge, a decoy's does not; the 250 ms floor hides it only while Cognito answers in under
250 ms. Cannot be measured here (the Cognito doors answer 503 until the Passkey client's secret is supplied). Fix: add it to
part 4's staging proof (concept §8): time real and decoy refusals on the real pool.

### Questions (left-out work, unchanged from round 1, for the Lead)
* Part 4: the Profile list and Remove, BR-4 MFA on/off and reset clean-up, the Cognito refresh through the Passkey client (M2),
  the real-pool half of QA-643.
* Deviation from concept BR-2 (one per-address counter, no per email+address counter) is stated in the PR body, not silent;
  on this risky PR it still needs the Lead's one-line acceptance or a concept amendment before merge.

### Not checked
A real screen reader, a real platform authenticator, Cognito, the founder's unaided walk (D17, D20). BIC: N/A (staff side).

Journey score (journey-test, reviewer role): **10/10, pass** (`journey-test-reviewer-part3-2026-12-07.md`, round 3 section).

Fresh reviewer: Approve 93761559dab3166d58b55059da3bf1f674af533e

---

## Round 4 (fresh, diff since 93761559)

Scope: only `git diff 93761559..de17e553`, the code commit answering break round 3 (R3-M1, R3-m1): `passkey-door.ts`
(decoy key injected, 1-3 ids), `platform-staff-read.ts` (`passkeyDecoyKey`), the row's test. The records commits are not reviewed.
Tested on http://localhost:4442 (db xr_studio_screens_pk2, serves de17e553, not restarted), live AI off, US$0.

**Summary: 1 Important, 1 Nit, 0 Pre-existing.** Risky PR (sign-in, LR-133 risky-PR rule).

### What the diff fixes (root cause, for the key)
* **R3-M1, first half (the decoy key was random on each server task): fixed at the root.** The key is now one injected
  provider (`platform-staff-read.ts:43-48`): HKDF-SHA256 over the key ring's oldest held version, with its own label, so
  every task and every deploy with the same ring gives the same key; adding a new ring version does not change it. Only
  retiring the oldest version changes every decoy at once (named in the comment; rare and the engineer's own act).
  Without a ring: the local secret, else random. That is acceptable, because the door answers 503 with no sealing box
  (`sealer()`), and production always has a ring (`deploy/cdk/lib/service.ts`). The HKDF output is never used as an AES
  key, so the sealing key is not reused for a second purpose.
* `@Optional() @Inject(PASSKEY_DECOY_KEY) … = randomBytes(32)`: Nest injects the provider when it is registered (it is,
  in the same feature) and the default only covers direct construction in tests. Correct.
* **R3-m1: partly fixed.** `count = 1 + pick[0] % 3` (`passkey-door.ts:102`); `pick[1+i]` stays inside the 32-byte HMAC.
  Four or more ids still mark a real person. This is the remaining part of my earlier R3-1 Nit and is not raised again.
* Live probe (one X-Forwarded-For per call): two unknown emails, each asked twice, gave the same ids and lengths each time
  (`[22,43]` / `[43,22]` chars), with the real key order `challenge, rpId, timeout, userVerification, allowCredentials`.
  Thirty unknown emails gave counts of 1, 2 and 3 (1:9, 2:10, 3:11).
* Row test: **40/40** on 3 of 4 runs. The first run ended 39/40. Its failing line was not captured because the output
  was cut. I could not reproduce it in three more runs, and it is not raised as a finding (see Not checked).

### Findings
**R4-1 Important: the second half of R3-M1 is not fixed (decoy shape is still per task, BR-5 "same shape for every email").**
Bug class: account enumeration through per-process state behind the load balancer. Root cause, unfixed:
`passkey-door.ts:106` builds a decoy from `this.shape`, which is set only by a real start on *that* task (`:123`). Before
that, the decoy uses the default shape. That shape includes `rpId` only when the port has one (`"rpId" in this.port`), and
`CognitoPasskeys` has none (`cognito-passkey.ts:66`). So on Cognito, after every deploy and on each of the 2 tasks
until a person starts a real passkey sign-in there, an unknown email's options lack `rpId` (and may not follow Cognito's
field order, which `cognito-passkey.ts:9-10` marks NOT verified), while a real person's options carry Cognito's. The
breaker named this in R3-M1 ("`shape` is per task as well … on Cognito has no rpId"). The diff answers only the key. It
cannot be seen on this local copy, because `LocalPasskeys` has `rpId`.
Fix (either): (a) build the default from what every task already knows. Give `CognitoPasskeys` the pool's relying-party
id (config) and send the default in the same field order as Cognito's answer, so no real start is needed. Or (b) send a
real-shaped answer for every email by building the decoy from a fixed template that the real answer is also normalised
to (re-keyed in one order, `rpId` always present). (c) If the Lead accepts it for this PR, write a one-line reason (for
example: Cognito options are unverified until part 4's staging proof; add the per-task shape check to that proof,
concept §8). Under LR-133 that also clears it.

**R4-2 Nit: the new test does not test the fix.** `tests/check_pf4bp_passkey_page_browser.ts:211-216` gives two doors
the *same* `randomBytes(32)` and checks that they agree, which holds by construction. Nothing checks that
`passkeyDecoyKey` (`platform-staff-read.ts:43`) gives the same non-random key on two loads with one ring, or that it
differs from the ring key itself. Bug class: test that cannot fail. Fix: export the factory (or move it next to
`PASSKEY_DECOY_KEY`) and assert that two calls with one `PLATFORM_SECRET_BOX_KEYS` give equal keys, that a ring with a
newer version added gives the same key, and that the key is not the ring key.

### Not checked
Cognito (the doors answer 503 here without the Passkey client secret), so R4-1 is shown from the code, not measured. I
could not restart, so I did not see two real processes or a restart; key equality across loads rests on the code (HKDF
is deterministic). The one-off 39/40 first run. A real screen reader, a real authenticator, the founder's walk (D17, D20).

Journey score (journey-test, reviewer role): **10/10, pass**. The diff changes no page. The scripted journeys pass 40/40,
the live decoy probe holds, and the criteria are as in round 3 (`journey-test-reviewer-part3-2026-12-07.md`, round 4 section).

Verdict: Block. To fix: R4-1 (or the Lead's one-line reason under LR-133).

Fresh reviewer: Block de17e5537c8922b4df0c6306a05d0ffe9e885a8a

---

## Round 5 (fresh, diff since de17e553, after the Lead's acceptance of R4-1)

Scope: only `git diff de17e553..9089edfc` (REVIEW.md round-2 rule, diff only). No app copy started; none needed.

**Summary: 0 Important, 1 Nit, 0 Pre-existing.** Risky PR (sign-in, LR-133 risky-PR rule).

### The diff is records only
Five files, all under `product/`: the PR body and the new `pr-comments.md` (`product/qa/reviews/`), `break-part3.md`,
`journey-test-reviewer-part3-2026-12-07.md` and this file. `git diff de17e553 HEAD -- …/prototype` is empty: no code,
test or app file changed, so the code at the head is the code reviewed in round 4.

### Earlier Important
* **R4-1 (Cognito decoy before a task's first real start has no `rpId`): resolved by the Lead under LR-133.** On #5767:
  "Lead accepts R4-1 for part 3: Cognito passkeys are off (503) until part 4; the decoy's Cognito shape is checked in part
  4's staging proof." That is the one-line reason option (c) asked for. The PR body's Questions now names this check
  for part 4's staging proof, with R3-2's refusal timing and break R3-m1's 4+ ids. The code is unchanged, so the gap is
  still at `passkey-door.ts:106` (default shape, `rpId` only when the port has one). It is accepted, not fixed, and the
  records say so.
* R4-2 Nit: kept with a reason in the PR body (the breaker ran `passkeyDecoyKey` by hand in two processes,
  break-part3.md round 4). Not raised again.

### The records match the code
* PR body, break R3-M1: the key is injected (`PASSKEY_DECOY_KEY`) and derived by HKDF with its own label from the oldest
  held ring version (`platform-staff-read.ts:45`); decoys list 1 to 3 ids (`passkey-door.ts:101`). True.
* The new mutation line ("passkey-door.ts ignores the injected decoy key → the break r3 M1 line fails"): the test
  (`check_pf4bp_passkey_page_browser.ts:211-216`) builds two doors with one key, so a door that uses its own random key
  makes `ta !== tb`. The claim holds. I did not run the mutation.
* Round 4 summaries (breaker Approve with 2 Minor, fresh reviewer Block with 1 Important and 1 Nit) and the
  `pr-comments.md` ladder match `break-part3.md` and this file. The 40/40 at de17e553 matches both round 4 records. The
  journey record's round 4 section repeats the one-off 39/40 first run, as this file does.

### Findings
**R5-1 Nit (stale record): the PR body still calls R4-1 open.** `claude-screens-passkey-page.pr-body.md:73` reads
"Open: … the lane stopped … and asks the Lead", and `pr-comments.md` comment 2 asks for the acceptance that the Lead
has since posted. Bug class: a record lagging the state (written before the Lead's comment, not false at the time).
Fix: on the next records touch, change line 73 to "Accepted by the Lead for part 3 (#5767); check in part 4's staging
proof". It does not block: the Lead's comment on the PR is the record of truth.

### Not checked
Code behaviour (unchanged since round 4, see round 4's Not checked); the mutation line was not run; Cognito.

Journey score (journey-test, reviewer role): **10/10, pass**, unchanged. The diff changes no page or code, so the
round 3 and round 4 journeys stand (`journey-test-reviewer-part3-2026-12-07.md`).

Verdict: Approve. No Important is open: R4-1 is resolved by the Lead's one-line acceptance (LR-133), and R5-1 is a Nit.

Reviewer: Approve 9089edfc4f37e7cc8d8677ac5d11cbf0aa0c92d2
