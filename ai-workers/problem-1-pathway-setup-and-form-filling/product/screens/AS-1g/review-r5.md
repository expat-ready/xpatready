# AS-1g review, round 5 (fresh reviewer, diff only), PR #3478

Scope: `git diff 478f17aa6455ddf48d6000569b95a8efd610cb5d..1d2429c3637a7235e75ee351854dbe506d22194c` only (4 files, +47/-10), head 1d2429c36, branch claude/runtime-as1g-score-grids. Studio = `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio`.

**1 Important, 1 Nit, 0 Pre-existing**

## Run
* Isolated copy `rev5_as1g` on :4437 (database `xr_studio_rev5_as1g`), live AI off, US$0. `npx tsx tests/check_as1g_score_grids.ts 4437 xr_studio_rev5_as1g`: **66 passed, 0 failed, exit 0** (matches the builder). Copy stopped after; PostgreSQL on :54329 left running.
* Probe (scratch script, same copy): an approved, unreleased grid import withdrawn by its proposer with the note `"\u0000Wrong value"` gave **404 "Not found (it may have been removed by a reset)."**. The change stayed APPROVED and the grid stayed applied (the transaction rolled back).

## Round 4 findings: are they fixed?
* **R4 I-1 (shared-draft release judged by the last snapshot): fixed, root cause.** `engine/score-grids.ts:45-51` `gridVersions` keeps every fingerprint per key. `gridIsStale` treats a key as stale when it holds more than one version, or when no version equals the stored one. `api/src/library-score-grids.ts:268-272` takes each key's advisory lock in sorted key order and refuses the release with 409 when the grid is stale. The pure tests (two snapshots: fail and pass) prove the rule. The route tests prove that `/pack/release` reaches the check under the key lock: a 409 can only come back because the psql holder blocked the release for 4 s. See Nit 1 for the gap between these two tests.
* **R4 N-1 (withdraw reason): fixed as asked.** `HIDDEN` is exported (`library-score-grids.ts:36`) and tested at `library-changes.ts:326`. The reason is stored as written. The test sends the fillers U+3164 and U+FFA0 and gets 400. This change opens Important 1.

## Findings
1. **Important: NUL in the withdraw reason now gives a false 404 (`unstorable input not refused`). Location: `api/src/library-changes.ts:325-326`.** Before this diff, `.replace(/[\p{C}…]+/gu, " ")` removed control characters, so U+0000 never reached the database. Now `why` is only trimmed. `why.replace(HIDDEN, "")` drops the NUL for the length test, but the stored `why` still holds it. The write in `withdrawApprovedScoreGrid` (`library-score-grids.ts:254-257`, decision note and audit) then fails in PostgreSQL. The proposer is told the change "may have been removed by a reset" and nothing is withdrawn.
   * Scenario (reproduced above): a reason pasted with a stray NUL. The proposer gets 404 "Not found", retries, gets the same answer, and the grid they meant to pull stays APPROVED, ready to ship on the next release.
   * Fix: refuse unstorable characters with a 400 before anything else, as `said` already does in the same module: `if (UNSTORABLE.test(why)) throw problem(400, "Say why", "The reason has a character that cannot be stored.")`. Add a fail test with `"\u0000Wrong value"` (400, still APPROVED).
   * The other withdraw branches (supplies, sets, providers, defaults) trim the same way. That is outside this diff and is noted under Questions.
2. **Nit: no test fails if `gridsUnchanged` drops the new rule (`test proves nothing`). Location: `tests/check_as1g_score_grids.ts:281-306`.** The route race moves the stored grid away from every snapshot. The round-4 code (last fingerprint against the store) also returns 409 for that. So if `library-score-grids.ts:268-271` went back to `grids.set(g.key, g.sha256)` / `!==`, the whole suite would still pass. Only the pure-function tests pin the new rule, and the wiring is one visible line. Fix if wanted: call `gridsUnchanged` inside a transaction with two hand-built snapshots (`sha-old`, then the stored sha) and expect `GRID_CHANGED`.

## Questions (left-out work, P-582)
* The same NUL-to-false-404 pattern exists in the other approved-withdraw branches (`library-changes.ts` supplies/sets/providers/defaults, all `(note ?? "").trim()`). This is not in this diff. The Lead may want an X-row.

Verdict: Changes 1d2429c3637a7235e75ee351854dbe506d22194c
