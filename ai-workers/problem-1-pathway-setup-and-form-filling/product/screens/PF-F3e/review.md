# Review, round 1: PF-F3 part 5 (R1.66, a file is not served until its virus scan is clean): the scanner down 10 minutes

Branch `claude/runtime-pff3-scanner-down`, code commit `99122a1757dd4aea90beca115e8763c7c2edf1dd` (diff `origin/main..99122a175`).
The next commit (`013c1d291c`) holds only the PR body. Reviewer: a fresh context that did not build it. Rules: root `REVIEW.md`.

**1 Important, 1 Nit, 0 Pre-existing**

## Checks run (Postgres :54329; :4400 not used)
* `tests/check_pff3_scanner_down.ts`: 22 passed, 0 failed (exit 0).
* `tests/check_pff3_scan.ts`: 51/51. `tests/check_pff3_quarantine_notice.ts`: 23/23.
* Reproduction script (scratchpad only, not committed): the scenario under finding 1 below, run against the real
  ScanJob, NotificationPort adapter and walled database.

## What holds
* **Firm isolation:** the bypass use `job:platform.files.scanner_down` reads firm ids only (`groupBy firmId`), writes
  each firm's bypass line (`touchEachFirm`), then each firm's notice is written in `withFirm(firmId)` inside its own
  transaction. Owners come from `firmScope(firmId, …)` with an OWNER grant in that same firm (`scan-job.ts:143,196`).
  DS3 shows firm B's scope reads none of firm A's notices.
* **Alert detail is ids only:** `{ rule, queue, count }`, no firmId (`scan-job.ts:136`). The log line carries `downMs`
  and a count only (`:138`). DS1 asserts `firmId === undefined`.
* **Nothing can make a file CLEAN:** rule 6 writes no `plat_file` row. ERROR still goes to `#pending` (`:166`).
  DS1 and DS5 assert SCAN_PENDING.
* **What counts as "down":** `not_found` is excluded (`:153`). DS5 fails if that guard is removed. A `write_failed`
  never starts an outage, because `#heard` saw the CLEAN or INFECTED answer first (`:165`). That is right: the scanner did answer.
* **Once per outage:** `down.alerted` is set synchronously before the first `await` on the raise. Two overlapping
  checks therefore cannot both raise. The `told` set keeps a read notice read (DS2). Notices that fail are retried next
  sweep, with no second alert (DS7).
* Process-local memory is the documented choice (Lead B ruling 3). The job is bound only on the local store
  (`features/platform-files.ts:44`).

## Findings

**1. Important (stale outage state, wrong notice): the outage never ends unless a later scan answers, so a firm that
uploads hours after the scanner came back is told "the virus check is not answering".** `scan-job.ts:122-132,151-154`.
* **Cause:** `#down` is cleared only by a CLEAN or INFECTED answer (`:152`), and `checkScannerDown` treats *any*
  SCANNING or SCAN_PENDING file in *any* firm as waiting on this outage (`:126`).
* **How it happens:** files retry at +1, +4 and +16 minutes, then stay SCAN_PENDING. The sweep queues only SCANNING
  files (`:98`), so if the scanner recovers after the last retry and nobody uploads, nothing is scanned and the outage
  stays open with `alerted: true`. The next upload, from any firm, creates a SCANNING file. The same `sweep()` call
  queues its scan and then runs `checkScannerDown` (`:116`), which tells that firm's Owners before its scan has even run.
* **Reproduced:**
  * Firm A's file errors four times (0, 1, 5 and 21 minutes). The alert is raised and firm A is told.
  * The scanner is healthy again. Nine hours later firm B uploads and the sweep runs.
  * Output: `next morning: B notices 1 … downSince age min 561`, then `B's scan CLEAN`.
  * So firm B's Owner got a false "not answering" notice for an outage that ended hours earlier.
* **Second symptom of the same cause:** old SCAN_PENDING files left by earlier, unrelated failures (part 4's question 3)
  count as "waiting" in every later outage. Those firms are told "New files are waiting…", and the alert's `count` grows
  over time, although a rescan would never pick those files up.
* **Fix:**
  * Tie "down" and "waiting" to errors heard in this outage. `#heard` records the firm id of each ERROR
    (`down.firms`) and the time of the last ERROR.
  * `checkScannerDown` counts and tells only those firms.
  * Drop the outage once no ERROR has been heard for longer than the last retry delay (or `SCANNER_DOWN_MS`).
* **Failing test first:** the scenario above as DS10. Firm B, which uploads after recovery, gets no notice, and
  `scannerDownSince` is null after the quiet period.

**2. Nit (race, check after the outage ended): `checkScannerDown` keeps the `down` it read at the start.**
`scan-job.ts:123-147`.
* If a concurrent `scanOne` hears CLEAN while the bypass query is awaited, `#down` becomes null. The check still raises
  the alert and writes the notices.
* The window is one query long, so this is not blocking.
* **Fix:** after the `asBypass` block, `if (this.#down !== down) return { alerted: false, told: [] };`.

## Done when: proved?
DS1 to DS9 each have a pass and a fail line that would fail without the change. I checked the `not_found` guard, the
`alerted` flag, the `told` set and the reset when nothing is waiting by reading the assertions. The builder's mutation
(the sweep not calling the check: 9 of 22 fail) is consistent with the tests. No "Done when" line covers the outage
ending without a new answer (finding 1).

## Journey test (reviewer role)
Not scored. There is no user-reachable path: the stand-in scanner on the local store never goes down (PR: "nothing to
click"), and the only UI is one bell sentence, checked in DS8. The fake-clock test and the reproduction above stand in
for the journey. The bell reads plainly ("New files are waiting: the virus check is not answering"), and a firm item
has no page. A browser walk, axe and screen sizes are not applicable to this part.

## Questions for the tech lead (left-out work, P-582)
1. **Restarts:** the outage memory is lost on a restart. An outage whose files have used their last retry is then never
   alerted. Revisit together with the GuardDuty adapter's two tasks, as the PR says.
2. **Adapter error reasons:** when the GuardDuty adapter lands, its per-file results (unsupported type, access denied)
   should be excluded like `not_found`. Otherwise one odd file opens an outage.
3. **Rescans:** files left SCAN_PENDING after an outage are never rescanned when the scanner returns. That is batch 5's
   intended "for staff", but there is no row for staff to rescan them.

## Not checked
The suites the PR left to the GitHub check (`run-suites.sh --changed` selects every suite). A real AlertPort and
CloudWatch path.

Reviewer: Changes 99122a1757dd4aea90beca115e8763c7c2edf1dd
Verdict: Changes 99122a1757dd4aea90beca115e8763c7c2edf1dd
