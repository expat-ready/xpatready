# Review, round 1: PF-F3 follow-up (R1.66, the virus scan: GuardDuty Malware Protection for S3 behind ScanPort)

Commit reviewed: `b1df16213552f8ac25bb3aad2b2cc2c7afd44ed1`, branch `claude/guardduty-pf-f3-followup-2zxrv8` (`git diff origin/main...b1df162`, 17 files).
Reviewer: independent (I did not build this). Rules: root `REVIEW.md` (round 1, the full review). **This is a risky PR (§5):** it changes an IAM permission. So the Important finding must be fixed, or resolved with a one-line reason I accept, before Approve.
There is no screen (API and IAM only), so the screen-review checklist and the journey test do not apply. **Journey score: n/a (no screen, no journey to walk).**

## Summary
**1 Important, 2 Nit, 0 Pre-existing**

The adapter does what the tech lead ruled (Lead 23, 5 Dec). The IAM grant is as narrow as asked. Nothing can make a file CLEAN without a `NO_THREATS_FOUND` tag. The PENDING re-check has one gap (finding 1). If one tag read fails while GuardDuty is still scanning, the retry and the re-checks share job keys, so the re-checks stop. The file is then held as SCAN_PENDING for good, even after GuardDuty tags it clean. I reproduced this.

What I ran (Postgres on 127.0.0.1:54329, no network, no AWS):
* `check_pff3_guardduty.ts`: 43 passed, 0 failed. `check_pff3_scan.ts`: 51/0. `check_pff3_gate.ts`: 57/0. `check_pff3_scanner_down.ts`: 27/0.
* `deploy/cdk npm test`: 215 tests, 215 passed.
* Reproduction of finding 1: a copy of the GD harness in my scratch folder, not committed. Its output is quoted below.

## Findings

### 1. Important: a read error while GuardDuty is still scanning loses every later look, and the clean file is held for good
Bug class: job key collision / lost retry (liveness). Files: `api/src/platform/files/scan/scan-job.ts:265` (`#recheck`), `:282` (`#pending`), `:136` and the sweep's batches (SCANNING only), and the rule 7 comment at `:45`.

