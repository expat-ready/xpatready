# Fresh review: CS-W2 part 7 `evidence` (R1.3 Walls between firms), PR #5488

Fresh reviewer (REVIEW.md §6), 6 Dec 2026, whole head `40ce5090383cd527795cfb69ec8e344ac74c7c46` against origin/main `02534afd6d`.
This is a risky PR (schema and migration, personal data across firms). Paths are under `prototype/studio/` unless named otherwise.
I formed my view before reading review-r1.md and break-report-r1.md. The later commit `71b6abb9fe` adds only break-report-r2.md, so no code changed after this head.
No screen changed, so the D1–D20 and BIC-01–BIC-20 checks of the screen skill do not apply. I did not run graph.mjs because no page or route changed.

**Summary: 0 Important, 3 Nit, 1 Pre-existing.**

## Findings
**N1 (Nit; bug class: test depends on database state).** `tests/check_csd1_files_port.ts:170` and `:180` set aside
`case_cases_firm_fixed` and `case_evidence_firm_fill`, but not `case_evidence_zfirm_match`. `update case_document set firm_id = null`
fires that trigger (it is `UPDATE OF checklist_line_id, firm_id`). Any document on a checklist line then stops CS-D1's backfill re-run.
Results on my copy :4456: 24/24 on a fresh copy, but 22/24 after check_c64_storage_api ran on the same copy (11 of 24 documents
on a line), and 22/24 after check_csw2_evidence. Both failures read "case_evidence_firm_match: … checklist line must be of its firm".
CI is not hit, because run-suites.sh gives each suite its own fresh copy (`product/tools/run-suites.sh:413-417`).
A rerun on a used copy is hit. **Fix:** add `disable trigger case_evidence_zfirm_match` to both lines (or `disable trigger user`
on case_document inside those rolled-back transactions).

**N2 (Nit; bug class: claim does not match the real role; review r1 N3 and break m1, still open).** These lines describe the
owner's view: `migration.sql:12-13` and `:178-179` ("under a person with no firm the firm the code gives / the case firm stands"),
and the test at `tests/check_csw2_evidence.ts:121-122`. answer_subject is walled and forced (20261206094900:28), so as xr_app a
person with no firm is never visible. The insert is refused ("not found" / "person must be of its firm"). That fails closed.
**Fix:** say what xr_app sees.

**N3 (Nit; bug class: stale claim).** The PR body's DW7.4 Done-when line
(`product/qa/reviews/claude-runtime-csw2-evidence-179657826422254.pr-body.md:35`) says "the two new functions". The migration
adds three, and the test asserts three (`tests/check_csw2_evidence.ts:215`). **Fix:** say three, and name `case_evidence_subject_match`.

**P1 (Pre-existing; bug class: null skips the check; review r1 P1, break m3).** CS-W1's `case_firm_fill`
(20261118090000_csw1_firm_id:121) treats an explicit `firm_id = NULL` as "fill me", so the session's firm is not compared. This
belongs to CS-W4's walls, not this PR.

## What I checked and what held
* **Fills.** The four case tables use CS-W1's `case_firm_fill('runtime_case','case_id')`. `case_document` uses its own fill
  from the person, on INSERT and UPDATE OF subject_id, firm_id (`migration.sql:144-160`): it fills an empty firm, refuses one that
  differs, and refuses a person it cannot find. Every fill is ALWAYS, so replica-mode seeds are filled too (DW7.1 replica case).
* **Keys.** The eight composite keys (`:217-224`) and their UNIQUE (id, firm_id) parents are in place. Prisma relations match:
  check_prisma_schema 8/8, `migrate diff` empty. The stage key is NO ACTION, like its plain key.
* **Match triggers.** `case_evidence_firm_match` (line, SetNull) and `case_evidence_subject_match` (person on the four tables)
  run after the fill because their names sort later. Both are INVOKER, with search_path pinned and pg_temp last. Each has a
  pass and a fail case. A line's delete still sets the document's line to empty (tested).
* **Fixed firm.** 3a's `case_cases_firm_fixed` is on all five tables, ALWAYS. The r1 N1 "together" cases prove it alone refuses a move.
* **c65 guards.** I diffed them against 20261108090000:137-164. They are identical apart from the one exemption line
  (`case_filings_firm_fill_only`, first in both) and the pinned search_path. `c65_review_guard` is only re-pinned (`:87`).
  The exemption cannot be used after the migration, because the CHECK forbids an empty firm. DW7.4's fail case shows other rewrites are still refused.
* **Backfill and stop.** These run in one DO block, after a lock on all five tables (`:91-127`). The stop names up to 20 rows and
  the `migrate resolve` command. The column default is set only after the backfill.
