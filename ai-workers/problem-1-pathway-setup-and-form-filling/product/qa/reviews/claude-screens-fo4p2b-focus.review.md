# Review: claude/screens-fo4p2b-focus (retry fix, check_fo4p2b PA6)

Head reviewed: `8491502b3a468f4fdd4e96b827fa1071c4ccc72c` (branch head), against `origin/main` (`git diff origin/main...8491502b3a`, 2 files, +8 −1). Round 1. Reviewer did not build the screen.
Scope (tech lead's order): the cause and the fix of the nightly PA6 failure, not the whole screen. The screen-review D1–D20 scores and the BIC table (EXPERIENCE.md §6 scorecard) are out of scope for this small fix PR. Nothing in the diff touches money, permissions, schema, CI or merge rules, so this is not a risky PR (REVIEW.md §5).

**Summary: 0 Important, 1 Nit, 1 Pre-existing.** Fixes the root cause, not only the symptom.

## How I checked (own copy fo4rev on :4845, AI off, US$0; detached worktree at the head; both removed after)
| Run | Result |
|---|---|
| The check as committed (the fix plus the 30 ms frame guard), 3 runs | 30/30, 30/30, 30/30 |
| Old onSuccess put back by rewriting the served bundle (`_.current?.focus(),await x()` → `await x(),requestAnimationFrame(()=>_.current?.focus())`), with the guard, 3 runs | 29/30 each time; the only failure is "PA6 pass: after a save, focus is back in the note box …" |
| Old onSuccess, **without** the guard, 3 runs | 1 of 3 failed PA6 on this machine. So the race happens on main as it stands, even locally, which supports "the race predates the 6 Dec merges" |
| Probe: POST /notes and GET /timeline each held back 800 ms; the person types " and more" while the note saves; then opens Log a call during a second save | "Note added." shows at 847 ms with focus already in the box; the box keeps "first words and more" (break m7 holds); the line shows at 2156 ms with focus still in the box; when the Log a call dialog is open, focus stays inside the dialog (SELECT) and is not taken back to the note box |

## The cause
Correct. Before the fix, `onSuccess` in `prospect-activity.tsx:64` waited for `refresh()` and then for one more frame before it focused the box. The check (`check_fo4p2b…:120-121`) reads focus as soon as the new line shows. The line is drawn when the timeline refetch's data reaches React, and that happens before the frame callback runs. That leaves a gap between "the line shows" and "focus moves", and its length depends on frame timing. CI's slower frames made the gap visible on 7 Dec. My run with no guard failed 1 time in 3 locally, so the "which merge" question does not matter: the bug was in the ordering, not in any one merge. Bug class: **focus/render ordering race**.

## The fix (prospect-activity.tsx:64): correct
* **Is synchronous focus safe?** Yes. The textarea (`:81`) is drawn whenever the person may add a note (`can(me, KEY.edit)`) and is never disabled. The parent unmounts the section only while `one.isPending` (`prospect-page.tsx:95`), which is the first load only, so `refresh()` never remounts the box. Focus now comes before the visible signal: the line can only show after `refresh()` starts, and the box is already focused by then. The order is fixed by the code, so timing no longer decides the result.
* **Focus before the text is cleared:** the `setText` updater runs at commit. If the sent words are still the box's whole text it sets the box to `""`, and the caret ends at 0 in a focused, empty box. If the person typed more, the value does not change and nothing is cleared (break m7; probe above).
* **The "Note added." polite line:** set in the same tick. Focus now arrives before the live region changes, so a screen reader reads the field first and the polite line after it. Before, a late focus could cut the polite line off. That is an improvement, though I could not confirm it with a real screen reader.
* **Side effects:** during the refetch the button still reads "Adding…" and is disabled (`busy` → `disabled`, `controls.tsx:37`), so a second Add is visibly busy and not silently dropped. Focus also moves earlier than before, which is less time for the person to have moved elsewhere. An open dialog keeps focus (probe).
* **Test that fails without the change:** yes, the guarded check failed 3 times out of 3 with the old code and passed 3 times out of 3 with the fix (the builder reports 10/10).

## The guard (check_fo4p2b…:66-69)
It is faithful: it adds 30 ms to every frame on the app side only. It is installed with `addInitScript` in the main world, and Playwright's own `waitFor` polling runs in its utility world, so the check's waits do not slow down. With it, the old code fails every time. It does no harm to the other 29 cases: 30/30 three times, including the Move line (`prospect-page.tsx:38`'s frame loop) and the Log a call panel's focus return.

## Findings
1. **Nit (test double not faithful: cancel).** `check_fo4p2b_prospect_activity_browser.ts:69`: `cancelAnimationFrame` gets the *timeout* id. Two problems follow. (a) `caf(id)` can cancel an unrelated real frame that happens to have the same number. (b) Once the 30 ms timer has fired, cancelling does not stop the inner real frame, so a cancelled callback still runs. Radix uses `cancelAnimationFrame` in cleanups (e.g. `@radix-ui/rect`, `react-tabs`). It causes no failure today (9 clean runs). Fix: keep a map from the wrapper id to the inner frame id, `const ids = new Map<number, number>(); requestAnimationFrame = (cb) => { const t = setTimeout(() => ids.set(t, raf((x) => { ids.delete(t); cb(x); })), 30); return t; }; cancelAnimationFrame = (t) => { clearTimeout(t); const r = ids.get(t); if (r !== undefined) { caf(r); ids.delete(t); } };`.
2. **Pre-existing (untested focus move).** `prospect-activity.tsx:100`: "Show all N lines" moves focus to the first hidden line in a frame. It is ordered correctly, because the commit from the click comes before that frame, so it is not the same race. But no case in this check clicks it (the test prospect has fewer than 10 lines), so a broken focus move there would pass. The same applies to focus going back to "Log a call" after a call is **logged**: only the Escape path is checked (`:131-132`, which waits up to 5 s, so it is not racy). Fix in a later row: add a prospect with 11 or more lines, click "Show all", and wait for focus on the 11th line. After a logged call, wait for focus on Log a call.

## Questions (left-out work, REVIEW.md §1)
* The PR does not name which change made CI's frames late on 7 Dec. That is acceptable because the race shows locally without the guard. The tech lead may still want a row for the Show all and logged-call focus checks in finding 2.

## Journey score (reviewer's, journey-test skill; limited to the "add a note" journey this fix touches)
Persona: the firm's representative (Owner role, sample firm). Goal: "jot a note on this prospect and keep typing". The journey was walked in headless Chromium with scripted probes, not in a visible browser.
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | PA1 pass: the note shows first and is stored once in fo_note |
| Next step obvious | 1 | Focus is back in the box, ready for the next note |
| Plain words | 1 | "Note added.", "Write the note first.", "Adding…" |
| Feedback and state | 1 | Polite line plus a busy button during the save and the refetch (probe) |
| Correct data | 1 | fo_note count 1, by the Owner (PA1) |
| Error recovery | 1 | Empty or 5,001-character notes are refused on the box; words typed during the save are kept (m7 probe) |
| Accessibility and screen sizes | ½ | axe WCAG 2.2 AA is clean at 1440 and no sideways scroll at 375; not walked at 1024 or 200 % zoom, no real screen reader |
| Speed | ½ | Not measured against STANDARDS.md §9 budgets (my probe delayed the requests on purpose) |
| Visual quality | ½ | No screenshot taken for this fix |
| Trust and sources | 1 | No AI on this screen; who and when are on every line |
**8.5 / 10, pass (no 0).** Would raise it: a 1024 px / 200 % walk with screenshots, and timings against §9.
Could not check: a real screen reader's order of focus and the polite line; an intended user's unaided walk (D17/D20 stay with the founder); `graph.mjs` was not run (this PR adds no element, page or route).

Reviewer: Approve 8491502b3a468f4fdd4e96b827fa1071c4ccc72c
Verdict: Approve 8491502b3a468f4fdd4e96b827fa1071c4ccc72c
