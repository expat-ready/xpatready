qa: capability R1.57 — Works

**Verdict: R1.57 Works (P-339).** All 3 clauses are confirmed on keyed j_57 runs (Stripe test mode) on main. Each run was started by its own push to main, with no dispatch:
* https://github.com/expat-ready/xpatready/actions/runs/47720232157 (job 146306803471, on abdfd70a9, the merge of #5553): **27/27**
* https://github.com/expat-ready/xpatready/actions/runs/47728212533 (job 146332373192, on a5a4f8015): **27/27**
* https://github.com/expat-ready/xpatready/actions/runs/47736754554 (job 146361685152, on 08fb6763d): **27/27**. Nothing walks-stripe watches changed from 08fb6763d to main's head.

Main's sha at scoring: **cea92632c** (fresh fetch, 7 Dec 08:34 IST). The records diff:
* the R1.57 row of `qa/CAPABILITIES.md`: Works, cea92632, with the run ids;
* the three R1.57 lines of `qa/clauses.tsv`: confirmed at abdfd70a;
* `qa/reports/2026-12-06-capability-R1.57-rewalk.md`.

QA-885 is fixed (#5392, #5507, #5539, #5553). Its BUGS.md row is not moved here. History of the re-walk follows.

**What and why.** Lead 41's ask: re-walk R1.57 (card payment of invoiced fees into the firm's operating account) for Works after #5392 (QA-885, card-only Checkout) and #5299 (FO-7c part 5). Records only, no app code.

**Duplicate check.** Fresh fetch: origin/main **b8eb29a41**, 6 Dec 22:00 IST. No open PR is an R1.57 re-walk (searched the 28 open PRs' titles for R1.57 and QA-885).

**Verdict: Partial, 2 of 3 clauses (unchanged). Not Works (P-339).**
* Keyed j_57 on #5392's merge: walks-stripe run https://github.com/expat-ready/xpatready/actions/runs/47643362327 (job 146063335144, on 194e23c35; nothing j_57 runs changed up to b8eb29a41): **17 PASS, 10 FAIL**. W1 (account ACTIVE read from Stripe) and W3 (card offered) pass in test mode. **W4 times out on `checkout.stripe.com`**: no `#cardNumber`, and no method chooser found (no "NOTE QA-885" line), so the card-only filter did not fix it. W5, W6, W9 fail after it.
* Fake rail (J57_RAIL=fake, no Stripe key in this copy) on fresh isolated copies at b8eb29a41: **27/29 twice**; only W1 and W4 fail, both Stripe-only. Clause 2 (operating, never trust) and clause 3 (declined card leaves the invoice unpaid with the reason) re-confirmed.
* The artifact's trace could not be read here (quoted: `Forbidden (agent proxy: no rule or network setting allows this host)` for the artifact blob host); not worked around.

**Update 7 Dec ~02:0x IST (Lead 43, after #5507).** Fresh fetch: origin/main **4051c72dd**, 01:58 IST. Keyed j_57 on #5507's merge: walks-stripe run https://github.com/expat-ready/xpatready/actions/runs/47694796606 (job 146226284209, on bcfcb3155; nothing j_57 runs changed up to 4051c72dd): **17 PASS, 10 FAIL**. W4 now gets past the card field but times out on a click (`TimeoutError: locator.click: Timeout 30000ms exceeded.`). By the timings (no NOTE line; 42 s = about 12 s of field probes + 30 s on the click) it is most likely the Pay button, which was not actionable. The trace could not be read here (artifact host refused). Verdict unchanged, **Partial**; the R1.57 row and clause 1 are updated to 4051c72d.

**Update 7 Dec ~04:1x IST (Lead 43, after #5539).** Fresh fetch: origin/main **6ec1ce8e0** (the merge of #5539), 04:04 IST. Keyed j_57 on that head: walks-stripe run https://github.com/expat-ready/xpatready/actions/runs/47707330615 (job 146265750006): **21 PASS, 6 FAIL**. **W4 passes**: the card pays on Stripe's hosted page (CAD chosen) and comes back. Stripe declines 0002 (W6). QA-885 is fixed. Still failing: W5 (no card payment booked, invoice Open), W6's reason and declined state, W9. Cause, read from main's code: j_57 starts no Stripe event relay (j_91 uses `stripe-relay.ts`), and the card poll runs hourly, so Stripe's events never reach the runner's copy. **Verdict: Partial.** Clause 1 is confirmed keyed at 6ec1ce8e. Clauses 2 and 3 are confirmed on the fake rail only. Works needs W5, W6 and W9 keyed on main (P-339).

**Update 7 Dec ~06:xx IST (Lead 43, after #5553): Works.** No dispatch. #5553's merge (abdfd70a9) started walks-stripe by itself: https://github.com/expat-ready/xpatready/actions/runs/47720232157 (j_57 job 146306803471), **success, j_57 27 PASS 0 FAIL** on Stripe test mode. W4 pays on Stripe's page; W5 is booked by Stripe's relayed event into OPERATING, Paid, no trust entry; W6 is declined and unpaid with the reason; W9 shows it in Money › Payments. Fresh fetch at scoring: origin/main **44a349659**; nothing walks-stripe watches changed after abdfd70a9. Local fake-rail re-runs at 44a349659: 27/29 twice; only the 2 Stripe-only steps fail, and the keyed run passes them. All 3 clauses are confirmed keyed (P-339), so the R1.57 row is **Works**. QA-885 is fixed (#5392, #5507, #5539, #5553); its BUGS.md row is not moved here.

**Update 7 Dec ~08:1x IST (Lead 45): second keyed run, Works holds.** 3a5a6ef560 (QA-885) and c241e72f44 (QA-885b) were already in abdfd70a9's 27/27 run. A second run, started by a later push to main (no dispatch): https://github.com/expat-ready/xpatready/actions/runs/47728212533 (j_57 job 146332373192, on a5a4f8015): **27 PASS, 0 FAIL**. Fresh fetch: origin/main **a09207351**, 08:05 IST; no walks-stripe path changed since a5a4f8015. W4 passed both times, so there is no failing trace to read.

**Touches.** The R1.57 row of `qa/CAPABILITIES.md`; the three R1.57 lines of `qa/clauses.tsv` (A389: each walk marks the clauses it scores; same verdicts, new report and commit; `clauses.py check` 0 problems); `qa/reports/2026-12-06-capability-R1.57-rewalk.md`. `qa/clauses.tsv` was not in the item's Touches list: said here, not silent. QA-885 in `qa/BUGS.md` is left as is (still open); the new evidence is in the report.

**Question for the tech lead.** Can someone on the Mac open the trace of artifact `walk-j_57-stripe-194e23c35…` (run 47643362327) and say what Checkout showed at W4: card fields with other ids, a frame, or an error page? That decides QA-885's next fix.

Bugs: 0 Blocker · 0 Critical · 0 new Major · 0 Minor (QA-885 Major still open).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovVwKszRPn1ZhUrcT7
