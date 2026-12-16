# Review r4: claude/runtime-pf11c-purge (PF-11c part 2, the firm purge step: data erasure)

Round 4, allowed by the tech lead (Lead 46) on head 33be7debbd7946187c6f40fd0d64e66bea6ea565. This round reads only the
diff from round 3's commit, `git diff 3a2cdcf771ce3a93296c8212064d73fc1d76646a..33be7debbd7946187c6f40fd0d64e66bea6ea565`
(P-277, diff only). It checks each round 3 finding (`…review-r3.md`, `…break-report-r3.md`) against the PR body's
answers. This is a risky PR (REVIEW.md §5): it erases data, it adds a migration with triggers, and it changes a shared port.

**Summary: 1 Important, 2 Nit, 0 Pre-existing.**

The design of the round 3 fix is right, and it fixes the root cause: "done" now depends on the data, not on a marker the
firm can write. The trigger fixes (DELETE/INSERT, FOR SHARE) and the catalogue fixes are correct. But the new data check
(`leftRows`) reads every firm table that is not kept. Two of those tables, `plat_data_request` and
`plat_support_session`, cannot be read by the app role or by the staff bypass role. With production's roles and kept
list, the check therefore throws. The suite does not see this because it connects as the superuser `xr_studio` and
counts every real firm table as kept (finding 1).

## What I ran (head 33be7de; port 54329 for PostgreSQL, isolated copies on 4490-4492; never :4400)
- The local cluster on 54329 was down (stale pid file), so I started the cluster only, with `pg_ctl … start`, as
  `start.sh` does. I did not start the app on :4400.
- `npx tsx --tsconfig api/tsconfig.json tests/check_pf11c_purge.ts`: **63 passed, 0 failed**, exit 0. It used its own
  database, `xr_studio_pf11cp_<pid>`, and dropped it at the end. Log: `/tmp/claude-0/s/054472972947/scratchpad/r4_suite.log`.
- I used three isolated copies, `r4rev_pf11` on :4490, `r4rev_pf11b` on :4491 and `r4rev_pf11c` on :4492. Each was
  started and stopped in the same command, and each database was removed. In them I ran:
  - catalogue and grant queries (`/tmp/claude-0/s/054472972947/scratchpad/r4_probe1.sql`);
  - trigger and privilege probes as `xr_app`, `xr_staff_bypass` and the owner (`/tmp/claude-0/s/054472972947/scratchpad/r4_probe2.sh`);
  - the real `FirmPurge.leftRows` with the production `PURGE_KEPT_TABLES`, once as `xr_app` and once as `xr_studio`
    (`/tmp/claude-0/s/054472972947/scratchpad/r4/left.mts`).
- I did not re-run the builder's mutations. I did not run prisma generate. I edited no code. I committed and pushed
  nothing, and I posted nothing on GitHub.
- **Journey score: 8/10, carried over from round 1 (j_105, 23/24). Not re-run.** This diff changes no route, no screen
  and no wording a user sees. Its changes sit behind CLOSURE_ARCHIVE, which is unset on a copy, so a journey cannot
  reach them. Round 3 gave the same reason.

## Round 3 findings, each checked
| Round 3 finding | Status | Evidence |
|---|---|---|
| r3 I1 / break r3 M1: the same writer forges the record's `firm.purged` line, and the purge answers "done" | **Fixed in design, at the root cause; broken with production roles, see finding 1** | `purge.ts:198` (runFirm), `:239-241` (sweep), `:136-138` (before the record). Fail lines `check_pf11c_purge.ts:238` and `:331` pass, but only as superuser, with every real table kept |
| r3 Nit 2 / break r3 M2b: delete the firm row and re-insert it ACTIVE | **Fixed** (one narrow path left, finding 2) | `migration.sql:56-64`, `:77`: the trigger fires on INSERT, on UPDATE OF status or id, and on DELETE. Fail line `check_pf11c_purge.ts:336` |
| break r3 M2a: two sessions race (switch back to ACTIVE, write a record) | **Fixed** | `migration.sql:43`: `FOR SHARE` makes the record's check wait for a pending switch and see its result. The opposite order also holds: the UPDATE takes its row lock, then waits, and the trigger's fresh read sees the committed record. Two-session fail line `check_pf11c_purge.ts:293` passes |
| r3 Nit 3 / break r3 m1: `firm_key`, other schemas, an empty catalogue read passing | **Fixed** | `purge.ts:155-160` takes `firm_id` or `firm_key` in every schema except the system ones. `:167` blocks when `audit_event` is missing from the result. Fail lines `check_pf11c_purge.ts:188` (`case_client_counter`) and `:196` |
| r3 Nit 4: `current_schema()` | **Fixed** | Same as the row above |
| break r3 m2 (capitalised table name; inheritance child) | Answered with a reason. **I accept it** | Neither exists today. Either case blocks the purge, which is the safe way to fail |
| break r3 m3 (a firm can lock itself in DELETED) | Answered: it is part of the residual Question. **I accept it** | PR body, Questions |
| r3 Records: the PR body's check count | Updated to 63/63. My run agrees | `pr-body.md:21` |

## Findings

### 1. Important: the new "no rows left" check throws with production roles, so every purge fails and one recorded firm stops the whole sweep
- **Where:**
  - `api/src/platform/firm-closure/purge.ts:174-184` (`leftRows` queries every firm table that is not in `keptTables`);
  - its callers: `:137` (before the record), `:198` (`recorded()`, inside the first transaction, outside any try)
    and `:240` (the sweep, under `asBypass`, before the loop over firms);
  - the test that misses it: `tests/check_pf11c_purge.ts:59` connects as `xr_studio`, a superuser, and `:111-112`
    puts every real firm table into `keptTables`.
