# FO-15a break report: the lead's facts and frozen assessments (schema only)

Breaker pass on `claude/focused-gauss-ob7lkd` at `271a4756ea741537468749a120fc3f514a28efb6`, 4 Dec 2026.
Scope (P-26): the row is schema only (no screen, no route), so the screen attacks (keyboard, 1024 px, zoom, uploads,
100 programs) do not apply. Only the database was attacked.
Setup: my own scratch database `xr_studio_fo15a_break_27441` on :54329 (never :4400, never the demo database). I applied
all 210 migration folders in order with psql, then added two sample firms (A, B), their people and prospects with
`session_replication_role = replica`. Attacks ran as `xr_data` (`SET LOCAL ROLE xr_data`, `app.firm_id` set per
transaction). I dropped the database at the end. Live AI was off; cost US$0.

## Findings

| # | Severity | What I did | Expected | Actual | Where |
|---|---|---|---|---|---|
| F1 | **Major (Important)** | As `xr_data` (firm A), I inserted a `RERUN` with `reason = E'\t\n'`, then with `U&'\00A0\2003\3000\200B\FEFF'`, then with `U&'\200B'`. I inserted an override with `reason = E'\t\r\n'` and with `U&'\00A0\3000'`. | Refused: a re-run carries a reason (AG-3-25) and an override's reason is not blank (AG-3-33, BR-12). | **All accepted.** `btrim(x)` strips only the ASCII space (U+0020), so tabs, newlines, no-break spaces, ideographic spaces and zero-width characters all count as a reason. DW3 holds only for spaces (`'   '`). The same gap lets a blank `disclaimer_text` (`E'\n\t'`) through, which matters because the disclaimer cannot be dismissed. A blank `created_by`, `reviewer`, `set_by`, `by`, `program` and `consultant_label` also get through. | `migration.sql:120,123-124,126,128,130-131,133` |
| F2 | Minor (Nit) | As `xr_data`, I inserted a fact with `set_at = '1990-01-01'`, then ran `update ... set value='31', set_at='1980-01-01', set_by='someone-else'`. | The time on a fact's answer is the database's, and an edit refreshes it, as the assessment tables already do. | Both writes kept the backdated `set_at` and the replaced `set_by`. No trigger stamps `fo_assessment_fact`, so `set_at` shows only what the caller sent. | `migration.sql:34`; the stamp trigger (`:136-145`) covers only the three insert-only tables |
| F3 | Minor (Nit) | In firm A, I inserted an assessment for person A2 with `prospect_id` set to firm A's prospect whose subject is person A. | The prospect belongs to the person assessed (assessments are keyed on the person, AG02-P77). | Accepted. The key only checks that the prospect is in the same firm (no data leaks across firms). | `migration.sql:108` |
| F4 | Minor (Nit) | I inserted `result = jsonb_build_object('b', repeat('x', 20000000))` and a fact `value` of 20 MB. | A cap like the ones on the text columns (4,000 / 2,000 characters). | Both accepted (about 20 MB per row). JSON size has no limit. | `migration.sql:32,47`, shape checks `:118-124` |
| F5 | Minor (Nit) | I read the PF-10b import undo (the undo of a data import) against the new person keys. | Every table that names `fo_person` is in the import undo's "worked on since" list, as the PR did for the merge list (`merge/columns.ts`) and the erase list (`erase/columns.ts`). | `fo_assessment` and `fo_assessment_fact` are missing from `LINKS`. I deleted a person who had an assessment (owner role) and the RESTRICT key refused it, as designed. So once FO-15b writes rows, undoing an import of an assessed person fails on that key and is reported as "Not undone (undo_failed)" instead of "Kept: has work linked to it since the import". No data is lost. Nothing writes these tables yet, so the problem is latent. | `api/src/front-office/import-targets/person.ts:37-55`; `api/src/platform/import/engine.ts:391-398` |
| F6 | Minor (Nit) | I inserted a `MANUAL` run with `reason = ''`. | A reason is either absent or meaningful. | Accepted: an empty string is stored as a reason on a manual run. | `migration.sql:124` |

