<!-- The draft PR's title and body for branch claude/runtime-secrets-stream, second PR (PF-8s part 3b, R1.15; #5123, part 3, merged), kept here for the PR opener App (lanes do not open their own PR). -->

Title: runtime: R1.15 — PF-8s part 3b: S7 counts sealed values across firms through a narrow definer; zstd layers refused (migration: shared)

migration: `20261205120000_shared__pf8s_sealed_store_counts` (one new function, `platform_sealed_store_counts(text)`; no table, column or index change; additive; the `shared` slot (it reads msg_mailbox and fo_calendar_connection), after main's newest 20261205060700).

**What and why.** Item R1.15 (secrets in the managed store, the live proof), row PF-8s part 3, asked by Lead 28 after the founder's CloudShell rerun on main e89286338: it ran 358 s with a 244 MB peak (#5123's streaming works) and exited 1. S1-S6 passed; S8's two `expatready/staging/*` strays are the founder's console step. **S7** failed: "msg_mailbox.credential could not be counted: row-level security hides other firms' rows from this reader, and it may not become xr_staff_bypass". The S7 one-off task reads as the database's owner (`DATABASE_URL` = `xr/<stage>/DATABASE_OWNER_URL`), which on Amazon RDS is neither superuser nor BYPASSRLS, and PF-12's walls are FORCE row-level security, so it sees no firm's rows. The Lead's rule: count per firm, or one narrow read-only SECURITY DEFINER count function owned by a migration; never xr_staff_bypass. Also #5123's open question: a layer type the check cannot decompress (zstd) must exit 2, not pass unread.

