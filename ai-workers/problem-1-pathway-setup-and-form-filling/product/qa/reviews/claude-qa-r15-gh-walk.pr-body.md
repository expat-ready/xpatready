qa: R1.5 — j_5 walks clause 2 (wrong code, expired code, repeated wrong tries); records of GitHub run 47824650786

Test change: `studio/tests/journeys/j_5.ts` W5 (Lead 53 via desk 3, 7 Dec): clause 2 walked on the local stand-in, each refusal checked in words; walk.mjs 41/41 twice on fresh copies. No app code.

Records: qa/CAPABILITIES.md R1.5 row, qa/clauses.tsv R1.5 c1/c4/c5 evidence, report `qa/reports/2026-12-07-capability-R1.5-gh-walk.md`.

* walks.yml run 47824650786 on main 38064eb3a2b21c4a52d6e2a74f43b4003a75c15a, job walk j_5: 28 PASS, 0 FAIL. Confirms c1 (second step required), c4 (lock-out at the next request), c5 (walked by screens).
* c2 (wrong / expired / repeated codes) is not in j_5: confirmed locally only; asked of the Lead.
* c3 (passkey) not: #5767 queued, not merged. No verdict (P-606).
* nightly.yml run 47824721531 failed in plan (takes C-ids only): qa's ask was wrong, no re-run needed.
* Bugs: 0 new. `clauses.py check`: 0 problems.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKouEEFHSvccVoJKjYVw
