# Break report, round 2: CS-W3-r1 census and repair of case-linked people with no firm (R1.3 Walls between firms)

Branch `claude/ecstatic-mendel-ezylj0`, head 3f473037ee, re-run of round 1 (`claude-ecstatic-mendel-ezylj0.break.md`) plus attacks on the new code. Isolated copy `br2` on :4437 (`xr_studio_br2`), AI_LIVE=off, no paid call.
Setup: three Sample cases (sample-firm = A, sample-solo = B, sample-demo = C). People were seeded by hand as the owner (`session_replication_role = replica`, `case_cases_firm_fixed` and `case_cases_party_firm_fill` set aside the way the 3b backfill left rows). The case party index was built with `case_party_index_refresh`. A throwaway role `br2_owner` (`login nosuperuser nobypassrls inherit`, member of `xr_studio`) stood in for the R4/RDS owner.
Every repair ran inside a transaction that was rolled back. Afterwards the scratch schema was dropped, the role was dropped (`drop owned by` and `drop role`; 0 rows left in `pg_roles`) and the copy was stopped.
File: `prototype/studio/prisma/migrations/20261208210000_shared__csw3r1_party_firm_repair/migration.sql` (below: `migration.sql:N`).

## Round-1 findings re-run

- **M1 (non-superuser owner fails on a person with a name answer): fixed.**
  - What I did: as `br2_owner`, ran `case_party_firm_census(true)` on 24 seeded parties, each with a `person.given_names` answer and a profile.
  - Result: it succeeded and gave the same outcome as the superuser run. `case_party_index_answer`, `case_party_index_answer_gone` and `case_party_index_profile` were back to `O`. `case_cases_firm_fixed` was `A` on all seven fill tables. FORCE was back on every walled table.
- **m1 (repair joins two firms through a relationship): fixed.**
  - Round-1 shape: C has no firm and is linked only by a firm-A `pack_work_pin`; D has firm B; a relationship C->D. The census now says `cases of 2 firms: left`. C keeps no firm.
  - Control: a pin-only party with no relationship is still repaired to A.
  - Across all relationship shapes below, the number of relationships whose two ends have different firms stayed 0.
- **m4 (a party of firm B with a no-firm person record on an A case aborts everything): fixed.**
  - Result: `cases of 2 firms: left`. The repair ran on for everyone else, with no FK error.
- **m2 (the census reads only 7 link tables): not documented in the file.**
  - The migration header says nothing about it. It appears only in the PR body (line 23) as "a question for the Lead". That matches "documented, not fixed" only if the PR body counts. Severity unchanged (Minor).
- **m3 (the census takes ACCESS EXCLUSIVE locks for a non-superuser): now documented** (migration.sql:34-36, "Locks (breaker m3)"). Behaviour unchanged, as stated.
- **n1/n2/n3: addressed.**
  - n1: the leftover `SET CONSTRAINTS` and `app.firm_id` are documented (migration.sql:32-33).
  - n2: the DO block calls `public.case_party_firm_census` (migration.sql:162).
  - n3: the header now says "seven tables".

## New findings

**m5 (Minor): an answer superseded by another person's answer aborts the whole repair, and the migration with it.**
- What I did: answer X of a repairable person (one firm A) has `superseded_by_id` pointing at answer Y of a person who is left (cases of A and B). Then I ran `census(true)` as `br2_owner`.
- Expected: X's person is either left or repaired, and the rest goes through.
- Actual: `client_canonical_answer_superseded_by_id_firm_id_fkey` fails at `SET CONSTRAINTS ALL IMMEDIATE` (migration.sql:138), with key (Y, A) not present. Everything rolls back, so nothing wrong is written. In the migration, the DO block (migration.sql:159-166) raises and the deploy stops.
- `case_party_firm_counts` (migration.sql:69-88) does not count the firms of the rows that supersede a person's answers.
- Realism: low. Every app path supersedes within one subject (`api/src/case-documents.ts:604, 655, 697`; `api/src/employer-link.ts:108` supersedes the current answer of the same fact). Only a hand edit makes this shape, the same class as round-1 m4.
- The same key exists on `client_fact_record` and `client_group_answer`. I did not test those separately.

