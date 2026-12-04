# Break report: FO-7s3b part 1b (R1.58, trust money in the ledger and To move): Pay from trust on an issued invoice

Breaker (Opus 5.5, did not build it), 2 Dec 2026. **Code head `1b178b0bf`** (later commits are records only), web/dist as rebuilt from it. Isolated copy `brk7s3b` on :4762, database `xr_studio_brk7s3b`, `AI_LIVE=off PLATFORM_IDENTITY=local`. It was started and stopped in each of the three runs, and was never :4400. Probe: a scratch Playwright and API script, not committed. It seeds Sample clients the way `tests/check_fo7s3b_pay_browser.ts` does. Scope: concept-trust.md (e) "Pay from trust…" (AG-6-68 r1-r3, r5, r7, r10, §8; P-603) and the PR's Done-when lines. Refund, To move, the issue-dialog tick and the cross-payer pick are later parts, so none of them is a finding here.

**Summary: 0 Blocker, 0 Major, 2 Minor.**

## Findings

**m1. Minor: a "Pay anyway" answer outlives a changed amount, so a larger payment of uncleared money is never asked about (r5).**
* **Did:**
  * Client U holds a CAD 400.00 cheque that has not cleared. I typed 10.00 and clicked Pay. The panel asked "CAD 10.00 of this is a cheque not yet cleared. Apply anyway?"
  * I clicked "Pay anyway" with the request cut before it reached the server. The panel said "No answer yet … could not confirm", which is correct, and the database had 0 withdrawals.
  * I changed the amount to 50.00 and clicked Pay.
* **Expected:** the server asks again for CAD 50.00 of uncleared money, because the answer was given for CAD 10.00.
* **Actual:** CAD 50.00 was paid at once with no question (the database had 1 withdrawal of 5000). The same happens after any refusal that leaves the panel open, such as NOT_AVAILABLE or OVER_DUE.
* **Where:** `web/src/modules/client-money/trust/pay-from-trust.tsx:60,63`. `acks.current.uncleared` is cleared only by "Change the amount" (`:108`) or by opening the panel again (`:47`), never when the amount box changes (`:100`).
* **Why only Minor:**
  * the person did confirm uncleared money for this client in this panel;
  * the server still requires the flag;
  * `duplicateOf` cannot be misused the same way, because the server compares it with the newest entry.

**m2. Minor: a long unbroken payer name is cut off inside the panel, so the "Available from …" line loses words.**
* **Did:** I gave a client a 100-character name with no spaces (non-Latin letters plus "Verylongname" eight times). Then I opened the panel at 375, 1024 and 1440 px, and at 200 % zoom (720×450 at scale 2, and 512×384 at scale 2).
* **Expected:** the name wraps, as the invoice header's "Bill to" does.
* **Actual:** the content of `[role=dialog]` is wider than the panel: scrollWidth 676 against clientWidth 374, 559 and 511. The name runs past the right edge and is clipped, both in the facts line and in "Only … 's own money". The page itself has no sideways scroll, and the amount box and "Pay from trust" stay usable. Sample screenshots are in the breaker's scratchpad (`brk-375.png`, `brk-200pct-of-1440.png`).
* **Where:** `pay-from-trust.tsx:92` and `:97` (no `break-words` / `overflow-wrap:anywhere` on `{payer}`).

