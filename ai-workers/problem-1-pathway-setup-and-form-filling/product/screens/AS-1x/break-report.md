# AS-1x break report: the grid language (SUM factors, cap groups, grid inputs)

Branch `claude/runtime-as1x` at 6c851482fd, compared with `origin/claude/peaceful-babbage-edawic`. Attacked through
the pure functions (validator, engine, door), the API on an isolated copy (`brk_as1x`, :4442, stopped afterwards) and
the database (`xr_studio_brk_as1x`, roles `xr_data` and `xr_staff_bypass`). Scratch scripts are in
`/tmp/claude-0/s/678953794109/scratchpad/brk/` (`pure.mts`, `pure2.mts`, `api.mts`, `q.sh`). The existing check
`tests/check_as1x_grid_language.ts 4442` passes 18/18 on the copy. No source file was changed.

## Findings

**Major 1. A band on a grid input that can never be true is accepted, and the factor then gives 0 without a word.**
The validator knows what each grid input holds (`grid.with_spouse` is yes/no; `grid.lowest_clb.*` is a CLB from 1 to
12), but `gridProblems` (api/src/library-score-grids.ts:130, :135-144) only checks the key's form, never the band's
value. All of these import with no problem:
`{op:"eq", field:"grid.with_spouse", value:"yes"}`, the same with `"true"`, `{op:"gte", field:"grid.with_spouse", value:1}`,
`{op:"eq", field:"grid.lowest_clb.p.l", value:"eight"}`, `{op:"gte", field:"grid.lowest_clb.p.l", value:13}`.
In the engine, `eq "true"` gives 0 both for a single principal and for a married one with an accompanying spouse; `eq "yes"`
gives 0 points, state `earned` (pure.mts, the "E with_spouse" lines). Through the API, POST /api/library/score-grids
with the `eq "yes"` factor (api.mts V2) returns 201 WAITING. On a FIXED_PASS_MARK grid that silent 0 can push the
total below the pass mark, so the person gets a wrong Not eligible (AS-1c). On To review the reviewer sees only
`grid.with_spouse is "yes"`. Expected: refuse a value of the wrong type for a grid input, and a CLB band outside 1–12.

**Minor 1. A plain number given as an ability is read as a CLB with no bounds** (engine/eligibility/scores.ts:98).
With all four abilities set to 99, 9.5 or 1e308, the line earns the top band; with -3 it earns 0. The door takes
`known` as `z.unknown`, so a caller that sends a raw test score as a number (IELTS 6.5) gets it read as CLB 6.5.
Expected: a whole number from 1 to 12, otherwise the fact is named as unreadable.

**Minor 2. An ability that is answered but cannot be read is listed as "missing".** If an ability is answered with
`true`, `"9"`, or a raw result for another skill (for example `reading` given a `SPEAKING` raw result), the line waits and
the door returns that fact in `missing_facts`. A caller that asks the person again gets the same answer back, so it loops.
This is the same pattern AS-1s used for scores with no conversion row, but here the wording says "not answered" when the fact was answered.

**Minor 3. Line points can add up to more than the total** (scores.ts:190; the comment at :156 says they add up).
The validator accepts factor maxima that add up to more than the grid maximum: two factors of 100 each on a grid of 100 give
`lines=200 total=100` with `gridProblems=[]`. This existed before AS-1x, but SUM factors and cap groups now make it more
likely, and the door shows lines that do not add up to its `total`.

**Minor 4. In a SUM factor, two identical items are both counted** (library-score-grids.ts:140 skips the overlap
check for SUM). Two bands `eq p.x true → 5` import with no problem and give 10. Overlapping items should be allowed,
but an exact duplicate is an authoring mistake that nothing refuses.

**Minor 5. Some odd `grid.lowest_clb` prefixes are accepted** (GRID_INPUT, library-score-grids.ts:106):
`grid.lowest_clb.grid.with_spouse`, `grid.lowest_clb.grid.lowest_clb.p.l`, `grid.lowest_clb.p.lang.reading` (which then reads
`p.lang.reading.reading`) and `grid.lowest_clb.p.1`. For the first one, the door's `requiredFacts` asks the principal for
`grid.with_spouse.reading`, `.writing`, `.listening` and `.speaking`. Those are `grid.*` keys, which G7 says never appear. When a caller answers
them, the line earns points (pure2.mts). Meanwhile a one-part prefix such as `grid.lowest_clb.lang` is refused.

