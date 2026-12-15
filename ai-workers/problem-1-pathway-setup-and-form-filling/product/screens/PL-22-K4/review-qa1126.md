# PL-22-K4 review: QA1126-WHERE-USED, round 1 (independent reader)

PR #6837, branch `claude/screens-qa1126-where-used`, head `67153dceda15e7f9823f1d1d9ffdbef932062646`, diff `git diff origin/main...67153dceda` (base 7fa915cc9).

**0 Important, 2 Nit, 1 Pre-existing.** Verdict: **Ship** (Approve). Journey score (journey-test, reviewer role): **9 / 10**, a pass (`journey-test-reviewer-2026-12-13-qa1126.md`).

**Fix PR: root cause.** The link was in the tooltip because `RowAction` put it into the `reasonOnControl` tip content; the diff takes it out of the tip in that shared component, not on one screen.

## How I checked
Fresh isolated copies `rev_q1126` on :4471 (`isolated.sh … start --ttl 60`, stopped after). Live AI off, US$0.
* `check_w1_structure_browser.cjs` at head: **153/153**, twice, each on a fresh copy (no flake).
* Fail-first: main's `lifecycle/index.tsx` with this branch's check, on a fresh copy: the 4 QA-1126 steps FAIL ("visible … 0"; hover `{"controls":1}`, the tip text ends "See where used"; focus `1 · <span…`), then the Where used step times out. The check proves the change.
* Mutation: `own && onWhere && "flex-wrap"` removed: the overlap step FAILS (1 overlap, 152/153). Restored; the tree is clean (`git status` empty).
* My own Playwright walks as Configuration author (user-A), Tree and List: widths 1440, 1024, 512 (200 % zoom at 1024), 400 and 375. "See where used" is visible on every greyed row (3 in Tree, 1 in List); scrollWidth = viewport at each; axe (WCAG 2.2 A/AA) 0 violations at each; no page errors.
* Keyboard only at 1024: Tab to the tree (first stop Edit), ↓ to a greyed row, Tab → greyed Delete, the tip shows `Can't delete: "Visitor visa" under it has a setup draft.` with no control; Tab → "See where used" (tip closes); Enter opens the Where used panel listing the 7 combinations; Shift+Tab returns; the next Tab leaves the row.
* `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0 (G3/G6 counts are repository-wide, not this diff).

## Done when (row, word for word in the PR body)
| Line | Held? | Evidence |
|---|---|---|
| Hover and focus a disabled Retire: the tooltip shows the reason and holds 0 links | yes (via Delete) | steps "hover … 0 links" and "focus shows the reason with 0 links"; Retire runs the same `RowAction` path (`structure.tsx:412`), the Sample tree has no greyed Retire (Question 1) |
| "See where used" visible without hover, reachable by Tab, opens the where-used list | yes | steps "visible … with nothing hovered", "next Tab reaches", then "C11.9 WherePanel" after Enter; my keyboard walk |
| A fail step FAILS on main | yes | fail-first run above |
| axe 0 at 1440, 1024 and 375 | yes | my walk (0 at each, Tree and List); the check's own axe at 1024 and 375 (`check_w1…:153-162`) |
| qa re-scores PL-22-K4 with BIC-14 Met | after merge | qa's step, not this PR |

## Findings
1. **Nit, oversized hit target** · `web/src/components/lifecycle/index.tsx:40`. `basis-full` makes the "See where used" button as wide as the actions column (152 px at 1440, 238 px at 375) while its words take about 95 px, so a click on empty space left of the words opens the panel; at 400 and 375 px its box overlaps the bottom 7 px of the Status chip on the row (375: button 98–337 × 491–515, chip 41–140 × 478–498, "Visitor visa"), so a pointer on the chip's lower edge hits the link instead of the chip's tooltip. The overlap step checks 1440 only. Fix: put the button in a `basis-full flex justify-end` (or `max-sm:justify-start`) wrapper and keep the button `w-fit`; extend the overlap step to 375.
2. **Nit, vertical misalignment** · `web/src/components/lifecycle/index.tsx:32` with `structure.tsx:412`. On a greyed row the wrapped link makes the actions block two lines, so Edit and the greyed control sit about 15 px above the row's name and above Edit/Delete on the neighbouring rows (1440 shot: "Visitor visa" Edit at y 561 vs name at 575; neighbours' Edit on the name line). Fix: align the first actions line with the name (for example `self-start` on the block with the row's top padding, or `items-start` and a matching top offset), or let the link sit under the row's own content line.
3. **Pre-existing, landmark rule** · the Radix tooltip portal (`components/status.tsx:35`). axe reports `region` (moderate) while any tooltip is open, because the portal is outside the landmarks. Seen with the greyed Delete's reason open at 1024; the portal predates this diff. Log for a later row (mark the tooltip portal so axe's region rule ignores it, or render it inside `main`).

## Quality dimensions (only those the diff moves; the rest carried from `review.md`, head 250f2702bc)
| Dim | Score | Evidence |
|---|---|---|
| D1 Polish | 7 (carried) | the visible link adds a second line on greyed rows; Nit 2 |
| D2 Next step | 7 (was 6) | what to do about a greyed action is now on screen, not hidden in a tip |
| D7 Help | 7 (was 6) | the tip holds only words; the action that helps is visible (BIC-14) |
| D10 Accessibility | 7 (carried) | axe 0 at all widths; Tab order Edit → greyed action → link; name "See where used for <name>"; Nit 1 |
| D11 Responsive | 8 (carried) | no sideways scroll at 375–1440 or at 200 % zoom |
| D17, D20 | simulated only | no intended user walked it |

## Scorecard (EXPERIENCE.md §6), the check this row moves
| Check | Before | Now | Evidence |
|---|---|---|---|
| BIC-14 Help in place, tooltips where they belong | Not met (QA-1126: a link inside the tooltip) | **Met** | hover and focus tip text only, 0 controls (check steps, my walk); "See where used" visible on every greyed row at 1440 and 1024 (my shots `tree-1440-z1.png`, `kb-focus-reason-1024.png`, reviewer scratch, not committed) |
| Others BIC-01–BIC-20 | carried from `review.md` | unchanged | the diff touches only `RowAction`'s `reasonOnControl` path; `check_forms_s4_library_browser.cjs` (the other `RowAction` page) is unaffected by reading (`own` is false there), builder ran it 114/114 |

## House rules
Every file in the diff belongs to the row (rule 12, stage paths by name). No schema, migration, permission, CI or merge-rule change: not a risky PR (REVIEW.md §5). No new technology, no names, no immigration values.

## Questions (left-out work, P-582)
1. The Done-when names a disabled **Retire**; the seeded tree only has greyed **Delete**. Same code path, so not a finding; qa's re-score could include a greyed Retire if the Sample data gets one.
2. The qa re-score of PL-22-K4 with BIC-14 Met is after merge (qa lane).

## What I could not check
A real screen reader (names and descriptions read from the DOM only); an intended user's unaided walk (D17, D20 stay with the founder); browser zoom proper (simulated by a 512 px viewport and by CSS zoom).

Reviewer: Approve 67153dceda15e7f9823f1d1d9ffdbef932062646

---

# Round 2 (diff only: `git diff 67153dceda..cad10ab58c`, head `cad10ab58c58c46b288f348f90961dc9d8154c80`, code head cb26a72380)

**0 Important, 1 Nit, 0 Pre-existing** (new in this diff). Verdict: **Ship** (Approve). Round 1 had no Important; round 1 Nit 1 is fixed; Nit 2 is now Question 1 in the PR body for the tech lead (not reopened); Pre-existing 3 is unchanged and outside this diff.

## How I checked
Fresh isolated copies `rev_q1126` on :4471, stopped after; live AI off, US$0.
* `check_w1_structure_browser.cjs` at head: **154/154**.
* Fail-first: 67153dc's `lifecycle/index.tsx` with this head's check, fresh copy: the new step "QA-1126 break F1/F2 …" FAILS `{"fit1440":{"w":152,…},"fit375":{"w":239,"dx":0,"chipHit":1}}` (153/154). At head it passes with `w 108, dx 0, chipHit 0` at both widths. Restored; `git status` clean.
* My walk on a seeded copy with "Study permits (students)" and "Study permit" retired through SQL (the breaker's F3 setup), Show retired on, as Configuration author: Tree at 1440, 1024, 512, 400 and 375, List at 1440 and 375. scrollWidth = viewport, axe (WCAG 2.2 A/AA) 0, no console error at each. No action button overlaps a name, number, Used by, location or state chip. Each "See where used" is 108 px wide: in the Tree its right edge lines up with the greyed Delete (dx 0); in the List at 375 its left edge lines up with Edit (`max-sm:justify-start` inherited through `justifyContent: inherit`).

## Round 1 findings
| # | Then | Now |
|---|---|---|
| 1 Nit, oversized hit target | open | **Fixed** in cb26a72 (`lifecycle/index.tsx:40`: a `basis-full` flex line with `justifyContent: inherit`, the button `w-fit`). Proved by the new step at 1440 and 375, which fails on 67153dc |
| 2 Nit, vertical misalignment | open | Left on purpose. The builder's reason is that the 9.5rem column cannot hold three controls on one line at 1024; it is PR Question 1 for the tech lead. A Nit, so it does not block |
| 3 Pre-existing, axe `region` with a tooltip open | logged | unchanged, outside this diff |

Breaker F3 (`structure.tsx:414`, `onWhere` only for DELETE and RETIRE): **holds**. With a retired parent, "Study permit" shows a greyed Restore and **no** link, at every width above. The DELETE and RETIRE reasons come from `can.delete` and `can.retire` (`api/src/lifecycle.ts:137-138`), and both are about use, so the link now appears only where Where used holds the answer. This fixes the root cause: the condition was the cause.

## New finding (in this diff)
4. **Nit, missing regression step** · `structure.tsx:414` with `tests/check_w1_structure_browser.cjs`. No step guards F3: dropping the `a.kind` condition would pass all 154 steps. The PR body says so openly (the check's Sample tree has no retired parent). It is not a Done-when line, and my walk above confirms the behaviour. Fix (optional, a later row is fine): in the check's Show-retired section, retire a parent through `PATCH /structure/nodes/…` or SQL and assert `[data-see-where]` count 0 on the child's greyed Restore.

## Journey score
Re-scored on the round 2 walk: **9.5 / 10**, a pass (round 1: 9, `journey-test-reviewer-2026-12-13-qa1126.md`, not rewritten). The half point on "accessibility and screen sizes" is earned back (no chip overlap at 375 or 400), so that row is now 1. "Visual quality" stays ½ (Nit 2), and the F3 link is gone from rows where it did not help.

Reviewer: Approve cad10ab58c58c46b288f348f90961dc9d8154c80
