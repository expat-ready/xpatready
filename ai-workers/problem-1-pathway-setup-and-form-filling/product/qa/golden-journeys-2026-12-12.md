# Golden-journey scorecard, 12 Dec 2026 (R1.GJ re-score; baseline `golden-journeys-2026-12-11.md`)

**qa milestone golden-journeys re-score.** Cloud qa copy, main **c1c5d42b06aee8fc180667a556d9533801363c72** (read 12 Dec 05:09 UTC, ~10:39 IST). Brief: `night/briefs/2026-12-12-gj-rescore.md` on lead/2026-12-12 (Lead 6). Live AI off, US$0. Nothing in the app or its tests was changed. The method is the baseline's (P-606): a journey is scored only when all its parts have merged. Every walk and check ran on its own isolated copy (never :4400), headless (this cloud copy has no display), with the runner the walks job uses (`walk.mjs`, `run-gj.mjs`) or the check's own run line.

**Since the baseline, merged:** SA1-COUNTRY #6422 (+ #6517), SA4-TAXNUM #6423, AG9-REJECT #6420, IJ-2 #6464, and the j_68 fix 03bebd111 (QA-1071).

**Verdict, all 15 journeys: 5 pass · 4 part · 2 fail · 4 parts missing.**
* Pass: GJ1, GJ4, GJ5, GJ6, GJ15.
* Part: GJ2, GJ3, GJ8, GJ9.
* Fail: GJ7, GJ11.
* Parts missing: GJ10, GJ12, GJ13, GJ14.

**Moved since 11 Dec:** GJ1 part → **pass** (QA-1067 closed). GJ5 part → **pass** (QA-1070 and QA-1071 closed). GJ2 stays part: its tax-invoice step is now green (QA-1068 closed), but the keyed Stripe walk j_91 is still red (QA-1066). GJ9 stays part: IJ-2 is in, but a deactivated staff member still works cases on a local copy (QA-622; the fix is IJ-3). GJ12 and GJ13 are still parts missing. GJ4's rehearsal on the demo build passed every step, exit 0.

## Re-walked journeys (12 Dec, main c1c5d42b0)

