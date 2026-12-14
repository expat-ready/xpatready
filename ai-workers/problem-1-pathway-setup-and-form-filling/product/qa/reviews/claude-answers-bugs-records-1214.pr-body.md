records: bug-list pass + founder answers: 13 closed, 28 routed, P-1019 to P-1028, RULES as of P-1028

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

**Also in this PR:**
* claude/answers-rows-1214i, merged in: P-1019 to P-1023, rows QA371-LAST-STAGE-KEYS and QA438-STUDY-PERMIT-GATE, and RULES IDX-66.
* The founder's answers of 06:2x IST, 14 Dec:
  * P-1024: 11 records rewordings, in row RECORDS-REWORD-1214; QA-140's change is screens row QA140-RELEASE-NUMBER.
  * P-1025: QA-274, 115, 332, 612, 696 as build rows; QA-265 closed with no change.
  * P-1026: QA881-FIRM-DAY-MONEY.
  * P-1027: QA-241 closed, and later row X-Bulk-accept.
  * P-1028: IRCC-FACTS-168-324.
  * P-1029 (founder, 09:1x IST, relayed by Lead 9): the 18 Paper editions' view-and-edit engine is scoped in. P-470's "small fixes only" is lifted for it, and two research lanes run first: XFA-ENGINE-SURVEY and B170j-0 XFA-FEATURE-CENSUS (both rows in BACKLOG, after AG7109-0). The B170j steps 1–6 patches wait for the recommendation.
* RULES is folded to P-1028 (IDX-67); P-1029 is one row behind, within the 3-row limit. IDX-55 and IDX-56 were moved word for word to `rules/goal-and-order.md` (the 25 KB wall).

Why: 37 open rows weren't code bugs. Only the founder decides Conflicts and Ambiguities.

What could break: nothing in the app. https://github.com/expat-ready/xpatready/pull/6898 (sweep A) also edits BUGS.md and BUGS-CLOSED.md, with different rows; whichever merges second takes main. QA-645 is left to #6898.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
* origin/main merged in at 09:1x IST (qa/BUGS.md kept row by row: this branch's closures and routing, plus main's row edits; QA-185 keeps both notes).
* Rows added 14 Dec 09:4x IST (Answers Lead answers on #7025, #7026 and the RDS lane): TOKENS-OUT-OF-PATH, AWS-WAF-STRIPE-ALLOW, STRIPE-PROOF-RECORD-FROM-RUN, and RDS-ROTATION-CHECK-GAPS (word for word from the RDS lane's PR body), placed after IRCC-FACTS-168-324.
