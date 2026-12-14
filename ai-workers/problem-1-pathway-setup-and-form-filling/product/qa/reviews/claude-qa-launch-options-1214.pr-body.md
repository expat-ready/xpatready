tests: two qa scripts launch Chromium through chromiumOptions() (main's ci shard (16) red)

Why: main is red on `ci` shard (16). `check_launch_options.ts` S4 fails on both tries with "2: tests/qa/check_qa_client_link_explore_1213.ts, tests/qa/qa_cl_stale.ts": both scripts write their own `/opt/pw-browsers` rule (`launchOptions({ executablePath: "/opt/pw-browsers/chromium" })`), which LR-183 took to 0. They arrived with qa commit 560a11e8 (client link explore, 13 Dec) in the merge of https://github.com/expat-ready/xpatready/pull/6887 (420fc25f, 19:22 UTC). Evidence: merge-queue batch ci run 49152815614, job 151205727675 (the batch of https://github.com/expat-ready/xpatready/pull/6918 and #6911).

What: both lines now read `launchLib.chromiumOptions({ headless: true })`, as `tests/qa/check_demo_rehearsal_20261212.ts` does. Two files, one line each; no app code.

Checks: `tests/check_launch_options.ts` on this branch: 30 passed, 0 failed (S4 PASS). On main: S4 FAIL, 2 scripts (the CI log above).

What could break: nothing that runs in CI. These two are qa's own one-off scripts (they take a port, database and ids as arguments). chromiumOptions() picks the same image Chromium.

Answers Lead for Lead 7 (P-214: a green fix for a red main jumps the queue).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
