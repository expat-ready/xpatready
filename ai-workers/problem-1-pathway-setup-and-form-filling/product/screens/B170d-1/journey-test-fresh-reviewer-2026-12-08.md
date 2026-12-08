# B170d-1 "View form": journey test, fresh reviewer, 8 Dec

* **Head:** `d6a1af38828db6cb315642e92e08bc9092dda8f2`.
* **Copy used:** the isolated copy :4471 (switch on, engine built, configured checkpoint).
* **Persona:** the case officer (`user-O`).
* **Case:** my own, `38575bd0…`: a single adult's Visitor visa, facts filled by the pack's helper, family name set to "NÚÑEZ-ØBERG", with IMM 5257 and IMM 5476 copies.
* **Cost:** US$0. Live AI off, no priced button.

## Journeys
1. **Main.** "I want to read the visa form I just made without opening Acrobat." Forms › IMM 5257 copy line: Tab from Download to "View form", Enter. Expected: the panel opens with "Page 1 of 5", the focus on its heading, and the form drawn read-only. **Held** at 1440, 1024 and 512 px with scale 2. Page 1 showed in 2.37, 1.87 and 1.85 s, with a skeleton and "Drawing page 1…" meanwhile.
2. **Alternate, paging.** Next and Previous by keyboard. **Held** in the builder's check (run by me, 55/0): the focus stays on the button, the name says "this is the last page" at the end, and each page opens at its top.
3. **Empty or blank value.** My family name needs a fix, so the copy leaves it blank. The drawn page shows the box blank. The copy's own XFA data has `<FamilyName />` (pypdf), so the view matches the copy and is right.
4. **Error, refused form.** IMM 5476 › View form. Expected: says why, never blank. **Held.** It shows "This form cannot be shown here", then "Our form engine cannot open this form yet … Download the copy to read it in Adobe", then the engine's words (the postal-code picture pattern). There is no frame, and Download stays on the line (`refused-1024.png`).
5. **Error, busy.** All slots and the waiting line taken, then Next. **Held** (check): the page and bar stay, "Page 2 could not be drawn" shows with "Try again", and "Try again" by keyboard draws the page.
6. **Wrong role by URL.** The view route as the client `user-P` gives 403. As another firm `user-S` it gives 404. As the representative it gives 200. This is the same as Download.
7. **Recovery.** Next, then Close mid-draw (the request is cancelled). The focus goes back to "View form", and reopening shows "Page 1 of 5". **Held** at all three widths.
8. **Across the boundary.** From the panel, Download is still on the line, and the read-only note says to download the copy to file or validate it. **Held.**
9. **Engine not built** (the demo or image without `packages/xfa-engine/dist`). I called the adapter directly. Every form would say "the form engine is not built on this server (packages/xfa-engine: npm ci …): <path> is missing". **Not held**: fresh review finding 1.

## Automated replay
* `tests/check_b170d1_view_form_browser.ts 4471 xr_studio_screens_view` (`B170D1_KEEP_DATA=1`): **55 passed, 0 failed, exit 0**. It covers:
  * axe WCAG 2.2 A/AA clean on the panel and on a refused form, at 1024 and 1440 px;
  * no sideways scroll;
  * keyboard-only paging and scrolling;
  * the frame sandboxed with no script;
  * the file unchanged;
  * no page error.
* My own Playwright walk:
  * no page error or console error from our UI;
  * no sideways scroll at 1440, 1024, or 512 px with scale 2.
* Not run: with `JOURNEY_STRICT=1` (LR-125, the strict journey run that fails on any console error or slow paint) or a second time (the copy is shared with the breaker). In the frame, Chrome logs font decode warnings ("OTS parsing error"), which may trip strict mode: fresh review finding 3, Pre-existing.

## Data underneath
* Read-only: the check asserts the copy's SHA is the same before and after. The route writes nothing (`api/src/form-view.ts`).
* Access is the same as Download (journey 6).
* The family name, date of birth and passport number drawn are the case's facts (check). My blank family name matches the copy's data.

## Break it (15 min)
* Non-English family name: it stays blank on the copy and on the drawn page, consistently. This is the fill's own rule, not this screen's.
* Close mid-draw, then reopen: fine.
* Page 0, "two" or a repeated page in the URL gives 400 in words. Page 9 says the copy has 5 pages. A missing copy gives 404 (check).
* A burst of 12 requests: 8 drawn and 4 refused as busy, in words (check).
* A passing engine failure on page 1 (time-out, no process) is cached as "cannot open this form yet", with no "Try again": Minor (fresh review Nit 2).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1, 2 and 4 on :4471 |
| Next step obvious | 1 | "View form" beside Download; the refusal points to Download |
| Plain words | ½ | Plain first sentence. The engine's line shows the form's box path (`IMM_5476.Page1…#picture`), and a missing engine shows npm commands (finding 1) |
| Feedback and state | 1 | Skeleton, "Drawing page N…", "Page N of M", busy with retry |
| Correct data | 1 | Facts drawn as on the copy; SHA unchanged |
| Error recovery | 1 | Try again on busy and failed pages; Close and reopen. Nit 2 is minor |
| Accessibility and screen sizes | 1 | axe clean at 1024 and 1440; keyboard-complete; 512 px with scale 2 |
| Speed | 1 | 1.85 to 2.44 s with a skeleton, within B170d's 3-s aim |
| Visual quality | ½ | Team look. The form itself is drawn in fallback fonts (Pre-existing finding 3) |
| Trust and sources | 1 | "Read-only: the form as our form engine draws it from this copy … Adobe draws the barcodes" |

**8.5 / 10, no 0: pass.** To raise it, most valuable first:
1. Hide "View form" where the engine is not built (finding 1).
2. Fix the engine's font output (a later row, B170d).

## Could not test
A real screen reader, Firefox or Safari, the Mac demo's own engine build, and an intended user's unaided walk (D17 and D20 stay with the founder).
