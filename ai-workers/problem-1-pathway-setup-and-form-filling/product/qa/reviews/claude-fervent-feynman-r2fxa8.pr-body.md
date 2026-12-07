**What and why.** R1.43 (a staff member's own calendar), row FO-3s6-FOCUS (QA-907, Lead 43, the founder's order of 7 Dec). The fo3s5 browser check's step "Dismiss by keyboard returns the focus to Connect Google" failed 3 times in merge batch 47717256755 (shard 22). Cause: on My calendar, Dismiss took the notice away and then moved the focus one animation frame later (`requestAnimationFrame`). Between that commit and the next frame the focus sat on the page body, and on a slow runner the check read it there (`focusAfter: "BODY"`). The fix moves the focus in the same commit that removes the notice, before the browser paints, so there is no gap. The test is unchanged and stays strict: it reads the focus right after the notice is gone.

**Change.** All paths below are under `prototype/studio/`.
* `web/src/modules/front-office/booking/my-calendar/my-calendar-page.tsx`: Dismiss sets a ref flag and clears `?calendar=`. A layout effect (`React.useLayoutEffect`) then focuses Connect Google or Reconnect, else the state heading `#cal-state`, else `#cal-root`, in the same commit. While the page is still loading, the flag waits for the next commit. The `requestAnimationFrame` call is gone.
* No test, contract, API or schema change.

**Done when** (each with its test):
1. `tests/check_fo3s5_calendar_browser.ts` passes 10/10, each run on a fresh isolated copy (fo3s5 :4435, started and stopped per run, live AI off): 10 runs, 24/24 each, `focusAfter: "GOOGLE"` each.
2. The same check is green in ci on this PR's head (shard with check_fo3s5).

stop after 3 tries on the same failing test, then ask the tech lead.

**Mutation.** A scratch copy of the check (not committed) delayed every `requestAnimationFrame` callback by 300 ms (`addInitScript`), to act like a slow CI runner.
* On main 1c84dd007d (old code): 23/24, the Dismiss step FAIL with `focusAfter: "BODY"`. This reproduces the merge batch's failure.
* With this fix: 24/24.
* Plain CPU throttling (CDP, 6×) did not reproduce it. Main's unchanged check passed 5/5 on this idle machine, so only the slow-frame copy shows the race.

**Checks.**
* check_fo3s5_calendar_browser: 10/10 on fresh copies (Done when 1).
* typecheck.mjs: PASS (15 known, 0 new). eslint on the changed file: exit 0.
* Walk at 1440 px: the fo3s5 browser check walks Not connected → `?calendar=partial` notice → Dismiss by keyboard → Connect Google → Allow → Connected, exit 0 each run.

**Explainer.** On My calendar, after a notice such as "Not connected: Google was not allowed to do everything we need…", pressing Dismiss now puts the keyboard focus straight on Connect Google. Before, there was a moment where the focus was on nothing, and a slow machine could see it.

**Plan.** (1) Duplicate check. (2) Reproduce on main's head. (3) Fix the focus in the page. (4) 10 runs on fresh copies. (5) Reviewer on the exact head.

Duplicate check: read origin/main 1c84dd007d on 7 Dec; searched the open PRs (gh api pulls): #5565 (`claude/nice-galileo-bdojyc`) is qa's records PR that logs QA-907; it changes no app code, so it is not a fix; none other names the calendar or Dismiss. Searched `qa/BUGS.md` (QA-907 only) and main's code (`my-calendar-page.tsx`, the one `requestAnimationFrame` focus); none found.

Docs read: none (no new library API; `React.useLayoutEffect` and `useRef` as already used in this app).

Retry fix: check_fo3s5_calendar_browser.ts

**Questions.** None.

On the demo: nothing visible changes on :4400; Dismiss's focus lands without a gap. Cost: US$0 (no live Google call, no secret, live AI off).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKov2PsZXQTkacEH5Zei
