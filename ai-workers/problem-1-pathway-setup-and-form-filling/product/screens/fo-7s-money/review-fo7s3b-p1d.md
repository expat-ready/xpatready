# Review: FO-7s3b part 1d, the Issue dialog with "Pay CAD X from trust now" (PR #4739)

Head reviewed: `2859ef498d81106256be6ab3d67408d55d6b38c9` (branch `claude/runtime-fo7s3b-issue`), the full diff `origin/main...2859ef498`.
Round 1 for this reviewer (full head). Risky PR: it touches money (REVIEW.md §5). Reviewer did not build it.

**2 Important, 2 Nit, 0 Pre-existing**

Verdict: **Ship after fixes** (Changes). The trust tick itself is right: unticked by default (Lead 5), the lower of available and
the total (AG-6-68 r3, the trust rule "never more than held"), the server decides every limit under its lock, and a refusal rolls
the issue back. Copilot (b) (dialog unmounted on refetch) is fixed. Copilot (c) (the day) is fixed inside the issue route but
leaves the reads on another day (Important 1). Copilot (a) (retry after an unknown outcome) is fixed only while the dialog stays
open (Important 2).

## Check run (own isolated copy `rv7s3d` on :4768, `AI_LIVE=off PLATFORM_IDENTITY=local`; stopped after)
* `npx tsx tests/check_fo7s3d_issue_browser.ts 4768 xr_studio_rv7s3d`: **29/29 passed**, exit 0 (07:39 UTC, 3 Dec; I7 ran with the
  firm in Pacific/Pago_Pago, firm day 2 Dec, UTC day 3 Dec).
* My own walk afterwards on the same copy (browser plus API plus database): the results below.

