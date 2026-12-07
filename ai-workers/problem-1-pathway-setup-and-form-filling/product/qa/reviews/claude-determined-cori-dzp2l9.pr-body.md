qa: capability R1.5 — Partial 4/5; PF-4bp part 3 (passkey page) missing; GitHub-runner walk asked of the Lead

Records only (qa/CAPABILITIES.md R1.5 row, qa/clauses.tsv R1.5 c3 evidence, report `qa/reports/2026-12-07-capability-R1.5.md`).

* Run: qa capability R1.5 (Q-5), main 735c64b6d614b5c8f162fcc69e82a5b3609eea2c, fresh isolated copies, live AI off, US$0.
* Verdict: Partial, 4 of 5 clauses; c3 (a passkey signs in on the real pool) not: PF-4bp part 3 (sign-in "Sign in with a passkey", Profile › Passkeys) is not on main and has no PR. No verdict (P-606).
* Local on 735c64b6d: j_5 28/28 twice; check_qa_r1_5_signin_walk 24/24 twice; check_pf4br_web_refresh 40/40 on two fresh copies; check_pf4bp_passkey_port 39/39 twice.
* Not on GitHub's runners yet: a lane cannot dispatch (P-911); the Lead is asked in the comments file.
* Bugs: 0 new (0 Blocker · 0 Critical · 0 Major · 0 Minor). Open unchanged: QA-623, QA-643, QA-832, QA-840.
* `clauses.py check`: 0 problems.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKouEEFHSvccVoJKjYVw
