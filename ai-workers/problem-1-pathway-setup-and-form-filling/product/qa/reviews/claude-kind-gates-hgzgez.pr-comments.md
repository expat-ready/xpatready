# Staged PR comment lines for claude/kind-gates-hgzgez (#5286; P-911: the lane posts no gate line itself; the Lead posts them)

Round 1 (reviewer Changes on 5af0d46135: 2 Important; breaker run 1: M1 Major, m1, m2 Minor). Both Importants fixed in
6518ff2af0 and 0c03b7907b.

    Reviewer: Changes 5af0d46135c1d945c8dc13b1036951f6c45c1262

Round 2 (reviewer Approve on 0c03b7907b, diff since 5af0d46135; breaker run 2 found M2, a Major, so the worse verdict is Changes;
M2 fixed in 09ec912d7a):

    Reviewer: Changes 0c03b7907b983446d39089bea885dec7afc4be1f

After the limit, a fresh reviewer on the whole head (REVIEW.md §6): Changes on 09ec912d7a (1 Important, 1 Nit; breaker run 3:
no Blocker or Major, M2 fixed), both fixed in d21663ace7; the fresh reviewer's re-check of that diff: Approve, 0 Important.

    Fresh reviewer: Changes 09ec912d7a7e696a8519f7c5e1c39a5c41b35c57
    Fresh reviewer: Approve d21663ace7f297a477d3563c5c60bef5ba0b2d82
    Reviewer: Approve d21663ace7f297a477d3563c5c60bef5ba0b2d82

The commit after d21663ace7 holds records only (this file, the review, the PR body); if the label guard needs the line on the
final head: "Reviewer: Approve <final head>" ("only records after").

Migration: the Lead's read of the diff is owed before the label (P-601): `Lead read the diff: <full sha>`.
Lead: mark ready (the lane does not, P-911).

## After CI red on 6c786ad0b9 (pr-suites part 9), fix ea1502b5754d88f991cce982f9f94f79e736543d
    CI red on 6c786ad0b9, two causes, fixed in ea1502b575: (1) check_pf8b_f5_pg18_grants (RDS-shaped non-superuser): "permission denied for schema public" handing the trigger functions to xr_wall_reader; the migration now grants it CREATE on public around the hand-over and revokes it after, as FO-15b and AS-2c do. (2) check_csc1s_view: its replica-mode fixture wrote submission_group, filing_record and the subject's party with no firm (now walled); it writes the case's firm, as the skipped fill triggers would. Local: pf8b_f5_pg18_grants 14/14, csc1s_view 26/0, csc1_close 55/0, pf12_walls 110/0, csw4_walls 37/0.
    Diff-only re-review of 6c786ad0b9..ea1502b575: Approve, 0 Important, 0 Nit.
    Reviewer: Approve ea1502b5754d88f991cce982f9f94f79e736543d

The commit after ea1502b575 holds records only; the migration changed (two lines), so the Lead's read of the diff is owed again: `Lead read the diff: <full sha>`.

## After Lead 34/35 (CS-W3 fix-up + CS-W4 part 1 rework), final head b403efae2d7b5a426d32cadf0d9b11cf68ccceed
The gate line for ea1502b575 above is void (CI red there, Lead 34).
    Review rounds on the rework: CS-W3 fix-up (41bcca0387) Approve, 0 Important; CS-W4 part 1 (d76ddfeacb) Approve, 0 Important; diff-only re-review of d76ddfeacb..b403efae2d Approve, 0 Important, 0 Nit. Breaker run 4 (d76ddfeacb): no Blocker, no Major (m3 tightened, m5 named, m4 for the tech lead). Local suites green: check_csw4_walls 37/0, check_pf12_walls 111/0, check_pf121_switches 37/37, check_pf19r_case_links 21/0, check_csk1_client 65/65, check_csw2_answers 26/26, check_csw2_cases 21/21, check_csw2_cases_3b 27/27, check_csw2_review 27/27, check_csw2_submission 24/24, check_csw1_part2 16/16, check_css1_index 55/0, check_csw3_firm_scope 96/96, check_pf8b_f5_pg18_grants 14/14, check_csc1s_view 26/0, check_csc1_close 55/0.
    Reviewer: Approve b403efae2d7b5a426d32cadf0d9b11cf68ccceed

