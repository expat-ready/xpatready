# AS-1g review, round 4 (fresh reviewer, diff only; Lead 17 allowed it)

PR expat-ready/xpatready#3478, branch claude/runtime-as1g-score-grids. Diff read: `a8362c74d3c3d168a1591490fc0c8d87931b601e..478f17aa6455ddf48d6000569b95a8efd610cb5d` (10 files, +55 -8). Studio = `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio`. Risky PR (it changes the database schema, REVIEW.md §5).

**1 Important, 1 Nit, 0 Pre-existing**

## What I ran
* Isolated copy `rev4_as1g` on :4437 (PostgreSQL on 127.0.0.1:54329 was down, so I started it with `/usr/local/bin/pg_ctl`). Then `npx tsx tests/check_as1g_score_grids.ts 4437 xr_studio_rev4_as1g` gave **62 passed, 0 failed, exit 0**.
* **The real race, release vs withdraw**, scripted by me (not the builder's SQL stand-in). A psql session held `score_grid:as1g.sample_grid`, two calls queued behind it, then I let go of the lock:
  * Withdraw queued first, release second: withdraw 201 (grid removed, as no grid came before it). Release **409 GRID_CHANGED**. No new config_release (still v5). Change WITHDRAWN.
  * Release queued first, withdraw second: release 201 (v6 carries 8 points). Withdraw **409** ("already released"). Change RELEASED, stored sha unchanged.
* Then I stopped the copy (database and files removed) and stopped PostgreSQL again. Live AI was off, US$0, and :4400 was not used.

## Round-3 items checked
1. **Race (round 3 review I-1).** Fixed for the single-combination approve (`api/src/studio.ts:1126`), at the root cause. `gridsUnchanged` is the first statement in the transaction. `pg_advisory_xact_lock` is held until commit or rollback, on the same interactive-transaction connection. The re-read runs after the lock, and under READ COMMITTED that statement sees the committed withdraw or apply. **Lock order and deadlock:** propose (`library-score-grids.ts:183`), apply (`:223`) and withdraw (`:242`) each take one key lock. Before it they take nothing except `touchPlatform`, which only inserts an audit line and takes no lock the release needs. The release takes nothing before its key locks and takes them in sorted order, so I found no wait cycle. `releaseScoreGrids`' `updateMany` with the status guard (`:294`) is right. **The shared-draft path is not fully fixed: see I-1.**
2. **Withdraw.** Fixed. When `before_sha256` is set without `before`, it is refused with nothing deleted (`library-score-grids.ts:251`). The audit line is now inside the transaction. An invisible-only reason is refused (`library-changes.ts:325`, tested). See N-1 for one gap.
3. **Wording and records.** GRID_AWAITS_RELEASE now reads right for one combination and for several. `"score grid"` is in CONFIG_ENTITIES. The `// utc-day:` reason is there, as are the four module row fragments. The schema change is a comment only.
4. **Tests.** The race pair would fail without the fix. Without the lock, the release does not wait, it commits before the SQL change and the fail test sees a 201. Without the re-check, it ships. The 3 s sleep can only make the test fail when it should pass, never pass when it should fail. **But no test drives the shared-draft call** (`studio.ts:1191`): deleting that line passes all 62.

## Findings

**I-1 (Important): the shared-draft release can still ship a grid the library no longer holds.** Location: `api/src/library-score-grids.ts:267` (with `api/src/studio.ts:1191`). Bug class: race, check keeps only the last value. Fixes round 3's I-1 only partly; the shared-draft call is still the symptom.
`gridsUnchanged` keeps one sha per key (`grids.set(g.key, g.sha256)`), so the last snapshot wins. `releaseRows` builds each combination's snapshot in turn, outside the transaction, and runs that combination's tests (`runKeys`) between snapshots, which can take seconds.
* Scenario: grid K names `wp.a` and `wp.b`, and one shared-draft release carries both. `wp.a`'s snapshot is built with K at sha1. While `wp.a`'s tests run, a second person approves a new import of K, and apply writes sha2. `wp.b`'s snapshot is then built with sha2.
* Inside the transaction the map holds K→sha2, which matches the stored grid, so the check passes. `wp.a`'s release goes out carrying the sha1 grid, which the library no longer holds. This is exactly the failure round 3 raised.
* A withdraw in the same window does the same thing (sha1 shipped for `wp.a`, the restored or removed grid for `wp.b`).
* Fix: keep every sha seen per key (`Map<string, Set<string>>`). Refuse GRID_CHANGED when a key has more than one sha, or when any of them differs from the stored grid.
* Add a fail test through the shared-draft release route. Two combinations named by one grid, the grid changed between the two snapshots (or simply hold the key's lock as the existing race test does). Expect 409 and nothing released. Add a pass test without the change. That test also covers the call at `studio.ts:1191`, which no test reaches today.

**N-1 (Nit): the withdraw reason's invisible-character check misses filler letters, and it mangles combining marks.** Location: `api/src/library-changes.ts:325`. Bug class: incomplete character class.
* The class `[\p{C}\p{Z}\p{Mn}\p{Me}]` misses Hangul filler U+3164 and halfwidth filler U+FFA0, which are letters (Lo). So a reason of only those characters, which shows as blank, passes the 3-character minimum.
* Replacing `\p{Mn}` with a space also changes the reason as stored, in scripts that use combining marks (for example Devanagari vowel signs).
* Fix: test visibility with the file's own `HIDDEN` pattern (`library-score-grids.ts:36`), as `said()` does. Store the trimmed original, with only `\p{Cf}` removed, as `library-changes.ts:305` does.

## Questions (left-out work, P-582)
* None beyond I-1. Withdraw racing a release was confirmed by hand above. The builder's test stands it in with a direct SQL update; a test through the real withdraw would be stronger, but it is not required.

Verdict: Changes 478f17aa6455ddf48d6000569b95a8efd610cb5d
