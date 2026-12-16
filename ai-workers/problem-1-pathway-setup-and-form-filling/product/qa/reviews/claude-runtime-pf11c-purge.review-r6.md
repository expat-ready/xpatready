# Review r6: claude/runtime-pf11c-purge (PF-11c part 2, the firm purge step: data erasure), PR #5609

This is a diff-only review (root REVIEW.md §6, P-277/P-293) of the push after my r5 Approve of
`0a1a132d26edba14f6f034627cc841a9fd892301`. It reads:
- `ce0d1db3dd`: a merge of origin/main. I checked it only for `tests/journeys/j_105.ts`.
- `1b9543bf80`: the code commit. It changes `migration.sql` (+16/-2), `tests/check_pf11c_purge.ts` (+7) and
  `tests/check_csw4_walls.ts` (+5/-3).

`c9cc9cd50f` changes only the PR body file. This is a risky PR (§5: data erasure, a migration, and a wall-check
exception), so LR-133 applies: each Important is fixed, or resolved with a one-line reason, before Approve.

**Summary: 1 Important, 1 Nit, 0 Pre-existing.**

## What I ran (head c9cc9cd50f, code as at 1b9543bf80; PostgreSQL 18.3 on 127.0.0.1:54329; no app server, never :4400)
- `git diff origin/main HEAD -- .../tests/journeys/j_105.ts`: **empty**.
  - `git diff ce0d1db3dd^2 ce0d1db3dd -- .../j_105.ts` (the merge against its main parent) is also empty.
  - The merge's diff against main touches only this PR's own files, and j_105 is not among them. The merge brought
    nothing of this PR's into j_105. The tech lead's ruling is followed.
- `npx tsx --tsconfig api/tsconfig.json tests/check_pf11c_purge.ts`: **71 passed, 0 failed**. Both new m1 lines pass.
- `npx tsx tests/check_csw4_walls.ts`: **40 passed, 0 failed**.
- `npx tsx --tsconfig api/tsconfig.json tests/check_pf11x_p2_export_schema.ts`: **16 passed, 0 failed**.
- Probes in a scratch database (`r6probe_x`, since dropped):
  - After `VACUUM FREEZE`, a row's `xmin` column still shows its raw id (`1214990`, not 2).
  - `pg_xact_status(<current id + 1000>)` raises `ERROR: transaction ID 1215994 is in the future`.
  - I ran the round-6 arithmetic in a transaction that holds an id, with a raw xmin from a writer 2^32-1000 ids back.
    It raises `ERROR: transaction ID 1224307 is in the future`.
  - In a savepoint, the row's xmin (`1214996`) is above `pg_current_xact_id_if_assigned()` (`1214995`). That
    confirms the builder's point that a savepoint's id is above its transaction's.

## The questions asked

**The purge's own path (is it refused now?)** No. In `api/src/platform/firm-closure/purge.ts`, the final transaction
(lines 119-160) does these in order:
1. `select ... for update` on the firm row. A row lock sets xmax, not xmin, so the row keeps its earlier writer.
2. `recorded()`, then `leftRows()` (line 137).
3. Only then `platFirmDeletion.create`. Its insert trigger's `UPDATE platform_firm SET updated_at`
   (migration.sql:45) is the only write to the firm row on this path.

No `leftRows` call follows that write. Two other paths:
- The first transaction (lines 78-91) and the sweep (line 239) write nothing before asking, so they hold no id and
  skip the check.
- No purger writes `platform_firm`. `platform-purger.ts:4` keeps it on purpose, and no other trigger or cascade
  updates it.

No caller of `plat_firm_rows_left` outside `purge.ts` exists. The full purge lines still pass (71/71).

**A transaction with no id assigned, and read-only callers.** These are correct. A caller that wrote the firm row
necessarily holds a top-level id, because a subtransaction's id forces its parent's. So `cur IS NULL` means "not
this transaction's", and the check is rightly skipped.

**Subtransactions.** These are correct for ids in the same epoch:
- `pg_xact_status` answers `in progress` for any id of the current transaction, including a RELEASEd savepoint's.
  So a released savepoint is refused too.
- A savepoint that was rolled back leaves the earlier version visible, which is not DELETED. It is refused by the
  earlier "only a closed (DELETED) firm" check.

**The epoch boundary, and a row committed long ago.** These are wrong. See Important 1.

**CS-W4 changes** (`check_csw4_walls.ts:275-283`).
- Reasons 1 and 4 now match the migration:
  - Reason 1: USING `p_firm, fkey`. `p_kept` is only compared in PL/pgSQL.
  - Reason 4: the committed state (migration.sql:87-99).
- `is not distinct from` is right. `p.oid` is never NULL, so when `to_regprocedure` is NULL (the function missing),
  the clause is false. `and not (...)` then keeps every function instead of the old `not NULL`, which hid every
  function (line 223/227/244). This fixes the root cause of r5 Nit 1.

