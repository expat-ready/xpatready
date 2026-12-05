# FO-7c2b part 2: journey test, reviewer, round 2, 2026-12-03

Copy: isolated `revfo7c2b2` on :4432 (runtime ports 4430–4439), `PLATFORM_IDENTITY=local`, `PLATFORM_ENVIRONMENT=local`, no Stripe settings. It was started and stopped in the same command, so nothing is left running.
Code: branch `claude/runtime-fo7c2b-pay` at ed22f8ae28420a91d68af49b6252fdcfeca1c947.
Script: `studio/tests/journeys/j_61.ts revfo7c2b2 4432` (headless Chromium). A diagnostic run of the same script used a scratch copy with one log line added, on :4433 (`revfo7c2b3`, also stopped). The tree was not changed.
Round 1: `journey-test-reviewer-2026-12-03.md` (7/10 at 9bd4c870a).

## Journeys
As in round 1: Client A signs, pays by card on the copy's own test page, then opens the used link again (W6). A forwarded used link is opened in a fresh browser (W7), and an expired link is opened (W8). The break cases are in the suite `check_fo7c2b_fake_pay_page.ts`, which now has 22 checks.

## Results
* **18/20** (round 1: 16/20). W1–W5 pass, with `payUrlHost` `localhost:4432` and one CARD payment recorded from the event. W8 passes, and there are no page errors.
* W6 and W7 page checks now pass. The refused-words regex fix (P1) works, and no Sign, Pay or card form is shown.
* W6 and W7 API checks (2) still fail, but not because of the words. The diagnostic run showed `REFUSED` matches and no personal data appears. The failing condition is the inbox count: `mailsBefore` was 2, and the inbox then also held "Receipt R-0001 for invoice INV-0001". W5's card receipt is sent through the outbox after the payment. It lands after `j_61.ts:231` reads `mailsBefore`, so "no new mail" is false although the door sent no code (409). This is a timing problem in the journey script, not a product defect. It is outside this diff (qa or the j_61 owner: read `mailsBefore` after the receipt arrives, or count only signing-code mails).
* Break, from the suite: a guessed or bare-counter id, an unknown or malformed id, and a used id each give the one 404, now as an HTML page with no-store and a CSP. A failed hook gives a 502 that says no test card was charged, and a retry records exactly one payment.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | W5 pays, one payment recorded |
| Next step obvious | 1 | Two labelled buttons; the 404 page says to go back to the invoice's pay link |
| Plain words | 1 | The 404 is a short HTML page, no JSON (N2 fixed) |
| Feedback and state | 1 | The 502 words match the state: the card is taken back (N1 fixed). A 10 s timeout case is Nit N4 |
| Correct data | 1 | CARD into OPERATING once; no trust row; no reused intent id after a restart |
| Error recovery | 1 | Retry after a failed hook records one payment; Decline then Pay works |
| Accessibility and screen sizes | ½ | `role="alert"`/`status`, semantic HTML and a viewport meta; axe and the widths were not run |
| Speed | ½ | W5 finished within its 30 s wait; not timed against the §9 budgets |
| Visual quality | ½ | Plain styled test page; no screenshots taken |
| Trust and sources | 1 | Clearly labelled as a test page, with Sample values |

**8.5/10, no 0: passes the 8 line.** Next most valuable: run axe at 400/1024/1440 widths on the test page and the 404, and fix j_61's `mailsBefore` timing (qa).

Not tested: a real screen reader, keyboard-only use, and an unaided walk by an intended user (D17/D20 stay with the founder).
