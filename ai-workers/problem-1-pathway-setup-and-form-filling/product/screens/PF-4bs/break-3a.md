# PF-4bs part 3a: break report (firm staff sign-in page, R1.5)

The head I attacked was ccf700562c3cab1f3ba973ef769690e060f4fe0b (branch claude/dazzling-davinci-m5j9me). The code under attack: `web/src/modules/platform/password-sign-in.tsx`, plus where `SignInCard` uses it in `frame.tsx`. The server doors are part 2a's and were not changed here. All paths below are under `prototype/studio/`. Date: 2 Dec 2026. Breaker role, US$0, live AI off.

**Verdict: Changes.** There are no Blockers and 1 Major.

## How I ran it
- **The shared copy did not show this head.** :4571 served a bundle rebuilt at 07:01 UTC from the shared folder's uncommitted edits (`frame.tsx`, `password-sign-in.tsx`; the branch has since moved to c2e614889).
- **So I built head on its own.** I built ccf7005's web bundle from a separate git worktree and served it on my own port, :4583. Its `/api` was forwarded unchanged to :4571 (`PLATFORM_IDENTITY=local`, db `xr_studio_runtime_pf4bs3`). Every result below is from that head bundle unless it says otherwise.
- **Browser:** Playwright with Chromium, at 1440 and 375 px, and 1024 px at 200 %. Each browser context got its own X-Forwarded-For address, so the per-address limits shared with the reviewer were not used up.
- **Staff:** fresh staff invited for this run, named `brk3a-*@example.com` (plus one Unicode pair, see M1). To invite them I raised the Sample plan's seat limit by 100 for a moment and set it back to 5. These staff are still in the database, and `brk3a-inact` is SUSPENDED.

## Major
**M1. A staff member whose email has an accented letter or a non-English domain can never sign in with a password.** `password-sign-in.tsx:128`
- *Cause:* the Email field is `<Input type="email">` inside a form the browser validates (no `noValidate`).
- *Setup:* the server takes such emails at invitation. `emailOf` lets them through and stores them in Unicode, lower-cased. I invited `brk3a-josé@example.com` and `brk3a-idn@müller-law.de`; both are ACTIVE.
- *What I did:* typed each email with the right password (Sample-pass-01) and pressed Next.
- *Expected:* the set-up step. The API gives exactly that: posting `{"email":"brk3a-idn@müller-law.de", …}` to `/sign-in` returns `step: "set-up"`.
- *Actual, accented name:* Chromium blocks the submit with its own bubble ("A part followed by '@' should not contain the symbol 'é'"). No request is sent and the page shows no message.
- *Actual, non-English domain:* Chromium rewrites the value to `brk3a-idn@xn--mller-law-q9a.de` and sends that. The door answers "That email and password don't match."
- *Why it matters:* there is no way round it. Typing the domain in its encoded form fails too, because the server looks up the Unicode form. A firm on a domain like a German umlaut domain is shut out of R1.5's only real sign-in.

## Minor
- **m1. A success with an empty body leaves the page silent.** `password-sign-in.tsx:60`, `:72`
  - *What I did:* used page.route to answer each door with a 200 or 204 whose body is empty or `null`.
  - *Actual:* the code reads `a.body.step` / `a.body.token` on `null` and throws "Uncaught TypeError: Cannot read properties of null". The button stops spinning, the password is already emptied, and the page says nothing.
  - *Expected:* "The server answered in a way this page does not understand", which the page already shows for an HTML 200.
- **m2. The fields stay editable while the first door is working.** `:128-129`, `:57`, `:110`
  - *What I did:* slowed `/sign-in` to 1.5 s, then changed the email to `someone-else@example.com` and typed a new password while it ran.
  - *Actual:* the code step says "For someone-else@example.com", but the attempt (and the session that follows) belongs to brk3a-f. The password typed during the wait is quietly wiped.
  - *Expected:* the fields are locked while busy, or the hint uses the email that was actually sent.
- **m3. At this head, "could not check who is signed in" shows up under the stand-in.** `frame.tsx:169-170`, `:190`
  - *What I did:* signed in through the stand-in, then mocked `/api/platform/me` to answer 500 and reloaded.
  - *Actual:* the "Not signed in: Server trouble" notice appears inside the "Local stand-in (Sample data only)" block, below the password form, in the part that real servers refuse. Screenshot: me-failed.png in my scratchpad.
  - The uncommitted shared edit moves it to card level, but that edit is not in ccf7005.
