# Break report: claude/runtime-firm-day-money @ a33afeba2a7cfcabd0afec998d9daaf3b5e30acc

The change: QA-881 / P-1026. Money › Exports (CSV files) and the client statement (JSON, PDF, sent) cut periods and print days in the firm's time zone (platform.time_zone).
How I tested it: a scratch copy of the harness in `tests/check_fo7r3_exports.ts`, saved as `/tmp/claude-0/s/370641491601/scratchpad/brk.mts`. It ran a scratch database `xr_studio_brk881_<pid>` on 127.0.0.1:54329, which was dropped at the end. It called the real routes through Nest. I did not use port 4400, made no model calls and edited no app code.
Run logs: `/tmp/claude-0/s/370641491601/scratchpad/run2.txt` (full sweep) and the later SKIPA runs.

## Findings

### M1 (Major): the "Send statement" panel still prints the UTC day, so its preview disagrees with the PDF and email it sends
- **Where:** `web/src/modules/client-money/statements/send-statement.tsx:16`: `const at = (iso: string) => day(iso.slice(0, 10));`. The diff does not touch this file.
- **Why it is new:** before this change the API cut periods in UTC and the panel printed UTC days, so the two matched. The API now cuts by the firm's day and the PDF prints it (`statement-document.ts` `localDate(zone, …)`). The panel still slices the UTC date out of `at`.
- **Steps:**
  1. Toronto firm. Issue an invoice at 23:59:59.999999 local on 2025-03-08, which is 2025-03-09 04:59Z.
  2. Open the statement with `from=2025-03-08&to=2025-03-08`.
- **Expected:** the panel shows the line on 8 Mar, as the PDF does.
- **Actual:** the API returns the line (the period is right) and the PDF prints `2025-03-08`. The panel's day column (`at.slice(0,10)`) shows **2025-03-09**, a day outside the period the user picked.
- **Size:** the same mismatch happened in every zone tested. The panel and the firm's day differed in 22 of 30 period checks:
  - Toronto, both daylight-saving change days (2025-03-09 and 2025-11-02)
  - Pacific/Kiritimati: every morning line before 14:00 shows the day before
  - Pacific/Pago_Pago
  - America/Santiago, 2025-09-07
- **Evidence:** run2.txt, the lines `FAIL (a-screen) …`. For example: `Kiritimati 2025-06-16..2025-06-16: screen=[2025-06-15,2025-06-15]` against `pdf=[2025-06-16,2025-06-16]`.
- **Effect:** the panel is described as previewing "the statement the client gets". Staff check one list of dates and the client receives another.

### M2 (Major; the cause is outside the diff, but it breaks P-1026 and item (b)): a payment "received on" a day is counted on the wrong firm day when that day is the UTC today
- **Where:** `api/src/client-money/invoices/money.ts:104` checks the received day against the UTC today: `today = dayOf(now)`, and refuses `receivedOn > today`. Line 131 then stores the payment at `now` when `receivedOn === today`, and at `00:00Z` otherwise. Both the statement and the export now read that stored time in the firm's zone.
- **Case 1: Kiritimati, a past day lands on today.**
  - Clock: 2026-12-10T18:00Z, which is the firm's 11 Dec, 08:00.
  - Steps: POST a payment with `receivedOn: "2026-12-10"`.
  - Result: 201, stored at `now`. The statement and the export both count it on **11 Dec**. A statement for 10 Dec shows 0 lines and the export for 10 Dec has 0 rows.
- **Case 2: Kiritimati, today is refused.**
  - Steps: same clock, `receivedOn: "2026-12-11"`, which is the firm's today.
  - Result: 422 "can't be in the future".
- **Case 3: Toronto, a future day is accepted and lands on today.**
  - Clock: 2026-12-11T02:00Z, which is the firm's 10 Dec, 21:00.
  - Steps: POST with `receivedOn: "2026-12-11"`, which is the firm's tomorrow.
  - Result: 201, counted on **10 Dec** in both the statement and the export.
- **What held:** `receivedOn: "2026-12-10"` at that same Toronto moment is correct on 10 Dec in both.
- **Evidence:** the `(b)` lines in the last run, for example: `Kiritimati … received on 2026-12-10: POST 201 stored 2026-12-10 13:00:00.172-05; on 2026-12-10: statement 0, export 0`, with the statement's payment firm days `["2026-12-11"]`.
- The export and the statement agree with each other here; both are wrong about the day the user entered. The fix probably belongs in a follow-up row on payment recording, but this change's claim that "money uses the firm's local day everywhere" does not hold until it is fixed.

