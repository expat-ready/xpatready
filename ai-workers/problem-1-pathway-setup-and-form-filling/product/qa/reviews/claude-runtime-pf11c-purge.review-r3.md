# Review: claude/runtime-pf11c-purge (PF-11c part 2, the firm purge step: data erasure), fresh reviewer

Reviewer: a fresh reviewer (REVIEW.md §6, after the two-round limit). I had no earlier round on this PR. As the brief
asks, this is a diff-only review of `git diff 70e052478dce15bd6be5099cf22004ce22a1cfbb..3a2cdcf771ce3a93296c8212064d73fc1d76646a`:
the round-2 fixes and the records. Risky PR (REVIEW.md §5): it adds a migration and changes a shared contract (port).

**Summary: 1 Important, 3 Nit, 0 Pre-existing.**

Round 2's I1 and the break's M3 are closed at the root cause. The gate now checks which tables are covered, not which
module names are registered. The first route of M2r (mark DELETED, write a record, go ACTIVE again) is closed by the
new trigger. The second route of M2r is not closed. A firm session that writes the record can also write the record's
own `firm.purged` line, and the purge then answers "done" with no alert (finding 1). The PR body says this route is
"detected", and that claim is wrong.

## What I ran (head 3a2cdcf, port 54329 only, never :4400)
- `npx tsx --tsconfig api/tsconfig.json tests/check_pf11c_purge.ts`: **58 passed, 0 failed**, exit 0.
- `npx tsx --tsconfig api/tsconfig.json tests/check_pf12_walls.ts`: **111 passed, 0 failed**, exit 0.
- My own scratch database `xr_rev3_pf11cp` on 54329, built from every migration and dropped at the end. I did not
  touch `xr_studio_pf11cp_5675`, which another session owns. In it I ran catalogue queries, trigger attacks as the real
  `xr_app` role, and `/tmp/claude-0/s/054472972947/scratchpad/r3/forge.mts`. That script runs the real `FirmPurge` with
  the production `PURGE_KEPT_TABLES` and today's `platformPurger`.
- I did not run prisma generate. I edited no code and committed nothing except this file.
- **Journey score: 8/10, carried over from round 1 (j_105, 23/24). Not re-run.** This diff changes no route and no
  screen. It only changes a blocked reason on a path a copy cannot reach (CLOSURE_ARCHIVE is unset), so a journey run
  cannot exercise it.

## Earlier findings, each checked
| Earlier finding | Status | Evidence |
|---|---|---|
| r2 I1: the partial platform purger satisfied "platform" by its name | **Closed, root cause** | `purge.ts:94` and `:146-152`: the gate is table coverage. `platform-purger.ts:33` names only the tables it deletes. Fail line `check_pf11c_purge.ts:186-187` uses production's kept list and today's purgers, and shows `platform_staff`, `platform_office`, `platform_client_account`, `plat_task`, `money_*` and `case_*` blocking |
| Break r2 M3: the module list missed client money, the plat_ modules and others | **Closed, root cause** | The coverage is read from the catalogue at each run, so it does not depend on a list someone keeps. A new table blocks too (`:188-191`). 189 firm tables on a fresh database. Port rule 7 is checked at registration (`ports/firm-purge.ts:72-73`, contract `:38-39`) |
| Break r2 M2r, route 1: mark DELETED, write a record, go ACTIVE | **Closed** | `migration.sql:50-68`. As `xr_app` I tried a plain UPDATE and `INSERT … ON CONFLICT DO UPDATE SET status='ACTIVE'`, and both were refused ("stays DELETED"). Fail line `check_pf11c_purge.ts:274-275`. One theoretical bypass remains, in Nit 1 |
| Break r2 M2r, route 2: a record written before the purge for a really closed firm is taken as "done" | **Not closed: finding 1** | `purge.ts:155-160`, `:198-200` |
| r2 Nit (the contract fail line picks its case by position) | Answered in the PR body with a reason. I accept it | — |
| LR-138 (local date, not UTC day): the held line's key and the summary used the UTC day | Closed | `purge.ts:134`, `:181`, `:185` use `localDate(PURGE_ZONE, …)`, and the cron runs in the same zone (`:41`, `:218`). In production no held line exists yet, so the change of key format strands no line |

