# Break pass, round 3: AUD-2s (R1.97, the tamper-evident audit chain) on a capped archive

- **Head:** d62aae820945745f624d907370d8a6e0136cf3d8. **Diff read:** `git diff 6aae77b1bc..d62aae8209`, which changes `anchor.ts` (the header and `latest()`) and the AUD-2s cases in `tests/check_qa844_chain_anchor.ts`.
- **Where it ran:** worktree /tmp/claude-0/s/285820749319/scratchpad/brk3, now removed. The scratch check `tests/zz_brk3.ts` existed in the worktree only, on a capped fake archive (`keepDays: 1`) plus an uncapped fake for production.
- **Scratch database:** `xr_brk3_<pid>` on 127.0.0.1:54329, dropped afterwards; none are left. No AWS, no :4400, US$0.
- **Baseline on the untouched tree:** `check_qa844_chain_anchor.ts` 65/0 and `check_aud2_s3_archive.ts` 44/0. Run with `tsx --tsconfig api/tsconfig.json`.

## Re-runs of round 2
- **Round-2 M1 is fixed.** Repro: append line 6 to firm A, back-date it 3 days, rewrite the chain from genesis, then in one statement set `anchored_seq = 6` and clear `mismatch_seq`/`mismatch_at`.
  - Result: `audit_chain_break`. The log shows `mismatch::6`, `head-…05` is still listed, and nothing is expired or written.
  - Same result with an owner trigger that keeps `mismatch_seq` NULL (S1b). The full-folder listing (`anchor.ts:238`) is what catches it, and it does not depend on the database.
- **Round-2 m1 is fixed for the plain case.** Repro: rewrite B 1 h after its anchor, which raises a break. Then lapse B's head and index at 2.6 days.
  - Result: still `audit_chain_break`. Only the index lapse is logged, there is no fresh head, and `mismatch_seq` stays 4.

## Findings

### m1 (Minor): the "no break open" check reads `mismatch_seq` from the database, which the owner can forge
- **Where:** `anchor.ts:181` (`broken = st?.mismatchSeq != null`), used at `anchor.ts:238`.
- **Repro** (S1c):
  1. Do the round-2 M1 repro on firm A. The break is raised on every run.
  2. As owner, `create trigger … before update on aud_chain_anchor` that sets `new.mismatch_seq := null, new.mismatch_at := null` for A.
  3. Move the clock to 2.6 days and lapse A's objects (`head-…05` and the index).
- **Actual:** `{"mis":false,"anch":true,"alerts":[],"logs":["expired:index:","expired:head:6"],"folder":["06"]}`. The rewritten chain is verified from genesis and gets a fresh `head-…06`. The next run is silent.
- **Expected** (Lead 36: "and no break is open"): the open break is not cleared by the lapse.
- **Why Minor:**
  - The alert does not depend on the database, so `audit_chain_break` was paged on every run for the whole keepDays + 1 days before.
  - It affects staging only, where the lines are test data.
  - It is the same class as round-2 m1. The rule holds against the lifecycle but not against the owner.

### m2 (Minor): after a lapse, an owner who lowers the hint to 0 (or deletes the row) restarts a broken chain with no trace
- **Where:** `anchor.ts:242-244`. With `hint == 0`, an empty folder and `indexed === false`, `latest()` returns null and never reaches the expired rule. `anchor.ts:150` skips rows whose seq is 0, so the index guard does not see the chain either. `anchor.ts:183` then clears `mismatch_seq` as "restored".
- **Repro** (S2b):
  1. Run the m1 re-run above: B is in a break after its objects lapsed.
  2. `update aud_chain_anchor set anchored_seq = 0 where chain_key = B`. `mismatch_seq` stays 4.
  3. Run.
- **Actual:** `{"mis":false,"anch":true,"alerts":[],"logs":[],"folder":["04"],"idx":true,"row":{"anchoredSeq":4,"mismatchSeq":null}}`.
  - The rewritten chain is re-anchored, the break is cleared, and there is no `audit_chain_anchor_expired` line or any other line for B.
  - S2c, which deletes firm F's row instead, gives the same result.
- **Expected:**
  - Per Lead 36, no break is cleared while one is open.
  - Per the header at `anchor.ts:57`, an expiry always logs `audit_chain_anchor_expired`. Here the chain restarts from genesis on a path that logs nothing.
- **Why Minor:**
  - It needs the database owner, a lapsed index and lapsed heads, and a break that was paged for keepDays + 1 days first.
  - It affects staging only.
  - Production holds (S5 below).

## What held
- **Folder emptied while lines are young (S3).** C's objects were removed at 1.5 days, after the lock but before the lifecycle would remove them. Result: `audit_chain_break` (`mismatch::3`), plus a loud index failure (`failed:["index"]`). Nothing was expired.
  - In S3b (E) the owner also back-dated the hinted line and rehashed the chain. That was expired and re-anchored, but it needs someone with bucket delete rights: the accepted residual.
  - Observation, not a finding: when the database owner works together with that person, the residual's "keepDays + 1 days after its anchored line" in effect becomes "after the lock", because the line's time is the database's.
- **Hint lowered (S4).** Lowering D's hint to 2 lists from 2 and finds `head-…05`, which matches. Nothing is raised, and `GREATEST` restores 5. Lowering it to 0 while the head is present lists the whole folder, with the same result. Lowering only escapes once everything has lapsed (m2).
- **Index guard.**
  - A row with seq above 0 whose chain's first line is young and has no index entry still fails loudly (`audit_write_failed` on 'platform', S3).
  - The rule stated for review round 2, I1 (the guard holds only in a chain's first keepDays + 1 days) matches what the code does.
- **Full-folder listing and paging.**
  - The second `list(prefix)` call has no `startAfter` and runs inside `tries()`, so an S3 error there becomes a counted failure, never an expiry.
  - The S3 adapter pages with `ContinuationToken` and sends `StartAfter` on the first page only (`write-once/s3.ts:119-130`). It refuses a truncated page without a token.
  - `check_aud2_s3_archive.ts` "every key is read across pages": PASS.
  - Any object in the folder, including a key that is not an anchor, counts as "not empty", so that case fails closed.
- **No false breaks from the lifecycle.** A line is always written before its anchor, and the lifecycle removes objects oldest first. So an empty folder means the newest head is at least keepDays + 1 days old, which is past its line. Late anchors (a stalled job, or the 6-hour `OWN_LINES_ANCHOR_MS` wait) only delay the empty folder.
- **Production never reaches `expired()`.**
  - `expired()` returns false unless `keepDays` is a number (`anchor.ts:257-258`). `keepDays` comes only from `auditArchiveOf`, which refuses a cap when `PLATFORM_ENVIRONMENT=production`.
  - S5 put the lapsed, hint-0, cleared-mismatch and empty-folder states on an uncapped archive. Result: 6 mismatches, the index and C failed loudly, and 0 `audit_chain_anchor_expired` lines.
  - No app code calls `archive.remove` on anchor keys.

Breaker: Approve d62aae820945745f624d907370d8a6e0136cf3d8
