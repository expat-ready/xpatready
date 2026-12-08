Title: migration: runtime: R1.3 QA-925 CS-W3-r1 — census and repair of case-linked people with no firm

**What and why.** Item R1.3 (Walls between firms), bug **QA-925** (Major; qa R1.3 on #6042: `party` has a firm column and no forced wall, so firm B reads and deletes firm A's party). Party can be walled only once no case links to a person with no firm: behind the walls such a person reads as nobody, so every route that reaches the case answers 409 (CS-W4 part 1's W3), and a walled party with no firm would vanish for every firm. This PR is BACKLOG row **CS-W3-r1** (Lead 35 on #5286): "find every party or answer_subject with no firm that a case links to and repair it, so no case is refused (409) on every route under the walls". The wall on party itself is the next PR (CS-W4-party), in order, as the founder desk asked for Lead 72.

**The plan, as built.**
* **Migration** `20261208210000_shared__csw3r1_party_firm_repair` (after main's newest, `20261207223000_shared__csw4_case_walls_4`; `migration-slots.py check` and `--batch`: PASS). Functions only: no table, column, key, index, policy or trigger change.
  * `case_party_firm_links()`: one row per link from a case-side row that names a firm to a person (party or answer_subject) with no firm. The links: `case_participant`, `case_stage` (its application subject), `filing`, `checklist_line`, `case_document`, `person_link` by their person, and `pack_work_pin` by its party.
  * `case_party_firm_census(repair boolean DEFAULT false)`: the census, each link with its outcome. "one firm" means the repair gives the person that firm. "cases of N firms: left" means the person is never guessed, as CS-W2 cases 3b ruled.
  * `case_party_firm_counts()` (review round 1 Important 1, breaker m1 and m4): per linked party, the firms its person is of. That is the linking rows' firms, the party's own firm, its person records' firms, and each related party's firm (its own firm, else the one firm its links name). So a party of firm B with a no-firm person record on a firm A case is two firms, left. And a repair never makes a relationship join two firms.
  * With `repair = true`, each party whose count is exactly one firm gets that firm, together with its profile, its people (`answer_subject`), their client answers (`client_canonical_answer`, `client_fact_record`, `client_group_answer`) and each relationship whose two ends are then of that firm. It then returns the census again: what is left.
  * Owner only: EXECUTE is revoked from PUBLIC, so the app role cannot call it. SECURITY INVOKER, search_path pinned with pg_temp last.
  * For an owner that is not superuser and has no BYPASSRLS (an RDS owner), FORCE is lifted on the walled tables it reads and put back before it returns. That is PF-8b F7's one shape, as the CS-W2 evidence migration did.
  * The repair sets `case_cases_firm_fixed` aside on the seven tables it fills and puts each back `ENABLE ALWAYS`, as 3b's note asked of "CS-W4's sweep" (review n3). It fills with `app.firm_id` set to the firm it writes, which is `platform_firm_first`'s rule for such a role.
  * The repair also sets aside the case party index's triggers (`case_party_index_answer`, `_answer_gone` and `_profile`) during the fill, and puts each back to the state it had (breaker round 1 M1). Their refresh calls `case_party_index_firm_of`, which `xr_studio` may not execute, so an owner that is not superuser failed on the first person with a name answer. The index's firm is the case's, so a firm fill changes nothing indexed.
  * Everything is in the caller's transaction, so an error rolls the whole repair back, the guards and FORCE included. Nothing is deleted.
  * The migration runs the repair once, so CI, the demo and staging are repaired when it deploys. It raises a NOTICE naming any person left on two firms' cases; it does not stop on them.
  * The command by hand, on the owner's connection, before the first customer: `SELECT * FROM case_party_firm_census();` (changes nothing), then `SELECT * FROM case_party_firm_census(true);` (repairs; 0 rows when done). `rollback.sql` is beside it.
* **Test** `tests/check_csw3r1_party_repair.ts`, on an isolated copy:
  * Setup: three cases are opened through the API. As the owner, with the guards set aside by name (as `check_csw2_cases_3b` W3 does), a family's principal and spouse are emptied of their firm. A second principal is emptied too and also linked to the solo practice's case.
  * R1 to R5 check the census, the repair, the guards, a role that is not superuser, and a party that already has a firm (lines below).
* **Module card row** `MODULE.cases.rows/CS-W3-r1.md` (Tests and Entry points lines, P-712).

**Checks (local, on this branch's head):**
* `check_csw3r1_party_repair` **18/18** on a fresh isolated copy built from every migration (3f473037ee). The lines:
  * R1 pass: the census lists both seeded principals.
  * R1 fail: it misses no seeded no-firm principal and lists nobody who has a firm; it changes nothing.
  * R2 fail: before the repair the case answers 409 in words.
  * R2 pass: the repair gives the principal and spouse the case's firm on all six kinds of row.
  * R2 fail: the two-firm person is left with no firm and is all that remains.
  * R2 pass: the case then reads (200) and takes a new person (201).
  * R3 pass: the fixed-firm guard is back ENABLE ALWAYS on seven tables. R3 fail: outside the repair, a firm given by hand is still refused.
  * R4 pass: an owner by membership, not superuser and with no BYPASSRLS, still sees the hidden two-firm person through the census, repairs, and FORCE is back.
  * R4 fail: that role reading `answer_subject` directly sees nothing, and `xr_app` cannot call the census, the repair or the links.
* `run-suites.sh --changed origin/main..HEAD` selects every suite (a migration is shared). As the skill says, I ran the touched and risk suites with `--only` on 3f473037ee, each on its own fresh copy, exit 0:
  * `check_csw3r1_party_repair` 18/18, `check_csw4_walls` 64/0, `check_pf12_walls` 111/0, `check_pf8b_f7_data_walls` 17/17, `check_prisma_schema` 8/0.
  * `check_csw2_cases_3b` 27/27, `check_csw2_answers` 27/27, `check_csw3_firm_scope` 164/164, `check_pf8b_f5_pg18_grants` 14/14.
  * The PR's full check runs the rest.
* `migration-slots.py check` and `check --batch`: PASS. `check-migration-additive.sh`: 59/0. `graph.mjs --check`: exit 0. `count-any`: 413, equal to the base.
* QA-925's own check (`tests/qa/check_qa925_party_wall.ts`, on #6042) is 2 passed and 2 failed on main and stays so after this PR. It turns 4/4 with the next PR (CS-W4-party).

Mutation:
* On 48ae7743f0, with the repair's "exactly one firm" rule removed (`HAVING count(DISTINCT l.firm_id) = 1` dropped, so a person on two firms' cases gets the first firm), `check_csw3r1_party_repair` fails R2 fail, R3 fail and R4 pass (12 passed, 3 failed, exit 1).
* On 3f473037ee, with the party's own and person-record firms left out of `case_party_firm_counts`, R5 pass fails (17/18, exit 1).
* On 3f473037ee, with the case party index triggers not set aside, R4 stops on breaker M1's error, `permission denied for function case_party_index_firm_of` (exit 1).
* Restored: 18/18.

Duplicate check: searched BACKLOG*.md (CS-W3-r1 open; CS-W4-pl, CS-W4-kd, PF-12tf are other tables), open PRs touching `prisma/migrations` or naming party (#6042 is qa's records PR with the QA-925 check), main's code (`case_party_firm`, "no firm" in runtime.ts, demo.ts, case-export) and qa/BUGS.md (QA-925 Open); none.

Docs read: none (no new library API: PostgreSQL PL/pgSQL, row-level security and trigger enable/disable as already used by CS-W2 and CS-W4).

Explainer: some people in the case records were saved before every record carried its firm. Under the walls between firms such a person belongs to no firm, so their case is refused. This adds one owner-only database command that lists those people and gives each the firm of their cases. A person found on two firms' cases is only listed, for a person to decide, never guessed. The migration runs it once.

Cost: US$0 (no live AI call; local PostgreSQL only).

Done when:
* `tests/check_csw3r1_party_repair.ts` passes 18/18 (pass: the census lists 0 one-firm links after the repair command on a copy seeded with them, and the case reads again; fail: a census that misses a seeded no-firm principal fails R1).
* `check_csw4_walls`, `check_pf12_walls`, `check_pf8b_f7_data_walls` and `check_prisma_schema` (the risk suites for a migration) stay green.

Stop after 3 tries on the same test and ask the tech lead.

On the demo: nothing visible. After the deploy, a case whose people were saved with no firm opens again instead of "This case's people are not all recorded under the case's firm".

Context share: about 35% of this session.

**Review rounds:**
* Round 1 on b012786ae3 ended in Changes: one Important, breaker M1, and minors. Reports: `qa/reviews/claude-ecstatic-mendel-ezylj0.{review,break}.md`.
* Round 2 on 3f473037ee: the reviewer and the breaker both Approve, with 0 Important and no Major. Reports: `.review-r2.md` and `.break-r2.md`.
* Round 2 left Nits and minors, not changed, each with a reason:
  * Reviewer Nit 1: a relationship from a repaired party to a party with no firm on no case can stay with no firm. No app path makes it: relationships are made only with a participant on the same case, at `runtime.ts:563`.
  * Breaker m5: an answer superseded by another person's answer can stop the repair. Only a hand edit makes it: every app path supersedes the same person's answer.
  * Breaker n4: the repair fails on events already pending in the caller's transaction. The header says to run it alone.
  * Breaker n5: `case_cases_firm_fixed` always goes back to `ENABLE ALWAYS`, the safe direction, as the header says.
  * Breaker m2: the census reads seven link tables. This is question 3 below.

**Lead read the diff (P-601):** a migration. The Lead's `Lead read the diff: <head>` line is owed before ready.

**Questions for the tech lead** (3 is from both reviewers):
1. **A person on two firms' cases** is listed and left with no firm, not split into one copy per firm. My recommendation: keep it so. A split would copy answers across firms, which is a decision for a person. Release 1 is not live and staging holds Sample data (Lead 35), so none is expected. The census names any it finds.
2. **For the next PR (CS-W4-party):** its no-firm guard, as in parts 2, 3a and 3b, would refuse the migration over any party with no firm, including one on no case (3b left those too). My recommendation: the guard refuses only what this census lists. A party on no case, with no firm, then reads as nobody's behind the wall, which is right, since no firm owns it. I'll build it that way unless you say otherwise.
3. **Link tables the census leaves out:** `form_instance`, `filing_item`, `filing_applicant`, `answer_snapshot`, `read_value` and others name a subject and carry a firm. Today a person on them is also a participant on that case, because participants are never deleted, so the count is complete. My recommendation: a BACKLOG row for the day people can be removed from a case, rather than widening this PR.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoh6A2d8EVfFigWJhK
