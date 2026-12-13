<!-- qa after-merge #6643 + #6662 (branch claude/stoic-mccarthy-0kh8il, the cloud session's fixed branch): steps for the Lead, since a lane's ready / label is refused by hook P-911. -->

1. Mark this PR ready for review and label it `review: approved`. It holds records plus one new qa check: the report `qa/reports/2026-12-13-after-merge-6643-6662.md` with its run logs, qa/BUGS.md QA-1086 to QA-1089 (all Minor), the qa/CAPABILITIES.md evidence cells of R1.75 and R1.92 (Works kept, columns unchanged), and `tests/qa/check_qa_6643_6662_after_merge.ts` (34/0 twice, not in any suite).
2. Verdicts: AG11-DEACT (#6643) PASS · AG1-LICENCE (#6662) PASS.
3. Questions in report §7: QA-1087 (block the "representative left" line?), QA-1089 (who suspends staff?), and whether to dispatch j_75 and j_92 on fd157ca64.
4. The PR body was opened without the template's fields (a lane cannot PATCH it, hook P-911). If pr-rules asks for them, paste `qa/reviews/claude-stoic-mccarthy-0kh8il.pr-body.md` as the body.
