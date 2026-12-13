# Break report: MINOR-BATCH-S4 (QA-423 draft bar words, QA-424 saved line named and shown, QA-425 type choices say where used)

Branch `claude/peaceful-franklin-7cghov` at `12d21bdda5be2b826533ddc5d1f0ec6b38faaa4f`. Isolated copy :4440 (`xr_studio_screens_s4`, configured checkpoint), never :4400. Chromium (Playwright) at 1440 px and 375 px, people set with `xr-actor`. Scripts: `/tmp/claude-0/s/438220486651/scratchpad/brk/{a,b,c,d}.cjs`. US$0.

Scope: what the PR changes (the dialog's toast words, the Documents tab's jump to the person after Save or Edit, the "· used in N combinations" option words, the library-only draft-bar sentence). Behaviour that is the same on main is listed apart and is not counted against this PR.

Caution: another session was writing to the same copy while I ran (the audit shows `marriage_certificate_copy:spouse_or_partner:mxm8lv4t` and a `fee_payment_receipt:each_applicant` retire at times I made no such change). So the chip counts in my runs carry noise. Each finding below is backed by the code line named as well as the run.

## Findings

| # | Attempt | Expected | Actual | Severity | Where |
|---|---|---|---|---|---|
| m1 | Visitor visa › Documents › a line's details › Edit, then the dialog's **Remove** (`Adoption or guardianship papers`) | Words that say it was removed (as the drawer's own Remove does: `"…" removed from the checklist`, with Undo) | Toast: `"Adoption or guardianship papers" saved in the draft for each applicant`. The line is gone. Before this change it said the vaguer "Document requirement saved to the draft". Now it names the line and says it was saved, which is untrue (EXPERIENCE: true words). | Minor | `web/src/pages/configuration.tsx:102` (the success words use `savedLineWords(isNew=false, …)` for `{ retire: true }` too); `:105` Remove button |
| m2 | With Find = "qqq", add `Fee payment receipt` for **The sponsor** on Visitor visa (no sponsor list there) | Either the line in sight, or words that say no person's list shows it | Toast: `"Fee payment receipt" added to the draft for the sponsor`. The list stays on the person shown before, **Find "qqq" stays**, and no chip holds the line. The same happens on an empty combination (High-wage position, sponsor line): the toast says "added", but the tab still reads "No documents yet". QA-424's "the new line is not in sight" stays true for this path. | Minor | `web/src/pages/workspace/documents.tsx:73` (returns before `setWhen("all"); setFind("")`) |
| m3 | Add a line by typing an **existing** library name in "New document type name" (`  PASSPORT information page   COPY `, for the principal applicant, from the Child list) | The toast names the line, as QA-424 promises | The server reuses the library type and adds the line. The list does move to Principal applicant, but the toast is the old generic "Document requirement added to the draft": the name is looked up only from `f.documentTypeKey`, which is empty here. | Minor | `web/src/pages/configuration.tsx:102`; `web/src/lib/document-lines.ts:9` |
| m4 | 375 px: Add a document, then pick "Proof of fee payment (processing fee and other applicable fees receipt)" | The "used in N" hint can be read after choosing | The closed select is 140 px wide and reads "Proof of fee pay…". The count shows only inside the open option list, so near-twins are told apart only while the list is open. No horizontal scroll (document width 375). | Minor | screenshot `/tmp/claude-0/s/438220486651/scratchpad/brk/s375b.png` |

No Blocker. No Major.

## Same on main, not caused by this PR (for the record, not counted)
* Focus after the dialog closes goes to `<body>`, after Save **and** after Esc or Cancel, both for "Add a document" and for the drawer's Edit. A keyboard user loses their place. The trigger is not given focus again.
* The same type for the same person can be added again with no warning. The server appends a suffix, so three `marriage_certificate_copy:spouse_or_partner*` lines exist on Visitor visa. The new "used in 1 combination" does not say that the 1 is this combination.
* Remove from the dialog has no Undo. The drawer's Remove has one.

## What held
* **Each applicant** saved from Principal applicant with Find "zzz" and "Only if" on: the list stays on Principal applicant, Find and When are cleared, and the toast reads `"Adoption or guardianship papers" added to the draft for each applicant`.
* **The application (once)**: the list moves to the "The application" chip (`?role=case`), and the toast reads "… for the application (once)".
* **The representative**: the list moves to Representative, and the toast reads "… for the representative".
* **Edit, Whose changed** (Passport information page copy, each applicant → spouse or partner, from Principal): the list moves to Spouse or partner, and the toast reads `"Passport information page copy" saved in the draft for the spouse or partner`. The lineage stays the same; the server keeps the key.
* **Stale revision** (Edit open, the same line changed by API with the current revision, then Save in the UI): refused with "Changed by Configuration author at … while you were editing. Your change was not saved". The dialog stays open, with no jump and no false "saved" toast.
* **New type name waits** (from Child, with Find "xyz"): the dialog stays open, the toast is the waiting message, the list stays on Child, and Find stays as typed.
* Toast container is `aria-live="polite"` (`web/src/components/frame.tsx:177`), so the new words are announced.
* Content reviewer: no "Add a document" button, and `POST /combinations/:id/requirements` returns 403 "does not hold the author duty".
* Option words: every library type in Document type and in Add an alternative reads "· used in N combination(s)" or "· not used yet". The counts are the server's `usedBy.combinations`, and `doc-types` is invalidated after a save. A retired type still shows when it is the line's own type (filter unchanged).
* Draft bar (QA-423): the sentence is used only when no combination has changes. The library count is APPROVED-only on `/draft?summary=1` (`api/src/programs.ts:474`), so "approved" is true. "Review and release" is the page's name (`web/src/App.tsx:116`). With one change it reads "1 approved library change waits …". A 0 count cannot reach the bar (`x.changes` is 0 and the bar hides).
* No page errors in any run. 375 px: no horizontal scroll in the dialog.

## Not tried
* 200 % zoom and 1024 px: not run. The change adds only option text, and m4 covers the narrow case.
* Screen reader by ear: only the live region was checked.
* Two browser tabs: the stale case was made with one tab and one API call.

Breaker: Approve 12d21bdda5be2b826533ddc5d1f0ec6b38faaa4f
