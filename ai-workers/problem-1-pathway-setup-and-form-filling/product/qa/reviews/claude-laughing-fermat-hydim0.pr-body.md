**What and why.** R1.58 (trust or operating on every payment, a ledger per client, the "to move" list) is Partial. qa's capability run (expat-ready/xpatready#4576) found that a person can put money into trust on screen but can't take it out: no screen reaches `POST …/trust/applications`, `POST …/trust/refunds` or `/trust/to-move`. This PR builds **FO-7s3b part 1b, Pay from trust on an issued invoice** (concept `screens/fo-7s-money/concept-trust.md` (e), "Pay from trust…"; AG-6-68 r1-r3, r5, r7, r10, §8; P-603). It's the first of the two ways money leaves trust.

First line: no migration. `front-office/sales/contract.ts` (shared, `Problem`) gains two optional fields, `duplicateOf` and `availableMinor` (additive).

**What a person can now do.** On an owing invoice whose Bill-to holds trust money for it, "Pay from trust…" opens a right panel. The panel says "Available from Client B before a case: CAD 1,130.00 · Balance due: CAD 2,000.00" and prefills the lower amount, which the person may lower. On success it says "Paid from trust: CAD 1,000.00 · Balance due: CAD 1,000.00". If someone else got there first, the panel says "Only CAD 130.00 is available." and updates the available figure. If the money is a cheque not yet cleared, the panel shows the server's question with "Pay anyway". If the same amount was paid in the last 2 minutes, it shows "… a moment ago. Pay it again?" with "Pay again".

