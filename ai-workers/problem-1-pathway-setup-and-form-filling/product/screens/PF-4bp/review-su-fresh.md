# Fresh review (REVIEW.md §6): PF-4bp-su, "Confirm it's you" → "Sign in again" through the active identity port (R1.5)

Head `a5297e3293b9a7725f17729e65f875f537b92d70`, PR #6350, branch `claude/brave-wright-gkyk0j`. Whole head read:
`git diff origin/main...a5297e3293` (main not merged). Risky PR (sign-in, REVIEW.md §5).

**1 Important, 0 Nit, 0 Pre-existing**

## What I ran
* Isolated copy `fresh_su` on :4437, `PLATFORM_IDENTITY=local` (web/dist matched the head), stopped after.
* `tests/check_pf4bp_su_step_up_browser.ts 4437 xr_studio_fresh_su`: **12/12, exit 0**.
* `run-suites.sh --only check_pf4bs_sign_in.ts`: **99/99 PASS** (the three PF-4bp-su lines on the recorded Cognito fake).
* `run-suites.sh --only "check_pf4bs_signin_page_browser.ts check_pf4bp_passkey_page_browser.ts check_pf6_staff_browser.ts"`:
  32/32, 42/42, 93/93 PASS (the sign-in page, the stand-in's own Sign in again, the local resend PF-6 DW2/BR-5).
* A throwaway browser probe in my scratchpad (not in the repo), on the check's own set-up, for the finding below.

## Done when, checked
* Cognito fake, password then code passes step-up as the same person: proven (`check_pf4bs_sign_in.ts`, my run).
* A wrong code (and password) refused in words: proven server side and in the browser (lines 120, 128).
* The stand-in path still works locally: proven (passkey page 42/42, PF-6 staff 93/93).
* Mutation (`me.via !== "local"` → `false`): not re-run (needs a web rebuild); by reading, line 110 asserts
  `localCalls === 0` and the form shown, both of which that mutation breaks. Believable.
* Staging walk: after deploy, not a merge gate (as the row says).

## `password-sign-in.tsx`: the sign-in page is unchanged
With no `email` prop: `useState(fixed ?? start?.who ?? "")` is the old value, `readOnly={busy || false}` the old value,
the "First time here?" line is shown, the focus effect does nothing, and `headingLevel` 2/4 map as before (3 is new).
The sign-in page suite (32/32) agrees.

## Waiting-change logic (step-up.tsx), what held
* Another person through the dialog's form (email unlocked), then any page: dropped by the `onStaffChange` listener
  (`step-up.tsx:33`); the check's lines 212 and 251 pass, and I read `session.ts` `put`/`refreshStaffToken`: every
  change of person goes through `changed()`, and `staffScope()` is `iss|sub`, so the same person's new token keeps the scope.
* Sign-out / session ended (`drop` → `put(null)`) → scope null → dropped.
* Cancel, Escape, X → `close()` (`:49`) clears it; a code answer arriving after Cancel signs in but sends nothing.
* A failing `/platform/me` → `catch` clears it. Double click: `busy`.
* The money sections (`client-money/settings/*/section.tsx`) still clear by `takeWaiting(WAIT_ID)`; the new
  scope check only drops more.

## 1. Important: an abandoned change is sent with no new click after Browser Back (same person)
`web/src/modules/platform/staff/step-up.tsx:57` (waiting kept while the form is open, minutes) with no clean-up on unmount;
taken at `staff/person-panel.tsx:52`. Bug class: **stale state leak (replay of an abandoned change)**. This is round-1
I1's third trigger ("Browser Back closes the person panel"), reopened when round 2's fix removed the unmount clean-up as
"no longer needed" (5937d85cd9). The listener only covers a change of *person*; the same person abandoning the dialog
by any route other than Cancel/Escape/X keeps the change armed. The comment at `:27-30` ("only the asker's own new
session ... sends it once more") is therefore not true.

**Reproduced** (probe on :4437, Cognito answers stubbed as in the check): Admin A1 on `/platform/team` (an in-app
history entry before it, as a nav link click gives) → opens the target (`?person=…`) → ticks Read-only → Save → stubbed
401 STEP_UP_REQUIRED → "Confirm it's you" → Sign in again → the password form shows → **Browser Back** (panel and
dialog unmount; no Cancel) → **Forward** (or open the same person again). Output:
`forward at: …/platform/team?person=… panel: 1 patches: 1 roles: CASE_OFFICER,READ_ONLY` — the PATCH went out on the
panel's mount, and the role was saved, with no Sign in again and no Save click.
On a real server an old session gets 401 STEP_UP_REQUIRED again (the dialog pops up unasked). It is *accepted* once the
tab's session is fresh without a change of person, e.g. the tab's remembered token went dormant, A1 signs in in
another tab, and this tab's next use refreshes into that new session (`session.ts` `refreshStaffToken`: same person, no
null moment, so `:33` keeps the change); A1 then opens the person and the abandoned role change is applied. (That
route is from the code, not run.)

**Fix:** arm the waiting change only by the dialog's own sign-in, or clear it when the dialog goes away without it: e.g.
a `signedIn` ref set in `PasswordSignIn`'s `onSignedIn` (it runs synchronously after `setStaffToken`, before the
remount commits) and `React.useEffect(() => () => { if (providerRef.current && !signedIn.current) waiting = null; }, [])`.
Keep `:33`. **Test first:** a fail line in `check_pf4bp_su_step_up_browser.ts`: form open → `goBack()` → `goForward()`
(or reopen the person) → no PATCH, role unchanged; record that it fails at a5297e3293.

