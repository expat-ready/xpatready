Title: screens: QA930-CARD-FOCUS — the card payments check waits for focus after a refused Connect (QA-930, FO-7s2)

**QA930-CARD-FOCUS (screens lane; started by Founder desk 2 on the founder's ask of 13 Dec: owners for every Major bug).** Fixes QA-930 (Bug in the test · Major). Test-only: no app code, no money path, no schema, no migration.

## Explainer
What changed: the card payments browser check (`tests/check_fo7s2_card_browser.ts`) now waits, up to 10 s, until focus is on a refused Connect's words, instead of reading focus at the moment the refusal appears.
Why: QA-930. The page (`web/src/modules/client-money/settings/card-payments/section.tsx:68`) moves focus to the refusal in the next animation frame; the check read focus straight after `[data-card-refused]` appeared, so a slow CI shard could read it a frame early (run 48073200938 failed it on the first try, passed on retry).
What could break: nothing in the app (it is unchanged). The check could now pass a refusal whose focus arrives late (up to 10 s); a refusal that never takes focus still fails (proved below).

## What and why
* `focusedOnRefusal(page, ms)`: `page.waitForFunction` on the same focus test as before (focus inside the `tabindex=-1` box holding `[data-card-refused]`); false on timeout, so the `ok` line fails loudly (no silent catch of a wait the test relies on).
* A fail step on a bare page: a refusal box that never takes focus → the wait returns false ("FO-7s2 K fail: a refusal that never takes focus is caught by the wait (QA-930)"); the same box focused in the next frame → found ("K pass: a refusal focused in the next frame is found").
* `CPU_THROTTLE=4` (optional env): every tab's CPU slowed 4x through Chromium's `Emulation.setCPUThrottlingRate`, to reproduce a slow shard. Off by default; CI runs unchanged.

## Plan
1. Duplicate check. 2. Wait on the focus state; fail step. 3. Mutation (the `ref` focus line removed). 4. 10 runs plain, 10 with CPU 4x. 5. Reviewer on the exact head.

## Done when; stop after 3 tries on any check
Row's Done when, word for word: "The suite waits on the focus state, with a fail step that proves a refusal that never takes focus is caught (FAILS when the `ref` focus line is removed); 10 runs in a row and with CPU throttled 4x exit 0. If the fix touches `section.tsx`, the breaker reads it (money screen)."
* Waits on the focus state: `focusedOnRefusal` (above). PASS.
* Fail step: "FO-7s2 K fail: a refusal that never takes focus is caught by the wait (QA-930)". PASS.
* FAILS when the `ref` focus line is removed: see Mutation. PASS (54/55, exit 1).
* 10 runs in a row exit 0: **10 PASS, 0 FAIL** (55/55 each).
* With CPU throttled 4x exit 0: **10 PASS, 0 FAIL** (55/55 each, `CPU_THROTTLE=4`).
* `section.tsx` not touched by the fix (only reverted after the mutation), so no breaker (row: breaker only if it is touched).

Mutation: section.tsx's refusal focus `(said ? refused.current : button.current)?.focus()` → `(said ? null : button.current)?.focus()` -> "FO-7s2 K pass: after the refusal, focus is on its words, never the page (review m2)" fails (54/55, exit 1, fresh copy rebuilt from the mutated code); restored.

## Checks and results
* `tests/check_fo7s2_card_browser.ts` on an isolated copy (qa930, :4931, live AI off, PLATFORM_IDENTITY=local) at 3101c5e584: 55/55, exit 0; then 10 in a row exit 0; then 10 with `CPU_THROTTLE=4` (10 of 10 exit 0, 55/55 each).
* `graph.mjs --check` exit 0; `count-any` 413 = 413.
* Reviews: REVIEW_RESULT

Duplicate check: searched open PRs (none naming QA930, QA-930 or card focus), remote branches (none), BACKLOG.md and history/BACKLOG-done-*.md (only this row; PAY-DIALOG-FOCUS is the payment dialog, another file; L-60-c the Connect button's visibility), main's code (`check_fo7s2_card_browser.ts` reads focus at once) and qa/BUGS.md (QA-930, this bug); none.
Docs read: playwright@1.64.1 page.waitForFunction (the package's own types/types.d.ts; the same call as check_a24_3_client_principal_browser.ts:71)
Docs read: playwright@1.64.1 Emulation.setCPUThrottlingRate (the package's own types/protocol.d.ts: "rate: slowdown factor (1 is no throttle, 2 is 2x slowdown)")
Card unchanged: no module card line touched (a test-only change in an existing check).

On the demo: nothing changes on screen (test only). Money › Settings › Getting paid › Card payments › Connect with Stripe on a server with no Stripe key: the refusal's words take focus, as before.
Cost: US$0 (live AI off, no paid call). Context share: about 25%.

## Questions for the tech lead
None.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKoxjJ3x5agZ2R22adb5
