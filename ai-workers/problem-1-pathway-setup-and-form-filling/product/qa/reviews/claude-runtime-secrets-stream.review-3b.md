# Review: claude/runtime-secrets-stream (PF-8s part 3b, R1.15), round 1

1 Important, 2 Nit, 0 Pre-existing

* Reviewed commit: `1959b370f17b0b9b7a36fc218b27eb1b05cdfe90`. I read only `git diff origin/main 1959b370f1`; origin/main is 37ca1651b8. The branch head `8f92dc22c4` adds only the records file `product/qa/reviews/claude-runtime-secrets-stream.pr-body.md`, so the code under review is the same.
* Risky PR (REVIEW.md §5)? **Yes.** It adds a migration and a SECURITY DEFINER function that reads past PF-12's walls (PF-12: the firm walls, forced row-level security). So every Important must be fixed, or resolved with a one-line reason, before Approve.
* Journey test (`.claude/skills/journey-test/SKILL.md`): does not apply. The PR changes no screen and has no user journey, so there is no journey score.
* Judgement rules (REVIEW.md §9): rule 12 is met (every file in the diff belongs to the row). Rule 80 is met (the PR signs up for nothing and adds no paid plan or key). No breach found.

## Checks I ran (local PostgreSQL 18 on 127.0.0.1:54329, Node 22.23.5)

