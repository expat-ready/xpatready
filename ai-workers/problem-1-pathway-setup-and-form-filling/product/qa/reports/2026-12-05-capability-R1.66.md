# qa capability R1.66 (and QA-860 retest), 5 Dec 2026

Run: cloud qa lane, Opus 5.5 medium, started by the desk for Lead 31. Tested on main **4b96ed1bce** (holds #5053, merged 59a07ef26, and #5218, merged 4d8d0b5d2). Isolated copies only (:4474, :4475), never :4400. Live AI off, US$0, no AWS call.
Duplicate check: no open qa PR names R1.66 (open qa PRs: #5245, #5219, #5217, #5176, #5044, #5038, #4987).

## Verdict

* **R1.66 Virus scan; nothing served while scanning: Partial (unchanged).** Both clauses now confirmed locally (clause 2 was `not`), by screen and API, on the local store's stand-in scanner. All PF-F3 code parts are merged: (1)-(3) port, job and gate; (4) quarantine event and Owner notice; (5) scanner-down alert (#4947); (6) state words; and the real adapter, GuardDuty's tag read behind `ScanPort` (#5053).
  **Missing for Works:**
  1. **Journey j_66**, and its green walks run on main's head on GitHub's runners (P-339). `tests/journeys/j_66.ts` does not exist. The new qa check below is a ready base for it.
  2. **The live AWS half, as #5053 named it:** after deploy to staging, one clean file reads CLEAN and the EICAR file QUARANTINED, through the app's `GuardDutyScan` on the staging account. The 5 Dec ~12:0x IST proof (`qa/evidence/2026-12-05-R1.66-guardduty-live-proof.md`, P-921) showed only the AWS side: plan Active and EICAR tagged `THREATS_FOUND` on the bucket. It ran before the adapter existed. Not runnable from a cloud lane (no account, no key).
* **QA-860 (R1.102, "/" opens the find box after an in-app move): Fixed, closed** (moved to `qa/BUGS-CLOSED.md`). R1.102 stays Works.

## What was run (main 4b96ed1bce)

| Check | Result |
|---|---|
| `tests/qa/check_r166_infected_held_named.ts` (new, this PR), copy r166 :4475 | 6/6, twice |
| `tests/qa/check_qa818_case_document_scan_gate.ts` (QA-818's, closed 3 Dec) | 4/4 |
| `run-suites.sh --only`: check_pff3_guardduty | 58/58 |
| check_pff3_scan / _gate / _scanner_down / _quarantine_notice / _state | 51/51 · 57/57 · 27/27 · 23/23 · 21/21 |
| check_qa860_find_slash_tabs (#5218's) | 6/6 |
| `tests/qa/check_qa860_find_slash_after_nav.ts` on a fresh copy qa860 :4474 | 3/3, twice (S2 was FAIL) |
| j_102 on GitHub: walks run 47559810567, job 145798345594, main 4d8d0b5d2 | 20/20, exit 0 (7 FAIL on nightly 47493440539) |

## R1.66 by clause

1. **"A file is not served until its scan is clean": confirmed.** A clean PDF uploaded on the tus rail's STAFF door for a checklist line goes SCANNING, then CLEAN, and is served (200). While SCANNING the gate answers 409 "Still being checked" (QA-818's check A). The rule is covered by the gate and scan suites above.
2. **"An infected test file is held and named": confirmed.** A PDF holding the EICAR string (built at run time) is QUARANTINED. Its bytes answer **410** `file-removed-unsafe` "Removed: unsafe file". The checklist API gives `scan: QUARANTINED`, `scan_words: "Removed — infected file"`. **By screen** as user-O (the case officer) on `/cases/<id>`, Documents, the line "Passport information page copy" reads `File: r166-eicar-….pdf · Removed — infected file`, in the danger colour. Screenshot taken locally (qa PNGs are git-ignored, .gitignore:80); reproduce with `SHOT=<path>` on the check. No page error.

#5053's evidence, read: the PR names GD1-GD8 (43/43 at b1df16213). Later rounds added GD9-GD11, and the suite now has 58 checks, all green here. The mutation results (no tag means CLEAN, a final ERROR retried, a late PENDING counted every time) and the CDK tests (215/215, the task role reads tags on the documents bucket only) are in the PR body. They were not re-run here.

## Bugs

0 new (0 Blocker · 0 Critical · 0 Major · 0 Minor). Closed: **QA-860**.

## Observations (not filed; by design, AG-9-21 and `reupload-ask.ts` rule 2)

* Once its only file is quarantined, the line keeps "Received" (green) and the count reads "2 of 3 received". The file name stays a link that answers 410. Staff see "Removed — infected file" beside it. The rule is written on purpose: the line keeps its state, and the person is asked by email to upload the file again. A reader of the badge alone could still take the line as done. See suggestion 2.

## Not tested

* The live S3/GuardDuty path (missing part 2 above). Clients' own words ("Uploaded ✓" / "Removed: this file could not be kept…") on the link page: not walked by screen this round; check_pff3_state covers the words by API.
* 400 / 1024 px and 200% zoom of the held line. Coverage (c8) and graph were not re-run: a one-capability round with no app change of mine.

## Questions for the Lead

1. Who writes j_66, and on which lane? Recommendation: the runtime lane, from `tests/qa/check_r166_infected_held_named.ts`: clean served, EICAR held, the line's words by screen, ending at the next capability's first step (the person's re-upload on their link, R1.64).
2. The staging run through the app (clean file CLEAN, EICAR QUARANTINED, read by `GuardDutyScan`): which desk window is it in, and who records it? Recommendation: the same Founder desk CloudShell flow as P-921, with the evidence added to `qa/evidence/`. qa then moves R1.66 when j_66 is also green on GitHub.

## Suggestions

1. *Needed for the proof · Capability:* j_66 as above.
2. *Later · Capability:* a line whose current file is quarantined shows a "Needs a new file" badge, or drops out of the "received" count, and the file name is no longer a link. This needs a product ruling against AG-9-21 ("the line keeps its state").
3. *Later · Scaffolding:* #5053 question 2 (deny `s3:PutObjectTagging` on the documents bucket to all but GuardDuty's role) still matters to the live half's trust. Nobody else should be able to write `NO_THREATS_FOUND`.
