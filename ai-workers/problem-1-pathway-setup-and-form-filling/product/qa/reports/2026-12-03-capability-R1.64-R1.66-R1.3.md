# qa E — capability R1.64, R1.66, R1.3 (3 Dec 2026, ~08:xx IST)

**Verdict: none of the three moves to Works. All stay Partial with named missing parts (P-606). One red on main (j_64 W2, a test race: QA-817, fixed here) and one new Gap that a person can now reach (QA-818: a case document is served while scanning and after quarantine).**

Run: cloud qa lane E, started by Lead 4 on the founder's word (A581), reported to Lead 5. Opus 5.5 medium (P-788), live AI off, no priced call, US$0. Main **c4f09d6d2** (after #4484 CS-D1 part 2 at d7f20625a and #4660 PF-4bs 3a). Isolated copies on :4471-:4473 only, each started and stopped in the same command; the shared demo :4400 is not running in this cloud container, so there was no read-only walk there (QA-13 not done).

## 1. The red on main first: j_64 (R1.64)
* Walks on push d7f20625a (#4484's merge): run [47008894519](https://github.com/expat-ready/xpatready/actions/runs/47008894519), job "walk j_64": **19/20, exit 1**. The failing step is "R1.64 W2: one plat_file row (SCANNING, the original's sha256) and one new document version" — `{"files":[0,1],"docs":[0,1]}`. The counts are right; the state part is not.
* Cause: R1.66 part 1 (#4583, the scan job SCANNING → CLEAN) merged after #4484 last walked on its branch (walks 46832074901 and 46572109818, 20/20). The scan job now sometimes judges W1's file before W2 reads it.
* Proof here on c4f09d6d2, two fresh copies with the check unchanged: run 1 **19/20** (W2 FAIL; afterwards `plat_file`: CLEAN 2, SCANNING 3), run 2 **20/20** (SCANNING 4, CLEAN 1). This is a race, not an app fault (`j64_run{1,2}.txt`, `j64_run{1,2}_scan_state.txt`).
* Fix (test only, `tests/journeys/j_64.ts` W2): accept SCANNING or CLEAN with the original's sha256, and print the state read. **20/20 twice** (run 3 read CLEAN, run 4 read SCANNING: `j64_fixed_run{3,4}.txt`). Rated **QA-817** (Bug · Major: a red pack on main; P-339).

## 2. R1.64 — upload that resumes after a dropped connection: **Partial, parts missing: CS-D1 part 3**
* Merged since the last score: CS-D1 part 2 #4484 (STAFF door with a checklist line, CLIENT_LINK door, on the tus rail). j_64 W7 and W8 pass by API: a cut after the first half resumes from the server's offset; stored once; the repeated finish answers the same file id; another firm or another person's line gives 404 with nothing staged.
* Missing for a person: **CS-D1 part 3**. `web/src/runtime/checklist.tsx` and `link-page.tsx` still post a one-shot multipart upload; neither uses `web/src/lib/resumable-upload.ts`. Only the staff Other-documents door resumes by screen (W1, W5 Pixel 7, W6 keyboard at 1024 px, axe clean). Under QA-803's ruling, every door counts, so no verdict.
* Screens: the walk's own shots and video are in artifact `walk-j_64-d7f20625a21f532ddd60a37f8cd19c0ed16f271b` of run 47008894519 (qa/**/*.png is git-ignored, so local shots are not committed).
* Clauses: c1 `not`, c2 `confirmed`.

## 3. R1.66 — virus scan; nothing served while scanning: **Partial, parts missing**
* No PF-F3 part merged since 574b11c9c (only a32bde7d1, PF-11's export behind the gate). check_pff3_gate **57/57** and check_pff3_scan **51/51**, both twice.
* **New QA-818 (Gap · Major).** #4484 made a person's case upload write a `plat_file` row (SCANNING) and a `case_document` at once. The document's reader (`case-documents.ts` `bytesOf`, also used by the preview) still reads the file from disk with no scan gate, because CS-D1 part 1 ("the two readers" through `FilesPort`, brief line 33) is not merged: `case_document` has no `storage_key`. New check `tests/qa/check_qa818_case_document_scan_gate.ts` (2/4 twice, `qa818_run{1,2}.txt`):
  * a clean PDF read at once (state SCANNING) → **200 with the PDF** (expected 409 "Still being checked");
  * a PDF holding the EICAR test string → the scan marks it QUARANTINED within seconds, then the read gives **200 with all 708 bytes** (expected 410 "Removed: unsafe file").
* Missing parts: CS-D1 part 1 (readers through the gate), PF-F3 (4) the `file.quarantined` event and the Owner's notice, (5) the scanner-down alert, (6) the state words, the real scan adapter, CS-D1 part 3 DW9 ("Removed — infected file", the re-upload ask). There is no journey j_66.
* Clauses: c1 `not`, c2 `not` (held in plat_file, still served).

## 4. R1.3 — walls between firms: **Partial, parts missing: CS-W2 cases 3b and later, CS-W3 later parts, CS-W4**
* No wall part merged since e298580f5. check_pf12_walls **110/110**, check_csw2_cases **21/21**, check_csw3_firm_scope **48/48**, each twice (`check_*_run{1,2}.txt`).
* Probe on a fresh copy (`r13_probe_case_id_tables.txt`): 33 public tables have `case_id`, and **none** has row-level security enabled or forced. Forced is on 6 tables only: fo_client_update, fo_portal_activity_event, money_credit_entry, money_invoice, money_trust_entry, money_trust_request. Seven `case_id` tables still have no `firm_id`: answer_check, answer_snapshot, checklist_line, document_review, entered_section, form_instance, read_value. The cross-firm gate for the case side (CS-W4) is not built.
* Clauses: c1 `not`, c2 `not`.

## Bugs
0 Blocker · 0 Critical · **2 Major** · 0 Minor, both new: **QA-817** (j_64 W2 race, red on main; fixed on this PR, test only) and **QA-818** (case document served while scanning or quarantined).

## Coverage
c8 was not run this round: no Works claim, and the API was unchanged except by #4484 and #4660. No floor was read.

## Not tested
* Headed walks: none, because there is no display in this container. Every by-screen step here is the j_64 Playwright pack (1440 px, 1024 px keyboard, Pixel 7).
* The shared demo :4400 (not running here).
* The c8 coverage run.
* CI on main c4f09d6d2: no ci run on that head was found in the runs listed, and I did not read further, to save the GitHub budget.

## Questions for the Lead
1. QA-817 rests on the W2 fix in this PR. Please have walks j_64 run on main after it merges (a cloud lane cannot dispatch it), so P-339's green run exists.
2. QA-818: the CS-D1 brief says PF-F3's gate must not be switched on for case keys before part 2 merges. Part 2 has merged with the readers still on disk, so is CS-D1 part 1 (the readers) next, before part 3?

## Suggestions
* **j_66** (a journey for R1.66: upload, "Checking…", no preview or download while scanning, EICAR becomes "Removed — infected file") — *Needed for the proof*, *Capability*.
* A guard so any journey reading `scan_state` accepts the scan job's states — *Later*, *Scaffolding*.
