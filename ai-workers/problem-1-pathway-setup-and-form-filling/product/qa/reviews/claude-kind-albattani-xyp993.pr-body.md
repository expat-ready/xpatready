Title: runtime: R1.3 CS-W3 parts 2 + 3 — the case areas proven with the walls on; the form queue, Sample case and demo reset run per firm

**What and why.** R1.3 (walls between firms), row CS-W3, parts 2 and 3 in one PR (plan-even-108 lane 7; P-900, P-905, P-909). Contract v0.1 §8 steps 5, 5b and 6. Part 2 follows the tech lead's ruling on the spike's re-size ("DW5 cases + PROVEN list, no edit to the area files", `design/cs-w3-spike-2026-11-16.md` "What the spike decides"). Part 3 makes the code that runs outside a request use its case's firm.
* **Part 2 (tests only, no area file changed).** `tests/check_csw3_firm_scope.ts` gets a new section 5. **DW5** runs each area's reads with the walls on: cases, forms, review, evidence-links. Each answers for the firm's own case (200, or the handler's own 409), and each answers 404 for the other firm's case. The review plan and the undo are also covered. The census splits part 1's allow-list (67 files) into three lists:
  * **PROVEN** (33): request-only files, proven by a named journey. A file may stay on this list only if it has no start-up, timer or queue entry (`NO_ENTRY`, with its own fail case).
  * **SETS_FIRM** (3): files that set their own firm. Each must name `withFirm`.
  * **ALLOW** (31): the rest. **ALLOW goes from 67 to 31.**
* **Part 3 (code).**
  * `fill-case.ts`: each form-copy job runs in its own case's firm, read through `case_lookup.case_firm_of_case` (part 1's lookup). This covers the start-up recovery too. Before, a job ran in the scope of whichever request started the drain, or with no firm at start-up (spike cause 3). A copy whose case has no firm never starts and is marked failed with words (`NO_CASE_FIRM`). Test: **DW6**.
  * `sample-case.ts`: the Sample case opens as the case officer's firm, the Sample firm. This applies from the demo route and from the checkpoint load, which carry no firm.
  * `demo.ts`: the reset deletes the case side (cases, people, case counter, clients, client counter) once per Sample firm, in that firm's scope, with the firm named in every filter. Another firm's rows are never deleted. Before, under the walls, the reset deleted no case (spike cause 2). Test: **DW7**, with a fixture firm's case and person in the same workspace and a case in another workspace.
* `MODULE.cases.md` and `MODULE.demo.md`: one invariant line each. `MODULE.demo.rows/CS-W3-3.md` is new.

**Plan.** (1) DW5 per area plus the census split; (2) the queue, the Sample case and the reset per firm, with DW6 and DW7; (3) W1, the whole journey for both Sample firms side by side; (4) the suites of the touched files, then the reviewer and the breaker.

**Checks and results (head 971283c65, fresh isolated copy rt_csw3 :4496, started with `PLATFORM_IDENTITY=local`):**
* `tsx studio/tests/check_csw3_firm_scope.ts 4496 xr_studio_rt_csw3`: **72/72, exit 0.** This covers DW5 for all four areas, DW6 (now on the queue's own step, plus the side-by-side copies), DW7, W1 for both Sample firms, all 5 census checks and part 1's 48.
* W1 was fixed under Lead 18's extra round of 3 tries; all 3 were used:
  * try 1 (bed053bdc): the W1 fix, 70/70;
  * try 2: a name clash in my DW6 edit, so the file did not compile and no check ran;
  * try 3 (971283c65): 72/72.
* `tools/typecheck.mjs`: PASS (no new type errors, 15 known). `graph.mjs --check`: G1 0, G2 0. `count-any.mjs --against origin/main`: 413 (no rise).
* Suites of the touched files, `run-suites.sh --only` on f54d72c35, **exit 0**: check_bk12_sample_case 34/34, check_c10_1_configured 48/48, check_c72_imm5257_fill 57/57, check_csw1_firm_id 47/47, check_csw2_cases 21/21, check_d1_reset_to_six 25/25, check_pf12_walls 110/110. `--changed` selects ALL (demo.ts is shared); the PR's ci runs the rest.
* **Review round 1 on bed053bdc:**
  * **Reviewer: Changes**, 2 Important, both fixed in 971283c65:
    * I1: this body was stale. Rewritten here.
    * I2: DW6's fail case proved nothing. It now runs `CaseForms.runInCaseFirm` with stand-in lookups (firm found: the job runs in that firm, not in the firm that started the drain; no firm: the job never runs and is marked failed). This also fixes N3 (timing).
    * N2: PROVEN reasons for `core` and `clients` now name their job paths.
    * Still open: N1 (atomicity), which the breaker raised as Important, and P1 (`sweepOrphans`, pre-existing).
  * **Breaker: Changes**, 1 Important, **open**: the demo reset is no longer one transaction.
    * The trigger: another firm's case points at a demo combination.
    * What happens: the per-firm deletes commit, then the main transaction fails on the combination's foreign key (500). The Sample cases are gone while combinations and releases stay, and every later reset fails the same way.
    * This happens with the walls on and off; on main this reset succeeds, so it is a regression.
    * DW7 missed it because its fixture uses a combination that does not exist.
    * Everything else the breaker tried held: two firms' copies at once, a reset during jobs, restart recovery, the Sample case and Reset to six under the walls, forged identity.
  * Reports: `screens/CS-W3-p2p3/review.md`, `screens/CS-W3-p2p3/break-report.md`.

**Before and after:** nothing visible. On a walled copy the reset now empties the Sample cases instead of answering 500.

**On the demo:** nothing new to try at :4400 (the walls are not on in main until CS-W4). Reset, Load sample and Open Sample case behave as before.

**Cost:** US$0, live AI off. Context share: one session.

**Mutation:** the fail case of each rule was checked against the change it guards:
* DW7 fail: the old reset with no firm deletes 0 cases under the walls.
* DW6 fail: the queue's step with no firm never runs the job (without `runInCaseFirm` the stand-in's run would happen).
* census fail: a start-up entry added to a PROVEN file is caught, and so is a planted unscoped file.

