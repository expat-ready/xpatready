# Review: QA930-CARD-FOCUS (QA-930), card payments check waits on focus after a refused Connect

**1 Important, 2 Nit, 2 Pre-existing**

Reviewer round 1, 13 Dec 2026, on the exact commit `3101c5e5845d922f0043af83958aa468da12afe9` (`git diff origin/main...3101c5e584`: one file, `prototype/studio/tests/check_fo7s2_card_browser.ts`, +18 −1). The later commit 74bd5eae02 adds only the PR body (records). I did not build this. Not a risky PR (REVIEW.md §5): test-only, no money path, schema, CI or merge rule touched. Root cause or symptom: **symptom only** (finding 1). The test's own race is fixed: the old check read focus once, before the app's next-frame focus move (`section.tsx:68`). But the app has a second race of its own, and in it focus never reaches the words at all.

## Done when, word for word (BACKLOG row QA930-CARD-FOCUS)
| Clause | Met? | Evidence |
|---|---|---|
| "The suite waits on the focus state" | Met | `check_fo7s2_card_browser.ts:64-65` `page.waitForFunction` on the same focus test as before, 10 s; used at `:119` |
| "with a fail step that proves a refusal that never takes focus is caught" | Met | `:120-129`: on a bare page whose box never takes focus, the wait returns false (`:125`); the same box focused a frame later is accepted (`:127`). PASS in every run's log |
| "(FAILS when the `ref` focus line is removed)" | Met (builder's evidence) | PR body: `(said ? refused.current : …)` → `(said ? null : …)`, rebuilt copy, 54/55 exit 1 on the `:119` line. I could not rerun it because the brief forbids editing app files. The working tree's `section.tsx` matches the commit again (`git status` clean for web/) |
| "10 runs in a row … exit 0" | Met | Builder's loop on :4931 at this commit (shared scratch `runs.log`): plain 1-10 exit 0 |
| "and with CPU throttled 4x exit 0" | Met as worded | Builder's loop: cpu4x 1-10 exit 0, each 55/55 (`t1..t10.log`). But the row's outcome, "focus is on the refusal's words **every time**", is not met: finding 1 |
| "If the fix touches `section.tsx`, the breaker reads it" | N/A | `section.tsx` is not in the diff |

WAY-OF-WORKING "Every PR": "A wait a test relies on fails loudly when it times out (no `.catch(() => undefined)` after a wait)". **Met.** A timeout becomes `false`, and `false` gives a `FAIL` line from `ok` (`tests/runtime/api.ts:30`) and exit 1 (`:284`). This is the house form, used in 480 places under `tests/`. It is not a silent catch that carries on. "Every business rule has a passing and a failing test": met (K pass `:119`, K fail `:125`).

## Findings
1. **Important: the fix treats the symptom, and the app still drops focus to the page (focus race in the app, review m2).** In 5 of 110 refused Connects on :4931 at this commit, focus was on `<body>` and still there 10 s later, with the refusal words shown (`[data-card-refused]` count 1). My walk script is `/tmp/claude-0/s/815931689439/scratchpad/walk/walk.mts`, 1024 px:
   * keyboard at 4x CPU: 3/25
   * click at 4x CPU: 1/25
   * keyboard at normal CPU: 1/30
   * click at normal CPU: 0/30
   Cause, read from the code: `Button` is `disabled` while `busy` (`components/ui/controls.tsx:38`), so the browser drops focus to the body. Then `section.tsx:68` calls `requestAnimationFrame(() => refused.current?.focus())` in the same tick as `setError(said)`. When the frame comes before React commits `{error ? <div ref={refused} …>}` (`section.tsx:109`), `refused.current` is still null and `?.focus()` silently does nothing.
   The waited assertion `:119` catches this loudly (good), so the suite will still fail on a first try at a low rate. QA-930 is only half fixed, and the PR body's "What could break: nothing in the app" does not hold.
   Fix (root cause): move focus after the commit. Use a `useEffect`/`useLayoutEffect` on `error` (and on the button for the no-words case) instead of the rAF, or set the state with `flushSync` before focusing. The row then needs the breaker (it touches `section.tsx`). Keep this PR's wait and add a check that fails today: for example, repeat the refusal N times (20) in one run, or drive the timing with `page.route` holding the answer until after a frame.
2. **Nit: test proves less than it says (a negative assertion that also passes on any error).** At `:65` the `.then(() => true, () => false)` turns *every* rejection into false, not only a timeout. The fail step `:125` asserts `!false`. A predicate that throws, or a closed page, would therefore pass the fail step without showing that the wait catches a missing focus. On today's static bare page this cannot happen, so it is safe to leave. Fix: in the fail step, accept only a timeout, e.g. `.then(() => "found", (e) => e.name === "TimeoutError" ? "timeout" : "error")`, and assert `=== "timeout"`.
3. **Nit: the FAIL line carries no detail (diagnosis).** When `:119` fails, the log says only FAIL. It does not say where focus was. Fix: pass `ok(…, got, await po.evaluate(() => document.activeElement?.outerHTML.slice(0, 120)))` so a CI first-try failure shows what held focus.
4. **Pre-existing: the same race class, focus read once after a focus move in the next frame.** `check_fo7s2_card_browser.ts:227` reads `document.activeElement` straight after "Check again" shows Active. The app moves that focus in `requestAnimationFrame` (`section.tsx:52`), the same bug as QA-930. `:178` relies on a fixed `waitForTimeout(3000)` before reading focus. Fix (later row): use the same `waitForFunction` pattern (`focusedOn(p, sel)`). The diff did not cause this. Name it for an X-row.
5. **Pre-existing: a forbidden silent catch after a wait.** At `:224`, `getByText(…Active words…).waitFor({ timeout: 20_000 }).catch(() => undefined)` is exactly the pattern WAY-OF-WORKING forbids. The `ok` on `:225` does fail afterwards when the words are missing, but the timeout itself is swallowed. Fix (later row): drop the `.catch` or fold it into the `ok`.

## Questions (left-out work, P-582)
* Findings 4 and 5 sit in the same file and have the same causes as QA-930. They need a row (Lead), e.g. QA930-CARD-FOCUS-2.
* The PR body at 74bd5eae02 still has the placeholders `CPU4X_RESULT`, `CPU4X_SUMMARY`, `REVIEW_RESULT`. The builder fills them before the label. They are records, not a code finding.
* `CPU_THROTTLE` is said to "reproduce a slow CI shard" (`:21`, `:70`). In my walks, at 4x CPU no read missed only for being early (0/50); the misses at 4x were all finding 1. At normal CPU with the keyboard, 6/30 were focused only after the wait, which is the original read race. So 4x brings out the app race, not the old test race. It is not part of Done-when.

## Journey score
9 / 10 (pass, no 0; accessibility ½ for finding 1, visual quality ½ carried over). Report: `journey-test-reviewer-qa930-2026-12-13.md`, which covers the refused-Connect moment only. D1-D20 and the BIC scorecard (the case-side checks) are not re-scored: there is no screen change, and FO-7s2's last full scores are in `review-fo7s2-p2-fresh.md`.

## Could not check
The mutation rerun (I may not edit app files). A real screen reader. CI's own shard speed.

**Verdict: Changes.** Fix finding 1 (root cause in `section.tsx:68`, then the breaker reads it). Nits 2 and 3 are optional.

Reviewer: Changes 3101c5e5845d922f0043af83958aa468da12afe9

## Round 2

**0 Important, 1 Nit, 0 Pre-existing** (new in this round; findings 4-5 stay open as Pre-existing, for a later row)

Reviewer round 2, 13 Dec 2026, diff only: `git diff 3101c5e584..bd7cdeb0b6`. The diff touches two files. `section.tsx` gets +3 −1 (`:31` state, `:69` setter, `:72-73` layout effect). `check_fo7s2_card_browser.ts` gets +14 −2. The rest is records (PR body, break report, the round-1 review and journey report). Root cause or symptom: **root cause** now. Focus is moved in a `useLayoutEffect` after React commits the refusal box, not in a frame scheduled before it.

### Round-1 findings
| # | Was | Now | Evidence |
|---|---|---|---|
| 1 | Important: app focus race (`section.tsx:68` rAF before the commit) | **Fixed** | `section.tsx:69,73`: a `refocus` counter state is set in the same batch as `setError`, and `useLayoutEffect([refocus])` focuses `refused.current` (or the button) after the DOM is written and `disabled` is gone. My round-1 walk script, rerun on my copy :4933 at bd7cdeb0b6: keyboard 4x 40/40, keyboard 1x 40/40, click 4x 30/30 focused **at once** (round 1: 5/110 never focused). New fail-first check `check_fo7s2_card_browser.ts:121-131` (20 keyboard refusals). The builder showed it fails 2/2 on main's `section.tsx` at 4x CPU. The breaker read `section.tsx` (break-report-qa930.md, 0/0/0, attempts 1-13) |
| 2 | Nit: any rejection became `false` | **Fixed** | `:65` returns false only on `TimeoutError` and rethrows anything else |
| 3 | Nit: FAIL line had no detail | **Fixed** | `focusNow` (`:67`) is passed as the detail on `:121`. The 20-loop lists each miss with what held focus |
| 4, 5 | Pre-existing | Unchanged, out of this diff | Still need a later row (round-1 Questions). The same rAF form remains at `section.tsx:53` (Check again) and `:84` (closeAsk). Those are finding 4's class, not new |

### New code, checked for wrong-time firing
* **First render:** `refocus.n` is 0, so the effect does nothing (`:73`). Nothing steals focus on opening.
* **Step-up path (`:64`):** `return` in `catch` still runs `finally`, so `refocus` is set to "button" in the same commit that opens `ConfirmItsYou`. This is the same intent as the old rAF. The section's layout effect runs before the dialog's FocusScope mount effect, so the dialog records the button as its return target and then takes focus. The breaker's attempts 8-9 confirm this: focus is in the dialog, and after Cancel or Escape it is back on `[data-card-step]`.
* **Remount after sign-in:** the new instance starts at `n: 0`, so the effect does not fire. The replayed Connect's refusal then focuses its words (breaker attempt 10). The `refocusAt` m8 path (`:82`) is untouched (builder check line "after a Cancel while the sign-in was slow…" passes).
* **Leaving to Stripe (`left`):** no state set, no focus move (breaker attempt 7).
* **The same words twice:** `n` changes each time, so focus moves again (breaker attempt 3).
* **The test loop cannot pass falsely.** Pressing Enter clears the old box synchronously (`setError(null)` in the discrete event), and the focused button is not inside a `[tabindex='-1']` box, so each pass needs a new focus on a new refusal.

### My runs at bd7cdeb0b6 (copy `qa930r` :4933, `AI_LIVE=off PLATFORM_IDENTITY=local`, stopped after)
`check_fo7s2_card_browser.ts`: plain 3/3 exit 0 and `CPU_THROTTLE=4` 3/3 exit 0, each 56/56. The 20-refusal line passed with `[]` misses every time. The proxy refused `connect.fake-rail.example` 6 times. That is the check's own fake Stripe address, expected and harmless. I did not rerun the builder's mutation (I may not edit app files). I take its 54/56 exit 1 from the PR body. It fits the code: with `refused.current` → `null` the box never takes focus.

### Findings (round 2)
6. **Nit: the comment states the old timing (stale comment).** `check_fo7s2_card_browser.ts:120` still says "the page moves focus in the next animation frame". After this diff it moves focus in a layout effect after the refusal is drawn. Fix: "the page moves focus after it draws the refusal; the check still waits on the focus state, never reads it at once."

### Done when (row QA930-CARD-FOCUS), updated
The row outcome "focus is on the refusal's words every time" is now met (finding 1 closed). "If the fix touches `section.tsx`, the breaker reads it" is met by break-report-qa930.md at b2884a6e65, which has the same `section.tsx` as bd7cdeb0b6 (later commits are records only). The other clauses are as in round 1.

### Journey score
9.5 / 10 (pass, no 0). The accessibility ½ taken for finding 1 is restored: focus lands on the words at once in 110/110 walks. The visual-quality ½ carried over from round 1 stays, because there is no visual change. The report is unchanged, `journey-test-reviewer-qa930-2026-12-13.md` (round-1 scope).

**Verdict: Approve.** 0 open Important. Nit 6 is optional. Findings 4-5 need a Lead row.

Reviewer: Approve bd7cdeb0b6d53790c9396f220f3b0cd285357a90
