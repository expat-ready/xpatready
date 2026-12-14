# qa after-merge 14 Dec — 47917b773..ceed1f1e7 — in progress (interim, pushed 02:57 UTC)

Range: 47917b773..ceed1f1e7, 42 merges (12 with app code, 9 qa/test-only, 21 records/pipeline/tooling). Cloud qa, Opus 5.5 medium. Isolated copies on 4470-4475 (fresh copy each run, stopped in the same script), live AI off, US$0. Headless only (no display); :4400 not running here (no read-only demo walk).
Carried over from #6855: its rows with no verdict (#6782 R15-C4 walk, #6775 staging walls, #6771 QA-928 leak, #6753 j_20 race), and the Answers Lead's answers of 13 Dec 14:58 UTC (R1.72 clause 2 for RQ-07/RQ-07-P2; R1.85 clause 3 for HUMAN-REVIEW-1).

## Interim verdict
**Batch 1 complete: 74 of 74 runs exit 0 (37 checks, each twice on its own fresh copy or scratch database).** Batch 2 (pf28 for #6771, rq07b page and browser for R1.72 c2, R15-C4 locally for #6782, j_20 for #6753, j_75, staging leaver/wall-user) were still running when this was pushed.

| Item (PR) | Verdict | Evidence (exit 0 each run) |
|---|---|---|
| check_adopt05_nav_shell_browser.ts | PASS (run 1) | 43/43 passed |
| check_adopt05_nav_shell_browser.ts | PASS (run 2) | 43/43 passed |
| check_adopt13_settings_hub_browser.ts | PASS (run 1) | 45/45 passed |
| check_adopt13_settings_hub_browser.ts | PASS (run 2) | 45/45 passed |
| check_adopt19_no_access_browser.ts | PASS (run 1) | 23/23 passed |
| check_adopt19_no_access_browser.ts | PASS (run 2) | 23/23 passed |
| check_adopt28_step_frame_browser.ts | PASS (run 1) | 19/19 passed |
| check_adopt28_step_frame_browser.ts | PASS (run 2) | 19/19 passed |
| check_ag1_leaver_dialog_browser.ts | PASS (run 1) | 6/6 passed |
| check_ag1_leaver_dialog_browser.ts | PASS (run 2) | 6/6 passed |
| check_ag1_leaver_handover.ts | PASS (run 1) | AG1-LEAVER hand-over: 95 PASS, 0 FAIL |
| check_ag1_leaver_handover.ts | PASS (run 2) | AG1-LEAVER hand-over: 95 PASS, 0 FAIL |
| check_ag9_reject.ts | PASS (run 1) | 17/17 passed |
| check_ag9_reject.ts | PASS (run 2) | 17/17 passed |
| check_ag9_request.ts | PASS (run 1) | 24/24 passed |
| check_ag9_request.ts | PASS (run 2) | 24/24 passed |
| check_all_screens_sweep_browser.ts | PASS (run 1) | 9/9 passed |
| check_all_screens_sweep_browser.ts | PASS (run 2) | 9/9 passed |
| check_aud4s_activity_log_browser.ts | PASS (run 1) | 63/63 passed |
| check_aud4s_activity_log_browser.ts | PASS (run 2) | 63/63 passed |
| check_b107_form_field_gates.ts | PASS (run 1) | all passed |
| check_b107_form_field_gates.ts | PASS (run 2) | all passed |
| check_bk3_links_browser.cjs | PASS (run 1) | 56/56 passed |
| check_bk3_links_browser.cjs | PASS (run 2) | 56/56 passed |
| check_c83_review_browser.cjs | PASS (run 1) | 25/25 passed |
| check_c83_review_browser.cjs | PASS (run 2) | 25/25 passed |
| check_cs98r_lmia_rules.ts | PASS (run 1) | 102 passed, 0 failed |
| check_cs98r_lmia_rules.ts | PASS (run 2) | 102 passed, 0 failed |
| check_csd6_reads_browser.ts | PASS (run 1) | 16/16 passed |
| check_csd6_reads_browser.ts | PASS (run 2) | 16/16 passed |
| check_csw3_firm_scope.ts | PASS (run 1) | 166/166 passed |
| check_csw3_firm_scope.ts | PASS (run 2) | 166/166 passed |
| check_demo_script.ts | PASS (run 1) | 7 passed, 0 failed |
| check_demo_script.ts | PASS (run 2) | 7 passed, 0 failed |
| check_fo7s1_invoices_browser.ts | PASS (run 1) | 36/36 passed |
| check_fo7s1_invoices_browser.ts | PASS (run 2) | 36/36 passed |
| check_fo7s2_card_browser.ts | PASS (run 1) | 59/59 passed |
| check_fo7s2_card_browser.ts | PASS (run 2) | 59/59 passed |
| check_forms_minor_f1.ts | PASS (run 1) | 17 passed, 0 failed |
| check_forms_minor_f1.ts | PASS (run 2) | 17 passed, 0 failed |
| check_pf21b_human_review.ts | PASS (run 1) | 22 passed, 0 failed |
| check_pf21b_human_review.ts | PASS (run 2) | 22 passed, 0 failed |
| check_pf21rs_browser.ts | PASS (run 1) | 67/67 passed |
| check_pf21rs_browser.ts | PASS (run 2) | 67/67 passed |
| check_pf6_staff_browser.ts | PASS (run 1) | 93/93 passed |
| check_pf6_staff_browser.ts | PASS (run 2) | 93/93 passed |
| check_pl17_grouping_browser.ts | PASS (run 1) | 22 passed, 0 failed |
| check_pl17_grouping_browser.ts | PASS (run 2) | 22 passed, 0 failed |
| check_qa439_asked_beside.ts | PASS (run 1) | 8 passed, 0 failed |
| check_qa439_asked_beside.ts | PASS (run 2) | 8 passed, 0 failed |
| check_qa439_deciders_first.ts | PASS (run 1) | 21 passed, 0 failed |
| check_qa439_deciders_first.ts | PASS (run 2) | 21 passed, 0 failed |
| check_qa441_next_not_done_browser.cjs | PASS (run 1) | 14 passed, 0 failed |
| check_qa441_next_not_done_browser.cjs | PASS (run 2) | 14 passed, 0 failed |
| check_qa445_every_part_browser.cjs | PASS (run 1) | 24 passed, 0 failed |
| check_qa445_every_part_browser.cjs | PASS (run 2) | 24 passed, 0 failed |
| check_qa446_confirm_counts_browser.ts | PASS (run 1) | 45/45 passed |
| check_qa446_confirm_counts_browser.ts | PASS (run 2) | 45/45 passed |
| check_s5_leadcheck_browser.cjs | PASS (run 1) | 21 passed, 0 failed |
| check_s5_leadcheck_browser.cjs | PASS (run 2) | 21 passed, 0 failed |
| check_staging_reset_refusals.ts | PASS (run 1) | 31 passed, 0 failed |
| check_staging_reset_refusals.ts | PASS (run 2) | 31 passed, 0 failed |
| check_tk7_record_tasks_browser.ts | PASS (run 1) | 11/11 passed |
| check_tk7_record_tasks_browser.ts | PASS (run 2) | 11/11 passed |
| check_tk8_deactivate_handover_browser.ts | PASS (run 1) | 9/9 passed |
| check_tk8_deactivate_handover_browser.ts | PASS (run 2) | 9/9 passed |
| check_w1_structure_browser.cjs | PASS (run 1) | 149 passed, 0 failed |
| check_w1_structure_browser.cjs | PASS (run 2) | 149 passed, 0 failed |
| qa/check_qa439_deciders_first.cjs | PASS (run 1) | 18 passed, 0 failed |
| qa/check_qa439_deciders_first.cjs | PASS (run 2) | 18 passed, 0 failed |
| qa/check_qa445_save_and_continue.cjs | PASS (run 1) | all passed |
| qa/check_qa445_save_and_continue.cjs | PASS (run 2) | all passed |
| runtime/check_pl17_grouping.ts | PASS (run 1) | 32/32 passed |
| runtime/check_pl17_grouping.ts | PASS (run 2) | 32/32 passed |

## GitHub on main ceed1f1e7 (push)
walks 49191441852, item-proof 49191441893, deploy-synth 49191441936, CodeQL 49191442008, demo-update 49191441907, **queue-only-merge 49191442047: success**. queue-only-merge has been green on every main push since #6861, so **QA-1131 (filed on #6855, not yet on main) is fixed on main**; close it when #6855 merges. main-smoke is queued on the last 12 pushes (no runner picked it up): not a product red, but nothing has checked it. The last nightly is 49088756853 (13 Dec, 1624c66b8, red j_10 W5 / j_69 W7); #6856 (j_10 W5 fix) merged in this range and passes here (check_ag9_request, check_case_rq07_case_links 27/27 ×2).
Carried rows, from GitHub: #6775 staging walls: deploy 49071571691 success. #6782 R15-C4: staging-walk 49113530564 and staging-wall-user 49103764832 success (R1.5 Works by #6852). Local reruns pending (above).

## Records
* **R1.85 clause 3** (HUMAN-REVIEW-1, a Should, the founder 11 Dec; never pulls R1.85 down): added and `confirmed`. Evidence: check_pf21b_human_review.ts 22/22 ×2 here (#6665 touched it).
* **R1.72 clause 2** (RQ-07 / RQ-07-P2, AG-7-53): **not added yet.** Its page and browser walk (check_case_rq07b_links_page*.ts) has not run; added once it passes (a Works row with a "not" clause turns ci red).
* Graph (P-86): G3 428 → 442 (#6855 had 440). The two new ones are AG1-LEAVER's `GET /platform/staff/:id/open-work` and `POST …/hand-over`: the dialog calls them through template-string URLs (`deactivate-dialog.tsx:32`), and check_ag1_leaver_handover.ts (95/95 ×2) / check_ag1_leaver_dialog_browser.ts reach them. No new Gap row. G1, G2, G4, G5 0; G6 28.
* decision-impact.sh: no product decision without a capability row (P-1014..P-1018 workflow).
* qa/built/ADOPT-19.md (#6812, R1.80): re-scored PASS (check_adopt19_no_access_browser.ts 23/23 ×2) and deleted (P-219). R1.80 stays Works.

## Not tested
Headed walk, the shared demo, staging itself, c8 coverage, the full suite rerun.
