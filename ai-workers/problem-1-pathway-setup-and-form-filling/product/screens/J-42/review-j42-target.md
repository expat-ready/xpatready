# Review: J42-TARGET (round 1): public booking manage page, times in their own scroll box

Reviewer: independent reviewer context (did not build this). Branch `claude/gallant-cerf-7sq4qx`, head `7a5bfab79b2662e8fefdc0b87452598166b5569f`, diff `origin/main...7a5bfab79b` (one app file, `manage-page.tsx`, plus the PR body). Round 1, full review. Not a risky PR under REVIEW.md §5: no money, permissions, schema or CI.

**Summary: 1 Important, 2 Nit, 1 Pre-existing.** Journey score **8.5/10 (pass)**: `journey-test-reviewer-2026-12-12-j42-target.md`.
Verdict (screen-review words): **Ship after fixes**. The code fix is right and fixes the **root cause**. One proof is missing.

## Root cause: checked
In axe-core 4.14.0 (`node_modules/axe-core/axe.js:29932` `targetSizeEvaluate`, `:20266` `getTargetRects`), a time fails as `partiallyObscured` only when a *separate widget* overlaps it and leaves less than 24 × 24 px. The sticky bar's two buttons were that widget. Clipping by a scroll container is not counted as obscuring. With the bar `static` after the box (`manage-page.tsx:174`), nothing is drawn over a time at any scroll position, whatever the hour. QA-1074's scroll-padding fix would only have moved where the list ends. **Root cause, not symptom.**

## What I ran (own isolated copy :4446, screens ports, fresh DB, head 7a5bfab79b; stopped after)
j_42 W0–W2 on the real clock, then a reviewer probe (scratch, not committed): 10 PASS 0 FAIL, including "W2 choose a new time: axe finds no WCAG A/AA violation".
* **axe:** full WCAG 2.2 A/AA tags plus `target-size`, at 375×667, 1440×900 and 720×450 (1440 at 200 % zoom), with the box scrolled to 0 / 37 % / end and the page at 0–400 px: **0 violations** in every case.
* **Layout:** no sideways scroll at any width. The box has a 1 px border (rgb 217,217,217) and `overflow-x` computes to auto, but nothing overflows sideways. Box height 446 px at 1440 (28rem), 365 px at 375 (55dvh), 246 px at 720×450. Times are 55 × 44 px or larger (the builder measured this across all 4,027 times).
* **Keyboard, focus not obscured (WCAG 2.4.11):** I tabbed through 60 times at each size. Every focused time stayed fully visible inside the box and the window (0 hidden). The 3 px ring is clipped by 1–3 px at the box's bottom edge on 4 / 6 / 18 of 60 stops (375 / 1440 / 720). See N1.
* **Words and steps:** the diff changes only classes, one `data-move-times` attribute and a comment. No text, step, handler or API changed (`git diff` lines 159–174).

## Findings
**I1, Important: "test proves nothing (clock-dependent)".** `manage-page.tsx:162,174`, with the proof in `tests/check_fo3w_manage_browser.ts:284-292`. No committed check fails if `sticky bottom-0` comes back:
* The brief's own proof (j_42 W2) passed 33/0 on main at review time, as the PR admits.
* The clock-independent sweep is a scratch file that was not committed.
* The FO-3w break-M3 test (`e.top >= bar.top - 1`) now passes by construction, because the bar always comes after the box.

