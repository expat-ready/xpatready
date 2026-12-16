Title: migration: runtime: R1.3 QA-933 CS-W4 part party — party walled like the other case tables

**What and why.** Item R1.3 (Walls between firms), bug **QA-933** (Major; qa R1.3 on #6042; qa first numbered it QA-925, and main's BUGS.md and check now say QA-933). `party` was the last case-side table with a firm column and no forced wall. As the app role with firm B set, firm A's party read 1 row and a delete of it deleted 1 row (rolled back in qa's probe); the foreign keys stopped that delete only at a `case_stage` reference. This PR walls `party` the way CS-W4 parts 2, 3a, 3b and 3c walled the other case tables. It follows CS-W3-r1 (the previous PR, https://github.com/expat-ready/xpatready/pull/6062, merged), which gives every person a case links to the one firm of their cases, so that nobody vanishes behind the wall.

**The plan, as built.**
* **Migration** `20261209150000_shared__csw4_party_wall`, stamped after main's newest, CS-W3-r1's `20261209120000` (re-dated from `20261208220000` when main was merged in, after #6062 merged). Policies and gates only: no table, column, key, index, default or function change, no new role.
  * **The guard first** (`$nofirmlinks$`), as parts 2 to 3c have one. It refuses the migration while CS-W3-r1's census lists any "one firm" link: a person on a case whom the repair should have given that firm. It names the count and points to `case_party_firm_census(true)`. Nothing is deleted and no firm is guessed. It lets two kinds of person through, each with a NOTICE:
    1. **A party with no firm that no case links to** (CS-W2 cases 3b left those). Behind the wall it is no firm's, which it already was. Lead 75 ruled this on #6062 (ruling 2).
    2. **A person the census leaves on cases of two firms** ("cases of 2 firms: left"; CS-W3-r1 never guesses them, Lead 75's ruling 1). Their person records already have no firm and sit behind the person-records wall, so their cases already answer 409 (`runtime.ts` `whole()`). The wall on party does not change that. This exception was added after the first build: `check_csw2_cases` and `check_csw2_cases_3b` replay every later migration over 3b's seeded shared child, a person of this kind, and the stricter guard refused the deploy. **This goes beyond ruling 2: question 1 below.**
  * **Then the wall:** `ENABLE` and `FORCE ROW LEVEL SECURITY`, the `pf12_firm` policy (`firm_id = platform_session_firm()`) and the `0_pf12_firm_first` gate, exactly parts 2 to 3c's loop.
  * party's one trigger function (`case_cases_firm_fixed`) already pins its search_path. The functions on other tables that read party (`case_answers_firm_fill`, `case_cases_party_firm_fill`) run as the caller and refuse a party that reads as none. So behind the wall another firm's party is refused, never passed, and none moves to the wall reader.
  * `rollback.sql` is beside it.
* **`api/src/demo.ts` (review r1 Important 1, breaker r1 M1):** behind the wall the app role no longer sees a party with no firm. So the demo reset's `party.deleteMany({ firmId: null })` deleted none of them, and the workspace delete then failed (500) after the Sample cases were gone. Reset to the six failed the same way. Now the reset deletes those people:
  * in their own transaction, on its existing named bypass use `platform.demo.reset`;
  * with one firm-less trail line naming the step (`demo.reset.no-firm-people`);
  * in the demo workspace only, and only rows with no firm.

  The module card's invariant line and `MODULE.demo.rows/CS-W4-party.md` say so.
* **`tests/check_csw3_firm_scope.ts` DW7:** a person with no firm and a name answer in the demo workspace is deleted by the reset, with its trail line. The line is 165/165 with the fix. Without it, the reset answers 500 and the line fails.
* **`tests/check_csw2_cases_3b.ts` DW3.3:** the app role's update of a party now runs in its firm, as party_profile's already did, and is refused. A party with no firm reads as none, so nothing changes, and the test checks that.
* **`tests/check_csw4_walls.ts`:**
  * WALLS gains the migration, and 54 tables are forced (was 53).
  * `NEXT` is empty, which is the Done-when.
  * A new line covers the part's guard.
    * Pass: a clean copy, a lone party with no firm, and a person the census reads as "cases of 2 firms: left" are let through.
    * Fail: a person with no firm on firm A's case alone is refused, named by the census.
  * Both rounds of the generic wall probe (read, update, move, delete across firms, as `xr_app`) now include party.
* **`tests/lib/walls-classes.ts`** (IR-8 moved the list there from `tests/check_pf12_walls.ts`): party leaves `FIRM_ID_ELSEWHERE`. Only `case_client_counter` (firm_key only), the trail and the bus remain. `tests/check_pf12_walls.ts`'s PF-12b5 list probe now forces `case_client_counter`, still on the list, in place of party.

**Checks (local):**
* After main was merged in (b2395b67a9, e397945543), `run-suites.sh --only`, exit 0: `check_pf12_walls` 111/0, `check_csw4_walls` 65/0, `check_csw3_firm_scope` 165/165, `check_ir8_trust` 41/0, `check_csw2_evidence` 33/33, `check_csw2_cases` 21/21, `check_csw2_cases_3b` 27/27, `check_csw3r1_party_repair` 18/18. QA-933's check on a copy of e397945543: **4/4**. `migration-slots.py check origin/main..HEAD`: PASS (20261209150000 after main's newest 20261209120000).

Before the merge:
* QA-933's check, `tests/qa/check_qa933_party_wall.ts` (qa's, on #6042 as QA-925; on main since, as QA-933; first run from qa's branch): **4/4**. On main it is 2 passed and 2 failed.
* `run-suites.sh --only`, 17 suites on 7bb8036422, exit 0:
  * walls and schema: `check_csw4_walls` 65/0, `check_pf12_walls` 111/0, `check_pf8b_f7_data_walls` 17/17, `check_pf8b_f5_pg18_grants` 14/14, `check_prisma_schema` 8/0;
  * repair and backfills: `check_csw3r1_party_repair` 18/18, `check_csw2_cases` 21/21, `check_csw2_cases_3b` 27/27, `check_csw2_answers` 27/27, `check_csw2_links` 24/24, `check_csw3_firm_scope` 164/164;
  * case people and search: `check_css1_index` 55/0, `check_css1_search` 62/0, `check_b155_siblings` 33/33, `check_b157_relative_subject_unique` 11/11, `check_bk15_study_family_api` 15/0, `check_csk1_client` 65/65.
* After the demo fix, `run-suites.sh --only` on the suites it touches, exit 0:
  * `check_csw3_firm_scope` 165/165, `check_csw4_walls` 65/0;
  * the demo card's suites: `check_b104_checkpoint` and `check_b104_stage_one` all passed, `check_bk12_sample_case` 34/34, `check_csw1_firm_id` 47/47, `check_forms_demo` 23/23, `check_c102_story_validated_match` 15/0.
* j_3 (the two-firm journey) 34/34 on 86f562de16. `graph.mjs --check` exit 0. `count-any`: 413, equal to the base.
* `migration-slots.py check`: PASS. `graph.mjs --check`: exit 0. `count-any`: 413, equal to the base.

Mutation:
* With the migration's `ENABLE ROW LEVEL SECURITY` removed, QA-933's check fails 2 of 4 (firm A's party reads 1 row and deletes 1 row). Restored: 4/4.
* With FORCE alone removed, the check still passes. That is expected: `xr_app` does not own the table, and FORCE matters only for the owner.
* With the old `demo.ts`, `check_csw3_firm_scope` fails both DW7 lines (the reset answers 500).

Duplicate check: searched BACKLOG*.md (CS-W4 rows; party named only in CS-W3-r1 and CS-W4's NEXT note), open PRs touching `prisma/migrations` or `check_csw4_walls.ts` (#6042 is qa's records PR adding the QA-933 check), main's code and qa/BUGS.md (QA-933 Open); none.

Docs read: none (no new library API: PostgreSQL row-level security exactly as parts 1 to 3c use it).

Explainer: the people records (party) are now behind the same database wall as every other case table, so one firm can never read, change or delete another firm's people, even if the app forgets to ask by firm. Before the wall goes up, the migration checks that no case still points at a person who could have been given their firm. The few people found on two firms' cases stay as they are, already locked, until a person decides. The demo reset still clears every Sample person.

Cost: US$0 (no live AI call; local PostgreSQL only).

Done when:
* `tests/qa/check_qa933_party_wall.ts` passes 4/4: as the app role with firm B set, firm A's party reads nothing and a delete of it deletes nothing, and firm B's own party reads.
* `tests/check_csw4_walls.ts` passes with `NEXT` empty and the party guard line (pass and fail).
* `tests/journeys/j_3.ts` stays 34/34.
* `tests/check_csw3_firm_scope.ts` DW7 passes with a person with no firm in the demo workspace: the reset answers 2xx, the person is gone, and one trail line names the step. It fails, answering 500, without the demo fix.

Stop after 3 tries on the same test and ask the tech lead.

On the demo: nothing visible. A case's people read and work as before, now behind the wall.

Context share: about 45% of this session.

**Review rounds:**
* Round 1 on 7bb8036422 ended in Changes: reviewer Important 1 and breaker M1 (the demo reset), Important 2 (this body), and two Nits. Reports: `qa/reviews/claude-ecstatic-mendel-ezylj0-party.{review,break}.md`.
* Round 2 on 24bc371812: the reviewer Approves with 0 findings, and the breaker Approves with no Major. Reports: `.review-r2.md` and `.break-r2.md`.
* Round 3, diff-only, a4a2018b08..e397945543 (the merge of main with the re-date, and the PF-12b5 probe): Approve, one Nit (the bug is QA-933 on main), fixed in a1467e7d88; round 3b on that fix and on this body's rename: Approve. Report: `.pr-comments.md`.
* The breaker's two Minors are left as they are, each with a reason:
  * m1: the step's delete can cascade into another workspace's rows when a party with no firm in the demo workspace has a person record in another workspace. Only a hand-planted row makes that shape: the app writes a party and its person records in one workspace.
  * m2: if the step fails, the cases are already gone. The step cannot run before `wipeCaseSide`, because a person left on two firms' cases is still referenced by the Sample cases' participants until those are deleted. That was the old line's order too, and no app-written data makes the step fail.

**Lead read the diff (P-601):** a migration. The Lead's `Lead read the diff: <head>` line is owed before ready.

**Questions for the tech lead:**
1. **The guard also lets through people the census leaves on cases of two firms.** Your ruling 2 on #6062 covered only parties on no case. My recommendation is to let them through too, as built. Their cases already answer 409 behind the person-records wall, so the wall changes nothing for them, and the NOTICE names them. Refusing them would stop every deploy until a person decides each one; on main's CI data that is 3b's seeded shared child.
2. **The demo reset now deletes people with no firm on its named bypass step** (`platform.demo.reset`, firm-less trail line). This is the one new cross-firm write; the alternative is a narrow definer function. My recommendation: keep the bypass step. It is demo-only, already named and audited, and adds no new database grant.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoh6A2d8EVfFigWJhK
