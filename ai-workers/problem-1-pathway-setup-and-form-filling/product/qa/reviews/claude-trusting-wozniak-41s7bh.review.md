# Review, round 1: claude/trusting-wozniak-41s7bh (QA-876, find box late focus)

Head d660d31807, base origin/main 7312709e44. Diff read: `git diff origin/main...HEAD` (find-box.tsx, qa/BUGS.md, PR body).
Tests run on isolated copy rev876 :4590, PLATFORM_IDENTITY=local, live AI off.

**1 Important, 0 Nit, 1 Pre-existing**

## Findings

1. **Important — regression: "/" at narrow width leaves the box open but unfocused** (bug class: focus guard too narrow).
   `studio/web/src/modules/platform/find/find-box.tsx:47`. Below 768 px the input is `display:none` when `focusBox` runs
   (`:133`, `hidden` until `wide`), so the immediate `take()` does nothing and the late try is the only one that can focus
   the box. `slashOpens` (`find-words.ts:72-79`) opens the box when focus is on any control that is not a field (a link,
   a button, a tab, a row). The new allowlist (null, body, box, Find button) skips the late try in that case.
   Evidence, scripted at 390 px: focus a link, press "/":
   * branch, normal frames and 400 ms late frames: `{"tag":"A","find":false,"boxShown":true}`: the bar covers the header, focus stays on the link, typed keys go to the link.
   * origin/main (same script, find-box.tsx swapped back, bundle rebuilt): `{"tag":"INPUT","find":true,"boxShown":true}`.
   Who meets it: keyboard users in a narrow window (split screen, zoom, a tablet with a keyboard), which is the BR-1 path.
   The PR body says "Nothing else looks different" and "'/' … still focus the box at once"; at narrow width neither holds.
   Fix: in `focusBox` save `const from = document.activeElement` before `take()`. Let the late try act when `a` is null,
   body, the box, the opener, **or `a === from`** (focus has not moved since the open). QA-876 L2 still passes because
   `from` is body and the other field is not. Add a check (for example check_qa876 L3: 390 px, focus a link, "/", box
   focused) that fails on d660d31807 and passes after the fix.
   Root cause or symptom: the right cause (the late try's unconditional take), but the guard is narrower than "focus has not moved".

2. **Pre-existing — a late frame after a Find button click closes the box again** (bug class: focus lost on hide).
   `find-box.tsx:128-130`. At 390 px with 400 ms late frames, clicking Find (Chromium focuses the button) shows the bar.
   The next render hides the opener (`wide && "hidden"`), so Chromium blurs it to body before the late try runs. The wrapper's
   `onBlur` (relatedTarget null) then sets `open` and `wide` back to false: result `{"tag":"BODY","boxShown":false}`.
   The result is identical on origin/main and on the branch, so this diff did not cause it. With normal frames it passes.
   A later row could keep the opener mounted until the input has focus, or skip the wrapper's close while `wide` is being set.

## Questions put to me (answered from code and runs)
* (1) Correct and minimal? Minimal, yes (one line). Correct for the QA-876 case, but see finding 1.
* (2) The reason for the late try still holds for the Find button: activeElement is the opener (Chromium) or body
  (Safari-like, simulated by preventDefault on mousedown), and both are allowed. Scripted: the box is focused with normal
  and late frames. A click on Find from another field moves focus to the button or body first, so it still works (normal frames).
  "/" with a hidden workspace tab: only the shown tab listens (`:53-59`), so nothing changes.
* (3) Yes: any focused non-field control at < 768 px (finding 1). A dialog cannot be the case, because `slashOpens`
  refuses while one is open.
* (4) Tests: check_qa876 L1+L2 PASS twice; check_qa860 T1-T4 PASS, no page error; check_pf30s 95/98, only the 3 F12
  placeholder lines FAIL (known, same on main). They prove the QA-876 case. No test covers "/" at narrow width from a
  focused control, which is why finding 1 got through (finding 1's fix adds it).

## Journey score (reviewer, scoped to the find box's focus journeys; scripted headless, no visible walk, no screen reader)
8.5/10: task completed ½ (narrow "/" from a link fails), feedback and state ½ (the bar shows but has no focus),
accessibility and screen sizes ½ (keyboard path at 390 px), the other seven 1. The score does not change the verdict;
finding 1 does.

Not tested: real Safari/iOS (button focus was simulated), a real touch device.

Reviewer: Changes d660d318075ba55bf69cabb49bceea69bed7a618
