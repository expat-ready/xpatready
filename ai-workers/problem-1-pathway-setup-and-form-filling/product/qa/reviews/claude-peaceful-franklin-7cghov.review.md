# Review round 1: claude/peaceful-franklin-7cghov (MINOR-BATCH-S4, screens) at 12d21bdda5be2b826533ddc5d1f0ec6b38faaa4f

1 Important, 1 Nit, 1 Pre-existing

Reviewed: `git diff origin/main...12d21bdda5` (base 9f1516ae9), the PR body's claims, the running copy at :4440
(`xr_studio_screens_s4`, Configuration author, 1440 / 1024 / 400 px, keyboard), and the database underneath.
Rules read: root `REVIEW.md`, `.claude/skills/screen-review`, `.claude/skills/journey-test`, `rules/review-judgement-rules.md`.
Not a risky PR (no money, permissions, schema, migration, CI or merge rules; one shared contract sentence).

## Findings

**I1 (Important) · wrong feedback words on a destructive branch · `web/src/pages/configuration.tsx:302`**
The dialog's new success words use `savedLineWords(isNew, …)` for every non-waiting answer, including the Edit dialog's
**Remove** (`save.mutate({ retire: true })`, line 306). Walked on :4440: Documents › a line › Edit › Remove shows the toast
`"Fee payment receipt" saved in the draft for the principal applicant`, while the database holds that line's newest
version as `RETIRED` (`fee_payment_receipt:each_applicant` v2). Main said a generic "Document requirement saved to the
draft"; this PR rewrote that exact expression for QA-424 (feedback names the line, true words), and now the toast affirms
a named line stands for a named person right after it was removed. The PR's claim "An Edit saved from the drawer does
the same" covers this dialog. Fix (root cause): the answer is the saved row, so branch on `res?.status === "RETIRED"`
(or pass a `removed` flag to `savedLineWords`) and say `"Fee payment receipt" removed from the draft`; add a pass and
a fail case to `tests/check_qa424_425_document_lines.ts` and a Remove step to `tests/check_qa424_425_documents_browser.cjs`.

**N1 (Nit) · claim the tests do not prove · `web/src/pages/workspace/documents.tsx:349`**
"with the When and Find filters cleared" (PR body, QA-424 row) has no check: the browser walk never sets a filter
before saving. I walked it (Find = "passport", then added a line for the spouse): Find was cleared and the list moved
to `role=spouse_or_partner`, so it works. Fix: fill "Find a document" (or pick "Only if") before "Add a document" in
the browser check and assert it reads empty after the save.

