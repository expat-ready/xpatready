# Break report: CS-W3-r1 census and repair of case-linked people with no firm (R1.3 Walls between firms)

Branch `claude/ecstatic-mendel-ezylj0`, head b012786ae3, against origin/main. Isolated copy `br1` on :4437 (`xr_studio_br1`), AI_LIVE=off, no paid call. Data was seeded by hand as the owner (`session_replication_role = replica`, guards set aside the way the CS-W2 3b backfill left rows). The copy was stopped and the throwaway role `br1_owner` dropped afterwards.
File: `prototype/studio/prisma/migrations/20261208210000_shared__csw3r1_party_firm_repair/migration.sql` (below: `migration.sql:N`).

## Findings

**M1 (Major): for an owner that is not superuser, the repair fails on any repaired person who has a name answer, and the migration fails with it.**
- What I did: I made a role like the test's R4 (`login nosuperuser nobypassrls inherit`, member of `xr_studio`). Then I seeded a no-firm person on one firm's case with a `client_canonical_answer` `person.given_names` (firm empty) and ran `select * from case_party_firm_census(true)` as that role.
- Expected: the person gets the case's firm, as R4 claims for "an RDS owner".
- Actual: `ERROR: permission denied for function case_party_index_firm_of`. The call chain is `case_party_index_refresh`, then `case_party_index_on_answer()`, then `SET CONSTRAINTS ALL IMMEDIATE` (migration.sql:90). Cause: changing `firm_id` on a name answer fires the deferred constraint trigger `case_party_index_answer`. That trigger runs as the caller, and EXECUTE on `case_party_index_firm_of` belongs only to `xr_wall_reader` and `xr_data`, never to `xr_studio`. A superuser passes only because it skips the ACL check.
- Control: I renamed the answer's key away from a name key and ran it again as the same role. The repair then succeeded (A and C got firm F). With the name answer, `xr_studio` as superuser also succeeds.
- Impact: in the production shape the comment designs for (migration.sql:16-21), the DO block (migration.sql:105-112) raises. The migration fails and the deploy stops. Name answers are ordinary data, so this fires on the first real person with a name. Everything rolls back, so the database itself stays safe.
- Why the test missed it: R4's emptied solo principal, opened through the API, carries no `person.*` name answer.

**m1 (Minor): the repair can join two firms through a relationship, and the census then reports done.**
- Setup: party C has no firm and is linked only by a firm-F `pack_work_pin`. Party D has firm G. A `party_relationship` C->D has no firm. This is what you get when the 3b backfill gave D its firm and left C empty.
- What happened: `census(true)` gave C firm F and returned 0 rows. The relationship now joins F to G with no firm. `case_cases_party_firm_fill` refuses exactly this state ("joins two parties of one firm only"), but the repair produces it by updating `party`.
- The census never reads relationships (migration.sql:33-49, 82-87), so nothing names this one. The same applies to a relationship between a repaired party and one that is still empty.
- Today no firm can see that row, so nothing leaks. It is still a silent break of a rule the database enforces everywhere else.

**m2 (Minor): the census reads only 7 tables, so other rows that carry a firm do not count.**
- Setup: subject a1 has no firm and is on F's `case_participant`, plus a G `form_instance` on G's case.
- What happened: the census said `one firm` and the repair gave a1's party F. The G form now points at a firm-F person, and the census lists nothing.
- Other tables that carry `subject_id`/`party_id` plus `firm_id` and are not read: `form_instance`, `answer_snapshot`, `answer_check`, `filing_applicant`, `filing_item`, `read_value`, `document_review`, `review_finding`, `case_party_index`, `msg_consent`, `auto_bulk_recipient`, and others.
- Realism is low: the app never deletes `case_participant` rows, so a form's subject is normally also a participant on that case. Still, the "never guessed" claim rests on that unstated assumption.

**m3 (Minor): the census, which "changes nothing", takes ACCESS EXCLUSIVE locks on 13 tables for a non-superuser owner.**
- What I did: as the R4-like role, I ran `begin; select count(*) from case_party_firm_census();` and held the transaction open.
- What happened: `xr_app` `select count(*) from case_participant` waited until a 2 s timeout. `pg_locks` showed AccessExclusiveLock on `case_participant`, `answer_subject`, `party_profile`, `filing`, and the other walled tables.
- Cause: the FORCE lift is DDL (migration.sql:64-68). An owner who runs the documented "by hand" command inside an open psql transaction freezes the app until commit. The command also cannot run in a read-only transaction or on a replica.

**m4 (Minor): one bad row aborts the whole repair, and the migration with it.**
- Setup: a subject with no firm under a party that already has firm G, on F's case. Only a hand edit can create this (the insert fill and the composite key prevent it).
- What happened: the census said `one firm` (the party's own firm is ignored at migration.sql:71-72). The repair then failed on `answer_subject_party_id_firm_id_fkey`, and every other person's repair was lost with it.
- It was refused and rolled back, so no wrong firm was written. But the outcome label is misleading, and the deploy fails instead of leaving that person named.

**Nits**
- n1: `SET CONSTRAINTS ALL IMMEDIATE` (migration.sql:90) and `set_config('app.firm_id', '', true)` (migration.sql:88) stay in force for the rest of the caller's transaction. The caller's own `app.firm_id` is blanked and its deferred checks become immediate.
- n2: the DO block calls `case_party_firm_census(true)` without a schema, so it resolves under the migration's search_path (`"$user"` comes first).
- n3: the header says the guard is set aside on "the six tables" (migration.sql:18). There are seven (`fills`), as the test's R3 says.

## What held
- **Who can call it.** `xr_app`, and `xr_app` after `SET ROLE xr_staff_bypass`, both get "permission denied for function" on the census, the repair and `case_party_firm_links`. `xr_app` cannot `SET ROLE xr_wall_reader`. `has_function_privilege` is false for `xr_staff_bypass`, `xr_data` and `xr_case_lookup`. Only `xr_studio` (and `xr_wall_reader` through its membership of it) has EXECUTE.
- **Reaching it through another definer.** One SECURITY DEFINER function that `xr_app` can call runs dynamic SQL (`plat_firm_rows_left`). It builds table names from the catalog, not from its input.
- **search_path / pg_temp.** All tables are written as `public.`. The unqualified `pg_roles`/`pg_class` and the built-in functions resolve to `pg_catalog`, which comes first in the path. No app role has CREATE on `public`. Every trigger function on the seven tables pins its search_path.
- **An error midway.** I forced a key error mid-repair as the non-superuser role, inside a savepoint. After `ROLLBACK TO`, FORCE was back on `answer_subject` and `party_profile`, `case_cases_firm_fixed` was `A` on `party` and `answer_subject`, and `app.firm_id` was empty.
- **Two firms are never guessed.** A person whose rows name two firms (including a `case_document` of another firm) gets "cases of N firms: left". The count is per party, across all of its subjects.
- **pack_work_pin-only party.** It is repaired (C got F, with its subject).
- **No wrong firm on answers.** The composite keys (party_id, firm_id) and (subject_id, firm_id) mean a subject or answer can never end up with a different firm from its parent: such an attempt is refused (m4), never written.
- **Two repairs at once.** Concurrent repairs queue behind each other (`DISABLE TRIGGER` takes SHARE ROW EXCLUSIVE in a fixed order). App writes to the seven tables wait for the repair.
- **Concurrent app writes.** A `case_participant` insert by a bypass role during the loop could still slip past the read of the links. That needs a staff path that can see a person with no firm, and I did not reproduce it.

Verdict: Changes
