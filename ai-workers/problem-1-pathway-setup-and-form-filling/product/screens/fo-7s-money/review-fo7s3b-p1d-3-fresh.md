# Fresh review: FO-7s3b part 1d, the Issue dialog with "Pay CAD X from trust now" (PR #4739)

Head reviewed: `f2e12be5c7a021c5724e3699856f2993674d6104` (branch `claude/runtime-fo7s3b-issue`, local, not pushed), whole diff
`origin/main...f2e12be5c` on `prototype/studio`. Fresh reviewer (REVIEW.md §6, after round 2's Block): no earlier round on this PR,
did not build it. Risky PR: money (REVIEW.md §5, LR-133). Rounds 1 and 2 (`review-fo7s3b-p1d.md`, `-2.md`) read for context only.

**1 Important, 2 Nit, 0 Pre-existing**

Verdict: **Changes** (Ship after fixes). The Lead's rulings hold: the tick starts unticked, the firm's day is counted in the issue
route, the detail, list and overdue filter, the staff read, the pay door, the summary and the statement; the no-answer guard survives
close and reopen; a 409 ISSUED says "already issued". One gap stays: the invoice's own date is still the UTC day, so moving the due
date to the firm's day makes the two disagree on the document the client gets (finding 1).

## Check runs (own isolated copy `fr4739` on :4779, `AI_LIVE=off PLATFORM_IDENTITY=local`, 08:33 UTC 3 Dec; stopped after)
* `check_fo7s3d_issue_browser.ts 4779 xr_studio_fr4739`: **35/35 passed** (I7 in Pacific/Pago_Pago: firm day 2 Dec, UTC day 3 Dec).
* `check_fo7s1_invoices_browser.ts`: **36/36**; `check_fo7s3b_pay_browser.ts`: **35/35** (same copy, at f2e12be5c).
* DB suites: `check_fo7b_invoices` **108/0**, `check_fo7q_reads` **54/0**, `check_fo7r_statement` **46/0**.
* My probe on the same copy after the check: SQL `due_date < (issued_at at time zone 'UTC')::date` finds INV-0007..0010; INV-0007
  (I7's "Due on receipt") reads `{"issuedOn":"2026-12-03","due":"2026-12-02"}` on `/detail`, and its PDF prints
  **"Issued 2026-12-03 - Due 2026-12-02"** (`pdftotext`). My own walk at 1024 and 400 px: dialog loads in under 0.5 s, no sideways
  scroll, no page error; "Due on receipt: today (3 Dec 2026), the firm's day." shown.

## Findings
**1. Important: the invoice date stays on the UTC day while the due date moved to the firm's day** (bug class: mixed day basis).
`api/src/client-money/invoices/money.ts:72` now sets the due date from `firmDay` (firm's day, Lead 6), but the invoice date every
reader shows is still the UTC day: `invoices/facts.ts:28` (`to_char(i.issued_at at time zone 'UTC', …)` → `issuedOn`, used by the
detail's "Issued" fact and History, the invoice PDF and email via `money.ts:281` `invoiceData(…, issuedOn)`), and the list's
`reads/invoices.ts:66` (plus its `issuedFrom`/`issuedTo` filters at `:129-130`). Evidence above: a "Due on receipt" invoice issued in
the firm's evening prints "Issued 3 Dec · Due 2 Dec" to the client, a due date before the invoice date; with the Sample zone
America/Toronto that is every invoice issued 19:00-24:00 (20:00 in summer), and on usual terms the printed gap is one day short
(issued 4 Dec, due 17 Dec for "Due in 14 days"). Before this PR both dates were the UTC day, so they agreed; the dialog itself
promises "Invoice date: today" and "Due on receipt: today, the firm's day" (`issue-dialog.tsx:131`, `:133`). No test reads
`issuedOn` against `dueDate`. Fix: count `issuedOn` in the firm's zone (`issued_at at time zone <platform.time_zone>` at
`facts.ts:28` and `reads/invoices.ts:66`, the filters at `:129-130` likewise), with an I7 line: "Due on receipt" in Pago_Pago reads
`issuedOn === dueDate === firmToday` on the detail, the list and the PDF. Or the Lead resolves it with a one-line reason and an
X-row. Root cause once `issuedOn` uses the firm's zone.

**2. Nit: the "both" check runs after the reads the doc comment says come later** (bug class: stale comment).
`money.ts:53` says "The query is parsed before anything is read", but `dueOnReceipt` with `dueDate` is refused at `:62`, after the
scope read and the row lock. Fix: a `.refine` on the parsed schema at `:55` (then the comment is true again), or reword the comment.

**3. Nit: "Due on receipt" shows no chosen state** (bug class: missing pressed state). `web/…/invoices/issue-dialog.tsx:136`: after
the click the date box empties and only the hint says it; the button looks the same (screenshot `issue-1024.png`, reviewer's
scratchpad). Fix: `aria-pressed={due === RECEIPT}` and the selected look the team uses for a toggle.

## Rulings checked
| Ruling | Result |
|---|---|
| Tick unticked by default (Lead 5) | Met: `issue-dialog.tsx:59` `setTick(false)`; I3 "unticked" and "tick left alone, nothing moves". |
| Firm's day everywhere status or due date is counted (Lead 7) | Met at every named site: `money.ts:60`, `reads/invoices.ts:124/144`, `drafts.ts:277`, `card/pay.ts:99/120/177`, `summary.ts:76`, `send.ts:123`; `reports/metrics.ts` already did. Invoice date not (finding 1). |
| No answer: Issue off until read, across close and reopen | Met: page-life `UNSURE` set (`issue-dialog.tsx:34`), read on reopen; I9 J9 line. |
| 409 ISSUED says already issued, never "Not issued" | Met: `issue-dialog.tsx:111` → `check(false)`; I9 J10 line. |
| Trust limits decided by the server under its lock; refusal rolls the issue back | Met: `applyTrust` in the issue's transaction (`money.ts:78`); I5, I6 lines. |

## Journey test (reviewer role, 3 Dec 2026): 9/10, pass
Journeys (Billing person unless named): J1 issue as it stands (I2); J2 pay from trust, ticked (I3); J3 tick left alone (I3); J4 lower
the amount, then over the limit (I4); J5 money gone first (I5); J6 uncleared cheque, "Issue anyway", changed amount (I6); J7 "Due on
receipt" in a zone behind UTC, read back on detail, list, summary and PDF (I7 plus my probe); J8 Case Officer (I1, 403); J9 no
answer, close, reopen (I9); J10 issued in another tab first (I9). Replayed through the check's Playwright lines plus my own headless
walk (not a visible-browser walk); data underneath: one number and one `invoice.issued` line per issue, withdrawals exactly as ticked.
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1-J6 issue with one number; trust moves only when ticked. |
| Next step obvious | 1 | One "Issue invoice…" on a draft; one Issue in the panel. |
| Plain words | 1 | Server's refusal words; "INV-… was already issued. Nothing more was done." (J10). |
| Feedback and state | 1 | Toast "INV-0001 issued · due 17 Dec 2026"; guard and warning kept (J9). |
| Correct data | ½ | J7: the PDF and detail print "Issued 3 Dec · Due 2 Dec" (finding 1); money figures right. |
| Error recovery | 1 | J5, J6, J9, J10 each recover without a second number or a second withdrawal. |
| Accessibility and screen sizes | 1 | axe 0 serious; 375/400/1024/1440 no sideways scroll; keyboard and focus return (K lines). |
| Speed | 1 | Detail with dialog ready in 0.43-0.45 s on my walk; LCP not measured separately. |
| Visual quality | ½ | Team right panel; "Due on receipt" has no chosen look (Nit 3). |
| Trust and sources | 1 | "Nothing moves unless you tick this. Unconfirmed: no counsel." on the trust words. |

## Screen-review scorecard (short)
D1-D16, D18, D19: met for this slice (concept-invoices (b) Issue dialog elements for part 1d, BR-10 actions only from `allowedActions`,
server authorisation 403, one number under the row lock, every Done-when line with a named check), except D9 data correctness
(finding 1). D17, D20: simulated only. BIC-01-BIC-20: met or N/A for a draft's dialog.

## Questions (left-out work, P-582)
* X-row (Lead named it): the write answers still on the UTC day: record payment (`money.ts:96`), credit notes (`:156`), PDF reads
  (`:182`, no status word printed), refunds, plans, write-offs, Pay from trust on an issued invoice (`trust/service.ts:317`).
* If finding 1 is resolved by a Lead line: an X-row "the invoice date (issuedOn) counts the firm's day" (facts, list, filters, PDF).
* Concept (b) parts left to FO-7s1 (invoice date as a field, "Due in N days" wording, the operating-details notice before issue) and
  the To-move line after paying from trust (FO-7s3b part 2), as the PR says.
Could not check: a real screen reader; an intended user's unaided walk (D17/D20 stay with the founder). Journey report kept in this
file (the caller named one file).

To fix before Approve: finding 1, or the Lead's one-line resolution (risky PR, REVIEW.md §5).

Fresh reviewer: Changes f2e12be5c7a021c5724e3699856f2993674d6104
