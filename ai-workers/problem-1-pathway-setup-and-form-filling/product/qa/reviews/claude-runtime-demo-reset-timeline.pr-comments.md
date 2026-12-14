# PR #6973 (DEMO-RESET-TIMELINE): lines for the Lead to post (P-911; Lead 7: lanes stage review lines, never post them)

# Round 1, reviewer (screen-reviewer agent, Opus), whole diff on 336904ab: Changes (1 Important, 1 Nit, 1 Pre-existing; screens/DEMO-RESET-TIMELINE/review.md).
Reviewer: Changes 336904ab2c3a4cd00fc62d022874e42add1bea6a

# Round 2, the same reviewer, diff-only 336904ab..8c876a4e: Approve (0 Important, 0 Nit, 0 Pre-existing; all three round-1 findings fixed).
# The commit after 8c876a4e adds only this file and the review's Round 2 section (records); name the PR's head at posting time if it is that records commit.
Reviewer: Approve 8c876a4e30f909b0e093a47ccf949d90bd306998

# Fresh reviewer (REVIEW.md §6: two rounds used, no round-3 line; a reviewer context with no earlier round), whole head eba9cae04e, asked by Desk 5 for the Lead: Approve (0 Important, 1 Nit, 0 Pre-existing; screens/DEMO-RESET-TIMELINE/review.md). Its own run on an isolated copy (:4437): check_demo_reset_timeline 9/9, fo8_prospect_won 50/50, ir2c_demo_front_office 16/0.
# Nit, not fixed (a fix is a code push and needs another review): the comments at prospect-won.ts:111 and :158 say a reset gives each client "the code it had"; the catch-up orders by each prospect's newest win, so a prospect won again later can get another code (that case writes its correct line, and later resets stay quiet).
# The commit after eba9cae04e adds only this file and the review's fresh section (records); name the PR's head at posting time if it is that records commit.
Fresh reviewer: Approve eba9cae04e68d67ec77812c6c2c5a26c582f7223

# CI parts (23) on 16f8eb1a04 failed only on this row's usage line: run-suites' LR-110 parse (run-suites.sh:419) found `--tsconfig …` between tsx and the file and marked the suite FAIL without running it. Fixed in af1f9c78e9 (comment line only; the runner adds --tsconfig itself). run-suites --only check_demo_reset_timeline.ts: 9/9.
# The same fresh reviewer, diff-only eba9cae04e..af1f9c78e9 (REVIEW.md §6: a push after Approve): Approve (0 Important, 0 Nit, 0 Pre-existing; its own run-suites 9/9). This line replaces the one on eba9cae04e above.
# The commit after af1f9c78e9 adds only this file and the review's section (records); name the PR's head at posting time if it is that records commit.
Fresh reviewer: Approve af1f9c78e9f8b678167231dac2e2356a42824c3d
