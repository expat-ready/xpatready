Title: qa: capability R1.66 re-walk — Partial (unchanged): both clauses confirmed on main 44dc58110; j_66 15/16 twice, red only on QA-893

**What and why.** `/qa capability R1.66` (virus scan) for Lead 43, started by Founder desk 2, because #5272 (journey j_66) merged after the last score. Two walks on fresh isolated copies, live AI off, US$0. Records only, no app code.

**Checks and results** (each command and its exit code):
- `node studio/tests/journeys/walk.mjs j_66`, twice on main 44dc58110: 15/16 each, exit 1. The one FAIL is W1's preview words, QA-893 (Major, screens, open).
- `run-suites.sh --only "check_pff3_gate.ts check_pff3_scan.ts check_pff3_state.ts check_pff3_quarantine_notice.ts"`: 57/57, 51/51, 21/21, 23/23 (exit 0).
- GitHub: walks [47643967088](https://github.com/expat-ready/xpatready/actions/runs/47643967088) on #5272's merge 6778d518c: j_66 15/16, exit 1 (the same QA-893 step). The push walk is `continue-on-error`, so the job reads "success".
- `python3 product/tools/clauses.py check`: 0 problems (exit 0).

**Verdict:** R1.66 is **Partial** (unchanged). Clauses c1 and c2 are confirmed. P-339 is not met: j_66 is red on main because of QA-893. The live GuardDuty half on staging is also still missing. No walk was dispatched, because nothing j_66 tests has changed since the red push walk. Dispatch `j_66` once the QA-893 fix merges.

**Files:** `qa/reports/2026-12-07-capability-R1.66.md` (new), `qa/CAPABILITIES.md` (the R1.66 row), `qa/clauses.tsv` (the R1.66 c1 and c2 commit and date), `qa/BUGS.md` (a re-confirmed note on QA-893).

**Bugs:** 0 new (0 Blocker · 0 Critical · 0 Major · 0 Minor). QA-893 is still open.

**Lead 43's answer:** the live GuardDuty check is the founder's AWS step on 7 Dec morning (P-551). Neither clause needs it, so R1.66 stays Partial on two parts: QA-893 (the red j_66 walk, a screens fix) and the live check. No question is open.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovCFDPpzoeb7ppu53k
