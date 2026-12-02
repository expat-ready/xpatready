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
