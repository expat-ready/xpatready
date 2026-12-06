# Break pass, round 2: AUD-2s (R1.97, the tamper-evident audit chain) on a capped archive

Head under test: 6aae77b1bc368d53235a2b2c6178e301a5afeb8b. Diff read: `git diff dbc289e629..6aae77b1bc`.
Worktree: /tmp/claude-0/s/285820749319/scratchpad/brk2, now removed. Scratch checks `tests/zz_brk2.ts` and `tests/zz_env.ts` ran in the worktree only. Scratch databases `xr_brk2_<pid>` on 127.0.0.1:54329 were dropped. No AWS, no :4400, US$0.
Baseline on the untouched tree, all green:
- `tests/check_qa844_chain_anchor.ts`: 63/0
- `tests/check_aud2_s3_archive.ts`: 44/0
- `deploy/cdk npm test`: 237/0

## Findings

### M1 (Major): on the capped archive, the database owner can still get a rewrite blessed inside the window by raising `anchored_seq`. This reopens breaker M2 on staging.
- **Where:** `anchor.ts:229-232` together with `expired()` at `anchor.ts:247-255`.
- **How it happens:**
  - `latest()` lists only from the table's hint (`startAfter anchorKey(hint-1)`).
  - An empty listing is now first checked with `expired(key, hint)`, which reads the line at the hint seq from the same database the attacker controls.
  - Both the hint (`aud_chain_anchor.anchored_seq`) and that line's `at` (`audit_event.at`) belong to the database owner. That owner is exactly who the anchor defends against (header lines 6-9, breaker N1).
  - The archived anchor itself does not need to be missing. It only has to sit below the raised hint, so the listing never returns it.
- **Repro** (`zz_brk2.ts` S1, capped fake archive with `keepDays: 1`):
  1. Firm A has lines 1..5. A run writes `head-…05` (1 h old, well inside the window).
  2. Append line 6.
  3. As the owner with triggers off, rewrite the whole chain from genesis with fresh, linked hashes. Line 6's `at` is set to now − 3 days. `at` is part of the canonical form, so the hash is recomputed.
  4. `update aud_chain_anchor set anchored_seq = 6`.
  5. Run.
- **Actual:**
  ```
  S1 run {"mismatched":[],"anchored":["…b0001"]} alerts for A []
     expired [{"event":"audit_chain_anchor_expired","what":"head","seq":"6"}]
     head-5 still in archive: true   anchors A: [head-…05, head-…06]
  S1 next run {"mismatched":[]} alerts A 0   row 6|
  ```
  - The rewritten chain is verified from genesis and gets a fresh `head-…06`.
  - The intact `head-…05`, which holds the original hash, is never listed again.
  - The only trace is one `warn` line. There is no `audit_chain_break`.
- **Expected** (the Lead 36 ruling and the header at `anchor.ts:48`): "Inside that window … a missing anchor is still a mismatch". Header line 18 also says "a raised [hint] … is a mismatch (breaker M2)". At dbc289e629 this repro raised `audit_chain_break`.
- **Scope:**
  - Staging only (`keepDays` set). Production holds (see below).
  - It defeats exactly the rewrite the anchor exists to catch, on the archive this PR wires.
  - The comment's guarantee "a line is always written before its anchor, so a younger one can never pass" assumes the database's `at` can be trusted. It cannot.

### m1 (Minor): a chain already in `audit_chain_break` is cleared without notice once its anchor lapses
- **Where:** `anchor.ts:175`, reached after `expired()` returns true.
- **Repro** (`zz_brk2.ts` S2):
  1. Rewrite firm B from genesis 1.5 h after its anchor. The next run raises `audit_chain_break`, as it should.
  2. Move the clock 2.1 days and let the lifecycle sweep run.
  3. The next run logs `audit_chain_anchor_expired` (index and head), writes a fresh head over the rewritten chain, and sets `mismatch_seq` to NULL.
- **Actual:** `S2 past {"mismatched":false,"anchored":true} alerts B 0 row B 3|null`.
- **Expected:** a chain whose last state was "mismatch" is not blessed by expiry alone. The ruling covers "missing past keepDays + 1"; it does not say a live mismatch should be wiped.
- **Why Minor:**
  - The break was paged on every run for about 2 days before it was cleared.
  - Staging holds only test lines.
  - The PR's own test asserts "the mismatch cleared" only for a chain that was never rewritten.

## What held
- **Production stays uncapped.** `expired()` returns false unless `keepDays` is a number (`anchor.ts:248-249`).
  - S4 ran the same lapsed state on `fakeAuditArchive` without `keepDays`, and again with `keepDays: null`: 4 mismatches, an index failure, 0 `audit_chain_anchor_expired` lines.
  - The constructor and `auditArchiveOf` refuse 0, NaN and non-integers, so no falsy cap is possible.
- **The M1 scenario from round 1 is fixed.** S3: firm C was idle for 3 days on the capped archive. One run every 30 min (144 runs), a `platform` line every 2 h, and a lifecycle sweep removing objects ≥ 2 days old before each run. Result: 0 mismatches, 0 failures, 0 alerts, 0 error lines. C got 2 expired re-anchors, and its head is present at the end.
- **Slow anchors do not open the window from the archive side.**
  - An anchor written long after its line (a stalled job, or `OWN_LINES_ANCHOR_MS`, the 6-hour wait before the jobs' own lines are anchored) is reached by `expired()` only when the listing is empty.
  - The bucket denies every `s3:DeleteObject*` to everyone (`ARCHIVE_DENY`, `lib/audit-archive.ts:44`). So inside the window only the lifecycle can empty a listing, and lifecycle removal is always at least keepDays + 1 days after the anchor was written, which is after its line.
  - Without the hint raise in M1, I found no way to fire `expired()` inside the window.
- **A deleted line at the anchored seq** makes `expired()` false (`EXISTS` finds no line), so it is still a mismatch. A rewritten line with its anchor present is caught by `matches()`; the expiry path is not reached.
- **Index entry missing while the head is present.**
  - Only the lifecycle can remove an index entry, which is removal ≥ 2 days after the first anchor ≥ the first line.
  - A state row for a chain with no lines gives `COALESCE(…, false)`, so the index still fails loudly (`audit_write_failed` on `platform`).
  - A planted row for an old chain now only logs a `warn` instead of blocking every first anchor. That is less denial of service, not a weaker check.
- **`PLATFORM_ENVIRONMENT` checks (round-1 m1).** These cases behave as intended: `test` without a cap is refused, `production` with a cap is refused, and `" test "` and `" production"` are trimmed and refused the same way.
  - `TEST`, `local` or unset all give `keepDays` null. This is not a gap, because the one settings loader refuses an unset or unrecognised `PLATFORM_ENVIRONMENT` at start-up (`config/settings.ts:158,160`).
  - On `local`, IAM gives no `PutObject` grant on the archive outside the task role.
  - Left over from round 1, not re-raised: `test` with a cap of 2 to 366 is still accepted by the app. Only CDK pins the cap to the bucket's days.
- **CDK cap check (round-1 m2).** The suite passes 237/237. The new plants pass: a second container (first or second), a duplicate `KEEP_DAYS`, `KEEP_DAYS` as a secret, and the migration task carrying the bucket.

Breaker: Changes 6aae77b1bc368d53235a2b2c6178e301a5afeb8b
