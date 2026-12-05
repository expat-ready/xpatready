# qa H — capability R1.64, R1.66, R1.3, R1.75: the gap list (3 Dec 2026, ~10:xx IST)

**Verdict: none of the four moves. All stay Partial, with their missing parts named below (P-606). No part of any of the four merged between qa E's run (c4f09d6d2) and main's head 52d3f0203, and no open pull request builds one, so nothing was re-scored. Of the two Majors: QA-817 is closed (green on GitHub). The other was filed as QA-818 by qa E, and lane D also used that number, so it is now QA-819. It still fails on main and has no BACKLOG row of its own.**

Run: cloud qa lane H. Started by Lead 5 to replace qa E, which was stopped after its verdicts merged in #4690. Opus 5.5 medium (P-788), live AI off, no priced call, US$0. Main **52d3f0203**. One isolated copy (`qah`, :4473), started and stopped in the same command. The shared demo :4400 does not run in this cloud container, so there was no read-only walk.

## Nearest parts first (for the Lead starting builders)
| # | Part | Unblocks | Lane | Waits on | Open PR |
|---|---|---|---|---|---|
| 1 | **CS-D1 part 1**: the case store and **both readers** (`case-documents.ts` and `case-checklist.ts` `bytesOf`) go through `FilesPort`'s gate, `storage_key` + `firm_id` on `case_document` (brief `design/briefs/CS-D1.md` §Part 1) | QA-819 (Major) · R1.66 · R1.64 | runtime | nothing (PF-F2, PF-F3 1-3, PF-F4 on main) | none |
| 2 | **CS-D1 part 3**: checklist and link-page doors on `web/src/lib/resumable-upload.ts`, and DW9 ("Removed — infected file", the re-upload ask) | R1.64 (last part) · R1.66 | screens | CS-D1 part 1 if the brief's order holds (see Question 2) | none |
| 3 | **PF-F3 (4)-(6)**: `file.quarantined` event and the Owner's notice, scanner-down alert, state words; then **the real scan adapter** (P-624/Q6) | R1.66 | runtime | PF-18n (Owner notice), PF-23 (`AlertPort`) | none |
| 4 | **R1.75 p3**: PF-29e hand-over and CS-T1's queue, Take it and hand-over (`shape-r175.md`) | R1.75 | runtime | PF-4b (on main) | none |
| 5 | **R1.75 p4 then p5**: PF-29f `/tasks` screen; record Tasks panels, the Deactivate hand-over, j_75 | R1.75 (last parts) | screens | p3 (p5 waits on p4) | none |
| 6 | **CS-W2 `answers`, `evidence`, and the cases parts after 3a**, then **CS-W3 part 2 fix-ups and part 3**, then **CS-W4** | R1.3 | runtime (schema baton) | `evidence.prisma` waits on CS-D1 (part 1 above); `answers.prisma` waits on CS-D1b | none |

Open PRs read: all 58 open on GitHub at ~10:xx IST. None names CS-D1, PF-F3, CS-W2/3/4, PF-29e/f, CS-T1 or these R1 ids. The only branch with an R1.3 suite is #4574, a qa records PR.

## R1.64: upload that resumes after a dropped connection (Partial)
*Done when:* a dropped upload resumes where it stopped (tus) on every door, and a finished file is stored once.
* On main: PF-F2 parts 1-2 (the rail, `resumable-upload.ts`), CS-D1u (the Other-documents door, resumable by screen), CS-D1 part 2 #4484 (the STAFF door with a checklist line and the CLIENT_LINK door on the rail, by API).
* **Missing:**
  * **CS-D1 part 1.** `git grep storage_key` on `prisma/schema/evidence.prisma` and `storeCaseFile` in `api/src` both find nothing.
  * **CS-D1 part 3.** `web/src/runtime/checklist.tsx` and `link-page.tsx` do not import `resumable-upload`; only `other-documents.tsx` does. Under QA-803, every door counts.
* **QA-817 closed.** #4690's W2 fix (test only) is green on GitHub's runners: walks [47029682920](https://github.com/expat-ready/xpatready/actions/runs/47029682920), job walk j_64, **20/20** on ce049f8e7, where W2 read SCANNING. Moved to `qa/BUGS-CLOSED.md`. The walks run on 52d3f0203 (47031149778) skipped j_64 because nothing it covers changed.

