# FO-7c part 2a: review round 9 (diff only), PR #3633

* Head reviewed: `456ef5d2131d1503ae1f18cbdbd400f2ba8f0f4c` (branch `claude/eloquent-goodall-y7jjmw`).
* Scope: `git diff a68a1955300e3e12b1d65b8c52e268cd55599aa7..456ef5d21` only (`REVIEW.md` §6; round 8's reviewer approved `a68a19553`, and the tech lead allowed round 9 as diff only). The code diff is `studio/api/src/client-money/card/pay.ts` (+8/−5) and `studio/tests/check_fo7c_pay_link.ts` (+17/−6). The other two files in the diff are round 8's break report and review records.
* Journey test: not run. This round changes only a server rule and its test, with no screen change, and the brief limits it to the diff. No journey score is given.

**0 Important, 2 Nit, 0 Pre-existing**

## What the diff had to do
| # | Ask | Where | Holds? | Fails without the fix? |
|---|---|---|---|---|
| 1 | Round 8 break M1, plus the tech lead's answer (P-607, fail closed). `payAllowed` lets payment through only for ACTIVE or TRIAL. Every other status refuses with the neutral words and the contact line: one test per status, plus a test that TRIAL passes. | `pay.ts:62-65` (`!!f && (status === "ACTIVE" \|\| status === "TRIAL")`). A missing firm row also refuses. Tests: `check_fo7c_pay_link.ts:172-178` loop over SECURITY_LOCK, PAYMENT_HOLD, DELETED, ABANDONED and PROVISIONING, one `ok` each. `:179-181` is the TRIAL pass. These cover all seven values of `PlatformFirmStatus` (`prisma/schema/platform.prisma:16-24`), and a status added later is refused by construction. | Yes | Yes. With the old rule (`!== "SECURITY_LOCK"`) put back, PAYMENT_HOLD, DELETED, ABANDONED and PROVISIONING fail (4), and so do the two `before + 9` counts. Result: 46/52. |
| 2 | Round 8 break M2 (SA-2-35). While payment is refused, the door's offline answer shows no saved operating or transfer details, only the neutral words and the contact line. | `pay.ts:134-142`. The settings row is read only when `allowed`; otherwise `details` is null, so `contact` is always set. The test first checks that the firm *does* have saved details, so `details === null` cannot pass by accident. It then asserts that `contact` starts "Please contact" and that no "lock" or "hold" appears. | Yes | Yes. Forcing the settings read on (`true ? …`) makes all 5 status tests fail. Result: 47/52. |
| 3 | Round 8 reviewer Nit 1. A link stored on a deposit invoice gets the door's one 404 on GET and on the session, and no hosted page is made. | `check_fo7c_pay_link.ts:113-117`. The test seeds the hash by SQL, then asserts 404 `LINK_NOT_WORKING` on GET and POST and no `createHostedPayment` for that invoice. This is a test of the existing `notPayable` → `notWork()` path (`pay.ts:118`). | Yes | Yes. With the `v.deposit` check turned off, this test fails, along with the staff-route deposit test. Result: 50/52. |

## Extra checks the brief asked for
* **Staff route (`makeLink`, `pay.ts:97`).** It calls the same `payAllowed` inside the transaction, so behaviour on that route changes too. Staff at a PAYMENT_HOLD, PROVISIONING, ABANDONED or DELETED firm now get 409 `NOT_AVAILABLE` instead of a link. TRIAL works as before. This is the sensible result: a client cannot pay a link from that firm anyway, so none is handed out. One part is untested: see Nit 1.
* **`before + 8` → `before + 9` (`:212`, `:218`).** The count is honest. `sessions()` counts `createHostedPayment` calls on the fake rail (`:89`), and `before` is set at `:136`. The new TRIAL block (`:179-181`) asserts `ts.status === 200` with a `url`, which is exactly one more hosted-page call. The 5 refused-status sessions make none, because they are refused before `cardAccount`. The old rule produces 8 here, so the +9 count also catches a regression.

## Findings
**Nit 1: staff-route refusal for the newly refused statuses is untested** (test gap). `pay.ts:97` now refuses five statuses on `POST /front-office/money/invoices/:id/pay-link`, but no test asserts it. The loop at `check_fo7c_pay_link.ts:172-178` checks only the public door. Fix: inside the same loop, add a `call(tOwner, "POST", LINK(I4))` (or any payable invoice). Assert 409 `NOT_AVAILABLE` and that the stored hash did not change.

**Nit 2: stale pointer in a test comment** (wording). `check_fo7c_pay_link.ts:179` says the TRIAL session is "the 9th hosted-page call counted from `before` below". But `before` is set *above*, at `:136`. Only the `before + 9` assertions come below (`:212`, `:218`). Fix: "counted from `before` (`:136`); asserted at the `before + 9` checks below".

## Tests run (this head, Postgres on 127.0.0.1:54329; :4400 not touched)
* `tsx studio/tests/check_fo7c_pay_link.ts`: **52 passed, 0 failed**. The count rose from 46 at round 8 by 1 deposit-door test, 4 more status tests and 1 TRIAL test.
* Three mutation runs, each undone right after. The working tree is clean.
  * The old `payAllowed` rule put back: 46/52.
  * The details read forced on while refused: 47/52.
  * The deposit check turned off: 50/52.

**Verdict: Approve.** There is no open Important. The two Nits are optional.

Reviewer: Approve 456ef5d2131d1503ae1f18cbdbd400f2ba8f0f4c
