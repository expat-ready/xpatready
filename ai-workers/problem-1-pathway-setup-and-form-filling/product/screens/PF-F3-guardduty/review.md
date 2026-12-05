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

---

# Review, round 2 (diff only, the last round allowed: P-916)

Commit reviewed: `93bbe88c41e3029dc3c8ed584d2edd3411f50d28`. I read only `git diff b1df162..93bbe88` (`scan-job.ts`, `check_pff3_guardduty.ts`; the records files skipped, §2). Risky PR (IAM, §5). Journey score: n/a (no screen).

## Summary
**1 Important, 2 Nit, 0 Pre-existing.** The Important is round 1's finding 1, still open in one path (not a new finding).

Finding 1's two named paths are fixed at the root. The look key now carries the attempt (`scan-job.ts:270`), and the retry carries the looks spent (`:290`). GD9 and GD10 prove both, and fail on b1df162. Breaker M2 is fixed too: `#checkSoon` is gone, the alert is raised only from the sweep (a platform job), and GD5 runs each look inside `withFirm` with stuck files in two firms. But the new rule 7 comment says "rule 4's hourly re-queue **always** covers it" (`:44-45`). That is not true after one refused tag read on an hourly look. I reproduced it: the clean file is held SCAN_PENDING for good, which is finding 1's own outcome.

What I ran (Postgres 127.0.0.1:54329): `check_pff3_guardduty` 53/0, `check_pff3_scan` 51/0, `check_pff3_scanner_down` 27/0, `check_pff3_gate` 57/0, `check_pff3_quarantine_notice` 23/0. I also ran a reproduction: a copy of the GD harness in my scratch folder, not committed.

## Round 1 findings
* **1 (Important): partly fixed, still open. Fix status: root cause for the first chain only; a symptom fix for rule 4's chain.**
  * **Cause.** Rule 4's hourly re-queue queues `{ fileId, attempt: 1 }` with no chain of its own (`scan-job.ts:152`, unchanged). So its retry asks for key `pff3-scan:<id>:2` (`:290`) and its first look asks for `1p1` (`:270`). A JobPort key never queues twice, even after the job ran (`ports/jobs.ts:13`). So when a file's `:2` was already spent, by the first chain's retry (GD9's path) or by an earlier hour's re-queue, the next ERROR on an hourly look queues no retry. `#pending` then moves the file SCANNING → SCAN_PENDING (`:291`). The sweep takes only SCANNING files (`:138`, `:147`), and a PENDING answer is now the only way back. So nothing ever looks at the file again.
  * **Reproduction:**
    1. The sweep starts the scan, and the first look gets a refused read, so `:2` is spent.
    2. `:2` answers PENDING (back to SCANNING), and its 60 looks `2p2…2p60` run out.
    3. The hourly look `h…` gets one refused read (`AccessDenied`).
    4. GuardDuty tags the file `NO_THREATS_FOUND`, and 5 hours of sweeps pass.

    Output: `PROBE 5h later, GuardDuty tagged it clean SCAN_PENDING| []` (no job waiting). Without a first-chain error, two refused reads on hourly looks in different hours give the same result. It fails closed (the file is never served), but a clean client document is held for good, the case finding 1 was raised for. GuardDuty backlogs over an hour are what make the hourly path matter, and that was the second half of finding 1.
  * **Fix (root cause), with a failing test first.** Give each rule 4 re-queue a key space of its own. Carry its hour tag in the payload (for example `chain: "h2026120505"`). Prefix the retry and look keys with it in `#pending` and `#recheck` (`h2026120505:2`, `h2026120505:1p1`) and carry it through both. Another way: when `#pending`'s schedule returns `queued: false`, leave the file SCANNING so the next hour covers it. Then reword `:44-45`. The test (GD11): looks spent after a spent `:2`, then an hourly look with a refused read, then the tag arrives. The file must end CLEAN at a later hourly look.
* **2 (Nit, `PENDING_CHECKS` label):** fixed (`:88`).
* **3 (Nit, `#late` grows):** fixed for a gone or answered file (`:220-221`, `#forget`).

## New in this diff
### 4. Nit: `down.late` keeps a file that got an ERROR answer
`scan-job.ts:197` vs `:201`. Bug class: two memories out of step. A non-PENDING verdict takes the file out of `#late` (`:197`), but out of `#down.late` only on CLEAN or INFECTED (`:201`). A late file that then gets a final ERROR (held) stays in `down.late`. Until the quiet rule drops the outage (at most `SCANNER_QUIET_MS`), a CLEAN for another file does not end it. The effect is small: the alert went at the sweep after the late look, and the quiet rule bounds it. Fix: call `this.#forget(fileId)` at `:197` for every non-PENDING verdict.

### 5. Nit: the module record still shows the old look key
The diff changes the key to `<attempt>p<n>` (`scan-job.ts:270`) and adds the SCAN_PENDING → SCANNING move. But `api/src/platform/MODULE.rows/PF-F3g2.md:1` still says `pff3-scan:<id>:p<n>` and "PENDING keeps the state". Bug class: record drift. Fix: update that line.

## The points I was asked to check
* **Can the `late` set hold an outage open for good? No.**
  * `#live()` drops the outage once `last` is `SCANNER_QUIET_MS` old (`:120`). A file counts late once, and later PENDINGs for it return before touching `last` (`:207`). So a late file holds an outage at most 17 minutes after it was counted.
  * "Nothing waiting" still clears it (`:173`).
  * A new outage after the quiet one starts with an empty `late`. So a file still in `#late` cannot hold the new outage open.
  * **Can it end an outage wrongly?** Only when every late file is answered or forgotten, which is what the rule asks.
  * The one gap is finding 4. It keeps an outage open, it never ends one wrongly, and it is a Nit.
