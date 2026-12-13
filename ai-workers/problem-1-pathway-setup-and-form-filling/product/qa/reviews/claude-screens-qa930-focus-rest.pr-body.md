Title: screens: QA930-FOCUS-REST — Check again on card payments moves focus after the render, Cancel and Escape are tested; the card check waits on focus, with no fixed sleep or silent catch (QA-930, FO-7s2)

**QA930-FOCUS-REST (screens lane; started by Founder desk 4 on the founder's typed "go", 13 Dec 13:2x IST; row from the tech lead (Lead 5), only in records PR #6784, so the start message's spec stands in for it).** Follows #6762 (QA930-CARD-FOCUS): that PR's reviewer listed Pre-existing 4-5, and this PR fixes them. Card payments settings, focus only. No money path, no schema, no migration, no shared contract. **Stacked on #6762** (approved, in the merge queue): this branch starts at #6762's head 3338810a48. Until #6762 merges, the diff against main shows its commits as well. This PR's own code is commits 150cc924e2 and 6059e05968 (review round 1).

## Explainer
What changed: (1) on Money › Settings › Getting paid, "Check again" moves focus to the status words after React has drawn the answer, the same way #6762 moved a refused Connect's focus (a `useLayoutEffect` on a `refocus` counter, no longer a `requestAnimationFrame`). Cancel/Escape on "Confirm it's you" keeps its next-frame move: review round 1 showed that moving it at once loses focus to the page (the dialog's focus trap pulls it back). It now has its own check lines for a plain Cancel and a plain Escape, which it never had; (2) the card check waits for those focus states, and no longer reads them once after a fixed 3 s sleep; (3) every silent `.catch(() => undefined)` after a wait in the check's S4 M1 and S7 parts is gone, and the wait's result goes into the check's own line.
Why: #6762's reviewer, Pre-existing 4 (focus read at once after a next-frame focus move: `section.tsx:53`, the test's Check again line; the fixed `waitForTimeout(3000)` before the Cancel focus read) and 5 (a silent `.catch` after a wait). Removing the catch exposed a real fault: the "Active words" wait after Check again **always** threw a strict-mode error (the words also show inside "Checked with Stripe just now. …"). The catch swallowed it, so that step never waited. It now matches the words exactly.
What could break: where focus lands after Check again (the status words), on Getting paid only. Cancel/Escape behaves as on #6762's head and is now checked. The refused-Connect focus (#6762), the remount refocus (break m8, `refocusAt`) and the dialog itself are unchanged.

## What and why
* `web/src/modules/client-money/settings/card-payments/section.tsx`: `refocus.to` gains `"words"`; `checkAgain`'s `finally` sets `refocus` instead of calling `requestAnimationFrame`; the one `useLayoutEffect` focuses `refused`, `button` or `statusWords`. `closeAsk` keeps its `requestAnimationFrame`, and a comment says why: the button is already drawn, and the wait is for the dialog's trap to let go.
* `tests/check_fo7s2_card_browser.ts`:
  * `inTime(wait)`: a wait's result as a boolean, false only on `TimeoutError` (review Nit 2: the one handler for `focusedOnRefusal`, `focusedOn`, `newSignIn`, `shows`).
  * `focusedOn(page, selector, ms)`: `waitForFunction` until focus matches the selector. `newSignIn(page, old)`: until a new session is stored.
  * New: "FO-7s2 K pass: Cancel / Escape on \"Confirm it's you\" puts focus back on Connect, never on the page" (review round 1, Important): by keyboard, no extra Connect sent.
  * `shows(locator, ms)`: a `waitFor` whose timeout becomes `false` in the check's own `ok` line (any other error throws); replaces 5 silent `.catch(() => undefined)` in S7.
  * Cancel during a slow sign-in (break round 2 m8): the 3 s sleep is replaced by `newSignIn`, then `focusedOn(ps, "[data-card-step]")` (review Nit 3: a failed line shows `{ landed, focus }`).
  * Back during a slow sign-in: the 3 s sleep before reading the new session is replaced by a wait for the stored session to change, as its own line ("FO-7s2 S4 M1 pass: the slow sign-in again still lands after Back").
  * Check again → focus on the status words: `focusedOn(pc, "[data-card-words]")`, not one read.
  * `waitForLoadState("networkidle").catch(…)` before the Money menu click: removed (the click waits for the menu itself).

