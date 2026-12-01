# AS-1g (R1.106) score grids as cited data on a release: fresh reviewer, PR #3478

**1 Important, 2 Nit, 0 Pre-existing**

* Head reviewed: `e2b46196b7af2e8c4006a6c74427294839d5052d`, diff `origin/main...e2b46196b` (14 files, +801/-5).
* I am a fresh reviewer under REVIEW.md §6, so this covers the whole current head.
* The PR is **risky** (REVIEW.md §5): it adds a schema, a migration and a permission wall. Every Important must be fixed, or resolved with a one-line reason, before Approve.

## What I ran
* I ran my own copy: `isolated.sh rev_as1g 4437 start --ttl 60`, then stopped it. I did not use :4400 or :4436.
* `npx tsx tests/check_as1g_score_grids.ts 4437 xr_studio_rev_as1g` gave **44 passed, 0 failed, exit 0**. This matches the builder's run.
* I sent 9 extra break-it grids to the import (`POST /api/library/score-grids`). All were judged correctly:
  * **Refused:** a value inside another band's range; two bands with the same yes/no value; on a two-fact factor, a band with one fact left open against a band that names both; a nested `and`; an empty condition; `not`; a `null` value; `lte 9.5` with `gte 9.5`.
  * **Accepted:** `in [9]` with `gt 9`, which touch but do not overlap.
* The published view's `release.sha256` equals the stored release fingerprint.
* Release approval checks that the draft has not changed since it was submitted (`studio.ts:99`, `draftSha256`). A grid approved between submit and release therefore makes the submission stale, so no grid can go out without the immigration expert signing it off.
* Requests are capped at 5 MB (`main.ts:250`), so the size of an imported file is bounded.
* `git status` is clean afterwards.

## The brief's decision: "two factors with overlapping bands for one fact"
The builder reads this as overlapping bands *within one factor*. **That reading holds:**
* In CRS, the core language factor and the skill transferability factors both read the same CLB fact on purpose. A spouse factor can read a fact key the principal's factor also reads.
* If overlaps across factors were refused, a real CRS grid could not be imported.
* Overlap is checked per fact, inside each factor (`library-score-grids.ts:115`). A fact that only one of two bands names is left free, which is correct for a factor that reads two facts. I probed this and it behaves correctly.
* The reading is written in `samples/score-grids/README.md` ("Two bands of one factor…"), so it is not silent. See Questions for where else it should be recorded.

## Test list (BACKLOG row AS-1g): a pass and a fail per line
| Line | Pass | Fail |
|---|---|---|
| Neither `source_ref` nor Sample → refused | L151 (Sample grid proposed), L101 (database) | L96, L99, L100, L131, L132 |
| App role cannot write | L104, L107 | L106 |
| Snapshot carries grids; hash changes with one point | L166, L171, L174 | L91 (no grid, no key), L185 |
| Case pinned to release 1 keeps release 1's grid (P-496 (1)) | L181, L191 | **none** (Important 1) |
| Overlapping bands → refused | L151 (touching ranges accepted) | L113, L116, L119, L125 |
| No score number in `api/src`/`engine` (P-319 guard) | L200 | L202 |
| Migration measured after its own (Amendment 6, rev 16.7) | L68, L72, L81 | L70, L74 |

## Findings

**1. Important: the pin line has no fail test, and its pass test cannot fail** (`tests/check_as1g_score_grids.ts:178-191`)
* **Bug class:** test proves nothing / missing fail case.
* **What the test does:** L191 reads only `pack_work_pin` and `config_release.snapshot` straight from the database. No code path in this PR, or anywhere else, rewrites those rows.
* **Failure scenario:** a later change makes a pinned case read its grid from the live `score_ruleset` table, or from the combination's newest release. The case would then score with release 2's 9 points, and this check would stay green. The row's guarantee would be broken unseen.
* **Fix:** add a fail-side check that goes through the product's own path. Change release 1's stored `score_grids` points as the owner role. Then show that the pinned case's prepare refuses with 409 because its fingerprint no longer matches (`case-prepare.ts:166`). Optionally, also show that a case opened after release 2 is pinned to release 2 and reads 9.
* This is a fix to the test only. It is not a fix PR, so root cause or symptom does not apply.

**2. Nit: a retired combination leaves an import stuck at APPROVED** (`api/src/library-score-grids.ts:226-229`)
* **Bug class:** missing state filter.
* **Cause:**
  * `releaseScoreGrids` collects the grid's combinations without `retiredAt: null`.
  * It reads each one's newest `config_release` without `status: 'RELEASED'`.
* **Effect:** if a named combination is retired after approval, it never gets another release, so the change never reaches RELEASED. Its values do ship to the other combinations. A later import still replaces it (L320), so no key is locked.
* **Fix:** filter out retired combinations, and read only released releases, the way the published view does (`snapshot.ts:452`).

