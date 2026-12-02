# AS-1g (R1.106, score grids as cited data on a release): PR #3478, fresh reviewer (REVIEW.md §6), whole PR

**0 Important, 3 Nit, 0 Pre-existing**

Head reviewed: `b52141af3153fa39cc1e7559c935afc125f522ff`, whole diff `origin/main...b52141af3` (20 files, +1007/-5).
This is a risky PR (schema, migration, write wall, release path, `.mergify.yml` merge slot), REVIEW.md §5. I formed my
view before reading the earlier records on `review/3478`, then read them only to avoid repeating findings. None of the
Nits below appears there.

## Run
* Isolated copy `fresh_as1g` on :4437 (never :4400), PostgreSQL 127.0.0.1:54329. Live AI off, US$0.
* `npx tsx tests/check_as1g_score_grids.ts 4437 xr_studio_fresh_as1g` gave **67 passed, 0 failed, exit 0**, the same as the builder's 67/67.
* My own probes against the API (break pass, below). The copy was stopped afterwards and the working tree is clean.

## Test list (backlog row AS-1g): each line has a pass and a fail
| Line | Pass | Fail |
|---|---|---|
| A row with neither `source_ref` nor Sample is refused at import | The Sample row is accepted (database and API) | 400 GRID_UNCITED, plus the database CHECK `score_*_cited` |
| The app role cannot write the tables | xr_app reads; only xr_staff_bypass writes | INSERT/UPDATE/DELETE/TRUNCATE give permission denied |
| The snapshot carries its grids; its hash changes with one point value | release 1 carries 10 points, with a new fingerprint | 10 → 9 points changes the draft fingerprint; a combination no grid names keeps its fingerprint |
| A pinned case keeps release 1's grid after release 2 (P-496 (1): a case keeps its release) | pinned to v1 and prepared from v1 | v1's grid changed under its fingerprint → 409 |
| Overlapping bands for one fact are refused | touching ranges (18–36, 36+) and an `in` list are accepted | 18–36 against 30+, an `in` value repeated, mixed value kinds, language rows meeting at 4.5 |
| No score or pass-mark number in `api/src` or `engine` | the scan is empty | each stand-in number is found; a comment does not count |
| Migration test (Amendment 6, rev 16.7) | measured right after its own migration; `migrate diff` is empty | no grid table before it; it does not apply twice |

## Code checked (no Important found)
* **Migration** (`migration.sql:16-127`): additive only. The cited-or-Sample CHECK is on all four tables. The SQL word
  list is a subset of `HIDDEN` (`library-score-grids.ts:36`), so the database never refuses what the API accepts. The
  REVOKE from xr_data plus GRANT to xr_staff_bypass follows the PF-4s and PF-15 pattern (PF-15: plan limits). The rollback is written out.
* **Write wall**: only `apply` and `withdrawApprovedScoreGrid` write grid rows, both inside `asBypass(SCORE_GRIDS_APPLY)`
  with `touchPlatform`. The bypass route list is only approve and withdraw (`library-score-grids.bypass.ts:5`).
* **Approval**: if apply fails, `screen02.ts:137-141` puts the change back to WAITING, so a change is never APPROVED unapplied.
  `apply` re-reads the change under the key lock (`:223-226`), and `recheck` compares `before_sha256`.
* **Release race**: `gridsUnchanged` is the first statement in both release transactions (`studio.ts:1126`, `:1191`). It
  takes the key locks in sorted order and checks the stored grid, so it cannot deadlock against single-key apply, withdraw or
  propose: none of them holds anything the release waits on. `releaseScoreGrids` runs after `publishRow`, so the new release
  counts as carrying the grid. The `APPROVED → RELEASED` update is guarded (`:295`). These are the only two `publishRow` callers.
* **Withdraw of an approved import**: it checks status, stored sha and every live combination's latest release under the key
  lock. A release that carried the grid would already have marked the change RELEASED in the same transaction, so checking
  only the latest release is enough.
* **Snapshot** (`snapshot.ts:125-160`): a draft reads the tables; the published view reads the latest RELEASED row's
  `score_grids`. The fingerprint is recomputed only when grids are present, and the published fingerprint equals the release's (tested).
* `diff` marks every added, changed or removed grid `needs_sme` (the immigration expert must sign) and shows the values before and after.

## Break pass (my probes, :4437)
* `eq null` gives 400, a CJK label over 200 characters gives 400, an extra `source_ref` key gives 400, and a list request with no actor gives 401: all held.
* Accepted: a band leaf with a key the condition language does not have (`evil`: 5000 characters), and an `and` with a
  stray `field`. See Nit 3. The evaluator ignores them, and the 20 000-character bound per factor holds.
* Accepted: factor maxima that add up to more than the grid maximum (10 + 10 under 10). This is not a finding: real grids cap totals this way.

## Findings
**N-1 (Nit, missing audit line)** at `api/src/library-score-grids.ts:195`. A propose that sets aside an approved, applied import
(none of its combinations is left) changes it APPROVED → WITHDRAWN with only a `decisionNote`. No `withdrawn` audit line
is written, unlike the proposer's withdraw (`:257`). Failure: the configuration feed shows "proposed" for the new import
but never says that the earlier approved values were set aside. Fix: log one `withdrawn` "score grid" line in that branch.

**N-2 (Nit, wrong provenance)** at `api/src/library-score-grids.ts:252`. On a withdraw, `writeGrid(tx, m.before, m.before_sha256,
actor.id)` writes the restored grid with `imported_by` = the person withdrawing, not the original importer. Failure: the
library list and the table name the wrong importer for the restored grid. Fix: record `importedBy` in `before`
(`gridOf`'s caller) and write it back.

**N-3 (Nit, input not normalised)** at `api/src/library-score-grids.ts:66-83`. `spansOf` checks `field`, `op` and `value`
but stores the band condition as sent, extra keys included (probe: a leaf with `evil`). Failure: unknown keys reach the
snapshot and To review's raw `matches`. Fix: refuse keys outside `{op, field, value, args, enumSetRef}`, or store the
normalised leaves.

## Screen review and journey test
* There is no screen: AS-1g has no authoring screen (AG-03 defers pack authoring to Phase 2). So D1–D20 visual and
  keyboard checks, the BIC-01–BIC-20 scorecard and the axe and width checks are **N/A**. D17 and D20 stay with the founder.
* Journey test (reviewer role), run as API journeys walked by the people involved: the author proposes, a second person
  approves (the proposer cannot), the immigration expert signs the grid line, the release carries the grid, the officer's
  case stays pinned. Error paths: uncited, overlap, a combination that does not exist, a future date, an import while one
  waits, wrong-role withdraw, a release race. Recovery: return then replace, withdraw before release.
  Score: task 1 · next step 1 · words 1 · feedback 1 · data 1 · recovery 1 · access/sizes ½ (no UI) · speed 1 (suite <10 min) ·
  visual ½ (no UI) · trust/sources 1 (each row's source or Sample shown on To review). **9/10, pass (8 or more, no 0).**

## Questions (left-out work, P-582)
* Nothing yet evaluates a grid on a case (scoring belongs to later rows, for example AS-1c). Grids are only carried and frozen.
* A grid names combination keys platform-wide, and `buildSnapshots` matches by key alone. If a second workspace ever
  reuses a key, it would carry the grid. Today there is one configurator workspace.
* The code guard (no score numbers in code) lives only in this suite, not in a CI check.

Verdict: Approve b52141af3153fa39cc1e7559c935afc125f522ff
