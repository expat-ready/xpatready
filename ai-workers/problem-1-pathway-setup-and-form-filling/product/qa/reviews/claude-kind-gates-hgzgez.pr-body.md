Migration (shared): `20261206010000_shared__csw4_case_walls`, policies, gates and trigger-function owners only. Started by the desk for Lead 32 (6 Dec IST), after #5094's challenge.

**R1.3 Walls between firms, CS-W4 part 1: the case side's walls switched on for 23 of the case tables CS-W3 already wraps, and proven.** The other case-side tables stay on the gate's allow file, each with the ALLOW file that still reads it.

## What and why
Lead 32's brief: "FORCE RLS + one policy per case-side firm table that CS-W3 already wraps; tables still on ALLOW stay listed in the gate's allow file with their row; the cross-firm test as a merge-queue gate." This answers #5094's challenge (walls on every case table would break the 25 files still on CS-W3's ALLOW list) by walling only tables that no ALLOW file touches, and that the case journeys prove with the walls on.

**Which tables.** A case-side table with `firm_id` is "wrapped" when every query of it in `api/src` (its Prisma model, or raw SQL naming it) is in a file on CS-W3's PROVEN or SETS_FIRM list (`tests/check_csw3_firm_scope.ts`). That gives 25 tables; 23 are walled here: answer_snapshot, answer_subject, assessment_override, assessment_review, case_at_risk, case_milestone, entered_section, fee_receipt_file, filing_form_addition, filing_item, filing_record, filing_review, firm_case_counter, party_profile, readiness_pass, review_check, review_round, review_round_filing, review_round_form, sign_step, signed_scan, submission_group, validated_copy. The platform and front-office code read none of them except `platform/notifications/store.ts` (case_milestone, in the firm's own scope with `firmId`).

**Left on the allow file** (`tests/check_pf12_walls.ts` FIRM_ID_ELSEWHERE), each now naming the ALLOW files that still read it: runtime_case, case_client, case_decision, case_stage, case_party_index, case_note, filing, filing_applicant, assessment, filing_change, person_link, review_finding, filing_person_record, filing_record_correction, case_team_member, pack_work_pin, case_participant, case_task, party, party_relationship, case_document, form_instance and the three client answer tables. case_client_counter stays too (firm_key only, no firm_id). Tables the CS-W3 suite walls in its fixtures (runtime_case, case_stage, case_decision, case_party_index, filing, party, case_client, case_team_member, case_note) are still read by ALLOW files, so they wait.

**Found with the walls on, kept back:** person_link_session and demo_message are touched only by `person-link.ts` (PROVEN), yet with them walled `check_csw3_firm_scope` failed DW2, DW9 and W1 ("Send me a code" 404, the link session 401): the link's code and session paths run with no firm set. Both stay on the allow file with that reason; fixing person-link is outside this row (see Questions).

**The walls** are PF-12's, word for word (`20261116013000_pf12_firm_walls`): ENABLE + FORCE row-level security, one `pf12_firm` policy `firm_id = platform_session_firm()` for reads and writes, the `0_pf12_firm_first` gate as each table's first trigger, and every trigger function on these tables as `xr_wall_reader` (SECURITY DEFINER, search_path pinned, pg_temp last), so the cross-table rules they check still hold. The columns already default to the session's firm (CS-W2), so the gate sees the firm on an insert that does not name it. CS-W1's `case_lookup_read` policy on person_link_session stays. `rollback.sql` puts each function back as it was (owner, security, search_path) and takes the walls off.

**Already on main, not repeated:** the app connects as `xr_app`, which owns no table, and refuses to start as the owner (PF-12, `appRoleProblems`; `check_pf12_walls` proves it), so `start.sh` and the CI workflow need no change. The release gate for a new case table without a policy is PF-12's guard, now biting on the 25: a forced table put back on the list, or a new firm table, fails `check_pf12_walls`.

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

Mutation: the policy on filing_record opened for reads (`USING (true)`) in the migration, restored after: `check_csw4_walls` 9 passed, 18 failed (no-firm read, own read, other firm's read, update, delete, move, untouched, policy shape, in both rounds). A table taken off the migration's list fails `check_pf12_walls` (a firm table without its forced policy, not on the list) and the suite's count line.

Duplicate check: searched open PRs and branches for "CS-W4", "csw4" and the migration's table names (#5094 is the challenge record, no code; #5139 CS-W3 part 4 money moves files off ALLOW and adds no migration); BACKLOG.md (row CS-W4; CS-W3's part 4 hand-over), history/BACKLOG-done-*.md and qa/BUGS.md; none.

Requirement text: `task-spec.py CS-W4` answers "no Release 1 row CS-W4"; the row text used is BACKLOG.md's CS-W4 row and Lead 32's brief.

## Checks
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

## Questions
Question for the tech lead: `person-link.ts` is on CS-W3's PROVEN list, but its "Send me a code" and link-session paths fail once person_link_session and demo_message are walled (evidence above). My recommendation: a small CS-W3 fix-up row for person-link (set the link's case firm on those paths, with DW2/DW9 run walled), then a CS-W4 follow-up walls the two tables. Should I take it next?

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQqJ9PB7UVXaZCBt6R
