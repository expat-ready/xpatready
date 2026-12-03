# Break report, round 2: PF-4bs part 3a (R1.5, staff sign-in: email and password, then the authenticator code)

Head checked: `2165219ba` on `claude/dazzling-davinci-m5j9me` (nothing else checked out). Isolated copy http://localhost:4571, database
`xr_studio_runtime_pf4bs3`, PLATFORM_IDENTITY=local. Never :4400. No code changed. Scope: concept §2 and §6 item 3; set-password on
/sign-in/callback and "Send a new set-password link" are part 3b and are not checked.
Method: the suite (29/29 pass on this head), plus a scratch Playwright script (each context its own X-Forwarded-For) that used the
real doors for Sample staff `user-T` (first set-up) and `page.route` to fake door answers (429, 500 HTML, odd bodies, hostile key
and otpauth, slow doors).

Verdict: Approve

## Findings

**m-a (minor). After a refused password sent with the Next button, focus is lost.** Repro: /account at 1440, type an email and a
wrong password, Tab to **Next**, press Enter. Expected: focus back on a field (the code step does `codeField.current?.focus()` on a
refusal). Actual: the error shows (role=alert, so it is announced), but `document.activeElement` is BODY, because the button is
`disabled` while busy and the page never moves focus back. The next Tab goes to the first field on the page, not the card. The same
happens on 429 and 500 answers sent from the button. Pressing Enter inside the password field keeps focus there (fields are only
read-only), so the usual path is fine. `web/src/modules/platform/password-sign-in.tsx:61` (`if (!a.ok) { setError(a.words); return; }`).

**m-b (minor, defensive). A set-up answer with an empty key leads nowhere.** Repro: fake the first door's answer as
`{"step":"set-up","attempt":"a","key":""}`. Expected: refused in words, like the other bad answers (round-1 m1/m5 fix). Actual: the
heading says "Set up your authenticator app" (and takes focus), but no key, no link and a "Finish set-up" button are shown. The check
at `password-sign-in.tsx:63` takes any string (`typeof b.key !== "string"`), and the render at `:95` needs a non-empty one. The real
server always sends a key, so nobody hits this today.

**m-c (minor, non-English input). Non-ASCII digits are refused.** Repro: on the code step type `١٢٣٤٥٦` (Arabic-Indic) or
`１２３４５６` (full-width). Actual: "Type the 6 digits your authenticator app shows."; nothing is sent. The words are clear and nothing
breaks, but a person typing on an Arabic or CJK keyboard layout is refused with no hint about which digits to use.
`password-sign-in.tsx:71` (`/^\d{6}$/` without folding the digits).

**m-d (minor). "Copy key" says nothing when the copy fails or works.** If `navigator.clipboard.writeText` is refused (as in headless
Chrome without permission), the catch at `password-sign-in.tsx:86` sets `copied=false` and nothing is shown. When it works, the
button's name changes to "Key copied", but there is no live region, so screen readers usually stay silent. The key stays readable
and typeable, so set-up still works.

## Round-1 fixes: held

- **M1 (Unicode email):** the field is `type="text"` with `inputMode="email"`. The suite sends `josé` and `müller-law.de` as typed, and
  both reach set-up. A spaces-only email is sent as `""` and refused by the server in words ("Give the person's email address.").
- **m1/m5 (empty or keyless answer):** `[]`, `{step:"code"}` with no attempt, a 500 HTML page and a set-up answer with no key are each
  refused in words, and the page stays on the password step (only the empty-string key slips past, m-b). An empty 200 from the code door
  gives "…does not understand. Start again."
- **m2 (in flight):** email and password are `readOnly` while busy. The code step's "For …" uses the attempt's email (`stage.who`),
  not the field.
- **m4 (long email at 375):** with a 160-character email holding `<b>` there is no sideways scroll. The hint wraps (`break-all`) and
  shows the text escaped (screenshot in scratchpad `setup-375-long.png`). No sideways scroll at 640 px (200 % of 1280) either.
- **m6 (set-up focus):** the heading takes focus. Tab order from it: Copy key, the otpauth link, the code field, Finish set-up, Start again.

## Also held (whole card)

- Double submit: a double click on Next sends 1 call, and Enter ×3 on a slowed door sends 1. Enter ×2 on the code step with a slowed door
  sends 1. (Two `requestSubmit()` calls from script in one task send 2; no user can do that.)
- Wrong, expired or tampered attempt, and 429 on either door: the code door's 429 goes back to the password step with the server's
  words, the email kept, and focus on the password field. The first door's 429 shows its words. Tampered and expired attempts are
  covered in the suite.
- Reload mid-flow goes back to the password step. sessionStorage and localStorage hold no attempt and no password, before or after
  sign-in (only `xr-staff-session`). The password is in no URL and no console line.
- No bearer token on any of the 19 door calls seen. The suite shows a refused password or code leaves a held session as it was.
- XSS: an email of `<img src=x onerror=alert(9)>…`, a key of `<img …>` and a server `detail` of `<img …>` are all shown as text.
  No dialog fired, and there were no page errors.
- otpauth link: `javascript:alert(1)` and `OTPAUTH://…` show no link. Only `otpauth://` does.
- Screen reader: the key is read character by character (`D C 2 N …`). The code field has a label, and its hint is linked by
  aria-describedby. The suite's axe checks are clean at 1440 (password and set-up steps) and at 375 (code step).
- Keyboard only: the whole flow at 375 works by keyboard, and "Start again" keeps the email (suite).
- The stand-in below still signs in (suite).
