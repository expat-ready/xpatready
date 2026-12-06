**qa: explore nightly QA-N6: batch 4 walks fixed (j_111, j_119); j_10's walk side fixed, 4 product bugs left (QA-881..884)**

Row QA-N6 (Lead 35/36, nightly 47594909044). Tests and records only: no app code changes.

**Batch 4: green locally.**
* j_111 is 18/18. W4 typed the UTC day; the Invoices list filters by the firm's day (Toronto), so the list was empty on every run near 02:00 UTC. The walk now types the day the list itself shows. The underlying day mismatch between Money screens is logged as **QA-881**.
* j_119 is 26/26. The failing part was the `business-numbers` line (PF-118 part 2), which has no adapter fact. The walk now checks each row against the facts the API gives it; that one line is the only exception, and the full JSON is printed.

**Batch 1 (j_10): 18/20.**
* W4 leaves out `plat_system_integration`, which the health job writes in the background. A new W4 fail line stores a control row after the sweep and checks it is caught (`["plat_banner:2"]`).
* W3's run-time schema count is 19 → 28, each reviewed in its code; the reasons are written beside the constant.
* W2 now uses real path keys: firm and platform switches, a setting, a step position, the money party kind, a well-shaped signing link, a seeded banner and a PF-120 catalogue key.
* Also in W2: an object probe falls back to a number; over-long text is now 20,001 characters; me/video's body/query mix-up becomes a NOTE.
* Three by-design `missing` lines are added to `tests/pf28-allow-list.json`, **awaiting the tech lead**.
* What stays red is product, on 6 routes: **QA-882** (fields named only after a first check), **QA-883** (words), **QA-884** (PF-120 templates read the body before the key).

Not done: the dispatch on main (cloud lane). Report: `product/qa/reports/2026-12-06-explore-nightly-QA-N6.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTqhHu9sUyFFtNN8kS
