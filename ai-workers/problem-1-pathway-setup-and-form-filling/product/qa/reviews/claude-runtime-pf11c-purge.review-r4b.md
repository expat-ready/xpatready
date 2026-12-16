# Review r4b: claude/runtime-pf11c-purge (PF-11c part 2, the firm purge step: data erasure)

This is the diff-only review of the push made after my round 4 Changes (REVIEW.md §6, P-293). It reads only
`git diff 33be7debbd7946187c6f40fd0d64e66bea6ea565..20a5a17eb0358fe05dcca416d4a5ea83c5b3d99e`.
The tech lead (Lead 46) allowed round 4, and this is still its follow-up. This is a risky PR (§5): it erases data, it
changes a migration (a new SECURITY DEFINER function and changed triggers), and it touches a shared port.

**Summary: 0 Important, 2 Nit, 1 Pre-existing.**

Every round 4 Important is fixed at the root cause. The new `plat_firm_rows_left` function holds up under the attacks I
tried:
- injection through table and schema names;
- calls from another firm's scope, for a live firm, and as the bypass role;
- a table the reader cannot read;
- reads inside the purge's own transaction.

The trigger change is correct, and the new fail lines prove each fix through the app's own role.

## What I ran (head 20a5a17; PostgreSQL on 54329; isolated copy `r4rev_pf11d` on :4493; never :4400)
- `npx tsx --tsconfig api/tsconfig.json tests/check_pf11c_purge.ts`: **68 passed, 0 failed**, exit 0. It used its own
  database and dropped it. Log: `/tmp/claude-0/s/054472972947/scratchpad/r4b_suite.log`.
- Isolated copy `r4rev_pf11d` on :4493. I started it and stopped it in the same command, and its database was removed.
  Probes T1-T11: `/tmp/claude-0/s/054472972947/scratchpad/r4b_probe.sh`, output in `…/r4b_probe.log`.
- I did not re-run the four mutations in the PR body. I did not run `rds-shape-check.sh`, which the builder reports as
  all passed. I did not run prisma generate. I edited no code. I committed and pushed nothing, and posted nothing on
  GitHub.
- **Journey score: 8/10, carried over from round 1 (j_105, 23/24). Not re-run.** The diff changes no route and no
  screen.

