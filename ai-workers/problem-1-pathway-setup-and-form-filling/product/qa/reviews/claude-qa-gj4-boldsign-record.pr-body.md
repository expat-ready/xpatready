Title: qa: capability R1.54 — GJ4-BOLDSIGN keyed walk green on main c3c1ea62d (walks-boldsign 49070616603, j_54 22/0/0)

**What.** This records row GJ4-BOLDSIGN's result. The cloud qa dispatch was refused ([#6752](https://github.com/expat-ready/xpatready/pull/6752)), so Founder desk 3 started walks-boldsign on main. qa read the run with GET only: [49070616603](https://github.com/expat-ready/xpatready/actions/runs/49070616603), main c3c1ea62d, attempt 1, conclusion success. Job j_54 150943086644 success.

**Done when** (row column, word for word): "one walks-boldsign run on main's head exits success with j_54 22/22 (or the walk's own count), run id and head quoted in `qa/CAPABILITIES.md` R1.54 and in GJ4's note; on a failure, a QA bug row naming the failed step and the run, and GJ4 marked part until it is fixed (no second dispatch inside the hour). Stop after 3 tries"
* **Met.** j_54 on the BoldSign sandbox rail: **22 PASS · 0 FAIL · 0 HELD**, `journey j_54: exit 0`, `copy j54 stop: exit 0`, 0 envelopes left open. W1-W9 all PASS.
* The run id and head are quoted in `qa/CAPABILITIES.md` R1.54 (Works; last tested c3c1ea62d 13 Dec) and in GJ4's note in `qa/golden-journeys-2026-12-11.md` (GJ4 stays pass).
* No bug row (nothing failed). 1 dispatch, by Founder desk 3.

**Files.** `product/qa/CAPABILITIES.md` (R1.54 line), `product/qa/golden-journeys-2026-12-11.md` (GJ4 note), `product/qa/reports/2026-12-13-capability-r154-gj4-boldsign.md` (result section). Records only, no app code. US$0, live AI off.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovGDLJJq8L5aR8VL1C
