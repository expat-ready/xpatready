**qa after-merge H, R1.60 on main 14b3d5ec1: Partial, one part missing (FO-7s3r); no verdict (P-606).** Founder desk for Lead 8/9. Report: `product/qa/reports/2026-12-03-after-merge-qaH.md` (shared by the five qa H PRs: R1.60, R1.61, R1.75, R1.34, R1.95).

* Since R1.60's last score (e298580f5) FO-7s3n part 1 (#4742, the bell's trust-request label) merged. j_60 on fresh isolated copies, live AI off, US$0: **22/23 twice** (was 21/23). **W3b PASS**: the Owner's bell lists "Deposit request for <client>" and opens the request.
* One FAIL, W4: the client's Money page lists no trust request and offers no Send, Edit amount or Don't send. That is FO-7s3r: part 1 is open as #4804, part 2 has no PR. Logged as **QA-835** (Gap, Major).
* Underneath W1-W3 and W5-W12 PASS, including the next capability's first step (R1.58 records the deposit, Paid).
* **QA-834 fixed (test only):** `tests/journeys/j_60.ts` W3b now waits for "Loading your notifications…" to end and for the link before reading, as a person would. Before the fix, run 1 here failed W3b on that race. Moved to BUGS-CLOSED.
* The run's other gaps are logged here so BUGS.md changes in one PR only: **QA-836** R1.61 (FO-7c2b part 2, #4798), **QA-837** R1.75 (PF-29f, #4799/#4815), **QA-838** R1.34 (PF-26s, CS-X1, two exporters; no PR), **QA-839** R1.95 (PF-22s parts 4-5; concept #3862 only).

**Question for the tech lead:** the founder-report (17:52 IST) listed these five as merged and waiting only on qa. On main each still has a part that is open or not built. Which source made that count?

Changes: CAPABILITIES R1.60 row; BUGS.md (QA-834 out, QA-835..839 in); BUGS-CLOSED QA-834; the report; j_60 W3b wait (test only); this body.

Done when: R1.60's verdict row carries this walk's evidence, and this PR is labelled.

Duplicate check: no other qa lane holds R1.60 (app view 17:48 IST). QA-834 had no open fix PR. QA-835..839 are numbered after QA-834, the highest on main.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJs2iBxWjHjvM6J99nY
