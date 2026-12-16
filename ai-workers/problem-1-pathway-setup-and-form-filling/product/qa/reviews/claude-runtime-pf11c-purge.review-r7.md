# Review r7: claude/runtime-pf11c-purge (PF-11c part 2, the firm purge step: data erasure), PR #5609

This is a diff-only review (root REVIEW.md §6, P-277/P-293). It reads only
`git diff 1b9543bf80 471d985b491842e32b2ca455d2ed9492d4eeb412 -- '*.sql' '*.ts'`, from code commit `471d985b49`. That diff
changes `migration.sql` (+18/-7), `rollback.sql` (+1) and `tests/check_pf11c_purge.ts` (+19/-4). The later commit
`ab8bf0543e` changes only the PR body file. This is a risky PR (§5: data erasure, a migration), so LR-133 applies. I
raise nothing outside this diff.

**Summary: 0 Important, 2 Nit, 0 Pre-existing.**

## What I ran (checkout at ab8bf0543e, code identical to 471d985b49; PostgreSQL 18.3 on 127.0.0.1:54329; no app server, never :4400)
- `npx tsx --tsconfig api/tsconfig.json tests/check_pf11c_purge.ts`: **73 passed, 0 failed**. All four m1 and I1 lines
  pass.
- `npx tsx tests/check_csw4_walls.ts`: **40 passed, 0 failed**.
- `npx tsx --tsconfig api/tsconfig.json tests/check_pf12_walls.ts`: **111 passed, 0 failed**.
- Probes in a scratch database (`r7probe`, since dropped), with the helper copied from migration.sql:81-84:
  - `pg_xact_status(<next id + 1000>)` raises `ERROR: 22023: transaction ID 1288959 is in the future`, at
    `TransactionIdInRecentPast, xid8funcs.c:121`. SQLSTATE 22023 is `invalid_parameter_value`.
  - `pg_xact_status('3'::xid8)`, an id older than the oldest clog id, returns **NULL** and does not raise.
    `'0'` gives NULL; `'1'` and `'2'` give `committed`.
  - Inside a transaction with a savepoint, the savepoint's row maps to `cur + 1` and reads `in progress`. After
    `RELEASE SAVEPOINT` it still reads `in progress`.
  - In the same transaction, the row written by an older committed transaction maps to `cur + 2^32 - 2`. A DO block that
    copies the function's `BEGIN … EXCEPTION WHEN invalid_parameter_value` catches that error.
  - Made-up values: `plat_writer_xid(5·2^32-3, 4)` = `5·2^32+4` (the next epoch), and
    `plat_writer_xid(5·2^32-3, 2^32-3)` = `5·2^32-3` (the caller itself).
  - `pg_proc` for the helper shows `proacl` NULL (the default: EXECUTE to PUBLIC), `provolatile` = `i`, and
    `proconfig` = `{search_path=pg_catalog}`.

## The questions asked

**The forward formula** (`migration.sql:81-84`). It is correct:
- `cur + ((x - cur mod 2^32) mod 2^32)` is the only id that is at or after `cur`, less than `cur + 2^32`, and has low
  32 bits `x`.
- **The caller's own id** maps to itself (offset 0).
- **A savepoint in the next epoch:** a savepoint's id is above `cur` and below the next id, and an open transaction can
  never span 2^32 ids. So the mapping is exact across the epoch edge, which was r6 Important 1, failure 1.
- **Old writers:** they map to `cur + 2^32 - d`, where d is their distance behind `cur`. That id is past the next id
  unless at least `2^32 - d` ids were assigned while this transaction was open. The id raises "in the future", and the
  function reads that as not in progress.
- The only exception is a frozen raw xmin from an earlier cycle that lands in `[cur, next)`. It is refused only if that
  id is in progress right now, which fails closed. Committed or aborted ids pass. The comment at 98-99 names this case.

**Errcode and "too old".** PostgreSQL 18's `src/backend/utils/adt/xid8funcs.c` (REL_18_STABLE),
`TransactionIdInRecentPast`, does the following:
- Lines 116-121: `errcode(ERRCODE_INVALID_PARAMETER_VALUE)` with "transaction ID %llu is in the future". The probe
  confirms SQLSTATE 22023.
