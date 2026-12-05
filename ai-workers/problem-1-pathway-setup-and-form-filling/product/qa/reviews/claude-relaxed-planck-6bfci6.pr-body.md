**qa: QA-876 (Bug · Minor), rated a fault, not a flake.** `check_qa860_find_slash_tabs.ts` T4 failed twice in shard (13) of #5200's merge-queue batch (run 47567015988, job 145822131209). Lead 31's note named job 145822130938, which is the batch's `fast` job; it failed on migration slots, not this suite.

Log line (both tries): `FAIL  QA-860 T4 (R1.102 BR-1 fail side): "/" typed in another text field stays in that field — {"value":"/","inBox":true}`

**Cause:** in `find-box.tsx:43-45`, `focusBox` focuses the box, then queues `requestAnimationFrame(take)`. When the frame runs late, as on a loaded runner, that late `take` pulls focus back into the box after the person has moved to another field. The batch changes no web code against its base, so #5200 did not cause it.

**Proof:** the new `tests/qa/check_qa876_find_late_frame_focus.ts` delays frames by 400 ms on purpose and fails every time on main 954cd93aa (L2 FAIL twice, same shape as CI; the L1 control passes). With normal frames, T4 passes 5/5 locally, which is why it looks like a flake.

**Fix (screens lane, not done here):** the late `take` acts only while focus has not moved on. T4 should not be retried or quarantined.

Records only: `qa/BUGS.md` (QA-876) and the new qa check. No app code. US$0, live AI off.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSWfH3iaXu4KQaXz6V
