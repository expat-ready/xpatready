# Review: CS-W2 part answers (round 1)

PR branch `claude/runtime-csw2-answers`, head reviewed **44d443e05895eda015db660f316cef0738fde602** (the clone's HEAD fda5c9f
adds only the PR-body record; `git diff 44d443e05 HEAD` on `prisma/`, `api/` and the test is empty). This is a schema and migration PR, so it is
risky (REVIEW.md §5). It has no concept, so it is reviewed against brief `design/briefs/CS-W2.md` part 4, row CS-W2 and the PR body's
"Done when" lines. Reviewer role, isolated copy :4433 (`xr_studio_rt_csw2a`), my own scratch database
(`xr_studio_rev_csw2a_*`, since dropped). :4400 and `xr_studio_demo` were not touched.

**Summary: 2 Important, 2 Nit, 0 Pre-existing.** Since the change, every change to an existing answer fails with a server
error (Important 1), and the 22/22 test does not catch it (Important 2).

## Important

**1. The three new superseded-by chain keys are NOT DEFERRABLE, so every change to an existing answer returns a 500.**
Bug class: **constraint timing mismatch** (a deferred key paired with an immediate twin).
* Where: `migration.sql:208`, `:210`, `:212` (`client_fact_record_…`, `client_group_answer_…`,
  `client_canonical_answer_superseded_by_id_firm_id_fkey`). The plain keys they sit beside are
  `DEFERRABLE INITIALLY DEFERRED` (`20261023220000_runtime_r1/migration.sql:211-212`; `pg_constraint` on :4433 shows
  `t|t` for all three plain keys and `f|f` for the three new ones).
* Why it breaks: every supersede path deliberately marks the current row first and then inserts the new one (breaker M4:
  one current answer). Those paths are `runtime.ts:804-805` (save an answer), `:847-849`, `:927-928` (none apply), `:950-952`
  (remove a row), `:1042-1050` (verify); `case-changes.ts:66-69`; `case-documents.ts:604-605`, `:655-658`, `:697-699`;
  `earlier-facts.ts:160-164`; `employer-link.ts:108-109`; `case-stages.ts:56-57`. At the UPDATE, `(superseded_by_id, firm_id)` names a row that
  does not exist yet. The immediate composite key refuses it. MATCH SIMPLE skips it only when `firm_id` is empty, that is
  only under a party with no firm.
* Evidence, API on :4433: a case opened (W3 helper), then `PUT …/answers/<principal>/person.date_of_birth` returns **500**.
  The log shows Prisma P2003 (a foreign key failed) at `runtime.ts:804`. `none-apply` set returns 200, and unsetting it returns **500**.
  A first answer to an unanswered question (`person.passport_number`) returns 200. In SQL, on a scratch database built from every migration:
  `begin; update client_canonical_answer set superseded_by_id = <new> …; insert … <new> …; commit;` fails with
  `violates foreign key constraint "client_canonical_answer_superseded_by_id_firm_id_fkey"`. After
  `ALTER CONSTRAINT … DEFERRABLE INITIALLY DEFERRED` the same transaction commits (2 rows, 1 superseded).
* Fix: add the three chain keys `DEFERRABLE INITIALLY DEFERRED`, like their plain twins. Prisma does not model deferrability,
  so `migrate diff` stays empty, as it already does for the plain keys. Write the failing test first (Important 2).

**2. The test's lines do not prove the answers route still works, and the neighbour suites are unreported.**
Bug class: **test proves nothing** (the fixture's order differs from the route's).
* `tests/check_csw2_answers.ts:161-163`. "an answer superseded, as the answers route does" points `g.CA2` at the
  **already existing** `g.CA`, the reverse of the route's update-then-insert order, so it passes with the break in place.
  Line 152's "a supersede in the chain" does the same. W4 (`:204-214`) opens a case and generates a copy, but never
  changes an answer. Result on :4433: **22/22, exit 0**, while answer saving fails as in Important 1.
* The PR body's Done-when line "The area's suites pass unchanged" has `Neighbours … RESULTS_PENDING`. Those suites
  (answer saving, none apply, rows) would have failed on Important 1.
* Fix: add a pass/fail pair per chain table that replays the route in one transaction (UPDATE the current row to the new id,
  then INSERT the new row under a firm). Add to W4 a changed answer and a none-apply set-and-unset through the API, each
  expecting 200 and the firm carried. Run the neighbour suites and put their results in the PR body.

