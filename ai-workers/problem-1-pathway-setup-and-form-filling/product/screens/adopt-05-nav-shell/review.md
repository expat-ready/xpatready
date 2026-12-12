# ADOPT-05 review: staff navigation shell (R1.80 anchor), round 1

Head reviewed: `1df9d96c48c80071cf2e71d7d1d51d7ce55b39ae` (branch `claude/screens-adopt05-nav-179707773323963`, diff `origin/main...1df9d96c48`). The branch moved to 3445b79c0e while this review ran; that commit was not reviewed.
Reviewer: a fresh context that did not build the screen (skill screen-review, root `REVIEW.md`). Own isolated copy on :4445, started from a clean worktree at 1df9d96c48 and stopped afterwards; :4400 not used.

**2 Important, 1 Nit, 0 Pre-existing.** Verdict: **Ship after fixes** (Changes).

## Findings
1. **Important. `check_bk384_names_browser.ts` crashes on this head** (bug class: a moved selector left stale; a named check no longer passes). `tests/check_bk384_names_browser.ts:136` still clicks `nav[aria-label="Work"] a[data-work-link="${l.to}"]` for every `WORK_MENU` entry. Clients, Cases and Web form are no longer in the Work landmark, so the click never finds its target. Run on :4445: 14 PASS, then `locator.click: Timeout 30000ms exceeded … nav[aria-label="Work"] a[data-work-link="/clients"]` and an uncaught TimeoutError (exit 1). The row's common ADOPT condition ("the named existing checks pass unchanged on a fresh isolated copy") and Q1 (A) both need it green. The builder's evidence leaves this check out. Fix: change the selector to `[data-staff-menu] a[data-work-link="${l.to}"], nav[aria-label="Demo"] a[data-work-link="${l.to}"]` (the side column; Demo already sits inside it), then rerun the whole check.
2. **Important. The PR body does not meet the tech lead's Q1 condition** (bug class: claim not proved / record missing). In `product/qa/reviews/claude-screens-adopt05-nav-179707773323963.pr-body.md`, Plan step 4 says "the four assertions rewritten (before/after below)", but no before/after follows. The Lead required each of bk384 N3, pf6a DW6, pf18h and demo_link to be "named in the PR body with before and after". Also, "Mutation: to be filled with the check (one per business rule)" is still a placeholder. Fix: add the four before/after pairs (the diff hunks are enough) and one mutation line per rule (for example: BR-3 is caught when the `.filter(entries.length > 0)` in `nav-config.ts:36` is removed; BR-1 is caught when an entry's `group` changes).
3. **Nit. Home's trail links to itself** (self-link). `nav-config.ts:15`: the Work group's `home` is `/home`, so on Home the trail reads "Work › Home" and "Work" links to the page you are on (checked on :4445). Fix: make `home: null` for Work, or drop the link when it equals the current path.

## The four rewritten assertions (focus 1): none weaker
* **bk384 N3.** Before: Work's links equal `WORK_MENU`. After: each `WORK_MENU` entry appears exactly once in the side column, and the Work group equals a fixed seven-address list in order. That is equal or stronger. The Firm settings / My account check now names both landmarks. Only line 136 breaks (finding 1).
* **pf6a DW6.** Before: order equal to `visibleSections`. After: the same set (sorted equality, so duplicates are caught) plus the order `navSections` draws. Placement itself is guarded by the new check's fixed table. 52/52 on :4445.
* **pf18h.** The menu's first link is still `/home`, and it is also Work's first. 25/25 on :4445.
* **demo_link.** Still a source regex of the same strength (`navSections(` and the group `aria-label` in frame, `WORK_MENU` and `label: "Work"` in nav-config, Demo unchanged). 10/10.

## New check (focus 2)
`check_adopt05_nav_shell_browser.ts`: 43/43, exit 0 on :4445.
* BR-1 placement is guarded by the fixed `TABLE` (lines 37-44), never read from the config. N0 ties that table to both lists exactly. The browser pass checks dupes, misplaced, missing and extra entries at 1440 and 1024 (side column) and at 375 (rows).
* BR-2 checks the exact visible set against `visibleSections`. BR-3 is a planted list in Node; the builder's working-tree mutation removing the filter fails it.
* BR-5 and Q2 have a pass and a fail each.
* The BR-1 and BR-2 "fail" lines are thin self-tests (a counter on a planted array; Team absent). They are accepted because the concept names them so.
* Not built and not a finding: BR-4 and BR-6 are covered by bk384 Demo and pf31 (76/76 on :4445).

## Key rules, accessibility, scaffold (focus 3-6)
* `visibleSections` is unchanged (`account-sections.ts` only adds `group`). Work entries are shown to every staff member as before, so no entry appears that was hidden before. The Case officer's menu at 1024 lacks Team, Licences, Security, Offices and the rest (screenshot `adopt05-officer-team@1024.png`).
* Landmarks: four uniquely named `nav`s in the side column, and four "… sections" rows when narrow. axe found 0 serious or critical at 375, 1024 and 1440. The keyboard walk reaches Team and Enter opens it. Each group is one line at 375, with no sideways scroll.
* PageScaffold keeps focus behaviour the same: firm profile keeps `tabIndex -1` (`focusable`), offices keeps its heading ref (`tabIndex -1`), and Team gets no tabIndex (as before). pf5s is 25/25 and pf18s offices 28/28.
* No raw hex was added. `tokens.css` and `email-layout.ts` are not touched.