* **Cause.** `#recheck` queues each look under `pff3-scan:<id>:p<check+1>`, and the key does not include the attempt. `#pending` queues the retry as `{ fileId, attempt: attempt+1 }` with no `check`, so the retry starts again at `check = 0`. A JobPort key never queues twice (`ports/jobs.ts:13`, `:81`). So when the retry answers PENDING, `#recheck` asks for `p1` again, gets `queued: false`, and nothing more is queued. The sweep (`:136` and its fresh and stale batches) only re-queues files that are **SCANNING**. A SCAN_PENDING file is never looked at again. The rule 7 comment (`:45`) and the PR body say "rule 4's hourly re-queue … takes over", but that is true only for SCANNING files.
* **Failing scenario (reproduced):**
  1. A file is stored. The first look (`:1`) answers PENDING: GuardDuty has not finished. `p1` is queued for one minute later.
  2. At `p1`, S3 refuses GetObjectTagging once (a 403, or a 503 still failing after the SDK's own retries). The answer is ERROR `tags_unread`, so `#pending` makes the file SCAN_PENDING and queues `:2`.
  3. At `:2`, GuardDuty is still scanning (a large file, or a GuardDuty backlog). The answer is PENDING, and `#recheck` asks for key `p1`, which is already used, so nothing is queued.
  4. GuardDuty then tags the object `NO_THREATS_FOUND`. Three hours pass and a sweep runs. The file is still `SCAN_PENDING` with 0 waiting jobs.

  Output: `after attempt 2 (still untagged) SCAN_PENDING| [[":p1","done"],[":1","done"],[":2","done"]]` … `3h later, tagged clean, after sweep: SCAN_PENDING| waiting jobs: 0 alerts: ["PF-F3.scanner_down"]`.

  A clean client document is never released. The only alert is a misleading "scanner down" (it came from the one `tags_unread`, not from GuardDuty), and it ends in 17 minutes. Nothing points staff to this file. Rule 3's three retries (1, 4, 16 min) are not used up either: a PENDING answer ends the chain without spending a retry.
* **The same cause without the key clash.** The first look errors and `:2` answers PENDING. The fresh `p1…p60` keys run out after about an hour, and the SCAN_PENDING file is never re-queued. A GuardDuty backlog longer than an hour holds the file for good.
* **Fail-closed holds:** the file is never served. This is a stuck file, not an unsafe one, and it is Important because the row's own claim ("rule 4 takes over") is not true and no test covers it (GD4 covers only a SCANNING file).
* **Fix (root cause), with a failing test first.**
  1. Make each look's key unique across attempts: carry `check` through `#pending`'s payload, or put the attempt in the key, e.g. `scanJobKey(id, \`a${attempt}p${check+1}\`)`, within JobKey's characters.
  2. Make the hand-over true for SCAN_PENDING files: either the sweep's stale batch also takes SCAN_PENDING files whose last verdict was PENDING (under the hourly key), or `#recheck` keeps an hourly look going after `PENDING_CHECKS`.
  3. Add a GD test for the scenario above, ending CLEAN. A second test should hold a SCAN_PENDING file past 60 looks and end CLEAN once tagged.

### 2. Nit: `PENDING_CHECKS` has no source and no "Sample" label
`scan-job.ts:85`. Bug class: unlabelled value (AGENTS.md rule 4). `PENDING_RECHECK_MS` just above says "Sample (no source)", and 60 looks is the same kind of choice. Fix: add "Sample (no source):" to its doc comment.

### 3. Nit: `#late` never forgets a file that never gets a verdict
`scan-job.ts:107`. Bug class: memory that only grows. An id leaves `#late` only when that file gets a non-PENDING verdict (`:195`). A file whose row is gone (GONE returns before `#heard`), or that stays untagged for good, stays in the Set for the life of the process. This is small (one uuid per stuck file). Fix: delete the id on GONE, and in `checkScannerDown` when the outage is dropped, or cap the Set's size.

## The points I was asked to look hard at
* **CLEAN without `NO_THREATS_FOUND`: no path.** `guardduty-scan.ts` answers CLEAN only for one tag that is exactly `NO_THREATS_FOUND`. A lower-case or padded value, an unknown value, the tag twice or an S3 refusal is ERROR. The job writes CLEAN only on a CLEAN verdict (`scan-job.ts:233`). PENDING and final ERROR return before the state write (`:225-227`). The app cannot forge the tag: the task role has no `s3:PutObjectTagging`, and S3 refuses a PutObject that carries `x-amz-tagging` without it. Uploads are put by the server and the signed links are GET only.
* **PENDING re-check bound:** 60 looks, then hourly while the file is SCANNING. The gap for SCAN_PENDING files is finding 1.
* **Outage memory:**
  * A late PENDING counts once per file (`#late`) and starts the outage from when the file was stored.
  * `#checkSoon` runs after the `withFirm` scope ends (`scanOne`). Its error is logged and not thrown. GD5 proves that a later CLEAN does not hide the alert.
  * pg-boss runs one job at a time in each process (`pgboss-jobs.ts:272`, `batchSize: 1`, default concurrency), so no second job in the same process can come between `#heard` and the check.
* **Final ERROR** (UNSUPPORTED, ACCESS_DENIED, FAILED): SCAN_PENDING at once, no retry, one `job_stuck` alert (`PF-F3.scan_unscannable`) naming the file. It is not counted as the scanner down. GD6 covers all three.
* **Two API tasks, each with its own outage memory:** stated in the rule 6 comment and the PR. At worst one alert per task. Accepted as stated, and listed under Questions.
* **IAM:**
  * The grant is one statement: `s3:GetObject`, `s3:GetObjectTagging`, `s3:PutObject` on `<documents bucket>/*/*` (`service.ts:255`).
  * `filesTaskFindings` wants exactly that.
  * The files-bucket tests prove that each of these is refused: PutObjectTagging, GetObjectVersionTagging, a tag read on the exports bucket or on `*`, and the grant removed. `bypassFindings` refuses PutObjectTagging.
  * The `edge.test.ts` hash takes the action out only on the documents firm-key resource.
  * Good.
* **The gate's `tagsForScan`: not a way around the gate.**
  * It returns tags only, never bytes.
  * It is not on the `FilesPort` type, so a module given the gated store would have to cast to call it.
  * GD8 proves the file itself still answers FileStillChecking.
  * `ScanGatedFiles.store` being public is older than this PR and is not raised here.
* **Tombstones (deleted objects):** I found no path in this diff or the current code that deletes an upload's object while its `plat_file` row exists. The rail deletes only keys with no row (`rail.ts:214`, `:254`). So I raise no finding (see Questions).

## Questions (work this PR leaves out, for the tech lead to give a row)
1. **A shared outage memory across the two API tasks.** The PR names it.
2. **The threat's own name** from GuardDuty's findings, instead of the fixed "Virus found (GuardDuty)". The PR names it.
3. **Tags are read from the current version of the object.** If an upload is ever deleted (a tombstone put, PF-Fd) while its row is still SCANNING, GuardDuty scans the empty tombstone, and its `NO_THREATS_FOUND` would make the row CLEAN and run the door's `onClean`. The original bytes' THREATS_FOUND would never be read. This breaks ScanPort's "absent → ERROR" contract. It cannot happen today (finding-free), but it should get a row before any delete of an upload's object: read the tags of the version that was stored, or treat a retired object as `not_found`.

   Also, the fake S3 keeps the tags when a key is written again (`fake-s3.ts:116` and `:160`), while real S3 starts a new version with no tags.
4. **The live check of one clean file and the EICAR file** on the real bucket (B195, the cloud window of 5 Dec) is still to come. CI uses only the recorded fake.

Reviewer: Changes b1df16213552f8ac25bb3aad2b2cc2c7afd44ed1
Verdict: Changes b1df16213552f8ac25bb3aad2b2cc2c7afd44ed1
