Title: qa: milestone DEMO-REHEARSAL — not ready to film as written: 7/12 scenes pass, ~1:53 timed, 0 errors, 0 chrome; QA-1080 to QA-1084 (4 Major, 1 Minor)

**What and why.** Row DEMO-REHEARSAL (CR-838), started by Founder desk 25 on the founder's go (12 Dec 15:0x IST). One full timed rehearsal of `design/demo-script-2026-12.md`. Records and one qa check only, no app code.

**Copy.** L-PIPE11 is not merged, so per the row this ran on isolated golden copies (`demo-golden.sh` PASS each run), recording mode on, live AI off, 1440 × 900, main 944383147c.

**Checks and results.**
- `tests/qa/check_demo_rehearsal_20261212.ts` (PL-6's capture plus per-scene timing; video optional): 12/12 step PASS in 3 runs on 3 fresh copies, exit 0 each; walk 94.1 s / 91.9 s / 93.9 s; 0 page errors; 0 IR-1 chrome strings.
- Each screenshot read as a viewer against the script, plus a probe by screens of Documents, Review and Trust: **scenes 5, 8, 9, 10 and 11 fail against the script's words.**

Verdict: **not ready to film as written.** Timing fits easily: about 1:53 against 3:00. Report: `product/qa/reports/demo-rehearsal-20261212.md` (each scene with its verdict, time and screenshot). Bugs: 0 Blocker · 0 Critical · 4 Major (QA-1080 scene 9 empty, QA-1081 scenes 6/8/10 case unfinished after reset, QA-1082 scene 5 no sign/pay locally, QA-1083 scene 11 words overclaim) · 1 Minor (QA-1084 scene 7).

**Before and after:** nothing visible (records only).

**On the demo:** nothing changed; the findings decide what is cut or re-worded before 20:00 IST (DEMO-DATE).

**Cost:** US$0

**Risk:** low: qa records and a qa check that no suite runs.

**How to revert:** revert this PR.

**Questions** (each with a recommendation; also posted as "Question for the tech lead" comments):
1. Scenes 8-10: fix the seed or re-word? Recommend re-wording tonight.
2. Scene 9: cut, or re-word onto "Reviewed by: Representative"? Recommend the re-word.
3. Screenshots are git-ignored: copy them to the private home? Recommend yes, by the Mac.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQPcZFbxEr8MHPBQsv
