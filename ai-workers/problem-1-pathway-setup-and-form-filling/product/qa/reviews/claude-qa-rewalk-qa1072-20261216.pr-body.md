Title: qa: capability GJ7 re-walk — QA-1072 stays Open, 0 of 4 LMIA steps on screen (main 236fd5dd13)

**Run:** `/qa capability GJ7`, re-walk of QA-1072 (Gap · Major, R1.98) after CORP-NAV (#7387). Main 236fd5dd13. Cloud qa lane, US$0, isolated copies only (j98 :4478, gj7 :4476, both stopped), never :4400. Records only, no app code.

**j_98 journey check:** `walk.mjs j_98` exit **0**, **12 PASS · 0 FAIL**; again on the golden copy (`demo-golden.sh 4476` exit 0) exit **0**, **12 PASS · 0 FAIL**.

**Verdict: QA-1072 stays Open, updated with each step.**
* Corporate client: present and working (j_98 W1–W5).
* Employer: present and working, new since 11 Dec (Corporate › Employers, employer page).
* Employer case: the worker's case opens from the company client; the employer's own LMIA file has no screen (CS-98b API only).
* Recruitment evidence bundle: **missing** on screen (CS-98c API on main, no screen; needs CS-98s1).
* Signed offer: **missing** on screen (AG17-OFFER API on main, no screen; needs AG17-12).
* Worker hand-off: **missing** on screen and in the API (CS-98d, CS-98e, CS-98s2, AG17-LINK not on main).
* Employer sees summaries only: **missing** on screen (CP9-3 roster API on main; needs CP9-4, CP9-5).

Walked by a scripted person (Playwright, headless: no display on a cloud copy) at 1440, 1024 and 400 px, twice each, all alike. The golden copy holds no employer, so j_98 made one by screens first (question 1 in the report).

**Bugs:** 0 Blocker · 0 Critical · 1 Major (QA-1072, existing, updated) · 0 Minor. No new row.

**Files:** `product/qa/BUGS.md` (QA-1072 row), `product/qa/reports/2026-12-16-capability-gj7-qa1072.md`, this body.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpBv1JxBxHuwxL4o8R
