**What and why.** QA-885 (Major) on R1.57, card payment of invoiced fees into the firm's operating account. On main, the keyed j_57 walk is 17/27 (walks-stripe run https://github.com/expat-ready/xpatready/actions/runs/47614267808, job 145971288820; also run 47609001370). On checkout.stripe.com, `#cardNumber` was never fillable ("locator.fill: Timeout 30000ms", j_57.ts:83). So W4 never paid, W6 never declined, and W5, W6 and W9 failed after them. The cause: the card rail's Checkout session was created with no limit on payment methods. Checkout then showed the connected account's dynamic methods, with the card form folded.

Lead 37's ruling: R1.57 is card payment, and a non-card method settles by a path R1.57 does not book. So the app limits the card rail's Checkout session to the card. j_57 also opens "Card" if a method chooser still shows.

First line: no migration, no shared contract changed.

**One deviation, said (not silent).** The ruling names `payment_method_types: ["card"]`. The pinned stripe 23.1.0 (API 2026-10-28.endive) removed `payment_method_types` from `Checkout.SessionCreateParams` (node_modules/stripe/CHANGELOG.md, 23.0.0: "Remove support for `payment_method_types` on `Checkout.SessionCreateParams`"). It added `allowed_payment_method_types`, a filter on the dynamic methods: "Only payment methods that are both dynamically eligible and present in this list will be offered" (Sessions.d.ts:2151-2157). So the app sends `allowed_payment_method_types: ["card"]`, the same field platform billing already uses (platform/billing/stripe.ts:84). The effect is the same: card only, with Link and bank debits filtered out.

**Plan (as built).**
* `studio/api/src/client-money/card/stripe-rail.ts` `createHostedPayment`: `allowed_payment_method_types: ["card"]` on the Checkout session.
* `studio/tests/check_fo7c_card_payments.ts`: two QA-885 lines, a pass and a fail, using a stand-in fetch (no network, no key).
* `studio/tests/journeys/j_57.ts` `payOnStripe`: wait up to 8 s for `#cardNumber`. If the field is not visible, click Card (its accordion button, radio or button), then fill. The fill still fails loudly if the form never opens.

**Done when** (each line has a named test):
* The card rail's Checkout session is created with only the card. Tested by `check_fo7c_card_payments` "FO-7c QA-885 pass": the request carries exactly `allowed_payment_method_types[0]=card` and no other payment-method field.
* A caller passing any other method (Link beside the card, a bank debit, a method configuration) is refused by both rails, and nothing reaches Stripe. Tested by `check_fo7c_card_payments` "FO-7c QA-885 fail". This line guards the rails' strict input (`HostedPaymentInput`, a `z.strictObject`), which already refused extra fields on main (review N1). The pass line is the one that fails without the fix (Mutation below).
* Unkeyed j_57 (`J57_RAIL=fake`) still passes what it passed: 27/29. The 2 failing lines are the documented keyed-only ones (W1's account read from Stripe, W4's test mode).
* **The keyed proof comes from walks-stripe on main after the merge.** A lane cannot read the Stripe test key on a branch. If that run still times out on `#cardNumber`, QA-885 reopens with its screenshot.
* Stop after 3 tries on any step, then ask in a PR comment starting "Question for the tech lead".

Mutation: `allowed_payment_method_types: ["card"]` removed from stripe-rail.ts -> tests/check_fo7c_card_payments.ts fails (exit 1; 56/57, "FO-7c QA-885 pass" red)

**Checks (this copy, 6 Dec).**
* `check_fo7c_card_payments`: 57/57, exit 0 (was 55 on main; +2 lines).
* Unkeyed j_57 on a fresh isolated copy (`isolated.sh runtime_qa885 18457`, started and stopped in one command): 27/29, with the 2 keyed-only lines failing as on main.
* `graph.mjs --check` exit 0; `count-any` 413 = base 413.
* `run-suites.sh --changed origin/main..HEAD`: 42 of 89 chosen suites passed before the lane's 20-minute timeout; the PR's GitHub check runs the rest.

**Duplicate check:** searched qa/BUGS.md (QA-885 is the only row on the card Checkout page), the 51 open PRs' files (none touches stripe-rail.ts, j_57.ts or check_fo7c_card_payments.ts; checked 6 Dec, before the push), and main's code (`createHostedPayment` has one caller, `pay.ts:189`); none.

