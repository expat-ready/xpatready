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

---

## Round 2 (diff only: `git diff 123cdcd4cd..769ce845fd`, REVIEW.md §6, P-277)
Reviewed head: 769ce845fd60ccd4ad9a01feba4c52fee1f25792. 94dfe0bf7f only renames the migration folder (`_evidence__`).

**2 Important, 0 Nit, 0 Pre-existing.** Both are new and both are in the diff: the I-1 fix in the screen (`!l.due_on` as
the button's count) causes both of them. Risky PR (schema and migration, §5).
Journey score (reviewer, round 2, the Request all walk only): **7/10, fail**. Request all for one person, done by keyboard,
leaves focus on the page body (I-4). A person with a Rejected document cannot use Request all at all (I-3). The rest
of the walk from the round 1 report (`journey-test-reviewer-2026-12-12.md`) still holds.

### What I ran (own copy rev2_ag9 on :4453, started and stopped by me; never :4400)
* `check_ag9_request.ts` passed 17/17 (exit 0), the same as the builder's result.
* API probes (scratch scripts, deleted after the run):
  * Three `other` POSTs sent at once ("Bank letter", "Bank letter", "  bank   LETTER "): 409, 409, 201, and one line is left.
  * The same name for two different people: 201 and 201.
  * After the line is marked Not applicable, the same name again: 201.
  * One release line requested with a due date 5 days on: the button count is 2, while 5 lines are missing.
  * Then Request all missing with the default date: requested 3.
  * Upload a file, then Reject it: the line is Rejected with `due_on` still set, and the button count is 0.
* Browser probe on the same case, by keyboard: Request all missing for the principal, then Enter. After the dialog
  closes, `document.activeElement` is BODY, and both people's buttons are disabled.

### Round-1 findings
| # | Answer in the PR body | Checked | Status |
|---|---|---|---|
| I-1 (repeat emails from Request all missing) | skip a line already due on that date | `case-checklist.ts:410` skips a line whose `dueOn` equals the date; RQ2 fail (review I-1) proves it: 0 events, no email | **Fixed on the server.** The screen half causes I-3 and I-4 below |
| I-2 (no whole-case control, no test) | "Request all missing for everyone (n)" button, RQ5 | `checklist.tsx:233`, `:242-261`; RQ5 passes (7 lines, 2 answers, the principal "Not emailed") | **Fixed.** No browser test opens a case with two people, so axe and the keyboard never reach the new control. That test is part of I-4's fix |
| N-1 (Other line made outside the transaction) | made inside it | `make(tx)` runs first inside `ask()`'s `$transaction` (`:432-439`, `:108`). The 409 thrown there is not `Changed`, so it rolls back and passes up as it is | Fixed |
| N-2 ("next to each" for one document) | fixed | `:178`; the email in my run reads "next to it" | Fixed |
| N-3 (RQ3 header overclaim) | header corrected | `check_ag9_request.ts:11-12` | Fixed |
| Breaker MAJ-1 (duplicate Other lines) | 409, with the person's row locked | `:436-438`: `SELECT … FROM case_participant … FOR UPDATE` (every person has a row there, the principal too; `subject_id` is unique). Names are compared in lower case with spaces collapsed, and Not applicable lines are left out. RQ3 fail (break MAJ-1) proves the request sent one after another; my three-at-once probe got 409, 409, 201 | Fixed and tested |
| Breaker MIN-1, 2, 3, 4, 5 (UTC day, control characters, NUL, stacked accent marks, far-future date) | fixed | the dialog's `localDay` is now the UTC day, as in `dueOf`; `\p{Cc}` is removed from Other names (NUL included); `\p{M}{5,}` is refused; a date more than 2 years ahead is refused (bound marked Sample) | Fixed |
| Breaker MIN-6, 7, 8, 9 and the re-upload email name | left, each with a reason | MIN-7 is by design (Other lines never block). MIN-8 is raised as Question 3. MIN-6 and the email name go to small follow-up rows. MIN-9 is the same as on main since AG9-REJECT | Reasons accepted |

### New findings (in the diff)
**I-3 Important (client and server rules disagree; regression)** `web/src/runtime/checklist.tsx:140` and `:247`, against
`api/src/case-checklist.ts:410`.
* The screen counts only missing lines with **no** `due_on`.
* The server asks every missing line whose `due_on` differs from the chosen date.
* Nothing clears `due_on` when a line is uploaded or rejected. So a document that was requested, uploaded, then
  Rejected keeps its old date and leaves the count.

Walked:
1. Upload a file to a requested line, then Reject it. The partner's "Request all missing" and the case-level button are
   both disabled, although the Rejected line and four others are still missing. Bulk re-asking for rejected or overdue
   documents worked in round 1 and is now cut off.
2. One line was requested for 5 days on. The button reads "(2)" and the dialog says "the 2 documents". The server then
   requests and emails **3**, because the line due in 5 days differs from the default date.

Fix: count in the screen with the server's rule.
* Keep the button enabled while any line is missing (`MISSING_STATES`).
* In the dialog, give the number that will be asked for the date chosen: missing lines whose `due_on` is not that date.
  This is the same rule as `case-checklist.ts:410`.

Test (browser): a Rejected line that has an earlier date leaves the button enabled, and the count shown equals the
server's `requested`.

**I-4 Important (focus lost after the action; WCAG 2.4.3 focus order, BIC-20)** `web/src/runtime/checklist.tsx:141`
(`closeAsk`) and `:253`.
* After Request all missing, every line asked has a `due_on`, so the count drops to 0 and the button that opened the
  dialog is now `disabled`.
* `focus()` on a disabled button does nothing, so focus falls to the page body.
* Seen in the browser probe above. In round 1 the button stayed enabled, so focus came back to it.
* Browser test B2 does not check where focus lands after Request all.

Fix: when the button that opened the dialog is disabled on close, move focus to the person's status line
(`data-request-told`, `tabIndex={-1}`) or to the section heading. Do the same for the case-level control. Assert it in
B2, and add a two-person case to the browser test so that axe and the keyboard cover "Request all missing for everyone".

### Checked and fine (the fixes the tech lead named)
* The row lock in `make()` is on the person's own `case_participant` row, inside the request transaction. The default
  isolation level (READ COMMITTED) lets the second request read the first one's committed line after the lock, so it
  gets the 409, as my probe showed.
* The skip rule in `requestAll` matches the single-line rule at `:392`. On the server, two identical requests now give
  one event per line.
* The dialog's date is the UTC day, so its minimum and default now match `dueOf`. A browser east of UTC can pick its
  own "yesterday" early in the morning; the server accepts that day. This is declared and Unconfirmed.

Verdict: Block. After round 2 an open Important is a Block (REVIEW.md §6.3), and the tech lead decides. To fix: I-3
(screen count and enabled state use the server's skip rule) and I-4 (focus after Request all, with a two-person
browser test). Each is a small change in the screen, with one browser test.

Reviewer: Block 769ce845fd60ccd4ad9a01feba4c52fee1f25792
