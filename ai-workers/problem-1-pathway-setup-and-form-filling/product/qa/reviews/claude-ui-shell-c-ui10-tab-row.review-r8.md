# Review r8: UI-10, the tab row opens records only (R1.80), PR #7779, head ad9e32de

Reviewer: Approve ad9e32de997e657ebe4f6b136ad4ccd1abea36a8

Fresh reviewer; I did not write this change. This round covers only the push since the approved head 3acdc237 (round 7, `review-r7.md`), following REVIEW.md §6: a push after Approve gets a diff-only review of that push, and it counts as a round.

**0 Important, 0 Nit, 0 Pre-existing**

## 1. Scope of the diff (`git diff 3acdc237..ad9e32de`)
Four files changed, +65 / -7:
* Records: `qa/reviews/claude-ui-shell-c-ui10-tab-row.pr-body.md` (+9, the round 7 result and the CI `parts (2)` fix) and the new `review-r7.md` (+49).
* `prototype/studio/web/src/components/workspace.tsx`: 6 lines (597, 607, 615, 621, 625, 630). Only class names change.
* `prototype/studio/web/src/components/workspace-tab-menu.tsx`: 1 line (41). Only a class name changes.

No logic, test, selector or data attribute changed. That matches the brief.

## 2. Each new value is on the 4 px grid
| Place | Before | After |
|---|---|---|
| `workspace.tsx:597`, strip `nav` top padding | `pt-1.5` (6 px) | `pt-2` (8 px) |
| `workspace.tsx:607`, tab icon/text gap | `gap-1.5` (6 px) | `gap-2` (8 px) |
| `workspace.tsx:615`, close × pull-in | `-mr-1.5` (-6 px) | `-mr-2` (-8 px) |
| `workspace.tsx:621`, "+N" chip | `px-2.5` (10 px) | `px-3` (12 px) |
| `workspace.tsx:625`, Close all | `px-2.5` (10 px) | `px-3` (12 px) |
| `workspace.tsx:630`, "More open items" row gap | `gap-1.5` (6 px) | `gap-2` (8 px) |
| `workspace-tab-menu.tsx:41`, tab menu item | `px-2.5` (10 px) | `px-3` (12 px) |

All 7 are now multiples of 4 px. That is 7 off-grid values gone, so the count drops 616 → 609.

## 3. Against the mockup (`screens/UI-SHELL-POLISH/design/mockups/shell.html`, lines 135-142)
Every change is 2 px. None departs noticeably from the mockup:
* Tab gap 8 px: now **matches** the mockup `.tab{gap:8px}` exactly (it was 6 px before).
* Close ×: the tab keeps `px-3`. With `-mr-2`, the × target now sits 4 px from the tab's right edge (it was 6 px). The mockup uses `padding:0 8px 0 12px`. The 24 × 24 px target (WCAG 2.5.8, §13 G6) is unchanged, and the gap is 2 px, so this is not a finding.
* "+N" and Close all: 12 px side padding against the mockup's 10 px. The height stays 28 px (`h-7`), the same as the mockup.
* Strip top padding 8 px: the row grows from 42 px to 44 px (the mockup row is 40 px). The sticky offset (`top-14`) and scroll-padding are unaffected because the strip sits below the header.
* Tab menu and "More" list: these are not in the mockup. They are consistent with the rest of the row.

## 4. Checks run (from `prototype/studio`, no server, never :4400)
* `node tools/type-scale.mjs --space`: **PASS**, "spacing off the 4 px grid in web/src: 609 (at most 613)".
* `npx tsx tests/check_pl10_tokens.ts`: **81 passed, 0 failed**. This includes UI-BAR-ENFORCE "the head's spacing off the 4 px grid is at most SPACE_BASELINE".
* I did not re-run the browser suites, as the brief allows. The builder reports check_tab_row 63/63 and check_pf31_multitab 77/77 on a fresh copy. No selector or behaviour changed, so those results carry over.
* The PR body leaves SPACE_BASELINE at 613, because `tools/type-scale.mjs` is outside the brief. The tool prints a hint to lower it to 609. That is the ratchet owner's call and not a finding on this PR.

## 5. Journey score
This is a diff-only round (REVIEW.md §6) with no flow or behaviour change, so I did not run a new journey. The journey score from the earlier full rounds stands.

**Verdict: Approve.** There is no open Important. Live AI off, US$0, no GitHub writes, no pushes.
