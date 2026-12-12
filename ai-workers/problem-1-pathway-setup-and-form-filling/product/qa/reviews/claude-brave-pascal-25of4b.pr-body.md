**LAB-AUT-7 (LAB-CLEAN stage A), PR 1: the inventory (tooling; records only, no deletion).** Live AI off. Cost: US$0. Cloud runtime lane. Never touched :4400, deploy.yml or the merge-queue config.

Item: none (tooling). Row: LAB-AUT-7 (CR-768, "tools sweep: delete tools nothing calls"; the brief calls it LAB-CLEAN; post-110-plan §4, lab clean-up track, 50 open rows; checklist `design/lab-cleanup-checklist-2026-12-03.md`).

Duplicate check: searched origin/main 4ab32055b0 (`BACKLOG.md`, `design/`, the 3 Dec `second-change-inventory-2026-12-03.md` §5, the moscow and completion-register CSVs) and open PRs; no open PR deletes lab tools or workflows; #6077 merged, #6112 closed (on main through #6122); #5889 is the only open pipeline PR. LAB-AUT-7 (CR-768, "tools sweep") is the shaped row for this work, so it is this PR's row.

Done when: this PR is open with the reviewer's Approve, and `bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/check-docs.sh` exits 0.
Stop after 3 tries.

## Explainer
What changed: one new file, `product/design/lab-inventory-2026-12-11.md`, and the round-1 review record `product/qa/reviews/claude-brave-pascal-25of4b.review.md`. For every file under `product/tools/`, `.github/workflows/` and `.githooks/` (296 paths) it gives who calls it (`git grep` counts by class), last run or use (Actions API for workflows; git history for tools) and a verdict with its reason; then the same for the 50 open lab rows.
Why: the founder wants the lab cleaned of dead weight, each deletion proved first.
What could break: nothing (a records file). The deletions come in PR 2, after the tech lead approves.