**P1 (Pre-existing) · focus lost after a dialog closes · `web/src/pages/workspace/documents.tsx:181`**
After a keyboard save, focus lands on `<body>` (measured: `document.activeElement` = BODY), because the dialog is
unmounted (`edit ? … : null`) and focus goes nowhere; a keyboard user starts again from the top of the page (WCAG
2.4.3, focus order). Not caused by this diff; for a later row: return focus to "Add a document" (or the line's row).

## Claims checked
* QA-423: `contracts/status-words.ts:16` reads exactly QA's suggested sentence; `GET /draft?summary=1` counts only
  `APPROVED` library changes (`api/src/programs.ts` draft, `status: summary ? ["APPROVED"] …`), and the bar's link beside it
  is "Review and release (N)" (`web/src/App.tsx:202-205`), so the words are true. `check_uxa3_words_rules.ts` 6/6 here;
  its QA-423 line fails on main's sentence. Not walked live: :4440 has changes in 2 combinations, so the library-only
  sentence is not on screen; proven by the pure check and the one call site.
* QA-424: browser check 7/7 here (`node tests/check_qa424_425_documents_browser.cjs 4440 xr_studio_screens_s4`). My own
  walk: add for the spouse while on the principal moves to `?role=spouse_or_partner` with the named toast; Edit from the
  drawer changing Whose document to the principal moves to `?role=principal`, toast `"…" saved in the draft for the
  principal applicant`. The server answers the saved row (`api/src/studio.ts` saveRequirement returns `row`), so
  `lineageKey` is real. Reverting `documents.tsx` alone fails the browser check at the spouse chip wait.
* QA-425: options read e.g. "Marriage certificate copy · used in 1 combination", "Passport or travel document
  information page photocopy · used in 1 combination"; the count is the server's `usedBy.combinations`. Pure check 10/10.
* Nine rows left open: every named open PR holds the named file (checked through the REST API: #6885 review.tsx,
  runtime/cases.tsx; #6896 and #6883 components/frame.tsx; #6833 employer.tsx, filing-changes.tsx; #6921
  representative-review.tsx, stages.tsx; #6906 and #6883 team.tsx; #6796 leads-page.tsx, sales/contract.ts; #6879
  templates-page.tsx). Cited lines on main match (review.tsx 144-147, cases.tsx 592-596, employer.tsx 43-46,
  filing-changes.tsx 74). None of this PR's code files is in any of the 71 open PRs.
* Data: one new `DRAFT` row per add, `applies_to_roles` exactly as chosen; nothing else changed.
* Accessibility: axe WCAG 2.2 A/AA on the open dialog and on the page after the save: 0 violations. No sideways scroll at
  1024 or 400 px. Keyboard-only add (type to choose, Enter on Save to draft) works. No page or console errors.

## Journey score (reviewer, the one score for this check)
7.5 / 10, below the 8 pass line (report: `qa/reviews/claude-peaceful-franklin-7cghov.journey-test-reviewer-2026-12-13.md`).
Fixing I1 lifts plain words and feedback to 1 each (9.5).

## Questions (left-out work, for the Lead)
1. QA-425's status is "Fixed, the hint part"; the merge of the near-twins (forms lane with the immigration expert) has
   no row of its own yet. Once qa retests, the row may close and that half is lost: please add the forms row.
2. QA-613: the Studio already shows times in an office zone in `web/src/modules/platform/tasks` (`zoneName`, "Times in
   …"); the proposed `useFirmZone()` row may reuse that source rather than a new route.

**Verdict: Changes** (round 1). To fix: I1.

Reviewer: Changes 12d21bdda5be2b826533ddc5d1f0ec6b38faaa4f

---

## Round 2 (diff only: `git diff 12d21bdda5 06f3c3b85`), head 06f3c3b85bb0ca6cf83036a401794d9d438b4d9f

1 Important, 1 Nit, 0 Pre-existing

Copy: http://localhost:4440, `xr_studio_screens_s4`, configured checkpoint, person user-A (Configuration author).
* `tests/check_qa424_425_document_lines.ts`: 12/12. Reverting `savedLineWords`' `removed` branch fails both I1 lines.
* `node tests/check_qa424_425_documents_browser.cjs 4440 xr_studio_screens_s4`: 10/10, no page error.

### Round-1 findings
* **I1 (Important, Remove toasted "saved"): still open. The fix only covers lines that are still drafts (symptom, not root cause).**
  `web/src/pages/configuration.tsx:103` decides "removed" from the server's answer, `res?.status === "RETIRED"`. For a
  published line the server answers a different row: `api/src/studio.ts:838` calls `revise(...)`, and
  `api/src/core.ts:253` makes the new version with `...changes, ..., status: "DRAFT"`, so `DRAFT` overwrites the `RETIRED`
  change. Line 839 then sets RETIRED in the database, but line 841 returns the row from before that update. Most lines
  on a configured combination are published, so a normal Remove is still wrong. Reproduced at :4440: Visitor visa ›
  Documents › "Adoption or guardianship papers" (v1 PUBLISHED) › Edit › Remove. PATCH answer `status: "DRAFT"`; database
  `1:PUBLISHED, 2:RETIRED`; toast **`"Adoption or guardianship papers" saved in the draft for each applicant`**.
  The browser line "review I1" removes the line it has just added (a DRAFT row, so `revise` updates it and returns RETIRED).
  It does not cover the published case, so the PR body's "Fixed in round 2" for I1 is not proved.
  Bug class: decision made on the wrong field (server echo instead of the request). Fix: decide from the request, not the answer.
  For example, `fn: (b) => api(...).then((res) => (b.retire ? { ...res, removed: true } : res))` and
  `savedLineWords(..., res?.removed)`. Add a browser line that removes a published line from the configured checkpoint
  and expects `"…" removed from the draft`. That line fails on this head. (Returning the updated row from `studio.ts:841` would
  also work, but that touches the API.)
* **N1 (Nit): fixed.** The browser check fills Find = "passport" before the add and checks that Find is empty afterwards.
* **P1 (Pre-existing):** unchanged, as listed.
* **Breaker m2: fixed.** `web/src/pages/workspace/documents.tsx:72` clears When and Find before the early return. Browser line
  "break m2" passes. Without the move, the sponsor line is in no person's list here, so the function returns before
  clearing and the line fails.
* **Breaker m3: fixed.** The toast name uses `res?.documentTypeKey` (`configuration.tsx:103`). The server answers the saved
  row with the matched key. Browser line "break m3" passes. Without the fix, `f.documentTypeKey` is "" and
  `r.document_type` is undefined on a new line, so the toast is generic and the line fails.
* **Breaker m4:** not fixed, with a reason (layout change, later row). Accepted.

### New in this diff
* **Nit N2: Remove now clears the person's Find and When filters.** `documents.tsx:72`. Because the clear moved above the
  "is the line in a list" return, a removed line (in no list) also clears the filters the author had set. Bug class: side
  effect widened. Fix: clear only when `row` is not a removal (for example, skip when the answer is the removal), or accept it and say so.

### Journey score (reviewer)
8 / 10. Report: `qa/reviews/claude-peaceful-franklin-7cghov.journey-test-reviewer-2026-12-13.md` § Round 2. Add, edit,
filters and the typed-name toast hold. Removing a published line still says "saved" (I1).

**Verdict: Block** (round 2, the review-round limit (REVIEW.md §6); an Important is still open, so the tech lead decides). To fix: I1 (published lines).

Reviewer: Block 06f3c3b85bb0ca6cf83036a401794d9d438b4d9f
