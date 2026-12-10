# Review round 1: PF-4bp-su (R1.5, passkey sign-in; step-up "Sign in again" through the active identity port)

Branch `claude/brave-wright-gkyk0j`, head `91507f60df6b5b59427004624235ecc8fecdb8f2`, diff `origin/main...91507f60df`.
Risky PR (sign-in path, REVIEW.md §5): each Important must be fixed or resolved with a one-line reason before Approve.
Fix PR: the change fixes the **root cause** (the dialog no longer calls the stand-in route off the stand-in; it reads the
session's own identity port, `via`, from GET /platform/me, which the server already sets from the verifying port).

**2 Important, 2 Nit, 0 Pre-existing**

## What I ran
* `check_pf4bp_su_step_up_browser.ts` on my own isolated copy (`rsurev`, :4432, `PLATFORM_IDENTITY=local`, stopped in the
  same command): **8/8**, exit 0.
* A scratch probe (not committed) on the same copy, Cognito answers stubbed as the builder's check does: focus after
  "Sign in again", 400 px width, browser Back with the form open, screenshots at 1440 and 400.
* Not re-run (builder's results taken): `check_pf4bs_sign_in.ts` 99/99, `check_pf4bp_passkey_page_browser.ts` 42/42.

## Done when, line by line
| Done when | Proved by | Holds? |
|---|---|---|
| Cognito fake: password then code steps up and unlocks Add passkey | `check_pf4bs_sign_in.ts:404` (CognitoIdentity verifies the new token, `requireStepUp` passes, same staffId); browser `check_pf4bp_su_step_up_browser.ts` "after Sign in again, Add passkey is unlocked" | Yes |
| A wrong code is refused in words | `check_pf4bs_sign_in.ts:401` (401 CODE_REFUSED, no token); browser "a wrong code … refused in words" (and a wrong password) | Yes |
| Local stand-in path still works | `check_pf4bp_passkey_page_browser.ts` (unchanged branch at `step-up.tsx:47-48`) | Yes (builder's 42/42) |
| Mutation: the local route on Cognito fails the test | `if (me.via !== "local")` → `if (false)`: first line fails `shown:false, localCalls:1` | Yes (consistent with the code) |
| Staging walk | after deploy, not a merge gate | Open, as stated |

## Findings

### 1. Important: the waiting change now outlives the dialog when the page goes away without Cancel
`web/src/modules/platform/staff/step-up.tsx:45` and `:37` · bug class: **stale state leak (replay of an abandoned change)**.
Off the stand-in, `waiting = ask` is set when the form is *shown* and stays set for as long as the person types the password
and code (minutes). It is cleared only by `close()` (Cancel, Escape, X). If the dialog unmounts any other way, `waiting`
stays in module memory, and the next mount that calls `takeWaiting(<same id>)` sends the change once more. Before this PR
the same variable was set only for the length of one request (`step-up.tsx:47-48`), so this is made worse by the diff.
Concrete triggers:
* The session ends while the form is open (another sign-in, a refused refresh): `frame.tsx:147` replaces the page with
  the sign-in card, so ConfirmItsYou unmounts without `close()`. Whoever then signs in on that card gets the page back,
  and its mount replays the change. On the team page `takeWaiting` is keyed on the **target** person's id
  (`staff/person-panel.tsx:52`, `ask.staffId: id` at `:47`), not on the signer, so a different Owner or Admin signing in on
  that tab replays the first person's role change, deactivation or sign-out-everywhere under their own fresh session (which
  passes step-up), with no click.
* The email is fixed only in the browser (`password-sign-in.tsx:170`, `readOnly`); the doors do not know this is a
  step-up. Signing in as someone else from the dialog replaces the session, and on the team page the remount replays
  the first person's change under the second person (same key as above). Not an escalation (the server checks the
  signer's rights), but the change is made by someone who never asked for it.
* Browser Back closes the person panel (its `person` search value), unmounting it with the form open. The account page
  is kept alive by the workspace tabs, so there Back is harmless: my probe confirmed that the dialog and form come back on
  returning, with nothing replayed.
Fix: tie the waiting change to *this* sign-in again. In ConfirmItsYou keep the token and the signer's `staffId` read in
`go()`. Clear `waiting` in an unmount cleanup unless `staffToken()` has changed since the form opened. In `onSignedIn`,
clear it unless the new `/platform/me` staffId equals the signer's. Or set `waiting` only from a callback PasswordSignIn
calls just before `setStaffToken`, guarded the same way. Add a failing-first test: form open → session ended → a
different staff member signs in on the card → nothing is replayed (team page, a role change).

### 2. Important: the Cancel line does not prove its claim
`tests/check_pf4bp_su_step_up_browser.ts:141-146` · bug class: **test proves nothing**.
The comment and the PR's Explainer say "Cancel clears the waiting change: a later sign-in replays nothing". The
assertion checks only that the person is still signed in, that the passkey count is 1 and that the stand-in route was not
called. Nothing signs in after the Cancel, so removing `if (provider) waiting = null` from `step-up.tsx:37` keeps all 8
lines green. Fix: after Cancel, sign in again (the sign-in card, or the dialog on a second ask, then Cancel there), and
assert that `[data-passkey-said]` does **not** show "You signed in again…". Also run the mutation above and record that it
fails. The test for Finding 1 can carry this.

### Nit 1: focus goes to the dialog box, not the password field
`step-up.tsx:53,55` · bug class: **focus lost on step change**. "Sign in again" is focused and then removed when the form
appears. Probe: `document.activeElement` is the dialog `DIV role=dialog`, and the first Tab goes to the Close (X) button, then
the read-only email, then the password. Fix: focus the password field when `email` is fixed (for example an effect in
PasswordSignIn, or `initialFocus`-style focus after `setProvider`).

### Nit 2: the fixed email looks editable
`password-sign-in.tsx:170`: read-only, but drawn the same as an editable field (screenshots at 1440 and 400). Fix: the
read-only style the app uses elsewhere, or show the email as text plus a hidden `autocomplete="username"` field for
password managers.

## Other callers of ConfirmItsYou (both ports)
* `account-page.tsx:116` (Add and Remove passkey): replay on remount as before. The browser check proves Add on the Cognito
  answers. Remove follows the same branch.
* `staff/person-panel.tsx:112`: works as before on success. Exposed to Finding 1 (key = target id).
* `client-money/settings/card-payments/section.tsx:110`, `set-up/section.tsx:61`: their own `closeAsk` and unmount cleanup
  already clear `takeWaiting(WAIT_ID)` and set `cancelled`. The new `close()` clearing it as well is harmless. On success the
  remount keeps the address, so Connect is replayed as before.
* Stand-in port: the `via === "local"` branch is unchanged apart from `close()` (which clears only when `provider` is set).

## Questions for the tech lead (left out, P-582)
1. The dialog also offers **"Sign in with a passkey"** (`password-sign-in.tsx:175`, visible in the screenshots). Neither
   suite shows that a Cognito passkey sign-in from this dialog passes step-up (for Remove passkey, the case where the person
   has one). The PR body does not mention it. Either name it in the PR and add one line to `check_pf4bs_sign_in.ts`, or add an X-row.
2. **Cognito clock in the browser:** the browser check stands in for Cognito by stubbing two answers on a stand-in copy.
   The real Cognito path in the browser is proven only by the staging walk (after deploy), as the PR says.

Journey test (reviewer): `journey-test-reviewer-su-2026-12-10.md` in this folder, **8/10** (pass, no criterion at 0).

Reviewer: Changes 91507f60df6b5b59427004624235ecc8fecdb8f2

---

## Round 2 (diff only, REVIEW.md §6): `git diff 91507f60df..9ce2adce4d` at 9ce2adce4d7b708ac87a1390257f96090740d109

**Summary: 1 Important, 0 Nit, 0 Pre-existing.** I2 and the focus nit are fixed. I1 is fixed only where a page calls
`takeWaiting` under the second person. That is a fix of the symptom, not the root cause, so the breaker's M1 route still
sends the change when the second person cannot open the page. The open Important is new finding 3 below, which records
that I1 is still open.

**My run** (isolated copy `rev_su2`, :4434, `PLATFORM_IDENTITY=local`): `check_pf4bp_su_step_up_browser.ts 4434
xr_studio_rev_su2` gave 11/11, exit 0. I ran no mutations (no code edits). I checked the builder's two mutation claims by
reading the code: without the asker check, the remount under A2 takes the change keyed by the target and sends it. Without
the clear in `close()`, a fresh `StaffBody` takes it. Both claims are believable.

### Earlier findings
* **I1 (stale state leak): still open.** See finding 3.
  * Holds where the page remounts under the other person and calls `takeWaiting`: Team › a person when B can open that
    person (line 212 of the check), and the account page (`Passkeys` mounts for every signed-in staff member, so the
    breaker's Remove-passkey route is closed).
  * `staffScope()` takes `iss|sub` from the JWT payload, so the same person on a new token keeps the same scope. Both the
    local system token and the Cognito token carry `sub`, so the legitimate resend still works.
* **I2 (test proves nothing): fixed.** Line 194 Cancels, closes the panel and opens the same person again on a fresh
  `StaffBody` mount. It asserts that no PATCH is sent and the role is unchanged. Line 141-150 on the account page is now
  honest about what it covers (no remount there).
* **Nit 1 (focus): fixed.** `password-sign-in.tsx:62` focuses the password once when the email is fixed. Proven by
  line 146 of the check.
* **Nit 2 (read-only email):** left as is with a reason. Accepted.

### 3. Important: I1/M1 still open when the second person cannot open the page that holds the change
`web/src/modules/platform/staff/step-up.tsx:27-38` (with `staff/person-panel.tsx:52` and `staff/team-page.tsx:69`).
Bug class: **stale state leak** (cross-person). This is a symptom fix: the root cause is not fixed.

The comment at `step-up.tsx:27-29` and the PR body say that "anyone else signing in on this tab drops it unsent". That is
only true if a page that calls `takeWaiting` mounts under the other person. When the other person cannot open that page,
nothing drops the change:
* On Team, a Case officer gets 403 on `GET /platform/staff` (`agent/staff:manage`). The page shows "Not available", so
  `StaffBody` never mounts.
* The address keeps `?person=<target>` through sign-out.
* When the first Admin signs in again on the card, `StaffBody(target)` mounts, `by` matches the Admin, and the role change
  is sent with no new click from them.

The money sections (`client-money/settings/*/section.tsx`, fixed `WAIT_ID`) have the same dependence on a section
mounting. I did not probe them.

**Reproduced in a real browser** on my isolated copy, using a throwaway probe outside the repo (the scratchpad), built on
the check's own set-up:
1. Admin A1 opens Team › target, ticks Read-only and saves. The one stubbed 401 STEP_UP_REQUIRED opens "Confirm it's you".
2. A1 chooses Sign in again, then unlocks the email field.
3. Case officer B signs in with a password and code. The Team page under B shows `[data-team-refused]` and the URL is still
   `/platform/team?person=…`.
4. B chooses Sign out.
5. A1 signs in on the card with a password and code.

Result: the PATCH was sent, and the target's roles went from `CASE_OFFICER` to `CASE_OFFICER,READ_ONLY`. Output:
`PATCH sent = 2 roles = CASE_OFFICER,READ_ONLY`. The first PATCH counted was the stubbed 401.

**Fix (at the root):** drop the waiting change when the session changes, not when a page next calls `takeWaiting`. In
`step-up.tsx`, at module level:

```ts
onStaffChange(() => { if (waiting && waiting.by !== staffScope()) waiting = null; });
```

`session.ts:187` already offers `onStaffChange`, and it fires on every sign-in, sign-out and end. Two things to check:
* The stand-in route's own Sign in again (`useLocalSignIn`) must not pass through a null session first. If it does, the
  rule must allow that one step. `check_pf4bp_passkey_page_browser.ts` covers this case.
* The unmount clean-up at `:49` then becomes redundant.

**Test:** add a fail line to `check_pf4bp_su_step_up_browser.ts` for this route: B is a Case officer (or a person from
another firm), B signs out, A1 signs in again. Assert no PATCH and the role unchanged. Record that it fails against
9ce2adce4d.

### Journey score
I did not run a new journey this round: round 2 is diff only, and the diff changes only edge flows (Cancel, another
person, focus). The fixed focus nit removes one round-1 friction point.

**Score: 8/10**, carried over from round 1 (`journey-test-reviewer-su-2026-12-10.md`).

**Verdict: Block.** The one item to fix is finding 3 (I1 still open by the breaker's M1 route).

Reviewer: Block 9ce2adce4d7b708ac87a1390257f96090740d109