- **Bug class:** the check needs a privilege its role lacks (and the test proves nothing about roles).
- **Evidence:**
  - On a fresh copy (`r4_probe1.sql`), 187 firm tables are not kept. Neither `xr_app` nor `xr_staff_bypass` holds SELECT
    on two of them, `plat_data_request` and `plat_support_session`.
  - `r4_probe2.sh` gives `permission denied for table plat_data_request` as `xr_staff_bypass`, and the same for
    `plat_support_session` as `xr_app`.
  - The real `leftRows`, with `PURGE_KEPT_TABLES`, as `xr_app` (the role `WalledPool` uses in a firm scope,
    `firm-scope.ts:577`, `:591`) gives `Raw query failed. Code: 42501 … permission denied for table plat_data_request`.
    As `xr_studio` it gives `[]`.
- **Effect in production:**
  - **The sweep:** as soon as any record has its line, whether a real purge or the forged one from r3 I1, `leftRows`
    throws inside `asBypass`. `sweep()` then rejects before its loop, so no firm is purged that day or on any later
    day. This breaks the sweep's own contract (`purge.ts:233`, "one firm's failure never stops the rest"). It also turns
    r3's forgery into a denial of service: one firm's forged record and line stop the purge for every firm.
  - **runFirm:** for a firm with a record, `recorded()` throws, so `runFirm` rejects. It gives no `blocked` result and
    raises no alert.
  - **The check before the record:** once part 2b names every table, every purge ends `PF-11c.purge_failed`, never
    `purged` and never `rows_remain`. This fails safe, but the PR's claim "rule 7 proven" (`purge.ts:136`, PR body) is
    not true with the real roles.
  - Today every firm is already blocked at `tables_uncovered`, so only the forged-record route reaches this now.
- **Fix (root cause):**
  - Read the remaining rows through a role that can read every firm table. For example, use a SECURITY DEFINER function
    owned by `xr_wall_reader` (BYPASSRLS) that returns, for a firm, the tables that still hold its rows, with SELECT
    granted to it on every firm table. Or grant SELECT on the two tables to the purge's bypass role and run the check
    under it.
  - A table that cannot be read must block that one firm (`PF-11c.rows_unreadable`, alerted). It must never throw out
    of the sweep.
  - Add a fail line that runs `leftRows` and `sweep()` with `PURGE_KEPT_TABLES` through the app's own pool and roles
    (`xr_app` in a firm scope, `xr_staff_bypass` in the sweep). That line fails at this head.
  - Add a mutation: drop the new grant or the function, and the line fails.
- **Or resolve it (§5)** with a one-line reason I would accept: the check is not yet reachable for a real purge. Even
  then, the sweep-wide throw on a forged record must be caught per firm, and the PR body must not say "rule 7 proven"
  until the line above passes with the real roles.

### 2. Nit: the stays-DELETED trigger checks only NEW.id on an id change, so an id change frees a recorded firm's row
- **Where:** `prisma/migrations/20261207060000_shared__pf11c_firm_deletion/migration.sql:62`.
- **Bug class:** the guard checks the new key and not the old key.
- **Evidence:** `r4_probe2.sh` T1b. As the owner, `update platform_firm set id = <new>, status = 'ACTIVE' where id = <recorded>`
  is accepted, and the record then points at a firm row that no longer exists. That is the same effect the new DELETE
  branch refuses. As `xr_app`, the firm wall refuses it (T1). So only a role that bypasses the wall can do this, and
  RESTRICT foreign keys stop it while any child row exists.
- **Fix:** on UPDATE, refuse when `NEW.id IS DISTINCT FROM OLD.id` and a record exists for `OLD.id`. Add one fail line.

### 3. Nit: `leftRows` compares `firm_id::text`, which defeats the firm_id indexes
- **Where:** `purge.ts:182` (`firm_id::text = any($n::text[])`).
- **Bug class:** a cast on the column prevents index use.
- **Effect:** each call scans about 185 tables in full. That happens inside the purge transaction, which has a time
  limit (`CLOSE_TX_TIMEOUT_MS`), and in every daily sweep, for every recorded firm, for good. As data grows, the purge
  can time out into `purge_failed`.
- **Fix:** compare `firm_id = any($n::uuid[])` when the column is a uuid, and keep the text form only for text columns.

## Records
- The PR body's answers to r3 Nit 2, M2a, Nit 3/4, m1, m2 and m3 are accurate. Its answer to r3 I1 / M1 describes the
  design correctly, but "rule 7 proven" is true only as superuser (finding 1).
- The residual Question is now stated plainly and honestly: the firm session can write the record and the line, and the
  purge does not believe them. I agree it belongs on the part 2b row, once finding 1 makes the data check run with the
  real roles.
- `rollback.sql` is unchanged in this diff. It still drops the trigger by name before its function, which is correct for
  the wider trigger.

## Questions (work this PR leaves out, P-582)
- Part 2b row: the grants for `plat_data_request` and `plat_support_session`. Whichever role reads them for the purge
  (finding 1's fix) needs SELECT. Their own purgers will need DELETE.
- Carried from round 3 (not new): whether `plat_legal_hold`, `plat_breach_notice` and `plat_support_session` are kept or
  archived as a floored class.

Verdict: Changes 33be7debbd7946187c6f40fd0d64e66bea6ea565
