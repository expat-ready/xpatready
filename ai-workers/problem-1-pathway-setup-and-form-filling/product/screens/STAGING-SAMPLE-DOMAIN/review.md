# STAGING-SAMPLE-DOMAIN review, round 1 (whole head)

Reviewed: commit `7f2a58aebf21911039a2cbce9fc43adb8a268db6` against `origin/main` (`git diff origin/main...7f2a58ae`), PR #7281,
branch `claude/runtime-sample-domain`. Reviewer: screen-reviewer (fresh context, did not build this). Risky PR (REVIEW.md §5):
schema/migration and permissions path.

**1 Important, 2 Nit, 0 Pre-existing**

Journey-test score: not applicable: no screen (a migration and a staging tool; no route, no page).

## What I checked and ran
* Migration `20261215171500_shared__setting_version_system_who/migration.sql:12-18` against
  `20261203083300_shared__pf115_registry/migration.sql:32-37`, word for word: the only change is `(staff|seed)` ->
  `(staff|seed|system)` on line 18. Key pattern, key length, version >= 1, revert_of, reason, changed_by_name and the name
  part `[A-Za-z0-9][A-Za-z0-9._:/-]{0,199}` are identical. `plat_setting_version_next` ("only version 1 is a seed's",
  `LIKE 'seed:%'`, unaffected by a `system:` word), `plat_setting_version_kept` (write-once), the known-key check, RLS
  policy and grants are untouched. One ALTER TABLE statement (drop + add in one command), so no window without the check.
* `rollback.sql:5-11` restores PF-115's check byte for byte; it is refused while a `system:` row exists (ADD CONSTRAINT
  validates), so it cannot silently drop data; deletes its `_prisma_migrations` row as the house rollbacks do.
* Tool `tools/staging-content-staff.ts`: every refusal path. Non-test environments return at `settingsRefusal`
  (line 67, before any transaction). All in-transaction refusals (people, missing/invalid newest version, domain cannot
  join) are collected and returned at line 114 before the only write (line 116). Dry run never writes (line 116 guarded,
  and no lock taken). No refusal path can write.
* `tools/staging-content-staff.sh` is unchanged; the job test asserts step 4's PASS line word for word on a real run.
* UI reader of `changedBy` (`web/src/modules/system/security-settings-contract.ts:115`) uses `changedByName` first, so the
  version shows as "Staging content-staff task"; nothing else parses the `staff|seed` word.
* `npx tsx --tsconfig api/tsconfig.json tests/check_setting_version_system_who.ts`: **14/14, exit 0**.
* `npx tsx --tsconfig api/tsconfig.json tests/check_staging_content_staff_job.ts`: **46/46, exit 0**.
* Concurrency probe on a scratch database (127.0.0.1:54329, dropped afterwards; no tracked file touched): see Important 1.

## Findings

### 1. Important: the key lock is taken after the serializable snapshot, not before it; the stated guarantee is false
* **Where:** `tools/staging-content-staff.ts:83-85` (comment "first, before the transaction's snapshot, so the newest version
  read below is the one the new version follows"), the header `tools/staging-content-staff.ts:18-19` ("under the registry's
  own key lock"), and the PR body "How the write works" step 1 ("before the snapshot").
* **Bug class:** stale read / lock after snapshot (claim the tests do not prove).
* **Evidence:** in PostgreSQL a REPEATABLE READ/SERIALIZABLE transaction's snapshot is taken at the start of its first
  statement, and `select pg_advisory_xact_lock(...)` is that statement: the snapshot is fixed *before* the call waits for
  the lock. Reproduced: session A (as `PlatformSettingService.write`, read committed) takes the lock, sleeps 3 s, inserts
  version 2, commits; session B (as the tool: `begin isolation level serializable; select pg_advisory_xact_lock(...);
  select max(version)`) waits on the lock and then still reads **newest = 1**, and its insert of version 2 fails with
  `duplicate key value violates unique constraint`. The same probe in a read committed transaction reads 2.
* **Effect:** when a Platform Owner's change is in flight while the task waits, the task reads a stale version N, builds
  "old list + domain" from it, and its insert of N+1 is refused by the unique index (`plat_setting_version_key_version_key`);
  the whole transaction rolls back (no version, no people), and the tool exits 1 with only
  `staging-content-staff failed (PrismaClientKnownRequestError)`, not a refusal in words. So the outcome is fail-closed
  (no lost update; the lock does still order a writer that arrives *after* the task holds it), but the code and the PR
  claim an ordering guarantee the code does not have, on a permissions/schema path, and no test covers the race.
* **Fix:** either (a) make the claim true: take the key lock where it precedes the snapshot (for example the domain step in
  its own short read-committed transaction under the lock, which then changes "a refusal writes neither", so needs the
  Lead), or (b) keep the design and say what is true: replace the comment and the PR's step 1 with "the lock orders later
  writers; a change that commits while the task waits makes this run's insert fail on the unique index (nothing written,
  rerun)", and map that failure (Prisma `P2002` / SQLSTATE 23505 or 40001 on `plat_setting_version`) to a line in words,
  e.g. `Refused: staff.approved_email_domains changed while this ran; nothing changed (rerun).`, with a test that inserts
  a version between the read and the write (or holds the lock from a second connection). (b) is the smaller change.

### 2. Nit: the in-transaction environment check can never fire
* **Where:** `tools/staging-content-staff.ts:104`.
* **Bug class:** dead code / untestable branch.
* `settingsRefusal` (line 67) already returns for any `environment !== "test"` before the transaction starts, so line 104 is
  unreachable; deleting it leaves both tests green (test (c) proves line 67, not 104). Fix: drop it, or keep it with a
  comment that it is a belt for a future caller that skips `settingsRefusal`.

### 3. Nit: the migration test proves behaviour but not "word for word"
* **Where:** `tests/check_setting_version_system_who.ts:66-74`.
* **Bug class:** test proves less than the claim.
* The PR claims every other part of the check is word for word PF-115's and that rollback puts the old check back. The
  test probes behaviour with a handful of `changed_by` values; it would not catch, say, a loosened reason or key limit.
  Fix: compare `pg_get_constraintdef` of `plat_setting_version_facts_set` before the migration with after `rollback.sql`
  (equal), and after the migration with the before text with `|system` inserted (equal). I checked this by hand: it holds
  today.

## Questions (left-out work, REVIEW.md §1)
* None beyond Important 1: the PR names its scope (no staff trail line by Lead 4's brief; staging only).

Reviewer: Changes 7f2a58aebf21911039a2cbce9fc43adb8a268db6

Verdict: Block
1. Important 1: `tools/staging-content-staff.ts:83-85` (and header 18-19, PR body step 1): the advisory lock is taken after the
   serializable snapshot; correct the claim and turn the resulting unique-index failure into a refusal in words with a
   test (or move the lock ahead of the snapshot with the Lead's agreement), or resolve with a one-line reason the
   reviewer accepts (REVIEW.md §5).
