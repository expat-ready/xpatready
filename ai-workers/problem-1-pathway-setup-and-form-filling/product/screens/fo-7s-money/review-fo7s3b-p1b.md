# Review: FO-7s3b part 1b (R1.58): Pay from trust on an issued invoice

Independent reviewer (Opus 5.5, did not build it), 2 Dec 2026, round 1. Commit reviewed: **`40784b0fed1a8300ceb2829296bf5405a5d2d006`** on `claude/laughing-fermat-hydim0`, diff `e298580f5..40784b0fe`. **Risky PR (money, P-303):** REVIEW.md §5 applies, so each Important must be fixed, or resolved with a one-line reason, before Approve.

**Summary: 3 Important, 2 Nit, 0 Pre-existing.**

Verdict (screen skill): **Ship after fixes**, which is Changes.

Notes on the copy I used:
* While I reviewed, the branch moved to `40bca97bd`. That commit adds two record files and no code, so it changes no finding.
* The shared working tree has an uncommitted edit to `pay-from-trust.tsx:58` that deletes the `duplicateOf` line, probably a mutation run. I ran everything from a clean `git archive` of `40784b0fe` in my scratchpad, never from that tree. That edit must not be committed.

## Suites on my own copy (rv3p :4771, never :4400 or :4754; AI_LIVE=off, PLATFORM_IDENTITY=local, fresh web build)
* `check_fo7s3b_pay_browser.ts 4771 xr_studio_rv3p`: **25/25, exit 0**. This matches the builder.
* My own probe (a scratch Playwright script, not committed) covered:
  * a repeat payment that is also uncleared;
  * the answer lost after the server saved the payment, and a 504 after the save;
  * focus after "Change the amount";
  * three roles against the detail read and the route.

## Concept fit: concept-trust.md (e) "Pay from trust…"; AG-6-68 r1-r3, r5, r7, r10; P-603
* **Available, then prefilled at the lower (r1, r3): met.** `trustAvailable` (`money-out.ts:79`) calls the same `held()` with the same values as `applyTrust` with no pick:
  * the invoice's own party, the invoice's case and its currency;
  * `min(on_case, whole)`, so never more than the whole balance.

  The panel caps at `min(available, due)` (`pay-from-trust.tsx:38`). The words read "Available from Client B before a case: CAD 1,130.00 · Balance due: CAD 2,000.00". The case side has no test: see I3.
* **Two people at once (r7): met.** Of two pays, one wins. The other reads "Only CAD 130.00 is available.", and its figure becomes CAD 130.00. The database has one withdrawal (P2).
* **Success words (r10): met.** "Paid from trust: CAD 1,000.00 · Balance due: CAD 1,000.00", from the route's answer. An answer the screen cannot read still says it was paid (`:63`). The concept's "and a To move line" belongs to a later part.
* **Uncleared (r5) and repeat asks: met separately, broken together.** See I1.
* **BR-10 and server authorisation: met.**
  * The button shows only from `allowedActions` (`detail.tsx:77`).
  * PAY_FROM_TRUST needs an owing status, `agent/invoice:issue` and available > 0 (`actions.ts:27`). Unit lines pass and fail in `check_fo7q_reads.ts:49-54`.
  * Probe: a Case Officer gets only DOWNLOAD_PDF, and the route answers 403 MISSING_PERMISSION. The Owner and Billing get PAY_FROM_TRUST.
