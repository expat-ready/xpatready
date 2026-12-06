<!-- R1.91-5 (branch claude/clever-faraday-y6pujf): lines for the qa PR opener, Lead 37 or the Founder desk to post, each as its own PR comment, in this order. A lane does not post or open PRs itself. -->

1. Review round 1 (on c2d7795f12c13f3b0b759baffe7fcdbffe7b8637): the Opus reviewer approved (0 Important, 1 Nit); the breaker passed (0 Blocker, 0 Major, 2 minor). The Nit and the breaker's m1 were the same point. They were fixed in 48cbf172615ac09561411cb46004b19c62aef941 with a fail test. The breaker's m2 was closed by the same fix. Records: qa/reviews/claude-clever-faraday-y6pujf.review.md and .break-report.md.

Reviewer: Approve c2d7795f12c13f3b0b759baffe7fcdbffe7b8637

2. Review round 2, diff-only (c2d7795f12..48cbf17261): the reviewer approved with no findings; the breaker passed, with every probe re-run and m1 and m2 both fixed. Every commit after 48cbf17261 is records only (qa/reviews/claude-clever-faraday-y6pujf.*). Check that `git diff 48cbf172615ac09561411cb46004b19c62aef941..<PR head> --stat` shows only those files, then post this line with the PR's full head SHA (the label guard's line, P-318):

Reviewer: Approve <the PR's full head SHA>

3. Question for the tech lead: row R1.91-5 is not in main's BACKLOG.md (`task-spec.py R1.91-5`: no row). Please add it in a records PR.

4. Note for the tech lead: W10's cause was the path rule, not the host rule. The run log shows `path:"/p/session"`, the whole path, with nothing after it. The host rule was kept exactly, with its fail cases.

5. After merge: walks-stripe runs on the merge, because this PR changes tests/journeys/j_91.ts and api/src/platform/billing/**. Done when: j_91 shows 22/22 there; the lane links that run in the PR.

Results (local, unkeyed; this lane cannot read the Stripe key): check_pf16_billing_emails.ts 47/47 on 48cbf17261 (46/47 with the new filter removed; 45/46 with the actor fix removed, the same as main's W9); j_91.ts unkeyed 3/3 (the W10 rule's pass case plus 8 fail cases; W11); check_aud1m_case_writes.ts 17/17; check_walk_plan.ts 19/19; graph.mjs --check exit 0; count-any 413 at base 413. Full pr-suites set run locally on 3a4fc560e7 (6 Dec 15:58 IST): 189 chosen, 184 PASS. The 4 FAILs are not this PR's: three fail identically with this PR's code files put back to base ce37915baf (check_pf117_deactivate_handover: QA-887, fixed on main by #5389; check_pf4_identity; check_tk4_task_hosts), and the fourth is a timing budget (check_runtime_r1c, 1049 ms against 1 s). Details are in the PR body. Then: ready, label `review: approved`.
