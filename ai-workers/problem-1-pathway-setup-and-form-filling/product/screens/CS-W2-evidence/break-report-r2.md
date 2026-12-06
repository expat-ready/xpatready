# Break report r2: CS-W2 part 7 `evidence` (R1.3 Walls between firms; the platform firm on the five evidence tables)

Breaker, 6 Dec 2026, PR #5488 head `40ce5090383cd527795cfb69ec8e344ac74c7c46` (fixes f72f954, 798d8e0). Migration `20261206173000_shared__csw2_evidence_firm_id`.
Database: scratch databases `xr_studio_bk2_{a,b,c,d}`. Each had every migration before this one, the round-1 seed (two Sample firms, cases 1 and 3 of firm A, case 2 of firm B, a firm-less person), then this migration. All were dropped at the end.
Ids: `u(n)` = `00000000-0000-4000-8000-<n, 12 digits>`. F1 = u(3) is firm A; F2 = u(4) is firm B. Firm A: case u(11), person u(41), line u(61), document u(71), read u(81), value u(91), check u(101). Firm B: case u(12), person u(42), answer u(52), document u(72). The firm-less person is u(8).
Writes ran as **xr_app** with `set local app.firm_id` unless marked "owner".
API: isolated copy `bk2_csw2e` on :4458, `STUDIO_AI_LIVE=off`, US$0, stopped by its trap, database removed.

## 1. Round-1 Majors at this head

| r1 | Reproduction (xr_app, F1 unless noted) | Now | Verdict |
|---|---|---|---|
| M1 | `document_review` on case u(11) naming person u(42) | `case_evidence_subject_match: a document_review row's person must be of its firm` | Fixed |
| M1 | `read_value` on firm A's own review, person u(42) | same refusal (read_value) | Fixed |
| M1 | `answer_check` naming u(42) and answer u(52) | `c65_check_guard: a check matches the read value…` (the chain can no longer be built) | Fixed |
| M1 | line naming u(42); `UPDATE` of `subject_id` alone on a line or a read; `ON CONFLICT DO UPDATE` and `MERGE` setting it | each refused by `case_evidence_subject_match` | Fixed |
| M1 | the same rows as the owner (superuser, so row-level security does not apply) | refused: the person is found and is firm B's | Fixed |
| M2 | temp tables `read_value` and `client_canonical_answer`, then a check naming u(72) and u(52) (with person u(41) and with u(42)) | `answer_check: a check matches the read value it came from` | Fixed |
| M2 | temp `document_review`, then a value on review u(81) with document u(72) | `read_value: a value matches its read` | Fixed |
| M2 | the same, after the session runs `set local search_path = pg_temp, public` | refused: the pinned path wins | Fixed |
| M2 | temp `answer_subject` giving u(42) firm F1, then a read naming u(42) | refused (`case_evidence_subject_match`) | Fixed |
| M3 | `update case_document set subject_id = u(42), document_type = 'visa' where id = u(71)` | `case_evidence_document_firm_fill: … answer_subject row is not found` | Fixed |
| M3 | a firm A document inserted, then moved to u(42) | same refusal | Fixed |

## 2. New findings

**m4 (Minor): the backfill now carries c65-invalid, cross-firm legacy rows through silently.**
f72f954 gave `c65_read_value_guard` the fill-only opening (migration.sql:77), and the check guard already had it (:57). So during the backfill, c65 no longer checks a value against its read, or a check against its value and answer.
The stop query (:101-118) checks `review_id`, `read_value_id` and the person, but not `read_value.document_id`, `answer_check.document_id` or `answer_check.answer_id`. These three have no key (:22-23).
Repro (owner, on a copy before this migration):
```sql
set session_replication_role = replica;
update read_value  set document_id = u(72) where id = u(91);
update answer_check set document_id = u(72), answer_id = u(52) where id = u(101);
-- then: psql -1 -f migration.sql   -> no error; migration applied
-- read_value u(91): firm F1, document u(72) (firm F2)
-- answer_check u(101): firm F1, answer u(52) (its person's firm F2), document u(72)
```
At 5338c96 the same value shape stopped the migration, in c65's words (r1 m2). Now it passes. The r1 m2 shape (a value's person differs from its read's, u(111)) also migrates without a word.
Only replica-mode or restored data can hold such rows: xr_app cannot write them (c65, section 3).
Expected: three more lines in the stop query, naming rows whose `document_id` or `answer_id` is of another firm. Or the gap named in the PR.

