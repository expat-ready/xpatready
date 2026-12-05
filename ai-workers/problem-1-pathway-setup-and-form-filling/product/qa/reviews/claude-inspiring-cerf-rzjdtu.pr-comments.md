# PR comments for the PF-118 part 3 PR (R1.118, branch claude/inspiring-cerf-rzjdtu): Lead 32 posts these

Comment 1 (the review line, REVIEW.md §6; round 2 by the same reviewer on the diff since round 1's b1586ab40):

Reviewer: Approve 099a69619f32546ec357d73b91c3272e8f5e206b

(Round 1 on b1586ab40: Changes, 1 Important (I1: the CSV's audit line named no file) and 2 Nits (N1: the CSV used codes and had no share row; N2: codes in the Demo tooltip). All three were fixed in 099a69619f. Round 2: Approve, 0 Important, 0 Nit, 0 Pre-existing. Both rounds are in `product/screens/PF-118/review.md`; the journey score is 9/10 in `journey-test-reviewer-2026-12-05.md`. Breaker not run: Question 1 in the PR body. After 099a69619f the head adds only records (review.md, this file, the PR body) and a merge of origin/main 7312709e44, which brings qa records and `tests/qa/qa_r118_part2_walk.ts`, with no conflict. `git diff 099a69619f..67f5abf9fbacc8baec1f59e7567ed92bf09c0914` touches no app file.)

Comment 2 (checks on 099a69619f):
check_pf118_business_browser 18/18; j_118 16/16 twice, each on a fresh isolated copy; check_aud3_access 68/0; check_aud3c_platform_line 16/0; check_pf0a_audit_port 24/0; check_aud1b_adapter 44/0. Mutations: no noteFileSent, B3 FAIL; Usage least-first, B2 FAIL; CSV on system/integration:view, B4 FAIL. On b1586ab40 (code unchanged since in those paths): check_pf4s_system_signin 104/104; check_pf118_snapshot 45/0; check_pf118_demo_marker 26/0; check_console_routes_browser 11/11; check_pf17_console_browser 32/32 (31/32 once, a timing race in that check's own stubbed reload). graph.mjs --check exit 0; count-any exit 0 (413 = base). run-suites --changed selects ALL (shared migration and ports/audit.ts), so the PR's full check runs the rest.

Comment 3 (questions for the tech lead; also in the PR body):
1. Breaker: does seeding the new key system/analytics:view (Owner only) count as "a key changes"? Recommendation: no.
2. ports/audit.ts: accept one optional plain-name `file` on the firm-less cross_tenant.access line, extending Lead 15's ruling? Recommendation: yes.
3. QA-877 (runtime): nothing records feature use yet, so Usage shows "No feature use recorded in the last 30 days." until the plan-gated features are named and wired. Not this PR's.

Hand-over (screens lane, 6 Dec): head 67f5abf9fbacc8baec1f59e7567ed92bf09c0914. The lane did not mark the PR ready, add a label or post these lines (P-911).