## Findings
**1. Important: an invoice issued "Due on receipt" reads "Overdue" at once when the firm's day is behind UTC's** (bug class: mixed day basis).
`api/src/client-money/invoices/money.ts:60` and `:72` now set the due date from the firm's day (`firmDay`, Lead 6), but every
status read still counts the UTC day: `reads/invoices.ts:144` (detail, `invoiceFacts(…, dayOf(now))`), `reads/invoices.ts:124` with
`reads/status-sql.ts:36` (list and the `overdue=true` filter), `card/pay.ts:99/120/177` (the client's pay door) and
`reports/metrics.ts` (Overdue total, ageing). Evidence: INV-0007, issued by the check's I7 "Due on receipt" (due 2026-12-02,
the firm's day), read back straight away: `GET …/invoices/:id/detail` gives `statusWord: "Overdue"`, and `GET …/invoices?overdue=true`
lists only INV-0007. With the Sample default zone America/Toronto this happens to every "Due on receipt" invoice issued after
19:00 (20:00 in summer) until midnight, every evening: a just-issued invoice shows Overdue to staff, to the client's pay door and in
the Overdue report. The same detail answer also disagrees with itself: `today` (line 156, firm's day) says the date has not passed,
while the status word (line 144, UTC) says Overdue. Before this PR the route and the reads both used the UTC day, so they matched.
Inside the issue route itself nothing is harmed: `facts` and `applyTrust`'s `today` only feed the status word at issue
(`invoiceFacts`), now on the same basis as the due date; usual terms (N ≥ 1 day) cannot read Overdue at issue.
Fix: count the status word with the same day as the due date. Either the reads' `today` becomes `firmDay(tx, firmId, now)` (the
`utc-day` sites are already marked "zone not read yet"), or the Lead resolves it with a one-line reason and an X-row for that
read change. On a risky PR one of the two is needed before Approve. Fixes the root cause only if the reads change.

**2. Important: the "no answer" guard is lost when the dialog is closed and opened again** (bug class: client guard bypass; Lead 6's ruling on Copilot (a)).
`web/src/modules/client-money/invoices/issue-dialog.tsx:51`: the open effect runs `setUnsure(false)` on every opening. Walked: POST
`…/issue` aborted → "No answer yet … Issue stays off" and Issue disabled (good); Cancel, then "Issue invoice…" again → no warning,
Issue enabled, no read made. Lead 6's rule is "else Issue stays off until Check again". The server still refuses a second issue
(row lock plus `ISSUED`, `money.ts:63`), so no second number and no second trust withdrawal, but if the lost request did issue, the
retry shows **"Not issued"** over "This invoice is already issued (INV-…)" (`issue-dialog.tsx:99-104` puts a 409 `ISSUED` under the
"Not issued" title; walked with a second tab: the dialog said "Not issued | This invoice is already issued (INV-0009). Nothing was
changed."). That is the wrong answer about money that Copilot (a) was raised for, possibly after trust money moved. Fix: keep
`unsure` across close (or, on opening while unsure, run `check(false)` first), and treat code `ISSUED` like `check`'s already-issued
path ("INV-… was already issued. Nothing more was done.", refresh, close). Add an I9 line: unknown outcome → close → reopen → Issue
still off. Root cause, not symptom, if both parts are done.

**3. Nit: stale "UTC day" comments** (bug class: stale comment). `web/src/modules/client-money/invoices/contract.ts:47` and
`issue-dialog.tsx:38` say `today` is "a UTC day"; since 68b268066 it is the firm's day (Lead 6). Fix: say "the firm's day (firmDay)".

**4. Nit: "Check again" sits inline after the sentence** (bug class: layout). `issue-dialog.tsx:117`: at 1440 px the button wraps
mid-line after "until it is checked." (screenshot `issue-unsure.png`, reviewer's scratchpad). Fix: put text and button in a column
(`flex flex-col gap-2`), as the uncleared-cheque notice does.

## Rulings checked
| Ruling | Result |
|---|---|
| Tick unticked by default (Lead 5) | Met: `issue-dialog.tsx:51` `setTick(false)`; I3 proves nothing moves when left alone; mutation listed. |
| Firm's day via `localDate(firm zone, clock.now())` (Lead 6) | Met in the issue route and the hint (`facts.ts` `firmDay`, I7 with three different zones); the reads are not (Important 1). |
| No answer → read again, "already issued" and close, else Issue off until "Check again" | Met while open (I9); lost on reopen (Important 2). |
| Dialog stays mounted while open | Met: `detail.tsx` `\|\| issuing`; the success toast and close happen after the read drops ISSUE. |

## Journey test (reviewer, 3 Dec 2026): 8/10, pass
Journeys (Billing person unless named): J1 issue a draft as it stands (I2); J2 issue and pay from trust, ticked (I3); J3 leave the
tick alone (I3); J4 lower the amount, then over the limit (I4); J5 money gone first, then issue without trust (I5); J6 uncleared
cheque, "Issue anyway", changed amount (I6); J7 "Due on receipt" in a firm zone behind UTC, then read the invoice back (I7 plus my
read: Overdue); J8 Case Officer, wrong role (I1, 403); J9 no answer, close, reopen (mine: guard lost); J10 two tabs, issued in the
other first (mine: "Not issued" over "already issued"). Data underneath: one number and one `invoice.issued` audit line per issue,
withdrawals exactly as ticked (check's SQL reads).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1–J6 issue with one number; trust moves only when ticked. |
| Next step obvious | 1 | One primary "Issue invoice…" on a draft; one Issue in the panel. |
| Plain words | ½ | "Not issued" title over "already issued" (J10, Important 2). |
| Feedback and state | ½ | Just-issued invoice shows Overdue (J7, Important 1). |
| Correct data | ½ | Status word and Overdue report wrong in the firm's evening (Important 1); money figures right. |
| Error recovery | ½ | Unknown outcome recovers while open; lost on reopen (J9). |
| Accessibility and screen sizes | 1 | axe 0 serious; 375/1024/1440 no sideways scroll; keyboard path, focus return (K lines). |
| Speed | 1 | No wait over 1 s seen on the walk (LCP not measured separately). |
| Visual quality | 1 | Team right panel; one inline-button Nit (4). |
| Trust and sources | 1 | "Unconfirmed: no counsel" on the trust words; refusals in the server's words. |

## Screen-review scorecard (short)
D1–D16, D18, D19: met for this slice (concept (b) elements built for part 1d, words per concept, BR-10 actions from `allowedActions`,
server authorisation 403, one number under a lock, each Done-when line with a named failing test and listed mutations), except D9 data
correctness (Important 1) and D11 error states (Important 2). D17, D20: simulated only. BIC-01–BIC-20: met or N/A for a draft's
dialog; BIC-11 one primary per status met (Draft: Issue invoice…).

## Questions (left-out work, P-582)
* Concept (b) parts left to FO-7s1 (named in the PR body): invoice date as a field, "Due in 14 days" with the firm's N, the
  operating-details notice with a link to Getting paid before issue. The Lead adds or confirms the FO-7s1 X-row.
* If Important 1 is resolved by a Lead line instead of a fix: an X-row "client-money reads count the firm's day" (list, detail,
  pay door, reports).
* "A To move line" after paying from trust (concept-trust (e)) waits for FO-7s3b part 2, as the PR says.

Could not check: a real screen reader; an intended user's unaided walk (D17/D20 stay with the founder).

Reviewer: Changes 2859ef498d81106256be6ab3d67408d55d6b38c9
