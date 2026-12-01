# AS-1g (R1.106) PR #3478: fresh reviewer, round 2 (diff only)

**1 Important, 1 Nit, 0 Pre-existing**

* **Scope:** this round covers only `git diff e2b46196b..f47fb4d9a` (REVIEW.md §6). That diff touches 4 files:
  * `api/src/library-score-grids.ts`
  * `engine/score-grids.ts`
  * the migration
  * `tests/check_as1g_score_grids.ts`
* **Risky PR** (schema, migration, permission wall): REVIEW.md §5 applies.
* **Suite run:**
  * I started a fresh copy of my own on port 4437 and stopped it afterwards (the migration changed). I did not use :4436 or :4400.
  * `tests/check_as1g_score_grids.ts 4437 xr_studio_rev_as1g` gave **54 passed, 0 failed, exit 0**, matching the builder's run.
  * `git status` is clean afterwards.

## Round-1 findings
| # | Round 1 | Status | Evidence |
|---|---|---|---|
| 1 | Important: the pin line had no fail test | **Fixed** (root cause) | The new tests go through the product's own paths:<br>• the pinned case prepares from release 1 after release 2 (pass);<br>• release 1's grid changed underneath its fingerprint (10 → 11) is refused with 409 "no longer matches its fingerprint" (`case-prepare.ts:166`) (fail);<br>• the published view keeps release 1's 10 points while the 9-point grid is approved but not yet released (fail).<br>Each of these would fail if a case read the live table or the newest release. |
| 2 | Nit: a retired combination left an import stuck at APPROVED | **Fixed** | `liveCombinations` (`retiredAt: null`) is used in `releaseScoreGrids` (`library-score-grids.ts:235-243`). |
| 3 | Nit: raw fact keys in the wording | Open, still a Nit | Not touched in this diff; it does not block. |

The breaker's fixes in this diff also hold:
* **M1:** the grid's own source now appears in the words (`engine/score-grids.ts:37`); tested.
* **M2:** quotes made only of hidden characters, and dates after today, are refused by the API. The database check also refuses hidden-only quotes, and tested.
  * The database's list of hidden characters is a subset of the API's. So nothing the API accepts can later be refused at approval.
* **m1:** the rollback note now drops the function too.

## New findings (all inside this diff)

**1. Important: a wrong grid that was already approved cannot be corrected before a release carries it** (`api/src/library-score-grids.ts:191-196`)
* **Bug class:** workflow deadlock / missing undo path.
* **What the diff does:** while an approved import still has a live combination, the next import of that grid is refused (409 GRID_AWAITS_RELEASE, "Release it, then import this file again"). An approved grid change also has no withdraw path, because `withdrawChange` covers only WAITING and RETURNED.
* **Failure scenario:**
  1. The second person approves a grid with one wrong point value. Approval writes it to the library tables at once, so every named combination's draft now carries it.
  2. The author sees the mistake and imports the corrected file. It is refused with 409.
  3. The combination's release puts the grid in front of the immigration expert for sign-off.
  4. The expert must now either sign off the known-wrong value or hold back the whole combination's release, including its unrelated changes.
  5. If they sign, cases opened on that release are pinned to the wrong value for good (P-496 (1)).
* **House pattern:** every other kind that is applied at approval can be withdrawn by its proposer while no release has carried it, restoring the earlier state. Examples: `withdrawApprovedDefaults` (`document-type-defaults.ts:150`), and the matching withdraws for supplies, sets, providers and must-verify (`library-changes.ts:301-317`).
* **Background:** before this diff the same case failed with a 500 on the `library_change_one_open` unique index (WAITING plus APPROVED). The diff replaces that with a clear 409, but the lock remains while any named combination is live.
* **Fix, either of these:**
  * (a) add `withdrawApprovedScoreGrid`. It runs under the bypass use and the key's advisory lock, puts back the stored grid at `before_sha256` (or deletes it when that was null), refuses if the stored sha changed since, and is wired into `withdrawChange`.
  * (b) let a new import set the held approved one aside, as the no-live-combination branch already does. Its replacement is then checked at approval through `before_sha256`.
  * Add a fail test (approved, then corrected before any release) and a pass test.
* **Root cause or symptom:** the round-1 fix of the breaker's B1/m4 fixes only the symptom (the 500 and the case with no live combination), not the cause (an approved grid holds the one open place until a release).

**2. Nit: the database does not refuse a future citation date** (`migration.sql:101-110`)
* **Bug class:** claim wider than the check.
* **What happens:** the "not after today" rule is enforced in the API only. `score_source_ref_ok` is IMMUTABLE, so it cannot read `now()`, and no test inserts a future date in SQL.
* **Fix:** reword the claim as "API only" (in the PR or the breaker reply). The database cannot enforce this rule in an immutable check.

## Verdict
* One Important is open after round 2. Under REVIEW.md §6, an Important still open after round 2 is a Block, and the tech lead decides: fix it, or resolve it with a one-line reason I accept (REVIEW.md §5).
* The approach is otherwise sound, and round 1's Important is fixed at its root cause.

Verdict: Block f47fb4d9a06f29ca5e14592f3da506260371abbe
