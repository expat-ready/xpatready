# Review: CS-W2 part answers (fresh reviewer, whole head)

PR #4948, branch `claude/runtime-csw2-answers`, head **08d229a68f2f3b243530ba70f17d092ed6502c1c**. This is the fresh reviewer's
whole-head review (REVIEW.md §6.3, after two rounds). I read `git diff origin/main...08d229a` (migration, three schema files,
the new test, three neighbour tests, PR body) and every write path in `api/src` that touches the eight tables, and I formed my view
before reading `review-r1.md`, `break-report-r1.md` and `review-r2.md`. The PR touches a migration and the schema, so it is risky (§5).
Environment: my own isolated copy `rt_csw2f` on :4436 (`xr_studio_rt_csw2f`, stopped and dropped afterwards); suite scratch
databases named by process id. I did not touch :4400 or `xr_studio_demo`. I edited no file except this one.

**Summary: 1 Important, 1 Nit, 0 Pre-existing.** The migration, the fills, the keys and the freeze-guard edits are right, and every API
write path I tried still works. One more neighbour suite that CI runs breaks on the "parent not found" refusal: `check_css1_search.ts`.
It breaks the same way as round 2's Important 3, but in a different file. So the PR's "full `ci` green" line is not met yet.

## Important
**1. `tests/check_css1_search.ts` fails at its bulk seed: the party-side fill cannot see a party inserted by a sibling CTE in the
same statement.** Bug class: **seed relied on old behaviour** (same-statement visibility). Cause in the diff: `migration.sql:173-178`.
* `check_css1_search.ts:240-244` (`bulk`) inserts the parties, their profiles and their `answer_subject` rows in one
  `WITH a AS (insert into party …), …, c AS (insert into answer_subject …)` statement. Every part of a data-modifying CTE runs on the
  same snapshot. So the BEFORE INSERT trigger `case_answers_firm_fill` on `answer_subject` cannot see the parties that `a` inserts:
  `seen = 0`, and the row is refused. Before this PR there was no trigger. The plain foreign key is checked at the end of the statement,
  so it accepted these rows.
* Evidence: `run-suites.sh --only check_css1_search.ts` on 08d229a gives **FAIL, exit 1**, `ERROR: case_answers_firm_fill: a
  answer_subject row's party row is not found` at `bulk` (`check_css1_search.ts:240`, called from `:245`). The suite is a
  `tests/check_*` suite that is not on the QUARANTINE list, so the merge queue's full run will fail. It is missing from the PR body's
  neighbour list.
* The migration is right: break r1 M1's refusal is correct, and no product code inserts a party and its subject in one statement. I
  grepped `api/src` for nested `create`s and `WITH … AS (insert`, and found none. The only other CTE inserts into these tables are
  `check_a24_case_number_api.ts:100` and `check_csd1_files_port.ts:180`. They name existing parties, and both pass.
* Fix (test only): in `bulk`, insert the parties and profiles in one statement and the subjects and participants in a second, in one
  transaction (`begin; …; …; commit;`). The index triggers are deferred constraint triggers, so they still index the rows at commit.
  Rerun the suite and add its result to the PR body's neighbour line.

## Nit
**1. `tests/check_csw2_cases_3b.ts:231`: `set local session_replication_role = replica` also turns off every foreign-key check.** With
it, the `set constraints all immediate` that follows checks nothing. The setup's emptying is consistent today: I listed every composite
key on `party` and `answer_subject` in `pg_constraint` (the three 3b keys and the seven from this part), and the test empties each of
them. But a later key onto `party` would no longer make the setup fail loudly. Bug class: **test setup unchecked**. Cleaner: disable
the three append-only triggers by name (`trg_answer_append_only`, `trg_fact_record_append_only`, `trg_group_answer_append_only`),
as the test already does for `case_cases_firm_fixed`, and keep the session in origin mode.

