Title: qa: FILM-1-READY true count on main 17 Dec: 6 of 30 green, line by line with links (W1-5 FILM-EVIDENCE)

## What and why
Lane W1-5 FILM-EVIDENCE from Lead 10's FULL POWER night plan (P-1082). Evidence only: read-only and US$0. Nothing was dispatched and no app or gate file changed. There is one new file, `product/qa/audits/film1-ready-2026-12-17.md`. It traces every FILM-1-READY line (1-30, text from b5b / #7613) against main `1df4b53f6c`, GitHub Actions runs and PRs.

## Findings in brief
* **6 of 30 lines are green on main: 2, 4, 11, 12, 16 and 22.** Each has a link.
* Line 5 is red. The two film-signin videos (runs 49949185125 and 49958872721) show `sample-firm`'s smoke Owner, not Maple & Harbour's Owner. It needs #7614 and a re-film.
* Line 6 is red. The only nightly after the merges (49950822396) failed on j_64, which exited 1 with 23 PASS and 0 FAIL. The next nightly runs at 20:23 UTC.
* Lines 15 and 27 are red. No staging walk has a sign-up step and there is no SES arrival record. The founder's staging sign-up is owed.
* Line 16 is green: run 49650627276 (all 3 content staff signed in with their own password and code, and /api/system/me answered 200), plus #7491 and #7547.
* Line 20 is red. #7536's `scenes` input was shipped only as `claude-confident-bohr-fk7uxn.workflow.patch`. `staging-walk.yml` on main has no such input, so the dry run cannot be started.
* Line 7 needs new wording. `capture-demo.ts` is local-only by design (`capture-demo.ts:36`, `:41`), and the audit file gives the proposed text for the staging recorder.

## Test
Records only. Every claim names a run id, PR number or file:line. The run artifacts (videos) could not be downloaded from this session because the artifact host is not on its network allowlist, so the video claims rest on each run's log.

## Not done (by the brief)
No edits to BACKLOG, STATE or DECISIONS. The Lead folds the count and the line 7 wording into the records batch. No label, no ready, no approve.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpKwwt64AsQz22f85G