**Minor 6. The same grid gets a different hash when its cap groups are listed in another order.** `cap_groups` is not put into one order before
hashing, unlike `language_conversion` (breaker m4). Swapping two groups changes `gridSha` but not the meaning (pure.mts H). An
import that only reorders the groups is then a new change, instead of being refused as "Nothing changes".

**Minor 7. The To review summary leaves cap groups out of its count of cited and Sample rows** (engine/score-grids.ts:46-48). A grid whose rows are
all cited except a Sample cap group reads "3 rows cited, 0 Sample". The audit line (`sampleRows`, :165) does count the group.
The group's own `[Sample]` is shown later in the text, but the summary line is wrong.

**Minor 8. The database does not check `cap_groups` or `cap_group`** (migration 20261204140000). Acting as
`xr_staff_bypass`, these were accepted: `cap_groups='[{"key":"adapt","maximum":-5}]'` (no citation, negative maximum),
`cap_groups='"not an array"'`, and `score_factor.cap_group='nowhere'`. Every other row of a grid has a check in the database
(`score_*_cited`, `score_band_points`, `score_factor_shape`). Only the bypass role can write these columns, so this is defence in depth.
A scalar value would break `gridOf`: `caps?.length` is true for a string.

## What held
- The validator refuses: a cap group maximum above the grid's, `with_spouse_maximum` above the grid's, a negative,
  fractional or over-100 000 maximum, more than 20 groups, `[]`, `null` for `combine` or `cap_group`, `combine:"sum"`, unknown
  keys on a cap group, a group listed twice, an uncited group, an unused group, an unknown group name, `grid.with_spouse.x`,
  `grid.lowest_clb.` and capital letters. Mixed value kinds are still refused on SUM factors (boolean with string, number with string).
- Hashes: writing `ONE_OF` gives the same hash as leaving it out; key order inside a cap group does not change the hash; a grid
  without AS-1x fields parses and reads back with no new keys. Through the API, both a grid without AS-1x fields and an AS-1x grid read back from GET with
  `sha256 === gridSha(file)`.
- Engine fuzz (4 000 random principal and spouse fact sets on a grid using SUM, a cap group with a spouse maximum, both grid inputs and a
  spouse factor): no negative line, no earned line that still has missing facts, no line above its maximum, the lines add up to the total,
  the cap was never exceeded, no gap to the pass mark while facts are missing, and no missing fact that was in fact answered. The only "Not eligible while a fact is
  missing" results come from a complete grid below its pass mark while a gate fact is missing (AS-1c, P-229 (3): by design).
- Door against `assess()` on the same 4 000 cases: the same outcome every time, the same missing facts (role and key), the same line points, and
  every missing fact is listed in `requiredFacts`. A caller that sends `grid.with_spouse` or `grid.lowest_clb.*` itself is
  overridden or ignored.
- API roles: a propose as user-B, user-P or with no actor gives 403 or 401; the proposer cannot approve their own import (403); the client cannot approve (403).
  Of 5 concurrent proposals for one key, 1 gets 201 and 4 get 409. Of 3 concurrent approvals, 1 gets 201 and 2 get 409, and one row is stored. A non-English or
  right-to-left label of 200 characters is accepted.
- Size: 100 factors, 20 000 SUM bands and 20 cap groups take 0.5 s to propose and 3.5 s to approve.
- Database wall: `xr_data` UPDATE on `score_factor.combine`, `score_factor.cap_group` and `score_ruleset.cap_groups` is refused
  (permission denied). `score_factor_combine_ok` refuses `'sum'` and `''`, and NOT NULL refuses null.

Verdict: no Blocker. One Major (bands on a grid input that can never be true are accepted and silently score 0) and eight Minors.
Fix Major 1 before AS-1c's cited Express Entry data is imported.