**Explainer:** not needed (no new screen or term).

**Done when:**
* Part 2: `tsx studio/tests/check_csw3_firm_scope.ts` exits 0 with DW5 for each area, passing and failing as named: **met** (72/72).
* Part 3: DW6, DW7 and W1 pass: **met.** The allow-list is not empty: Lead 18 agreed on #4950 that the 31 files stay on ALLOW for CS-W4.
* For both parts: the touched-file suites pass (met), and full `ci` is green (runs when the PR is ready).
* **Not done:** the breaker's Important (reset atomicity) is open, so there is no Approve line.
* Stop after 3 tries: reached.

**Questions (recommendation first)**
1. **Question for the tech lead: how should the reset stay one transaction (breaker Important)?** Two ways:
   * **(A, recommended)** Refuse before deleting anything. One narrow `SECURITY DEFINER` lookup in `case_lookup`, owned by `xr_case_lookup` like part 1's, counts the cases in the workspace that belong to a firm other than the Sample firms. If there are any, the reset answers 409 in words and deletes nothing. Otherwise the per-firm deletes and the main transaction run as now.
     * Cost: one small migration (the migration baton), about 40 lines, and a DW7 fixture on a real combination.
     * Keeps "the reset runs as the Sample firm".
   * **(B)** Run the whole reset in one transaction on the declared bypass use `platform.demo.reset`, with the firm in every case filter, `touchFirm` for each Sample firm, and the refusal check inside it.
     * Cost: no migration, but the bypass role then does every delete of the reset (its grants to be checked) and writes per-firm bypass lines.
   * Either way it needs new test runs, so a new try allowance.
2. Already agreed on #4950 (Lead 18):
   * the 31 files on ALLOW stay there for CS-W4;
   * the two cross-firm deadline jobs get a declared bypass use, and the configuration counts get a count port, each its own row;
   * the tools' `new Db()` stays in PF-12's direct mode, named in CS-W4.
3. Left-out work for X-rows (from the reviewer and the breaker):
   * the start-up recovery once `form_instance` is walled (a declared bypass use in CS-W4);
   * people with no firm (from before CS-W2), which the reset leaves behind under the walls (CS-W4);
   * `sweepOrphans` deleting a gone workspace's rows with no firm filter (pre-existing).

**Hand-over:** state: parts 2 and 3 are built; check_csw3_firm_scope passes 72/72 at 971283c65. Review round 1: reviewer Changes (fixed) and breaker Changes (1 Important open: reset atomicity). The stop rule is reached, so the lane stopped. Next step: the tech lead picks question 1 (A or B) and allows a new round of tries. The lane then builds it with a DW7 fixture on a real combination, re-runs on a fresh copy, and runs review round 2 on the diff since bed053bdc. Head: the commit that adds this body (after 971283c656130e630ca3f0d55d690d1280259e73).

Duplicate check: searched BACKLOG*.md (CS-W3 and its parts), history/BACKLOG-done-*.md, main's code (`withFirm` in fill-case.ts, demo.ts, sample-case.ts: none), qa/BUGS.md and the census. Lead 17 did the duplicate check for this lane (plan-even-108 lane 7); open PRs were not listed (no gh api from this lane). No overlap with the CS-W2 lane: no schema, migration or CS-W2 file is touched.

Docs read: none (no new library API; PF-12's `withFirm` and part 1's `case_firm_of_case` are this repository's own).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQeqbPyPeyERbgpLgh
