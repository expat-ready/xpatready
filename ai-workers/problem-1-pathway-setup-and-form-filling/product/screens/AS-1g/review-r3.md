# AS-1g (R1.106, score grids as cited data on a release): round 3 review, diff only (fresh reviewer)

PR #3478, branch claude/runtime-as1g-score-grids. I read only `git diff f47fb4d9a..a8362c74d` (4 files, +69 -11).
Paths below are relative to `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/`.

**1 Important, 1 Nit, 0 Pre-existing**

## Run
- Isolated copy `rev3_as1g` on :4437 (database xr_studio_rev3_as1g), live AI off, US$0. `npx tsx tests/check_as1g_score_grids.ts 4437 xr_studio_rev3_as1g`
  gave **59 passed, 0 failed, exit 0**. I stopped the copy afterwards.
- The new tests prove the new rules: without the withdraw branch the proposer's withdraw returns 409, and under the old
  every-combination rule the import naming `wp.family` + `other` stays APPROVED, so these tests fail on the old code.
- Race reproduction (my own script, scratchpad `race/race.ts`, same copy): I approved an import of 3 points over a released
  2-point grid, submitted and signed `wp.family`, then sent `POST /combinations/:id/approve` (release) and, 300 ms later, the
  proposer's `POST /library/changes/:id/withdraw`. Both returned 201. Output: `change status WITHDRAWN`,
  `latest release carries points 3`, `stored grid points now 2`.

## What the diff claims, checked
1. **Withdraw an approved import.** This follows `withdrawApprovedDefaults`: the status is re-read under the key's lock,
   "changed since" is checked against `importSha256`, the update is guarded by `updateMany ... status APPROVED`, and DV-bb-9
   (proposer only, `library-changes.ts:294`) runs before the branch. Putting back the replaced grid works, and so does
   removing the grid when nothing came before: both have passing tests, and the test also checks that the fingerprint is
   release 2's again. The bypass route widened to `/(approve|withdraw)$` is used only inside `withdrawApprovedScoreGrid`.
   This holds with one gap, I-1 below.
2. **Released by the first release.** This is sound as written. Once one release carries the grid, the change reads
   RELEASED and can no longer be withdrawn. Every later release of another named combination carries platform data that
   a second person approved. `engine/validate.ts:436-442` (unchanged) already names each added or changed grid with
   `needs_sme` against that combination's own last release, so the expert signs it there. Without a race, the normal path
   cannot give a release that carries a grid whose change reads WITHDRAWN: a withdraw after submission changes the draft
   sha, and `releaseGate` refuses. With a race it can, see I-1.
3. **HIDDEN class.** Adding `\p{C}` and U+FFFC only makes the API stricter than `score_source_ref_ok`. Anything the API
   accepts still has a visible character outside the database's list, so the change cannot cause a 500. Correct.
4. **Tests.** Each new rule has a pass test and a fail test, as claimed (403 for another person; pass with and without a
   grid before; first release; next import 201).

## Findings

**I-1 (Important, race (check-then-act); bug added by this diff).** `api/src/library-score-grids.ts:245-246`
(withdraw's "already released" check) against `api/src/studio.ts:1098` and `:1124-1129`. A release builds its draft
snapshot (including the grid rows) **outside** its transaction, then runs the tests (seconds), and only then commits.
Neither the snapshot build nor `releaseScoreGrids` takes the grid key's advisory lock or re-reads the stored grid. A
proposer's withdraw that commits in that window passes the check, because no release carries the grid yet. It writes
the old grid back and marks the change WITHDRAWN. The release then commits a snapshot that carries the withdrawn grid,
and `releaseScoreGrids` skips it because it is no longer APPROVED. I reproduced this (see Run). The result is a release
whose applicants are scored on a grid whose change reads WITHDRAWN, the proposer is told "the grid it replaced is back",
and the library differs from the release. This is exactly the case the brief says must never happen. The batch release
path (`studio.ts:1162`/`:1199`) has the same gap.
*Fix:* inside the release transaction, before `publishRow`, take `pg_advisory_xact_lock(hashtext(lockKey(key)))` for
each grid the snapshot carries. Then refuse the release (409, "the score grid changed since this draft was built;
refresh") when `readGrid(key).importSha256` differs from the snapshot's grid sha. With that lock, a withdraw either
finishes first (the release refuses) or waits and then sees that the release carries the grid (409 "Already released").
Add a fail test: withdraw between the snapshot and the commit, and expect the release refused, or the withdraw refused
with the change still APPROVED. Root cause, not symptom: both writers must serialise on the same key lock.

**N-1 (Nit, unsafe fallback).** `api/src/library-score-grids.ts:250`: if `before_sha256` is set but `before` is missing,
the withdraw deletes the grid instead of restoring it. No such row exists today, since the field arrives in this same
PR. Still, refusing (409) when `before_sha256 && !before` is safer than a silent delete. The audit line at `:256` is
also written outside the transaction, where `withdrawApprovedDefaults` writes it inside. Both are optional.

## Questions (left-out work, P-582)
- None beyond I-1. The journey test does not apply: this diff changes no screen (API, engine and tests only), so there is
  no journey score for this round.

Verdict: Changes a8362c74d3c3d168a1591490fc0c8d87931b601e