## What held

* **Insert-only (DW1, DW2):** as `xr_data` in its own firm, these all got `permission denied`:
  * `UPDATE` / `DELETE` on `fo_assessment`;
  * `TRUNCATE` on `fo_assessment_review`;
  * `INSERT … ON CONFLICT (id) DO UPDATE`;
  * `SELECT … FOR UPDATE`.

  As the owner, the trigger refused UPDATE, DELETE and TRUNCATE, matching the suite. `GRANT UPDATE … TO xr_data` run by `xr_data` granted nothing.
* **Backdating:** `created_at = '2000-01-01'` on an assessment and `at = '1990-01-01'` / `'1999-01-01'` on a review or override were all replaced by `clock_timestamp()`.
* **Cross-firm references (DW4):**
  * firm A naming firm B's person, prospect or assessment (in a fact, assessment, override or review) is refused by the composite keys;
  * firm B probing an id that exists in firm A gets the same error as an id that does not exist, so nothing leaks;
  * `update fo_assessment_fact set person_id = <B's person>` is refused by the key, and `set firm_id = B` is refused by the firm-first trigger.
* **Writing for another firm under a firm session:** inserts into `fo_assessment` and `fo_assessment_fact` with `firm_id = B` under firm A's session are refused by `0_pf12_firm_first`. An update of B's fact under A's session touched 0 rows.
* **Sessions with no firm:** no `app.firm_id`, an empty `''`, or a row with `firm_id NULL` are all refused on insert. A garbage `app.firm_id` raises a uuid error, so no rows can be read.
* **Override reason NULL** is refused (NOT NULL). **RERUN with a NULL reason** is refused (`fo_assessment_rerun_reason`).
* **Changing the rules as `xr_data`:**
  * `ALTER TABLE … DISABLE TRIGGER`, `DROP TRIGGER`, `NO FORCE ROW LEVEL SECURITY`, `DROP POLICY` all fail with "must be owner";
  * `CREATE OR REPLACE FUNCTION fo_assessment_kept` fails with "permission denied for schema public";
  * `ALTER FUNCTION … OWNER` fails with "must be owner".
* **Calling the trigger functions directly:**
  * as `xr_data`, `select fo_assessment_kept()` / `fo_assessment_stamp()` get "permission denied for function";
  * as superuser, the call fails with "trigger functions can only be called as triggers";
  * as superuser, I attached `fo_assessment_stamp` to a foreign table; it raises "fo_assessment's own trigger only".
* **A temporary table with the same name:** `xr_data` can create `pg_temp.fo_assessment` and write to it, but only inside its own session. `public.fo_assessment` was untouched, and `CREATE TRIGGER … EXECUTE FUNCTION public.fo_assessment_stamp()` on the temporary table is refused (no EXECUTE right).
* **Duplicates (DW5):** the key regex only allows lowercase, so `Age` / `age ` cannot slip past the unique `(firm, person, role, key)`.
* **Non-English text:** a French/Chinese disclaimer with locale `fr-CA` is accepted. A reason of 2,000 `é` is accepted, and a 2,001-character reason is refused by the length cap.
* **Rollback, then apply again (DW6):**
  * with 3 assessment rows present, `rollback.sql -1` dropped the tables, functions, types, policies and its `_prisma_migrations` row (data loss is documented in the file);
  * the migration then applied again with all triggers, the policy and the grants (`xr_data=ar`);
  * a second apply is refused ("type FoAssessmentRole already exists").

## Context (not findings for FO-15a)

* PF-12 makes `xr_wall_reader` a member of the migration role, so it shows CREATE on `public`. This exists already and is a no-op on a superuser cluster, so the GRANT/REVOKE pair here changes nothing.
* `xr_staff_bypass` inherits `xr_data`'s INSERT and bypasses RLS (row-level security) by design (PF-12).

Breaker: Changes 271a4756ea741537468749a120fc3f514a28efb6
