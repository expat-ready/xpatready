# AG9-REQUEST: fresh review (REVIEW.md §6.3), head b95ffea47e59e96b81b2cc552a8c61a5c424c687

**0 Important, 3 Nit, 0 Pre-existing.** This is a fresh reviewer with no part in rounds 1 and 2. I reviewed the whole head
against main (`git diff origin/main...b95ffea47e`, 15 files). The PR is risky (schema and migration, §5); it has no open
Important finding, so nothing needs a reason.

## What I checked
* **Row word for word (BACKLOG AG9-REQUEST, R1.63 "request documents"; AG-9-6, AG-9-8, AG-9-9, AG-9-63).** Each part of the row is built and tested:
  * optional due date, with the default 14 days (Sample) → `dueOf`, `case-checklist.ts:59`;
  * Request all missing for one person or the whole case → `requestAll`, plus the case button `checklist.tsx` CaseRequestAll;
  * one email per person listing what is asked and the due date → `mailAsk`, wording Sample;
  * `document.requested` with line, person and due date, in the request's own transaction → `case-checklist.ts:461`, `ports/events/cases.ts`;
  * an Other line for one person → `addOther`.
  The PR body states its deviations, and I accept them: the firm setting is a constant; "today" is the UTC date; the
  email does not carry the link because links are stored as hashes; `other_name` is a second column.
* **Migration** `20261212110000_evidence__ag9_request`: additive only, with two nullable columns and no data statement.
  * Its check ties `other_name` to `document_type LIKE 'other:%'` in both directions. No release key carries a colon, so existing rows pass.
  * The 120-character limit in SQL counts code points. The contract's `.max(120)` counts UTF-16 units, so the contract limit is the tighter one and the database check never refuses a name the API took.
  * `rollback.sql` drops the constraint and then the columns, and says what is left behind.
  * Other readers of `checklist_line` key on `subject|document_type` (`readiness-inputs.ts:130`, `review-rounds.ts:97`, `case-document-flags.ts:97`, `case-stages.ts:152`). An `other:<uuid>` key matches nothing in them, and the stage page does not show line types.
* **Authorisation:** both new routes go through `r.reach(actor, caseId, "officer")`, and the one-line route through `line()`. RQ4 proves another firm gets 404 and a client gets 403. On my copy, a person from another case got 404 ("That person is not on this case.").
* **Concurrency and duplicates:**
  * Every line is changed on the version read, so a stale request rolls the whole request back.
  * Three parallel Add other calls with the same name for the principal gave 201, 409, 409, and one row was written. The `FOR UPDATE` on `case_participant` holds.
  * Two parallel Request all calls with the same date gave 200 (7 lines) and 409. Only 7 events were written, with no duplicates (Nit 2).
* **Data underneath:** an Other line takes an upload. The officer's upload gave 201, the line moved to Received with 1 file and its name was kept. `required: false`, so it never blocks Ready to file. Marked Not applicable, it stays on the list without "Due".
* **Input:** each of these gave 400 in words:
  * `2027-02-30`;
  * a date 800 days ahead;
  * `12/01/2027`;
  * a 121-character name.
  Today's date gave 200.
