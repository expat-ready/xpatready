# Break report: CS-W4 part party (R1.3 Walls between firms; QA-925)

Branch `claude/ecstatic-mendel-ezylj0-party` at 7bb8036422 (own files: `20261208220000_shared__csw4_party_wall`, tests). Isolated
copy `brp` on :4442 (`xr_studio_brp`), AI_LIVE=off, no paid call. Two firms on the demo seed: Sample firm (FA ffc548a1…) and
solo practice (FB ef98d369…); cases opened through POST /api/runtime/cases and /people (acceptance/lib/m3.ts openCase).
Copy stopped at the end; no role created by this pass; the suites' own databases were dropped by the suites.

## Findings

### M1 (Major): the demo reset breaks (500, half-wiped) or leaves people behind whenever a firm-less person exists
- Where: `api/src/demo.ts:582` `tx.party.deleteMany({ where: { workspaceId, firmId: null } })` runs as xr_app in the
  request's firm. Behind the new forced wall a party with no firm reads as none, so the line now deletes nothing. Before
  the wall it deleted those parties, and the cascades (`answer_subject`, `party_profile`, `client_canonical_answer` …,
  all ON DELETE CASCADE) took their rows away. The branch changed no code (only the migration and tests), so this line is dead.
- What happens, step by step on :4442:
  1. Seed, open a case at each firm. As the owner (replica role), add one person the census calls
     "cases of 2 firms: left": a party with no firm, two `answer_subject`s with no firm, a participant on each firm's case
     and one `client_canonical_answer` (person.date_of_birth). This is the shape the guard lets through with a NOTICE.
  2. `POST /api/demo/reset {"confirm":"RESET"}` as user-A → **500** (api.log: PrismaClientKnownRequestError P2003 at
     demo.ts:590, inside the wipe transaction). `wipeCaseSide` has already committed, so **both Sample firms' cases are
     gone, and the 6 combinations and the workspace stay**. A retry → 500, and `POST /api/demo/reset-to-six` → 500.
  3. A/B check: apply `rollback.sql` and run the same reset again → 201. Every firm-less party is gone, orphans included.
     Put the wall back and do step 1 again: the 500 comes back. Recovery took the owner's
     `DELETE FROM party WHERE firm_id IS NULL`, then the reset ran (201).
  4. The project's own suite gives the same shape. After `tests/check_csw2_cases_3b.ts 4442 xr_studio_brp` (27/27 pass),
     the census holds 4 "one firm" links and 1 firm-less party, and the next demo reset → 500 again.
  5. With no answers (party + profile + subjects only), the reset returns 201 but leaves the firm-less party, its
     profile (display name "Sample Shared Child") and both subjects behind, pointing at a deleted workspace.
     `sweepOrphans` (demo.ts:656) runs as xr_app and cannot see them, so they stay for good.
- Expected: the reset still removes firm-less people, as it did before the wall. Or the migration refuses, or the
  people are handled first.
- The guard's comment says this is safe: migration.sql:19-22 says that for a "left" person "the wall on party changes
  nothing for them", and that a loose party "is no firm's, which it already was". Neither holds for the one code path that
  deleted firm-less people on purpose.

### m1 (Minor): the reset's "People on cases" count reads one firm only
- `api/src/demo.ts:510` `t.party.count({ where: ws })` now counts only the caller's firm's people (before the wall: every
  person in the workspace), so `removed_rows` and `remaining_rows` in the reset log undercount. `Cases` and the other
  walled rows already count this way, so this matches the existing pattern and is not new behaviour; noted for completeness.

## Attempts that held (as xr_app, `app.firm_id` set per transaction; all rolled back)
- Read: firm B sees 2 parties, 0 of firm A's. No firm set → 0 rows. A bad firm setting → uuid error, no rows.
- Update, move or delete firm A's party as firm B: `UPDATE 0`, `DELETE 0`, `MERGE 0`, `SELECT … FOR UPDATE` → none.
- Moving own party to firm A, inserting for firm A, inserting with no firm (with or without a session firm) → 42501 from
  `platform_firm_first`. Insert with no `firm_id` given → takes the session firm.
