# AUD-1c part 1 review, round 1 (R1.97 tamper-evident audit chain)

Reviewed commit: `d45874fba95a76dc2782594e1d4cbb0df368c532` on `claude/gracious-clarke-i5jbno`, base `origin/main` ea7fa8297
(`git diff origin/main...d45874f`, 6 files). Root `REVIEW.md` applies. This is a **risky PR** (schema and migration, §5), so each
Important must be fixed, or resolved with a one-line reason I accept, before Approve.

**1 Important, 1 Nit, 0 Pre-existing**

## What I ran
* The builder's suite on my own copy (`isolated.sh rev_aud1c 4698`, database `xr_studio_rev_aud1c`):
  `tests/check_aud1c_chain.ts 4698 xr_studio_rev_aud1c` gave **28 passed, 0 failed**.
* A reproduction of finding 1 on the same copy, after the suite, using the real reset route (commands under finding 1).
* I read the trigger order, the lock, the canonical form in SQL and TypeScript, the back-fill, the SECURITY DEFINER
  function, and each `RepeatableRead` call site on main (none writes an audit line: person-export's build is READ ONLY,
  the drafts/reads/tax/pay ones are reads).
* No journey test: no screen or route changes in this part, so there is no journey to walk. Journey score: not
  applicable.

## Findings

### 1. Important: the Sample chain key misses the "workspace is gone" branch of the delete rule, so a legitimate demo reset breaks the `platform` chain (or a firm's chain)
* **Where:** `prisma/migrations/20261202030000_audit__aud1c_hash_chain/migration.sql:79-88` (`aud_event_chain_key`), also
  used by the back-fill at `:94`. The comment at `:8-11` says the Sample chain is "exactly the set of lines the demo
  reset may delete". It is not.
* **Bug class:** insert-time and delete-time rules disagree (a key computed once that should mirror a rule checked later).
* **What happens:** AUD-1a's `aud_event_no_change` lets the reset delete a line when its workspace is the demo one
  **or no longer exists** (the orphan sweep, `api/src/demo.ts` `sweepOrphans()`), and its firm is none or a Sample
  firm. `aud_event_chain_key` only tests "the workspace exists and its key is `demo`". So a line written for a workspace
  id that has no row **at insert time**, with no firm, goes on `platform`. The next reset's sweep is allowed to delete
  it, and that leaves a gap in `platform`. The real path is the race `sweepOrphans` exists for: a request or AI step
  that read the demo workspace id before the reset's transaction commits and writes its audit line after. The back-fill
  has the same hole: any orphan line on the trail when the migration runs is chained on `platform`. The same reasoning
  applies to the Sample firm rows (the key reads `platform_firm` at insert, the delete rule reads it at delete). That one
  only bites if a Sample firm row is missing when a line is written, which seeding makes unlikely.