| # | Journey | Result | Evidence: walk or check · PASS/FAIL · exit | Still missing · bug |
|---|---|---|---|---|
| GJ1 | **Launch Canada.** Packs authored → second-person approval → publish → activate Canada (no firm before a released pack) | **pass** | C5.1 49/49 exit 0 (an author submits, the expert ticks, a different person approves and releases). C5.2 32/32 exit 0, after setup_visitor_visa 15/15. j_120 19/0 exit 0. j_115 25/0 exit 0. j_117 15/0 exit 0. **check_sa1_country 26/26 exit 0:** activate without a released pack → 409 NO_PUBLISHED_RELEASE; Support → 403; sign-up for a Draft CA, or for US → 422 "This country is not open for sign-up"; activate with a release → 200 Active with one audit line; sign-up while Active → 202; a firm's session cannot change Canada. **check_sa1_country_browser 16/16 exit 0:** by keyboard only, the Owner activates Canada: "Canada is active", focus on the page heading. C5.1 and C5.2 ran on their fixtures (the baseline ran C5.1 on the six). | none. QA-1067 closed. |
| GJ2 | **Sell and bill a firm.** A firm on a plan → Stripe subscription with tax invoice → seat limit → failed payment → hold → recovery | **part** | j_19 24/0 exit 0. j_20 66/0 exit 0. j_21 17/0 exit 0. j_22 12/0 exit 0. **check_sa4_taxnum 29/29 exit 0, check_sa4_taxnum_browser 14/14 exit 0:** the firm records its GST/HST and QST numbers, and both parties' details print on our invoice ("not given", or the not-registered declaration). Unconfirmed: no counsel. walks-stripe run 48845938286 on main 9bab7e04f (the SA4-TAXNUM merge): **j_91 failure**, j_57 success. | **Stripe subscription (keyed):** j_91 is red on main, in every walks-stripe run since 8 Dec (the newest is 48845938286). **QA-1066** (Bug · Major, open). Tax invoice: QA-1068 closed. |
| GJ4 | **Enquiry to paid engagement** (the frozen demo journey): a rehearsal on the demo build | **pass** (rehearsal) | `run-gj.mjs GJ4` on copy gj4 :4904, from demo-golden.sh's reset (exit 0). **10/10 steps, 221 PASS 0 FAIL, exit 0, 1599 s.** Steps: j_26 18/0 · j_29 27/0 · j_106 11/0 · j_37 21/0 · j_42 33/0 · j_53 21/0 · j_54 22/0 · j_56 17/0 · j_61 20/0 · j_72 31/0 [own copy]. It ran at 9595b49f4, which is main c1c5d42b0 plus one qa report line; app and tests are identical. Screenshots: one per step, on the qa copy (index below). | none. The keyed e-signature walk is still from 7 Dec (walks-boldsign 47851161044, success on ba9befcf5; no newer run on main). |
| GJ5 | **Family case to decision.** Family intake → documents **rejected and re-uploaded** → review → filing recorded → milestones → decision → closure | **pass** | C6.2-application-type 8/8 exit 0. C6.4 30/30 exit 0 and C6.4-screen 17/17 exit 0 (gate-b, fixture). **j_67 22/0 exit 0:** W8, by screens, the officer's reject is refused without a reason, then Rejected with it on the line. **check_ag9_reject 17/17 exit 0:** RJ4, the client's own link shows Still needed with the reason; RJ5, a new file brings the line back to Received; RJ6, the officer accepts it, one audit line each. **j_68 15/0 exit 0** (review: "Read by" shows the officer). C8.2 19/19 exit 0 (filing recorded; gate-b, fixture). j_64 27/0 exit 0. j_62 21/0 exit 0. j_77 77/0 exit 0 (submission number, decided, withdrawn, closed, reopened). | none on the path. QA-1070 and QA-1071 closed. The client's re-upload is proved through the API and the client's own link (check RJ4-RJ5), not by a screens walk. Note: lib/setup_vv_m3.ts ended 44/46 (exit 1) before each gate-b pack, and every pack after it passed (Question 2). |
| GJ9 | **Change and recovery.** Rule update leaves open cases unchanged → interrupted signing or payment recovers once → **staff removed** → audit export verifies | **part** | check_ij2_firm_from_platform 32/32 exit 0 (IJ-2: the case side reads firms and people from the platform tables). j_5 41/0 exit 0 (a removed member is locked out of the platform routes). Other steps unchanged from the baseline (C9.5, j_72, j_61, j_64, j_97). **tests/qa/check_qa_6409_ij1_after_merge.ts: 28 PASS 3 FAIL, exit 1.** Step (d): after deactivation the person's case reads still answer 200, with or without a reload. | **Staff removed:** a deactivated Case officer keeps working the case on a local copy (QA-622, Gap · Major, open; it reproduces on c1c5d42b0). Fix row: **IJ-3** (x-actor refused outside Local), not merged. |
| GJ12 | **Document rejected and asked again** | **parts missing** | On main: AG9-REJECT (#6420; green above under GJ5). | parts missing: **AG9-REQUEST, AG11-DOCCHASE** (no merge on main). |
| GJ13 | **Staff off-boarding** | **parts missing** | On main: IJ-1 (#6409), IJ-2 (#6464; check_ij2 32/32). | parts missing: **IJ-3, AG11-DEACT, AG1-LEAVER** (QA-622 open, see GJ9). |

## Not re-walked this round (verdicts from the baseline)

The brief named only the journeys above. Their rows have not changed since 11 Dec.

| # | Result | Why it stands |
|---|---|---|
| GJ3 | part | Open cases cannot be imported (QA-1069, rows AG18-CASE, AG7-IMPORTCASE). Staff with MFA is not walked on staging (QA-622, QA-623). |
| GJ6 | pass | Pack GJ6 (3 walks, 3 checks), baseline a11b22c34; the walks run nightly. |
| GJ7 | fail | Recruitment evidence bundle first (QA-1072; CS-98a-e, AG17-OFFER, AG7-LINK, CP1-EMPLOYER). |
| GJ8 | part | Human review of an automated result (QA-1073; Unconfirmed: no counsel). |
| GJ10 | parts missing | CP1-PORTAL-TODO, CP1-PASSWORD. |
| GJ11 | fail on one copy | QA-1076: every step is green alone (row QA1076-DOOR shaped, not merged). |
| GJ14 | parts missing | RQ-03, RQ-07, SA1B-KEYDATES. |
| GJ15 | pass | Pack GJ15 (j_22, j_97). j_22 was re-run today, 12/0 exit 0. |

## GJ4 rehearsal: screenshots for the demo script (DEMO-SCRIPT, #6510)

The rehearsal saved one screenshot per walk step: 388 frames in all, plus a trace per walk. They stayed on the qa copy, because test images under `qa/` are git-ignored (.gitignore) and cloud copies are lost. The same frames come back recorded from Actions › walks with `journeys="j_26 j_29 j_106 j_37 j_42 j_53 j_54 j_56 j_61 j_72"`: artifact `walk-<j>-<sha>`, folder `steps/`, one shot per PASS (Question 4). Frames named below by their walk's step label: For the demo:
* Scene 3 (lead → prospect): j_29 W1, W3, W7 (the duplicate warning, then the end at R1.30's first step); j_42 W9 (Engage as Individual starts one prospect).
* Scene 4 (retainer out): j_53 W0 (the Owner uploads the starter template), W2 (an empty fee blocks Send on its field), W5 ("Sent version 3"). j_61 W8 shows the retainer with "Code s. 24(3): 26 of 26 items" checked (Unconfirmed: no counsel).
* Scene 5 (sign and pay): j_54's frames run on the stand-in signing rail (no BoldSign key on lanes). The script says "Do not film any Stand-in chip".
* Scene 6 (case opens): j_72 W7 (the client's page after Convert).
* j_106 (the explained assessment) is an API-only walk: its frames are a recorded list, not a screen. The demo script has no assessment scene, so nothing changes there.
* check_demo_script.ts: 7 passed, 0 failed, exit 0 on c1c5d42b0.

## Questions for the tech lead

1. GJ2 can only pass when j_91 is green again (QA-1066). Is a walks-stripe dispatch on main planned before the Go/No-Go? Is any row open for the hosted portal's cancel step?
2. `acceptance/lib/setup_vv_m3.ts` ended 44/46 (exit 1) before C6.4, C6.4-screen and C8.2 under gate-b. Each pack still passed. Should qa file this as a setup Bug, or is it a known wobble?
3. GJ4's keyed e-signature evidence is still the 7 Dec walks-boldsign run. Should someone dispatch walks-boldsign on main before the 13 Dec demo?
4. For the demo-script frames, please dispatch walks.yml on main with GJ4's ten walk ids (above). A cloud lane cannot dispatch it, and the qa copy's frames are not kept in git.

## Not tested, and why

* **Headed walk:** no display on a cloud lane, so the walks are scripted person walks, headless.
* **Keys (Stripe, BoldSign):** not on lanes. Read from GitHub runs on main.
* **Staging:** not reachable from a cloud lane.
* **French:** out of scope (English only at launch, as in the baseline).
* **Phone width:** only where a walk's own file sets it.
