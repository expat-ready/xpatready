<!-- R1.52-F1 (branch claude/clever-darwin-sfsp4f, PR #6106): lines for the qa PR opener, Lead 78 or the Founder desk to post or do, in this order. A lane's ready_for_review and label calls are refused here (hook P-911 and this lane's auto-mode rules). -->

1. Review: round 1 (a fresh screen-reviewer on 717dfff0fd405ab352ac110fa5cb0033bce2732e, the whole diff) gave Approve, 0 Important, 1 Nit. Nit 1 was fixed in 2a3243423c30f1f3ac2087ed057602da0afe904d. Round 2 (diff only, P-277) gave Approve, 0 Important, 0 Nit, 0 Pre-existing. Both are in qa/reviews/claude-clever-darwin-sfsp4f.review.md, and the lane has already posted both lines on the PR (`Reviewer: Approve 717dfff…` and `Reviewer: Approve 2a3243423c…`). Every commit after 2a3243423c is records only (qa/reviews/claude-clever-darwin-sfsp4f.*). Check that `git diff 2a3243423c30f1f3ac2087ed057602da0afe904d..<PR head> --stat` shows only those files, then post this line with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

2. Lead 78 on PR 6106 (04:5x IST 9 Dec): no label is needed since 3 Dec, and under P-964 the staged line above counts, together with claude[bot]'s approving review. Restage it on the current full head (records-only commits move the head). The PR is already ready (the qa opener). Not risky (REVIEW.md §5): no screen, schema, money, sign-in, CI or contract change.

3. Answered by Lead 78: "No PLATFORM_MAIL setting: agreed." (Was: question for the tech lead (the row, P-582)): the row suggested a new setting `PLATFORM_MAIL=local`, and I did not add it. The stand-in sits behind the gate connect and sync already use (PLATFORM_ENVIRONMENT=local and no Gmail client), on the same port and the same fake instance, so a second setting could disagree with that gate. The reviewer agrees. Recommendation: record this on row R1.52-F1 when it is committed to BACKLOG.

4. FYI, already on main and not from this PR: `module-cards.py tree` fails on `api/src/MODULE.cases.md` (41 lines, over 40) and on `web/src/runtime/MODULE.rows/IR-6.md` (names a missing styles/index.css).

CI on d6119ca8d8: types, gates, skeleton, walk, pr-rules and Claude Approvals green; pr-suites parts running. `Analyze (python|actions|javascript-typescript)` fail with "CodeQL analyses from advanced configurations cannot be processed when the default setup is enabled", the same as main 61972a74c8: a repository setting, not this PR (comment on the PR).

Results on 2a3243423c:
* check_r152_send_from_staff 6/6, on two fresh isolated copies.
* The suites of the touched files and their readers: pf19mi_inbound 144/0, pf19mc_connect 85/0, pf19r_senders 27/0, pf19r_every_sender 23/0, pf19b2_ses 46/0, pff3_gate 57/0, pff1b_bind 33/0, pf113_maintenance 40/0.
* qa's walk check_qa_r152_walk: P6 PASS (14/16). P5a and P13b belong to F2 and F3.
* 2 mutations caught.
* graph.mjs --check exit 0; count-any 413 at base 413.
