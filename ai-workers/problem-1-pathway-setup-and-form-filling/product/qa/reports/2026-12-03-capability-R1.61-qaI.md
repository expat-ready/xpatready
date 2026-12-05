# qa I · capability R1.61 (Sign and pay by single-use link) · 3 Dec 2026, after #4722

**Run:** `/qa capability R1.61`, asked by Lead 7 (15:1x IST) after #4722 (FO-7c2b part 1: a card payment recorded from the processor's event) merged at 14:47 IST. Cloud qa lane, main **bbec498e2**. Isolated copy `qa61` on :4473, `PLATFORM_IDENTITY=local`, `AI_LIVE=off`, the fake card rail, US$0. Started from qa F's hand-over (branch `claude/qa-f-capability`, commit 337396b74). The shared demo :4400 does not run in this cloud container, so the read-only demo walk was not possible.

## Verdict: Partial (unchanged). One part missing, so no Works (P-606)

Gaps, nearest first:
1. **FO-7c2b part 2, the copy's own pay page.** Without it the walk has no card to pay. Part 2 was drafted in `design/backlog-drafts-S1-2026-12-02.md` row FO-7c2b: `notReady` cleared only for `local` with the fake rail bound, `/api/public/fake-rail/pay/<session>` with "Pay (test card)" and "Decline (test card)", a signed event to the same hook, and `tests/check_fo7c2b_fake_pay_page.ts`. It has **no BACKLOG.md row** (the draft waits for the Lead's move) and **no open PR** (none on GitHub at 15:3x IST).
2. **j_61 W5-W7 green, then a `walks.yml` run with j_61 on main's head** (P-339). Only after that can the row read Works.

## What was run (twice each, the same results both times)

| Check | Run 1 | Run 2 |
|---|---|---|
| `tests/journeys/j_61.ts` (screens and API) | 17/20, exit 1 | 17/20, exit 1 |
| `tests/qa/check_r161_pay_states.ts` (every pay state on the real door) | 22/22, exit 0 | 22/22, exit 0 |
| `tests/check_fo7c2b_card_event.ts` (#4722's own check, recorded events) | 53/53, exit 0 | 53/53, exit 0 |

* **As a person (j_61 W1-W4 and W8, by screens):** the email holds one link. It opens the agreement; the client signs with the email code and consent; the same link then shows the invoice (number and amount) with Pay; an expired link is refused in words.
* **Underneath, the offline path (pay states 22/22):** waiting (Pay NOT_SIGNED), to pay, part paid, paid (USED, Pay 409 LINK_USED), forwarded after use at 400 px (words, no invoice number, no personal data), the QA-816 case (after a hand payment the link says USED and never moves to the next invoice), expired, forged or malformed 404, double Pay.
* **Underneath, the card path (#4722's check, 53/53):** the payment is recorded from the processor's event, never from the redirect. It makes one `CARD` payment into operating with a receipt and `payment.succeeded` once, whether the same intent arrives in two events or through the poll. An unsigned event or a firm mismatch pays nothing. A declined card leaves the invoice unpaid, shows the processor's words, and stores no card data. Extra money is recorded as extra. No secret appears in logs or answers.
* **Still failing, the same 3 as before #4722:**
  * W5: `{"payUrlHost":"none","paidBefore":"0"}`. The copy never offers the card, because the fake rail sets `notReady`, so no hosted page opens and no event is sent.
  * W6 and W7: the page after a card payment, which needs W5's payment.

## Clauses (`qa/clauses.tsv`)

All 3 are re-confirmed on bbec498e2 by j_61 W1-W4 and W8 and the pay states 22/22. They were already confirmed on the offline path. The card-path half of clauses 2-3 (W6 and W7 after a card Pay) waits on gap 1.

## Bugs

None new. QA-816 stays closed (S10 passes).

## Question for the Lead

FO-7c2b part 2 has no BACKLOG row and no PR. Move the drafted row to BACKLOG and start it in the runtime lane? **Recommendation:** yes. It is the only part between R1.61 and Works, about 250 lines.
