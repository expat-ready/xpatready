Title: runtime: bulk Minor fixes, group L (runtime and engine) — QA-243, QA-429, QA-351, QA-625, QA-1086, QA-213

No migration; no shared contract changed except an additive field named below when its commit lands. Live AI off, US$0.

Touches: prototype/studio/web/src/runtime/questionnaire.tsx, prototype/studio/tests/check_qa621_persona_door_production.ts, prototype/studio/tests/lib/writer-sweep.ts, prototype/studio/tests/check_csw3_firm_scope.ts, prototype/studio/web/src/runtime/submission.tsx, prototype/studio/api/src/submission.ts, prototype/studio/engine/runtime/employer.ts, prototype/studio/web/src/runtime/employer.tsx, prototype/studio/engine/validate.ts, prototype/studio/api/src/studio.ts, prototype/studio/tests/check_bulk_minor_l.ts

**Bulk Minor lane L (runtime and engine).** Item: none (lead). The founder's ask of 17 Dec 06:2x IST: every open bug planned into bulk waves. Founder desk 2's map of qa/BUGS.md on main 9787a65dd2 named 26 open Minor runtime rows no bulk PR (A to G) names. Each bug in its own commit with a check that fails before and passes after. Builders never edit qa/BUGS.md (P-314): qa closes the rows on its retest. **Film-first queue hold** (founder, 17 Dec 06:2x IST): this PR stays a draft and out of the merge queue until the tech lead says the Film 1 path has merged.

Duplicate check: searched open PRs (50, REST, titles and bodies), the qa/reviews/*.pr-body.md of every origin claude/ branch with a commit since 15 Dec (24 of 2,184), qa/BUGS.md and main's code on 9787a65dd2; no open PR is bulk Minor lane L or names the rows taken below as its job.

## Plan (step 1 map, on origin/main 9787a65dd2)
Open PRs (50) and their files read over the REST API: `touch-overlap.py` reads them through GraphQL, which a cloud session cannot use, so it was run with `TOUCH_PRS=` a REST-built file of every open PR's files (491 lines) on the Touches line above: exit 0.

| Row | Still on main 9787a65dd2? | File(s) |
|---|---|---|
| QA-243 | yes: the Agent view writes an address's country as stored ("canada"), the drawer capitalises it (`questionnaire.tsx:129` against `employer.tsx:30`) | questionnaire.tsx |
| QA-429 | yes: Record the submission's "UCI per person" starts empty though each person's `person.uci` is answered (`submission.tsx:202`) | submission.ts, submission.tsx |
| QA-351 (part 1, the count) | yes: the header counts `organisation.` facts only (`engine/runtime/employer.ts:37`), the panel copies every carried fact (`employer.tsx:108`) | employer.ts, employer.tsx |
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

Mutation: to be named with the first code commit.

Docs read: none (no new library API)

## What each commit fixes, and its check
(filled as each commit lands)

## Explainer
Six small fixes to runtime screens, the engine and two checks, each with its own test. Nothing changes for a firm except clearer words and a prefilled UCI.

On the demo: http://localhost:4400 › the family case › Record the submission: each person's UCI starts filled from their confirmed answer.

Cost: US$0. Context share: about 30%.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoBK1GAUpEfA55awLf
