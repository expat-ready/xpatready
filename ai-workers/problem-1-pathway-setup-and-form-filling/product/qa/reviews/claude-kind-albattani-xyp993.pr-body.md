Title: runtime: R1.3 CS-W3 parts 2 + 3 — the case areas proven with the walls on; the form queue, Sample case and demo reset run per firm

**What and why.** R1.3 (walls between firms), row CS-W3, parts 2 and 3 in one PR (plan-even-108 lane 7; P-900, P-905, P-909). Contract v0.1 §8 steps 5, 5b and 6. Part 2 follows the tech lead's ruling on the spike's re-size ("DW5 cases + PROVEN list, no edit to the area files", `design/cs-w3-spike-2026-11-16.md` "What the spike decides"). Part 3 makes the code that runs outside a request use its case's firm.
* **Part 2 (tests only, no area file changed).** `tests/check_csw3_firm_scope.ts` gets a new section 5. **DW5** runs each area's reads with the walls on: cases, forms, review, evidence-links. Each answers for the firm's own case (200, or the handler's own 409), and each answers 404 for the other firm's case. The review plan and the undo are also covered. The census splits part 1's allow-list (67 files) into three lists:
  * **PROVEN** (33): request-only files, proven by a named journey. A file may stay on this list only if it has no start-up, timer or queue entry (`NO_ENTRY`, with its own fail case).
  * **SETS_FIRM** (3): files that set their own firm. Each must name `withFirm`.
  * **ALLOW** (33): the rest. **ALLOW goes from 69 to 33** (67 at part 1; main's CS-D1 part 3 and CS-X1 added two while this PR was open, resolved in the merge of origin/main).
* **Part 3 (code).**
  * `fill-case.ts`: each form-copy job runs in its own case's firm, read through `case_lookup.case_firm_of_case` (part 1's lookup). This covers the start-up recovery too. Before, a job ran in the scope of whichever request started the drain, or with no firm at start-up (spike cause 3). A copy whose case has no firm never starts and is marked failed with words (`NO_CASE_FIRM`). Test: **DW6**.
  * `sample-case.ts`: the Sample case opens as the case officer's firm, the Sample firm. This applies from the demo route and from the checkpoint load, which carry no firm.
  * `demo.ts`: the reset deletes the case side (cases, people, case counter, clients, client counter) once per Sample firm, in that firm's scope, with the firm named in every filter. Another firm's rows are never deleted. Before, under the walls, the reset deleted no case (spike cause 2). Test: **DW7**, with a fixture firm's case and person in the same workspace and a case in another workspace.
* **Round 2 (Lead 19's ruling (A) on the breaker's Important):** the reset refuses before deleting anything when another firm's case is in the demo workspace.
  * One migration, `20261205060000_cases__csw3_reset_other_firms` (+ `rollback.sql`): `case_lookup.case_other_firms_in_workspace(ws uuid, firms uuid[])` returns only a count. `SECURITY DEFINER`, owner `xr_case_lookup`, search_path pinned, `EXECUTE` to `xr_data` only, beside part 1's four lookups. One more column grant: `SELECT (workspace_id)` on `runtime_case`; part 1's `case_lookup_read` policy covers the read.
  * `demo.ts` `wipe()`: counts first, then 409 in plain words; the AI queue, the story, the case side and the workspace stay untouched. Reset, Reset to the six and the finished story all pass through it.
  * Not (B): a whole reset on the bypass role widens a permission path for a demo fix (Lead 19).
* `MODULE.cases.md` and `MODULE.demo.md`: one invariant line each. `MODULE.demo.rows/CS-W3-3.md` is new.

**Plan.** (1) DW5 per area plus the census split; (2) the queue, the Sample case and the reset per firm, with DW6 and DW7; (3) W1, the whole journey for both Sample firms side by side; (4) the suites of the touched files, then the reviewer and the breaker.

**Checks and results, round 2 (head 6b3d533b7f, merged with origin/main at 1faf7e989e; fresh isolated copy rt_csw3 :4496, `PLATFORM_IDENTITY=local`):**
* `tsx --tsconfig api/tsconfig.json studio/tests/check_csw3_firm_scope.ts 4496 xr_studio_rt_csw3`: **75/75, exit 0** (DW5 all four areas, DW6, DW7 with the 409 step, DW8 with six lookups, W1, the census at 69 files, part 1's 48).
  * Round 2 tries: try 1 (78aaf6bd60) 74/75: my new "count only" check read the Sample firm ids as `xr_app`, which the platform_firm wall hides (a test bug; the 409 and the clean reset already passed). Try 2 (6b3d533b7f, ids as literals): 75/75.
* `migration-slots.py check origin/main..HEAD`: PASS. `typecheck.mjs`: PASS (no new type errors, 15 known). `graph.mjs --check`: G1 0, G2 0. `count-any.mjs --against origin/main`: 413 (no rise).
* Suites of the touched files, `run-suites.sh --only` on 6b3d533b7f, **exit 0**: check_bk12_sample_case 34/34, check_c10_1_configured 48/48, check_c72_imm5257_fill 57/57, check_csw1_firm_id 47/47, check_csw2_cases 21/21, check_d1_reset_to_six 25/25, check_pf12_walls 110/110. `--changed` selects ALL (demo.ts is shared); the PR's ci runs the rest.
* **Review round 2 (diff since bed053bdc), both Approve, 0 Important:**
  * **Reviewer: Approve 6b3d533b7f.** It re-ran the suite on its own copy (75/75), then made the function return 0 (as if `wipe()` had no count): 72/75, DW7's 409 step got the old 500 (P2003), so the test fails without the fix. `rollback.sql` applied cleanly and the migration re-applied. Nits: N4 a null element in the firms array undercounts (`firm_id <> ALL` is null; the one caller drops empty ids); N5 this body was stale (rewritten here).
  * **Breaker: Approve.** F1 re-run with the walls on: 409 and identical counts (cases 3, people 5, clients 2, combinations 6, releases 7), then 201 with every Sample row gone once the foreign case was removed. Reset to the six: 409; finished story: `failed` with the same words, the one-at-a-time claim released. As `xr_app` only an integer comes back; SET ROLE, search_path and pg_temp tricks, `CREATE OR REPLACE` and `ALTER … SECURITY INVOKER` are refused; non-demo workspaces never reach it. Nits: R2-N1 the same null element; R2-N2 any xr_data member can count any workspace's cases (no row or id leaks); R2-N3 a 0.05–0.3 s race between the count and the deletes, reachable only by a write from outside the app (restore, psql).
  * Reports: `screens/CS-W3-p2p3/review.md`, `screens/CS-W3-p2p3/break-report.md` (round 1 kept).
* **Review round 1 on bed053bdc:** reviewer Changes (I1, I2 fixed in 971283c65); breaker Changes (F1, the reset atomicity, fixed in round 2 by Lead 19's (A)). Round 1 at 971283c65: check_csw3_firm_scope 72/72; touched-file suites exit 0 on f54d72c35.

**Before and after:** nothing visible on main. On a walled copy the reset empties the Sample cases instead of answering 500; with a case of another firm in the demo workspace it now answers 409 in words and deletes nothing (before: the Sample cases were deleted, then 500).

**On the demo:** nothing new to try at :4400 (the walls are not on in main until CS-W4). Reset, Load sample and Open Sample case behave as before.

**Cost:** US$0, live AI off. Context share: one session.

**Mutation:** the fail case of each rule was checked against the change it guards:
* DW7 fail: the old reset with no firm deletes 0 cases under the walls.
* DW7 fail (round 2): without the count in `wipe()` the same fixture reproduces the breaker's F1 (round 1: the Sample cases deleted, then 500 on the combination's foreign key), so "every case, person, release and combination is still there" cannot hold; the count check itself failed once in this round when it read the Sample firm ids as `xr_app` (walled: an empty array counts every case).
* DW6 fail: the queue's step with no firm never runs the job (without `runInCaseFirm` the stand-in's run would happen).
* census fail: a start-up entry added to a PROVEN file is caught, and so is a planted unscoped file.

**Explainer:** not needed (no new screen or term).

**Done when:**
* Part 2: `tsx studio/tests/check_csw3_firm_scope.ts` exits 0 with DW5 for each area, passing and failing as named: **met** (72/72).
* Part 3: DW6, DW7 and W1 pass: **met.** The allow-list is not empty: Lead 18 agreed on #4950 that the files left (33 after the merge of main) stay on ALLOW for CS-W4.
* Round 2 (Lead 19's (A)): DW7 with a fixture case on the real Visitor visa combination answers 409 and deletes nothing, then resets cleanly without it; DW8 expects the six lookups: **met** (75/75).
* For both parts: the touched-file suites pass (met), and full `ci` is green (runs when the PR is ready).
* Stop after 3 tries (a new allowance for round 2: 2 tries used on DW7, see Checks).

**Questions (recommendation first)**
1. Answered: Lead 19 chose **(A)** on #4950 ("the narrow cross-firm case check with 409 and one migration. Not (B): the bypass role widens a permission path for a demo fix"). Built in round 2.
2. Already agreed on #4950 (Lead 18):
   * the 31 files on ALLOW stay there for CS-W4;
   * the two cross-firm deadline jobs get a declared bypass use, and the configuration counts get a count port, each its own row;
   * the tools' `new Db()` stays in PF-12's direct mode, named in CS-W4.
3. Left-out work for X-rows (from the reviewer and the breaker):
   * the start-up recovery once `form_instance` is walled (a declared bypass use in CS-W4);
   * people with no firm (from before CS-W2), which the reset leaves behind under the walls (CS-W4);
   * `sweepOrphans` deleting a gone workspace's rows with no firm filter (pre-existing).
   * the null element in the firms array (`array_remove(coalesce($2, '{}'), NULL)` when the function is next touched), the count's reach to every xr_data member, and the count-to-delete race (outside writes only): reviewer N4, breaker R2-N1 to R2-N3;
   * any other failure of the reset's main transaction still leaves half a demo, and `demo.ts`'s doc comment for Reset to the six still says "one transaction": fix or correct it in CS-W4 (reviewer's question).

**Hand-over:** state: round 2 built Lead 19's (A); check_csw3_firm_scope 75/75 on a fresh copy at 6b3d533b7f; reviewer and breaker Approve (0 Important). The PR stays a draft: not ready, not labelled (the lane's brief). Next step: the tech lead marks it ready and labels it, or names the follow-up rows above. Head: the records commit after 6b3d533b7f2da49ba79a7798aa9ddd06b7de4ce8 (the Reviewer: Approve line names it).

Duplicate check: searched BACKLOG*.md (CS-W3 and its parts), history/BACKLOG-done-*.md, main's code (`withFirm` in fill-case.ts, demo.ts, sample-case.ts: none), qa/BUGS.md and the census. Lead 17 did the duplicate check for this lane (plan-even-108 lane 7); open PRs were not listed (no gh api from this lane). No overlap with the CS-W2 lane: no schema or CS-W2 file is touched. Round 2 adds one migration (area `cases`); `migration-slots.py check origin/main..HEAD` PASS, stamped after main's newest (20261204190000).

Docs read: none (no new library API: Prisma 7.10.1's `$queryRaw` with a JS array cast `::uuid[]` is this repository's own pattern, e.g. `platform/tasks/bulk.ts:56`; PF-12's `withFirm` and part 1's `case_lookup` functions are this repository's own).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQeqbPyPeyERbgpLgh
