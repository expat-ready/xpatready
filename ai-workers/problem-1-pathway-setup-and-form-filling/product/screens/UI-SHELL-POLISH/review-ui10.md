# Review: UI-10, the tab row opens records only (R1.80, backlog row "UI-10")

Fresh reviewer (did not build it), 18 Dec. Branch `claude/ui-shell-c-ui10-tab-row`, head c2f59a7784338d32391e47872d35dc70c1a4a4a0, read as
`git diff origin/main...HEAD`. Governing: brief `lead17-speed-brief-UI-10.md` (lead/2026-12-18-l20-handover), concept §11.4, §11.5 F11,
§13 item 6 (G6, G11), mockups `tabs-1440.png` and `tabs-390.png`, REVIEW.md, the screen-review and journey-test skills.
Not a risky PR (REVIEW.md §5): no money, permissions, schema, CI or merge rules.

**3 Important, 3 Nit, 1 Pre-existing.** Verdict: Ship after fixes (Changes). Journey score 8/10 (pass): `journey-test-reviewer-2026-12-18-ui10.md`.

## What was run (isolated copy rv10 on :4820, AI_LIVE=off, PLATFORM_IDENTITY=local, US$0; stopped after)
* `tests/check_tab_row.ts 4820 xr_studio_rv10`: **55/55** (4 min 13 s). Shots `ui10-tabs@1440.png` and `@390.png` set beside the mockups:
  1440 matches `tabs-1440` (pinned first with a pin icon and no ×, 24 px ×, "+3", "Close all" at the right end, the six-item menu).
  At 390 the shot is mostly covered by the open menu, so it shows only that the menu stays inside the window.
* `tests/check_pf31_multitab_browser.ts`: **77/77** on a rerun. The first run failed at `toList` (line 177) because my own walk added
  leads to the same database while it ran, which pushed its lead off the list's first page. That was my interference, not the PR.
* `tests/check_ir12_front_door_browser.ts`: **56/56**.
* Own walk (Playwright, scratch, deleted after): from the list, a lead opens a tab labelled "Lead · name" (1.2 s). Back shows the list with the tab
  kept, and Forward brings the lead back. Cases from the menu replaces the page. Four lead tabs: "Close all" is 28 px and closes them all, and the view stays.
  1024 px: no sideways scroll. **Two LMIA files share one tab** (I1).
* Not run: adopt13, basics_nav ×3, qa860, qa1078 (read only, below). Not checked: that `check_tab_row.ts` fails on main.
* Files out of bounds (`frame.tsx`, `runtime/cases.tsx`, `case-index.tsx`, `modules/platform/*`, `controls.tsx`): **untouched** (diff stat).

