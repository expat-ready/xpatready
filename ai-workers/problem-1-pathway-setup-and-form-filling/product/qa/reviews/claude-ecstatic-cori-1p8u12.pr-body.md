**qa: explore nightly QA-N6, split per Lead 38's ruling (b): j_111 and j_119 walk fixes, j_10 W3 and W4; bugs QA-881..884**

Row QA-N6 (nightly 47594909044). Tests and records only: no app code, and no pf28 allow-list or check_pf28_inputs change.

* **j_111 (18/18 locally):** W4 typed the UTC day, but the Invoices list filters by the firm's day (Toronto), so it was empty on every nightly run near 02:00 UTC. The walk now types the day the list itself shows (`issuedOn`). The underlying day mismatch between Money screens is logged as **QA-881**.
* **j_119 (26/26):** W2 prints a per-service diff. The failing part was the `business-numbers` line (PF-118 part 2), which has no adapter fact. Each row is now held to the facts the API gives it; that one line is the only exception.
* **j_10 W4 (PASS):**
  * `plat_system_integration` is left out of the counts (the R1.119 health job writes it in the background).
  * New **W4 fail** line: a control row stored after the sweep is caught (`["plat_banner:1"]`).
* **j_10 W3:**
  * The run-time schema count is 19 → 28, each reviewed and the reasons written beside the constant (PASS).
  * Over-long text is now 20,001 characters (Message many and a follow-up step's body hold exactly 20,000).
  * me/video's body/query crossing becomes a NOTE.
* **Waits for the QA-882..884 row (ruling (b)):** the W2 walk side, kept at f65b592ef0 / b84e886768. It holds the real path keys, the object probe falling back to a number, and three by-design `missing` lines with the ceiling at 40.
* **walk j_10 stays red as ruled:** W2 platform (72 probes) and money (7) on random keys; W3 over-long on those keys plus the product faults QA-882, QA-883, QA-884. Local run: 17 PASS, 3 FAIL.

Report: `product/qa/reports/2026-12-06-explore-nightly-QA-N6.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTqhHu9sUyFFtNN8kS
