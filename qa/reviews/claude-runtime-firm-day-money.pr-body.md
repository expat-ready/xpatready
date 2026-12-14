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
* `reports/statement-document.ts`, `reports/send.ts`: the PDF prints each line on the firm's day; "As of" was already the firm's day.
* Web `client-money/exports`: the default period comes from the server (never the browser's clock or the UTC day); the form and the ready export say "days are your firm's, in <zone>" (was "days are cut in UTC").
* `tests/journeys/j_111.ts`: types the firm's day (the list's own `issuedOn`) for Exports, the statement and Invoices alike; the UTC-day workaround and its NOTE line are gone.

## Plan
1. API: exports, statement, PDF (done). 2. Web default period and copy (done). 3. The row's test, E15 in `tests/check_fo7r3_exports.ts`, and E2/E14 moved to the firm's day (done). 4. j_111 inside the 00:00 UTC to Toronto-midnight window (done, 01:11 UTC). 5. Mutation (done). 6. Reviewer on the head; breaker (money).

## Done when; stop after 3 tries
* The row's test: three invoices issued at 02:00 UTC on 6 Dec for a Toronto firm show on 5 Dec in Invoices, Exports and the statement alike → `tests/check_fo7r3_exports.ts` E15: "on 5 Dec, Invoices lists 3, the export holds 3 dated 2026-12-05 and the statement 3 invoice lines" (pass) and "on 6 Dec (the UTC day) none of the three shows in Invoices, the export or the statement" (fail case), plus the PDF prints each on 2026-12-05. 55/55, exit 0.
* A mutation (UTC day in Exports) FAILS it → below.
* j_111 stable between 00:00 UTC and the firm's midnight → run at 01:11 UTC on 14 Dec (firm's day 13 Dec): 19/19, exit 0; W4 detail `"firmDay":"2026-12-13","utcDay":"2026-12-14"`, listed 3 = exported 3; W3 export = statement for that day, CAD 120000 and USD 40000.
* The reviewer's Approve staged on the current head; full suites green.

Mutation: exports.ts the export's zone set to "UTC" (Exports on the UTC day) -> E15 "on 5 Dec, Invoices lists 3, the export holds 3 …" and "on 6 Dec (the UTC day) none … shows" fail, with E2 and E14 (5 failed, exit 1)

## Checks
* `tsx tests/check_fo7r3_exports.ts`: 55 passed, 0 failed, exit 0.
* j_111 on an isolated copy (`isolated.sh j111 4613`, AI_LIVE=off): 19/19, exit 0, at 01:11 UTC.
* `tsc --noEmit -p web`, `-p api`: exit 0.
* `run-suites.sh --changed origin/main..HEAD`: see the comment below (running).

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*, open PRs (titles and the files they touch: none touches client-money reports/exports or j_111), main's code (`EXPORT_ZONE`, `utc-day`, `Period cut in`) and qa/BUGS.md (QA-881 only, routed to this row); none.
Docs read: none (no new library API).
Card unchanged: the module card's frozen lines are untouched; the new route and the tests are in `api/src/client-money/MODULE.rows/QA881-FIRM-DAY-MONEY.md`.

On the demo: http://localhost:4400/money/exports as the Billing person: the form opens on this month in the firm's days and says "The days are your firm's, in America/Toronto"; a client's statement (Money › a client › Statement) for the same day holds the same invoices as Money › Invoices filtered to that day.

Cost: US$0 (live AI off, no model call). Context share: medium.

## Questions
None for the founder. Question for the tech lead (recommendation: no): the ready export's link end is still written in UTC ("17 Nov 2026, 23:10 UTC"); it is a time, not a day, and is labelled. Change it to the firm's zone in a later row only if asked.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowZ48jZeWSSpZtaw8W
