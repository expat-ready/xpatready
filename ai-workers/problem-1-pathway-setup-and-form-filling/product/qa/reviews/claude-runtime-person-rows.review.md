# Review: claude/runtime-person-rows (IR-5, Person rows under People and filings), round 1

Reviewed commit: `05f672d719ab5f731fddc94163dc1b4b512c40c3` (diff `git diff origin/main...05f672d71`, 6 files). Reviewer role, round 1 (REVIEW.md §6). Not a risky PR (no money, permissions, schema, migration or CI; REVIEW.md §5).

**0 Important, 2 Nit, 2 Pre-existing**

## What I checked and ran
* **Status label with a record** (`web/src/runtime/filing-changes.tsx:114-117`, `filingStatusOf`): a filing with a record reads "Submitted", else the status map, as before. The server already sets a recorded filing's status to "submitted" (`api/src/submission-record.ts:4,57-58`, recordedOverlay), so label and record agree. The record line uses only that filing's own `record.submitted_on` and `application_number`: the QA-430 bug (the principal's number on every row) is fixed at its root cause, not hidden.
* **A person on someone else's application** (`:95`, `f ?? on?.f`): their Status shows the application they are on, with that application's number. That is correct: they are on that application, and the Filing column says "On X's application".
* **Co-filed sponsor rows:** the sponsor's own filing (owner = sponsor) is found by `filingOf`, so the row shows its own record. `submission.ts:176-188` writes one filing_record per filing of the group, each with its own number, so a co-filed group is recorded together. The menu stays hidden for `co_files` (`:96`), as before.
* **BR-7 lock** (`:64,96`): `recorded` is computed as before (`some` instead of `find`, same test). The row menu is still hidden on every row while anything is recorded; the server still refuses with 409. The engine change (`engine/runtime/filing-changes.ts:44`) only drops "(not built here)" from the refusal text.
* **The test's honesty** (`tests/check_ir5_person_rows_browser.cjs:46-48`): the SQL seed matches what `submission.ts:186-187` writes (`filing.application_number` plus one `filing_record` row with date, number, group, preparer and recorder). It leaves out reviewed_by, portal, fee receipt and the group's frozen fees, which this screen does not read. The screen still reads through the real path (GET …/prepare → recordedOverlay), and the file's header says why it seeds directly. Each Done-when line has a named check. Without the change, the check fails: `[data-person-status]` and the single above-table note did not exist, and the PR's mutation run (record line removed → 6/8) shows the number checks bite. The child "fail" check reads only the Status cell (`:67`), but the "number shows once" check on the whole section (`:71`) would catch the old per-row note coming back.
* **Runs (isolated copy rv_ir5, :4475, web rebuilt from this tree; live AI off, US$0, no priced button pressed):** `check_ir5_person_rows_browser.cjs` 8/8, exit 0 (the fresh-copy setup step adds one check, so 8 rather than the PR's 7). `check_c613_filing_changes_browser.cjs` 13/13. `tests/runtime/check_filing_changes.ts` 26/26. Copy stopped and dropped.
* **Wording:** "not built here" is gone from the screen and from the engine's refusal. No ID codes or internal notes on the main path in the new text.

## Findings
1. **Nit · unclear next step** (bug class "vague pointer"): `web/src/runtime/filing-changes.tsx:31` (and the same clause in `engine/runtime/filing-changes.ts:44`). "Taking back a submitted application is done in the case's lifecycle." names no control a person can find. On this case page, the real way is the case's Withdraw action (`api/src/case-close.ts:165`, AG-7-50 BR-10). Fix: name it, for example "To take back a submitted application, withdraw it from the case's Decisions section." (use the section's real title). Rule 99, business language: a Nit (REVIEW.md §9).
2. **Nit · narrow-width layout** (bug class "nowrap overflow"): `web/src/runtime/filing-changes.tsx:121`. `whitespace-nowrap` on "To IRCC on … · number" makes the Status column wider. At 400 px the Status column is cut off at the box edge ("Subm…", "To IRC…") until the table is scrolled inside its box. The page does not scroll sideways (A24-3's scroll box works), so this is not a breach. Fix: let the line wrap after "·" (drop `whitespace-nowrap`, or put the number on its own line).
3. **Pre-existing · narrow-width layout** (bug class "mid-word wrap"): `web/src/runtime/filing-changes.tsx:92`. `[overflow-wrap:anywhere]` breaks names mid-word at 400 px ("Samp / le / Client / A"). Not caused by this diff; for a later row.
4. **Pre-existing · offered-then-refused control** (bug class "dead button"): `web/src/runtime/filing-changes.tsx:74`. "Add spouse or partner" and "Add child" stay offered on a recorded case, and the server refuses them (C8.2-9, the read-only lock). The PR already names this under Questions (fold into QA-433). I agree.

## Questions (left-out work, P-582)
* No check covers a person on someone else's application or a co-filed sponsor in the recorded state. The logic is sound by reading (above), but a later row could add one case for each to this check.
* PR Question 2 stands: IR-5 is not in main's BACKLOG.md yet. QA-430 is fixed by this PR, and QA-435 only for its "not built here" part.

## Journey test (reviewer role; the one score for this check)
Persona: a case officer (user-O) opens a case whose principal's visitor visa application is recorded as submitted and whose adult child's application is not started. Goal: "Who has been filed, and under which number?"
Walk (headless Chromium, house launch options; widths 400, 1024 and 1440 px): each row reads its own status. The principal shows "Submitted" and "To IRCC on 2026-12-06 · V300000501". The child shows "Not started" with no number. The note appears once above the table, and no row has a menu. axe WCAG 2.2 A/AA on the section: 0 violations at all three widths. The page never scrolls sideways. No console or page errors. The section was ready in 0.7 to 1.2 s (cold start included). Not tested: a real screen reader, an intended user's unaided walk (stays with the founder), and two-tab or role-by-URL break tests (this diff does not change that path; the API's 409 is unchanged and covered by C6.13's suite).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | each row reads its own status and number (screenshot at 1440) |
| Next step obvious | ½ | "the case's lifecycle" names no control (finding 1); Add buttons offered then refused (finding 4) |
| Plain words | ½ | finding 1 |
| Feedback and state | 1 | the note once, Submitted or Not started pills |
| Correct data | 1 | number and date match the record; the child shows none |
| Error recovery | ½ | not exercised beyond the unchanged 409 (C6.13 suite 13/13) |
| Accessibility and screen sizes | ½ | axe 0 and no page sideways scroll; Status cut off at 400 px until scrolled (finding 2) |
| Speed | 1 | ≤ 1.2 s |
| Visual quality | 1 | clean, aligned, muted record line |
| Trust and sources | 1 | the number is IRCC's as recorded; no AI content |

**Journey score: 8/10, no 0: pass.**

Reviewer: Approve 05f672d719ab5f731fddc94163dc1b4b512c40c3
