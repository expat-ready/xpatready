# AUD-1c part 2 (R1.97, the audit-chain checker): review round 1

**3 Important, 3 Nit, 0 Pre-existing**

* Commit reviewed: `ec46ca44424151766e8b1134a7da7931db221612`, branch `claude/great-cori-8gpc5b`. Diff
  `git diff fb3168220..ec46ca444` (the merge base): 9 studio files, +424.
* Risky PR (schema, audit integrity; REVIEW.md §5). Every Important must be fixed before Approve.
* Journey score: none. There is no screen, route or user-visible text in this PR.
* What I ran:
  * `tsx studio/tests/check_aud1c_checker.ts`: 28 passed, 0 failed.
  * My own probe script in the session scratchpad, not committed. It used a scratch database with every migration, the
    real `walledPool` client as `xr_app` with `wallUnscopedQueries()`, and `asJob(...)`. Its output lines are quoted below.

## Checked and sound
* **The job really runs through the walls.**
  * Through the walled pool as `xr_app` with no job scope, the run is refused: `permission denied for table aud_chain_check`.
  * Under `asJob("platform.audit.chain_check")` the incremental run reads 7 lines across 2 chains, and the full run reads
    8. Each writes its firm-less `platform.bypass` line, and each writes the metric.
  * So `xr_staff_bypass` reads `audit_event`, runs `aud_event_canonical` and writes `aud_chain_check`. Its
    `$transaction(async …)` form passes `oneQueryPerCaller`.
* **The migration.**
  * The CHECK constraint matches every value the code writes. The reasons are gap, link and hash (from `verify.ts`) plus
    head and unsealed. 'unsealed' gets `from_seq` 0, which is non-null. A uuid, 'platform' or 'sample:<uuid>' key matches
    `aud_event_chain_key`'s output.
  * Row-level security is forced, `xr_data` has no grant, and the bypass role has no DELETE (K10).
  * The migration is additive and its rollback is stated.
* **Values.** bigint and bytea values come through `$queryRaw` correctly: `0n` is compared as a bigint, and hashes are
  compared with `Buffer.equals`.
* **The once-only claim** is one conditional UPDATE, and its row lock serialises the claim. K9 shows three concurrent full
  passes raising one alert.
* **The alert carries no line content.** It names the chain, the firm and seq numbers only.

## Findings

### 1. Important: an alert that failed is never raised by the retry or by the next 30-minute run
* **Where:** `api/src/platform/audit/chain/checker.ts:66`. The test that misses it is `tests/check_aud1c_checker.ts:143-144`.
* **Bug class:** a lost alert on the retry path; a test that proves nothing.
* **What happens:**
  1. `save()` writes `intact = false` before `alertOnce` runs.
  2. When `raise` throws, the claim is undone and the run throws, which is correct so far.
  3. The retry is the same queue, so it is an incremental run, and so is every later 30-minute run. Line 66 skips any
     chain whose state is not intact, so `alertOnce` is never reached.
  4. The break (SA-11 BR-2, an immediate alarm) is raised only by the weekly full pass, up to 7 days later.
* **Test gap:** K8's "the retry raises it" calls `checker.run("full")`, not the retry's own mode, so it passes anyway.
* **Probe output:**
  ```
  A1 failing run: threw down state: false 3 4 hash -          (intact, last_seq, from_seq, reason, alerted_from)
  A2 incremental retry: alerted [] alerts for A: 0 state: false 3 4 hash -
  ```
* **Fix (root cause):**
  * Select `alerted_from` into `State`.
  * At line 66, skip only a break that is already alerted (`!st.intact && st.alertedFrom === st.fromSeq`).
  * Otherwise raise the stored range through `alertOnce`, or check the chain again.
  * Change K8's pass case to run `checker.run("incremental")`. It fails on this commit.

### 2. Important: the weekly full pass ignores the stored anchor, so a removed or rewritten tail is never reported
* **Where:** `api/src/platform/audit/chain/checker.ts:82`, where `mode === "full"` goes straight to `verifyChain` from seq 1,
  and `save()` on an intact result, which clears the range and `alerted_from`.
