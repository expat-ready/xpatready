# Journey test (reviewer role): FO-7s3b part 1c, "Refund to client…" (R1.58, trust money in the ledger and To move), 3 Dec 2026

Reviewer: Opus 5.5. I did not build this. Head `45be997a1`. Isolated copy `rv7s3c` on :4766 (`AI_LIVE=off PLATFORM_IDENTITY=local`, never :4400). The browsers were headless Playwright, driven only by clicks, typing and keys a person would use. A scratch probe (not committed) ran alongside the builder's suite, which passed **31/31 in four runs**. The database was read after each journey. Every client and figure is Sample.

## Journeys (persona: a Billing person holding `agent/refund:create`; goal: "give the client back the trust money we still hold")
1. **Main path:** a client holds CAD 1,130.00 before a case. The person refunds CAD 100.00 by e-Transfer.
   * The toast reads "Refunded CAD 100.00 … Still held before a case: CAD 1,030.00.", and the ledger shows "Refunded to client".
   * Database: one REFUND_TO_CLIENT entry, with its fields as typed. **Held** (suite R2).
2. **Keyboard only, at 1024 px:**
   * Tab to "Refund to client…" and press Enter. Focus lands on "Held".
   * Tab to each field and type, choose the method with the arrow keys, and press Enter in "Reason".
   * Refunded; focus is back on the button. **Held** (probe E).
3. **Alternate, two places:** a client holds CAD 300.00 on a case and CAD 500.00 before one.
   * The case's money is refunded from the case only. After that, the only place offered is "Before a case: CAD 500.00".
   * **Held** (R8, R12).
4. **Alternate, "Someone else":** the panel shows the warning and needs a name and a reason; the client's own name is refused. **Held** (R7, R13).
5. **Empty:** a client holding nothing gets no button. When the whole balance is refunded, the button goes away. **Held**, but focus falls to `<body>` (review N1).
6. **Error, typed input:** a blank panel, a date in the future, or an amount over the place's money is refused and nothing is written. **Held**, but focus stays on the footer button. At 200 % zoom the payee errors are out of view (review **I1**).
7. **Error, from the server:**
   * the same reference asks a question, and a cheque not yet cleared asks one; both questions can come in turn;
   * a 403 says "Not refunded" with the server's words;
   * a 500 or a lost answer says "could not confirm", never "not refunded".
   * **Held** (R5, R6, R9, probes B and C).
8. **Wrong role:** the Case Officer gets no button, and the route answers 403. **Held** (R1).
9. **Recovery:**
   * Two browsers refund CAD 400.00 at once: one is recorded, the other sees "Only CAD 100.00 is available.".
   * A place another session emptied stays chosen.
   * A changed amount is asked about again.
   * **Held** (R4, R6, R11).
10. **Next step, trust answered No with money held:** refunds still work, and only the two ways out (and Move to a case) are offered. **Held** (probe D).

## Break it (15 min, on top of the breaker's report)
I tried the two questions in a row, 403 and 500 answers sent through `page.route`, zoom (512 and 720 CSS px at 2×), and refunding everything held. I found nothing new beyond I1 and N1. No page errors; the only console lines were for the 500 and 403 I set up myself.

## Score (QUALITY.md "Journey score")
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, J2, J3, J4 refunded; database checked |
| Next step obvious | 1 | One primary action. A place is chosen for the person when there is only one. The question offers "Refund anyway" or "Record anyway" beside "Change the refund" |
| Plain words | 1 | Every message matches concept (e); no jargon |
| Feedback and state | 1 | The facts line, the toast with what is still held, "No answer yet", "Nothing held here now" |
| Correct data | 1 | Every field is in the database as typed; the ledger's entries sum to the balance (R2) |
| Error recovery | ½ | Each error has its words, but focus is not taken to the field to fix (I1) |
| Accessibility and screen sizes | ½ | axe 0 serious; no sideways scroll at 375-1440 px and 200 %; labels and fieldset; but I1, and N1 |
| Speed | ½ | No wait over 1 s seen, but LCP and CLS were not measured (`JOURNEY_STRICT` not run) |
| Visual quality | 1 | The team's look; the screenshot at 200 % zoom (`zoom-512.png`, reviewer scratchpad) |
| Trust and sources | 1 | "Unconfirmed: no counsel"; Sample data; the server's own figures |

**8.5 / 10, no 0. Pass.** To raise it:
1. Focus the first invalid field (I1). This raises error recovery and accessibility.
2. Give focus somewhere useful when the button goes away (N1).
3. Run with `JOURNEY_STRICT=1` for the speed figures.

## Not tested
A real screen reader. An intended user walking it alone (D17, D20 stay with the founder). A narrow-scope role holding the refund key (no Sample role has one).

## Round 2 re-score (on 1500057eb, review round 2)
**Error recovery: ½ → 1.** A refusal by the panel now moves focus to the first field in error. I checked this for "where", amount, date and "Paid to" (the suite's R3 and R7, plus the reviewer's probe on :4766). A second identical refusal focuses the field again, and focus never moves while typing. **Accessibility stays at ½** (N1 left as it is). **Speed stays at ½.** **9 / 10, no 0. Pass.**
