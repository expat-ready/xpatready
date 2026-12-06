qa: capability R1.5 R1.91 R1.97 — all three Partial, one named piece left each; QA-844 closed; new QA-878 (Major)

**qa capability R1.5 · R1.91 · R1.97, for Lead 32 (started by the desk), 6 Dec ~05:0x IST.** Main tested: **5b02ea8fa** (7312709e4 since: records only). Fresh isolated copies, every walk and check twice, live AI off, US$0, :4400 untouched. Report: `product/qa/reports/2026-12-06-capability-R1.5-R1.91-R1.97.md`.

* **R1.5: Partial 4/5.** #4895 and #4961 are green twice: j_5 28/28, the sign-in walk 24/24, pf4br_refresh 76/76, pf4bs_callback 34/34, pf4bs_sign_in 96/96. **Left:** (1) PF-4br part 2 (web token in memory, refresh on a new tab, "Please sign in again"; CDK refresh validity): not merged, no PR. (2) **PF-4bp passkey on the real pool**: not built, no PR; the pool half is on main, domain mode only. (3) The real-pool sign-in on staging (AWS).
* **R1.91: Partial 3/4 against P-916's narrowed Done when** (applied to the row and to `clauses.tsv`). Confirmed, twice each: plan change incl. yearly with price and timing first (plan-change browser check), every change emails (billing_emails 42/42), non-Owner refused. **Not confirmed: card, invoices and cancel through Stripe's hosted portal on test mode.** Open portal is proved only on recorded answers; its live case SKIPs "(the keyed j_91 run, R1.91-4, proves it)".
  **Lead 32's Works ask is held, with evidence.** Walks-stripe [47580787287](https://github.com/expat-ready/xpatready/actions/runs/47580787287), job 145864510815 j_91, is 11/11. Its steps are W1-W5 only: key, webhook secret, set-up script, relay, duplicate and bad signature. It opens no portal, changes no plan and sends no email. `j_91.ts` says part 4 "carries `Completes: R1.91`" (P-606, P-339). **Left: the R1.91-4 keyed j_91 Owner walk**, which has no BACKLOG row → **QA-878**.
* **R1.97: Partial 2/3.** QA-844 #5054 is green twice: chain_anchor 59/59, aud1c_chain 43/43, aud1c_checker 44/44. **QA-844 closed.** The live Object Lock was proved 5 Dec (evidence file). Staging has run #5054 since deploy 47580764097. **Left:** one CloudShell read of the staging archive bucket showing an `audit-chain/<chain>/head-<seq>.json` under COMPLIANCE.
* **qa check updated:** `tests/qa/check_qa_r1_91_plan_walk.ts` now follows P-916 ("Manage plan and billing", not our own Cancel/Update card). It also accepts the keyless copy's 503 in words (#4781). Was 7/10 on those stale lines; now 10/10 twice.

Bugs: 0 Blocker · 0 Critical · 1 Major (QA-878, new) · 0 Minor; 1 closed (QA-844).

**Question for the tech lead**
1. R1.91: does c2 need the keyed Owner walk (R1.91-4)? Recommendation: yes, a runtime row now. If you rule instead that the recorded portal answers are enough, qa will cite your ruling and set Works on run 47580787287.
2. R1.97: can the staging bucket read go into the 7 Dec CloudShell slot, together with the proof-bucket cleanup?

Records only: qa/CAPABILITIES.md, qa/clauses.tsv, qa/BUGS.md, qa/BUGS-CLOSED.md, the report, one qa check.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPrXHjs4Eo56F477bg