* **Does SCAN_PENDING → SCANNING undo a final hold or a rule 3 hold? Not in a way that serves a file.**
  * The move is one conditional update from SCAN_PENDING (`:272`). It runs only on a PENDING answer.
  * A final ERROR file has GuardDuty's final tag, so a later read answers final again, never PENDING.
  * A rule 3 hold (attempt 4 ERROR) queues nothing more, and the sweep does not take SCAN_PENDING. So no job reaches it unless one was already queued.
  * The one way in is a race between two chains. Chain B reads before the tag appears (PENDING) and writes after chain A held the file. The file then shows SCANNING, never served. The next hourly look reads the final tag and holds it again, with the alert's repeat window. It is a benign flap, so I raise no finding.
* **Carried `check` and the retry chain: correct.**
  * Within one chain, `check` only grows. Retries carry it (`:290`), and the handler checks that it is a whole number ≥ 0 (`:128`).
  * Attempt keys (`:2`), look keys (`2p3`) and hour keys (`h…`) cannot meet each other.
  * So the looks and the three retries keep one budget each.
  * The gap is across chains: rule 4 restarts at attempt 1 (finding 1 above).
  * `write_failed` (`:248`, untouched) does not carry `check`. Its retry's looks use the next attempt's keys, so they never collide. It only gets a fresh budget.

## Questions (tech lead)
* Breaker m1, m2 and m4 are left to the tech lead as the builder said. This round adds nothing to them.

Reviewer: Block 93bbe88c41e3029dc3c8ed584d2edd3411f50d28
Verdict: Block 93bbe88c41e3029dc3c8ed584d2edd3411f50d28

---

# Review, round 3 (diff only; allowed by Lead 25 on PR #5053, same reviewer)

Commit reviewed: `6b5068aa20ce94fb4b1d2e70ed8828ce8d2d4215`. The code is as of `afcbf64b`; the later commit changes records only (checked: `git diff afcbf64..6b5068a` touches only the PR body and `break-report.md`). I read only `git diff 93bbe88..6b5068a -- prototype/studio`. Risky PR (IAM, §5). Journey score: n/a (no screen).

## Summary
**0 Important, 0 Nit, 0 Pre-existing.** Round 1's finding 1 is now fixed at the root, and round 2's nits 4 and 5 are fixed.

What I ran (Postgres 127.0.0.1:54329): `check_pff3_guardduty` 58/0, `check_pff3_scan` 51/0, `check_pff3_scanner_down` 27/0, `check_pff3_gate` 57/0, `check_pff3_quarantine_notice` 23/0. I also re-ran my round 2 reproduction on this code (the same scratch copy of the harness, not committed). Before, the file stayed `SCAN_PENDING| []` for good. Now it ends `PROBE 5h later, GuardDuty tagged it clean CLEAN| []`.

## Earlier findings
* **1 (Important): fixed. Root cause, all chains.**
  * Each hourly re-queue now has a chain id, its hour (`staleChainOf(now)`, `scan-job.ts:161`). This is the same hour tag as its key, and GD10 checks the job's payload names it.
  * That job's retries and looks are keyed `h<…>.<attempt>` and `h<…>.<attempt>p<n>` (`chainKey`, `:107`, used at `:280` and `:300`). The chain is carried through both, and through the write-failed retry (`:258`).
  * So no chain can meet a key spent by the first chain or by an earlier hour. Keys without a chain are unchanged, so jobs already queued before the deploy still run.
  * The handler (`:136-137`) and `scanOne` (`:227`) refuse any chain that is not `h` and 10 digits, before any read. GD11 tests this.
  * GD11 is the round 2 scenario: retry `:2` already spent, a refused read on an hourly look, its own retry `<chain>.2`, and the file ends CLEAN. It would fail on 93bbe88.
  * The rule 7 comment no longer claims "always covers it" (`:45-50`). It now says that a file whose three retries in one chain all fail stays SCAN_PENDING, which is rule 3, older than this PR.
* **4 (Nit): fixed.** `#heard` calls `#forget` on any answer that is not PENDING (`:206`), so a final ERROR also leaves `down.late`.
* **5 (Nit): fixed.** `MODULE.rows/PF-F3g2.md:1` now gives the new keys, the hour chains, and SCAN_PENDING moving back to SCANNING.

## Checked, no finding
* **Load:** chains overlap. While a file stays untagged, a new hourly chain starts before the last one's 60 looks end. That makes at most about two looks a minute per stuck file, which is bounded.
* **Key length:** a chain key is about 40 characters, well within JobKey's 200.

## Questions (tech lead)
* A file whose three retries in one chain all fail stays SCAN_PENDING with no automatic look and no staff "scan again" action (rule 3, older than this PR; the scanner-down alert does fire). If a scanner or S3 outage of about 21 minutes or more falls inside a chain, a clean file is held until someone acts. This may deserve its own row: for example, rule 4's sweep could also take SCAN_PENDING files whose last answer was not final.
* Breaker m1, m2 and m4 stay with the tech lead as before.

Reviewer: Approve 6b5068aa20ce94fb4b1d2e70ed8828ce8d2d4215
Verdict: Approve 6b5068aa20ce94fb4b1d2e70ed8828ce8d2d4215