## Plan
1. Duplicate check. 2. `section.tsx`: Check again and Cancel through `refocus`. 3. The check: focus waits, `shows`, the sleeps. 4. Mutation. 5. 3 runs in a row on a fresh isolated copy (plus one with CPU 4x). 6. Reviewer (Opus); the breaker is not needed (no permission change; start message: "the breaker only for permissions").

## Done when; stop after 3 tries on any failing step
From the start message, word for word: "3 runs in a row pass on an isolated copy, with no fixed sleep or silent .catch left in that section (grep in the PR)."
* 3 runs in a row on a fresh isolated copy (qa930rest, :4763, live AI off, started and stopped in the same command) on 6059e05968: **run 1 exit 0 (59/59), run 2 exit 0 (59/59), run 3 exit 0 (59/59)**; then one more with `CPU_THROTTLE=4`: exit 0 (59/59). PASS. (On 150cc924e2 also 3 × 57/57, before the round-1 lines existed.)
* No fixed sleep or silent `.catch` left in the focus part. The grep, on 150cc924e2 (6059e05968 adds only `closeAsk`'s kept `requestAnimationFrame` in `section.tsx`, explained above, and shifts the test's line numbers by about 10):
  ```
  grep -n "waitForTimeout\|\.catch(\|requestAnimationFrame" tests/check_fo7s2_card_browser.ts web/src/modules/client-money/settings/card-payments/section.tsx
  84:  const serious = … waitForTimeout(300) … AxeBuilder          (axe pass, not a focus read; S1)
  160: … step.evaluate(…).catch(() => false)) … keyboard.press("Tab")   (a Tab loop's probe, not after a wait)
  186: … "Sign in again" click(); await ps.waitForTimeout(300);   (lets the slowed sign-in start before Cancel: the scenario's timing)
  188: await ps.waitForTimeout(9000);   // … any resend have landed   (proves nothing is sent: absence cannot be awaited)
  203: … "Sign in again" click(); await ps.waitForTimeout(300);   (as 186, before Back)
  204: await ps.goBack(); await ps.waitForTimeout(9000);          (as 188)
  301: … p.screenshot(…).catch(() => -1)                          (failure screenshots only)
  ```
  No focus read follows a fixed sleep, and no `.catch` follows a wait. `section.tsx` keeps one `requestAnimationFrame`, closeAsk's, on purpose (review round 1). PASS. The 300 ms and 9 s waits stay: they are the M1 scenario's own timing and its "nothing was sent" window, not focus reads. Question 1 asks whether you want those changed too.

Mutation: section.tsx's Check again focus `setChecking(false); setRefocus((n) => ({ to: "words", … }))` → `setChecking(false);` (and closeAsk's `setRefocus` removed) -> "FO-7c part 5 pass (review N1, breaker Minor 3): after Check again, focus is on the status words …" fails, `{"focused":false, …, "focus":"<body>"}` (56/57, exit 1, fresh copy rebuilt from the mutated code); restored. The Cancel line still passed without closeAsk's own focus move: Radix's dialog returns focus to the Connect button that opened it, and `refocusAt` covers the remount. That claim was **wrong** (review round 1, Important): only the slow-sign-in Cancel line existed, and `refocusAt` rescued it. A plain Cancel/Escape lost focus to `<body>`.
Mutation (round 1 fix): closeAsk's `requestAnimationFrame(() => button.current?.focus())` removed -> "K pass: Cancel on \"Confirm it's you\" puts focus back on Connect" and "K pass: Escape …" fail, `{"calls":1,"focus":"<body style=\"\">"}` (57/59, exit 1, fresh copy rebuilt from the mutated code); restored. Fail test first: on 150cc924e2 the same two lines failed the same way (57/59, exit 1).

