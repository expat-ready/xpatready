# QA-885 review, round 1

Bug fix QA-885 (R1.57: card payment of invoiced fees into the firm's operating account). Branch
`claude/determined-curie-b71pwj`, head `1892a282b365800cfef98c53efeb56b9ffce300e`, against origin/main `c94cd8adcb`.
Scope: `git diff origin/main..1892a282b3` (3 files, +28 / -2) and the code it touches only (root `REVIEW.md` §1, §6).
This is a risky PR under REVIEW.md §5 (money: the client's card payment), so any Important would need fixing or a
one-line resolution before Approve. There is none.

**0 Important, 2 Nit, 1 Pre-existing**

## What I checked

* **The rail change, `api/src/client-money/card/stripe-rail.ts:63`.** The Checkout session now sends
  `allowed_payment_method_types: ["card"]`.
  * The Lead's ruling named `payment_method_types`. The builder used `allowed_payment_method_types` instead, and that is
    right. stripe 23.1.0 is pinned (`node_modules/stripe/package.json:3`), and `node_modules/stripe/CHANGELOG.md`
    (23.0.0 block) says: "Add support for `allowed_payment_method_types` on `Checkout.SessionCreateParams`" and
    "Remove support for `payment_method_types` on `Checkout.SessionCreateParams`". This is a forced substitution that
    the PR documents, not a silent deviation.
  * **Does it give a card-only page?** The type doc (`esm/resources/Checkout/Sessions.d.ts:2151-2157`) says: "acts as
    a filter on the dynamically computed set of eligible payment methods ... Only payment methods that are both
    dynamically eligible and present in this list will be offered to the customer."
  * **Link:** Link is its own value in `AllowedPaymentMethodType` (`Sessions.d.ts:2420`, `'link'`), so `["card"]`
    filters it out as a payment method. The same holds for the bank debits (`acss_debit`, `us_bank_account`).
  * **Wallets:** Apple Pay and Google Pay are card wallets, not separate types, so they may still appear as express
    buttons. They settle as card payments, the flow R1.57 books, and they do not fold the card form.
  * **Nothing else needed:** `wallet_options.link.display: "never"` (`Sessions.d.ts:4827-4836`) exists, but with
    `link` filtered out it is not needed. No `payment_method_configuration` is sent, so none can override the filter.
  * **If card is not eligible on the connected account,** the create call is refused, and the existing catch
    (`stripe-rail.ts:73`) turns that into `RailRefused`: the client gets the offline details, never a 500. That is a
    loud and correct outcome.
  * **Same pattern already in the code:** platform billing already uses the same parameter
    (`api/src/platform/billing/stripe.ts:84`).
  * **Unconfirmed:** Checkout's real page layout cannot be read offline. Only the keyed walk (walks-stripe on main)
    can prove that `#cardNumber` is shown open.
* **Root cause or symptom:** the root cause. QA traced the folded card form to the session being created with no
  method limit, and the session is now limited to card. The j_57 chooser step is a fallback for the walk, and the
  unit check below guards against the rail ever dropping the limit, so the fallback cannot hide that regression.
* **The check, `tests/check_fo7c_card_payments.ts:61-76`.**
  * **Pass line:** reads the real adapter's form body through a stand-in fetch (no network). It requires exactly one
    request whose only `*payment_method*` field is `allowed_payment_method_types[0]=card`. The builder's mutation
    (remove the line: 56/57) shows it fails without the fix.
  * **Re-run here:** `studio/node_modules/.bin/tsx --tsconfig studio/api/tsconfig.json studio/tests/check_fo7c_card_payments.ts`
    gives `57 passed, 0 failed`, exit 0.
* **The journey, `tests/journeys/j_57.ts:83-90`.**
  * **What it does:** it waits up to 8 s for `#cardNumber`. If the field is not visible, it clicks the first of the
    Card accordion button, a "Card" radio or a "Card" button, then fills the form.
  * **Against the WAY-OF-WORKING rule** "A wait a test relies on fails loudly when it times out"
    (`product/WAY-OF-WORKING.md:39`): the 8 s `waitFor` is a probe the test does not rely on. Whatever the probe
    finds, the next step, `cardNumber.fill(card)` (`j_57.ts:90`), waits on its own and throws if the field never
    appears. That error reaches line 223, is logged as `note: stripe: ...`, and leaves `paidOnStripe` false, which
    fails the keyed lines. So the walk still fails loudly. It complies, with a wording point in N2.

## Findings

### N1 (Nit): the QA-885 "fail" line passes on main as well
* **Where:** `tests/check_fo7c_card_payments.ts:71-76`.
* **Bug class:** test proves nothing new.
* **The problem:** the refusal it checks comes from `HostedPaymentInput` being a `z.strictObject` (`api/src/client-money/card/rail.ts:33`),
  which was already on main. Any extra key (`allowed_payment_method_types`, `payment_method_types`, ...) was refused
  before this PR. The line is a useful guard (it would catch a later loosening to `z.object`), but it is not proof of
  QA-885. The `catch { return true; }` in `refused` (`:72`) also accepts any error, not only the input refusal.
* **Fix:** say in the line's text that it guards the strict input (the pre-existing refusal). Optionally check that the
  error is a `ZodError` (or that its message names the unknown key).

### N2 (Nit): the chooser probe swallows its timeout in a new form
* **Where:** `tests/journeys/j_57.ts:86`.
* **Bug class:** swallowed wait (wording).
* **The problem:** `.then(() => true, () => false)` after `waitFor` is the same shape as the `.catch(() => undefined)`
  that the rule names. It is acceptable here only because the `fill` at `:90` is the loud wait, and nothing in the code
  says so. If someone later changes `:90` into a guarded step, the walk would pass silently.
* **Fix:** extend the comment at `:83-84` with "probe only: the fill below fails loudly if the card form never opens".

### P1 (Pre-existing): waits that swallow their timeout in j_57, outside this diff
* **Where:** `tests/journeys/j_57.ts:201` and `:281` (`.waitFor({ timeout: 20_000 }).catch(() => undefined)`). Also
  `:82`: `#email` fill `.catch(() => undefined)`, which, when Checkout does not ask for the email, costs the full action
  timeout on every keyed payment.
* **Bug class:** swallowed wait.
* **Why not here:** none of this was caused by this PR. Log it for a later row; do not fix it here.

## Journey score

Not given for this check, for this reason. The one journey this fix changes is the keyed j_57 walk on Stripe test mode
(`payOnStripe` runs only when `LIVE`), and it cannot run here: there are no Stripe test keys in this cloud copy, and
:4400 is off limits. The builder's unkeyed run (J57_RAIL=fake, 27/29, with the two keyed-only lines W1 and W4 failing as
documented) does not exercise the changed code path. The score belongs to the first walks-stripe run on main after
merge. If that run still times out on `#cardNumber`, reopen QA-885 with its screenshot.

## Questions (left-out work, P-582)

* The keyed proof (j_57 W1 and W4 on Stripe test mode) is left to walks-stripe after merge. The Lead should watch that
  run and add a row if it fails.

Reviewer: Approve 1892a282b365800cfef98c53efeb56b9ffce300e
