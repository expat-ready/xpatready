# Break report: PF-F3 part 5 (R1.66, a file is not served until its virus scan is clean): the scanner down 10 minutes

Branch `claude/runtime-pff3-scanner-down`, code commit `99122a1757dd4aea90beca115e8763c7c2edf1dd`. Breaker: a fresh context
that did not build it. No UI. Every attack was run as a scratch script (copied from `tests/check_pff3_scanner_down.ts`'s set-up):
a scratch database on Postgres :54329 with every migration, PF-12's walled pool as `xr_app`, the real `PrismaNotificationPort`,
and the fake clock, jobs and alerts. :4400 was not used. The script and its databases were deleted afterwards.
Scope: BACKLOG PF-F3 item (5) and the PR body's plan (rule 6, `scan-job.ts`).

**0 Blocker, 1 Major, 6 Minor**

## Findings

**M1 (Major): a second real outage raises no alert when no scan finished between the two outages.** The outage memory
ends only on a CLEAN or INFECTED answer (`scan-job.ts:151-154`). The sweep re-queues only `SCANNING` files (`:98`). So once
the waiting files have used their 3 retries (about 21 minutes), nothing is ever scanned again, and the first outage's
`#down` (with `alerted = true`) stays in memory. It is never "forgotten", because those files still count as waiting.
If the scanner recovers and goes down again before any new upload is scanned, the new ERROR finds `#down` still set
(`!this.#down` is false), so no new outage starts and the engineer gets no alert.
*Repro:* file in firm A, scanner down, `scanOne(A, f, 4)` (last try) → at 10 min 1 alert. Scanner up, then 24 h pass
with sweeps and nothing to scan. Scanner down again, new file in firm B, `scanOne(B, g, 1)`, then 15 one-minute sweeps.
*Result:* still **1** alert in total, although firm B's Owner was told (1 notice). Expected: a second alert.
DS4 passes only because its test scans a CLEAN file between the two outages.

**m1 (Minor): an ended outage still raises the alert and the Owner notices.** `checkScannerDown` captures `down` (`:123`)
and then awaits the firm list (`:126`). If `scanOne` gets a CLEAN answer during that await, `#down` becomes null, but the
check still goes on to raise the alert and tell the Owners for the outage that has just ended.
*Repro:* hold `platFile.groupBy` with a proxy db, start `checkScannerDown()` at 10 min, run `scanOne` → CLEAN
(`scannerDownSince` is null), then let the groupBy go. *Result:* `{alerted: true, told: [A]}`, 1 alert and 1 notice
saying "the virus check is not answering" after it answered. The window is as long as the check: about 21 s at 2,000 firms.

**m2 (Minor): one transient AlertPort throw loses the alert for the whole outage.** `down.alerted = true` is set before the
raise (`:135`) and is never reset on a throw. This is by design ("not asked again every minute"), but the engineer is
then never alerted. *Repro:* a port that throws once, then works. Run 31 sweeps over 30 minutes. *Result:* 0 alerts.

**m3 (Minor): one unreadable file is reported as the scanner down.** Every ERROR reason except `not_found` counts as
"down" (`:153`). This includes `read_failed` (the store's read threw for that one file, `ports/scan.ts` `eicarVerdict`) and
`scan_threw`, which are the file's own fault. *Repro:* the scanner works, but one firm-A file's read throws (EACCES), and
nothing else is scanned for 10 minutes. *Result:* 1 `job_stuck` alert, and every Owner of every waiting firm is told
"the virus check is not answering". The real adapter's reasons are not known yet, so the rule is a single string.

**m4 (Minor): a partly-down scanner never alerts.** Any single CLEAN answer resets the clock (`:152`).
*Repro:* the scanner answers ERROR `timeout` on 3 of every 4 scans, with one upload a minute for 60 minutes.
*Result:* 45 files SCAN_PENDING and 0 alerts. (Whether "down" covers a scanner that is mostly failing is a spec question.)

**m5 (Minor): two overlapping checks write each firm's notices twice.** The `told` filter is read before the awaits
(`:127`) and filled only after each firm's transaction (`:145`). *Repro:* 2,001 waiting firms, two `checkScannerDown()` at
once. *Result:* 4,004 `notify` calls for 2,002 rows, still one alert. The upsert keeps one row per Owner, but sets
`read_at = null`, so an Owner who reads the notice between the two writes sees it unread again. pg-boss runs the sweep
queue one job at a time (`pgboss-jobs.ts:272`), so this needs two sweeps at once, which only happens across processes.

**m6 (Minor): a restart forgets the outage, and files that already used their retries never start a new one.**
*Repro:* a new `ScanJob`, one file SCAN_PENDING with its retries spent, scanner down, 90 one-minute sweeps. *Result:* 0
alerts. This is the documented process-memory choice (Lead B ruling 3). It is listed because it matters together with M1.

## What held
* **No file becomes CLEAN without a CLEAN verdict:** rule 6 writes no `plat_file` row. Every ERROR in every scenario left
  the file SCAN_PENDING. The only CLEAN in any scenario came from a CLEAN answer.
* **Firm isolation:** firm B, with nothing waiting, got 0 notices in every scenario. The notices are written in
  `withFirm` on the walled pool, and the bypass read returns firm ids only.
* **The alert detail is ids only:** `{"rule":"PF-F3.scanner_down","queue":"platform.files.scan","count":1}`. It carries
  no firmId and no name. The count is the number of waiting firms, and it matched (2,001 at 2,000 firms).
* **One alert under concurrency:** 3 sweeps and 2 checks at once gave 1 alert and 1 notice row per Owner (the
  check-and-set at `:134-135` runs without an await in between).
* **Who is told:** with an OWNER grant, DEACTIVATED, SUSPENDED, ACTIVE-with-the-grant-ended and ACTIVE ADMIN staff were
  not told; only the active Owner was.
* **A throwing port does not stop the queuing:** with both AlertPort and NotificationPort throwing, two sweeps still
  queued their new SCANNING file each (`queued: 1`). The check runs after the queuing loop, inside its own try (`:116`).
* **Many firms:** 2,000 waiting firms: one check took about 21 s and told 2,001 firms once. Later sweeps skip the firms
  already told, so only the first sweep is slow. Rows stayed unique (the upsert on `msg_notification`).
* **`not_found`** never starts an outage (DS5 confirmed). Owners are told once per outage, and a read notice stays read
  (DS2).

Verdict: Changes 99122a1757dd4aea90beca115e8763c7c2edf1dd

## Round 2 (head `f76eba47`, diff from `99122a175` only)
Same set-up (scratch DBs on :54329, dropped; :4400 unused). Shipped check: 27 passed, 0 failed. **0 Blocker, 0 Major, 3 Minor.**

**Re-runs:** **M1 fixed:** A's last try fails, 1 alert, 24 h up, then down with a B upload: 2 alerts, B's Owner told. **m1 fixed:**
CLEAN while the firm query is held: `{alerted:false}`, no alert, no notice (`scan-job.ts:145`). **m5 fixed:** 200 firms, two
checks at once: 200 `notify` calls and 200 rows (told 100+100), 1 alert, count 200 (`:156-157`). m2/m3/m4/m6 unchanged.

**r2-m1 (Minor): a last retry over 60 s late starts a second outage.** `SCANNER_QUIET_MS` is 17 min from the last ERROR (`:67`).
*Repro:* tries 1-3 fail at 0/1/5 min, one-minute sweeps, try 4 runs at 22 min (61 s late, a busy queue). *Result:* **2 alerts**,
and A's read notice is unread again. On time (fake runner, 40 steps): 1 alert, outage over by 39 min (held).

**r2-m2 (Minor): a long outage with sparse uploads alerts and re-tells once per upload.** Scanner down 3 h, firm A uploads and
every try fails. Every 30 min: 1 alert, told once (held). Every 45 min: **4 alerts, A told 4 times**. Every 60 min: **3 and 3**.
Tries end at 21 min, the outage is "over" 17 min later, and the upsert marks the notice unread. A consequence of the documented
heuristic (no probe): noise, not a wrong file state.

**r2-m3 (Minor, what is left of m1): a CLEAN during the notice loop (`:155`) does not stop it.** *Repro:* firm A's notice held, a
CLEAN in firm B, released. *Result:* `scannerDownSince` null, yet B is still told "the virus check is not answering".

**Held:** firm B failing 2 min after the alert: told once, no second alert. An upper-case firm id in `scanOne`: counted and told
once (lower-cased at `:172`; `firm_id` is UUID), next check tells nobody. A's notice failing during two overlapping checks:
never twice, told on the next sweep, then nobody, 1 alert (`:161`). Every ERROR left SCAN_PENDING; no CLEAN without a CLEAN
answer; files left from an earlier outage not counted (DS12).

Verdict: Approve f76eba47abfc350a4768720a8e7a947c387384f9
