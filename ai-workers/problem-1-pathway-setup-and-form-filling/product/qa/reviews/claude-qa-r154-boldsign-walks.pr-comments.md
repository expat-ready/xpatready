# PR comments for expat-ready/xpatready#5288 (qa R1.54, branch claude/qa-r154-boldsign-walks, 6 Dec)

## Line 1 (diff-only re-review after the merge of main, Lead 37, P-270; post as is)
Reviewer: Approve 1d7c765c1c6cc2d0baaec995ac012e9e8ba264e4

Diff-only re-review: the branch's net diff against origin/main (merge 3179859b2) equals its diff before the merge (c7b764735 against its merge base) word for word, except QA-878 → QA-887 and the row's renumber note; the `qa/BUGS.md` conflict keeps every main row (QA-878 R1.91, QA-885) and adds QA-879, QA-880, QA-887 once each. Suites: `run-suites.sh --demo --retry --changed origin/main...HEAD` 5 PASS, 1 quarantined (check_screen01_api.ts, P-205); `records-keep-facts.py` 0 cuts; `names-check.sh` clean. Records only since 1d7c765c1c6cc2d0baaec995ac012e9e8ba264e4: this file.

## Line 2 (hand-over, 6 Dec)
Hand-over: #5288 merged with main at 1d7c765c1c6cc2d0baaec995ac012e9e8ba264e4, conflict resolved, QA-878 → QA-887; next: Lead posts Line 1, then Claude Approvals re-evaluates; if it still asks to rebase and force-push (lanes may not), see the "Question for the tech lead" comment on the PR.

## Line 3 (diff-only re-review after the second merge of main, Lead 38, P-270; post as is; replaces Line 1)
Reviewer: Approve 1a0d47025fd20fcdaa726ac37b199ae77b250161

Diff-only re-review: the branch's net diff against origin/main (merge 1a0d47025fd20fcdaa726ac37b199ae77b250161) equals its diff at 1d7c765c1 against its merge base, except QA-887 → QA-888 (Lead 38: QA-887 is main's runtime bug), the row's and the PR body's renumber notes, and this file. The `qa/BUGS.md` conflict keeps main's QA-887 and adds QA-888 once. QA-888 was free on main and on every open PR (mentioned only as this row's suggested number). Suites: `run-suites.sh --demo --retry --changed origin/main...HEAD` 5 PASS, 1 quarantined (check_screen01_api.ts, P-205); `records-keep-facts.py` 0 cuts; `names-check.sh` clean. Records only since 1a0d47025fd20fcdaa726ac37b199ae77b250161: this file.

## Line 4 (hand-over, 6 Dec, before 13:45 IST)
Hand-over: #5288 merged with main a second time at 1a0d47025fd20fcdaa726ac37b199ae77b250161, conflict resolved, QA-887 → QA-888; next: Lead posts Line 3, Mergify queues it on green checks; if Claude Approvals asks for a rebase and force-push (lanes may not), the lane posts "Question for the tech lead" on the PR.

## Line 5 (diff-only re-review after the third merge of main, Lead 38, P-270; post as is; replaces Line 3)
Reviewer: Approve 1212e02a3ba4569365790b20d3fc2eb1ba4995ed

Diff-only re-review: the branch's net diff against origin/main (merge 1212e02a3ba4569365790b20d3fc2eb1ba4995ed) is word for word its diff at 41abd8ff3 against its merge base; the only conflict was main's new QA-886 row (R1.22) and this branch's QA-888 row added at the same place in `qa/BUGS.md`, both kept once. Suites: `run-suites.sh --demo --retry --changed origin/main...HEAD` 5 PASS, 1 quarantined (check_screen01_api.ts, P-205); `records-keep-facts.py` 0 cuts. This was the third merge of main for a conflict (Lead 38's limit is 3). Records only since 1212e02a3ba4569365790b20d3fc2eb1ba4995ed: this file.

## Line 6 (hand-over, 6 Dec, before 17:15 IST)
Hand-over: #5288 merged with main a third time at 1212e02a3ba4569365790b20d3fc2eb1ba4995ed (conflict: QA-886 beside QA-888), suites green; next: Lead posts Line 5, Mergify queues it on green checks. If it conflicts again, the lane posts a "Question for the tech lead" (3 tries used) and does not merge again.
