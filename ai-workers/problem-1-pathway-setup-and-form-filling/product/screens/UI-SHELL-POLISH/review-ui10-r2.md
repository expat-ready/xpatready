# Review: UI-10, the tab row opens records only (R1.80), fresh reviewer on 027cbeb

Fresh reviewer with no earlier round on this PR (REVIEW.md §6), 18 Dec. Branch `claude/ui-shell-c-ui10-tab-row`, head
027cbeb5fb1014c84b43e0a1dc9a5f755534a3e6. I read the whole change (`git diff origin/main...HEAD`) and also read `git diff c2f59a7..HEAD` against round 1
(`review-ui10.md`) and the break report (`break-report-ui10.md`). Governing documents: the brief `lead17-speed-brief-UI-10.md`, concept §11.4, §11.5 F11, §13 item 6 (G6, G11),
mockups `tabs-1440.png` and `tabs-390.png`, STANDARDS, EXPERIENCE. Not a risky PR: no money, permissions, schema, CI or merge rules.

**2 Important, 3 Nit, 0 Pre-existing** (round 1's P1, the person-area Ctrl-click, is already a question for the tech lead and is not repeated here).
Verdict: Ship after fixes (Changes). Journey score 7.5/10 (below the pass mark): `journey-test-reviewer-2026-12-18-ui10-r2.md`.

## What was run (isolated copy rv11 on :4821, AI_LIVE=off, PLATFORM_IDENTITY=local, US$0; stopped after)
* `tests/check_tab_row.ts 4821 xr_studio_rv11`: **59/59**. I set `ui10-tabs@1440.png` beside `tabs-1440.png`. It matches: the pinned first tab with a
  pin svg and no ×, the 24 px ×, "+4", "Close all" at the right end and the six-item menu.
* `tests/check_ir12_front_door_browser.ts`: **57/57**, including the new line "the view fails, and the lead's tab keeps its typing" (`failed, same, sameBox` all true).
* My own Playwright walk (a scratch script, not committed) with 14 Sample leads at 1440. Its results are under I1 and I2.
* Out-of-bounds files (`frame.tsx`, `runtime/cases.tsx`, `case-index.tsx`, `modules/platform/*`, `controls.tsx`): **untouched** (`git diff --stat` is empty).
* Not run: pf31, adopt13, basics_nav ×3, qa860, qa1078 (I read their diffs only), and the "fails on main" claim (taken from the PR body).

## Round 1 and break findings: checked in the code
* **I1 / S3 LMIA files** (`/clients/lmia-files/…`): fixed, at the root cause. `workspace-tabs.ts:70` uses a negative lookahead, and S0 holds it (`check_tab_row.ts:74`).
* **I2 / M1-M3 the cap on every path**: fixed at the root cause.
  * Back: `pop()` `workspace.tsx:335-340`.
  * Undo: `:286` checks `records(rest) >= TAB_CAP` before it puts the tab back.
  * Typed address or reload: `load()` `:142-151`. A pinned or unsaved tab is never the fallback; the record's list shows instead (FULL message).
  * Tests: R6 lines at `check_tab_row.ts:230-256`.
  * The fix does not use one shared `makeRoom()`; it repeats the `roomFrom` call in each path. That is acceptable.
* **I3 IR-12 BR-7**: fixed. `check_ir12_front_door_browser.ts:161-179` marks the phone field and the window, fails the view at `/_throw`, goes Back, and asserts the
  same element and the typed value. This is the original claim, now on a record's tab. It passed 57/57.
* **N1** module rows: fixed (`MODULE.rows/PF-31.md`, `UI-10.md`). **N2** "+N" focus: fixed (`workspace.tsx:556`). **N3 / S1** background tab LRU: fixed (`:222`).
* **S2** reload keeps the used order: only partly fixed. See **I1** below.
* **m3** Undo timeout: changed so the message never times out. That change adds **I2** below.

## Findings
**I1 (Important; bug class: stale ordering value; S2 fixed at the symptom only).**
* Where: `workspace.tsx:127` and `:140`. On a full load, only the kept active tab gets the newest `used`.
* What goes wrong:
  * A record opened by typed address, a reload or "open in this browser tab" gets `used: tabs.length + 1`, about 13. Every kept tab carries `used` ≥ 15 (`usedNow` starts at `TAB_CAP + 3`).
  * The `same` branch (`:129`, a typed address of an already-open record) never bumps that tab either.
  * So the record the person opened last becomes the least recently used tab as soon as another tab is shown.
* Walked: open leads L0–L10 from links, type L11's address, click L5's tab, open L12 from a link.
  * Closed: **L11** (the one opened seconds before). The least recently used was L0.
  * Kept `used` after the typed address: `[[0,17],[1,19],…,[10,50],[11,13]]`.
* Failure: a person who pastes a case link from an email, then works in another tab, loses that case first when the 13th opens.
  * This is the rule the PR body says holds "on every path… a typed address and a reload".
  * Undo is there, so nothing is lost for good, but the wrong tab closes.
* Fix: in `load()`, give the tab that becomes active (the `same` tab, the new `t` tab, or the view) `top + tabs.length + 1`, not only `keptActive`.
* Test: add an R6 line for "typed address, show another tab, open a 13th": the typed tab stays and the oldest goes.

**I2 (Important; bug class: state never cleared; added by the m3 change at `workspace.tsx:185`).**
* What goes wrong: a message with Undo now has no timeout, no dismiss button, and no path clears it except Undo or the next message.
* Walked:
  * (a) After a 13th tab, I went to Home and waited 12 s. "At most 12 tabs: “Lead · … l Sample” was closed. Undo" was still there. It is a full-width bar (29 px) floating under the sticky strip over the page, and it stays over the content while scrolling (shot `rv-notice-scrolled.png`, on my copy). Page content and focused controls pass under it (WCAG 2.4.11 focus not obscured).
  * (b) "Close all": the strip goes, and the notice state stays. Opening one lead later brought the **same stale message back**. Pressing its Undo reopened the old closed lead beside the new one, with no 13th tab anywhere (`C after Undo records: [13,11]`).
* Failure:
  * A permanent overlay on every page while any record is open.
  * An Undo that acts on a cap event long past.
* Fix:
  * Keep the "no timeout" for WCAG 2.2.1, but add a dismiss × to the notice.
  * Clear an Undo notice when its tabs are gone: in `closeMany` when `u.opened` closes, and on Close all.
  * Or clear it on the next open, close or view change.
* Test: add an R6 line: after Close all, opening a record shows no Undo.

**N1 (Nit; bug class: test can pass vacuously).** `check_tab_row.ts:237` reads `if (await note.locator("[data-ws-undo]").count()) { … click }`. If the Undo
button is missing, the M2 line passes without ever pressing Undo. Fix: assert that the button exists, then click it.
**N2 (Nit; concept wording).** When Back (`workspace.tsx:339`) or a typed address (`:159`) closes a tab to make room, the message offers no Undo. §11.4 says a 13th closes the LRU "with "Undo" in a message".
Fix: pass the same `undo` payload (the PR body could also simply say that only a link offers Undo).
**N3 (Nit; PR body).** `qa/reviews/claude-ui-shell-c-ui10-tab-row.pr-body.md` ends "## Hand-over (added at the end)" with nothing under it. It also says
"the same rule holds on every path", which I1 shows is not true for the LRU order. Fix: fill in the hand-over and reword the claim after I1.

## Test edits outside the brief's file list (weakened intent?)
* pf31, basics_nav ×3, qa860, adopt13, qa1078: I read the diffs.
  * Each replaces a "page as tab" assertion with the same claim walked on leads or the view. That follows UI-10's rule; I found no weakened intent. This agrees with round 1.
* ir12 BR-7 is now strong again (I3 fixed).
* The new R6 lines prove the breaker's cases, apart from the guard in N1.

## Concept fit (§11.4) and scores
* §11.4, each rule:
  * Menu click replaces the page; records only, with their labels; 24 px ×, middle-click and Alt+Shift+W; the six-item menu; "Close all" 28 px from 3 tabs; "+N"; pinned first with an svg pin; the dot and the question before closing; F11 at 1440 and 390: all **met** (check 59/59, the 1440 shot).
  * Cap 12: **met** on every path.
  * LRU with Undo: **partly met** (I1, I2, N2).
* D-scores:
  * Concept fit: Partly (I1).
  * Words: Met.
  * Look: Met against `tabs-1440`. For 390 I rely on the check's P-lines, since its shot is mostly covered by the open menu.
  * Accessibility: Partly (I2; a real screen reader was not tried).
  * Code correctness: Partly (I1, I2).
  * Tests: Met, except N1.
  * D17 and D20: simulated only.
* BIC-01 to BIC-20: N/A for this shell component, except keyboard and focus (Met, R10, "+N" focus) and target size (Met, R4/P2).

## Questions for the tech lead (left out, P-582)
* Round 1 P1 / breaker S4 (Ctrl-click on a case from a staff page opens a browser tab) is still open in the PR body as a question.
* Breaker m1, m2 and m4 are named in the PR body as left for a later row. Each needs its own register row.

Reviewer: Changes 027cbeb5fb1014c84b43e0a1dc9a5f755534a3e6