**Docs read:** stripe@23.1.0 Checkout.SessionCreateParams `allowed_payment_method_types` and the removal of `payment_method_types` (node_modules/stripe/CHANGELOG.md 23.0.0 and esm/resources/Checkout/Sessions.d.ts; Context7 not reached from the cloud lane, so the package's own docs for the pinned version).

**On the demo:** no visible change on the fake rail. With the founder's Stripe test account, the client's "Pay by card" opens Stripe's page with the card form open and no other method.

**Cost:** US$0; live AI off; Stripe test mode only.

**Review round 1 (1892a282b3): reviewer Approve** (`screens/QA-885/review-round1.md`: 0 Important, 2 Nit, 1 Pre-existing).
* N1, the fail line also passes on main: answered in Done when above (it guards the strict input; the pass line carries the fix).
* N2, a comment on the j_57 probe: not changed in code, to avoid a code round for wording. The probe's `.then(() => true, () => false)` only chooses whether to click Card; the `fill` after it is the wait the walk relies on, and it fails loudly.
* P1, pre-existing `.waitFor(...).catch(() => undefined)` at j_57.ts:201 and :281: a follow-up below.

**Breaker round 1 (1892a282b3): no Blocker or Major** (`screens/QA-885/break-report-round1.md`: 3 Minor).
* m1: a client who clicks Pay just before and just after the deploy, in the same 10-minute idempotency slot, gets Stripe's `idempotency_error`. They see the offline answer until the slot turns. It is logged, with no 500 and no charge. Accepted: a one-off window at deploy.
* m2: booking does not check how the client paid. A page made before this deploy can still take a bank debit for up to 41 minutes, and it would be booked with card wording (right amount). Accepted: only pages made before this commit.
* m3: if Stripe ignored the filter, j_57 would click Card and stay green. The check line reads what we send, not what Stripe shows. A question below.
* Commits after 1892a282b3 and before 8b94b3e8 add only records.

**Round 2 (8b94b3e89a, diff-only from 1892a282b3, P-277): reviewer Approve** (`screens/QA-885/review-round2.md`: 0 Important, 0 Nit, 0 Pre-existing). The round-2 commit changes two test files only (+9 -4):
* N1: the fail line is now "fail (guard)" and counts only a `z.ZodError` as refused. The reviewer proved it fails when `HostedPaymentInput` is loosened to `z.object`, then restored the file.
* N2: j_57's comment says the 8 s wait is a probe and the fill is the loud wait.
* Breaker m3: j_57 prints `NOTE  QA-885: Checkout showed a payment method chooser…` when it opens Card. **If the first walks-stripe run on main prints that line, the card-only limit is not holding on Stripe: reopen QA-885 even if the walk is green.**
* The breaker's round-1 verdict stands: round 2 changes no app code, and the money path is as the breaker read it at 1892a282b3.
* Re-run on 8b94b3e8: `check_fo7c_card_payments` passed 57/57, exit 0. Unkeyed j_57 on a fresh isolated copy (`runtime_qa885b 18458`) passed 27/29, with the 2 keyed-only lines failing as before.
* No merge of main: GitHub shows no conflict, and the QA-887 fix (#5389) reaches this PR's checks anyway, because they test the PR merged onto main as it is when each job starts (D6).
* Commits after 8b94b3e8 add only records: this body, the round-2 review and the comments file.

**Questions for the tech lead:**
1. (breaker m3) j_57 now logs when it has to click a Card chooser (round 2). Should it fail instead? My recommendation: make it fail once walks-stripe has shown the card-only page once.
2. (breaker m2) Should a later row book only card payment intents (read the intent's payment method), so a non-card payment can never be booked as card? My recommendation: yes, a small runtime row.
3. No `Completes: R1.57` line: I do not know whether this is R1.57's last PR (pr-rules warns). My recommendation: the Lead adds it if the walks-stripe run on main is to be the item's proof.
4. (review P1) j_57's two pre-existing swallowed waits (lines 201, 281). My recommendation: fix them in the next j_57 change.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiR132h3dcTnhEGvpVa
