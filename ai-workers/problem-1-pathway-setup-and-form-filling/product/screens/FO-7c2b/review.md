# FO-7c2b part 2 (the copy's own fake card pay page): review, round 1

Reviewed: `claude/runtime-fo7c2b-pay` at **9bd4c870adf76ee914c7daf31c12af02ea3c91fc**, `git diff origin/main...9bd4c870a` (6 files). Risky PR (money, a public route): REVIEW.md §5 applies.
Note: during the review the branch moved to 59d3ef102 ("breaker fixes"). This verdict is for 9bd4c870a. The Status lines below say what 59d3ef102 appears to change (read, not reviewed). Round 2 reads `git diff 9bd4c870a..HEAD` only.

**2 Important, 3 Nit, 1 Pre-existing**

## Important

**I1. On `local`, clearing `notReady` also opens the Owner's account onboarding on the fake. That breaks part 1's suite `check_fo7c_card_payments.ts` (41/43; main 43/43).** Bug class: unintended change in shared state, test broken.
`studio/api/src/features/client-money-card.ts:292-295` (`makeCardRail`, local branch: `notReady: null`) feeds both providers: `CardPay` (`:331-333`) and `PaymentAccounts` (`:327-329`). Only the first was meant: the row says "Today a bound fake also sets `notReady`, so `card/pay.ts` never offers the card". With `PaymentAccounts.ready()` now passing on every local copy, including the :4400 demo (`start.sh:19`), the Owner's "connect the payment account" (`card/account.ts:70-95`) now does two things. It writes a PENDING `money_payment_account` row with a fake id and an audit line `payment_account.onboarding_started`. It then sends the Owner to `https://connect.fake-rail.example/setup/...` (`card/rail.ts:135`), a host that cannot be reached. Before, it answered 503 "not set up". The fake keeps its accounts in memory, so after a restart that row's id is unknown, and `anyAccount` reads it as active with charges on.
Evidence: `npx tsx … studio/tests/check_fo7c_card_payments.ts` at this head gives `41 passed, 2 failed`. The failing checks are "FO-7c pass: a server with no Stripe key and connect secret makes no account and takes no event (503 on both)" and "that 503 answer names no setting". They now get 409 PAYMENTS_NOT_SET_UP and 400 SIGNATURE (`tests/check_fo7c_card_payments.ts:212-215`, which sets `PLATFORM_ENVIRONMENT=local`). On a scratch worktree of origin/main the same suite gives `43 passed, 0 failed`. The merge queue runs every suite, so the batch would fail. The PR body's checks list only part 1's `check_fo7c2b_card_event.ts` (53/53, still green), and its "What could break" does not name onboarding.
Fix: keep onboarding refused on the local fake while the hook still takes events. For example, `PaymentAccounts` gets the not-ready reason for `onboard` only, or a separate `onboardNotReady`. Then update `check_fo7c_card_payments.ts:212-215` so it proves both: on `test`, no key gives 503 on both; on `local` with the fake, onboarding is refused and the hook verifies. Or, if the Lead wants onboarding on the fake, say so in the PR and give the account link a local page too. Either way the old suite must pass. Status at 59d3ef102: not touched (neither file changed).

**I2. The PR body's "On the demo: none (the demo is not `local`)" and "What could break: nothing outside `local`" hide a change on the founder's :4400 demo.** Bug class: wrong claim in founder-facing text.
`product/qa/reviews/claude-runtime-fo7c2b-pay.pr-body.md:12,49` at 9bd4c870a. The :4400 demo runs `start.sh`, which exports `PLATFORM_ENVIRONMENT=local` (`studio/start.sh:19`, and "The demo is :4400", `WAY-OF-WORKING.md:18`). After merge, a pay link on the demo for a firm with an ACTIVE account offers "Pay by card" and opens this test page. With I1, the Owner's onboarding on the demo also changes. WAY-OF-WORKING.md:33 requires a true "On the demo:" line.
Fix: name the demo effect, including onboarding if I1 keeps it, and say what to try. Status at 59d3ef102: the body's "On the demo" line now names the :4400 demo and the card (breaker m3). It does not name onboarding (I1).

## Nit

**N1. A failed hook delivery leaves the fake intent succeeded, and the page's words are untrue.** Bug class: misleading error state.
`card/rail.ts:234` marks the intent `succeeded` and `paid` before the hook is called. When the hook fails, `card/fake-pay-page.ts:164` answers 502 "Nothing was recorded. Open the invoice's pay link again." But reopening the link gives the same session (same idempotency key), which is now the 404. The hourly poll (`card/poll.ts:54`, `listSucceededIntents`) later records the payment the page said was not recorded. No test covers this path.
Fix: undo the fake's change when the hook does not answer 2xx, or keep the event for a "Try again", as the signing stand-in's `pending` does, and add a check. Status at 59d3ef102: `ev.undo()` and new words ("No test card was charged … Go back and try again") appear to fix it. Round 2 checks the test.

