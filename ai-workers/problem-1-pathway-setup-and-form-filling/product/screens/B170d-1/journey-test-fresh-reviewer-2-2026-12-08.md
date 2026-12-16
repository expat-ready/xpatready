# Journey test: B170d-1 "View form", fresh reviewer 2, 8 Dec

* **Head:** `85b8ae775e2af50cfbf278393b7c4c43783ce19a`.
* **Copy:** :4519 (`xr_studio_scr_b170d1`), as the case officer (`user-O`), with live AI off (US$0) and no priced button pressed.
* **How:** Playwright, headless, as a person would: click, Tab and Enter. Widths 1440, 1024, and 512 px at scale 2 (about 1024 px at 200 % zoom).
* **Screenshots:** `/tmp/claude-0/s/504950123331/scratchpad/walk2/`.

## Journeys
1. **Main path.** The case officer wants to "check the filled visitor-visa form without opening Acrobat".
   * Steps: Case › Forms › IMM 5257 copy line › View form › Next to page 5 › Previous › Close.
   * Expected: the pages shown read-only, the case's facts on them, and the focus kept.
   * Result: held.
     * Page 1 appeared in 1.9 to 2.4 s, with a skeleton and "Drawing page 1…" while it loaded.
     * The family name and date of birth are on page 1 and the passport number on a later page.
     * Close gave the focus back to View form.
2. **Error path.** The officer opens View form on IMM 5476, which the engine refuses.
   * Expected: the reason shown, never a blank panel.
   * Result: held. "This form cannot be shown here", a plain sentence telling the officer to download the copy, then the engine's own words. Download is still on the line.
3. **Alternate: a form the engine draws only in part (IMM 5645).**
   * Expected: refused as a whole, never shown with parts missing.
   * Result: held. The reason names `layout="lr-tb"`.
4. **Recovery: busy, time limit, and Try again** (the check's run).
   * Result: held. The page on screen and the bar stay. Try again draws the page and keeps the focus on the drawn page.
5. **Recovery: Close while a page draws, a double click, a reload while a page draws.**
   * Result: held. The engine process stops (1 process before, 0 after). The panel toggles. No error.
6. **Wrong role by URL.**
   * Result: held. The view route answers exactly as Download: client 403, other firm 404, author 404, no person 401.
7. **Bad input by URL.**
   * Inputs: `page=0`, `01`, `1000`, the page given twice, an extra field, a bad id.
   * Result: held. Each is a 400 in words; the bad id is a 404.
8. **Hand-over to the next step.**
   * Result: held. The panel tells the officer to download the copy to file it or validate it in Adobe, and Download stays beside View form.
9. **Switch off.** Not walked; I may not restart the copy. The recorded mutation and the unchanged off path are in `fresh-review-2.md`.

## Data underneath
* `audit_event`: 3923 rows before my walk and 3923 after, so viewing writes nothing.
* The check asserts that the copy's SHA-256 is unchanged.
* No temporary `xr-view-` folder is left behind, and no engine process is left running.

## Automated replay
`tests/check_b170d1_view_form_browser.ts` gave **60 passed, 0 failed**. It covers:
* axe (WCAG 2.2 A/AA) at 1024 and 1440 px, on the panel with a page and on a refused form;
* no sideways scroll;
* the keyboard-only main path;
* no page error.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | IMM 5257 pages 1 to 5 shown and read (`viewport-1440.png`) |
| Next step obvious | 1 | View form sits beside Download, and the refusal points to Download |
| Plain words | ½ | The plain sentence comes first. A case officer still sees the engine's terms (`layout="lr-tb"`, `…postalcode.#format.#picture`); the brief asks for them, and they are labelled |
| Feedback and state | 1 | Skeleton, "Drawing page N…", "Page N of 5", and end buttons that say so |
| Correct data | 1 | The case's facts are on the pages; nothing is written |
| Error recovery | 1 | Try again; the page is kept when the server is busy; a time limit is not cached |
| Accessibility and screen sizes | 1 | axe clean, keyboard-complete, headings in order, no page-level sideways scroll at 200 % (Nit 1: names) |
| Speed | 1 | 1.9 to 2.4 s a page, within B170d's 3 s aim |
| Visual quality | ½ | Fallback fonts (the engine's own fonts are rejected, pre-existing), and the form's washed-out Validate and Clear Form buttons look odd |
| Trust and sources | 1 | "as our form engine draws it from this copy · Adobe draws the barcodes" |

**9/10, no 0: pass.** Fixes that would raise it:
* **Visual quality:** the engine's font output (B170d's Acrobat side-by-side).
* **Plain words:** a short plain gloss before the engine's own words, for example "a postal-code format the engine does not read yet".

## Could not test
* A real screen reader, Firefox and Safari.
* An intended user's own walk: D17 and D20 stay with the founder.
* The switch-off mutation, live.
