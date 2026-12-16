# Golden-journey scorecard, 13 Dec 2026 (R1.GJ re-score; previous `golden-journeys-2026-12-12.md`)

**qa milestone golden-journeys re-score, all 15 journeys.** Cloud qa copy, main **f49890085ff687b54d1e2ecd22d504d53ba928b4** (read 12 Dec 19:58 UTC, ~01:28 IST 13 Dec). Main's head after #6682 merged (19:13 UTC; #6682 = e4e0d42ab, then #6625). Started by the Founder desk for the current Lead, founder pre-approved (12 Dec 23:55 IST). Live AI off, US$0. Nothing in the app or its tests was changed. Method as in the baseline (P-606): a journey gets a verdict only when all its parts have merged. Every walk and check ran on its own isolated copy (never :4400), headless (a cloud copy has no display). The runners were the ones the walks job uses (`walk.mjs`, `run-gj.mjs`), `gate-b.mjs` for the acceptance packs, or the check's own run line with run-suites' `tsx --tsconfig studio/api/tsconfig.json`.

**pr-suites on f49890085:** **green**: run [49019319926](https://github.com/expat-ready/xpatready/actions/runs/49019319926), 26/26 jobs success, completed 13 Dec 00:31 UTC. It sat queued about 4.5 hours behind GitHub's runner backlog. The local walks ran in that time on the same commit, and these verdicts are recorded only after the run went green.

**Verdict, all 15 journeys: 5 pass · 4 part · 2 fail · 4 parts missing (GJ 5/15, unchanged in count).**
* Pass: GJ1, GJ4, GJ5, GJ6, GJ15 (every step re-run green on f49890085).
* Part: GJ2, GJ3, GJ8, GJ9.
* Fail: GJ7, and GJ11 (fail on one copy).
* Parts missing: GJ10, GJ12, GJ13, GJ14.
* Of the fixes the brief named: **GJ2's** (QA-1066) is proved green, but j_20 now holds GJ2 (QA-1085, a race in the walk). **GJ3's** (AG7-IMPORTCASE) is green, and AG18-CASE is still open. **GJ10's part** (CP1-PASSWORD) is green, and two parts are still open. No journey changed verdict.

**Moved since 12 Dec 11:12 IST (5/15):**
* **GJ2 part → part (new reason).** The keyed Stripe step is green again: walks-stripe run [48957663362](https://github.com/expat-ready/xpatready/actions/runs/48957663362) on main 944383147 (the QA-1066 merge, #6562): **j_91 success, j_57 success**. No walks-stripe run since, because no later merge touched its paths. QA-1066 is closed. What holds GJ2 now is **j_20** (seat limit, plan change), red on main in 2 of 3 runs here: 62 PASS 4 FAIL, then 66/0, then 62/4. The cause is in the walk, not the product (**QA-1085**, below). Recommendation: count GJ2 as pass once j_20 is green twice in a row (Question 1).
* **GJ3 stays part, narrower.** AG7-IMPORTCASE is on main: check_ag7_importcase 23/23 exit 0 (an imported case is marked imported, bound to today's release, and its values wait for an officer's confirm). Open cases still cannot be imported through Settings › Import: AG18-CASE is PR #6661, not merged. QA-1069 stays open, now naming AG18-CASE only.
* **GJ10 stays parts missing, one part fewer.** CP1-PASSWORD is on main: check_cp1_password 55/0 exit 0, check_cp1_password_browser 27/0 exit 0. CP1-PORTAL-TODO is not built (#6627 merged only its two questions), and CP1-PORTAL-SWITCH is PR #6649, not merged.
* **GJ14 stays parts missing, one part fewer.** RQ-04 and RQ-07 part 1 are on main (#6563, #6636; #6682 made their checks pass together). RQ-03 is PR #6635, not merged. RQ-07 has only part 1 merged. SA1B-KEYDATES has no merge.
* The others are unchanged: every step re-run green where it was green, and the same missing parts and bugs where it was not.

## All 15 journeys (13 Dec, main f49890085)

| # | Journey | Result | Evidence on f49890085 (walk or check · PASS/FAIL · exit) | Still missing · bug |
|---|---|---|---|---|
| GJ1 | **Launch Canada** | **pass** | gate-b: C5.1 on the six 49/49 exit 0; C5.2 32/32 exit 0 (fixture, after setup_visitor_visa exit 0). check_sa1_country 26/26 exit 0. check_sa1_country_browser 16/16 exit 0. j_120 19/0, j_115 25/0, j_117 15/0, each exit 0. | none |
| GJ2 | **Sell and bill a firm** | **part** | j_19 24/0. **j_20 62/4 exit 1, then 66/0 exit 0, then 62/4 exit 1** (QA-1085). j_21 17/0. j_22 12/0 (in GJ15's pack). check_sa4_taxnum 29/29 exit 0. check_sa4_taxnum_browser 14/14 exit 0. Keyed: walks-stripe 48957663362 on 944383147, j_91 success, j_57 success. | j_20 is flaky on main (**QA-1085**, Bug · Minor, the walk's own race). QA-1066 closed. |
| GJ3 | **Firm ready to work** | **part** | j_92 24/0. j_23 15/0. j_5 41/0. j_35 21/0. j_87 13/0. j_57 keyed: success in walks-stripe 48957663362. **check_ag7_importcase 23/23 exit 0.** | Open cases cannot be imported by screens: **AG18-CASE** (#6661, open), **QA-1069** (Gap · Major, open). MFA on staging is not walked (QA-622, QA-623). |
| GJ4 | **Enquiry to paid engagement** (rehearsal) | **pass** | `run-gj.mjs GJ4` on copy gj4 :4904 after demo-golden.sh's reset (exit 0): **10/10 steps, 221 PASS 0 FAIL, exit 0, 1817 s.** j_26 18/0 · j_29 27/0 · j_106 11/0 · j_37 21/0 · j_42 33/0 · j_53 21/0 · j_54 22/0 (stand-in signing rail) · j_56 17/0 · j_61 20/0 · j_72 31/0 [own copy]. | none. The keyed e-signature run is still walks-boldsign 47851161044 (7 Dec); row GJ4-BOLDSIGN. |
| GJ5 | **Family case to decision** | **pass** | gate-b (fixture): C6.2-application-type 8/8, C6.4 30/30, C6.4-screen 17/17, C8.2 19/19, each exit 0. check_ag9_reject 17/17 exit 0. j_67 22/0. j_68 15/0. j_64 27/0. j_62 21/0. j_77 77/0. | none on the path. lib/setup_vv_m3.ts still ends 44/46 (exit 1) before each pack, and each pack passes (12 Dec's Question 2, still open). |
| GJ6 | **Money and trust** | **pass** | `run-gj.mjs GJ6` (copy gj6 :4906, reset exit 0): **6/6 steps, 265 PASS 0 FAIL, exit 0.** check_fo7b_invoices 108/0 · j_58 25/0 · j_96 26/0 · j_111 18/0 [own copy] · check_fo7m_monthly_check 35/0 · check_fo7c2b_card_event 53/0. | none |
| GJ7 | **Employer and LMIA** | **fail** | j_98 12/0 exit 0 (corporate clients and employers; an LMIA case opens). | Recruitment evidence bundle first, then signed offer, worker hand-off, employer summaries. Rows CS-98a-e, AG17-OFFER, AG7-LINK and CP1-EMPLOYER have no merge (**QA-1072**). |
| GJ8 | **Privacy and rights** | **part** | j_28 48/0. j_34 19/0. j_85 21/0. j_105 22/0. j_86 27/0. j_88 26/0. Each exit 0. | Human review of an automated result: row GJ8-HUMANREVIEW is still a DRAFT (**QA-1073**). |
| GJ9 | **Change and recovery** | **part** | gate-b: C9.5 49/49 exit 0 (fixture). j_72 31/0 and j_61 20/0 (in GJ4's pack). j_97 12/0 (in GJ15's pack). check_fo7b_invoices 108/0 and check_fo7c2b_card_event 53/0 (in GJ6's pack). j_64 27/0. j_5 41/0. check_ij2_firm_from_platform 32/0 exit 0. **check_qa_6409_ij1_after_merge 28/31 exit 1**: step (d), after deactivation the person's case reads still answer 200, with or without a reload. | **Staff removed:** QA-622 (Gap · Major) reproduces on f49890085. Its fix, **IJ-3**, is PR #6564, not merged. |
| GJ10 | **Client portal** | **parts missing** | On main: CP1-UPLOAD-STATE, CP1-STILLNEEDED, **CP1-PASSWORD** (check_cp1_password 55/0, check_cp1_password_browser 27/0). check_cp1_stillneeded 39/39, check_cp1_upload_state_browser 16/16, each exit 0. | parts missing: **CP1-PORTAL-TODO** (not built), **CP1-PORTAL-SWITCH** (#6649, open). |
| GJ11 | **A form to an IRCC-ready PDF** | **fail on one copy** | `run-gj.mjs GJ11` (copy gj11 :4911, reset exit 0): 4/5 steps, 82 PASS 1 FAIL, exit 1. C7.1-application-type 12/0 · C7.2 11/0 · C7.6 27/0 · **C8.3 24/1** · C7.10-screen 8/0. The FAIL is C8.3-14: the client's read answers 409 ("More than one firm"), not 403. | **QA-1076** (Bug · Minor, open). This time it shows in C8.3-14; on 11 Dec it showed in C7.6-10b and C7.6-18. Its fix, QA1076-DOOR, is PR #6632, not merged. |
| GJ12 | **Document rejected and asked again** | **parts missing** | On main: AG9-REJECT (check_ag9_reject 17/17, j_67 22/0). | parts missing: **AG9-REQUEST** (#6571, open), **AG11-DOCCHASE** (no merge). |
| GJ13 | **Staff off-boarding** | **parts missing** | On main: IJ-1, IJ-2 (check_ij2 32/0). | parts missing: **IJ-3** (#6564, open), **AG11-DEACT**, **AG1-LEAVER** (QA-622, see GJ9). |
| GJ14 | **Renewal or extension** | **parts missing** | On main: RQ-04 (#6563), RQ-07 part 1 (#6636). check_case_rq04_client_kind 17/17 exit 0, check_case_rq07_case_links 26/26 exit 0. | parts missing: **RQ-03** (#6635, open), the rest of **RQ-07**, **SA1B-KEYDATES**. |
| GJ15 | **Firm data export on exit** | **pass** | `run-gj.mjs GJ15` (copy gj15 :4915, reset exit 0): **2/2 steps, 24 PASS 0 FAIL, exit 0.** j_22 12/0 · j_97 12/0. | none |

## Bugs

* **New: QA-1085** (Bug · Minor; GJ2, R1.91 / SA-4-56). j_20's plan-change step W9 races its own background checkpoint load (row in `BUGS.md`).
* **Closed: QA-1066.** j_91 is green on main in walks-stripe run 48957663362 (944383147, #6562), with no later run on its paths. The row has moved to `BUGS-CLOSED.md`.
* **Still open on the journeys:** QA-622 (GJ9, GJ13), QA-1069 (GJ3, now AG18-CASE only), QA-1072 (GJ7), QA-1073 (GJ8), QA-1076 (GJ11).

## Questions for the tech lead

1. GJ2's only red step is j_20 W9-W10. The walk starts `/demo/load configured` at the top and awaits it only at W10. The checkpoint's step 120 opens the family case in the same firm, so W9's lower plan (0 active individual cases) is refused whenever the load gets there first. This happened in 2 of 3 runs here; the baseline's runs were green. My recommendation: count GJ2 as **pass** once j_20 awaits the load before W9 (or counts the cases it finds) and is green twice in a row on main. Do you agree, or should GJ2 count as pass now, on the product steps alone?
2. 12 Dec's Question 2 still stands: `lib/setup_vv_m3.ts` ends 44/46 before every gate-b pack on the fixture, and each pack still passes.
3. GJ4's keyed e-signature evidence is still from 7 Dec (row GJ4-BOLDSIGN). A walks-boldsign dispatch on main needs the Lead or the founder, because a cloud lane cannot dispatch it.

## Not tested, and why

* **Headed walk:** a cloud lane has no display, so these are scripted person walks, headless.
* **Keys (Stripe, BoldSign):** not on lanes. The keyed steps are read from GitHub runs on main.
* **Shared demo (:4400) and staging:** not walked. The demo is not served in this cloud copy, and staging is not reachable from a cloud lane.
* **French:** out of scope (English only at launch).
* **Screenshots and traces:** kept on the qa copy only (`studio/var/gj/`, scratch walk folders), because test images are git-ignored.
