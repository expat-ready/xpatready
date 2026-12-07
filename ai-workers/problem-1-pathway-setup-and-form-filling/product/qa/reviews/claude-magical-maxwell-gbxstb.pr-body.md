Title: qa: capability R1.3 — Partial, clause 2 confirmed, clause 1 not (QA-897); QA-896 and QA-898 closed; new j_3

**What and why.** Lead 52's brief Q-3 (7 Dec 18:2x IST). [#5534](https://github.com/expat-ready/xpatready/pull/5534) (CS-W4 part 2: 21 more case tables walled) merged at 17:41 IST, so qa walked R1.3 (Walls between firms) on main's head `38064eb3a2` in isolated copies, read the GitHub runs on #5534's merge, and scored the row. Records and qa's own check only; no app code. Live AI off, US$0, no priced button.

**Verdict.** **R1.3 stays Partial, 1 of 2 clauses.**
* **Clause 2 is confirmed** ("the cross-firm test is a merge-queue gate"). `check_csw4_walls` now tests the real migration's walls on 44 case tables, not a fixture. With `check_pf12_walls` it runs in every code batch. Both were green in batch [47810519406](https://github.com/expat-ready/xpatready/actions/runs/47810519406), the batch that merged #5534: 43/43 and 111/111. QA-898 closes.
* **Clause 1 is not confirmed.** PF/FO holds, by screen, URL, API and database. On the case side 10 tables still have no forced wall. As the app role with firm B set, firm A's `runtime_case` row reads 1. QA-897 stays open, narrowed. Parts missing: CS-W4 part 3 ([#5606](https://github.com/expat-ready/xpatready/pull/5606), [#5721](https://github.com/expat-ready/xpatready/pull/5721)).
* **QA-896 closes** (after [#5518](https://github.com/expat-ready/xpatready/pull/5518)). Firm B, signed in, types firm A's `/cases/<id>` and sees nothing of the case. B's session sent as the browser sends it gets 404. The bare-`x-actor` read on a **local** copy is Known gap Q2 and moved to QA-622 (#5518 question 1; Lead 43's condition, met in 5574043da9, and Lead 44's read: off local it is fail-closed).

**Runs read.** walks [47817507200](https://github.com/expat-ready/xpatready/actions/runs/47817507200) on fb6e4d01 (#5534's merge) walked nothing: "no j_3.ts on main". item-proof [47817507478](https://github.com/expat-ready/xpatready/actions/runs/47817507478): prove skipped. Batch [47810519406](https://github.com/expat-ready/xpatready/actions/runs/47810519406): ci green; `check_csw3_firm_scope` 162/162 and `check_qa896_staff_session_door` 31/31 as well.

**Local checks on main's app tree (fresh copies): the walk on 38064eb3, the suites on 209d13f294 (38064eb3 plus qa records and qa's check only).**
* Two-firm walk `studio/tests/qa/check_qa_r13_two_firm_walk.ts`: 32 passed and 1 failed, twice (1440 and 400 px). The 1 FAIL is W4, clause 1, QA-897.
* `run-suites.sh --only`, two rounds: csw4_walls 43/43 · pf12_walls 111/111 · csw3_firm_scope 162/162 · qa896_staff_session_door 31/31.
* `clauses.py check`: 0 problems.

**qa check fixes** (`studio/tests/qa/check_qa_r13_two_firm_walk.ts`):
* The not-found test read only 300 characters, and the new Sample ribbon pushed "Lead not found" past them at 1440 px. It now reads the whole page.
* W2 API now sends B's session as `x-staff-session`, as the browser does since #5518. The local bare-`x-actor` line is INFO (Q2 → QA-622).

**Files.** `qa/CAPABILITIES.md` R1.3 row · `qa/clauses.tsv` (R1.3 c2 confirmed, c1 not) · `qa/BUGS.md` (QA-896, QA-898 out; QA-897 narrowed) · `history/qa-bugs-closed-2026-12-07-r13.md` · `qa/reports/2026-12-07-capability-R1.3.md` plus its folder (walk logs, rls-probe, suites; screenshots are local only, git-ignored) · the qa check above.

**New journey `studio/tests/journeys/j_3.ts`** (tests only; Lead 53 via desk 3, 18:5x IST: "yes, add tests/journeys/j_3.ts, tests only, in your qa PR"). It is qa's two-firm walk as a recorded journey: W1 screens, W2 by URL and under the screen, W3 API, W4 data (clause 1), ending at R1.4's first step (W5: with no firm set, the walk's two leads read nothing). Locally through `walk.mjs` on this branch: 33 PASS, 1 FAIL (W4 `runtime_case`, QA-897), as expected on main until CS-W4 part 3. The desk dispatches walks.yml "j_3" on this branch, and R1.3 is scored on that run's id.

**Questions for the tech lead** (in the report; question 1 answered by Lead 53: add j_3): (1) R1.3 has no `j_3.ts`, so no GitHub walk can carry its Works run id (P-339). Recommendation: a small row adds `tests/journeys/j_3.ts` from the two-firm walk before CS-W4 part 3 merges. (2) Clause 2 is confirmed while the gate's allow file still exempts 11 case entries, each with a reason: 5 still read by an ALLOW file, 5 on csw4's NEXT list, 1 counter. Recommendation: accept; the gap is clause 1's and closes with CS-W4 part 3.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKoud6QYSqvZpWh8X6wo
