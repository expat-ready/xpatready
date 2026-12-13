Title: qa: capability R1.54 — GJ4-BOLDSIGN keyed walk not run: workflow dispatch refused to the cloud qa session

**What.** Row GJ4-BOLDSIGN asks for a fresh keyed e-signature walk (walks-boldsign, j_54 on BoldSign's sandbox) on main before the Go/No-Go. Main is c3c1ea62d. The row's one action, dispatching the workflow on main, was refused by this cloud session's permission check. Per the brief and P-892, the refusal is quoted here and the lane stopped. No result was guessed and nothing was routed around.

**The refused step, word for word:**
> Permission to use Bash with command git rev-parse origin/main; gh api -X POST repos/expat-ready/xpatready/actions/workflows/walks-boldsign.yml/dispatches -f ref=main; echo "exit=$?" has been denied.

**Done when** (row column, word for word): "one walks-boldsign run on main's head exits success with j_54 22/22 (or the walk's own count), run id and head quoted in `qa/CAPABILITIES.md` R1.54 and in GJ4's note; on a failure, a QA bug row naming the failed step and the run, and GJ4 marked part until it is fixed (no second dispatch inside the hour). Stop after 3 tries"
* **Not met: no run.** PASS/FAIL: none (0 · 0, not run). Exit code: none (the command never ran). Tries: 1 of 3; the lane stopped at the refusal.
* The last keyed run is still 47851161044, success on ba9befcf5, 7 Dec. R1.54 and GJ4 are unchanged; no bug row is added, since nothing failed.

**Files.** `product/qa/reports/2026-12-13-capability-r154-gj4-boldsign.md` (the report). Records only, no app code. US$0, live AI off.

**Question for the tech lead.** Can the Lead, a Founder desk or the founder dispatch walks-boldsign on main once (Actions › walks-boldsign › Run workflow)? A qa lane will then read the run and record it per Done when.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovGDLJJq8L5aR8VL1C
