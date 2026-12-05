# QA-844 break report: anchoring the audit chain head in the write-once archive (R1.97, the tamper-evident audit chain; SA-11-5)

Commit c5ad8019de (branch claude/cool-gauss-qgj4ve). This is a backend cron job, so there is no screen. The attacker is the
database owner, who can set `session_replication_role = replica` (triggers off) and change any table. Every finding below
was proved on a scratch database `xr_brk844_<pid>`, built from every migration, with the in-memory fake archive and no
network. The scratch database was dropped afterwards. Scripts: `/tmp/claude-0/s/398963870332/scratchpad/brk844.mts` and
`/tmp/claude-0/s/398963870332/scratchpad/brk844b.mts`. Both copy the helpers from `tests/check_qa844_chain_anchor.ts`.

## Findings

**B1 Blocker: a chain whose lines are all gone is never checked against its anchors.**
`anchor.ts:98-100` builds the list of chains from `SELECT DISTINCT chain_key FROM audit_event`, which is the database
the attacker controls. It never uses the archive's own `audit-chain/<chain>/` prefixes. It also ignores the job's own
`aud_chain_anchor` rows.
Steps: anchor 7 firm chains (4 lines each). As the owner, run
`delete from audit_event where chain_key = K; delete from aud_chain_check where chain_key = K`, then run the anchor job
and a full checker pass.
Expected: `audit_chain_break` for K, because the archive still holds `audit-chain/K/head-…04.json`.
Actual: `chains` drops from 7 to 5, K is not in any list, and no alert is raised by either job. K's anchor is still in
the archive and its `aud_chain_anchor` row still exists (count 1), but nothing reads them.
A variant: respell every line's `chain_key` as upper-case (`update … set chain_key = upper(chain_key)`). The `UUID`
filter at `:100` drops the new key and the old key no longer exists, so the anchor job is silent again.
This is the worst tampering there is (a firm's whole trail deleted), and the code comment at `:13` says the archive is
trusted over our own tables. The checker catches this case only through `aud_chain_check`, a table the same attacker
deletes.

**M1 Major: setting `aud_chain_anchor.mismatch_seq` switches the check off for good, with no alert.**
`anchor.ts:119` skips any chain whose `mismatch_seq` is set, before it reads the archive. The migration header says the
row is "never trusted for the check", but here it decides whether the check runs at all.
Steps: run `update aud_chain_anchor set mismatch_seq = 1 where chain_key = M`. Rewrite M from seq 1 with fresh hashes.
Delete M's `aud_chain_check` row. Run the anchor job twice and a full checker pass.
Actual: M shows up in `mismatched` but in no run's `alerted`. There are 0 alerts in total, and the checker reports
`broken: []`. With M's `aud_chain_check` row left in place, the checker does alert (its stored last hash differs), so the
anchor job adds nothing here.

**M2 Major: an archive list that comes back empty or short makes the job re-anchor a rewritten chain from genesis and
accept the rewrite.**
`anchor.ts:122-124`: when `latest()` finds no anchor, the job verifies the chain from genesis and writes a new head
anchor. It never compares with `aud_chain_anchor.anchored_seq`, which is already 6.
Steps: anchor Z at seq 4 and seq 6. Rewrite Z from seq 1 and write one more line (head 7). Let `list` return `[]` for one
run. Then run the anchor job twice and a full checker pass.
Actual: the run anchors `head-…07.json` holding the rewritten hash, with no alert. Every later run sees seq 7 as the
latest anchor, and it matches, so the rewrite is accepted for good. The older anchors (4 and 6) are never read again.
The real S3 adapter does page through the list (`write-once/s3.ts:111-114`), so this needs an adapter bug, a wrong
prefix or a stale replica. Still, the job fails open even though it already has the number it needs to detect this.

**m1 Minor: `HEAD_KEY` is not tied to the chain prefix, so a nested key can mask the real head.**
`anchor.ts:50` and `:164`: `audit-chain/X/z/head-…01.json` passes the filter and sorts after `audit-chain/X/head-…08.json`,
so seq 1 becomes the "latest" anchor. Steps: plant a true anchor for seq 1 under `z/` (the write-once store accepts new
keys), then rewrite X from seq 2.
In the run, the rewrite was caught only because the head was still 8, so writing `head-…08` collided with the existing
key and the read-back did not match. If the chain advances before the run, the job writes a new head key and accepts the
rewrite, as in M2. This needs put access to the bucket, which the app's credentials have.
A related weakness: only the newest anchor is ever checked, so anyone who can put a newer, forged anchor hides every
older one.

**m2 Minor: lines written after the last anchor can be rewritten and then get anchored.**
Steps: P anchored at 4, two more lines written, seq 5-6 rewritten before the next run. Result: P is anchored at 6 with the
rewritten hash and no alert. The protection only reaches lines up to 30 minutes old. This is inherent to the design but
not written down in the anchor's header or the MODULE row.

**m3 Minor: an anchor seq above the largest 64-bit integer is treated as a store failure, not a mismatch.**
An object `head-9999999999999999999.json` passes the 1-19 digit check (`:62`). The SQL bigint parameter then throws in
`matches()`. Result: the job tries 3 times and raises `audit_write_failed` once. After that the chain is never checked or
anchored again, and only the `error` log repeats. It is still alerted once, so this is not silent.

**m4 Minor: with no archive bound in production, the job only logs.**
`anchor.ts:96` writes a `warn` log line (`audit_chain_anchor_off`) every 30 minutes and raises no alert. If the variable
is missing in production, SA-11-5 is quietly off. Compare `ports/audit-archive.ts:4-5`: "a caller with no archive refuses
its step … never a silent pass".

**m5 Minor: errors are logged under the wrong name.** Errors outside the per-chain `try` (the state insert and select at
`:117-118`) are logged as `audit_chain_anchor_alert_failed` (`:108`) even when no alert was involved. They are rethrown,
so this is not silent.

## What held
- A rewrite that reaches the anchored line is caught, including when the head has advanced since (test A4 and my own run).
- An end cut below the anchor is caught, and so is a removed anchored line.
- Deleting the `aud_chain_anchor` row: the job recreates it and re-reads the archive.
- A `seq` set to NULL with `chain_key` kept: the line at the anchored seq is missing, so it counts as a mismatch.
- A valid JSON object at a higher seq with a forged hash, or garbage at the latest key: caught as a mismatch (X/Y and A8).
- Keys of the wrong seq width are ignored and cannot hide anything.
- UUID-shaped chain prefixes cannot overlap.
- An alert adapter that returns `raised:false` every time: the claim is undone and the next run raises it (Z: 0, then 1).
- An alert adapter that throws: the run throws, so the job is retried.
- Two concurrent runs: one object per head (W), the second sees the same hash and stops there, and each alert claim is
  raised once.
- A persistently failing store: one `audit_write_failed` per spell, with the error logged every run.
- A `list` or `get` that throws: retried, then alerted.
- A Sample `chain_key` is filtered out at `:100` and refused by the table check.

Round-1 verdict: Block

## Round 2 (b50e2b2dbc)

Same attacker and setup: scratch databases `xr_brk844_<pid>` on 127.0.0.1:54329 (dropped), fake archive, no network. Round-1
scripts re-run (their `list` wrappers now pass `startAfter`; the poke now sets `mismatch_at` too, which the new check
constraint requires). New scripts: `/tmp/claude-0/s/398963870332/scratchpad/brk844c.mts` and `brk844d.mts` in the same folder.
The team's test passes 54/54 at this head (`tsx --tsconfig api/tsconfig.json tests/check_qa844_chain_anchor.ts`).

### Round-1 findings
- **B1 Fixed.** All of K's lines and its `aud_chain_check` row deleted: `audit_chain_break` for K. Every line respelled
  upper-case (U): `audit_chain_break` for U. The chain list now also takes the state table and the archive index (`anchor.ts:122-136`).
- **M1 Partly fixed (see N1).** The check now runs whatever `mismatch_seq` says (`:159`). One poke (right seq, a recent past
  `mismatch_at`, checker row deleted) delays the alert by exactly 24 h (first alert at +24 h), as the header says.
  A poke that is repeated, or a trigger, still switches the alert off for good.
- **M2 Fixed.** The list answers `[]` for one run: the index read fails (`audit_write_failed` on `platform`), and Z is a
  mismatch and alerted (hint 6, nothing listed, `:208`). No new genesis anchor is written. The archive keeps only seq 4 and 6.
- **m1 Fixed.** Any object listed under the chain's folder that is not an anchor key of that chain is a mismatch
  (`:203-204`, `seqOfKey` `:71-76`). The nested `z/head-…` key raised `audit_chain_break` for X in both scripts.
- **m2 Fixed (stated).** The header now states the limit (`:36-38`). It is extended for the jobs' own lines (N5).
- **m3 Fixed.** `head-9999999999999999999.json` is above `MAX_SEQ`, so it is not an anchor key and counts as a mismatch: Y
  got `audit_chain_break` (fromSeq 4), not a store failure.
- **m4 Not fixed, accepted.** Still only the `warn` log line `audit_chain_anchor_off` (`:120`). The header lists it as the tech lead's question.
- **m5 Fixed.** An index error is logged as `audit_chain_anchor_failed` with chainKey `index` (`:133`). An error in a chain's
  table steps is logged as `audit_chain_anchor_chain_failed` (`:143`).

### New findings
**N1 Major: one trigger silences the mismatch alert for good, and no log line outside the database names the chain.**
`alertMismatch` (`:261-263`) raises only when its `UPDATE` claim touches one row. A mismatch whose claim is lost writes no
`warn` or `error` line, only the `info` count in `audit_chain_anchor` (`:146`).
Steps: `create trigger … before update on aud_chain_anchor for each row when (old.chain_key = K) execute function f()`,
where f returns NULL. Rewrite K from seq 1 and delete K's `aud_chain_check` row. Run the job 100 times (50 h).
Actual: K is in `mismatched` on every run. 0 alerts, 0 `warn`/`error` lines naming K, and the checker reports `broken: []`.
The variant without a trigger, refreshing `mismatch_at` before each run, gave 0 alerts in 75 h.
This is round-1 M1 again with one more statement. The header's "a poked claim delays the next alert by a day at most"
(`:22-24`) does not hold. By contrast, a failing archive step logs `error` on every run (`:179`), so it is never silent,
even with `write_failed_at` poked (one error line per run, no alert for 24 h).

**N2 Minor: if the index write fails after a first anchor is written, a chain can still disappear unseen (B1 in a window).**
`:167` writes the anchor, then `:171` writes the index. If the index put fails, the run returns before `:184`, so
`anchored_seq` stays 0. The "index lacks an anchored chain" rule (`:129`) only looks at rows with seq above 0.
Steps: new chain G (3 lines). The index put fails once: `audit_write_failed` for G, the archive holds `head-…03`, and the
row has seq 0. Before the next run, delete G's lines and its row. Actual: G is in no list on any later run, and there
are no new alerts. The checker is silent too.

**N3 Minor: one phantom state row stops the first anchor of every new firm, and the alert names the wrong cause.**
Steps: `insert into aud_chain_anchor (chain_key, anchored_seq, …) values (<unused uuid>, 5, …)`. Every run then fails the
index rule (`:129-130`). Every chain with no anchor yet is refused its first anchor (`:209`): new firm N stayed
unanchored for 4 runs, so its lines can be rewritten freely. Alerts, once a day: `audit_write_failed` on `platform` and on
N, and `audit_chain_break` for the phantom chain. These alerts say "write failed", and only the log gives the real cause.
Deleting the row restores anchoring on the next run. It is loud, so Minor.

**N4 Minor: the index-failure alert repeats every 30 minutes, not once a day.** The index failure claims
`write_failed_at` on `platform` (`:134`). Later in the same run, the `platform` chain succeeds and clears it (`:184`).
With the phantom row from N3 and one real platform line per run, there were 6 `audit_write_failed` alerts in 3 h.
The header (`:32-33`) says "again each day". This is noise, not silence.

**N5 Minor: the jobs' own lines on `platform` can wait unanchored for any length of time.** The "no advance" rule (`:228-230`)
holds `platform` back while only the audit jobs write to it. Simulated: 96 own lines over 48 h, `anchored_seq` stayed
at 2. Those lines were rewritten, then one real line arrived: `platform` was anchored at seq 99 holding the rewrite, with
no alert. The header (`:36`) says "at most about 30 minutes". Only the jobs' own lines are exposed.

### What held (round 2)
- The own-line rule cannot hide a real line. Only `touchPlatform` writes `platform.bypass` with firm_id NULL and
  entity_key = a use name (`firm-scope.ts:376-381`). The three job uses have `routes: []`, so no firm's path reaches them.
  A firm's chain never matches the rule, because its firm_id is never NULL.
- Hint lowered to 1: the anchor at 8 was still found, and a rewrite from 5 was alerted. Hint raised to 100: a mismatch
  was alerted. State row deleted with lines intact: the row was recreated, the whole list read, and no false alert raised.
- Lines and state row both deleted: the index still names the chain, so it is checked (B1).
- The index rule cannot be skipped from the database: the index is read from the archive, and lowering a row's seq to 0
  leaves the chain indexed.
- A one-off poke of `mismatch_at` or `write_failed_at` gives exactly 24 h of quiet, then the alert comes.
  A quiet alert adapter, two concurrent runs, one object per head: all as in round 1.

Verdict: Changes