- **m4. A long email pushes the code step wider than the screen at 375 px.** `:110`
  - *What I did:* entered an email of about 130 characters. The server accepts up to 254.
  - *Actual:* the "For <email>" hint does not wrap, so the page scrolls sideways (`scrollWidth > innerWidth`). Screenshot: long-375.png.
- **m5. A set-up answer that has no `key` leads nowhere.** `:92`, `:108`
  - *What I did:* mocked a `{step:"set-up", attempt}` answer with no `key`.
  - *Actual:* the heading says "Set up your authenticator app", the text below says "Open your authenticator app and type the code it shows", and no key is shown, so the person cannot finish.
  - The local door always sends a key; the Cognito adapter (part 2b) may not, so this needs a fallback.
- **m6. A screen-reader user is moved past the set-up steps.** `:49`, `:110`
  - *What happens:* on the set-up step, focus jumps to the code field. The field is described only by "For <email>".
  - *Effect:* the heading, the three steps and the key come before the field and are never read out. Nothing announces the step change, so the user hears "6-digit code, edit" without being told to add a key first.

## What held
- **Double submits.** Two Enters plus a forced click on Next while `/sign-in` was slowed sent 1 request. Two Enters on Verify while the code request was in flight sent 1 request. "Start again" cannot be clicked while busy.
- **Secrets.** The password is never left in the DOM, React state, storage or the address after the first door answers; the field is emptied on every answer.
- **Storage and address.** sessionStorage, localStorage, the URL and history.length are unchanged by both steps. After success only `xr-staff-session` is stored, never the attempt or the key.
- **The key is in the page only during set-up.** It is gone after Start again, after reload, after back/forward, and after signing in.
- **Reload and back.** Reload mid-flow returns to the password step with no key. Back mid-flow leaves for the previous page (the flow adds no history entry), and Forward returns to a fresh password step.
- **Errors on the password door:**
  - 429 and 503 SIGN_IN_NOT_SET_UP show the server's words.
  - A 502 HTML page shows "Something went wrong on our side."
  - A non-JSON 200 shows the "does not understand" message.
  - A network failure shows "Could not reach the server".
  - The password is emptied in every case.
- **Errors on the code door:**
  - 503, 422 and a network failure stay on the code step with the server's words.
  - 429, SIGN_IN_REFUSED and ATTEMPT_EXPIRED go back to the password step with the email kept and focus in the password field.
  - `{}` (no token) shows the "does not understand" message.
- **Wrong codes against the real server.** Four wrong codes each keep the code step and the same key. The fifth ends the attempt and goes back to the password step. A new attempt shows the same key, and the right code then signs in.
- **XSS.** A server `detail` of `<img onerror>`, and a key containing markup, both show as plain text. An `otpauth: "javascript:alert(3)"` link was neutralised by React 19 ("React has blocked a javascript: URL"); no dialog opened. The uncommitted edit adds an `otpauth://` check as well.
- **Session already held in the tab.** I had /me failing with a session held, then signed in by password as brk3a-i. The new session replaced the old one and My account shows brk3a-i.
- **Staff who are not active, and locked firms.** SUSPENDED staff get "This staff account is not active…" on the password step (real server). FIRM_LOCKED (mocked) shows the server's words.
- **Email clean-up.** Spaces around the email are trimmed before sending, and capitals reach the server, which lower-cases them.
- **Keyboard and layout:**
  - Focus moves to the code field on each step, back to the code field after a wrong code, and to the password field after Start again.
  - Shift+Tab from the code field goes to the otpauth link, then Copy key, then the header. There is no keyboard trap.
  - Errors use `role="alert"`.
  - No sideways scroll at 375 (normal email), at 1024 px with 200 % zoom, or at 1440.
  - axe (all impacts) found nothing on the set-up step.

## Not a finding / not tested
- After 5 wrong codes the words are "That took too long. Start again." These are the door's words (part 2a, not changed here).
- Case pages show two embedded `SignInCard`s (notes and decision), so each would now carry a password form. I did not see it: this database has no runtime case to open.
- A real firm lock against the server: I did not lock the shared Sample firms. I tested the server's FIRM_LOCKED answer with a mock instead.