- An id older than `oldestClogXid` makes it return false, so `pg_xact_status` returns NULL and does not raise (probe:
  `'3'`).
- Non-normal ids return true before the future check, so `pg_xact_status` gives `committed`, never `in progress`.

So the handler at migration.sql:102-104 catches exactly the "future" case. "Too old" needs no handler, and either way
`st` is never `in progress`. An `ERROR` raised while `XactTruncationLock` is held is released by the subtransaction
abort (LWLockReleaseAll), so catching it is safe.

**CS-W4 and the default EXECUTE.**
- The helper is owned by the migration role, not `xr_wall_reader`, so the CS-W4 reader-owned function walls do not
  see it. `check_csw4_walls.ts` is still 40/40, and the M2 exception still covers exactly
  `plat_firm_rows_left(uuid,text[])`.
- Default EXECUTE to PUBLIC is harmless. The helper reads no table, catalog or setting. Its search_path is pinned to
  `pg_catalog`, and it is IMMUTABLE pure arithmetic over its two arguments.
- The SECURITY DEFINER caller resolves it through its pinned `pg_catalog, public, pg_temp` path, as it already does for
  `platform_session_firm()`.
- `rollback.sql:7` drops it after `plat_firm_rows_left`.

**Is a legitimate caller now wrongly refused?** No, apart from the fail-closed alias case above.
- The purge's final transaction holds an id from its `for update`. Its firm row's writer is older than `cur`, so the
  status read raises "in the future", is caught, and the firm is answered. Before this fix, that row made the function
  throw half of the time (r6 Important 1, failure 2).
- The line "a caller holding an id gets an answer" proves this. In the test database D's writer is older than the
  caller, so the line goes through the caught error every time.
- A committed writer newer than `cur`, seen under READ COMMITTED, maps exactly and reads `committed`.
- Callers with no id skip the check, unchanged.

## Findings

### Nit 1: the helper line's "old writer" clause does not tell the two rules apart
- **Where:** `tests/check_pf11c_purge.ts:346-352`.
- **Bug class:** a test assertion that is not discriminating.

`at(back, (back - (E - 1000n)) % E) === String(back + 1000n)` also holds under the old backward rule. Both rules map
low bits 1500 against `cur` low 500 to `cur + 1000`. The line still fails on the backward rule through its savepoint
clause, and the old-writer behaviour is really proven by the next line (the caught error). The comment "never into the
past" is true, but this clause is not what proves it.

**Fix (optional):** add a clause that tells the rules apart: a writer whose low bits are just below `cur`'s, for
example `at(back, 499n)`:
- the forward rule gives `back + E - 1` (in the future, so caught);
- the backward rule gives `back - 1`.

Or reword the comment to say the clause documents the mapping.

### Nit 2: the m1 lines commit if the refusal ever regresses
- **Where:** `tests/check_pf11c_purge.ts:342-343` together with the `asFirmFails` helper at line 31, which ends in
  `commit`.
- **Bug class:** test isolation.

Round 6 used `sqlFails(... rollback)`. Through `asFirmFails`, a regression would commit firm B as DELETED. The line
still fails on its "stays live" check, so the regression is caught. But B stays DELETED for every later line, which
could make the failure report noisier. **Fix (optional):** pass `…; rollback` inside `q`, so the trailing commit has
nothing to commit.

## Earlier findings
- **r6 Important 1** (writer id rebuilt from the wrong window): **fixed, root cause.** The writer id is now rebuilt
  forward from `cur` (migration.sql:81-84, 101-102), and a future id is read as not in progress (102-104).
  - The `>= 3` skip, built on the wrong idea that freezing rewrites xmin, is gone.
  - The fail-closed alias case is named in the comment.
  - A helper line covers the arithmetic, and an SQL line covers the throw.
- **r6 Nit 1** (m1 lines run as the owner role): **fixed.** Both lines now run as `xr_app` in firm B's scope through
  `asFirmFails`, replaying round-5 break m1 as it was done.

## Questions (left-out work, P-582)
None new.

Verdict: Approve 471d985b491842e32b2ca455d2ed9492d4eeb412