### m1 (Minor): inside one firm day, export rows are sorted by UTC time of day, not in time order
- **Where:** `api/src/client-money/reports/exports.ts:199`. The sort key `T()` is the firm's counted day followed by the **UTC** time of day.
- **Steps:**
  1. Toronto firm. Record two payments on 2025-04-10: one at 09:00 local, one at 21:00 local (01:00Z the next day).
  2. Export PAYMENTS for 2025-04-10.
- **Actual:** the file lists `["EVENING","MORNING"]`. The statement for the same day lists `["MORNING","EVENING"]`.
- **Impact:** paging stays complete because the key is deterministic, and the sums and days are right. Only the row order within a day is off, and it now disagrees with the statement.

### m2 (Minor): the Exports screen still states link expiry in UTC, while the period text now names the firm's zone
- **Where:** `web/src/modules/client-money/exports/contract.ts:54-56`. `whenWords` prints "…, HH:MM UTC" and keeps a comment saying UTC is "the zone the export's period is cut in". That comment is now false.
- **Effect:** the same sentence on `page.tsx:81` reads "Links expire 17 Dec 2026, 23:10 UTC … days are your firm's, in America/Toronto", mixing two zones.

### m3 (Minor; only reachable by direct SQL, and it predates this change for Money › Invoices): a bad stored zone value gives a bare 500
- **Steps:** store one of these values in `platform_firm_setting` for `platform.time_zone`:
  - `Mars/Olympus`
  - `america/toronto` (wrong capitals)
  - `EST5EDT`, a real IANA name that the setting's own check refuses
  - `+05:00`
  - JSON `42`
- **Result:** `readSetting` throws (`settings.ts:91`), so these all answer `{"statusCode":500,"message":"Internal server error"}`:
  - GET exports/period
  - GET statement
  - statement.pdf
  - POST exports
  - the Invoices list
- **Effect:** the statement and the exports did not read the zone before this change, so they now share that failure. The exports screen shows "Could not load the export form" with no reason.
- The PostgreSQL and Intl zone lists matched for every name the setting's check accepts. Of 438 names, the only one Intl knows and PostgreSQL does not is `SystemV/EST5`, and the check refuses it. So a value that passes the check never reaches `at time zone` unknown.

## What held
- **(a) Reconciliation.** For one client, five kinds of fact were placed on and around the firm's midnights:
  - an invoice at 23:59:59.999999 local, and one at 00:00 local
  - a payment by day only, a payment at 23:59:59.999999, and a payment by day only before its invoice
  - a refund at 00:00 local, a credit note before the invoice's issue, and a write-off at 00:00:00.000001

  This was run in Toronto (2025-03-09 and 2025-11-02), Kiritimati (+14), Pago_Pago (−11) and Santiago (2025-09-07, a day with no local midnight). For all 30 periods (single days, three-day spans, seven-day spans):
  - The export's sums equalled the statement's closing − opening (for example 61700 = 61700).
  - The days on export rows (counted_on), on statement lines (firm day of `at`) and on PDF lines matched exactly.
  - Every header said `Period cut in <zone>`.
