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

## Breaker run 4 (d76ddfeacb)

Scope: Lead 34's split (CS-W2's firm-fill functions left SECURITY INVOKER, the 21 older guards moved to `xr_wall_reader` as
DEFINER with PUBLIC revoked), check_pf12_walls' `FIRM_FILL_INVOKER` / `OWN_DEFINER`, and the API fix-up (`Runtime.whole`, person-link
send order). Scratch databases `brk4_all` (every migration), `brk4_pre` (without CS-W4) and `brk4_rb` (all + `rollback.sql`).
I seeded them as the owner with firms A (`…4401`) and B (`…4402`): a case, stage, filing, filing_item, review_round, party,
answer_subject (`Firm B Secret Subject`), party_profile (`Firm B Secret Client`) and submission_group for firm B. Attacks ran as
`xr_app` with `app.firm_id` set to A. All values are Sample. All three databases were dropped. `check_csw4_walls.ts` at
d76ddfeacb: 37 passed, 0 failed. Commits after d76ddfeacb (139b396be9, b0725c65eb) change only docs. The working tree had
uncommitted edits to `check_csw4_walls.ts` and `check_pf12_walls.ts` from another session. I did not test them, and I did not touch them.
**Verdict: no Blocker or Major. Two new Minors (m4, m5). m1 is fixed. m2 is still open.**

