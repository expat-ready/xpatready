Title: migration: runtime: R1.3 QA-925 CS-W4 part party — party walled like the other case tables

**What and why.** Item R1.3 (Walls between firms), bug **QA-925** (Major; qa R1.3 on #6042). `party` was the last case-side table with a firm column and no forced wall. As the app role with firm B set, firm A's party read 1 row and a delete of it deleted 1 row (rolled back in qa's probe); the foreign keys stopped that delete only at a `case_stage` reference. This PR walls `party` the way CS-W4 parts 2, 3a, 3b and 3c walled the other case tables. It follows CS-W3-r1 (the previous PR, PREV_PR), which gives every person a case links to the one firm of their cases, so that nobody vanishes behind the wall.

**The plan, as built.**
* **Migration** `20261208220000_shared__csw4_party_wall`, stamped after CS-W3-r1's `20261208210000`. Policies and gates only: no table, column, key, index, default or function change, no new role.
  * **The guard first** (`$nofirmlinks$`), as parts 2 to 3c have one. It refuses the migration while CS-W3-r1's census lists any case linked to a person with no firm, naming the count and outcomes and pointing to `case_party_firm_census(true)`. Nothing is deleted and no firm is guessed.
  * A party with no firm that no case links to is not refused (CS-W2 cases 3b left those). Behind the wall it is no firm's, which it already was. A NOTICE counts them. This is my recommendation on the CS-W3-r1 PR, question 2; the Lead decides.
  * **Then the wall:** `ENABLE` and `FORCE ROW LEVEL SECURITY`, the `pf12_firm` policy (`firm_id = platform_session_firm()`) and the `0_pf12_firm_first` gate, exactly parts 2 to 3c's loop.
  * party's one trigger function (`case_cases_firm_fixed`) already pins its search_path. The functions on other tables that read party (`case_answers_firm_fill`, `case_cases_party_firm_fill`) run as the caller and refuse a party that reads as none. So behind the wall another firm's party is refused, never passed, and none moves to the wall reader.
  * `rollback.sql` is beside it.
* **`tests/check_csw4_walls.ts`:**
  * WALLS gains the migration, and 54 tables are forced (was 53).
  * `NEXT` is empty, which is the Done-when.
  * A new line covers the part's guard. Pass: a clean copy, and a lone party with no firm, are let through. Fail: a person with no firm on firm A's case is refused, named by the census.
  * Both rounds of the generic wall probe (read, update, move, delete across firms, as `xr_app`) now include party.
* **`tests/check_pf12_walls.ts`:** party leaves `FIRM_ID_ELSEWHERE`. Only `case_client_counter` (firm_key only), the trail and the bus remain.

**Checks (local):**
* QA-925's check, `tests/qa/check_qa925_party_wall.ts` (qa's, on #6042, run from qa's branch against this branch's copy): 4/4 on a copy of this branch (2 passed, 2 failed on main)
* `check_csw4_walls`: 65/65. `check_pf12_walls`: PF12_RESULT.
* Case side under the new wall: SUITES_RESULT
* j_3 (the two-firm journey; 34/34 on main): 34/34 (local, isolated copy, PLATFORM_IDENTITY=local)
* `migration-slots.py check`: PASS. `graph.mjs --check`: exit 0. `count-any`: 413, equal to the base.

Mutation: MUTATION_PENDING

Duplicate check: searched BACKLOG*.md (CS-W4 rows; party named only in CS-W3-r1 and CS-W4's NEXT note), open PRs touching `prisma/migrations` or `check_csw4_walls.ts` (#6042 is qa's records PR adding the QA-925 check), main's code and qa/BUGS.md (QA-925 Open); none.

Docs read: none (no new library API: PostgreSQL row-level security exactly as parts 1 to 3c use it).

Explainer: the people records (party) are now behind the same database wall as every other case table: one firm can never read, change or delete another firm's people, even if the app forgets to ask by firm. Before the wall goes up, the migration checks that no case still points at a person with no firm, so no case is locked out.

Cost: US$0 (no live AI call; local PostgreSQL only).

Done when:
* `tests/qa/check_qa925_party_wall.ts` passes 4/4: as the app role with firm B set, firm A's party reads nothing and a delete of it deletes nothing, and firm B's own party reads.
* `tests/check_csw4_walls.ts` passes with `NEXT` empty and the party guard line (pass and fail).
* `tests/journeys/j_3.ts` stays 34/34.

Stop after 3 tries on the same test and ask the tech lead.

On the demo: nothing visible. A case's people read and work as before, now behind the wall.

Context share: about 45% of this session.

**Lead read the diff (P-601):** a migration. The Lead's `Lead read the diff: <head>` line is owed before ready.

**Questions for the tech lead:** the guard counts only case-linked people with no firm, not every party with no firm (see above). My recommendation is to keep it that way. Counting every row, as parts 2 to 3b do, would stop the deploy over parties that no case uses.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKouB1mEQL7FRrckM1Eu
