**What and why.** Item R1.3 (Walls between firms), BACKLOG row **CS-W4-pl**: CS-W4 part 2. Lead 43 (via Founder desk 2, 7 Dec, full answer on #5094): "go ahead with CS-W4 part 2 on the 19 NEXT tables; the 4 ALLOW entries are a later part. person-link no-firm fix in the same PR. #5488's migration goes first: give yours a later stamp." The database now refuses one firm's rows to another on 21 more case tables, as part 1 (#5286) does for 23.

* **Migration `20261207100000_shared__csw4_case_walls_2`** (stamped after #5488's `20261206173000`): forced row-level security, the `pf12_firm` policy and the first gate on the 19 NEXT tables, plus `person_link_session` and `demo_message`. Tables: person_link, person_link_session, demo_message, review_finding, case_team_member, case_decision, case_stage, case_note, filing, filing_applicant, assessment, filing_change, filing_person_record, filing_record_correction, case_participant, case_task, party_relationship, case_document, client_canonical_answer, client_fact_record, client_group_answer. It changes policies, gates and trigger-function owners only: no table, column, key or default changes, and no new role.
* **Trigger functions:** the 15 older ones on these tables run as the wall reader, as in part 1. CS-W2's two **match checks** (`case_links_firm_match`, `case_review_firm_match`) also move to the reader. They check another row (the link a link is superseded by, the filing a finding names) behind single-column keys. Run as the caller behind the walls, another firm's row read as none, so the check passed. New fail test in `check_csw4_walls`. The seven CS-W2/CS-S1 writer functions (keep, follow, party index) stay as the caller and join PF-12's named allow-list beside their family.
* **person-link (the no-firm fix):** "Send me a code" and the link session already read in the link's firm. The **demo inbox** (`GET /api/demo/inbox`) reads every firm's demo emails for one address, so it now reads `demo_message` as its own bypass use, **`case.demo.inbox`** (`api/src/person-link.bypass.ts`, demo workspace only, a `platform.bypass` line per firm it lists). **Permissions change for the Lead.**
* **`tools/record-validated-samples.ts`** runs in the case's firm (`withFirm`), as the row asks.
* **`rollback.sql`** next to the migration, proved on a copy: walls 205 → 184, and each function's owner, security and search path match a copy at main's migrations.
* **Not in this PR:** the 6 tables the 4 ALLOW files read (runtime_case, case_client, case_party_index, pack_work_pin, form_instance; and `party`, see question 1), case_client_counter (no firm_id), the trail and the bus.

**Plan:** (1) the migration and the gate lists; (2) person-link's inbox and the samples tool; (3) the walls, CS-W3, PF-12 and link suites; (4) rollback on a copy; (5) merge main after #5488; (6) reviewer and breaker (schema, permissions).

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (row CS-W4-pl only; PF-12tf waits on this part), open PRs touching `prisma/migrations` (#5488, CS-W2 evidence, stamped earlier; no overlap of tables), main's `tests/check_csw4_walls.ts` NEXT list, qa/BUGS.md (QA-897, the walls' database line); none.

Done when: `tests/check_csw3_firm_scope.ts` DW2, DW9 and W1 stay green with the three person-link tables walled (fail: "Send me a code" 404 or the link session 401), plus its new demo-inbox pass and fail lines; `tests/check_csw4_walls.ts` passes both rounds on 44 forced tables, including the new cross-firm match fail line; `tests/check_pf12_walls.ts` passes with the trimmed allow file; and #5094's asks hold: a fail test for "Send me a code" and the link session (DW9, DW2). Stop after 3 tries on the same test and ask the tech lead.

**Checks (local, this branch before the merge of main):**
* `check_csw3_firm_scope.ts` on a fresh copy: **162/162** (run 1: 147/160, "Send me a code" 404 and session 401 from the inbox; fixed by the bypass use).
* `run-suites --only`: `check_csw4_walls` **39/39** (40/40 with the guard line), `check_pf12_walls` **111/111**, `check_pf19r_case_links` **21/21**, `check_csw2_links` 24/24, `check_demo_link` 10/10, `check_bypass_uses` 52/52, `check_pf12b_bypass_audit` 70/70.
* `check_pf19r_case_links` DW10 B3 (a case the owner moved to another firm) now gets the walls' earlier 409 (its own stage reads as none in the crossed firm) instead of FIRM_CANNOT_SEND; still nothing sent as the other firm. The expectation names both. On main it passes 21/21 as before.
* typecheck: no new errors (15 known). `module-cards.py pr`: only `MODULE.cases.md: 41 lines` (pre-existing).

Card unchanged: api/src/MODULE.cases.md — the person-link entry points are unchanged; the new bypass use is declared in its own file, as every use is.
Mutation: by hand, run here. With the migration's `$match$` block removed, the new match line fails in both rounds (37 passed, 2 failed: the cross-firm supersede was accepted). Restored.
Explainer: N/A (no screen).
Docs read: none (no new library API; PostgreSQL row-level security as part 1 uses it).
On the demo: nothing visible changes. Case pages, links, "Send me a code" and the demo inbox work as before.
Cost: US$0 (no model call, live AI off).

**Review round 1 (reviewer Changes, breaker Fail): answered.** Suites that assumed unwalled tables (reviewer I1, breaker M1–M5) now set the row's firm or run in it: check_css1_index, check_csw2_cases(_3b), check_csw2_submission, check_csw2_review, check_csw2_evidence, check_csc1_close/_count, check_csc1s_view, check_csr1_reports, check_csk1_client, check_cst1_queue, check_pf19r_case_links. The two match functions (`case_links_firm_match`, `case_review_firm_match`) run as the reader, so a cross-firm match is refused, not passed on a missing row (new fail line). `rollback.sql` proved on a copy (walls 205 → 184, migration row removed). Main merged after #5488 (its evidence tables added to the pf12 lists; its two evidence functions fail closed).

**Lead 44's ask on #5534 (f2e4a356df): refuse rows with no firm before walling.** At the top of `migration.sql`, before any wall, `DO $nullfirm$` counts `firm_id IS NULL` in each of the 21 tables and raises `csw4_case_walls_2: rows with no firm (firm_id IS NULL) would vanish behind the walls; give each its firm first: <table>: <n>, …` (ERRCODE 23502). It deletes nothing and guesses no firm.
* CI scoring data (finished-story copy) and a scratch copy of main's seed: 0 rows each; the guard passes.
* `check_csw4_walls.ts` **40/40**: the new line runs the block exactly as in the file, clean (passes), then per table with one copied row given no firm (refused, naming the table and `: 1`; rolled back). Mutation: `n > 0` → `n > 1` gives 39/1; restored.
* `check_csw3_firm_scope` 162/162, `check_pf12_walls` 111/111, `check_prisma_schema` 8/8.

**Review round 2, fresh reviewer, diff-only a848c66ec9..f2e4a356df: Approve, 0 Important.** It ran the whole migration on a scratch database with 2 no-firm rows in `demo_message` and 1 in `person_link_session`: stopped at line 32 naming both, no wall on. Nits for a follow-up (left so the approved code does not change): N1 `check_csw4_walls.ts:37` reads the table list from the guard's `ARRAY[` (equal to the walls' list today; parse the walls' list and assert they match); N2 stale comment at lines 243-245.

**Module test groups (`run-suites --changed origin/main..HEAD --modules`, groups 2–8 of 8, on a848c66ec9):** all pass except two. `check_tk4_task_hosts` TK7 (a `localtime` zone gets 22023, not 23514) fails on main 18c6d5b32e too: Pre-existing, not this change. `check_csw1_part2` DW6 was this change: with `case_stage` walled, the stage moves ran with no firm, found no row and changed nothing. They now run in the stage's firm (sample-firm); the firm_id move is refused by the walls' firm-first gate before `case_firm_fixed`, and either refusal is accepted. 16/16 (main 16/16). (Group 1 ran earlier with the round-1 fixes; r1c's one timing failure under load is in round 1's notes.)

**Re-dated (Lead 45 on #5534, 04:35 IST):** main gained `20261207020000_library-score-grids__qa906_fact_types`, newer than this PR's migration. Main is merged in (clean), and the folder is renamed `20261207010000_…` → `20261207100000_shared__csw4_case_walls_2`, with its references updated (rollback.sql, `check_csw4_walls`, `check_pf12_walls`, `check_csw2_review`, this file). Nothing in the SQL changed except a header line naming the re-date. On the re-dated head: `check_csw4_walls` 40/40, `check_pf12_walls` 111/111, `check_csw2_review` 27/27, `check_prisma_schema` 8/8, `check_csw1_part2` 16/16, `check_csw2_evidence` 32/32, `check_csw2_cases_3b` 27/27.

**Review round 5 (Lead 45 on #5534): fresh Opus reviewer, diff-only 246a1de817..8d90b06184: Approve, no findings.**
* The merge 4e370663a1 is clean: `git diff-tree --cc` is empty, and all 25 of the PR's files are identical to 246a1de817 at the merge.
* The re-date is complete. No `20261207010000` is left in the code; it remains only in older records, as they were. 20261207100000 sorts after main's newest, and no other folder uses that timestamp.
* The reviewer's own runs: `check_csw4_walls` 40/40, `check_pf12_walls` 111/111.

**Staged for the Lead (round 5, superseded by round 6):** `Reviewer: Approve 8d90b0618402560c3373a200a9e9e1c00c481fc0`.

**Lead 46 on #5534: CI red on 2c5cb2bd92, `check_csw2_answers` (shard 11). The fix is in the check, not the migration.**
* **Why the check:** the suite's scratch database deliberately keeps an answer under a party with no firm. DW4.1 expects `client_canonical_answer` "4/2/1": the CS-W2 answers backfill leaves that answer empty. But its `rest()` applied every later migration, so part 2's guard refused, naming `client_canonical_answer: 1`. That guard is Lead 44's rule: refuse, never delete or guess a firm. Removing the row would erase what DW4.1 proves.
* **The change:** `rest()` now stops before part 2 (the migrations from CS-W2 answers to main's newest still apply). A new last line applies part 2 to that backfilled state and requires the refusal naming `client_canonical_answer: 1`, with no wall on. **27/27** (8028335321).
* **Other suites that rebuild a database through every migration, on 8028335321:** `check_as1g_score_grids` 67/67, `check_aud1a_insert_only` 42/42, `check_aud1c_chain` 43/43, `check_cs106c_case_scores` 46/46, `check_csk1_client` 65/65, `check_csnt1_notes` 59/59, `check_csnt1_timeline` 36/36, `check_csw1_firm_id` 47/47, `check_csw2_filings` 24/24, `check_csw2_links` 24/24, `check_fo9a_duplicates` 53/53, `check_fo9b_merge` 88/88, `check_fo9b_review` 82/82, `check_pf21d_erasure` 41/41.
* **The walls and the gate:** `check_csw4_walls` 40/40, `check_pf12_walls` 111/111. Earlier on this head's code: `check_csw1_part2` 16/16, `check_csw2_cases_3b` 27/27, `check_csw2_evidence` 32/32, `check_csw2_review` 27/27.

**Review round 6: fresh Opus reviewer, diff-only 2c5cb2bd92..8028335321 (`tests/check_csw2_answers.ts` only; the migration is unchanged since 8d90b06184): Approve, 0 Important, 1 Nit.**
* It agrees the check was the right thing to change. No coverage is lost: 23 migrations still apply, and only part 2 is skipped.
* The new line would fail with the guard removed, with `n > 1` or with a wrong count. Its own run: 27/27.
* **Nit:** `rest()` filters `x < WALLS_2`, so a migration stamped after part 2 would also be skipped there. That is harmless today, because part 2 is the newest. Left for a follow-up.

**Staged for the Lead:** `Reviewer: Approve 8028335321fcb3d9bcccaaa85e485e2b167326f4`. The commit that adds this section changes only record files.

**Questions for the tech lead**
1. **`party` stays off the walls here.** With the gate's matcher tightened to SQL positions (six files matched "filing" or "party" as a word, for example in advisory-lock names and prose), no ALLOW file reads `party`. It is on the walls suite's NEXT list. Recommendation: wall it in part 3 with the ALLOW tables, so this PR stays at the 21 you named.
2. **`case.demo.inbox` is a new bypass use** (reads all firms' demo emails for one address, demo workspace only, per-firm audit). Please confirm. Pre-existing, found by #5518's breaker: the cloud deploy sets no `STUDIO_WORKSPACE_KEY`, so test and production run as the demo workspace and this route is open there today (asked on #5518).

Not the item's last PR: R1.3 also needs CS-W4 part 3 (the ALLOW tables), so no Completes line.

https://claude.ai/code/session_0193mKov7yE2Ux49C8iwCSCn

🤖 Generated with [Claude Code](https://claude.com/claude-code)

**Batch run 47777288985 (dequeued; Lead 50, 7 Dec), fixed in 3195aa0e27, tests only:**
* C7.8-12 on the checkpoint ([403,404,404]): the configuration person works in no firm, so the walled filing reads as none (404, as another firm) before the role check. The test expects 404 with that reason. C7.8.test.ts on the checkpoint **20/20**.
* Shard 20 `check_csc1s_decision_browser.cjs` (TimeoutError): the test's "other tab" filing had no firm, so the wall hid it. It now copies its case's firm. **52/52**; `check_csw1_part2` **16/16**.
* Fresh Opus reviewer, round 7, diff-only 230302d955..3195aa0e27: Approve, 0 Important, 0 Nit.

**Staged for the Lead:** `Reviewer: Approve 3195aa0e27e3e8c29627940c4b349ef7902a4d08` and the "Batch failures covered:" line, both in `pr-comments.md`. The commit that adds this section changes only record files.
