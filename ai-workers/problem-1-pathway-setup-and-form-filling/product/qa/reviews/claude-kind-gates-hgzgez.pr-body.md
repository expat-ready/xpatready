Migration (shared): `20261206010000_shared__csw4_case_walls`, policies, gates and trigger-function owners only. Started by the desk for Lead 32 (6 Dec IST), after #5094's challenge.

**R1.3 Walls between firms, CS-W4 part 1: the case side's walls switched on for 23 of the case tables CS-W3 already wraps, and proven.** The other case-side tables stay on the gate's allow file, each with the ALLOW file that still reads it.

## What and why
Lead 32's brief: "FORCE RLS + one policy per case-side firm table that CS-W3 already wraps; tables still on ALLOW stay listed in the gate's allow file with their row; the cross-firm test as a merge-queue gate." This answers #5094's challenge (walls on every case table would break the 25 files still on CS-W3's ALLOW list) by walling only tables that no ALLOW file touches, and that the case journeys prove with the walls on.

**Which tables.** A case-side table with `firm_id` is "wrapped" when every query of it in `api/src` (its Prisma model, or raw SQL naming it) is in a file on CS-W3's PROVEN or SETS_FIRM list, and its only relation reads from ALLOW files are the two named, firm-scoped ones (the CS-X1 export job; sample-validated under sample-case) (`tests/check_csw3_firm_scope.ts`). That gives 25 tables; 23 are walled here: answer_snapshot, answer_subject, assessment_override, assessment_review, case_at_risk, case_milestone, entered_section, fee_receipt_file, filing_form_addition, filing_item, filing_record, filing_review, firm_case_counter, party_profile, readiness_pass, review_check, review_round, review_round_filing, review_round_form, sign_step, signed_scan, submission_group, validated_copy. The platform and front-office code read none of them except `platform/notifications/store.ts` (case_milestone, in the firm's own scope with `firmId`).

**Left on the allow file** (`tests/check_pf12_walls.ts` FIRM_ID_ELSEWHERE), each now naming the ALLOW files that still read it: runtime_case, case_client, case_decision, case_stage, case_party_index, case_note, filing, filing_applicant, assessment, filing_change, person_link, review_finding, filing_person_record, filing_record_correction, case_team_member, pack_work_pin, case_participant, case_task, party, party_relationship, case_document, form_instance and the three client answer tables. case_client_counter stays too (firm_key only, no firm_id). Tables the CS-W3 suite walls in its fixtures (runtime_case, case_stage, case_decision, case_party_index, filing, party, case_client, case_team_member, case_note) are still read by ALLOW files, so they wait.

**Found with the walls on, kept back:** person_link_session and demo_message are touched only by `person-link.ts` (PROVEN), yet with them walled `check_csw3_firm_scope` failed DW2, DW9 and W1 ("Send me a code" 404, the link session 401): the link's code and session paths run with no firm set. Both stay on the allow file with that reason; fixing person-link is outside this row (see Questions).

**The walls** are PF-12's, word for word (`20261116013000_pf12_firm_walls`): ENABLE + FORCE row-level security, one `pf12_firm` policy `firm_id = platform_session_firm()` for reads and writes, the `0_pf12_firm_first` gate as each table's first trigger, and every trigger function on these tables as `xr_wall_reader` (SECURITY DEFINER, search_path pinned, pg_temp last), so the cross-table rules they check still hold. The columns already default to the session's firm (CS-W2), so the gate sees the firm on an insert that does not name it. CS-W1's `case_lookup_read` policy on person_link_session stays. `rollback.sql` puts each function back as it was (owner, security, search_path) and takes the walls off.

**Already on main, not repeated:** the app connects as `xr_app`, which owns no table, and refuses to start as the owner (PF-12, `appRoleProblems`; `check_pf12_walls` proves it), so `start.sh` and the CI workflow need no change. The release gate for a new case table without a policy is PF-12's guard, now biting on the 23: a forced table put back on the list, or a new firm table, fails `check_pf12_walls`.

