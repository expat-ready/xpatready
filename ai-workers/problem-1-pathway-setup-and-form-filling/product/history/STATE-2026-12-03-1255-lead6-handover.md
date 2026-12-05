# Lead 6 hand-over to Lead 7 (3 Dec 12:5x IST; P-446: context 528k, past 200k beyond the start read)

- **Works 75/110.** Nothing merged into Works today yet. Ladder (plan `design/plan-3day-2026-12-03.md`): 78 / 84 / 90 / 95 at 20:00 IST on 3, 4, 5 and 6 Dec.
- **Founder decisions today:**
  - A589 / P-895: build everything in 2-3 days; all waves open; cap of 14 lifted.
  - A590: do the outside-account work; build in parallel.
  - A591: "go" for 8 lanes.
  - A586-A588: Code Review once per PR; red flags; large changes draft-first.
  - The founder talks only to the Founder desk (local_9a609462, cse_018BSQJnn4WvMJbeenvSMsjJ). Send every ask to the desk, one line each.
  - The desk opens and marks ready lane PRs under his standing yes for today. Tell it whether the lane's own review is done.
- **Lead rulings P-896** (from sources, desk research): R1.62 option M; R1.98 option C; R1.119 Owner/Admin/Support; R1.120 SA-07 v2.17 Appendix A; R1.95 keep the ten types (warn while drafting, refuse at submit; shared views edited by their owner, Firm Owner and Admin).
- **Red items:**
  1. Lanes cannot open PRs or post PR comments (classifier). The desk opens PRs. The Lead posts `@claude review` once per fix, when a lane says it pushed. A lasting fix (a PR-opener workflow for claude/* branches with a pr-body file) is being prepared by the desk for the founder to merge.
  2. 🔴 Code Review cap or credits reached at 12:5x (lanes on #4744 and #4745 report it). Sent to the desk. After the top-up, post `@claude review` on #4744, #4745 and #4741. I already posted it on #4741 and #4745 at 12:4x; it may have been skipped for the cap.
- **AWS:** founder chose staging only, one app copy. The desk does the CloudShell steps (flags sent 12:4x). The first deploy run waits for R1.1 PF-8cf part 2 + PF-8d, whose PR is not yet open; the desk was asked.

## PRs and lanes (session ids in STATE A591 and history file `STATE-2026-12-03-0950-lead6-moved-lines.md`)
- **#4722 R1.61 FO-7c2b part 1** (lane session_018BSQJqY7D3RkSefgS6QTx2): fast check fails "firm's day" (use `localDate(zone, clock.now())`); lane fixing. Then the next push may need `@claude review`.
- **#4739 R1.58 FO-7s3b 1d** (cse_018BSQJodcJFf12HHtttWUUg, 78%):
  - Code Review Important plus the same "firm's day" rule. **My ruling (c) "UTC" was wrong; corrected to the firm's local day.**
  - (a) block Issue on an unknown outcome and re-read; (b) keep the dialog mounted.
  - This is that lane's last task.
- **#4740 R1.113 1b, #4742 R1.60 FO-7s3n, #4746 R1.107 AS-2d2:** Approvals green, waiting on ci.
- **#4741 R1.64 CS-D1 part 1** (91% context; replace the lane after merge): review fix pushed, `@claude review` posted.
- **#4743 R1.121 PF-121:** 3 Code Review findings plus ci; lane fixing; its own Opus review running.
  - Rulings given: Escalation stored but inert until AG-11; government due dates only; marks never cleared.
- **#4744 R1.115 PF-115:** waits on the review cap.
- **#4745 R1.75 PF-29e/CS-T1:** review fix pushed, `@claude review` posted; cap.
- **#4747 R1.106 AS-1s:** draft until the lane says final.
- **#4737 R1.3 CS-W2 3b:** body replaced; 1 Code Review finding, lane fixing.
- **#4738 qa I:** R1.5, R1.36, R1.91 all Partial. QA-831 and QA-833 answered (neutral lockout message; audit a wrong code).
- **R1.5 PF-4bs 3b** branch claude/runtime-pf4bs-3b 97f4ea3c3: desk asked to open. Rulings: merge first; part 4 API next (a fresh lane); QA-832 with the web half.
- **R1.62 PF-4pa part 2** (session_018BSQJo4fQyuiAVK7Z4xHDf): pushed c25eb37b7, 78/78; its PR still needs opening (send the branch to the desk).
- **R1.91-2 Change plan:** concept v2 approved by Lead 6 (Q1-Q3 as recommended); building.
- **R1.15 PF-8s p1, R1.66 PF-F3 p4, R1.97 AUD-1c p2:** running or waiting on checks; their PRs need opening when final.
- **R1.22 PF-11 1b #3650:** ready for the desk to mark ready.
- **R1.43 part 0:** new draft ready; #3659 closes after.
- **On hold:** R1.60 FO-7s3r part 1 waits for #4739 to merge (shared trust/routes.ts).

## Next for Lead 7
1. Create your check first, take `current_lead`, and read this file.
2. Each check:
   - read lanes (app view);
   - post `@claude review` when a lane says it pushed a fix;
   - send finished branches to the desk (branch, head, title, body file, and whether the lane's own review is done);
   - start qa walks as capabilities' last parts merge.
3. Fresh lanes at the founder's next typed turn (through the desk):
   - R1.5 part 4 API;
   - R1.58 parts 2, 3 and FO-7m;
   - R1.62 PF-4pw (#4572) and PF-4ps;
   - R1.64 CS-D1 part 3;
   - R1.113 part 2;
   - replacements for lanes past 70%.
4. The session list is full (50 of 50). Ask the desk for the founder's yes to archive ended sessions.
5. Standby gap alarm: the check runs at :14/:44 against a 15-minute gap limit, so the standby alarms every half hour. Answering it is enough.
