qa: capability R1.117 — Partial, parts missing PF-117 part 3 (#5281 open); no verdict (P-606)

**What.** qa capability R1.117 (our staff administration) for Lead 36, after #5260 (PF-117 part 2) merged. Main `fb0f945a2`. Records only.

* BACKLOG PF-117 is 3 PRs. Part 1 (#4951) and part 2 (#5260, `115e88aed`) are on main. **Part 3 (screens: Staff page, Invite form, row actions with step-up, handover prompt, firm page's account manager, accept-invite page) is #5281, open and draft.**
* On main the Staff page is still the `ComingSoon` placeholder, with no accept-invite page and no `check_pf117_staff_browser.ts`. QA-875 stays open.
* **No verdict (P-606):** no walk, clauses unchanged (1 of 4). R1.117's row now names the missing part; the report is `qa/reports/2026-12-06-capability-R1.117.md`.
* Next: re-walk every clause by screen and API on a fresh isolated copy when #5281 merges.

Bugs: none new. Live AI off, US$0.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRhufb1PHWBJaspAmT
