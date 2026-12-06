# AS-1x review, round 1: the grid language Express Entry needs (grid inputs, SUM items, cap groups) and the door's scores

1 Important, 2 Nit, 1 Pre-existing

* Commit reviewed: 6c851482fda4c580cee801e0dfbfd5060a1646c6, branch claude/runtime-as1x.
* Diff read: `git diff origin/claude/peaceful-babbage-edawic..6c851482fda4c580cee801e0dfbfd5060a1646c6` only.
* This is a **risky** PR (REVIEW.md §5) because it changes the schema and adds a migration.
* What it builds: the tech lead's answers Q1 and Q4 (Lead 18 on #4946).
* Journey test (reviewer role): **8.75/10, pass** (7 of the 8 criteria that apply; there is no screen):
  `screens/AS-1x/journey-test-reviewer-2026-12-04.md`.

## Runs
* Pure checks:
  * `check_as1x_grid_language.ts`: 16/16
  * `check_as1s_scores.ts`: 34/34
  * `check_as1c_express_entry_cited.ts`: 14/14
* On an isolated copy (rev_as1x, :4441):
  * `check_as1x_grid_language.ts 4441`: 18/18, including G8 (stored and read back with the same hash)
  * `check_as1g_score_grids.ts`: 67/67 on a fresh copy
* Run in that order on one copy, as1g then fails 2 checks. See Nit 2.

## What holds
* **SUM arithmetic.** The items met are added, then capped at the factor's maximum.
  * If any item's fact is missing, the whole line is missing (points null). It is never a partial sum (BR-7, the rule
    that a missing fact never shows as earned points). G3 proves it.
* **ONE_OF behaviour is unchanged** although the earned test changed from `unanswered` to `waits`. Bands can only read
  the factor's own facts (`spansOf`), so a band returns "cannot tell" only when a declared fact is unanswered. Old
  grids give the same lines.
* **Cap groups** (`scores.ts:158`).
  * The excess comes off the group's last earned lines, so the group's lines add up to the group's cap. I counted G4 by
    hand: 20 + 10 + 5 + 3 = 38.
  * When a group has a "with spouse" maximum and "with spouse" cannot be told yet, its earned lines become missing.
    They never get a guessed cap.
* **Grid inputs.**
  * `grid.with_spouse` waits on "with spouse"'s own facts.
  * `grid.lowest_clb.<prefix>` names each unanswered ability, and each score that no conversion row covers.
  * The validator refuses any other `grid.` key.
* **The hash is stable** for grids made before AS-1x.
  * ONE_OF is dropped from the file before hashing (G6).
  * `gridOf` emits the new keys only when they are set.
  * The DB defaults (`'ONE_OF'`, null, null) read back exactly as before.
  * Hashing is canonical (`gridSha`), so the key order jsonb gives back for `cap_groups` does not matter (seen in the
    journey read-back).
* **The migration** is additive.
  * It adds `NOT NULL DEFAULT 'ONE_OF'` and the check `score_factor_combine_ok`, and it has a rollback note.
  * Its stamp (…140000) is after main's newest (…090000).
  * The write wall holds: the grants are per table (AS-1g migration:126-127), so the new columns are covered.
* **The door agrees with assess().**
  * Both call the same `withScores`.
  * Missing facts are not repeated, and gate facts come first.
  * Below the pass mark gives `GATE_NOT_MET`, with the grid's key and the grid's words.
* **The port contract holds.**
  * `spouse.<factor>` is at most 127 characters, within `Key` (200).
  * `source_ref` is cut to 2000 characters.
  * `EligibilityResult.parse` checks every result.
* **`"spouse"` alone** maps to `{role: spouse, key: person.accompanying}`, as Q4 asked. `requiredFacts` lists that
  fact whenever a grid needs "with spouse", so a missing fact is always one the caller was told about.

## Findings

### Important 1: the database does not check cap groups, unlike every other grid row
* **Where:**
  * `prisma/migrations/20261204140000_library-score-grids__as1x_grid_language/migration.sql:21` (the new `cap_groups`
    column)
  * the same file's lines 8-9, which say only the import checks them
