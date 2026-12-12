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

---

# PL-22-K4 review, round 2 (diff only, P-277; head 140f43cb741aad24281e31d10da0730c775e8a1d, read `git diff 250f2702bc..HEAD`)

**0 Important, 1 Nit, 0 Pre-existing.** I1 is fixed and I2 is met: S-B D3 is now **8**. Journey score (journey-test, reviewer role, round 2): **9 / 10**, a pass (`journey-test-reviewer-2026-12-12.md`, round 2 section).

**How I checked.** My own isolated copy `k4rev2` on :4477 (`web-fresh.sh ensure`, then `isolated.sh k4rev2 4477 start --ttl 60`, then `demo-golden.sh 4477` PASS). Chromium from `/opt/pw-browsers/chromium`, actor `xr-actor=user-A`. I ran the PL-22a `shoot.cjs` with BASE :4477 and S-B only, at 1440, 1024 and 375. I wrote my own Playwright walks for mouse, keyboard and the accessibility tree over CDP. Then I restarted the copy fresh and ran `check_w1_structure_browser.cjs 4477 xr_studio_k4rev2`: **149 passed, 0 failed**. The working tree was still clean afterwards. Live AI was off and the cost was US$0. The copy is stopped.

## Round-1 findings
| # | Status | Evidence |
|---|---|---|
| I1 (a click closed the reason) | **Fixed** (b943f2af6f). This fixes the root cause: Radix's close on press is now ignored for this tip (see Nit 1 below for how wide that guard is) | At 1440: hover the greyed Retire on "Visitors", then click in place. The reason is still shown 1.3 s later. Focus it, then press Space: shown after 1.2 s. Press Enter: shown after 1.2 s. No impact panel opens. **Escape** closes it. **Blur** (Tab away, or a click elsewhere) closes it. **Pointer leave closes it when the control is not focused.** After a click, "See where used" opens Where used. The new step `check_w1_structure_browser.cjs:177-186` passes. It reads the state after a real `mouse.down/up` in place, with no move-away |
| I2 (D3 7 < 8) | **Met** (140f43cb74, Lead 17). D3 = 8, see below | The words are moved word for word. Compared with `git show 250f2702bc:…/web/src/pages/structure.tsx`, the intro sentence is identical (`structure.tsx:207`), and so are the four level words and "Numbers show the order on this page, not IRCC codes." (`:208`). The only change is the "·" separator before that sentence, which was dropped because the sentence now has its own line. That is punctuation, not a word, so I accept it. Neither text is in `main` any more. The (i) tip opens on keyboard focus (Tab from the h1 lands on it) and on hover, and closes when the pointer leaves. Its accessible description is the whole tip text. The tip fits at 1440 (x 315–635), 1024 and 375 (x 55–375). axe is 0 serious and 0 critical with the tip open at 1440 and 375 |
| Nit 1 (stale test header) | Fixed (`check_w1_structure_browser.cjs:6`) | |
| Nit 2 (the tip covers the row name at 375) | Open, still a Nit. Not raised again | |
| Pre-existing 1 (an explicit `undefined` overrode the tooltip's describedby) | Fixed in this PR (`lifecycle/index.tsx:40`, spread only when greyed) | Over CDP: the enabled "Retire Visitor visa" now has description = its tooltip text ("Released, so it is kept: …"), once. Edit's description is its tooltip text. The greyed Retire's description is only the reason (`why-visitors`), and nothing is duplicated. REVIEW.md §3 logs Pre-existing findings for a later row. This one was changed on a line the PR already edits, and it removes a bug, so I raise nothing. **The Lead may note it** |

## S-B re-scored (PL-22a method, rubric `design/ux-2026-11-11/01-rubric.md`)
**Measured at the head:** the method's count (sr-only text included) is **248** at 1440, **184** at 1024 and **87** at 375. That matches the builder. My visible-only count (no `.sr-only`) at 1440 is **178** words. **59** of them sit above the first row (it was 98 in round 1), and the first row's top is at 378 px. **12** rows are in view (11 of them whole). At 1024 it is 136 visible words with 57 above the first row. At 375 it is 63 visible words. There is no sideways scroll at any of the three widths. axe is 0/0 at all three, with the tip closed and with it open. Type sizes in `main` are 12/14/16 plus the 24 px h1.

| Dim | Before (audit) | Round 1 (250f2702bc) | Now (140f43cb74) | ≥ 8? | Evidence |
|---|---|---|---|---|---|
| **D1 Polish, the K4 part** | 6 | 8 | **8** | **Yes** | It only gets calmer: the 12 px legend line and the 14 px intro line have left the header block, so one focal point (the title and Add) reads before the tree. Each panel still has at most 3 sizes. The tip is a single type style. The whole D1 stays **7** because of the K2 sizes (20/28 px controls) and the 4/8/12 radii, which are outside K4 |
| **D3 Cognitive load** | 5 | 7 | **8** | **Yes** | The anchor-8 clauses: (1) the job (h1 and Add), the status (the count line, the Pathway chips and the status in each row) and the next step (Add, Edit · Retire) are all in the first viewport. (2) Every count says what it counts ("2 pathways · 5 programs…", "3 combinations"). (3) The details are folded: the intro and the legend are behind the (i). (4) There are no keys. (5) Nothing has to be remembered between screens. On the "~120 words" clause: the page's own text above the tree is 59 words, half the budget. The other ~119 visible words are 12 rows of the tree, one name, one status and Edit · Retire per row, grouped by level. That is the screen's content, not load added on top of it. The measure that is still high is the repeated Edit · Retire on every row, and that is D2's concern (unchanged at 6), not K4's. I score D3 as **8, at the low edge**: the method's raw count (248) is still about double 120, so a stricter reading of the clause would give 7. I hold 8 because the excess is the content rows and not chrome |
| **D11 Responsive** | 3 | 8 | **8** | **Yes** | No sideways scroll at 375 (the method and the suite step). Rows stack, and no control is cut off. The new (i) tip fits inside 375 (x 55–375, though with no margin on the right). The count line wraps cleanly. Nit 2 (the tip covers the row name) is carried |

**Weighted (§4):** 6.0 before, 6.5 in round 1, **6.6 now** (172.5 / 26, with D1 counted at 7 and only D3 changed, 7 → 8).

**Done-when scores:** D3 **8 (≥ 8)**, D11 **8 (≥ 8)**, D1 for the K4 part **8 (≥ 8)**.

## Findings (round 2, inside the diff only)
**Nit**
1. **The keep-open guard checks state, not the event (bug class: over-broad guard).** `web/src/components/status.tsx:32` ignores *every* close while the trigger is hovered **or focused**. It was meant to ignore only the close on press. A click leaves the button focused, so after a click: (a) moving the pointer away no longer closes the reason. It stays over the row above until blur or Escape, which contradicts the doc comment at `status.tsx:15` ("the pointer leaving … still [close it]"). (b) Radix's one-tip-at-a-time close is ignored too. With "Visitors" Retire focused, hovering "Study permits" Retire shows **both** reasons stacked (my shot at 1440: two tooltips, side by side in the Retire column). Nothing is lost and both are correct: Escape or blur clears them, and a tip that stays while its control is focused still meets WCAG 1.4.13. That is why this is a Nit. **Fix:** set a ref on the trigger's `pointerdown` and on keydown Space/Enter, ignore only the close that arrives in that press (clear the ref on the next frame), and keep the focus rule only for the 600 ms scroll case. Then add a step: click, move away, and the reason is gone; focus one control, hover another, and one tip shows.

## Held
- No new words were added (Lead 17: "no new copy"). The count line and the column headings stay. Test step `check_w1_structure_browser.cjs:148-151` fails on the old code, because `main` there contains "Where every combination sits". The tip is portalled outside `main`, so the step is valid.
- `keepOnPress` is passed only where RowAction has its own reason (`own`), so every other `Tip` behaves as before. The suite's other RowAction and tooltip steps pass (149/149). There were 0 console or page errors in my walks.

## Could not check / Questions
- I did not test with a real screen reader, only Chromium's accessibility tree. I did not run touch (tap) behaviour on a device.
- Question for the Lead: D3 = 8 rests on reading "~120 words" as the page's own text, not the tree rows (the reasoning is in the D3 row above). If the Lead reads the raw count literally, S-B D3 stays 7 until the per-row Edit · Retire is reduced (D2's work).

Reviewer: Approve 140f43cb741aad24281e31d10da0730c775e8a1d