* **Reproduced on my copy (as the app's role, then the real reset route):**
  ```
  insert ... workspace_id = gen_random_uuid() (no such workspace), firm none  -> chain_key 'platform', seq 2
  insert ... workspace_id = the platform-audit workspace                      -> chain_key 'platform', seq 3
  POST /api/demo/reset {"confirm":"RESET"}                                    -> 200
  select ... where chain_key='platform'                                        -> 2 lines, min 1, max 3
  verifyChain(db, 'platform') -> {"intact":false,"fromSeq":"2","toSeq":"3","reason":"gap"}
  ```
  When part 2's checker lands, this raises `audit.chain_integrity_failure` on `platform` after an ordinary reset. That
  is the outcome the founder's rule that a demo reset never touches a firm's or the platform's record, P-571 (1), and
  this row's text rule out.
* **Fix (root cause):** in `aud_event_chain_key`, use the delete rule's workspace test word for word: `WHEN (NOT EXISTS
  (SELECT 1 FROM "workspace" w WHERE w."id" = ws) OR EXISTS (SELECT 1 FROM "workspace" w WHERE w."id" = ws AND w."key"
  = 'demo')) AND (<firm none or Sample, unchanged>) THEN 'sample:' || ws::text`. `aud_event_workspace_guard` lets only
  the demo row be deleted and never changes an id, so a gone workspace is a demo one or never existed. Either way its
  lines are deletable today and belong on a Sample chain. Correct the comment at `:8-11`. Add the failing-then-passing
  test to CH8 (and to CH6 for the back-fill): write a firm-less line for a workspace id that does not exist, run the real
  reset, and check that `platform` and every firm chain stay intact. On this commit that test fails as above.

### 2. Nit: `canonicalAt` accepts a `Date` and pads it with `000`
* **Where:** `api/src/platform/audit/canonical.ts:60`.
* **Bug class:** silent precision loss.
* **Why:** `at` is `timestamptz(6)` and the database default writes microseconds. A `Date` read back through Prisma has
  milliseconds, so `canonicalLine` on it gives a wrong hash with no error, unlike the string path, which refuses a time
  that is not to the microsecond. Nothing in part 1 passes a Date to it (the verifier hashes in SQL). Before part 2
  relies on it, refuse a `Date` (or accept one only when the caller says the line was written with milliseconds).

## Checked and correct (no finding)
* **Concurrency:** the lock is taken after the key is known and before the head is read. Under READ COMMITTED, each
  statement in the plpgsql trigger gets a fresh snapshot, so the head read sees the last committed writer, and within one
  statement a later row sees earlier rows (row-level BEFORE trigger visibility). At REPEATABLE READ or above, a stale head
  hits the unique `(chain_key, seq)` and the insert is refused, never forked (CH1 fail proves it). Removing the lock
  fails CH1 (the builder's mutation).
* **Trigger order:** `aud_event_chain` sorts before `aud_event_fill`. It fills `actor_type` from the same mapping before
  hashing, and `aud_event_fill` only refuses or writes the same value, so the stored line equals the hashed line. Column
  defaults (`id`, `at`) are applied before BEFORE triggers. There are no other BEFORE INSERT triggers on the table.
* **Canonical agreement:** `to_json(text)` and `JSON.stringify` escape the same set (`"`, `\`, `\b\f\n\r\t`, other
  control characters as lowercase `\u00xx`; DEL, U+2028/9 left as they are). Keys are sorted by UTF-8 bytes (`COLLATE
  "C"` against `Buffer.compare`). jsonb prints numbers without an exponent and `canonicalNumber` matches that. `at AT
  TIME ZONE 'UTC'` on a `timestamptz` gives a plain timestamp, so the text does not depend on the session's time zone.
  `concat_ws` never meets a NULL (every argument is coalesced, and `aud_event_canonical_json` never returns NULL). The
  shared vector and 100 random lines agree (CH4, CH5).
* **Back-fill:** it runs inside the migration's one implicit transaction under the `ADD COLUMN` lock, so nothing is
  inserted between the back-fill and the trigger. It orders by time then id, chains each key from the zero hash, and
  switches off `aud_event_no_change` only for its own new columns (CH6). The orphan case is finding 1.
* **SECURITY DEFINER** `aud_event_chain_key`: pinned `search_path` with `pg_temp` last, reads only `workspace` and
  `platform_firm`, plain parameters, no dynamic SQL, owned by the wall reader role as in AUD-1a. The trigger function
  itself runs as the invoker.
* **Tests:** each rule has a pass and a fail, except the reset rule. CH8's "fail" only shows the old Sample chain went.
  It never sets up a deletable line outside it, which is why finding 1 passed. The fix's test closes that gap.

## Questions (left-out work, for the Lead's X-row or register row)
* Part 2 (named in the row): the 30-minute and weekly checker with the last verified seq per chain, the content-free
  alert, the `audit.chain_verify_ok` metric, the two integrity routes, `api/src/features/audit-chain.ts`, and the
  `chain.restarted` line. Also part 2: how the checker treats a `sample:<gone workspace>` chain. A line written into the
  old demo workspace during the reset's transaction lands after the deleted lines' seq and stays until the next sweep.
* The per-chain lock is held to the end of the writer's transaction. Any long transaction that writes a firm's audit
  line early makes every other audit write of that firm wait. Two transactions writing to two chains in opposite order
  can deadlock (PostgreSQL aborts one). This follows from the row's design; it needs a register line, not a change here.
* A column added to `audit_event` later is not covered by `xr-audit-chain/1` until the form's version is raised. That
  rule should be written down for whoever adds the next column.

Verdict: Changes (finding 1 has a clear fix; risky PR, so it must be fixed before Approve).

Reviewer: Changes d45874fba95a76dc2782594e1d4cbb0df368c532

---

# Round 2 (diff only, P-277)