## Findings

### Important 1: the writer id is rebuilt from the wrong window, so the refusal misses at an epoch edge and an old firm row makes the function throw
- **Where:** `prisma/migrations/20261207060000_shared__pf11c_firm_deletion/migration.sql:93-96`, with the comment
  at 87-92.
- **Bug class:** xid wraparound arithmetic (wrong window).
- **Fix type:** this is a fix PR, but the new code only fixes the symptom of round-5 break m1 inside one epoch.

The code places `cand` in the window `(cur - 2^31, cur + 2^31]`, around the caller's top-level id. The only
writer it must catch, the caller's own transaction or savepoint, always lies in `[cur, next id)`. It is never below
`cur`. The wrong window causes two failures.

1. **Missed refusal at the epoch edge (the break comes back).** Say `cur` sits in the last ids of an epoch and the
   savepoint's id falls in the next epoch. Then `cand = W - 2^32`, an id from about 4 billion transactions ago, and
   `pg_xact_status` gives `committed`, `aborted` or NULL, never `in progress`. The savepoint form of break m1 is then
   answered.
2. **Throws on a firm row last written long ago (false block on the erasure path).**
   - The comment's premise "Frozen ids (< 3) are old" does not hold. Since PostgreSQL 9.4, freezing keeps the raw
     xmin (see the probe above), so the `>= 3` skip never fires for a real row.
   - Take a DELETED firm row whose last writer is between 2^31 and 2^32 ids older than a caller that holds an id.
     Then `cand` lands ahead of `cur`, past the next id, and `pg_xact_status` raises `transaction ID ... is in the
     future` (invalid_parameter_value). The function's handler catches only `insufficient_privilege`, so the error
     escapes.
   - `leftRows` then counts the firm as holding rows (`purge.ts:184-186`), the final transaction throws
     `RowsRemain`, and the firm is blocked as `PF-11c.rows_remain` with an alert.
   - This is the final purge transaction, which holds an id from its `for update`. It affects any firm purged long
     after its row's last write, for example a firm under a legal hold for a long time, then released.
   - At 100 transactions a second, 2^31 ids is about 250 days. The block repeats for half of every 2^32 cycle.
   - It is the probe's `ERROR: transaction ID 1224307 is in the future`, from the round-6 code path.

**Fix:**
- Rebuild forward from `cur`:
  `cand := cur::text::numeric + mod(fxmin::text::numeric - mod(cur::text::numeric, 4294967296) + 4294967296, 4294967296);`
  This transaction's ids are never below its top-level id, so the epoch edge is handled exactly.
- Read the status inside `BEGIN st := pg_xact_status(cand::text::xid8); EXCEPTION WHEN invalid_parameter_value THEN
  st := NULL; END;`. An id past the next one is not this transaction's.
- Refuse only on `st = 'in progress'`.
- Drop the `>= 3` clause, or reword it.

One case remains after the fix: an old raw xmin that happens to alias onto another session's id that is in flight
right now. It refuses once, which is fail-closed, and the next run passes. Name that in the comment.

**Test first:**
- Put the arithmetic in a small IMMUTABLE helper, for example `plat_writer_xid(cur xid8, x xid) RETURNS xid8`.
- Add pass/fail lines with made-up values:
  - `cur` = epoch end - 2 with `x` in the next epoch gives `cur + k`.
  - `x` = low(`cur`) + 1000 (a writer 2^32-1000 back) gives no error, and the firm is answered.

  Both fail on 1b9543bf80.
- Alternatively, cover the throw at the SQL level: a committed DELETED firm, asked from a transaction that holds an
  id, is still answered when its xmin is fabricated. A helper is the only practical way to fabricate one.

### Nit 1: the m1 fail lines run as the owner role, not as the role that broke it
- **Where:** `tests/check_pf11c_purge.ts:338-344`.
- **Bug class:** test does not mirror the attack.

Round-5 break m1 was `xr_app` in its own firm's scope. The new lines run through `sql()` as `xr_studio`. The refusal
does not depend on the role, so the lines still prove the rule. But an `xr_app` form, like the `asFirmFails` helper
with `set_config('app.firm_id', B, true)` and a closing `rollback`, would replay the break exactly.

## Earlier findings
- r5 Nit 1 (missing function hides every function): fixed in 1b9543bf80, root cause.
- r5 Nit 2 (reason 1's wording): fixed in 1b9543bf80.
- Round-5 break m1: fixed inside an epoch and proven by two lines. Important 1 above is about the edges of that fix.

## Questions (left-out work, P-582)
None new.

Verdict: Changes 1b9543bf80fcc4207ebc2e3cad335793979a9f8a