## Questions (left-out work, P-582)
* A Cognito passkey sign-in inside the dialog passing step-up is not proven (the builder's own question); X-row.
* The PR body's head is 5937d85cd9; the reviewed head is a5297e3293 (records only on top). No finding.

## Journey score
`journey-test-reviewer-su-fresh-2026-12-10.md`: **8/10** (pass, no 0; correct data ½ and error recovery ½ for finding 1).

**Verdict: Changes** — fix finding 1 (with its failing-first test), then a diff-only round.

Fresh reviewer: Changes a5297e3293b9a7725f17729e65f875f537b92d70

## Round 2 (diff only, REVIEW.md §6): `git diff a5297e3293..a91124186a` at a91124186abbe2010f3a5d818ef138d050d59d66

**0 Important, 0 Nit, 0 Pre-existing.**

**My runs:** isolated copy `fresh_su2` on :4438 (`PLATFORM_IDENTITY=local`; web/dist carries the fix), stopped after:
`check_pf4bp_su_step_up_browser.ts 4438 xr_studio_fresh_su2` **14/14, exit 0**, including the new Back/Forward fail line
(`sent: 0`, role unchanged) and the new pass line (the asker's own sign-in through the form sends the change once:
`sent: 1`, `CASE_OFFICER,READ_ONLY`). The stand-in path, since `takeWaiting` changed: `run-suites.sh --only
"check_pf4bp_passkey_page_browser.ts check_pf6_staff_browser.ts"` (`COPY_PREFIX=freshrev`) 42/42 and 93/93 PASS (PF-6
DW2/BR-5 local resend still holds). I did not re-run the builder's mutations (they need a web rebuild); by reading,
without `arm()` in `onSignedIn` the new pass line gets `sent: 0`, so the 12/14 claim is believable.

### Earlier finding
* **I1 (stale state leak): fixed, at the root.** A waiting change is now sendable only once the dialog's own sign-in
  arms it (`step-up.tsx:36` `arm`, `:73` in `onSignedIn`; `:65` on the stand-in, which signs in in the same click).
  `takeWaiting` drops an unarmed change (`:41`), and the dialog's unmount drops one (`:54`). By reading: `PasswordSignIn`
  calls `setStaffToken` then `onSignedIn` in the same task, both on the code step and the passkey step; under
  `createRoot` (`main.tsx:11`) the remount is batched and its effects run later. So `arm` comes before the old dialog's
  unmount clean-up and before the new page's `takeWaiting`. The positive line proves this order in a real browser.
  `arm` also checks the person, so a sign-in as someone else is never armed. The comment at `:27-30` is now true.
* Anything else that calls `takeWaiting` while the form is open (the money sections mount once and call it only on
  opening, on close and when leaving the page) can only drop the change, never send it. If it happens, the person has to
  click again; nothing is ever sent unasked.

### Journey score
Journey 5 (Back, then Forward) now holds (the new check line), so correct data and error recovery go from ½ to 1:
**9/10** (accessibility and screen sizes ½, speed ½, as in round 1; not re-walked at 1024 px).

**Verdict: Approve.** No open Important. On this risky PR, round 1's only Important is fixed and proven by a test.

Fresh reviewer: Approve a91124186abbe2010f3a5d818ef138d050d59d66