| # | Attempt | Result | Severity |
|---|---|---|---|
| 1a | Attach `case_firm_fill('filing_item','id')` and `('answer_subject','id')` to a temporary table, then insert B's ids | `firm_id` stays empty. The INVOKER function reads as xr_app, so the wall applies | none |
| 1b | A temporary table named `filing_item` holding B's id with firm A, then `case_firm_fill` through another temporary table | Reads `public.filing_item` (pg_temp is last) and gets nothing | none |
| 1c | `case_answers_firm_fill('answer_subject','id')` on a temporary table; `client_canonical_answer` (not walled) naming B's subject (**m1 retest**) | Both refused: "answer_subject row is not found" (23503). **m1 fixed**: the fill runs as the caller again | none |
| 1d | `case_cases_party_firm_fill` on `pg_temp.party_relationship`; `case_party_index_on_profile` on a temporary table | The first returns B's firm, but from `party`, which is not walled and which xr_app can read directly. The second does nothing | none |
| 1e | `SET search_path = pg_temp, public` with a temporary `runtime_case` naming B's case under A, then insert into `case_milestone` | Refused by `case_firm_fill` (pinned search path) | none |
| 1f | Call the function directly; `ALTER FUNCTION … SECURITY DEFINER`; `SET ROLE xr_wall_reader` | "can only be called as triggers"; "must be owner"; "permission denied" | none |
| 1g | Reach an INVOKER fill through a definer context: is any reader-, superuser- or xr_case_lookup-owned definer writing to a table that carries one? | None. Of the definers that write, only `case_review_mark_fill` touches the case side, and it writes `case_review_fill_mark`, which has no triggers | none |
| 2 | Definer trigger functions on the 23 tables that `xr_app` or `xr_staff_bypass` can run | None. The 17 + 4 reader guards have acl `{xr_wall_reader=X, xr_studio=X}`; `case_review_mark_fill` has `{xr_studio=X}`; attaching it to a temporary table: permission denied | none |
| 3 | Functions with dynamic `EXECUTE` (any form) in public or case_lookup | 9 found. `fo_dup_live_party` (reader) cannot be run by either role. The other 8 are INVOKER and owned by xr_studio. 2 backfills are not runnable; the 6 runnable ones are `case_firm_fill`, `case_answers_firm_fill` and the four `*_firm_follow`, all running as the caller with `%I`-quoted arguments. No definer runnable by the app reads any of the 23 tables | none |
| 4 | Planted against check_pf12_walls' trigger query (`unguarded`) | See m3 (update) below | minor |
| 5a | `Runtime.whole` 409 against another firm's case | `reach` (runtime.ts:184) fails 404 before line 185 calls `whole`, for an officer of another firm and for a client who is not the case's. `reachByLink` runs only after the link guard. No 409 is reachable for a case the caller may not reach (code reading; the API was not run) | none |
| 5b | person-link send: is FIRM_CANNOT_SEND reachable before reach's 404? | No. `reach(…, false)` (person-link.ts:162) still does the 404 checks; `sendingFirm` (line 167) and then `whole` (line 168) come after | none |
| 6 | Rollback: snapshots of `brk4_pre` and `brk4_rb` compared (every public and case_lookup function's prosecdef, owner, proconfig, acl with NULL taken as its default; RLS and acl of every table; policies; triggers; schema acls) | Identical (1739 lines each). The 21 guards go back to xr_studio INVOKER with their old search path; `fo_dup_live_party` is runnable by PUBLIC again; CS-W2's functions are untouched | none |

**m4 (Minor, new with this PR): the INVOKER "same case" guards fail open behind the wall, and a reader guard then shows a firm-B value.**
`case_review_same_case` and `case_submission_same_case` (on check_pf12's `FIRM_FILL_INVOKER` list) refuse only when
`EXISTS (… WHERE id = NEW.x AND case_id <> NEW.case_id)`. Run as the caller, firm B's row is invisible, so they pass.
Repro on `brk4_all`: as firm A, insert `review_round_filing (case A, filing A, round_id = firm B's round, status 'sent')`.
The insert is refused by `c83_filing_insert_guard` (reader, DEFINER) with **"a one_step round cannot start a filing as sent"**.
That is firm B's round kind, and an id that does not exist gives "a \<NULL\> round". Trying each status gives the kind and the
round's existence for any firm-B round id. On `brk4_pre` the same insert is refused earlier, by `case_review_same_case`. The
write itself never lands: the composite keys `(round_id, firm_id)` and `(item_id, firm_id)` refuse it, and I checked this for
`sign_step` naming B's filing_item. `review_round_form` and `review_check` use the same pattern, and `c83_child_insert_guard`
gives one bit about B's `review_round_filing` status. The attacker needs firm B's UUID, and only an enum value leaks, so it is
Minor. But the reason the allow-list gives ("a caller never takes another firm's parent") does not hold for these two guards.

**m5 (Minor, same family as m2): an ON UPDATE CASCADE from a table without a wall rewrites a walled firm-B row.** Three
single-column keys from the 23 tables point at parents without a wall and have no firm-composite RESTRICT twin:
`submission_group.stage_id → case_stage`, `sign_step.copy_id → form_instance`, and `case_at_risk.case_id → runtime_case`
(`case_at_risk` has no composite key at all). Repro on `brk4_all` (I dropped the scratch copy's case_stage/filing CHECKs, which
my Sample rows did not meet): as firm A, `update case_stage set id = '…05ff' where id = <B's stage>`. Firm A sees none of B's
submission_group rows, yet the owner then finds **B's `submission_group.stage_id = …05ff`**. The cascade runs as the table owner,
skipping RLS, and the stage guards return early at trigger depth > 1. Like m2, the way in is that firm A can already write B's
rows in a table without a wall (`case_stage` is on FIRM_ID_ELSEWHERE). But "never updated" on the 23 tables covers direct
statements only, and the suite line should say so.

**m3 (update).** check_csw4's dynamic-SQL line now matches any `EXECUTE` (`\mexecute\M` once trigger syntax is removed). It
still checks only functions owned by `xr_wall_reader`, and the planted case still probes only xr_app. check_pf12's
`FIRM_FILL_INVOKER` / `OWN_DEFINER` match by name only. Planted on `brk4_all`, check_pf12's trigger query named none of these:
(P1) `case_review_mark_fill` given to xr_wall_reader with EXECUTE to PUBLIC; (P3) `case_firm_fill` with search path
`pg_catalog, public, pg_temp, evil` (the substring regex accepts it, so pg_temp is not last); (P4) an INVOKER `evil.case_firm_fill()`
that does nothing, attached to `sign_step`; (P5) `case_review_mark_fill` attached as a DEFINER to `sign_step`. (P2)
`case_firm_fill` made a DEFINER owned by the reader is not named either, because PF-12 treats reader definers as correct.
check_csw4 catches P1 (its `open` line) and P2 (its `invoker` line and the planted M1). P3 to P5 pass both guards. None of them
opens the wall: the policy still decides and the functions run as the caller. Only P1, P2 and P5 run as a definer, and only
P1 and P2 can be attached by the app. check_csw4's `invoker` line uses `'^case_(cases_|answers_)?firm_'`, so it misses
`case_review_same_case`, `case_submission_same_case`, `case_cases_party_firm_fill` and `case_party_index_on_profile` if any
of them becomes a reader definer. Minor (gaps in the guards, not holes).

**Held, noted for context (from before this PR, not findings here):** `xr_app` may `SET ROLE xr_staff_bypass` (BYPASSRLS),
and `xr_wall_reader` inherits the migration role (PF-12's design). So any reader-owned function whose SQL the caller could
steer has owner rights. That is why lines 2 and 3 matter, and both held. Foreign-key checks still show that a firm-B id
exists, as PostgreSQL row-level security always does.

Status after run 4: M1, M2 and m1 fixed. m2 open, m3 open (narrower), m4 and m5 new (Minor).