**What changes**
* New migration `prisma/migrations/20261205120000_shared__pf8s_sealed_store_counts`: `platform_sealed_store_counts(store text) RETURNS TABLE (kind, n, other_ids)`. For a registered store, counts by format only (empty, `sb1:<version>`, fake1, other; the same patterns as `stores.ts`'s SB1 and FAKE1) and, for "other" rows only, up to 20 row ids. It knows both registered stores, `msg_mailbox.credential` and FO-3s1's `fo_calendar_connection.token_credential` (on main since 5 Dec). A store it does not know raises (`invalid_parameter_value`), never a silent zero; a later store adds its branch by CREATE OR REPLACE in its own migration. Owned by `xr_wall_reader` (PF-12's BYPASSRLS role that nobody may become), inside PF-8b F4's CREATE grant/revoke pair; SECURITY DEFINER, STABLE, `search_path = pg_catalog, public, pg_temp`; EXECUTE revoked from PUBLIC, granted to the migration role only (the owner the one-off task runs as); not to xr_app. `rollback.sql` drops it.
* `api/src/platform/secret-box/stores.ts` `sealedStoreReport`: counts through the function where the reader may run it; else directly as superuser, BYPASSRLS or table owner without FORCE; else blind ("… and it may not run platform_sealed_store_counts"). The `SET LOCAL ROLE xr_staff_bypass` path is removed: the report never becomes xr_staff_bypass.
* `deploy/cdk` (`lib/secrets-proof.ts` `READABLE_LAYERS`, `bin/secrets-live-check.ts`): before any download, every layer's media type must be plain tar or gzip (Docker's or OCI's, distributable or not); zstd, an unknown or a missing type exits 2 naming the layer and its type. A gzip-typed layer whose bytes are not gzip exits 2 too (`scanLayer` reports `gzip`).

**Plan** (as built): migration → report through it, bypass path removed → tests on the scratch database (an RDS-shaped reader) → layer media types → tests → mutations → reviewer.

Duplicate check: searched BACKLOG*.md, open PRs (`secrets-live-check`, `sealed-store`), main's `secret-box/` and `deploy/cdk/` and qa/BUGS.md; none (S7's blind reader was found only by the live run).

Docs read: none (no new library API). The definer follows main's own pattern (20261130215300_platform__pf4bs_sign_in_lookup: owner, pinned search_path, F4 pair); its PostgreSQL behaviour is proven by running it on the local PostgreSQL 18 (the suite above), not by a docs lookup. The layer media types are the Docker and OCI names already accepted by `batch-get-image`'s two manifest types.

**Done when**
* S7 counts across firms with no bypass: `tests/check_pf8s_sealed_stores.ts` 46/0 (was 39), new lines "(part 3)": a reader with no superuser or BYPASSRLS, under FORCE walls, counts every firm's rows (2) through the function; the same reader sees an unsealed value as other with its row id only; the function's owner, definer flag, volatility, pinned search_path and EXECUTE (not PUBLIC, not xr_app) as stated; it knows every STORES entry; it refuses a store it does not know; one FO-3s1 calendar fake1 token counts through it as fake1 1, never the value; the app role (no EXECUTE) is reported blind, never becoming xr_staff_bypass.
* zstd and unknown layers: `deploy/cdk/test/secrets-proof.test.ts` test "a layer it cannot decompress … exits 2 naming it, before any layer is downloaded" (zstd, made-up, none; gzip-typed plain bytes); plain tar and gzip still pass. `npm test` in deploy/cdk 234/0.

Stop after 3 tries on the same test, then ask the tech lead.

Mutation: `stores.ts` back to main's (the xr_staff_bypass path, no function) -> check_pf8s_sealed_stores fails "PF-8s pass (part 3): a reader with no superuser or BYPASSRLS … counts every firm's rows (2)" and 2 more (41/3, exit 1)
Mutation: the calendar branch removed from the migration (its state at c1a9da5cd2) -> check_pf8s_sealed_stores crashes "platform_sealed_store_counts: fo_calendar_connection.token_credential is not a registered sealed store" (exit 1; CI run 47513601681's failure)
Mutation: the migration removed -> check_pf8s_sealed_stores stops at "grant execute on function platform_sealed_store_counts" (exit 1)
Mutation: the media-type check before download removed -> secrets-proof.test.ts fails "a layer it cannot decompress" (0/1, exit 1)
Mutation: the "typed gzip but not gzip" check removed -> secrets-proof.test.ts fails "a layer it cannot decompress" (0/1, exit 1)

* Media types (review round 1): `READABLE` looked up by own key only (`readableLayer`; "constructor" and "__proto__" exit 2), and a layer starting with zstd's frame magic is refused whatever its type says (same test).

Mutation: the own-key lookup back to a plain object lookup -> secrets-proof.test.ts fails "a layer it cannot decompress" (0/1, exit 1)
Mutation: the zstd-magic refusal removed -> secrets-proof.test.ts fails "a layer it cannot decompress" (0/1, exit 1)

**Reviews** (risky: a migration and a database permission; `qa/reviews/claude-runtime-secrets-stream.review-3b.md`)
* Round 1 (Opus, diff origin/main..1959b370f1): **Changes**, 1 Important, 2 Nit. Fixed in 0457876dd9: Important 1 RUNBOOK-secrets.md §4 step 3 still ran the report as xr_app becoming xr_staff_bypass: it now runs as the owner through the count function (xr_app blind, xr_staff_bypass never used), and the module card's rows line names the function; nit 2 media types by own key only; nit 3 "its contents could not be checked". Its question (zstd bytes in a tar-typed layer): refused, tested.
* c1a9da5cd2 renames the migration folder to the `platform-messages` slot (migration-slots.py: it reads msg_mailbox); no SQL change. The PR's title, set at opening, still says "(migration: platform)"; the migration is `platform-messages`.
* Round 2 (Opus, diff 1959b370f1..c1a9da5cd2): **Approve c1a9da5cd21cbc40bcf7ee3b3d869cd75edbd5d5**, 0 Important, 1 Nit. Nit 4 (left, reason): the zstd test layer arrives as one chunk, so a hold-back shortened from 4 bytes to 2 would pass the tests; real downloads never start with a 2- or 3-byte chunk, and a further test push would need a third round (the Lead's allowance). Noted for the Lead, not a finding: zstd's skippable-frame magic is not recognised (only a deliberately mislabelled image).

* **Finish (5 Dec, Lead 29's finishing lane):** pr-suites part 4 (run 47513601681, job 145654289752) crashed after main's FO-3s1 registered `fo_calendar_connection.token_credential` in STORES: the function raised for it. b124ab6c83 adds its branch (same patterns, counts and row ids only) and a fail test; 28c3f8b97e renames the folder to the `shared` slot (migration-slots.py: it now names tables of front-office-calendar and platform-messages). main merged in 54a90f42af, no conflict.
* Round 3 (Opus, diff only 54a90f42af..28c3f8b97e, P-916): **Approve 28c3f8b97e43686f735b403af457e11cb2bf5acb**, 0 Important, 1 Nit (this body's title and newest-stamp line; fixed here). `qa/reviews/claude-runtime-secrets-stream.review-3b-r3.md`.

**Checks at 28c3f8b97e** (isolated copy, run-suites.sh --only, exit 0): `check_pf8s_sealed_stores.ts` 46/0 · `check_pf12_walls.ts` 110/0 · `check_pf8b_f6_pg18_nobypass.ts` 26/26 · `check_pf8b_f4_migrations.ts` 9/9 · `check_fo3s1_calendar_schema.ts` 55/0 · `check_prisma_schema.ts` 8/0 · `migration-slots.py check` PASS · `check-migration-additive.sh` 59/0 · `graph.mjs --check` exit 0 · `count-any.mjs` 413 = base.

**Checks** (earlier, head c1a9da5cd2; `run-suites.sh --changed` chose every suite (a migration is shared), so only the touched files' suites ran here, the PR's check runs the rest): `check_pf8s_sealed_stores.ts` 44/0 · `check_pf8b_f4_migrations.ts` 9/9 (its F4 pairing covers the new migration) · `check_pf12_walls.ts` 110/0 · `check_pf8b_f6_pg18_nobypass.ts` 26/26 (every migration as a non-superuser, non-BYPASSRLS role, as on RDS) · `npm test` in deploy/cdk 234/0 · `migration-slots.py check` PASS · `check-migration-additive.sh` 59/0 · `graph.mjs --check` exit 0 · `count-any.mjs` 413 = base.

**Not done here:** S8's two strays (the founder's console step); the CloudShell rerun after merge (the founder's step; the Lead arranges it). The function is new on RDS: the deploy's migrate step applies it before the rerun.

**On the demo:** nothing changes (a database function the app does not call, and deploy tooling).
