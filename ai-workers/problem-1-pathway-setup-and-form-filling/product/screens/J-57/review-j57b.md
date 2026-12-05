# Review: R1.57-j57b, j_57 W6 decline and the fake-rail mode (PR #3692)

Diff only: `git diff 1f47a7792b..0b038c5881` (one file, `prototype/studio/tests/journeys/j_57.ts`; test only, no app code, so not a risky PR under REVIEW.md §5). Head reviewed: 0b038c5881.

**1 Important, 2 Nit, 0 Pre-existing**

## Re-run (reviewer)
I made a throwaway worktree: origin/main with #5084 (origin/claude/wizardly-lamport-xqwm0a) merged in, plus j_57.ts from 0b038c5881. I ran an isolated copy `j57r` on :4458 (AI_LIVE=off, PLATFORM_IDENTITY=local) with `J57_RAIL=fake` and got **24/26**. That matches the builder. The only failures are W1 "as Stripe reports it" and W4 "Stripe's hosted page", both labelled part 5. Output from W6:
- door `declined` = "Your card was declined." (this is the fake's `FAKE_DECLINE.message`); trail = 1 `payment.card_failed`
- `[data-pay-declined]` = "Your last card payment was declined: Your card was declined. Nothing was charged and the invoice is still unpaid. You can try again."
I then removed the worktree. Nothing was committed, and no tracked screenshot in this checkout was touched.

## What checks out
- **The LIVE path still behaves as before.** `FAKE = !LIVE && …`, so setting J57_STRIPE_ACCOUNT ignores the fake mode. W1 and W4 keep their Stripe wording and are now gated on `LIVE &&`, so neither can pass on the SQL-seeded ACTIVE account or on the fake page. The two W4 lines are separate: the Stripe line still fails on the fake rail, and `W4 (fake rail)` exists only in fake mode. In W6 on LIVE, only the fields read and one extra page step changed. The return URL check moved from a regex to an exact pathname, which is stricter.
- **Root cause fixed for the trail read.** The old poll looked for an audit action `payment.failed`. `payment.failed` is the module event (card/payments.ts:97), not an audit action, so the old trail step could never pass. It now reads `payment.card_failed` with `entity_key` = invoice id, which matches card/payments.ts:94. The door's field `declined` matches card/pay.ts:84,158.
- **The fake page's flow matches the app.** The decline button 303s to `cancelUrl: back` (pay.ts:187), which is exactly `/money/pay/<token>`. The hook is delivered before the redirect (fake-pay-page.ts `act`), so the audit line already exists when `waitForURL` resolves. `payOnFake` first waits until the browser is on the fake page, so the later `waitForURL` for the pay path cannot resolve early on the page the client started from.
- **The W6 page step ties the page to the door.** It checks `why.includes(words)` and "Nothing was charged". `declinedWords` (contract.ts:54 on #5084) adds a full stop only when the words have none, so the door's words always appear unchanged on the page.
- **`TR` and `TRAIL` do not clash.** `TR` (line 139, the trust-request id) is untouched, and `TRAIL` (line 53) is a separate label suffix.

## Findings

1. **Important. Test proves less than its label.** `j_57.ts:221-222` and `:227-228`. Both W6 reason steps say the door and the trail "carry the processor's words", but they only check `words.length > 0` and a count of 1 for `payment.card_failed`. If the event's failure message were lost, the door would fall back to `DECLINED` = "The card was declined." (card/failures.ts:8), the page would show those words, and both steps would still pass. That is the bug these steps exist to catch. The trail's words are also never compared with the door's. Fix: in fake mode assert `words === FAKE_DECLINE.message` (card/rail.ts:109). In every mode assert `words !== DECLINED`, plus `/declined/i` on LIVE as before. Also compare with the trail: `select detail->>'words' from audit_event where action = 'payment.card_failed' and entity_key = '<INV2>'` must equal `words`.
2. **Nit. Stand-in not shown in the step label.** `j_57.ts:131` (W3 "the card is offered (the firm's account is ACTIVE with charges on)") and `:163` (W1 Getting paid). In fake mode both pass on the account set ACTIVE by SQL (line 113), but the printed line does not say so; only the header comment does. Fix: in fake mode, append something like ` (account ACTIVE by SQL stand-in)` to these two labels.
3. **Nit. Needless wait.** `j_57.ts:224`. The new `[data-pay-declined]` wait runs even when `declined` is false. In default mode (no rail) that adds 15 s to every run for a step that has already failed. Fix: run the wait only when `declined` is true.

Reviewer: Changes 0b038c5881