The commit after b403efae2d holds records only (this file, the review, the break report, the PR body). The migration changed since 6c786ad0b9 (the reader's CREATE around the hand-over; CS-W2's functions skipped), so the Lead's read of the diff is owed again: `Lead read the diff: <full sha>`. Lead: mark ready (the lane does not, P-911).

## After CI red on 446c5734e1 (pr-suites part 6, check_csd1_doors SL3), fix f15fc85878a4c52f063abad7eed78a6afb504f65
The gate line for b403efae2d above is void (CI red on its records-only successor 446c5734e1).
    CI red on 446c5734e1: check_csd1_doors SL3 (a sample-solo session bridged to a sample-firm case user) got 409 from Runtime.whole (the walls hide the sample-firm case's people from sample-solo) before the door's own firm check's 404. Fixed in f15fc85878: whole() answers 404 "No such case." first when the request runs as a firm other than the case's; the 409 stays for the case's own firm and for no firm (Lead 35's pinned line). Local: check_csd1_doors 36/36, check_csk1_client 65/65, check_csw2_cases_3b 27/27, check_pf19r_case_links 21/0, check_csw4_walls 37/0.
    Lead read the diff on f15fc85878 (Lead 36). Diff-only re-review of b403efae2d..f15fc85878: Approve, 0 Important, 0 Nit.
    Reviewer: Approve f15fc85878a4c52f063abad7eed78a6afb504f65

The commits after f15fc85878 hold records only (the review, this file, the PR body). m4 is row CS-W4-m4 (Lead 36), not this PR.

## After CI red on 7862a2f138 (pr-suites part 2, check_csw4_walls: person_link), final head 31fa45adc9d18f7afe659795cfb92b02c2411bcf
The gate line for f15fc85878 above is void (CI red on its records-only successor 7862a2f138, merged with main).
    CI red on 7862a2f138: check_csw4_walls "each case table left on the allow file is still read or written by an ALLOW file — [person_link]": #5284 (on main) moved the last ALLOW readers of person_link (documents/client-link-door, documents/reupload-ask) to PROVEN. Walling person_link waits on this PR's person-link question for the tech lead, so main is merged (9e434ab630, no conflicts in this PR's files) and person_link is exempted with that reason (467135c5ea); its allow-file reason in check_pf12_walls is reworded to match (31fa45adc9, review nit 1). The migration is unchanged (23 forced tables). Local: check_csw4_walls 37/0, check_csw3_firm_scope 119/119, check_pf12_walls 111/0, check_csd1_doors 36/36.
    Diff-only re-review of f15fc85878..467135c5ea: Approve, 0 Important, 1 Nit (fixed in 31fa45adc9); 467135c5ea..31fa45adc9: Approve, 0 Important, 0 Nit.
    Reviewer: Approve 31fa45adc9d18f7afe659795cfb92b02c2411bcf

The commit after 31fa45adc9 holds records only (the review, this file, the PR body). The migration did not change since Lead 36's read on f15fc85878.

