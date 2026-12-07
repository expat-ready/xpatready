Title: qa: capability R1.91 — Works 4/4 after #5574: keyed j_91 26/26 on main (walks-stripe 47736754554, 47754590346); QA-878 closed

**What and why.** `/qa capability R1.91` for Lead 46, run after #5574 (R1.91-4: the keyed j_91 walks the Owner to a cancel in Stripe's hosted portal) merged as 08fb6763d3. Scored on P-916's narrowed Done when, on main aa8cca580d. Records only, no app code. Live AI off, US$0: Stripe test mode runs on GitHub only, and no priced button was pressed.

**Results.**
* P-339: walks-stripe on main. [47736754554](https://github.com/expat-ready/xpatready/actions/runs/47736754554) (08fb6763d3, #5574's merge) and [47754590346](https://github.com/expat-ready/xpatready/actions/runs/47754590346) (ef63608029): keyed j_91 **26 PASS, 0 FAIL** in each. That covers plan change and yearly with "What happens" first (W7-W8), one email per change (W9), the hosted portal from Plan and billing (W10), cancel with Stripe's own controls, followed by one cancel line, one email and "Cancels on" on screen (W12), and the non-Owner refused (W11).
* Locally on head aa8cca580d (it differs from ef63608029 only in mailbox/messages files), on fresh isolated copies: j_91 unkeyed 3/3 twice; `check_pf16_billing_emails` 47/0 twice.
* Clause 2's card and invoice halves: W3's set-up exits 0 and writes the prices only when Stripe reads the portal configuration back with card update, invoice history and cancel on (`stripe-setup.ts:130-133`, `:190`).

**Records.** `qa/CAPABILITIES.md` R1.91: **Partial → Works**, with both run ids. `qa/clauses.tsv`: 4 of 4 confirmed, and `clauses.py check` finds 0 problems. QA-878 closed and moved to `history/qa-bugs-closed-2026-12-07-r191.md`. Report: `qa/reports/2026-12-07-capability-R1.91.md`, with the run logs.

**Bugs:** 0 Blocker · 0 Critical · 0 Major · 0 Minor. **Questions for the tech lead:** none.

**Review.** Records only (qa reports, CAPABILITIES, clauses.tsv, BUGS, history). qa read the records commit below against both GitHub runs and the local logs. The only commit after it adds this body file, which is records only.

Reviewer: Approve bdf5d51696448a4b7e8b10466fe5b3a60a535f55

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovRk4y9R36QcNwdjYM
