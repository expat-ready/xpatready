# Journey test, fresh reviewer: MINOR-BATCH-S4 (QA-424, QA-425), head d842c2f19

* **Copy:** isolated copy at http://localhost:4440, database xr_studio_screens_s4f, with the configured checkpoint loaded.
* **Person:** the Configuration author (user-A).
* **How:** Playwright headless Chromium, with the script in the session scratchpad. Not a visible browser, so the walk is simulated.

## Journeys
1. **J1, main path. An Only if filter is on; add a line for the spouse or partner.**
   * Steps: on the principal applicant's list, press "Only if". Choose "Add a document", pick "Proof of fee payment (processing fee and other applicable fees receipt) · used in 1 combination", set Whose to Spouse or partner, and Save.
   * Result:
     * The toast reads `"Proof of fee payment (…)" added to the draft for the spouse or partner`.
     * The URL changes to `role=spouse_or_partner`.
     * The "All" chip is pressed and the line is visible.
     * Save to toast took 511 ms.
2. **J2, alternate. Edit that line and change Whose to the principal applicant.**
   * Result: the toast reads `"…" saved in the draft for the principal applicant`, and the list moves back to "Principal applicant · 9".
3. **J3, error. Add with no type and no name.**
   * Result: a danger toast reads "Choose a document type, or name a new one.", and the dialog stays open with its fields.
   * The browser console shows the 400 answer behind it.
4. **J4, recovery. Double click on Save to draft.**
   * Result: two lines are added, with two toasts. This is pre-existing, listed as P1 in the review.
5. **Screen sizes, 1024 and 400 px, with the dialog open.**
   * Result: the page and the dialog have no sideways scroll. On narrow selects the type name shows first and the count is cut at the end.
6. **The builder's browser check: 12/12.** It covers the Find filter clearing, Remove (of a draft line and of a released line), a typed name the server matches, and the sponsor (a person with no list on this combination).

## Data underneath
I read the `document_requirement` rows for vv.single (the single-applicant Visitor visa combination) in the database. Each line has the person and type that were chosen, with status DRAFT. The released line keeps its PUBLISHED row.

## Accessibility
axe (WCAG 2.2 A/AA) on the open dialog found no violations.

## Score: 9/10, pass (no criterion at 0)
The score table is in `claude-peaceful-franklin-7cghov.fresh-review.md`. Half points:
* **Plain words:** the bar sentence names "Review and release" without saying which (review, Nit 1).
* **Accessibility and screen sizes:** keyboard-only use and a screen reader were not walked.

## Not tested
* A visible-browser walk by a person.
* Keyboard-only use of the dialog.
* 200 % zoom.
* The draft bar in its library-only state (covered by the unit check only).
* D17/D20 (an intended user's unaided walk) stay with the founder.
