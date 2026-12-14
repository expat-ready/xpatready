# Break report: `claude/screens-narrow-widths-s7` (MINOR-BATCH-S7, narrow widths)

Head 1c201a4ebdd7b4156bc81ec688e55fb82a359fd5, base origin/main 3bc0a01d7. Breaker on its own isolated copy (`tools/isolated.sh bk7 4477`, AI_LIVE=off, PLATFORM_IDENTITY=local; stopped after, never :4400). Fixtures were built as the three money suites build theirs (prepared deposit requests from signed retainers; invoices and payments through the API; monthly checks through `POST …/money/monthly-check`). The probe scripts and screenshots stay outside the worktree (session scratchpad). US$0, no model call.
Scope: only the four changes the PR lists (Send statement's table, a client's Trust requests, Monthly check's Saved checks, Preview › Forms and coverage). Sample data only.

## Findings

### 1. Major: crossing 768 px loses an open Edit amount or Don't send dialog, what was typed, a refusal, and focus (QA-846, `trust/party.tsx:111` and `:117`)
`useWide()` puts the one `PreparedActions` in a different parent on each side of 48rem, so React unmounts it and mounts a new copy. All its state (`editing`, `amount`, `stopping`, `reason`, `refused`, `busy`, the `sending` ref) lives inside it (`requests/prepared-actions.tsx:25-30`). On main there was one fixed place, so none of this happened. The PR says "an open dialog or a refusal is never split between two". That is true, but they are now thrown away.
Steps (Owner, Prepared request, trust details empty):
* a. 400 px, Edit amount…, type 1500.00, resize to 1024. Expected: the dialog stays open with 1500.00 and focus in the field. Actual: no dialog, the field is gone, focus on BODY, nothing saved (`dialogs 1→0, focus INPUT→BODY`).
* b. 1024 px, Don't send…, type a reason, resize to 700. Actual: the dialog and the reason are gone, focus on BODY.
* c. 700 px, Send, and the refusal "Add your trust payment details…" is shown with focus on it. Resize to 1024. Actual: the refusal is gone (`refused 1→0`) and focus is on BODY. The user is no longer told why nothing was sent.
* d. Send held in flight for 2.5 s (route delayed), resize 1024→400 during it. Actual: the new copy's Send is enabled again (`busy` and the `once` guard went with the old copy). A second click sent a second `POST …/send` (`posts: 2`). The server held: one DR- number, one Sent answer, so this part alone would be Minor.
Real triggers: browser zoom (Ctrl + at 1440 crosses 768 at 200 %), rotating a tablet (768/1024), snapping a window. All of them are in the PR's own 200 % zoom and 1024 px targets. Fix direction (not done here): keep one mounted `PreparedActions` per row and move only its box with CSS, or lift the dialog and refusal state above the switch.

### 2. Major: a long unbroken payment reference pushes Balance (and Amount) out of view on every line, at 400 and at 1024 px (QA-813, `statements/send-statement.tsx:58`)
`[overflow-wrap:break-word]` does not lower a table cell's min-content width the way `anywhere` did. One long token therefore widens the Entry column for the whole table.
Steps: Client with a CAD invoice and payments whose `reference` is `ÜBERWEISUNGSREFERENZNUMMER-2026-12-0000…` (67 chars; the API takes it, 201), plus a 200-char one. Open Send statement.
* Expected: each line's Balance is inside the table's box (the PR's QA-813 line).
* Actual at 375, 400, 639, 640 and 1024 px: 45 of 45 lines have Balance outside the box. Entry is 1934 px wide with the 200-char reference, and 324 px wide with only the 67-char one, still outside at 400 and 1024.
* The same page with `anywhere` put back on that cell (style injected): 0 of 45 outside at 400 and at 1024.
* This is a regression at 1024 px against main. The suite's QA-813 line passes only because its references are short (`S5-<run>-c`). Unbroken references are ordinary (bank, Interac and wire references).
* Fix direction (not done): `break-word` plus a width cap on the reference, or `anywhere` on the reference span only.

### 3. Minor: Trust requests from 768 px to about 900 px still put Send / Edit amount… / Don't send… past the table's edge (`trust/party.tsx:102`, `:117`)
At md the side menu appears. The table is 645 px wide in a 510 px box at 768 px, and Send's right edge is at 814 against the box's 744. This is QA-846's symptom in the band just above the new breakpoint. It covers 150 % zoom on a 1280 px laptop (853 CSS px) and 200 % zoom on 1536–1800 px windows. It is unchanged from main (not a regression), but the fix stops short of it. The actions can be reached by scrolling inside the table or by Tab.

### 4. Minor: Monthly check › Saved checks: an unbroken note or saver name pushes the red Difference off at phone width (QA-872, `monthly-check/page.tsx:143-145`)
* Note `INTERAC-E-TRANSFER-REFERENCE-CA1MRsNbF8XhQ2zP` at 375 px: table 361 px in a 341 px box, and Difference is outside.
* A 500-character note with no spaces: the first cell is 248 px and Difference is outside at 375 and 400 px.
* A saver display name with a 70-character word: the first cell is 440 px and Difference is outside at 375, 400 and 767 px. The `Saved by` span has no wrap rule and no width cap.
* On main the first cell held only the date, so Difference stayed in view. The PR's promise "a red difference always comes with its reason" is kept, but the difference itself goes out of view.
* With ordinary notes and names it holds: Difference is in view at 375, 400 and 767 px.

### 5. Minor: two date styles in one Saved checks cell (QA-872, `monthly-check/page.tsx:145`)
The row reads "31 Oct 2026 | … | Saved by Elena Marchetti, Dec 14, 2026". `day()` and `toLocaleDateString("en-CA")` are used side by side. This is the date clash the PR itself raises as Question 2 for the trust ledger, now added in a new place.

## What held
* No two sets of actions and no zero sets at any width: 375, 400, 720, 767, 768 and 1024 px all show 1 set. CSS `md:` and `matchMedia("(min-width: 48rem)")` agree at 767/768/769, once the staff keys have loaded.
* A Case Officer (no `agent/payment:record`) at 400 px: no actions and no Actions header. A Cancelled request at 400 px: no narrow actions. A Sent request: none either (checked in the suite run).
* Keyboard order at 375/400 px: request link → Send → Edit amount… → Don't send…. Edit amount… opens with focus in the field. The buttons' accessible names carry the client's name (`Send …'s deposit request (CAD 1,130.00)`).
* axe-core (WCAG 2.2 A/AA) finds no serious or critical issue on Trust requests at 375/400/720/767/768/1024 px, the Edit dialog at 375/400 px, Send statement at 375/400/639/640/1024 px, Saved checks at 375/400/767/768/1023/1024 px, or Preview › Forms and coverage at 375/400/720/1024/1440 px.
* There is no page-level sideways scroll on any of the three money screens at any width tried, including a 100-character unbroken client name and a long purpose (the Edit dialog stays inside 375 px).
* Statement: the Date header and cell hide together below 640 px, and the date under the entry shows only below 640 px. CJK and German references wrap. 45 lines render without error. The scroll region is focusable (`tabindex=0`).
* Monthly check at 768–1023 px: Note sits in its column and Saved by stays under the date. At 1024 px there is no duplicate. The fail side holds: the note shows once at 1440 px. Arabic note text renders.
* Preview › Forms and coverage (vv.single, 7 forms): the name button is at least 269 px wide at 400 px and 435 px at 1024 px. Names take at most 3 lines (63 px). No part of a row leaves its card. Enter on the name opens it (`aria-expanded=true`). At 1440 px it is still one row.
* The PR's own suites passed on this copy: `check_fo7s3r_trust_request_list_browser.ts` 21/21.
* No script error on any page I probed.

Noted but outside this diff, so not findings: Preview at 375 px scrolls sideways by 17 px because of the combination page's tab row (`button.border-b-2`, right edge 392). That is QA-1115's area and is the same with no Forms tab open. At 768 px a 500-character note makes its own Note column rows up to 1277 px tall; that column is unchanged by this PR.
Also seen: while this run was going, someone else left uncommitted edits in the worktree (`tests/check_fo7s3r_trust_request_list_browser.ts`, `tests/check_s7_preview_forms_row_browser.cjs`, and an untracked `…s7.review.md`). They are not the breaker's, and the breaker did not touch them.

Breaker: Changes 1c201a4ebdd7b4156bc81ec688e55fb82a359fd5
