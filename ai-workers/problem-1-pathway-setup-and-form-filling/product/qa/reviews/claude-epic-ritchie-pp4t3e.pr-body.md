Title: runtime: bulk Minor fixes, group L (runtime and engine) — QA-243, QA-429, QA-625, QA-1086, QA-213

No migration; no shared contract changed (QA-429 reads the existing `GET /runtime/cases/:id/filing-record`; `api/src/studio.ts` change is one stored word, additive only). Live AI off, US$0.

Touches: prototype/studio/web/src/runtime/questionnaire.tsx, prototype/studio/tests/check_qa621_persona_door_production.ts, prototype/studio/tests/lib/writer-sweep.ts, prototype/studio/tests/check_csw3_firm_scope.ts, prototype/studio/web/src/runtime/submission.tsx, prototype/studio/web/src/runtime/employer.tsx, prototype/studio/web/src/runtime/minor-batch-l.ts, prototype/studio/engine/validate.ts, prototype/studio/api/src/studio.ts, prototype/studio/tests/check_bulk_minor_l.ts

**Bulk Minor lane L (runtime and engine).** Item: none (lead). The founder's ask of 17 Dec 06:2x IST: every open bug planned into bulk waves. Founder desk 2's map of qa/BUGS.md on main 9787a65dd2 named 26 open Minor runtime rows no bulk PR (A to G) names. Each bug in its own commit with a check that fails before and passes after. Builders never edit qa/BUGS.md (P-314): qa closes the rows on its retest. **Film-first queue hold** (founder, 17 Dec 06:2x IST): this PR stays a draft and out of the merge queue until the tech lead says the Film 1 path has merged.

