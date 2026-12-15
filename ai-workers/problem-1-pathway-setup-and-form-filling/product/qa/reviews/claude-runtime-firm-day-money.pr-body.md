Title: runtime: QA881-FIRM-DAY-MONEY (R1.111) — Exports and the client statement on the firm's local day (QA-881, P-1026)

Changed shared contract: none. No migration. One new read route, `GET /api/front-office/money/exports/period` (agent/billing:export).

## Explainer
What changed: Money › Exports and the client statement (on screen, as a PDF and as sent) now count days on the firm's own calendar (its time zone, `platform.time_zone`), as Money › Invoices already does. A date means the same day on every Money screen.
Why: QA-881 (P-1026, founder 14 Dec, "Firm's local day"). Before, for a Toronto firm, invoices issued at 02:00 UTC on 6 Dec were "6 Dec" in Exports and the statement but "5 Dec" in Invoices, every night between 00:00 UTC and the firm's midnight; that is also why j_111 failed every nightly.
What could break: (1) An export or statement for a period now holds a few hours' different records at each end than before (the firm's midnight instead of UTC midnight); totals still reconcile between the files and the statement (E1, E13 unchanged and green). (2) An export requested before this change keeps the zone its request named (UTC): its files are not recut. (3) The Exports form waits for one small read (`exports/period`) before it shows; if that read fails it says "Could not load the export form".

## What and why
Row **QA881-FIRM-DAY-MONEY** (runtime; R1.111; P-1026; bug QA-881), word for word from origin/claude/answers-bugs-records-1214 (reaching main with https://github.com/expat-ready/xpatready/pull/6986): "Money uses the firm's local day everywhere … Move Exports and statements to the firm's day."
* `reports/exports.ts`: the period's zone is the firm's (read at the request, stored in `request.json`, so a retried run cuts the same days); each file's header ends `Period cut in <zone>` (was `Period cut in UTC`); new `period()` gives the firm's zone and this month so far in the firm's days.
* `reports/statement.ts`: `from`/`to` are the firm's days (`at time zone <firm zone>`); a payment recorded by its day only (stored at that day's 00:00 UTC, `invoices/money.ts`) counts from that day's start in the firm's zone, so it stays on its own day, as the export's `paid` rule already did. `summary.ts` (sums per invoice, never cut by day) is unchanged.
* `reports/statement.ts`: each statement line carries `day`, its day on the firm's calendar; the statement panel (`statements/send-statement.tsx`) and the PDF (`statement-document.ts`) print it, never the UTC date of `at`. "As of" was already the firm's day.
* `reports/exports.ts`: rows within one day sort by their time of day in the same zone (breaker m1).
* Web `client-money/exports`: the default period comes from the server (never the browser's clock or the UTC day); the form says "Days are your firm's, in <zone>"; a ready export says "days are cut in <zone>" (true for one requested before this change too).
* Tests that typed the UTC day as "today" for a statement or export now type the firm's: `check_fo7r_statement.ts` (S3, S5), `check_fo7s5_statements_browser.ts`, `qa/qa_r111_walk.ts` (they read the form's server default).
* `tests/journeys/j_111.ts`: types the firm's day (the list's own `issuedOn`) for Exports, the statement and Invoices alike; the UTC-day workaround and its NOTE line are gone.

## Plan
1. API: exports, statement, PDF (done). 2. Web default period and copy (done). 3. The row's test, E15 in `tests/check_fo7r3_exports.ts`, and E2/E14 moved to the firm's day (done). 4. j_111 inside the 00:00 UTC to Toronto-midnight window (done, 01:11 UTC). 5. Mutation (done). 6. Reviewer on the head; breaker (money).

## Done when; stop after 3 tries
* The row's test: three invoices issued at 02:00 UTC on 6 Dec for a Toronto firm show on 5 Dec in Invoices, Exports and the statement alike → `tests/check_fo7r3_exports.ts` E15: "on 5 Dec, Invoices lists 3, the export holds 3 dated 2026-12-05 and the statement 3 invoice lines" (pass) and "on 6 Dec (the UTC day) none of the three shows in Invoices, the export or the statement" (fail case), plus the PDF prints each on 2026-12-05. 55/55, exit 0.
* A mutation (UTC day in Exports) FAILS it → below.
* j_111 stable between 00:00 UTC and the firm's midnight → run at 01:11 UTC on 14 Dec (firm's day 13 Dec): 19/19, exit 0; W4 detail `"firmDay":"2026-12-13","utcDay":"2026-12-14"`, listed 3 = exported 3; W3 export = statement for that day, CAD 120000 and USD 40000.
* The reviewer's Approve staged on the current head; full suites green.

Mutation: exports.ts the export's zone set to "UTC" (Exports on the UTC day) -> E15 "on 5 Dec, Invoices lists 3, the export holds 3 …" and "on 6 Dec (the UTC day) none … shows" fail, with E2 and E14 (5 failed, exit 1)
Mutation: statement.ts a line's day taken as the UTC date of `at` (the screen and PDF day) -> E15 "on 5 Dec … the statement 3 invoice lines" and "the statement's PDF prints each of the three on 2026-12-05" fail (2 failed, exit 1)

