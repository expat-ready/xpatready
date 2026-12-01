# PF-26 part 2 (one person's data export): round 8, re-stamp review (diff only)

PR expat-ready/xpatready#3733 · fresh reviewer, asked by the tech lead · diff `02884a714..29ea38783` only (P-277, P-293: round 2 and later are diff only; root REVIEW.md §6).
Round 7 approved 02884a7145d882813e0933f1e5d3698458dcdb5b. This push is the one commit 29ea38783.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

## What the diff is

3 files changed, 2 lines added, 2 removed:
- `prisma/migrations/20261130045100_platform__pf26_person_export/migration.sql` is moved to `prisma/migrations/20261201014200_platform__pf26_person_export/migration.sql` (100% similarity).
- The folder name is updated in `prisma/schema/platform.prisma:530` and `api/src/platform/MODULE.rows/PF-26.md:3` (comments only).

## Checks

1. **The SQL is unchanged.** `cmp` of the old and new blobs passes, and both have the same blob id: `59a498f65a8d9eba4d36d6262750fbbc1d2b90b1`.
2. **The stamp is in order.** After `git fetch origin main` (main at 2af105e5f), `python3 -I …/product/tools/migration-slots.py check origin/main..HEAD` exits 0: `PASS migration slots: 1 new migration(s) against main's newest 20261130215300 (20261201014200_platform__pf26_person_export)`.
3. **It comes after #3815.** #3815's `20261130215300_platform__pf4bs_sign_in_lookup` is now merged on main and is main's newest migration. This PR's 20261201014200 runs after it.
4. **Main's new migrations do not clash with this one.** These main migrations come after 20261127005100 and now run before this one: 20261127014900 pf22a_custom_fields, 20261130045200 pf29a_plat_task, 20261130100000 pf10b_undo, 20261130131500 r160_trust_request_prepared, 20261130142900 aud3b_support_session, 20261130211100 pf29d_task_rules and 20261130215300 pf4bs_sign_in_lookup. I searched each one:
   - None of them uses the names `pf26_*`, `PlatformPersonExportState`, `platform_person_export` or `agent/data-export`.
   - None changes default privileges. None changes grants on xr_data, xr_app or xr_wall_reader in a way this migration relies on. They do the following, all on their own objects:
     - Each takes CREATE on public back with `REVOKE CREATE ON SCHEMA public FROM xr_wall_reader` (PF-8b F4, the RDS rule). This PR grants and revokes it again around its own hand-over (migration.sql:66, :78), so this PR does not depend on their state.
     - pf22a and pf29a take DELETE and TRUNCATE on their own tables back from xr_data.
     - aud3b does `REVOKE ALL ON plat_support_session FROM xr_data`, only on its own table.
     - pf4bs grants EXECUTE on its own function to xr_app and xr_staff_bypass.
   - Neither `platform_firm_first` nor `platform_session_firm` is redefined. The new migrations only use them in their own policies and triggers (`0_pf12_firm_first`).
   - **Role rows:** the new migrations only INSERT into `platform_role_permission` (pf22a: `agent/custom-field:manage`) and `plat_system_role_permission` (aud3b). There is no UPDATE or DELETE. The `agent/data-export:request` seed comes from 20261114015002_pf3_platform_tables, which this push does not touch. So this migration's check that the key and its 3 role rows exist (migration.sql:85-89) still holds.
   - aud3b's `pg_class` loop only works on its `walls` array (`plat_system_role_permission`). It does not reach `platform_role_permission` or this PR's table.
   - pf10b's only DROP is its own `plat_import_row_outcome_shape` constraint.
5. **No old references left.** `git grep 20261130045100` at the new head finds nothing in `prototype/` or `product/tools/`.

## The builder's test results (not re-run)

The builder merged this head with origin/main locally, did not push, and ran 8 test files: check_pf26_person_export 32/0, check_pf26_person_export_port 23/0, check_fo9b_merge 88/0, check_pf21d_fo_eraser 50/0, check_pf3_platform_schema 75/0, check_pf12_walls 110/0, check_pf6b_permission_rules 42/0 and check_features_registry 27/0. All exited 0.

I did not re-run them. The SQL is byte-identical to the SQL approved in round 7, and checks 1 to 5 show nothing that would change those results. CI on the PR is the final check.

## Findings

None.

Verdict: Approve 29ea387836a0cf5e9783ba9952cf229db0ce1281
