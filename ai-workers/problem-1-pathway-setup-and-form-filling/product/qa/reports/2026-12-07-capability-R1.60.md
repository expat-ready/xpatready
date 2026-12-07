# qa capability R1.60 — 7 Dec 2026 (cloud qa, Opus 5.5 medium; for Lead 49 via Founder desk 3)

Main d3f81e5b4. Records only: no walk, no app run, live AI off, US$0.

## Verdict
**Partial (was Works since 4 Dec).** The human sample on 7 Dec answered NO: a firm a person sets up never reaches a deposit request on signature, because nothing creates its `money_payment_settings` row. New **QA-918** (Gap · Major). Clause c1 → not; c2 (the same signature again makes none) stays confirmed.

## Evidence (code read on d3f81e5b4)
* `api/src/client-money/trust/service.ts:114`: `setAnswer` (PUT /trust/answer) refuses 409 PAYMENTS_NOT_SET_UP when the firm has no settings row.
* `service.ts:116`: the only write to the table is `tx.moneyPaymentSettings.update`; a search of `api/src` and `web/src` finds no `create`, `upsert` or SQL insert of `money_payment_settings`.
* `trust/on-signed.ts:80-93`: the signing listener reads the answer through a left join; with no row the answer is null and nothing is prepared.
* `tests/journeys/j_60.ts:84` inserts the row in SQL (`seed:J-60`), which is why j_60 23/23 (walks 47345886532, item-proof 47345886544) did not see the gap. The money suites seed it the same way (`check_fo7q_reads.ts:112`, `check_fo7s3r_trust_request_list.ts:94`, `check_fo7r_statement.ts:88`, `check_r196_write_offs.ts:77`, `check_fo7mv_move_list.ts:65`).
* The same missing row refuses invoices (`invoices/money.ts:73`, `invoices/drafts.ts:275`) and card payments (`card/account.ts:86`); R1.59 and the other money rows may share the gap — not re-scored here.

## Next
The L-60 lane (session_0193mKotH678FM6Xfau1bv4R) builds the create route and Settings › Getting paid. Once it merges, qa re-walks j_60 from a firm with no settings row, the row made through the screen, not SQL: 23/23 on GitHub's runners, then R1.60 can return to Works.

## Questions for the Lead
1. Should j_60 (and the money suites) drop their SQL seed of the settings row once the create route exists, so the gap cannot hide again? Recommendation: yes for j_60 (the walk counts by screens); suites may keep a seed.
2. R1.59 and the invoice/card rows read the same row: re-score them in the same re-walk? Recommendation: yes, a smoke of each from a firm with no row.

## Suggestions
* *Needed for the proof · Capability:* a check that a fresh firm, made by screens, can answer trust Yes (fails today, passes once L-60 merges) — the re-walk above.