**n4 (Nit): pending trigger events in the caller's transaction make the repair fail before it writes anything.**
- What I did: in one transaction, updated a name answer and then called `census(true)`.
- Result: `cannot ALTER TABLE "client_canonical_answer" because it has pending trigger events` (migration.sql:114). This was already true in round 1, and "run it alone" (migration.sql:33) covers it. The migration has nothing pending at that point.

**n5 (Nit): `case_cases_firm_fixed` does not go back to its earlier state the way the index triggers do.**
- What I did: disabled the guard on `party` before the call. After the call it was `A`.
- The index triggers go back to the state they had; this guard always goes back to `ENABLE ALWAYS` (migration.sql:139). That is consistent with the header ("puts each back ENABLE ALWAYS") and is the safe direction. Noted only because it is asymmetric.

## What held

- **`case_party_firm_counts` edge cases.** Same result as superuser and as `br2_owner`:
  - Direct chain: no-firm A-case person related to a no-firm B-case person. Both left.
  - Chain through a person on no case: an A-case person, a no-firm person on no case, then a B-case person. The ends are repaired to A and B; the middle keeps no firm; no relationship joins two firms.
  - Three-person chain: A-case, A-case, B-case. The first is repaired (its neighbour's own firm is A); the middle and the last are left; no join.
  - Related person on no case with no firm: ignored, and the A-case person is repaired.
  - Related person on no case whose person record (only) has firm C: not counted, because the party has no firm. The relationship stays empty, so nothing joins.
  - Cycle of three plus a firm-C neighbour: the case person is repaired; the people on no case keep no firm.
  - Party of firm B related to a no-firm person on B's case: the person is repaired to B and the relationship gets B.
  - Party of firm B related to a no-firm person on an A case: left.
  - A self-relationship is refused by `ck_party_relationship_not_self`, so it cannot be seeded.
- **Many parties.** 5,000 no-firm people on 100 cases of two firms, with 2,100 relationships, as `br2_owner`:
  - The census takes 52 ms for 5,016 links.
  - The repair takes 8.7 s. 2,002 relationships were filled; 0 join two firms; no profile or answer kept an empty firm under a repaired party; 107 links were left, exactly the cross-firm chain plus the seeded two-firm people.
- **Restoring trigger state.** I set the triggers beforehand to `D` (`case_party_index_answer`), `R` (`case_party_index_profile`) and `A` (`case_party_index_answer_gone`). Each came back exactly as it was. A dropped index trigger (state `-`) is skipped without error.
- **An error midway as the non-superuser owner.** I raised from a BEFORE UPDATE trigger on `party` partway through the loop, inside a savepoint. After `ROLLBACK TO`:
  - the index trigger states were as before (including one already `D`);
  - `case_cases_firm_fixed` was `A`;
  - FORCE was back on all 13 walled tables;
  - the caller's `app.firm_id` was unchanged;
  - no firm had been given.
- **Case party index after the repair.** I took the index before the repair (as `br2_owner`), after it, and after a fresh `case_party_index_refresh` of every participant. Before vs after: 0 differences. After vs fresh: 0 differences (17 rows each).
- **Same-subject supersession chain.** An answer and the answer that supersedes it, on one repaired person: the repair succeeds, because both get the firm in one statement.
- **Who can call it.** `xr_app`, `xr_staff_bypass`, `xr_data` and `xr_case_lookup` have no EXECUTE on `case_party_firm_counts` or the census. `xr_app` gets "permission denied for function case_party_firm_counts". The function is SECURITY INVOKER with search_path pinned and `pg_temp` last.
- **The DO block on the seeded data** (a census of 107 or 6 left) never raised, except in the m5 shape.

Verdict: Approve
