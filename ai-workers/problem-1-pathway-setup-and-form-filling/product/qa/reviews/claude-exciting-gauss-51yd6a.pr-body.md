qa: capability R1.57 re-walk — Partial (2 of 3); W4 still fails on Stripe's page after #5392 and #5507, QA-885 stays open

**What and why.** Lead 41's ask: re-walk R1.57 (card payment of invoiced fees into the firm's operating account) for Works after #5392 (QA-885, card-only Checkout) and #5299 (FO-7c part 5). Records only, no app code.

**Duplicate check.** Fresh fetch: origin/main **b8eb29a41**, 6 Dec 22:00 IST. No open PR is an R1.57 re-walk (searched the 28 open PRs' titles for R1.57 and QA-885).

**Verdict: Partial, 2 of 3 clauses (unchanged). Not Works (P-339).**
* Keyed j_57 on #5392's merge: walks-stripe run https://github.com/expat-ready/xpatready/actions/runs/47643362327 (job 146063335144, on 194e23c35; nothing j_57 runs changed up to b8eb29a41): **17 PASS, 10 FAIL**. W1 (account ACTIVE read from Stripe) and W3 (card offered) pass in test mode. **W4 times out on `checkout.stripe.com`**: no `#cardNumber`, and no method chooser found (no "NOTE QA-885" line), so the card-only filter did not fix it. W5, W6, W9 fail after it.
* Fake rail (J57_RAIL=fake, no Stripe key in this copy) on fresh isolated copies at b8eb29a41: **27/29 twice**; only W1 and W4 fail, both Stripe-only. Clause 2 (operating, never trust) and clause 3 (declined card leaves the invoice unpaid with the reason) re-confirmed.
* The artifact's trace could not be read here (quoted: `Forbidden (agent proxy: no rule or network setting allows this host)` for the artifact blob host); not worked around.

**Update 7 Dec ~02:0x IST (Lead 43, after #5507).** Fresh fetch: origin/main **4051c72dd**, 01:58 IST. Keyed j_57 on #5507's merge: walks-stripe run https://github.com/expat-ready/xpatready/actions/runs/47694796606 (job 146226284209, on bcfcb3155; nothing j_57 runs changed up to 4051c72dd): **17 PASS, 10 FAIL**. W4 now gets past the card field but times out on a click (`TimeoutError: locator.click: Timeout 30000ms exceeded.`). By the timings (no NOTE line; 42 s = about 12 s of field probes + 30 s on the click) it is most likely the Pay button, which was not actionable. The trace could not be read here (artifact host refused). Verdict unchanged, **Partial**; the R1.57 row and clause 1 are updated to 4051c72d.

**Touches.** The R1.57 row of `qa/CAPABILITIES.md`; the three R1.57 lines of `qa/clauses.tsv` (A389: each walk marks the clauses it scores; same verdicts, new report and commit; `clauses.py check` 0 problems); `qa/reports/2026-12-06-capability-R1.57-rewalk.md`. `qa/clauses.tsv` was not in the item's Touches list: said here, not silent. QA-885 in `qa/BUGS.md` is left as is (still open); the new evidence is in the report.

**Question for the tech lead.** Can someone on the Mac open the trace of artifact `walk-j_57-stripe-194e23c35…` (run 47643362327) and say what Checkout showed at W4: card fields with other ids, a frame, or an error page? That decides QA-885's next fix.

Bugs: 0 Blocker · 0 Critical · 0 new Major · 0 Minor (QA-885 Major still open).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovVwKszRPn1ZhUrcT7
