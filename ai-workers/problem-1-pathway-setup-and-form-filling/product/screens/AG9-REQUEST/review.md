Reviewed head: 123cdcd4cd4687c8c04120a9ed0b9758974e37fd (branch claude/elegant-curie-lqle3o), round 1, full review.

# AG9-REQUEST review: staff ask for one or all missing documents with a due date (R1.63, the missing-document request and chase)

**2 Important, 3 Nit, 0 Pre-existing.** Risky PR (schema and migration, REVIEW.md §5): each Important is fixed, or resolved with a one-line reason, before Approve.
Journey score (reviewer, journey-test skill): **9/10, pass** (report: `journey-test-reviewer-2026-12-12.md` beside this file).
Screen-review verdict: **Ship after fixes**.

## What I ran (own isolated copy rev_ag9 on :4451, started and stopped by me; never :4400)
* `check_ag9_request.ts` 14/14 and `check_ag9_request_browser.ts` 16/16, both exit 0 (same results as the builder's).
* Break-it probes (scratch scripts, deleted after the run): 2027-02-30 → 400; a 121-character Other name → 400; Request all missing
  for the whole case → 200, 8 lines, the principal "Not emailed", the partner emailed; two Request all missing at once → one 200 and
  one 409 "Nothing was requested" (whole transaction rolled back, as claimed); a Rejected line in Request all missing stays Rejected
  with its reason and gets the due date; an Other line takes a staff upload (201 → Received), can be marked Not applicable (still
  listed, required false) and requested again; a person not on the case → 404; payload is `{caseId, lineId, subjectId, dueOn,
  requestedAt}`, ids and date only.
* Code read: `request`, `requestAll`, `addOther`, `ask`, `mailAsk`, `dueOf`, the Other lines in `stored()`, `line()`, `forLink`,
  upload target; migration and rollback; `RequestDialog` and the panel buttons.
* Reads correct: version lock on every line in one `$transaction`; `Changed` rolls back the whole request; the email in a savepoint
  (ROLLBACK TO SAVEPOINT on throw, same pattern as `documents/reupload-ask.ts`), dispatch after commit; 404 for another firm on all
  three routes, 403 for a client; the migration is additive, its check cannot fail on existing rows (release type keys have no
  colon), rollback documented.

## Findings
**I-1 Important (missing idempotency, duplicate client emails)** `api/src/case-checklist.ts:409` (with `contracts/documents.ts:63`,
`web/src/runtime/checklist.tsx:114`). Request all missing re-asks every line already Requested **with the same due date**: each
click writes a new `document.requested` per line and sends the person another identical email. The single-line route treats the
same request as "already asked, nothing new" (`case-checklist.ts:392`), so the two routes disagree. The button keeps offering
"Request all missing (4)" after all four are Requested, which invites the repeat. Walked: two clicks in a row → 1 + 4 + 4 = 9 events
on one case. AG11-DOCCHASE then reads several requests per line, and its "first chase 5 days after the request" starts again with
each one. Fix: in `requestAll`, skip a `requested` line whose `dueOn` already equals `due` (as `request()` does). Count only those
lines in the button, or label them "Request again". Add an RQ2 fail: a second identical Request all missing → 0 events, no email.

**I-2 Important (row part missing, claim not proved)** `web/src/runtime/checklist.tsx:122`, `tests/check_ag9_request.ts:131`.
The row asks for "**Request all missing** for one person **or the whole case** in one action (AG-9-9)". The API supports the whole
case (`request-missing` with no `subject_id`) and the PR body lists it, but the screen offers the action only per person. No test
proves the whole-case path does what it claims (one email per person, one event per line): RQ4 calls it only for the 404/403
walls. The PR body does not name this as a deviation. Fix: add a case-level "Request all missing" control (the Documents panel
header) and a test (whole case → one email per linked person, the principal "Not emailed", events = lines). Or, if left out on
purpose, name it under Deviations and Questions so the Lead adds the X-row (P-582).

**N-1 Nit (non-atomic write)** `api/src/case-checklist.ts:425`. `addOther` creates the line outside `ask()`'s transaction. A
failed event or audit write leaves an Other line Not requested with no event for the chase. Two identical POSTs make two lines
(probe: 201, 201, two "Same letter" lines; the dialog's `sending` guard covers a double Enter, not a retry). Fix: create the row
inside the same `$transaction`.

**N-2 Nit (wording, rule 99)** `api/src/case-checklist.ts:178`. A one-document email says "with the upload button next to each".
Fix: "next to it" when there is one label.

**N-3 Nit (test comment overclaims)** `tests/check_ag9_request.ts:13`. The header says RQ3 checks that the Other line appears "on
the partner's own link page", but no assertion reads `/api/link/documents`. It works: `forLink` lists `p.lines`, and my probe
uploaded to the line. Fix: assert it, or drop the words.

## Done-when lines against the tests
| Done-when (row) | Test | Proved? |
|---|---|---|
| One line with a due date stores it, one `document.requested` with that date | RQ1 pass, B1 pass | Yes (mutation run in PR body) |
| Request all missing on a person with three Needed → one email listing three; received not listed | RQ2 pass ×2, B2 | Yes |
| Past due date → 422 | RQU fail, RQ1 fail, RQ2 fail, B1 fail | Yes |
| An Other line appears on that person's list only | RQ3 pass ×2 | Yes |
| Another firm's line → 404 | RQ4 fail | Yes (plus client 403) |
| Whole-case Request all missing (row text, not a Done-when line) | none | No: I-2 |

## D1–D20 (one line each; D17 and D20 simulated only)
D1 requirement fit: Partly (I-2). D2 data integrity: Partly (I-1 duplicates). D3 reuse: Met (one dialog for three uses, shared
contract). D4 rule integrity: Met (Other never blocks Ready to file; Rejected kept). D5 stability: Met (409 rolls back all; double
Enter guarded). D6 governance: Met (audit line per line with due date). D7 AI: N/A. D8 orientation: Met. D9 flow: Partly (button
count after a request, I-1). D10 language: Met (N-2). D11 feedback: Met (Due line, status text, "Not emailed" said). D12 visual:
Met (screenshot at 1024). D13 accessibility: Met (axe clean 375/1024/1440, keyboard, focus back). D14 team look: Met. D15 speed:
Met (panel about 1.1 s). D16 testability: Partly (I-1, I-2 untested; the savepoint path has no test). D17: simulated only. D18
provenance: Met ("Asked by the case officer"). D19 closure: Partly (I-2). D20: simulated only.

## BIC scorecard (EXPERIENCE.md §6; only checks this row touches)
BIC-04 Met (past date refused in words, field kept) · BIC-11 Met (one primary per dialog; panel buttons secondary/ghost) ·
BIC-13 Met (server's words in the dialog, role=alert) · BIC-18 Met (disabled when nothing missing; "Not emailed" explained) ·
BIC-19 Met · BIC-20 Met (keyboard walk, focus return, axe clean). BIC-01–03, 05–10, 12, 14–17: N/A for this row.

## Questions (left-out work, for the Lead's X-row)
1. The firm-level default (declared: one constant, 14 days, Sample) and "today" in the firm's time zone (declared: UTC on the
   server, the browser's date in the dialog, so a user west of UTC late in the day can be refused "today").
2. An Other line's name is not known to `typeName` (`case-checklist.ts`) or `case-documents.ts:266`. So the virus-check re-upload
   email for a file on an Other line says "a document", and the documents read list would show the raw `other:<uuid>` key.
3. No test covers a refused or failing send keeping the request (the savepoint path). The code reads right; a test would hold it.

## Could not check
A real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); the graph (`graph.mjs` rewrites
`qa/GRAPH.md`, and I write only this file; the builder reports `graph.mjs --check` exit 0).

Reviewer: Changes 123cdcd4cd4687c8c04120a9ed0b9758974e37fd
