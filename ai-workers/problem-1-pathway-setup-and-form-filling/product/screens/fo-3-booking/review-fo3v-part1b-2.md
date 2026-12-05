# FO-3v part 1b: review, round 2 (diff only; My account › Video, "My meeting link")

Branch `claude/elegant-shannon-gczu2w` · head `b1db963eed9e3d50c1d67837ccc4fab5dac0f94a` · round 1 reviewed `f49dab87857246466617d545e9e7a73dca7372e5` · diff read: `git diff f49dab878..b1db963ee` only (REVIEW.md §6.2, P-277). This is the last allowed round (P-916). R1.112 (video meeting links on bookings), QA-850. The reviewer did not build this item. Live AI off, US$0.

**Summary: 0 Important, 3 Nit, 0 Pre-existing.** Not a risky PR (REVIEW.md §5: no money, permission, schema, migration or CI change). This is a fix round for the breaker's findings; each fix below is judged root cause or symptom.

**Verdict: Approve.** Round 1's only Important (breaker F1, Major) is fixed at its root cause. No new Important.

## What I ran
- `bash product/tools/run-suites.sh --only "check_fo3v_video_browser.ts"`: **35/35, PASS**, exit 0, 14 s, on its own `screens_*` copy (never :4400). During the run the branch moved to `0d316389a6`, which adds only one records file (`product/qa/reviews/…pr-comments.md`, 8 lines). App and test code are the same as at `b1db963ee`.
- Breaker role on the new paths: isolated copy `fo3vrev2` on :4446, Playwright (Chromium) plus direct API calls on the Sample firm, Case Officer `user-O`. The copy was stopped afterwards and the probe script deleted. Results are under each item below.

## Round 1 findings, one by one
| Round 1 | Answer | Checked | Holds |
|---|---|---|---|
| Breaker **F1 Major** (Clear only emptied the field) + my Nit 1 | Clear calls `send("")`: re-read, ask, PUT at once (`video-page.tsx:70`, `:49`) | Clear → Yes: GET then PUT, server `<none>`, field empty, Clear gone, toast "Your meeting link was cleared.", focus on the field. V5 pass/fail in the test | **Fixed, root cause** (the button now does what its name says) |
| F5 (no confirmation) | `window.confirm(WORDS.confirmClear)` on both ways to clear (button, emptied or spaces-only field) | Clear → No: GET only, no PUT, server keeps the link. Spaces → Save → No: one dialog, saved link back in the field, focus on it. Uses the same `window.confirm` pattern as 15 other screens (e.g. `branding-page.tsx:207`) | Fixed |
| F2 (stale tab said "the link is the same") | GET before every save, compare with the answer (`:46-48`) | Test V2 (break F2) plus my probe: no more false "same". A GET that fails (503) shows "Not saved / Service down", keeps the draft, sends no PUT, focus on the field | Fixed, root cause (it compares with the server, not the cache). Side effect: Nit 2 |
| F3 (focus to `<body>`) | `refocus` ref + effect on `busy` (`:24-25`, `:43`) | Focus back on the field after save, Clear-Yes (the button unmounts), Clear-No, a failed GET, a server field error. Hooks sit above the early returns (rules of hooks kept) | Fixed |
| F6 (unsaved draft lost) | `beforeunload` while dirty | Test pass and fail lines. Clicks inside the app's menu still do not ask; that is the house pattern ("BrowserRouter has no blocker", `notifications-page.tsx:6`) | Fixed for unload, same as other screens |
| F4 (lookalike links get the https words) | Left: these are AG-4-58 rule 2's words, and the server refuses correctly | Not in the diff | Accepted reason (spec words) |
| F7 + my Nit 2 label | Header reworded; "V1 fail" became "V1" | `check_fo3v_video_browser.ts:4-5`, `:109` | Fixed |
| My Nit 2 (console errors) | Left: the frame logs unrelated network lines | Not in the diff | Accepted |
| My Nit 3 (comment) | `contract.ts:32-33` now says "a looser first check" | Diff | Fixed |
| Pre-existing 1 (no skip link) | Left for a later row | Not in the diff | Stays logged |

## Breaking the new paths: what held
- **Double action during the re-read:** with the GET slowed to 1.2 s, two Enters plus a forced click on Clear sent exactly 1 GET and 1 PUT, with no dialog. Clear is disabled while busy.
- **Emptied field with nothing saved:** no dialog. The info toast says "You have no meeting link saved." (`contract.ts:30`).
- **Stale tab, Clear, server already empty:** no dialog, no PUT. The cache is refreshed, so Clear disappears and the page shows "Your join link will follow.".
- **Errors:** the only console error was the 503 I forced. No page error.

## Findings (all in the diff)
**Nit 1** · `video-page.tsx:49` (and `:48` on the Clear path): when you answer No to Clear's question, or press Clear on a stale tab, the typed draft is thrown away. Probe: type `https://zoom.us/j/222` over the saved `…/111`, press Clear the link, answer No. The field goes back to `…/111` and the typed link is gone. The same happens on a stale tab where the server has no link: the typed link is erased and the toast says "You have no meeting link saved." Bug class: **cancel discards user input**. Fix: on the Clear paths (`link === ""` from the button), leave `draft` alone when the answer is No or there is nothing to clear. Only `setDraft(null)` when the field itself was emptied.

**Nit 2** · `video-page.tsx:46-50`: a Save on a stale tab where nobody touched the field now overwrites the newer link. Probe: tab 1 shows `…/111`; another tab saves `…/222`; tab 1 presses Save without typing. Tab 1 sends GET then PUT, the server goes back to `…/111`, and the toast says "Your meeting link was saved.". The breaker's F2 allowed "or sends the PUT", and it is the person's own record (last write wins, round 1 D13). So this is not a defect against the brief. But the page already knows the server differs, and the field was never edited. Bug class: **lost update from stale cache**. Fix: when `draft === null`, take the fresh record into the field and say so (e.g. "Your link was changed elsewhere; it now shows the saved one"), and PUT only a value the person typed. The test line at `check_fo3v_video_browser.ts:183` would change with it.

**Nit 3** · `check_fo3v_video_browser.ts:205`: the V5 fail line ("answering No keeps the link") waits a fixed 800 ms after the click. The dialog only comes after the GET. If the GET is slower than 800 ms, the line passes without the No ever being given. The question is then answered Yes by the next step, and V5 pass still goes green. Bug class: **test can pass vacuously (fixed sleep)**. Fix: wait for the `dialog` event (e.g. `const d = pk.waitForEvent("dialog")` before the click, then `await d`), and only then check the PUT count.

## Journey score (reviewer role, `journey-test` skill)
I walked the changed paths again (Clear Yes/No, emptied field, stale tabs, failed re-read, double action, focus) on :4446, in addition to round 1's full walk (`journey-test-reviewer-fo3v-part1b-2026-12-05.md`, 9.5/10). **9/10, pass.** Clearing is now honest, asks first and lands focus correctly. Half a point comes off for the lost typed draft on Clear → No (Nit 1). No new journey report was written: the prompt limits writing to this file, and round 1's report covers the full walk.

## Questions (left out, named for the Lead, P-582)
- In-app navigation with an unsaved link (menu click) does not ask on any screen (no router blocker). It is a platform-wide gap, not this PR's. It is named here so the Lead can decide whether it needs a row.

## Could not check
A real screen reader announcing the native confirm dialog; Safari/Firefox dialog behaviour; an intended user's unaided walk (D17, D20 stay with the founder).

Reviewer: Approve b1db963eed9e3d50c1d67837ccc4fab5dac0f94a
