# AS-1s review, round 2 (diff only, REVIEW.md §6)

PR #4747, R1.106 AS-1s (the Express Entry / FSW scoring engine, engine only). Head `4e1e87daf9e5b76ee25f0aa3702499db742f82b1`.
Round 1 reviewed `ccf9d48eb8`; read here: `git diff ccf9d48eb8 4e1e87daf9 -- studio/engine studio/tests/check_as1s_scores.ts`
(`engine/eligibility/scores.ts` +26/-12, `tests/check_as1s_scores.ts` +28). The newest commit is a pure merge of origin/main, and it
touches none of the PR's files.

**0 Important, 2 Nit, 0 Pre-existing** (new ones; round 1's Pre-existing 6 is referred to below and not repeated)

## Round-1 Important findings
1. **A married principal with no spouse given was read as "no spouse"**: **fixed** in 2910806b36 at the root cause
   (`scores.ts:70-75`). Without a spouse, `withSpouse` now reads the principal's marital status: unanswered gives cannot tell
   with the marital status named, partnered gives cannot tell with `spouse` named, anything else gives false. Tests are at
   `check_as1s_scores.ts:118-123`: married with no spouse gives cannot tell, the spouse line missing, Possibly eligible and no gap.
   Marital status unanswered names the fact. The old "no spouse" case still passes as a single principal (`:117`). Old code
   returned `false` in both cases, so both new checks would fail without the change.
2. **The port adapter (`eligibility.door.ts`) answers `scores: []` and takes its outcome from the gates alone**: **resolved,
   reason accepted.** The adapter is outside the row's Touch list, and the gap cannot be seen on main today. No release carries a
   grid: `samples/score-grids/` holds only a README, and `snapshot.score_grids` is filled only from approved library grids
   (`engine/snapshot.ts:128,160`). The follow-up is named (PR Question 3). This PR is not risky (§5): no money, permissions, schema,
   migration or CI. The follow-up has to land before AS-1c loads the first grid. See Questions.

## Copilot fixes in the diff (d4575c7549)
* 4793562607, a fact held by both the case and the person: `scores.ts:89-94` puts the case's copy aside in the factor's working map
  when the person holds the fact. This includes the inputs and reference of a derived fact that a band reads. **Symptom fix** for
  scoring only: the root cause, `factsOf` merging in map order, is round 1's Pre-existing 6 and is unchanged. The test is at
  `:163-173`, and both store orders give 25.
* 4793562637, a declared fact left unanswered: `scores.ts:102-106`. A band that applies is earned only when every declared fact is
  answered or converted. A derived fact counts as answered when its inputs and reference are. Otherwise the line is missing, with
  `points: null` and the fact named. Tested at `:174-179`, fail and pass.

## Rules checked on this diff
* **No immigration value in code (AGENTS rule 4)**: the diff adds no points, thresholds or pass mark. `Math.min(b.points, f.maximum)`
  still reads the grid. The only literals are the Sample `WITH_SPOUSE` codes, already PR Question 2.
* **A missing answer gives a missing line, never 0**: the line is `0 earned` only when `waits` is empty and nothing is unanswered,
  unconverted or cannot tell (`scores.ts:111-115`).
* **The FSW gap is never negative**: unchanged, `Math.max(0, …)` applied only when the grid is complete (`scores.ts:132`).
* **Deterministic output**: `waits` is filled in a fixed order (unconverted, then unanswered, then band order). The `read` set only
  chooses what to delete, so its order does not change the output. The byte-equal check still passes.
* **Spouse handling**: see Important 1. Spouse-role factors still read the spouse's facts, with the `spouse:` label.

## Findings (new, in this diff)
1. **Nit** (stringly-typed parse): `scores.ts:92` finds the facts a band reads with a regex over `JSON.stringify(b.when)`
   (`"field":"…"`). This depends on how `PredicateNode` (`contracts/rules.ts:54-58`) is written out: a new leaf key or a field
   that holds a quote would be missed without any error. Fix: a small walker over `PredicateNode` that collects `field`, the
   same way `evaluate()` walks the tree.
2. **Nit** (sentinel in a key list; see round 1's Nit 4): `scores.ts:74` puts the literal `"spouse"` into `missing`, and from there
   into `missingInputs`, which otherwise holds fact keys. The adapter follow-up (Question 3) must map it to "add the spouse" and
   not to a fact question. Fix: note it in Question 3's mapping, or use a named constant beside `WITH_SPOUSE`.

## Evidence
* `tsx studio/tests/check_as1s_scores.ts` on this head (run by this reviewer): 34 passed, 0 failed, exit 0.
* The builder's results on this head (not rerun): AS-1m 52/52, SH-3 resolver 85/85, FO-15a 45/45, AS-1g 67/67, AS-2a 74/74,
  AS-2d1 56/56, AS-2d2 66/66.
* **Journey test (reviewer role): not applicable, so there is no score out of 10.** This PR is engine only and has no screen,
  so no browser walk was run and :4400 was not started. The builder's scripted walks on this head equal main's baseline:
  j_106 at 4/10 (the same six failures, which name parts AS-1c, FO-15a/b/s and CS-106c) and j_107 at 22/23 (W5 client copy, parts
  FO-15a/b and AS-2c/cs). This PR causes neither.

## Questions (left-out work, P-582)
* The adapter follow-up (PR Question 3) needs a backlog row before AS-1c's first grid release. It covers `eligibility.door.ts`
  calling `withScores`, `assessments.ts` passing the spouse, and score facts in `inputsOf` (round 1's Nit 5).
* `ELIGIBLE_BELOW_CUTOFF` compared with "Likely eligible and the gap shown" (PR Question 1) is the founder's call. It is not a review
  finding.

Reviewer: Approve 4e1e87daf9e5b76ee25f0aa3702499db742f82b1

**Verdict: Approve**
