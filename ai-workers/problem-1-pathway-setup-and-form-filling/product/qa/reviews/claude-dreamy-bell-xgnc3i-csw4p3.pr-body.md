**What and why.** Item R1.3 (Walls between firms), bug **QA-897** (the case side is not walled at the database): CS-W4 part 3a. Lead 44 (via the founder desk, 7 Dec): "After #5534, your next row is QA-897". The database now refuses one firm's rows to another on CS-W2 evidence's four tables (`checklist_line`, `document_review`, `read_value`, `answer_check`), from the walls suite's NEXT list after part 2.

* **Migration** `20261207181100_shared__csw4_case_walls_3` (was 20261207110000; re-dated after #5690 and #5721 merged, see below):
  * As in part 2, a `$nullfirm$` guard runs first. It refuses the migration, naming each table and its count, when a row has no firm, and it deletes nothing.
  * Then FORCE RLS, the `pf12_firm` policy and the `0_pf12_firm_first` gate on the four.
  * Each table already has `CHECK (firm_id IS NOT NULL)` from CS-W2 evidence, so the guard is a second line of defence.
  * No function changes. Every trigger function on these tables already pins its search_path. Each one that reads another row refuses when that row reads as none (`case_evidence_subject_match`, `c65_check_guard`, `c65_read_value_guard`, `case_firm_fill`), so another firm's row is refused, never passed.
  * `rollback.sql` is beside it.
* **Gate lists:**
  * PF-12's gate named those four functions once their tables were forced. They join FIRM_FILL_INVOKER with the reason "not found: refused", as part 2 did for `case_evidence_firm_match`.
  * `check_csw4_walls.ts` now counts 48 forced tables, and NEXT is `["party"]`.
  * The guard line runs for parts 2 and 3a. Part 3a's refusal uses a checklist_line row, with its check and triggers dropped inside a rolled-back transaction.
* **#5534's Nits, fixed here:**
  * Round 2: the table list is read inside `DO $walls$`, and the guard must count exactly the tables its walls loop forces (N1); the stale comment is rewritten (N2).
  * Round 4: `check_csw1_part2` proves `case_firm_fixed` on a stage alone (replica mode skips the walls' gate).
* **`party` is not walled here (question 1).** Five `check_csw2_*` suites build a scratch database at an older migration and then apply every later one. Part 3a's guard refused there with `party: 1` (`party: 2` in cases_3b). CS-W2 cases 3b's backfill deliberately leaves a person on two firms' cases with no firm. Walled, that person would vanish from every firm, and BACKLOG row **CS-W3-r1** ("find every party … with no firm that a case links to and repair it") is still open.
* **Not in this part (3b, closes QA-897's repro):** `runtime_case`, `case_client`, `case_party_index`, `pack_work_pin` and `form_instance`. The four ALLOW files (`search/party-search`, `form-library`, `health`, `where-used`) still read them with no firm set.

**Status (P-557):** stacked on #5534 (branch `claude/dreamy-bell-xgnc3i-csw4`, merged in at 8d90b06184, re-dated). Opened as #5606 by the qa PR opener; its title on GitHub still names `party` and "work in progress", but this file is current.

**Checks (local, `run-suites --only`, each on its own fresh copy):**
* On the four-table head:
  * `check_csw4_walls` **41/41**
  * `check_pf12_walls` **111/111**
  * `check_csw1_part2` **17/17**: each case now has its own person, because a shared one keeps no firm (see question 1).
  * `check_csw2_cases` 21/21, `check_csw2_cases_3b` 27/27, `check_csw2_evidence` 32/32, `check_csw2_review` 27/27, `check_csw2_submission` 24/24.
* On the earlier five-table head, a superset of these walls:
  * `check_csw3_firm_scope` 162/162, `check_css1_index` 55/55, `check_csc1_close` 55/55, `check_csc1_count` 40/40, `check_csc1s_view` 26/26, `check_csr1_reports` 43/43, `check_csk1_client` 65/65, `check_cst1_queue` 17/17, `check_pf19r_case_links` 21/21, `check_prisma_schema` 8/8.
* Mutation: with part 3a's guard at `n > 1`, its line fails (`check_csw4_walls` exit 1); restored.
* Rollback on a fresh copy: forced tables 209 → 205, no policy left on the four, and the migration row is removed.

**Next:** (1) once #5534 merges, merge main and re-run the above (Nit N2); (2) breaker (schema), if the Lead asks for one.

Duplicate check: searched BACKLOG*.md (the CS-W4 rows; CS-W3-r1 is open; PF-12tf waits on part 2), open PRs touching `prisma/migrations` (#5534 is part 2, and this builds on it), and qa/BUGS.md (QA-897, Open); none.

Done when:
* `tests/check_csw4_walls.ts` passes both rounds on 48 forced tables, including the part 3a guard line. Pass: a clean seed. Fail: a checklist_line row with no firm is refused, named `checklist_line: 1`.
* `tests/check_pf12_walls.ts` passes with the four off the allow file and their guards on the invoker list.
* `check_csw2_evidence.ts` and `check_csw3_firm_scope.ts` stay green.

Stop after 3 tries on the same test and ask the tech lead.

**Review (Lead 45 on #5606): Opus reviewer, diff-only 246a1de817..71abe4081d (part 3a's own six files; #5534 below it is approved at 246a1de817): Approve, 0 Important, 3 Nit.**
* Every trigger on the four tables fails closed behind the walls. `runtime_stage_row_current` reads `case_stage` as the wall reader (since part 1) and is safe, because the stage's case must be the row's case.
* Every reader and writer of the four is on CS-W3's PROVEN list. No ALLOW file, tool or web path touches them.
* The rollback reverses the migration exactly. The guard test catches each mutation the reviewer checked (guard removed, `n > 1`, list mismatch, wrong count).
* Leaving `party` out is sound and recorded; Lead 45 agreed on #5534.
* The reviewer's own runs on this head: `check_csw2_evidence` 32/32, `check_csw4_walls` 41/41, `check_pf12_walls` 111/111.
* Nits, left for a follow-up so the approved code does not change:
  * **N1:** a stale comment at `check_csw1_part2.ts:135` ("part 3a's guard refuses to wall party").
  * **N2:** `check_csw3_firm_scope` and `check_csw2_cases*` ran on the earlier five-table head. They are re-run after main is merged (Next, above).
  * **N3:** the migration comment at lines 6-9 should also name `runtime_stage_row_current` and why it is safe.

**Re-dated (Lead 45 on #5534 and #5606):** #5534 was re-dated to `20261207100000_shared__csw4_case_walls_2`, after main's `20261207020000_library-score-grids__qa906_fact_types`, which shared this part's old timestamp. Its new head is merged in; the one conflict was the walls suite's WALLS line, resolved with both new stamps. This part's folder is renamed `20261207020000_…` → `20261207110000_shared__csw4_case_walls_3`, with references updated (rollback.sql, `check_csw4_walls`, `check_pf12_walls`, this file). The SQL is unchanged apart from two header comment lines naming the re-date. On the re-dated tree:
* `check_csw4_walls` 41/41, `check_pf12_walls` 111/111.
* `check_csw1_part2` 17/17, `check_csw2_cases` 21/21, `check_csw2_cases_3b` 27/27, `check_csw2_evidence` 32/32, `check_csw2_review` 27/27, `check_csw2_submission` 24/24.
* `check_csw3_firm_scope` 162/162, `check_prisma_schema` 8/8.

That covers Nit N2: csw3 and csw2_cases* now ran on the four-table head.

**Review round 2 (Lead 45: the re-date): fresh Opus reviewer, diff-only 71abe4081d..6e3e36aef2: Approve, no findings.**
* The reviewer normalised the stamps and compared the two diffs. Part 3a's own diff against #5534 equals the approved one, apart from the stamps, two migration header comment lines and record files.
* The merge resolution keeps all of part 2's changes.
* No old stamp is left in tracked code. 20261207110000 sorted after main's newest and after part 2 then; re-dated again to 20261207181100 on 7 Dec (below).
* The reviewer's own runs: `check_csw4_walls` 41/41, `check_pf12_walls` 111/111.

**Re-merged #5534 after Lead 46's CI fix (its head 230302d955, approved at 8028335321):** that fix changes only `tests/check_csw2_answers.ts`. Its scratch database now stops before part 2 and proves part 2's guard refuses its answer with no firm. The merge into this branch was clean, and the diff against #5534 is still part 3a's own seven files. On the merged tree: `check_csw2_answers` 27/27, `check_csw4_walls` 41/41, `check_pf12_walls` 111/111. The part 3a code is unchanged, so round 2's Approve on 6e3e36aef2 covers it; only #5534's file came in.

**Staged for the Lead:** `Reviewer: Approve 6e3e36aef2f90f4b67b16c6c276673b83b6d15cd`. It replaces the round-1 line on 71abe4081d. The commit that adds this section changes only record files.

**Questions for the tech lead**
1. **`party` waits on CS-W3-r1.** Recommendation: wall `party` in the same PR as CS-W3-r1's repair, or right after it, with this guard. Until then, a person who sits on two firms' cases keeps no firm, and walling would hide them from both firms.

Not the item's last PR: QA-897 also needs part 3b and `party`, so no Completes line.

**Batch run 47856209445 (7 Dec, with #5690): shard 10 failed, cause in this part.** `check_c64_storage_api` "a configuration person cannot request (403)" read 404: the configuration person has no firm, so behind this part's wall on `checklist_line` the line reads as absent before the role check. Fixed in the test with the reason (Lead 50's rule for #5534's C7.8-12: a person outside the case's firm), and it now also checks the line stays `not_requested`. Re-run: 48/48. No product change.

**#5721 (part 3c) merged (18:02 UTC, 7 Dec); this part merges second, so it adds part 3c's table (Lead 50, Q2).** Main merged in at 7c3c8398a1. Conflicts in two test files, resolved as tested before on the combined tree: `check_csw4_walls` lists the four walls migrations (49 tables); its no-firm guard loop covers parts 2, 3a and 3c (form_instance's firm_id_present CHECK dropped and a new id and snapshot_id in the rolled-back copy, so part 3c's guard is shown to fire); `check_pf12_walls`: form_instance off FIRM_ID_ELSEWHERE. Then 73f6e690e1 re-dates this migration to `20261207181100_shared__csw4_case_walls_3`: ci.yml's migration-slots check refused 20261207110000 against main's newest, 20261207141800 (#5690). Part 3a now runs after part 3c and depends on nothing it changes; the header names form_instance as walled by part 3c. This also frees the stamp #5791 (FO-11) shared. `migration-slots.py check` and `check --batch`: PASS; `migration-check.py`: 0 reported.
* Suites on 73f6e690e1 (each on its own fresh copy, `run-suites.sh --only`): `check_csw4_walls` 53/53, `check_pf12_walls` 111/111 (reviewer's run), `check_csw3_firm_scope` 162/162, `check_c64_storage_api` 48/48, `check_csw2_answers` 27/27, `check_m1_health` 22/22, `check_csw1_part2` 17/17 (exit 0).
* **Fresh reviewer, diff-only (adcaf8858c..73f6e690e1): Approve, 0 Important, 1 Nit (this record named the old stamp: fixed here), 1 Pre-existing** (part 3c's merged migration comment still says part 3a was stamped before it; left alone, as a merged migration's checksum must not change).

https://claude.ai/code/session_0193mKov7yE2Ux49C8iwCSCn

🤖 Generated with [Claude Code](https://claude.com/claude-code)

**#5534 merged (17:41 IST, 7 Dec); main merged in at 076698333f (no conflict).** Part 3a's code is unchanged since its approved 6e3e36aef2: the merge brings only main. Main's newest migration is 20261207060000, so part 2 (20261207100000) and part 3a (20261207110000) still apply last, in order. On the merged tree (`run-suites --only`, each on its own fresh copy): `check_csw4_walls` **44/44**, `check_pf12_walls` **111/111**, `check_csw1_part2` **17/17**, `check_csw2_cases` 21/21, `check_csw2_cases_3b` 27/27, `check_csw2_evidence` 32/32, `check_csw2_review` 27/27, `check_csw2_submission` 24/24, `check_csw2_answers` 27/27, `check_csw3_firm_scope` 162/162.

**Merge order with part 3c (Lead 50):** whichever of this PR and part 3c (`claude/dreamy-bell-xgnc3i-fillprobe`, 20261207120000) merges second adds the other's tables to `check_csw4_walls` (WALLS, FORCED, the PART2 slice) and FIRM_ID_ELSEWHERE.
