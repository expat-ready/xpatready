# Review round 1: claude/ecstatic-mendel-ezylj0 (CS-W3-r1, QA-925)

Head reviewed: b012786ae332c33111e34fe013137b5b6036163b (code commit 48ae7743f0), against origin/main e865cd8ef3.
Risky PR (REVIEW.md §5: a migration), so the Important finding below has to be fixed, or resolved with a one-line reason, before Approve.

**1 Important, 1 Nit, 0 Pre-existing**

## What I ran
* `check_csw3r1_party_repair.ts` on my own isolated copy (rv1, port 4436, AI_LIVE=off): **15/15**, exit 0. I ran it a second time on a fresh copy, kept up afterwards for the probes below: 15/15 again. Copies stopped and removed. Cost US$0.
* I read the schema on that copy: every foreign key into `party` and `answer_subject`, the triggers on the seven filled tables (`platform_firm_first`, `case_cases_party_firm_fill`, `case_answers_firm_fill`, `case_cases_firm_fixed`, append-only), and every column that names a subject or party.
* Probes, each inside `BEGIN … ROLLBACK`:
  * Probe A: a party that has a firm, with a no-firm `answer_subject` on a case of the same firm. The repair works.
  * Probe B: the same, but the case is of another firm. The repair fails (finding 1).

## What holds
* **PL/pgSQL name clashes (variable conflicts):** with `#variable_conflict use_column`, every reference that could clash is table-qualified or a `USING` / `SET` target, and there are no clashes. `RETURN QUERY` runs before FORCE is put back.
* **Order of updates against the two-column keys (`ON UPDATE RESTRICT`):** party, then profile, then answer_subject, then the client answers, then relationships. Parents are updated before children. RESTRICT on the parent never fires, because under MATCH SIMPLE a child row with an empty firm references nothing.
* **Relationships:** `case_cases_party_firm_fill`'s rule for updates (both ends of one firm) matches the repair's filter.
* **Guards and FORCE put back on every path:** the normal path puts both back explicitly. On an error, the `ALTER TABLE`s roll back with the transaction. The `ACCESS EXCLUSIVE` locks mean no other session ever sees FORCE lifted. R3 and R4 prove the normal path.
* **The owner that is not superuser (RDS shape):** `ALTER TABLE` and the owner's way past row-level security both follow membership. R4 proves this with a `nosuperuser nobypassrls` member of `xr_studio`. The repair also passes `platform_firm_first`, because it sets `app.firm_id` to the firm it writes.
* **Cross-firm data:** the composite keys make it impossible for a no-firm party to have a subject of some firm. So every link of a no-firm party is counted, and "exactly one firm" is sound for those people. The repair cannot hand one firm's records to another: in the one case where it would (finding 1), the keys refuse it.
* **Does the test prove the row?** Yes, for the main path: R1 (census lists the seeded people), R2 (409 before, 200 and 201 after; two-firm person left), R3 and R4 (guards, FORCE and the app role locked out). The PR's mutation run shows the "exactly one firm" rule is checked. The gap is the branch in finding 1, which no test covers.

## Findings

### 1. Important: the census calls a cross-firm person "one firm", and the repair then aborts the migration
**Where:** `prisma/migrations/20261208210000_shared__csw3r1_party_firm_repair/migration.sql:72` (and `:97`), with `:45` and `:77`.
**Bug class:** missed case in a grouping rule (the party's own firm is not counted).

The links include a subject with no firm under a party that *has* a firm (`:45`, `s.firm_id IS NULL OR p.firm_id IS NULL`). But the firm count at `:72` and `:97` counts only the linking rows' firms, never the party's own `firm_id`.

So take a party of firm B whose no-firm subject is on a firm-A case:
* The census reports it as `one firm` (A).
* The repair then runs `UPDATE answer_subject SET firm_id = A` (`:77`) for that party, which breaks `answer_subject_party_id_firm_id_fkey`.

Probe B, on the copy:
```
 via              | outcome  | link_is_fa
 case_participant | one firm | t
ERROR:  insert or update on table "answer_subject" violates foreign key constraint "answer_subject_party_id_firm_id_fkey"
DETAIL:  Key (party_id, firm_id)=(f836e546-…, 89b6e5d0-…) is not present in table "party".
CONTEXT: … UPDATE public.answer_subject x SET firm_id = f WHERE x.party_id = r.p AND x.firm_id IS NULL
```

Effects:
* The key stops any data reaching another firm, so nothing leaks.
* But the census tells the owner the wrong thing: such a person is on two firms' records, and 3b's rule says to leave them.
* One such row in any database makes the migration's `DO` block fail, so the deploy fails. That breaks the migration's own promise at `:103` ("the migration does not stop on it").
* The same-firm case (probe A) works. Only the different-firm case breaks.

**Fix:**
* Count the party's own firm with the links' firms, both in the repair's `HAVING` and in the census's `n` subquery. For example, group over `l.firm_id UNION p.firm_id WHERE p.firm_id IS NOT NULL` per party, or add `AND (p.firm_id IS NULL OR p.firm_id = the one link firm)`.
* That person then reads `cases of 2 firms: left` and the repair skips them.
* Add a failing test first: a party with firm B, a no-firm subject on firm A's case. Expect the census to say `cases of 2 firms: left`, and `census(true)` to finish without error and leave the subject with no firm.

### 2. Nit: `SET CONSTRAINTS ALL IMMEDIATE` is left on for the rest of the caller's transaction
**Where:** `migration.sql:90`. **Bug class:** session state leaks into the caller's transaction.

This is harmless in the migration. But a person who runs `census(true)` inside a wider transaction with deferred keys has them switched to immediate for the rest of it. Either add a comment saying so, or name only the deferred keys involved.

## Root cause or symptom
This is a data repair, the precondition for walling `party`. It fixes the 409s that past backfills left behind (the symptom in data). QA-925's root cause, `party` with no forced wall, is the next PR (CS-W4-party), as the PR body says. QA-925's own check is correctly still 2 passed and 2 failed after this PR.

## Questions (left-out work, for the tech lead; not findings)
1. **Link tables the census leaves out.** These tables name a subject and carry a firm, but are not in `case_party_firm_links()`:
   * `form_instance`, `filing_item`, `filing_applicant`, `filing_person_record`, `filing_change` (both subjects), `filing_form_addition`, `read_value`, `answer_snapshot`, `answer_check`, `review_finding`, `review_round_form`, `document_review`, `assessment`, `case_party_index`.

   I found no code path that leaves such a row on a case where the subject has no `case_participant`. Relatives and the application subject hang on the participant's party, and case participants are never deleted in `api/src`. So the firm count is complete today, and this is not a finding. If people can later be removed from a case, a link left behind in one of these tables would no longer be counted. Record a row, or have the census union these in.
2. I agree with the builder's two questions in the PR body: a two-firm person is left, not split; and CS-W4-party's no-firm guard refuses only what this census lists.

## Judgement rules (REVIEW.md §9)
* Rule 12 (every file in the diff belongs to the row): each of the five files is this row's.
* Rule 80 (no new account, key or purchase): nothing is signed up for or bought.
* Rule 105a (tokens like money): the NOTICE and the test output are filtered.

No breach.

## Journey test
Not scored. The PR changes no screen ("On the demo: nothing visible"). The one thing a person would notice is a case that was refused and now opens. R2 walks that at the API level: the officer's read goes from 409 to 200, and adding a person returns 201. A browser journey would add nothing to that.

Reviewer: Changes b012786ae332c33111e34fe013137b5b6036163b
