Title: screens: R1.5 — PF-4bp part 3: Sign in with a passkey, and Add a passkey in My account › Profile

Shared contract: none changed. `api/src/platform/identity/session/sign-in.ts` opens four of `SignInDoor`'s helpers to the new passkey door (person, personOf, refusedLine, samePerson; no behaviour change) and `PlatformIdentity.localSessionAfterCode` takes an optional `via` for its sign-in line (default unchanged). No migration.

## Explainer
What changed: a staff member can now add a passkey in My account › Profile (a "Passkeys" row beside "Two-step sign-in", P-934: no new card), sign out, type their email on the sign-in card and choose **Sign in with a passkey**: their fingerprint, face or device PIN signs them in without password or code. A passkey made for another site is refused in our words.
Why: R1.5's passkey clause (PF-4bp part 3; parts 1-2, the pool pin and PasskeyPort, merged in #5587). Concept `product/screens/PF-4bp/concept.md` r2.1 (§3 rules, §4 layout, §5 contract, §6 words).
What could break: the sign-in card gains a button under the password form (hidden where the browser has no WebAuthn), and Profile gains one row; the password and code doors are unchanged. On Cognito the passkey doors answer 503 until the Passkey client's secret is supplied (part 2's setting), and a passkey session there gets no refresh cookie yet, so a reload, a new tab or the hour's end asks the person to sign in again (see Questions).

