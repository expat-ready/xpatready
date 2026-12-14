records: bug-list pass: 11 closed with evidence, 9 routed, 21 founder questions (desk 5's bug plan)

Answers Lead, for Lead 7 (desk 5's bug plan, agreed by Lead 7 for Lead 8). Records only, no app code.

## Explainer
What changed:
* **`qa/BUGS-CLOSED.md` gains 11 rows**, each closed by evidence and provisional until qa confirms:
  * QA-104, QA-106 and QA-109: https://github.com/expat-ready/xpatready/pull/6882, check_forms_minor_f1 17/0.
  * QA-210: #936, QUEUE_TX, check_qa144_place_step 23/23.
  * QA-861 and QA-862: https://github.com/expat-ready/xpatready/pull/5216, csnt1 59/0, aud3 68/0.
  * QA-876: https://github.com/expat-ready/xpatready/pull/5301, qa876 3/3, qa860 6/6.
  * QA-917: https://github.com/expat-ready/xpatready/pull/5518, the nightly's j_77 77/0.
  * QA-181: #727, lane.sh and isolated.sh.
  * Duplicates: QA-1122 of QA-1111, and QA-1123 of QA-1110.
  * The suite numbers are from merge-queue ci run 49178933153 (head 135fcfc92c) and nightly run 49088756853. They were read from CI logs, not run in this copy.
* **`qa/BUGS.md`:** those 11 rows leave. 9 are routed (QA-804, 796, 614, 607, 325, 326, 327, 185, 1081), and 21 are marked "With the founder".
* **BACKLOG:**
  * later rows X-Skeleton-paths and X-Item-proof-completes (pipeline; the lab is frozen);
  * qa row QA-REREAD-LEFTOVERS (QA-325, 326, 327).
* **`qa/reports/2026-12-14-founder-questions-bugs.md`:** the 21 founder questions, one recommendation each.

Why: 37 open rows weren't code bugs. Only the founder decides Conflicts and Ambiguities.

What could break: nothing in the app. https://github.com/expat-ready/xpatready/pull/6898 (sweep A) also edits BUGS.md and BUGS-CLOSED.md, with different rows; whichever merges second takes main. QA-645 is left to #6898.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
