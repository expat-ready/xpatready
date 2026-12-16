# Break report r4b: PF-11c part 2 (closed firm's data purge, back end), 20a5a17

Branch `claude/runtime-pf11c-purge`, PR #5609. Follows `…break-report-r4.md` (Block 33be7de: B1, M1, m1, m2). Diff attacked: 33be7de..20a5a17.
Code: the working tree at 20a5a17eb0358fe05dcca416d4a5ea83c5b3d99e. Database: my own isolated copy `r4brk_a` on :4497 (`tools/isolated.sh`), started and
stopped in the same command for every run. Port 4400 never used. No product code changed, nothing committed or pushed, no prisma generate.
Scripts and logs in `/tmp/claude-0/s/054472972947/scratchpad/r4brk/`: `app4.mts` + `app.sh` (the app's own `Db` = `xr_app` behind the walls),
`race.sh` (now 9 cases), `probe4.sql`, `probe5.sh`, `probe6.sql`, `r4b-probe.log`, `suite-b.log`.

## Round 4 findings re-run
| # | Round 4 | At 20a5a17 | Status |
|---|---|---|---|
| B1 (a) | A forged record + line made `sweep()` throw `permission denied for table plat_data_request`, so firm B was never reached | `app.sh prodforge`: `sweep` → `{"purged":0,"held":0,"blocked":2,"failed":0}`. A → `blocked record_without_purge`, B → `blocked no_closure_copy`, and both are alerted. Nothing throws | Fixed |
| B1 (b) | With the two unreadable tables named by a purger, every purge ended `purge_failed` | `app.sh fillnamed`: `purged`, the firm's rows gone, record written, no alert | Fixed |
| M1 | REPEATABLE READ: a live firm with a record (3 cases) | All three now end `could not serialize access due to concurrent update` and `DELETED records=1` (`race.sh`) | Fixed |
| m1 | A row written after the purge leaves the firm blocked for good | `app.sh fill`: unchanged. The stray row → `record_without_purge` on every run (3 alerts), and the row stays | Open, see m1 below |
| m2 | The suite could not show B1 or M1 | New checks: through `xr_app` with the production kept list, and REPEATABLE READ for both the switch and the delete. 68 passed, 0 failed (`suite-b.log`) | Fixed |

## Attacks on the new code
**Races** (`race.sh <uuid> <case>`; the firm starts DELETED; both sessions run as `xr_app` in the firm's scope). Every case holds:
| Case | Result |
|---|---|
| `rc-record-first` | Refused, "stays DELETED" |
| `rr-switch-late`, `rr-record-first`, `rr-delete-reinsert` | Serialization failure; the firm stays DELETED with its record |
| SERIALIZABLE: `ser-switch-late`, `ser-record-first`, `both-ser` (both sessions SERIALIZABLE) | Serialization failure; DELETED with its record |
| `switch-first-rr`: the switch to ACTIVE is pending, then the record is written in REPEATABLE READ | The record's own UPDATE fails to serialize: `ACTIVE records=0` |
| `id-change` on a recorded firm, as `xr_app` | Refused |
| `update … set id = gen_random_uuid(), status='ACTIVE'` on a recorded firm | Refused, "its id is kept" (suite) |

**The record's UPDATE** (`probe4.sql` P8):
- `updated_at` is unchanged, and no `module_event` row is written.
- Of the 4 triggers on `platform_firm`, none fires on an `updated_at`-only update except `platform_firm_first`, which passes.
- Changing other columns of a recorded firm, such as `operating_name`, still works.

**`plat_firm_rows_left` misused** (`probe4.sql`):
- P1: `xr_app` in live firm A's scope, asking about closed firm C → refused, "only the session's own firm".
- P2: asking about its own live firm → refused, "only a closed (DELETED) firm". In `leftRows` that firm counts as unread and is blocked alone (suite).
- P5: a NULL kept list → no table is skipped. That fails closed.
- `xr_wall_reader` can read all 190 firm tables (`probe6.sql`), so no table falls into "cannot read" today.
- The function body uses `format('%I.%I')` with `USING` parameters, a pinned search_path, and EXECUTE revoked from PUBLIC. It is granted to `xr_data`, so `xr_app` and `xr_staff_bypass` reach it.

**Kept-list games:** the list is the caller's argument.
- A caller passing every table name gets `{}` (P3b).
- The firm's own session cannot change what the sweep or `runFirm` pass (`this.d.keptTables`).
- So a forged pair with the firm's rows left is still blocked (prodforge above).

**The sweep under the bypass role:** in `asBypass`, `platform_session_firm()` is NULL, so the function answers. A failed read blocks only that firm, logged as `firm_purge_rows_unread`.

**rollback.sql** (`probe5.sh`, as superuser on my copy):
- It runs cleanly. Afterwards `plat_firm_deletion`, `plat_firm_rows_left` and the trigger are all gone.
- `prisma migrate deploy` then re-applies, and the function is again owned by `xr_wall_reader`.

## Findings

### m1 minor (open from r4 m1, and r3 m3): a firm with a record can never be purged again
- (a) A row written for the firm after its purge: `app.sh fill` → `blocked PF-11c.record_without_purge` on every run, and the row is never removed.
- (b) The firm's own session can still set itself DELETED and write its own record. Its data then stays, with a daily alert, because `runFirm` never runs the purgers once a record exists (`purge.ts:81-82, 91`).
- This fails closed and is alerted, so it is not Major. The fix is a design choice: re-run the purgers for an "unproven" record, or say in the alert what to do.

### m2 minor: the daily "rows left" check grows with every purged firm and scans unindexed tables
- `sweep()` calls `plat_firm_rows_left` once for every firm that has a record and its line, every day, for good (`purge.ts` sweep, `lined`). Each call checks 190 tables.
- 9 firm tables have no index led by `firm_id` or `firm_key` (`probe5.sh`): `runtime_case`, `party_profile`, `case_stage`, `firm_case_counter`, `case_client`, `case_client_counter`, `case_note`, `plat_data_request`, `plat_banner_dismissal`.
- The function's `firm_id = $1 OR firm_key = $2` cannot use an index unless both columns are indexed. So each purged firm costs a full scan of the case tables, every day.
- One call took 9.8 ms on the near-empty copy (P7). At scale it is O(purged firms × case rows).
- Suggested: check only firms not yet confirmed. Or keep "done" once proven at purge time, and check again only for a record written outside the purge.

### Note (not a finding): a firmless `xr_app` session can ask about any closed firm
- With `app.firm_id` empty, the function says whether a firm id is DELETED (an error otherwise) and which tables still hold its rows (P3). P4: a session that sets `app.firm_id` itself gets the same answer.
- Both need raw SQL as `xr_app`, which can already set `app.firm_id` and read the firm's rows directly. That is the existing wall model, not this diff.

## What held
B1 (a and b), M1 in REPEATABLE READ and SERIALIZABLE (9 race cases), the id change, the new suite checks (68/68), the record's UPDATE side effects,
the function's scope checks, kept-list misuse, the sweep under bypass, and rollback.sql with re-deploy.

Verdict: Approve 20a5a17eb0358fe05dcca416d4a5ea83c5b3d99e