## Checked and holding
* **Migration.** The columns are added with no default, and the default is set after the backfill (3b's M1). The backfill, the stop
  and the four `CHECK … IS NOT NULL` run in one `DO` block. The stop covers the three cross-parent shapes (item, snapshot, chain), plus
  an empty case side. The 14 composite keys use `ON UPDATE RESTRICT`. The three chain keys are `DEFERRABLE INITIALLY DEFERRED`, as their
  plain twins are. `UNIQUE (id, firm_id)` is on the six parents. Both triggers fire ALWAYS. Trigger order is correct:
  `case_cases_firm_fixed` fires before the `trg_*` guards (alphabetical), so after the migration a fill from empty is refused.
* **Freeze guards.** Each of the four replaced bodies is the latest on main (`runtime_r1_fix` for append-only, `r1d_forms` for
  snapshot, `r1d_guard` for form copy, `w110_channel_guards` for validated copy) with one added first line. That line calls
  `case_filings_firm_fill_only`, which compares the rows as text. The rollback note names the right four sources.
* **Write paths** (all set no `firmId` and spread no stored row, so the database fills each row): answer save and supersede
  (`runtime.ts:804-805`, `:847-849`, `:1042-1050`), none-apply (`:927-928`), rows (`:900`, `:950-952`), subjects (`runtime.ts:273,
  382-383, 535`, `case-stages.ts:255`), form copy and lock (`fill-case.ts:359-360, 389-413, 482`), validated copy (`:553`), entered
  sections (`case-prepare.ts:832-834, 862`), review snapshots (`review-rounds.ts:144`), case documents (`case-documents.ts:604-699`),
  earlier facts (`earlier-facts.ts:160-164`), employer link (`employer-link.ts:108-109`), case changes (`case-changes.ts:66-69`), stage
  facts (`case-stages.ts:56-57`), and the demo reset.
* **Neighbour-test edits are legitimate.** `check_pf12_walls.ts` lists the eight tables as case-side tables walled with CS-W4 (firm
  walls on the case side), as CS-D1 part 1 did. `check_csc1s_view.ts` seeds the party that a real subject always has. In
  `check_csw2_cases_3b.ts`, a legacy party with no firm also has subjects with no firm after this backfill, so emptying them too models
  the real state. None of the three hides a product break.
* **Runs on 08d229a** (my copy :4436 and scratch databases):
  * `check_csw2_answers` 26/26.
  * Runtime suites: R1d 97/97. R1a 97/99. Its two failures are "FIX Major 3" question-list checks that need R1c's browser release 2,
    which I did not run. They read config, not answers. R1a's S-7 demo reset passes.
  * Migration replays: `check_c617_stages_migration` 23, `check_a24_case_number_migration` 28, `check_csw1_part2` 16.
  * Firm walls: `check_pf12_walls` 110, `check_csw2_cases_3b` 27, `check_csw3_firm_scope` 48.
  * Seeds and API: `check_csc1s_view` 26, `check_csd1_files_port` 24, `check_csk1_client` 64, `check_css1_index` 55,
    `check_a24_case_number_api` 23.
  * Checkpoints and reset: `check_c10_1_configured` 48, `check_c102_paper_readback` 8, `check_d1_reset_to_six` 25.
  * Others: `check_prisma_schema` 8, `check_c617_stages` 32, `check_c316_field_scope` 40, `check_c65_documents_api` 74,
    `check_c79_must_verify` 22, `check_c92_out_of_date` 29.
  * **`check_css1_search` FAIL** (Important 1).

## Earlier rounds (read after forming this view)
Round 1 I1 and I2 are fixed (deferred chain keys; route-order tests at `check_csw2_answers.ts:174-187` and W4). Round 1 n1 and n2 are
fixed. Break M1 is fixed, at the root cause. Round 2 I3 is fixed: `check_csc1s_view` passes 26/26. I accept the builder's reasons for
m1-m3 (CS-W1's own behaviour, 3b's choice, CS-W4's sweep). Important 1 here is new: it is the same bug class as I3 but in a suite that
round 2's grep did not reach, because the party insert and the subject insert sit in one CTE.

## Questions (left-out work, P-582)
* The keys left for part "keys": case_participant, case_stage, filing, checklist_line, case_document and person_link onto
  answer_subject; review_round_form onto answer_snapshot; sign_step onto form_instance. The PR names these.
* PF-12 (firm walls) row policies on the eight tables, and CS-W4's NOT NULL sweep for answer rows under a party with no firm.

## Journey score (reviewer; no screen in the diff, so an API and database journey on :4436)
Journey: an officer opens a Visitor visa case and changes the date of birth three times (200 each; a save took 218 ms). They set
"none apply" on education history and take it back (200, 200), add a row (201) and remove it (200), and add a child (201). They
generate an IMM 5257 copy. Error and wrong-role steps: a stale save is 409 and changes nothing. A Solo-firm user on the case gets 404.
Data underneath: subjects 6, answers 7, rows 2, groups 2, snapshot 1, copy 1, and **0 with a firm other than the case's**. The date of
birth chain is 3 superseded : 1 current, and the group chain 1 : 1. Script: `/tmp/claude-0/s/022102253667/scratchpad/jf/journey.mts`.

| task | next step | words | feedback | data | recovery | a11y/sizes | speed | visual | trust |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 1 | 1 | 1 | 1 | 1 (409 on stale) | 1 (no screen changed) | 1 | 1 (unchanged) | 1 |

**10/10, pass.** Not tested: a browser walk (no screen changed) and a real screen reader. Important 1 breaks a test suite, not
something a user sees, so it does not lower the score.

**Verdict: Changes.** The approach is right, and the one open Important has a clear, test-only fix. Fix Important 1
(`tests/check_css1_search.ts:240-244`), rerun that suite and add it to the PR body. Approve needs no open Important (risky PR, §5).

Fresh reviewer: Changes 08d229a68f2f3b243530ba70f17d092ed6502c1c