## The questions in the brief
- **Is the coverage query right?** Mostly yes.
  - **Partitions:** the query takes `relkind in ('r','p') and not relispartition`, so it sees the parent and not the
    children. A DELETE on the parent reaches every partition. That is right. Today there are 0 partitions.
  - **Other schemas:** only `case_lookup` and `extensions` exist besides public, and neither has a table with
    `firm_id`. `current_schema()` is still fragile (Nit 3).
  - **Firm columns not named firm_id:** one table, `case_client_counter`, carries the firm as `firm_key` and has no
    `firm_id`. The query misses it (Nit 2).
  - **Child tables without firm_id:** three point at firm tables (`platform_signup_pending`,
    `plat_data_request_event`, `plat_template_version_note`). All three use RESTRICT, so deleting the parent rolls the
    whole purge back and nothing is lost silently.
  - **Materialized views:** none hold `firm_id`. Two plain views do, and they hold no rows of their own.
- **Is the kept list right?** Yes, for what it holds.
  - `audit_event` (BR-1, BR-8), the deletion record itself, and `platform_session_revocation`. The last one keeps
    ended sessions ended and holds ids only.
  - The unit test's own "kept pass" (`check_pf11c_purge.ts:190`) is true by construction, because `uncovered()`
    already filters out kept tables. Its first half, the exact list, is what carries the test.
  - Part 2b must decide whether `plat_legal_hold` and `plat_breach_notice` are kept or archived as a floored class.
    Until it does, they block the purge, which is the safe way to fail. This is not a finding; it belongs on the part 2b row.
- **Can the trigger be bypassed?**
  - Not by UPDATE or upsert.
  - Yes by DELETE and then INSERT of the same id as ACTIVE, which `xr_app` may do (Nit 1). This only works when no
    RESTRICT child row exists: 40 foreign keys point at `platform_firm`, and a real firm has staff.
  - SECURITY DEFINER, owner `xr_wall_reader`, a pinned search_path and REVOKE from PUBLIC: all correct. The rollback
    drops the trigger and its function first. Correct.
  - No legitimate DELETED→ACTIVE path exists in `api/src`, so the trigger breaks no feature.
- **Is the residual Question stated honestly?** No: see finding 1.

## Findings

### 1. Important: the M2r route-2 "detection" can be forged by the same writer, so the purge still answers "done" with nothing purged and no alert
- **Where:**
  - `api/src/platform/firm-closure/purge.ts:155-160` (`recorded()`) needs only a line with `firm_id`,
    `action='firm.purged'`, `entity='plat_firm_deletion'` and `entity_key = record id`.
  - `purge.ts:198-200` makes the same check in the sweep.
  - PR body `claude-runtime-pf11c-purge.pr-body.md:48` and `:62` ("detected, not refused").
- **Bug class:** the proof can be written by the actor it is meant to catch (forgeable completion marker). The PR also
  makes a claim the tests do not prove.
- **What I did:** a firm was set to DELETED (a real close). Then, as `xr_app` with `app.firm_id` set to that firm, in one
  transaction:
  - `insert into plat_firm_deletion (…)` was accepted, because the firm is DELETED;
  - `insert into audit_event (…, actor 'system:firm-purge', actor_type 'SYSTEM', action 'firm.purged', entity 'plat_firm_deletion', entity_key '<record id>', firm_id …)`
    was accepted, because `aud_event_fill` checks only that the actor word matches the actor type, and the chain trigger
    gave it seq 1;
  - COMMIT.
