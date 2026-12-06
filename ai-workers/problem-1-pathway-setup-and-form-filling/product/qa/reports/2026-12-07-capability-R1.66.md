# qa capability R1.66 re-walk (virus scan), 7 Dec 2026

Run: cloud qa lane, Opus 5.5 medium (P-930). Asked by Lead 43 and started by Founder desk 2. Why now: #5272 (journey j_66) merged on main (6778d518c) after the last score.
Tested on main **44dc581107** (origin/main's head at the start; it holds #5272). Only fresh isolated copies, never :4400. Live AI off, no AWS call, US$0. Records only, no app code.

## Verdict

**R1.66 Virus scan; nothing served while scanning: Partial (unchanged).** Both clauses are still confirmed (by screen, API and database, using the stand-in scanner). It is not Works for two reasons:
1. **P-339 not met: j_66 is red on main on GitHub.** Walks run [47643967088](https://github.com/expat-ready/xpatready/actions/runs/47643967088) walked j_66 on #5272's merge 6778d518c: **15 PASS, 1 FAIL, exit 1** (walk-report comment on #5272). The job shows "success" only because walks on push are `continue-on-error`. The FAIL is **QA-893** (Major, screens, still open). No app change since 6778d518c touches it: `web/src/runtime/document-preview.tsx:44` still matches only the 409 message "Checking for viruses…", while the gate answers "Still being checked".
2. **The live AWS half is still missing**, as #5053 named it: on staging, the app's `GuardDutyScan` reading one clean file as CLEAN and the EICAR file as QUARANTINED. No new evidence since `qa/evidence/2026-12-05-R1.66-guardduty-live-proof.md`, which shows the bucket tag only. A cloud lane cannot run this (no account, no key).

No walk was dispatched on main's head: the code j_66 tests has not changed since the push walk, which already fails on QA-893. Another run would cost runner time and show the same FAIL. Dispatch one after the QA-893 fix merges.

## What was run (main 44dc581107)

| Check | Result |
|---|---|
| `node studio/tests/journeys/walk.mjs j_66` (recorded walk, own copy, headless 1440 / 1024 / 400 px inside the journey), walk 1 | 15/16, exit 1, 297 s |
| same, walk 2 (fresh copy) | 15/16, exit 1 |
| `run-suites.sh --only` check_pff3_gate / _scan / _state / _quarantine_notice | 57/57 · 51/51 · 21/21 · 23/23 (exit 0) |
| GitHub: walks 47643967088 on 6778d518c (push, #5272's merge) | j_66 15/16, exit 1 (QA-893) |
| GitHub: walks 47686607087 on 44dc58110 (push) | j_66 not in plan (no change to it) |

Both local walks fail the same step: J-66 W1, the preview of a file still being checked. Evidence: `{"stateA":"SCANNING","words1":" · Checking for viruses…","pv1":{"state":"refused","said":"The file could not be opened. It may be damaged, or it changed since it was uploaded. Ask for it again."}}`. This is QA-893, failing the same way in both walks (no flakiness).

## R1.66 by clause (journey steps)

1. **"A file is not served until its scan is clean": confirmed.** W1: a clean PDF goes SCANNING on its checklist line. The line reads "Checking for viruses…", and the document's bytes answer 409. W2: the scan job marks it CLEAN; after a reload the line shows no scan words, the preview draws the PDF, and the bytes answer 200. The on-screen fault is in the preview's words (QA-893), not in what is served.
2. **"An infected test file is held and named": confirmed.** W3: a PDF holding the EICAR test string, built at run time, is QUARANTINED. The line reads `File: j66-eicar-….pdf · Removed — infected file` in the danger colour. The preview says "Removed — infected file" with no Try again. The bytes answer 410. The checklist API gives `scan: QUARANTINED`, `scan_words: "Removed — infected file"`.
3. **Next capability's first step (gate A):** W4 (R1.64, upload): the held line still offers Upload a file…, and a clean replacement uploads as the line's current file and is checked like any other. PASS. W5 at 1024 and 400 px, and W6: PASS.

Screenshots are taken locally in each walk's `journey-shots/` (w1-checking, w2-clean-preview, w3-held-named, w3-held-preview, w4-reupload, w5-1024, w5-400). qa PNGs are git-ignored; replay with `walk.mjs j_66`.

## Bugs

0 new (0 Blocker · 0 Critical · 0 Major · 0 Minor). Still open: **QA-893** (Bug, Major, screens). Re-confirmed on 44dc581107, twice. It blocks the green walk.
Seen again but not filed (by design, the 5 Dec report's observation; AG-9-21): once its only file is quarantined, the line keeps "Received" and the person's count says "2 of 3 received".

## Not tested

* The live GuardDuty half (staging deploy; no AWS access from a cloud lane).
* A headed walk on a display. The journey ran headless with its own screen sizes; no new screen was involved.

## Lead 43's answer (by Founder desk 2, 7 Dec)

The live GuardDuty check on staging is the founder's AWS step on the morning of 7 Dec (P-551; the push comes at 09:00 IST). Everything that runs on main and in CI is scored above. **Neither clause needs the live scan:** both pass on main with the stand-in scanner. R1.66 is therefore Partial with **two** missing parts, not one: (a) the red j_66 walk on main (QA-893, a screens fix, nothing the live scan changes) and (b) the live GuardDuty half. main b386eedbb (re-checked after the answer) changes records only since 44dc58110, so the scores stand. No question is open.

## Suggestions

* After QA-893 merges, run `/run walks j_66` (or dispatch walks.yml on main with journeys="j_66"), then rescore. *Needed for the proof*, *Capability*.