## Plan (done)
1. The migration and `rollback.sql`.
2. `tests/check_pf12_walls.ts`: the 23 leave FIRM_ID_ELSEWHERE; each remaining case entry names its ALLOW files (the two link tables their reason).
2b. `tests/check_csc1_close.ts`: its SQL fixture wrote filing_record (and submission_group) with the replica role and no firm, a row the app never writes (the fill trigger sets it); with filing_record walled the decision routes could not see it (26 FAILs). The fixture now writes each row with its case's firm.
3. `tests/check_csw4_walls.ts`, the cross-firm suite (no server; every `tests/check_*.ts` runs in pr-suites and the merge queue, so it is a merge-queue gate with no workflow change):
   * the list: the migration's 23 tables are read or written by no ALLOW file; none is still on the allow file; each case table left there (but the two link tables) is still read by an ALLOW file (so it is walled as soon as its last ALLOW file moves). Fail: a planted ALLOW file reading sign_step is named.
   * the walls, in two rounds, each on a fresh scratch database built from every migration: one firm A row and one firm B row on each table, written by the owner; then as `xr_app`: with no firm nothing is read and a row is refused (42501); as A and as B, its own row is read; the other firm's row is never read (by firm or by id), never updated or deleted (0 rows); its own row is never moved to the other firm, and a row naming the other firm is refused (42501); the owner then finds both rows untouched; each table has the forced policy and the first gate. Fail: with sign_step's wall taken off, firm A reads firm B's row.
4. Card fragment `api/src/MODULE.cases.rows/CS-W4.md`.

Done when: `check_csw4_walls` refuses every forced table's read and write for the other firm, twice, each on a fresh copy (its two rounds), and passes on two separate runs; `check_pf12_walls` passes with the 23 off the allow file; the case-side journeys (`check_csw3_firm_scope` and the spike's suite set) pass with the walls on; pr-suites and ci green.

Stop after 3 tries.

Mutation: with `fo_dup_live_party` given back to PUBLIC (planted), the M2 line names it. With `case_firm_fill` given back to PUBLIC (planted in the suite), the breaker M1 line's read goes through. The policy on filing_record opened for reads (`USING (true)`) in the migration, restored after: `check_csw4_walls` 9 passed, 18 failed (no-firm read, own read, other firm's read, update, delete, move, untouched, policy shape, in both rounds). A table taken off the migration's list fails `check_pf12_walls` (a firm table without its forced policy, not on the list) and the suite's count line.

Duplicate check: searched open PRs and branches for "CS-W4", "csw4" and the migration's table names (#5094 is the challenge record, no code; #5139 CS-W3 part 4 money moves files off ALLOW and adds no migration); BACKLOG.md (row CS-W4; CS-W3's part 4 hand-over), history/BACKLOG-done-*.md and qa/BUGS.md; none.

Requirement text: `task-spec.py CS-W4` answers "no Release 1 row CS-W4"; the row text used is BACKLOG.md's CS-W4 row and Lead 32's brief.

## Checks
After the fresh review's fixes (suite only): `check_csw4_walls` run 1 exit 0, 37/37; run 2 exit 0, 37/37. On 09ec912d7a (the last migration change): `check_csw4_walls` run 1 exit 0, 35/35; run 2 exit 0, 35/35 (each run builds two fresh scratch databases from every migration). `check_pf12_walls` exit 0, 110/110. `check_fo9b_merge` 88/88, `check_fo9b_auto_merge` 39/39, `check_fo9b_review` 82/82, `check_fo9b_port` 20/20 (the FO-9b trigger after its EXECUTE revoke), each exit 0.

