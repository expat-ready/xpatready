# Review r1: CS-W2 part 7 `evidence` (R1.3 Walls between firms), PR #5488

Reviewer, 6 Dec 2026, round 1, head `5338c96260302edc05475f3170ff11415c55b0de` against origin/main `02534afd6d`.
Root `REVIEW.md` applied; risky PR (schema and migration, cross-firm personal data), so each Important must be fixed or
resolved with a one-line reason before Approve. All paths below are under `prototype/studio/` and are at the reviewed SHA.
While this review ran, the shared checkout moved to `69f36b4a30`, which adds f72f954 "break r1 M1-M3 fixed". Those commits are
round 2's diff. Nothing in them is judged here.

**Summary: 2 Important, 3 Nit, 1 Pre-existing.**

## Findings

**I1 (Important; bug class: guard on insert only).** The case_document person-firm check runs only on INSERT
(`prisma/migrations/20261206173000_shared__csw2_evidence_firm_id/migration.sql:131`). The PR says "a firm that differs from its
person's is refused" (PR body; migration.sql:11-12). After an insert, though, `update case_document set subject_id = <firm B person>`
goes in. That update fires no fill, no firm-fixed guard (`UPDATE OF firm_id` only) and no match trigger
(`UPDATE OF checklist_line_id, firm_id` only). A firm A document then belongs to firm B's client and still sits on firm A's line.
The deferred key to answer_subject (CS-W4-kd) does not excuse this, because the same function on update would refuse it.
The breaker's M3 found the same thing independently. **Fix:** `BEFORE INSERT OR UPDATE OF subject_id, firm_id` on
`case_evidence_document_firm_fill`, plus a DW7.3 fail case (move a document to the other firm's person: refused) and its pass case.

**I2 (Important; bug class: unpinned search_path in a guard used as a wall).** The PR re-creates `c65_check_guard`
(migration.sql:47-63) and says c65's guards stand in for keys on `read_value.document_id` and `answer_check.document_id/answer_id`
(migration.sql:22-23, 27). The re-created function has no `SET search_path` and reads unqualified `"read_value"` and
`"client_canonical_answer"`. The original in 20261108090000_c65_document_reads (:149) does not pin it either, but this PR makes
these guards part of the firm wall. The app role can create temp tables, and `pg_temp` is searched first for relations, so a
session-local `read_value` shadow lets a firm A check name firm B's document and answer. The breaker reproduced this as xr_app (M2).
The PR's two new functions pin and qualify, and DW7.4 checks that for them only. **Fix:** in this migration, give
`c65_check_guard` `SET search_path = pg_catalog, public, pg_temp` and `public.`-qualified names. Do the same for
`c65_read_value_guard`, which the same text relies on. Extend DW7.4 to check c65's guards too.

**N1 (Nit; bug class: test proves less than it says).** `tests/check_csw2_evidence.ts:156-157`: "a row's firm never changes, in
each of the five tables" also accepts `case_evidence_firm_match` as the refusal for case_document, because `a.CD` sits on a line.
I removed `case_cases_firm_fixed` from case_document in a throw-away worktree. The behaviour case still passed, and only the
catalogue count (DW7.4, :167) went red. **Fix:** change the firm of a case_document with no line, and accept only `case_cases_firm_fixed`.

**N2 (Nit; bug class: rollback not runnable whole).** `rollback.sql:24` restores `c65_check_guard` only as a comment. After
the rollback, my probe found the exemption still in the function (`c65_has_exemption=t`). It is harmless once the column is
gone, but the script does not give back the old schema. **Fix:** put the original body in rollback.sql.

**N3 (Nit; bug class: claim does not match the real role).** migration.sql:12-13 and the test at :121-122 say "under a person
with no firm the firm the code gives stands". answer_subject is already walled (20261206094900_shared__csw4_case_walls:28, forced),
so as xr_app a firm-less person is "not found" and the document is refused. The test runs as the owner. The behaviour fails
closed, and such a person is already invisible to the API, so this is about wording. **Fix:** state it as the app role sees it.

**P1 (Pre-existing; bug class: null skips the check).** CS-W1's `case_firm_fill` (20261118090000_csw1_firm_id:121) takes an
explicit `firm_id = NULL` as "fill me", so the session's firm is never compared. The breaker's m3 names it. It is for CS-W4's walls, not this PR.

## What I checked and what held
* **Write paths** (grep of api/src and tools for creates and updates on the five tables, plus raw SQL; no raw inserts). These
  are case-checklist.ts:207 (lines on GET, firm from default or fill), :444 and case-documents.ts:317 (document with
  `firmId: c.firmId`), case-documents.ts:400-401, 595 and 714 (read, values, checks: fill), and updates that never touch firm_id,
  subject_id or line ids. No code moves a document between lines or re-uses a line across stages (case-stages.ts only reads lines).
  The suites prove these paths as xr_app with the firm-scope wrapper: c65_documents_api 74/74, csd1_doors 36/36,
  csd1u_staff_door 30/30 and csd1_part3 22/22, each on a fresh isolated copy :4452 (PLATFORM_IDENTITY=local).
* **Demo reset and loaders:** check_d1_reset_to_six 25/25 (reset, load the six); the finished story loaded. Restore-style
  replica seeds: pf11x_case_firm_export 18/18, csx1_export 13/13, fo7ts 157/157, c617_stages_migration 23/23 (a case delete
  removes stages and lines, and the stage key is NO ACTION like its plain key).
* **Backfill on demo-shaped data:** after reset-to-six and the finished story (13 lines, 4 documents), I ran rollback.sql
  clean (0 columns, 0 `case_evidence_*` functions, 0 triggers left; case_document default gone, as before CS-D1). Then
  migration.sql ran again with exit 0. Every row took the same firm as before, and 0 differed. After that, check_csw2_evidence
  passed on that copy. The finished story makes no reads or checks, so the read and check backfill on real data is shown
  only by the suite's seeded resolved check.
* **c65_check_guard:** byte-for-byte the original (20261108090000:149-164) plus the one first line. The exemption is reachable
  only before the CHECK exists. DW7.4 fail confirms that other rewrites are still refused.
* **The suite itself:** `check_csw2_evidence.ts` 25/25 on :4452. `check_prisma_schema` 8/8 (migrate diff empty).
  `check_pf12_walls` 111/111 and `check_csw4_walls` 37/37 (the diff only adds list lines). The pass and fail pairs are sound
  apart from N1. The keys run with `DISABLE TRIGGER USER`, which keeps the RI triggers, so each named key is what refuses.
* Not run: `tsc` (it ran out of memory here; CI covers it), full `ci`, and a second run of the neighbours.

## Questions (left-out work, for the Lead's register, P-582)
1. `document_review.subject_id`, `read_value.subject_id` and `answer_check.subject_id` have no foreign key and no firm check.
   A firm A read, value or check can name firm B's person and, through c65, firm B's answer (breaker M1; not reachable through
   the API). The PR's "Not here" list does not name it. Add it to CS-W4-kd or part "keys".
2. The PR body still says "Neighbours, run 1 and run 2: SUITES_PENDING". The Done-when "the area's suites pass, twice" is not shown at this head.

## Journey (reviewer's single score, journey-test skill)
6.5/10. This PR changes no screen, so the five UI criteria were not walked and are scored ½. The data journey (W7 and the demo
reset) held. Report: `journey-test-reviewer-2026-12-06.md`. The screen-review D1–D20 and BIC checks do not apply here (no screen).

Reviewer: Changes 5338c96260302edc05475f3170ff11415c55b0de
