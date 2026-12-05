Title: runtime: R1.66 — PF-F3 part 5: the scanner down 10 minutes raises one alert and tells each waiting firm's Owners once

Shared contract: `ports/notifications.ts` (one kind `files-scanner-down`, added lines only, as the file allows). No migration.

## What and why
R1.66 (a file is not served until its scan is clean), BACKLOG PF-F3 item (5) (map row 66; SA-8-36): "Scanner down for more than 10 minutes (Sample): one `AlertPort` alert to the engineer and one Owner notice". Batch 5's "the file stays `SCAN_PENDING` for staff (never `CLEAN`), with the base's alert" is this alert.

## Plan (as built)
* `ScanJob` rule 6 (`api/src/platform/files/scan/scan-job.ts`): the scanner is down from its first ERROR answer (any reason but `not_found`: a file gone from the store is the file's fault, not the scanner's) until its next CLEAN or INFECTED answer. Each minute's sweep calls `checkScannerDown()`: once down `SCANNER_DOWN_MS` (10 min, Sample) with files waiting (SCANNING or SCAN_PENDING), one `job_stuck` alert through AlertPort (rule `PF-F3.scanner_down`, queue `platform.files.scan`, count = waiting firms; ids only, no firm named) and one NotificationPort notice to each active Owner of each waiting firm (kind `files-scanner-down`, item the firm, group FIRM_AND_CONNECTIONS, as part 4's question 5 recommended). Once per outage; a firm whose notice cannot be written is tried on the next sweep (P-607), the alert is not raised twice. Nothing waiting when the 10 minutes pass: nobody is told and the outage is forgotten.
* The outage memory is the process's own, as StuckCheck's (Lead B ruling 3, 15 Nov). The scan job is bound only on the local store (one process) until the GuardDuty adapter lands; the adapter's PR revisits this if the deployment's two tasks run it.
* `scan.bypass.ts`: a second declared use, `job:platform.files.scanner_down` (firm ids only, per-firm lines), so the sweep's own use keeps its narrow reason.
* `#tellOwners` now takes the kind and item, shared by rules 5 and 6.
* The bell (`web/.../notifications/contract.ts`): "New files are waiting: the virus check is not answering"; a firm item is already pageless. No new screen.
* Part 6 (the state words, `GET /api/platform/files/state`) follows as its own PR.

## Done when (each a pass and a fail test, `tests/check_pff3_scanner_down.ts`)
* DS1 the scanner answering ERROR: at 9 minutes nothing; at 10 minutes one job_stuck alert (queue, count, no firm id) and one notice per active Owner of the waiting firm (item the firm, FIRM_AND_CONNECTIONS); the file SCAN_PENDING, never CLEAN.
* DS2 once per outage: sweeps at 11, 12 and 30 minutes, no second alert, no second notice, a read notice stays read.
* DS3 other firms see nothing: firm B with no waiting file gets no notice; firm B's own scope reads none.
* DS4 the scanner answering again ends the outage; a new 10-minute outage alerts again, once (the notice is marked unread again, never a second row).
* DS5 ERROR `not_found` never counts as the scanner down.
* DS6 nothing waiting at 10 minutes: no alert, no notice, the outage forgotten.
* DS7 a firm whose notice fails is told on the next sweep; no second alert; the alert counts both firms.
* DS8 the bell's words; a firm item has no page; an unknown kind still reads "Something needs you".
* DS9 no NotificationPort bound: the alert is still raised, nobody is told.
* DS10 an outage is over once no ERROR has come for longer than the last retry's wait (SCANNER_QUIET_MS, 17 min): a new upload hours after the scanner came back unseen tells nobody (review I1).
* DS11 a second outage with no scan answered in between raises its own alert (break M1).
* DS12 a firm whose files did not fail in this outage (left SCAN_PENDING by an earlier one) is not counted or told.
Stop rule: stop after 3 tries on any one failing check, then a "Question for the tech lead".

