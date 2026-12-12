Title: qa: milestone golden-journeys re-score 12 Dec — 5 pass · 4 part · 2 fail · 4 parts missing; GJ1 and GJ5 now pass; GJ4 rehearsal 10/10 exit 0 (main c1c5d42b0)

Records only (R1.GJ): `product/qa/golden-journeys-2026-12-12.md`, four bugs moved from `qa/BUGS.md` to `qa/BUGS-CLOSED.md` on retest (QA-1067, QA-1068, QA-1070, QA-1071), and this body. No app code, no tests, no tools. Live AI off, US$0. Brief: `night/briefs/2026-12-12-gj-rescore.md` (lead/2026-12-12, Lead 6). This branch builds on #6565's in-progress commit (the opener opened #6565 from it, and Mergify queued it). If #6565 merges first, this PR adds only the finished records.

## What
* **GJ1 Launch Canada: part → pass.** SA1-COUNTRY: check_sa1_country 26/26 exit 0, check_sa1_country_browser 16/16 exit 0; C5.1 49/49, C5.2 32/32, j_120, j_115, j_117 green.
* **GJ5 Family case to decision: part → pass.** AG9-REJECT: j_67 22/0 (W8 reject by screens), check_ag9_reject 17/17 (re-upload and accept). j_68 15/0 (QA-1071 fixed). C6.2, C6.4, C6.4-screen, C8.2, j_64, j_62, j_77 green.
* **GJ2: part.** The tax invoice is green (check_sa4_taxnum 29/29, browser 14/14), but keyed j_91 is still red on main (walks-stripe 48845938286; QA-1066).
* **GJ9: part.** check_ij2 32/32 and j_5 41/0 are green, but check_qa_6409_ij1_after_merge is 28 PASS 3 FAIL, exit 1: a deactivated staff member still works cases on a local copy (QA-622; fix IJ-3).
* **GJ12 and GJ13: parts missing.** AG9-REQUEST and AG11-DOCCHASE; IJ-3, AG11-DEACT and AG1-LEAVER.
* **GJ4 rehearsal on the demo build:** run-gj.mjs GJ4, 10/10 steps, 221 PASS 0 FAIL, exit 0. Frames are indexed by demo scene in the scorecard. check_demo_script is 7/0, exit 0.

## Questions for the tech lead
Four, in the scorecard:
1. A walks-stripe dispatch for QA-1066.
2. setup_vv_m3.ts ends 44/46 before packs that pass.
3. A walks-boldsign dispatch on main before the 13 Dec demo.
4. A walks.yml dispatch of GJ4's ten walks, for the demo-script frames (test images under qa/ are git-ignored).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSFs3Mk7QSH3VL8489
