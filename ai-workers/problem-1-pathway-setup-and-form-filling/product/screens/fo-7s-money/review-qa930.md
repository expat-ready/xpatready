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