* **Mutations.** Each was run on a scratch copy of the migration, with a cut-down copy of the suite pointed at it and then
  deleted; no tracked file was edited. Every mutation turned the suite red, and each named case failed:
  * the subject-match trigger dropped on read_value, checklist_line, answer_check or document_review: the M1 case, by behaviour;
  * the fixed-firm guard dropped on case_document or on document_review;
  * the fill dropped on document_review;
  * the stage key dropped;
  * the line match disabled;
  * the pin removed from each c65 guard;
  * document fill on INSERT only: the M3 case;
  * the document_review stop line removed;
  * the exemption removed: the migration stops;
  * the not-found refusal removed;
  * the read_value CHECK removed.
  An unchanged run of the cut-down suite passed 29/29.
* **Every API write path to the five tables still works.** A grep of api/src lists the writes: case-checklist.ts:207, 322, 382, 438,
  444, 464; case-documents.ts:316-317, 400-401, 559-607, 649-660, 714; case-document-flags.ts:176. All are in PROVEN files of check_csw3_firm_scope.
  No raw-SQL writes. Runs on fresh :4456 copies (PLATFORM_IDENTITY=local where the suite needs it):
  * check_csw2_evidence 25/25 (W7: upload 201, read, Confirm & use, resolve 200; every row has its case's firm);
  * c65_documents_api 74/74, c64_storage_api 48/48 (the client's upload), csd6_reads_keep 51/51;
  * csd5_flags, c614_providers, pf12_walls 111/111, csw4_walls 37/37, csw2_answers 26/26.
  Without local identity, c65, c64 and csd6 fail on client and staff sessions. Those failures come from the copy's settings, not from this PR.
* **rollback.sql.** I ran it in one transaction on API-made data (40 lines), then migration.sql again, then rolled back. Both
  ran clean and left 0 empty firms. The restored c65 bodies match the original line for line.

## Earlier rounds' findings, checked at this head
* **Review I1 = break M3** (a document moved onto another firm's person): **fixed at the root.** The fill now also runs on
  UPDATE OF subject_id, firm_id (`migration.sql:160`). DW7.3 has a pass and a fail for it, and the mutation turns the suite red.
* **Review I2 = break M2** (temp-table shadow of the c65 guards): **fixed at the root.** All three guards pin
  `pg_catalog, public, pg_temp` (`:55`, `:75`, `:87`). They pin rather than qualify names, which is enough with pg_temp last.
  The shadow cases and DW7.4 cover it, and each pin mutation turns the suite red.
* **Break M1** (the person on a read, value or check could be another firm's): **fixed.** `case_evidence_subject_match`
  (`:180-194`) covers the four tables, on insert and on an update of the person or the firm. The xr_app pass and fail pair is
  at `tests/check_csw2_evidence.ts:183-192`.
* **Review N1:** fixed (`tests/check_csw2_evidence.ts:160-168`; the case_document mutation is red on that case).
* **Review N2:** fixed (`rollback.sql:30-56`, the full bodies plus `RESET search_path`; my probe above).
* Review N3 and break m1 are still open, as my N2. Break m2 is fixed: the exemption in `c65_read_value_guard`, `:77`. Break m3 is my P1.

## Questions (left-out work, P-582)
1. These are named in the PR and go to the Lead's register:
   * walls on the four tables: CS-W4's sweep, Lead 40;
   * keys from checklist_line and case_document to answer_subject: part "keys" and CS-W4-kd;
   * no foreign key on read_value.document_id or on answer_check.document_id/answer_id.
2. For CS-W4's sweep: the c65 guards now carry the exact search_path text that 20261206094900:51 uses to skip "CS-W2's"
   functions. When these tables are walled, those guards would stay INVOKER unless the sweep says otherwise.
3. The PR body's neighbours line still reads SUITES_PENDING (known).

## Journey (the reviewer's one score, journey-test skill)
Journeys run through the API on the copy:
* the case officer's passport path (W7);
* the client's upload (c64);
* reads and checks (c65);
* the read log (csd6);
* firm B refused at the database (DW7.2) and by the routes (csd1 DW2: 404);
* the operator's rollback and re-migration.
No screen changed, so the visible-browser walk and the axe, width and timing replay have nothing new to cover.

| Task done 1 | Next step ½ | Plain words ½ | Feedback ½ | Correct data 1 | Recovery 1 | Access/sizes ½ | Speed ½ | Visual ½ | Trust ½ |
|---|---|---|---|---|---|---|---|---|---|

**6.5/10.** The UI criteria are ½ because nothing about them can be judged on a schema-only PR, not because anything failed.
I could not test a real screen reader or an intended user's walk (D17/D20 stay with the founder), and I did not run tsc or full CI.

**Verdict: Approve.** No Important finding is open, and every earlier Important and Major finding is fixed at this head.

Fresh reviewer: Approve 40ce5090383cd527795cfb69ec8e344ac74c7c46
