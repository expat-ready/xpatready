Title: qa: capability R1.116 — Works: all 3 clauses confirmed on main 4021e1d77 (re-run on ba0cc0e36); new j_116 gate A walk; 1 Minor (QA-890)

**What and why.** `/qa capability R1.116` (staff session timeout) for Lead 38, after #5271 (PF-116 part 2) merged. Isolated copies only, test clock (no real waiting), live AI off, US$0. Records and tests only, no app code.
Completes: R1.116

The line above is there so this PR's merge has item-proof and walks prove R1.116 on main's head on GitHub's runners (P-339). The item-proof run on #5271's merge, [47630660026](https://github.com/expat-ready/xpatready/actions/runs/47630660026), failed only because `tests/journeys/j_116.ts` did not exist.

**Plan (done).**
1. Rerun the suites on main's head, twice, each on a fresh isolated copy (`run-suites.sh --only`), then once more on the newer head.
2. Walk the capability by screens, as each role, headed and then headless at 1440, 1024, 400 and 200 % zoom, checking the API, the session rows, the registry versions and the audit trail underneath.
3. Record it: new `tests/journeys/j_116.ts`, the report, the CAPABILITIES row, the clauses, QA-890 with its check.

**Checks and results** (each command and its exit code):
- Run 1 and run 2 at 4021e1d77, run 3 at ba0cc0e36, each `run-suites.sh --only` on fresh copies (exit 0 each):
  - check_pf116_staff_timeout 34/34 ×3;
  - check_pf116_staff_timeout_browser 37/37 ×3;
  - check_pf116_auto_logout_contract 27/27 ×3.
- `node studio/tests/journeys/walk.mjs j_116`: 57/57 twice at 4021e1d77 and once at ba0cc0e36 (exit 0). Headed under xvfb at 1440: 56/56 (before step N was added). Headless: 56/56 twice.
- `python3 product/tools/clauses.py check`: 0 problems (exit 0).
- `tsx studio/tests/qa/check_qa890_idle_words.ts` on an isolated copy: 1/3, fails today as intended (exit 1).
- Verdict: **Works**, all 3 clauses `confirmed`.
  - 60 min idle: warning, Stay, the card's idle reason, row ended `SESSION_IDLE`.
  - 12 h: notice with no extend, the card's 12-hour reason, row ended `SESSION_MAX_AGE`.
  - Always on: the mode is hidden in production; DISABLED works only off production.
  - Versioned: the next version is listed first; the registry row matches what was typed; one audit line per version with before, after and the reason; Admin and Support read only, 403 audited.
- Bugs: 0 Blocker · 0 Critical · 0 Major · 1 Minor, new **QA-890** (UX: "The idle minutes are fewer than the absolute minutes." states a fact instead of the rule; #5271's Question 3).

**Files.**
- `product/qa/reports/2026-12-06-capability-R1.116.md`: the report.
- `qa/CAPABILITIES.md` R1.116: Partial → Works.
- `qa/clauses.tsv`: R1.116 at 3/3 `confirmed`.
- `qa/BUGS.md`: QA-890. Number free: main's highest is QA-888 and the open PRs' is QA-889, read 6 Dec ~09:45Z.
- `qa/built/R1.116.md`: removed (re-scored).
- New `studio/tests/journeys/j_116.ts` and `studio/tests/qa/check_qa890_idle_words.ts`.

**Before and after:** nothing visible in the app. Screenshots are git-ignored; the walks run's step shots carry them.

**On the demo:** nothing (not walked: no :4400 in this cloud copy).

**Cost:** US$0.

**Risk:** low. Records and tests only. If the GitHub machine is slower, j_116's 10-second waits may need more room.

**How to revert:** revert this PR.

**Questions for the tech lead** (also in the report):
1. P-339 asks for a GitHub run id on main's head. This PR's merge walks j_116 (Completes line, and it adds the journey), and walk-report comments the run. Until then, the row cites #5271's ci run [47619333015](https://github.com/expat-ready/xpatready/actions/runs/47619333015) plus the local runs. If you want it before the merge: Actions › walks with `journeys="j_116"` on this branch (cloud lanes do not dispatch, P-439).
2. #5271's Question 2 (input counts as activity) is still open. Also found: a reload or any page navigation counts as activity (`GET /api/system/me` has no background marker). That fits "a request the person caused". I recommend keeping both.

Duplicate check: no open PR names R1.116.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTBZMdrTQi6WB8XEv1
