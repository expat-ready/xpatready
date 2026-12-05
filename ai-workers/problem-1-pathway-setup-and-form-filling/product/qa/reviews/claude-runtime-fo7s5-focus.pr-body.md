## What and why
Founder desk for Lead 24 (5 Dec): `check_fo7s5_statements_browser.ts` test K ("Escape closes the panel and focus returns to \"Send statement…\"") kept throwing batches out of the merge queue (#4888, #4934) and has passed only on retry 23 times. P-214: this fix merges ahead of the queue.

Retry fix: check_fo7s5_statements_browser.ts

**Root cause (evidence first, P-502):** the Send statement panel is Radix Dialog. Radix's FocusScope (`@radix-ui/react-focus-scope` 1.1.12, `dist/index.mjs` lines 87-98) gives focus back on unmount **inside a `setTimeout(…, 0)`**: the cleanup schedules the close-autofocus event (our `onCloseAutoFocus` → `returnFocus` → the opener) for the next task. So the panel leaves the DOM first, and focus reaches "Send statement…" one task later. The test read `document.activeElement` the moment the panel detached, racing that timer. On a quiet machine Playwright's round trip loses the race, so the read passes. On a loaded runner the round trip can win, and the read sees `<body>`.

Measured on an isolated copy (a temporary, uncommitted probe: a MutationObserver records the active element when the panel node leaves the DOM, and a focusin listener records when the opener gets focus):
* normal CPU, 3 runs: at detach the active element is **BODY** every time (detach 2.3-2.9 ms after Escape); focus reaches the opener at 5.7-7.1 ms;
* CPU throttled ×20 (CDP), 5 runs: at detach **BODY** every time (51-72 ms); the opener focused at 139-238 ms: a 70-170 ms window in which the old read would see BODY.

The app is right: a person sees focus back on the button one task after the panel closes (WCAG 2.4.3 holds). The fault was the test reading too early.

**Fix:** the test now waits for the condition the person sees: focus on `[data-send-statement]` (`waitForFunction` on `document.activeElement`, failing loudly at 5 s), then checks it is the same button. No sleep, no retry, no app change.

**Coordination with #4888 (FO-7m, `claude/beautiful-ramanujan-ohnzcn`):** #4888 edits this test file with exactly this fix. This PR carries **its hunk byte for byte** (taken from #4888's patch), so whichever merges first, the other merges with no conflict (git sees the same change on both sides), and the fix no longer waits on #4888's own queue slot.

## Plan (as built)
1. Read #4888's diff of this file. 2. Prove the race (probe above). 3. Apply the same hunk. 4. 10 runs in a row on one isolated copy. 5. Mutation.

## Checks and results
* Done when: the suite passes 10 times in a row on an isolated copy: `zsh studio/tools/isolated.sh fo7s5r 4448 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local`, then `tsx studio/tests/check_fo7s5_statements_browser.ts 4448 xr_studio_fo7s5r` ×10 at 80d10bae18: **10/10 runs exit 0, each 30/30 passed, 0 FAIL lines** (run 1-10: 30/30 each).
* Mutation: the wait pointed at an attribute that never gets focus (`data-send-statement-x`) → K fails, **29/30** (copy :4449). Restored.
* Fail first: the race is shown by the probe above (focus on BODY at detach in 8/8 runs). The old read's failure is timing-only; it failed in batches (#4888, #4934) and passed on retry 23 times (retry-watch).
* Tests-only change: no app code, no migration, no new library, no new key. Live AI off; no network; **cost US$0**.
* Stop after 3 tries on the same failing test (brief rule): 1 try used.

## Review
(rounds below)

## On the demo
Nothing changes on the demo (test only).

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (no row for this retry), open PRs (#4888 carries the same hunk inside FO-7m's wider change; this PR takes it alone, byte for byte, as the brief asks), `main` (the K line reads focus at detach), `qa/BUGS.md`; found #4888 (same hunk, compatible by design, not a duplicate row).

Docs read: none (no new library API; Radix FocusScope 1.1.12's own source read in node_modules for the cause)


🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRhoUhQQsXt6JSuAQ9
