# Review: claude/runtime-firm-day-money, round 1

Head reviewed: a33afeba2a7cfcabd0afec998d9daaf3b5e30acc (diff `origin/main...a33afeba`). Row QA881-FIRM-DAY-MONEY (R1.111, P-1026, QA-881).
This PR is risky because it touches money (REVIEW.md §5).

**2 Important, 1 Nit, 2 Pre-existing**

## What I ran (at 01:14 to 01:17 UTC on 14 Dec, inside the window from 00:00 UTC to Toronto midnight)
* `tests/check_fo7r3_exports.ts`: 55 passed, 0 failed, exit 0.
* `tests/check_fo7r_statement_send.ts`: 43 passed, 0 failed, exit 0.
* `tests/check_fo7r_statement.ts`: **43 passed, 3 failed, exit 1** (see I2). The same file on `origin/main` at 01:15 UTC: 46 passed, 0 failed.
* `tests/journeys/j_111.ts` on an isolated copy (`isolated.sh rvj111 4437`, AI_LIVE=off, PLATFORM_IDENTITY=local): 19/19, exit 0. W4 detail `"firmDay":"2026-12-13","utcDay":"2026-12-14"`. My journey score is 8/10: the walk is stable in the window, but its W1 screenshot shows I1 and none of its checks catches it.

## Checked and found sound
* **Zone cuts.** `statement.ts:209-210` now cuts the period at `(day::timestamp at time zone <zone>)`, which is the same boundary as the export's `pageSql` (`exports.ts` INVOICES `issued_at >= from::date::timestamp at time zone Z`, and `(t at time zone Z)::date` for the other kinds). The zone is bound as a parameter (`::text`), not spliced into the SQL.
* **Day-only payments.** In `ledgerCtes`, `recv` moves a payment stored at 00:00 UTC to the start of that day in the firm's zone (`statement.ts:214`). It then goes through `greatest(recv, issued_at)`. For every combination of issue day and received day, this gives the same day as the export's `greatest(paid(received_at), day(issued_at))` with `paid` = the UTC date for a 00:00 UTC stamp. I checked zones west of UTC (Toronto) and east of it (Tokyo). `summary.ts` passes no zone, so it keeps `received_at`; that is harmless because it only sums per invoice.
* **Keyset cursors.** In the statement, `k` and `r` are written as UTC text (`to_char(... at time zone 'UTC')`) and read back with `::timestamp at time zone 'UTC'`, so the round trip is the same even though `k` for a day-only payment moved. In the export, the cursor is untouched.
* **Exports and statement reconcile.** E13 (whole period) and E15 (one day) are green, and j_111 W3 is green in the window.
* **Old manifests.** `Manifest.zone` was always stored and `answer()` already returned `zone`. An old `request.json` with `"UTC"` still parses, still cuts in UTC, and its header still reads `Period cut in UTC` (`headerOf`). The web `ExportState.zone` is required, and every manifest has it.
* **`GET exports/period`.** It is declared before `:id` (`export-routes.ts:17`) and needs `agent/billing:export`. The 403 without that key is tested (E15 fail). It takes the firm from the session.
* **Web.** The default period comes from the server. The form waits for it and shows "Could not load the export form" if it fails, and it is keyed by zone. `tsc` is green per the PR body; I did not rerun it.
* **Mutation.** The PR body says that cutting Exports in UTC fails E15, E14 and E2. The E15 assertions (5 Dec holds 3, 6 Dec holds none, the PDF prints 2026-12-05) would each go red under a UTC cut, so I accept the claim.

## Findings

**I1. Important: the on-screen statement still prints the UTC day.** Bug class: wrong time zone in the UI.
`web/src/modules/client-money/statements/send-statement.tsx:16` has `const at = (iso: string) => day(iso.slice(0, 10));`, which takes the UTC date of the line's `at`. In the row's own case (issued 02:00 UTC on 6 Dec, Toronto firm), the statement preview for the period 5 Dec–5 Dec lists the three invoices dated "6 Dec 2026", while Invoices, the export and the PDF say 5 Dec.

The j_111 run above shows it. Its W1 screenshot (`product/screens/J-111/w1-statement-1440.png`, ignored by git) shows "14 Dec 2026" on INV-0001/0002/0003 and on the payment. The Invoices list gives those invoices `issuedOn` 2026-12-13.

Two texts say this should already work:
* The row says "show on 5 Dec in Invoices, Exports and the statement alike".
* The PR body says "the client statement (on screen, as a PDF and as sent)".

Only the PDF was fixed (`statement-document.ts:45`).

Fix:
1. Have the statement read return each line's firm day. Either add a per-item `on` (`to_char(run.at at time zone <zone>, 'YYYY-MM-DD')`) or return `zone` and format with it.
2. Print that day in `send-statement.tsx`.
3. Add an assertion that the preview shows the firm's day. One option is in `check_fo7s5_statements_browser.ts`, with an invoice moved to 02:00 UTC. Another is a j_111 W1 check that the line dates equal `issuedOn`.