* **P-603, no third way out: met** (P8, a button scan of the invoice, Trust and the client's Money view).
* **Out of scope (the brief's later parts), not findings:** refund, the issue-dialog tick, To move, the cross-payer pick (r4).

## Findings
**I1. Important: a repeat payment of money that has not cleared can never be paid. The two asks loop for ever.** Bug class: **lost acknowledgement / dead-end loop**.
* **Where:** `pay-from-trust.tsx:57-58`. The server asks DUPLICATE first, then UNCLEARED (`money-out.ts:113-117`). On "Pay again" the panel sends `duplicateOf`, and the server then asks UNCLEARED. On "Pay anyway" the panel sends only `unclearedAcknowledged`, because `answer.code` is now UNCLEARED, so `duplicateOf` is dropped and the server asks DUPLICATE again.
* **Comment and dead code:** the comment at `:56` keeps the acknowledgement in the wrong direction. The server never asks UNCLEARED before DUPLICATE. The `ask?.code === "UNCLEARED"` clause is dead code: `ask` equals `answer` whenever it is set.
* **Reproduced:** Client X holds a CAD 400.00 cheque. I paid CAD 100.00 with "Pay anyway", then CAD 100.00 again. The panel asked "…a moment ago. Pay it again?", then "…a cheque not yet cleared. Apply anyway?", then the repeat question again, then the cheque question again. The database had 1 withdrawal throughout. No money was moved wrongly, but the task cannot be completed.
* **Test gap:** no check line combines the two asks. P5 uses cleared money, and P6 is a first payment.
* **Fix:** keep every acknowledgement given since the panel opened (or since the amount changed), as `record-payment.tsx:118` `anyway()` does, and send them all. Add a failing-first browser line for "repeat + uncleared → paid once after both confirms".

**I2. Important: the panel says "Nothing was paid from trust" when it does not know, even after the payment was saved.** Bug class: **false failure claim on an unknown outcome**.
* **Where:** `pay-from-trust.tsx:72-77` and the fixed Notice title at `:91`.
* **Network error:** the panel says "Nothing was paid from trust. Please try again."
* **Any 5xx:** the panel shows the title "Nothing was paid from trust" over "Something went wrong on our side".
* **Reproduced:**
  * Playwright let the request reach the server, then aborted the answer. The panel read "Nothing was paid from trust / Nothing was paid from trust. Please try again.", and the database had the withdrawal (1 entry, CAD 100.00).
  * The same happened with a 504 after the save: the database had 2 entries, CAD 150.00.
* **Why it matters:** this is the bug class already fixed on Record payment (`record-payment.tsx:107`, "Break round 2 M1: a 5xx may come after the payment was saved"). This PR brings it back on trust money, which cannot be corrected (P-603). The 2-minute repeat guard catches a blind retry. The words are still false.
* **Fix:** treat a non-StaffApiError, or a status of 500 and above, as unknown. Say for example "We could not confirm whether it was paid from trust. Check Payments on this invoice before trying again", under a warn title rather than "Nothing was paid", and read the invoice again. Show "Nothing was paid from trust" only for a 4xx refusal. Add a failing-first line using `page.route` (fetch, then abort).

**I3. Important: "the Bill-to's own money on the invoice's case" (AG-6-68 r1, r2) has no fail test. The check would pass with the case rule removed.** Bug class: **test proves nothing for a claimed rule**.
* **Where:** every invoice in `check_fo7s3b_pay_browser.ts` (setup, `issued(...)`) has no case, and all the money is before a case. The only fail line (P1) is a client with no money at all.
* **Mutation:** if `trustAvailable` passed `null` for `caseId` (or summed every case), all 25 lines would still pass. The panel would then offer another case's money that the route refuses.
* **Fix:** add a pass and a fail line. Client B holds money on case K1 and before a case, and has an invoice on case K2. The read and the panel must show only K2's money (none, so no button), and the before-a-case invoice must show only the before-a-case money. A second payer's money must not count either.

**N1. Nit: after a NOT_AVAILABLE refusal, the new available figure is read out of the message with a regular expression** (`pay-from-trust.tsx:73-74`). The refusal already carries `availableMinor` (`money-out.ts:105`). Bug class: **parsing words for data**. Fix: keep `availableMinor` in `problemOf` (as `duplicateOf` now is) and read it from there.

**N2. Nit: "Change the amount" drops focus onto the dialog itself** (probe: `document.activeElement` is the `role=dialog`), not onto the amount box that the person came back to change (`pay-from-trust.tsx:103`). Bug class: **focus not managed**. Fix: after `setAsk(null)`, focus `[data-pay-trust-amount]` in the next frame.

## Standards and code (summary)
* **No per-row requests.** The detail read adds one `held()` query, only on an owing issued invoice while trust shows. No migration. The route is unchanged.
* **Double submit:** a ref guard plus a busy button (`:50`). The server's 2-minute repeat guard stands behind both.
* **Graph:** I did not re-run it. The new files carry MODULE rows naming their tests.

## BIC scorecard (EXPERIENCE.md §6; a staff money panel; evidence = a check line or my probe)
| Check | Result | Evidence |
|---|---|---|
| BIC-01..03, 05..10, 12, 15..17 | N/A | No case facts, AI values, tasks, signing or review in this panel |
| BIC-04 Incomplete / invalid | Met | 130.01 is refused at the field with "Enter an amount up to CAD 130.00." (P4) |
| BIC-11 One primary per panel | Met | "Pay from trust" is filled. While an ask is open, its one confirm is the primary. |
| BIC-13 Errors say what and how | Partly | Refusals use the API's words. A lost answer gives false words (I2). |
| BIC-14 Help in place | Met | "This payment: CAD 100.00. Up to CAD 300.00." and "Only <payer>'s own money … Unconfirmed: no counsel." |
| BIC-18 States drawn | Partly | Busy, ask and refused states are drawn. No "unknown outcome" state (I2), and the two asks loop (I1). |
| BIC-19 Layout | Met | The builder's screenshots at 1440 and 375 px. One heading, the facts line, one primary. |
| BIC-20 Accessible | Partly | Keyboard open and close with focus return (K). axe 0 serious. No sideways scroll at 375, 1024 or 1440 px. Focus is lost after "Change the amount" (N2). |

## D1-D20 (QUALITY.md), one line each
| D | Score | Evidence |
|---|---|---|
| D1 requirement fit | Partly | I1 |
| D2 data integrity | Met | One withdrawal under a race (P2) |
| D3 reuse | Met | `held()` shared |
| D4 rule integrity | Partly | I1 |
| D5 recovery | Partly | I2 |
| D6 governance | N/A | |
| D7 AI | N/A | |
| D8 orientation | Met | "Pay from trust" panel on INV-… |
| D9 flow | Met | Prefilled, one step |
| D10 words | Met | |
| D11 feedback | Partly | I2 |
| D12 visual | Met | |
| D13 a11y | Met | Minus N2 |
| D14 team look | Met | Panel and controls |
| D15 speed | Met | Under 1 s on Sample data |
| D16 testability | Partly | I1, I3 |
| D17 | Simulated only | |
| D18 provenance | Met | The available figure names the payer and the case |
| D19 closure | Partly | I1 |
| D20 | Simulated only | |

## Journey score (reviewer role): **7/10**. Report: `journey-test-reviewer-fo7s3b-p1b-2026-12-02.md`.

## Questions for the tech lead (left-out work, P-582)
1. **OVER_DUE has no line.** The panel caps the amount, so OVER_DUE is reached only when the balance changes in another tab. The words are true ("Only CAD X is due on INV-…. Nothing was paid from trust."), but the title repeats them. A row could add one line for it.
2. **Unchanged from the brief:** the cross-payer pick (r4), the issue-dialog tick, refund and To move are later parts of FO-7s3b.

## What I could not check
* A real screen reader.
* 200 % zoom by hand. It is covered only by the 375 px width line.
* An intended user's unaided walk (D17 and D20 stay with the founder).

Reviewer: Changes 40784b0fed1a8300ceb2829296bf5405a5d2d006