So REVIEW.md §1 ("proved by a named test that would fail without the change") is not met, and a regression would show only on some nights. **Fix:** in `check_fo3w_manage_browser.ts` (this screen's suite, which runs in pr-suites), at 360 and 1440 px on the move step, scroll the page in steps and assert either axe `withRules(["target-size"])` = 0, or that no `[data-move-bar] button` rect intersects any `[data-move] [role=radio]` rect. Show the mutation: put `sticky bottom-0` back and the check fails. A trimmed copy of the builder's sweep is enough. QA1074-SLOTS's planned `check_qa1074_slot_clear.ts` would also do. This is the PR's own proof, not new scope.

**N1, Nit: "focus ring clipped".** `manage-page.tsx:168`. The browser scrolls the focused time flush to the box's padding edge, so the `ring-[3px]` loses 1–3 px at the bottom. This passes 2.4.11 (AA); it is cosmetic. Fix: add `scroll-my-1` on the time button, or `scroll-py-1` on the box.

**N2, Nit: "stale test wording".** `tests/check_fo3w_manage_browser.ts:284,292` still says "the sticky Move bar". Reword it with I1.

**P1, Pre-existing: "radiogroup not a single tab stop".** `manage-page.tsx:167`. Each of the 4,027 times is its own tab stop, inside a `role=radiogroup`. Reaching "Move to this time" by keyboard means tabbing through every remaining time: my probe was still on 16:10 after 400 Tabs. The ARIA radio pattern is one tab stop with arrow keys (roving tabindex). Same on main; log it for a later row (BIC-20).

## Questions (left-out work, P-582)
* **Sticky bar removed (the PR's own question 2).** Measured: the Move bar starts off screen at 375×667 (bar top 749 px), 720×450 (602 px) and 1024×768 (about 760 px). It is on screen at 1440×900 (786 px).
  * On a phone, swiping inside the box scrolls the times, not the page. `overscroll-contain` blocks scroll chaining, and the list is 53,000 px tall. So the bar is reached by swiping on the card or the gap below the box, or by one page scroll of 175 px.
  * EXPERIENCE.md UXL-09 ("primary actions in thumb reach") is a lens check, not an [M] line. The 44 px button height still holds.
  * I accept the trade-off for this fix: any sticky bar over a scrolling list covers some time at some hour. Making it sticky again would need a box height tied to the viewport. Under rule 102 (UX improvements go to the founder first), the tech lead decides whether to put that to the founder. It is not a finding.
* **Done when, "fails on main".** Lead's call on the PR's question 1. I1's committed check would settle it and could close QA1074-SLOTS too.

## D1–D20 (only the ones this diff touches; the rest unchanged from `review.md`)
D1 requirement fit: met (reschedule flow unchanged; builder's walk 33/33). D5 stability: unchanged. D9 flow: Partly (Move below the fold on short screens, see Questions). D10 language: no word changed. D11 feedback: unchanged (the picked time is filled). D12 visual: bordered box reads as a list that goes on (my 375 and 1024 screenshots). D13 accessibility and responsive: met (axe 0 at 3 sizes; 2.4.11 holds; N1 cosmetic). D15 speed: no new request. **D16 testability: Not met, I1.** D17 and D20: simulated only.

## BIC (EXPERIENCE.md §6): public client page, so most rows are N/A
BIC-11 one primary action ("Move to this time"): Met. BIC-13 errors: unchanged. BIC-18 states (loading, no times): unchanged, Met. BIC-19 load by layout: Met at 1440 and 1024. BIC-20 keyboard complete: Partly (P1, pre-existing; focus visible, no sideways scroll at 200 %). Others: N/A.

Graph: `node product/tools/graph.mjs --check` G1 0 · G2 0 · G3 422 · G4 0 · G5 0 · G6 27, the same as main (no new page or route).

## Not checked
A real screen reader. Real touch scrolling on a phone (the swipe behaviour comes from `overscroll-contain` semantics, not a device). The full 357-suite run (left to the PR's check). The data underneath W2–W9 is not re-read: the diff does not touch it, and the builder's walk covers it.

Screenshots (scratch, git-ignored): `/tmp/claude-0/s/340233950252/scratchpad/rev/shots/move-375x667.png`, `focus-375.png`, `move-1440x900.png`, `move-720x450.png`, `move-1024x768.png`.

Reviewer: Changes 7a5bfab79b2662e8fefdc0b87452598166b5569f

---

# Round 2 (diff only, P-277): `git diff 7a5bfab79b..31966c1b07`

Head `31966c1b07301347ac886c2415f9b120cc211525`. I read only this diff. **Summary: 0 Important, 0 Nit, 0 Pre-existing (new).**

* **I1: fixed.** `tests/check_fo3w_manage_browser.ts:293-316` adds "FO-3w J42-TARGET (SC 2.5.8)" at 360×640 and 1440×600:
  * It asserts the list is taller than the screen, so the check can bite.
  * It scrolls the page 0–400 px in 8 px steps. At each step, it clips every time to its scroll box and asserts that no `[data-move-bar] button` overlaps the visible part. Then it runs axe `target-size`.
  * Why it catches the old bug: on main's code the list does not scroll, so the "box" is the whole list. The sticky bar lies over the row at the screen's bottom edge at y=0, and the check fails.
  * It does not depend on the clock: the suite uses a fixed clock, and the overlap test needs no particular number of rows (`tall` guards that).
  * My run on a fresh isolated copy (:4447, head 31966c1b07): **exit 0, 52/52**, both lines `{"tall":true,"over":[],"axe":[]}`.
  * The mutation (main's file put back: 50/52, exit 1) is the builder's run. I did not repeat it; the logic above shows why it fails.
* **N1: fixed.** `manage-page.tsx:168` adds `scroll-my-1`, a 4 px scroll margin, wider than the 3 px ring.
* **N2: fixed.** `check_fo3w_manage_browser.ts:284,292` no longer says "sticky".
* **P1:** raised as a new-row question for the tech lead in the PR body. It is not this PR's to fix.
* PR body: Done when, Mutation and Risk are updated to the committed check. The sticky-bar question stays open for the tech lead, as in round 1.

The review and journey files in the diff are my own round-1 files, committed by the builder. I did not review them.

Verdict: Approve 31966c1b07301347ac886c2415f9b120cc211525
