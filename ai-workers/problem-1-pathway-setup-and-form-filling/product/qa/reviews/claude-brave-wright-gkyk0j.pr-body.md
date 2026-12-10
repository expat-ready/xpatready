Title: runtime: PF-4bp-su (R1.5) — "Confirm it's you" signs in again through the active identity port (password then code on Cognito)

**Identity path: the Lead reads the diff first (P-823).** No migration. No shared contract changed (`contracts/` untouched; no API change). Web: `modules/platform/staff/step-up.tsx`, `modules/platform/password-sign-in.tsx` (one optional prop). Tests: one new browser check, three lines added to `check_pf4bs_sign_in.ts`.

## Explainer
What changed: on staging (Cognito), "Confirm it's you" → "Sign in again" answered "Not signed in. The local sign-in stand-in is off on this server (PLATFORM_IDENTITY is not local)", so Add passkey and Remove passkey could never step up there (Desk 22's staging walk, 10 Dec 12:3x IST). The dialog always called the local stand-in's route, `POST /api/platform/session/local` (`api/src/platform/identity/service.ts:200`, LOCAL_SIGN_IN_OFF off the stand-in).
Now "Sign in again" first reads `via` from `GET /api/platform/me` (the identity port that verified this session):
* `local`: as before, the stand-in's route (unchanged).
* anything else (Cognito): the dialog shows the sign-in page's own form, password then the 6-digit code (`PasswordSignIn`, the part 2a doors behind SignInPort, the same doors the sign-in page uses), with the email fixed (read-only) to the person's own. A wrong password or code is refused in the doors' words inside the dialog. The right code gives a new session (and the refresh cookie, as the sign-in page does); the page opens again under it and, as before, says "You signed in again. Choose Add a passkey to add it now." (Remove and other changes are sent once more, as before). Cancel clears the waiting change. The stand-in's route is never called.
The server already did the right thing on Cognito: a Cognito access token's `auth_time` is the new sign-in, which `requireStepUp` (5 minutes) reads; proven here on the recorded fake.
Why: R1.5's Add/Remove passkey must work on staging; the row: "Route the step-up through the active identity port."
What could break: the stand-in's Sign in again (kept; `check_pf4bp_passkey_page_browser.ts`, `check_pf6_staff_browser.ts` run below), the sign-in card's form (one optional prop; with no `email` it is unchanged).

## Plan
1. `ConfirmItsYou`: read `via`; off the stand-in show `PasswordSignIn` with the person's email fixed (done, c426fa6a1f). 2. `PasswordSignIn`: optional `email` (read-only) and heading level 3; the "First time here?" line hidden when the email is fixed (done). 3. Tests: the browser check and the Cognito-fake lines (done). 4. Touched suites, walk at 1440 px, a fresh reviewer on the exact head.

## Done when; stop after 3 tries on any failing step, then "Question for the tech lead"
* With the Cognito fake: step-up with password then code succeeds and unlocks Add passkey: `tests/check_pf4bs_sign_in.ts` "R1.5 PF-4bp-su pass: password then code on Cognito gives a new token that passes step-up (Add passkey unlocked) as the same person" (recorded fake Cognito, our guard's CognitoIdentity verifying its token, `requireStepUp`); and in the browser `tests/check_pf4bp_su_step_up_browser.ts` "R1.5 PF-4bp-su pass: after Sign in again, Add passkey is unlocked: the server's own step-up passes and the passkey is added".
* A wrong code is refused in words: `check_pf4bs_sign_in.ts` "R1.5 PF-4bp-su fail: … a wrong code at the sign-in again is refused in words (401 CODE_REFUSED, no token)" and the browser's "R1.5 PF-4bp-su fail: a wrong code at Sign in again is refused in words, focus back on the code, the dialog still open, nothing added" (also a wrong password).
* The local stand-in path still works locally: `tests/check_pf4bp_passkey_page_browser.ts` "R1.5 BR-3 pass (page): after signing in again the page asks to choose Add a passkey again" (unchanged, run here: 42/42).
* Then on staging: the desk's walk does step-up then Add passkey with no fresh full sign-in (after the next staging deploy; not a merge gate).

Mutation: the dialog calling the local route on Cognito (`if (me.via !== "local")` → `if (false)`) → `check_pf4bp_su_step_up_browser.ts` fails: "R1.5 PF-4bp-su pass: on Cognito, Sign in again shows the sign-in page's password step …" FAIL `{"shown":false,"localCalls":1}`, 1/2 passed, exit 1. On the server side, `check_pf4bs_sign_in.ts` "R1.5 PF-4bp-su fail (the old path)" pins that the local route answers 403 LOCAL_SIGN_IN_OFF on Cognito.

## Checks and results
* `check_pf4bs_sign_in.ts` (scratch database, recorded fake Cognito): exit 0, 99/99, the three PF-4bp-su lines PASS.
* `check_pf4bp_su_step_up_browser.ts` on an isolated copy (`runtime_su`, :4431, `PLATFORM_IDENTITY=local`, started and stopped in the same command): exit 0, 8/8 (axe clean at 1440 on the dialog with the password step). How it stands in for Cognito: the copy runs the stand-in, so the page is given the two answers a Cognito server gives differently (`/platform/me` with `via: "cognito"`; `/platform/session/local` 403 LOCAL_SIGN_IN_OFF); the password and code doors are the copy's own, the same doors on both adapters (SignInPort; their Cognito adapter is the server-side line above).
* `check_pf4bp_passkey_page_browser.ts` (the stand-in's Sign in again) on the same copy: exit 0, 42/42.
* `run-suites.sh --changed origin/main..HEAD` selects 343 suites (`password-sign-in.tsx` is in the shell around every page), so per `/next` §4 the touched files' suites ran: `run-suites.sh --only "check_pf4bs_sign_in.ts check_pf4bp_su_step_up_browser.ts check_pf6_staff_browser.ts check_pf4bs_signin_page_browser.ts check_pf4bs3b_set_password_page.ts check_pf6a_frame_browser.ts check_pf4bp_passkey_page_browser.ts"` at 91507f60df: exit 0 (42/42, 8/8, 26/26, 99/99, 32/32, 93/93, 52/52).
* `graph.mjs --check`: exit 0 (G1 0, G2 0, G4 0, G5 0) · `count-any.mjs --against origin/main`: 413, the same as the base · `tsc --noEmit` (web): exit 0 · `module-cards.py tree`: 21 FAIL lines, all on main already (none names this row's fragment) · `pr-body-check.py`: exit 0.
* Walk at 1440 px: the browser check walks it (11 lines since round 1; sign in → My account › Profile → Add a passkey → Confirm it's you → Sign in again → password → code → "You signed in again" → Add a passkey → Passkey added.).

Duplicate check: searched BACKLOG.md (PF-4bp-su row only, line 1931), history/BACKLOG-done-*.md (PF-6 part 2a built the dialog on the stand-in, "the provider's own sign-in page is the identity join's"; no row routed it through the port), qa/BUGS.md (none for step-up on Cognito), open PRs (none touching `staff/step-up.tsx`), main's code (`ConfirmItsYou` called only `useLocalSignIn`); none.
Docs read: none (no new library API; Playwright `route.fetch`/`fulfill` and CDP WebAuthn as the repo's tests already use them).
Card: `web/src/MODULE.rows/PF-4bp-su.md`.

On the demo: sign in on :4400 with password and code → My account › Profile → Add a passkey; on the demo (stand-in) the dialog still signs in again by the stand-in's route. The Cognito form shows on staging.
Cost: US$0 (live AI off, no paid call). Context share: about 40%.

## Review round 1 (a fresh reviewer on 91507f60df6b5b59427004624235ecc8fecdb8f2): Changes, 2 Important, 2 Nit
* **I1 (stale state leak), fixed in e11a75bae9:** the waiting change outlived the dialog and could be sent by the next person to sign in on the tab (another Admin through the form with the email unlocked in the page, or on the sign-in card after the session ended), on Team › a person, whose panel keys it by the target. Now the waiting change records who asked (`staffScope()`, a one-way hash of the person) and `takeWaiting` drops it unsent unless the same person is signed in; the dialog unmounting with the form open and no session clears it too. Fail test first: `check_pf4bp_su_step_up_browser.ts` "R1.5 PF-4bp-su fail (review r1 I1): another Admin signing in through Confirm it's you never sends the first Admin's waiting role change" (mutation: the asker check removed → FAIL `{"sent":1,"roles":"CASE_OFFICER,READ_ONLY"}`, 9/10, exit 1).
* **I2 (test proves nothing), fixed in e11a75bae9:** the Cancel proof is now on a remount: Team › a person → change a role → Confirm it's you → Sign in again → Cancel → close the panel → open the same person again: no PATCH, the role unchanged. Mutation: `if (provider) waiting = null` removed from `close()` → that line FAILs `{"sent":1}` (9/11, exit 1). The account-page Cancel line stays, reworded: that page is kept alive, so it cannot see a remount.
* **Nit (focus), fixed:** the form opens with focus on the password (a line in the check). **Nit (read-only email looks editable):** left as is: the field is marked read-only and the form says whose email it is; a styling row if qa finds it misleading.
* After the fix: `run-suites.sh --only "check_pf4bp_su_step_up_browser.ts check_pf6_staff_browser.ts check_pf4bp_passkey_page_browser.ts check_fo7s2_card_browser.ts check_pf4bs_signin_page_browser.ts"` at e11a75bae9: exit 0 (11/11, 93/93, 42/42, 53/53, 32/32). Web `tsc --noEmit`: exit 0.
* **Breaker (on 91507f60df, `screens/PF-4bp/break-report-su.md`): Changes, 1 Major, 1 Minor.** M1 is the reviewer's I1 by another route (A's Remove passkey waiting; B signs in through the form with the email unlocked; B signs out; A's next sign-in sent the DELETE unasked): fixed by the same change in e11a75bae9, since B's first page under B's session now drops A's waiting change unsent (`takeWaiting`: asker ≠ the person signed in). m1 (focus after Enter on Sign in again) is the reviewer's focus nit, fixed. Held: the read-only email, Cancel and Escape, `/me` failures, a double click, wrong password and code, a passkey sign-in in the dialog for the same person, a reload mid-form, 1024 px and 200 % zoom, the stand-in callers unchanged.
* The reviewer's question, a Cognito passkey sign-in inside the dialog passing step-up: not proven here (the passkey door's Cognito session carries the new `auth_time` as the code door's does); recommended: an X-row, or one line in `check_pf4bp_passkey_manage.ts`.

## Questions for the tech lead
1. **Branch:** this row is on the session's branch `claude/brave-wright-gkyk0j` (lane.sh made it the runtime lane's branch). PF-4bs-2s goes on its own branch, `claude/runtime-pf4bs-2s`, for one PR per row. Recommended: keep.
2. **Completes: R1.5:** neither PR carries `Completes: R1.5`; the brief does not say which PR is the item's last. Recommended: the Lead adds it to whichever of the two merges last, or says so and I add it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJocs9nvFJRgusYRoeu
