# PL-22-K4 review, round 1 (independent reader; head 250f2702bc95317d7dba49e95f5a8f564686d4f0, base 6ef3b81535)

**2 Important, 2 Nit, 1 Pre-existing.** Verdict: **Ship after fixes** (Changes). Journey score (journey-test, reviewer role): **8.5 / 10**, a pass (`journey-test-reviewer-2026-12-12.md`).

**How I checked.** My own isolated copy `k4rev` on :4476 (`web-fresh.sh ensure`, then `isolated.sh k4rev 4476 start`, then `demo-golden.sh 4476` PASS). Chromium from `/opt/pw-browsers/chromium`. I used the PL-22a `shoot.cjs` and `panels.cjs` from `screens/PL-22a/design/early-look/method.md`, with BASE set to 4476 and S-B only, at 375, 1024 and 1440. I wrote my own Playwright walks for keyboard, mouse, the reader role, widths from 320 to 1440 and the other RowAction pages, and read names and descriptions from Chromium's accessibility tree over CDP. On fresh copies :4477 and :4478: `check_w1_structure_browser.cjs` passed 146/146 and `check_forms_s4_library_browser.cjs` passed 114/114. Live AI was off and the cost was US$0. I stopped all three copies afterwards.

## The builder's measures, checked
| Measure (S-B, configuration author) | Builder | Mine at head | Held? |
|---|---|---|---|
| Words in the first viewport at 1440 (the method's count) | 412 → 259 | **259**. That count includes 62 sr-only words, so about 197 are visible. 98 of them sit above the first row | yes |
| Rows that show the retire sentence | 9 → 0 | **0**: no `[data-blocked-line]` in any row, and no "Can't retire/delete" text in `main` | yes |
| Page width at 375 | 473 → 375 | Tree **375**, List **375**. Also clean at 320, 639, 640, 720 (200 % zoom), 768 and 1024, and at 1024 with the panel open. No row control is cut off | yes |
| axe serious + critical | 0/0 at 1440 and 375 | 0/0 at 1440, 1024 and 375 (Tree and List), with the reason tooltip open, and for the reader | yes |
| Type sizes per panel (BIC-19) | n/a | at most 3 per panel (12/14/16) at 1440 and at 1024 | yes |
| Mutation: remove the hidden reason text | 3 lines fail | Checked by reading, not re-run. `reasonOf` (test :166) reads the element named by `aria-describedby`. Steps :167, :168 and :170 would get "" and fail | yes |

## S-B re-scored (rubric `design/ux-2026-11-11/01-rubric.md`; before = audit.md's S-B "before")
| Dim (weight) | Before | After | Evidence |
|---|---|---|---|
| **D1 Polish (2)** | 6 | **K4 part 8**; the whole dimension is 7 | The repeated 12 px sentence is gone from the rows (compare the audit's `S-B-before.png` with my 1440 shot). Each panel has at most 3 sizes. The greyed control is quiet. What still holds the whole dimension under 8: 20 px fold buttons and 28 px row buttons, and 4/8/12 px radii. Those belong to K2 and the tokens, not K4 |
| D2 Next step (3) | 6 | 6 | Unchanged: Edit and Retire still sit on every row at equal weight. The greyed one is lighter |
| **D3 Cognitive load (3)** | 5 | **7** | 412 → 259 words (−37 %), and the sentence is no longer repeated. Still above anchor 8's "~120 words": about 197 are visible, and 98 of those come before the first row (the intro sentence, the count line, the legend with "Numbers show the order…", the headings). Every count says what it counts, and there are no keys. **Under 8: Important I2** |
| D4 Forms (3) | 6 | 6 | carried (K7) |
| D5 Errors (2) | 6 | 6 | carried (K7) |
| D6 Feedback (1.5) | 6 | 6 | carried. Clicking the greyed control now hides its reason (I1) |
| D7 Help (1.5) | 6 | 6 | carried |
| D8 Consistency (1.5) | 6 | 6 | Unchanged (the two frames: K1). The other RowAction pages keep their visible reason line on purpose (opt-in) |
| D9 Navigation (2) | 7 | 7 | Unchanged (K1) |
| D10 Accessibility (1.5) | 7 | 7 | The K4 part is met. axe is 0/0. On a keyboard Tab to "Retire Visitors" gives name "Retire Visitors", description = the reason, and disabled = true. For the reader (user-B) the description is "Only a configuration author…". Before this change the reader's `aria-describedby` pointed at an id that did not exist, so this fixes that. The rest is carried from round 2, as in the audit |
| **D11 Responsive (1)** | 3 | **8** | No sideways scroll at 375 or 320, in Tree or List. Each row stacks: the name, then the status and Edit · Retire, inside the screen. The reason tooltip fits the screen (66–352 px). The headings are hidden below 640, and they were already `aria-hidden` |
| D12 Speed (1) | 8 | 8 | carried. No wait over 1 s seen |
| D13 Empty and loading (1) | 7 | 7 | carried |
| D14 Trust (2) | 6 | 6 | carried |
| **Weighted (§4)** | **6.0** | **6.5** | (156.5 + 2 + 6 + 5) / 26, with D1 counted at 7 |

**Done-when scores:** D3 is **7 (not ≥ 8)**. D11 is **8 (≥ 8)**. D1 for the K4 part is **8 (≥ 8)**.

## Findings
**Important**
1. **I1: a click on the greyed control hides its reason (dismissed on activation; the feedback is lost; the diff makes it worse).** `web/src/components/lifecycle/index.tsx:39` wraps the greyed button in `Tip`. `web/src/components/status.tsx:27` (`change`) accepts Radix's close when the trigger is clicked. Repro at 1440 as user-A: hover the greyed Retire on "Visitors" and the reason shows. Click it, without moving the pointer: the reason closes and stays closed for at least 1.2 s, even though the control is still hovered and focused (confirmed on screen). Space and Enter close it the same way. It comes back only after the pointer leaves and re-enters. Clicking a greyed button is the most natural thing to try, and before this change the reason was always visible under the row. The Done-when says "the reason on focus and hover", and here the control has both and shows no reason. The test hides the gap: `tests/check_w1_structure_browser.cjs:176` moves the mouse to (0,0) and hovers again before it reads. **Fix:** when RowAction has its own reason, keep the tip open when the control is activated. Either ignore the close in `change` while the trigger keeps focus, or `setOpen(true)` from the greyed button's click and keydown. Add a step that fails today: hover, click in place, and the reason is still shown.
2. **I2: Done-when "S-B D3 ≥ 8" is not met (acceptance target missed).** Evidence is in the D3 row above. At 1440, 98 visible words sit above the first row in `web/src/pages/structure.tsx`: the intro line, the count line, the legend and the headings. **Fix:** either cut that block and re-measure (for example, move the legend's note and the intro sentence into the existing ⓘ title tip), or, under the row's stop rule, ask the tech lead to re-set S-B's D3 target ("Question for the tech lead" on the PR). The words that remain are the tree itself, which is the page's job.

**Nit**
1. **Stale comment:** `tests/check_w1_structure_browser.cjs:6` still says "a greyed Delete says why in visible text". The reason is now on the control.
2. **The tooltip covers the row it explains at 375:** at 375 the reason opens above the control and covers that row's own name ("1.1 Visitors"). Esc dismisses it, so WCAG 1.4.13 is met. `side="bottom"` would keep the name visible.

**Pre-existing**
1. **Enabled row actions lose their tooltip as a description (a prop override breaks the a11y wiring).** At `lifecycle/index.tsx:40`, `aria-describedby={why ? reasonId : undefined}` passes an explicit `undefined`. Radix Slot's `mergeProps` lets that override the trigger's `aria-describedby=contentId`. Over CDP, the enabled "Retire Visitor visa" has no description. The line is unchanged by this diff (the builder's PR body notes the override). For a later row: set the prop only when `why` is set.

## Held
- **Keyboard:** one Tab stop into the tree, ↓ to Visitors, Tab to Retire. The reason shows, with "See where used". Enter opens nothing. Esc closes the reason. Shift+Tab then Enter on Edit opens Where used. "See where used" is not in the Tab order, just as before (`tabIndex=-1`).
- **Mouse:** hover, move onto "See where used" (it stays open), click: Where used opens for the right row (Study permits). After clicking the greyed control, leaving and coming back, the link works too (Work permits).
- **Reader user-B:** the reason is announced and shown, with no link and no line under the row.
- **Other RowAction pages are unchanged:** without `reasonOnControl` the code path is the same as before. Library forms keeps its 20 visible lines, and its suite passed 114/114. Documents, fields and sections render. Sources has no RowAction. Console and page errors: 0.

## Could not check / Questions
- I did not run the golden journeys or the full configuration suites. The PR body's "Checks and results" is still empty, so CI `pr-suites` must show them.
- I did not test with a real screen reader. I read Chromium's accessibility tree instead. D17 and D20 are simulated only.
- `graph.mjs` (P-86) was not run, because it rewrites a tracked file and this review may write only its own files.
- The BIC-01–20 scorecard does not apply: it is for case-side screens only, and S-B is configuration.
- The whole D1 is still 7 until K2 (control sizes) lands.

Reviewer: Changes 250f2702bc95317d7dba49e95f5a8f564686d4f0