Reviewed commit: `291b62133db538cf941ce02e9be7a56a697550fa`. Read only `git diff d45874f..291b621 -- …/prototype/studio`
(3 files: `canonical.ts`, the AUD-1c `migration.sql`, `tests/check_aud1c_chain.ts`). Risky PR (schema and migration),
so each earlier Important has to be fixed before Approve (LR-133).

**0 Important, 0 Nit, 0 Pre-existing**

## What I ran (own copy `rev_aud1c` on :4698, stopped afterwards)
* `tsx --tsconfig api/tsconfig.json tests/check_aud1c_chain.ts 4698 xr_studio_rev_aud1c`: **32 passed, 0 failed**.
* `tests/check_aud1a_insert_only.ts` on the same copy: **42 passed, 0 failed**.
* Mutation A (the migration without `AND OLD."chain_key" LIKE 'sample:%'`): 31/1. The one failure is "CH8 fail
  (breaker M2)" (the delete was allowed, so no error).
* Mutation B (`aud_event_chain_key` put back to round 1's "demo row only" test): 31/1. The one failure is CH6's
  back-fill check (the gone workspace's line went on `platform`). I restored the migration after each mutation, and the
  working tree is clean.
* On the migrated copy, `pg_proc` shows `aud_event_no_change` and `aud_event_chain_key` with `prosecdef = t`, owner
  `xr_wall_reader`, `search_path=pg_catalog, public, pg_temp`.

## Earlier findings
1. **Important 1 (gone workspace's line on `platform`): fixed, root cause.** `migration.sql:82-85`:
   `aud_event_chain_key` now uses the workspace test from AUD-1a's delete rule, word for word (no row, or the demo row).
   The back-fill calls the same function, so it is covered too. The header comment (`:8-12`) is corrected. Tests: CH6
   seeds `W_GONE` with one firm-less line (`sample:<W_GONE>`) and one real-firm line (stays on that firm's chain). CH8
   runs on the copy: a gone workspace's line, then a `platform` line, then the real `POST /api/demo/reset`. The sweep
   removes the line, and `verifyChain(platform)` is intact. This is my round 1 reproduction, and it now passes. Mutation
   B shows the test fails without the fix.
2. **Nit 2 (`canonicalAt` takes a Date): fixed.** `canonical.ts:60-62` accepts text only and names a Date in the error.
   The `ChainLine.at` type is `string`. CH4 fail now includes a Date.

## Breaker findings answered in this diff
* **M2: fixed.** `migration.sql:148-168` replaces `aud_event_no_change`. I compared it line by line with
  `20261117124500_aud1a_audit_insert_only/migration.sql`. It is identical except for one added line,
  `AND OLD."chain_key" LIKE 'sample:%'`, so the rule only gets narrower. `LANGUAGE plpgsql SECURITY DEFINER` and
  `SET search_path` are unchanged, and `ALTER FUNCTION … OWNER TO xr_wall_reader` comes after it. The trigger itself is
  not re-created (CREATE OR REPLACE keeps it and the grants). No other migration redefines the function. The other users
  of `app.audit_sample_reset` (`demo.ts` wipe and sweep, `check_pf4_identity.ts:480`, `check_screen01_api.ts:201`)
  delete demo lines written after this migration. Those lines are on a Sample chain, so they still go. On a mismatch,
  the whole reset is now refused instead of leaving a gap. That fails closed, which is the right side for P-571 (1)
  (a demo reset never touches a firm's or the platform's record). Tests: CH8 (scratch) has a fail (refused, both
  `LATE` lines left, the chain intact) and a pass (a Sample line still deletes). Mutation A shows the test fails without
  the condition.
* **m4: fixed.** `\d{4,}` years. CH4 checks a year-20000 line against `aud_event_canonical` in SQL.

## Breaker m3, m5, m6 (not changed): none is Important for part 1
* **m3** (lock held until commit): this follows from the row's per-chain serial design. It is the same point as my round
  1 question. It belongs in the PR's known limits and a register line, not in a change here.
* **m5** (hashing an object before it is written): nothing in part 1 hashes in TypeScript before the write; the trigger
  hashes the stored row. Part 2 must hash only lines read back as text, the same rule as Nit 2.
* **m6** (`verifyChain` on an unknown key reads 0 lines and says intact): part 1 has no route that calls it with
  outside input. It becomes Important as soon as part 2's integrity route passes a request's firm id. That route must
  refuse a key with no lines, or report `read: 0` as "nothing checked", and lower-case the id. Please carry this into
  part 2's row.

Verdict: Approve (no open Important; Important 1 and breaker M2 are fixed at the root, and each has a test that fails
without the fix).

Reviewer: Approve 291b62133db538cf941ce02e9be7a56a697550fa

---

# Round 3 (diff only; "Lead allows round 3: diff-only review of 0ace8b4..83bf30c", Lead 18 on #4592, plus bb97fba)

Reviewed commit: `bb97fbab96d767e73bda4a2aff98403792f0452e`. Read only `git diff 0ace8b4..bb97fba -- …/prototype/studio`
(6 files: `canonical.ts`, `chain/verify.ts`, the migration renamed to `20261202053000_audit__aud1c_hash_chain`,
`audit.prisma`, `tests/check_aud1c_chain.ts`, `tests/check_aud4_firm_log.ts`). Risky PR (schema, migration, a
SECURITY DEFINER function on the audit trail), so each Important must be fixed before Approve (LR-133).

**2 Important, 1 Nit, 0 Pre-existing**

## What I ran (own copy `rev_aud1c` on :4698, stopped afterwards; working tree clean)
* `check_aud1c_chain.ts 4698 xr_studio_rev_aud1c`: **39 passed, 0 failed**. `check_pf27_lock.ts`: **28/0**.
  `check_aud4_firm_log.ts`: **33/0**.
* Subtransactions and `SET CONSTRAINTS`, as `xr_app`, one firm: (a) insert, `SET CONSTRAINTS aud_event_seal IMMEDIATE`,
  savepoint, insert, rollback to it, insert, commit; (b) insert, savepoint, `SET CONSTRAINTS ALL IMMEDIATE`, rollback to
  it, insert, commit; (c) savepoint, insert, immediate, rollback, insert, commit; (d) release and rollback of nested
  savepoints. Result: seq 1..7, every link right, no unsealed line. The settings, the seal's UPDATE and the advisory
  lock all roll back with the savepoint, and the seal fires again at commit. No finding.
* Probes for findings 1 and 2 below (commands in each).

## Findings
1. **Important: a caller can set the seal's cached head, so a role with only INSERT forges a firm's chain**
   (bug class: definer trusts caller-set state). `migration.sql:155`, `:166-167`, `:174` (74ee567).
   `aud_event_seal` is SECURITY DEFINER. It takes `head_seq` and `head_hash` from `app.audit_head` without checking
   them. `app.*` is a placeholder setting, and any session can `SET` it. Reproduced as `xr_app` (no UPDATE right): two
   lines on a new firm, then
   `begin; select set_config('app.audit_head', '<firm>'||chr(31)||'500'||chr(31)||repeat('ab',32), true); insert …; commit;`.
   The stored chain is seq 1, 2, **501** (prev_hash `abab…`), 502. `verifyChain` returns
   `intact:false, reason:"gap", fromSeq:3, toSeq:502`, and every later line is reported broken. Before this diff a non-owner
   could not break a chain at all: the head was read from the table. Now one INSERT plus one SET gives a false tamper
   alarm, and that broken range hides any real break inside it. `app.audit_chains_locked` (`:157`) is the same class: I
   set it to `on` as `xr_app`. It skips the ordered locking, so the deadlock that 05440db fixed comes back for a
   transaction that sets it. **Fix:** never trust a setting the caller can write. Check the cached head with an
   equality probe on the unique index:
   `SELECT entry_hash FROM audit_event WHERE chain_key = k AND seq = cached_seq` must equal the cached hash, otherwise
   read the head. That is still O(log n), so the speed gain survives. Decide "locks taken" from `pg_locks` (own pid,
   advisory) or by taking the ordered locks every time (they are re-entrant), not from `app.audit_chains_locked`. Test:
   a fail where `xr_app` presets `app.audit_head` (and `app.audit_chains_locked`) and the chain stays intact with no gap.
   This is a root-cause item for the speed fix, not a symptom.
2. **Important: the delete rule's new "never sealed" branch is not tested** (bug class: rule widened without a test).
   `migration.sql:202` (05440db) adds `OR OLD."seq" IS NULL` to AUD-1a's delete rule. Mutation: I removed it, and
   `check_aud1c_chain.ts` still passed every check. The one failure was caused by finding 1's forged chain, left on my
   copy. So the widening has no pass and no fail. My reading is that it cannot cut a firm or platform chain: a line with
   seq null is in no chain, and the workspace and firm conditions still apply. The reset can now also erase a committed
   triggers-off line that `unsealedLines` exists to report, though only in the demo or a gone workspace with no firm or a
   Sample firm. **Fix:** a pass (the reset deletes a never-sealed demo line, the chains stay intact) and a fail (a
   never-sealed line of a real workspace or firm is refused even with `app.audit_sample_reset` on). Or drop the branch if
   no path needs it, and name the path in the comment if one does.
3. **Nit: lock order rests on a sub-select's ORDER BY** (bug class: unspecified evaluation order). `migration.sql:158-159`.
   `PERFORM pg_advisory_xact_lock(l) FROM (… ORDER BY 1) x` follows the inner order in PostgreSQL today, but SQL does not
   promise it. A `FOR l IN SELECT … ORDER BY 1 LOOP PERFORM pg_advisory_xact_lock(l); END LOOP;` states the order.

## Focus points with no finding
* **NEW against the stored row:** the deferred AFTER trigger's NEW is the stored tuple, after `aud_event_fill`. So
  dropping the `actor_type` line from `aud_event_chain` is right: the hash covers the stored value (CH7 checks it against
  the TypeScript form). The only later write is the seal's own UPDATE.
* **FOUND:** a line deleted in its own transaction gives no UPDATE, and the cache keeps the last real head. That is
  correct.
* **UPDATE exception** (`:191-196`): it needs `app.audit_sealing`, an unsealed line with its `chain_key`, and the whole
  row equal except the three seal columns. Only the owner has UPDATE (CH9 fail, `permission denied` for `xr_app`). The
  owner can switch triggers off anyway, so the exception gives the owner nothing new. CH9 has fails for a sealed line, a
  changed summary and a moved time.
* **Delete rule:** a sealed line still needs a `sample:` chain, so no firm or platform chain can be cut (finding 2 is
  only the missing test).
* **CH9 tests:** row-then-line against line-then-row, opposite-order chains over 20 rounds, and Lead 18's condition 1
  (10 rounds of 5 + 5 lines committed together; one chain 1..100, blocks kept together, the verifier accepts it). The
  builder's NOT DEFERRABLE mutation fails CH9 with a deadlock. These prove the deadlock fix.
* **AUD-4 change:** the same SQL and the same assertions. `psqlAsync` was already in the file (`:23`) with
  `ON_ERROR_STOP=1`, so a failed insert still fails the check. It only stops the synchronous call from blocking the
  in-process API. It is legitimate and does not weaken the check.
* **QA-182 messages, PF-8b F4 GRANT/REVOKE around each `OWNER TO`, the stamp rename:** correct. The nullable columns and
  `chainKeys`' `IS NOT NULL` match. `verifyChain`'s `seq >= expected` already skips null seq.

## Questions (left-out work, for the Lead's register)
* The comment at `:133-135` says no deferred check on main waits at commit on a row that a sealing transaction holds.
  Main has many deferred triggers that write or check rows at commit, for example the css1 `case_party_index_*`
  refresh and the deferred exclusion constraints `fo_availability_one_zone` and `case_participant_one_principal`. If one
  of those fires after the seal in one transaction, and before its own seal in another, the two can still deadlock. The
  claim is not proven by a test. It needs a register line (or a test), not a change here.

**Journey test (journey-test skill, reviewer role):** not run, so no score. The diff has no screen, route or
user-visible text: it changes database triggers, the verifier and tests only.

Verdict: Changes (findings 1 and 2 have clear fixes; risky PR, so both must be fixed before Approve).

Reviewer: Changes bb97fbab96d767e73bda4a2aff98403792f0452e

---

# Fresh reviewer (whole head 5248fed)
REVIEW.md §6: this reviewer had no earlier round on this PR. It read the whole diff
`git diff $(git merge-base origin/main 5248fed) 5248fed` first and formed its own view. Only then did it read rounds 1 to 3
above and the break report. R1.97 is the tamper-evident audit chain; this is part 1 of AUD-1c.

**0 Important, 3 Nit, 0 Pre-existing**

## What I ran
I used my own copy `fresh_aud1c` on :4698 and stopped it afterwards. The working tree stayed clean.
* `check_aud1c_chain.ts` **44/44**, `check_aud1a_insert_only.ts` **42/42**, `check_pf27_lock.ts` (firm lock) **28/28**.
* I ran these probes by hand as `xr_app` (the app's role) on one new firm, 10 lines in 5 transactions:
  * `app.audit_chains` cleared in the middle of a transaction, and padded with `platform` and a made-up key;
  * `SET CONSTRAINTS aud_event_seal IMMEDIATE`, and `SET CONSTRAINTS ALL IMMEDIATE`;
  * one savepoint released and one rolled back, around lines.

  Result: seq 1..10 with no gap and none unsealed; every `entry_hash` and every link recomputed correct in SQL.
* Grants on the copy: only `xr_studio` (the table owner) has UPDATE on `audit_event`. `xr_data` has INSERT, SELECT and
  DELETE. `aud_event_seal` runs only for `xr_studio`. No other definer function owned by the table owner touches the trail.

## The Lead 18 change (seal at COMMIT), judged on its own merits: sound
* **No forgery through a caller-set setting.** `migration.sql:171-179`: the seal reads its own line back from the table
  (`FOR UPDATE`, the whole row equal to NEW). It reads the chain head from the table under that chain's lock.
  * `app.audit_chains` only chooses which locks are taken early. Changing it moves no seq and no hash (probes above).
  * `app.audit_sealing` opens the UPDATE exception (`:198-201`) only for the three seal columns of an unsealed line that
    has its `chain_key`, with the rest of the row unchanged. Only the owner holds UPDATE, and the owner can switch
    triggers off anyway. CH9 tests this both ways (`check_aud1c_chain.ts:332-337`).
  * `app.audit_sample_reset`: the rule is AUD-1a's, narrowed by the `sample:` chain test (`:207`). The `seq IS NULL`
    branch is a line in no chain. It has a pass and a fail (`:232-243`).
* **Concurrency.** Locks are taken only at commit, in one fixed order. The head is read after the lock, at READ COMMITTED,
  in a fresh snapshot for each statement. PostgreSQL makes a commit visible before it releases its locks, so the next
  sealer sees the line before it.
  * I checked the REPEATABLE READ claim against main. The RR transactions write no audit line: person-export `finish`
    and the statement send write at READ COMMITTED; the RR reads are read-only. A stale head is refused by the unique
    index, and the CH1 fail tests it.
  * CH9 proves the deadlock fix: line-then-row against row-then-line, opposite-order chains, and Lead 18's condition 1.
* **The back-fill** (`:101-116`) runs inside the migration's table lock (ADD COLUMN), so no insert can slip in before the
  triggers exist. It sorts oldest first (time, then id) within each chain. CH6 measures right after the migration
  (Amendment 6, rev 16.7) and checks that ties go by id.
* **TypeScript and SQL agree on the canonical form.** `at` is `timestamptz`, so `AT TIME ZONE 'UTC'` does not depend on the
  session's time zone. Both escape strings the same way. Keys sort by UTF-8 bytes. Exponents are written out in full.
  CH4 pins one shared vector, CH5 checks 100 random lines, and a hand-written `1.50` shows where only the TypeScript
  form differs.
* **Every rule has a pass and a fail:** CH1 to CH9 as listed in the test. Part 2's items (the checker job, the alert,
  the metric, the routes, `chain.restarted`) are out of scope.

## Earlier findings: all fixed at the root
* Round 1 Important 1 and breaker M1/M2 (Sample chain key): fixed, CH6 and CH8.
* Round 3 Important 1 / breaker R3-M1 (caller-set head): fixed, root cause. No setting supplies a head, and the locks are
  taken on every run (my probes).
* Round 3 Important 2 (untested `seq IS NULL` branch): fixed, `:232-243`.
* Round 3 Nit 3 (lock order): fixed, a `FOR` loop with `ORDER BY` (`migration.sql:161-164`).
* Breaker R3-M2 (a reused id): fixed, `:171-172`, and the CH9 fail at `check_aud1c_chain.ts:315-325`.

## Findings
1. **Nit: stale entry-point note** (bug class: stale doc).
   * Where: `api/src/platform/MODULE.rows/AUD-1c.md:1`.
   * Problem: the note still says the insert trigger `aud_event_chain` chains each line under a per-chain lock. The seal
     at commit (`aud_event_seal`) now does that, and the note omits `unsealedLines`.
   * Fix: name the seal at commit and add `unsealedLines(db)`.
2. **Nit: two forged-setting checks now prove nothing** (bug class: test proves nothing).
   * Where: `tests/check_aud1c_chain.ts:294-314`.
   * Problem: they forge `app.audit_head` and `app.audit_chains_locked`, which no code reads any more, so they pass
     whatever the seal does. The one setting the seal does read, `app.audit_chains`, has no tamper test.
   * Fix: in the CH9 fail, clear `app.audit_chains` and pad it with bogus keys. Assert the chain stays intact. My hand
     probe above passes it.
3. **Nit: a definer function anyone can call** (bug class: definer function open to PUBLIC).
   * Where: `migration.sql:83-99`.
   * Problem: `aud_event_chain_key` is SECURITY DEFINER, owned by `xr_wall_reader`, and keeps the default PUBLIC
     EXECUTE right. PF-12's pattern grants such functions to named roles only (`platform_web_address_taken`,
     `case_party_index_firm_of`). What it leaks is small: whether a uuid is a workspace, the demo one, or a Sample firm.
   * Fix: before `OWNER TO`, run `REVOKE ALL ON FUNCTION aud_event_chain_key(uuid, uuid, jsonb) FROM PUBLIC; GRANT EXECUTE … TO xr_data;`.
     The insert trigger runs as the caller, so the writer's role needs EXECUTE.

## Questions (left-out work, for the Lead's register)
* **Commit-time locks of other deferred triggers** (round 3's question; I do not raise it again as a finding).
  * The css1 `case_party_index_*` refresh also takes an advisory lock at commit, so it falls in the same class the
    comment at `migration.sql:132-135` exempts. The comment's "none on main" covers row waits only.
  * The case paths I read write their audit line after the answer transaction, not inside it (`runtime.ts:783-808`,
    `:843-848`). So I found no path that writes the two in opposite orders.
  * Needs a register line or a test.
* **A demo reset racing a writer on the old Sample chain.** A line that commits after the reset's DELETE took its
  snapshot outlives the reset as a lone line with no seq 1. The next sweep removes it. This is a Sample chain only
  (Done-when names firm and `platform` chains), but part 2's checker and `chain.restarted` should expect it.

**Journey test (journey-test skill, reviewer role): N/A, no score.** The diff has no screen, route or user-visible text:
database triggers, a read-only verifier and tests. A score out of 10 would be made up. The data checks (journey-test
§4) and the break pass (§5) are covered by the runs and probes above. No journey report was written; the brief limits
this review to this file.

Verdict: Approve (no open Important; risky PR, schema and migration: every earlier Important is fixed with a test).

Fresh reviewer: Approve 5248fed1e20bba547194ade90df8f6f4ffcb290c

# Fresh reviewer round 2 (diff only: 5248fed..70f64bf)
**0 Important, 0 Nit, 0 Pre-existing**

**What I read:** only `git diff 5248fed 70f64bf`. Besides this record, it holds the migration folder rename (no content
change) and the edits to canonical.ts, the test and MODULE.rows.

**What I ran:** `check_aud1c_chain.ts` on my own copy `fresh_aud1c` (port 4698, stopped afterwards): **43/43**. That is
one fewer than 44 because two checks became one.
* **Migration slot:** the folder is now `20261202103000`, the newest on `origin/main` is `20261202093000`, and CH6's
  stamp check passes.

**Earlier findings:**
* **Nit 1 (stale note): fixed.** `MODULE.rows/AUD-1c.md` now names `aud_event_seal` at commit and `unsealedLines`.
* **Nit 2 (checks that prove nothing): fixed.** `check_aud1c_chain.ts:294-306` now runs as `xr_app` and tampers with
  `app.audit_chains` three ways: cleared mid-transaction, padded with `platform` and a made-up key, and set to junk
  after the inserts. It then asserts the chain is 1..6, intact, with nothing unsealed. The opposite-order lock test
  without a forged flag (20 rounds) is still in the file, so dropping `forgedCross` loses nothing.
* **Nit 3 (definer function open to PUBLIC): not taken; the reason is accepted, and it stays a Nit, not Important.**
  `aud_event_chain` runs as the caller, and migrations insert lines as the owner (`xr_studio`, or `xr_admin` in CI). So
  a grant to `xr_data` alone would break those inserts. A grant that covers every writer would also need the migration
  role. The leak is a yes/no on workspace, demo or Sample firm, and Sample firm ids are fixed seed values. Nothing in
  the diff makes it worse.

**Journey test:** not applicable (no screen, route or user-visible text), as in round 1.

Verdict: Approve (no open Important).

Fresh reviewer: Approve 70f64bfd2aff968695c05fcd7ed97321f9ffe66f
