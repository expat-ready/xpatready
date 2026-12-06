# Review: AUD-2s (R1.97, the audit archive on staging), round 2: diff only

PR expat-ready/xpatready#5338, branch `claude/youthful-wright-eipm07`. This round reviewed head **6aae77b1bc368d53235a2b2c6178e301a5afeb8b**, reading only `git diff dbc289e629..6aae77b1bc` (the qa/reviews moves are ignored), as P-277 and REVIEW.md §6.2 require. This is a risky path (REVIEW.md §5): infrastructure, permissions and audit tamper detection.

**1 Important, 0 Nit, 0 Pre-existing**

## What I ran (US$0, no AWS, never :4400, Postgres on 127.0.0.1:54329)
* check_qa844_chain_anchor: 63 passed, 0 failed.
* check_pf11c_close: 48 passed, 0 failed.
* check_aud2_s3_archive: 44 passed, 0 failed.
* `deploy/cdk`, `npm test`: 237 pass, 0 fail.
* I ran four mutations in a throwaway worktree at this head, so no tracked file was edited. The worktree is removed.
  * M-a: the anchor's two puts go back to `addYears(now, ARCHIVE_YEARS)`. Result: qa844 59/2. The new AUD-2s cap pass line fails.
  * M-b: the closure's put goes back to `addYears(now, ARCHIVE_YEARS)`. Result: pf11c 47/1. The new AUD-2s line fails.
  * M-c: `expired()` ignores `keepDays` (the rule fires on an uncapped archive too). Result: qa844 62/1. The "uncapped (production) … still raises audit_chain_break" line fails.
  * M-d: `expired()` uses no window (the cutoff is now). Result: qa844 61/2. Both the inside-window fail line and the past-window pass line fail.
* I ran one probe: a copy of check_qa844 in an untracked file, removed afterwards. Results are under finding 1.

## Round-1 findings
* **R1-1 (Important, test proves nothing): fixed, root cause.** The real `AuditChainAnchor` and `FirmClosure` now run against a capped archive and assert retain-until = now + 1 day (`tests/check_qa844_chain_anchor.ts:370-378`, `tests/check_pf11c_close.ts:182-190`). M-a and M-b show that each line fails when its caller reverts.
* **R1-2 (Important, incomplete guard): fixed, root cause.** `archiveCapFindings` (`deploy/cdk/lib/service-checks.ts:762-783`) now reads every container of every task definition. It refuses all of these:
  * a second service container;
  * an archive setting on any other task;
  * a setting named twice;
  * a setting given as a secret.

  It has fail cases with the side container placed both first and second (`deploy/cdk/test/audit-archive.test.ts:125-134`). This also covers breaker m2.
* **R1-3 (Nit): fixed.** The duplicate `"1"` assertion is removed.

## Other changes in the diff
* **Breaker m1 (`api/src/platform/audit/write-once/s3.ts:162-166`): sound.**
  * CDK sets `PLATFORM_ENVIRONMENT` to "test" for staging and "production" for production (`deploy/cdk/lib/service.ts:143`). Both checks therefore apply to the deployed tasks.
  * With no bucket, `auditArchiveOf` still returns null before the new checks, so local copies and CI are unaffected.
  * There are pass and fail lines in check_aud2_s3_archive.
* **Breaker M1, Lead 36 ("expired, not tampered"):**
  * It cannot fire on production. `expired()` returns false unless `archive.keepDays` is a number (`anchor.ts:248-249`), and m1 now refuses `KEEP_DAYS` when `PLATFORM_ENVIRONMENT=production`. M-c proves the uncapped fail line holds.
  * The uncapped path is not weakened. Both new call sites only add an exit before the old throw: `anchor.ts:142-145` and `:229-232`. With `keepDays` null they fall through to the old `Mismatch` and the short-index throw unchanged.
  * It **can fire inside the window**, as finding 1 shows.

## Findings

1. **Important: the "expired" rule dates an archive object by its line's `at`, not by when the object was written, so it fires inside the object's own keepDays + 1 day window (bug class: wrong timestamp source; claim the tests do not prove).**
   * **Where:**
     * `api/src/platform/audit/chain/anchor.ts:247-255`, the `expired()` method;
     * its uses at `:142-145` (index entry, dated by the chain's first line) and `:229-232` (head, dated by the anchored line).
     * The comment at `:43-48` argues "a line is always written before its anchor, so a younger one can never pass". That holds in only one direction. A young line gives a young object, so the rule cannot fire early for a new line. But an old line can stand for a young object, so the rule can fire early for that object.
   * **Why it fires early:** the staging bucket removes an object keepDays + 1 days after the object is written (Lead 36's rule, and the code's own comment at `:44`). An object is often written long after its line:
     * **Rewritten index entries.** Every index entry is rewritten after it expires, because `indexed !== true` leads to `putOnce` at `:203`. The rewritten entry is still dated by the chain's first line. So on staging, from day 2 of any chain's life onwards, a missing index entry is always excused, whatever its real age. The short-listing guard ("an index that lacks a chain our table saw anchored is not trusted", `:140-141`) is then off for every chain older than 2 days.
     * **Rewritten heads.** The same applies to a fresh head rewritten at the same seq after an expiry. It also applies to a head written days after its line, for example after a run of `write_failed` days, or for a chain that existed before the archive was wired, which is staging's first deploy.
   * **Proof (probe):** I added one step after the test's "past the window" run, at `tests/check_qa844_chain_anchor.ts:398`:
     * The fresh head and index entry written at t0 + 2.5 days are removed at t0 + 3.6 days. Their lock is over at 3.5 days, and the lifecycle would remove them only at 4.5 days, so this is inside their window.
     * Output: `{"mismatched":false,"anchored":true,"breaks":[],"expired":["index","head"]}`.
     * So a deliberate removal inside the window is logged as expired. No `audit_chain_break` is raised, and a fresh head is written from genesis.
     * The same path excuses a short or empty listing (eventual consistency, a partial page) while the objects are still locked.
   * **Risk:** this affects staging only, and production is untouched. The Lead's rule nevertheless says "missing past keepDays + 1 day", and the brief asks that it "cannot fire inside the window". The new tests prove the window only where the line and the object are about the same age (all lines are 1 h older than t0), so they do not prove the claim.
   * **Fix (root cause):** date each object by its own write time.
     * Record when the head and the index entry were last written. For example, add `anchored_at` and `indexed_at` to `aud_chain_anchor`, set in the same UPDATE that records `anchored_seq` (`:196`) and after the index `putOnce`.
     * Then let `expired()` compare those times with now − (keepDays + 1) days, and treat a missing time as not expired, so the rule fails closed.
     * This is a schema migration, so it stays on the risky path.
     * Add a fail line like the probe: a rewritten head or index entry missing inside its own window is still `audit_chain_break`.
     * Alternatively, the Lead resolves it with a one-line reason (REVIEW.md §5). An example: "on staging any missing anchor of a line older than keepDays + 1 day is excused, and the index guard is off after 2 days". The code comment and the PR's claim must then say so plainly.

## Questions (left-out work, P-582)
* The round-1 question still stands: the row's staging-deploy pass line (one `head-*.json` and no `audit_chain_anchor_off` in the staging log) cannot be proven here. It stays open on the row or becomes an X-row.
* An existing worktree at `/tmp/claude-0/s/285820749319/scratchpad/brk2` (another agent's) was left alone.

Verdict: Block 6aae77b1bc368d53235a2b2c6178e301a5afeb8b