**I2. Important: `check_fo7r_statement.ts` now fails every night between 00:00 UTC and the firm's midnight.** Bug class: test day taken from the UTC clock.
`tests/check_fo7r_statement.ts:135` sets `today = dayOf(new Date())` (UTC). Now that the statement cuts on the firm's day, the checks that use "today's period" find no lines in the window:
* S5 "today's trust lines show 100.00 then 153.00" gets `{"e1":[],"e3":[]}`.
* S3 "today's period: opening 0 + its lines = closing" fails.
* S3 "an empty period … opening = closing" fails.

The run was exit 1 at 01:15 UTC; main was 46/46 at the same minute. This is the same nightly instability the row exists to remove, moved from j_111 into this suite. CI only misses it because it does not run in that window.

Fix: take the test's today, yesterday and tomorrow from the firm's day (`localDate(await firmZone(...), now)` or `firmDay`). Then rerun the file inside the window.

The same class is in two more places. I read them but did not run them:
* `tests/check_fo7s5_statements_browser.ts:240` types the UTC month for "this month's Payments file has rows". This fails between 00:00 UTC and Toronto midnight on the 1st.
* `tests/qa/qa_r111_walk.ts:121` exports the UTC `today` and expects this run's records in it.

Move both to the firm's day, or to the server's `exports/period`.

**N1. Nit: old exports claim UTC is "your firm's".** Bug class: misleading copy.
`web/src/modules/client-money/exports/contract.ts:415` with `page.tsx:81`: an export requested before this change (zone `UTC`) shows "days are your firm's, in UTC". A neutral wording, for example "days are cut in <zone>", would be true for both old and new exports.

**P1. Pre-existing: the trust ledger on a client's Money page shows the UTC day.** Bug class: wrong time zone in the UI.
`web/src/modules/client-money/trust/party.tsx:39` formats with `timeZone: "UTC"`. The W1 screenshot shows "Dec 14, 2026" for a deposit made on the firm's 13 Dec. This is outside this row (Exports and statement); log it for a later row under P-1026.

**P2. Pre-existing: recording a payment checks against the UTC day.** Bug class: UTC day used for a firm rule.
`api/src/client-money/invoices/money.ts:104` sets `today = dayOf(now)` (UTC). That value is used for the "can't be in the future" check, and to decide whether a payment is stored at `now` or at 00:00 UTC. For a firm east of UTC, today's payment is refused before UTC midnight.

## Questions (left-out work, P-582)
* The trust ledger screen (P1) and payment recording (P2) are not yet on the firm's day. P-1026 says "everywhere", so each needs a row.
* Builder's question about the link-end time in UTC: I agree with "no", since it is labelled.

Reviewer: Changes a33afeba2a7cfcabd0afec998d9daaf3b5e30acc

---

# Review: claude/runtime-firm-day-money, round 2 (diff only, P-277)

Diff read: `git diff a33afeba2..819c9fe2a` (code, tests, row file, PR body), then `819c9fe2a..d0a779dca`. The second diff only renames the PR body file from `qa/reviews/` to `ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reviews/`, with 100% similarity and no content change. So the verdict covers **d0a779dca8e86e81221fde31ec5ffb3b73183e19**. This is a risky PR (money, REVIEW.md §5), so LR-133 applies: every Important must be fixed or resolved with a reason.

**0 Important, 1 Nit, 0 Pre-existing**

## What I ran (14 Dec, 01:33 to 01:40 UTC, inside the window from 00:00 UTC to Toronto midnight; the firm's day is 13 Dec)
* `tests/check_fo7r3_exports.ts`: 55 passed, 0 failed, exit 0.
* `tests/check_fo7r_statement.ts`: **46 passed, 0 failed, exit 0**. In round 1, at the same hour, this file had 3 failures.
* `tests/journeys/j_111.ts` on an isolated copy (`isolated.sh rvr2 4438`, AI_LIVE=off, PLATFORM_IDENTITY=local; stopped after the run and its database dropped): 20/20, exit 0.
  * New W1 check: `shownDays ["2026-12-13" x3]`, `today 2026-12-13`, `utcDay 2026-12-14`.
  * W4: `firmDay 2026-12-13`, `utcDay 2026-12-14`, listed 3 = exported 3.
* Scratch Postgres 127.0.0.1:54329. Port 4400 was not used and there were no model calls.

