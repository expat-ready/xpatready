Title: screens: J42-TARGET (R1.3) — booking manage page: the times scroll in their own box, so the Move bar never covers a time (axe target-size, WCAG 2.2 SC 2.5.8; QA-1074)

**What and why.** J42-TARGET (R1.3: main always works; a red nightly is fixed first). Main's nightly run 48928209184 (head 582b18c48d) was red on one step: j_42 W2 "choose a new time: axe finds no WCAG A/AA violation" failed with `target-size: 1` (QA-1074). The page is the public booking manage page after "Reschedule".

**Root cause (P-502), read in axe-core 4.14.0's own `targetSizeEvaluate`.** axe subtracts the rectangles of other widgets drawn on top of a target. The "Move to this time / Back" bar was `sticky bottom-0` over a list of up to two weeks of times (4,027 buttons in the walk). Whatever row met the screen's bottom edge sat partly under the bar's two buttons. When less than 24 px of a time was left uncovered, axe failed it as "partially obscured". Which row gets cut depends on how many times are left today, so on the hour. That is why the nightly passed on some heads and failed on others with no web change.

The element axe names, from the sweep below on today's main: `div:nth-child(1) > ul > li:nth-child(73) > button` (a time). Message: "Target has insufficient size because it is partially obscured (smallest space is 64.9px by 16px, should be at least 24px by 24px)".

Note: the scroll padding QA-1074 suggests would not fix this. Padding moves the list's end; the axe check runs with the page unscrolled, where the bar still covers a middle row.

**Plan and change** (`web/src/modules/front-office/booking-public/manage-page.tsx`, one file):
* The times (`role=radiogroup`, now also `data-move-times`) scroll inside their own box: `max-h-[min(28rem,55dvh)] overflow-y-auto overscroll-contain`. The box has a rounded border, so a person can see the list goes on.
* The Move bar is no longer `sticky`. It follows the box in the page's flow, so no element is ever drawn over a time.
* `scroll-mb-28` on each time is removed. It was there only to keep a focused time clear of the sticky bar (breaker M3 on FO-3w part 2); with no bar over the list, the box scrolls the focused time into view itself.
* Each time gets `scroll-my-1`, so its 3 px focus ring is not clipped at the box's edge (review N1).
* No words, steps or API change. No other booking page has this bar (`grep sticky web/src/modules/front-office/`: none left), so there is no shared component to fix.

**Plan, round 2** (review round 1 on 7a5bfab79b: Changes, 1 Important):
* I1, fixed: `tests/check_fo3w_manage_browser.ts` gains a committed check, `FO-3w J42-TARGET (SC 2.5.8)`. The suite runs on a fixed clock. At 360×640 and 1440×600 the check:
  * asserts the times are taller than the screen, so the check can bite;
  * scrolls the page from 0 to 400 px in 8 px steps;
  * at each step, asserts no Move-bar button lies over the visible part of any time (each time clipped to its scroll box);
  * then runs axe `target-size`.
  It fails on main's code and passes on the fix, at any hour.
* N1, fixed (`scroll-my-1`). N2, fixed: the break-M3 lines no longer say "sticky".
* Pre-existing P1 (each of the times is its own Tab stop; one Tab stop with arrow keys is the usual radio-group pattern) is the same on main. Not in this row; noted under Questions.

**Checks and results** (each command and its exit code):
* Round 2: `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_fo3w_manage_browser.ts 4533 xr_studio_screens_fo3wm`, fresh isolated copy, this branch: **exit 0, 52/52**. Both new J42-TARGET lines pass: `{"tall":true,"over":[],"axe":[]}`.
* Round 2 mutation, the same suite with main's `manage-page.tsx` (the sticky bar) put back: **exit 1, 50/52**. Both J42-TARGET lines fail, e.g. at 360 px `over: ["y=0: Monday 19 October, 17:00 Asia/Dubai time", …]`. axe alone at the last scroll position found nothing there; the overlap test is what bites at every position.
* Today's main (5e6ba018d2), fresh isolated copy: `node studio/tests/journeys/walk.mjs j_42` gave **exit 0, 33 PASS 0 FAIL** at 12 Dec ~04:30 UTC. At this hour the first day had few rows, and no row met the bar. This is the clock dependence QA-1074 describes, so the walk alone could not show the failure on demand.
* So the failure was proven independent of the clock with a scratch sweep (not committed; it is j_42 up to W2, then axe `target-size` only, with the page scrolled from 0 to 320 px in 5 px steps, at 1440×900 and 375×667), each run on a fresh isolated copy:
  * **main (5e6ba018d2): 18 of 65 positions fail at 1440 px and 19 of 65 at 375 px**, every one "partially obscured" by the bar. Smallest uncovered space: 64.9 × 16 px (1440) and 64.3 × 14 px (375). Script exit 0, failures printed.
  * **this branch (a74dbf2835): 0 of 1 position fails at 1440 px (the page no longer scrolls) and 0 of 36 at 375 px** (page range 0–175 px). Every one of the 4,027 times is 55.4 × 44.0 px or larger.