## Result
* **Paths: 296 (266 under `tools/`, 27 workflows, 3 git hooks): keep 290, delete 6, merge-into 0.** `reviewer-gate.yml` is counted as keep because it runs, but it is marked for retirement (below). All 27 workflows ran in the last 4 days. 249 tool paths have a real caller, cited by file and line (2 of them only through a check's message telling the Lead to run them by hand). Ten self-tests of live tools are run by no workflow. They are kept, because wiring them into ci is a stage B gate question. `migration-additive.py` (P-823) is reached only by one of those tests: kept; answered by the tech lead (Question 6): recorded as unenforced until DD-6 wiring after 22 Dec.
* **The 6 deletions:**
  * `handover.sh`, `takeover.sh` and `lane-branches.sh` are the scripted Lead hand-over. Its fixed commit message has 0 hits on GitHub across 588 hand-overs, all done by hand.
  * `lane-watchdog.py` and `lane-watchdog-routine.md` are the lane watchdog. Its comment tag is on 0 PRs, and no such scheduled task is in this lane's list (worth confirming on the Mac before PR 2 merges). `routine-check.py` is LR-104's routine checker, which nothing ever ran and whose output no record holds.
  * None of the six is run by a workflow, git hook or `.claude/` file, and none is named in `RULES.md`'s register, so check-docs stays green.
  * Twelve live texts name them; the inventory lists each with its change and who makes it. PR 2 holds 15 paths: the 6 deletions and 9 text files. Two `.claude/` lines go in a separate gate PR the founder merges, and P-877 needs a decision row.
* **Rows: keep 43, merge-into 5, delete 2.**
  * Done on main: PIPE-247e (#6122, proved by the `lead-gap-test.yml` run of 9 Dec) and ENF-943 (73773fee3d).
  * Merge-into: A604 → PIPE-READER-ID; A606-1 → FOUNDER-DEPS; A606-2 → FOUNDER-VIEW; A607 and A610 → LAB-AUT-1. Each carries over the Done-when clause its target lacks.

## Review round 1 (Changes on f26f4a046eb0f515686a377628ad36e1da84c547), each finding answered in c224e4255d
* I1 (live text naming the six): fixed. The table "Live text that names the six" covers `CURRENT-LEAD.md:5`, `rules/goal-and-order.md:169,227`, `rules/tech-lead.md:93`, `DECISIONS.md:122` (P-877: needs a new decision row), `.claude/skills/next/SKILL.md:43` and `enforcer.sh:53` (these two go in a founder-merged gate PR). The wrong `check-handover.sh` sentence is gone.
* I2 (callers cited from comments, messages or fixtures): fixed. The column now cites each path's first real call line (an interpreter or path call, an import, a file read, or a skill line). All 17 examples now cite the reviewer's real caller, and the 24 `reviewer-test-runs/` files cite `reviewer-test-runs.md:24,43,87`.
* I3 (A164): fixed. The row is kept; the plan is still in `design/`.
* I4 (merge-into targets): fixed. The missing clauses are carried over and named. P-975 is kept (its rule PR is a second deliverable). LAB-AUT-7 is this PR's row.
* N5 (counts), N6 (PIPE-247e proof), N7 (line 205): fixed.
* P8 (gone tests named in rule cells): recorded under "Pre-existing" in the inventory; not changed here.

## Review round 2 (Block on bfcf38346a081c2ca2b52a45d5e3a1a3bb2286dd): I1 and I2 still part-open, answered in the next commit
* I1: six more live texts added (`library/agent-failure-modes.md:253`, `state/items.schema.json:5`, `items.py:13`, and comments in `current-lead.sh:17`, `copy-age.sh:5`, `merge-wake.py:205`), and the scope sentence widened to the whole tree.
* I2: `check-engine-hardcode.sh`, `check-lane-read.sh` and `check-migration-additive.sh` are now marked as unrun self-tests (10 in all). `migration-additive.py` says only its own test reaches it (decision owed, Question 6). `lead-pr.sh` now cites `.claude/skills/lead-watch/SKILL.md:37`, and `lead-sync.sh` cites `session-start.sh:21`. Counts updated: 249 + 1 + 10 + 6 = 266.
* A third round needs the tech lead's `Lead allows round 3:` line (REVIEW.md §6); this lane asks for it rather than starting one.

## Added at the tech lead's request (Lead 98 on this PR, 11 Dec 05:1x IST)
* **`reviewer-gate.yml`'s `judge` job:** 440 runs since 9 Dec 15:50 UTC, 0 success. It fails at the App-token step with "The permissions requested are not granted to this installation": the App was never given the "Checks: Read and write" setting that the workflow's header names as a founder step (A607). Verdict: retire it, in its own founder-merged gate PR; granting that setting is the alternative, for the desk and the founder to choose. LAB-AUT-1 then needs a new Done when.
* **The Enforcer's 2.9 GB clone:** it is already shallow (`--depth 500`) and needs a day of history. Verdict: add `--filter=blob:none` (a `.claude/` gate change, the founder merges), measured before and after on the Mac.
* Review round 3 ran on the diff since bfcf38346a (`Lead allows round 3:` on this PR). Verdict: Block on 6d264261e6. Round 2's I1 and I2 are fixed. One new Important: the reviewer-gate case left out the cause. It and the three Nits are answered in the next commit: the log line and the cause, the alternative named, the clone-proof steps, the 15-path cap cited from the brief, and the count line.

## Checks
* `bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/check-docs.sh`: exit 0 ("docs OK").
* Suites: none apply (one `.md` under `product/design/`; no code).

Mutation: none (records only, no code or test changed).

Docs read: none (no new library API).

On the demo: nothing changes.

Context share: about 60% of this lane's context.

## Fresh reviewer (whole head 80631fedc9): Approve, 0 Important, 3 Nits
* Nit 1 (answers not written in): fixed; P-611b, P-823, the ten self-tests and the stage B date now carry the 11 Dec answers.
* Nit 2 (`routine-check.py` described as the watchdog): fixed; it is LR-104's never-wired routine checker, and LR-104's routine half becomes prose with it.
* Nit 3 (PIPE-247e proof run): fixed; it now cites run 48192875328 on `lead/pipe-247e-apply`, 9 Dec 00:05 UTC.

## Questions for the tech lead
1. Approve the 6 deletions for PR 2? Recommendation: yes. PR 2 also makes the four `product/` text changes the inventory lists and touches no gate file; the two `.claude/` lines go in a separate gate PR the founder merges.
2. P-877 records the lane watchdog as a 30-minute cloud routine. The routine was never created. Will you add a decision row that supersedes that clause before PR 2 merges? Recommendation: yes.
3. Once handover.sh is gone, P-611b's "no hand-over with an un-acked item" half has no script. Recommendation: it becomes prose, since hand-overs have always been done by hand. **Answered (11 Dec): prose.** The same goes for LR-104's routine half with `routine-check.py`.
4. Will you close PIPE-247e and ENF-943 and fold the 5 merge-into rows, with their carried clauses, in the register? This lane does not edit BACKLOG or the register. Recommendation: yes, in your next records PR.
5. Who wires the ten self-tests that no workflow runs into ci? `check-lead-blockers.sh` is ENF-943's test. Recommendation: a stage B row for the founder. **Answered (11 Dec): a stage B row, held until after 22 Dec.**
6. P-823's additive-migration scan (`migration-additive.py`) runs nowhere since `queue-gate.sh` left with the 3 Dec switch. Should it get a wired check, or be recorded as unenforced? Recommendation: wire it into the stage B ci work with DD-6. **Answered (11 Dec): recorded as unenforced now; wired with DD-6 after 22 Dec; the tech lead reads every migration diff until then.**
7. May this lane start review round 3 on the new head, which answers round 2's two open Importants? Recommendation: yes, with the round reading only the diff since bfcf38346a.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqnnWDrpsVj3umNbUF
