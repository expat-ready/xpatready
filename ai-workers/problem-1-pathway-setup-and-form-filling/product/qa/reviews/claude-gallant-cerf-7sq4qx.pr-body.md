Title: screens: J42-TARGET (R1.3) — booking manage page: the times scroll in their own box, so the Move bar never covers a time (axe target-size, WCAG 2.2 SC 2.5.8; QA-1074)

**What and why.** J42-TARGET (R1.3: main always works; a red nightly is fixed first). Main's nightly run 48928209184 (head 582b18c48d) was red on one step: j_42 W2 "choose a new time: axe finds no WCAG A/AA violation" failed with `target-size: 1` (QA-1074). The page is the public booking manage page after "Reschedule".

**Root cause (P-502), read in axe-core 4.14.0's own `targetSizeEvaluate`.** axe subtracts the rectangles of other widgets drawn on top of a target. The "Move to this time / Back" bar was `sticky bottom-0` over a list of up to two weeks of times (4,027 buttons in the walk). Whatever row met the screen's bottom edge sat partly under the bar's two buttons. When less than 24 px of a time was left uncovered, axe failed it as "partially obscured". Which row gets cut depends on how many times are left today, so on the hour. That is why the nightly passed on some heads and failed on others with no web change.

The element axe names, from the sweep below on today's main: `div:nth-child(1) > ul > li:nth-child(73) > button` (a time). Message: "Target has insufficient size because it is partially obscured (smallest space is 64.9px by 16px, should be at least 24px by 24px)".

Note: the scroll padding QA-1074 suggests would not fix this. Padding moves the list's end; the axe check runs with the page unscrolled, where the bar still covers a middle row.

**Plan and change** (`web/src/modules/front-office/booking-public/manage-page.tsx`, one file):
* The times (`role=radiogroup`, now also `data-move-times`) scroll inside their own box: `max-h-[min(28rem,55dvh)] overflow-y-auto overscroll-contain`. The box has a rounded border, so a person can see the list goes on.
* The Move bar is no longer `sticky`. It follows the box in the page's flow, so no element is ever drawn over a time.
* `scroll-mb-28` on each time is removed. It was there only to keep a focused time clear of the sticky bar (breaker M3 on FO-3w part 2); with no bar over the list, the box scrolls the focused time into view itself.
* No words, steps or API change. No other booking page has this bar (`grep sticky web/src/modules/front-office/`: none left), so there is no shared component to fix.

**Checks and results** (each command and its exit code):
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

**Context share:** about 35% of this session.

**Risk:** low. One web file: classes on the times list and the bar. The FO-3w browser check's break-M3 test (no focused time below the bar's top) still holds by construction, because the bar now comes after the box.

**How to revert:** revert this PR.

**Questions** (each with your recommendation):
* Question for the tech lead: the brief's Done when asks for the walk to fail on today's main. At this hour it passed 33/0 (clock-dependent, as QA-1074 says). The scroll sweep above is the clock-independent proof on the same commit. **Recommendation:** accept the sweep as the "before" evidence. Optionally, add the sweep as a committed check under the BACKLOG row QA1074-SLOTS (`tests/qa/check_qa1074_slot_clear.ts`), whose fix this PR replaces with the root-cause one. Close QA-1074 at merge.
* Question for the tech lead: the Move bar no longer stays on screen while a person scrolls the page. It sits right under the bounded box instead, one short scroll away at 375 px. **Recommendation:** keep it this way. A sticky bar over a scrolling list always covers some time, at some hour.

Docs read: none (no new library API; axe-core 4.14.0's target-size logic read in `node_modules/axe-core/axe.js`, `targetSizeEvaluate` and `getTargetRects`)

**Done when:** j_42 W2 axe fails on today's main (shown with the clock-independent sweep: 18/65 and 19/65 positions `target-size`, partially obscured; the walk itself passed 33/0 at this hour, see Questions) · `walk.mjs j_42` on this branch exits 0 with 33 PASS ✔ · at 375 px every time is 24 px or more (55.4 × 44.0 px, 0 target-size failures, screenshot) ✔. Stop after 3 tries.

Mutation: put `sticky bottom-0` back on `[data-move-bar]` (main's code) → the sweep fails at 18 of 65 positions at 1440 px (the "main" run above).

Duplicate check: searched open PRs, `git log origin/main` (J42-TARGET, J-42, target-size, QA-1074), BACKLOG*.md and qa/BUGS.md. Found QA-1074 (the bug, open, no PR) and BACKLOG row QA1074-SLOTS (the same bug, no PR, with a padding fix that would not clear the axe step). This PR is the brief's J42-TARGET fix for it. No open PR touches manage-page.tsx.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRWT6F7xtds732YRf4
