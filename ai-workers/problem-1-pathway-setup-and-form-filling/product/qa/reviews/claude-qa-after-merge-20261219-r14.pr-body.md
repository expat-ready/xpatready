qa: after-merge 19 Dec round 14: #7826 (UI-3b) PASS for Leads and Film 1; QA-1541 Major (Booking types unreachable on a phone), QA-1542–1544 Minor

**What.** qa after-merge round 14 for Lead 21, on isolated copies of main 215ff1e33e (holds #7826), live AI off, nothing done on staging.
* Report: `product/qa/reports/after-merge-2026-12-19-1004.md`.
* Walk: `prototype/studio/tests/qa/walk_after_merge_1219_r14.ts`.
* This branch starts from round 13's branch (#7879), so the two never clash in `qa/BUGS.md`.

**Film 1 first.** No Blocker or Major in Film 1. Its Leads moments pass at 1440 in the one shell: Leads, the lead's page (scene 3.1), and the prospect with its conflict check (scene 3). One word shows in the film: QA-1544, where the menu says Prospects and the page's title says Pipeline.

**Results.**
* #7826: **PASS**.
  * 15 checks, run twice: UI-3b's own, the 6 it changed, the Leads, Bookings and Message many checks, film scene 7, and the axe journey 250/250.
  * The walk passed 83/83 twice at 1440, 390 and 375. It covers Leads, Add a lead, the web form switched on with a visitor's enquiry, Take it, Engage, the prospect, Pipeline, and Sign out.
* Lead 21's four rows from the founder's staging find, all confirmed at 390, 1024 and 1440:
  * **QA-1541 is Major:** on a phone nobody can reach Booking types, and only the Owner can reach Timings. Its half from 768 to 1279 px is new with UI-3b: the white block above the heading on Bookings and Money. Posted on #7826.
  * QA-1542, QA-1543, QA-1544: Minor.

Item: none (qa). Cost: US$0, live AI off, never :4400.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQ9yXNtiFRn4ouDLcJ
