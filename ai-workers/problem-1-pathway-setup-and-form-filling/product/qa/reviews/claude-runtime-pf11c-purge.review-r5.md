# Review r5: claude/runtime-pf11c-purge (PF-11c part 2, the firm purge step: data erasure), PR #5609

This is a diff-only review (root REVIEW.md §6, P-277/P-293) of the push after my r4b Approve of
`20a5a17eb0358fe05dcca416d4a5ea83c5b3d99e`. It reads only two code commits:
- `e1f7d8ca1b`: one line in `api/src/platform/firm-export/platform-sections.ts`.
- `0a1a132d26`: tests only, `tests/check_csw4_walls.ts` and `tests/check_pf11c_purge.ts`.

I left out `a786b05` (a pure merge of origin/main) and the three record-only commits after it (`0c03942d61`, `a88a515351`,
`e359b427d5`: PR body and comments files only). The function under review,
`plat_firm_rows_left(uuid, text[])` in `prisma/migrations/20261207060000_shared__pf11c_firm_deletion/migration.sql:78-111`,
is unchanged since 20a5a17 (`git diff 20a5a17..HEAD` on that folder is empty). This is a risky PR (§5: data erasure, a
migration, and an exception to a wall check), so LR-133 (each Important fixed or resolved first) applies.

**Summary: 0 Important, 2 Nit, 0 Pre-existing.**

## What I ran (head e359b427d5, code as at 0a1a132d26; PostgreSQL on 127.0.0.1:54329; no app server, never :4400)
- `npx tsx tests/check_csw4_walls.ts`: **40 passed, 0 failed**. The three new lines (exception covers one function; planted
  copies still named; shape kept) pass.
- `npx tsx --tsconfig api/tsconfig.json tests/check_pf11c_purge.ts`: **69 passed, 0 failed**.
- `npx tsx --tsconfig api/tsconfig.json tests/check_pf11x_p2_export_schema.ts`: **16 passed, 0 failed**. Without
  `--tsconfig` it fails to transform decorators. That is a matter of how it is invoked, not this diff.
- Catalogue probes, read only, on a migrated database that holds the function (`xr_break_r5_19417`):
  - `xr_app` and `xr_staff_bypass` have no CREATE on any schema, own no schema, and have no CREATE on the database. They
    have TEMP only.
  - The non-system schemas are `extensions`, `case_lookup` and `public`.
  - Both roles reach EXECUTE through `xr_data`.
- A probe inside `begin ... rollback` checks the "drop USING" mutation. `EXECUTE format('... WHERE id = $1', ...)` with no
  USING raises `there is no parameter $1` (undefined_parameter). The function's handler catches only
  `insufficient_privilege`, so the error reaches `leftRows`. The existing line "review r4 I1 ... never throws"
  (`check_pf11c_purge.ts` after line 354) then fails. The builder reported the %I mutation. The USING mutation is
  covered by this existing line.

## The questions asked

**Does the exception match only that oid?** Yes. `DYNAMIC_EXCEPTION` (`tests/check_csw4_walls.ts:281`) is
`p.oid = to_regprocedure('public.plat_firm_rows_left(uuid, text[])')`. This is the schema-qualified name plus the exact
argument signature, and it resolves to at most one oid. Two lines prove it:
- Line 233-236 lists every `pg_proc` row the predicate matches, and it must be exactly `plat_firm_rows_left(uuid,text[])`.
- With the exception off (line 234), the M2 line (breaker run 2 M2: no reader-owned function that builds SQL at run time
  is runnable by the app's roles) must name that function and nothing else. So the exception is needed and is not stale.

See Nit 1 for how the predicate behaves when the function is absent.

**Are the four reasons true against the migration?** (comment at `check_csw4_walls.ts:273-279`)
1. Typed parameters: true in substance. `USING p_firm, fkey` (migration.sql:100). The WHERE fragments are constants
   (`firm_id = $1`, `firm_id = $1::text`, `firm_key = $2`). See Nit 2: the wording says "both inputs", but the second
   USING value is the firm's key read from `platform_firm`, not the `p_kept` argument.
2. Names from the catalogue, quoted with %I: true (migration.sql:88-98). `pg_class`/`pg_namespace` go through `%I.%I`.
3. No CREATE for xr_app on public, and pg_temp left out: true.
   - The probe shows no CREATE for either app role anywhere (see `20261121230000_pf8b_f4_reader_create`).
   - `ns.nspname !~ '^pg_'` (migration.sql:91) leaves out `pg_temp_N` and `pg_toast_temp_N`.
   - `search_path` is pinned as `pg_catalog, public, pg_temp`, with pg_temp last.
4. DELETED only, in that firm's scope or with no firm scope: true (migration.sql:81-87). There is a session-firm check
   first, then `status = 'DELETED'`, otherwise `insufficient_privilege`.

**Do the lines prove (a), (b) and (c)?**
- (a) The exception covers no other function: yes (line 233-236, above).
- (b) The same body under another name still fails: yes. Line 237-245 plants two functions with the real body
  (`prosrc`), owned by `xr_wall_reader` and granted to `xr_data`:
  - `public.plat_firm_rows_copy(uuid, text[])`
  - `public.plat_firm_rows_left(uuid)`

  The M2 line with the exception on must name both. The builder's mutation (exception widened to
  `p.proname like 'plat_firm_rows%'`) is exactly what this line catches.
