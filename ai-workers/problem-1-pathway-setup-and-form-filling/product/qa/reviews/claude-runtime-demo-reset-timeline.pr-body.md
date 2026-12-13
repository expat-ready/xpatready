Title: runtime: R1.80 DEMO-RESET-TIMELINE — a demo reset no longer adds a line to the won prospect's timeline

Row: DEMO-RESET-TIMELINE (BACKLOG, Answers Lead rows 13 Dec; from the review of https://github.com/expat-ready/xpatready/pull/6799, Pre-existing 5). Item: R1.80. Lead 7 asked for the next ready runtime row on 14 Dec.

## Explainer
What changed: a demo reset deletes the case side's clients but keeps the won prospect's trail (the platform's chained audit lines). FO-8's catch-up (`api/src/case-clients/prospect-won.ts`, run by `live.ts`'s poll) then remakes the client. Until now it also wrote a second `client.created` line on the prospect each time, so the prospect's timeline grew with every reset. Now the remade client writes no line when the prospect's newest `client.created` line already names the same client: the same front-office person or company, name and kind. The `client.created` outbox event is still sent for each remade client, as before.
Why: the row's Done when: "two resets in a row leave the won prospect's timeline length unchanged".
What could break: a real second win (the prospect won again after the client row was deleted) that names the same person writes no second line. Only a reset deletes a client row today. A client remade for another person or company still writes its line (T3).

**One choice to read:** "the same client" ignores the client code. Numbering starts again at a reset, so the same client can get another code. In the test copy the client was CL-00002 before the first reset and CL-00001 after. Comparing the code as well made the first reset add a line, and only later resets were quiet. So the timeline keeps the line with the code first given; the client page shows the current one. If the tech lead wants a line whenever the code changes, it is a one-word change (add `clientNumber` back to the comparison), and the first reset after a numbering change then adds one line.

## Done when; stop after 3 tries
`tests/check_demo_reset_timeline.ts` passes, with a pass and a fail, on an isolated copy, through the copy's own routes, real demo reset and poll:
* T1 pass: a first win writes its one `client.created` line, and the timeline (200) shows it.
* T2: two resets in a row: the client is remade each time (the same front-office person), its event is sent (1, 2, 3), and the timeline stays the same length with one line. **FAILS on main 6e736dcb7:** the timeline goes 3 → 4 → 5 lines.
* T3 fail: when the prospect's line names another front-office person, the remade client is not the same one, and its own line is written.
* The demo reset and FO-8 suites still green.
Tries used: 3 runs, 1 per step; none failed on the fix.

## Mutation
Main's `prospect-won.ts` on the same test: 2/5 (both T2 lines and T3 fail). A version that skips the line whenever any earlier line exists, ignoring "the same", fails T3.

## Checks and results (each on a fresh isolated copy built from this branch, `AI_LIVE=off`, stopped after; never :4400)
* `tests/check_demo_reset_timeline.ts`: **5/5, exit 0** (main's code: 2/5, exit 1)
* `tests/check_fo8_prospect_won.ts`: 50/50
* `tests/check_csk1_client.ts`: 65/65
* `tests/check_cs106c_case_scores.ts`: 46 passed, 0 failed
* `tests/check_ir2c_demo_front_office.ts` (the demo reset's front office): 16 passed, 0 failed
* `tests/check_aud1a_insert_only.ts`: 42 passed, 0 failed; `tests/check_aud1c_chain.ts`: 43 passed, 0 failed (the new read of `audit_event` changes no line)
* `tests/check_csw3_firm_scope.ts`: 166/166; `tests/check_csw4_walls.ts`: 65 passed, 0 failed
* `npm run typecheck`: no new type errors (api 15 known, web 0); eslint on both files: 0
* `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0; `count-any.mjs`: 413 at base, 413 now
* `module-cards.py pr`: FAIL only on main's own line, "MODULE.cases.md: 41 lines, over 40", which https://github.com/expat-ready/xpatready/pull/6958 (MODULE-CASES-TRIM) fixes. This PR adds the row fragment `MODULE.cases.rows/DEMO-RESET-TIMELINE.md` and does not touch the card (#6958 holds it).

Card unchanged: the invariant's wording "writes the client, one audit line and `client.created` last" is in `MODULE.cases.md`, which https://github.com/expat-ready/xpatready/pull/6958 holds (Lead 7: no file an open PR of mine touches); the row fragment names the test, and the card's FO-8 line gains "(none when a reset remade the same client)" after #6958 merges.

## Touch
`api/src/case-clients/prospect-won.ts` (one read and one condition before the audit line), new `tests/check_demo_reset_timeline.ts`, new `api/src/MODULE.cases.rows/DEMO-RESET-TIMELINE.md`. No migration, no contract change, no screen. US$0, live AI off.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs (search "DEMO-RESET-TIMELINE": only #6799, where the row was found, and #6907, the records PR that added it) and remote branches; none. No other open PR touches `prospect-won.ts` (checked the files of all 74 open PRs, 14 Dec).
Docs read: none (no new library API).
Breaker: not run. The row names no permission, money or schema change.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKouzTHwmTjoUiCTAQD5
