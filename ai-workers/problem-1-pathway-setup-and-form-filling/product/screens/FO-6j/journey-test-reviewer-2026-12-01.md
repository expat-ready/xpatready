# FO-6j journey test, reviewer: sign then pay on one link (R1.61 "Sign and pay by single-use link"), PR #4556

Head `c9cfad7870e36208e66767548b5ef016ba87769e`, 1 Dec 2026. Isolated copy `rev_fo6j` on :4471 (`PLATFORM_IDENTITY=local`), fake rail only, US$0, live AI off.

## Journeys (persona: the client, on the emailed link)
1. **Main path:** the link, then the code, consent and sign, then the same link shows the invoice and Pay, then the hosted page.
   * Run by j_61 W1-W4 on the real copy: they pass. The page reads "This agreement has been signed. Sample immigration firm asks you to pay invoice INV-0001: CAD 250.00 … 1. Sign (done) 2. Pay … Pay CAD 250.00".
   * The step to the hosted page was walked with the door stubbed: keyboard Tab, then Enter, reaches `pay.fake-rail.example`.
2. **Pay with the card not offered:** the offline details, the reference INV-0001 and no Pay button (stubbed 409 CARD_NOT_OFFERED). Holds.
3. **The link used meanwhile:** Pay is refused as LINK_USED, and the page changes to the used sentence with no buttons. Holds.
4. **Lost connection on Pay:** a `role=alert` line, "No answer came back…", and the button stays usable. Holds.
5. **The pay door answers 404 between the two calls:** the page shows "This link does not work." although the signing link still works (review N1).
6. **The used link opened again, at 400 and 1440 px:** the used sentence and no buttons. Holds.
7. **Expired link** (j_61 W8): refused in words. Holds.
8. **Firm withdrew after the client signed** (API probe): the link still asks the client to pay. Fails, review I1.
9. **Card payment recorded, then USED:** not testable on main (j_61 W5; no card-event recording).

## Automated checks
* axe-core WCAG 2.2 A/AA: clean on TO_PAY at 400/1024/1440, offline at 1024, USED at 400/1440.
* No sideways scroll at any width.
* Load about 0.7 s per state.
* Console: only the stubbed 409/404/failed-request lines, no page errors. j_61: no page error.
* Screenshots were taken on the reviewer's scratch copy and are not committed.

## Data underneath
* The check's 19 lines: GET writes nothing; one Pay writes one hash and one audit line by `system:signing-door`; a second click writes nothing.
* Withdrawn or updated after signing: Pay stores a pay link (review I1).
* Staff re-link: the signing link takes the invoice back (review I2, break report M2).

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | ½ | Sign, then Pay, then the hosted page works. Paying and then seeing "used" cannot be completed on main (W5). |
| Next step obvious | 1 | "1. Sign (done) 2. Pay", with one button naming the amount. |
| Plain words | ½ | The words are clear, but a withdrawn agreement reads "has been signed … asks you to pay" (I1), and credited reads "paid" (N2). |
| Feedback and state | 1 | Busy button, alert line, used view, focus on the heading. |
| Correct data | ½ | Right invoice and amount on the main path. Wrong on withdrawn links and after a staff re-link (I1, I2). |
| Error recovery | ½ | Lost connection recovers. A pay-door 404 strands the client on "does not work" (N1). |
| Accessibility and screen sizes | 1 | axe clean, keyboard path, 400-1440 px, sr-only "(done)", `aria-current="step"`. |
| Speed | 1 | About 0.7 s load. |
| Visual quality | 1 | Matches FO-6cs's frame; the card is clear at 400 and 1024 px. |
| Trust and sources | 1 | "This page does not see your card"; no personal data in answers; Sample words. |

**8/10, no criterion at 0: pass.** Fixes that would raise the low ones, most valuable first:
1. I1 (correct data, plain words).
2. I2 (correct data).
3. N1, re-read the state on a pay-door failure (error recovery).
4. The card-event row, to reach USED after a card payment (task completed).

## Could not test
* A real screen reader.
* An intended user's unaided walk (D17 and D20 stay with the founder).
* The card payment and USED reached on the real copy (not on main).
* Back from the hosted page (break report m8; read from the code only).

## Round 2, head `526c6a666e859f6bb08799cdd9f638bb29864058`
* j_61 on the isolated copy `rev2_fo6j` (:4473): **17/20**. Only W5 and the W6 and W7 page lines fail, as on main (no card-event recording).
* `check_fo6j_pay_step_browser.ts`: 40/40. This covers the no-card offline words, the keyboard path to the hosted page, used on click, used and replaced pages, axe at 375, 1024 and 1440 px, and no sideways scroll.

**Score changes:**
* Plain words: ½ → ½. The words are neutral now, but with no card the "Pay CAD …" button leads to "Online payment is temporarily unavailable" (review N4).
* Correct data: ½ → 1 (I1 and I2 fixed).
* Error recovery: ½ → 1 (a pay-door refusal re-reads the link).
* Task completed: stays ½ (W5).

**9/10, no criterion at 0: pass.**

## Round 3, head `2d73899f979223ae947d094f99d5ffb9f54458a6`
* j_61 on a fresh isolated copy `rev3j_fo6j` (:4473), run twice: **17/20** both times. Only W5 and the W6 and W7 page lines fail, as on main. W5's `payUrlHost` is "none": the copy offers no card (A559, ruled).
* `check_fo6j_pay_step_browser.ts` (`rev3_fo6j`, :4473): 40/40. `check_fo6j_sign_then_pay.ts`: 41/0.

**Score changes:** none.
* Error recovery stays 1, now with words on a 429 or 5xx (m10).
* Correct data stays 1. Pay never binds an invoice the page did not show (M4).
* Plain words stay ½ (review N4, kept by the Lead; a CHANGED re-read swaps the amount without a word, review N5).
* Task completed stays ½ (W5, FO-7c2b).

**9/10, no criterion at 0: pass.**
