# qa capability R1.66 after #5540 (QA-893 fixed), 7 Dec 2026

Run: cloud qa lane, Opus 5.5 medium (P-930), for Lead 43. Started after #5540 (QA-893: a file still being checked now previews as "Checking for viruses…") merged at 04:06 IST as 21fae6369.
Tested on main **00a09e6994** (origin/main's head). Only fresh isolated copies, never :4400. Live AI off, no AWS call, US$0. Records only, no app code.

## Verdict

**R1.66 Virus scan; nothing served while scanning: Works** (was Partial). Both clauses are confirmed by screen, API and database.
**P-339 evidence:** walks run [47711179733](https://github.com/expat-ready/xpatready/actions/runs/47711179733), job 146277059052, walked j_66 on GitHub's runners on main 21fae6369 (#5540's merge): **16 PASS, 0 FAIL, exit 0** (walk-report comment on #5540).
Main's head 00a09e6994 differs from 21fae6369 only outside the file and scan path: the 31 studio files changed in between are system templates and records, and none is under `api/src/platform/files`, `web/src/runtime` or `tests/journeys/j_66.ts`. The push walk on the head (47713655715) planned no journey for that reason. The two local walks below ran on the head itself.

## What was run

| Check | Result |
|---|---|
| GitHub: walks 47711179733 on 21fae6369 (push, #5540's merge) | j_66 16/16, exit 0 |
| `node studio/tests/journeys/walk.mjs j_66` on main 00a09e6994, walk 1 (fresh copy) | 16/16, exit 0 |
| same, walk 2 (fresh copy) | 16/16, exit 0 |
| Earlier this round, on 44dc58110 (`2026-12-07-capability-R1.66.md`): check_pff3_gate / _scan / _state / _quarantine_notice | 57/57 · 51/51 · 21/21 · 23/23 |

Try 1 of the local walks did not start ("start the demo database first"): the container had restarted and the database cluster was down. `cloud-setup.sh` restarted it, and both walks then ran.

## R1.66 by clause (journey steps)

1. **"A file is not served until its scan is clean": confirmed.**
   - W1: a clean PDF uploaded on a checklist line is SCANNING. The line reads "Checking for viruses…", and the preview now says "Checking for viruses…" / "This file is still being checked. Try again in a minute." with **Try again** (was "could not be opened… Ask for it again", QA-893). The bytes answer 409.
   - W2: the scan job marks it CLEAN; after a reload the line shows no scan words, the preview draws the PDF, and the bytes answer 200.
2. **"An infected test file is held and named": confirmed.** W3: the EICAR test file, built at run time, is QUARANTINED. The line reads "Removed — infected file", the preview gives the same words with no Try again, the bytes answer 410, and the checklist API gives `scan: QUARANTINED`, `scan_words: "Removed — infected file"`.
3. **Next capability's first step (gate A):** W4 (R1.64, upload): the held line still offers Upload a file…, and a clean replacement uploads as the line's current file and is checked like any other. PASS. W5 at 1024 and 400 px, and W6: PASS.

The fix in #5540 (`web/src/runtime/document-preview.tsx`) matches the fix in the bug row: the preview recognises the gate's 409 by its problem type (`file-still-checking`), and any other 409 stays "could not open". Screenshots are taken locally in each walk's `journey-shots/` (qa PNGs are git-ignored; replay with `walk.mjs j_66`).

## Bugs

0 new (0 Blocker · 0 Critical · 0 Major · 0 Minor). **QA-893 closed:** fixed by #5540, moved to `qa/BUGS-CLOSED.md`.

## Not tested / follow-up

* The live GuardDuty scan through the app on staging is the founder's AWS step this morning (Lead 43, P-551). Neither clause needs it: both pass with the stand-in scanner behind `ScanPort`, and #5053's adapter suite (check_pff3_guardduty 58/58, 5 Dec) covers the tag read. If the live run shows a clean file not reading CLEAN, or the EICAR file not reading QUARANTINED through the app, qa rescores this row.
* R1 rows have no acceptance pack in the protected regression set (`works-set.mjs --list --milestone all` lists none), so the walk of j_66 on merge is what protects this row.

## Suggestions

* After the founder's staging run, attach its evidence to `qa/evidence/` beside the 5 Dec proof. *Later*, *Capability*.
