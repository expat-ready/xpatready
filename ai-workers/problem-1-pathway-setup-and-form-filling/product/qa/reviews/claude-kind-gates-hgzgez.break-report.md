# Break report: claude/kind-gates-hgzgez (CS-W4 part 1, R1.3 Walls between firms)

Breaker: Claude Code, adversarial pass. Scope: migration `20261206010000_shared__csw4_case_walls` (+ `rollback.sql`),
`tests/check_csw4_walls.ts`, `tests/check_pf12_walls.ts` changes. Method: scratch databases on 127.0.0.1:54329 built from every
migration (with and without this one, and with `rollback.sql` applied afterwards). Attacks ran as `xr_app` with `app.firm_id`
set to firm A (`…4401`) against firm B (`…4402`) rows. All values are Sample. Every scratch database was dropped. The API was
not exercised.

## Findings and status

| # | Severity | Finding | Status |
|---|---|---|---|
| M1 | Major | Any firm could attach the 36 reader-owned (BYPASSRLS) trigger functions to its own temporary table and read across the wall. `case_firm_fill` and `case_answers_firm_fill` even take the table name from the trigger's arguments (firm B's `firm_id` read; `c83_filing_insert_guard` showed a walled enum value in its error) | **Fixed** in 0c03b79 (EXECUTE revoked from PUBLIC; retested in runs 2 and 3) |
| M2 | Major | `fo_dup_live_party()` (FO-9b, person merge: the "names a merged-away record" guard), reader-owned and runnable by PUBLIC, builds `SELECT … FROM %I` from `TG_TABLE_NAME` with `pg_temp` on its search_path. A temporary table named like a walled table made it read that real row by id, and its uuid cast error showed any chosen column (`"Firm B Secret Client"`). Older than this PR, but it opened the 23 new walls | **Fixed** in 09ec912 (run 3 below) |
| m1 | Minor | `case_answers_firm_fill`'s "a parent this caller cannot see is refused" guarantee never switches on, because it now runs as BYPASSRLS. On the three unwalled answer tables, firm A can write an answer into firm B's client. Not a regression; the claim that the rules "hold as before" hides it | Open (not re-tested) |
| m2 | Minor | "Never deleted" covers direct statements only. `delete from runtime_case` (still on FIRM_ID_ELSEWHERE) of a firm-B case cascades to firm B's walled `review_round` and `case_milestone` rows. The PR body and the suite line should say so | Open (not re-tested) |

## Held (runs 1-2, summary)
* The direct walls on the 23 tables: read, update, delete, move and insert across firms are refused. No firm means nothing is
  read. `''` counts as no firm, and a firm id that is not a UUID raises an error. `ON CONFLICT DO UPDATE` and `MERGE` on B's id
  are refused or do nothing. `COPY TO` shows only A's rows and `COPY FROM` is refused. `SET ROLE xr_data` is refused. No view
  reads the 23 tables, and no grant includes TRUNCATE.
* After the M1 fix, these 72 attempts were all refused: `CREATE [CONSTRAINT] TRIGGER` on a temporary table with each of the 36
  functions. These channels were refused too: a rule, a wrapper function, `SET ROLE xr_staff_bypass`, `INHERITS`, `PARTITION OF`,
  `LIKE INCLUDING ALL`, `ALTER … OWNER`, `GRANT`. The app still works: inserts into `case_milestone` and `firm_case_counter`
  succeed, and their guards refuse bad writes.
* Rollback: the pre and all+rollback catalogue snapshots are identical in effect. The 35 acls are written out explicitly where
  main has NULL. `check_csw4_walls.ts`: 27/27 in run 1, 32/32 in run 2.

## Run 3: head 09ec912 (the M2 fix)

Scratch databases `brk3_pre` (without CS-W4), `brk3_all` (every migration) and `brk3_rb` (all + `rollback.sql`). Each was seeded
as the owner with firms A and B, a firm-B `party_profile` (display name `Firm B Secret Client`), a firm-B `fo_person`
(created_by `Firm B Secret Creator`), and a firm-A live person plus a firm-A merged-away person. All three were dropped
afterwards. **Verdict: M2 fixed. No new Blocker or Major. One Minor (m3, a gap in the test).**

**M2 repro and variants** (as xr_app, firm A). On `brk3_pre` and `brk3_rb`, all of these leak firm B's value in the cast error.
On `brk3_all`, every one is refused with "permission denied for function fo_dup_live_party":
`CREATE TRIGGER` and `CREATE CONSTRAINT TRIGGER` on `pg_temp.party_profile` (display_name) and on `pg_temp.fo_person`
(created_by); `EXECUTE PROCEDURE` syntax; an INSTEAD OF trigger on a temporary view; `SET ROLE xr_staff_bypass` and then the
trigger; calling the function directly; `GRANT EXECUTE … TO xr_app`. `ALTER FUNCTION … SECURITY INVOKER` gives "must be owner".
acl on all: `{xr_wall_reader=X, xr_studio=X}`, and `has_function_privilege` is false for PUBLIC, xr_app and xr_staff_bypass.

**FO-9b's guard still fires for the app** (`brk3_all`, the same as `brk3_pre`). As xr_app with firm A set in the transaction:
* a `fo_lead` insert naming the live person commits (`L-00001`);
* an insert naming the merged-away person, and an update of `possible_match_person_id` onto it, are both refused at commit:
  "fo_lead: … names a merged-away record (merged into …a1)" from `fo_dup_live_party()`;
* an update back onto the live person commits;
* with no firm set, the insert is refused by row-level security.

PostgreSQL checks EXECUTE when the trigger is created, not when it fires, so the revoke leaves the seven guarded tables working.

**Rollback: equivalent.** On `brk3_rb`, the acl is `{xr_wall_reader=X, =X}` against `{=X, xr_wall_reader=X}` on pre. Only the
order differs, and the xr_studio grant is removed. PUBLIC, xr_app and xr_staff_bypass can execute it again, as on main.

**Wider scan** (`brk3_all`). No plpgsql function owned by a BYPASSRLS or superuser role and runnable by xr_app or
xr_staff_bypass contains any `EXECUTE` statement (any form, trigger syntax excluded) and is SECURITY DEFINER. The only hits are
four `case_*_firm_follow` functions owned by xr_studio, and they are SECURITY INVOKER. The superuser-owned definer functions that
xr_app can run (`case_client_validate_link_check`, `case_review_filled_now`) are static and the same as before this PR.
`check_csw4_walls.ts`: 35 passed, 0 failed, including the new M2 line in both rounds and its planted fail.

**m3 (Minor, test gap). The M2 guard line is narrower than its name.** `check_csw4_walls.ts:189` only matches
`execute\s+(format|'|\$)` and only functions owned by `xr_wall_reader`. It would miss `EXECUTE v_sql` (built in a variable),
`EXECUTE concat(…)` or `EXECUTE (…)`, and a definer function owned by another BYPASSRLS role (`xr_staff_bypass`) or by the
superuser `xr_studio`. Nothing like that exists today (scan above), so it is a gap in the regression guard, not a hole. Also, the
planted probe (line 193) checks only xr_app, not xr_staff_bypass.

Status after run 3: M1 and M2 fixed. m1 and m2 open (Minor, not re-tested), m3 new (Minor).
