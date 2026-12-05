# Break report: R1.3 CS-W2 part `cases`, first half 3a (database walls between firms)

Round 1 · branch `claude/busy-hypatia-odtykf` · head `9c8fe7a3b` · database-only change, no screen. Scope: the brief
(`product/design/briefs/CS-W2.md`, "Reviewer and breaker") and the migration's own claims. Viewport, keyboard, upload and
text-length attacks do not apply: no screen. Live AI off, US$0.

Setup: isolated copy `br_csw2c` on :4495 (db `xr_studio_br_csw2c`), stopped and dropped afterwards. Scratch databases
`xr_studio_brc_*` (every migration before this one, then the test's two-firm seed: two Sample-firm cases and one
Sample-solo case, each with a stage, filing, item and one row in each of the four tables, plus the odd rows below); all
dropped. Prisma runs used a scratch copy of the schema and migrations folders, with its own config.

## Findings

**m1 · Minor: a missing filing or item stops the migration with Postgres's words, not the migration's own, and under psql it leaves the migration half applied.**
- What I did: in replica mode, seeded a task naming filing `…999`, or item `…997`, that does not exist (a forced restore), then ran the migration with `psql -f`.
- Expected (comment at migration.sql:74, "or missing: a forced restore … stop first with ours"): the `CS-W2 cases stopped: …` message.
- Actual: `23503 … violates foreign key constraint "case_task_filing_id_firm_id_fkey"` (and `…item_id…`) at :139/:142. The check only looks for a missing *stage* (:80).
- Under psql, which commits each statement on its own, the four columns, the CHECKs, the triggers and two keys were already committed. Running `migrate resolve --rolled-back` and migrating again would then fail on "column already exists".
- Under `prisma migrate deploy` the same data rolled back cleanly: 0 `firm_id` columns, the `_prisma_migrations` row left unfinished. Prisma sends the file as one simple-protocol batch, which is one implicit transaction.
- So the comment at :64-65 ("psql and Prisma run a migration file statement by statement") is wrong for Prisma. The real deploy path (`start.sh:13`) is Prisma, so the harm is limited to psql runs (the suites, manual runs).

**m2 · Minor: a firm set on the migrating session is written into every existing row; the backfill skips those rows, and the stop message blames the data.**
- What I did: ran the migration with `PGOPTIONS="-c app.firm_id=<Sample-solo>"` on the two-firm copy.
- Why it happens: `current_setting` is STABLE, so `ADD COLUMN … DEFAULT` (:30-40) is applied once, as a fast default, to every existing row. The backfill touches only `firm_id IS NULL` (:70-73), so it skips those rows.
- Actual (with tasks): the run stopped, listing every Sample-firm task as "filing_id / item_id / stage_id names a row of another firm". The data was fine; the session setting was the cause.
- Actual (without tasks): the run stopped with Postgres's `case_team_member_case_id_firm_id_fkey` violation.
- It fails closed, so the walls are not breached. It only misleads whoever has to fix it. It needs a role- or URL-level `app.firm_id` on the migration runner. Earlier CS-W2 parts follow the same pattern.

**m3 · Minor (same as earlier parts, recorded for CS-W4): in replica mode a row can be moved under another firm's case.**
- What I did, as owner: `SET session_replication_role = replica`, then `UPDATE case_task SET case_id = <Sample-solo case>` → UPDATE 1, `firm_id` still Sample-firm. Moving `stage_id` and `filing_id` to the other firm's rows also went through.
- Why: replica mode switches off the foreign keys. The fill (:98-109) checks inserts only, and the fixed guard (:111-128) watches only `firm_id`.
- The comment at :20-21 says a change of case and firm together is the gap. In replica mode a change of case alone is a gap too.
- Same behaviour on parts already merged (`filing_item.case_id` moves the same way), and replica mode needs the owner or superuser. Not new; a reader of the claim at :20 should know.

## Judgement asked: a task naming a filing, item or stage of another case of the same firm
- Insert with case 1, case 3's filing and item, and case 1's stage → accepted.
- `UPDATE case_task SET filing_id = <case 3's filing>` → accepted.
- A stage from another case is refused by the existing `case_stage_ended` guard ("the stage is not this case's").
- The wall between firms holds: both cases are one firm's. Whether a task may point across cases is a question about the shape of the data, existed before this change and is outside this part. Not a finding.

## What held
- Insert fill, all four tables:
  - `app.firm_id` unset, `''`, or an explicit NULL (even with the session firm set to B) → the case's firm.
  - Upper-case and braced forms of the right UUID → accepted.
  - The other Sample firm, or an unknown UUID → `case_firm_fill` 23514.
  - Malformed `'abc'` or `' '` → 22P02 (refused, never stored).
- As `xr_app`: unset → filled; session firm B or an explicit firm B → refused.
- Replica mode: an insert naming firm B → refused (the fill fires ALWAYS). An insert under a missing case → the `*_firm_id_present` CHECK refuses it.
- Updates:
  - The firm changed alone, or case and firm together, as owner, as `xr_app` and in replica mode → `case_cases_firm_fixed`.
  - `SET firm_id = firm_id` → allowed, a no-op.
  - Case moved to another firm's case (normal mode) → refused by the composite key, or first by the existing once-per-role unique key.
  - Task filing moved to firm B's filing → `case_task_filing_id_firm_id_fkey`. Task stage moved to firm B's stage → `case_stage_ended`.
- Parents:
  - Changing the firm of the case, stage or filing → `case_firm_fixed` / `case_filings_firm_keep`.
  - Changing a case's id → refused (cascade into the frozen pin).
  - Changing a stage's id → cascades consistently (same firm).
  - Deleting a filing cascades to its task. Deleting a case cascades all four tables.
  - Deleting a stage that still has tasks → refused (its filing names it).
- Pin guard (`runtime_pin_frozen`, only on `pack_work_pin`):
  - Any other update is still refused, including `SET firm_id = firm_id` and `actor_id`.
  - The fill-from-empty path can no longer be reached, because the CHECK forbids an empty firm. It opens nothing.
  - In replica mode the guard was already origin-only before this change; nothing new.
- Migration on odd data:
  - A filing, item or stage of the other firm → stopped with the migration's words, naming the row; nothing filled.
  - A team member with a missing case → stopped ("no firm on its case").
  - A task with a stage from another case of the same firm → migrates.
- `prisma migrate diff` from the copy's database to `prisma/schema` → "No difference detected". The Prisma `String?` plus the CHECK are consistent.
- Suite `tests/check_csw2_cases.ts 4495 xr_studio_br_csw2c` → 20/20 passed.
- Real app on :4495:
  - Opened a Sample-firm case; added an officer (201); changed the representative with a non-English reason (200).
  - Opened a Sample-solo case.
  - A Sample-solo user on the Sample-firm case, and the Sample-firm admin on the Sample-solo case → 404 "No such case."
  - Afterwards, on the whole copy: `case_team_member` 8 rows, `pack_work_pin` 3, `case_participant` 15, each with 0 rows whose firm differs from its case's, 2 firms. `case_task` had 0 rows: the app makes a task only after a filing change, so tasks were exercised at the database only.

No Blocker or Major. All three Minors fail closed or need owner/superuser rights. m1 and m2 are about wording and recovery
when the migration stops; m3 is a gap earlier parts already have.

Verdict: Approve 9c8fe7a3be55880bb965ccb700c1de52f03ea792
