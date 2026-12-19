# Break report: TEAM-RESET-TWO-STEP (R1.5, an Owner or Admin resets a colleague's two-step sign-in), focus: permissions

Head fb8819dd011065774fd34a0fd97cc8a295038332 (branch claude/team-reset-two-step). Isolated copy `trbrk` on :4742
(`AI_LIVE=off PLATFORM_IDENTITY=local`), stopped after. Never :4400. US$0, no model call, no code changed.
Probes: API calls by fetch, a hand-written TOTP (RFC 6238), playwright on the Team page; Sample people added by SQL to
the copy's Sample firm (an Owner-only, a second Admin, an Owner+Admin, a Billing-only, a suspended and a deactivated person).
The screen folder has no concept.md, challenge.md or build-notes.md; scope is taken from the brief's feature list and
pr-body.held.md.

## Findings

No Blocker, no Major.

**m1 (minor): a sign-in attempt opened before the reset still finishes with the old authenticator after it.**
Steps: colleague X sets up two-step; X signs in by password (step `code`, attempt A kept); the Owner resets X (200);
in the next 30-second step, `POST /platform/session/sign-in/code {attempt: A, code: <old key's code>}`.
Expected: refused, or set-up asked, as for any sign-in after the reset. Actual: 200 with a token, and `/platform/me`
answers 200 with it. The reset flag stays set, so the sign-in after that asks for set-up again.
Where: `api/src/platform/identity/session/sign-in.ts:107-118` (LocalSignIn.code takes the attempt's sealed `step`) and
SignInDoor.code `:269`. These lines do not read the reset. The passkey door does: it refuses anything older than the last
`two-step-reset` revocation (`passkey-door.ts:211,223-226`). The open window is the attempt's life (15 min). The attacker
needs the password and the old authenticator. Proven on the stand-in only; how live Cognito treats an MFA challenge left
open across AdminSetUserMFAPreference was not tested.

**m2 (minor): a suspended person: the door allows the reset, but the button is hidden.**
Steps: an Owner, Admin or Owner+Admin opens a SUSPENDED Case officer's panel. No "Reset two-step" shows. The same people
calling `POST /platform/staff/<id>/reset-two-step` get 200, plus an audit line and a mail.
Where: `web/src/modules/platform/staff/contract.ts` canResetTwoStep (`p.status !== "ACTIVE"`) against
`api/src/platform/identity/session/service.ts:295` (refuses only DEACTIVATED). The brief says "an active person only", so
the button is the safer of the two. The mismatch is the door's: the button can never be shown where the door refuses.

**m3 (minor): a double send is not idempotent: each copy sends its own mail and writes its own audit line.**
Steps: two reset requests at once for the same person (Owner+Owner, or Owner+Admin). Actual: 200 and 200, two
`platform.staff.two_step_reset` lines, two "Your two-step sign-in was reset" mails.
In the UI, a real double click (`dblclick`) sends one request, because the busy button holds. Three clicks in the same
tick (`el.click()` three times in one script) send three requests and write three audit lines. `busy` takes effect only
after React renders (`person-panel.tsx` ActDialog `go`). A person cannot click that fast by hand, so the harm is a
duplicate notice email.

## What held (each tried; result as expected)
- **Roles at the door:** CASE_OFFICER (user-O), CASE_MANAGER (user-T) and BILLING_FINANCE alone get 403 MISSING_PERMISSION.
  ADMIN (user-F) on a Case officer: 200. OWNER (user-R) on a Case officer: 200.
- **Order of rank:** an Admin on the Owner (user-R) or on an Owner+Admin gets 403 OWNER_ONLY. An Admin on another Admin: 200.
  An Owner on another Owner, and an Owner-only person on user-R: 200.
- **Own reset:** an Owner or Admin on themselves gets 403 OWN_TWO_STEP, also with the id in upper case.
- **Status:** a DEACTIVATED person gets 409 STAFF_NOT_ACTIVE.
- **Cross-firm:** the sample-firm Owner and Admin on sample-solo's user-S get 404 "No such staff member". Unknown id,
  non-UUID, actor id and SQL-like id: 404.
- **Upper-case id of a colleague:** 200, and the audit line is under the lower-case id (`service.ts:72` lower-cases it).
- **No token:** 401 NOT_SIGNED_IN. Forged token: 401 TOKEN_REFUSED. GET or PUT on the path: 404.
- **Stale step-up** (an Owner token 5 min 30 s old): 401 STEP_UP_REQUIRED, no audit line, and the colleague's token still
  works. In the UI, a stale Admin gets "Confirm it's you … reset a person's two-step sign-in" and nothing changes.
  The kept change is bound to the asker (`step-up.tsx:35-44`).
- **Button against door, 8 viewers x 10 targets in the browser** (R, F, O, T, Owner-only, Admin, Owner+Admin,
  Billing-only on each): the button shows exactly where the door allows. The only exception is the suspended person
  (m2). Case officer, Case manager and Billing get the "Team refused" page and no button.
- **Panel left open while things change:** the target was made Owner, or deactivated, or the Admin viewer lost the Admin
  role. Each time the door refused in its own words, shown in the dialog ("Only an Owner resets …", "This person is
  deactivated …", "You need the "Staff: manage" permission …"), and no audit line was written.
- **After a reset:** the old token gets 401 SESSION_REVOKED. The next password sign-in asks for set-up with a key. If set-up
  is abandoned, the next sign-in asks for set-up again. Finishing set-up clears the reset: the next sign-in asks for a code
  only (it does not stay stuck on set-up), and the panel reads two-step TOTP. Two resets in a row need one set-up.
  A person who had never set up also gets set-up. Same key after the reset: known, PR Question 2, local only.
- **Tick first:** confirming without the tick sends nothing (as RT1). Reload with the dialog open: nothing sent, and the
  tick is clear on reopening. Back mid-action: nothing sent.
- **Keyboard only:** Enter opens the dialog with focus on the tick; Space ticks; Enter on "Reset two-step" resets it
  (1 request, 1 audit line). Escape returns focus to the button. Tab stays inside the dialog.
- **1024 px, and 512 CSS px at 2x (200 % zoom):** button 113x32, dialog inside the viewport, confirm visible, no
  sideways scroll. Arabic name and a name with HTML in it: shown as text, no script ran.

## Out of scope (not findings)
- A 200-character name with no spaces runs past the dialog's edge. The existing "Sign out everywhere" dialog does the
  same (shared Dialog), so this item did not cause it.
- `/platform/session/local` still gives a reset person a session without set-up. It is the local test door, not a
  sign-in path (PF-4's rule).

Round 1 result: Pass on fb8819dd011065774fd34a0fd97cc8a295038332.

## Round 2 (diff only): c8b5aa891869ddbc8026078be5dd8ab3f5258fe2, focus: permissions and sign-in
Fixes tried: m1 (`sign-in.ts:110`), m3 (`person-panel.tsx:23-25`). Copy `trbrk2` on :4744 (`AI_LIVE=off PLATFORM_IDENTITY=local`), stopped after; US$0; no code changed. No Blocker, no Major.

**m4 (minor): m1 is closed only until the person sets up again.** Steps: X sets up; X signs in by password (attempt A, step `code`); the Owner resets X; A then gets 401 ATTEMPT_EXPIRED (fixed). X finishes set-up (200). A, still inside its 15 minutes, with a fresh code: **200 + token** (`/platform/me` 200). The same after two resets and one set-up.
Expected: refused, as the passkey door does (it compares with the last reset revocation's time, `passkey-door.ts:211,223-226`). Cause: `sign-in.ts:110` reads the reset flag now, and `provider.ts:114` `enrolled()` clears it at set-up. Small harm: it needs the password and the old authenticator, and the key after a reset is the same on the stand-in anyway (Question 2). Stand-in only.

**m1 replays, held:** a code-step attempt begun before the reset is refused (401 ATTEMPT_EXPIRED), also after two resets in a row. One set-up clears both resets, and an attempt begun after it signs in with a code. A reset during the set-up step, or a set-up begun before the reset by a person who never set up, still finishes (200), then a code is asked. Not a finding: set-up is what a reset asks for.
**m3 dialog, held (the ref never sticks):** after a network failure or a 409, the same dialog sends again (1 audit line). Tick first: nothing sent, and ticking clears the error. Cancel mid-send, then reopen: the tick is clear, and Confirm stays disabled with `aria-busy` until the first send settles, then sends again. Step-up asked, Escape, reopen: sends. Enter three times: 1 request. Known, not new: an Owner and an Admin confirming at the same moment still get two 200s and two audit lines (the fix is UI only).
**Round-1 permissions at the door, all held:** Case officer, Case manager, Billing: 403. Admin or Owner on a colleague: 200. Admin on an Owner or an Owner+Admin: 403 OWNER_ONLY. Admin on an Admin, Owner on an Owner: 200. Own reset (upper-case id too): 403 OWN_TWO_STEP. Deactivated: 409. Cross-firm, both ways: 404. No token or a forged one: 401. Stale step-up (5 min 30 s): 401 STEP_UP_REQUIRED, no audit line, the colleague's token still works. `contract.ts` changed only a comment. m2 unchanged.

Breaker: Pass c8b5aa891869ddbc8026078be5dd8ab3f5258fe2
