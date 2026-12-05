# Break report: claude/kind-gates-hgzgez @ 5af0d46135 (CS-W4 part 1, R1.3 Walls between firms)

Breaker: Claude Code, adversarial pass, 5 Dec. Scope: migration `20261206010000_shared__csw4_case_walls` (+ `rollback.sql`),
`tests/check_csw4_walls.ts`, `tests/check_pf12_walls.ts` changes. Method: two scratch databases on 127.0.0.1:54329 built from
every migration (`brk_csw4_pre` without this migration, `brk_csw4_all` with it), plus `brk_csw4_rb` = all + `rollback.sql`.
Attacks run as `xr_app` with `set_config('app.firm_id', <firm A>, true)` in a transaction. Firm A = `…4401`, firm B = `…4402`
(Sample). All scratch databases were dropped. The API was not exercised: the database told the whole story.

**Verdict: no Blocker. One Major (a new wall bypass that comes from the owner move), two Minor. The direct walls hold.**

## Major

**M1. Any firm can reach across the wall by firing the reader-owned trigger functions from its own temporary table.**
CS-W4 moves 36 trigger functions to `xr_wall_reader` (BYPASSRLS) as SECURITY DEFINER. Their access lists stay NULL, so PUBLIC can
EXECUTE them. `xr_app` has TEMP on the database, so it can attach any of them to a temporary table it owns, and they then run
as the reader with no wall. Two of them take the table name from the trigger's own arguments (`case_firm_fill`,
`case_answers_firm_fill`: `EXECUTE format('SELECT firm_id FROM %I WHERE id = $1', TG_ARGV[0])`), so `xr_app` chooses which
walled table they read. This reaches PF-12's tables too, which is new: on main the same function ran as the caller and saw nothing.
Repro (as xr_app, firm A; `…d1` is a firm-B `fo_person` row, `…c1` a firm-B `review_round` row with kind `reapprove`):
```sql
begin; select set_config('app.firm_id','00000000-0000-4000-8000-000000004401',true);
select count(*) from fo_person where id='…d1';                          -- 0 (the wall holds directly)
create temp table p1(id uuid, firm_id uuid);
create trigger t before insert on p1 for each row execute function public.case_firm_fill('fo_person','id');
insert into p1(id) values ('…d1'); select firm_id from p1;               -- …4402: firm B's row exists, and its firm
create temp table p2(round_id uuid, status text, opened_by text);
create trigger t before insert on p2 for each row execute function public.c83_filing_insert_guard();
insert into p2 values ('…c1','sent',null);
-- ERROR: review_round_filing: a reapprove round cannot start a filing as sent   (firm B's walled value, in the message)
```
On `brk_csw4_pre` the first probe returns NULL (the function ran as the caller). The second probe also answers there, but only
because review_round was not walled yet. Other guards can be used the same way as yes/no tests on walled rows, for example
`case_at_risk_check_insert` (does a case_milestone with this id, case and due date exist?) and `c83_form_guard` (does a
validated_copy with this sha256 exist?). I found no write path: `case_review_mark_fill`, the one reader function that writes,
keeps its EXECUTE grant to its owner only. What leaks is limited to row existence, firm_id and the enum values shown in error
messages, and the attacker needs SQL as xr_app. That is the threat the wall is there to stop, hence Major. The same class
already exists for PF-12's own reader functions (about 100 on main with PUBLIC EXECUTE, none taking a table name as an
argument). `check_csw4_walls` and `check_pf12_walls` never test this channel. Possible remedies, for the owner to choose:
REVOKE EXECUTE … FROM PUBLIC on reader-owned trigger functions (PostgreSQL checks EXECUTE when the trigger is created, not when
it fires), and/or REVOKE TEMP ON DATABASE FROM PUBLIC; then add a probe for it. File: `migration.sql` lines 38-52 (`$readers$`).

## Minor

**m1. `case_answers_firm_fill`'s own guarantee is cancelled without comment.** Its body says a parent "this caller cannot see
(another firm's, once row-level security is on: break r1 M1) is never taken … refused". `answer_subject` is now walled, but the
function runs as BYPASSRLS, so the caller sees every firm's subjects. On the unwalled `client_canonical_answer`,
`client_fact_record` and `client_group_answer`, a firm-A session that names `firm_id` = B and a firm-B `subject_id` writes an
answer into firm B's client. This is not a regression: on main answer_subject was unwalled and the same insert worked. But the
PR's claim that the rules "hold as before" hides that the break-r1-M1 defence never switches on. Fix it when those three tables
are walled, and record it in the allow-file row.

**m2. The "never deleted" claim covers direct statements only.** As firm A: `delete from runtime_case where id = <firm B case>`
→ DELETE 1. The ON DELETE CASCADE foreign keys run as the owner and ignore the wall, so firm B's walled `review_round` and
`case_milestone` rows go with it (owner count 1|1 → 0|0). Also verified: `c83_no_delete` and `case_milestone_refuse_change`
let a cascade through by design. The cause is runtime_case staying on FIRM_ID_ELSEWHERE, which is known and out of this row's
scope. The PR body and the suite's "neither firm deletes the other's row" line should say so, so that nobody reads the 23 tables
as delete-proof.

## Held
* `check_csw4_walls.ts`: 27/27 on a fresh run (both rounds).
* Read, update, delete, move and insert across firms on the 23 tables are refused (sampled again by hand on sign_step).
* No firm: nothing read; `app.firm_id = ''` is read as no firm. A firm id that is not a UUID raises an error, it does not open.
* `INSERT … ON CONFLICT (id) DO UPDATE` aimed at firm B's id: "violates row-level security policy (USING expression)", B's row
  unchanged. `ON CONFLICT DO NOTHING` gives `INSERT 0 0`, a yes/no on whether the id exists. That is standard PostgreSQL and the
  same as the primary-key error. The ids are random UUIDs.
* `MERGE … WHEN MATCHED UPDATE` on B's id: MERGE 0. `COPY … TO` shows only firm A's rows. `COPY … FROM`: "not supported with
  row-level security".
* `SET ROLE xr_data`: refused. No view or materialized view reads the 23 tables. No grant includes TRUNCATE (`xr_data=arwd`).
* No non-trigger SECURITY DEFINER function that xr_app can EXECUTE reads any of the 23 tables (pg_proc scan).
* Trigger order: `0_pf12_firm_first` fires first on all 23. On the real tables, `case_firm_fill` and the composite (x, firm_id)
  foreign keys refuse naming a firm-B parent before any guard that reveals values runs. No error message on the real tables
  showed another firm's value.
* Rollback: catalogue snapshot (pg_proc owner/prosecdef/proconfig/proacl, pg_class relrowsecurity/relforcerowsecurity/relacl,
  pg_policies, pg_trigger) of pre vs all+`rollback.sql`, sorted: **identical**. That includes `case_review_mark_fill`'s
  SECURITY DEFINER and its access list, the search_path values that were different (`pg_catalog` only, or `pg_catalog, public`),
  and the PF-12 functions it leaves with the reader. Pre vs all: 164 lines differ, all of them expected.
