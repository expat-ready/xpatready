# Golden-journey scorecard, 13 Dec 2026 (2) (R1.GJ re-score; previous `golden-journeys-2026-12-13.md`)

**qa milestone golden-journeys re-score, all 15 journeys (lane tag W3-2).** Cloud qa copy, main **1ddfa8c570efa010a21b9eebd97997cdf302e536** (read 04:0x UTC, ~09:3x IST 13 Dec; #6691 merged). Started by Founder desk 2 for the current Lead (Lead 1) on the founder's words of 13 Dec. Live AI off, US$0. Nothing in the app or its tests was changed. The method is the same as the baseline's (P-606): a journey gets a verdict only when all its parts have merged. Every walk and check ran on its own isolated copy (never :4400), headless (a cloud copy has no display). The runners were the ones the earlier scorecards used: `run-gj.mjs` for the four packs, `walk.mjs` for each walk, `gate-b.mjs` (GATE_B_JOBS=1) for the acceptance packs, `run-suites.sh --only` for each check, and the check's own run line for `tests/qa/check_qa_6409_ij1_after_merge.ts`. Logs and recordings are kept on the qa copy only (`studio/var/gj/`, `studio/var/walks/`, `studio/var/suites/`).

**Main moved during the run** to c3c1ea62d (#6735, #6738, #6678, #6743). Those four merges touch only `product/` records and two pipeline tools (`select-suites.mjs`, `check-select-suites.sh`), with no app, engine or test file, so every verdict below holds on c3c1ea62d.

**CI on 1ddfa8c57:** the push run of pr-suites ("main-smoke", run [49064522048](https://github.com/expat-ready/xpatready/actions/runs/49064522048)) is **green**, 4/4 jobs. That run is the smoke set; the full 26-job set last ran on f49890085 (run 49019319926, green).

**Verdict, all 15 journeys: 5 pass · 3 part · 2 fail · 5 parts missing (GJ 5/15, unchanged in count).**
* Pass: GJ1, GJ4, GJ5, GJ6, GJ15. Every step was re-run here, and every step is green.
* Part: GJ2, GJ3, GJ8.
* Fail: GJ7, and GJ11 (fails on one copy).
* Parts missing: GJ9 (QA-622 still reproduces, and its fix is an open PR), GJ10, GJ12, GJ13, GJ14.
* Of the 5 merges the brief named, **RQ-03, CP1-PORTAL-SWITCH, AG11-DEACT and AG9-REQUEST** are on main, and their own checks are green here. Each of them completes one part of a "parts missing" journey, but none of those journeys yet has all its parts. **#6642** (STAGING-DEMO-FIRM) is not a journey part. #6632 (QA1076-DOOR, GJ11's fix) and #6660 (PL-22-K5) are still open, so no verdict changes.
* For the founder's A627 bar (15 passing before the demo video): **10 journeys still do not pass**. The shortest paths are below under "What each journey still needs".

## Moved since 13 Dec (1) (main f49890085, 5/15)

* **GJ10 is still parts missing, one part fewer.** CP1-PORTAL-SWITCH is on main (#6649): check_cp1_portal_switch 34/0, exit 0. CP1-PORTAL-TODO is now a build PR (#6716, open), and #6738 shaped its three doors as their own rows: CP1-PORTAL-Q, CP1-PORTAL-SIGN and CP1-PORTAL-PAY (ready, no PR).
* **GJ12 is still parts missing, one part fewer.** AG9-REQUEST is on main (#6571): check_ag9_request 23/23 and check_ag9_request_browser 21/21, each exit 0. AG11-DOCCHASE is the only part left: draft #6742 holds only its PR body.
* **GJ13 is still parts missing, one part fewer.** AG11-DEACT is on main (#6643): check_ag11_deact 13/0, exit 0. IJ-3 (#6564) is still open. AG1-LEAVER has a pushed branch (`claude/runtime-ag1-leaver`) but no PR.
* **GJ14 is still parts missing, one part fewer.** RQ-03 is on main (#6635): check_case_rq03_second_case 38/38, exit 0. The rest of RQ-07 is now its own row, RQ-07-P2 (shaped in #6738, no PR). SA1B-KEYDATES is PR #6741 (open).
* **GJ9 moves from part to parts missing.** No step changed. The 13 Dec (1) scorecard scored it "part" while its one red step, QA-622, has its fix in an open PR (IJ-3, #6564). By P-606 that is a part not merged, the same as GJ13, so it is now recorded that way. This is a change of wording, not of evidence (Question 3).
* **GJ2 stays part, and is closer.** j_20 was green in all three runs here (66/0, three times). The tech lead's bar on #6717 is "a pass only after j_20 is green twice in a row on main; fix QA-1085 (test-only) first". QA-1085's fix is not merged (branch `claude/runtime-qa1085-j20-race` holds only "lines for the Lead to post"), so GJ2 stays part (Question 1).
* **GJ8 stays part.** Its one missing row is now HUMAN-REVIEW-1 (shaped in #6738, no PR), and that row says "Should, optional, never a blocker" (Question 2).
* **QA-326 re-typed**, by the tech lead's answer 2 on #6717. It is now a Bug · Minor, with the two failing lines of `lib/setup_vv_m3.ts` named (S2w, S7a; `BUGS.md`).
* The others are unchanged: every step that was green before was re-run and is still green, and the same parts and bugs are missing where a journey did not pass.

## All 15 journeys (13 Dec (2), main 1ddfa8c57)

| # | Journey | Result | Evidence on 1ddfa8c57 (walk or check · PASS/FAIL · exit) | What the journey still needs · bug · open PR? |
|---|---|---|---|---|
| GJ1 | **Launch Canada** | **pass** | gate-b: C5.1 on the six 49/49 exit 0; C5.2 32/32 exit 0 (fixture, after setup_visitor_visa exit 0). check_sa1_country 26/26 exit 0. check_sa1_country_browser 16/16 exit 0. j_120 19/0, j_115 25/0, j_117 15/0, each exit 0. | none |
| GJ2 | **Sell and bill a firm** | **part** | j_19 24/0. **j_20 66/0, 66/0, 66/0** (three runs, each exit 0). j_21 17/0. j_22 12/0. check_sa4_taxnum 29/29. check_sa4_taxnum_browser 14/14. Each exit 0. Keyed: walks-stripe [49042630396](https://github.com/expat-ready/xpatready/actions/runs/49042630396) on 80f291668 (12 Dec 23:53 UTC): j_91 success, j_57 success. | **QA-1085** (Bug · Minor, j_20's own race) is still open. Its fix has **no PR**; branch `claude/runtime-qa1085-j20-race` holds only lines for the Lead to post. After it merges, j_20 must be green twice in a row on main (the tech lead's bar). |
| GJ3 | **Firm ready to work** | **part** | j_92 24/0. j_23 15/0. j_5 41/0. j_35 21/0. j_87 13/0. Each exit 0. check_ag7_importcase 23/23 exit 0. j_57 keyed: success in walks-stripe 49042630396. | Open cases cannot yet be imported through the screens: **AG18-CASE**, PR **#6661** (open). **QA-1069** (Gap · Major). MFA on staging is not walked (QA-622, QA-623). |
| GJ4 | **Enquiry to paid engagement** (rehearsal) | **pass** | `run-gj.mjs GJ4` on copy gj4 :4904 after demo-golden.sh's reset (exit 0): **10/10 steps, 221 PASS 0 FAIL, exit 0, 1687 s.** j_26 18/0 · j_29 27/0 · j_106 11/0 · j_37 21/0 · j_42 33/0 · j_53 21/0 · j_54 22/0 (stand-in signing rail) · j_56 17/0 · j_61 20/0 · j_72 31/0 [own copy]. | none. The keyed e-signature run is still walks-boldsign 47851161044 (7 Dec); the tech lead dispatches it once the Mac's disk recovers (#6717). |
| GJ5 | **Family case to decision** | **pass** | gate-b (fixture): C6.2-application-type 8/8, C6.4 30/30, C6.4-screen 17/17, C8.2 19/19, each exit 0. check_ag9_reject 17/17 exit 0. j_67 22/0. j_68 15/0. j_64 27/0. j_62 21/0. j_77 77/0. Each exit 0. | none on the path. Before each pack, lib/setup_vv_m3.ts ends 44/46 (exit 1), and each pack still passes: **QA-326**, now Bug · Minor, with S2w and S7a named. |
| GJ6 | **Money and trust** | **pass** | `run-gj.mjs GJ6` (copy gj6 :4906, reset exit 0): **6/6 steps, 265 PASS 0 FAIL, exit 0, 484 s.** check_fo7b_invoices 108/0 · j_58 25/0 · j_96 26/0 · j_111 18/0 [own copy] · check_fo7m_monthly_check 35/0 · check_fo7c2b_card_event 53/0. | none |
| GJ7 | **Employer and LMIA** | **fail** | j_98 12/0 exit 0 (corporate clients and employers; an LMIA case opens). | Recruitment evidence bundle first, then the signed offer, the worker hand-off, and the employer summaries (**QA-1072**). Rows: CS-98r-2 PR **#6665** (open). CS-98b draft **#6749** (body only). CS-98a is on main (#5845, the LMIA tables). CS-98c-e: no open PR. AG17-OFFER: no open PR. AG7-LINK: branch `claude/runtime-employer-link` (concept r1), no PR. CP1-EMPLOYER: no open PR. |
| GJ8 | **Privacy and rights** | **part** | j_28 48/0. j_34 19/0. j_85 21/0. j_105 22/0. j_86 27/0. j_88 26/0. Each exit 0. | Human review of an automated result: row **HUMAN-REVIEW-1** (shaped in #6738, "Should, optional, never a blocker"), **no PR** (**QA-1073**). |
| GJ9 | **Change and recovery** | **parts missing** | gate-b: C9.5 49/49 exit 0 (fixture). j_72 31/0 and j_61 20/0 (in GJ4's pack). j_97 12/0 (in GJ15's pack). check_fo7b_invoices 108/0 and check_fo7c2b_card_event 53/0 (in GJ6's pack). j_64 27/0. j_5 41/0. check_ij2_firm_from_platform 32/0 exit 0. **check_qa_6409_ij1_after_merge 28/31 exit 1**: step (d). After deactivation, the person's case reads still answer 200 (no reload, reload, and the old session through the API). | **Staff removed:** **QA-622** (Gap · Major) reproduces on 1ddfa8c57, with AG11-DEACT merged. Its fix, **IJ-3**, is PR **#6564** (open). |
| GJ10 | **Client portal** | **parts missing** | On main: CP1-UPLOAD-STATE, CP1-STILLNEEDED, CP1-PASSWORD, **CP1-PORTAL-SWITCH** (new). check_cp1_password 55/0 · check_cp1_password_browser 27/0 · check_cp1_stillneeded 39/39 · check_cp1_upload_state_browser 16/16 · **check_cp1_portal_switch 34/0**. Each exit 0. | parts missing: **CP1-PORTAL-TODO**, PR **#6716** (open). Its doors, shaped in #6738 with no PR: CP1-PORTAL-Q, CP1-PORTAL-SIGN, CP1-PORTAL-PAY. |
| GJ11 | **A form to an IRCC-ready PDF** | **fail on one copy** | `run-gj.mjs GJ11` (copy gj11 :4911, reset exit 0): 4/5 steps, **82 PASS 1 FAIL, exit 1, 835 s.** C7.1-application-type 12/0 · C7.2 11/0 · C7.6 27/0 · **C8.3 24/1** · C7.10-screen 8/0. The FAIL is C8.3-14 again: the client's read answers 409 (`clientRead: 409`), not 403. | **QA-1076** (Bug · Minor). Its fix, **QA1076-DOOR**, is PR **#6632** (open). |
| GJ12 | **Document rejected and asked again** | **parts missing** | On main: AG9-REJECT (check_ag9_reject 17/17, j_67 22/0) and **AG9-REQUEST** (new; check_ag9_request 23/23, check_ag9_request_browser 21/21). Each exit 0. | parts missing: **AG11-DOCCHASE**, draft **#6742** (PR body only, no code). |
| GJ13 | **Staff off-boarding** | **parts missing** | On main: IJ-1, IJ-2 (check_ij2 32/0), **AG11-DEACT** (new; check_ag11_deact 13/0). Each exit 0. check_qa_6409 28/31 (QA-622, see GJ9). | parts missing: **IJ-3**, PR **#6564** (open). **AG1-LEAVER**: branch `claude/runtime-ag1-leaver` ("a leaver's open work handed over in one request"), **no PR**. |
| GJ14 | **Renewal or extension** | **parts missing** | On main: **RQ-03** (new; check_case_rq03_second_case 38/38), RQ-04 (check_case_rq04_client_kind 17/17), RQ-07 part 1 (check_case_rq07_case_links 26/26). Each exit 0. | parts missing: **RQ-07-P2** (shaped in #6738, no PR). **SA1B-KEYDATES**, PR **#6741** (open). |
| GJ15 | **Firm data export on exit** | **pass** | `run-gj.mjs GJ15` (copy gj15 :4915, reset exit 0): **2/2 steps, 24 PASS 0 FAIL, exit 0, 390 s.** j_22 12/0 · j_97 12/0. | none |

## What each journey still needs (toward A627's 15)

* **One fix merged, then re-run:** GJ11 (#6632), GJ9 (#6564), GJ3 (#6661). GJ2 needs QA-1085's fix (no PR yet), then j_20 green twice in a row on main.
* **Last part open as a PR:** GJ12 (AG11-DOCCHASE, #6742, a draft with no code), GJ14 (SA1B-KEYDATES #6741, plus RQ-07-P2, no PR), GJ13 (IJ-3 #6564, plus AG1-LEAVER, branch only), GJ10 (CP1-PORTAL-TODO #6716).
* **Not built:** GJ8 (HUMAN-REVIEW-1, no PR) and GJ7 (the LMIA rows, mostly with no PR).

## Bugs

* **No new bug.** All the failures are the bugs already open: QA-622 (GJ9, GJ13), QA-1069 (GJ3), QA-1072 (GJ7), QA-1073 (GJ8), QA-1076 (GJ11) and QA-1085 (GJ2; its race did not show in 3 runs here, so it is still open).
* **QA-326 re-typed** Bug · Minor, with its two lines named (by the tech lead's answer 2 on #6717). **S2w**: the release check names no form line without a signer; it returns only a Forms warning about undecided IMM 5476 fields. **S7a**: `PUT /api/library/fees` answers "Cannot PUT" (the route does not exist).

## Questions for the tech lead

1. GJ2: j_20 was green 3 times out of 3 on 1ddfa8c57 here (and its race did not show), but QA-1085's fix has no PR. Your bar on #6717 asks for the fix first. Should someone take the fix as a test-only row (branch `claude/runtime-qa1085-j20-race` holds only lines for you to post), or does a green j_20 twice in a row in the nightly walks on main count without it?
2. GJ8's only missing row, HUMAN-REVIEW-1, is shaped as "Should, optional, never a blocker". Should GJ8 then count as **pass** on its six green walks, or does it stay part until HUMAN-REVIEW-1 merges? My recommendation is to keep it part, because the journey's own step is the human review.
3. GJ9: I have recorded it as "parts missing" (its fix, IJ-3 #6564, is unmerged), and no longer as "part", to match P-606 and GJ13. Do you agree? The count does not change either way.

## Not tested, and why

* **Headed walk:** a cloud lane has no display, so these are scripted person walks, headless.
* **Keys (Stripe, BoldSign):** these are not on lanes, so the keyed steps are read from GitHub runs on main.
* **Shared demo (:4400) and staging:** not walked. The demo is not served in this cloud copy, and staging is not reachable from a cloud lane.
* **Screenshots and traces:** kept on the qa copy only, because test images are git-ignored. The walks rewrote six committed PNGs under `screens/CS-D1u/`; they were restored and not committed.
