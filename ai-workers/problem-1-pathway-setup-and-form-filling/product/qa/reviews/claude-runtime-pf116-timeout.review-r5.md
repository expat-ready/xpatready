# Review r5 — PR #4960, PF-116 part 1 (staff auto-logout), head 3735932f9b34d2f25116e34e8e4f92abf505deaa

Diff-only re-review (P-916, root REVIEW.md; a push after Approve counts as a round, P-293). Last approved: 8dc2596 (r4); 0cae7d9 was a pure main merge.
Scope: `git diff cc8cf70c5 3735932 -M` only. Nothing outside it is raised.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

## Checks

1. **cc8cf70c5 is a pure merge of origin/main.** `git merge-tree --write-tree cc8cf70c5^1 cc8cf70c5^2` = `d251a85684c2…`, which is cc8cf70c5's own tree. Nothing was resolved by hand.
2. **Re-stamp 20261205140000 → 20261205184500_shared__pf116_staff_session (3735932).**
   * `migration.sql`: renamed with the body unchanged (similarity index 100%).
   * `rollback.sql`: only the two name strings changed (the psql usage line and the `_prisma_migrations` DELETE).
   * `tests/check_pf116_staff_timeout.ts:20`: `NEW` is the new name. The stamp check at :263 (its own unique 14-digit stamp, later than every prior migration, with no "newest" check) is unchanged.
   * `api/src/platform/MODULE.rows/PF-116.md:1` and `product/qa/reviews/claude-runtime-pf116-timeout.pr-body.md:13` name the new migration.
3. **No code, schema or test reference to the old stamp remains.** `git grep 20261205140000` on 3735932 finds it only in review records (`…pf116-timeout.pr-comments.md:92,108` and `…review-r4.md:21,28,37`). Those keep their facts, which is correct.
4. **Migration slots.** `python3 -I …/product/tools/migration-slots.py check origin/main..HEAD` gives: `PASS migration slots: 1 new migration(s) against main's newest 20261205161700 (20261205184500_shared__pf116_staff_session)`. origin/main was fetched at review time and is still 30f609db48, with no new migrations.
5. **Clash with PF-117's migration (20261205161700_shared__pf117_staff_invites): none.**
   * PF-117 creates `plat_system_staff_invite`, `plat_system_staff_credential` and `plat_system_staff_country`, plus the functions `plat_system_staff_named()` and `plat_system_staff_invite_kept()`, their triggers and per-table `plat_system_no_firm` policies. Its models live in a new `prisma/schema/platform-staff-invites.prisma`. It does not change `platform-system.prisma`, and it adds no relation to `PlatSystemStaff` (it uses a trigger check instead).
   * PF-116 creates only `plat_system_session` (with an FK to `plat_system_staff`) and its own `plat_system_no_firm` policy. Policy names are per table, so the same name does not clash.
   * Neither migration alters `plat_system_staff`. They touch no shared table, function, index, constraint or Prisma model. Both run `REVOKE DELETE, TRUNCATE … FROM xr_data` on their own new tables only.
   * PF-117's rollback drops only its own objects. PF-116's rollback drops only `plat_system_session`. The two can be rolled back in either order.
6. **Test run on 3735932** (local Postgres 18 on :54329): `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf116_staff_timeout.ts` gives **34 passed, 0 failed**. That includes the stamp check, every prior migration with PF-117 now before PF-116 on an empty database, the shape before and after, the rollback, and "prisma migrate diff between the fully migrated database and the schema is empty".

## Findings

None.

## Notes for the builder (not findings)

* The PR description on GitHub still names `20261205140000` until it is refreshed from `pr-body.md` at push. Refresh it when you push 3735932.
* Journey score: not applicable. This round covers a migration re-stamp only, with no screen or journey change. Part 1 has no UI.

**Verdict: Approve** on 3735932f9b34d2f25116e34e8e4f92abf505deaa. It holds only if the pushed head is this SHA. A later push is another diff-only round (P-293).