**m5 (Minor; r1 m1 widened to four tables): under the app's role, a person with no firm is refused on lines, reads, values and checks.** The comment says the case's firm stands for such a person (migration.sql:179); it does not under xr_app.
`answer_subject` has forced row-level security, so xr_app never sees a firm-less person. `seen = 0` then raises the error.
Repro (xr_app, F1): `insert into checklist_line (…, case_id = u(11), subject_id = u(8), stage_id = u(21) …)`. Result: `case_evidence_subject_match: a checklist_line row's person must be of its firm`.
As the owner, and as xr_app under `set role xr_staff_bypass`, the same row goes in.
- Before this PR, these inserts did not look at the person.
- On legacy cases whose persons have no firm, new checklist lines, reads and checks now fail under the API.
- The words ("of its firm") are wrong for a person who has no firm.
- No test runs this case as xr_app.

The fresh copy has 0 firm-less persons (counted on :4458), and the behaviour is fail-closed.
Expected: the comment and the test match the real role, or the change is named as intended for CS-W4.

## 3. Attacks that held

- **Trigger order:** BEFORE triggers run in name order. `case_evidence_firm_fill` comes before `case_evidence_zfirm_match` and `case_evidence_zsubject_match`. So an explicit-NULL firm (r1 m3) is filled from the case first, then the person is matched.
  - Under F2, a NULL-firm row on case u(11) naming u(41) or u(42) is refused.
  - `subject_id` is NOT NULL on all five tables, so the person match never sees "no person".
- **Person-side moves:**
  - Giving the firm-less person u(8) a firm: refused (`case_cases_firm_fixed`, answer_subject), as the owner and as xr_app under staff bypass.
  - Giving party u(7) a firm: refused the same way.
  - Moving person u(41) to firm B's party: refused (key `answer_subject_party_id_firm_id_fkey`).
- **Pins:** every trigger function on the five tables pins `search_path = pg_catalog, public, pg_temp`. The 19 triggers checked:
  - `case_firm_fill`, `case_cases_firm_fixed` and `runtime_stage_row_current`;
  - the three c65 guards and the three `case_evidence_*` functions.

  `case_filings_firm_fill_only` pins `pg_catalog, pg_temp`. xr_app has no CREATE on `public` or `extensions`, so nothing can shadow there. No policy is on the five tables.
- **The fill-only opening (backfill only):**
  - The four `*_firm_id_present` checks are validated (`convalidated = t`), and `runtime_case.firm_id` is NOT NULL.
  - Rewriting a resolved check together with `firm_id = firm_id` is refused (resolved).
  - `set firm_id = null` along with a value change is refused (`case_cases_firm_fixed`).
  - As xr_app, dropping the check and disabling `answer_check_guard` are refused ("must be owner").
- **Stop on mismatched persons:** firm A's read, value and check moved to u(42) (replica mode) stop the migration. The error names all three rows ("subject_id names a person of another firm"), and nothing is applied (0 columns).
  A firm A line on the firm-less u(8) passes, as declared (CS-W4-kd).
- **rollback.sql**, run on a migrated copy, leaves functions (md5 of each definition), 705 triggers, columns, constraints and 898 indexes identical to a copy that never ran the migration. That includes c65's unpinned originals.
- **PR suite** `tests/check_csw2_evidence.ts` on :4458: 32/32 passed.
- **API on :4458.** Firm A (`user-O`): upload on a line 201, read 200, Confirm & use 200, a check opened, resolve 200. All rows carry the case's firm: 9 lines, 1 document, 1 read, 8 values, 1 check, 0 of another firm.
  Firm B (`user-S`) on firm A's case got 404 on each of these:
  - upload on the line and on the case;
  - fill-from-documents and its plan;
  - Confirm & use;
  - checklist, proposals, checks, document-reviews/counts;
  - the document's file, flags (read) and preview-link;
  - resolve (the check stayed `open`);
  - checked-against-document;
  - line request, waive and not-applicable (the line stayed `not_requested`).

## Notes, not counted
- Declared for CS-W4-kd: under `xr_staff_bypass`, the firm-less u(8) took a line on case A (F1) and one on case B (F2). As the owner, firm A's document u(71) moved to u(8) and kept F1 and line u(61). A firm-less person can hold evidence of two firms until the keys land.
- `POST /runtime/documents/:id/flags` as firm B answered 400 (body validation) before the firm check. It leaks nothing; same pattern as r1's providers note.
- On the first API run, my trap used a relative path after a `cd`. The copy was stopped by hand right after (database removed); the second run's trap worked.

## Verdict
No Blocker or Major. M1, M2 and M3 are fixed at this head. m4 and m5 are Minor.

Breaker: Approve 40ce5090383cd527795cfb69ec8e344ac74c7c46
