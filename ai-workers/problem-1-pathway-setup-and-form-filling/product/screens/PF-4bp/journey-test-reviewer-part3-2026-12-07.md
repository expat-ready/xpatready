# PF-4bp part 3 journey test (reviewer role), 7 Dec 2026

Head `c783e3e9ddf68cace9be82a8c1e186f80281caa0` · copy :4441 (`xr_studio_screens_pk`, PLATFORM_IDENTITY=local) · headless Chromium with
Chrome's virtual authenticator (CDP WebAuthn, user verification on) · US$0. Review: `review-part3.md` (findings are numbered there).

## Journeys (persona: a case officer, newly invited)
1. **Main:** "I want to sign in with my fingerprint next time." Password + set-up code → My account › Profile › Add a passkey →
   Sign out → type email → Sign in with a passkey. Held: "Passkey added." (95 ms), one passkey on the device, signed in with the
   passkey alone (840 ms), one sign-in line "(passkey, local stand-in); their older session was ended"; still signed in after reload.
   Walked **keyboard only at 1024 px**: Tab order Email → Password → Next → Sign in with a passkey.
2. **Alternate:** the builder's test at 1440 and 375 (29/29, my run): the same journey, axe clean.
3. **Empty:** no email, then Sign in with a passkey → "Type your email first, then choose Sign in with a passkey.", focus on Email.
4. **Error, another site's passkey:** an authenticator holding only an evil.example passkey → "No passkey for that email on this
   device, or the sign-in was cancelled. Try again, or sign in with your password.", nothing signed in (test).
5. **Error, unknown and non-English email** (`zoë@exämple.com`): the same words, nothing signed in (decoy refused). 330-character
   email: "One field needs a change: email: This is too long: at most 320 characters. Nothing was saved."
6. **Recovery, sign-in older than 5 minutes** (server answer stubbed): Profile shows "Confirm it's you: sign in again, then try once
   more…" in red, with no Confirm it's you dialog and no Sign in again button; the person is left to find Sign out (finding 1).
7. **Already on this device:** Add again → "This device already has a passkey for your account.", nothing added (test).
8. **Wrong role / no session:** POST me/passkeys/start with no session → 401 (test).
9. **Double click** on Sign in with a passkey: one start sent, one sign-in line.
10. **Screen sizes:** no sideways scroll at 512 px (1024 at 200 %) on the sign-in card and Profile; 375 (test).

## Data underneath
One `platform.staff.passkey_added` line; one `platform.staff.sign_in` per passkey sign-in, older session ended (AG-1-55); refusals
write `sign_in_refused` / `passkey_refused`; no email or credential id in any line (test). Roles: add acts only on the caller's own account.

## Findings (detail in review-part3.md)
* Finding 1 (Important): step-up dead end in Profile, concept BR-3's "Confirm it's you" ask missing.
* Finding 3 (Nit): focus falls to `<body>` after Add a passkey and after a passkey refusal.
* Console: only the expected 401 (my stub) and 422 (330-character email) resource lines; no page error.

## Score: 8/10, pass (no 0)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journey 1, keyboard only |
| Next step obvious | ½ | journey 6: no way forward from the step-up words |
| Plain words | 1 | every refusal word-for-word concept §6 |
| Feedback and state | 1 | busy buttons, read-only fields, live region |
| Correct data | 1 | one line each, older session ended |
| Error recovery | ½ | journey 6 |
| Accessibility and screen sizes | ½ | axe clean at 375/1024/1440; focus lost (finding 3) |
| Speed | 1 | add 95 ms, passkey sign-in 840 ms |
| Visual quality | 1 | "or" rule and secondary key button under Next, team look (screenshots at 512 and 1024) |
| Trust and sources | 1 | no AI; local stand-in labelled Sample |

To raise it: fix finding 1 (next step, recovery → 1 each), then finding 3 (accessibility → 1).

## Not tested
A real screen reader, a real platform authenticator, Cognito (503 until the Passkey client secret is supplied), an intended
user's unaided walk (D17, D20 stay with the founder). JOURNEY_STRICT LCP/CLS not measured (my walk was a scratch script).

## Round 3 (fresh reviewer, whole head `93761559dab3166d58b55059da3bf1f674af533e`), copy :4442, 7 Dec 2026
Journeys walked again in a scratch Playwright script (not committed; Chrome's virtual authenticator, UV on), keyboard only:
1. New staff member at 1024 px: Tab ×3 to Email, password, Enter, set-up code, Enter → signed in. Profile: 31 Tabs to "Add a
   passkey", Enter → "Passkey added." in 36 ms, focus back on the button, one credential, axe clean.
2. Sign out (keyboard) → Email → 3 Tabs to "Sign in with a passkey" → Enter pressed twice → signed in in 796 ms, one start sent;
   reload keeps the session.
3. 512 px (1024 at 200 %): Profile and the sign-in card, no sideways scroll; axe clean on the sign-in card.
4. Unknown non-English email (`niemand-ü-…@exämple.de`) on an empty device: §6's no-passkey words in 328 ms, focus back on the button.
5. BR-3 step-up dialog, Escape, Sign in again: covered by the builder's test at this head (39/39, my run), not re-walked.
6. Data: three passkeys added for one person by the API: start lists 3 ids; 20 unknown emails list 1 or 2 (round-3 Nit R3-1).
No page error in any run.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journeys 1-2 |
| Next step obvious | 1 | step-up dialog's `after` words; "You signed in again. Choose Add a passkey…" |
| Plain words | 1 | concept §6 words, pinned by the test |
| Feedback and state | 1 | busy buttons, live region, one start on double Enter |
| Correct data | 1 | one added / sign-in line each, older session ended (test) |
| Error recovery | 1 | step-up, refusals all leave a next step |
| Accessibility and screen sizes | 1 | focus kept after add, refusal and Escape; axe clean 375/1024/1440; 512 no scroll |
| Speed | 1 | add 36 ms, passkey sign-in 796 ms (250 ms floor included) |
| Visual quality | 1 | unchanged from round 1 |
| Trust and sources | 1 | no AI; Sample numbers labelled |

**Score 10/10, pass.** Not tested: as above (screen reader, real authenticator, Cognito, the founder's walk D17/D20).

## Round 4 (fresh, diff since 93761559, head de17e553)
Server-only diff (shared decoy key, 1-3 decoy ids); no page changed, so the round 3 journeys and scores stand.
* Scripted journeys: row test 40/40 (3 of 4 runs; the first ended 39/40, the failing line was not captured or reproduced).
* Break pass (live :4442, US$0): an unknown email asked twice from two addresses gave the same decoy ids and lengths; the real key
  order holds; 30 unknown emails gave 1-3 ids. From the code, not measured: on Cognito a task's decoys lack `rpId` until
  its first real start (review-part3.md R4-1, Important).
* Score unchanged: **10/10, pass** (this table scores the staff's journey; R4-1 is a security finding carried in the review).
Not tested: Cognito, two real processes, a screen reader, a real authenticator, the founder's walk (D17, D20).
