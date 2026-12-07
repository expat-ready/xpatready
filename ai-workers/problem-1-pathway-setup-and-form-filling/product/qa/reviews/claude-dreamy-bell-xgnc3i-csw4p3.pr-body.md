**What and why.** Item R1.3 (Walls between firms), bug **QA-897** (the case side is not walled at the database): CS-W4 part 3a. Lead 44 (via the founder desk, 7 Dec): "After #5534, your next row is QA-897". The database now refuses one firm's rows to another on five more case tables: `party` and CS-W2 evidence's four (`checklist_line`, `document_review`, `read_value`, `answer_check`), the walls suite's NEXT list after part 2.

* **Migration** `20261207020000_shared__csw4_case_walls_3`: as part 2, a `$nullfirm$` guard first (refuses, naming each table and its count, when a row has no firm; deletes nothing), then FORCE RLS, the `pf12_firm` policy and the `0_pf12_firm_first` gate on the five. No function changes: every trigger function on them already pins its search_path, and each that reads another row refuses when that row reads as none (`case_evidence_subject_match`, `c65_check_guard`, `c65_read_value_guard`, `case_firm_fill`), so another firm's row is refused, never passed. `rollback.sql` beside it.
* **Gate lists:** `check_pf12_walls.ts` FIRM_ID_ELSEWHERE drops the five; `check_csw4_walls.ts` forces 49, NEXT is empty, and the guard line runs for parts 2 and 3a (a fresh seed has no party or evidence row, so part 3a's refusal uses a new party row). Round 2's Nits on #5534 fixed here: the table list is read inside `DO $walls$`, and the guard must count exactly the tables its walls loop forces (N1); the stale comment is rewritten (N2).
* **Not in this part (3b, closes QA-897's repro):** `runtime_case`, `case_client`, `case_party_index`, `pack_work_pin`, `form_instance`, still read with no firm by the four ALLOW files (`search/party-search`, `form-library`, `health`, `where-used`).

**Status (07:1x IST 7 Dec, P-557):** stacked on #5534 (branch `claude/dreamy-bell-xgnc3i-csw4`, head 5b7d9a4ae5). Done: migration, rollback, the two suites' lists. **Next:** (1) run `check_csw4_walls`, `check_pf12_walls`, `check_csw3_firm_scope` and the evidence/party suites (`check_csw2_evidence`, `check_csw2_cases*`, `check_css1_index`, `check_csc1_*`) on an isolated copy; (2) rollback on a copy; (3) open the draft PR once #5534 merges (merge main first); (4) reviewer and breaker (schema). Known: demo status's "People on cases" count reads 0 with no firm set (m1, as part 2's tables).

Duplicate check: searched BACKLOG*.md (CS-W4 rows; PF-12tf waits on part 2), open PRs touching `prisma/migrations` (#5534 is part 2, this builds on it), qa/BUGS.md (QA-897, Open); none.

Done when: `tests/check_csw4_walls.ts` passes both rounds on 49 forced tables, with the part 3a guard line (pass: clean seed; fail: a party row with no firm is refused, named `party: 1`); `tests/check_pf12_walls.ts` passes with the five off the allow file; `check_csw2_evidence.ts` and `check_csw3_firm_scope.ts` stay green. Stop after 3 tries on the same test and ask the tech lead.

https://claude.ai/code/session_0193mKov7yE2Ux49C8iwCSCn

🤖 Generated with [Claude Code](https://claude.com/claude-code)
