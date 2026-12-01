# FO-6j review: sign and pay by single-use link (R1.61 "Sign and pay by single-use link"), PR #4556

Reviewer (independent, P-303 "a reviewer who did not build it"), round 1, head `c9cfad7870e36208e66767548b5ef016ba87769e`, base `origin/main 1bf66ab66`, 1 Dec 2026.
Paths are under `prototype/studio/`. Risky PR (money, REVIEW.md §5): each Important must be fixed or resolved with a one-line reason before Approve.

**3 Important, 3 Nit, 2 Pre-existing.** Journey score **8/10** (passes the bar; report `journey-test-reviewer-2026-12-01.md`). Verdict: **Changes**, see the end.

## What I ran
* `check_fo6j_sign_then_pay.ts`: **19/0** (as the builder said).
* A scratch probe built on that check, deleted after the run: (a) the client signed, then the firm's signer declined (request DECLINED, retainer WITHDRAWN); (b) the client signed, then the request was replaced (CANCELLED/UPDATED). Results under I1.
* j_61 on an isolated copy (`rev_fo6j`, :4471): **17/20**, as the builder said. W1-W4 and W8 pass. W5, the W6 page line and the W7 page line fail.
  * **The builder's claim is true.** No code on main writes `money_payment.method = 'CARD'` or `stripe_payment_intent_id` (grep of `api/src`). j_61 also aborts `fake-rail.example` (`j_61.ts:96`). So W5 cannot pass, and the W6/W7 page lines (which need W5's `paid`) cannot either.
* A browser walk of the Pay step, with the door's answers stubbed, on :4471: TO_PAY, offline details, used on click, lost connection, a pay-door 404, and USED. Each at 400/1024/1440 px, keyboard-only, with axe-core.
* `graph.mjs --check`: exit 0.

## What held
* **Firm isolation.** `open` runs under `withFirm` with the firm taken from the token. Another firm's secret under this firm's id, and a malformed token, give the one 404 (R5). `signedLink` also checks that the pay token is firm-first (`pay.ts`).
* **The door never touches `money_*`.** Only the `PayStep` type is in `door.ts`; CardPay is wired in the feature file. All reads and writes go through client money.
* **GET writes nothing.** The check's R1 line found no hash and no audit line after two reads.
* **Deposits, drafts and settled invoices are never offered or linked** (P-567 (3) "no card on a deposit"; AG-6-14 rule 2 "the full amount only"). `firstPayable` filters `deposit: false` and issued invoices; `notPayable` runs again under the row lock.
* **A second click writes nothing** (the `had === hash` check).
* **`payTokenOf` is one-way and domain-separated** (`"fo6j-pay\0"` prefix). Nothing in the answers reveals the signing token.
* **Refusals are in words:** NOT_SIGNED, NOTHING_TO_PAY, LINK_USED, LINK_EXPIRED.
* **The page is good:**
  * axe is clean on TO_PAY, offline and USED;
  * no sideways scroll at 400, 1024 or 1440 px;
  * focus lands on the heading;
  * Tab reaches "Pay CAD 250.00" and Enter goes to the hosted page;
  * the offline details and the reference show (AG-6-49 "offline details when no card");
  * a lost connection gives a `role="alert"` line and the button stays usable;
  * USED shows no buttons.

## Findings

**I1 Important: Pay is offered after the agreement was withdrawn or replaced** (bug class: state precedence, wrong state drives a money action).
* **Where:** `api/src/front-office/signing/door.ts:186` (state), `:174` (pay) and `:158` (`payStep`). All three rely on `ended()` (`:88`), which answers SIGNED whenever `signer.signedAt` is set, whatever the request's status.
* **Failure, reproduced:**
  * The client signed, then the firm's signer declined (request DECLINED, retainer WITHDRAWN; `decline.ts:71`). GET answers 200 `TO_PAY`: "This agreement has been signed. Sample immigration firm asks you to pay invoice INV-0007: CAD 330.00." POST `/pay` answers 200 with a working pay link.
  * The same happens when the request is CANCELLED/UPDATED (`service.ts:82`): TO_PAY INV-0008, and Pay 200.
  * The breaker reproduced it independently (break report M1).
* **Fix:** call `payStep` only while `f.request.status` is `CLIENT_SIGNED` or `SIGNED`. Otherwise answer the ended words; withdrawn and updated words need `ended()`'s order fixed, see P1. Say in the PR whether `SIGNED_OFFLINE` counts. Add a pass and a fail test for each case.

