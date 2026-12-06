Title: qa: capability R1.43 — Works: all 3 clauses confirmed on main 4542b80ca (Google only, P-916); walks 47693542319 j_43 16/16

**What and why.** `/qa capability R1.43` (two-way calendar sync, Google only by P-916) for Lead 43, after #5490 (FO-3s6: Google bound off local) merged at 01:16 IST 7 Dec. Started by Founder desk 2. Isolated copies only, live AI off, US$0, no Google call. Records only, no app code.

**Plan (done).**
1. Check the parts: FO-3s1, FO-3s2, FO-3s4, FO-3s5 and FO-3s6 are merged; FO-3s3 (Microsoft) is R1.43-later (P-916).
2. P-339: find a walks or item-proof run of j_43 on main's head on GitHub's runners.
3. Walk j_43 twice, each on a fresh isolated copy; run the six FO-3s suites twice.
4. Rescore the row and its clauses; remove the re-scored `qa/built/` notes; write the report.

**Checks and results** (each command and its exit code):
- Walks run [47693542319](https://github.com/expat-ready/xpatready/actions/runs/47693542319) on main 4542b80ca1, job `walk j_43`: 16 PASS, 0 FAIL (from the job log).
- `tsx studio/tests/journeys/j_43.ts qa43_1 4477`: 16/16 (exit 0). `… qa43_2 4478`: 16/16 (exit 0).
- `bash product/tools/run-suites.sh --only "<check_fo3s1, fo3s2, fo3s4, fo3s5, fo3s6, fo3sr>"` twice: exit 0 both times (57, 83, 70, 24, 27 and 29 passed, 0 failed, each run).
- `python3 product/tools/clauses.py check`: 0 problems (exit 0).
- `node studio/tools/check-works-set.mjs`: 78 passed, 1 failed. The same step fails on plain main in this clone (break N1, a base with no acceptance pack), so this change did not cause it.

**Verdict.** R1.43 Not built → **Works**, 3 of 3 clauses. It rests on CalendarPort's fake and on recorded Google replies, the same standard as R1.48 and R1.61. A real Google connection on staging waits on the founder's `STUDIO_PUBLIC_URL` and redirect steps (FO-3s6 Done when 7). Bugs: none new.

**Question for the tech lead.**
1. Should R1.43 carry a launch-day hold until the staging walk with the Google test user passes? Recommendation: keep Works and track the staging walk as the founder's two steps plus one qa walk.

Report: `product/qa/reports/2026-12-07-capability-R1.43.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotctUmjecS8opgARRe
