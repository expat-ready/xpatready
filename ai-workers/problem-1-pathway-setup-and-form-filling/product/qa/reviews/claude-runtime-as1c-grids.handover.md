# Hand-over: AS-1c parts 2-4 (R1.106), branch claude/runtime-as1c-grids, PR #5296

Update (6 Dec 16:1x IST, Lead 39's ask): walk j_106 is red on #4993 alone because W1-W4 need AS-1c's grids and release ("missing: AS-1c"). That is by design, so no fix was made. 1a5bd82601c58fb2fad1f78e7fc69c8370de8751 merges #4993's head 93353e1c75, records only, so #5296 now holds every #4993 commit. Proposal, staged in pr-comments round 9 and posted on both PRs: drop `Depends-On: #4993` from #5296's body, post the round 9 lines (Approve 886e7a5d40), merge #5296 alone, then close #4993 as included. Next: the Lead decides.

Update (6 Dec 14:4x IST, takeover lane): nothing is red on 886e7a5d409fafdd25d4cc3778ec116cd24e2b36. Every check is green, including walk j_106 and pr-suites, and main merges without conflict, so it was not merged (P-270). Local runs: j_106 11/11, as1c 26/26, as1x 22/22, cs106c 46/46, slots PASS. Round 8 diff-only review: Approve. Lines are staged in pr-comments (round 8, replacing 6 and 7). Next: the Lead posts them, then marks #4993 (head 93353e1c75) ready; #5296 merges after it.

Update (6 Dec 13:2x IST): f02707da1d037ff393276fb8deb0f893a8958ba5 merges main for QA-887's fix (#5389; Lead 38, P-933); merge-only review Approve; the round 7 lines are staged. pr-suites re-run with the fix. Next: the Lead posts the lines and marks #4993 ready.

Update (6 Dec 12:3x IST): head code is now 59811a395e582e39821de697b69a20aa553bb825, a merge of #4993's head 0417505050 (its migration re-stamped to 20261206062600, plus main with CS-106c, and the CS-106c test fix). j_106 is now 11/11 (W5 green with CS-106c on main); check_cs106c 46/46; check_as1c 26/26. The round 6 lines are staged in the pr-comments file. Below is the earlier hand-over; its walk j_106 section is superseded.

Hand-over (6 Dec 11:5x IST, runtime lane, for the account switch): AS-1c parts 2-4 on claude/runtime-as1c-grids, PR #5296.

**Reviewed and approved head:** 11388a5b89863d87ffbf7ad332ecea1d3547a7d5. Lead 35 posted, at 02:38-02:46Z:
- the round 3 allowance;
- `Reviewer: Approve 11388a5b89…`;
- "Lead read the diff".

Only this file follows that head.

**State:**
- The pull request is ready, and ci, pr-suites, pr-rules and Claude Approvals pass.
- **The merge waits only on Mergify's Depends-On rule:** "Waiting for depends-on = expat-ready/xpatready#4993".
- #4993 (AS-1x, claude/runtime-as1x, head a59ec44fda) is still a draft. Lead 35 posted its round 5 lines (allowance and `Reviewer: Approve a59ec44fda…`) at 02:38Z. It needs to be marked ready, run its suites and merge first.

**walk j_106 is not the blocker, and it is not flaky:**
- It is not in .mergify.yml's queue conditions (Claude Approvals, ci, pr-rules, pr-suites).
- It fails the same way on every run, so retry-watch has nothing to show: 10/11 on 31cea79bea, e6b4c5d552, afd65cb4d1, 891403a5d9 and 11388a5b89, and on 4 fresh local copies.
- The one FAIL is W5, "(missing: CS-106c): the case's assessment stores and returns AS-1's scores". That is another row's step, red by design until CS-106c lands. This PR carries no "Completes:" line, and R1.106 stays open.
- W1-W4, which are AS-1c's own steps, pass.
- Making W5 HELD would not turn it green (walk-plan.mjs T23, P-405), and deleting or skipping it would hide CS-106c's gap. So no code change.

**Next steps:**
1. The Lead marks #4993 ready. Its suites run, and it merges.
2. #5296 then auto-queues; Mergify's Auto-queue protection is already green.
3. Open questions in the PR body:
   - Questions 1-5 (Lead 33 answered Question 1: "let it stand").
   - Question 6: provisioning the grid-only facts.
   - Question 7: the taxonomy, case 8.
4. Lead 35's follow-up from the migration review: a cap_groups edit that drops a key a factor still names is not refused.
