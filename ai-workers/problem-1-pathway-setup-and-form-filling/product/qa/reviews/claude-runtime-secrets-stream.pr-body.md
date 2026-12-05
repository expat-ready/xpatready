<!-- The draft PR's title and body for branch claude/runtime-secrets-stream, second PR (PF-8s part 3b, R1.15; #5123, part 3, merged), kept here for the PR opener App (lanes do not open their own PR). -->

Title: runtime: R1.15 — PF-8s part 3b: S7 counts sealed values across firms through a narrow definer; zstd layers refused (migration: platform-messages)

migration: `20261205120000_platform-messages__pf8s_sealed_store_counts` (one new function, `platform_sealed_store_counts(text)`; no table, column or index change; additive; its own slot after main's newest 20261205060300).

**What and why.** Item R1.15 (secrets in the managed store, the live proof), row PF-8s part 3, asked by Lead 28 after the founder's CloudShell rerun on main e89286338: it ran 358 s with a 244 MB peak (#5123's streaming works) and exited 1. S1-S6 passed; S8's two `expatready/staging/*` strays are the founder's console step. **S7** failed: "msg_mailbox.credential could not be counted: row-level security hides other firms' rows from this reader, and it may not become xr_staff_bypass". The S7 one-off task reads as the database's owner (`DATABASE_URL` = `xr/<stage>/DATABASE_OWNER_URL`), which on Amazon RDS is neither superuser nor BYPASSRLS, and PF-12's walls are FORCE row-level security, so it sees no firm's rows. The Lead's rule: count per firm, or one narrow read-only SECURITY DEFINER count function owned by a migration; never xr_staff_bypass. Also #5123's open question: a layer type the check cannot decompress (zstd) must exit 2, not pass unread.

**What changes**
* New migration `prisma/migrations/20261205120000_platform-messages__pf8s_sealed_store_counts`: `platform_sealed_store_counts(store text) RETURNS TABLE (kind, n, other_ids)`. For a registered store, counts by format only (empty, `sb1:<version>`, fake1, other; the same patterns as `stores.ts`'s SB1 and FAKE1) and, for "other" rows only, up to 20 row ids. A store it does not know raises (`invalid_parameter_value`), never a silent zero; a new store adds its branch by CREATE OR REPLACE in its own migration. Owned by `xr_wall_reader` (PF-12's BYPASSRLS role that nobody may become), inside PF-8b F4's CREATE grant/revoke pair; SECURITY DEFINER, STABLE, `search_path = pg_catalog, public, pg_temp`; EXECUTE revoked from PUBLIC, granted to the migration role only (the owner the one-off task runs as); not to xr_app. `rollback.sql` drops it.
* `api/src/platform/secret-box/stores.ts` `sealedStoreReport`: counts through the function where the reader may run it; else directly as superuser, BYPASSRLS or table owner without FORCE; else blind ("… and it may not run platform_sealed_store_counts"). The `SET LOCAL ROLE xr_staff_bypass` path is removed: the report never becomes xr_staff_bypass.
* `deploy/cdk` (`lib/secrets-proof.ts` `READABLE_LAYERS`, `bin/secrets-live-check.ts`): before any download, every layer's media type must be plain tar or gzip (Docker's or OCI's, distributable or not); zstd, an unknown or a missing type exits 2 naming the layer and its type. A gzip-typed layer whose bytes are not gzip exits 2 too (`scanLayer` reports `gzip`).

**Plan** (as built): migration → report through it, bypass path removed → tests on the scratch database (an RDS-shaped reader) → layer media types → tests → mutations → reviewer.

Duplicate check: searched BACKLOG*.md, open PRs (`secrets-live-check`, `sealed-store`), main's `secret-box/` and `deploy/cdk/` and qa/BUGS.md; none (S7's blind reader was found only by the live run).

Docs read: none (no new library API). The definer follows main's own pattern (20261130215300_platform__pf4bs_sign_in_lookup: owner, pinned search_path, F4 pair); its PostgreSQL behaviour is proven by running it on the local PostgreSQL 18 (the suite above), not by a docs lookup. The layer media types are the Docker and OCI names already accepted by `batch-get-image`'s two manifest types.

**Done when**
* S7 counts across firms with no bypass: `tests/check_pf8s_sealed_stores.ts` 44/0 (was 39), new lines "(part 3)": a reader with no superuser or BYPASSRLS, under FORCE walls, counts every firm's rows (2) through the function; the same reader sees an unsealed value as other with its row id only; the function's owner, definer flag, volatility, pinned search_path and EXECUTE (not PUBLIC, not xr_app) as stated; it knows every STORES entry; it refuses a store it does not know; the app role (no EXECUTE) is reported blind, never becoming xr_staff_bypass.
* zstd and unknown layers: `deploy/cdk/test/secrets-proof.test.ts` test "a layer it cannot decompress … exits 2 naming it, before any layer is downloaded" (zstd, made-up, none; gzip-typed plain bytes); plain tar and gzip still pass. `npm test` in deploy/cdk 234/0.

Stop after 3 tries on the same test, then ask the tech lead.

Mutation: `stores.ts` back to main's (the xr_staff_bypass path, no function) -> check_pf8s_sealed_stores fails "PF-8s pass (part 3): a reader with no superuser or BYPASSRLS … counts every firm's rows (2)" and 2 more (41/3, exit 1)
Mutation: the migration removed -> check_pf8s_sealed_stores stops at "grant execute on function platform_sealed_store_counts" (exit 1)
Mutation: the media-type check before download removed -> secrets-proof.test.ts fails "a layer it cannot decompress" (0/1, exit 1)
Mutation: the "typed gzip but not gzip" check removed -> secrets-proof.test.ts fails "a layer it cannot decompress" (0/1, exit 1)

**Checks:** `check_pf8s_sealed_stores.ts` 44/0 · `npm test` in deploy/cdk 234/0 · run-suites and the rest: below.

**Not done here:** S8's two strays (the founder's console step); the CloudShell rerun after merge (the founder's step; the Lead arranges it). The function is new on RDS: the deploy's migrate step applies it before the rerun.

**On the demo:** nothing changes (a database function the app does not call, and deploy tooling).
