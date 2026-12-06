**qa capability R1.57 (card payment of invoiced fees into the firm's operating account): Partial, 2 of 3 clauses. Clause 1 still not confirmed (QA-885, Major).** For Lead 37. Main tested: a05569241. Report: `product/qa/reports/2026-12-06-capability-R1.57.md`.

* **Keyed j_57 on main** (Stripe test mode, environment stripe-test): walks-stripe run [47609001370](https://github.com/expat-ready/xpatready/actions/runs/47609001370), job 145954738405, on a14dcd7ec, the merge of #5299. Nothing j_57 runs changed up to a05569241. Score: **17 PASS, 10 FAIL**.
  * **W1 now passes**: the Owner's check reads the account from Stripe, PENDING → ACTIVE with charges on. W3 offers the card.
  * **W4 fails**: on checkout.stripe.com the card number is never fillable (30 s timeout). W5, W6 and W9 cannot run after it.
* **Likely cause, not confirmed** (this cloud lane cannot download the artifact's step shots): the card rail's Checkout session (`card/stripe-rail.ts:59`) sets no `payment_method_types`, so the card form is collapsed among the dynamic methods. QA-885 has the details. Owning lane: runtime.
* **Fake rail** (`J57_RAIL=fake`, fresh isolated copies at a05569241): **27/29 twice**. The only FAILs are the two Stripe-only steps (W1's read from Stripe, W4 on Stripe's page).
  * Clause 2 re-confirmed: W5 `CARD:OPERATING:125000`, no trust entry, invoice Paid; W9 lists the payment.
  * Clause 3 re-confirmed: W6 leaves the invoice unpaid (30000), and the reason shows in `declined`, in the trail and on the pay page.

Changes: the R1.57 row in `qa/CAPABILITIES.md`; the three R1.57 lines in `qa/clauses.tsv` (clause 1 stays `not`; all three now cite this report, a0556924); `qa/BUGS.md` row **QA-885**, which the qa skill requires for a found bug (self-assigned: QA-881..884 are on open #5339); the report. Records only, no app code.

Bugs: 0 Blocker · 0 Critical · 1 Major (QA-885) · 0 Minor.

**Questions for the tech lead:**
1. Fix QA-885 in the app, in j_57, or both? Recommendation: the app, by limiting the card rail's Checkout to card, as platform billing already does. R1.57 is card payment, and a non-card method would settle by a path R1.57 does not book.
2. After the fix merges, walks-stripe runs j_57 on the merge, and qa re-scores R1.57 from that run.

Done when: the row is scored; `python3 product/tools/clauses.py check` exits 0 (it does: 0 problems); `ci` and `pr-rules` are green.

Duplicate check: no other open PR scores R1.57.

Review: fresh Opus reviewer, round 1 on bc6aa292c9: Approve, 0 Important, 2 Nits, both fixed in f83bd1308d. Round 2 was diff-only and approved f83bd1308d with no findings. The head after f83bd1308d adds only this PR-body file.
Reviewer: Approve f83bd1308d83c7a607db92079931cada6134e842

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiS4nXtb142B8ZrG7wZ