## Attempts that held (expected = actual)
* **Amounts, API (`POST …/trust/applications`):** These answer 422 INVALID: 0, -100, 100.5, "100", 1e15, 2^31, null, true, "1e2", an extra key (`payer`), a malformed id and a body that is not JSON (400). A well-formed id that does not exist answers 404. 113001 against CAD 1,130.00 gives 409 "Only CAD 1,130.00 is available.". 10001 against CAD 100.00 due gives 409 OVER_DUE "Only CAD 100.00 is due on INV-0003. Nothing was paid from trust.". No row was written for any of them.
* **Amounts, panel:** These are refused at the field, with nothing written: "0" gets "Enter an amount above 0.00."; "-5", "1.005", "abc", "1,0,0.00", Arabic-Indic digits, "+5", "0x10", ".5", "5.", "1 000.00", full-width digits, "1e3", "$100", "100,5", "0.001" and "CAD 100": "Write the amount with a dot…"; "99999999999999": "too large"; empty: "Enter an amount, for example 100.00.". "1,130.00" and "  100  " pay the amounts they show. Over the limit is refused on the panel (the builder's P4).
* **Another payer, case or currency:** Client Y owes and Client X holds CAD 500.00: the read answers `trustAvailableMinor` 0 and gives no PAY_FROM_TRUST and no button; the POST answers NOT_AVAILABLE "Only CAD 0.00"; `pick:{personId:X}`, with or without `caseId:null`, answers 409 MONEY_RULE ("another payer's money … only on the same case"). USD money against a CAD invoice: available is 0 and there is no button. Case money against money held before a case is the builder's P9. On this copy every party's ledger summed to its last `balance_after_minor` ("none differ").
* **Roles:** The Case Officer (keys invoice:create, list and show) sees only DOWNLOAD_PDF, has no button, and the POST answers 403 MISSING_PERMISSION (agent/invoice:issue). With no token, the POST answers 401. The other Sample firm (`sample-solo`, user-S) posting firm A's invoice gets 404.
* **Invoice states:** These offer no button and answer the POST with 409: a draft (DRAFT "Issue the invoice first…"); paid from trust in full (Paid, OVER_DUE "Only CAD 0.00 is due…"); fully credited (Credited, OVER_DUE); paid in cash (Paid, OVER_DUE). There is no void state in R1.
* **Concurrency:** 10 POSTs of CAD 300.00 at once gave 1×201 and 9×409 DUPLICATE: 1 withdrawal. 10 POSTs of 100.00+i cents at once against CAD 700.00 left: 6×201 and 4×409 NOT_AVAILABLE. The balance ended exactly at what was left (99.72), with no `balance_after_minor < 0` anywhere in the firm. The read's available figure equals the ledger. A double click on Pay gave 1 withdrawal, and so did Enter pressed three times. Two browsers at once is the builder's P2.
* **Confirms:** A repeat with a random `duplicateOf`, or with the client's DEPOSIT entry id as `duplicateOf`, gives DUPLICATE again. Two confirms sent at once with the same `duplicateOf` give 1×201 and 1×409 DUPLICATE. `unclearedAcknowledged:false` is asked again, and `"true"` as a string answers 422. Two asks in a row is the builder's P10, and it did not loop.
* **Lost answer:** An answer cut after the server saved the payment shows "No answer yet / We could not confirm whether this was paid from trust…", never "Nothing was paid", and the database has 1 withdrawal. Paying again then asks "CAD 20.00 was paid … a moment ago. Pay it again?", and nothing more is written. A proxy 503 with an HTML body gives the same "could not confirm" words.
* **Stale panel:** After a cash payment in another session cut the due to CAD 10.00, Pay showed "Not paid from trust / Only CAD 10.00 is due on INV-0003. Nothing was paid from trust." The panel then read "Balance due: CAD 10.00 … Up to CAD 10.00", and 0 rows were written.
* **Reload and back:** Reloading while the POST was in flight left no dialog and no withdrawal (the request was dropped before the server), and the read is unchanged. Back with the panel open returns to the invoices list. Forward shows the invoice with the button and no stale dialog.
* **Keyboard only:** Tab reaches "Pay from trust…" and Enter opens the panel. Focus is trapped in the panel: amount, Close, Pay from trust, ×. A DUPLICATE ask takes focus on the ask box. Its Tab order is Pay again, Change the amount, Close, ×. Enter on "Pay again" pays once: "Paid from trust: CAD 10.00 · Balance due: CAD 980.00 on INV-0014.". Focus returns to a button on the page.
* **Layout and axe:** axe-core (WCAG 2.2 A/AA) finds 0 serious or critical issues with the panel open, and 0 in its refused state, at 375, 1024, 1440, 200 % of 1440 and 200 % of 1024. The page has no sideways scroll at any width (but see m2). There were no page errors.
* **P-603** (as the Owner and as Billing): **Invoice detail:** Record payment…, Pay from trust…, Use a credit note and Download PDF. **Money › Trust:** no action button. **Client's Money view:** Send statement…, New trust request…, Record trust deposit… and Move to a case. Move to a case is within the client, nets to zero, and is not a way out (FO-7ts part 2). **Paid invoice:** Download PDF only. None of these pages has a Transfer, Withdraw, Move out, Adjust or Edit balance button.
* **Database underneath:** after every run: every party's trust rows summed to its newest `balance_after_minor`; there were 0 negative balances; each invoice's due equalled its total less its payments and its withdrawals (for example INV-T: 21,000.00 − 1,245.00 = 19,755.00, and its available figure was 18,755.00).

## Not checked
* A real screen reader.
* A narrow-scope role holding `agent/invoice:issue`: no Sample role has one, because Billing is firm-wide. The C5 404 path is covered by `invoiceInScope` (service.ts) and was not re-run here.
* Two browsers racing on the panel itself: the builder's P2 covers it, and I raced through the API instead.

Breaker: Approve on 1b178b0bf
