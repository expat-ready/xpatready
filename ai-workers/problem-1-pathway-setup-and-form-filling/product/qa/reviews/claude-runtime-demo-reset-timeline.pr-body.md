Title: runtime: DEMO-RESET-TIMELINE — a demo reset no longer adds a line to the won prospect's timeline

Row: DEMO-RESET-TIMELINE (BACKLOG, Answers Lead rows 13 Dec; from the review of https://github.com/expat-ready/xpatready/pull/6799, Pre-existing 5). Item: R1.80. Lead 7 asked for the next ready runtime row on 14 Dec.

## Explainer
What changed: a demo reset deletes the case side's clients but keeps the won prospect's trail (the platform's chained audit lines). FO-8's catch-up (`api/src/case-clients/prospect-won.ts`, run by `live.ts`'s poll) then remakes the client. Until now it also wrote a second `client.created` line on the prospect each time, so the prospect's timeline grew with every reset. Now:
* The remade client writes no line when the prospect's newest `client.created` line already names the same client: the same code, and the same front-office person or company, name and kind. The `client.created` outbox event is still sent for each remade client, as before.
* The catch-up remakes clients in the order the prospects were won (each one's standing win), not in prospect-id order. A reset starts the client numbers again, so each remade client gets the code it had before.
Why: the row's Done when: "two resets in a row leave the won prospect's timeline length unchanged".
What could break: a real second win (the prospect won again after its client row was deleted) that names the same person and code writes no second line. Only a reset deletes a client row today. A remade client with another code, or for another person or company, writes its line. Only the catch-up's order changes: it is one loop, each prospect in its own transaction, as before.

**When a reset still adds one line:** when the copy had a client before the reset that the reset does not remake (a sample case's client, say, holding CL-00001), every won client moves down one code at the first reset. Each such prospect then gets one line naming its new code. Keeping the old line would name a code that is now another client's (review round 1, Important 1). From then on, resets in a row add none (T2).

## Review round 1 (on 336904ab: Changes), answered in this push
* **Important 1** (the line kept the old code, now another prospect's client): fixed. The code is compared again, and the catch-up runs in win order so codes stay. Fail tests: T4 "every won prospect's newest line names the code its client has now" and "the codes keep the win order". The mutation (the catch-up back in prospect-id order) fails the second, codes 3,1,2,4.
* **Nit 1** (`detail->>'firmId'` has no index): fixed. The read filters on the `firm_id` column, indexed with `at`. The audit port writes it with the detail's firmId.
* **Pre-existing 1** (the catch-up's order is not the win order): fixed here, since Important 1's fix needs it.
* **Question 1** (the card line out of date until #6958 merges): see "Card unchanged" below.
* **Question 2** (main SHA): the row names 9675287ce; this body's runs used origin/main 6e736dcb7, the newer main the branch starts from. `prospect-won.ts` is the same file on both (`git diff 9675287ce 6e736dcb7 -- …/prospect-won.ts` is empty).

## Done when; stop after 3 tries
**Reworded by the tech lead on this PR (Answers Lead for Lead 7, 14 Dec 00:07 UTC):** "Resets in a row add no line to the won prospect's timeline once its client's code is settled; a line is added only when the client's code really changed; a first win still writes its one line; the demo reset suites stay green." The line that proves resets 2 and 3 add none is T2: "a reset in a row again: the timeline is still the same length, the same code, no line on any of the four". The first reset's line, which is added only where the code moved, is T4's first line.

`tests/check_demo_reset_timeline.ts` passes, with a pass and a fail, on an isolated copy, through the copy's own routes, real demo reset and poll:
* T1 pass: a first win writes its one `client.created` line, and the timeline (200) shows it.
* T4: four prospects won (Ana, Quin, Rex, Sol). After a reset every newest line names the code the client has now. A prospect gains a line only if its code changed, and the codes keep the win order.
* T2: the next two resets in a row: the same client (the same front-office person and code) is remade each time and its event is sent, and no timeline gains a line. **FAILS on main 6e736dcb7:** one more line on every reset.
* T3 fail: when the prospect's line names another front-office person, the remade client is not the same one, and its own line is written.
* The demo reset and FO-8 suites still green.
Tries: round 1, 3 runs, all passed. Round 2: 3 runs failed on the test's own expectations, then it passed. The runs that failed were T2 expecting the same code across the first reset, and T2 counting `client.created` events exactly; the copy's 500 ms poll can make one more client in the reset's old workspace while the reset runs, so the count is now "at least one more". The fix itself never failed.

## Mutation
* Main's `prospect-won.ts` on the same test: 5/8, exit 1 (both T2 timeline lines fail).
* The catch-up in prospect-id order (the fix otherwise kept): 8/9, exit 1 (T4's order line fails, codes 3,1,2,4).
* Skipping the line whenever any earlier line exists, ignoring "the same": T3 fails, as the reviewer confirmed in round 1.

## Checks and results (each on a fresh isolated copy built from this branch, `AI_LIVE=off`, stopped after; never :4400)
* `tests/check_demo_reset_timeline.ts`: **9/9, exit 0**
* `tests/check_fo8_prospect_won.ts`: 50/50
* `tests/check_csk1_client.ts`: 65/65
* `tests/check_cs106c_case_scores.ts`: 46 passed, 0 failed
* `tests/check_ir2c_demo_front_office.ts` (the demo reset's front office): 16 passed, 0 failed
* `tests/check_aud1a_insert_only.ts`: 42 passed, 0 failed, and `tests/check_aud1c_chain.ts`: 43 passed, 0 failed (round 1; the read of `audit_event` changes no line)
* `tests/check_csw3_firm_scope.ts`: 166/166, and `tests/check_csw4_walls.ts`: 65 passed, 0 failed
* `npm run typecheck`: no new type errors (api 15 known, web 0); eslint on both files: 0
* `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0; `count-any.mjs`: 413 at base, 413 now
* `module-cards.py pr`: FAIL only on main's own line, "MODULE.cases.md: 41 lines, over 40", which https://github.com/expat-ready/xpatready/pull/6958 (MODULE-CASES-TRIM) fixes. This PR adds the row fragment `MODULE.cases.rows/DEMO-RESET-TIMELINE.md` and does not touch the card (#6958 holds it).

Card unchanged: the invariant's wording "writes the client, one audit line and `client.created` last" is in `MODULE.cases.md`, which https://github.com/expat-ready/xpatready/pull/6958 holds (Lead 7: no file an open PR of mine touches). The row fragment names the test. After #6958 merges, the card's FO-8 line should gain "(no line when a reset remade the same client with the same code; the catch-up runs in win order)".

## Touch
`api/src/case-clients/prospect-won.ts` (one read and one condition before the audit line; the catch-up's order), new `tests/check_demo_reset_timeline.ts`, new `api/src/MODULE.cases.rows/DEMO-RESET-TIMELINE.md`. No migration, no contract change, no screen. US$0, live AI off.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs (search "DEMO-RESET-TIMELINE": only #6799, where the row was found, and #6907, the records PR that added it) and remote branches; none. No other open PR touches `prospect-won.ts` (checked the files of all 74 open PRs, 14 Dec).
Docs read: none (no new library API).
Breaker: not run. The row names no permission, money or schema change.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKouzTHwmTjoUiCTAQD5
