# Journey test (reviewer): MINOR-BATCH-S4 at 12d21bdda5be2b826533ddc5d1f0ec6b38faaa4f, 13 Dec 2026

Copy: http://localhost:4440, database `xr_studio_screens_s4`, configured checkpoint. Person: Configuration author
(`xr-actor` = user-A). Headless Chromium through Playwright (no visible pane in this session). Screenshots on the
reviewer's copy only (scratchpad, git-ignored).

## Journeys
1. **Main.** Author, "add the spouse's marriage certificate and see it". Visitor visa › Documents on Principal applicant ›
   Add a document › "Marriage certificate copy · used in 1 combination" › Whose document: Spouse or partner › Save to
   draft. Result: toast `"Marriage certificate copy" added to the draft for the spouse or partner`; list moves to
   Spouse or partner, line in sight. Held (builder's check 7/7, and again keyboard-only).
2. **Alternate, a filter on.** Find = "passport", add "Fee payment receipt" for the spouse. Find cleared, list on
   `?role=spouse_or_partner`, named toast. Held.
3. **Edit from the drawer.** Open a line on the spouse's list › Edit › Whose document: Principal applicant › Save. List
   moves to `?role=principal`; toast `"Fee payment receipt" saved in the draft for the principal applicant`. Held.
4. **Remove from the Edit dialog.** Same line › Edit › Remove. Database: newest version `RETIRED`; the line leaves the
   list (Principal 8 → 7). Toast: `"Fee payment receipt" saved in the draft for the principal applicant`. **Wrong
   words** (review I1).
5. **Near-twins.** Document type list: "Marriage certificate copy · used in 1 combination" / "Marriage certificate or
   licence (photocopy) · used in 1 combination"; "Fee payment receipt · used in 3 combinations" / "Proof of fee payment
   (…) · used in 1 combination". The alternatives list reads the same. Held; at 1 vs 1 the count does not separate the
   marriage twins, which is why the merge stays a forms row (review Question 1).
6. **Draft bar, library only (QA-423).** Not reachable on this copy (2 combinations have changes); proven by the pure
   check and the one call site, `web/src/App.tsx:202`.
7. **Screen sizes and keyboard.** Dialog at 1024 and 400 px: no sideways scroll; native selects show full option text
   when open. Keyboard: Enter on Add a document, type-to-choose in both selects, Enter on Save to draft. After the save
   focus lands on `<body>` (pre-existing, review P1).

## Data underneath
One `DRAFT` row per add with the chosen `applies_to_roles`; Edit wrote a new version of the same lineage; Remove wrote
`RETIRED`. Nothing else changed.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1-3 end with the line saved and on screen |
| Next step obvious | 1 | the list moves to the line's person; filters cleared |
| Plain words | ½ | journey 4: a removal reads "saved in the draft for …" |
| Feedback and state | ½ | the same toast misstates a removal; adds and edits are right |
| Correct data | 1 | database rows exactly as entered |
| Error recovery | ½ | no new error path in this diff; not exercised beyond the save paths |
| Accessibility and screen sizes | ½ | axe 0 violations on dialog and page, 400/1024 fit; focus lost after save (pre-existing) |
| Speed | ½ | saves felt under 2 s; no LCP/CLS measured (`JOURNEY_STRICT` not run) |
| Visual quality | 1 | option suffix readable, toast placement as elsewhere |
| Trust and sources | 1 | counts are the server's `usedBy.combinations`; no AI in this path |

**7.5 / 10, no 0: below the 8 pass line.** Raise it, most valuable first: (1) Remove's toast says removed (review I1:
plain words and feedback to 1 each, 9.5); (2) return focus to "Add a document" after the dialog closes (later row, P1);
(3) run the builder's browser check under `JOURNEY_STRICT=1` for the timings.

Could not test: a real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); the library-only
draft bar live.

## Round 2, head 06f3c3b85bb0ca6cf83036a401794d9d438b4d9f (13 Dec 2026)
Same copy (:4440, `xr_studio_screens_s4`), user-A, headless Chromium.
1. Main add for the spouse with Find = "passport" set: named toast, moves to the spouse, Find cleared. Held.
2. Typed name "  PASSPORT information page   COPY " for the spouse: toast `"Passport information page copy" added to
   the draft for the spouse or partner`. Held (m3).
3. Line for the sponsor (no list here) with Find = "qqq": Find cleared. Held (m2).
4. Remove a line added in this session (DRAFT): toast `"…" removed from the draft`. Held.
5. Remove a **published** line ("Adoption or guardianship papers" › Edit › Remove): toast `"Adoption or guardianship
   papers" saved in the draft for each applicant`. The line is retired in the database. **Wrong words** (review I1, still open).

Score: 8 / 10, the pass line. Plain words and feedback get half credit until journey 5 says "removed".
