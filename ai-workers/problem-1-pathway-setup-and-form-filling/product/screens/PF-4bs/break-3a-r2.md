# PF-4bs part 3a, break round 2 (diff only): firm staff sign-in page (R1.5)

- **Head:** 2165219ba44e8d5abb373e67a52ec7f0087be12e (branch claude/dazzling-davinci-m5j9me)
- **Diff attacked:** ccf700562..2165219ba, `web/src/modules/platform/password-sign-in.tsx` and `frame.tsx`. All paths are under `prototype/studio/`.
- **How I ran it:** the running copy on :4573 (db xr_studio_runtime_pf4bs3m, PLATFORM_IDENTITY=local), Playwright with Chrome. Each context sent its own X-Forwarded-For.
- **Staff:** fresh staff invited for this run, named `brk3r2-*`. I raised the seat limit by 100 for the run and set it back to 5 afterwards (checked).
- **Rules kept:** I did not rebuild or edit the repo. US$0.
- **Scripts and screenshots:** scratchpad `r2/`.

**Verdict: Approve.** There are no Blockers or Majors. Round 1's M1 and m1 to m6 are fixed. The fixes bring 2 new minors and 2 nits.

## Round 1 findings re-tested
- **M1 (Unicode emails) is fixed.**
  - `brk3r2-josé-…@example.com` is sent as typed and reaches the set-up step.
  - `brk3r2-…@müller-law.de` is sent in Unicode (not punycode) and reaches the set-up step. The code from its key then signs the person in, and My account shows the Unicode email.
- **m1 (empty or null answer) is fixed.**
  - Password door: `null`, `[]` and `"hello"` each show "The server answered in a way this page does not understand. Try again."
  - Code door: `null`, a 204 with no body and `{token:5}` each show "…does not understand. Start again."
  - No page errors in any case.
- **m2 (fields editable while busy) is fixed.**
  - With `/sign-in` slowed by 2 s, typing "zzz" and Ctrl+A then Delete in Email left the value unchanged (`readOnly=true`).
  - Two Enters plus a third Enter from the read-only email field sent 1 request.
  - The code step's hint uses the email that was sent (`stage.who`).
- **m3 (card's reason inside the stand-in, also the reviewer's I1) is fixed.**
  - When `/me` answers 500 with a session held, "Not signed in: Server trouble" now shows at card level, above the password form. Inside `[data-stand-in-sign-in]` the count is 0 (screenshot `r2/me-failed-r2.png`).
  - The stand-in's own refusal (wrong firm key) still shows inside the stand-in block, and the card notice is absent then.
- **m4 (long email at 375 px) is fixed.** A staff member with a 150-character domain reached the set-up step at 375 px with no sideways scroll (scrollWidth minus innerWidth = 0). Screenshot `r2/long-375-r2.png`.
- **m5 (set-up answer with no key) is partly fixed.** A missing key or a numeric key is now refused in words. An empty-string key is not (see n2 below).
- **m6 (screen reader moved past the set-up steps) is fixed.**
  - On set-up, focus goes to the H2 "Set up your authenticator app".
  - Tab order from there: Copy key, otpauth link, code field, Finish set-up, Start again.
  - After a wrong code, focus goes to the code field. Start again moves focus to the password field and keeps the email.

## New minors from the fixes
- **n1. A set-up answer whose `otpauth` is not a string takes the whole page down.** `password-sign-in.tsx:108`
  - *What I did:* mocked `/sign-in` to answer `{step:"set-up", attempt:"a", key:"ABCDEFGHIJKLMNOP", otpauth:123}`, then typed any email and password.
  - *Expected:* the page refuses the answer in words, like the other bad answers. At ccf7005, the link was simply rendered.
  - *Actual:* `TypeError: n.otpauth?.startsWith is not a function`. The app's error boundary replaces the page with "This page could not be shown" (screenshot `r2/otpauth-number.png`). A reload recovers it.
  - *Cause:* the new `?.startsWith` check assumes a string, but the guard at `:63` checks `key` and not `otpauth`.
  - *Severity:* Minor. It needs a misbehaving server or adapter, such as part 2b's Cognito adapter.
- **n2. An empty-string key still leads nowhere (what is left of m5).** `:63`, `:95`
  - *What I did:* mocked `{step:"set-up", attempt:"a", key:""}`.
  - *Why it gets through:* the guard checks `typeof b.key !== "string"`, so `""` passes. The render then tests `stage.key`, which is falsy.
  - *Actual:* the heading says "Set up your authenticator app", the text below says "Open your authenticator app and type the code…", and no key is shown. Nobody can finish set-up from this.
  - *Severity:* Minor.

## Nits
- **The server's body can overwrite the page's own stage fields.** `:64`
  - *Cause:* `setStage({ at: "code", who, ...b })` spreads the body last.
  - *Mocked results:* an answer carrying `who:"attacker@evil.example"` makes the hint say "For attacker@evil.example". An answer carrying `at:"password"` silently leaves the person on the password step with no message and the password already emptied.
  - Spreading `b` before `at` and `who` would stop both.
- **The card's "Not signed in: Server trouble" notice stays up during sign-in.** `frame.tsx:47`
  - *What happens:* with `/me` failing, the person signs in by password. The `role=alert` notice stays above the set-up step for the whole flow.
  - *Why it is only a nit:* this is accurate (they are not signed in yet) but stale. It was the same inside the stand-in at round 1.

## What held
- **`type="text"` with `inputMode="email"` does not let junk through.**
  - No browser check runs (`validationMessage` is empty), and the server refuses each bad value in words. The page stays on the password step with no page error and no sideways scroll.
  - "not an email", "a@b c@d" and a right-to-left override character (U+202E) plus `evil@…` each give "The email contains a space or an invisible character…".
  - Three spaces are trimmed to "" and give "Give the person's email address."
  - `<script>@x` and an email over 300 characters each give "That is not an email address (name@example.com)." The words show as plain text.
- **Read-only while busy does not break the flow.**
  - After the answer, the fields are editable again and the password is emptied.
  - `required` cannot block a resubmit during flight, because the Next button is also disabled while busy.
- **Key and otpauth link.** The sr-only key span and the `otpauth://`-only link render. The real key works: the TOTP code from it signs the person in.
- **Layout.** No sideways scroll at 1024 px with 200 % zoom (512 CSS px at 2x) on the set-up step.
- **Page errors.** None across all scenarios, apart from the deliberate n1 crash, which the error boundary caught.