**N2. Every 404 is the JSON problem, not a page a person can read.** Bug class: raw JSON shown to a person.
`card/fake-pay-page.ts:105,142,155` (`notWork()`). A client who presses Back after paying, or reloads the page, sees `{"type":…,"code":"LINK_NOT_WORKING"}`. The model page switched to an HTML `gone(res)` for exactly this reason ("the walk showed raw JSON", `front-office/signing/fake-page.ts:41-45`).
Fix: answer 404 with `headers(res)` and a short HTML page ("This test payment page does not work. It may have been paid already. Open the invoice's pay link again."), keeping `code` for the tests, for example in a `data-code` attribute or by reading the status only.

**N3. A check's name claims more than it tests.** Bug class: test proves less than its name.
`tests/check_fo7c2b_fake_pay_page.ts:459-460` is named "…as HTML with no script, no-store and a CSP", but it asserts no header at all (`read()` keeps only `location`).
Fix: assert `cache-control: no-store`, the `content-security-policy` value and `content-type: text/html` on the GET and the 303.

## Pre-existing

**P1. j_61 W6/W7 fail on wording, not behaviour.** Bug class: journey regex drift.
`studio/tests/journeys/j_61.ts:65`: `REFUSED` does not match the door's "This link has been used: the agreement is signed and nothing is left to pay on its invoice." So W6 and W7 fail (4 checks) although no Sign, Pay or card form shows. This is not caused by this diff; the row leaves W6/W7's page lines to qa. Fix (qa or j_61 owner): add `has been used` to `REFUSED`.

## Checked and held
* **Local only.** `cardFeatureFor` registers the controller on `local` only (`client-money-card.ts:326`). `assertFakePayPageAllowed` runs on the feature (`:339`) and in the controller's constructor (`fake-pay-page.ts:130`). Each request reads the source again (`fake()`, `:133-137`): an environment other than `local`, or no fake, gives the one 404. The environment in `FAKE_PAY_SOURCE` is the loader's value captured at start (`:337`). That is the same as PF-24w's read-once rule, so it matches the signing stand-in in effect.
* **test and production.** A missing setting keeps `notReady` and no page fake (`makeCardRail`, `:296`). Both settings give Stripe and no page (`:291`). Both are proved, with failing checks, by the suite.
* **The page records nothing.** The only writes are the fake's in-memory intent (as a processor's own state) and the hook's. The stub check replaces `PaymentAccounts.receive` and sees no payment. It is a real test: without the hook nothing is paid.
* **Inputs and headers.** Session id regex, unknown, malformed, used and expired ids all give the one 404 (`live()` checks open, unpaid, not succeeded, unexpired). Output is escaped: description, amount, id, back address. Headers: no-store, CSP `default-src 'none'; form-action 'self'; frame-ancestors 'none'`, no-referrer, no script. `Location` is the server-made success or cancel address, not an open redirect. Two Pay presses at once give one payment, because `pageEvent` is synchronous and marks paid before the await.
* **Loopback.** `req.socket.localPort` is the API's own port, even behind the web proxy. The API listens on 127.0.0.1 (`main.ts:265`), so the hook URL is reachable.
* **`anyAccount`.** Local-only, through `makeCardRail`. It makes any parseable account id the fake has not seen "active, charges on". On local that covers j_61's SQL-written account, and also stale ids (see I1).
* **Suites run here:** `check_fo7c2b_fake_pay_page.ts` 17/17. `check_fo7c2b_card_event.ts` 53/53. `check_fo7c_pay_link.ts` 52/52. `check_fo6j_sign_then_pay.ts` 58/58. `check_pf19r_every_sender.ts` 21/21. `check_fo7c_card_payments.ts` **41/43** (I1); 43/43 on main.
* Mutations in the body: not rerun. The four named mutations match the code paths they claim.

## Journey score (reviewer): 7/10
Report: `product/screens/FO-7c2b/journey-test-reviewer-2026-12-03.md`. j_61 on an isolated copy (:4431, `PLATFORM_IDENTITY=local`) gave 16/20. **W5 passes**: Pay by card opens the copy's own page, and Pay records one CARD payment from the event. W6/W7 fail on P1. Below 8: plain words and feedback (N2, N1) and accessibility and sizes (not measured).

## Questions
* Left out (P-582): a guessable session id `cs_fake_<n>` together with an unauthenticated POST. On the :4400 demo, any site the founder visits could POST to `localhost:4400/…/cs_fake_1/pay` and pay a Sample invoice with the test card. The breaker raised the same point (M1/m2), and 59d3ef102 adds a 96-bit random part. Round 2 confirms. Otherwise this needs a register row.
* I1's choice (onboarding refused on the local fake, or given its own local page) is the Lead's. My recommendation: refuse it. That is the smaller change, and the row asks only for the pay path.

Reviewer: Changes 9bd4c870adf76ee914c7daf31c12af02ea3c91fc

**Verdict: Block** (REVIEW.md: Changes). To fix: I1 (keep onboarding refused on the local fake, or decide otherwise, and make `check_fo7c_card_payments.ts` pass) and I2 (the demo line, including onboarding). Nits N1–N3 are optional; N1 appears fixed at 59d3ef102.
