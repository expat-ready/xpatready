# Review r1: PR #7736, QA-1421 (the portal warns before it signs a client out)

Round 1, full review of head `e6b489ee0dc376a3404c1265fe6d48dc40068a1c`. Fresh reviewer (did not build it). Risky PR (sign-in and sessions, REVIEW.md §5).
Reviewed against row QA-1421 (Major, WCAG 2.2 SC 2.2.1 Timing Adjustable, level A) and Lead 19's brief QA-1421-FIX. There is no concept.md because this is a runtime fix.

**3 Important, 1 Nit, 0 Pre-existing**

## What I ran
* `check_qa1421_portal_timeout.ts` on my own isolated copy `qa1421rv` on :4437 (AI off, local identity, 60 s client session): **28 passed, 0 failed**. The copy is now stopped and its database removed.
* My own browser probe on the same copy (scratch script, not committed), which writes the stored session by hand to try a real 60-minute session:
  * With 3600 s length and 125 s left: no dialog. About 6 s later the dialog opens, showing "signed out at 10:15 AM" and "Time left: 1:58". So the 2-minute lead is right in the code.
  * Run-out on the real length: "You were signed out after 60 minutes. Sign in again to carry on." Signing in again goes back to `/portal/sample-firm/account`.
  * A session that expired while the tab was closed (stored before this PR, with no `lengthS`): the same words, and the client returns to the page.
  * A hand-edited return path (`//evil.example/x`, `/portal/other-firm/cases`, `/portal/sample-firm/sign-in`): the client goes to Home each time. No open redirect.
  * Inside the dialog, Tab cycles Sign out → Stay signed in → Sign out, so focus stays in the dialog. It has `aria-labelledby` and `aria-describedby`. No page errors.
* Code read: the full diff, the guard (`client-identity/guard.ts`, `service.ts:60-78 authenticate`), the settings loader and every place that issues a client token.

## What holds
* **Server.** `stay` (`service.ts:124-127`) sits behind the one portal guard. That guard refuses an unknown account, one not ACTIVE (paused, revoked, merged), a closed firm, a firm with `portal.read` off, an expired token, and a session that has ended (`auth_time <= sessions_ended_at`). `stay` keeps `auth_time`, so a later sign-out, password change or pause still ends the renewed token. The test proves this for sign-out, with both the old and the new token.
* **Account and firm.** The account and firm come only from the verified token, so a client cannot renew another firm's session or another client's.
* **Test-only session length.** `PLATFORM_CLIENT_TEST_SESSION_SECONDS` is refused unless `PLATFORM_ENVIRONMENT=local` and `PLATFORM_IDENTITY=local` (`settings.ts:225-226`). The local stand-in itself is already refused outside local (`settings.ts:224`). Values must be 10–9999 s, and anything invalid is refused.
* **Web, token swap.**
  * `setPortalSession` clears `renewedFrom`. So answers are kept only across a renewal, never across a sign-in, a sign-out or another client.
  * `stayPortalSession` ignores a result that arrives after the session was replaced or ended.
  * The run-out timer is keyed on token and expiry, so the stale timer is cleared.
  * The questionnaire's read is not keyed on the token, so its typing survives a renewal by construction.
* **Return path.** It is used only once and only for the same `sub` (account) and firm. It is limited to this firm's signed-in pages, and the test proves another client goes Home.
* **Dialog.** It is an `alertdialog` with a title and a description, takes the focus (Stay signed in first), stays open on Escape and on a click outside, and returns the focus where it was. axe found 0 violations at 1440 and 390 px. Targets are 44 px. No sideways scroll.
* **Cognito.** Not wired for clients on main, so `stay` answers SIGN_IN_NOT_SET_UP. The PR body says so, as the brief asks.
* **Fix level.** Root cause: the page now warns and offers a way to stay, instead of only a timer.

## Findings

**I1. Important: the test does not prove the real session's numbers.** `tests/check_qa1421_portal_timeout.ts:116-117`, against `web/src/modules/portal/session.ts:54` (`warnLeadMs`) and `:51` (`minutesOf`). Bug class: test proves nothing.
* The check runs only the half-of-a-short-session branch (60 s session, 30 s lead) and the words "after 1 minute".
* The brief's two numbers are untested: the warning "at least 2 minutes before the end" of a 60-minute session, and "You were signed out after 60 minutes".
* Mutating `Math.min(120, …)` to `Math.min(25, …)` keeps 28/28, because 25 s is within the check's 20–31.5 s window.
* My probe shows the code is right today, but nothing stops it regressing.
* **Fix:** add a browser step that writes the stored session with `lengthS: 3600` and `expiresAt = now + 125 s`, then reloads. Assert: no dialog at once, and the dialog within about 8 s with "Time left: 1:5x" (a 2-minute lead). Then set `expiresAt = now + 3 s` and assert the exact sentence "You were signed out after 60 minutes. Sign in again to carry on.". That is about 10 s of run time.

