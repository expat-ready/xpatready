# Break report r1: CS-W2 part 7 `evidence` (R1.3 Walls between firms; the platform firm on the five evidence tables)

Breaker, 6 Dec 2026, PR #5488 head `5338c96260302edc05475f3170ff11415c55b0de`. Migration `20261206173000_shared__csw2_evidence_firm_id`.
Database: scratch databases `xr_studio_bkcsw2e_*`, with every migration before this one, the suite's own seed, then this migration and every later one (psql, and a second set through `prisma migrate deploy`).
Ids are `u(n)` = `00000000-0000-4000-8000-<n, 12 digits>`. F1 = u(3) is firm A ("sample-firm"); F2 = u(4) is firm B ("sample-solo").
Case 1 (A) = u(11): subject u(41), answer u(51), line u(61), document u(71), read u(81), value u(91), check u(101).
Case 2 (B) = u(12): subject u(42), answer u(52), line u(62), document u(72). The firm-less person is u(8).
Writes ran as **xr_app** (the API's role) with `set local app.firm_id`, unless marked "owner".
API: isolated copy `bk_csw2e` on :4454, started and stopped in one command with a trap. Live AI off, US$0. Every scratch database was dropped at the end.

## Findings

**M1 (Major): the person (`subject_id`) on a firm A read, read value and check can be firm B's, so a firm A check can name firm B's client answer.**
`document_review.subject_id`, `read_value.subject_id` and `answer_check.subject_id` have no foreign key and no firm check. c65's guards only make them agree with each other.
`answer_check.answer_id` is tied by c65 to "the person's answer", so it follows that unwalled person into firm B. The PR body's "Not here" list names only checklist_line and case_document → answer_subject. It states that c65 ties `answer_id` to its read, which is true, but the read's person is not walled.
Repro (xr_app, `set local app.firm_id = F1`): insert case_document u(700) for u(41). Then insert:
- `document_review` (case u(11), document u(700), **subject u(42)**);
- `read_value` (that review, subject u(42));
- `answer_check` (case u(11), subject u(42), read value as above, **answer_id u(52)**).
Result: all three go in with firm_id = F1. The check row names firm B's person and firm B's date-of-birth answer.
The migration does not stop on this shape either. On a Prisma scratch copy, a legacy check moved to u(42)/u(52) in replica mode migrated with "All migrations have been successfully applied".
Through the API this is not reachable: `resolve` runs `this.person(c, row.subjectId)` (case-documents.ts:641). So this is a gap in the database walls, which is what QA-897 asks this part to close.
Expected: these three rows refused unless the person is the case's, or at least of the row's firm. Alternatively, the omission named in the PR and routed to CS-W4-kd.

**M2 (Major): the c65 guards that the PR relies on instead of keys can be bypassed with a temporary table.**
Migration line 22 says `read_value.document_id` and `answer_check.document_id/answer_id` get no key because "c65's guards tie them to their read". The PR re-creates `c65_check_guard` (migration.sql:47) without `SET search_path`. `c65_read_value_guard` (20261108090000…/migration.sql:137) has no pin either.
Both read unqualified `"read_value"`, `"client_canonical_answer"` and `"document_review"`. xr_app has TEMP on the database, and `pg_temp` is searched first.
Repro (xr_app, F1):
```sql
create temp table read_value (id uuid, case_id uuid, subject_id uuid, document_id uuid, fact text) on commit drop;
create temp table client_canonical_answer (id uuid, subject_id uuid, canonical_field_key text) on commit drop;
insert into pg_temp.read_value values (u(91), u(11), u(42), u(72), 'x.fact');
insert into pg_temp.client_canonical_answer values (u(52), u(42), 'x.fact');
insert into answer_check (..., case_id, subject_id, fact, read_value_id, document_id, answer_id, ...)
  values (..., u(11), u(42), 'x.fact', u(91), u(72), u(52), ...) returning firm_id, document_id, answer_id;
-- F1 | u(72) (firm B's passport) | u(52) (firm B's answer): accepted
```
The same works with a temp `document_review`: a firm A `read_value` on review u(81) with `document_id` = u(72) is accepted. Without the temp table it is refused ("a value matches its read").
Expected: the guard that this PR rewrites, and leans on, pins `search_path = pg_catalog, public, pg_temp` and qualifies `public.`, as the PR's own two functions do. Those two held against the same attack (below).

**M3 (Major): moving a firm A document onto firm B's person is not refused.**
`case_evidence_document_firm_fill` fires `BEFORE INSERT` only (migration.sql:131). The PR states "a firm that differs from its person's is refused", but that holds only on insert.
Repro (xr_app, F1): `update case_document set subject_id = u(42), document_type = 'visa' where id = u(71) returning firm_id, subject_id, checklist_line_id;`
Result: F1 | u(42) | u(61). Firm A's document now belongs to firm B's client and still sits on firm A's line.
The same happens to a document inserted as firm A a moment earlier.
The answer_subject key is deferred to CS-W4-kd because a person's firm can be empty. That reason does not cover the missing UPDATE: the same function, on `INSERT OR UPDATE OF subject_id, firm_id`, would refuse it.

**m1 (Minor): under the app's role, "a person with no firm: the firm the code gives stands" is false. Such a document is refused.**
answer_subject already has forced row-level security (`pf12_firm`: `firm_id = platform_session_firm()`), so xr_app never sees a firm-less person. Repro (xr_app, F1), insert case_document for u(8):
- with this PR: `case_evidence_document_firm_fill: a case_document row's answer_subject row is not found`;
- before this PR (same insert, base copy): accepted, firm F1;
- as owner, with this PR: accepted.
DW7.2's "keeps the firm the code gives" runs as owner (check_csw2_evidence.ts, the `none` case), so it does not show this.
The behaviour is fail-closed, and the fresh copy has 0 firm-less persons. On legacy data, though, an officer can no longer upload for those people. I could not null a person's firm on the copy to show it through the API (inconclusive).
Expected: the claim and the test match the real role, or the change is named as intended.

**m2 (Minor): one inconsistent legacy read value stops the migration in c65's words, without naming the row.**
Repro: in replica mode, `update read_value set subject_id = u(111) where id = u(91)`, then `prisma migrate deploy`. Result: `read_value: a value matches its read (case, person, document, reader)`.
Under Prisma it rolled back whole (0 columns left), so nothing was damaged.

**m3 (Minor, inherited from CS-W1's `case_firm_fill`): an explicit NULL firm skips the session check.**
Repro (xr_app, `app.firm_id = F2`): `insert into checklist_line (…, case_id = u(11), …, firm_id) values (…, null)`. Result: goes in with F1.
This is a firm B session writing into firm A, because there are no walls yet. The same insert with the column default is also accepted, since row-level security is CS-W4's sweep. Noted for CS-W4.

**Notes, not counted:**
- With no row-level security on the five tables yet, xr_app under F2 reads 2 firm A read values and writes a firm A line by naming F1. Declared: CS-W4's sweep.
- QA-896 (/cases) was not tested.
- `POST /runtime/checklist-lines/:id/providers` as firm B answers 400 (body validation) before the 404. It leaks nothing.

## What held
- Backfill on two-firm data, run with `PGOPTIONS=-c app.firm_id=F2`: every row took its own case's firm, or its person's for documents. The session firm landed on no existing row. A resolved check passed c65 through the fill-only opening.
- Stop: a firm A read of firm B's document stops in the PR's words, naming the row, and Prisma rolled back whole (0 columns). Recovery worked: fix the row, `migrate resolve --rolled-back`, `migrate deploy`. `migrate diff` was empty. A line on an `ENDED_NEXT_STARTED` stage backfilled fine.
- Keys and guards (xr_app, F1), each refused:
  - a line moved to case B (stage guard and key);
  - a line's case, stage and firm moved together (`case_cases_firm_fixed`);
  - a read's document moved (c65);
  - a document onto line u(62), and onto u(62) together with firm F2 (match trigger and firm-fixed);
  - after its line was deleted (SET NULL, firm kept), a document re-pointed to firm B's line (match);
  - `INSERT … ON CONFLICT DO UPDATE` and `MERGE` changing the firm.
- A NULL firm is impossible on all five tables (CHECK / NOT NULL), so MATCH SIMPLE never skips a key.
- xr_app cannot set `session_replication_role`. The fills and the firm-fixed guard are ALWAYS.
- The new INVOKER functions held against temp tables `answer_subject`, `checklist_line` and `runtime_case`: they are `public.`-qualified with a pinned path. `case_firm_fill` held too. Under walls, a firm B person is "not found" and refused.
- rollback.sql ran clean on a migrated copy: 0 `case_evidence_*` functions and 0 new columns remained.
- API on :4454: firm B (`user-S`) got 404 on firm A's case for each of these routes:
  - upload on the line and on the case;
  - fill-from-documents and its plan;
  - checklist, proposals, checks, document-reviews/counts;
  - the document file;
  - confirm-and-use;
  - resolve ("No such check"), and the check stayed open;
  - checked-against-document;
  - line request, waive and not-applicable.
  Firm A's W7 path worked (201/200/200/200). All 20 evidence rows of the case carry the case's firm.

Breaker: Changes 5338c96260302edc05475f3170ff11415c55b0de