Duplicate check: searched open PRs (50, REST, titles and bodies), the qa/reviews/*.pr-body.md of every origin claude/ branch with a commit since 15 Dec (24 of 2,184), qa/BUGS.md and main's code on 9787a65dd2; no open PR is bulk Minor lane L or names the rows taken below as its job.

## Plan (step 1 map, on origin/main 9787a65dd2)
Open PRs (50) and their files read over the REST API: `touch-overlap.py` reads them through GraphQL, which a cloud session cannot use, so it was run with `TOUCH_PRS=` a REST-built file of every open PR's files (491 lines) on the Touches line above: exit 0.

| Row | Still on main 9787a65dd2? | File(s) |
|---|---|---|
| QA-243 | yes: the Agent view writes an address's country as stored ("canada"), the drawer capitalises it (`questionnaire.tsx:129` against `employer.tsx:30`) | questionnaire.tsx, employer.tsx, a new minor-batch-l.ts |
| QA-429 | yes: Record the submission's "UCI per person" starts empty though each person's `person.uci` is answered (`submission.tsx:202`) | submission.ts, submission.tsx |
| QA-625 | yes: part 3 of `check_qa621_persona_door_production.ts` is a line regex over `api/src/**/*.ts` only (lines 97-105) | the check, a sweep helper |
| QA-1086 | yes: DW7 wants `case_other_firms_in_workspace` to answer exactly "1" (`check_csw3_firm_scope.ts:926-927`) | the check |
| QA-213 | yes: one quote-less (illustrative) check makes `isDemoSnapshot` true (`engine/validate.ts:498-505`) while the release is labelled "Source-backed configuration" (`api/src/studio.ts:1243`) | validate.ts or studio.ts |

Skipped, an open PR names them (said here for the lanes running beside this one):
* QA-365, QA-284: open #7484 (bulk lane I).
* QA-292, QA-334: open #7484 and #7485 (bulk lanes I and H).
* QA-1144: open #7484 (lane I) and #7007 (WORDING-RUNTIME-FORMS); #7482 (retest C) also names it.

Dropped, an open PR changes the file the fix needs (`touch-overlap.py`):
* QA-1364 (Film 1): `engine/runtime/readiness.ts` is changed by #7449 (bulk lane D).
* QA-1114, QA-408 and QA-1305 (QA-1114 and QA-1305 are Film 1): `web/src/runtime/cases.tsx` is changed by #7484 (bulk lane I).
* QA-609: `api/src/platform/firm-scope.ts` is changed by #6527; also a permission path (breaker and the Lead's read).

## Questions for the tech lead
* QA-351 (taken, then dropped, no code change): the header's "the forms read 2 employer facts" comes from `employerLinkOffer` (only `organisation.` facts: the engine has no employer case to look at), while the panel copies what the chosen employer case holds (the LMIA or offer number too, a `case.` fact). Making one count needs a choice: count by key (breaks P-319, "by the box's person, never by its key") or have `runtime.ts` pass the firm's employer cases to the offer so it counts what they can supply. Recommend the second, as its own row (it touches `api/src/runtime.ts`). Part 2 (the read-only line names no origin) is a screens change to `scope-tag.tsx`.
* QA-1304 (Film 1): what is left is the "Stand-in" chip on Own links with recording off. AGENTS.md rule 4 says Sample data is labelled, and only recording mode may hide the label (founder, 16 Dec), so the chip with recording off looks right. Recommend: close as by design.
* QA-171: the count part ("5 facts to answer or confirm" beside a draft copy); a copy before every fact is confirmed is allowed today. Recommend: close the count part as worded (MINOR-BATCH-R2's recommendation).
* QA-168: needs the immigration expert (IMM 5484 custody documents with both parents); no official quote settles it. Not touched (AGENTS.md rule 4).
* QA-324: "IRCC account" against "APR Portal" needs an official source with page, quote and date. Not touched.
* QA-380: which of the row's three ways (the supply names the couple; the date is Household; the drawer offers the shared certificate) is a product choice. Recommend: the configured checkpoint marks the marriage date Household (C3.16).
* QA-420: the flaky step's fix is on main; what is left is taking `check_c613_filing_changes_browser.cjs` off QUARANTINE in `product/tools/run-suites.sh`, a tech lead file.
* QA-512: the first real licence-class route is a new capability, not a Minor fix: a backlog row.
* QA-656, QA-657: need the on-call address and a cloud restore drill (AWS): not possible in a cloud lane.
* QA-775: a local copy has no billing account by design; recommend a test-only plan-change stand-in row.

## Done when; stop after 3 tries
* `tests/check_bulk_minor_l.ts` exits 0, each row's lines failing on main's code.
* `tests/check_qa621_persona_door_production.ts` and `tests/check_csw3_firm_scope.ts` (after `check_ij2_firm_from_platform.ts` on one copy) exit 0.
* `run-suites.sh --only` on the touched areas exits 0.
* Stop after 3 tries on any one bug, then drop it and say why here.

Mutation: QA-429 — make `uciBoxes` (`web/src/runtime/minor-batch-l.ts`) ignore the answer (`: answered.get(p.subject) ?? ""` → `: ""`) → `check_bulk_minor_l.ts` 19/20, exit 1 (QA-429 FIX fails: every box empty); put back: 20/20, exit 0.

Docs read: none (no new library API)

Card unchanged: web-runtime, engine and api cards: no entry point, invariant, table or test line changes (a pure helper file, minor-batch-l.ts, and tests/lib/writer-sweep.ts are added; no route).

## What each commit fixes, and its check
| Row | Commit | Fix | Check (fails on main, passes here) |
|---|---|---|---|
| QA-243 | 4c446c7c2e | the Agent view's address (`questionnaire.tsx` `shown`) and the employer drawer (`employer.tsx` `valueWords`) share one rule, `countryWords`: a lower-case stored country starts with a capital ("Canada") | `check_bulk_minor_l.ts` QA-243 (4 lines; 3/4 on main's questionnaire.tsx) |
| QA-429 | f8cf271735 | Record the submission reads `GET /runtime/cases/:id/filing-record` (each applicant's own `person.uci` answer, unchanged API) and each UCI box starts from it, still editable; a box the officer typed in (cleared included) keeps what they typed; its hint says it came from the person's answers | QA-429 (4 lines; FIX and WIRED fail on main) |
| QA-625 | d4653b56ef | `tests/lib/writer-sweep.ts`: the client and case writer sweeps read whole statements (a call split across lines, a bracketed model, a quoted table in raw SQL) without comments, and `prisma/migrations/*.sql` (an inserting trigger function by name, a one-off block by file); QA-621 part 3 uses it and adds a migrations line | QA-625 (7 lines on fixtures; main's line regex misses all three writers and every migration); `check_qa621_persona_door_production.ts rt621 4431`: 22 passed, 0 failed, exit 0 |
| QA-213 | 8aa9d44fdb | `releaseBasisWords` (`engine/validate.ts`) reads the frozen snapshot as `isDemoSnapshot` does: a source-backed combination released with Sample content is stored as "Demo release: …", never "Source-backed configuration"; `publishRow` uses it | QA-213 (4 lines) |
| QA-1086 | 9bf68cc217 | DW7 compares `case_other_firms_in_workspace` with the owner's own count of non-Sample cases in the workspace (at least the fixture's) and logs both, never a fixed "1" | QA-1086 WIRED line; on one isolated copy `check_ij2_firm_from_platform.ts` (exit 0) then `check_csw3_firm_scope.ts`: 166/166, exit 0 (qa on main: 165/166, DW7 red) |

`tests/check_bulk_minor_l.ts`: 23/23, exit 0. Fixed after CI's `fast` job (suite-exit, B160) on bfdd06c493: the suite ended in a bare `summary()`, so a FAIL line never failed it; it now ends `process.exitCode = summary() ? 1 : 0` (`suite-exit.mjs` exit 0).

## Checks (on 9bf68cc217, this container)
* `run-suites.sh --changed origin/main..HEAD` chose 1008 suites (`api/src/studio.ts` and `engine/validate.ts` are shared): stopped, and per `/next` §4 only the touched files' suites ran: `run-suites.sh --only "check_bulk_minor_l.ts check_engine.ts check_c82_record_browser.ts check_c82_record_api.ts check_c82_filing_record_api.ts check_c13_employer_link_browser.cjs check_g2_answer_key_gate.ts check_g3_demo_release_browser.cjs check_g2_answer_key_gate_firm.ts check_qa621_persona_door_production.ts check_csw3_firm_scope.ts"`: **exit 0**, 11 of 11 PASS (bulk_minor_l 20/20, c82_filing_record_api 24/24, c82_record_api 71/71, c82_record_browser 41/41, csw3 166/166, engine 44/44, g2 74/74, g2_firm 27/27, qa621 22/0, c13 employer link browser 29/29, g3 demo release browser 11/0). The PR's GitHub check runs the rest when it is ready.
* `tests/runtime/check_m3s3_waivable.ts` 15/15. `tests/runtime/check_qa76_words.ts` 8/10, **the same 8/10 on origin/main 9787a65dd2** (both red lines are `web/src/runtime/forms.tsx`'s "fill trial" words, a file this PR does not touch): pre-existing, not this PR's.
* `npm run typecheck`: no new type errors (api 15 known, web 0). `graph.mjs --check`: G1 0 · G2 0 · G3 500 · G4 0 · G5 0 · G6 30 (as main). `count-any.mjs --against origin/main`: 413, as the base.
* Walk at 1440 px: not run as a separate browser walk; `check_c82_record_browser.ts` (Record the submission dialog) and `check_c13_employer_link_browser.cjs` (the employer drawer) walk the two touched screens in a real browser.

## Review
* Round 1 (fresh reviewer agent, full review of bfdd06c493; `product/screens/bulk-minor-l/review.md`): **Changes**, 1 Important, 2 Nit, 1 Pre-existing; journey 9/10. Important 1 (QA-625's regex comment strip hid live code after a `/*` inside a comment or a string) fixed: `withoutComments` now uses TypeScript's printer (`removeComments`), with three failing-first fixtures and a line showing round 1's strip misses them; the reviewer's planted writer in `checklist.ts` is now found; today's writers unchanged. Nit 2 (`setTyped`) and Nit 3 (DW7 checks its fixture exists) fixed. Pre-existing 4 (QA-621's caller sweeps line by line) left: outside QA-625's row.
* After the fixes: `run-suites.sh --only "check_bulk_minor_l.ts check_qa621_persona_door_production.ts check_csw3_firm_scope.ts check_c82_record_browser.ts"` exit 0 (22/22, 22/0, 166/166, 41/41); `npm run typecheck` no new errors; eslint on the touched files exit 0.
* Round 2 (diff since bfdd06c493, on fde2764c14): **Changes**. Round 1's findings confirmed fixed; new Important 5: with `setParentNodes` false the printer rebuilt string literals (`'INSERT INTO "case_client" …'` came out re-quoted, so the SQL pattern missed it). Fixed: `setParentNodes` true, and a failing-first fixture (22/23 on fde2764c14, 23/23 after). `run-suites.sh --only "check_bulk_minor_l.ts check_qa621_persona_door_production.ts"` exit 0 (23/23, 22/0). Next: a fresh reviewer's whole-head review (REVIEW.md §6).
* Question for the tech lead (reviewer's): QA-625's row also names an alias (`const m = tx.caseClient; m.create(…)`) and a nested write (`caseClient: { create: … }`): not covered here; a follow-up row if wanted.

## Explainer
Five small fixes, each with its own test: the Agent view writes "Canada" as the drawer does; Record the submission starts each UCI from the person's own answer; QA-621's sweep of who writes a client can no longer miss a split, quoted or SQL writer; a release with Sample content says it is a Demo release; and one check no longer fails when another ran first on the same copy.

On the demo: http://localhost:4400 › the family case › Record the submission: each person's UCI starts filled from their confirmed answer.

Cost: US$0. Context share: about 30%.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoBK1GAUpEfA55awLf