* **Bug class:** a missed break; the state forgets its anchor.
* **What happens:**
  * `verify.ts:9-11` says a single pass cannot see lines removed from a chain's end, or a tail rewritten with new hashes.
    The stored `last_seq` and `last_hash` are what catch them, and only the incremental path compares against them.
  * If the tail is cut between the last 30-minute run and the weekly pass, the full pass finds a shorter chain intact. It
    saves `last_seq` = the new head, and the next incremental run's anchor matches. No alert is ever raised.
  * A head break already found and alerted is also erased by the next full pass, which marks the chain intact again with
    the metric at 1. That is the state the coming integrity read and the AUD-4s-i pill would show.
* **Probe output:** `platform` was verified to seq 5, then seq 5 was deleted as the owner with the triggers off. Then one
  full run and one incremental run:
  ```
  B1 after full then incremental: platform true 4 - - - alerts for platform: 0
  ```
* **Fix:**
  * Run the anchor comparison in both modes for every chain that is not a Sample chain.
  * Then, in full mode, check the whole chain from seq 1.
  * A full pass whose head is below `st.lastSeq`, or whose hash at `st.lastSeq` differs from `st.lastHash`, is a break
    (reason head or hash).
* **Tests, both failing on this commit:** delete the platform tail and then `run("full")`: a head break and one alert.
  After a head break, a later `run("full")` keeps the chain broken and raises nothing more.

### 3. Important: a demo reset that races a writer leaves one line on the old Sample chain, and that raises a false integrity alert
* **Where:** `api/src/platform/audit/chain/checker.ts:82` (the first run and the full run) and `:89` (the restart).
* **Bug class:** a false alarm on Sample data (P-571 (1)).
* **What happens:**
  * Part 1's review raised this for part 2 to handle (`screens/AUD-1c/review.md:89-90` and `:332-334`). A line that
    commits after the reset's DELETE took its snapshot stays on the old `sample:<workspace>` chain with no seq 1, until
    the orphan sweep removes it.
  * The checker's restart path re-verifies from seq 1 and reports a gap. It raises `audit_chain_break`, which pages
    (`deploy/cdk/lib/observability.ts:25`) and can open a breach draft. The metric also drops to 0.
  * This contradicts the file's own claim at `checker.ts:7-8`: "A Sample demo chain restarts … never a break".
* **Probe output:** 4 lines on a demo workspace were checked. Seq 5 was written, then seq 1-4 were deleted under
  `app.audit_sample_reset`:
  ```
  C1 lone Sample line seq 5: broken 1 alerts: 1 false 4 1 gap 1
  ```
* **Fix:**
  * For a `sample:` chain, skip it (or record it intact) when its workspace row is gone; the sweep will remove it.
  * Also, or instead, treat a chain whose lowest seq is above 1 as a restart, not a break.
  * A changed line on a live Sample chain must still alert (K6 fail keeps that).
* **Test:** add the lone-line case to K6 as a pass case: no alert, metric 1. It fails on this commit.

### 4. Nit: comments say an alarm exists that does not
* **Where:** `checker.ts:15-16` and `metrics.ts:100` ("PF-23c alarms on its absence and on a 0").
* **Bug class:** a comment that claims a safeguard.
* **Why:** no alarm on `audit.chain_verify_ok` exists. `deploy/cdk/README.md:67` says this checker PR adds it (see
  Question c).
* **Fix:** reword the comments to say the alarm is still to be added, until it is.

### 5. Nit: K11 runs the job on the owner's client, so the wall is not exercised
* **Where:** `tests/check_aud1c_checker.ts:175`, where `checker` is built on the `xr_studio` client.
* **Bug class:** a test that bypasses the wall.
* **Why:** the role switch to `xr_staff_bypass` is never tested here. My probe shows it works: refused with no scope, runs
  under `asJob`.
* **Fix:** build one checker on `walledPool` with `oneQueryPerCaller` and `wallUnscopedQueries()`, as
  `check_fo9a_duplicates.ts:234` does. Assert a refusal outside `asJob` and a pass inside it.

