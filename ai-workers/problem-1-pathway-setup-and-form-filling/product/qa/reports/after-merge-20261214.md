# qa after-merge 14 Dec — 47917b773..ceed1f1e7 (42 merges)

Cloud qa, Opus 5.5 medium (P-788). Range 47917b773..ceed1f1e7: 42 merges. 12 changed app code, 9 were qa or test-only, 21 were records, pipeline or tooling. Every check ran on isolated copies on ports 4470-4475, a fresh copy each run, started with its usage-line settings and stopped in the same script. Live AI off, US$0. Headless only (no display); :4400 not running here, so no read-only demo walk.
Carried over from #6855: its four rows with no verdict (#6782, #6775, #6771, #6753), and the Answers Lead's answers of 13 Dec 14:58 UTC (R1.72 clause 2 for RQ-07 / RQ-07-P2; R1.85 clause 3 for HUMAN-REVIEW-1).

## Verdict
**PASS. 98 of 98 runs exit 0 (49 checks and journeys, each twice). No new bug; 0 Blocker · 0 Critical · 0 Major · 0 Minor.** QA-1131 (filed on #6855) is fixed on main by #6861.

| Merge | Verdict | Evidence (each ×2, exit 0) |
|---|---|---|
| #6886 TEST-FLAKES-17 (retry-only checks wait on state) | **PASS** | ag9_reject 17/17; aud4s_activity_log 63/63; bk3_links 56/56; c83_review 25/25; csd6_reads 16/16; pf21rs 67/67; s5_leadcheck 21/21; tk7_record_tasks 11/11; w1_structure 149/149 |
| #6856 NIGHTLY-RED-1211 j_10 W5 (malformed case id is 404) | **PASS** | case_rq07_case_links 27/27; ag9_request 24/24 |
| #6889 ALL-SCREENS-SWEEP (every route, five roles, axe) | **PASS** | all_screens_sweep 9/9 |
| #6665 CS-98r-2 (R1.98) lm.high_wage release | **PASS** | cs98r_lmia_rules 102/102; pf21b_human_review 22/22 |
| #6758 QA439-DECIDERS-FIRST (C6.2, C4.9) | **PASS** | b107 all; pl17_grouping (browser 22/22, runtime 32/32); qa439_asked_beside 8/8; qa439_deciders_first 21/21; qa441 14/14; qa445_every_part 24/24; qa446 45/45; qa/qa439 18/18; qa/qa445 all |
| #6882 MINOR-BATCH-F1 (C1.7, C3.7, C11.8, C11.15, C11.18) | **PASS** | forms_minor_f1 17/17 |
| #6801 QA930-FOCUS-REST (FO-7s2) | **PASS** | fo7s2_card 59/59 |
| #6813 ADOPT-13 (R1.92) settings hub | **PASS** | adopt13_settings_hub 45/45; adopt05_nav_shell 43/43; pf6_staff 93/93; aud4s 63/63 |
| #6764 AG1-LEAVER (R1.75) | **PASS** | ag1_leaver_handover 95/95; ag1_leaver_dialog 6/6; csw3_firm_scope 166/166; tk8 9/9; pf6_staff 93/93; j_75 12/12 |
| #6812 ADOPT-19 (R1.80) no-access state | **PASS** | adopt19_no_access 23/23; fo7s1_invoices 36/36; `qa/built/ADOPT-19.md` re-scored and deleted (P-219) |
| #6763 STAGING-RESET | **PASS** | staging_reset_refusals 31/31 |
| #6816 ADOPT-28 (R1.35, R1.29) step frame | **PASS** | adopt28_step_frame 19/19 |
| #6918 DEMO-PARTIAL | **PASS** | demo_script 7/7 |
| #6945 qa scripts launch Chromium through chromiumOptions() | **PASS** (launch only) | the same launch path used by every qa .cjs above; the explore check itself is a fails-until-fixed QA-1140..1146 check, not run |
| #6905, #6911, #6887, #6852, #6815, #6817 qa records and checks | **PASS** (records) | qa reports; no app change. #6852's R1.5 c4: staging-walk 49113530564 and staging-wall-user 49103764832 success |
| #6861 queue-only-merge green on "0 flagged" (QA-1131) | **PASS** | queue-only-merge success on every main push since, e.g. 49191442047 on ceed1f1e7 |
| #6847, #6976, #6854, #6867, #6836 pipeline and tooling | **PASS** (CI) | main pushes green: walks 49191441852, item-proof 49191441893, deploy-synth 49191441936, CodeQL 49191442008, demo-update 49191441907 |
| #6960, #6954, #6952, #6947, #6944, #6942, #6935, #6933, #6931, #6929, #6907, #6903, #6904, #6892, #6890, #6876 records | n/a (records only) | no app or test file; clauses check and graph unchanged by them |

### Carried from #6855
| Merge | Verdict | Evidence |
|---|---|---|
| #6782 R15-C4 deactivation walk | **PASS** | check_r15c4_deactivation_walk.ts --local 7/7 ×2; staging_leaver_member 18/18 ×2; staging_wall_user_job 45/45 ×2; staging-walk 49113530564 success |
| #6775 SEC-1 staging walls (records) | **PASS** | deploy 49071571691 success, 9 of 9 walls held (its own evidence) |
| #6771 QA928-PF28-LEAK | **PASS** | check_pf28_inputs.ts 55/55 ×2 |
| #6753 QA-1085 j_20 race | **PASS** | journeys/j_20.ts 66/66 ×2 |

## Records
* **R1.72 clause 2** (the Answers Lead's wording): added, `confirmed`. check_case_rq07b_links_page.ts 18/18 ×2, check_case_rq07b_links_page_browser.ts 24/24 ×2, check_case_rq07_case_links.ts 27/27 ×2. R1.72 stays Works.
* **R1.85 clause 3** (HUMAN-REVIEW-1; a Should, never pulls R1.85 down): added, `confirmed`. check_pf21b_human_review.ts 22/22 ×2. R1.85 stays Works.
* `clauses.py check`: 305 clauses, 0 problems.
* Graph (P-86): G3 428 → 442 (#6855 had 440). The two new ones are AG1-LEAVER's `GET /platform/staff/:id/open-work` and `POST …/hand-over`. The dialog calls them through template-string URLs (`deactivate-dialog.tsx:32`), and check_ag1_leaver_handover.ts / _dialog_browser.ts reach them. No new Gap. G1, G2, G4, G5: 0; G6: 28.
* decision-impact.sh: no product decision without a capability row (P-1014..P-1018 are workflow).
* QA-1131's row is only on #6855's branch; it is fixed on main (#6861). File it closed when #6855 merges.

## Not tested
Headed walk, the shared demo, staging itself (read from its runs), c8 coverage, the full suite rerun. main-smoke has sat queued on the last 12 main pushes, so no runner has picked it up. The last nightly is 13 Dec's (1624c66b8); its j_10 W5 red is fixed by #6856 (above), and j_69 W7's fix (#6845) is not merged.

## Questions for the tech lead
1. main-smoke has sat queued on the last 12 main pushes, so no runner has picked it up. Is that intended (a runner label or concurrency group), or should it have a backlog row?

## Suggestions
* Later · Scaffolding: a runner for after-merge rounds that reads each check's start settings from its usage line (this round's `run1.sh` did that by hand).
