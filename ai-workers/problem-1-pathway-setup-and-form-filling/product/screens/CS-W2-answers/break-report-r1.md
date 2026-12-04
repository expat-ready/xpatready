# Break report: CS-W2 part "answers" (Release 1 row R1.3, the platform firm on the eight answers tables)

Breaker, 4 Dec 2026, commit 44d443e05895eda015db660f316cef0738fde602 (branch `claude/runtime-csw2-answers`). The breaker built its own scratch databases with
every migration before `20261204110000_answers__csw2_answers_firm_id` (as the suite's `scratch()` does), then seeded the
suite's data: two Sample firms, firm A cases 1 and 3, firm B case 2, a locked GENERATED copy, a FAILED copy, a validated
copy, a portal section, an answer chain, a group row, a "none apply", and a party with no firm holding a subject and an answer.
Ids below are `u(n)` = `00000000-0000-4000-8000-<n, 12 digits>`. F1 = u(3) is firm A, F2 = u(4) is firm B. Case 1 = u(11), party u(61), subject u(81).
Case 2 = u(12), party u(62), subject u(82), answer u(152). The firm-less party is u(7), with subject u(8) and answer u(9).
API attacks ran on the isolated copy :4433 (`xr_studio_rt_csw2a`). Scratch databases `xr_studio_brk_*` were dropped at the end.

## Findings

**M1 (Major, latent until row-level security (PF-12) lands): the party-side fill reads "parent not visible" as "parent has no firm".**
It clears the firm, and the composite keys then skip the row (MATCH SIMPLE with a NULL column).
`case_answers_firm_fill()` (migration.sql lines 151-160) runs `SELECT firm_id FROM <parent>` with the caller's rights. It then does
`IF pf IS NULL THEN NEW.firm_id := NULL`. Under a firm policy, a firm A session cannot see firm B's subject or party, so `pf` is NULL.
The session's firm is erased and the row goes in with no firm. The plain foreign key ignores row-level security and passes.
So the composite key, the only cross-firm check contract §8 relies on ("foreign-key checks ignore row-level security"), is never consulted.
The case side does not have this gap: `case_firm_fill` refuses because the given firm ≠ NULL.
Repro (a scratch copy migrated by this PR, the breaker's stand-in policy):
```sql
alter table answer_subject enable row level security; alter table party enable row level security;
create policy firm_only on answer_subject using (firm_id = nullif(current_setting('app.firm_id', true), '')::uuid or firm_id is null);
create policy firm_only on party using (firm_id = nullif(current_setting('app.firm_id', true), '')::uuid or firm_id is null);
-- as xr_app:
begin; set local app.firm_id = '<F1>';
insert into client_fact_record (id, workspace_id, subject_id, group_key, row_key, "order", source_json)
  values ('<u950>', '<W>', '<u82 = firm B subject>', 'h', '<u950>', 9, '{}') returning firm_id;   -- NULL, accepted
insert into client_group_answer (... subject_id = '<u82>' ...) returning firm_id;                  -- NULL, accepted
insert into answer_subject (id, workspace_id, party_id, subject_kind, label)
  values ('<u953>', '<W>', '<u62 = firm B party>', 'child', 'X') returning firm_id;               -- NULL, accepted
insert into answer_snapshot (... case_id = '<u12 = firm B case>' ...);  -- refused: case_firm_fill (the case side holds)
```
`client_canonical_answer` is refused only by chance: `runtime_answer_party` cannot see the subject either.
Expected: a parent the caller cannot read (no row found) is refused, as on the case side. Only a parent that is found with an
empty firm yields an empty firm. For example, check `FOUND` after the `EXECUTE … INTO`.

**m1 (Minor, inherited from CS-W1's `case_firm_fill`, the same on the party side): an explicit NULL `firm_id` skips the
session-versus-parent check.** With `set local app.firm_id = '<F1>'`, the column default is what carries the session's firm.
Run `insert into answer_snapshot (…, case_id, …, firm_id) values (…, '<u12>', …, null)`, or the same into `client_fact_record` under `<u82>`.
Both go in with firm B, where the default would have been refused (`… firm_id) values (…, default)` → refused).
The Prisma fields are `String?`, so after CS-W3 a create passing `firmId: null` would do this. Expected: DW4.2's third case holds whatever the insert names.

**m2 (Minor): naming a firm under a firm-less parent is silently dropped, not refused.**
`insert into answer_subject (id, workspace_id, party_id, subject_kind, label, firm_id) values ('<u902>', '<W>', '<u7>', 'child', 'X', '<F2>') returning firm_id` → NULL, accepted.
Expected: refused (23514), like any firm that differs from the parent's.

**m3 (Minor): a firm-less answer chain can point at another firm's row.**
- `update client_canonical_answer set superseded_by_id = '<u152, firm B>' where id = '<u9, firm-less>'` → UPDATE 1.
- An insert of a new firm-less answer with `superseded_by_id = '<u152>'` → accepted.

The NULL firm skips `*_superseded_by_id_firm_id_fkey`. Deleting firm B's answer would now cascade into the firm-less chain.
The reverse case (firm A → firm-less) is refused. Expected: a match check for a NULL-firm child, or a note naming it for CS-W4.

**m4 (Minor): the migration's stop misses one shape.** It stops only when both `superseded_by_id` rows have a firm.
A firm A answer superseded by an answer on a firm-less subject therefore fails at line 212 with PostgreSQL's words, not the migration's own.
Repro on the base copy: `set session_replication_role=replica; update client_canonical_answer set superseded_by_id = '<u9>' where id = '<u151>';` then run the migration.
Under `prisma migrate deploy` the failure rolled back whole (checked: no column left), so no damage.
Expected: the precheck names the row, as it does for the other shapes.

**Note, not counted:** `answer_snapshot.subject_id` and `form_instance.subject_id` have no key. The database accepts a firm A
snapshot or copy naming firm B's subject (u82 on case u11). The migration states this, and the API refuses it ("That person is not on this case", 404).

## What held
- Migration on a copy holding both firms' cases, run with `PGOPTIONS='-c app.firm_id=<F2>'` and again with `app.firm_id=garbage`: every row got its own case's or party's firm. The session's firm landed on no existing row. The firm-less subject and answer stayed empty (8 tables, counts 4/2/0 … 4/2/1).
- The migration ran over a locked GENERATED copy, a FAILED copy and ended stages (`ENDED_NEXT_STARTED`): the fill-only opening let the backfill through.
- The migration was stopped by a firm A portal section on firm B's item. Under Prisma it rolled back whole. Then `migrate resolve --rolled-back`, a fix, and `migrate deploy` succeeded. `migrate diff` was empty.
- The fill-only opening was attacked on a firm-less answer and subject with `UPDATE`, `INSERT … ON CONFLICT DO UPDATE`, `MERGE`, and in replica mode together with a value change. Each was refused by `case_cases_firm_fixed` (ALWAYS).
- On the case side `firm_id` is never NULL (a CHECK), so the opening can never be true there. Updates to a frozen snapshot, a FAILED copy and a validated copy were still refused. xr_app cannot disable triggers.
- Inserts with `app.firm_id` unset or `''` were filled from the parent. A wrong firm in the session (validated_copy under firm B's copy) and a wrong firm named on the row were refused.
- Cross-firm attempts were refused by keys: a subject moved to firm B's party, a fact record superseded by firm B's, and a portal section repointed to firm B's item or snapshot.
- Case delete (cases 1, 2, 3), party delete and the demo reset's order (`delete runtime_case; delete party`) behaved exactly as before the migration. A validated copy still cannot be deleted while its case lives.
- API on :4433: a firm A case (user-O) and a firm B case (user-S) were opened. Answers, form copies, a validated round trip and "Entered in the portal" (IMM 5707) each carry their case's firm (0 wrong).
- user-S was refused with 404 when answering, generating, reading a copy or entering a section on firm A's case. user-O was refused with 404 when answering or generating for firm B's subject on firm A's case.

Verdict: Changes 44d443e05895eda015db660f316cef0738fde602
