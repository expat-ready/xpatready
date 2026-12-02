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

## Round 2 (diff only: d45874f..291b62133db538cf941ce02e9be7a56a697550fa)

Setup: copy `brk_aud1c` on :4699 (`isolated.sh … start --ttl 40`, then stopped: database and files removed) and scratch
database `xr_studio_brk_aud1c_s1` (a `pg_dump` of the copy), dropped after. Chains checked with SQL that recomputes every
hash with `aud_event_canonical` and checks seq 1..n and prev_hash links. Round 1's report text above is kept as written.

### Re-runs
* **M1 is fixed.** As `xr_app`: platform line, firm-less line for a random workspace uuid, platform line. They now get
  `platform` 1, `sample:<uuid>` 1, `platform` 2. Then 3 × `POST /api/demo/reset` gave 201, 201, 201. The orphan line was
  swept, `platform` is 1..2 and intact, and every chain is intact.
* **M2 is fixed.** On the scratch database, the Sample solo firm's id was moved away (owner) and a demo line naming that id
  was written (it went on the firm's chain, seq 34), followed by a platform line for the same firm (seq 35). The id was put
  back. The reset's delete is now refused (`DELETE refused`) and nothing is deleted. The firm's chain is 1..35, intact.
* **m4 is fixed for years past 9999.** The CH4 vector `20000-01-01…` agrees in both forms. See R2-m3 for the edges that remain.

### Attacks on the fixes
* **Normal reset with the narrowed rule.** One load, 3 resets, then 8 more resets, with 5 writers running at the same time
  (2 × demo lines by a demo id read *before* each insert, so the id is often stale; 1 × demo lines naming the Sample firm;
  1 × platform lines; 1 × an API call). Every reset returned 201, no write failed, and afterwards every firm, `platform`
  and Sample chain was intact. The firm-less lines written while no demo row existed (5 on `sample:<gone id>`) were removed
  by the next sweep, leaving 0 orphan lines. So the narrowed rule refused no line that a normal reset deletes.
* **Lines the reset should delete but cannot.** I could not find one. A line can only pass the old rule and fail the new
  one if its chain key and the delete rule disagree. Both use the same test, and the migration's back-fill uses that
  function too. The workspace guard means only the demo row is ever deleted and no row changes id or key. The only way I
  could make them disagree is M2's case, where the owner changes a Sample firm row (R2-m1).
* **xr_app against the replaced function.** It is still owned by `xr_wall_reader`, SECURITY DEFINER, with search_path
  pinned. Its ACL is the default, as AUD-1a's was. Calling it directly gives "trigger functions can only be called as
  triggers". `CREATE OR REPLACE` fails (no CREATE on `public`), and `DISABLE TRIGGER` fails (must be owner). With
  `app.audit_sample_reset=on`, deleting the head of `platform` is refused. A forged `chain_key='sample:zzz'` on a
  platform line was overwritten to `platform`. So there is no new path to delete a line from a firm or `platform` chain.
* **Migration.** The function is word for word AUD-1a's apart from the added `OLD."chain_key" LIKE 'sample:%'`
  (`migration.sql:157`). No other migration replaces `aud_event_no_change`. This migration is not on main yet, so no
  database that applied the d45874f version needs a checksum fix.

### Findings
**R2-m1. Minor: when the two rules disagree, every later reset is refused, with a generic 500 and no repair path.**
On the copy, I repeated M2's setup (the owner moves the Sample solo id away, a demo line names it, the id is put back).
After that, `POST /api/demo/reset` returned 500 "Something went wrong on the server" twice. The demo row and its data stay
as they were. Only the owner can repair it (switch the trigger off, or move the firm's id), because the line is
insert-only. This trade-off is intended (`migration.sql:143-147`), and chains stay whole. Each refused attempt still adds
one seed line per Sample firm to that firm's chain (the chain went from 33 to 36). That behaviour predates this change
(`demo.ts:557` runs before the transaction). It is Minor because it needs the owner to edit `platform_firm`. The PR should
list "a reset refused for good" next to m3, m5 and m6 as a known limit.

**R2-m2. Minor (the code involved predates this change): a reset that races a writer can leave part of a Sample chain until the next sweep.**
On the scratch database, `xr_app` wrote 3 lines on `sample:X` (X has no row). Session 1 started the reset's delete of
X's lines and held its transaction for 3 s. During that time, session 2 inserted a line for X. That insert read the old
head, which was not yet deleted, so it took seq 4. After both committed, `sample:X` holds only seq 4, and its prev_hash
names a deleted line, so the verifier reports the chain broken. In the app, the same window exists between the reset
transaction's `auditEvent.deleteMany` and its commit (`demo.ts:578-589`). `sweepOrphans` removes the line if the writer
committed before the sweep ran; otherwise it stays until the next reset. No firm or `platform` chain is affected. But
part 2's checker will flag that Sample chain if it checks Sample chains, and the migration's comment ("a reset removes
whole Sample chains") is not true for that window.

**R2-m3. Minor: the canonical time form is ambiguous for years BC and for ±infinity (the SQL side of m4).**
`aud_event_canonical` writes `at` with `to_char(…'YYYY…')` (`migration.sql:63`), which drops the era. `xr_app` wrote one
line at `0044-03-15 12:00+00 BC` and one at the same time AD, and both canonical texts were `0044-03-15T12:00:00.000000Z`.
`'infinity'` is also accepted, and its canonical text is `null`. Acting as owner (triggers off), I moved line 184 from
BC to AD and line 186 from `infinity` to `-infinity`. The full recompute still reported `platform` intact. These are
changes to a stored value that the hash does not bind, so the AUD-2 export would not catch them either. Separately, for
the `infinity` line the client reads `at` as null, and `canonicalAt` (`canonical.ts:60`) throws, while SQL hashes
`null`, so the two forms disagree. It is Minor because no writer on main sends such times and the tampering needs the
owner. Refusing them on insert, or writing them out in full, would close it.

### What held in round 2
M1 and M2 fixed. No gap in a firm's or `platform` chain after 12 resets with racing writers, the orphan sweep and a forced
disagreement between the rules. No reset failed in normal use. No Sample line that should be deleted was refused. No new
`xr_app` capability. Year 20000 agrees in both forms.

Verdict: Approve 291b62133db538cf941ce02e9be7a56a697550fa

## Round 3 (diff only: 0ace8b4..bb97fbab96d767e73bda4a2aff98403792f0452e; the seal at commit)

Setup: copy `brk_aud1c` on :4699 (`isolated.sh … start --ttl 40`, then stopped: database and files removed). All attacks
went to the copy's database as `xr_app` (raw pg and Prisma) or the owner, and to its API. Chains were checked two ways:
`verifyChain` + `unsealedLines` over every `chainKeys`, and SQL that recomputes every hash and checks seq 1..n and the links.
Note: at 06:01-06:04 UTC someone else edited `migration.sql`, `check_aud1c_chain.ts` and `review.md` in this shared working
tree (uncommitted). My copy was migrated before that, so every result below is for bb97fba. I did not test the edit.

**Lead 18 condition (1): PASS.** Two or more transactions on the same firm that commit at the same time give one unbroken
chain that `verifyChain` accepts. The script (deleted after) ran rounds of M jobs and released them through one barrier, so all
the commits landed together. The jobs mixed five chains (firm X, firm Y, `platform`, a Sample firm, `sample:<demo>`):
* raw pg transactions of 1-4 lines in random chain order, some of them:
  * with `savepoint`, two inserts, `rollback to savepoint`, then one more insert
  * with `release savepoint`, then a rolled-back savepoint on another chain
  * inserting a demo line, deleting it again (`app.audit_sample_reset` on) and inserting one more before commit
* Prisma interactive transactions with `auditEvent.create`
* single inserts with no transaction, and 5-row `INSERT … SELECT`

200 rounds × 12 jobs (7,380 lines) and 60 rounds × 40 jobs (7,398 lines): every line was counted. No chain broke (except
the ones I planted below), no line stayed unsealed, and no job failed. That includes an own-deleted line: no gap.

### Findings
**R3-M1. Major: `xr_app` sets a line's seq and prev_hash itself through `app.audit_head`, a GUC (a setting any session can change).**
`migration.sql` (bb97fba), `aud_event_seal`: `head := current_setting('app.audit_head', true)` is trusted when its chain matches.
As `xr_app`: `begin; insert` a line on the Sample solo firm's chain (head seq 3), then `set_config('app.audit_head', '<firm>'||chr(31)||'3'||chr(31)||repeat('ab',32), true); commit`.
The line was sealed as seq 4 with prev_hash `abab…`. Repeating that with seq `100` gave seq 101 (a gap). The next normal line
followed at seq 102. `verifyChain` then reported `link`, from seq 4 to 130: by the end of the pass, every later line of that
firm (demo resets and settings writes) was inside the broken range, so a real later tampering would be hidden in it.
This is insert-only, so it cannot be repaired. `app.audit_chains_locked` = `on` (also settable) skips the ordered lock step: two
transactions that wrote 20,000 lines on A then 1 on B, and the reverse, with commits released together, got `deadlock detected`.
The same pair without the setting committed cleanly (the lock order held). The uncommitted edit above reads the head from the table and drops the flag.
**R3-M2. Major: the seal finds its row by `id`, so an id used again after an own delete takes the deleted line's seal.**
`aud_event_seal`: `UPDATE … WHERE "id" = r."id" AND "seq" IS NULL` (the uncommitted edit keeps it). As `xr_app`: `begin`, insert line id I
in the demo workspace (`sample:<demo>`), set `app.audit_sample_reset` on, delete I, and insert I again for a new firm Z. Then `commit`.
The deleted line's seal ran first, read the head of `sample:<demo>` (2576), and wrote seq 2577 and that chain's hash onto
the new row on Z's chain. Z's own seal then found no unsealed row. Z's chain starts at seq 2577: `verifyChain` reports `gap`, from seq 1 to 2578,
for good. Against an older firm (head ≥ 2577), the commit was refused with a duplicate (chain_key, seq). No path on main does a
delete and a re-insert of one id in one transaction (`demo.ts:564-589` only deletes), so this needs raw SQL as `xr_app`. The same
id after `rollback to savepoint` held (the queued seal is dropped). Matching on more than the id would close it.

**R3-m3. Minor (documented exception, now shown): a deferred check that waits on a row at commit deadlocks with the seal.**
I made two scratch tables, `brk_p` and `brk_c` (a DEFERRABLE INITIALLY DEFERRED foreign key to `brk_p`). T1 (`xr_app`): audit line on firm X, then `select … from brk_p
where id=1 for update`, then hold. T2: audit line on X, then `insert into brk_c values (1,1); commit`. T2's seal took X, and its FK check waited
on T1's row. T1's commit waited for X: `deadlock detected`, and T1 was aborted. Without the seal, both would commit. On main,
`client_group_answer_superseded_by_id_fkey` and the deferred exclusions `case_participant_one_principal` and `fo_availability_one_zone`
have this shape. With the exclusions, one of the two writers fails anyway, so only the error changes. I found no FOR UPDATE on
`client_group_answer`. The comment's "none on main" claim stands as far as I could check.
**R3-m4. Minor: the cost of the seal at commit.** One transaction of 10,000 lines on one chain: insert 0.23 s, commit 0.50 s.
100,000 lines: insert 2.3 s, commit 5.4 s. A one-line `platform` write sent during a 100,000-line `platform` commit waited 3.3 s.
Each line is written twice: the seal's UPDATE changes the indexed `seq`, so it is not a HOT update (an in-place update that
skips the indexes), and every index gets a second entry. That left one dead tuple per line (`n_dead_tup` 233,164 against 231,422 live).
The trail is insert-only, but it now depends on autovacuum.
**R3-m5. Minor: REPEATABLE READ and SERIALIZABLE writers fail most commits under contention** (as designed, P-607 (3)). Running
30 rounds × 12 jobs, 248 of 360 RR jobs got 23505 on `audit_event_chain_key_seq_key`, and 236 SERIALIZABLE jobs got 40001 or 23505. Every
chain stayed intact. Every RR transaction on main that I read only reads (`firm-read` writes its export line in its own
READ COMMITTED transaction), so this is a trap for a future writer, most of all on the shared `platform` chain.
**R3-m6. Minor: the owner can seal its own uncommitted line with any values, with no DDL.** As the owner: `begin; insert`,
`set_config('app.audit_sealing','on',true)`, then `update … set seq=7, prev_hash='\x00'`, then `commit`. The line keeps seq 7 (`gap` 1..7). That is no new
power (the owner can switch the triggers off), but this route needs no `ALTER TABLE`. On a committed sealed line, the owner's
UPDATE is refused, even with the setting on.

### What held in round 3
* `xr_app` cannot use the UPDATE exception: `permission denied for table audit_event`, even with `app.audit_sealing` on.
  Changing `chain_key` or `summary`, or re-sealing a sealed line, is refused for the owner too.
* `SET CONSTRAINTS aud_event_seal IMMEDIATE` in a savepoint that was then rolled back: the line was sealed again at commit and
  no seq was lost (3211, 3212). Switching IMMEDIATE on in mid-transaction, then adding lines on a second chain, then switching back to DEFERRED: every chain intact.
* A wrong `app.audit_chains` list cannot change a chain or a hash. It only changes the lock order (R3-M1).
* The demo reset: after `POST /api/demo/load`, 8 resets (all 201) ran during 8 raw writers and 2 API writers. The raw writers made 6,651
  transactions across demo, stale-demo, `platform`, firm and Sample-firm lines, with no failures. No firm, `platform` or Sample
  chain broke. Writers that used a gone demo id left 40 small `sample:<gone id>` chains, which are intact and swept by the next reset (R2-m2).
* A real deadlock between the seal and app row locks: none in any concurrent run (more than 900 transactions on several chains, in random order).
* `check_pf27_lock.ts`: 28 passed, 0 failed (the CI deadlock is gone). `check_aud1c_chain.ts` part A: 36 passed. Part B
  needs its own copy and port (`fetch failed`), so it was not counted.

Verdict: Changes bb97fbab96d767e73bda4a2aff98403792f0452e

## Round 4 (diff only: bb97fba..5248fed1e20bba547194ade90df8f6f4ffcb290c; the seal reads no setting and takes its row from the table)

Setup: copy `brk_aud1c` on :4699 (`isolated.sh … start --ttl 40`, then stopped: database and files removed). The copy was migrated
from 5248fed. All attacks ran as `xr_app` (raw pg) unless marked owner. Every run was checked two ways: `verifyChain` +
`unsealedLines` over every `chainKeys` (tsx script in the copy's `var/`, removed with it), and SQL that recomputes every hash and
checks seq 1..n and the links. Note: during the pass, someone else moved this shared tree to d81636e. The migration only moved
folder (`20261202053000` → `20261202103000`, 100 % similar; line numbers below fit both). `check_aud1c_chain.ts 4699 xr_studio_brk_aud1c`
ran on d81636e's test file: 43 passed, 0 failed. Two older `xr_studio_aud1c_{bare,empty}_{20002,27690}` databases are not mine and were left alone.

**1. R3-M1 (a forged head or lock flag in `app.audit_head` / `app.audit_chains_locked`): PASS.** I repeated round 3's steps on a new
firm and on the Sample solo firm: a head at seq 100 set after the insert, seq 3 set before it, and seq 500 with the flag on and 2 lines.
Both chains came out 1..5 and 1..8, and no prev_hash was `abab…`/`cdcd…`. With both transactions setting the flag, 10 rounds of
2,000 lines on A then 1 on B against the reverse all committed, with no deadlock.
**2. R3-M2 (an id used again after an own delete): PASS.** The demo line I was deleted and I was written again for a new firm Z:
Z is seq 1, and `sample:<demo>` did not move. For an old firm (head 2001), the new line got seq 2002 with no 23505. For a gone
workspace id, it went to `sample:<gone>` seq 1.
**3. Lead 18 condition (1): PASS.** 100 rounds × 12 and 30 rounds × 40 jobs, with commits released together. The jobs used one firm
F, plus a second firm, `platform`, savepoint rollbacks, and demo delete + id reuse onto F. F got 2,734 and 2,706 lines (exactly
what was committed, seq = count), 0 failures, and each transaction's F lines stayed together. `verifyChain`: 117 chains, 175,352 lines, 0 broken, 0 unsealed.

### Findings
**R4-m1. Minor: the commit now costs lines × chains, not lines + chains.** `migration.sql:161-163`: every seal run splits the
whole `app.audit_chains` string and calls `pg_advisory_xact_lock` once per chain in it. At bb97fba the flag made that a one-time step;
the comment's "taking a held lock again costs nothing" is not true at scale. Commit times for one transaction:
100,000 lines on 1 chain: 5.8-6.1 s (round 3: 5.4 s; insert 2.6 s). 100,000 lines over 3 chains: 6.0 s. Over 100 chains: **18.3 s**.
One line each for 2,000 firms: 5.3 s. For 10,000 firms: **133 s**, holding all 10,000 chain locks the whole time, so every
other commit on those firms waits. Every writer on main is a one-line `Audit.log` / `auditEvent.create`
(`audit-event.ts:65,87,119`). I found no transaction that writes to many chains, so it is Minor. Taking the sorted locks only on
the first run that sees a given list (for example, comparing a hash of the list kept in a local variable, never trusting a flag),
or only when the list has grown, would bring back linear cost.
**R4-m2. Minor (in bb97fba too; first seen now): one transaction that writes to more than about 6,400 chains fails at commit.**
One line each for 30,000 firms: `ERROR: out of shared memory`, `HINT: … max_locks_per_transaction`, raised at `aud_event_seal() line
10` (64 × 100 connections). The lock table is shared, so while it is full, unrelated sessions can also fail to take any lock.
No writer on main does this (see m1).
**R4-m3. Minor: "No caller-set setting decides a head or skips a lock" (`migration.sql:131`; also ":129 never wait on each other in a
circle") is still not true for `app.audit_chains`.** Setting it after the inserts skips the early ordered locks, so a forger's runs
take chain locks in line order. Each round: honest X wrote 2,000 lines on A + 1 on B; Y wrote the reverse and then set the list.
* Y set it to `''`: 2 of 10 rounds ended with **X** (the honest one) aborted for `deadlock detected`.
* Y set it to only B plus junk: 4 of 10 X aborted.
* Both cleared it: 10 of 10 had a deadlock.
* Mixed run (8 jobs × 60 rounds over 3 firms in random order, half of them forging `''`, junk, one key, or a reordered list):
  118 of 240 honest commits deadlocked.

Every chain stayed intact (78,997 lines, all counted, 0 broken). This is no new power: with no forged list, Y taking the higher
chain lock itself with `pg_advisory_xact_lock` (EXECUTE is granted to PUBLIC) aborted X in 3 of 10 rounds. The body comment (`:157-160`)
says this correctly. Only the header claim is too broad.

### Attacks on the new code that held
* **Forged list → broken chain:** none. With an empty list, junk, another firm's key, a subset, or a padded list set before or after
  the inserts, the head is always read from the table under the line's own chain lock (`:168`, `:174`). All counts and hashes matched.
* **Id reuse across subtransactions:** these all came out right: delete + re-insert inside a released savepoint; the same inside a
  rolled-back savepoint (the demo line sealed at head+1, Z empty); a re-insert rolled back, then a second delete + re-insert onto Z2;
  a savepoint delete rolled back (line kept and sealed); a `rollback to` of the first insert and the id reused; a plpgsql
  `EXCEPTION` block undoing the first insert.
* **Two lines with the same id across a savepoint:** the primary key on `id` allows only one at a time (a second insert from another
  session got 23505 after waiting). The first line's queued seal is dropped (rolled back) or does nothing (`NOT FOUND` / distinct).
* **Row identity:** an identical line (same id, chain, summary, NULL detail, same `now()`) deleted and written again 3 times, with
  other lines between, was sealed once: the Sample head moved by exactly the surviving lines, with no gap. `IS DISTINCT FROM` treats
  NULLs as equal: every line here had NULL detail, entity_key and case_id, and all were sealed. Columns are uuid, text (default
  collation), jsonb, timestamptz, enum, bigint and bytea, so every one has an equality operator. The hash is taken from the table row
  `r`, never from `NEW`, so a jsonb that is equal but written differently (1.0 vs 1.00) cannot be sealed under the wrong text.
  The chain lock fits, because chain_key is part of the comparison.
* **A FOR UPDATE wait at commit (`:171`):** none. T1 deleted I and wrote it again while T2 inserted I: T1's commit took 4 ms, and T2
  got 23505. T3 deleted the owner's never-sealed demo line O and wrote O's id for a firm, while T4 tried to delete O: T3's commit
  took 5 ms, T4 deleted 0 rows, and O's id is the firm's seq 1. The row is the transaction's own and uncommitted, no foreign key points
  at `audit_event`, and no other session can see the row to lock it.
* **The new delete-branch tests** pass in the suite (CH8, review round 3, Important 2).

Verdict: Approve 5248fed1e20bba547194ade90df8f6f4ffcb290c