- **(b)** Day-only payments are counted on their own day, and early payments on the issue day, in both the export and the statement (except the M2 case).
- **(c)** Statement keyset paging: walking pageSize=1 matched one page of 200, with the same lines, order and running balances. Checked for everything, for a 4-day period and for a 1-day period, in Kiritimati with day-only payments.
- **(d)** GET exports/period:
  - no session gives 401; a role without `agent/billing:export` gives 403
  - each firm sees its own zone (A Kiritimati, B Pago_Pago, with B's `to` one day behind)
  - `/period/invoices.csv` gives a 404 "no such export"; `period` is never read as an export id
  - `/PERIOD`, `/period/` and `?x=1` answer the same 200, which is harmless
- **(e)** An export whose request.json says zone "UTC" ran, reported `zone: "UTC"`, kept the header "Period cut in UTC" and cut by UTC days.
- **(f)** Changing the zone between the request and the run: the export keeps the zone from its request (Toronto). Posting the same id again after the change answers the original. These values all worked end to end: `UTC`, `Etc/GMT+12`, `Etc/GMT-14`, `US/Eastern`.

Breaker: Changes a33afeba2a7cfcabd0afec998d9daaf3b5e30acc

## Round 2 (819c9fe2a, then d0a779dca)
Scope: only `git diff a33afeba2..819c9fe2a`. d0a779dca differs from 819c9fe2a only by a rename of the PR body file to `product/qa/reviews/` (100% similarity, checked), so this verdict covers it too. Harness: `/tmp/claude-0/s/370641491601/scratchpad/brk2.mts`, the round 1 harness with the panel check now reading `l.day` plus the new m1 blocks. Log: `/tmp/claude-0/s/370641491601/scratchpad/r2run.txt`, 77 passed and 3 failed; the 3 failures are the M2 cases, which were expected. Scratch DBs were dropped. I did not use port 4400 and edited no app code. The builder's `check_fo7r_statement.ts` (46/0) and `check_fo7r3_exports.ts` (55/0) also pass.

- **M1 (the statement panel printed the UTC day): fixed.**
  - What changed: each line now carries `day`, set with `localDate(zone, at)` (`statement.ts:225`). The panel prints `day(l.day)` (`send-statement.tsx:55`) and the PDF prints `l.day`. `statementData` lost its `zone` parameter, and its one caller (`send.ts:142`) was updated.
  - Re-run: all 30 period checks across 5 zones and DST days now agree on panel = statement = PDF = export (they disagreed in 22 of 30 in round 1). The sums still reconcile.
- **m1 (rows within a day out of time order): fixed.** Paging stays complete, but two small order issues remain (below).
  - Paging test: 2,600 payments in one firm day, spread over 3 keyset pages of 1,000, every 7th sharing an instant. Zones: Toronto on the fall-back day (2025-11-02), Toronto on the spring-forward day (2025-03-09), Kiritimati, and St_Johns on its half-hour fall-back day.
    - Every run exported 2,600 rows, 2,600 unique, all counted on the day.
    - None was lost or repeated at a page edge, and none came out of order across a page edge.
  - Real-time order: no inversions on the spring-forward day or in Kiritimati. The 4-row case from round 1 now reads MORNING, EVENING, as the statement does.
  - Residual r2-a (Minor): on a fall-back day the repeated hour sorts by local clock text. Toronto shows 14 inversions in 2,600 rows, for example `06:01:09Z` placed before `05:04:36Z`; St_Johns shows the same. Cause: `exports.ts:200` `T()` uses wall-clock time, which is the same text for both 01:xx hours. This is one hour a year, and the rows and sums are unaffected.
  - Residual r2-b (Minor): a payment recorded by its day only is stored at 00:00 UTC. In the export it sorts at that instant's local time, 20:00 the evening before in Toronto (16:00 or 17:00 in Vancouver). The statement lists it first in the day.
    - Example, Toronto 2025-04-10. Export: `T0600, EARLY-ON-ISSUE, T0800, DAYONLY-10, T2030`. Statement: `DAYONLY-10, T0600, EARLY-ON-ISSUE, T0800, T2030`.
    - Every Canadian firm sees this for every day-only payment. It affects order within a day only; days and sums are right.
- **M2 (payment entry uses the UTC day as "today"): I accept the reason for Canadian zones.**
  - Re-run: Toronto at 2026-12-11T02:00Z, the firm's 10 Dec at 21:00, `receivedOn` 2026-12-10, counted on 10 Dec in both the statement and the export (PASS). Reasoning for every zone west of UTC:
    - Mornings: a typed today is stored at `now`, which falls on the firm's today.
    - Evening window, when the UTC date is already tomorrow: a typed firm today is stored at 00:00Z of that date, and `paid()` counts it on the UTC date, which is the day typed.
    - Back-dated entries: also stored at 00:00Z, so the same rule counts them on the day typed.
  - So no non-future day is miscounted in any Canadian zone; Newfoundland (-03:30) follows the same reasoning.
  - Still true:
    - In the evening window, the firm's tomorrow is accepted and counted as today (Toronto case: 201, counted on 10 Dec). The UTC code already accepted that date before this change.
    - The two Kiritimati cases still fail; that zone is non-Canadian but can be set.
  - Payment entry is outside this item's Touch, so the follow-up row the builder proposes is the right place for it.
- **m2: kept and accepted.** The link's end is a moment, labelled UTC, and the comment is now accurate. The old "days are your firm's, in UTC" copy is now "days are cut in <zone>", and the start form names the firm's zone.
- **m3: not fixed, still reproduces.** Bad zone values written by SQL still give 500 on all 5 routes. I accept the reason: the value is only reachable by bypassing the setting's own check, and Invoices behaves the same.

**What held in round 2:**
- **Reconciliation:** export = statement = PDF = panel days, in all 5 zones.
- **Statement paging:** walking `pageSize=1` gave the same lines as one page of 200, in 3 periods.
- **Period endpoint:**
  - no session gives 401; the wrong role gives 403
  - each firm sees its own zone
  - `/period/invoices.csv` gives 404
- **Old exports cut in UTC:** they keep UTC.
- **Zone changed after the request:** the export keeps the zone from its request.
- **Same id posted again:** answers the original.

New findings this round: r2-a and r2-b, both Minor. No Blocker or Major remains inside the diff.

Breaker: Approve d0a779dca8e86e81221fde31ec5ffb3b73183e19
