Title: qa: DEMO-REHEARSAL re-walk after #6603 — 10/12 scenes pass; scene 5 has nothing to film (cut), scene 11 one word; QA-1080..1083 updated

**What and why.** The Lead's ask on #6602 (comment 7649568343): after #6603 re-worded scenes 5 and 8-11, re-walk them on the golden copy and report pass or fail by 19:30 IST. Records only.

**Checks and results.** `tests/qa/check_demo_rehearsal_20261212.ts` on a fresh golden copy (main ffba4b8b4, `demo-golden.sh` PASS): 12/12 steps PASS, walk 93.1 s, 0 page errors, 0 chrome, exit 0. Scenes read against the new words, plus a probe by screens:
- 5 **FAIL**: no won or signed prospect on the golden copy (QA-1082 widened). Recommend cutting it.
- 8, 9, 10 **PASS** (QA-1080 and QA-1081 pass on the new words; their seed gaps stay open for after the demo).
- 11 **FAIL, Minor**: Verify now never says "verified" (QA-1083 narrowed, re-rated Minor). Recommend dropping that word from the script.

Report: `product/qa/reports/demo-rehearsal-20261212.md` § Re-walk. Already posted on #6602 (issuecomment-7649880015).

**Before and after:** nothing visible (records only). **On the demo:** nothing changed. **Cost:** US$0. **Risk:** low. **How to revert:** revert this PR.

**Questions:** (1) Cut scene 5 tonight? Recommend yes. (2) Change scene 11's "the audit chain verified" to "Verify re-checks the chain, live"? Recommend yes.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQPcZFbxEr8MHPBQsv
