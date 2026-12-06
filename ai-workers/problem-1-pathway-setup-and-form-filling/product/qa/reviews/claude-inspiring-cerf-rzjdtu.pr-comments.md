# PR comments for #5279 (PF-118 part 3, R1.118, branch claude/inspiring-cerf-rzjdtu): Lead 32 posts these

Comment 0 (the Lead's own line, needed before Comment 1: REVIEW.md §6 allows a third round only with it; Lead 32 asked for the breaker and a diff-only re-review on #5279):

Lead allows round 3: breaker on the new key and screen, diff-only re-review after its fixes (Lead 32, #5279)

Comment 1 (the review line; round 3, the same reviewer, diff-only since round 2's 099a69619f):

Reviewer: Approve 85063dc50b3f279bad8366d25fa05ee4d62f0b98

(Round 1 on b1586ab40: Changes (I1, N1, N2), fixed in 099a69619f. Round 2: Approve 099a69619f. Breaker on 5ca91f503e (`product/screens/PF-118/break-report.md`): 0 Blocker, 0 Major, 2 Minor (M1 "last month" could be an older month; M2 the share row's words with no last month), both fixed in 85063dc50 with B7 fail tests. Round 3 on 099a69619f..85063dc50: Approve, 0 Important, 0 Nit, 0 Pre-existing. All in `product/screens/PF-118/review.md`. After 85063dc50 the head adds only records: this file, the PR body and review.md's round 3 section. No app file.)

Comment 2 (checks):
On 85063dc50: check_pf118_business_browser 20/20 (also the reviewer's own copy, JOURNEY_STRICT=1); with the two breaker fixes reverted 18/20 (both B7 FAIL); j_118 16/16. On 099a69619f: j_118 16/16 twice on fresh copies; check_aud3_access 68/0, check_aud3c_platform_line 16/0, check_pf0a_audit_port 24/0, check_aud1b_adapter 44/0; mutations: no noteFileSent B3 FAIL, Usage least-first B2 FAIL, CSV on system/integration:view B4 FAIL. On b1586ab40: check_pf4s_system_signin 104/104, check_pf118_snapshot 45/0, check_pf118_demo_marker 26/0, check_console_routes_browser 11/11, check_pf17_console_browser 32/32 (31/32 once: a timing race in that check's own stub). graph.mjs --check 0; count-any 0 (413 = base).

Lead 32's answers on #5279: breaker yes (done); the optional `file` field yes; QA-877 another lane.

Hand-over (screens lane): this lane does not mark the PR ready, label it or post these lines (P-911). The lane stops here.

---
Update (6 Dec, for Lead 35; the lines above are already posted on #5279: Lead allows round 3 (Lead 33), Reviewer: Approve d202ce01bc, Lead read the diff d202ce01bc).

Comment 4 (the review line for the new head; a pure merge of origin/main d5cccb8e74 on d202ce01bc, no conflict, no PR file changed by it):

Reviewer: Approve 4ba0d96798cee7036aa5a23a34c80f55c7ef9d03

(Round 3's Approve on 85063dc50 stands: `git diff 85063dc50..4ba0d96798cee7036aa5a23a34c80f55c7ef9d03` is records plus main's own files only. It brings qa's chromiumOptions fix for tests/qa/qa_r118_part2_walk.ts (07c0cd840a), the cause of check_launch_options S4's red, and FO-8-f1. The next commit adds only this file.)

Comment 5 (pr-suites on d202ce01bc, run 47585925278, three parts red, none from this PR's code):
* part 17, check_launch_options S4 "1: tests/qa/qa_r118_part2_walk.ts": qa's walk from main 7312709e44 wrote its own /opt/pw-browsers rule. Main fixed it (07c0cd840a), and the merge above brings that fix.
* part 18, check_pf22s_views_browser keyboard (Views menu, Escape): known flaky test on main, QA-864. No file of this PR is on that page.
* part 19, check_forms_f3a1c "D4 break m1 … race" (not retried by design, F5): it got 201 and a 409 in words, the outcome the check names. Locally on d202ce01bc's code it passed 33/33 twice on fresh isolated copies. A timing race in the forms queue; no file of this PR is on its path (selected only because ports/audit.ts is shared).

---
Update (6 Dec, for Lead 37): the conflict with main (QA-877, #5289, in `api/src/features/platform-analytics.ts`) was resolved in eee2f66bb1, a merge of origin/main that keeps both sides: QA-877's `bindFeatureUsage` provider, and part 3's `BusinessNumbers` and its controller. GitHub shows #5279 mergeable on it.

Comment 6 (the review line for the merge; diff-only round 4, `product/screens/PF-118/review.md`):

Reviewer: Approve eee2f66bb183662a32ee40de3166ff57680cb35a

(The combined diff `git show eee2f66bb1 --cc` touches only that one file. QA-877's three usage codes become `usage.<code>` rows that part 3's Usage table already reads by prefix. Checks on eee2f66bb1: check_pf118_business_browser 20/20, check_pf118_snapshot 45/0 (reviewer re-ran it: 45/0), check_qa877_feature_usage 15/15, j_118 16/16 twice on fresh isolated copies. The next commit adds only records: this file and review.md's round 4. No app file.)