| Command | Result |
|---|---|
| `tsx tests/check_pf8s_sealed_stores.ts` | 44 passed, 0 failed |
| `tsx tests/check_pf8b_f4_migrations.ts` (PF-8b F4: the reader's CREATE grant/revoke pairing) | 9/9; "every migration after F4 … (78 later)" includes the new migration |
| `tsx --tsconfig api/tsconfig.json tests/check_pf12_walls.ts` | 110 passed, 0 failed |
| `tsx --tsconfig api/tsconfig.json tests/check_pf8b_f6_pg18_nobypass.ts` (every migration applied by an RDS-shaped admin: no superuser, no BYPASSRLS) | 26/26. The new migration's ownership hand-over, `REVOKE … FROM PUBLIC` and `GRANT EXECUTE … TO current_user` all apply as a non-superuser migration role |
| `cd deploy/cdk && node --test test/*.test.ts` | 234 passed, 0 failed |
| Mutation: `stores.ts` set back to main's (the xr_staff_bypass path; COUNT_FN kept so the file imports) | 41 passed, 3 failed: the three "(part 3)" report lines |
| Mutation: the pre-download media-type loop removed (`secrets-live-check.ts:116-117`) | the "cannot decompress" test fails |
| Mutation: the "typed gzip but not gzip" line removed (`secrets-live-check.ts:130`) | the "cannot decompress" test fails |

I ran the mutations in a throwaway worktree, which I have removed. Each new test fails without its fix (brief item 6).

## The brief's points, checked

| Point | Result |
|---|---|
| (1) The definer is narrow | **Yes.** `store` is only compared with the literal `'msg_mailbox.credential'`. There is no dynamic SQL, so the argument cannot inject anything; any other value raises `invalid_parameter_value`, and the test shows `msg_mailbox.address` is refused. The only outputs are a kind (`empty`, `sb1:<1-6 digits>`, `fake1`, `other`), a count, and row ids for `other` only. No value and no other column can leave. `search_path = pg_catalog, public, pg_temp`: built-in operators and functions resolve from pg_catalog first, `msg_mailbox` from public, and pg_temp comes last, so a temporary object cannot shadow anything. `STABLE` and read-only, so it runs inside the report's `begin transaction read only`. The owner is xr_wall_reader (BYPASSRLS; it bypasses FORCE too). On RDS it can read `msg_mailbox` through PF-12's default privileges `FOR ROLE <migration role> … ON TABLES TO xr_wall_reader`. No default privilege grants EXECUTE on functions to xr_data or xr_app (the only one in the migrations is to xr_wall_reader, `20261116013000_pf12_firm_walls/migration.sql:130`), so `REVOKE ALL … FROM PUBLIC` leaves no other caller. The test confirms xr_app has no EXECUTE and PUBLIC has no `=X` entry. **The GRANT reaches the one-off task's role**: the migration task's container `migrate` gets `DATABASE_URL` = `ownerUrl` = `xr/<stage>/DATABASE_OWNER_URL` (`deploy/cdk/lib/service.ts:169`, `:266-271`, `prisma migrate deploy`), and S7 runs `tools/sealed-store-report.ts` as a one-off on that same task definition and container (`bin/secrets-live-check.ts:82`, `:142`, `:145`). So the migration's `current_user` and S7's reader are the same role. On RDS that role is also a member of xr_wall_reader (PF-12 `:149`), so it would have EXECUTE even without the explicit grant. |
| (2) Compiles and behaves on PostgreSQL | Yes, on PostgreSQL 18 (the suites above). `#variable_conflict use_column` is harmless: no query names an OUT column unqualified. `RETURN QUERY` types match (`text`, `count(*)::integer`, `text[]` slice). The two regexes match `stores.ts`'s SB1 and FAKE1 character for character. `other` ids are sorted as text and capped at 20, the same as the direct path's `order by 1 limit 20`, and the test checks the function's JSON equals the direct path's for an unsealed row. |
| (3) Choosing between the function and the direct read; callers of the removed path | The function is chosen whenever the reader has EXECUTE (`stores.ts:170`, `:180`), and a missing table is still reported blind before that. Otherwise the earlier direct or blind logic runs, and the blind message now names the function (`:186`). `sealedStoreReport` is called only by `tools/sealed-store-report.ts` and the suite. No other code used the `SET LOCAL ROLE xr_staff_bypass` path. **But the operator runbook still describes it** (finding 1). |
| (4) F4 and PF-12 suites | Pass (above). |
| (5) Media-type list; "typed gzip but not gzip" | The six names are the Docker v2 and OCI tar and gzip layer types, distributable or not, and they match the two manifest types `batch-get-image` accepts. zstd, unknown and missing types exit 2 before any download. The test checks no download URL is fetched. The gzip rule is right: a zstd or other blob labelled gzip would otherwise be scanned still compressed. Two small points: Nits 2 and 3. |
| (6) Each test fails without its fix | Yes (mutations above). |

## Findings

1. **Important. The operator runbook now tells people to run the count in a way that gives `blind`.** Bug class: stale operator instruction. `deploy/RUNBOOK-secrets.md:59` (Re-encrypt step 3) says: run `tools/sealed-store-report.ts` with `DATABASE_URL=<the app role's address, APP_DATABASE_URL's value>`, "xr_app may become `xr_staff_bypass` and so counts every firm's rows. Run as the owner … on Amazon RDS … it answers `blind` for each store". After this PR both statements are reversed. xr_app now answers blind (the suite's own line "the app role (no EXECUTE) is reported blind"), and the owner counts through `platform_sealed_store_counts`. Someone following the key-rotation runbook before and after a re-encrypt gets "blind" and no counts. The same sentence's "PF-8s part 2 runs it on AWS with xr_app's address" is also wrong: S7 uses the migration task, which connects as the owner. This fixes the root cause of S7. Fix: rewrite that sentence to say: run it as the owner (the migration task's `DATABASE_URL`, `xr/<stage>/DATABASE_OWNER_URL`); it counts every firm's rows through `platform_sealed_store_counts` (migration 20261205120000); xr_app has no EXECUTE and answers `blind`, never 0; xr_staff_bypass is never used for this (Lead 28). Optionally, add the function to the PF-8s entry-point row (`api/src/platform/MODULE.rows/PF-8s.md:1`).

2. **Nit. The media-type lookup also matches names inherited from Object's prototype.** Bug class: prototype key lookup. `deploy/cdk/lib/secrets-proof.ts:78` with `bin/secrets-live-check.ts:116`. `READABLE_LAYERS` is a frozen plain object, so `READABLE_LAYERS["constructor"]`, `["toString"]`, `["__proto__"]` and `["hasOwnProperty"]` are all truthy (I checked in node). A layer with one of those as its media type passes the pre-check and is scanned as plain tar. In practice the risk is low, because containerd would refuse such a layer and the image could not run. Fix: use `Object.hasOwn(READABLE_LAYERS, t)`, or build it with `Object.assign(Object.create(null), {...})`, or use a `Map`.

3. **Nit. The "typed gzip but not gzip" message says the layer "was not read", but it was.** Bug class: inaccurate message. `bin/secrets-live-check.ts:130`. `scanLayer` scans bytes without gzip's magic as plain text, so the layer was read but not decompressed. Refusing it is correct; only the wording is wrong. Fix: "… is typed gzip but is not gzip: its contents could not be checked".

## Questions (left out, for the Lead)
* A layer typed plain tar whose bytes are zstd (or any compression other than gzip) is still scanned compressed and passes. Only a mislabelled image does this, and containerd would not unpack it. Should the check refuse a tar-typed layer that starts with zstd's magic (`28 B5 2F FD`)? This would be an X-row if wanted, not part of this PR.
* The CloudShell rerun after deploy (the founder's step) is what proves the migration's grant on the real RDS role. The local evidence (F6 suite plus the service.ts wiring) says it will pass.

Reviewer: Changes 1959b370f17b0b9b7a36fc218b27eb1b05cdfe90

# Round 2 (the last allowed, P-916)

0 Important, 1 Nit, 0 Pre-existing

* Reviewed commit: `c1a9da5cd21cbc40bcf7ee3b3d869cd75edbd5d5`. Diff only (P-277): `git diff 1959b370f1 c1a9da5cd2`. That is three commits: `8f92dc22c4` (records: the PR body only), `0457876dd9` (the round-1 fixes) and `c1a9da5cd2` (the builder added it during this review: the migration folder is renamed to `20261205120000_platform-messages__pf8s_sealed_store_counts`).
* Risky PR (REVIEW.md §5, migration plus database permissions): finding 1, the round-1 Important, is fixed (below). No Important is open, so LR-133 (on a risky PR, every Important is fixed or resolved before Approve) is met.
* Journey test: does not apply. The PR has no screen and no user journey.

## Checks I ran (PostgreSQL on 127.0.0.1:54329)

| Command | Result |
|---|---|
| `cd deploy/cdk && node --test test/*.test.ts` | 234 passed, 0 failed |
| `tsx tests/check_pf8s_sealed_stores.ts` (at c1a9da5cd2, the renamed folder) | 44 passed, 0 failed |
| `product/tools/migration-slots.py check origin/main..c1a9da5cd2` | PASS: 1 new migration, after main's newest (20261205060300) |
| `git show -M c1a9da5cd2` | `migration.sql` is 100% identical (pure rename). `rollback.sql` and the `stores.ts` COUNT_FN comment change only the folder name. `git grep` finds no use of the old folder name left at c1a9da5cd2. The migration was never merged or deployed, so renaming it causes no Prisma history drift. |
| Mutation: `readableLayer` back to a plain lookup (`READABLE[String(t)]`) | the "cannot decompress" test fails (the `constructor` case) |
| Mutation: the `v.zstd` refusal line removed from `bin/secrets-live-check.ts` | the "cannot decompress" test fails (the zstd case) |
| Mutation: `scanLayer` holds back only 2 bytes again (`head.length < 2`) | **all 21 tests pass** (finding 4) |

I ran the mutations in a throwaway worktree under the scratchpad, and I have removed it.

## Earlier findings

| # | Status |
|---|---|
| 1 Important (runbook) | **Fixed, root cause.** `deploy/RUNBOOK-secrets.md:59` now runs the report as the owner (`xr/<stage>/DATABASE_OWNER_URL`; on AWS, a one-off on the migration task definition). It counts through `platform_sealed_store_counts`, which xr_wall_reader owns and only the migration role may run. xr_app answers `blind`, never 0, and xr_staff_bypass is never used. "PF-8s part 2's S7 runs it this way" is now true (round 1, point 1: `service.ts:169`, `:266-271`). The PF-8s entry-point row, `api/src/platform/MODULE.rows/PF-8s.md:1`, names the function and "never xr_staff_bypass". |
| 2 Nit (prototype keys) | **Fixed.** `lib/secrets-proof.ts:78` makes `READABLE` private. `readableLayer` (`:84`) accepts a string own key only (`Object.hasOwn`), and both places in the bin call it (`bin/secrets-live-check.ts:116`, `:130`). No `READABLE_LAYERS` is left in the studio. The `constructor` and `__proto__` cases exit 2 before any download, and the mutation fails the test. |
| 3 Nit (message) | **Fixed.** `bin/secrets-live-check.ts:130` now says "its contents could not be checked". |
| Question (zstd bytes in a tar-typed layer) | **Answered within the PR.** `scanLayer` holds back 4 bytes and sets `zstd` from the frame magic `28 B5 2F FD`. A layer shorter than 4 bytes gets `zstd: false`, which is correct. The bin refuses such a layer whatever its type says, after the digest and unzip checks (`:131`). Holding back 4 bytes instead of 2 leaves gzip detection unchanged: the `[1,1,1]` split case passes. |

## New finding (in the diff)

4. **Nit. Nothing tests that the zstd magic is found when the download starts in small chunks.** Bug class: test gap. `test/secrets-proof.test.ts:313` passes the zstd layer as one 8-byte chunk. So setting `lib/secrets-proof.ts:123` back to `head.length < 2` leaves every test green. But a real download whose first chunk is 2 or 3 bytes would then read `head[2]` and `head[3]` as undefined, and a zstd layer would pass unread. Real HTTP chunks are not that small, so the risk is low. Fix: add a split case for the zstd bytes, e.g. `scanLayer("d", split(zst, [1, 1])(), ns)` gives `zstd: true`, the same way the gzip `[1,1,1]` case does. The PR can merge without this.

Note, not a finding: zstd skippable frames (magic `5?` `2A 4D 18`) are not recognised. Only a deliberately crafted, mislabelled image would start with one, and containerd would not unpack it as tar. This is for the Lead to weigh, not for this PR.

Reviewer: Approve c1a9da5cd21cbc40bcf7ee3b3d869cd75edbd5d5
