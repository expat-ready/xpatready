<!-- qa after-merge 10 Dec (branch claude/qa-after-merge-20261210-0108, PR #6249): steps for the qa PR opener, the current Lead or the Founder desk. A lane's PATCH, label and ready calls are refused by hook P-911 (lane REST), so they are staged here. -->

0. Set PR #6249's title to: `qa: after-merge 10 Dec — ready; 2 Minor (QA-1064, QA-1065)` (it still reads "in progress (main 125b6be77)").
1. Mark PR #6249 ready for review.
2. Add the label `review: approved` (records and qa checks only: qa/BUGS.md, qa/GRAPH.md, qa/reports/after-merge-20261210-0108.md, this file, studio/tests/qa/qa_pl16_keyboard_walk.ts, studio/tests/qa/qa_pl16_wording.ts; no app code).
3. Question for the tech lead (also posted on the PR): #6141 and #6011, earlier after-merge rounds, are still open and never retitled; qa-due.sh keeps naming them stale. Close them?

Result: main 125b6be77 ready; 0 Blocker · 0 Critical · 0 Major · 2 Minor (QA-1064, QA-1065). Report: qa/reports/after-merge-20261210-0108.md.
