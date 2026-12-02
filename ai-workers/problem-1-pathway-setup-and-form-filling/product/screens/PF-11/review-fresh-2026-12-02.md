# PF-11 part 1: fresh reviewer, whole head (REVIEW.md §6)

PR #3411 "PF-11 part 1: the firm's full data as one download" (R1.22), branch `claude/runtime-pf11-export`.
Head reviewed: `8ec5c5f6d8b59425a3838933a1c6053e240e74d7`. Diff: `git diff 1f2fbe225..HEAD` (18 files, merge base with origin/main).
This reviewer has no earlier round on this PR. The PR is risky under §5 (permissions, schema and migration, merge rules).

**0 Important, 3 Nit, 0 Pre-existing**

## What I checked and ran (at this head)
* `check_pf11_firm_export` 45 passed / 0 failed; `check_pf3_platform_schema` 75/0; `check_pf12_walls` 110/0.
* `migration-slots.py check 1f2fbe225..HEAD`: PASS (1 new migration, after main's newest 20261202030000). `migration-slots.py mergify --check .mergify.yml`: PASS (42 area scopes).
* Owner-only request: route key `agent/firm-data-export:request` (routes.ts:178), then the in-transaction re-check (service.ts:63-66). The firm row is read FOR SHARE (service.ts:54), and role changes take `FOR NO KEY UPDATE` on the same row (identity/service.ts:250). The two lock modes conflict, so a demotion or deactivation that is still running cannot slip past the re-check. Tests DW1 cover a deactivated Owner and a non-Owner who holds the key by context alone.
* Requester-only download: a row from another firm, another Owner's row and a malformed id all get the same 404 (service.ts:95-96, idParam). The route also needs `:request` (routes.ts:188). Test DW4.
* Cross-firm isolation: the migration sets FORCE RLS, adds the `pf12_firm` policy with USING and WITH CHECK, and adds the firm-first trigger (migration.sql:33-35). Each exporter runs in its own REPEATABLE READ, READ ONLY transaction inside `withFirm` (registry.ts:208-211). `checkModuleExport` refuses any `firm_id` cell from another firm (ports/firm-export.ts:190). Nullable-firm tables (MsgTemplate, MsgTemplateVersion, MsgOutbox) are filtered with `{ firmId }`, so platform-owned rows stay out. Test DW6 includes the write-refused case.
* Formula-safe CSV: text, date and header cells go through `audit/csv.ts` `csvCell`, which neutralises a leading `=`, `+`, `-`, `@`, tab or CR. Number, minor and boolean cells are written raw only after `checkModuleExport` has checked their type (package.ts:63-64). Zip entry names come from regex-checked keys, so no path can escape the zip.
* Secrets: columns whose names match `SECRET_FIELD` are dropped (platform-sections.ts:36). I checked the 15 models: there is no password, token or MFA column. `PlatformStaffCredential` holds licence numbers, not sign-in credentials.
* Migration: the DO block asserts PF-3's `:request` row on OWNER. The `:list` catalogue row is (NONE, GENERAL), on OWNER and ADMIN only. The rollback is written out in the header. The CHECK constraint ties the file, hash, size and expiry to READY, DOWNLOADED and EXPIRED, and a reason to FAILED. The SQL is the same as at the earlier Approve; only the folder name changed.
* Merge-resolved line: `ADDED_BY_LATER_ROWS` at tests/check_pf3_platform_schema.ts keeps main's `agent/custom-field:` and adds `agent/firm-data-export:list`. PF-3 still passes 75/0.
* Audit: there is one line per step: requested, ready or failed, downloaded, expired. The lines hold counts, the sha256, the size and the state, never cell values. Test DW7 checks that no name or email appears.
* Rule 12 (every file belongs to the row): all 18 files are PF-11 or the merge-resolved PF-3 line. The `.mergify.yml` scope comes from the generator and is checked.

## Findings

1. **Nit: lost update at the expiry boundary.** service.ts:104. The download updates `where: { id }` without locking the row it read at line 95. Suppose an expiry job commits EXPIRED (and deletes the zip) between that read and this update: the update then turns the row back to DOWNLOADED, and the expiry job does not run again. The view still shows EXPIRED, because it checks `now >= expiresAt` at line 41, so the person is not misled; only the stored state is wrong. Fix: read the row `FOR UPDATE` at line 95, or use `updateMany({ where: { id, state: { in: ["READY","DOWNLOADED"] } } })` and answer 410 when the count is 0.
2. **Nit: stale reference after the folder rename.** prisma/schema/platform-firm-export.prisma:3 still names migration `20261125150100_shared__pf11_firm_export`. The folder is now `20261202030100_shared__pf11_firm_export`. Fix: update the name.
3. **Nit: duplicated doc comment.** service.ts:141-142: the old one-line JSDoc for `expire` was left above the new one. Fix: delete line 141.

## Questions (left-out work to log, P-582; not findings)
* While a legal hold covers the firm, an expired zip is kept (service.ts:148-152). Nothing deletes it once the hold is released: there is no sweep when a hold is released. This needs a register row.
* `PACKAGE_CAP` is limited by FilesPort's 25 MB (service.ts:28), so a larger firm gets "too large for one download". This is named in the code as a contract gap. It needs a row for larger objects in the file store.
* Part 2 adds the case side, the front office and client money. Each module will read in its own transaction (registry.ts:208), so the package will not be one consistent snapshot across modules. Decide whether that is acceptable before part 2 registers more modules.

## Journey test
Not run: this PR is API-only (no screen and no UI entry point), as the brief states. There is no journey score for this check. The scripted checks above (DW1-DW7 through the HTTP routes) stand in for it.

**Verdict: Approve** (no open Important).

Fresh reviewer: Approve 8ec5c5f6d8b59425a3838933a1c6053e240e74d7
