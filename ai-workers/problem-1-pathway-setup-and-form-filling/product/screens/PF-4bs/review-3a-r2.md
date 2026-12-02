# PF-4bs part 3a review, round 2: firm staff sign-in card (R1.5, staff sign-in on Cognito)

I reviewed head `2165219ba44e8d5abb373e67a52ec7f0087be12e` (branch `claude/dazzling-davinci-m5j9me`). This is round 2, so I read only the diff (P-277): `git diff ccf700562..2165219ba`, which covers commits c2e614889 and 2165219ba. The PR is risky (sign-in, REVIEW.md §5).
The round-1 records are on `origin/review/dazzling-davinci-m5j9me`: `screens/PF-4bs/review-3a.md` (reviewer, Changes ccf700562) and `break-3a.md` (breaker, M1 and m1-m6).

**0 Important, 0 Nit, 0 Pre-existing new.** Round-1 item 6 (the demo form shows on every server) is still open as Pre-existing and is not repeated here.

## What I ran
* The suite on :4573 (db `xr_studio_runtime_pf4bs3m`, `PLATFORM_IDENTITY=local`), serving this head: **29/29, exit 0**. I reproduced it myself.
* My own scratch Playwright walk on :4573 (not committed), for the breaker's minors that have no suite line:
  * m1: a 200 answer with an empty body, and one with `null`, both show "The server answered in a way this page does not understand. Try again." There is no page error.
  * m5: `{step:"set-up", attempt}` with no `key` gets the same words and stays on the password step. The set-up step does not render.
  * m2: Email is `readOnly` while `/sign-in` is slowed to 1.5 s. Typing into it in flight changes nothing, and the code step names the email that was sent.
  * m4: an email of 132 characters at 375 px gives no sideways scroll. The hint wraps (`break-all`). Screenshot: `long-375.png` in the scratchpad.
  * Email is `type="text"` with `inputmode="email"`.

## Round-1 findings, each checked
| Round 1 | Fixed? | Evidence |
|---|---|---|
| Reviewer I1: the card's `failed` reason showed inside the stand-in (root cause) | **Fixed, root cause** | `frame.tsx:47`: the reason is now a card-level Notice above both forms. The stand-in's `error` starts as null and is set only by its own submit (`:34`). Tests at `check_…browser.ts:180-181`: the reason shows once at card level (pass), and never inside `[data-stand-in-sign-in]` (fail). Breaker m3 is the same defect and is fixed by this too. |
| Reviewer I2: the no-bearer rule was untested | **Fixed, with a test** | `check_…browser.ts:172-191`: the tab holds a live token and `/me` answers 503. A wrong password, the right password, then a wrong code are sent. The test asserts 2 + 1 door requests, all with no `authorization` header, and the stored session byte-for-byte unchanged. The mutation "door() calls staffApi" would now fail both lines (a header is sent, and the 401 clears the session). |
| Reviewer nit 3: the stand-in button had primary style | Fixed | `frame.tsx:56`: `variant="secondary"`. The name and labels are unchanged, and the stand-in test still passes. |
| Reviewer nit 4: `aria-label` on `<code>` | Fixed | `password-sign-in.tsx:102`: an `aria-hidden` span with the groups, plus an `sr-only` span with the spaced characters. The suite reads the key from `[aria-hidden]`. |
| Reviewer nit 5: the otpauth scheme was unchecked | Fixed | `password-sign-in.tsx:108`: the link renders only for `otpauth://`. |
| Reviewer question: restarts on ATTEMPT_EXPIRED and 429 were untested | Answered with tests | `check_…browser.ts:194-204`: both go back to the password step with the server's words, the email kept, signed out. |
| Breaker M1: Unicode emails were blocked by `type="email"` (root cause) | **Fixed, root cause, with a test** | `password-sign-in.tsx:133`: `type="text" inputMode="email" spellCheck={false} autoCapitalize="none"`, and the server decides what is an email. Tests at `:206-220`, one for `josé@` and one for `@müller-law.de`: a wrong password reaches the door exactly as typed and is refused in the door's words (fail), and the right password reaches set-up (pass). |
| Breaker m1: a null or empty 200 threw an error | Fixed | `:62-63` and `:73-75` guard a `null` body on both doors. My walk confirms it. |
| Breaker m2: the fields could be edited while busy | Fixed | `readOnly={busy}` on both fields. The attempt's email is captured as `who` (`:56`) and shown from `stage.who`. My walk confirms it. |
| Breaker m4: a long email overflowed at 375 px | Fixed | `break-all` on the hint (`:112`). My walk confirms it. |
| Breaker m5: a set-up answer with no key led nowhere | Fixed | `:63` refuses a set-up answer that has no string `key`. My walk confirms it. |
| Breaker m6: focus skipped the set-up steps | Fixed, with a test | `:50`: on set-up, focus goes to the step heading (`tabIndex={-1}`). The code step still focuses the field. Suite line `:116-117`. |

## The fixes introduce nothing new (checked)
* **`readOnly` while busy:** busy is set only after submit, so `required` checking (which skips read-only fields) has already run. Next is disabled while busy (`controls.tsx:37`, `disabled || busy`), so Enter cannot send twice. The fields become editable again on every answer.
* **`type="text"`:** `required` still blocks an empty field. A whitespace-only email trims to "" and the server refuses it in words. Autofill is kept (`autocomplete="username"`). The mobile keyboard is kept (`inputmode="email"`).
* **Focus on the set-up heading:** the heading is focusable only by script (`tabIndex=-1`), so Tab order is unchanged. A wrong code still returns focus to the field (`:81`). axe is clean on set-up (suite).
* **Per-run X-Forwarded-For in the test:** `FROM` is a random 198.18.0.0/15 test-net address, sent only by this suite's browser contexts. Per routes.ts:16 the server keys on the last hop. Behind the real load balancer the last hop is the LB's own, so this test seam does not hide a production behaviour, and the limiter itself is part 2a's, outside this diff. The only cost is a 1-in-65k chance that two runs collide, which would show up as a visible "too many tries" failure, never a false pass.
* **Card-level Notice:** it reuses the same title "Not signed in". It sits outside both forms and is announced by Notice's alert. On embedded cards the h3/h4 order is unchanged.

## Journey score (reviewer, the one score for this check)
**8.5/10, pass**, carried from round 1 (`screens/PF-4bs/journey-test-reviewer-2026-12-02.md`). Under the round-2 rule (diff only) I ran no new journey. The diff only fixes defects on that journey (the reason's placement, Unicode emails, set-up focus); it adds no new steps or screens, and none of the round-1 criteria regress.

## Could not check
A real screen reader on the heading focus and the sr-only key; Cognito (part 2b is not on main); an intended user's unaided walk.

**Verdict: Approve.** No Important is open. Every round-1 Important (reviewer I1 and I2) and the breaker's Major M1 is fixed, at the root cause, with a pass and a fail test.

Reviewer: Approve 2165219ba44e8d5abb373e67a52ec7f0087be12e
