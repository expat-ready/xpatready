# AS-1g (R1.106, score grids as cited data on a release): break report, round 3 (fresh breaker, diff only)

Scope: `git diff f47fb4d9a..a8362c74d` only (withdrawing an approved grid import, a grid released by its first carrying release, the widened HIDDEN rule).
Run: isolated copy `brk3_as1g` on :4438, database `xr_studio_brk3_as1g` (the demo cluster was down, so I started it with `/usr/local/bin/pg_ctl`; I left it running because another copy, `xr_studio_runtime_as1g`, is now connected). The copy is stopped and its log is at `studio/var/isolated-logs/brk3_as1g-api.log`. Scripts: `scratchpad/AS-1g/brk/a1.mts` to `a6.mts`. Live AI off, US$0.
**Note:** while I was testing, HEAD in /home/user/xpatready moved from a8362c74d to e8af8959f and then d1496efd8 ("round 3 review I-1: a release locks and re-checks the grids it carries"). My server started at 17:12:24Z, before both commits, so every result below is from a8362c74d. I did not test d1496efd8.

## Findings

**M1 (Major): a withdraw racing a release reports success while the release carries the withdrawn grid, and the records then contradict each other.**
Repro (a3.mts): propose a grid for wp.family and have user-B approve it (it is a new key). Run sourceEveryNumber, submit and the expert's sign-off. Then fire `POST /combinations/<wp>/approve` (user-B), wait 0 to 400 ms, and fire `POST /library/changes/<id>/withdraw {note}` (user-A).
Expected: one of the two is refused. Either the release carries the grid and the withdraw gets 409 "Already released", or the withdraw wins and the release is refused because the draft changed.
Actual: both return 201 at every delay from 0 to 400 ms (8 of 8). For delays 0 to 300 ms, the change reads WITHDRAWN, the grid is deleted from the library, and the new release's snapshot carries the "withdrawn" grid's sha. At 400 ms the change reads **RELEASED** while the library grid is deleted, and the withdraw still answered 201. At 600 and 800 ms the withdraw was correctly refused.
Causes: `Studio.approve` builds the snapshot outside its transaction (`api/src/studio.ts:1099`, and the transaction comes later). The "Already released" guard (`library-score-grids.ts:246-249`) only sees releases that are already committed. The release never takes the key lock that the withdraw holds (`:242`). `releaseScoreGrids` updates by id with no status condition (`:293`), so a WITHDRAWN row is overwritten to RELEASED.
Effect: the proposer is told the wrong values never went out, but cases pinned to that release use them. The change's status and the library contents no longer agree.
(d1496efd8's `gridsUnchanged` appears to target exactly this. Not verified.)

**m1 (Minor): a change from before this diff (matches with `before_sha256` but no `before`) is withdrawn by deleting the grid instead of restoring the one it replaced.**
Repro (a2.mts): wp.family's release 1 carries grid A. Approve import B (8 points), then `update library_change set matches = matches - 'before'`, then withdraw B.
Actual: 201, `score_ruleset` has no `brk.grid`, and the wp.family draft carries 0 grids. The next release would remove a grid that is still in force.
Cause: `:252` reads `if (m.before && m.before_sha256) … else deleteMany`, so a missing `before` is treated as "the grid was new".
Expected: refuse with 409 when `before_sha256` is set and `before` is missing. Rows like this exist only in copies that ran an earlier round of this PR, hence Minor.

**m2 (Minor): an invisible-only withdraw reason is accepted.**
Repro (a1.mts): `{note:"​​​"}`
Actual: 201. The decision note reads "Withdrawn by Configuration author: ​​​" with no visible words.
Cause: `library-changes.ts:325` only trims. The same file strips Cf for section marks (`:305`), and `said()` exists for grids.

**m3 (Minor): withdrawing an import can bring back a grid whose own import reads WITHDRAWN and was never released.**
Repro (a4.mts):
1. Import C (brk.second, for vv.single) is approved.
2. vv.single is retired.
3. Import D (for wp.family) is proposed. C is set aside as WITHDRAWN, but the library keeps C's grid.
4. D is approved, then withdrawn.
Actual: the library goes back to C's sha (`before` = whatever was stored, `:204`). Once vv.single is restored, its draft carries C's 7 points.
Expected: restore the last released or approved state, or say in words which grid comes back. (A second person did approve C, and a release would still need the expert's sign-off.)

**m4 (Minor): restored provenance and wording.**
- (a) The restored grid gets `imported_by` = the person withdrawing and `imported_at` = now (`:252` → `writeGrid(..., actor.id)`, and `:156`). The library list shows the withdraw moment as the import date of a grid that is actually older.
- (b) Withdrawing an import that has already been released (one combination released it) gets the generic 409 "Only a new shared field, a rename or a form's role change … is withdrawn" (`library-changes.ts:334`), which does not mention grids.
- (c) Under the first-release rule, GRID_AWAITS_RELEASE (`:194`) still says "waits for the releases of P, Q … Release them", but one release is enough.

**m5 (Minor): the database check no longer strips the same characters as the app.**
HIDDEN now includes \p{C}, \p{Me} and U+FFFC (`:36`). The migration's `score_source_ref_ok` (migration.sql:104) was not changed, yet its comment says it "strips the same list". Direct inserts as xr_studio with quotes of only U&'\FFFC', U&'\E000' or U&'\20DD' are accepted by the table check, while the API refuses all three with 400. The app is stricter, so this only weakens the database's second check. The withdraw restore writes `before` back without the app checks, so only that weaker check guards it.

## What held
- **Who may withdraw.** user-B, user-C, user-O and user-P get 403. The proposer check comes first, and only the author duty can withdraw.
- **Two withdraws at once.** Three parallel withdraws return [201, 409, 409], with one "withdrawn" audit line.
- **Withdraw before release.** The grid it replaced comes back exactly. The draft's sha256 equals release 1's again, including with a cited factor and fractional language rows (4.5, 9.25). `before` is stored and `before_sha256` matches.
- **New grid withdrawn.** The grid is deleted, and the key can be imported again.
- **First-release rule.** A grid naming wp.family and vv.single becomes RELEASED on wp.family's release. A later withdraw is refused (409), and the next import of the key is accepted.
- **Bypass use.** The `/withdraw` route on the bypass use is reached only through `withdrawApprovedScoreGrid` (asBypass is called nowhere else for this use). Other kinds of change do not run on the bypass role.
- **Hidden characters.** These are all refused (400): quotes of only private-use, U+FFFC, tag, musical format, unassigned (U+0378), Me, Khitan filler, NEL, Braille, Hangul filler, a lone combining mark, or a lone surrogate; and a label of only hidden characters. Japanese, Arabic, ✔️, U+FFFD and a lone Mc are accepted.
- **Not tested live:** a second combination released after the grid it was signed for has been withdrawn (no other sample combination can release). From the code, the release gate compares the draft sha with the submitted one.

Verdict: Changes a8362c74d3c3d168a1591490fc0c8d87931b601e