### 6. Nit: new unsealed lines never alert while older ones remain
* **Where:** `checker.ts:73-76`.
* **Bug class:** alert deduplication that is too coarse.
* **Why:** 'unsealed' always claims with `fromSeq` 0, so a second batch of unsealed lines raises nothing until the count
  first returns to 0.
* **Fix:** claim on the count, or on the newest unsealed line's time.

## Questions (left-out work and deviations, for the Lead)
* **a. The alert kind stays `audit_chain_break`.** This departs from the ruled rename to `audit.chain_integrity_failure`
  (SA-11-6; Lead 61 on #1870; brief line 11).
  * My judgement: acceptable for this PR only if the Lead rules on it. The rename now reaches the CDK alarms, the breach
    register's `BREACH_ALERT_KINDS` and 4 suites, which is beyond the brief's touch list (2 test lines and
    `ports/alert.ts`).
  * It should be its own small PR, or the Lead withdraws the ruling. It must not stay open silently.
* **b. Left out of this PR, the rest of the row:**
  * `GET /api/platform/audit/integrity` (`agent/audit:read`) and the system-wide service for PF-4s's route.
  * The `chain.restarted` line.
  * The brief's file name `tests/check_aud1c_verify.ts`, and its DW6, DW7 (the route half) and DW10 (403). The K cases
    here cover DW6 (except a mid-chain deletion reported as a gap through the checker), DW8, DW9, and DW10's metric half.
  * Carry part 1's breaker m6 (`screens/AUD-1c/review.md:152-155`) into the route: refuse an unknown key, or read 0
    lines as "nothing checked", and lower-case the firm id.
* **c. The absence alarm on `audit.chain_verify_ok` is not added.**
  * SA-11-6 names it, and `deploy/cdk/README.md:67` says "AUD-1c's checker PR adds it here, with `alarmFindings`". This PR
    does not.
  * Without it, a checker that stops running is noticed by no one.
  * This needs an X-row, or a line in this PR.
* **d. The bypass audit is "platform" although the checker reads every firm's lines.** I accept it, with a reason:
  * A per-firm line every 30 minutes would grow every firm's chain by one line per run, and those are the lines the
    checker then reads.
  * The checker brings back only seq numbers and hashes. The content is hashed inside the database and never leaves it.
  * There is a precedent with a Lead ruling: `platform.console.support-queue` (Lead 1 on #3155).
  * The Lead should still confirm it. `firm-scope.ts:125-129` defines "platform" as a use that touches no firm's rows.
* **e. State rows for old `sample:<workspace>` chains are kept for good.** Each demo reset adds one row, and nothing
  removes them. Harmless today. Prune them, or name them in the register.

Reviewer: Changes ec46ca44424151766e8b1134a7da7931db221612

## Round 2 (diff only: `git diff ec46ca444..9e4cfc1de`)

**1 Important (Important 2, still open in part), 1 Nit, 0 Pre-existing**

* What I ran:
  * `tsx studio/tests/check_aud1c_checker.ts` on a worktree of `9e4cfc1de`: 39 passed, 0 failed.
  * My probe script again (session scratchpad, not committed; scratch database dropped).
* I read only this diff. The breaker's B1, B4, B5, B7 and B8 changes are inside it, and I found nothing wrong in them.
  * B4: an incremental intact save is guarded on the row it started from.
  * B5: a chain that throws is caught one chain at a time, and the metric reads 0.
  * B8: an alert the adapter did not raise undoes its claim.

### Round 1 findings
* **Important 1: fixed (root cause).**
  * `checker.ts` now reads `alerted_from`. An incremental run raises a stored break that has not been alerted yet,
    through the same conditional claim.
  * K8 retries with `run("incremental")` and fails on `ec46ca444`.
* **Important 2: fixed for a cut end; still open for a rewritten tail.**
  * The anchor read now runs in both modes, and a `head` break never heals. K5 has the "cut just before the weekly pass"
    case and the "never heals" case.
  * The anchor read at `checker.ts:115` still runs only when `st.intact`. A rewritten tail is caught by the anchor (a
    self-consistent new hash at `last_seq`), but the next full pass verifies the rewritten chain from seq 1. It finds the
    chain self-consistent, saves it intact and clears the range and `alerted_from`.
  * The round-1 text named this half: "whose hash at `st.lastSeq` differs from `st.lastHash` is a break".
  * Probe at `9e4cfc1de`. Firm A's seq 3 was changed and its `entry_hash` recomputed as the owner with the triggers off:
    ```
    R1 incremental after rewrite: broken [A] state false 3 3 hash 3 alerts 1
    R2 next weekly pass: broken [] state true 3 - - - metric ok true
    R3 rewrite just before weekly: state false 3 3 hash 3
    R4 the weekly after: state true 3 - - - alerts B 1
    ```
  * So the alert is raised once, as before. One week later the checker's state and the metric say the forged chain is
    intact. That state is what the integrity read and the AUD-4s-i pill will show.
  * Bug class: the state forgets its anchor (the same cause as round 1's Important 2).
  * **Fix:** for a chain that is not a Sample chain, compare the anchor whether or not `st.intact`. A broken save never
    moves `last_seq` or `last_hash`, so they stay the last verified line.
    * In a full pass, keep the chain broken when the anchor still differs, instead of letting the pass from seq 1 heal it.
    * Add K5's "rewritten tail never heals" pass case. It fails on this head.
* **Important 3: fixed (root cause).**
  * A `sample:` chain whose workspace row is gone is left out.
  * K6's leftover case covers it: a gone workspace, no seq 1, no break, no state row.
  * A changed line on a live Sample chain still alerts (K6 fail).
* **Nit 4: fixed.** The comments now say the alarm is not on main yet.
* **Nit 5: fixed.** K11 runs on the walled pool: refused outside the job's use, works under `asJob`.
* **Nit 6: fixed.** 'unsealed' is claimed by its count, and K7's second batch alerts again.

### New in this diff
7. **Nit:** `checker.ts:98`. Claiming 'unsealed' by its count also re-alerts when the count goes down. A demo reset may
   delete unsealed Sample lines while others remain, and that raises a second `audit_chain_break` for nothing new.
   * Bug class: deduplication on a value that is not monotonic.
   * Fix: re-alert only when the count rises, e.g. `WHERE alerted_from IS NULL OR alerted_from < count`.

### Verdict
* After round 2 one Important stays open: the second half of Important 2. Under REVIEW.md §6 that is a Block, and the tech
  lead decides.
* The fix is one condition plus one test. A third round on that diff needs the tech lead's `Lead allows round 3:` line.

Reviewer: Block 9e4cfc1de480b095aa542f9f42e9723a1b465cf6

## Round 3 (diff only, Lead 7: `git diff fb795a4d4..3220aac8f -- '*.ts'`)

**0 Important, 0 Nit, 0 Pre-existing**

* What I ran: `tsx studio/tests/check_aud1c_checker.ts` on a worktree of `3220aac8f`: 44 passed, 0 failed.
* **The fresh reviewer's Important: fixed (root cause).**
  * `checker.ts:107` now verifies from scratch only a chain that is intact at `last_seq` 0.
  * A firm or platform chain broken at seq 1 (saved with `last_seq` 0) now reaches the never-heals guard at `:112`. In a
    30-minute run it keeps its break. In a full pass it moves only to a break further back.
  * A Sample chain broken at seq 1 behaves as before. It is skipped by the 30-minute run (`:78`), and the full pass checks
    it from seq 1, so a reset restart still heals it.
  * The new K12 case (break at seq 1, chain emptied, then full, 30-minute and full runs, one alert) fails on the old
    condition, as the builder reports (43/1 on `fb795a4d4`).
* **The Nit: fixed.** `st.alertedFrom !== st.fromSeq` alone has the same meaning: a null `alerted_from` against the
  non-null `from_seq` that the CHECK rule requires for a broken row is still unequal, and both are bigints compared by
  value.
* **Round 2's open Important** (the second half of Important 2, the rewritten end): the coordinator reports it fixed in
  `fb795a4d4` by "a break on a firm or platform chain never heals". The guard I read at `:109-116` is that rule. I did not
  re-review `ec46ca444..fb795a4d4` (outside this diff, Lead 7's scope).
* No new finding in this diff.

Reviewer: Approve 3220aac8f6852a00f7632ec882830e82aa920caf