- **Result:** `FirmPurge.runFirm` (with production's `PURGE_KEPT_TABLES` and `platformPurger`) gave `{"state":"done"}`
  with 0 alerts. That happened even though tables are uncovered, because the record check (`:75`) runs before the
  coverage check (`:94`). The sweep puts the firm in `done` the same way and never tries it again. The firm's live data
  is never purged, and the record cannot be changed or deleted.
- **Reachability:** the same as the break's route 2. It needs a firm-scoped database session for a closed firm. Sign-in
  refuses DELETED firms today, so there is no app path to this now. But this PR answers route 2 as fixed ("detected"),
  and the same actor defeats the fix with one more insert.
- **Fix: root cause, my recommendation, and small.** Make "done" depend on the data, not on a marker the firm can write.
  - When a record exists (`runFirm` `:75`, `:118`, and the sweep), also require that every table a registered purger
    names holds no row of the firm. Count them in the same transaction. If any row remains, the answer is blocked
    `PF-11c.record_without_purge`.
  - Apply the same zero-rows check after the purgers run, just before the record is written. Port rule 7 then becomes
    proven, not only declared: a purger that names a table but deletes only some of its rows is caught before the
    record, which cannot be undone, is written.
  - Add a fail line that writes both the record and the line as `xr_app`, and a mutation.
- **Or resolve it (§5)** with a one-line reason I would accept:
  - reword the PR body (`:48`, `:62`) to say "a firm-scoped writer can forge both the record and its line: neither
    refused nor detected";
  - have the tech lead accept that on the part 2b row, next to the existing "refuse at the database" Question.

### 2. Nit: a firm can delete its own platform_firm row and re-insert it ACTIVE, which the stays-DELETED trigger does not cover
- **Where:** `prisma/migrations/20261207060000_shared__pf11c_firm_deletion/migration.sql:68`. The trigger is only
  `BEFORE UPDATE OF status`.
- **Bug class:** the guard covers one write path (UPDATE) and misses DELETE and INSERT.
- **What I did:** as `xr_app` for a DELETED firm that has a record and no child rows: `delete from platform_firm …;
  insert into platform_firm (… status 'ACTIVE')`. Both succeeded (I rolled back).
- **Why only a Nit:** a real firm has staff and other rows, and 40 RESTRICT foreign keys then refuse the delete.
- **Fix:** fire the same function `BEFORE INSERT OR UPDATE OF status OR DELETE`. Refuse a DELETE, and refuse an INSERT
  whose status is not DELETED, when a record exists. Add one fail line.

### 3. Nit: the coverage query misses a firm column that is not named firm_id (case_client_counter.firm_key)
- **Where:** `purge.ts:147-149`.
- **Bug class:** the completeness query is keyed on one column name.
- **What happens:** `case_client_counter (workspace_id, firm_key, next_value)` holds one row per firm and is never
  counted. It holds a number only, with no personal data, so the effect is small. But the comment at `:7-10` promises
  every table holding a firm's rows.
- **Fix:** either add a `firm_key` arm to the query, or say in the comment that it is excluded and why.

### 4. Nit: the coverage check passes when the catalogue query finds no tables (current_schema())
- **Where:** `purge.ts:148` (`n.nspname = current_schema()`) and `:150-151`.
- **Bug class:** the gate passes when its input is empty, and it is tied to search_path.
- **What happens:** if the app role's search_path ever resolves to another schema, the query finds no table, and the
  empty result means "every table covered". The gate is then open.
- **Fix:** query every schema that is not a system schema, or refuse when `audit_event` (a table always present) is
  not in the result.

## Records
- The PR body's Checks line (`pr-body.md:21`) still says `check_pf11c_purge.ts` 55/55. The file now has 58 lines. Update
  the count when the body is next edited. This is not a finding.
- The PR body's answers to r2 I1, M3, route 1 of M2r and the r2 Nit are accurate. Its answer to route 2 is finding 1.

## Questions (work this PR leaves out, P-582)
- Part 2b row: whether `plat_legal_hold`, `plat_breach_notice` and `plat_support_session` are kept (added to
  `PURGE_KEPT_TABLES`) or archived as a floored class. Until that is decided, they block the purge, which is the safe way
  to fail.
- The builder's residual Question (refuse at the database by writing the record as the bypass role) still stands. If
  finding 1 is fixed by the zero-rows check, detection is real and that Question can wait for part 2b.

Verdict: Changes 3a2cdcf771ce3a93296c8212064d73fc1d76646a
