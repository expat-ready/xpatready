Stacked on #4946

Depends-On: #4946

**What and why.** R1.106 AS-1x, the grid language Express Entry needs, built as its own engine part before AS-1c's cited data. Lead 18's answers on #4946: Q1 "yes. One engine part AS-1x first, as recommended: grid inputs (with_spouse, lowest CLB of a group), items with a capped sum that may read spouse facts, and a cap group. AS-1c stays data only". Q4 "yes, in AS-1x: the eligibility door calls withScores". Why the AS-1g/AS-1s language was not enough: `screens/AS-1c/questions.md`. No IRCC value is in this PR; every fixture is Sample.
* **Grid inputs**, read by bands as facts and worked out by the engine, never asked: `grid.with_spouse` (AG-3-4) and `grid.lowest_clb.<prefix>`, the lowest CLB of the four abilities under a prefix ("CLB 9+ on all four"). While one cannot be worked out, its line waits, naming the facts.
* **SUM factors:** `combine: "SUM"`. Every band met adds its points, capped at the factor's maximum. One item's fact missing makes the line wait, never a partial sum (BR-7).
* **Cap groups:** `cap_groups: [{key, maximum, with_spouse_maximum?, source_ref}]`. The lines of one group, principal's and spouse's (FSW adaptability), give at most its maximum, or `with_spouse_maximum` with a spouse (CRS second language 22/24). The excess comes off the group's last lines, so each line shows what it gives.
* **The import's checks** (`api/src/library-score-grids.ts`):
  * SUM items may overlap; ONE_OF bands never.
  * A cap group is listed once, cited (or Sample), used, and known to every factor that names it.
  * A grid input is one of the two forms, and its bands can be met ("with spouse" true or false; a CLB 1-12).
  * The same SUM item twice is refused.
  * ONE_OF and the cap groups' order never change the hash, so grids made before AS-1x keep their hash and releases.
* **Storage:** migration `20261204140000_library-score-grids__as1x_grid_language`, additive.
  * `score_factor.combine` ('ONE_OF' default, checked) and `score_factor.cap_group`; `score_ruleset.cap_groups` (jsonb).
  * The database checks `cap_groups` itself (`score_cap_groups_ok`: cited or Sample, whole maxima ≥ 0). A trigger refuses a factor naming a group its ruleset does not list.
  * The write wall is unchanged.
* **The door (Q4)**, `api/src/configurator/eligibility.door.ts`:
  * `requiredFacts` adds the scores' facts per role: a grid input's own facts, a derived age's inputs, and "with spouse"'s inputs.
  * `assess` calls `withScores`, as `assess()` does. `scores` is filled; a spouse's line is keyed `spouse.<factor>`.
  * A missing score fact is named ({role: spouse, key} for the spouse's).
  * A pass-mark grid below its mark gives Not eligible, with a `GATE_NOT_MET` reason naming the grid (Lead 17's rule from AS-1c part 1).
  * A release with no grid answers exactly as before.

**Plan.** (1) File shape, validator, storage. (2) Engine: inputs, SUM, cap groups. (3) The door. (4) `tests/check_as1x_grid_language.ts` G1-G8. (5) Reviewer and breaker (schema). Not here: the cited grids (AS-1c, after the Mac's browser read, Q2/Q3).

Done when: tests/check_as1x_grid_language.ts passes with a pass and a fail for each rule (G1 with spouse; G2 lowest CLB, bounds; G3 SUM; G4 cap groups across roles, with-spouse maximum, lines add up; G5 the import's refusals; G6 hash stability and order; G7 the door: requiredFacts, scores, missing spouse fact, below the pass mark, no grid as before; G8 on an isolated copy: stored and read back byte for byte, database refusals). check_as1g, check_as1s, check_as1c, check_as1m, check_as2a, check_as2d1 and check_as2d2 stay green, the reviewer approves, and ci is green. Stop after 3 tries on any one failing check, then a "Question for the tech lead" comment.

**Checks and results (this copy, Linux cloud lane, US$0, live AI off; isolated copies only, never :4400).**
* check_as1x_grid_language: 22/22 on an isolated copy (18 pure plus G8's database lines), exit 0.
* check_as1g_score_grids 67/67, run after check_as1x on the same copy (so G8's cleanup is proven), exit 0.
* check_as2a_cited_gates 74/74, check_as2d1_pnp_cited 56/56, check_as2d2_pnp_cited 65/65 (the door's gate-only releases unchanged), exit 0.
* check_as1m_eligibility_move 52/52, check_as1s_scores 34/34, check_as1c_express_entry_cited 14/14, exit 0.
* Walks on isolated copies:
  * j_106 (:4476) 4/10, exit 1, equal to the baseline. W1-W3 wait on AS-1c's cited grids, W4 on FO-15a/b/s, W5 on CS-106c.
  * j_107 (:4477) 22/23, exit 1, equal to the baseline. W2 and W3 pass for all five streams; W5 waits on FO-15a/b and AS-2c/cs.
* Type checks:
  * Web: `tsc --noEmit -p web` exit 0.
  * API: `tsc --noEmit -p api` runs out of memory in this container (exit 134, also with a 6 GB heap) before reporting, so it is not run here. The PR's ci runs it.
* `graph.mjs --check` exit 0; `count-any.mjs` 413 = base.
* Duplicate check: searched BACKLOG*.md, qa/BUGS.md, open branches and main's code for `cap_group`, `combine`, `grid.with_spouse`, `lowest_clb` and AS-1x: none (the row is new, set by Lead 18 on #4946).
* Docs read: none (no new library API; Prisma Json and String columns as used elsewhere in this schema).
* Mutation:
  * G4's hand count (38, the spouse's line 3) catches a cap taken from the wrong line or not at all.
  * G2's fail line catches an unbounded CLB.
  * G8's database lines caught a real NULL hole: an uncited group passed until `coalesce`.
* Explainer: none (no screen change). `samples/score-grids/README.md` documents the new keys and inputs.
* Review: round 1 (screen-reviewer, fresh context, 6c851482f) Changes, 1 Important (database check on cap groups). Breaker: 1 Major (a grid-input band that can never be met), 8 minors. All fixed or answered in bd02bd831 (`screens/AS-1x/review.md`, `break-report.md`). Round 2 (diff 6c851482f..bd02bd831f1f0a27ba0325b340a6a01ffb06d509, the breaker's findings included): **Approve**, 0 Important, 3 Nits kept for AS-1c's data PR (migration comment wording, rollback order, one weak G8 line). The reviewer re-ran the old code against the new tests: 15/18, so the fail lines bite. Journey score 8.75/10 (no screen).

R1.106 stays open: this PR completes no R1 item (AS-1c's data and FO-15/CS-106c remain), so it carries no "Completes:" line.

Hand-over: AS-1x on claude/runtime-as1x (stacked on #4946, which is stacked on #4747), code head bd02bd831f1f0a27ba0325b340a6a01ffb06d509. State: built, 22/22 plus the neighbouring suites green, walks equal to the baseline, review round 2 Approve, breaker findings fixed. Next step: the PR opener bot opens the draft (base claude/peaceful-babbage-edawic), the Lead posts the lines in claude-runtime-as1x.pr-comments.md; the Mac's browser read (Q2/Q3) unblocks AS-1c's cited grids on top of this.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRTx35ZSvX5nFEAR11
