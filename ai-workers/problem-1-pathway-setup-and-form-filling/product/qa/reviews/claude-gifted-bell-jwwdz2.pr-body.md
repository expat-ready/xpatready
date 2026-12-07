Title: qa: capability R1.66 — Works: j_66 16/16 on main 21fae6369 (walks 47711179733) and twice on 00a09e6994; QA-893 closed

**What and why.** `/qa capability R1.66` (virus scan) for Lead 43, after #5540 (QA-893) merged at 04:06 IST. Fresh isolated copies, live AI off, US$0. Records only, no app code.

**P-339 evidence:** walks run [47711179733](https://github.com/expat-ready/xpatready/actions/runs/47711179733) (job 146277059052) on #5540's merge 21fae6369: j_66 **16/16, exit 0**. Between 21fae6369 and main's head 00a09e6994, no file under `api/src/platform/files`, `web/src/runtime` or `tests/journeys/j_66.ts` changed.

**Checks and results** (each command and its exit code):
- `node studio/tests/journeys/walk.mjs j_66`, twice on main 00a09e6994, each on a fresh copy: 16/16 each, exit 0. Try 1 did not start because the database cluster was down after a container restart; `cloud-setup.sh` restarted it.
- `python3 product/tools/clauses.py check`: 0 problems (exit 0).
- Earlier this round, on 44dc58110: check_pff3_gate 57/57, _scan 51/51, _state 21/21, _quarantine_notice 23/23.

**Verdict:** R1.66 **Works** (was Partial). Both clauses are confirmed:
- W1: while a file is checked, the line and the preview say "Checking for viruses…" with Try again, and the bytes answer 409.
- W2: once it is clean, it is served (200).
- W3: the EICAR test file is QUARANTINED, named "Removed — infected file", and refused with 410.
- W4: the next step, R1.64's re-upload, works.

The live GuardDuty scan on staging is the founder's AWS step this morning (Lead 43, P-551). Neither clause needs it; qa rescores the row if it disagrees.

**Files:**
- `qa/reports/2026-12-07-capability-R1.66-after-5540.md` (new)
- `qa/CAPABILITIES.md` (the R1.66 row)
- `qa/clauses.tsv` (R1.66 c1 and c2)
- `qa/BUGS.md` → `qa/BUGS-CLOSED.md` (QA-893)

**Bugs:** 0 new. Closed: QA-893.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovCFDPpzoeb7ppu53k