**3. Nit: raw fact keys in the reviewers' wording** (`engine/score-grids.ts:28-34`)
* **Bug class:** jargon in reviewer-facing text (rule 99).
* **Where it shows:** the To review line and the release line show raw fact keys ("person.sample_age ≥ 18 and person.sample_age < 36 → 10 points").
* **Effect:** the second person and the immigration expert read storage keys, not the facts' names.
* **Fix:** where the library has a name for a fact, show that name (rule 99 wording: a Nit, never blocking).

## Checks that held
* **Migration:**
  * Additive only, with a written rollback.
  * One unique stamp after main's newest; the database matches the schema exactly (`migrate diff` is empty).
  * The cited-or-Sample check is enforced in SQL on all four tables, real dates included.
  * The write wall follows PF-15's pattern:
    * The app role's rights to insert, update, delete and truncate are revoked.
    * The named bypass role is granted them; the app reaches it by `SET ROLE`.
    * `xr_wall_reader` cannot be assumed.
* **The guarded change:**
  * A second person must approve (a self-approve gets 403, L156).
  * The import is checked again at approval, by content hash and by the hash of the grid it replaces.
  * Concurrent work on one key is serialised by an advisory lock.
  * A returned or withdrawn import is replaced, so no key is ever locked.
  * A failed apply is put back to WAITING (`screen02.ts:137`).
* **Values:** no real immigration value is added; every fixture value is labelled Sample (AGENTS rule 4).
* **Fingerprints:** a combination that no grid names keeps its fingerprint, because `score_grids` appears only when there is a grid.
* **Rules from the reviewer's list (`rules/review-judgement-rules.md`):** rules 80 and 105d are met. The diff adds no account, key or paid plan, and costs US$0.

## Questions (left-out work, P-582)
* **Where the brief's reading is recorded:** add one line to the PR body, or to `challenge.md`, mapping the row's words "two factors … for one fact" to "bands of one factor". Then the Lead can amend the row text. Never deviate silently.
* **What this row leaves out:**
  * Removing a grid, or dropping a combination from it, other than by a new import.
  * Any consumer that computes a score (AS-1c and later).
  * Both are outside this row and need no X-row unless the Lead wants one.

## Screen review (screen-review skill)
* This row has no screen by design. AG-03 defers the pack authoring screen to Phase 2.
* For that reason the following do not apply:
  * D1–D20 and the EXPERIENCE §6 checks (BIC table);
  * the keyboard, 1024 px and 200 % zoom passes;
  * the menu and wording checks of PRODUCT §3–§4.
* I did not run the P-86 graph (`graph.mjs`), because it writes `qa/GRAPH.md` into the repo, which this review must not edit. Both new routes are exercised by the suite: GET at L160, POST throughout.

## Journey test (reviewer role, the one score for this check)
* I walked the journeys through the API, because there is no screen.
* **Journeys:**
  1. The author imports a Sample grid; a second person reads it on To review and approves; the release carries the grid; the immigration expert signs it off.
  2. An uncited row is refused.
  3. Overlapping bands are refused.
  4. The wrong role (no author duty) gets 403.
  5. Recovery: a returned import is replaced, or withdrawn.
  6. A concurrent second import gets 409.
  7. The same file imported again gets 409 "Nothing changes".
  8. The hand-off: the grid is released into the combination's snapshot, and a case is pinned to that release.
* **Data underneath:** 2 factors, 4 bands and 2 language rows are stored once; audit lines are 3 proposed and 1 approved; roles are enforced in the database.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | 44/44; journey 1 end to end |
| Next step obvious | 1 | "Nothing was proposed"; "goes out with each named combination's next release" |
| Plain words | ½ | Raw fact keys in the To review and release lines (Nit 3) |
| Feedback and state | 1 | WAITING → APPROVED → RELEASED, each verified in the database |
| Correct data | 1 | Row counts, release 1 = 10 points, release 2 = 9 points, published fingerprint = release fingerprint |
| Error recovery | 1 | Return then replace; withdraw; 409 "Changed since" |
| Accessibility and screen sizes | N/A | No screen (AG-03) |
| Speed | ½ | Not measured against the STANDARDS §9 budgets |
| Visual quality | N/A | No screen |
| Trust and sources | 1 | Every row's source or "Sample" shown, with the count of cited and Sample rows |

* **Score: 7 of 8 applicable criteria, 8.5/10 when scaled. Pass (8 or more, no criterion at 0).**
* **To raise it:** use the facts' names in the wording (Nit 3), and time the import and approval against §9.
* **Could not test:** an intended user walking it unaided (D17/D20 stay with the founder), and a real screen reader (there is no screen).

**Changes:** 1 open Important (the pin line has no fail test). The fix is clear and touches the test only, but this is a risky PR (REVIEW.md §5), so it must be fixed or resolved before Approve. The approach is sound, so this is Changes, not Block.

Verdict: Changes e2b46196b7af2e8c4006a6c74427294839d5052d
