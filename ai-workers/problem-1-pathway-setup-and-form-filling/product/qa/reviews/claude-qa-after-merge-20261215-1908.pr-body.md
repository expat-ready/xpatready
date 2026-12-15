Title: qa: after-merge 15 Dec — #7229 RESET-CASE-CLIENT pass, no new bug (main 9a6fcb904)

**What and why.** The scheduled after-merge qa round for `DUE 1e2acda66 #7229 runtime: RESET-CASE-CLIENT …`. It tests main 9a6fcb904; the range 00dd89ab..9a6fcb904 has one app change, #7229. **Verdict: PASS. No new bug (0 Blocker · 0 Critical · 0 Major · 0 Minor).** Report: `product/qa/reports/after-merge-20261215-1908.md`. Records and one new replayable qa check only; no app code.

**Plan.** I reran #7229's touched suites twice, each run on a fresh isolated copy, and added an adversarial stress probe. I read main's CI and the nightly, regenerated the graph and ran decision-impact.

**Checks and results** (each command and its exit code):
* `check_reset_case_client_hold.ts`: 7/7, exit 0, twice
* `check_d1_reset_to_six.ts`: 26/0, exit 0, twice
* `check_fo8_prospect_won.ts`: 50/50, exit 0, twice
* `check_pl2_golden.ts`: 41/0, exit 0, twice; each run prints one won client, in a live workspace, made by `system:prospect.won`
* New `tests/qa/check_qa_reset_case_client_stress.ts`: 8 resets with the poll at 200 ms, then two resets at once. 9/9, exit 0, twice. No orphan client and exactly one won client in `demo` after each reset; of the two resets at once, one ran (201) and one was refused (409)
* GitHub: no check failed on 9a6fcb904 or on 1e2acda66. The nightly red of 15 Dec (J-10 W5, J-22 W6) came before #7229 and is already tracked: QA-1292, with fix #7285 open
* Graph: G1 0 · G2 0 · G3 489 · G4 0 · G5 0 · G6 29. #7229 adds no route. `decision-impact.sh`: no unmapped decision

**Before and after:** nothing visible.

**On the demo:** nothing.

**Cost:** US$0 (Live AI off).

**Risk:** low: records and a test file only.

**How to revert:** revert this PR.

**Questions for the tech lead:** (1) Close the stale after-merge PRs #7238, #7022, #6855 and #6721? (2) Add RESET-CASE-CLIENT to BACKLOG.md (#7229's own question).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTSbEFadburitAHU8A