- (c) Owner, SECURITY DEFINER, pinned search_path and EXECUTE stay as today: yes. Line 246-257 compares
  `proowner | prosecdef | proconfig | non-owner EXECUTE grantees` with
  `xr_wall_reader|true|search_path=pg_catalog, public, pg_temp|xr_data`. This matches migration.sql:108-111. A planted
  PUBLIC grant must change the shape and must be revoked again (it is checked after the revoke).
- One mutation that drops %I or USING makes a line fail: yes. For %I, the quoted-table line (`check_pf11c_purge.ts:348-355`)
  fails, because `%s` gives a syntax error that the handler does not catch. For USING, the existing "never throws" line
  fails (probe above). The quoted table really is read, not just named through the `insufficient_privilege` fallback. If
  it were not read, the empty closed firm Z would also have it named, and the next line asserts `!left.has(Z)`.

**Is the left-out reason for PlatFirmDeletion accurate?** Yes (`platform-sections.ts:59`).
- The record's columns are id, firm_id, deleted_at, archive_keys, modules_purged, purged (counts, BR-16) and
  backup_expires_at (`prisma/schema/platform-firm-closure.prisma:9-24`). These are counts, keys and dates, not firm
  content.
- The insert is refused unless the firm is DELETED (`plat_firm_deletion_final`).
- The firm download is open only in `OPEN_STATES` = TRIAL/ACTIVE/PAYMENT_HOLD (`firm-export/service.ts:38,73,147`). So
  when the row exists, the download is closed.
- The check `check_pf11x_p2_export_schema.ts` places it (16/16).

## Findings

1. **Nit**: `tests/check_csw4_walls.ts:281`. Bug class: a NULL comparison makes a guard pass when it should not. If the
   function is ever renamed, re-signed or rolled back, `to_regprocedure(...)` returns NULL. Then `not (p.oid = NULL)` is
   NULL and filters out **every** row, so the M2 line passes for all functions. Probe:
   `select count(*) from pg_proc p where not (p.oid = to_regprocedure('public.nope(uuid)'))` returns 0. Today the line
   at 233-236 (which requires `covered` to be exact) and the fo_dup_live_party planted line both fail in that case, so it
   is caught in round 1. Round 2's M2 line relies on that.
   Fix: `p.oid is not distinct from to_regprocedure('public.plat_firm_rows_left(uuid, text[])')`. Writing
   `coalesce(p.oid = ..., false)` in the exclusion has the same effect.
2. **Nit**: `tests/check_csw4_walls.ts:275`. Bug class: a reason in a comment that does not match the code. "both inputs
   are passed as typed parameters (USING $1 uuid, $2 text)" reads as if both function arguments go through USING. The
   USING values are `p_firm` and `fkey`, the firm key that `platform_firm` returns. `p_kept` never enters the SQL text:
   it is compared in PL/pgSQL (migration.sql:96).
   Fix: "the firm id and the firm's key (read from platform_firm) are passed as typed parameters (USING $1 uuid,
   $2 text); the kept list is compared in PL/pgSQL, never in the SQL text".

No Important. Each of the tech lead's required points (Lead 48, option A) is met and proven by a line that fails on
mutation: exception by schema-qualified name and exact signature, four reasons, and fail lines (a), (b) and (c). There
are no earlier open Importants to carry: r4b approved with none.

Verdict: Approve 0a1a132d26edba14f6f034627cc841a9fd892301
