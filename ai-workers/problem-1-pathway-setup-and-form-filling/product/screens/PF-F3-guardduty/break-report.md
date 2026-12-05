# PF-F3 follow-up break report: GuardDuty's scan tag as the S3 virus scanner (R1.66, the virus scan)

Breaker, round 1, 5 Dec 2026. Commit b1df16213552f8ac25bb3aad2b2cc2c7afd44ed1 on claude/guardduty-pf-f3-followup-2zxrv8.
There is no UI. Everything ran offline: scratch scripts (not committed) on the harness from `tests/check_pff3_guardduty.ts`,
the recorded fake S3, a hand-written SDK `requestHandler` for raw XML, a real `PgBossJobs` runner on a scratch database,
and CDK synth. No AWS call, account, key or network.
Baseline: `npm test` (deploy/cdk) passes 215/215. check_pff3_guardduty 43/0, check_pff3_scan 51/0, check_pff3_gate 57/0,
check_pff3_scanner_down 27/0, check_pff3_quarantine_notice 23/0, check_pff3_state 21/0, check_pff1_s3_files 74/0, check_pff1b_bind 33/0.

## Findings

**M1 Major: one S3 failure during GuardDuty's scan leaves the file held for good, even after GuardDuty tags it clean.**
- The cause is in `scan-job.ts` `#recheck` (rule 7). Each chain of looks restarts at `check = 0` and uses the keys
  `pff3-scan:<id>:p1…p60`, with no attempt number in the key. A JobPort key never queues twice, even after its job has run.