**What is still missing for R1.58 after this PR** (each its own small PR, in this order):
1. **FO-7s3b part 1c:** Refund trust to client (reason required) on the client's Money view (`POST …/trust/refunds`, on main).
2. **FO-7s3b part 1d:** the issue dialog's "Pay CAD X from trust now" tick on a draft (`?payFromTrustMinor=`, on main).
3. **FO-7s3b part 2:** To move (`/money/to-move`): lines per currency, "I moved these" with the bank-transfer date, "Undo this batch" with a reason (routes on main; a batch-list read for past batches is gap G9).
4. **FO-7s3b part 3:** the deliberate pick of another case's money (r4).
5. **FO-7m:** the monthly trust check (qa #4576).

**Plan (as built).**
* API (an FO-7q read addition, gap G6 in the concept: "The 'available' figure needs a read"):
  * `trust/money-out.ts`: `trustAvailable(tx, firmId, invoice)`, read the way `applyTrust` reads it with no pick (the Bill-to's own money on the invoice's case, or before a case; never more than the party's whole balance).
  * `reads/invoices.ts`: the detail read answers `trustAvailableMinor` while trust shows (0 unless the invoice is issued and owing).
  * `reads/actions.ts`: PAY_FROM_TRUST joins the one actions table. It's offered on Open, Overdue or Part paid, with `agent/invoice:issue` (the route's key, AG-6-68 §8), when `trustAvailableMinor > 0`.
* Web:
  * `trust/pay-from-trust.tsx`: the panel. It sends no `pick` (same payer only, r2).
  * `invoices/detail.tsx`: the button, from `allowedActions` only (BR-10).
  * `trust/contract.ts`: `paidWords` (r10).
  * `sales/contract.ts`: `problemOf` keeps `duplicateOf`, so "Pay again" names the entry the server asked about.
* Every limit is the server's. It reads the balance again under the party's lock (r7). The panel checks only "up to the lower of available and due" before sending, and words a refusal as the server gives it.
* Test: `tests/check_fo7s3b_pay_browser.ts` (browsers on an isolated copy, the database read underneath) and two DW4 lines in `tests/check_fo7q_reads.ts`.

**Done when** (this part; each line has a named test, a pass and a fail):
* Only the Bill-to's money on the invoice's own case counts (r1, r2): a case invoice offers that case's money, an invoice with no case the money before a case. P9.
* Two asks in a row (a repeat of uncleared money) end in one payment after both confirms; an unknown outcome says "could not confirm", never "not paid". P10, P11.
* Two browsers each pay CAD 1,000.00 from CAD 1,130.00: one succeeds and the other sees "Only CAD 130.00 is available.", and the database holds one withdrawal (AG-6-68 r7). `check_fo7s3b_pay_browser.ts` P2.
* The success says "Paid from trust: CAD X · Balance due: CAD Y" and the invoice shows both figures (r10); the ledger's entries sum to the balance shown. P3.
* Offered only on an owing invoice, with `agent/invoice:issue`, while the Bill-to holds money for it; the amount is prefilled at the lower of available and due (r1-r3). P1, P7, DW4.
* An amount over the limit is refused on the panel and nothing is written. P4.
* A repeat within 2 minutes asks first, and so does an uncleared cheque (r5); nothing is written until the person confirms. P5, P6.
* P-603 (this part's pages): no button on the invoice, Money › Trust or the client's Money view takes money out of trust except "Pay from trust…". P8.
* Keyboard only; axe-core 0 serious with the panel open; 375, 1024 and 1440 px with no sideways scroll. K.
* Green `ci` and `pr-suites`, an Opus reviewer's `Reviewer: Approve <head>` and the breaker's verdict on the exact head (P-303, money).
* Stop after 3 tries on any step.

Rules settled: same payer only, the invoice's own case or money before a case (AG-6-68 r1, r2); the amount at most the lower of available and due (r3); a repeat within 2 minutes and uncleared money ask first (r5); the balance read again under the party's lock (r7, server, unchanged); the success words (r10); the route's key `agent/invoice:issue` (§8); no other way out of trust on these pages (P-603). Not a Completes line: R1.58 still needs parts 1c, 1d, 2, 3 and FO-7m.

Mutation: PAY_FROM_TRUST offered without money available (`&& (f.trustAvailableMinor ?? 0) > 0` removed from reads/actions.ts) -> tests/check_fo7q_reads.ts fails (exit 1; "R1.58 FO-7s3b DW4 fail" red)
Mutation: the same-payer available read returns nothing (`trustAvailable` returns 0 in trust/money-out.ts) -> tests/check_fo7s3b_pay_browser.ts fails (exit 1; P1 pass red, no button)
Mutation: the panel's limit (the lower of available and due) removed (pay-from-trust.tsx `if (p.cents > most)` never true) -> tests/check_fo7s3b_pay_browser.ts fails (exit 1; P4 pass red)
Mutation: the refusal's words kept on screen after the invoice is read again (pay-from-trust.tsx clears the problem on a prop change, as the first build did) -> tests/check_fo7s3b_pay_browser.ts fails (exit 1; P2 pass red: the loser's panel no longer says "Only CAD 130.00 is available.")
Mutation: every answer given since the panel opened is resent (pay-from-trust.tsx keeps only the newest answer) -> tests/check_fo7s3b_pay_browser.ts fails (exit 1; P10 pass red: the repeat is asked again after "Pay anyway")
Mutation: an unknown outcome (no answer, a 5xx) never says "Nothing was paid" (pay-from-trust.tsx says it anyway) -> tests/check_fo7s3b_pay_browser.ts fails (exit 1; P11 pass and P11 fail red)
Mutation: the available figure counts only the invoice's own case (`trustAvailable` reads before-a-case money for every invoice) -> tests/check_fo7s3b_pay_browser.ts fails (exit 1; P9 pass red)
Mutation: "Pay anyway" sends `unclearedAcknowledged` (the line removed in pay-from-trust.tsx) -> tests/check_fo7s3b_pay_browser.ts fails (exit 1; after P6 fail, the confirm never pays and the walk stops red at its wait for the success words)
Mutation: "Pay again" sends `duplicateOf` (the line removed in pay-from-trust.tsx) -> tests/check_fo7s3b_pay_browser.ts fails (exit 1; after P5 fail, the confirm never pays and the walk stops red at its wait for the success words)
Mutation: a confirm outlives a changed amount (pay-from-trust.tsx as at 1b178b0bf, the amount box not clearing the answers) -> tests/check_fo7s3b_pay_browser.ts fails (exit 1; P12 pass red: "paid without asking", one withdrawal of CAD 50.00)
Mutation: the payer name with no wrap (pay-from-trust.tsx as at 1b178b0bf) -> tests/check_fo7s3b_pay_browser.ts fails (exit 1; P13 pass red: panel 746 px wide in 374)

**Checks and results** (isolated copy `fo7s3p` on :4754, `AI_LIVE=off PLATFORM_IDENTITY=local`, never :4400):
* `tsx studio/tests/check_fo7s3b_pay_browser.ts 4754 xr_studio_fo7s3p`: 35/35, exit 0 (after the breaker's fixes); 33/35, exit 1 with the panel as at 1b178b0bf (P12, P13 red).
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_fo7q_reads.ts`: 54 passed, 0 failed, exit 0.
* `tsc --noEmit` web: exit 0; api `tsconfig.check.json`: no error in a changed file. The 15 errors it prints are in tests this PR doesn't touch (`check_c69_runs`, `check_cost_check`, `check_vv_checklist`, `check_x2b_bulk_apply`).
* `run-suites.sh --changed` selected every suite (actions.ts feeds the invoice detail every browser suite reads), so per /next §4 only this PR's own suites ran here; the PR's GitHub check runs the rest.
* Mutations: each of the nine above was applied alone, the named test run on the same isolated copy (the web rebuilt or the server restarted as needed), and the file put back. All nine exit 1; logs on this lane's copy.

**Bugs the check found while building (fixed before the first commit):** (1) the panel's reset ran again when the invoice was read after a refusal, which wiped "Only CAD 130.00 is available." off the screen; it now resets only on opening. (2) the panel read the route's answer with the wrong shape, so a payment that went through said "Nothing was paid from trust". It now reads `invoice.dueMinor`, and any 2xx says it was paid.

**Review round 1** (Opus reviewer on 40784b0fe: Changes, 3 Important; `product/screens/fo-7s-money/review-fo7s3b-p1b.md`), all fixed in 1b178b0bf with a test that failed first:
* I1: a repeat of uncleared money looped between the two asks. Every answer is now kept and resent (P10).
* I2: a lost answer or a 5xx said "Nothing was paid" even when the withdrawal was saved. It now says "No answer yet … could not confirm" (P11).
* I3: no invoice in the test had a case. Added P9: case money versus money before a case.
* N1: `availableMinor` is read from the refusal instead of from its words.
* N2: "Change the amount" moves focus to the amount box.

**Breaker** (Opus, on 1b178b0bf: Approve, 0 Blocker, 0 Major, 2 Minor; `product/screens/fo-7s-money/break-report-fo7s3b-p1b.md`), both fixed with a test that failed first:
* m1: a "Pay anyway" for CAD 10.00 that never reached the server still counted when the amount became CAD 50.00. Changing the amount now drops every answer, so the server asks again (P12).
* m2: a 100-letter payer name with no space ran past the panel's edge. It now wraps (P13).
* Found while re-running after the merge of main: focus did not reach the question in about 1 run in 3 (P5 red). A frame request raced React's commit after the awaited request. Focus now moves in an effect once the question or the refusal is on screen. P5 now waits up to 2 s for focus and doesn't read it at once. 4 runs in a row: 35/35.

**Questions for the tech lead**
1. **Question for the tech lead: an API line in a screens row.** The row's Touch list names only web files. Pay from trust needs the "available" figure and `allowedActions` (gaps G6 and G22, named in part 1a's PR #3805 as FO-7q additions). I added both here (3 small API changes, about 20 lines, no schema, read-only) rather than open a separate FO-7q row first. My recommendation: accept them in this PR. Pay from trust's limit rule then lives in one place (`money-out.ts`), and a split would leave a screen with nothing to read.
2. **Question for the tech lead: the issue-dialog tick's default.** The backlog row says "off by default (Q5, ruled by Lead B)". The concept says "ticked by default (AG-6-68 r2; rows rev 16.36)", and BACKLOG rev 16.36 says "pre-ticked". It doesn't affect this PR. My recommendation: pre-ticked, per rev 16.36 and the concept, as the newer ruling. Please confirm before part 1d.

Explainer
* What changed: an invoice the client owes can now be paid with the money the firm already holds in trust for that client, from a panel on the invoice. It's the first way out of trust on screen.
* Why: qa found that people could put money into trust but could not take it out by screens (R1.58 Partial, #4576).
* What could break: the panel only sends what the person typed. The server still decides every limit under its lock (never below zero, never over the balance due, same payer only), and those rules are unchanged here. A risk is a wrong "available" figure on the invoice, which would only change what is prefilled; the server refuses an amount it doesn't hold.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (FO-7s3b, Pay from trust, trust/applications), open PRs (`7s3`, `ledger`, `trust`, `to move`, `R1.58`, `fo-7`: #4599, #4550, #3808, #3692 and #3177 don't build it), `main`'s web code (no caller of `trust/applications` under `web/src`; part 1a merged in #3805) and qa/BUGS.md (no open R1.58 row); none.

Docs read: none (no new library API; the same Panel, Notice, zod and Playwright/axe calls as `credit-note-panel.tsx` and `check_fo7s3b_ledger_browser.ts`)

Card unchanged: row files `web/src/MODULE.rows/FO-7s3b-1b.md` and `api/src/client-money/MODULE.rows/FO-7s3b-1b.md` carry this row's entry points and tests.

On the demo (after merge): sign in as a Billing person, answer the trust question Yes as the Owner, record a trust deposit for a client, issue that client an invoice, then open the invoice and use "Pay from trust…".

Cost: US$0 (no model call, live AI off). Context share: about 45% of this lane's session.

Reviewer and breaker: breaker Approve on 1b178b0bf (2 Minor, fixed); reviewer round 2 Approve on a973549bb552401b5907ea223ef3e45009f546bc (0 Important, 1 Nit fixed in this body; `screens/fo-7s-money/review-fo7s3b-p1b.md`). Code head a973549bb; later commits are records only.
