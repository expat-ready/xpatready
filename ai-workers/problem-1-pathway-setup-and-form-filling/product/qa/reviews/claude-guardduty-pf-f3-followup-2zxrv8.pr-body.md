Title: runtime: R1.66 — PF-F3 follow-up: GuardDuty's scan tag is the S3 scanner; the task role reads object tags on the documents bucket only

Shared contract: `ports/scan.ts` (ScanVerdict gains `PENDING` and an optional `final` on ERROR; added lines only). Deploy: `deploy/cdk/` (one action added to the task role's documents grant, its check and tests). No migration.

## What and why
R1.66 (a file is not served until its scan is clean), BACKLOG PF-F3, its last open part: "the real adapter" (Q6 ruled, P-624: AWS GuardDuty Malware Protection for S3 behind `ScanPort`). Until now nothing was bound on S3, so every file stored on the deployment stayed SCANNING for good. PF-F3g (#4883) put the GuardDuty plan, with tagging on, on the documents bucket. This PR reads its result: the object's `GuardDutyMalwareScanStatus` tag.

Lead 23's answers (5 Dec, read from AWS docs on the Mac; docs.aws.amazon.com is blocked from cloud lanes), cited in `guardduty-scan.ts`: the tag key and its five values, per [How Malware Protection for S3 works](https://docs.aws.amazon.com/guardduty/latest/ug/how-malware-protection-for-s3-gdu-works.html) and [Monitoring S3 object scans](https://docs.aws.amazon.com/guardduty/latest/ug/monitoring-malware-protection-s3-scans-gdu.html). The tag is written only after the scan ends, and only when tagging is on. It carries no threat name. Reading it is `s3:GetObjectTagging`, documents bucket only.

## Plan (as built)
* `api/src/platform/files/scan/guardduty-scan.ts` (new) `GuardDutyScan`: reads the tag and never the bytes. NO_THREATS_FOUND is CLEAN, and nothing else ever is. THREATS_FOUND is INFECTED, named "Virus found (GuardDuty)". UNSUPPORTED, ACCESS_DENIED and FAILED are a final ERROR. No tag yet is PENDING. Any other value, the tag twice, an absent object, another firm's key or an S3 refusal is ERROR, never thrown.
* `S3Files.tagsOf` (`s3-files.ts`): GetObjectTagging on `<firm>/<key>`, built in the one place keys are built. A missing key gives null; any other refusal throws with its name and status only.
* `ScanGatedFiles.tagsForScan` and `readsTags` (`scan/gate.ts`): the scan code's way to the tags, as `getForScan` is for the stand-in. It never gives bytes, and a store without tags refuses.
* `ScanJob` rule 7 (`scan-job.ts`). PENDING changes no state (never served) and queues one more look a minute later under `pff3-scan:<id>:p<n>`, at most 60 times. After that, rule 4's hourly re-queue of a file still SCANNING takes over. A PENDING on a file held SCAN_PENDING by an earlier failed try moves it back to SCANNING, so the hourly re-queue always covers it. Each look's key carries its attempt (`<attempt>p<n>`), and a retry carries the looks already spent (review I1). A PENDING for a file stored 10 or more minutes ago counts as the scanner down (part 5's alert and Owner notices), from when the file was stored, once per file. While such a late file is unanswered, another file's answer does not end the outage, so the next sweep (a platform job) raises it and tells every waiting firm (break M2). A final ERROR moves the file to SCAN_PENDING at once, queues no retry, raises one `job_stuck` alert (rule `PF-F3.scan_unscannable`, the file id and firm), and is not the scanner down.
* `features/platform-files.ts`: on S3 the feature binds GuardDutyScan over `gatedFiles(db, boundFiles())`, never the stand-in. On the local store it binds the stand-in as before.
* `deploy/cdk`: the task role's documents grant becomes `s3:GetObject`, `s3:GetObjectTagging`, `s3:PutObject` on `<bucket>/*/*`. `service-checks.ts` wants exactly that, and `checks.ts`'s allow list gains GetObjectTagging only, so PutObjectTagging and GetObjectVersionTagging are still refused. `edge.test.ts`'s "nothing else moves" hashes take out only that one action.
* The recorded fake S3 answers `GET <key>?tagging` in the shape of the SDK's own schema. Its README says what is not verified against a real bucket.

## Done when (each a pass and a fail test)
App, `tests/check_pff3_guardduty.ts`:
* GD1 ScanPort's contract holds for GuardDutyScan on the recorded fake S3; with tagging off it breaks.
* GD2 each tag value; odd values, duplicates, absent or other firm's object, S3 refusals (SDK retries included); one GET ?tagging, no byte read; malformed ids refused before any request.
* GD3 PENDING through the job runner: SCANNING, a look a minute later, then CLEAN once tagged, onClean once.
* GD4 looks stop after 60.
* GD5 untagged 10 min, with stuck files in two firms and each look in its firm's scope: the look itself raises nothing; another file scanned clean does not end the outage; the next sweep raises one scanner-down alert and tells each Owner of both firms; no second alert on later looks; a younger PENDING is not down.
* GD6 UNSUPPORTED, ACCESS_DENIED, FAILED: held at once, one alert each, no retry, not the scanner down.
* GD7 THREATS_FOUND: QUARANTINED "Virus found (GuardDuty)", one event, no onClean.
* GD8 the feature binds GuardDutyScan on S3 (recorded client), the stand-in locally; tagsForScan gives tags while the gate still refuses the file; a store without tags refuses.
* GD9 a refused tag read between looks (the scan started by the sweep): retry 2 carries the looks spent, its look has its own key, the file goes back to SCANNING and ends CLEAN once tagged (review I1).
* GD10 a SCAN_PENDING file past its last look goes back to SCANNING, and the hourly re-queue makes it CLEAN once tagged (review I1).
CDK, `deploy/cdk/test/files-bucket.test.ts`: the pass case is the grant on the documents firm keys in both homes, with no finding. The fail cases are PutObjectTagging, GetObjectTagging on the exports bucket or on `*`, GetObjectVersionTagging, and the tag read removed; each is caught, and a PutObjectTagging statement is refused by the allow list.
After deploy (the 5 Dec 15:00 IST cloud window, B195): one clean file reads CLEAN and the EICAR file QUARANTINED on the staging account. That is not run here: no AWS call, no account, no key.
Stop rule: stop after 3 tries on any one failing check, then a "Question for the tech lead".

## Checks and results
* `check_pff3_guardduty.ts` 58/58 at afcbf64b8 (exit 0); on b1df16213 the round-1 tests fail (GD9, GD10: 6 checks), and on 5358f645d GD5's break-M2 checks fail (3).
* Updated and green: `check_pff3_scan.ts` 51/51 and `check_pff3_gate.ts` 57/57. DW8 and G9 used to expect "nothing bound on S3"; they now expect the binding to stop without the S3 settings, and never the stand-in.
* Unchanged and green: check_pff3_scanner_down 27/27, check_pff3_quarantine_notice 23/23, check_pff3_state 21/21, check_pff1_s3_files 74/74, check_pff1b_bind 33/33.
* CDK: `npm test` 215/215, `npm run synth` exit 0.
* Mutation: no tag answered CLEAN fails 11 of 43; a final ERROR sent down the retry path fails 7; a late PENDING counted at every look fails 5.
* `tsc -p api/tsconfig.check.json`: no error in a touched file.

Docs read: @aws-sdk/client-s3@3.1161.0 GetObjectTagging (installed package: `dist-types/commands/GetObjectTaggingCommand.d.ts`, `dist-es/schemas/schemas_0.js`; Context7 is not reachable from cloud lanes)
Docs read: AWS GuardDuty user guide, the tag key and values (Lead 23 on the Mac, 5 Dec: https://docs.aws.amazon.com/guardduty/latest/ug/how-malware-protection-for-s3-gdu-works.html, https://docs.aws.amazon.com/guardduty/latest/ug/monitoring-malware-protection-s3-scans-gdu.html)
Duplicate check: searched BACKLOG.md (PF-F3, PF-F3g, B195), open PRs (none touching `files/scan/` or `ports/scan.ts`), origin/main 02af9dcbf (no `GuardDuty` in `api/` or `ports/`, no `GetObjectTagging` grant), qa/BUGS.md; none
Card unchanged: this part's items are in its row file `api/src/platform/MODULE.rows/PF-F3g2.md` (P-712).

On the demo: nothing changes. The demo runs on the local store, with the stand-in scanner as before.
Cost: US$0 (no live AI, no paid service, no AWS call).

## Review
* Round 1 on b1df16213552f8ac25bb3aad2b2cc2c7afd44ed1. The reviewer said **Changes**. I1: a tag-read error mid-scan reused a spent look key, and a SCAN_PENDING file past its looks was never looked at again, so a clean file was held for good. There were also two nits: the Sample label, and `#late` never forgetting a file. The breaker said **Changes**. M1 was the same as I1. M2: the scanner-down check run inside a firm's scan job could not tell other firms and fired a false audit alert. The breaker also raised m1–m4. The fixes are in 5358f645d (I1, nits) and 93bbe88c4 (M2), each with tests that fail first. Files: product/screens/PF-F3-guardduty/review.md and break-report.md.
* Round 2 on 93bbe88c41e3029dc3c8ed584d2edd3411f50d28, the last round allowed (P-916). The reviewer said **Block**: I1 was still open through rule 4's hourly re-queue, whose retry and look keys met the first chain's spent keys, so one refused read on an hourly look held a clean file for good. There were also nit 4 (a late file then held final kept the outage open) and nit 5 (the row file's old key text). The breaker said **Changes**: M3, the same hourly path; m5, the same as nit 4; m6, a failed write's retry dropping the carried look count. M1 and M2 were confirmed fixed, M2 with the real PgBossJobs runner. All are fixed in afcbf64b8: each hourly re-queue is a chain keyed under its hour (`h<yyyymmddhh>.<attempt>`, `….<attempt>p<n>`), refused when malformed; a final ERROR forgets the late file; the write-failed retry carries the count and the chain; the row text is updated. Tests GD10's chain check and GD11 fail on 93bbe88. `check_pff3_guardduty.ts` 58/58; scan 51, scanner_down 27, gate 57, quarantine_notice 23.
* Round 3 on 6b5068aa20ce94fb4b1d2e70ed8828ce8d2d4215 (code as of afcbf64b8; Lead 25 allowed it on #5053, diff-only, same reviewer and breaker). The reviewer said **Approve** (0 Important, 0 Nit) and re-ran its round 2 reproduction to CLEAN. The breaker said **Approve** (no Major): M3 was re-run through the real hourly job (CLEAN after 5 hours), M1 and M2 hold on the real PgBossJobs runner, and m5 and m6 are fixed. It found one new minor, m7, question 7 below. Later commits are records only.

* Finish after main merged (Lead 30, 5 Dec): origin/main deae6f7bb merged as 72b9360d70a079d8e906c9a21e50590abd15dc02, no conflict, no migration (migration-slots PASS against 20261205120000). Diff-only re-review of what the merge changed (Opus): **Approve**, no Important. On a fresh isolated copy: check_pff3_guardduty 58/58, scan 51/51, gate 57/57, scanner_down 27/27, quarantine_notice 23/23, state 21/21, check_pff1_s3_files 74/74, check_pff1b_bind 33/33 (each exit 0); CDK `npm test` 236/236, `npm run synth` exit 0; graph --check exit 0; any ratchet 413, same as base. Copilot: no findings. Later commits are records only.
* Finish again (Lead 31, 5 Dec): main moved 8 commits; merged as 38bb5d6f27cc85c03b0f43e0d4d3832f14659a81, no conflict, none of the PR's files changed, no PR migration (migration-slots PASS against 20261205130010). Diff-only re-review (Opus): **Approve**, no Important. Fresh isolated copy: check_pff3_guardduty 58/58, scan 51/51, gate 57/57, scanner_down 27/27, quarantine_notice 23/23, state 21/21, check_pff1_s3_files 74/74, check_pff1b_bind 33/33 (each exit 0); CDK `npm test` 236/236, synth exit 0. Later commits are records only.

## Known limits (named, not changed here)
* Two API tasks on S3 each keep their own outage memory (rule 6's, per process, Lead B ruling 3). An outage can be seen and alerted by both. A shared memory would be a later row.
* A file deleted (tombstoned, PF-Fd) while still SCANNING: GuardDuty scans the empty tombstone and may tag it NO_THREATS_FOUND, so the row reads CLEAN. The bytes are gone and `get` answers absent, so nothing unsafe is served.
* Who may write the tag: only GuardDuty's role holds PutObjectTagging (PF-F3g). The documents bucket policy does not yet deny tag writes by other principals: see question 2.

## Questions for the tech lead (my recommendation in each)
1. Staff words for a held file (UNSUPPORTED, ACCESS_DENIED, FAILED). It reads SCAN_PENDING, "Checking for viruses…", like a file still waiting. A word such as "Could not be checked" needs either a stored reason or a fifth state, which is a migration. Recommend a follow-up row with its own migration. The alert already tells the engineer.
2. Recommend a follow-up in `deploy/cdk` that denies `s3:PutObjectTagging` and `s3:DeleteObjectTagging` on the documents bucket to every principal but GuardDuty's role, so no one else can write NO_THREATS_FOUND.
3. The threat's own name (GuardDuty findings / EventBridge) is a later follow-up, as you said.
4. Break m2: in one long GuardDuty outage, each file that turns late after the previous alert's outage has ended raises its own alert. Your ruling says "once per file"; part 5's rule says "once per outage". Recommend keeping it as built, since each alert names a new stuck file, unless you rule otherwise.
6. Reviewer r3: a file whose three retries in one chain all fail stays SCAN_PENDING, and nothing looks at it again on its own (rule 3, older than this PR). The scanner-down alert does fire. Recommend a row: the sweep also takes SCAN_PENDING files whose last answer was not final, about once an hour.
7. Break m7: since each hourly chain has its own 60-look budget, a file GuardDuty never tags is looked at about once a minute for good (one tag read each, about US$0.0006 per file per day), not once an hour. Nothing unsafe is served and nothing gets stuck. Recommend a follow-up that gives an hourly chain a single look (no PENDING looks after the first hour), and rewording rule 7's "at most PENDING_CHECKS looks in all".
5. Break m1, the tombstone: `tagsOf` reads the current version, so a still-scanning upload that is later deleted would read the empty tombstone's tag (CLEAN; nothing unsafe is served, the bytes are gone). No code path deletes a file with a row today. Recommend that the row adding such a delete makes `tagsOf` treat a retired object as absent. The fake S3 also keeps tags across a new put, which real S3 does not; that is harmless while keys are written once.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQ1psfiqkTX7UJiCLe