- Steps: (1) The file has had one or more PENDING looks, so `p1` is used. (2) A look gets `tags_unread` (an S3 500 that also
  fails the SDK's 3 tries, or a 403). The file goes to SCAN_PENDING and attempt 2 is queued. (3) Attempt 2 gets PENDING and
  tries to queue `p1`. That key is used, so `queued: false` and nothing more is ever queued.
- Rule 4's sweep only re-queues files still SCANNING, and no staff action scans a file again, so the file stays
  SCAN_PENDING for good.
- Repro (scratch `attack.ts` X3): attempt 1, p1 and p2 answer PENDING. Then 3 × `failNext("GET","InternalError")`, one more
  minute, and the file is SCAN_PENDING with only `:2` waiting. After attempt 2 nothing is waiting. Tag the object
  `NO_THREATS_FOUND`, then run 180 minutes of sweeps: the file is still `SCAN_PENDING`, `onClean` has not run and no job waits.
- A second path (X4): the S3 failure comes before any PENDING, and GuardDuty takes longer than the 60 looks (tagged at minute 70).
  The result is the same, SCAN_PENDING three hours later. A PENDING never moves on to the next rung of the retry ladder.
- No unsafe file is served, but a clean document is never released and nobody is told about this file. The engineer gets
  only the generic scanner-down alert from the S3 error. GD3, GD4 and GD6 never mix an ERROR with a PENDING.

**M2 Major: the scanner-down check that runs straight after a scan, inside a firm's job, cannot write the bypass line for
any other firm. Each other firm fires a false `audit_write_failed` (BR-5) alert, and that firm is not told.**
- Where: `scan-job.ts` `scanOne` calls `checkScannerDown()` inside the scan job, so `currentJobFirm()` = that file's firm.
  `touchEachFirm` → `touchFirm(B)` → `audit-event.ts:54` throws AuditRefused ("the line names firm B, but this … job acts for firm A").
- Repro (scratch `inline.ts`, the real `PgBossJobs`): a firm B file gets `tags_unread` (that firm joins the outage).
  Then a firm A file untagged for 11 minutes is looked at as a firm A job (in the script the ScanJob clock runs 11 minutes ahead).
- Result: the `PF-F3.scanner_down` alert is raised. A is told 1/1, B is told 0/1. The log shows `audit_write_failed`, `AuditRefused`
  and the alert `audit_write_failed` (rule BR-5). Only firm A gets a bypass line.
- B is told at the next minute's sweep only if the outage is still live. A CLEAN for any file in the meantime clears it, and
  that is the very case `#checkSoon` exists for. A real audit-failure page also fires every time this happens.
- GD5 calls `scanOne` outside any job scope, so this never appears in the suite.

**m1 Minor: a tombstoned object is scanned CLEAN.** `S3Files.tagsOf` (`s3-files.ts:198`) does not check the `retired`
metadata, unlike `get` and `exists`. Its comment says "the key is written once", but a delete (PF-Fd) writes a new tombstone
version, and GetObjectTagging reads that current version's tags.
- Repro (X2): put, `delete`, tag `NO_THREATS_FOUND`. `get` returns null, `exists` returns false, `scan` returns `CLEAN`. With
  real S3, GuardDuty would scan and tag the 0-byte tombstone, and the infected original version's tag would never be read.
- Today no code path deletes a key that has a plat_file row: rail.ts:214/254 delete only keys with no row. So this is latent.
- The fake S3 also keeps the old tags across a put (`fake-s3.ts` `tagSets`), but real S3 starts a new version with no tags.

**m2 Minor: in one long GuardDuty outage the scanner-down page repeats once per file.** Repro (X5): 4 uploads 30 minutes apart
over 2 hours, with no tag ever written, raise 4 `PF-F3.scanner_down` alerts. Each file's late PENDING starts a new outage,
because the earlier one was forgotten after `SCANNER_QUIET_MS`, 17 minutes. The alert adapter's 5-minute repeat window
(`ALERT_REPEAT_MS`) does not cover a 30-minute gap. The ruling says "once per file", so this may be intended.
Part 5's rule 6 says "once per outage". The Owner notices did not repeat (0 new ones). Worth one line from the tech lead.

**m3 Minor: the `#late` memory is never cleared for a file that disappears.** A file whose row is gone (`GONE`) or that is
never answered stays in the Set for the life of the process (`scan-job.ts` `#heard` deletes only on a non-PENDING verdict).
It is small and holds no personal data.

**m4 Minor (cannot happen with real S3): the SDK's parser reads only the first `<TagSet>`.** A body with
`<TagSet>…NO_THREATS_FOUND…</TagSet><TagSet>…THREATS_FOUND…</TagSet>` gives CLEAN. A `<Tag>` outside the TagSet is also
ignored (scratch `xml2.ts`). Real S3 never sends this, the app cannot write tags (no PutObjectTagging) and the response is
TLS. Noted for completeness. Nothing to change in the adapter.

## What held
- **Tag values (GD2 plus extra):** a value padded with spaces or a newline gives ERROR. A padded key gives PENDING. CDATA, an
  XML entity (`&#78;O_…`) or a comment inside the value decode to the exact word, and CLEAN is the correct answer there.
- **Tag shape:** a Tag with no Value next to a clean one gives `guardduty_tag_twice` ERROR. Two Values, two Keys or a nested
  element is refused by the SDK (`tags_unread`). An empty 200 body gives PENDING, never CLEAN.
- **Never thrown:** an S3 refusal (403, NoSuchBucket 404, a 500 on all 3 SDK tries) gives ERROR, and a failure followed by a
  success is a real answer. Another firm's key reads as `not_found` (its prefix differs).
- **No bytes read:** only `GET <firm>/<key>?tagging` is sent. A malformed firm id or key is refused before any request.
- **No spinning:** looks stop at 60. After that the hourly sweep key (`h<hour>`) gives one look an hour, because its
  `p1` is used. Two looks at once queue one `p1`. Two CLEANs at once run `onClean` once and change the state once.
- **Final answers:** UNSUPPORTED, ACCESS_DENIED and FAILED (also after an S3 failure, X7) give SCAN_PENDING, one alert and
  no job waiting. THREATS_FOUND gives QUARANTINED "Virus found (GuardDuty)".
- **Binding:** on S3 the feature binds GuardDutyScan only through `tagsForScan`, which returns tags and never bytes; the gate
  still refuses `get`. The local store binds the stand-in only. (`ScanGatedFiles.store` being public is older than this change.)
- **IAM (scratch `iam.test.ts`, planted edits, all caught):**
  - GetObjectTagging on every documents object (`/*`): filesTaskFindings and bypassFindings.
  - GetObjectTagging on the audit archive: archiveTaskFindings. PutObjectTagging on the archive: bypassFindings and archiveTaskFindings.
  - `s3:GetObject*`, `s3:*Tagging`, `S3:PutObjectTagging` (upper case), DeleteObjectTagging, or a condition added: filesTaskFindings.
  - NotAction: bypassFindings ("cannot be read").
  - GetObjectTagging on the migration task role: filesTaskFindings.
  - A bucket policy allowing PutObjectTagging to the task role: resourcePolicyFindings.
  - The PR's own cases (PutObjectTagging, GetObjectVersionTagging, another bucket, `*`, the read removed) also pass.
- **Existing suites:** all of check_pff3_scan, gate, scanner_down, quarantine_notice and state, plus check_pff1_s3_files and
  check_pff1b_bind, pass unchanged.

## For the builder (no fix made here)
- M1: either put the attempt into the look key (`p<attempt>.<n>`), or let a PENDING carry on the ERROR ladder.
  Also make the sweep re-queue a SCAN_PENDING file whose looks are spent. Add a test that mixes ERROR and PENDING.
- M2: run the inline check outside the firm job's scope, or leave it to the sweep and keep the outage alive. Add a GD5
  variant run through a firm job with two firms waiting.

Verdict: Changes b1df16213552f8ac25bb3aad2b2cc2c7afd44ed1

## Round 2 (93bbe88c41e3029dc3c8ed584d2edd3411f50d28; only the diff since b1df162)
Ran on a `git archive` copy of the head, because the shared working copy had uncommitted edits to scan-job.ts. Scratch
`attack.ts`, `attack2.ts`, `inline.ts`, `inline2.ts` (not committed). check_pff3_guardduty 53/0; scan 51/0, scanner_down 27/0,
gate 57/0, quarantine_notice 23/0, state 21/0.

**M1 fixed.** X3 (blip mid-scan) and X4 (blip, then tagged at minute 70) both end CLEAN with `onClean` once and no job left.
The retry's look is `2p4`, so the carried count keeps going. **M2 fixed** (real `PgBossJobs`): firm A's late look runs as a
firm job and raises nothing. No `audit_write_failed` either. Another A file CLEAN does not end the outage. The cron sweep
(a platform job) then raises one `PF-F3.scanner_down` (count 2) and tells A 1/1 and B 1/1, with a bypass line for each firm.

**M3 Major: what is left of M1. The hourly re-queue (rule 4) hits a retry key that is already used, so the file is held for good.**
- `scan-job.ts:152` queues the hourly look as `{ fileId, attempt: 1 }`. One S3 failure at that look goes to `#pending`, which
  schedules `scanJobKey(id, 2)` (`:290`). That key was used by the first hour's retry, so the result is `queued: false`. The
  file goes to SCAN_PENDING with nothing queued, and the sweep re-queues only SCANNING files.
- Repro (attack2 N3): sweep, PENDING; one S3 failure, then `:2` and looks to the end of the first hour (back to SCANNING, as
  GD9). Next comes the hourly look with one S3 failure: `{"state":"SCAN_PENDING","retryQueued":false}`. Tag the object
  `NO_THREATS_FOUND` and run 5 hours of sweeps: still SCAN_PENDING, `onClean` never runs, no job waits.
- With no error in the first hour, the hourly looks use up `:2` instead, and a later failure at an hourly look does the
  same. GuardDuty leaving a file untagged for over an hour (its own outage) is exactly when hourly looks happen.
- The comment at rule 7 says rule 4's hourly re-queue "always covers it", and that does not hold here. The impact is
  M1's: a clean document is never released and nobody is told. Nothing unsafe is served.

**m5 Minor: a late file that is then held as final keeps a "scanner down" outage open.** `#heard` (`:197`, `:209`) removes
the file from `#late` but not from `down.late`. A held file stays SCAN_PENDING and gets no further look, so `#forget` never
runs for it.
- Repro (N1): a late PENDING, then FAILED (held: one `scan_unscannable` alert), then another file CLEAN. The sweep still
  raises `PF-F3.scanner_down` and tells the Owner.
- Control (N1b): the same file answered CLEAN gives no alert. GuardDuty did answer here. It lasts at most SCANNER_QUIET_MS (17 min).

**m6 Minor (nit): the write-failed retry drops the carried count.** `:248` calls `#pending` without `check`, so the
retry's looks start again at `<attempt>p1`. Real GuardDuty tags do not go back to "none" once CLEAN, so nothing extra is seen.

**Held in round 2**
- **Not held open forever:** a late file deleted from the DB (N2) holds the outage for 17 min, until `#live`'s quiet end, then it
  is forgotten. A later look at a gone or answered file calls `#forget` (`:273`).
- **Look budget:** with an S3 failure every 10 min (N4), 26 runs in the first hour, keys `1p1…1p5, 2p6…2p14, 3p15…3p20`.
  The count is carried across attempts and never goes past 60. Rule 3 holds after attempt 4.
- **No alert storm:** 20 late files from two firms × 5 rounds with sweeps (N6) gave 1 alert. Owner notices upsert per
  firm. X5 (m2) is unchanged: 4 alerts over a 2 h outage.
- **SCAN_PENDING → SCANNING (`:272`):**
  - The update is conditional and runs only on a PENDING answer.
  - A rule-3 hold or a final hold queues no job and is never swept.
  - GuardDuty never removes its own tag.
  - N5 could not turn a held file back to SCANNING.
- **Never CLEAN without `NO_THREATS_FOUND`:** the CLEAN path is unchanged, and `#recheck` only ever writes SCANNING.

For the builder: give the hourly chain retry keys of its own (for example the hour in the key, `h<hour>:<attempt>`). Or let
the sweep re-queue a SCAN_PENDING file that has no waiting job. Add an N3-style test. For m5, clear `down.late` on a final
or not_found answer.

Verdict: Changes 93bbe88c41e3029dc3c8ed584d2edd3411f50d28

## Round 3 (6b5068aa20ce94fb4b1d2e70ed8828ce8d2d4215; code as of afcbf64; only the studio diff since 93bbe88)
Tested on the clean working tree (HEAD 6b53e560, which only adds records; the studio code is the same).
- Suites: check_pff3_guardduty 58/0, scan 51/0, scanner_down 27/0, gate 57/0, quarantine_notice 23/0, state 21/0.
- Scratch scripts, not committed: `attack3.ts` and `attack3b.ts`. I also re-ran `attack.ts` and `inline2.ts`.

**M3 fixed.**
- N3 again, now through the real hourly job (`{attempt:1, chain:"h…"}`). An S3 failure at an hourly chain's look
  queues `h2026120506.2`, the retry's PENDING moves on to `h2026120506.2p18`, and the file goes back to SCANNING.
- Once tagged `NO_THREATS_FOUND`, it is CLEAN within 5 hours of sweeps, `onClean` runs once and no job is left waiting.
- N3b: if all four tries on an hourly chain fail, the file stays SCAN_PENDING after `h….4`. That is rule 3 as written, not a finding.
- X3 and X4 (M1) still end CLEAN. M2 still holds on the real PgBossJobs runner: one alert (count 2), A told 1/1, B told 1/1, and no audit failure.

**m5 fixed.** N1: a late file, then FAILED (held), then another file CLEAN gives no outage, no alert and no notice.
The control, N1b, is unchanged. **m6 fixed** (`#pending` now carries `check` and `chain` on write_failed; checked by reading the code).

**m7 Minor (new, opened by the chain): a file GuardDuty never tags is looked at about once a minute for ever, not once an hour.**
- Each hourly chain starts with `check = 0` and its own keys, so it gets its own 60 looks.
- Before this diff, the hourly job's look met the used key `1p1`, so it was one look an hour.
- N7a (stored now, never tagged): looks per hour 61, 71, 61, 61, 61, 61. At most 2 jobs wait at once, at most 2 looks in one minute.
- N7b (stored 2 h earlier, the runner was off: the ":1 race"): the sweep queues `:1`, and the next minute's sweep, finding
  `:1` used, starts that hour's chain as well. Hour 1 has 131 looks, at most 3 in one minute, then 62, 61, 61, …
- Nothing unsafe and nothing stuck. Each look is one GetObjectTagging, about US$0.0006 per file per day.
  Rule 7's text ("at most PENDING_CHECKS looks in all; past that, rule 4's hourly re-queue takes over",
  `scan-job.ts:47`) no longer describes it. The tech lead can choose to give an hourly chain one look plus its retries,
  or keep the line as it is.

**Held in round 3**
- **Two hourly chains in one hour:** N8 (two sweeps in one hour) queues only `h<hour>`, because the key is one per file
  per hour, and `:1` wins over the chain when it was never queued.
- **The hour boundary:** a chain keeps its own hour across the boundary. Its keys (`hNN.2p18`) never meet the next hour's
  (`hNN+1.1p1`), and both end at 60 looks.
- **Chain keys in pg-boss:**
  - The longest key is 63 characters, within `JobKey`'s 200.
  - The key becomes a v5 UUID job id (`job-key.ts`), so `.` and the digits never reach pg-boss as text.
- **Malformed chain:** `scanOne` refuses `"x"`, `"h123"`, `"h2026120511.2"`, a trailing space, `"H…"` and `""`. The handler
  refuses `"../x"` (the job fails, the file is untouched).
- **Never CLEAN without `NO_THREATS_FOUND`:** the CLEAN path is unchanged.

No Major remains. m7 is a cost and wording point, not a blocker.

Verdict: Approve 6b5068aa20ce94fb4b1d2e70ed8828ce8d2d4215
