# qa after-merge — wave 1 after the 11 Dec account switch (main aaf689bc83)

Cloud qa lane for Lead 1 (local_b5545050). Live AI off, US$0, Opus 5.5 medium. Every run on fresh isolated copies (ports 4473-4479), never :4400; nothing created on the shared demo. Headless Chromium only (no display in the cloud container), so no headed walk; the 400/1024/1440 px sizes are those each check sets itself.
Main's own runs on aaf689bc8: walks [48777932048](https://github.com/expat-ready/xpatready/actions/runs/48777932048) success, main-smoke [48777932129](https://github.com/expat-ready/xpatready/actions/runs/48777932129) success.

## Verdict
**Ready for the items below. No new Blocker or Critical. R1.5 not scored: its gate is not met (#6442 and #6448 are still open).**

| Item | PR | Verdict | Evidence (local, fresh copies, on aaf689bc8) |
|---|---|---|---|
| QA-1075 (reload / typed case address / new tab keep the staff session) | #6440 | **PASS on a local copy**; staging not walked by qa (deploy-smoke check 7 is the staging proof) | `tests/qa/check_qa_6409_ij1_after_merge.ts` (QA-1075 steps added this run) twice: every case call carries `x-staff-session` (door routes) or `Authorization: Bearer` (permission-key routes: decisions, notes, at-risk), the case reads 200, after a reload, a typed address and a new tab. Builder check `check_qa1075_case_session_restore_browser.ts` 11/11. Shots taken (qa1075-reload/typed-address/new-tab.png) but not committed: PNGs are ignored in this folder |
| R1.3 clause (d) (a deactivated staff member stops working cases) | #6409 | **FAIL on local copies (unchanged)**; (a)(b)(c) PASS | Same check 28/31 twice; the 3 FAILs are the (d) lines of this morning: after deactivation the browser falls back to `x-actor: user-O` with no session and the local door lets it through (Known gap Q2 until IJ-3; QA-622 second half). Off local the door refuses it (403 SIMULATED_PERSON_REFUSED, by the door's code). R1.3 stays Works for the walls, as decided on #6409 |
| R1.63 AG9-REJECT | #6420 | **PASS** (Works kept) | `check_ag9_reject.ts` 17/17 ×2; j_67 22/22 ×2 |
| R1.66 CP1-UPLOAD-STATE | #6421 | **PASS** (Works kept) | `check_cp1_upload_state_browser.ts` 16/16 ×2; j_66 16/16 ×2; walks on its merge 48742157945 success |
| R1.35 AG18-CLOSEDa | #6425 | **PASS** (Works kept) | `check_ag18_closeda_browser.ts` 25/25 ×2; `check_ag18_closeda_program_map.ts` 43/43 ×2; j_35 21/21 ×2; walks on its merge 48745490548 success (walks-stripe on that merge red, 48745490660, not app) |
| R1.80 PL-17 (questionnaire parts of ≤ 5 boxes) | #6405 | **PASS** (Works kept) | `runtime/check_pl17_grouping.ts` 27/27 ×2; `check_pl17_grouping_browser.ts` 22/22 ×2 |
| R1.80 PL-5 trust page extras | #6404 | **PASS** (Works kept) | `check_pl5_trust_extras.ts` 29/29 ×2; `check_ir8_trust_browser.ts` 40/40 ×2 |
| PL-1 case page under 2 s | #6435 / #6437 (proof), re-run after #6440 | **PASS** (Works kept) | `check_pl1_case_page_speed_browser.ts` 13/13 once (cloud container, not a quiet machine) — the restore wait from #6440 did not push it over |
| R1.101 CP1-STILLNEEDED part 1 | #6419 | **PASS** (Works kept) | `check_cp1_stillneeded.ts` 39/39; `check_cp1_stillneeded_browser.ts` 18/18 |
| R1.84 / R1.19 SA1-COUNTRY | #6422 | **PASS** (Works kept) | `check_sa1_country.ts` 26/26; `check_sa1_country_browser.ts` 15/15 ×2 on fresh copies. It was red twice in main-smoke [48740631816](https://github.com/expat-ready/xpatready/actions/runs/48740631816) (pr-suites part 19, step F6 "focus on the page's heading") on 07f4e95; green on main since. Watch as a flake |
| PL-20 (PR body to qa/reviews) | #6354 | PASS | `check_pl20_new_tab_guard.ts` 13/13; `check_pl20_same_tab_browser.ts` 48/48 |
| R1.5 PF-4bs-2s | #6351 | check PASS, row not scored (R1.5 gate) | `check_pf4bs_2s_account_two_step.ts` 7/7 |
| R1.5 | #6442, #6448 | **Not scored: gate not met** | Both PRs open (not merged) at 13:0x UTC; no deploy-smoke check 8 run and no staging-walk run on main to read (P-1003) |
| check_forms_c212_progress.ts flake (main ec9ab946) | — | Not reproduced | 54/54 three times in a row on one copy |

Not re-run by qa this round (no Built item of their own, or staging-only): #6393 and #6349 (R1.5 passkey on staging), #6350 (PF-4bp-su, scored 10 Dec), #6317 (PL-16b suites), #5864 (IR-2b seed names; covered by main's walks).

## Findings (reported here only, per the Lead's brief; no BUGS.md change)
* **QA-1075 can close on local evidence**; the Lead decides whether it waits for staging check 7.
* **UX (Minor, new, not filed):** on a local copy a signed-in Case officer's case page still says "Acting as Configuration author" and "(as Configuration author)" beside their own session, after clicks as well as after a reload. The session decides who acts (a), so the words are wrong, not the rights. Off local this simulated-person label should not show; not checked on staging.
* QA-622 second half (R1.3 (d)) stays open until IJ-3.

## Coverage
Not measured this round (c8 run skipped to stay inside the wave); last figure stands.

## Questions for the Lead
1. QA-1075: close on this local proof, or hold for deploy-smoke check 7 on staging?
2. The "Acting as Configuration author" label next to a real session: file as a UX row (screens), or fold into IJ-3?

## Suggestions
* Needed for the proof · Scaffolding: once #6442 and #6448 merge, start the next qa round on R1.5 from their first runs on main.

## Answers from the tech lead (Lead 2 on #6456, 11 Dec 18:5x IST)
1. QA-1075 closed on the local-copy proof (moved to `qa/BUGS-CLOSED.md`); a red deploy-smoke check 7 on staging reopens it.
2. The "Acting as Configuration author" label folds into IJ-3. Proposed for its Done when (BACKLOG.md is the Lead's file, P-314; staged in `qa/reviews/claude-qa-after-merge-20261211-w1.pr-comments.md`): a signed-in Case officer's case page names their own role, after clicks and after a reload.
