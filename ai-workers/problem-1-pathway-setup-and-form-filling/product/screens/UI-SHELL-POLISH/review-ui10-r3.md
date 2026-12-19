# Review: UI-10, the tab row opens records only (R1.80), fresh reviewer round 3 on e14184d

Fresh reviewer, 18 Dec. Branch `claude/ui-shell-c-ui10-tab-row`, head e14184dcdfd2371381d2a7b27230447fc7519d29 (draft PR #7779).
I read the whole change (`git diff origin/main...HEAD`), with most attention on `git diff 027cbeb..ca840d90`, the round 2 fix.
Governing documents: the brief `lead17-speed-brief-UI-10.md`, concept §11.4, §11.5 F11 and §13 item 6, the mockups, STANDARDS and EXPERIENCE.
Not a risky PR: no money, permissions, schema, CI or merge rules.

**1 Important, 1 Nit, 0 Pre-existing.** Verdict: Changes.
Journey score: 9/10, written in `journey-test-reviewer-2026-12-18-ui10-r3.md`. The score passes; the block comes from I1 alone.

## What was run
Isolated copy rv12 on :4822, AI_LIVE=off, PLATFORM_IDENTITY=local, US$0. Stopped after; nothing left in the tree.
* `tests/check_tab_row.ts 4822 xr_studio_rv12`: **62/62**. This includes the stricter M2 line and R6b's three lines.
* My own Playwright walk (a scratch script, not committed) on 15 Sample leads at 1440:
  * **W1, Back at the cap.** Opened 12 leads, closed L0, opened L12, then went Back to L0. L12 (the least recently used) closed, with an Undo message. Undo brought L12 back and closed L0's new tab, leaving 12. Review r2 N2 is fixed.
  * **W3, dismissing the message.** A 13th tab, then Enter on the ×. The message goes, and focus lands on `<body>` (N1 below).
  * **W2, Sign out while an Undo message shows.** Failed; see I1.
  * **W4, a typed address and two reloads.** Opened L0–L10 by link, typed L11's address, reloaded, clicked L3's tab, reloaded again, then opened L12 by link. L0 (the oldest) closed; L11 and L3 stayed. The stored `used` values ran in order. Review r2 I1 is fixed, and the order now holds over reloads.
* Out-of-bounds files (`frame.tsx`, `runtime/cases.tsx`, `case-index.tsx`, `modules/platform/*`, `controls.tsx`): **untouched**. `git diff --stat origin/main...HEAD` on them is empty.
* Not re-run: pf31, ir12, adopt03, qa1078, qa860 and x1. I also did not re-run the PR body's "58/62 on 027cbeb" proof. Those numbers come from the PR body.

## Round 2 findings, checked in the code and by running them
* **r2 I1, the order after a typed address.** Fixed at the root cause.
  * `load()` gives the tab it shows (the `same` tab, `workspace.tsx:129`, or the new tab, `:140`) `top + tabs.length + 2`. That is above the kept active tab's `+1`.
  * `usedNow` starts above every one of these (`:182`).
  * R6b and my W4 hold this.
* **r2 I2, the Undo message that never went.** Fixed for the cases named in round 2:
  * the message now has a dismiss × (`:635`);
  * closing the new tab withdraws its Undo, one by one or by Close all (`:269`);
  * R6b and the M2 line hold this.

  The fix does not cover a change of person. See **I1**.
* **r2 N1, the M2 line that could pass without pressing Undo.** Fixed: the line asserts `undoBefore === 1` (`check_tab_row.ts:236-241`).
* **r2 N2, Back offered no Undo.** Fixed for Back (`:342-343`), and W1 walked it. The PR body says plainly that a typed address and a reload offer no Undo (line 12).
* **r2 N3, the PR body.** Fixed: the hand-over is filled in and the claim is reworded.
* **The cap's room rule in `load()`, `add()`, `pop()` and `undo()`.** I found no new hole:
  * `pop()` makes room before it adds a tab.
  * `undo()` still refuses to make a 13th tab (`:286`).
  * `load()` never chooses a pinned or unsaved tab.

## Findings
**I1 (Important; bug class: state not cleared on a session change, the break B1 rule "never the last person's"; root cause).**
* Where: `workspace.tsx:389-395` `startAlone()`, the owner-change branch at `:400-420` (both the in-place join and `const next = load()` at `:418`), and the Undo payload kept in `notice` (`:73`, `:185`).
* What goes wrong:
  * An Undo message holds the closed tab itself (`undo.tab`: its address and its title, which is a lead's or client's name).
  * Since m3 it has no timeout. Sign out and the next sign-in reset the tabs but never clear `notice`.
  * With no record tab, the strip draws nothing, so the message only hides. It comes back with the next record tab.
* Walked (W2): as the Owner, open 13 leads and leave the message showing. Sign out; the front door shows. Sign in on the same browser tab as **another staff member** (`user-T`, through the stand-in form), then open one lead.
  * Before Undo: the strip shows `At most 12 tabs: “Lead · Rvd90ik Sample” was closed. Undo`, which is the previous person's message.
  * After Undo: the new person's row is `['Lead · Rvd90ia Sample', 'Lead · Rvd90ik Sample']`. The previous person's lead tab has joined it, and it is stored under the new person's key (`xr.workspace.v1:<new owner>`).
  * The same walk as the same person reproduces it as well.
* Failure: on a shared computer, the next person sees the name of a record the last person had open, and one click puts that record's tab into their own row and their stored list. B1 forbids exactly this ("the tabs kept in this browser tab, only when they are this session's", `:117`). Before m3 the 6 s timeout mostly hid it. The r2 I2 fix (a withdraw only in `closeMany`) does not reach it.
* Fix (root cause), either of:
  * clear the notice wherever the tabs are reset: `setNotice(null)` in `startAlone` and in both owner-change branches; or, more robust,
  * treat an Undo as live only while `undo.opened` is among the current tabs, both when drawing it (`:634-635`) and in `undo()` (`:282`). This also covers `leave()`'s `other` branch (`:368-371`), which removes a tab without going through `closeMany`.
* Test: add an R6b line. With an Undo message showing, Sign out, sign in as another person and open a record. Expect no Undo, no earlier title in the strip, and one tab in the row.

**N1 (Nit; bug class: focus lost, WCAG 2.4.3 focus order).**
* Where: `workspace.tsx:635`.
* What goes wrong: pressing the dismiss × removes the button and sends focus to `<body>` (W3: `document.activeElement` was `BODY`). Its name is just "Dismiss", so a screen reader user hears no object.
* Fix: on dismiss, focus the shown tab (`focusTab(active)`), and name the button "Dismiss message".

## PR body against the code
* The rules, the files and the round tables match the code and what I ran (62/62).
* Line 12 says the Undo message "is withdrawn once the tab that made room is closed, one by one or by Close all". That is true, but a sign-out or a change of person does not withdraw it (I1). Reword it once I1 is fixed.
* Line 115 says this verdict is "posted as a PR comment". I was told not to post on GitHub, so that is for whoever posts it.

## Concept fit (§11.4) and scores
* Every rule of §11.4 is **met**, as round 2 found. Since then:
  * the LRU order is right on every path, typed address and reload included;
  * Undo comes on a link and on Back;
  * the cap holds on every path.
* The Undo message's life is **partly met** (I1).
* D-scores:
  * Concept fit: Met.
  * Words: Met.
  * Look: Met against `tabs-1440`.
  * Accessibility: Met, apart from N1 (a real screen reader was not tried).
  * Code correctness: Partly (I1).
  * Tests: Met, apart from the missing line in I1.
  * D17 and D20: simulated only.

## Questions for the tech lead (left out, P-582)
Unchanged from round 2:
* breaker S4 / round 1 P1, Ctrl-click on a case from a staff page;
* m1, m2 and m4 for a later row.

Reviewer: Changes e14184dcdfd2371381d2a7b27230447fc7519d29
