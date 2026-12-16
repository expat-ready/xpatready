# Break report: PF-4bp-su (R1.5 passkeys: "Confirm it's you" signs in again through the active identity port)

Head under test: `91507f60df6b5b59427004624235ecc8fecdb8f2` (branch `claude/brave-wright-gkyk0j`), breaker, 10 Dec 2026.
Scope: the row's change only: `web/src/modules/platform/staff/step-up.tsx` (ConfirmItsYou reads `via`; off the stand-in it shows
PasswordSignIn with the email read-only) and `password-sign-in.tsx` (optional fixed `email`).

## How it was run
* Isolated copy `runtime_brk` on :4433, `PLATFORM_IDENTITY=local`, `--ttl 30`; stopped at the end (database and files dropped).
* **Pinned build:** the shared working tree moved during the session (HEAD became b627f3cf, plus uncommitted edits to
  `step-up.tsx`, `password-sign-in.tsx` and the browser check, and a rebuilt `web/dist` at 11:04 UTC). So the final runs used a
  `git archive` of 91507f60 in the scratchpad, with its own `web/dist` build (bundle `index-SrIq--ZC.js`). That is the same
  bundle the first runs used before the rebuild, so every result below is for 91507f60.
* Cognito emulated in the page as `tests/check_pf4bp_su_step_up_browser.ts` does: Playwright route `/api/platform/me` adds
  `via: "cognito"`, and `/api/platform/session/local` answers 403 LOCAL_SIGN_IN_OFF. Step-up 401s stubbed once per attempt. Real
  password and code doors on the copy, TOTP keys set up through the doors, CDP virtual authenticator. Script:
  `/tmp/claude-0/s/883620797309/scratchpad/brk/attack.mts` (not committed).

## Findings

### M1 (Major): a waiting change survives another person's sign-in through the dialog, then runs at the first person's next sign-in without asking
`step-up.tsx:28` `takeWaiting` returns the waiting change only when `staffId` matches, and otherwise **leaves it in place**.
`step-up.tsx:45` keeps `waiting = ask` before the form opens. Nothing checks that the session the form creates belongs to the same
person. The read-only email is only a UI control (`password-sign-in.tsx:170`); the server signs in whatever email it receives.
Steps (Cognito emulated, Profile page, person A has one passkey; B is another staff member who knows their own password and code):
1. A: Profile › Remove passkey › Remove. The server answers STEP_UP_REQUIRED and "Confirm it's you" opens. Choose **Sign in again**.
2. In devtools, remove `readonly` from the Email field and type B's email. Typing with the keyboard is blocked (that part held).
3. Enter B's password, then B's code. The tab is now B's Profile ("No passkeys yet"). DELETE calls so far: only the stubbed one.
4. B signs out. A signs in normally on the sign-in card (password, then code).
5. Actual: when the page opens, `DELETE /api/platform/me/passkeys/<id>` is sent, "Passkey removed." is shown, and A has 0
   passkeys. A was never asked again: a change confirmed in an abandoned flow ran during another person's later visit to the
   same tab. Expected: a sign-in by anyone other than the person who asked drops the waiting change, and nothing is sent.
   The same applies to the Team person panel. `person-panel.tsx:52` keys the waiting change by the **target** person's id, so
   another Owner of the same firm who signs in through the dialog and opens that person sends the first Owner's role change
   under their own name. I proved this route only across firms: there the second person (another firm's Owner) could not see
   the target, and nothing was sent. The same-firm case follows from the code.
   Client-money uses a fixed `WAIT_ID` (`set-up/section.tsx:14`, `card-payments/section.tsx:15`), so it has the same exposure.
   Exposure is new with this row: on the stand-in the dialog always signs in `me.email` at once.
Note: the builder's uncommitted working-tree edit (`keep()` with `by: staffScope()`, plus an unmount cleanup) targets exactly
this. It is not in 91507f60, so it was not tested here.

### m1 (Minor): keyboard focus after "Sign in again" lands on the dialog, not on the field to type next
Pressing Enter on Sign in again shows the form and removes the button, so focus falls to the dialog container
(`DIV[data-state]`), not to Password. A keyboard user has to Tab past the read-only Email first. Expected: the same as the sign-in
page's own rule ("focus follows the step"): focus on Password. Cause: `step-up.tsx:53` drops the focused button, and
`password-sign-in.tsx` focuses only on the code step at 91507f60. (The builder's working tree adds a password-focus effect,
also not in the head.)

## Attempts that held (91507f60 on :4433)
* Read-only email: typing with the keyboard does not change it. It stays fixed and read-only after an expired attempt
  (ATTEMPT_EXPIRED → back to the password step, the server's words shown, focus on Password).
* Cancel on the form, and Escape on the code step: the dialog closes, focus returns to Add a passkey. After a sign-out and a
  normal sign-in as the same person, nothing is sent (no DELETE). Reopening shows "Sign in again" again, not a stale form.
* `/me` 500 on Sign in again: "Not signed in · Server error" inside the dialog, which stays open; the waiting change is cleared.
  `/me` 401 with a refresh cookie: the session is refreshed and the form opens. No page errors.
* Double click on Sign in again: one `/me` call, one form, the dialog stays open.
* Wrong password and wrong code: refused in words inside the dialog, nothing signed in (the builder's check, PASS on the copy).
* "Sign in with a passkey" inside the dialog (same person): signs in, the page remounts, the removal is sent once and
  "Passkey removed." is shown. The stand-in route is never called.
* Reload with the form open: the session is kept; the in-memory waiting change is gone.
* 1024×768 and 200 % zoom (512×384 CSS px): no sideways scroll, the dialog fits (480×338 at 200 %), and Enter in Password and
  then in Code completes step-up with the keyboard alone (screenshots `…/scratchpad/brk/vp-1024.png`, `vp-512.png`).
* Other callers, Cognito emulated: Team › person panel, giving Owner with a reason → step-up → form → the same Owner signs in →
  the role change is sent and saved; 0 calls to the local route.
* Other callers on the stand-in (no emulation): Team › person panel role change → Sign in again uses the local route
  (1 call, no form) and the change is saved. Client-money "Set up payments" → step-up → Sign in again → POST sent once more,
  no form shown, no error.
* Cross-firm tamper (an Owner of another firm signs in through the dialog): the first firm's person is not visible, and no
  role change is sent.

## Not tested
A real Cognito pool (emulation only, as the row's own check does). The non-tamper route to M1: the session ends while the
form is open, then someone signs in on the sign-in card. The builder's r1 note names it; I did not reproduce it.

Breaker: Changes 91507f60df6b5b59427004624235ecc8fecdb8f2
