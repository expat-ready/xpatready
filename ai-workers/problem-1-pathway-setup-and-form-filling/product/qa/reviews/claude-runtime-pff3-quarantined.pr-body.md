Title: runtime: R1.66 — PF-F3 part 4: a quarantined file tells its door and the firm's Owner once

Shared contract: `ports/notifications.ts` (one kind `file-quarantined`, one item kind `file`, added lines only, as the file allows). No migration.

## What and why
R1.66 (a file is not served until its scan is clean; an infected test file is held and named), BACKLOG PF-F3 part 4 (map row 66; AG-9-21, SA-8-36): when the scan quarantines a file, the uploader's door is told so the case side can ask again, and the firm's Owner gets one notice.

## Plan (as built)
* `ScanJob` (`api/src/platform/files/scan/scan-job.ts`), rule 5: in the one transaction that moves the file to QUARANTINED and writes its one `file.quarantined` event, the door's new `onQuarantined(tx, event)` runs with the event's own payload, then each **active Owner** of the file's firm gets one NotificationPort notice (kind `file-quarantined`, group NEEDS_YOU, item `{ kind: "file", id }`; ids only). The existing conditional update makes it once per file; the firm's own scope and firm id keep other firms out. A notice or hook that fails rolls the quarantine back (SCAN_PENDING, retried, like a failed `onClean`), so a file is never quarantined untold.
* `UploadDoorRegistration.onQuarantined` (`files/uploads/doors.ts`): optional, so no door changes. The case doors (CS-D1's lane) can use it to re-request; this PR edits no case-document file.
* `features/platform-files.ts`: the scan job is given the optional `NOTIFICATION_PORT` (the same `{ token, optional: true }` form `client-money-trust.ts` uses).
* The bell (`web/.../notifications/contract.ts`): "A file was removed as unsafe"; `file` is pageless (no "can no longer be opened" line). No new screen.
* Parts 5 (scanner-down alert) and 6 (state words) follow as their own PRs.

## Done when (each a pass and a fail test, `tests/check_pff3_quarantine_notice.ts`)
* DQ1 the EICAR file writes exactly one `file.quarantined` event and one notice per active Owner of its firm; a clean file writes neither and no `onQuarantined`.
* DQ2 the job run twice at once and once more: one state change, one event, one notice per Owner, one `onQuarantined`.
* DQ3 other firms see nothing: firm B's Owners get no notice; firm B's own scope reads no row; firm B running the job on firm A's file changes nothing.
* DQ4 `onQuarantined` gets the event's payload inside the transaction (reads QUARANTINED); a throwing hook rolls back (SCAN_PENDING, no event, no notice) and the retry quarantines once.
* DQ5 only active Owners: a Case Officer, an ended Owner grant and a deactivated Owner are not told.
* DQ6 a notice that cannot be written rolls the quarantine back; with no port bound the event is still written and nobody is told.
* DQ7 the bell's words and pageless `file`; an unknown kind still reads "Something needs you".
* DQ8 the feature injects the optional NOTIFICATION_PORT and a job built by it tells the Owners.
* DQ9 an Owner who switched off in-app NEEDS_YOU notices gets none (the port's rule, AG-16 §3.3); the quarantine still commits and the other Owner is told.
Stop rule: stop after 3 tries on any one failing check, then a "Question for the tech lead".

## Checks and results
* `check_pff3_quarantine_notice.ts` 21/21 twice at 2c0b35c10, 23/23 at 703c248d0 (exit 0); `check_pff3_scan.ts` 51/51 and `check_pff3_gate.ts` 57/57 unchanged.
* The touched files' suites, all exit 0: check_pf18np_port 11/11, check_pf18n_notifications 34/34, check_pf18n2_lead_notices 32/32, check_pf18a_notifications 72/72, check_ports_events 31/31, check_pff2_uploads 52/52, check_pff1b_bind 33/33, check_pff4_file_type 78/78.
* `typecheck.mjs` (12 GB heap, as CI): no new type errors (15 known), exit 0; `module-cards.py tree` and `pr` exit 0.
* Mutation: removing the `#tellOwners` call fails 9 of 21 (DQ1, DQ2, DQ3, DQ4, DQ5, DQ6, DQ8).
* `graph.mjs --check` exit 0; `count-any.mjs` 415 = base.
* `run-suites.sh --changed origin/main..HEAD` chose 552 suites (`ports/notifications.ts` is shared), so per `/next` §4 only the touched files' suites ran here; the PR's GitHub check runs the rest.

Docs read: none (no new library API; Nest's optional inject form is already used in this app)
Duplicate check: read origin/main fb3168220; PF-F3 parts 1 (#4583), 2a (#4610) and 3 merged; no reader of `file.quarantined` and no `file-quarantined` kind on main; no open PR on PF-F3 part 4; CS-D1's branch (case-document readers) not touched.

On the demo: nothing to click yet: upload the EICAR test string on a staff upload at :4400 once CS-D1's doors read through the gate; the Owner's bell then shows "A file was removed as unsafe".
Cost: US$0 (no live AI, no paid service). Context share: about 35%.

## Review
* Round 1 (screen-reviewer, Opus, on 2c0b35c1095c0e301e40f31d47fe70b4c91fe788): **Approve**, 0 Important, 3 Nits, all fixed in 703c248d0: (1) the NEEDS_YOU switch is stated in the rule comment and the row page, and tested (DQ9); (2) a scan job built without NotificationPort logs `scan_job_no_notifications` once at start; (3) DQ5's name says the deactivated-Owner case is held by both the job's filter and the port's. No breaker: no money, schema, permissions or new screen.

## Questions for the tech lead (from the review; my recommendation in each)
1. A `file` notice has no label or link, so several quarantines read as identical bell rows. Recommend an X-row for a `file` labeller (the case side names the document) once CS-D1's doors land.
2. No door implements `onQuarantined` yet; the case side's re-request (AG-9-21) is CS-D1's to wire. Recommend a line on the CS-D1 row.
3. A notice or hook failing on all three tries leaves an infected file SCAN_PENDING (409 "Still being checked", never served) instead of QUARANTINED (410). Recommend part 5's alert also fire for a file SCAN_PENDING after its last retry.
4. AG-9-21 / AG07-D20(g) say no staff notification for a quarantined file; SA-8-36 says the firm is told. The row already rules one Owner notice; recommend confirming that ruling is recorded as a decision (AGENTS rule 2).
5. Group: NEEDS_YOU shows in the bell and the All page, not Home's Needs you (which shows MY_DEADLINES). FIRM_AND_CONNECTIONS may fit this and part 5's scanner-down notice better; recommend the Lead decide before part 5 (a one-line change). A firm with no active Owner gets no notice.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJo7khZfEsfkidtnVJ7