- `INSERT … ON CONFLICT (id) DO UPDATE` onto firm A's id → refused (RLS USING). `DO NOTHING` → 0 rows. A plain insert of
  firm A's id → `party_pkey` duplicate. That error reveals only that a random uuid exists: accepted, as on the other walled tables.
- `TRUNCATE` → permission denied. `ALTER TABLE … DISABLE ROW LEVEL SECURITY` → must be owner.
- Child rows pointing at firm A's party from firm B: `answer_subject` → `case_answers_firm_fill … party row is not found`.
  `party_profile` → RLS refused (the fill sets firm NULL after the gate, and WITH CHECK catches it).
  `party_relationship` B→A → `case_cases_party_firm_fill: … two parties of one firm only`.
- FK checks and cascades: the single and composite FKs into party are validated. RI checks and ON DELETE CASCADE ran as
  the owner (the owner's delete of firm-less parties cascaded cleanly). Deleting one's own principal stops at the existing
  `case_stage_application_subject_id_fkey`, which is the same before and after the wall.
- `case_party_firm_census`, `_links` and `_counts` are not executable by xr_app (permission denied), so the census, which
  lifts FORCE on its tables, cannot be used to read across firms.
- API, both firms: open a case and add a person at each firm (201). Unicode name "Sample Kid Ü 李" → 201. Empty name → 400.
  600 characters → 400 "Keep it to 120 characters". user-S on firm A's case (GET, add person) → 404. user-O on firm B's
  case → 404. No actor → 401. The client user-P reads the client questionnaire of both its cases. user-Q → 404.
- Suites run on this copy or their own databases, all green: check_csw2_links 24/24, check_b157_relative_subject_unique 11/11,
  check_b155_siblings 33/33, check_a24_case_number_api 23/23, check_css1_search (case_party_index) 62/62,
  check_csx1_export 13/13, check_csw3r1_party_repair 18/18, check_open_cases_at_once 10/10, check_pf11x_case_firm_export
  18/18, check_pf11x_p2_export_schema 16/16, check_pf26_person_export 64/64, check_csw2_cases_3b 27/27.
  check_csk1_client failed only on the plan's corporate-case limit (409, too many cases on this copy), which has nothing to
  do with party.
- Code survey: only `api/src/runtime.ts` (396 case open, 561-562 add person: both in the case's firm) and `api/src/demo.ts`
  touch the party table. The trigger functions that read party run as the caller and refuse a party they cannot see. The only
  definer (`runtime_answer_party`) reads `answer_subject`. No case_lookup or bypass function reads party. A Prisma include of
  `subject.party` (runtime.ts:96) cannot meet a hidden party, because the composite FK ties the subject's firm to the party's firm.
- Guard: as noted in the tests, a clean copy passes, and a census "left" person passes with a NOTICE. After the suite above,
  the copy holds 4 "one firm" links, so the guard would refuse (23502), as designed. I found no shape where the guard passes
  while a case-linked person vanishes: a subject or pin with a firm forces the party to the same firm (composite FK) or
  appears in the census. I could not make a realistic post-repair shape fail the deploy.
- rollback.sql: in one transaction (`-1`) it removes the policy and the gate, turns off FORCE and RLS, and deletes the
  `_prisma_migrations` row. Re-applying migration.sql afterwards works.
- Reset to the six and Load sample on a clean copy (no firm-less people) → 201.

## Not exercised
Firm signup with a case at a third firm, the employer link POST (no party read, only `subject.partyId`), and the
person-link portal past the suites above. `pack_work_pin.party_id` has no FK and `runtime_pin_chain` does not check its
party, but that gap is older than this migration and outside its scope.

Verdict: Changes
- M1 (Major): demo.ts:582 now deletes nothing behind the wall. With a firm-less person (census "left", allowed by the guard),
  the demo reset and Reset to the six return 500 after the Sample cases are already deleted. Without answers, the reset
  leaves named orphan rows that the sweep cannot see.