* **Bug class:** missing DB invariant (it weakens AS-1g's "every row cited" check, which applies AGENTS rule 4).
* **The rule it weakens:** AS-1g made "cited or Sample" a database check on every table that holds a grid value
  (`score_*_cited`, AS-1g migration:113-116). A cap group's `maximum` is an immigration value, for example FSW
  adaptability's 10.
* **What happens now:** a cap group is stored as JSON with no check. On the isolated copy, as the table owner and
  rolled back afterwards:
  * I set `cap_groups = '[{"key":"adapt","maximum":-5}]'`, with no source and a negative maximum. It was accepted.
  * I set a factor's `cap_group = 'nope'`, a group that does not exist. It was accepted.
  * The same edit that removes a factor's source is refused by `score_factor_cited`.
* **Fix:** add a check on `score_ruleset.cap_groups`, through an IMMUTABLE function like `score_source_ref_ok`:
  * the value is null or a non-empty array
  * each element has a `key` and an integer `maximum` >= 0 (and `with_spouse_maximum` >= 0 when given)
  * each element is cited: `elem->'source_ref' = '"Sample"'` or `score_source_ref_ok(elem->'source_ref', false)`
* **The dangling `cap_group`:** a CHECK constraint cannot look at another table. Either check it in a trigger, or name
  that gap in the migration comment. Today the comment says only "checked by the import".
* **Test:** add a check that fails today, for example in G8 or in a migration check like AS-1g's, showing the database
  refuses an uncited cap group.

### Nit 1: the release review words count rows without cap groups
* **Where:** `engine/score-grids.ts:46`
* **Bug class:** inconsistent count.
* **What happens:** `gridWords`' "N rows cited, M Sample" leaves cap groups out. `sampleRows` in
  `library-score-grids.ts` now counts them, so the expert's release line and the audit line give different numbers for
  the same grid.
* **Fix:** add `...(g.cap_groups ?? [])` to `rows`.

### Nit 2: G8 leaves a platform-wide grid behind
* **Where:** `tests/check_as1x_grid_language.ts:177`
* **Bug class:** test isolation leak.
* **What happens:** `as1x.stored` is a grid on wp.family, and the demo reset does not clear grids. Running
  `check_as1g_score_grids.ts` afterwards on the same copy gives 65/67: "(no grid) … writes no score_grids key" and
  "(review) the release names the grid once" both fail.
* **Fix:** delete `score_ruleset where key like 'as1x.%'` before and after G8, as as1g does at its line 84.

### Pre-existing 1: the lines can exceed the grid total
* **Where:** `engine/eligibility/scores.ts:190`
* **Bug class:** the lines do not add up to the total.
* **What happens:** the total is capped at the grid's maximum, but the lines are not trimmed. When the lines add up to
  more than the grid maximum, they no longer equal the total. This is from AS-1s. Cap groups keep it from happening
  with well-formed data, but nothing refuses a file whose factor and group maximums add up to more than the grid's.
* **Next step:** log it for a later row: either trim the lines, as `capGroups` does, or refuse such files on import.

## Questions (work left out, for the Lead's X-row or register row, P-582)
1. **Earned lines in a cap group can change later.** When a cap group has an earned line and a missing line, the earned
   line's points can still drop once the missing one is answered, if the missing line is earlier in the group. The
   total stays correct and the grid is "so far". Should a capped group with any missing line mark its earned lines as
   provisional?
2. **The port cannot tell "missing" from "not counted".** The port's `ScoreLine` has no state, so a spouse's
   "not counted" line and a missing line both show `points: null`. A caller can only tell them apart through
   `missing_facts`. Should the port add a state (the port's schema is not in this diff)?
3. **No grid uses SUM or cap groups yet.** The real Express Entry tables come with AS-1c's data, which is still to come.

Verdict: Changes 6c851482fda4c580cee801e0dfbfd5060a1646c6

## Builder's answers (round 1 → round 2), with the breaker's report (break-report.md)
* Important 1 (database check on cap groups): fixed in the migration. `score_cap_groups_ok` checks null, or a non-empty array of {key, whole maximum ≥ 0, whole with_spouse_maximum ≥ 0 or absent, source_ref cited or "Sample"}: constraint `score_ruleset_cap_groups_ok`. The trigger `score_factor_cap_group_known` refuses a factor naming a group its ruleset does not list. Fail tests: check_as1x G8 (database). It caught a NULL hole: a group with no source_ref passed until `coalesce`.
* Nit 1 (gridWords leaves cap groups out of its count): fixed; they are counted as the audit line counts them.
* Nit 2 (G8 leaves `as1x.stored` behind): fixed; G8 clears `as1x.%` rows before and after. check_as1g run after check_as1x on the same copy: 67/67.
* Pre-existing (lines above the grid's maximum vs a capped total): kept. It is AS-1s's grid-maximum cap, and the comment now says it, not "always".
* Questions: a cap group with a missing line can later lower an earned line (the line is final only when the grid is complete; `complete` already says so). The port's ScoreLine has no state: for the port's next version, to the Lead.
* Breaker Major 1 (a band on a grid input that can never be met): fixed. "With spouse" bands must be eq or in with true or false. A lowest-CLB band must allow a whole level 1-12 ("yes", "eight" or gte 13 are refused in words). Fail tests: G5.
* Breaker minor 1 (unbounded CLB numbers): fixed. Only whole numbers 1-12 are read as a level; others wait, named (G2 fail).
* Breaker minor 2 (an unreadable answer is named as missing): kept on purpose. The line names the fact so the caller sees which answer to fix; it is never read as a value.
* Breaker minor 3: as Pre-existing above.
* Breaker minor 4 (the same SUM item twice): refused (G5).
* Breaker minor 5 (`grid.lowest_clb.grid.…`): refused by GRID_INPUT (G5).
* Breaker minor 6 (cap group order changes the hash): fixed, sorted by key before hashing (G6).
* Breaker minor 7: as Nit 1.
* Breaker minor 8: as Important 1.

## Round 2

0 Important, 3 Nit, 0 Pre-existing

* Commit reviewed: bd02bd831f1f0a27ba0325b340a6a01ffb06d509, branch claude/runtime-as1x.
* Diff read: `git diff 6c851482fda4c580cee801e0dfbfd5060a1646c6..bd02bd831f1f0a27ba0325b340a6a01ffb06d509` only (P-277).
  Still a **risky** PR (schema and migration, REVIEW.md §5).
* Journey test (reviewer role): **8.75/10, pass**, unchanged from round 1
  (`screens/AS-1x/journey-test-reviewer-2026-12-04.md`). The diff adds no screen and no new journey step. G8 on :4441
  ran the same import, approve and read-back path again, and it passed.

### Runs
* Pure checks:
  * `check_as1x_grid_language.ts`: 18/18
  * `check_as1s_scores.ts`: 34/34
* On an isolated copy (rev2_as1x, :4441, stopped and removed afterwards):
  * `check_as1x_grid_language.ts 4441 xr_studio_rev2_as1x`: 22/22, including the 2 new database checks in G8
  * afterwards, no `as1x.%` row was left in `score_ruleset` (Nit 2 holds)
* **The new tests fail without the fix.** I made a scratch worktree at bd02bd8, put back 6c85148's
  `library-score-grids.ts` and `scores.ts`, and ran the pure check: 15/18. These 3 fail:
  * G2 fail (minor 1): 99 and 9.5 earned 10 points, and -3 and 0 earned 0
  * G5 fail: the 5 new refusals were all false
  * G6 (minor 6): the two cap-group orders gave different hashes

  The worktree was removed afterwards. The database fail test in G8 covers the same four edits that round 1 saw
  accepted on 6c85148.

### Round 1 findings
* **Important 1 (the database does not check cap groups): fixed, root cause.**
  * `score_cap_groups_ok` and `score_ruleset_cap_groups_ok` (migration:28-42) refuse these four values. I probed each on
    the copy in a transaction and rolled it back:
    * a negative maximum
    * a group with no `source_ref` (the `coalesce` closes the NULL hole)
    * a non-array value
    * `with_spouse_maximum: null`
  * They accept a cited group and a `"Sample"` group. That matches how the import stores it (`library-score-grids.ts:188`
    writes `source_ref: "Sample"` into the JSON).
  * The trigger `score_factor_cap_group_known` (migration:45-54) refuses a factor that names a group its ruleset does
    not list.
  * Fail test: G8 (database).
  * Nit 1 below names the one direction the trigger does not cover.
* **Nit 1 (gridWords count):** fixed (`engine/score-grids.ts:46`).
* **Nit 2 (G8 left its grid behind):** fixed. `clear()` runs before G8 and after the run, and nothing was left after
  the run.
* **Pre-existing 1:** kept. The comment at `scores.ts:156-158` now says the lines can pass the grid maximum, and no
  longer says "always". Accepted.
* **Questions 1-2:** the answers hold (`complete` already marks the grid "so far"; the port's line state goes to the
  Lead). Question 3 still stands for AS-1c.

### Breaker findings
* **Major 1 (a band on a grid input that can never be met): fixed, root cause.**
  * `inputSpanProblem` (`library-score-grids.ts:110`) is called for every grid-input fact in every band
    (`:146`).
  * `grid.with_spouse` accepts only eq/in with true/false.
  * A lowest-CLB set accepts only whole numbers from 1 to 12.
  * A lowest-CLB range must hold at least one level from 1 to 12, so `gte 13` is refused, while `gte 7.5` is still
    allowed because it holds 8-12.
  * Fail test: G5.
* **Minor 1 (unbounded CLB numbers):** fixed (`scores.ts:98-99`). 0 is refused too, which matches
  `language_conversion_range` (CLB 1-12). Fail test: G2.
* **Minor 2:** kept on purpose. The reason holds: the fact is named so that the caller fixes that answer, and it is
  never read as a value.
* **Minor 3:** as Pre-existing 1.
* **Minor 4 (the same SUM item twice):** refused (`library-score-grids.ts:148`). Fail test: G5.
  * The check compares `canonical(when)`, so the same `and` written in a different order is not caught. That is within
    the breaker's "exact duplicate" ask, so it is not a finding.
* **Minor 5:** the lookahead `(?!grid\.)` refuses a prefix that is itself a grid input. Fail test: G5.
* **Minor 6:** fixed. Cap groups are sorted by key before hashing. Fail test: G6.
* **Minor 7:** as Nit 1.
* **Minor 8:** as Important 1.

### New findings (in the diff)

#### Nit 1: the cap-group trigger checks only factor writes
* **Where:** `prisma/migrations/20261204140000_library-score-grids__as1x_grid_language/migration.sql:12` and `:54`
* **Bug class:** half-enforced invariant.
* **What happens:** on the copy, as the table owner and rolled back afterwards:
  * `update score_ruleset set cap_groups = '[{"key":"other",…}]'` was accepted.
  * Setting `cap_groups` to null was accepted too.
  * Both left a factor whose `cap_group = 'adapt'` names a group that no longer exists. The trigger fires only on
    `score_factor`.
* **Why it is a Nit:** the app never edits a ruleset in place: `apply` deletes the ruleset and creates it again
  (`library-score-grids.ts:187-188`). So only a hand edit through the bypass role can reach this, which is defence in
  depth.
* **Fix:** say it in line 12 ("a ruleset edit that drops a group still used is not checked"), or add a constraint
  trigger on `score_ruleset` UPDATE OF `cap_groups`.

#### Nit 2: the rollback note fails as written
* **Where:** `migration.sql:14-16`
* **Bug class:** wrong rollback order.
* **What happens:** I ran it as written in a transaction on the copy and rolled it back. It stopped at the first step:
  `cannot drop column cap_group of table score_factor because other objects depend on it … trigger
  score_factor_cap_group_known … depends on column cap_group`. It fails safely, and Postgres's hint says what to do.
* **Fix:** move `DROP TRIGGER score_factor_cap_group_known ON "score_factor"; DROP FUNCTION
  score_factor_cap_group_known();` before the `DROP COLUMN` lines.

#### Nit 3: the "G8 pass (database)" check proves nothing by itself
* **Where:** `tests/check_as1x_grid_language.ts:217`
* **Bug class:** test proves nothing.
* **What happens:** `rid && db.length === 4` is true whenever the row exists. The real proof that the stored groups
  pass the check is that the approval inserted them, which the G8 pass check above it already shows.
* **Fix:** assert something the database says, for example
  `sql("select score_cap_groups_ok(cap_groups) from score_ruleset where key='as1x.stored'") === "t"`, or drop the
  line.

Every round-1 Important and the breaker's Major are fixed, each with a test that fails without the fix. No Important is
open, so the risky-path rule (§5) is met.

Verdict: Approve bd02bd831f1f0a27ba0325b340a6a01ffb06d509
Reviewer: Approve bd02bd831f1f0a27ba0325b340a6a01ffb06d509

Builder on round 2's Nits (all kept for AS-1c's data PR, the next push on this chain, so the approved migration is not changed after its review):
1. The trigger checks only factor writes: the app never edits a grid in place (it deletes and recreates it), so only a manual database edit can leave a dangling group. AS-1c's PR adds this to the migration comment, or a ruleset-side trigger if the Lead prefers.
2. The rollback note: the order becomes drop the trigger and its functions first, then the columns. It fails safely as written today.
3. The "G8 pass (database)" line: AS-1c's PR makes it assert `score_cap_groups_ok(cap_groups)` is true on the stored row.

## Round 3 (diff-only, 2e649a5136..720706577e: merge of main + types fix)

**0 Important, 0 Nit, 0 Pre-existing.**

I read only `git diff 2e649a5136..720706577e` (P-277, round 2 is diff only), which holds two commits: the merge 98f9b44401
and the types fix 720706577e.

**Rounds rule (REVIEW.md §6, P-293):** this is a push after Approve, and the merge touched a file in this PR
(`engine/eligibility/scores.ts`), so the approval does not carry over by itself. Two rounds are already used, so this is
round 3, and it counts only with the tech lead's `Lead allows round 3:` line. I found no such line in this folder or in
the PR records (`qa/reviews/claude-runtime-as1x.*`). Without it, the tech lead's other option is a
`Fresh reviewer: <verdict> 720706577eb1353060098b3c2874d1605e2f58d1` line.

### Runs (from /home/user/xpatready, head 720706577eb1353060098b3c2874d1605e2f58d1)
| Command | Exit | Result |
|---|---|---|
| `NODE_OPTIONS=--max-old-space-size=8192 node …/product/tools/typecheck.mjs` | 0 | `PASS no new type errors (15 known, 0 fixed)`; api 15 known errors, web 0 |
| `zsh studio/tools/isolated.sh rv_as1x 4441 start --ttl 30` | 0 | isolated stack on :4441, database `xr_studio_rv_as1x` |
| `npx tsx --tsconfig api/tsconfig.json tests/check_as1x_grid_language.ts 4441 xr_studio_rv_as1x` | 0 | 22 passed, 0 failed (G6: a file that spells out `ONE_OF` gets the same hash as one that leaves it out; SUM changes the hash) |
| `zsh studio/tools/isolated.sh rv_as1x 4441 stop` | 0 | stopped; database and files removed |
| `npx tsx tests/check_as1s_scores.ts` | 0 | 34 passed, 0 failed |
| `npx tsx tests/check_as1c_express_entry_cited.ts` | 0 | 14 passed, 0 failed |

### (a) The merge resolution
* The merge's parents are 2e649a5136 and 7304a97082 (#4946, AS-1c, merged). `git diff --stat origin/main...HEAD` shows
  only AS-1x's 13 files. origin/main has since moved 3 commits (to 851559d8c4, #5051), and none of them touches the
  engine, `library-score-grids.ts`, `eligibility.door.ts` or prisma.
* Inside AS-1x's files, the merge brought only #4946's comment change on `withScores`
  (`engine/eligibility/scores.ts:215-216`, Copilot review comment 4808184768: a DRAW_RANKING grid still waiting for a
  fact turns Likely into Possibly).
* `git diff origin/main HEAD -- …/scores.ts` has no hunk in `withScores` (`scores.ts:217-223`). So AS-1c's pass-mark
  rule (`belowPassMark` gives Not eligible, a grid still waiting turns Likely into Possibly) matches main byte for byte.
  AS-1x's grid language is all still there: `SKILLS`/`gridInput` (`:91-104`), `capGroup` on `ScoreLine` (`:24-26`),
  SUM in `factorLine` (`:137`, `:151`), `capGroups` (`:168-190`), and `needsSpouse` in `gridScore`. Nothing is
  duplicated or lost. The AS-1c check (14/14) and the AS-1x check (22/22, including G7 "below the 40 pass mark → Not
  eligible naming the grid") both pass on the merged head.

### (b) The types fix (720706577e, `api/src/library-score-grids.ts:54`)
* It adds only a return-type annotation, `: typeof f & { combine?: "SUM" }`, to the arrow in the factors `.map`. The
  expression is unchanged (`combine === "SUM" ? { ...f, combine } : f`), so the emitted JavaScript is the same. ONE_OF
  is still left out of the stored value, so the hash is unchanged. G6 proves it: the file that spells out ONE_OF gets the
  same hash as the one that leaves it out, and SUM changes it.
* The annotation is sound. Both branches can be assigned to it, it does not widen `combine` to `ONE_OF`, and it
  removes the 3 TS2339 errors (`combine` missing on the union). typecheck.mjs now reports 0 new errors.
* It is a root-cause fix for the type error. The missing CI types job on the draft is a pipeline matter, already
  named in the commit message (P-270), and outside this diff.

No finding sits in this diff. Every earlier Important is still fixed: the merge touched none of their lines.

Verdict: Approve 720706577eb1353060098b3c2874d1605e2f58d1 (counts as round 3 only with the tech lead's `Lead allows round 3:` line, REVIEW.md §6)

## Round 4 (diff-only, b0339aea67..a8d7527845: merge of main + migration re-stamp)

**0 Important, 0 Nit, 0 Pre-existing.**

I read only `git diff b0339aea67..a8d7527845` (P-277, diff only). It holds two commits: the merge 6d437a7a91 (parents
b0339aea67 and origin/main 7312709e44, #5264) and the re-stamp a8d7527845.

**Rounds rule (REVIEW.md §6, P-293):** a push after Approve gets a diff-only review of that push and counts as a round.
This is round 4. Round 3 already needed the tech lead's `Lead allows round 3:` line, and I still find none in this folder
or in `qa/reviews/claude-runtime-as1x.*`. So this verdict counts only with that line, or the tech lead records it as a
`Fresh reviewer: <verdict> <sha>` line.

### Runs (from /home/user/xpatready, head a8d75278457064129550663620f522369d4b7c15)
| Command | Exit | Result |
|---|---|---|
| `git diff --stat $(git merge-base b0339aea67 origin/main) origin/main -- $(git diff --name-only origin/main..HEAD)` | 0 | empty: main changed none of the PR's 13 files |
| `git merge-base --is-ancestor origin/main HEAD` (after `git fetch origin main`) | 0 | origin/main 7312709e44 is in the head; `git diff --stat origin/main...HEAD` still shows only AS-1x's 13 files |
| grep `score_factor\|score_ruleset\|cap_group` in the 15 migration.sql files main added since the old merge base | 1 (no match) | no migration on main touches the grid tables |
| `python3 -I …/product/tools/migration-slots.py check origin/main..HEAD` | 0 | `PASS migration slots: 1 new migration(s) against main's newest 20261205213000 (20261205223000_library-score-grids__as1x_grid_language)` |
| `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_as1x_grid_language.ts` (no port, so pure lines only) | 0 | 18 passed, 0 failed (G1-G7 pure; the 4 database lines need a port and were 22/22 in the builder's isolated run) |

I did not re-run the database suites (as1g, as2a, as2d1, as2d2, as1m, as1s, as1c). The merge touched no PR file and the
re-stamp changed no SQL statement, so the builder's isolated-copy results stand as evidence for this diff.

### (a) The merge
* Main changed none of AS-1x's files since the base round 3 reviewed. The merge brought only main's own files
  (including `.claude/approvals.yml`, which is main's change and not part of this PR's diff).
* No collision in meaning. None of main's new migrations (20261205014100 … 20261205213000) names `score_factor`,
  `score_ruleset` or `cap_group`. Only one folder holds the stamp 20261205223000.

### (b) The re-stamp (a8d7527845)
* Git sees the folder as a rename at 97% similarity. The old folder `20261204140000_…` is gone from the tree, and only one
  AS-1x migration folder remains.
* `git diff b0339aea67:…/20261204140000_…/migration.sql HEAD:…/20261205223000_…/migration.sql` changes only line 4
  (the stamp comment: `Stamp 20261205223000, after main's newest (20261205213000, …)`). No SQL statement changed, so the
  round 1 Important 1 fix (`score_cap_groups_ok`, the cap-group trigger) is still the same.
* `pr-body.md:15` now names the new folder. In the PR's code, schema, sample README and check, no other place names the
  old stamp. The old stamp stays in `break-report.md:56` and `review.md:63,210` on purpose: those are dated records of
  earlier rounds, and records keep their facts (P-188).
* It is a root-cause fix for the slot clash (P-600, migration order). The new stamp comes after main's newest, and the
  slots tool passes.

No finding sits in this diff. Every earlier Important is still fixed: the merge and the re-stamp touched none of their lines.

Verdict: Approve a8d75278457064129550663620f522369d4b7c15 (round 4; counts only with the tech lead's `Lead allows round 3:` line or as a `Fresh reviewer:` line, REVIEW.md §6)

## Round 5 (diff-only, e0f1846d96..b94f574b3f: B164 reads `grid.` inputs as non-keys)

**0 Important, 1 Nit, 0 Pre-existing.**

I read only `git diff e0f1846d96 b94f574b3f` (P-277, diff only). It is one commit, and it changes only
`studio/tests/check_b164_no_engine_keys.ts`: "grid" joins `NOT_KEYS`, a two-line comment explains why, and one pass line
is added. The ALLOW block (the allow-list) is untouched.

**Rounds rule (REVIEW.md §6, P-293):** this is a push after Approve, so it gets a diff-only review and counts as a round
(round 5). Round 3 already needed the tech lead's `Lead allows round 3:` line. I still find none in this folder or in
`qa/reviews/`, so this verdict counts only with that line, or the tech lead records it as a `Fresh reviewer:` line.

### Runs (worktree /tmp/…/as1x, head b94f574b3fe83b867d50b865884cf8445eb4d623, after `git fetch origin main`)
| Command | Exit | Result |
|---|---|---|
| `npx --prefix studio tsx --tsconfig studio/api/tsconfig.json studio/tests/check_b164_no_engine_keys.ts` (from `prototype/`) | 0 | 68 passed, 0 failed |
| `knownKeys()`'s heads, worked out with node from `samples/{programs,wave1,routes}.json` and `fee-table.json` | 0 | retail corporate individual vv sv wp sp fs lm visitors study_permits work_permits provincial_nominees pnp family_sponsorship lmia study_then_work study work: none is "grid" |
| grep `grid.` in the four flagged files | 0 | every hit is `grid.with_spouse` or `grid.lowest_clb.` (the two inputs in `samples/score-grids/README.md:40-43`), or a property of the grid object (`grid.factors`, `grid.label`, …), which is code, not a string |

### Checks asked for
* **Does "grid" hide a real key?** No. `keyLike` (`check_b164_no_engine_keys.ts:155-163`) checks `known.has(s)` and
  then the known-prefix set, and both run before `NOT_KEYS`. So any program, category or combination key in the
  data that starts with "grid", and any new combination under such a head, would still be caught. The data has no such
  head today. `NOT_KEYS` only switches off the last rule, the guess that a 2-5 letter head with one dot is a new program
  (`ee.fsw`). "grid" is not a program code. `codesOf` (2-3 letter heads) and `keyInRe` do not read `NOT_KEYS`, so they
  are unchanged. The comment's claim ("a structure key starting "grid" is still caught above") is true.
* **Is P-319/P-425 (no combination key in the engine) still enforced?** Yes. The only thing that changed is that strings
  shaped like `grid.<word>` are no longer guessed to be new-program keys. Every known key, every known head, program names
  (`PROGRAM`), form numbers, slice words and the shrink-only allow-list compare are as before. The new pass line pins
  that `ee.fsw` is still a key. The engine reads these inputs generically (`scores.ts:104`, `isInput = fact.startsWith("grid.")`),
  and the grid validator refuses any other `grid.` name (`library-score-grids.ts:139`). So `grid.` is a closed language
  namespace, not a place where a combination could hide.
* **Is NOT_KEYS the right fix, rather than ALLOW?** Yes. ALLOW holds only P-425's three temporary guards. Each entry names
  the M3-S/BK row that removes it, and the list is compared shrink-only with origin/main. These four hits are permanent
  input names of the grid language, not guards that some later row will remove. Four ALLOW entries would grow a
  shrink-only list with lines no row could ever remove. `NOT_KEYS` is the place this file uses for namespaces that are
  not programs (it already lists `fo`, `staff`, `legal`, `audit`, `firms`, `users`). This is a root-cause fix of a false
  positive in the check (P-600), not a hidden symptom.

### Finding
1. **Nit** (weak test, `check_b164_no_engine_keys.ts:240`). The `grid.lowest_clb.first_language` half of the new
   pass line was already `false` before this commit. It has two dots, so the one-dot new-program rule (`:162`) never
   matched it. Only `grid.with_spouse` makes the line fail without the fix. That covers the fix, but the name suggests
   both halves guard it. Fix (optional): drop that half, or say in the line's text that it is a two-dot input the rule
   never matched.

The other three files' hits are cleared because the check no longer flags them, not because they changed, and no earlier
Important touched this file. Every earlier Important stays fixed.

Verdict: Approve b94f574b3fe83b867d50b865884cf8445eb4d623 (round 5; counts only with the tech lead's `Lead allows round 3:` line or as a `Fresh reviewer:` line, REVIEW.md §6)

## Round 6 (diff-only, a59ec44fda..487e0eb16a: migration re-stamp)

0 Important, 0 Nit, 0 Pre-existing.

Read only `git diff -M a59ec44fda..487e0eb16a` (one commit, P-277/P-293: a push after Approve).

| Check | Result |
|---|---|
| `git diff -M a59ec44fda..487e0eb16a` | Rename at 97% similarity of `prisma/migrations/20261205223000_library-score-grids__as1x_grid_language/migration.sql` to `20261206062600_…`. Only line 4, the stamp comment, changes ("Stamp 20261206062600, after main's newest (20261205230000 …)"). No SQL statement changes. The PR body's Storage line names the new folder. |
| `python3 -I …/product/tools/migration-slots.py check origin/main..HEAD` | exit 0, `PASS migration slots: 1 new migration(s) against main's newest 20261205230000 (20261206062600_library-score-grids__as1x_grid_language)` |
| `… check --batch origin/main..HEAD` | exit 0, same PASS line |
| main's newest (`git ls-tree origin/main …/migrations`) | `20261205223000_shared__pf117_account_manager` and `20261205230000_cases__cs106c_lead_assessment`. The new stamp sorts after both, and the old stamp clashed with the first, so this fixes the root cause of the ci "migration slots" refusal. |
| `git diff --name-only origin/main...HEAD` | 14 files, all AS-1x's, with one migration folder (`20261206062600_…`) |
| `grep -rn 20261205223000_library` (excluding .git) | One hit only: this file's round-4 evidence table (history, as allowed). No live file names the old folder. |
| `npx tsx tests/check_b164_no_engine_keys.ts` | 68 passed, 0 failed |

The migration's SQL is byte-for-byte the same as the content approved at a59ec44fda. A stamp change cannot change the
schema, so the builder's isolated-copy run of check_as1x_grid_language (22/22, migrations applied from scratch) is
enough. I did not re-run it. Every earlier Important stays fixed. No new finding.

Verdict: Approve 487e0eb16acf8a1a14724d27e8400ad80ce7fc0e (round 6, a diff-only push after Approve; counts only with the tech lead's `Lead allows round 3:` line or as a `Fresh reviewer:` line, REVIEW.md §6)

## Round 7 (6 Dec 07:0x UTC, the AS-1c lane's reviewer, diff-only): Approve fbc64c20b241f57ad09a4d22b5b7ee6600ab4e1a

Range 47455dc8c8..fbc64c20b241f57ad09a4d22b5b7ee6600ab4e1a: a merge of origin/main (1db491bd0f), then the CS-106c test fix, cherry-picked as fbc64c20b2. The reviewer read that same patch as 0facd8bc56 and approved it, with 0 Important and 1 Nit, on a sibling line that had re-stamped to 20261205233000 and was dropped in favour of this branch's 20261206062600.

The patch: tests/check_cs106c_case_scores.ts compares what prospect.won carried (grid, total, lines; keys sorted, arrays in order) with the case side's from_lead. Before, it compared the whole enriched shape, which leadGrids extends with label, pass mark and gap. It also asserts the carried list is not empty. On main both lists are empty, so the old line passed vacuously; with AS-1x it failed (44/45). Nothing is weakened: WonAssessment's grid and line objects are strict (ports/events/sales.ts:115,120), so grid, total and lines are everything the payload carries.

Nit, answered: the comment at check_cs106c:226-227 ("may be empty", "byte for byte") is stale. It is left for CS-106c's lane.

Evidence, from the AS-1c branch, which holds this head:
- check_cs106c 46/46 on a fresh copy; check_as1x 22/22; check_as1c 26/26.
- j_106 11/11 twice; migration-slots: PASS (20261206062600).
- Earlier on the same code: as1s 34, as1g 67, as1m 52, j_107 23; typecheck shows no new errors.

## Round 8 (merge-only, 0417505050..f5a4509931: merge of main with QA-887)

0 Important, 0 Nit, 0 Pre-existing.

Diff-only (P-277, round 2 is diff only; Lead 38 / P-933). f5a4509931 is a two-parent merge (0417505050 + origin/main ad77fe8202).
- The merge's 5 files (QA-887's `staff.ts`, `check_pf117_deactivate_handover.ts` and its qa/reviews pr-body and pr-comments for claude-happy-johnson-2hpm77) do not overlap the PR's 16 files (`git diff --name-only origin/main...HEAD`). `git diff --name-only ad77fe8202 f5a4509931` lists exactly those 16 PR files, so the merge takes main as it is, with no hand edits.
- No conflict markers in the merge diff or in any PR or merged file.
- `migration-slots.py check origin/main..HEAD` and `check --batch origin/main..HEAD` both PASS: 1 new migration (20261206062600_library-score-grids__as1x_grid_language) after main's newest, 20261205230000.
- The builder's checks on f5a4509931 (as1x 22/22, cs106c 46/46, b164 68/68, as1s 34/34, as1c_express_entry_cited 14/14, b148_words 13/13, typecheck PASS) are accepted. The merged code does not touch any AS-1x path, so I did not re-run them.

**Verdict: Approve** (f5a4509931)