* **Tests fail when the rule goes:** the builder's mutation (event write turned off) dropped the suite to 10/14. RQ1 fail covers the past-date 422 and RQ3 fail covers duplicate Other lines.
* **Module card rows** (`api/src/MODULE.cases.rows/AG9-REQUEST.md`, `web/src/runtime/MODULE.rows/AG9-REQUEST.md`) name the routes, tables and tests.
* **Judgement rules (LR-155, the reviewer's checklist):**
  * rule 12 (every file in the diff belongs to the row): yes;
  * rule 80 (no new account, key or purchase): no new key or account;
  * rule 99 (business language): the email and dialog words are plain and marked Sample.
* **Earlier rounds, read after forming my own view:**
  * I-1 (Request all missing pressed again sent repeat emails): fixed, RQ2 fail proves it.
  * I-2 (no control or test for the whole case): fixed, RQ5 and B4 prove it.
  * I-3 (the buttons counted lines differently from the server): fixed. The buttons count every missing line and the dialog says what the chosen date will ask; B2 and B4 prove it.
  * I-4 (focus fell to the page body after a request): fixed. In my walk, focus came back to the button at 1440 px and at 200% zoom.
  * Breaker MAJ-1 (duplicate Other lines) and minors 1-5: fixed. Minors 6-9 are left, each with a reason in the PR body, and I accept them. Nothing open was missed.

## Runs (own isolated copy fresh_ag9 on :4454, never :4400; stopped and dropped after)
* `check_ag9_request.ts`: exit 0, 17/17
* `check_ag9_request_browser.ts`: exit 0, 21/21
* `check_ag9_reject.ts`: exit 0, 17/17
* My own probe scripts (API and Playwright) are in the scratchpad and were not committed.

## Findings
1. **Nit (stale wording, bug class "comment contradicts code")**, `web/src/runtime/checklist.tsx:64` and the PR body's Deviations. The helper is named `localDay` but returns the UTC date. The PR body still says "The dialog's minimum is the browser's own date", which the round-1 fix changed. Fix: rename it `serverDay` and correct the line in the PR body.
2. **Nit (race message, bug class "misleading conflict")**, `api/src/case-checklist.ts:476`. Two Request all calls with the same date at the same moment (for example two tabs): the second gets 409 "Someone changed a line … Nothing was requested", although everything was already asked by that date. No data is wrong and the dialog guards a double click. Fix, if wanted: on `Changed` in bulk mode, re-read the lines; if every item is now due on that date, answer "nothing new was requested", as `sameIsDone` already does for one line.
3. **Nit (stale feedback, bug class "status not cleared")**, `checklist.tsx` PersonDocuments `told`. After "Request all missing for everyone", the person's earlier status line (for example "Sample employer letter added and requested. Not emailed …") stays under their buttons next to the new case-level words. Fix: clear the person-level `told` when a case-wide request succeeds, or key it to the view's version.

## Journey test (reviewer role, one score for this check)
Journeys: walked as the case officer, in a Chromium driven by a script, at 1440 px and at 1024 px with 200% zoom (a 512 px viewport at 2x scale):
* add an Other document, first with an empty name (refused in words), then named;
* Request all missing for everyone on a two-person case, by the default date;
* the dialog's "6 documents will be asked by this date";
* the panel then shows "Due 26 Dec 2026" on each line;
* focus comes back to the button.
I did not repeat the keyboard path and axe checks: the builder's browser test does them, and I ran it (B1 to B4, 21/21).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Other line and the case-wide request done; data checked in the database (rows, events) |
| Next step obvious | 1 | "Not emailed to …: send them their own link" says what to do next |
| Plain words | 1 | Dialog and refusals in words; the email is marked Sample |
| Feedback and state | 1 | "Requested 6 documents, due 26 December 2026" and "Due …" on each line (Nit 3 aside) |
| Correct data | 1 | Events once per line; duplicates refused under a race; the upload lands on the Other line |
| Error recovery | 1 | Empty name, past date and bad date refused in the dialog; the dialog stays open with the words |
| Accessibility and screen sizes | 1 | No sideways scroll at 200% zoom; focus back on the button; axe clean in B3/B4 (builder's test, my run) |
| Speed | 1 | Add other, from opening the dialog to the panel updated, about 1.2-1.4 s |
| Visual quality | ½ | Counts such as "Request all missing (4)" stay the same after everything was asked (by design, I-3); the header "0 of 3 received" leaves out the Other line (breaker MIN-7, accepted) |
| Trust and sources | 1 | The Other line reads "Asked by the case officer"; release lines keep their Source |

**Journey score 9.5/10: pass** (8 or more and no 0). Not tested:
* a real screen reader, and an intended user's unaided walk (D17/D20 stay with the founder);
* a run with `JOURNEY_STRICT=1`. My walk saw one console 403, from `/api/demo/status` (demo chrome under `PLATFORM_IDENTITY=local`, not this PR), and one 400 from the empty-name refusal I triggered on purpose.

## Questions (left-out work, P-582)
Already named in the PR body for the tech lead:
* a firm-level setting for the default due date;
* the firm's own time zone for "today";
* a cap on Other lines (Question 3);
* the "not marked waivable" wording on an Other line;
* "a document" in the virus-check re-upload email for an Other line.
No new item.

Fresh reviewer: Approve b95ffea47e59e96b81b2cc552a8c61a5c424c687