Earlier commits:
On 5af0d46135 (main merged in, migration re-stamped after main's newest), through `run-suites.sh --only` (each suite on its own fresh isolated copy or scratch databases, started and stopped by the run):
* `check_csw4_walls`: run 1 exit 0, 27/27; run 2 exit 0, 27/27 (each run builds two fresh scratch databases: four fresh copies in all).
* `check_pf12_walls`: exit 0, 110/110. `check_csw3_firm_scope`: exit 0, 96/96. `check_csc1_close`: exit 0, 55/55.
* With the walls on 25 tables (a superset of these 23), on de9651aab8: `check_a24_case_number_api` 23/23, `check_c10_1_configured` 48/48, `check_c65_documents_api` 74/74, `check_c72_imm5257_fill` 57/57, `check_c75_review_runs_api` 44/44, `check_c76_readiness_api` 34/34, `check_c81_signing_api` 48/48, `check_case_feed` 42/42, `check_csv1_inputs` 100/100, `check_d1_reset_to_six` 25/25, each exit 0 (csc1 and csw3 failed there: the fixture fix and the two link tables above).
* `migration-slots.py check origin/main..HEAD`: PASS. `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 at base, 413 now. eslint on the new suite: clean.
* `run-suites.sh --changed` selects every suite (a shared migration); per /next §4 the suites above ran here, pr-suites runs the rest.

Docs read: none (no new library API; PostgreSQL row-level security as PF-12's migration uses it)

Card: `api/src/MODULE.cases.rows/CS-W4.md` (new fragment). `module-cards.py pr` reports `MODULE.cases.md: 41 lines, over 40`, which is the same on main (not this PR).

Explainer: nothing visible changes on the demo; 23 more case tables now refuse any read or write that is not the session's firm, at the database.

On the demo: nothing to try; the case journeys work as before.

Cost: US$0, live AI off.

## Review and break
* Breaker on 5af0d46135 (schema, permissions): no Blocker, 1 Major, 2 Minor; every direct cross-firm read, update, delete, move, insert, ON CONFLICT, MERGE and COPY held, and rollback.sql restored main's catalogue exactly (`claude-kind-gates-hgzgez.break-report.md`).
  * M1 (fixed in 6518ff2af0): the trigger functions moved to `xr_wall_reader` kept PUBLIC's EXECUTE, so as firm A the app could attach `case_firm_fill` to its own temporary table and read firm B's firm (or a walled value in a guard's error) past the walls. The migration now revokes EXECUTE from PUBLIC on each function it moves (a trigger fires without it; only CREATE TRIGGER needs it) and grants it to the migration role; rollback.sql gives PUBLIC its grant back. New suite line, both rounds: the attach is refused (`permission denied for function`) and no forced table's trigger function is runnable by xr_app or xr_staff_bypass; planted fail: with `case_firm_fill` open to PUBLIC again, firm A reads firm B's firm through it. `check_csw4_walls` 30/30, `check_pf12_walls` 110/110 after it.
  * m1 (not a regression, not fixed here): `case_answers_firm_fill`'s comment says another firm's parent is refused "once row-level security is on"; running as the reader, that check never switches on, so on the three client answer tables (still unwalled) firm A could write under firm B's client, as on main. Their own CS-W4 part walls them; the firm gate then refuses it first.
  * m2 (known, outside this row): "never deleted" covers the 23 tables' own deletes. As firm A, a delete of firm B's `runtime_case` (still on the allow file) cascades into B's walled rows. It goes when runtime_case is walled.
* Breaker run 2 on 0c03b7907b: M1 fixed (72 attach attempts refused, every variant held; rollback grants equivalent to main). New M2 (Major, from FO-9b on main, but it reads past these walls): `fo_dup_live_party()` runs as the reader, is runnable by PUBLIC, and builds its query from TG_TABLE_NAME with pg_temp on its path, so a temporary table named `party_profile` made it read firm B's row by id and show a chosen column in its cast error. Fixed in 09ec912d7a: the migration revokes its EXECUTE from PUBLIC (rollback restores it); new suite line in both rounds: no reader-owned function that builds SQL at run time is runnable by xr_app or xr_staff_bypass, with a planted fail. It was the only such function (breaker's count).
* Reviewer round 2 on 0c03b7907b (diff since 5af0d46135): Approve, 0 Important; both round-1 Importants checked by hand, rollback grants compared.
* Breaker run 3 on 09ec912d7a: M2 fixed (every variant refused; FO-9b's guard still fires for the app; rollback equivalent); no Blocker or Major. New m3 (Minor, test gap): the M2 line's pattern; addressed by the fresh reviewer's Nit 2 below.
* Fresh reviewer (whole head, REVIEW.md §6) on 09ec912d7a: Changes, 1 Important, 1 Nit. Snapshot of every function and table: before vs after rollback identical; before vs after exactly the 23 tables and 37 functions.
  * Important 1 (fixed in the next commit): the suite checked only that no ALLOW file reads a forced table, not that every case-side reader is PROVEN or SETS_FIRM; `case-deadlines/milestones.ts` (reads case_milestone) is on no CS-W3 list (CS-W3's census has no pattern for 7 of the 23 models). The suite now requires every case-side file in api/src (not platform/ or front-office/) that queries a forced table, by model or raw SQL, to be on PROVEN or SETS_FIRM, or a named helper (`HELPERS`) whose every importer is; `case-deadlines/milestones` is named, imported only by case-stages, case-deadlines/reminders, features/case-at-risk and features/case-milestones (all on those lists). Planted fail: an unlisted file reading `caseMilestone` is named.
  * Nit 2 (fixed): the dynamic-SQL line now matches any `EXECUTE` in a reader-owned function's body (less `execute function|procedure`), so `EXECUTE q` is caught too.
  * `check_csw4_walls` after both: 37/37, twice (two fresh databases each).
* Fresh reviewer, re-check of `09ec912d7a..d21663ace7`: **Approve d21663ace7**, 0 Important, 0 Nit. Its note for the register: relation reads (`include`/`select`) of walled tables from case-side files on no list are not checked (every hit today checked by hand: name clashes only).
* CI red on 6c786ad0b9 (pr-suites part 9) fixed in ea1502b575: the reader holds CREATE on public only while it takes its functions (RDS-shaped role, `check_pf8b_f5_pg18_grants` 14/14); `check_csc1s_view`'s replica fixture writes its walled rows with its case's firm (26/0). Diff-only re-review: **Approve ea1502b575**, 0 Important, 0 Nit.
* Breaker Minors left open, with reasons: m1 (`case_answers_firm_fill`'s "another firm's parent refused" never switches on as the reader; the client answer tables are unwalled, as on main), m2 (a delete of firm B's runtime_case, still unwalled, cascades into B's walled rows), m3 (pattern; fixed by Nit 2).
* Staged gate lines for the Lead: `claude-kind-gates-hgzgez.pr-comments.md`.
* Reviewer round 1 on 5af0d46135: Changes, 2 Important, 1 Nit, 1 Pre-existing (`claude-kind-gates-hgzgez.review.md`).
  * Important 1 = breaker M1, fixed in 6518ff2af0 (above).
  * Important 2 (fixed in the next commit): the list check matched only `.model.` calls and raw SQL, so it missed relation reads. Two ALLOW files read forced tables by `include`: `case-export/exporter` (case_milestone, filing_record, answer_subject; CS-X1's job runs in the asking firm's scope, `check_csx1_export`) and `sample-validated` (answer_snapshot, answer_subject; called only from sample-case's withFirm). The suite now finds every relation field typed as a forced model in ALLOW files and requires the hits to be exactly the named list `RELATION_READERS` (with two non-Prisma name clashes in form-library and studio); planted fail: an ALLOW file including filing's `signSteps` is named. The migration header and this body now say so. `check_csw4_walls` 32/32.
  * Nit ("the 25" in the body): fixed.
  * Pre-existing: PF-12's own ~100 reader-owned trigger functions on main are also runnable by PUBLIC (no table-name argument, so no read channel found); a later row.
  * Reviewer's question for the tech lead: four triggers on unwalled tables still run as the caller and read newly walled tables (`runtime_answer_party`, `case_decision_check_insert`, `case_party_index_on_answer`, `case_party_index_on_participant`); they work with a firm set and no firm-less writer was found. Recommended: make them reader-owned with EXECUTE revoked in the next CS-W4 part.

## Questions
Question for the tech lead: `person-link.ts` is on CS-W3's PROVEN list, but its "Send me a code" and link-session paths fail once person_link_session and demo_message are walled (evidence above). My recommendation: a small CS-W3 fix-up row for person-link (set the link's case firm on those paths, with DW2/DW9 run walled), then a CS-W4 follow-up walls the two tables. Should I take it next?

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQqJ9PB7UVXaZCBt6R