## What and why
PF-4bp part 3, the page half: the HTTP doors around part 2's PasskeyPort (the module card said "No route yet: the doors are the next PR") and the two screens.
* API, `identity/session/passkey-door.ts` + `PlatformPasskeyController` (routes.ts), registered in `features/platform-staff-read.ts` with `PASSKEY_PORT` (LocalPasskeys on localhost or STUDIO_PUBLIC_URL; CognitoPasskeys from the loader):
  * `POST /api/platform/session/passkey/start {email}` → `{attempt, options}`; an unknown email or a person with no passkey gets decoy options of the same shape (BR-5), every answer no sooner than 250 ms (Sample).
  * `POST /api/platform/session/passkey {attempt, credential}` → `{token, tokenType, expiresIn}` (+ the refresh cookie on the stand-in); refused → 401 PASSKEY_REFUSED in our words; used or old attempt → 401 ATTEMPT_EXPIRED; 25 tries per address per 15 minutes then 429 (the password door's Sample number).
  * `POST /api/platform/me/passkeys/start` and `POST /api/platform/me/passkeys {credential}` → 201; both need a sign-in in the last 5 minutes (BR-3, `requireStepUp`).
  * Audit lines (BR-6): `platform.staff.passkey_added`, `platform.staff.passkey_refused`, the stand-in's sign-in line saying "passkey, local stand-in", Cognito's `platform.staff.passkey_sign_in`; a refused passkey sign-in writes `sign_in_refused` (passkey refused). No credential id, challenge or email in any line.
* Web: `modules/platform/passkey.ts` (WebAuthn JSON ↔ ArrayBuffer by hand, no package; the words), "Sign in with a passkey" in `password-sign-in.tsx`, the Passkeys row in `account-page.tsx`.

## Plan
1. Doors (start, finish, add start, add) on the port, sealed attempt of its own purpose, decoys, limits, step-up, audit. ✔
2. The page: the button (BR-1: only with WebAuthn), the Profile row and its words. ✔
3. The row's browser test with Chrome's virtual authenticator, the door's fail tests, mutations. ✔
4. Review; PR body; qa/built.

## Done when; stop after 3 tries on any one failing check
Done when: a browser test with a virtual authenticator registers, signs out and signs in with the passkey (pass); a passkey from another relying party is refused in our words (fail); QA-643 re-tested; the reviewer approves.
* **Pass:** `tests/check_pf4bp_passkey_page_browser.ts` "R1.5 row's pass, 1/3 · 2/3 · 3/3": password + code → Profile › Add a passkey (Chrome's CDP virtual authenticator, user verification on; one resident credential for localhost) → Sign out → email → Sign in with a passkey → My account shows the person.
* **Fail:** the same file, "R1.5 row's fail (browser)": an authenticator holding only an evil.example passkey → "No passkey for that email on this device, or the sign-in was cancelled. Try again, or sign in with your password.", nothing signed in; and "R1.5 row's fail (BR-5, M4)": an assertion signed by the person's own registered key over evil.example's rpIdHash → 401 PASSKEY_REFUSED "That passkey isn't one you added to ExpatReady. …", no token, no cookie, one refusal line, no sign-in line.
* **QA-643 re-tested (local half):** a passkey counts as both steps only with user verification: part 2's port contract refuses `uv: false` (`check_pf4bp_passkey_port.ts`), and this PR's browser test signs in with a UV authenticator. The real-pool half (MULTI_FACTOR_WITH_USER_VERIFICATION on staging) is the staging proof, after merge, with the founder's yes (concept §8).

Mutation: passkey-door.ts finish without the "passkey, local stand-in" via -> "R1.5 pass (BR-2) … one sign-in line saying passkey" and "the passkey sign-in wrote its sign-in line" fail (25/29, exit 1)
Mutation: passkey-door.ts add without requireStepUp -> "R1.5 BR-3 fail: a sign-in older than 5 minutes cannot start or finish adding a passkey" fails (exit 1)
Mutation: account-page.tsx InvalidStateError not mapped -> "R1.5 fail: adding a second passkey on the same device … said in our words" fails (exit 1)
Mutation: password-sign-in.tsx passkey button shown without WebAuthn -> "R1.5 BR-1 fail: without WebAuthn the passkey button is not offered" fails (27/28, exit 1)
Mutation: passkey-door.ts seal without the padding -> "R1.5 BR-5 (break r1 M1): the decoy is not told apart by its attempt's length …" fails (attempt 297 vs 127; 35/36, exit 1)
Mutation: passkey-door.ts without the ceremony expiry (break r2 M1) -> "R1.5 BR-5 (break r2 M1): after the ceremony's 5 minutes a real attempt and a decoy both answer ATTEMPT_EXPIRED …" fails (exit 1)
Mutation: passkey-door.ts ignores the injected decoy key (a random key per task, break r3 M1) -> "R1.5 BR-5 (break r3 M1): two server tasks with the shared decoy key …" fails (exit 1)
Mutation: passkey-door.ts one try per attempt removed -> not caught: PasskeyPort's own one-try-per-challenge answers the same 401 ATTEMPT_EXPIRED (defence in depth, said here, not hidden)

## Checks
* `tsx --tsconfig api/tsconfig.json studio/tests/check_pf4bp_passkey_page_browser.ts 4441 xr_studio_screens_pk` on a fresh isolated copy (PLATFORM_IDENTITY=local): 29/29 at c783e3e9d (twice); after review r1, 34/34 at 43c035eb2; after the breaker's M1, 36/36 on a fresh copy (:4442); after break r2, 39/39 at 93761559d; after break r3, **40/40, exit 0** at de17e5537 (:4442, restarted on that code); check_pf4bp_passkey_port 39/39, check_forms_qa53 53/53, check_pf4b_session_reads 57/57, check_pf4bs_sign_in 96/96 again (`run-suites.sh --only`, exit 0).
* `run-suites.sh --changed origin/main..HEAD` selects nearly every suite (identity/service.ts is shared), so per `/next` §4 the suites of the touched files ran by their usage lines (`run-suites.sh --only`): check_pf4bp_passkey_port 39/39, check_pf4bs_sign_in 96/96, check_pf4bs_callback 34/34, check_pf4br_refresh 76/76, check_pf4br_web_refresh 40/40, check_pf28_inputs 51/51, check_pf12b_doors 33/33, check_pf1_module_routes 28/28, check_pf8cs_smoke_signin 26/26; after the fixes below check_forms_qa53 53/53, check_pf4b_session_reads 57/57, check_pf4bs_signin_page_browser 32/32, check_pf6a_frame_browser 52/52. check_pf4_identity failed under `--only` only because the runner renames its copy and the suite reads a fixed database name unless STUDIO_DB is set (not this change); by its own usage line: **120/120**. The other browser suites run in the PR's own check.
* First run's real failures, fixed: (1) check_forms_qa53's reviewed list of sign-in doors now names the two passkey doors (503 PASSKEYS_NOT_SET_UP on its copy, which has no PLATFORM_IDENTITY); (2) check_pf4b_session_reads counts five controllers; (3) **91 clicks in 66 test files** used `getByRole("button", { name: "Sign in" })`, which now also matches "Sign in with a passkey" (Playwright matches a substring): each is now `exact: true` (the stand-in's own button, what they meant), a mechanical change in test files only.
* `npx tsc --noEmit -p web`: exit 0. `tsc -p api/tsconfig.check.json`: no error in a changed file (the known errors in other tests only).
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.
* Walk at 1440 (the test's own steps, screenshots kept on this copy under `product/screens/PF-4bp/screenshots/`): sign-in card with the button and the no-email words; Profile after "Passkey added."; axe clean at 1440 (sign-in card, Profile) and 375 (sign-in card), no sideways scroll at 375, no page error.

## Review findings, each answered once
Round 1, screen-reviewer on c783e3e9d (`product/screens/PF-4bp/review-part3.md`): Changes, 2 Important, 3 Nit.
* **I1 (BR-3: an old sign-in got only red words, no Confirm it's you): fixed in 43c035eb2.** STEP_UP_REQUIRED opens the existing `ConfirmItsYou`; after signing in again the page says "You signed in again. Choose Add a passkey to add it now." and focuses the button (not replayed: a browser may open the passkey dialog only from a click). Fail and pass tests: "R1.5 BR-3 fail (page)" and "R1.5 BR-3 pass (page)" (the server's 401 stubbed for one answer: the copy's clock cannot move).
* **I2 (the 429 limit had no test): fixed in 43c035eb2.** "R1.5 BR-2 fail (m1)": 25 tries from one fresh address, the 26th start and a finish → 429 TOO_MANY_TRIES in words; another address still 200.
* N3 (focus lost after the answer): fixed in 43c035eb2, focus back on Add a passkey and on Sign in with a passkey; test "R1.5 (review N3)".
* N4 (the 250 ms floor untested): fixed in 43c035eb2, "R1.5 BR-5: a known and an unknown email each take at least 250 ms".
* N5 (the step-up also runs at the finish, so a dialog left open past 5 minutes leaves a passkey on the device the server never recorded): kept on purpose: the change itself must be checked (AG-1-42), and such a passkey signs nobody in (it is refused as unknown); the page says "That passkey could not be added".
* Reviewer's question on the Cognito wording: corrected in 43c035eb2 (body, `qa/built/PF-4bp.md`, the door's header): a reload, a new tab or the hour's end asks the person to sign in again until part 4.
Round 1, screen-breaker on c783e3e9d (`product/screens/PF-4bp/break-part3.md`): Changes, 2 Major, 4 Minor, 3 Nit.
* **M1 (a decoy told apart by its attempt's length 127 vs 297, its fields' order and its credential id's length): fixed in 74a53d05d.** Every attempt's sealed text is padded to one length (ATTEMPT_PAD 2,400), the decoy keeps the last real answer's field order and id length, and every refused finish answers no sooner than 250 ms (the breaker measured 4 ms decoy vs 12 ms real). Tests: "R1.5 BR-5 (break r1 M1): … attempt's length, fields' order, credential id's length" and "… a refused finish takes at least 250 ms, real attempt or decoy". Mutation below.
* M2 (no Confirm it's you): the reviewer's I1, fixed in 43c035eb2.
* Minor, focus lost: the reviewer's N3, fixed in 43c035eb2.
* Minor, no per email + address counter: said under Deviations, for the Lead's one line.
* Minor, a passkey left on the device when the 5 minutes end during the dialog: the reviewer's N5, kept with the reason above.
* Minor, refusal lines written by an unsigned caller into the person's firm: as the password door does for a wrong password (QA-833), below the per-address limit; kept.
* Nits kept with reasons: the password is emptied when the passkey is used (it is never kept past a sign-in door, as the password step); every browser error other than InvalidStateError shows the no-passkey words (they say what to do next in every case); the stand-in's passkey token carries amr pwd+otp (the stand-in's one shape for a two-step session; Cognito sets its own).
Round 2 on 9be752bc8: screen-reviewer **Approve** with 1 Nit; screen-breaker Changes, 1 Major, 2 Minor.
* **R2-M1 (three ways left to tell a decoy apart: its id length followed the last real start, cut at 32 bytes; a decoy always listed one id; an old real attempt answered ATTEMPT_EXPIRED in 8 ms, a decoy PASSKEY_REFUSED in 252 ms): fixed in 93761559d.** A decoy's ids (1 or 2; 16, 20, 32 or 64 bytes each, Sample lengths) are fixed per email by its HMAC, never by a real start, made without a cut; every attempt, real or decoy, expires CEREMONY_MS (5 min) after its start before the provider is asked, and an expired answer also waits 250 ms. Tests: "R1.5 BR-5 (break r2 M1): an unknown email's decoy ids are the same on every start …" and "… after the ceremony's 5 minutes a real attempt and a decoy both answer ATTEMPT_EXPIRED, each ≥250 ms" (in process: the copy's clock cannot move). Mutation below.
* R2-m1 (the dialog said the change is sent once more, but Add a passkey is not resent): fixed in 93761559d. `ConfirmItsYou` takes an `after` sentence (default unchanged for the pages that do resend); here "After you sign in, choose Add a passkey again."
* R2-m2 and the reviewer's Nit R2-1 (Escape or Cancel left focus on the page): fixed in 93761559d, focus back on Add a passkey. Test "R1.5 BR-3 (break r2 m1, m2) …".
Round 3 (the review limit, REVIEW.md §6): a fresh reviewer on the whole head 93761559d: **Approve**, 2 Nit; the breaker on the diff since 9be752bc8: Changes, 1 Major, 1 Minor.
* **Break R3-M1 (the decoy key was random per server task: with two tasks behind the load balancer one unknown email's decoy changed between requests, and every deploy changed them all): fixed in de17e5537.** The key is injected (PASSKEY_DECOY_KEY), derived by HKDF with its own label from the secret-box key ring's oldest held version, the same on every task and across deploys (it changes only when the engineer retires that version); on a local server from the local secret; random only for a local process with neither. Test "R1.5 BR-5 (break r3 M1): two server tasks with the shared decoy key give one unknown email the same decoy ids". Mutation below.
* Break R3-m1 and the reviewer's Nit R3-1 (a person with 3 or more passkeys lists more ids than a decoy): decoys now list 1 to 3. A person with more still lists more; the real list is Cognito's own and cannot be capped here. Kept with that reason, for part 4.
* The reviewer's Nit R3-2 and the breaker's note (on Cognito a real refusal waits for Cognito, and before a task's first real start a decoy has the default shape, which may differ from Cognito's): cannot be measured without the pool; added to part 4's staging proof (Questions).
* Round 4: the fresh reviewer and the breaker on the diff since 93761559d.

## Deviations (said, not silent)
* Limits: the passkey door keeps its own per-address counter at the password door's number (25 per 15 minutes) instead of sharing the password door's counters (concept m1 says "its counters"): a passkey cannot be guessed, so a shared counter would only let wrong passwords lock passkeys out. Say if you want them shared.
* The Profile row adds only; the list of passkeys and Remove (concept §4) are not here: part 4 (Questions).

## Questions
For the tech lead, a merge-order note: open #5621 and #5593 each add one non-exact `getByRole("button", { name: "Sign in" })`; after this PR merges, that click is ambiguous on the sign-in card. Recommend they add `exact: true` (one word each) when they next merge main.

Question for the tech lead (recommendation first): **a part 4 row for what the concept names and this PR leaves out**, each needing the Cognito half: (1) the Profile list and Remove (ListWebAuthnCredentials, DeleteWebAuthnCredential with the person's token; PasskeyPort gains list and remove, both adapters, the contract); (2) BR-4, passkey MFA on and off and the reset clean-up (M3); (3) the refresh cookie through the Passkey client with SECRET_HASH (M2: today a Cognito passkey session gets no cookie, so a reload, a new tab or the hour's end asks the person to sign in again). Recommend one row, 2 PRs (port + API, then the Profile list), runtime lane; R1.5's passkey clause then needs the staging proof (concept §8) for "on the real pool"; that proof also times a real and a decoy refusal against the pool and compares a decoy before a task's first real start with Cognito's own options (review R3-2, break r3), and decides whether a person with 4 or more passkeys needs the decoy count widened (break R3-m1). No `Completes: R1.5` here for that reason.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (only the PF-4bp row), open PRs (41 open: none on passkeys besides qa's #5753, which asks for this part), main's code at b996ab692 (`passkey` in api/web/tests: part 2's port, contract and fixtures only; no route, no web file) and qa/BUGS.md (QA-643 only); none.
Docs read: none (no new library API: WebAuthn is the browser's own `navigator.credentials` per W3C WebAuthn L3, read for part 2; Chrome DevTools Protocol `WebAuthn.enable`, `addVirtualAuthenticator`, `addCredential`, `getCredentials` through Playwright's `newCDPSession`, as pinned Playwright exposes them; no package added).
Cost: US$0 (no model call; live AI off; no priced button). Context share: about 45% of this session.
On the demo: at :4400 open My account › Profile, sign in with the Sample password and code, choose Add a passkey (a device with a fingerprint, face or PIN, on http://localhost), sign out, type the email and choose Sign in with a passkey. The stand-in keeps passkeys in memory: a restart forgets them.
Card unchanged: the row's items are in `api/src/platform/MODULE.rows/PF-4bp.md` (part 3 lines added) and the new `web/src/MODULE.rows/PF-4bp.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowr83m49HDtSkH7V5f
