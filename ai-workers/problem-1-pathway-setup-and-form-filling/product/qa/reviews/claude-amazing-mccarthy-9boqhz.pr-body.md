Title: qa: QA-r118 walk uses chromiumOptions (check_launch_options S4 red on main)

P-214 check fix (Lead 33, 6 Dec): it goes ahead of the queue. Runtime lane copy. One test script changed. No app code, no schema, no migration, no permission change.

## What and why
`tests/check_launch_options.ts` S4 ("at most 0 scripts still write their own /opt/pw-browsers rule", LR-183) is red on main, and `tests/qa/qa_r118_part2_walk.ts` (the qa R1.118 part 2 walk, merged after LR-183 part 3) is the one script it names: it launched Chromium with its own inline rule and named `/opt/pw-browsers/chromium` in its usage line. It now launches through `acceptance/lib/launch-options.cjs` `chromiumOptions()`, as LR-183's other scripts do. `PW_CHROMIUM`, when set, is kept as the caller's executablePath, which chromiumOptions keeps as given.

Done when: `check_launch_options` passes with 0 scripts writing their own rule; the walk itself still launches and gives the same lines as main's copy; my own reviewer approves.

Stop after 3 tries.

Duplicate check: searched open PRs for "launch_options", "chromiumOptions", "qa_r118", "S4" and qa/BUGS.md; none.

Docs read: none (no new library API; chromiumOptions is this repository's own helper, used as in `tests/check_a24_2_case_list_browser.ts`)

Mutation: on main's copy of the file, `check_launch_options` gives 29 passed, 1 failed (S4 names `tests/qa/qa_r118_part2_walk.ts`). With this change it gives 30 passed, 0 failed.

## Checks
On 07c0cd840a.
* `tsx studio/tests/check_launch_options.ts`: exit 0, 30/30 (main: exit 1, 29/30, S4).
* The walk, `qa_r118_part2_walk.ts`, on a fresh isolated copy (qa118b, :4472, live AI off), built and stopped around the run: exit 1, 10 passed, 8 failed. All 8 are lines tagged "part 3", which the file's header says fail until PF-118 part 3 merges. Main's copy of the file on a second fresh copy (qa118m, :4473): the same 18 lines with the same verdicts (diffed). The browser launched and walked 400, 1024 and 1440 px. The walk is in no suite.

Explainer: nothing visible changes; the launch-options check is green again.

Cost: US$0, live AI off.

## Review
* Own reviewer, round 1, on 07c0cd840a: Approve, 0 Important, 0 Nit (`qa/reviews/claude-amazing-mccarthy-9boqhz.review.md`). Not a risky PR (one qa walk script); no breaker owed. The commit on top is records only (`qa/reviews/`).
* Step-4 checks: `run-suites.sh --changed origin/main..HEAD` exit 0; `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 = 413.

## Questions
None.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSMGyfArqZ1u9pTpL3
