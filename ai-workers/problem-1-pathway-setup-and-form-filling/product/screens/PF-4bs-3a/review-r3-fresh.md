# PF-4bs part 3a (R1.5 staff sign-in card): review round 3, fresh reviewer, diff only

0 Important, 2 Nit, 0 Pre-existing

* **Scope:** `git diff 2165219ba 128af6b77896641c07ffa249159dc16c201f76a5` only ("Lead allows round 3": a fresh reviewer, diff-only from the last approved head). Code in the diff: `web/src/modules/platform/password-sign-in.tsx` (+9 −6) and `tests/check_pf4bs_signin_page_browser.ts` (+2). The other two files are records (`break-report-r2.md`, the draft `pr-body.md`), skipped (REVIEW.md §2). Risky PR (sign-in, REVIEW.md §5).
* **Order:** I formed this view before reading any earlier review. The break report (round 2) is context only.
* **Working tree:** at a newer head. `git diff --stat 128af6b77 HEAD` on `web/` and the suite is empty, so I ran the reviewed code.

## What the diff claims, checked
| Break r2 item | Change | Proved by | Holds? |
|---|---|---|---|
| m-a: focus goes back to the password field after a refusal sent with Next | `password-sign-in.tsx:62`: `requestAnimationFrame(() => passwordField.current?.focus())` on `!a.ok` (and on the unreadable-answer path, `:64`) | Suite check at `check_pf4bs_signin_page_browser.ts:108`. It would fail without the fix: Next is `disabled` while busy (`controls.tsx:37`), so focus falls to `<body>`. | Yes: suite PASS. In my own walk, focus was on the password field after both Next and Enter. |
| m-b: a set-up answer with an empty key is refused in words | `:64` adds `\|\| !b.key` | No check in the suite (Nit 1) | Yes, by my walk: an empty key gives "The server answered in a way this page does not understand. Try again.", stays on the password step, focus on the password field. |
| m-d: Copy key says the result in a role=status line | `:88` uses three states, `null`/`"yes"`/`"no"`. `:104–106`: the button label is fixed, and a `role="status"` span that is always rendered holds the result. `restart` clears it (`:52`). | No check in the suite (Nit 1) | Yes, by my walk. Allowed: "Key copied." and the clipboard holds the key. `writeText` refused: "Could not copy: type the key instead." No `navigator.clipboard`: the same words. After Start again: empty. The live region is in the page before its text changes, so it is announced. |
| m-c | not changed (a recorded answer) | — | Not a finding: no change in the diff. |

## Findings
1. **Nit (untested fix).** `password-sign-in.tsx:64` (m-b) and `:88`, `:106` (m-d) have no check in the suite. Only m-a got one (`check_pf4bs_signin_page_browser.ts:108`), so a regression in either would pass CI. Neither is a "Done when" line, and REVIEW.md §7 asks for a failing test first only for Important findings, so this does not block. Fix: add two checks with `page.route` on `/api/platform/session/sign-in`. (a) A `{step:"set-up", key:""}` answer shows the words, stays on the password step, and focuses the password field. (b) Add an init script that makes `navigator.clipboard.writeText` reject, then check that `[data-copy-status]` reads "Could not copy: type the key instead."
2. **Nit (incomplete input check; fixes the symptom, not the root cause).** `password-sign-in.tsx:64`: `!b.key` refuses only `""`. A key of spaces passes the check and shows a set-up step with a blank key. I walked this with a faked answer of `key: "   "`: the step showed, the key box was empty, and Copy key said "Key copied.". Part 2a's door always sends a base32 key, so no real user hits this today. Fix: `!b.key.trim()`, or check `/^[A-Z2-7]+=*$/`.

No Important. No new bug in the diff. The `restart`, `copied` and focus changes do not touch the session token, the doors' bearer-free calls, or storage. The suite's "attempt and password in no storage" and "no bearer token" checks still pass.

## Evidence (run by me on isolated copy `runtime_pf4bs3f`, port 4577, `PLATFORM_IDENTITY=local`; never :4400)
* `npx --prefix studio tsx studio/tests/check_pf4bs_signin_page_browser.ts 4577 xr_studio_runtime_pf4bs3f`: **30/30 passed**, including the new m-a check.
* A probe script (deleted afterwards; no code changed) faked the door's answer with `page.route` at 1024 and 375 px:
  * Enter and Next refusals: focus on the password field.
  * Empty, space and good keys: results as in the table and Nit 2.
  * Copy key allowed, refused and missing: results as in the table.
  * axe WCAG 2.2 A/AA on the set-up step with the status line: 0 violations.
  * At 375 px: no sideways scroll, no page errors.
* I did not run the builder's 4 mutations (I may change no code). For m-a, the reasoning above shows the check fails without the fix.

## Journey test (reviewer role, limited to what this diff changes): 9.5 / 10, pass
Journeys walked, each as a staff member signing in:
1. Wrong password sent with Enter, then with Next. Focus lands back on the password field, ready to retype.
2. First sign-in, then Copy key. Copying works, and the result is shown and announced.
3. First sign-in where copying is blocked. The page says to type the key instead.
4. The server answers set-up without a key. The page refuses it in words and returns to the password step.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Suite 30/30: password, then set-up, then code signs in |
| Next step obvious | 1 | Focus returns to the field to retype; "type the key instead" says what to do |
| Plain words | 1 | "Key copied." and "Could not copy: type the key instead." |
| Feedback and state | 1 | Status line for both copy outcomes, cleared on Start again |
| Correct data | 1 | Clipboard holds the exact key; no storage or token change (suite) |
| Error recovery | 1 | Refusal and a missing key both return to a usable password step |
| Accessibility and sizes | 1 | Live region rendered before its text; axe clean; 375 px no sideways scroll |
| Speed | ½ | Not timed against STANDARDS.md §9 (no `JOURNEY_STRICT` run in this diff-only round) |
| Visual quality | 1 | Screenshot at 375 px: the status line sits under the button, muted, and wraps cleanly |
| Trust and sources | 1 | Stand-in still marked Sample (suite); nothing new to source |

Not tested: a real screen reader announcing the status line, and an unaided walk by an intended user (D17 and D20 stay with the founder). Full report: `journey-test-reviewer-2026-12-02.md`.

## Questions (left-out work, P-582)
* None new. m-c (Arabic-Indic and full-width digits refused, with words) stays as answered in break round 2. If it is to be accepted later, it needs its own row.

Reviewer: Approve 128af6b77896641c07ffa249159dc16c201f76a5

Verdict: Approve