**I2. Important: staff now see a wrong "A session may be open now".** `api/src/platform/client-identity/staff/service.ts:274`, made wrong by `client-identity/service.ts:124-127`. Bug class: stale derived state.
* The firm's client-access panel (`web/src/modules/platform/client-access/panel.tsx:75`) decides a session may be open from `last_sign_in_at + CLIENT_LOCAL_TTL_SECONDS > now`.
* `stay` deliberately leaves `last_sign_in_at` alone. So after one "Stay signed in", the client is still signed in, but 60 minutes after sign-in the panel stops saying a session may be open.
* Before this PR that line was right. A staff member may now judge the client signed out (for example before pausing access or changing an email) when they are not.
* **Fix:** record the renewal and use it in `view()`. For example, `stay` writes a renewal time (a nullable column; that is a migration, so ask the Lead first), or the rule reads "within the session's length of the last sign-in or renewal".
* **Or:** name it under Questions for the tech lead as a left-out X-row (REVIEW.md §1, P-582), with the Lead's one-line acceptance. Either way, the row must not merge with this silently wrong.

**I3. Important: the PR claims "no security change", but a session's lifetime is now unbounded.** PR body ("The session's length stays 60 minutes: no security change"), `client-identity/service.ts:124-127`. Bug class: unbounded token renewal.
* Before this PR, a client bearer token lived at most 60 minutes. The token sits in sessionStorage, which page script can read (the gap PF-4ps-ck is meant to close).
* Now any valid token can be renewed without limit, until a sign-out, a password change or a pause. A leaked token can be kept alive indefinitely.
* The builder's Question (1) names the missing absolute end. But the body also states there is no security change, and on a sign-in PR this needs resolving before Approve (REVIEW.md §5).
* **Fix, either:**
  * (a) Cap `stay` at an absolute maximum from `auth_time`. WCAG 2.2.1 is met by at least 10 extensions, for example 12 h. Refuse beyond it with 401 SESSION_ENDED, with a pass and a fail case in the check.
  * (b) Get the tech lead's one-line answer to Q1 accepting the unbounded renewal, and change the body line to "the token's length stays 60 minutes; renewal has no absolute end (Q1)".

**N1. Nit: the warning's timers are rebuilt on every render.** `web/src/modules/portal/session-warning.tsx:29`. Bug class: unstable effect dependency.
* `expiry` is a new object on every render (`usePortalExpiry`, `session.ts:113`), so the effect clears and recreates its timer or interval each render.
* It is harmless today. Key the effect on `expiry?.expiresAt` instead.

## Journey score (reviewer, client role): 8.5 / 10 (pass, no 0)
Task completed 1 (warn, stay, run-out, back to the page) · next step obvious 1 (two clear buttons, focus on Stay) · plain words 1 ("You'll be signed out soon", the time and a countdown) · feedback and state 1 (countdown; a failed stay says so in an alert) · correct data ½ (I2: the staff indicator is wrong after a Stay) · error recovery 1 (a 401 during a stay ends the session with words; another client goes Home) · accessibility and screen sizes 1 (axe 0 at 1440 and 390, focus trap, Escape kept, 44 px buttons) · speed 1 · visual quality 1 (390 px dialog fits; Sign in note in the house notice style; screenshots `product/screens/QA-1421/screenshots/`) · trust ½ (I3: renewal has no limit, which the body does not admit).

## What I could not check
* A real screen reader (NVDA or VoiceOver) announcing the alertdialog.
* A background tab's throttled timers over a real 58 minutes.
* "Stay signed in" while typing in the questionnaire. This is safe by code reading (its query is not keyed on the token, and the I/O context changes without a remount), but no test walks it.
* The "fails on main" run: taken from the builder's report. On main, the setting checks would fail because the variable is unknown.

Reviewer: Changes e6b489ee0dc376a3404c1265fe6d48dc40068a1c

Verdict: Changes
