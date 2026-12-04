# Review round 1 (second reviewer context): FO-7s3b part 2, the To move page (R1.58, `/money/to-move`)

Head `b4da7690a71cc07a7754327c647cc674a1869957`. I did not build this page. 4 Dec 2026. Risky PR (money, REVIEW.md §5).
Written beside `review-fo7s3b-p2.md`: another reviewer context wrote that file on the same head while I worked, and I did not overwrite it. Its I1 and I2 match mine (found on their own); I checked its I3 in the code and agree.

**3 Important, 3 Nit, 0 Pre-existing.** Verdict: **Ship after fixes (Changes).**
**Journey score (reviewer role): 8 / 10, no 0, pass:** `journey-test-reviewer-fo7s3b-p2-b-2026-12-04.md`.

## What I ran (isolated copies, `AI_LIVE=off PLATFORM_IDENTITY=local`, web rebuilt with `web-fresh.sh build`, never :4400)
* `check_fo7s3b_tomove_browser.ts` on :4761, three fresh copies: **11/12 (exit 1), then 22/22, then 22/22.** The failed run stopped at T6: `toMove(p6)`'s 60 s wait for the page timed out. It did not happen again, so I logged it and did not raise it.
* `j_58.ts` on :4458: **25/25**; W4's two page steps pass.
* A scratch Playwright probe (in my scratchpad, not committed). It used a Billing person, six CAD lines, a browser set to `America/Toronto` at 00:55 UTC, a double click, an empty submit, and 1024/1440 px at 200 % zoom.
* `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0.

## What held
* It sends only the ticked lines, each at the server's `openMinor`. `batchesOf` splits them by currency and direction, and T3 proves one batch per currency (mutation 1 exits 1).
* The concept's "with two currencies ticked, the page says which batch was recorded" works (`:139-159`). A 5xx says "could not confirm", never "not recorded".
* Double click: the `sending` ref plus the server leave one batch (probe: `batchesForLine` 1). Undo requires a reason on the page and on the server.
* Access: the server checks `agent/payment:record` and answers 403 (T1). With trust off the server answers 404, and the page then shows no trust word (T8, BR-1).
* P-603: the page has no third way out (T7). The intro says the page records a transfer and moves no money.
* Keyboard and screens: Tab and Space work, and Escape returns focus. An empty submit moves focus to the first tick. axe-core finds 0 serious issues. No sideways scroll at 375, 1024 and 1440 px, or at 200 % zoom of 1024 and 1440. Reload to list takes 196 ms.

## Important
**I1. Important: the wrong default date on a money record (bug class: UTC day used as the person's day; a regression of a fixed bug).** `to-move/page.tsx:25,112,219`; the same class at `:95`.
* The probe ran at 00:55 UTC on 4 Dec with the browser in Toronto. The local day was `2026-12-03`, but the field defaulted to `2026-12-04`, with `max` set to `2026-12-04`.
* Keeping the default saved `money_move_batch.transfer_date = 2026-12-04`. That is a day the person never made the transfer on, and the monthly check reconciles against it.
* This happens to every Canadian firm after 19:00 or 20:00, and it happens silently.
* "Since 4 Dec 2026" (`:95`, `sourceDate.slice(0,10)`) has the same problem: it shows the UTC day of the source timestamp.
* `payments/record-payment.tsx:24-27` fixed exactly this as break M2 (`defaultDay = min(localDay, UTC day)`). The hand-over's discipline line also asks for the firm's day.
* PR Q3 leaves the server's check to the Lead's row. The default is this PR's own choice, so it is not covered by that row.
* **Fix:** default to `min(local day, UTC day)`. Keep `max` and the future check on the UTC day (the server's `to-move.ts:95`). Show "Since" as the local day.
* **Test:** open a T3 variant with `timezoneId: "America/Toronto"` and `page.clock` in Toronto's evening; it fails today.

**I2. Important: one request per row (bug class: per-row reads; STANDARDS.md:35 [M] "one request per screen view, not per row", and :58).** `to-move/page.tsx:31-39`
* The probe made 6 `GET …/invoices/:id/detail` calls for 6 lines. Each detail call is the heavy invoice read.
* The PR's Q2 names the gap but leaves the [M] line broken.
* **Fix (root):** the list read in `to-move.ts` `list` returns the invoice number and the party name: one join, additive fields. Or, until that is built, drop the per-row reads and show "Open the invoice", with the concept's "— INV-0002, Client B" words logged as an open gap.
* I accept the Lead choosing the second fix with a row number as a one-line resolution (§5).

**I3. Important: a false heading on a money question (bug class: hard-coded words over the server's).** `to-move/page.tsx:188`
* The ask always reads "A cheque has not cleared yet". The server's 409 `UNCLEARED` has two cases (`to-move.ts:170-172`): a cheque at risk, or "more than the client's trust money here covers: a reversal left it short. Move anyway?".
* In the second case the heading tells a Billing person to wait for a cheque, when the real fact is a shortfall.
* **Fix:** use a neutral heading ("Check before you record"), or choose the heading from the server's answer. Add a T6 fail line for the reversal case.

## Nit (3)
* **N1 (wrong key; test proves nothing for operating → trust):** `page.tsx:86-89,130-133`; `contract.ts:39-45`.
  * The view `money_to_move` (`20261116133000…/migration.sql:439`) lists one source entry in both directions, so `sourceEntryId` alone is not a unique key. Ticking one line ticks both, and the React keys and the `move-<id>` ids repeat.
  * No R1 path produces this yet: `invoices/money.ts` refuses `TRUST_PAID`, so no operating → trust line exists. For the same reason, T2's "a total in each direction" is shown for trust → operating only.
  * Fix: key on `${sourceEntryId}:${direction}`.
* **N2 (more than the server's batch limit):** `contract.ts:39`. "All in CAD" over more than 100 lines sends one batch, and the server refuses it ("At most 100 lines in one batch", `to-move.ts:49`). Fix: split into batches of 100.
* **N3 (stale question):** `page.tsx:149,191`. The ask keeps its queue after the list refreshes, so "Move anyway" can send a line that has already left the list. Fix: filter the queue to the lines still listed.

## D1-D20 (D17 and D20 simulated only)
* D1 4: every concept element is there; past batches are gap G9.
* D2 3: I1.
* D3 5: shared controls and formatters.
* D4 5: every cap is the database's.
* D5 4: N3.
* D6 5: one audit line per batch on the server.
* D7 N/A.
* D8 5.
* D9 5: grouped per currency and direction.
* D10 4: I3.
* D11 5: each batch is named, and focus goes to the result.
* D12 5: screenshots at 1440 px and at 1024 px 200 %.
* D13 5.
* D14 5.
* D15 3: I2.
* D16 4: five mutations; N1's test gap.
* D17 4 (simulated).
* D18 5: the server's words; "Unconfirmed: no counsel".
* D19 4: j_58 W4 walks the page.
* D20 4 (simulated).

## BIC scorecard (EXPERIENCE.md §6)
* **Met:** BIC-11 (one primary action); BIC-13 (errors on the field, focus moved); BIC-18 (empty and loading states); BIC-19; BIC-20 (keyboard).
* **Partly:** BIC-04 (I1 pre-fills a wrong value); BIC-14 (no tooltip, and none is needed).
* **N/A:** BIC-01-03, 05-10, 12, 15-17 (no forms, documents or filing here).

## Questions for the tech lead (left out, P-582)
* Q1 (G9, past batches), Q2 (I2's root fix) and Q3 (the firm's day on the server), as the PR asks.
* Also: the concept's operating → trust words name the credit note ("CN-0001"), but the page would show the invoice number. That is moot until a credit-note-to-trust path exists.

## Could not check
* A real screen reader.
* An intended user's unaided walk (D17, D20).
* The demo.

Reviewer: Changes b4da7690a71cc07a7754327c647cc674a1869957
