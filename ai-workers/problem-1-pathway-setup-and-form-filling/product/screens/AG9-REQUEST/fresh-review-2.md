# AG9-REQUEST: fresh review 2 (REVIEW.md §6.3), head cca35548b270fcc9bd90539c4927f82d5a6cb73e

**0 Important, 2 Nit, 1 Pre-existing.** I am a fresh reviewer and took no part in any earlier round. I reviewed the whole head against main (`git diff origin/main...cca35548b2`, 16 files). The PR is risky because it carries a schema change and a migration (REVIEW.md §5). It has no open Important, so nothing needs a one-line reason. I formed my own view first and read the earlier reports (review.md, break-report.md, fresh-review.md) only after that.

## Checks I ran myself (isolated copy `fresh2_ag9` on :4455, never :4400; stopped and removed after)
* `check_ag9_request.ts 4455 xr_studio_fresh2_ag9`: **19/19, exit 0**. This includes RQS, the unit check for Copilot's finding on #6571.
* `check_ag9_request_browser.ts 4455 xr_studio_fresh2_ag9`: **21/21, exit 0**.
* My own walk (a temporary Playwright script, deleted after) on a new two-person case at 1024 px. The page was also read at 200 % zoom.
  * I opened "Add other document…" by keyboard and typed a long name with French accents and Japanese characters. Enter added the line and requested it.
  * The line reads "Requested · Due 26 Dec 2026 · Asked by the case officer". The panel said in words that the principal was not emailed. Focus went back to the button.
  * The same name in different letter case gave 409 in words, and nothing was added. The database held 1 Other row and 1 event.
  * "Request all missing for everyone (7)" matched what the server would ask. The panel was ready in about 1.2 s.
  * The network showed one failing request outside this PR: `/api/demo/status` 403 (P-1 below).
* Probe: an officer uploaded a PDF to a requested Other line. The answer was 201, the line went to Received with 1 file, and its name was kept. So the client's link page can take it too: `forLink` lists `p.lines`, which now includes Other lines, with `takes_file`.

## What I checked in the code
* **Row word for word** (BACKLOG AG9-REQUEST, R1.63 "request documents"; AG-9-6, AG-9-8, AG-9-9, AG-9-63): each part is built and tested.
  * Optional due date with a Sample default of 14 days: `case-checklist.ts:59` `dueOf`.
  * Past date gives 422: RQ1 fail and RQ2 fail.
  * Request all missing for one person or the whole case: `requestAll` :130, tested by RQ2 and RQ5, with the CaseRequestAll button.
  * One email per person: `mailAsk` :219, wording marked Sample.
  * `document.requested` with the line, the person and the due date, written in the same transaction as the request: :194.
  * Other line on one person's list only: `addOther` :152, RQ3.
  * Another firm gets 404 and a client gets 403: RQ4.
  * I accept the stated deviations: the firm default is a constant, "today" is the UTC date, the email has no link because links are stored only as hashes, and `other_name` is a second column.
* **The last change (Copilot's review on #6571)** is a root-cause fix.
  * `requestAll` now picks lines by the state of the second read (`case-checklist.ts:141-143`).
  * `ask()` changes a line only where it still has the version and the state it read (:192).
  * RQS fails if the filter at :143 is removed: line 1 would then be asked and set back to Requested. The `state` guard at :192 is belt and braces: every state change already bumps `version` (for example `storeOnLine`'s update). See Nit 1.
* **Migration** `20261212110000_evidence__ag9_request` adds two nullable columns and runs no data statement, so it keeps data.
  * Its check ties `other_name` to `document_type LIKE 'other:%'` in both directions. Release keys carry no colon, so existing rows pass. The migration applied cleanly on a fresh copy.
  * `rollback.sql` drops the check, then the columns, and says that Other rows stay behind.
* **Server authorisation:** all three routes go through `r.reach(…, "officer")` or `line()`. `subject_id` is matched only against people on the reached case. The link address comes from that person's own `personLink`.
* **Concurrency and duplicates:**
  * Line updates check version and state; a stale line rolls back the whole request (409).
  * The Other-name duplicate check runs with the person's `case_participant` row locked (`FOR UPDATE`).
  * The email goes in a savepoint and is dispatched after the commit, so a refused send never undoes the request.
* **No per-row requests:** the panel's counts come from the one checklist read, and the server reads lines with one `findMany`.
* **Other readers of `checklist_line`** match on `subject|document_type`: `readiness-inputs.ts:130`, `review-rounds.ts:97`, `case-document-flags.ts:97`, `case-stages.ts:152`. An `other:<uuid>` key matches nothing in them, and the stage view does not show the key (`web/src/runtime/stages.tsx:92`).
* **Judgement rules (LR-155):**
  * rule 12 (each file belongs to the row): yes;
  * rule 80 (no new key or account): none added;
  * rule 99 (business words): plain, marked Sample.

## Findings
* **Nit 1** (test proves only half the claim): `case-checklist.ts:192`, the `state: it.row.state` guard. No test fails if it is removed: RQS stubs `ask()` and tests only the filter at :143. Fix (optional): a unit check where `updateMany` returns `count: 0` for a state mismatch and the answer is 409. Low value, because `version` already covers it.
* **Nit 2** (silent no-op feedback): `case-checklist.ts:122` plus `checklist.tsx` RequestDialog. "Change due date…" on a Requested line, sent with the same date, closes the dialog with no message (`request_email: null`, so `told` stays empty). Fix: answer with words such as "Already requested by <date>: nothing changed." and show them.
* **Pre-existing P-1** (demo chrome refused for staff): every case page load sends `GET /api/demo/status`, which answers 403 for the case officer and logs a console error. This PR did not cause it; log it for a later row. It would fail a `JOURNEY_STRICT=1` run on any case page.
* I raise nothing that is already in fresh-review.md (its Nits 1–3) or in the earlier rounds.

## Journey test (reviewer role; the one journey score for this check)
I walked three journeys as the case officer:
1. one line by keyboard: the past date is refused, then a future date is requested;
2. Request all missing for one person, then for the whole case;
3. Add other document, then a duplicate, then an upload to it.

I also checked the data underneath, as listed above. Full report: `journey-test-fresh-reviewer-2-2026-12-12.md`.

**Score 9/10**, which passes (8 or more and no 0):

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | All three journeys completed |
| Next step obvious | 1 | |
| Plain words | 1 | |
| Feedback and state | ½ | Nit 2 |
| Correct data | 1 | |
| Error recovery | 1 | |
| Accessibility and screen sizes | 1 | axe clean at 375, 1024 and 1440 px; 200 % zoom read |
| Speed | 1 | |
| Visual quality | 1 | |
| Trust and sources | ½ | The email wording and the 14-day default are Sample, and the screen does not label them as such |

## Questions (left-out work, named for the Lead)
* The firm-level due-date setting and the firm's time zone for "today" are not built, as the PR states. Each needs its own row.
* Wording for AG-9-6: PR Questions 1–3 stand for the tech lead.

## Could not check
A real screen reader. An intended user's unaided walk: D17 and D20 stay with the founder. A real email provider: only the platform outbox and demo inbox were used.

Fresh reviewer: Approve cca35548b270fcc9bd90539c4927f82d5a6cb73e
