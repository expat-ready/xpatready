Stacked on #4747

Depends-On: #4747

**What and why.** R1.106 AS-1c, part 1 of the row (runtime lane, /next runtime R1.106, Lead 17's brief). Two things:
* **Lead 17's ruling, built.** In IRCC's words: "If you score lower than 67 points, you won't qualify for the program" (the FSW page, read 4 Dec 2026). `engine/eligibility/scores.ts` `withScores` now gives **Not eligible** when a `FIXED_PASS_MARK` grid is read in full and its total is below its pass mark. The grid is named in a new `belowPassMark` list, and its words already give the gap ("N below the pass mark"). A grid still waiting for a fact never gives Not eligible: its total is "so far" (BR-7). A `DRAW_RANKING` grid never changes the outcome (P-236). A failed gate stays Not eligible and is named beside the grid (BR-6). A release with no grid keeps its bytes (no new key).
* **The official pages, read today:** `screens/AS-1c/sources-2026-12-04.md` (FSW, CRS criteria, language requirements). Two facts change the row:
  * CRS changed on **3 Nov 2026**: a new core "Labour Market Integration factor", Canadian work experience *or* a high-wage job offer, "not both".
  * The Express Entry grids **cannot be written in AS-1g/AS-1s's grid language**: "with spouse" columns, caps shared across factors and between principal and spouse, and "CLB 9+ on all four" with a second fact.
  The cited grids are therefore **not** in this PR. They wait on `screens/AS-1c/questions.md` (below), not on a guess (P-502, AGENTS rule 4).

**Plan.** (1) The pass-mark rule and its check (this PR). (2) After Question 1, AS-1x (the grid language) or this PR grows. (3) After Questions 2 and 3, the three grid files, `samples/score-grids/express-entry-{fsw,crs}.json`, and the FSW gates, loaded through the configurator's import and released assessment only (P-650 (2)), with the row's three worked profiles. (4) After Question 4, the door fills `scores`, so j_106 W1-W3 can pass.

Done when: (this part) tests/check_as1c_express_entry_cited.ts passes with a pass and a fail for each pass-mark rule (R1 below → Not eligible, at the mark → Likely; R2 a grid waiting for a fact → Possibly, never Not; R3 a ranking grid changes nothing; R4 a failed gate names the gate, not the grid; R5 a gate fact missing does not hide a total below the pass mark; R6 no grid adds no key, byte-equal twice; R7 the case check names the grid and its gap), check_as1s_scores stays green, and ci is green. (The row) the BACKLOG row's five Done-when lines, which wait on Questions 1-4. Stop after 3 tries on any one failing check, then a "Question for the tech lead" comment.

**Checks and results (this copy, Linux cloud lane, US$0, live AI off; isolated copies only, never :4400).**
* `tsx studio/tests/check_as1c_express_entry_cited.ts` → 14 passed, 0 failed (R7, the case check's words, added in review round 1), exit 0.
* `tsx studio/tests/check_as1s_scores.ts` → 34 passed, 0 failed, exit 0 (one expectation updated: 57 of a 60 pass mark is now Not eligible; the words of the check say why).
* Walks on isolated copies: j_106 (j106c, :4476) 4/10, exit 1; j_107 (j107c, :4477) 22/23, exit 1. Both equal #4747's baseline. j_106 W1-W3 wait on the cited grids and the door (Questions 1-4), W4 on FO-15a/b/s, W5 on CS-106c. j_107 W2 and W3 pass for all five streams (gates only, no grid, so the new rule leaves them alone); W5 waits on FO-15a/b and AS-2c/cs.
* `node product/tools/graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 = base.
* Duplicate check: Lead 17 ran it (plan-even-108 lane 2); I also searched BACKLOG*.md, qa/BUGS.md and main's code for `belowPassMark`, `express-entry-` grid files and `check_as1c`: none.
* Review: round 1 (screen-reviewer, fresh context, 82e9e27d1): Changes, 1 Important (the case check showed "Fails: ." for a Not eligible from a grid alone). Fixed in 6c0539312390b6623ec37023a7b67b6baa9339ba: `web/src/runtime/eligibility-fails.ts` names each grid below its pass mark with its words, plus a "How this result is worked out" line; fail test R7. Round 2 (diff 82e9e27d1..6c0539312390b6623ec37023a7b67b6baa9339ba): **Approve**, 0 Important, Nit 3 kept for the follow-up. `screens/AS-1c/review.md`.
* Web type check `tsc --noEmit -p web` exit 0; check_as1c 14/14.
* Docs read: none (no new library API).
* Mutation: R1 fail (exactly 67 is Likely) and R2 fail (the same answers with the fact given are Not) catch an off-by-one and a rule that ignores completeness. R3 fail catches a rule applied to ranking grids.
* Explainer: none (no screen change; the result's words already give the gap).

**Questions for the tech lead** (`screens/AS-1c/questions.md`, each with a recommendation):
1. Extend the grid language in one engine part (AS-1x, about 300 lines: worked-out inputs "with spouse" and "lowest CLB of four", additive items with a cap, cap groups) before AS-1c's data? Recommended: yes, so AS-1c stays one data PR.
2. Word-for-word quotes: canada.ca refuses the cloud container, and the fetch tool condenses row wording. Recommended: one browser read on the Mac (evidence lane or Lead) fills `sources-2026-12-04.md` word for word.
3. FSW education points are not on the FSW page (it links to the ECA page). Recommended: read that page in the same browser read.
4. (open from #4747) The door (`eligibility.door.ts`) still answers `scores: []`. Recommended: in AS-1x or a one-file part; it also carries the below-67 rule to the port.

R1.106 stays open: this PR completes no R1 item (AS-1c's row stays in Now), so it carries no "Completes:" line.

Hand-over: AS-1c part 1 on claude/peaceful-babbage-edawic (stacked on #4747), code head 6c0539312390b6623ec37023a7b67b6baa9339ba. State: Lead 17's below-pass-mark rule built and tested (14/14), AS-1s 34/34, j_106 4/10 and j_107 22/23 equal to the baseline, review round 2 Approve. The cited grids wait on questions.md Q1-Q4. Next step: the PR opener bot opens the draft, Lead 17 posts the lines in claude-peaceful-babbage-edawic.pr-comments.md and answers Q1-Q4; then this lane (or AS-1x first) builds the grids.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRTx35ZSvX5nFEAR11
