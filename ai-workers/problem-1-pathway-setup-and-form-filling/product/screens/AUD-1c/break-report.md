# AUD-1c part 1 break report, round 1 (R1.97 tamper-evident audit chain)

Target: `d45874fba95a76dc2782594e1d4cbb0df368c532` (branch `claude/gracious-clarke-i5jbno`). There is no screen in this part,
so the attacks went through the database (as `xr_app`, the app's role) and the API.
Setup: an isolated copy `brk_aud1c` on :4699 (`isolated.sh … start --ttl 40`, then stopped), and scratch databases
`xr_studio_brk_aud1c_s1`/`_s2` on 127.0.0.1:54329 with every migration applied in order. Both scratch databases were
dropped and the scratch scripts deleted. Note: while this pass ran, the branch moved on to 851c2bb ("a workspace with no
row is Sample"). Every result below is for d45874f: the copy and the scratch databases were built before that commit.

## Findings

### M1. Major: a real demo reset cuts a gap in the `platform` chain (an orphan line's chain key ≠ the delete rule)
* Where: `prisma/migrations/20261202030000_audit__aud1c_hash_chain/migration.sql:81-91` (`aud_event_chain_key` treats a line
  as Sample only when its workspace exists and has key `demo`). The delete rule is `20261117124500_aud1a_audit_insert_only/migration.sql:102`.
  It also lets the reset delete a line whose workspace has **no row**, which is what the orphan sweep does (`api/src/demo.ts:611-616`).
  The back-fill uses the same function, so an orphan line that is already on the trail goes onto `platform` when the migration runs.
* Reproduction (copy :4699, `xr_app` through Prisma, then the real route):
  `auditEvent.create` with three lines, all with firm none: one in platform-audit, then one with `workspaceId` = a random uuid,
  then one more in platform-audit. Result: chain_key `platform`, seq 1, 2, 3, and `verifyChain` reports every chain intact.
  Then `POST /api/demo/reset {"confirm":"RESET"}` returns 201. Afterwards `platform` holds seq 1 and 3 only, and `verifyChain` gives
  `platform: gap seq 2..3`. The same steps as SQL on the scratch database gave the same gap.
* Expected (the migration's own claim and P-571 (1)): a reset never breaks the platform chain. Actual: the chain is
  broken for good, because the trail is insert-only and the gap cannot be repaired. Part 2's checker would raise the alarm on every run.
* How it happens in the app: a request or AI step reads the demo workspace id, the reset commits, and then the request
  writes its line. `ws.id()` checks the row first (`api/src/core.ts:129`), but that check and the later write are not atomic.
  I fired 3 rounds of 8 parallel `POST /library/forms/:code/role` calls during a reset and none landed in the gap
  (0 orphan lines). So I proved the precondition at the database level only, not through an API race.
* The commit after this one, 851c2bb, changes exactly this predicate. I did not re-test it.

### M2. Minor: the same root cause with the Sample firm rows (not covered by 851c2bb)
* Where: also `migration.sql:81-91`. The chain key reads `platform_firm` when the line is written; the delete rule reads it
  when the line is deleted. If a Sample firm row is missing when a demo line naming its id is written, the line goes on the
  chain keyed by that firm's uuid. The same chain also holds the Sample firm's platform-audit lines, which are never deleted.
* Reproduction (scratch `_s2`): delete both Sample firm rows (owner). As `xr_app`, insert one demo-workspace line with
  firm_id = `5a3b1e00-…0001` (seq 1), then one platform-audit line with the same firm (seq 2). Put the Sample firm row back,
  then run the reset's delete with `app.audit_sample_reset` on. Seq 1 is deleted and seq 2 is left: that chain now has a gap at seq 1.
* Why only Minor: both `demo.ts:454` and `demo.ts:557` seed the Sample firms before they write. A rule that cannot drift
  would be for the delete rule to read the stored `chain_key LIKE 'sample:%'` (offered as an idea, not new scope).

### m3. Minor: the chain lock is held until commit, so one open transaction stalls every audited write on its chain
* Where: `migration.sql:134` (`pg_advisory_xact_lock`). The design is written down, but what it costs is not.
* Reproduction (copy :4699): as `xr_app`, in psql, `begin; insert` a line into the demo workspace, then `pg_sleep(8)`.
  During that time, `POST /api/library/forms/IMM%201295/role` took **7.0 s and returned 500**: Prisma error P2028, the
  interactive transaction timed out (`api/src/form-library.ts:274`). The `platform` chain is shared by every firm-less line
  on the platform, so it is one global point where writers queue. If one transaction writes an audit line and then takes
  another lock, while a second transaction takes them in the opposite order, PostgreSQL detects a deadlock. That was not
  possible before this change. I found no path on main that does this, so it is not reproduced.

### m4. Minor: canonical.ts cannot express the times that writers are allowed to store
* `at` is whatever the writer passes. Through Prisma, `at: new Date("+020000-01-01Z")` was accepted. SQL's form is
  `"20000-01-01T…"`; `canonicalAt` refuses it (`api/src/platform/audit/canonical.ts:60`, the `^\d{4}` pattern). The
  check that runs in SQL says intact, but the independent form (which part 2 and AUD-2 rely on) cannot recompute the
  line. Years below 1000 agree.

### m5. Minor: values at write time hash differently in TypeScript from what is stored
* Run `canonicalJson` on the detail object the writer held in memory, before the write: `{d: new Date(...)}` gives `{"d":{}}`,
  but jsonb stores the ISO string; `{nan: NaN}` makes it throw, but jsonb stores `null`. After a read-back the two forms
  agree, so only a caller who hashes the in-memory value is hit. 851c2bb refuses a Date for `at`, but not inside `detail`.

### m6. Minor: the verifier says "intact" for a chain that does not exist
* `verifyChain(db, "AAAAAAAA-…")` (an upper-case firm id) or any unknown key returns `{intact: true, read: 0}`
  (`api/src/platform/audit/chain/verify.ts:52`). A part-2 route that passes a request's firm id would show "intact" when it
  checked nothing.

Note, not a finding: the verifier recomputes hashes with the in-database `aud_event_canonical`. Only the owner can bypass
the triggers, and the owner could also replace that function. That is the same as the documented limit "a chain rewritten
to its end", which the AUD-2 export is there to catch. `xr_app` cannot create a function that would shadow it: it has no
CREATE right on the database or on `public`.

## What held
* Forged columns: `chain_key='platform'`, `seq=99`, and junk hashes were overwritten in every case. That covered a multi-row
  `INSERT … SELECT generate_series` (seq 1..5 in order), `COPY … FROM stdin` with `chain_key`/`seq` columns, and
  `ON CONFLICT DO NOTHING` (no row, no seq used up).
* Savepoints: insert, `rollback to savepoint`, insert again gave seq 6 and 7, no gap and no fork. With REPEATABLE READ the
  stale head is refused (the existing CH1 test). `xr_app` cannot turn the trigger off.
* Canonical form for lines written through Prisma, comparing the TypeScript form on the read-back with SQL, text and hash:
  * keys that differ only by normalisation (`é` vs `é`, `Å` vs `Å`)
  * the numbers 5e-324, 1.797e308, -1e-7, 1e21, 123e-20, 0.1+0.2, -0, 2^53+2 and 1e-6
  * nested empty arrays and objects; a top-level string, number or boolean
  * U+2028, U+2029, DEL, soft hyphen, BOM, U+FFFD, an emoji, ESC
  * a 200 KB string, a `__proto__` key, and Arabic or Chinese text in summary
  
  Every case agreed. `\u0000` is refused by jsonb before the trigger runs (that refusal predates this change).
* A session with a different TimeZone (Asia/Kolkata) gets the same verdicts, because `at` is timestamptz and the form converts to UTC.
* `aud_event_chain_key` (SECURITY DEFINER, executable by PUBLIC) returns only `sample:<ws>`, a firm id, or `platform`. Even in a
  firm session (`app.firm_id` set, `platform_firm` hidden by row security) it reveals nothing beyond whether a uuid is a
  public Sample firm id or the demo workspace. Its `search_path` is pinned, and `xr_app` cannot create objects to plant in it.
* The verifier on tampering, with the range right: the existing CH2/CH3 tests, plus M1's gap reported as `platform` only, seq 2..3.
  Other chains were not marked.
* Readers: `findUnique`/`findMany` return none of the four fields, and the firm-closure bundle's JSON works. The raw readers
  (`firm-read`, `access/search`, `report`, `case-work.ts:74`) list their columns, and no `select *` or `row_to_json` reads the trail.
* `pg_dump -Fc` / `pg_restore` into a new database gave the same chain digest and every hash recomputed (22 of 22):
  the triggers are restored after the data, so nothing was chained again.
* Demo load followed by 3 resets with parallel writers: every chain intact afterwards, except the case planted in M1.

Verdict: Changes d45874fba95a76dc2782594e1d4cbb0df368c532