**I2 Important: "it works once" depends on a hash staff can overwrite, so the link re-binds and moves on to other invoices** (bug class: fragile binding, single-use broken). Same root as break report M2, M3 and m1, so it is raised once here.
* **Where:** `api/src/client-money/card/pay.ts:204` and `:222`. The link's only memory of "its" invoice is `money_invoice.pay_link_token_hash === sha(payToken)`.
* **Failure:**
  * The client presses Pay (INV-1 is bound), then staff make a new pay link for INV-1 (`makeLink`, for example to revoke a forwarded link). The signing link's GET finds no bound row, so `firstPayable` picks INV-1 again and shows TO_PAY. Its Pay then rewrites the hash (`:231`): staff's new link gives 404, and the revoked derived link works again.
  * After INV-1 is paid through staff's link, the signing link offers INV-2, a later invoice that may belong to another matter, instead of USED.
  * A client who never pressed Pay and paid by e-transfer is likewise moved on to the next invoice.
* **This breaks the row's** "once paid it answers 'used'". The PR's judgement call 4 understates it: the link does not just lose its binding, it takes the invoice back from staff.
* **Fix:** keep a lasting binding in front office, as an additive column in its own migration folder (the row allows that), for example `fo_signer.pay_invoice_id`. Set it on the first Pay. From then on:
  * USED when that invoice is settled;
  * when its hash is no longer this link's, answer ended ("use the firm's newest link") and never re-bind;
  * never offer a second invoice.
* **Tests:** staff re-link then signing GET and Pay (a fail); paid through staff's link gives USED (a pass).

**I3 Important: no test covers the page's Pay step** (bug class: test proves nothing).
* **Where:** `web/src/modules/front-office/public-sign/sign-page.tsx:275-330` (`PayView`). The diff changes no browser check: `check_fo6cs_signing_page_browser.ts` is untouched.
* The row's line "after payment … it shows 'used' and no buttons" is proved only on the API (R3). j_61's W6 and W7 page lines cannot run on main (see above).
* No test covers the offline branch (AG-6-49), the used-on-click and expired-on-click branches, the frame poll's move to Pay (`:253`), or the keyboard and axe checks on the Pay step. Deleting `PayView`'s offline branch would pass every suite.
* My stubbed walk shows that the page works today. Nothing stops it from regressing.
* **Fix:** add the Pay step's states to `check_fo6cs_signing_page_browser.ts`, each with a pass and a fail:
  * TO_PAY shows the invoice, the amount and one Pay button;
  * offline details with no Pay;
  * USED with no buttons;
  * Pay refused as used changes the page;
  * keyboard, and axe at 375/1024/1440.
* Stubbing the door's answers, as my walk did, is enough while card events are not built.

**N1 Nit (stranding on a pay-door 404):** at `sign-page.tsx:293`, a 404 from `/api/public/pay/…/session` goes through `endedBy` and shows "This link does not work." (seen in my walk), yet the signing link still works. Fix: on a pay-door failure, call the page's `load()` again. This is break report m7.

**N2 Nit (wording):** `SIGNED_LINK_USED` and `USED_WORDS` (`pay.ts:253`, `door.ts:55`) say "its invoice is paid" for an invoice that was credited, written off or refunded. Use neutral words. This is break report m3.

**N3 Nit (race wording):** at `pay.ts:224`, when nothing is bound and no invoice is found under the lock, the answer is LINK_USED "…paid" with no `state`. Answer "This changed; open the link again" instead. This is break report m2.

**P1 Pre-existing (state precedence):** `door.ts:88` answers "This agreement has been signed." for a signer who signed when the request was later declined or withdrawn by the firm. The text was harmless before this PR; I1 is where it starts to matter.

**P2 Pre-existing (the journey test proves nothing on W6/W7's API lines):** `tests/journeys/j_61.ts:65`. `REFUSED` matches "has been signed", so the W6 and W7 API lines pass on a TO_PAY answer. I saw it: both lines show `"state":"TO_PAY"` and pass. qa should tighten them to `state === "USED"`, as the builder suggests.

The breaker's other minors (m4 locked firm shows Pay, m5 "You pay by card" when no card, m6 EXPIRED words while the derived link still pays, m8 Back from the hosted page) are left to the Lead's call. I raise them only through I2 (m6 shares its cause) and do not repeat them here.

## The builder's judgement calls
1. **"The client's invoice" is the person's oldest open invoice.** This needs the Lead. With no retainer→invoice link, a signed retainer can ask for an older invoice from another matter. Fixing I2 at least keeps it to one invoice.
2. **Pay needs no email code.** Sound: the link is the key, as FO-7c part 2a's pay link already is.
3. **Pay is offered only until the signing request expires (Sample: 14 days).** This needs the Lead. A client who signs on day 13 has one day to pay, and m6's words then contradict the link that still pays.
4. **Known limit (binding lost on a new staff link).** Not acceptable as written: see I2.

## Questions (left-out work, P-582)
* **The card payment from the processor's event, and a fake pay page on a copy, are not built.** Without them, j_61 W5 and the W6/W7 page lines cannot pass. That needs a row for the Lead. The row's "j_61 20/20" Done when is unmet for that reason, which is the Lead's call to accept.

**Verdict: Changes.** In the screen skill's words: Block, so the PR is not labelled `review: approved`. To fix: I1, I2, I3.

Reviewer: Changes c9cfad7870e36208e66767548b5ef016ba87769e