## After Mergify's dequeue (conflict with main in runtime.ts), final head 5079b8c54ea63b475a60dae48680e1661d306ddf
The gate line for 29b508b599 above is void (the PR left the queue: conflict with main after #5289).
    Merge of main 2ea2797c6a: one conflict, runtime.ts case opening's last lines; both kept (#5289's featureUsed line, then this PR's inFirm read-back). Merged code: two more case tables lost their last ALLOW reader to CS-W3 part 4 clients and access (review_finding, case_team_member); they join person_link on check_csw4_walls' NEXT list with their reasons (5079b8c54e); the migration is unchanged (23 forced tables). Local: check_csw4_walls 37/0, check_pf12_walls 111/0, check_csk1_client 65/65, check_csw3_firm_scope 141/141, check_csw2_cases_3b 27/27, check_csd1_doors 36/36, check_cs106c_case_scores 45/0, check_qa877_feature_usage 15/15.
    Diff-only re-reviews: 29b508b599..2ea2797c6a Approve, 0 Important, 0 Nit; 2ea2797c6a..5079b8c54e Approve, 0 Important, 1 Nit (no backlog row yet for walling review_finding and case_team_member: for the Lead).
    Reviewer: Approve 5079b8c54ea63b475a60dae48680e1661d306ddf

The commit after 5079b8c54e holds records only. The migration and its rollback are unchanged since Lead 36's read on f15fc85878.

## After the merge-queue batch #5370 failed (finished story, C7.3 tick), final head bd6b343e874540b1ce00a4b9a552e29a04e2c318
The gate line for 5079b8c54e above is void (the PR left the queue: checks failed in batch #5370).
    Batch #5370 failed on two causes of this PR: (1) the finished story's loader reads a case's people with no firm set (copiesWithHash in sample-validated.ts), so the walls hid them and the story stopped after row 17 (about ten browser and C10.2 suites): fixed in 3ce20ebadc, copiesWithHash reads as the case's firm when none is set; (2) C7.3-20/24: the configuration author (no firm) got 404 instead of 403 on the answer sheet's tick routes, because the item read came before the duty check: fixed in 33c0ea2740 (mayReach first). Main merged in c5d0ef6ffb (no conflicts). Review nit 1 (sample-validated's reason in check_csw4_walls) fixed in bd6b343e87. check_pf117_deactivate_handover fails identically on origin/main (not this PR; said on the PR).
    Local: check_c102_paper_readback 8/0, check_c102_finished_story_refusals 20/0, check_c102_copy_values 19/0, check_bk5_start_browser 46/0, check_bk4c_browser 46/0, check_qa391_kept_forms_browser all passed, check_qa441_next_not_done_browser 13/0, check_csw3_firm_scope 141/141, check_csw4_walls 37/0; packs C7.3 (15/15, 15/15, 19/19) and C10.2 (14/14).
    Diff-only re-review of 1c86b2a5fa..33c0ea2740: Approve, 0 Important, 1 Nit (fixed in bd6b343e87); 33c0ea2740..bd6b343e87: Approve.
    Reviewer: Approve bd6b343e874540b1ce00a4b9a552e29a04e2c318

The commits after bd6b343e87 hold records only. The migration and its rollback are unchanged since Lead 36's read on f15fc85878; its header's line on sample-validated ("under sample-case") is now one caller of two, left as is for the Lead.

## After Lead 39 (merge main once under P-933, re-stamp the migration), final head c1e00bc7961f2a78141b70efe2e10526f89aac1e
The gate line for bd6b343e87 above is void (main merged; the migration re-stamped).
    Merge of origin/main cda0fbbe17 (P-933, once): one conflict, sample-validated.ts's import; main's CS-W3 part 4 export and Studio (0919faeaf0) reads the finished story's copies in the case's firm itself, so this PR's copiesWithHash fallback is dropped and the file is main's (c1e00bc796; main's check_csw3_firm_scope pins copiesWithHash with no firm reading no copy). Migration re-stamped 20261206010000 -> 20261206094900_shared__csw4_case_walls after main's newest 20261206050000 (c74c4ab2ea; migration-slots PASS); the SQL and rollback are unchanged but for the rollback's path line. Main's step took six files off ALLOW, so 16 case tables lost their last ALLOW reader (case_decision, case_stage, case_note, filing, filing_applicant, assessment, filing_change, filing_person_record, filing_record_correction, case_participant, case_task, party_relationship, case_document, client_canonical_answer, client_fact_record, client_group_answer): they join check_csw4_walls' NEXT list with their allow-file reasons, and RELATION_READERS keeps form-library only (325d335fb6). Still 23 forced tables.
    Local on a fresh copy: check_csw3_firm_scope 160/160, check_csw4_walls 37/0, check_c102_finished_story_refusals 20/0, check_c102_paper_readback 8/0, check_c102_copy_values 19/0 (c1e00bc796); check_pf12_walls 111/0, check_csk1_client 65/65, check_csd1_doors 36/36, check_pf117_deactivate_handover 34/0, check_c102_story_validated_match 15/0 (325d335fb6, same code but sample-validated). GitHub CI green on c1e00bc796 (queued by merge protections).
    Diff-only re-reviews: round 14 (merge + re-stamp) Request changes, 1 Important (the 16 tables), 2 Nits, all fixed; round 15 (325d335fb6 + c1e00bc796) Approve, 0 Important, 3 Nits for later (no backlog row yet names the 16 tables; the Mac-only tool record-validated-samples reads walled tables with no firm; form_instance's allow-file reason still names sample-validated).
    Lead read the diff: requested (Lead 39) on c1e00bc796: the merge, the re-stamp and the NEXT list of 16.
    Reviewer: Approve c1e00bc7961f2a78141b70efe2e10526f89aac1e

The commit after c1e00bc796 holds records only.
