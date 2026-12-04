# Review round 2: FO-7s3b part 1d, the Issue dialog with "Pay CAD X from trust now" (PR #4739)

Head reviewed: `d4f854a1fe0f398f4730c8e51d251739df921b2d` (branch `claude/runtime-fo7s3b-issue`, local, not yet pushed).
Round 2, diff only (REVIEW.md §6): `git diff 2859ef498..d4f854a1f` on `prototype/studio` (9fb5183e3 and d4f854a1f; aa1754101 is records only).
Round 1: `review-fo7s3b-p1d.md` on 2859ef498 (Changes: Important 1 and 2, Nit 3 and 4). Risky PR: money (REVIEW.md §5, LR-133).
This reviewer did not build it and had no earlier round on it.

**1 Important, 1 Nit, 0 Pre-existing** (the Important is round 1's finding 1, still open at one read; nothing new is raised outside the diff)

Verdict: **Block** (REVIEW.md §6: an Important still open after round 2 is a Block; the tech lead decides). Finding 2 is
fixed at the root. Finding 1 is fixed at every site the Lead named, but one staff status read still counts the UTC day; the
fix is one line, or the Lead resolves it with a one-line reason.

## Check runs (own isolated copy `rv4739` on :4769, `AI_LIVE=off PLATFORM_IDENTITY=local`, stopped after)
* `tsx tests/check_fo7s3d_issue_browser.ts 4769 xr_studio_rv4739`: **33/33 passed** (08:2x UTC, 3 Dec: firm zone Pacific/Pago_Pago,
  firm day 2 Dec, UTC day 3 Dec). Lines: I7 read-back `{"detail":"Open","staff":"Open","inOverdueList":false}`; I7 fail half
  `{"detail":"Overdue","staff":"Overdue","inOverdueList":true}`; I9 J9 `{"off9r":true,"still9r":1,"n":""}`; I9 J10
  `{"t10":"INV-0010 was already issued. Nothing more was done.","saidNot":false}`.
* `tsx --tsconfig api/tsconfig.json tests/check_fo7b_invoices.ts`: **108 passed, 0 failed**.
* My probe on the same copy (API plus database, firm zone Pago_Pago): Due on receipt issued INV-0011 due 2026-12-02, `statusWord`
  Open; `/detail` Open, `today` 2026-12-02; `GET …/money/parties/person/:id/summary` answered `today: 2026-12-03`, totals
  `owedMinor 10000, oldestOverdueDays 1` (finding 1 below).

## Round 1 findings
**1. Important (round 1, bug class: mixed day basis): partly fixed; still open at one read. Root cause not fully closed.**
Fixed, each on `firmDay(firm zone, clock.now())`: detail `reads/invoices.ts:144-145` (status word and `today` now one value, so
the answer no longer disagrees with itself); list and the `overdue=true` narrowing `reads/invoices.ts:124` (the `today` that both
`statusSql` `status-sql.ts:36` and the pre-filter at `:133` use); the staff invoice read `invoices/drafts.ts:277`; the client's pay
door `card/pay.ts:99`, `:120`, `:177` (the door's other reads, `:209`/`:260`, already used `firmToday`).
`reports/metrics.ts` really does already count the firm's day: `frameOf` reads `platform.time_zone` (`:79`) and every metric's
`today` is `todayIn(fr.zone, now())` (`:185`, `:193`, `:205`), the same Intl day as `localDate`. No change was needed there.
**Still on the UTC day, a status read:** `api/src/client-money/reports/summary.ts:76` (`today = dayOf(this.clock.now())`), which feeds
`summarySql`'s overdue days (`:64`) and so "Oldest overdue" on the client's money summary (`web/…/trust/party.tsx:31`). Proven
above: a Due on receipt invoice issued in the firm's evening shows **"Oldest overdue 1 days"** while the detail and the list say
Open; with the Sample zone America/Toronto that is every evening from 19:00 (20:00 in summer). The same `summaryIn` runs for the
statement at `reports/send.ts:123` (`issuedOn = dayOf(…)`, also the statement's printed date). The new doc comment
`invoices/facts.ts:18-20` says "every invoice status read counts this day too", which is not yet true.
Fix: `today = await firmDay(this.db, f, this.clock.now())` at `summary.ts:76` and `issuedOn` likewise at `send.ts:123`, with an I7
read-back line on the summary's `oldestOverdueDays` (null for D7, 1 for D7c). Or the Lead resolves it with a one-line reason and
an X-row. Fixes the root cause once the summary reads change.

**2. Important (round 1, bug class: client guard bypass): fixed, root cause.** `web/…/invoices/issue-dialog.tsx:34` keeps the
unsure invoices in a page-life set; the open effect (`:56-63`) restores `unsure` from it and reads the invoice first; only "Check
again" finding a draft, or a read finding it issued, clears it (`mark`, `:55`). A `409 ISSUED` now goes to `check(false)` (`:111`),
so it says "INV-… was already issued. Nothing more was done." and closes, never "Not issued". On first mount the read is not run
(the `reopened` ref is set by a later effect), but the dialog only mounts closed (`detail.tsx:134`), so the read always runs on open;
the guard holds either way. A full page reload drops the set; the server's row lock and `ISSUED` still refuse a second issue.

**3. Nit (round 1): fixed** (`contract.ts:47`, `issue-dialog.tsx:42`). **4. Nit (round 1): fixed** (`issue-dialog.tsx:130`, a column).

## New in this diff
**5. Nit: the moved-clock line no longer touches a day boundary** (bug class: test weakened). `tests/check_fo7b_invoices.ts:464-465`
now reads at noon UTC of the due date and again 24 hours later, so it passes on the UTC basis as well as the firm's; the old line
(23:00Z, then +2 h) tested the switch at midnight. Fix: put the clock at `${plus(inv1.dueDate, 1)}T04:30:00Z` (23:30 in Toronto on
the due date: Open; UTC says Overdue) and advance 1 hour (Overdue), so the API check also fails on the UTC day.

## The new tests: a pass and a fail each
| Test line | Pass | Fail (old code or mutation) |
|---|---|---|
| I7 read-back (`check_fo7s3d_issue_browser.ts:210-220`) | detail, staff read, overdue list: not Overdue | Fails on 2859ef498 whatever the hour: before 11:00 UTC the zone is UTC-11, so the read-back line fails (Overdue); after, the zone is UTC+14, so the "due the firm's yesterday" line fails (UTC says Open). Builder saw it fail; I checked the logic. |
| I9 J9 (`:239-244`) | guard and warning kept after Cancel and reopen; Enter issues nothing | Old `setUnsure(false)` on open: Enter issued INV-0009 (builder's run). |
| I9 J10 (`:259-268`) | "INV-… was already issued", closes, one audit line | Watches for "Not issued" every 50 ms; removing the 409 ISSUED branch fails it (builder's run). |
| FO-7b usual terms (`check_fo7b_invoices.ts:269`) | due = firm's day + 14 | Fails on the UTC day only in Toronto's evening (00:00–05:00 UTC); a flake fix, not a fail-first. |
| FO-7b clock moved (`:464-467`) | Open on the due date, Overdue after | No longer fails on the UTC basis (Nit 5). |
The pay door's three reads (`card/pay.ts`) have no line that would fail on the UTC day (check_fo7c_pay_link passes either way);
they use the same `firmDay` the detail line proves.

## Status reads and dates still on the UTC day (not raised: write paths the builder named as left-out work, or no status word)
* Status words in write answers: `invoices/money.ts:96` record payment, `:156` credit note, `:182` documents, `refunds.ts:145/169/186/209`,
  `write-offs/write-off.ts:38`, `trust/service.ts:317` (Pay from trust on an issued invoice, via `applyTrust`). Each returns an
  invoice view whose word can say Overdue for a Due on receipt invoice in the firm's evening, until the screen reads it again.
* `plans/plan.ts:51/80/85` instalment "Overdue" and the "today or later" check: UTC, but on its own entered dates (not this PR's).
* No status word: `money.ts:88` (send: only "Credited" is checked), `money.ts:298` (email data has no status), `trust/to-move.ts:95/129`.

## Journey test (reviewer, 3 Dec 2026): 9.5/10, pass
Journeys as round 1 (J1–J10, Billing person unless named), replayed through the check's Playwright lines on my copy (headless,
not a visible-browser walk) plus my API and database probe; data underneath: one number and one `invoice.issued` line per issue.
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1–J6: one number per issue; trust moves only when ticked (I2–I6). |
| Next step obvious | 1 | One "Issue invoice…" on a draft; one Issue in the panel. |
| Plain words | 1 | J10 now "INV-0010 was already issued. Nothing more was done." |
| Feedback and state | 1 | J7: just-issued Due on receipt reads Open on the detail, staff read and list. |
| Correct data | ½ | J7 extended: the client's money summary says "Oldest overdue 1 days" (finding 1). |
| Error recovery | 1 | J9: guard kept across Cancel and reopen; "Check again" clears it (I9). |
| Accessibility and screen sizes | 1 | axe 0 serious; 375/1024/1440 no sideways scroll; keyboard and focus return (K lines). |
| Speed | 1 | No wait over 1 s seen; LCP not measured separately. |
| Visual quality | 1 | "Check again" now in a column (Nit 4 fixed). |
| Trust and sources | 1 | Refusals in the server's words; "Unconfirmed: no counsel" unchanged. |

## Questions (left-out work, P-582)
* X-row: the write answers above (record payment, credit notes, refunds, write-offs, Pay from trust, plans) count the firm's day.
* If finding 1 is resolved by a Lead line: an X-row "the client money summary and statement count the firm's day".
Could not check: a real screen reader; an intended user's unaided walk (D17/D20 stay with the founder).

To fix before Approve: finding 1 at `reports/summary.ts:76` (and `reports/send.ts:123`), or the Lead's one-line resolution.

Reviewer: Block d4f854a1fe0f398f4730c8e51d251739df921b2d