## Checks and results
* `run-suites.sh --changed origin/main..HEAD`: it selected ALL ("every browser suite: …card-payments/section.tsx: no route found"); timed out here (exit 124). Per the skill, I ran only the touched files' suite: `check_fo7s2_card_browser.ts`, 3 + 1 runs above. No other check reads `data-card-*` or Getting paid. The PR's GitHub check runs the rest.
* `graph.mjs --check` exit 0; `count-any` 413 = 413 (base 413); `tsc --noEmit` (web) clean.
* eslint on `section.tsx`: 2 errors, **both already on main** (exit 1 on origin/main and on #6762's head as well): `react-hooks/set-state-in-effect` at the resend effect (`:77`) and `react-hooks/purity` at `useRef(Date.now())` (`:82`). Neither is a focus line and neither is touched here (Question 3).
* Reviews: reviewer (Opus) round 1 on 150cc924e2 **Changes**: 1 Important (Cancel/Escape focus fell to the page, and there was no plain-Cancel test: fixed in 6059e05968, fail test first, closeAsk keeps its frame), Nit 2 (copied timeout handler: fixed, `inTime`), Nit 3 (one `false` for two waits: fixed, `newSignIn` then `focusedOn`). `screens/fo-7s-money/review-qa930-focus-rest.md`, journey score 8.5 (a fail: accessibility 0 from the Important). Round 2 on 6059e05968 (diff since 150cc924e2) **Approve**, 0 Important, 0 Nit, 0 Pre-existing; all three round-1 findings confirmed fixed (its own mutation: closeAsk's frame removed → both new lines fail, 57/59; its walk: Cancel/Escape focus on Connect 20/20 at CPU 1x and 4x, Check again 20/20); its run 59/59 exit 0; journey score 9.5, pass. The breaker was not run: no permission change (start message). Every commit after 6059e05968 is records only.

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (no QA930-FOCUS row; it is only in records PR #6784), qa/BUGS.md (QA-930 only), open PRs (#6762, this row's source; #6784, records), main's code (`section.tsx` still has both `requestAnimationFrame` calls); none.
Docs read: none (no new library API; `waitForFunction`, `locator.waitFor`, `useLayoutEffect` as already read and used in #6762)
Card unchanged: no module card line touched.

On the demo: Money › Settings › Getting paid › Card payments, Pending › Check again: focus lands on the status words every time; Connect with Stripe → "Confirm it's you" → Cancel: focus back on the button.
Cost: US$0 (live AI off, no paid call).

## Questions for the tech lead
1. The 300 ms and 9 s waits in S4 M1 are the scenario's timing ("Cancel while the sign-in is slow") and its "nothing was sent" window, not focus reads, so I left them. Recommendation: keep them; a counter on the route could end the 9 s early, but "nothing happens" still needs a window.
2. **returnFocus for "Confirm it's you".** The deterministic fix for Cancel's focus is `returnFocus={() => button.current}` passed through `ConfirmItsYou` (`platform/staff/step-up.tsx`, shared) to `Dialog`. That file is outside this row's "Touch", so closeAsk keeps its frame (20/20 at CPU 1x and 4x in the reviewer's walk; checked here 3 + 1 runs). Recommendation: a small row giving `ConfirmItsYou` a `returnFocus` prop, for every screen that opens it.
3. Pre-existing eslint errors in `section.tsx` (`set-state-in-effect` `:77`, `purity` `:82`), on main too. Recommendation: a small screens row; not focus, so outside this row's "Touch".

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowsC3KVHCsLeViAjpX