## Findings
**I1 (Important, Must; bug class: record key too broad).** `web/src/components/workspace-tabs.ts:70`: `^/clients/[^/]+` gives every
LMIA file (`/clients/lmia-files/:id`, `runtime/clients.tsx:88`, opened by `runtime/lmia/open-file.tsx:81`) the same key, `/clients/lmia-files`.
Walked: a second file opened at the same time took over the first file's tab. The row went from `[/clients/lmia-files/…01]` to `[/clients/lmia-files/…02]`, labelled
"Clients and cases". Failure: an officer working two employers' LMIA files cannot keep both open, and `show()` moves the first file's
tab with no unsaved-changes question. Fix: make the client pattern skip `lmia-files`, and decide whether a file is a case record keyed by its id
or a view page. Add S0 lines: `!sameItem("/clients/lmia-files/a", "/clients/lmia-files/b")`, and `/clients/lmia-files` alone is not a record.
**I2 (Important, Must; bug class: invariant enforced on one path only; root cause).** The 12-tab cap and "a pinned tab is never
closed to make room" are checked only in `add()` (`workspace.tsx:206-211`). Three other paths add a record tab without that check:
(a) `pop()` `workspace.tsx:319-324`: Back to a record that was closed to make room opens it again with no room made, so the row holds 13.
(b) `undo()` `:270-278`: when the 13th tab is gone (closed, then another one opened), Undo adds the old tab on top of 12, which makes 13.
(c) `load()` `:139-141`: at the cap, a typed address or reload falls back to `…filter(!pinned).pop() ?? …filter(record).pop()`, which
closes a pinned tab or a tab with unsaved changes without asking and with no Undo.
Read from the code; the breaker walked (a), (b) and (c) (`break-report-ui10.md` M1-M3, `records: 13`).
Fix: one `makeRoom(tabs, active)` used by add, pop, undo and load. When nothing can go, `load` shows the record's list in the view and `undo` refuses with the "Close one" message.
Test with R6 lines: twelve Backs stay at 12 or fewer; Undo after close and reopen stays at 12 or fewer; a reload at the cap with all tabs pinned keeps every pinned tab.
**I3 (Important, Must; bug class: weakened check, test proves nothing).** `tests/check_ir12_front_door_browser.ts:138-157`: the old BR-7
line proved that "one tab failing keeps another tab's typing" with an element mark. That mark was review round 2 I1's fix: the old comment said the box
"draws from the address's q, so its words alone prove nothing". The rewrite drops the mark and asserts only the address-held search and
"no reload". The error page still promises "Your other open items are as you left them" (`components/error-page.tsx:16`), and that
isolation (`TabBoundary`, a crash in one tab stays there) is now tested nowhere. pf31's F1 line checks switching without a crash, not a crash
in one tab. Failure: a regression that lets one page's crash remount or blank the record tabs passes every suite. Fix: open a lead's tab,
type in its phone field and mark the element, then move the view to `/_throw`. Bring the lead's tab forward and assert the same element and the typed value.
**N1 (Nit; stale card).** `web/src/components/MODULE.rows/PF-31.md:1` still says the frame "makes its menu's links open-or-focus a tab", and
`tests/check_tab_row.ts` is in no row file. Fix: add the row's own `MODULE.rows/<row>.md` (records-only rule, `TabMenu`, `check_tab_row.ts`).
**N2 (Nit; focus management).** `workspace.tsx:594-609`: opening "+N" leaves focus on the button, and the list comes after "Close all" in
the DOM, so a keyboard user tabs past "Close all" to reach it. Fix: on open, focus the first item, as `TabMenu` does (`workspace-tab-menu.tsx:18`).
**N3 (Nit; LRU order).** `workspace.tsx:212`: a background (Ctrl/middle-click) tab gets `used: 0`, so at the cap each tab opened in the background
closes the one opened just before it. Fix: give it `++usedNow.current` as well.
**P1 (Pre-existing; bug class: comment contradicts code).** `workspace.tsx:338` (on main `:263`): from Home or Leads, a Ctrl/middle-click
on a case or client opens a browser tab, because of the person-area guard. The new header comment (`:12`) says "a record's link opens its tab in the
background". Log a row; fix the comment, or get a ruling from the tech lead.

## The other suites' edits (does each line keep its intent?)
* pf31: kept. Multi-tab lines now walk leads and the office lines walk the view; the 12-cap line is now LRU with Undo (that is the new rule).
  Two lines are a little looser but correct for the new rule: "focus not lost to body" for an office that has no tab, and `beforeS >= 1`.
* basics_nav page_crumb (R3 now "no tab"; the trail still ends "Cases"), record_name ("Lead · name", still never "Lead"), tab_title
  (the menu's Home): kept. adopt13 (the hub's Ctrl-click makes no tab; the counter is a lead): kept. qa1078 (leads in place of pages): kept.
  qa860 (T3s on a lead's tab): kept. Its comment mentions "the list again from the row's way back", which the code does not do.
* ir12 BR-7: weakened (I3).

## Concept fit (§11.4, each rule)
Menu click replaces the page: met (R1, P1). Records only, labels "Client · case number" and "Lead · name": met, except LMIA files (I1). The × is 24 × 24 px, and middle-click
and Alt+Shift+W close a tab: met. The menu has its six items: met. "Close all" is 28 px from 3 tabs: met. Cap 12 with LRU and Undo: met on links, broken on
Back, Undo and reload (I2). "+N" opens a list: met (N2). Pinned first with an icon and no emoji: met. The dot shows and closing asks first: met. F11 (Calendar and Email make no tab) at
1440, 390 and after a reload: met. Row level 1 and active tab level 2: met in the shot.

## Scores (shell component; the case-side BIC scope of EXPERIENCE §6 is mostly not applicable)
D-scores: concept fit Partly (I1, I2); words Met; look Met (1440 shot against the mockup); accessibility Partly (N2; a real screen
reader was not tried); code correctness Partly (I2); tests Partly (I3); D17 and D20 simulated only. BIC-01 to BIC-20: N/A except keyboard
and focus (Met, R10) and target size (Met, R4/P2).

## Questions for the tech lead (left out, P-582)
* The working tree of this shared clone had **uncommitted** edits to `workspace-tabs.ts` and `workspace.tsx` from another session
  (13:27 UTC). They address I1 and parts of I2(c) and the breaker's S2. They are not reviewed here; round 2 reads them once they are committed.
* No `qa/reviews/claude/ui-shell-c-ui10-tab-row.pr-body.md` is on the branch yet (the brief's PR-opener path).
* P1 needs a row or a ruling.

Reviewer: Changes c2f59a7784338d32391e47872d35dc70c1a4a4a0