## Checks and results
* `check_pff3_scanner_down.ts` 27/27 at f76eba47a (exit 0); DS10-DS12 fail on 99122a175 (checked: 23 passed, 4 failed).
* Unchanged and green: check_pff3_scan 51/51, check_pff3_quarantine_notice 23/23, check_pff3_gate 57/57, check_pf18np_port 11/11, check_pf18n_notifications 34/34, check_pf18a_notifications 72/72, check_pff2_uploads 52/52, check_bypass_uses 52/52, check_pf12b_doors 33/33.
* `tests/qa/check_qa1_release_bypass.ts` fails its "control" line on this branch and on the base alike (a combination's release refuses for 17 numbers without a source entry): pre-existing, not touched here.
* Mutation: the sweep not calling `checkScannerDown` fails 9 of 22 (DS1, DS2, DS4, DS6, DS7, DS9).
* `typecheck.mjs` (12 GB heap, as CI): no new type errors (15 known), exit 0. `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0. `count-any.mjs`: 413 = base.
* `module-cards.py tree`: the new row file `MODULE.rows/PF-F3e.md` resolves; the one FAIL (`MODULE.rows/PF-121.md` naming `features/case-at-risk.ts`) is on the base too.
* `run-suites.sh --changed` selects every suite (`ports/notifications.ts` is shared), so per `/next` §4 only the touched files' suites ran here; the PR's GitHub check runs the rest.

Docs read: none (no new library API)
Duplicate check: read origin/main 8bfbfcf94; PF-F3 parts 1 (#4583), 2a (#4610), 3 and 4 (#4764) merged; no `scanner_down` or `files-scanner-down` on main; no open PR on PF-F3 part 5; PF-F3g (#4883, the GuardDuty plan in CDK) touches `deploy/cdk/` only, no shared file.
Card unchanged: the module's items for this part are in its row file `api/src/platform/MODULE.rows/PF-F3e.md` (P-712).

On the demo: nothing to click: the stand-in scanner on the local store never goes down. The test drives it on the fake clock.
Cost: US$0 (no live AI, no paid service, no AWS call).

## Review
* Round 1 on 99122a1757dd4aea90beca115e8763c7c2edf1dd: reviewer **Changes** (I1: an outage ended only on a successful scan, so a firm could be told hours after recovery; nit: re-check the outage after the query); breaker **Changes** (M1: a second outage with no scan in between never alerted; m1-m6). Fixed in f76eba47a: an outage also ends after SCANNER_QUIET_MS with no ERROR and counts and tells only the firms whose files failed in it; the check re-reads the outage after its query (nit, m1) and marks each firm before telling it (m5); DS10-DS12 written to fail first.
* Round 2 on f76eba47abfc350a4768720a8e7a947c387384f9: reviewer **Approve** (0 Important; nit: a final retry more than a minute late splits one outage into two, noise only); breaker **Approve** (no Blocker or Major; r2-m1 the same late-retry split, r2-m2 a long outage with uploads more than 17 min apart alerts once per upload, r2-m3 a CLEAN arriving mid-notice does not stop the loop). Files: product/screens/PF-F3e/review.md and break-report.md. None can make a file CLEAN, cross firms or put firm data in an alert; left as questions 3-6 below, not changed after the Approve.

## Questions for the tech lead (my recommendation in each)
1. Group FIRM_AND_CONNECTIONS (part 4's question 5): the scanner is a firm-wide service, like a disconnected payment account; recommend keeping it, a one-line change if the Lead rules NEEDS_YOU.
2. A file SCAN_PENDING after its last retry because a hook or notice failed (part 4's question 3) is not the scanner down and raises nothing here; recommend a separate row if the Lead wants it alerted.

3. Noise from the 17-minute quiet rule (reviewer nit, r2-m1, r2-m2): nothing probes the scanner, so sparse uploads or a late last retry can give one alert and notice per burst. Recommend a follow-up that widens the quiet margin to the last retry wait plus 10 minutes and adds a scanner probe once the GuardDuty adapter lands.
4. m2: a throwing AlertPort loses that outage's alert (logged; Owners still told). Recommend the alert-wide retry policy decide it (PF-23), not this part.
5. m3 / m4: one unreadable file (`read_failed`, `scan_threw`) counts as down, and a scanner failing 3 in 4 never alerts. Recommend the GuardDuty adapter's PR name its per-file reasons (excluded like `not_found`) and the Lead rule whether "down" includes "mostly failing".
6. m6: the outage memory is the process's (Lead B ruling 3); after a restart, files past their retries never start an outage. Recommend a row for rescanning files left SCAN_PENDING after an outage (also the reviewer's question 3).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRC44hkxfHKcXjZFCW
