# Review round 4 (diff only): FO-7s3b part 1d, the invoice Issue dialog (PR #4739)

Head reviewed: `02de3bff253bd00091fffd6c615d13f3de215ee6` (branch `claude/runtime-fo7s3b-issue`, local). Round 4 is allowed by
Lead 7 and covers only the diff (REVIEW.md §6): `git diff f2e12be5c 02de3bff2 -- …/prototype/studio` (baf050b8d holds records only).
This is a risky PR because it touches money (REVIEW.md §5, LR-133, the risky-PR rule).

**0 Important, 0 Nit, 0 Pre-existing**

Verdict: **Approve**. Round 3's Important finding is fixed at the root cause. The invoice date (`issuedOn`) now uses the firm's day
in the one fact read that every invoice date comes from. That covers the detail, History, the PDF and the email
(`money.ts:282` → `facts.ts:48`), the pay door (`card/pay.ts`, through `invoiceFacts`), the list and the issued-on filters.

## Round 3 findings
1. **Important, invoice date on the UTC day: fixed (root cause).** These now use the firm's zone:
   * `facts.ts:31`: `issued_at at time zone ${zone}`, with `zone` from `firmZone` (`platform.time_zone`) at `:30`.
   * `reads/invoices.ts:67`: the list's `issuedOn`, through `Plan.zone`.
   * `reads/invoices.ts:130-131`: the `issuedFrom` and `issuedTo` bounds.

   `today` comes from the same zone value (`:125`), so each read uses one day basis, as the Lead ruled.
2. **Nit, `money.ts:53` comment: fixed.** The comment now names the one check that runs after the reads.
3. **Nit, no pressed state on "Due on receipt": fixed.** `issue-dialog.tsx:136` adds `aria-pressed` and the `secondary` variant,
   which exists in `components/ui/controls.tsx:24`.

## What the diff was checked for
* **Bound zone parameter.** `at time zone $n` accepts a text parameter: PostgreSQL calls `timezone(text, timestamptz)`. The code
  already does this in several places: `reports/exports.ts:197` uses the same issued-from/to form, and `case-reports.ts:50`,
  `documents/keep-period.ts:62` and `front-office/sales/prospects.ts:54` do too. The value is the validated setting (IANA name,
  checked by `settings.ts:215` `isZone`), sent as a parameter, never spliced into the SQL. No injection is possible.
* **Filter boundaries.** `issuedFrom::date::timestamp at time zone Z` reads the firm's midnight starting `issuedFrom` as an
  instant. `(issuedTo + 1)::timestamp at time zone Z` with `<` is the firm's midnight ending `issuedTo`. That is half-open and
  inclusive of both days. It is correct across a DST change, because PostgreSQL resolves the local midnight per date.
* **Extra settings read per `invoiceFacts` call.** It adds one indexed one-row read of `platform_firm_setting`. Callers that
  also call `firmDay` (`drafts.ts:277`, `card/pay.ts:99,120,177`) now read the setting twice. Every caller handles one invoice
  per request, and none calls it in a loop over invoices (checked `money.ts`, `refunds.ts`, `card/pay.ts`, `drafts.ts`). The
  cost is negligible, so this is not a finding.
* **Remaining reads that show an invoice date on the UTC day next to a firm's-day due date.** I found none. `grep issued_at` in
  `api/src` leaves two UTC uses. `reads/invoices.ts:69` is the list's cursor/sort key (`t`): an instant, never shown as a date.
  `exports.ts:194,198` is the export's page key; its shown days `oday`/`cday` already use the firm's day (`day(...)`). Receipt
  dates (`money.ts:260`, `trust/service.ts:248`) and credit notes are the Lead's later row (listed below), not this PR.
* **New I7 test lines (pass and fail).** The firm's zone is always set so that its day differs from UTC's (Pago_Pago before
  11:00 UTC, otherwise Kiritimati), so the fail line's `firmToday !== today` guard holds in every hour.
  * The pass line requires the detail and the list to read `issuedOn === dueDate === firmToday`, and requires the firm-day
    filter to find the invoice.
  * The fail line requires the UTC-day filter not to find it.
  * I checked that both lines would catch the bug: I put back the old `facts.ts` and `reads/invoices.ts` (f2e12be5c) and ran the
    check. Both new lines failed: `detail ["2026-12-03","2026-12-02"]` and `{"notUtc7":true}`, 35/37. Then I restored the files
    (`git status` clean).

## Check runs (isolated copy `r4739` on :4789, `AI_LIVE=off PLATFORM_IDENTITY=local`, 3 Dec, stopped after)
* `check_fo7s3d_issue_browser.ts 4789 xr_studio_r4739`: **37/37 passed**, twice (firm zone Pacific/Pago_Pago: firm day 2 Dec,
  UTC day 3 Dec).
* With the old code at f2e12be5c: **35/37**. The two new I7 lines failed, as described above.
* DB suites at 02de3bff2: `check_fo7q_reads` **54/0**, `check_fo7b_invoices` **108/0**, `check_fo7c_pay_link` **52/0**.

## Journey test
I did not re-walk it in this diff-only round (REVIEW.md §6 wins on rounds). The diff changes no flow. It changes only which day
the invoice date and the issued-on filters use, plus a pressed state on one button. The browser check walks the I7 path end to
end in the dialog. Journey score for this check: **9/10**, carried over from the round 3 fresh review
(`review-fo7s3b-p1d-3-fresh.md`, which includes the journey report).

## Questions (left-out work, P-582)
* The Lead's later X-row, already named: write paths and documents still on the UTC day. These are receipts
  (`money.ts:260` `dayOf(p.receipt.issuedAt)`, `trust/service.ts:248`), credit notes, refunds (`refunds.ts:169,186,209`), and
  send/email status reads (`money.ts:89,299` `dayOf(...)` as `today`).
* The PDF is not checked directly. It gets `issuedOn` from the same `invoiceFacts` read the detail line tests (`money.ts:282`).
  The Lead may want the X-row to add a `pdftotext` line ("Issued X · Due X" on the firm's day).

Reviewer: Approve 02de3bff253bd00091fffd6c615d13f3de215ee6