* This branch (64f62971d1), fresh isolated copy: `node studio/tests/journeys/walk.mjs j_42` gave **exit 0, 33 PASS 0 FAIL**, including "J-42 W2 choose a new time: axe finds no WCAG A/AA violation — []".
* `node product/tools/graph.mjs --check`: exit 0 (G1 0, G2 0, G3 422, G4 0, G5 0, G6 27: unchanged from main)
* `node prototype/studio/tools/count-any.mjs --against origin/main`: exit 0 (413 explicit any, base 413)
* `bash product/tools/run-suites.sh --changed origin/main..HEAD` chose all 357 browser suites ("manage-page.tsx: no route found"). Following `/next` §4, only the touched file's suite ran here, and the PR's GitHub check runs the rest: `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_fo3w_manage_browser.ts 4533 xr_studio_screens_fo3wm` on a fresh isolated copy of 64f62971d1 gave **exit 0, 50/50**, including break M3 at 360 px (no focused time hidden behind the Move bar) and axe on every state at 360 and 1440 px.
* `npx tsc -p web/tsconfig.json --noEmit`: exit 0. `npx eslint manage-page.tsx`: exit 0.

**Before and after:** before, at 1440 px, the bar covers the bottom row (QA-1074's step screenshot, walks run 48690324431). After, at 1440 px, the times sit in a bordered box with the bar below it, nothing covered. At 375 px the box is 55 % of the screen's height, every time is 55 × 44 px, and the bar is one short scroll below the box. The screenshots stay on this copy for the reviewer (`move-1440.png`, `move-375.png`; git-ignored).

**On the demo:** book a free consultation on a firm's booking page, open the manage link from the confirmation email, then Reschedule. The times scroll in their own box, and "Move to this time" sits under it.

**Cost:** US$0 (live AI off, no keys)

**Context share:** about 45% of this session.

**Risk:** low. One web file (classes on the times list and the bar) and one added check in the FO-3w browser suite. The FO-3w break-M3 test now holds by construction, because the bar comes after the box. The new J42-TARGET check is the one that would catch a sticky bar coming back.

**How to revert:** revert this PR.

**Questions** (each with your recommendation):
* Question for the tech lead: keyboard. Each of up to about 4,000 times is its own Tab stop, so reaching "Move to this time" by keyboard takes a long Tab run. This is pre-existing, the same on main (review P1). **Recommendation:** a new screens row to make the times one Tab stop with arrow keys (the radio-group pattern), not this PR.
* Question for the tech lead: the brief's Done when asks for the walk to fail on today's main. At this hour it passed 33/0 (clock-dependent, as QA-1074 says). The scroll sweep above is the clock-independent proof on the same commit. **Recommendation:** accept the round 2 FO-3w check as the clock-independent "fails on main, passes on the fix" proof (it is committed, and its mutation run is above). The sweep is supporting evidence. Close QA-1074 and the BACKLOG row QA1074-SLOTS at merge: this PR fixes their bug at the root, and its check covers what that row's check asked for.
* Question for the tech lead: the Move bar no longer stays on screen while a person scrolls the page. It sits right under the bounded box instead, one short scroll away at 375 px. **Recommendation:** keep it this way. A sticky bar over a scrolling list always covers some time, at some hour.

Docs read: none (no new library API; axe-core 4.14.0's target-size logic read in `node_modules/axe-core/axe.js`, `targetSizeEvaluate` and `getTargetRects`)

**Done when:** j_42 W2 axe fails on today's main (shown clock-independent by the committed FO-3w J42-TARGET check, which fails on main's code, and by the sweep: 18/65 and 19/65 positions `target-size`, partially obscured. The walk itself passed 33/0 at this hour; see Questions) · `walk.mjs j_42` on this branch exits 0 with 33 PASS ✔ · at 375 px every time is 24 px or more (55.4 × 44.0 px, 0 target-size failures, screenshot) ✔. Stop after 3 tries.

Mutation: main's `manage-page.tsx` (with `sticky bottom-0` on `[data-move-bar]`) put back → `check_fo3w_manage_browser.ts` exits 1, and its two `FO-3w J42-TARGET (SC 2.5.8)` lines fail at 360 and 1440 px (a Move-bar button over a time at y=0).

Duplicate check: searched open PRs, `git log origin/main` (J42-TARGET, J-42, target-size, QA-1074), BACKLOG*.md and qa/BUGS.md. Found QA-1074 (the bug, open, no PR) and BACKLOG row QA1074-SLOTS (the same bug, no PR, with a padding fix that would not clear the axe step). This PR is the brief's J42-TARGET fix for it. No open PR touches manage-page.tsx.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRWT6F7xtds732YRf4