## Earlier findings, checked
* **I1 / breaker M1 (the statement panel printed the UTC day): fixed, root cause.**
  * `statement.ts` `read()` now gives each line `day: localDate(zone, at)`. Here `at` is the line's counted moment: `greatest(recv, issued_at)`, where `recv` has already been moved to the firm's midnight for a day-only payment. So `day` is the day the period cuts the line by, including for day-only and early payments.
  * `send-statement.tsx:55` prints `day(l.day)` and drops the `iso.slice(0,10)` helper.
  * `statement-document.ts:44` prints `l.day`, the same field, so the screen and the PDF cannot drift apart.
  * The web contract `Line` requires `day`.
  * Guarded by:
    * E15, where `stInv` now counts only lines whose `day` is `2026-12-05`
    * j_111 W1, which reads `data-statement-day` and compares it with the Invoices list's `issuedOn`
    * the builder's mutation, which takes the line day as the UTC date of `at` and makes 2 checks fail
  * The W1 screenshot now shows "13 Dec 2026" on INV-0001/0002/0003 and on the payment.
* **I2 (tests typed the UTC day): fixed.**
  * `check_fo7r_statement.ts:135` takes `today` from `firmDay(db, A, now)`, and yesterday and tomorrow are calendar shifts of it.
  * S5's `today0` is the firm's midnight. It is hard-coded to `America/Toronto`, which is the setting's default (`settings.ts:221`) and firm A's zone.
  * `check_fo7s5_statements_browser.ts:240` and `qa/qa_r111_walk.ts:124` read the form's server default (`GET exports/period`). I did not run them; the builder reports 30/30 and 24/24 on an isolated copy.
  * Shown green inside the window by my run above.
* **N1: fixed.** `cutWords` now reads "days are cut in <zone>", which is true for an old UTC export too. The start form says "Days are your firm's, in <zone>".
* **Breaker m1 (export row order within a day): fixed for timed rows** (see N2 for one remaining case).
  * Keyset paging is still consistent. `T()` builds `k` with the same bound `$Z` in the WHERE `(k, id) > (after.k, after.id)` and in the ORDER BY.
  * The zone is read once from `request.json` for the whole export, so every page and every retried run uses the same `k`.
  * `(k, id)` is still a total order: k starts with the counted day, and id breaks ties, including the repeated hour when clocks go back.
  * An export requested on main has zone `UTC`, so its `k` is byte-identical to before and a resumed one keeps its cursor.
  * INVOICES (issued_at) and TRUST_LEDGER (seq) keys are unchanged.
* **Breaker M2 (payment entry checks "today" against the UTC day): accepted as resolved for this PR (LR-133), with this reason.** The cause is `invoices/money.ts:104,131`, which this diff does not touch and which is outside the row's Touch (my round-1 P2). This PR changes no payment's stored time. It only reads the stored time on the firm's day, and the breaker found the export and the statement agree with each other. The builder raises a follow-up row to the tech lead under P-1026 ("Payment entry and the trust ledger on the firm's day", Size S), and P1 goes in the same row. **That row must exist before P-1026 is called done.**
* **Breaker m2 (the link end shown in UTC): accepted.** It is a moment, not a day of the period, and it is labelled UTC. The comment that wrongly called UTC the period's zone is corrected (`exports/contract.ts:222`).
* **Breaker m3 (a bad zone stored by SQL gives a 500): accepted.** The setting's own check stops a bad zone, and Money › Invoices already behaves the same way.

## New in this diff
**N2. Nit: a day-only payment now sorts late within its day in the export files, but first in the statement.** Bug class: inconsistent sort key (it comes from the m1 fix).
* **Where:** `api/src/client-money/reports/exports.ts:200`. `T()` now takes the time of day in the zone, but `D.p.t` is still the raw `greatest(p.received_at, i.issued_at)`.
* **What happens:** a payment recorded by day only is stored at 00:00 UTC. For a Toronto firm, the time part of its key is the evening before. Checked on Postgres: `greatest('2025-05-10 00:00Z', …) at time zone 'America/Toronto'` gives `T20:00:00`. In the 10 May file it therefore sorts after a payment taken at 10:00 local (`T10:00:00`).
* **Why it disagrees:** the statement moves the same payment to the firm's midnight (`statement.ts:87`, `recv`) and lists it first. Before this round, the UTC key gave `T00:00` and the export matched the statement.
* **What is not affected:** days, sums and paging are all correct; only the order within a day differs.
* **Fix:** give `D.p` the statement's shift as its time: `t = greatest(case when p.received_at = date_trunc('day', p.received_at, 'UTC') then (p.received_at at time zone 'UTC')::date::timestamp at time zone $Z else p.received_at end, i.issued_at)`.

## Journey score
**9/10.** j_111 is 20/20 inside the window, and every date in the statement panel is the firm's day. One point is off because the client's Trust ledger on the same screen still shows "Dec 14, 2026" for a deposit made on the firm's 13 Dec. That is P1 (pre-existing, outside this row), and the follow-up row above covers it.

Verdict: Approve d0a779dca8e86e81221fde31ec5ffb3b73183e19
