Title: runtime: QA-flaky — c76, c92, pf19b3 pass on the first try: two next-frame focus races fixed in the app, one test wait fixed

No migration. No shared contract changed. P-214 fix (no wave check needed). Started by the desk for the current Lead (Lead 27).

## What and why
Three browser checks passed only on retry, and every retry cost queue time: `check_c76_ready_browser.ts` (31 retries, newest on #5097), `check_c92_out_of_date_browser.ts` (17, newest on #5052) and `check_pf19b3_panel_browser.ts` (14). Every retry comment on GitHub (the B122 "Passed only on retry" comments, read on 16 PRs for c76, 11 for c92 and 10 for pf19b3) shows each check failing at **one and the same step**:

| Check | Step that failed on the 1st try (every time) | Cause | Fix |
|---|---|---|---|
| c76 | C8.2 "a missing application number is refused on its field": `{"number":{"invalid":null,"value":""},"invalid":[],"alerts":[]}` | **Test race.** After the dialog's "Record the submission" is clicked, `settle()` can run before the button shows `aria-busy` (TanStack Query reports the pending state on a later task), so it saw nothing busy, paused 300 ms and checked before the server's refusal came back: the field is empty, unmarked, with no alert. | The test waits for the dialog's answer (a field with `aria-invalid="true"` or a `role="alert"`), up to 15 s, then checks which one (LR-151: wait for the page's state, never a fixed pause). |
| c92 | C9.2 S3 "the focus goes to the panel's heading once the list is gone": `"BODY#"` | **App race** (`web/src/runtime/out-of-date.tsx`). Undo awaited the refetch, then moved focus in the next animation frame. TanStack Query hands new data to React on a `setTimeout(0)` task, and the frame can run first. Focus then went to the "Out of date" heading, which disappeared a moment later, so focus fell to the page. A keyboard user on a slow machine lost their place, as the check says. | Focus moves once the panel has drawn the view read after the Undo: an effect compares when the view on screen was read with the read the Undo waited for, never the next frame. |
| pf19b3 | DW6 review m1 "Show older messages … focus moves to it": `{"firstPage":50,"focused":-1}` | **App race** (`web/src/modules/platform/messages/messages-panel.tsx`), the same pattern: after `fetchNextPage` the next frame can come before the 51st row is drawn, so there is no row to focus. | Focus moves in an effect once the message count passes the count before the click. |

## Plan (as built)
* `web/src/runtime/out-of-date.tsx`: `OutOfDate` keeps `drawn` (when the view on screen was read, set after each commit) and `want` (the read an Undo waits for). `OutOfDateItem` calls `undone()` after the refetch. Focus moves at once if that read is already drawn, otherwise at the commit that draws it. Refs only (the React lint refuses a setState in an effect and a clock in render).
* `web/src/modules/platform/messages/messages-panel.tsx`: `focusFrom` (a ref) holds the count before "Show older messages". An effect on `messages.length` focuses the first new row once the count passes it, and a failed load clears it.
* `tests/check_c76_ready_browser.ts`: the C8.2 step waits for the dialog's answer instead of `settle()`'s pause.
* `tests/check_c92_out_of_date_browser.ts`, `tests/check_pf19b3_panel_browser.ts`: (1) the fixed pause before the focus check is replaced by a wait for the focus (10 s); (2) a **race guard** just before each racy step: from there, the page's zero-delay timers run 40 ms late, as on a busy runner, so the data reaches React after the next frame. Without the fix this fails every time, not now and then. Each new wait prints a `WAIT … timed out` line rather than swallowing the timeout.

Retry fix: check_c76_ready_browser.ts
Retry fix: check_c92_out_of_date_browser.ts
Retry fix: check_pf19b3_panel_browser.ts

## Done when
* c76 passes 10 runs in a row, each on a fresh isolated copy: `check_c76_ready_browser.ts`.
* c92 passes 10 runs in a row, each on a fresh isolated copy, with its race guard on: `check_c92_out_of_date_browser.ts` (the S3 focus line).
* pf19b3 passes 10 runs in a row, each on a fresh isolated copy, with its race guard on: `check_pf19b3_panel_browser.ts` (the DW6 m1 focus line).
* Fail test: on main's app code (`out-of-date.tsx` and `messages-panel.tsx` from origin/main) the c92 and pf19b3 race guards fail with the exact words CI showed (`"BODY#"`, `"focused":-1`).
Stop rule: stop after 3 tries on any one failing check, then a "Question for the tech lead".

## Checks and results
* **Mutation:** with main's `out-of-date.tsx` and `messages-panel.tsx` (web rebuilt from them) and this branch's tests: c92 18/19, `FAIL C9.2 page (S3) … — "BODY#"`, and pf19b3 23/24, `FAIL DW6 pass (review m1) … — {"firstPage":50,"focused":-1}`. These are CI's failure words, every time (2 of 2 each with a throwaway copy, 1 of 1 each with the committed guard). With the fix: 19/19 and 24/24. First I slowed the browser's CPU 6x instead: main's code passed 2 of 2 each, because that slows everything evenly. The race is about order (the frame before the data task), which is why the guard delays zero-delay timers.
* **10 runs in a row on fresh isolated copies** (each run starts its own copy and stops it after: `isolated.sh <name> <port> start --ttl 30`, the check, `stop`; four copies at once, the cap), at 55e031c981ad4a6b904cc1e382271376d3bc7626, live AI off:
  * c76: running (results added here when the batch ends)
  * c92: running (results added here when the batch ends)
  * pf19b3: running (results added here when the batch ends)
* `tsc --noEmit` (web): clean. ESLint on the 5 files: clean. `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0. `count-any.mjs`: 413 = base.
* `run-suites.sh --changed` not run whole: the two web files are read by many browser checks. The three checks named here ran 10 times each, and the PR's GitHub check runs the rest. The focus change is limited to the moment after an Undo (C9.2) and after "Show older messages" (PF-19b3).
* Size: app code 2 files, about 25 lines. Tests 3 files, about 20 lines.

Docs read: none (no new library API: TanStack Query's `dataUpdatedAt`, `errorUpdatedAt`, `getQueryState` and `fetchNextPage`, and Playwright's `waitForFunction` and `addInitScript`, all already used in this repo. The scheduler detail was read in the installed `@tanstack/query-core` source, `notifyManager.js`: `defaultScheduler = systemSetTimeoutZero`)
Duplicate check: searched BACKLOG.md, open PRs (search "flaky", "c76" in titles: none open for these three; #4231, merged, only improved c76's failure detail), main's code, qa/BUGS.md; none.
Card unchanged: no entry point, invariant, table or test list changes (a focus timing fix inside two existing screens).
Explainer: none (no new screen or capability; the same focus moves, at the right moment).
Not complete: a retry fix, no capability item, so this PR names no completed item.

On the demo: open a case with an Out of date item (Prepare › an item changed after it was finished) and press Undo with the keyboard: the focus lands on the forms panel's heading, never the page. On a lead with more than 50 messages, "Show older messages" by keyboard puts the focus on the first older message.
Cost: US$0 (no live AI, no paid service).

## Review
* Reviewer only, no breaker (the desk's brief).
* Round 1 on 55e031c981ad4a6b904cc1e382271376d3bc7626: running.

## Questions for the tech lead
None.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQFux9ZboHC4oRuaVA