## Nit
1. `migration.sql:127-129`: the stop's chain check compares only rows where **both** firms are set. A chain whose row has
   a firm but whose superseding row has none (two subjects) passes the stop, then fails at the key in Postgres's words,
   not ours. Use `c.firm_id IS NOT NULL AND c.firm_id IS DISTINCT FROM p.firm_id`. Bug class: incomplete precheck.
2. `tests/check_csw2_answers.ts:93-95`: "no row took a firm other than its parent's" checks 2 of the 8 tables. The other six rely on
   the count line (`:88-92`), which a swap between two cases of the same firm would not show. Join each table to its parent,
   as W4 fail (`:215-216`) already does. Bug class: test narrower than its name.

## Checked and holding
* **The four freeze guards** (`migration.sql:61-103`) match their latest definitions (`r1d_forms`, `w110_channel_guards`,
  `r1_fix`, `r1d_guard`), apart from the one added `case_filings_firm_fill_only` line. `validated_copy_guard` tests
  `TG_OP = 'UPDATE'` first, so DELETE is unchanged. After the migration, `case_cases_firm_fixed` (ALWAYS, `UPDATE OF firm_id`)
  refuses a fill from empty (test `:157`), and the CHECK refuses an empty case-side firm, so only the backfill passes. The rollback
  note names the right source migrations.
* **Backfill and stop**: one DO block, the eight tables locked, case side filled from the case and then validated_copy from form_instance
  (in that order), party side only where the parent has a firm. The stop names rows and rolls the fill back (test `:192-195`). The
  backfill's UPDATE also fires `entered_section`'s stage guard (already lets the fill through) and the deferred `case_party_index_answer`
  (it only recomputes the party index, which is harmless).
* **Fill semantics**: `case_firm_fill` (case side) leaves an empty parent firm empty, so the CHECK refuses it. `case_answers_firm_fill`
  clears the session firm under a party with no firm and refuses another firm (23514). It is INVOKER with search_path pinned (`:165-176`).
* **Keys**: all 14 composite keys are ON DELETE CASCADE, the same as the plain keys (case deletion and demo reset unchanged),
  and ON UPDATE RESTRICT. Write paths other than supersede are unaffected: snapshot then copy (`fill-case.ts:359-360`), copy lock
  (`:482`), validated copy (`:553`), entered section (`case-prepare.ts:832-834`), subjects (`runtime.ts:273, 382-383, 535`;
  `case-stages.ts:255`). W4 confirms them on :4433.
* **Prisma**: optional firm relations and back-relations are named. `check_prisma_schema.ts` gives 8/8, M: diff exit 0, 0 differences.

## Questions (left-out work, P-582)
* Part "keys" (named in the PR): case_participant, case_stage, filing, checklist_line, case_document, person_link → answer_subject;
  review_round_form → answer_snapshot; sign_step → form_instance. `answer_snapshot.subject_id` and `form_instance.subject_id`
  have no foreign key at all.
* The firm walls (PF-12 row policies) on these eight tables are not in this part, the same as parts filings and cases 3a/3b. Is a row needed?

## Journey score (reviewer; no screen in the diff, so an API and database journey on :4433)
Journeys: (1) an officer opens a Visitor visa case and changes the client's date of birth; (2) sets "none apply" on a
history group and then undoes it; (3) answers a question for the first time; (4) generates a form copy (W4). Data
underneath: the old answer stays current and nothing is half-written (1 row, firm set).

| task | next step | words | feedback | data | recovery | a11y/sizes | speed | visual | trust |
|---|---|---|---|---|---|---|---|---|---|
| 0 (1, 2 fail: 500) | ½ | ½ (generic "Something went wrong") | ½ | 1 | 0 (a retry fails the same way) | 1 (no screen changed) | 1 | 1 (unchanged) | 1 |

**6.5/10, fail** (two 0s). The fix that raises both 0s is Important 1. Not tested: a browser walk (no screen changed),
a real screen reader.

**Verdict: Changes** (REVIEW.md §4; risky PR §5). To fix before Approve: Important 1 and Important 2.

Reviewer: Changes 44d443e05895eda015db660f316cef0738fde602
Verdict: Changes 44d443e05895eda015db660f316cef0738fde602
