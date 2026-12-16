# Review: claude/runtime-pf11c-purge (PF-11c part 2, firm purge after closure + QA-801), round 2

Reviewer: the same independent reviewer as round 1. Round 1 was on `f8f46e37c55c332822e3634cb3ff129485cae392`. This round reads only `git diff f8f46e3..70e052478dce15bd6be5099cf22004ce22a1cfbb` (REVIEW.md §6.2). The next commit, `63fc6b0563`, changes only `product/qa/reviews/` (records), so it is not reviewed.
Risky PR (REVIEW.md §5): it adds a migration and a shared contract (port).

**Summary: 1 Important, 1 Nit, 0 Pre-existing.**

Six of the seven round-1 findings are fixed at the root cause. I1 (the deletion record is final) is fixed for three of the four modules, but not for the platform's own tables. The required-module list checks a module's name, and today's partial `platformPurger` already registers the name `platform`.

## What I ran (at 63fc6b0563, the same code as 70e0524)
- `run-suites.sh --only "check_pf11c_purge.ts check_pf12_walls.ts"`: **PASS 55/55** and **PASS 111/111**.
- `PGBIN=/usr/lib/postgresql/18/bin bash prototype/studio/tools/rds-shape-check.sh 15462` (RDS-shaped cluster, non-superuser migrator): **all passed**. Round 1's break run of the same check failed with 42501 at this migration.
- **Journey score: 8/10, carried over from round 1 (j_105 on an isolated copy, port 4436, 23/24).** I did not run it again. This diff changes no route and no screen. It adds one more blocked reason (`PF-11c.modules_missing`) on a path a copy cannot reach (CLOSURE_ARCHIVE is unset). The one missing line, W5's end-to-end close and purge, is still untestable on a copy, and that is not this PR's fault.

## Round-1 findings, each checked
| Round 1 | Status | Evidence |
|---|---|---|
| I1: the record is final, so a module that registers later never purges | **Partly fixed, still open: see finding 1** | `purge.ts:46`, `:88`; fail line `check_pf11c_purge.ts:180-181` |
| I2 / break M1: the 35-day check depends on the session zone | Fixed, root cause | `migration.sql:28` uses `interval '840 hours'`, the same 35 × 86,400,000 ms as `backupExpiresAt` (`purge.ts:42`). New lines: Toronto pass across the March change, one hour short fails (`check_pf11c_purge.ts:262-264`) |
| I3 / break m3: the contract reads firmId, the step reads firm_id | Fixed, root cause | The step uses `keptRowFirm` (`purge.ts:49`, `:143`). The contract case reads `firm_id ?? firmId` (`firm-purge-port.contract.ts:75`). A row with no firm fails too, and port rule 3 says so (`ports/firm-purge.ts:12-13`). Lines: contract fail (`:125-128`), step fail for another firm's row and for a row with no firm (`:183-188`). Each checks that nothing is archived or removed |
| Break B1: the migration fails on an RDS-shaped cluster | Fixed, root cause | `migration.sql:47-52` uses the same GRANT/REVOKE CREATE pair as `20261205223000_shared__pf117_account_manager:84-97`. rds-shape-check passes (above) |
| Break M2: a live firm's own session can write its record | Fixed, root cause | The insert branch of `plat_firm_deletion_final` (`migration.sql:41-45`) needs `platform_firm.status = 'DELETED'`. It runs as xr_wall_reader (BYPASSRLS, SELECT granted, PF-12 `20261116013000:8,128`), and the trigger now also fires on INSERT (`:53`). Fail line as the real `xr_app` (`check_pf11c_purge.ts:258-260`) |
| Break m2: a key with '..' is accepted | Fixed | `migration.sql:21`; fail line `:265-266` |
| Nits 4-6 / break m1 | Answered with a reason in the PR body; I accept them | — |

New code in the diff that I checked and found sound:
- **Trigger order.** `0_pf12_firm_first` fires before `1_…final`, and both BEFORE triggers run before the CHECK. So the edited "facts" fail lines set B to DELETED inside a transaction that is rolled back. They still fail on `plat_firm_deletion_facts`, not on the new guard. That edit is needed and correct.
- **REVOKE ALL ON FUNCTION … FROM PUBLIC.** PostgreSQL checks EXECUTE on a trigger function only when the trigger is created, never when it fires. The xr_app line proves the guard still fires for the app role.
- **Concurrency.** The purge's own insert runs under the `platform_firm … for update` lock, so the status the trigger reads cannot change under it.
- **What the guard leaves open.** A DELETED firm's own session could still write its record. Part 1 ends staff sessions at the close and refuses client sign-in, so no such session exists. This is not a finding.

## Findings

### 1. Important: I1 is fixed only by module name, so the platform's remaining tables can still be purged "for good" too early (I1, round 1, still open)
- **Where:** `api/src/platform/firm-closure/purge.ts:46` (`PURGE_REQUIRED_MODULES = ["platform", "front-office", "client-portal", "case"]`) and `:88` (the check is `p.module === m`); `platform-purger.ts:4-11`, `:31` (`module: "platform"`).
- **Bug class:** completeness gate checks the name, not the coverage.
- **What happens:**
  - `platformPurger` already registers as `platform`, but by its own comment (`platform-purger.ts:5-11`) it does not cover `platform_staff`, `platform_office`, `platform_client_account`, the guarded tables (web address, terms, support, storage mark, limit and subscription changes, person exports), the staff-only tables, or `our_billing`.
  - The PR's own part 2b plan puts (c), the platform's restricted tables, **last, after every other module's purger**.
  - So once the front-office, client-portal and case purgers have merged, the gate opens. A firm purged before (b) and (c) land gets its final record and `firm.purged` line, and keeps its people, offices, client accounts and guarded platform rows for good.
- **Why it matters:** the PR body's answer ("I1 makes this safe meanwhile: no firm is purged until all four have registered") is a claim the tests do not prove. The fail line (`check_pf11c_purge.ts:180-181`) only shows a missing name.
- **Reachability:** the same as round 1's I1. There is none today (no archive or full export is wired), but the first environment that wires both during part 2b reaches it.
- **Fix:** one line. Add a required name that only the finished platform purge registers, for example `"platform.accounts"`, registered by part 2b (c). Or split the purger so that `platform` is registered only when (b) and (c) are covered. Update the "required pass" line to name it.
- **Or resolve it (REVIEW.md §5)** with a one-line reason the tech lead accepts, plus the part 2b backlog row carrying: "PURGE_REQUIRED_MODULES gains the platform's (b)/(c) entry before any other module's purger merges".
- **Fix type:** this round fixed the symptom for the three named modules. The root cause (a name is not proof of coverage) remains for the platform.

### 2. Nit: the new contract fail line can pass for the wrong reason
- **Where:** `tests/check_pf11c_purge.ts:126-128`.
- **Bug class:** test may pass for the wrong reason.
- **What happens:** the line picks the case by position (`purgerCases(...)[2]!`) and counts any thrown error as the wanted failure (`.then(() => false, () => true)`). A seed error, or the cases being reordered, would also show PASS.
- **Fix:** find the case by its name ("kept answers only rows of that firm…"), and match the error text "no row of another firm".

## Questions (work this PR leaves out, P-582)
- Round 1's questions still stand: the part 2b backlog row, PF-27's closed-lock clock, and a test of the sweep's own purge path. Finding 1's condition belongs on the part 2b row.

Verdict: Block 70e052478dce15bd6be5099cf22004ce22a1cfbb