## Round 4 findings, each checked
| Round 4 finding | Status | Evidence |
|---|---|---|
| I1: `leftRows` threw with production roles; the sweep stopped for every firm | **Fixed, root cause** | The read is `plat_firm_rows_left` (`migration.sql:78-111`): SECURITY DEFINER, owner `xr_wall_reader` (BYPASSRLS), search_path pinned, EXECUTE revoked from PUBLIC and granted to `xr_data`. `purge.ts:176-188` calls it once per firm and catches a failure, so that one firm counts as holding rows. The sweep can no longer throw out of its loop. Fail line `check_pf11c_purge.ts:350` runs as `xr_app` with `PURGE_KEPT_TABLES`; `:354` shows that `xr_app` still cannot read `plat_data_request` directly. T5: the bypass role (the sweep) gets `{}`, with no error |
| Nit 2: an id change frees a recorded firm's row | **Fixed** | `migration.sql:68`. Fail line `:338` |
| Nit 3: `firm_id::text` defeats the indexes | **Fixed** | `migration.sql:98-100`: a uuid `firm_id` is compared as uuid. Today there is no `firm_id` of another type (catalogue query in the probe) |
| (breaker's r4 M1: REPEATABLE READ race) | **Fixed** (I checked it because it is in this diff) | `migration.sql:45`: the record's check now writes the firm row (`SET updated_at = updated_at`), so a REPEATABLE READ session acting on its old snapshot fails to serialize. The only triggers this touch fires are the firm wall (`0_pf12_firm_first`). The status/id, key and country triggers are column-scoped and do not fire. T11: `updated_at` is unchanged after the insert. Fail lines `:367` (switch to ACTIVE, delete) |

## The new function, checked hard
- **Injection:** schema and table names go through `format('%I.%I')`. Column names are fixed literals. Values pass
  through `USING`.
  - T7: as the owner I created a table named `x"; drop table platform_firm; --` and a schema named `s.q`. Both were read
    and reported correctly, and `platform_firm` was untouched.
  - `p_kept` is only compared as text (`= ANY`) and never spliced into SQL.
- **Privilege leaks:** it returns table names only, never rows.
  - `xr_case_lookup` has no EXECUTE.
  - From another firm's scope (T2) it refuses: "only the session's own firm".
  - For a live firm (T4) it refuses: "only a closed (DELETED) firm".
  - The kept list is chosen by the caller (T6: a firm can pass every table and get `{}`). That gains the caller nothing,
    because only the purge code reads the answer, and it passes its own `keptTables`.
  - A session with no firm scope can ask about any closed firm (Nit 1).
- **The scope check:** `platform_session_firm()` reads `app.firm_id` (an empty value counts as none) from the session,
  and the SECURITY DEFINER context does not change that. `runFirm` (in firm scope) and the sweep (no scope) both pass.
- **Inside the purge's transaction:** the function is STABLE, so its EXECUTEs use the calling statement's snapshot. That
  snapshot includes the purgers' earlier deletes in the same transaction.
  - The suite proves both directions: a partial purger is caught (`rows_remain`, `:238`), and the full purge still ends
    `purged`.
  - Each table runs in its own exception block (a subtransaction), about 185 per call. That is acceptable.
- **A table it cannot read:** T8. A firm table with no explicit grant was still read, because the default privileges
  give `xr_data` (of which `xr_wall_reader` is a member) access to new tables. Where it really cannot read a table,
  `insufficient_privilege` counts that table as holding rows. This fails closed.
- **Rollback:** `rollback.sql:6` drops the function before the table. Nothing depends on it. Correct.

## Findings

### 1. Nit: any session with no firm scope can ask which tables still hold a closed firm's rows
- **Where:** `migration.sql:81`. The check accepts `platform_session_firm() IS NULL` for any `xr_data` member.
- **Bug class:** the bypass path is not tied to the bypass role.
- **Evidence:** T3. As `xr_app` with no `app.firm_id`, `plat_firm_rows_left('<closed firm>', '{}')` answers. It leaks
  table names only, and it needs raw SQL.
- **Fix:** allow the no-scope path only when the session's role is the bypass role, for example
  `current_setting('role') = 'xr_staff_bypass'` (WalledPool sets it, `firm-scope.ts:591`). Otherwise require the firm's
  own scope.

### 2. Nit: a firm_id column of another type makes the whole call fail, not just that table
- **Where:** `migration.sql:98-101`. Only `insufficient_privilege` is caught, so `firm_id = $1::text` on a bigint column
  raises 42883 and ends the function.
- **Bug class:** the error handler is too narrow.
- **Evidence:** T9, with a scratch table `r4_badtype (firm_id bigint)`. The function fails, `leftRows` catches the error,
  and the firm is blocked. That fails safe, and no such column exists today, but one odd table would block every firm's
  purge without naming itself.
- **Fix:** catch `OTHERS` in the per-table block and report that table as unreadable (`has := true`), or skip tables
  whose `firm_id` is neither uuid nor text when the catalogue is read.

### 3. Pre-existing: `xr_wall_reader` is a member of `xr_studio` (the owner and superuser role)
- **Where:** a role grant from before this PR (probe "memberships": `xr_wall_reader | xr_data,xr_studio`).
- **Bug class:** the definer role holds more privilege than it needs.
- **Why it matters here:** every SECURITY DEFINER function owned by `xr_wall_reader`, including the new one, runs with
  the owner's table rights (membership does not grant the superuser attribute). The new function is safe as written, but
  a later bug in any of these functions would have the owner's reach.
- **For a later row:** this PR does not cause it. Check whether the membership is needed, and if not, drop it in a
  PF-12 row.

## Records
- The PR body's answers to r4 I1, Nits 2 and 3, and the breaker's M1, m1 and m2 match the code and my probes.
- The Checks line says 68/68, which matches my run.
- The residual Question still stands and is stated honestly: a firm session can write a record and its line, the purge
  does not believe them, and the firm stays blocked and alerted.

## Questions (work this PR leaves out, P-582)
- Part 2b row (unchanged): kept or archived for `plat_legal_hold`, `plat_breach_notice` and `plat_support_session`;
  DELETE grants for the purgers of `plat_data_request` and `plat_support_session`; how a recorded firm with rows written
  after its purge is cleared (breaker's r4 m1).
- PF-12 row: Pre-existing finding 3.

Verdict: Approve 20a5a17eb0358fe05dcca416d4a5ea83c5b3d99e
