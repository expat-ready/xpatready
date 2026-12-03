**qa capability, lane F: R1.58, R1.61, R1.105, R1.106 are all Partial with every gap named; QA-816 closed** (for Lead 4/5; founder A581). Report: `product/qa/reports/2026-12-03-capability-R1.58-R1.61-R1.105-R1.106-qaF.md`. Main tested: c4f09d6d2, 01435a706 (after #4659), 2ceaf53b5 (after #4662). Isolated copies, live AI off, US$0.

* **R1.58:** Partial, re-walked on e04d2d8dd after #4711 merged. Parts missing: FO-7s3b 1d, 2, 3 and FO-7m. Pay from trust (#4659) works by screens: `check_fo7s3b_pay_browser` 35/35 twice. Refund to client (#4711) works by screens: `check_fo7s3c_refund_browser` 33/33 twice. j_58 24/24 twice on each main.
* **R1.61:** Partial. One part missing: FO-7c2b. QA-816 is fixed and closed: `tests/qa/check_r161_pay_states.ts` 22/22 twice (S10 USED after a hand payment). Clauses 2-3 are confirmed on the offline path. j_61 17/20 on GitHub (walks 47021714006) and twice here.
* **R1.105:** Partial. Parts missing: PF-11 part 2, PF-11s, PF-11c part 2, AUD-2c. A held firm's export downloads (PF-11 part 1). j_105 19/22 twice after splitting W4; `check_pf11_firm_export` 46/46 twice.
* **R1.106:** Partial, unchanged. Parts missing: AS-1c, AS-1s, FO-15a/b/s, CS-106c. j_106 4/10 twice.
* Bugs: 0 new. Closed: QA-816 (Major).

Changes: CAPABILITIES rows R1.58, R1.61, R1.105 and R1.106; clauses R1.61 2-3; QA-816 moved from BUGS to BUGS-CLOSED; `tests/journeys/j_105.ts` (W4 split into API and screen halves, W5 label; tests only); the report and its run logs.

Done when: `python3 product/tools/clauses.py check` exits 0 with no problems, and `ci` and `pr-rules` are green on the head. Records and tests only.

Duplicate check: qa C's #4616 scored R1.105, R1.61 and R1.106 on e298580f5. This PR re-scores them after #3411, #4659 and #4662. The open qa PRs #4605 and #4606 are after-merge notes on older heads.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJnmvL9bKf2gSDDpXWg
