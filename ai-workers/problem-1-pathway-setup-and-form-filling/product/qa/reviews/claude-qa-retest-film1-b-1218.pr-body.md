Title: qa: retest Film 1 lane B — QA-311, QA-922, QA-1365, QA-433, QA-284, QA-313 closed on main; 14 wait for #7751, #7748, #7753, #7749

**QA-RETEST-FILM1-B (Lead 21's brief, 18 Dec 18:48 IST; item R1.80), cloud qa lane.** Records and one qa check, no app code. Live AI off, US$0.

## What this PR holds
* `qa/reports/2026-12-18-qa-retest-film1-b.md`: each bug in the brief's split with its result, the main sha, each command and its exit code.
* `qa/BUGS.md` / `qa/BUGS-CLOSED.md`: six rows closed on main 05a5c7bc13, already fixed there (the PRs that name them say so): QA-311, QA-922, QA-1365 (#7449, named by https://github.com/expat-ready/xpatready/pull/7748) and QA-433, QA-284, QA-313 (MINOR-BATCH-B, named by https://github.com/expat-ready/xpatready/pull/7753).
* `prototype/studio/tests/qa/check_qa_retest_film1b_1218.ts`: the rows' own steps by screens, at 1440 and 390 px, with shots.

## Still waiting (their PRs are open)
QA-393, QA-1344, QA-1346, QA-1347, QA-1423 (https://github.com/expat-ready/xpatready/pull/7751); QA-330, QA-407, QA-613, QA-813, QA-1129, QA-1310 (#7748); QA-248 (#7753); QA-1313, QA-1431 (https://github.com/expat-ready/xpatready/pull/7749). Later rounds go on `claude/qa-retest-film1-b-1218-n2`, `-n3`.

## Checks
* `COPY_PREFIX=qb AI_LIVE=off bash product/tools/run-suites.sh --only "check_c76_readiness.ts check_bulk_minor_d_dates.ts check_minor_batch_b.ts"` exit 0.
* `check_qa_retest_film1b_1218.ts` part case 12/12 exit 0, part firm 10/10 exit 0, fresh isolated copies.
* `bash product/tools/check-docs.sh` exit 0.

New bug numbers: none used (no block taken).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTjHKbCd5HxaPSiYKm
