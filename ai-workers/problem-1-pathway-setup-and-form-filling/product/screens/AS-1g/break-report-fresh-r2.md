# Break report (fresh, round 2) — AS-1g score grids, PR #3478, diff e2b46196..f47fb4d9a

Copy: fresh `isolated.sh brk_as1g 4438` (new migration), demo loaded; now stopped and dropped. Same helpers as round 1:
`propose(g)` = `POST /api/library/score-grids {grid:g, reason}` as user-A, approval as user-B, `release.cjs` = source every
number, submit, sign off, approve. US$0, live AI off.

## R2-M1 Major — B1 is only half fixed: the new 409 GRID_AWAITS_RELEASE asks for releases that cannot happen
The set-aside fires only when *no* named combination exists and is unretired (`liveCombinations`, library-score-grids.ts ~186-195).
"Live" does not mean "can still release this grid", and it ignores combinations whose latest release *already carries* it:
1. `propose(grid(key="brk.lock", combos=["wp.family","lm.high_wage"]))` → 201, approve → 201; release wp.family (release 2 carries
   brk.lock). The correction `propose(grid(key="brk.lock", ap=9, combos=["wp.family"]))` → 409 GRID_AWAITS_RELEASE "waits for the
   releases of lm.high_wage, wp.family. Release them". But wp.family already carries it, and lm.high_wage cannot be released: submit →
   400 "Nothing to release yet: no form is set up". It cannot be retired either ("It was never released: delete it instead").
2. After deleting lm.high_wage (propose + approve DELETE), the correction → 409 "waits for the release of wp.family. Release it".
   Releasing wp.family → submit 400 **"Nothing has changed since the released version."** No other demo combination can release,
   so `releaseScoreGrids` never runs again. The key stays locked until someone makes an unrelated change to wp.family and releases it.
   The author still cannot withdraw the APPROVED import, and the reviewer cannot return it.
Expected: at the next import, a combination whose latest release already has `{key, sha256}` counts as done (or the change is
marked RELEASED then). A held import can be set aside when its remaining live combinations cannot release, or its
proposer can withdraw it. The 409 names only combinations still missing the grid.
Actual: a wrong grid cannot be corrected, and the instruction in the message cannot be followed. The new suite step covers only
"every combination retired" (check_as1g_score_grids.ts 6b).

## Minor
- r2-m1 Hidden characters: the API and DB lists disagree, and some invisible ones still pass the API.
  - API accepts as a factor quote (201 each): U+0080 (C1 control), U+E000 and U+F0000 (private use), U+0378 (unassigned),
    U+FFFF (noncharacter), U+FFFC. `\p{Cc}\p{Co}\p{Cn}` are not in `HIDDEN`, and `UNSTORABLE` lets these through.
  - DB check `score_source_ref_ok` accepts quotes the API refuses: U+0600, U+20D0, U+E0020, U+1D173, U+16FE4, U+0080 and U+E000.
    The PR says the two "strip the same list"; the DB list is an explicit subset.
  - The DB has no upper bound on the date: `2099-12-31` is accepted on direct insert (the API now refuses it).
- r2-m2 A set-aside import's values stay in the library under a WITHDRAWN record. Repro: approve `brk.ret` for wp.family;
  `update combination set retired_at=now()` (as the suite does); propose a correction for sp.student → 201, and brk.ret's approved change
  becomes WITHDRAWN. Withdraw the correction, then un-retire wp.family: its draft carries brk.ret (10 points) again, but every brk.ret change
  is WITHDRAWN, so a release would freeze values whose only record says "withdrawn". The release diff still asks for sign-off, which limits the impact.
- r2-m3 In that scenario the 409 also names wp.family, which already carries the grid ("waits for the releases of lm.high_wage, wp.family"), so the author is misled.

## Re-run of round 1 and what held
- B1 (deleted combination): a grid whose only combination is gone or retired is set aside at the next import, as designed (suite 6b).
  The 409 now has a code and names the combinations (m4 fixed, apart from r2-m3).
- M1 fixed: To review and the release diff now read "the grid's source: https://example.org/test-page §Test section 1, 2026-12-01:
  "Pass mark quote"" (and "the grid's source: Sample").
- M2 fixed at the API: 2099 → 400; today+2 → 400; tomorrow → 201 (the stated one-day grace). U+00AD, U+2800, U+3164, U+180E, U+0301,
  U+E0020, U+1D173, U+0600, U+20D0, U+16FE4, U+1BCA0, U+FE20, U+115F → 400; U+1680, U+2028, U+2062 → 400 "empty". The DB refuses U+00AD.
- m1 fixed: on a scratch DB, all migrations applied; then the new rollback text (incl. DROP FUNCTION) runs; the migration re-applies cleanly.
- Partial retirement: `releaseScoreGrids` now ignores retired combinations (code read; the suite covers the all-retired case).

Not findings (left with reasons by the builder): m2 (unreachable pass marks, AS-1s) and m3 (platform-wide rows the reset does not own).

Verdict: Changes f47fb4d9a06f29ca5e14592f3da506260371abbe
