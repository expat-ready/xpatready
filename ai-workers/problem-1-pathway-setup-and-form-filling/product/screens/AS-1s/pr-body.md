**What and why.** R1.106 AS-1s, the scoring rules (engine, pure). `engine/eligibility/scores.ts` turns a release's score grids (`snapshot.score_grids`, AS-1g) into one line per factor (`{factor, points, max, source_ref}`) and a total per grid, and `assess()` fills `scores` with one call (`withScores`). Every point value comes from the grid; none lives in code (AG-3-17).
* `FIXED_PASS_MARK` (FSW-like) adds the gap to the pass mark: pass mark minus total, never negative (AG-3-14). `DRAW_RANKING` (CRS-like) gives the total only, no band, no gap (P-236, AG-3-15).
* Age, CLB and "with spouse" are derived from facts (AG-3-4): age through the release's own derived field (`age_in_years`, date of birth and an assessment date); CLB from a raw result `{test, skill, score}` through the grid's `language_conversion` (AG-3-18); "with spouse" from the principal's marital status and the spouse's accompanying and status. Spouse factors read the spouse's facts.
* A missing fact makes its line "missing" (points null, shown as "—", never an earned 0); Likely eligible then becomes Possibly eligible with the facts named in `missingInputs` (BR-7, AG-3-12). A failed gate stays Not eligible whatever the score (BR-6, AG-3-11). Each grid's `words` names the total, the gap to pass or the missing facts (BR-8).
* A release with no grid adds no `scores` key, so results made before AS-1s keep their bytes (the C6.9 runs and AS-1m's same-outcome check are unchanged).

**Plan.** (1) `scores.ts`: `gridScore`, `scoresOf`, `withSpouse`, `clbOf`, `withScores`. (2) `assess.ts`: one call, plus an optional `spouse` argument (default none: today's caller `api/src/assessments.ts` is unchanged). (3) `tests/check_as1s_scores.ts` on Sample fixture grids with hand-computed totals. Not in this PR (outside the row's Touch list): the port adapter `api/src/configurator/eligibility.door.ts` still answers `scores: []`; mapping `GridScore` to the port's `GridScore` is a one-line follow-up for the AS-1c or FO-15b lane.

Done when: tests/check_as1s_scores.ts passes with a pass and a fail for each AS-1s line (full profile gives the exact total and lines; one missing language score gives that line missing and outcome POSSIBLY; a failed gate with a high score gives NOT; a spouse's language counts only with spouse; the same inputs twice give byte-equal JSON; the FSW gap is never negative; release 2's grid change leaves release 1 unchanged), and ci is green. Stop after 3 tries on any one failing check, then a "Question for the tech lead" comment.

**Checks and results (this copy, Linux cloud lane).**
* `tsx studio/tests/check_as1s_scores.ts` → 34 passed, 0 failed, exit 0.
* `tsx studio/tests/check_as1m_eligibility_move.ts` → 52/52 passed (the import walk: `engine/eligibility/` still never reaches `engine/runtime/`; the adapter's outcomes equal `assess()`'s).
* `check-engine-hardcode.sh` → 24 passed. eslint on the three files → clean. `tsc --noEmit` → no error in the touched files.
* `graph.mjs --check` → G1 0, G2 0, G4 0, G5 0. `count-any.mjs --against origin/main` → 415 at base, 415 now.
* `check_c69_runs.ts` needs a database (none in this cloud copy): the PR's ci runs it.

Mutation (run here): removing the `withScores` call from `assess()` makes the check stop at its first `scores` read, exit 1; changing `Math.max(0, …)` to the plain difference fails 2 checks ("gap fail: above the pass mark the gap is 0, never −6" and the failed-gate line, which reads the gap), exit 1.

Duplicate check: searched BACKLOG.md, history/BACKLOG-done-*.md, open PRs, main's code (`engine/`, `api/src/`, `ports/`) and qa/BUGS.md for AS-1s, scores.ts, gridScore, gapToPass; none (main c2ed00c1e, 3 Dec 11:42 IST). AS-1m and AS-1g are on main; the AS-2d2 lane touches samples/provincial-streams only.

Docs read: none (no new library API).

On the demo: nothing visible yet: no screen reads `scores` until the port adapter maps them (follow-up above). Cost: US$0 (rules only, live AI off). Context share: about 30%.

Explainer: a release that carries score grids now gets per-factor points and totals in its eligibility result; a missing answer shows its line as "—" and the result as Possibly eligible, a failed rule still gives Not eligible.

**Review round 1 (independent Opus reviewer on 4a341e457: Changes).** Answered once each:
* Important 1, a married principal with no spouse given read as "no spouse" (a silent 57 instead of "cannot tell"): fixed in the next commit with fail tests first (2 checks failed, then pass): no spouse given and the principal partnered gives cannot tell with `spouse` named; marital status unanswered names it.
* Important 2, the port adapter (`eligibility.door.ts`) still takes its outcome from the gates alone and answers `scores: []`, so once a release carries a grid the adapter and `assess()` can differ (a missing score fact: Possibly vs Likely): outside this row's Touch list; Question 3 below.
* Nit 3, a raw score below every conversion row reads as missing, not 0: kept (a value the release cannot convert is not decided; no floor is invented); AS-1c's cited tables set the floor.
* Nit 4, spouse facts in `missingInputs` carry `spouse:`: kept, so a reader knows whose fact it is; the adapter follow-up maps them to `{role: "spouse", key}`.
* Nit 5, `inputsOf` records only gate facts, so a changed score fact does not mark a stored run out of date: for the same follow-up (`api/src/assessments.ts` is outside the Touch list).
* Pre-existing 6, `factsOf` map order when the filing and the person both hold a fact: not changed here.

**Copilot review on 2910806b3.** Answered once each:
* 4793562607, a fact held by both the case and the person read in map order: fixed in the next commit (fail test first: education read 25 or 0 by store order; now the person's own answer, R6b, both orders give 25).
* 4793562637, a factor declaring two facts earned with one unanswered: fixed in the same commit (fail test first: 21 earned with a declared fact unanswered; now missing with it named; a derived declared fact such as age counts as answered when its inputs are).
* 4793562545 and 4793562668, callers pass no spouse and the adapter and API skip scoring: outside this row's Touch list; Question 3 (no release on main carries a grid yet).
* 4793562585, the "with spouse" keys and codes are Sample constants: Question 2 (moving them into release data changes AS-1g's grid shape).

**Questions for the tech lead.**
1. Below the pass mark (FSW-like grid, gates met) the outcome stays the gates' (Likely eligible) and the gap is shown, because P-236 dropped the fourth outcome and the port has no `ELIGIBLE_BELOW_CUTOFF`. AG-3-14 asks for `ELIGIBLE_BELOW_CUTOFF`. Recommendation: keep it so until the founder decides; for FSW the pass mark is itself a requirement, so the other choice is Not eligible with the gap as its reason.
2. "With spouse" keys: `person.marital_status` is the library's; the codes (`married`, `common_law`, `citizen`, `permanent_resident`) and the two spouse keys (`person.accompanying`, `person.canadian_status`) are Sample, in one exported constant (`WITH_SPOUSE`). Recommendation: AS-1c names the cited keys and codes when it loads the Express Entry grids.

3. The port adapter and the score outcome (review Important 2). Recommendation: one small next row (runtime, ~60 lines): `eligibility.door.ts` calls `withScores` and maps `GridScore` to the port's `{grid, total, lines}`, with `spouse:` facts as `{role: "spouse", key}`; `assessments.ts` and `answer-keys.ts` pass the case's spouse and add score facts to `inputsOf`. Until then no release carries a grid (AS-1c loads the first), so nothing differs on main today.

**Restart on the new account, 4 Dec (runtime lane, Opus 5.5 medium; US$0, live AI off).** `git merge origin/main` into the branch (no rebase, no force), head 4e1e87daf9e5b76ee25f0aa3702499db742f82b1; main carries the date-boundary fix. On that head, isolated copies only (never :4400): check_as1s_scores 34/34 exit 0; the suites that use `engine/eligibility/*` directly: check_as1m_eligibility_move 52/52, check_sh3_resolver 85/85, check_fo15a_assessment_schema 45/45, check_as1g_score_grids 67/67, check_as2a_cited_gates 74/74, check_as2d1_pnp_cited 56/56, check_as2d2_pnp_cited 66/66, each exit 0 (`run-suites.sh --changed` selected the whole fan-out, 600+ suites, timed out at 10 min here as part 5 did on GitHub; the PR's check runs the rest). Walks: j_106 4/10 exit 1 and j_107 22/23 exit 1, identical to main's baseline (qa/CAPABILITIES.md R1.106, R1.107): every FAIL names a part other than AS-1s (j_106 W1-W3 AS-1c grids, W4 FO-15a/b/s, W5 CS-106c; j_107 W5 FO-15a/b, AS-2c/cs). graph.mjs --check exit 0; count-any 413 = base. Review round 2 (screen-reviewer, fresh context, diff ccf9d48eb..4e1e87daf): Approve, 0 Important, 2 Nits (`scores.ts:92` regex over the band condition instead of walking the tree; `scores.ts:74` the literal "spouse" in missingInputs: both for the adapter follow-up, Question 3); `screens/AS-1s/review.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpjJtPavrsEKREKeXZ

Hand-over: #4747 restarted on the new account 4 Dec: main merged (head 4e1e87daf9e5b76ee25f0aa3702499db742f82b1, code unchanged since d4575c754), AS-1s 34/34 and the seven eligibility suites green on isolated copies, j_106 4/10 and j_107 22/23 equal main's baseline (fails wait on AS-1c, FO-15*, CS-106c, AS-2c*), review round 2 Approve; next step: the Lead posts the Reviewer line and the PR body from this file (gh pr view was refused here, GraphQL), sets ready, answers Questions 1-3; branch claude/pensive-ride-1gablz.