## D1-D20 (one line each)
D1 every BR is mapped and tested (except finding 1) · D2 N/A (no data) · D3 one nav config, with groups on the two lists · D4 N/A · D5 reload keeps the menu (pure render) · D6 N/A · D7 N/A (no AI) · D8 better: the group is in the trail on every staff page · D9 four groups make it one glance · D10 headings exactly per concept §5 · D11 N/A · D12 today's classes, as in the 1440 screenshot · D13 axe 0, keyboard walk, 375/1024/1440 (200 % zoom not walked) · D14 team look kept · D15 no new requests · D16 a pass and a fail per BR, but bk384 red · D17 and D20 simulated only · D18 N/A · D19 N/A (shell) · Graph: no new page or route (G1, G2, G4, G5: 0).

## BIC-01 to BIC-20 (EXPERIENCE §6)
All N/A: this is the staff shell chrome, not a case-side screen (§6 scope).

## Journey score
7.5/10 (report: `journey-test-reviewer-2026-12-12.md`). It is below the pass mark only because of finding 1 (error recovery and correct data each at ½ until bk384 is green).

## Could not check
A real screen reader; 200 % zoom; an intended user's unaided walk (D17/D20 stay with the founder); the other 19 changed checks and journeys (selector-prefix only by diff reading: absence assertions became broader, so none is weaker).

## Left out (for the Lead)
None beyond the concept's own "Not built" (PL-22c page sweep).

Reviewer: Changes 1df9d96c48c80071cf2e71d7d1d51d7ce55b39ae

## Round 2 (diff only, P-277: `git diff 1df9d96c48..32b1ffab6b`)
Head reviewed: `32b1ffab6b67da18601f6787a6b86e3cdd5a6d14`. The diff touches 4 files: `tests/check_bk384_names_browser.ts` (1 line), the PR body file, and this review with its journey report (round-1 files committed by the builder). Own isolated copy `rv2a05` on :4446, started from a fresh web build at this head and stopped afterwards; :4400 not used.

**0 Important, 0 Nit, 0 Pre-existing.** No new findings.

* **I1 is fixed** (root cause, not symptom). `check_bk384_names_browser.ts:136` now clicks `[data-staff-menu] a[data-work-link="${l.to}"]`. `data-staff-menu` sits only on the wide side column (`frame.tsx:99`); the narrow rows use `data-staff-menu-small` (`frame.tsx:96`), and the two are drawn as alternatives. So the locator matches one element, with no strict-mode clash, and it covers every group, Demo included. This is not weaker: it only says where to click, and the assertion after it (the path equals `l.to`, with no "not found" or refusal text) is unchanged. Run on :4446: **34/34, exit 0**. Clients, Cases, Web form, Public booking page and Pricing all open their pages.
* **I2 is fixed.** The PR body now has before/after for bk384 N3 (both halves), pf6a DW6, pf18h and demo_link. Each matches what round 1 read in the diff and keeps the intent the tech lead's Q1 (A) asked for. None is weaker; three are stricter. There are 5 `Mutation:` lines, one per business rule (BR-1, BR-2, BR-3, Q2, plus the frame one found during the build), each naming the check that fails. The placeholder is gone.
* **Nit (round 1, finding 3)** is kept, with a reason in the body (the group crumb comes from the one nav config, per the tech lead's Q2; PL-22 moves crumbs into the header). I accept it; it is not raised again.
* **Local `run-suites --changed`.** The body says plainly that the selector picked ALL suites (`frame.tsx` is shared) and that the run was stopped at the 30-minute limit with no exit code, so no local exit code is claimed. It relies on the touched-file suites (each listed with its count and exit 0) plus GitHub `pr-suites`. That follows `/next` step 4 and is not a finding. The merge still waits on a green `pr-suites`.

Journey score: **8.5/10** (rescored in `journey-test-reviewer-2026-12-12.md`; J7 cleared).

**Verdict: Approve** (no open Important) for `32b1ffab6b67da18601f6787a6b86e3cdd5a6d14`.

Reviewer: Approve 32b1ffab6b67da18601f6787a6b86e3cdd5a6d14

## Round 3 (types fix; diff only: `git diff 365892e7e7 56fd02208a`)
Head checked: `56fd02208ae8d43203ce1d1eb9b97394fcae2dce`. Commits since my round-2 Approve (d309be3d19): 88766e0123 and 365892e7e7 touch only the PR comments file. 56fd02208a changes three relative imports and adds one PR-body line.

**0 Important, 0 Nit, 0 Pre-existing.**
* The fix addresses the root cause. `nav-config.ts:6-7` and `home/release-one-menu.ts:8` now import with `.ts`. The api tsconfig (nodenext) reads these files through the new check and requires the extension (TS2835). The web side already allows `.ts` imports (bundler resolution with `allowImportingTsExtensions`), and `header-identity.ts` and `today-bookings.ts` do the same. No other relative import is left in the three files. Nothing changed in behaviour.
* Verified at this head: `node product/tools/typecheck.mjs` printed "PASS  no new type errors (15 known, 0 fixed)" (tsc web 0 errors; tsc api 15, all known). `tsc -p web --noEmit` exit 0.
* The PR-body line is accurate.

**Round limit (REVIEW.md §6, "Rounds and when to stop"):** this is a push after Approve with two rounds already used, so it counts as round 3. Round 3 needs the tech lead's written `Lead allows round 3:` line. I found none in the PR body or comments files. My Approve therefore stands only once the tech lead posts that line. Otherwise the tech lead chooses a fresh reviewer, whose line is `Fresh reviewer: <verdict> <sha>`.

Round 3 verdict, pending the tech lead's `Lead allows round 3:` line: Approve 56fd02208ae8d43203ce1d1eb9b97394fcae2dce
