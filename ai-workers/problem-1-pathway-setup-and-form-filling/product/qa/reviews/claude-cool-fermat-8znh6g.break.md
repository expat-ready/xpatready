# Break report: PR #6543, Record anyway gets focus from an effect (R1.3 retry fix)

Branch `claude/cool-fermat-8znh6g`, head cd0dca5de2. Change tested: `git diff 559f79e86b..cd0dca5de2 -- '*record-payment.tsx'`
(`prototype/studio/web/src/modules/client-money/payments/record-payment.tsx:65-69, 106, 171`).
Run on an isolated copy (`isolated.sh brkfo7 4771`, AI_LIVE=off, PLATFORM_IDENTITY=local), now stopped and removed. Sample firm, Sample invoice
(CAD 26,555.00), Billing person user-T. No app code was changed. Method: a Playwright script (kept in the session scratchpad, not
committed) that signs in like `check_fo7s3a_payments_trust_browser.ts` and polls `document.activeElement` every 5 ms, so a trail of
focus moves can be recorded. US$0, no model call.

**Verdict: the change holds.** Focus landed on Record anyway after every warning I could produce (61 of 61). It never jumped there
on a later re-render, and it never stayed on the page body. The one Major below was already there before this change: the old
requestAnimationFrame code behaved the same way. The diff neither causes it nor fixes it.

## Findings

| # | Sev | What I did | Expected | Actual | Where |
|---|-----|-----------|----------|--------|-------|
| F1 | Major (already there before) | Answers slowed by 1.5 s (route delay). Reference 4471 already on the invoice. Cheque/Bank transfer CAD 1.00, ref 4471, clicked Record. While it was sending, clicked into Amount and changed it to `50`. The warning arrived and focus moved to Record anyway. I kept typing `.00` and pressed Enter, as if submitting the field. | A field the person is typing in keeps focus. A keystroke meant for a field never answers "Record anyway?". | The ".00" was lost and Enter pressed Record anyway. **CAD 50.00 was recorded with the duplicate-reference warning acknowledged.** The warning had been for the 1.00 payment and was never read (payments 11 to 12, R-0020, amount_minor 5000). A variant: typing `99` then `8` in Reference while sending gave value `447199`, the `8` fell on the button, and the warning still read "reference 4471". | `record-payment.tsx:106` sets `askFocus` whatever has focus now; the fields are editable while `busy` (`:178`, `:198` lock only on `unsure`); typing during the send clears an `ask` that is still null (`:198`), so the 409 that arrives later shows a warning about values no longer in the form |
| F2 | Minor (already there, outside the diff) | Warning, then Enter on Record anyway; 30 runs with no delay | Focus on the "Payment recorded" box | Twice in 30 runs focus fell to the dialog container instead of `[data-pay-done]`. It is the same rAF-before-render race this PR fixed for Record anyway, still present on the success path. | `record-payment.tsx:103` `requestAnimationFrame(() => doneBox.current?.focus())` |
| F3 | Minor (already there) | Click or press Enter on Record | Focus stays somewhere useful while it sends | The Record button turns disabled while busy, so Chrome drops focus to BODY until the answer comes. Trail: `data-pay-save > BODY > dialog > ANYWAY`. | `controls.tsx:38` (busy makes the button disabled) with footer `:138` |
| F4 | Minor (already there) | Record anyway, then an answer that is not one of the asks (simulated 409 CANCELLED); also a 1.5 s send after Record anyway | Focus on the refusal, or kept | `send()` clears `ask` first (`:86`), so the focused Record anyway button unmounts and focus falls to the dialog container. It stays there on the refusal; the "Not recorded" notice is not focused. It is not lost to the body. | `record-payment.tsx:86`, `:114-118` |

## What held (attempts, each passed)

- First save, mouse: 30 of 30 fresh openings (plus 3 and 10 in earlier runs) put focus on Record anyway. Trail `BODY > dialog > ANYWAY`.
- First save, keyboard: Enter in Reference puts focus on Record anyway, and Enter there records (1 to 2 payments, receipt shown).
- Second warning of another ASKS code: trust answer Yes, Cheque, Trust account, ref 4471. Enter gave UNCLEARED, with focus on Record
  anyway. Enter gave DUPLICATE_REFERENCE, with focus on Record anyway again. Enter recorded (2 to 3). Trail
  `ANYWAY > dialog > ANYWAY > done`.
- Record pressed again with the warning still shown: a new warning, and focus lands again. Amount edited (warning gone), then Enter:
  a new warning, and focus lands.
- No jump later. Editing Date (which keeps the warning) left focus on Date. A window focus/visibilitychange event (a react-query
  refetch re-render) kept focus on Date. Typing in Amount cleared the warning and kept focus in Amount (value `1.005`).
- Escape with the warning shown: "Discard this payment?" opens with focus on Keep editing. Keep editing returns focus to Record
  anyway; that is where it was, and it is the confirm dialog's own return. Discard gives focus back to "Record payment…". Reopening
  shows no warning and focus starts on Method. The stale `askFocus` never fired.
- "No answer yet": the first POST was aborted, so "No answer yet" showed with focus on the dialog. Record again got a real 409
  DUPLICATE_REFERENCE: warning shown, focus on Record anyway, "No answer yet" kept. Enter recorded (4 to 5), then focus on the done box.
- Never on the page body once a warning is shown. In 1440, 1024 and 512 px (1024 at 200 % zoom) the button is in view, focused and
  `:focus-visible`.
- No page errors from the app. (One `__name is not defined` came from my own script's init code and was fixed.)

## Steps to reproduce F1
1. Isolated copy as above. Invoice with a payment already recorded with reference 4471. Delay the payments POST about 1.5 s (slow
   network or DevTools throttling).
2. Record payment…, then Bank transfer, 1.00, Reference 4471, then Record.
3. Within the delay, click Amount, delete it and type 50. When the warning appears, keep typing `.00` and press Enter.
4. Result: CAD 50.00 is recorded with `duplicateReferenceAcknowledged`; the warning text was never read.