## Checks (round 2 code, 14 Dec 01:23-01:24 UTC, inside the 00:00 UTC to Toronto-midnight window)
* `check_fo7r3_exports.ts` 55/55, `check_fo7r_statement.ts` 46/46 (43/46 at a33afeba2: reviewer I2), `check_fo7r_statement_send.ts` 43/43, each exit 0.
* On one isolated copy (`isolated.sh qa881 4651`, AI_LIVE=off): j_111 20/20 (new: "W1 (QA-881): the statement on screen dates the three invoices on that same firm's day", shownDays 2026-12-13, UTC day 2026-12-14), `check_fo7s5_statements_browser.ts` 30/30, `qa/qa_r111_walk.ts` 24/24, each exit 0.
* `npm run typecheck`: no new type errors (15 known), exit 0. `graph.mjs --check` exit 0; `count-any` 413 = base.
* `run-suites.sh --changed` selects 517 suites (every browser suite: `send.ts` is a shared contract), so per /next §4 only the touched files' suites ran here; the PR's GitHub check runs the rest.

## Review round 1 (a33afeba2), answered
* Reviewer I1 / breaker M1 (the statement panel printed the UTC day): fixed: lines carry `day`, the panel and PDF print it; j_111 W1 and E15 check it; mutation above.
* Reviewer I2 (tests typed the UTC day): fixed in `check_fo7r_statement.ts`, `check_fo7s5_statements_browser.ts`, `qa/qa_r111_walk.ts`.
* Reviewer N1 (old exports read "your firm's, in UTC"): fixed: "days are cut in <zone>".
* Breaker M2 (payment entry checks "today" against the UTC day, `invoices/money.ts:104,131`): not fixed here, reason: payment entry (the API, the Record payment form, trust deposits, To move) is outside this row's Touch, and for every Canadian zone (all west of UTC) a date that is not in the firm's future is counted on the day typed (back-dated: stored 00:00 UTC, counted from the firm's midnight of that day; the UTC today: stored now, the same firm's day). Only a zone east of UTC, or typing the firm's tomorrow in the evening window, differs. Question for the tech lead below.
* Breaker m1 (rows within a day out of time order in the files): fixed (time of day in the period's zone). m2 (the link's end in UTC): kept, labelled UTC, comment corrected (the reviewer agrees). m3 (a zone written by SQL that the setting refuses gives 500): not fixed: reachable only past the setting's own check, and Money › Invoices already does the same.
* Reviewer P1, P2 (pre-existing): P2 is breaker M2 above; P1 (the trust ledger on a client's Money page shows the UTC day, `trust/party.tsx:39`) goes in the same follow-up.

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*, open PRs (titles and the files they touch: none touches client-money reports/exports or j_111), main's code (`EXPORT_ZONE`, `utc-day`, `Period cut in`) and qa/BUGS.md (QA-881 only, routed to this row); none.
Docs read: none (no new library API).
Card unchanged: the module card's frozen lines are untouched; the new route and the tests are in `api/src/client-money/MODULE.rows/QA881-FIRM-DAY-MONEY.md`.

On the demo: http://localhost:4400/money/exports as the Billing person: the form opens on this month in the firm's days and says "The days are your firm's, in America/Toronto"; a client's statement (Money › a client › Statement) for the same day holds the same invoices as Money › Invoices filtered to that day.

Cost: US$0 (live AI off, no model call). Context share: medium.

## Review round 2 (819c9fe2a, then d0a779dca: a rename of this file only)
* Reviewer: Approve d0a779dca (0 Important; journey score 9/10, the point off is the trust ledger's day, the follow-up below). Breaker: Approve d0a779dca (M1 fixed: panel = statement = PDF = export days in 30 period checks over 5 zones and both DST days; m1 fixed: 2,600 payments over 3 keyset pages in Toronto, Kiritimati and St_Johns on DST days, none lost or repeated; M2 reason accepted for Canadian zones).
* Left as Nit/Minor, order within one day only (days, sums and paging right): reviewer N2 = breaker r2-b (a day-only payment sorts at 00:00 UTC's local time in the export file, first in the statement) and breaker r2-a (on a fall-back day the repeated hour sorts by wall-clock text). Both go in the follow-up row below.
* Reports: `product/qa/reviews/claude-runtime-firm-day-money.review.md`, `….break-report.md`.

## Follow-up (tech lead, Lead 9, 02:49 UTC, 14 Dec: "agreed. Keep this PR to its Touch")
One runtime row under P-1026, shaped by the Answers Lead: **"Payment entry and the trust ledger on the firm's day"** (size S): `invoices/money.ts:104` and `:131`, the Record payment form, `to-move/page.tsx`, `trust/party.tsx:39`, plus the export's order within one day (reviewer N2, breaker r2-a and r2-b).

## Questions
None for the founder. Question for the tech lead: payment entry still uses the UTC day as "today" (`invoices/money.ts`, the Record payment form, `to-move/page.tsx`) and the client's trust ledger prints the UTC day (`trust/party.tsx`). Recommendation: one follow-up runtime row under P-1026, "Payment entry and the trust ledger on the firm's day", Size S, also taking the export's order within a day (N2/r2-b, r2-a); no Canadian zone counts a non-future day wrong today.
Question for the tech lead (recommendation: no): the ready export's link end is still written in UTC ("17 Nov 2026, 23:10 UTC"); it is a time, not a day, and is labelled. Change it to the firm's zone in a later row only if asked.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowZ48jZeWSSpZtaw8W