## R1.66: virus scan; nothing served while scanning (Partial)
*Done when:* a file is not served until its scan is clean, and an infected test file is held and named.
* On main: PF-F3 (1) `ScanPort` with a fake, (2) the scan job (#4583), (3) the gate inside `FilesPort` (#4610).
* **Missing:**
  * PF-F3 (4): the `file.quarantined` event and the Owner's notice.
  * PF-F3 (5): the scanner-down alert.
  * PF-F3 (6): the state words.
  * The real scan adapter.
  * **CS-D1 part 1**, so that case documents are read through the gate.
  * CS-D1 part 3 DW9.
  * **Journey j_66**: it does not exist on main.
* **QA-819 (Gap · Major), qa E's QA-818 renumbered, still open.** On a fresh copy of 52d3f0203, `tests/qa/check_qa818_case_document_scan_gate.ts` scored **2/4 twice**:
  * a case document read while its file is SCANNING → **200 with the PDF** (expected 409);
  * after the scan QUARANTINED an EICAR test file → **200 with all 708 bytes** (expected 410).
  * Evidence: `2026-12-03-capability-R1.64-R1.66-R1.3-R1.75-qaH/qa818_case_doc_run{1,2}.txt`.
* **Test note:** the isolated copy must be started with `PLATFORM_IDENTITY=local`. Without it, the check's sign-in gets 403 LOCAL_SIGN_IN_OFF and the check stops at setup (seen on the first try; that output was overwritten by the runs above). `start.sh` sets that variable and `isolated.sh` does not.

## R1.3: walls between firms (Partial)
*Done when:* with two firms, every PF/FO table and every case-side table refuses a read and a write of the other firm's row at the database, even for a query with no firm filter, and the cross-firm test is a merge-queue gate.
* On main: PF-12 (the PF/FO walls and their gate); CS-W1 parts 1-2; CS-W2 `links`, `filings`, `review`, `submission` and cases up to 3a (#4590); CS-W3 parts 0 and 1 (the context and the census).
* **Missing:**
  * **CS-W2 `answers`**: `answer_snapshot`, `entered_section`, `form_instance`.
  * **CS-W2 `evidence`**: `answer_check`, `checklist_line`, `document_review`, `read_value`. These are the 7 `case_id` tables with no `firm_id` (qa E's probe; no schema change since).
  * **CS-W2 cases after 3a.**
  * **CS-W3 part 2 fix-ups**: none of `fill-case.ts`, `review-rounds.ts`, `case-documents.ts` or `case-checklist.ts` calls PF-12's `withFirm`.
  * **CS-W3 part 3**: background runs, loaders, `tools/`.
  * **CS-W4**: FORCE row-level security on none of the case-side tables; no `check_csw4_walls.ts`; no case-side gate.
* No wall code changed since qa E's run on c4f09d6d2, so qa E's 110/110, 21/21 and 48/48 (twice each) still stand. They were not rerun.

## R1.75: tasks: My Tasks, Unassigned, handover (Partial)
*Done when:* My Tasks, Unassigned and handover work on screen and through the API.
* On main: shape parts p1 (PF-29a/b), p2 (PF-29c 2b and 2c, PF-29d and the CS-T1 hosts 2a, including `case-tasks-host.ts` `unassignedCases`). The API is solid (qa lane A, 2 Dec).
* **Missing:**
  * **p3**: PF-29e hand-over; CS-T1's queue, Take it and hand-over. There is no `open-tasks` route on main.
  * **p4**: PF-29f `/tasks`. There is no `web/src/modules/platform/tasks/` folder.
  * **p5**: the record panels, the Deactivate hand-over and `tests/journeys/j_75.ts`.
* The concept (r2.1, approved 22 Nov) and the shape are ready, so a builder can start p3 now.

## Bugs
0 Blocker · 0 Critical · 1 Major open (**QA-819**, renumbered, not new) · 0 Minor new. **QA-817 closed.**
* **Records fix:** main's `qa/BUGS.md` had two QA-817 rows (qa E's and lane D's, the same bug) and two QA-818 rows (qa E's case-document Gap and lane D's j_20 flake). Both QA-817 rows are removed (closed). Lane D's QA-818 keeps its number. qa E's row is now QA-819.
* qa F's open branch `claude/qa-f-capability` carries a BUGS.md without qa E's rows, so its next merge of main will conflict there. Keep main's rows.

## Coverage, suites
No c8 run and no suites rerun: nothing these rows touch changed, and there is no Works claim. CI on 52d3f0203 was not read, to save the GitHub budget (LR-174).

## Not tested
* Headed walks: this container has no display.
* The shared demo :4400.
* A re-walk of j_64 locally: GitHub's green run stands (P-339).

## Questions for the tech lead
1. **The two Majors and BACKLOG.** QA-817 needs no row: it was a test fix and is now closed. QA-819 has no BACKLOG row, and CS-D1's row does not name it. Should CS-D1 part 1 carry "closes QA-819"? It is the only fix. *Recommended: yes, and start it first (table row 1).*
2. **Order of CS-D1.** Part 2 merged before part 1, so the readers are still on disk. Should part 1 go next, before part 3? *Recommended: yes. Part 3 makes more doors write case files that the ungated readers would serve.*
3. **`isolated.sh` and the local sign-in.** Should `isolated.sh` default `PLATFORM_IDENTITY=local`, as `start.sh` does? qa checks that sign in through `/api/platform/session/local` fail at setup without it. *Later · Scaffolding.*

## Suggestions
* **j_66** (upload, "Checking…", nothing served while scanning, EICAR shown as "Removed — infected file"). *Needed for the proof · Capability.* Repeats qa E's suggestion; still not built.
* **`j_75`** with the parts-missing header, so gate A has a recording from p4 onwards. *Later · Scaffolding.*
