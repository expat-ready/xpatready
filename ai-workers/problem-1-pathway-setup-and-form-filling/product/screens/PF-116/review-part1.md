# PF-116 part 1 (staff auto-logout, server side, R1.116): independent review, round 1

Reviewed: branch `claude/runtime-pf116-timeout`, head `5f78d7ea00990a32dc1eab5a7479ed1c6cebd362`, diff against `claude/nifty-lovelace-ido9hz`.
Rules applied: root `REVIEW.md` (severity, rounds), `rules/review-judgement-rules.md` (LR-155, the reviewer's judgement checklist), the row's Done when, `STANDARDS.md`.
**Risky PR** (REVIEW.md §5: sign-in, schema, migration): each Important must be fixed, or resolved with a one-line reason, before Approve.

**1 Important, 3 Nit, 0 Pre-existing**

## Runs (Postgres 127.0.0.1:54329, scratch databases; port 4400 not used)
* `tests/check_pf116_staff_timeout.ts`: 30 passed, 0 failed.
* `tests/check_pf4s_system_signin.ts`: 104/104 (not touched by the diff, as the row requires). `tests/check_pf115_registry.ts`: 26 passed, 0 failed.
* Own race probe (scratch DB, script outside the repo): 20 parallel `platSystemSession.upsert` calls exactly as `find()` makes them → 2 rejected (unique-key error on `external_key`), 1 row. With `update: { externalKey }` instead of `update: {}`, Prisma 7.10.1 sends `INSERT … ON CONFLICT ("external_key") DO UPDATE` → 0 rejected.

## Findings

**1. Important. Duplicates under race (bug class: check-then-insert race).** `api/src/platform/system-identity/session-policy.ts:316`.
`upsert({ where: { externalKey }, …, update: {} })` is not a native upsert in Prisma 7: with an empty `update`, Prisma runs SELECT then INSERT (query log of the probe). Two requests from the same sid-less sign-in that arrive together hit the unique index and throw P2002. Nothing in the guard catches it, so a request a person caused fails as an error, not as a 401 in words. This is the path that production uses: the local stand-in is refused there, so every Cognito sign-in has no `sid` (design decision 3). A console page that sends several reads at once on the first load after a sign-in will hit it. The test proves only the single-request case (`check_pf116_staff_timeout.ts:118-119`).
Fix: use `update: { externalKey }` (verified to become `ON CONFLICT … DO UPDATE`), or catch P2002 and re-read with `findUnique`. Add a case that sends about 10 parallel first requests with one sid-less token and expects all 200 and one row. The test should fail before the fix: the probe fails 2 of 20.

**2. Nit. Words can name the wrong minutes (stale words).** `session-policy.ts:324`: an ended session's later refusals build their words from the *current* policy (`p.idleMinutes`, `p.absoluteMinutes`). If the Owner changes the policy after the sign-out, the words state minutes that did not apply. Fix: say it without the number ("You were signed out for inactivity. Sign in again."), or store the minutes on the row when it ends.

**3. Nit. Test claims more than it proves (test proves less).** `check_pf116_staff_timeout.ts:218-226`: "a client token at 61 minutes idle still works" calls `ClientLocalIdentity.verify` directly, not a client route through its guard. The static scan on line 224 makes the risk small. Fix: call one client route with the token, or rename the case.

**4. Nit. Boundary not pinned (off-by-one untested).** The code passes at exactly 60:00 and exactly 12:00:00 (the strict `>` at `session-policy.ts:326`, as its comment on :269 says). The test checks only 59:59/60:01 and 11:59:59/12:00:01, so changing `>` to `>=` would still pass. Fix: add one request at exactly `+60*MIN` and one at exactly `+720*MIN`, each expecting 200.

## Done when, line by line (part 1)
| Line | Met | Evidence |
|---|---|---|
| idle 59:59 passes, 60:01 is 401 `SESSION_IDLE` in words | Met | test :123-130; words "…after 1 hour without activity. Sign in again."; one REFUSED audit line |
| absolute: every 5 min passes, 11:59:59 passes, 12:00:01 `SESSION_MAX_AGE` | Met | :135-144 (143 requests, then the two boundaries) |
| background read does not reset; a person's request does | Met | :147-161; both the header and `@SystemBackgroundRead` on `GET /api/system/session` are checked. Removing either fails :154 |
| Owner change: new version, old+new values, reason, one audit line; step-up 5:01 refused, 5:00 passes; Admin/Support 403 audited; no reason 422 | Met | :165-184 (PF-115's code writes the version and the audit line, as the row says) |
| `DISABLED` accepted in test (no sign-out at 61 min), refused in production; a stored `DISABLED` still signs out at 60:01 in production | Met | :192-205; the revert path is refused too (:206-210, `service.ts:107-108`) |
| out of range and idle ≥ absolute refused naming the range | Met | :185-189 (PF-115's schema) |
| firm staff and client tokens at 61 min still work | Met, weakly for client (Nit 3) | :213-226 |
| migration applies and rolls back | Met | :229-252: apply, rollback in one transaction, re-apply, the two CHECKs, `prisma migrate diff` empty |

## The four design decisions
1. **Stay token to the absolute end + 5 min: accept.** The server row, not the token, is the control: idle still ends it, and `sessionsEndedAt` still revokes it (`service.ts:83`). `auth_time` is kept, so "Stay signed in" never satisfies a step-up. The token can never outlive the 12-hour end by more than 5 minutes (`session-policy.ts:366`). The 24-hour token under `DISABLED` exists only off production. `check_pf4s` stays untouched.
2. **Policy in the guard through an optional token: accept.** Every feature file is loaded from its folder (`api/src/features.ts:18`), so the main app always provides it. The optional injection does fail open in a hand-built app that leaves out the feature file; a start-up check could make that impossible later (no finding).
3. **`external_key` for sid-less sessions: accept once Finding 1 is fixed.** `via:staffId:authTimeMs` is stable across Cognito refreshes because they keep `auth_time`.
4. **Ended stays ended: accept.** It matches "signed out" (SA-12-27); `updateMany … endedAt: null` keeps it from being revived (:328, :336). See Nit 2 for the words.

## Other checks (no finding)
* **Production rule, change and revert:** `productionRule` blocks both a PUT (422 naming `value.mode`) and a revert (409 `VERSION_NOT_ALLOWED`). A stored `DISABLED` is forced to `ENFORCED` in `policy()` (:305-308). The environment is a deployment provider, never a stored setting (SA-12-29).
* **Audit:** every refusal goes through the guard's REFUSED line with its code, one line per refused request (the test counts exactly 1).
* **Firm/client untouched:** no file under `identity/` or `client-identity/` reads the policy. `port.ts` gains only an optional field.
* **Migration:** additive. RLS is forced with the same `plat_system_no_firm` policy as the other `plat_system_*` tables. DELETE and TRUNCATE are revoked from `xr_data`. The FK uses RESTRICT. Rollback drops the table and its `_prisma_migrations` row in one transaction.
* **Forged or odd `sid`:** tokens are HMAC-signed. An unknown row, or a row of another staff member, gets 401 `SESSION_UNKNOWN` (:323).

## Questions (left-out or outside-Touch work, for the Lead; P-582)
* **Files outside the row's Touch list** (LR-155 rule 12, "every file in the diff belongs to the row"): `platform-settings/service.ts` (PF-115's file: the `PLATFORM_SETTING_RULES` hook), `identity/port.ts`, `system-identity/keys.ts`, `features/MODULE.rows/PF-116.md`. Each serves a part 1 Done when line: the production refusal needs a hook in the registry, and the hook adds no key, schema or seed. Please amend the row's Touch list and check that no open PF-115 PR edits `platform-settings/service.ts`.
* A revoked or signed-out session's row keeps `ended_at` null. Access is still refused by `sessionsEndedAt`; only the row's record is incomplete.
* Every `/api/system` request now does three more database round trips: a registry read, a session read and the `last_active_at` write. That is not a per-row cost, but name it if a latency budget applies.
* Cognito's "Stay signed in" returns no token, and the Cognito path is proven only through the sid-less local shape, because the real pool (R1.5) is held.
* Until part 2 ships, the console never calls `stay`: tokens end at their hour as before, and idle now also applies. Part 2 must send `x-xr-background: 1` on every poll, `/api/system/me` included.

## Journey test (journey-test skill, reviewer role)
**Not scored (N/A):** part 1 has no screen, so the skill's browser journeys, axe and screen widths do not apply. The API-level journeys (sign in, work, idle out, stay, Owner changes policy, production refusal) were checked through the test above. The scored journey belongs to part 2 (`check_pf116_staff_timeout_browser.ts`). The screen-review steps (D1-D20, BIC scorecard, graph) were also N/A for this server-only part.

## Verdict
To fix before Approve: Finding 1 (the sid-less session upsert race, with a parallel-request test). Nits 2-4 are optional.

Reviewer: Changes 5f78d7ea00990a32dc1eab5a7479ed1c6cebd362

## Round 2 (diff only: `git diff 5f78d7ea00..7dcdcff0c6`, REVIEW.md §6)

Reviewed: `7dcdcff0c64f7f740852b0a2cffd4f95e5e6da38`. Under REVIEW.md §2, I skipped the new record files `break-report-part1.md`, `challenge.md` and `concept-part2.md`.

**0 Important open, 0 new Nit, 0 Pre-existing**

**Runs.** I checked out the exact SHA in a separate worktree and ran `check_pf116_staff_timeout` three times: 34/34 each time. On the shared copy, `check_pf4s_system_signin` gave 104/104 and `check_pf115_registry` gave 26/26; the studio code there was identical to 7dcdcff when I checked afterwards. One earlier run on the shared copy failed 2 of 34, both background-header cases. It overlapped the builder's own edits to `guard.ts` (changed 11:48 UTC, during that run) and was not reproduced on the pinned SHA, so it is not a finding.

**Round-1 Important.**
* **I1 (duplicate session rows under a race): fixed, root cause.** `session-policy.ts:65` now uses `update: { externalKey }`. In round 1 I confirmed this is Prisma 7.10.1's native `INSERT ... ON CONFLICT ("external_key") DO UPDATE` (0 of 20 parallel calls rejected). The test sends 12 parallel first requests on one token without a session id and expects every request to be 200 and exactly one new row. The race was probabilistic (2 of 20 in my probe), so the test is likely, not certain, to fail with the old code. The fix itself is deterministic.

**Round-1 Nits.** Nit 4 (exact boundaries) is done: exactly 60:00 and exactly 12:00:00 pass, and 12:00:00.001 is a 401 `SESSION_MAX_AGE`. Nit 2 (ended words use the current policy's minutes; the builder calls it nit 1) and Nit 3 (the client check) are left as notes. Neither blocks.

**Changes in the diff, each checked (no new finding).**
* **Breaker M2 (`session-policy.ts:55`): a stored value that fails its schema now falls back to the go-live 60/720 `ENFORCED` values and is logged, so a bad value cannot lock the console.** The fallback is the strict value, so it cannot loosen the policy, and the error is logged, not silent. The `.catch` also catches a temporary database error on the registry read; that is still safe because it is strict. While the value stays broken, every request logs one error. The test writes a bad version past the service, checks that the 60-minute idle applies, and checks that the Owner's repair saves.
* **Breaker m1 (`guard.ts:115`): the background header now counts only on GET and HEAD.** `@SystemBackgroundRead` still marks its own route. "Stay signed in" sent with the header still resets the idle clock, and a test covers it.
* **Breaker m2 (`session-policy.ts:117`): the stay token now runs to the sign-in time + 1,445 minutes, whatever the policy becomes.** A bearer token now lasts up to 24 h 5 min, up from 12 h 5 min in round 1. The session row still ends the session: idle, the 12-hour limit, and revocation through `sessionsEndedAt` all apply before the token expires. Under `DISABLED`, which is allowed only off production, the token's expiry now ends a session at about 24 hours. I accept this.
* **Breaker n3 (`local.ts:50`): `sid` must now be a strict UUID.**
* **`idleEndsInMs` and `maxEndsInMs`** are time left by the server's clock, null when the policy is not enforced. **`offAllowed`** is false only in production. The test checks 30 and 690 minutes left, `offAllowed` true under test, and false with `ENFORCED` under production.

**After the reviewed SHA.** HEAD has since moved to `42f334a15a` ("draft PR body and comments"). It adds only `claude-runtime-pf116-timeout.pr-body.md` and `.pr-comments.md` and touches no studio file, so under §6 the approval below is for the reviewed code.

**Questions (for the Lead, P-582; not blocking):** the follow-ups the builder names stay open as notes:
* Breaker m3: on the Cognito path, the idle clock starts when the session is first seen.
* Breaker m4: the revision list flags nothing in production; that belongs to part 2.
* n4 (round-1 question): sign-out leaves the session row open. The builder plans a follow-up row; it needs a backlog row.

Reviewer: Approve 7dcdcff0c64f7f740852b0a2cffd4f95e5e6da38

## Re-review after the stack merge (5 Dec)

Diff only: `git diff 7dcdcff0c6..d7237cccf4` (REVIEW.md §6; a push after Approve counts as a round, P-293). Reviewed: `d7237cccf4fe6b3f665d294a92e7801b908df9fb`.

**0 Important, 0 Nit, 0 Pre-existing**

**1. Merge of the stack base (`3634befc7d`, parents `f66d3311c4` and `9b0fae21c3` = origin/claude/nifty-lovelace-ido9hz, PR #4933).**
* No conflict was resolved by hand: `git show --remerge-diff 3634befc7d` is empty.
* `git diff origin/main HEAD --stat` (main at `5a8e2fd526`) holds PF-114 part 2's files (still in #4933), PF-116's own files, and records/qa files that main has moved on since (product docs only, nothing in studio). `git merge-tree` of HEAD with origin/main is clean.
* No clash in meaning with main's new code. Since 7dcdcff, main changed nothing in `system-identity/` (guard, service, local, keys, session-policy), `platform-settings/service.ts`, `identity/port.ts` or `platform-system.prisma`: `git diff 7dcdcff0c6 HEAD` on those paths is empty. The only schema change that came in is AUD-1c's `20261204190000_audit__aud1c_chain_check` plus `audit.prisma`. It adds a single table, `aud_chain_check`, and touches neither `plat_system_staff` nor `platform_session_firm()` nor any PF-116 object. `prisma migrate diff` on the fully migrated database is still empty (see Runs).

**2. Migration restamp to `20261205090000_shared__pf116_staff_session`.**
* `migration.sql` is a 100% rename: its content is unchanged.
* `rollback.sql` changes only the stamp, in its psql line and in the `_prisma_migrations` delete.
* The new stamp is also in the test's `NEW` (`check_pf116_staff_timeout.ts:20`), `api/src/platform/MODULE.rows/PF-116.md`, and the PR body file (`qa/reviews/claude-runtime-pf116-timeout.pr-body.md:13`).
* `git grep 20261204120000` on HEAD finds only `screens/FO-15a/review.md:176`, an unrelated FO-15b folder. No PF-116 file still names the old stamp.
* The new stamp sorts after main's newest migration (`20261204190000`), and no other folder shares its 14 digits.

**Runs.** `check_pf116_staff_timeout.ts` on the head: 34 passed, 0 failed. This includes "the migration has its own stamp, after every one before it (newest before: 20261204190000_audit__aud1c_chain_check)", migrate, roll back and migrate again, and an empty `prisma migrate diff`. The builder reports the other suites green on this head; I did not re-run them.

Reviewer: Approve d7237cccf4fe6b3f665d294a92e7801b908df9fb

## Round on d2a74e4 (5 Dec, merge of #4933 897be0a, whole PF-116 part 1 against main)

Reviewed: `d2a74e467b8437c2c00f94eebfe3babf069b0ea4`, round 1 of at most 2 (P-916). This is a whole review of PF-116 part 1 (`git diff 897be0a79d HEAD`, the studio files) against main `1921de5949`. #4933's files are out of scope except where they meet PF-116. This is a risky PR (sign-in and session, a migration: REVIEW.md §5).

**1 Important, 1 Nit, 0 Pre-existing**

### Important
**I1. The test fails as soon as any later migration lands on main.** Bug class: brittle ordering assertion. File: `tests/check_pf116_staff_timeout.ts:261`, with `:262` and `:278-283`.
* **What breaks.** `all.at(-1) === NEW` requires PF-116's migration to be the newest one in the folder. It is the newest only today. After this merges, the next PR that adds a migration (any stamp after `20261205090000`) turns `check_pf116_staff_timeout.ts` red on its own CI and on main's nightly full set.
* **The same cause breaks a second check.** The scratch database `EMPTY` gets only `prior` plus `NEW` (`:262`, `:267`). So once a later migration changes the schema, `prisma migrate diff ... --exit-code` against the full schema (`:283`) is no longer empty and fails too.
* **Known bug class.** The house already fixed it once: `check_pf21d_fo_eraser.ts:290` dropped the same `.at(-1) === NEW` after the CS-W2 review ("`.at(-1) === NEW` failed every later migration").
* **Proof.** In a scratch worktree at this head I added a harmless later migration, `20261206000000_shared__zz_later/migration.sql` (`SELECT 1;`). The result was `33 passed, 1 failed`: `FAIL PF-116: the migration has its own stamp, after every one before it`. A later migration that changes the schema would also fail `:283`.
* **Fix.**
  1. Keep the unique-stamp test and drop `&& all.at(-1) === NEW`, as pf21d does.
  2. Before the `migrate diff`, apply `all.filter((x) => x > NEW)` to `EMPTY` (after the second apply at `:271`), so the diff compares the whole folder with the schema.
  3. Write it test-first: the dummy later migration above must pass after the fix.

### Nit
**N1. Two comments still give the token's old lifetime.** Bug class: stale comment. Files: `system-identity/local.ts:12` and `session-policy.ts:109`. Both say the stay token "runs to the session's absolute end". Since breaker m2 (`session-policy.ts:93`, `:115-116`) it runs to the sign-in time plus 1,445 minutes, whatever the policy is. Fix: change both comments to "to 5 minutes past the longest absolute end the policy allows (24 h 5 min after the sign-in)".

### (1) Does part 1 still fit main as it is now? Yes, apart from I1
* **Main has not touched PF-116's code.**
  * `git diff d7237cccf4 HEAD` over `system-identity/`, `platform-settings/service.ts`, `identity/port.ts` and `platform-system.prisma` is empty, so main changed nothing there since the last approval.
  * `git diff HEAD origin/main` over the same paths shows only PF-116's own lines, the other way round.
* **PF-115 security settings (main).**
  * `PLATFORM_SETTINGS["staff.auto_logout"]` keeps its schema: idle 5-240, absolute 60-1440, idle < absolute. The stay token's fixed 1,445 minutes still covers the largest absolute limit allowed.
  * Both write paths, PUT `change` and POST `revert`, go through `ruleOf` (`service.ts:123`, `:150`). No other writer of `plat_setting_version` exists in `api/src`.
  * Main's new `check_pf115_security_contract.ts` reads only the zod schema, which PF-116 does not change.
* **Sign-in and "Confirm it's you" (main).**
  * No new route under `api/system/session` clashes with `StaffSessionController`. The only other route there is `session/local`, the sign-in door, which the guard skips (`guard.ts:108`).
  * A step-up by signing in again creates a new session row with a new `sid`, as concept §8 M3 expects.
* **Other session and guard changes (main).** PF-4bs's Cognito callback (`identity/session/*`) is firm-plane. The system guard is still the only caller of `SystemIdentity.authenticate` (`guard.ts:111`). The plane wall still keeps system tokens out of every other path.
* **Migration order.**
  * Main's newest migration is `20261205060000_cases__csw3_reset_other_firms`; PF-116's `20261205090000` sorts after it, and no other folder shares its 14 digits.
  * #4933's `20261204090000_shared__pf114_banner` comes before it.
  * The migration is additive. It has RLS forced (`plat_system_no_firm`), DELETE and TRUNCATE revoked, an FK with RESTRICT, and a rollback in one transaction.
* **Wired in the real app.**
  * Isolated copy `rev116` on :4481 (stopped afterwards): `GET /api/system/session` → 401, `POST /api/system/session/stay` → 401, an unknown `/api/system/nosuch` → 404. So the feature's controller and guard hook are loaded by `registerFeatures`, in the same root module as `SystemGuard`, and the `@Optional` injection resolves.
  * The copy runs with the stand-in off, so a signed-in walk was not possible there. The test covers that walk.

### (2) Is the session-timeout logic correct and safe? Yes (no finding)
* **The idle and 12-hour limits are enforced by the server.**
  * The limits use strict `>` on the server clock (`session-policy.ts:76`). The 12-hour limit is checked before idle.
  * Ending a session is `updateMany … endedAt: null`, so the first writer wins and a later policy never revives it.
  * The idle-clock bump only moves forward and skips ended rows (`:86`).
  * The remaining race is a request that passes the check a few milliseconds before a parallel request ends the session. That request is still served, but nothing is revived. I accept it.
* **Fail-closed.**
  * A policy that cannot be read (bad value, database error) falls back to go-live 60/720 `ENFORCED` and is logged.
  * A failed read or upsert of the session row is a 500, so the request is refused.
  * Production forces `ENFORCED` whatever is stored.
  * The only fail-open path is an app built without the feature file, as accepted in round 1 (decision 2). The real app loads it (above).
* **Tokens.**
  * `sid` must be a strict UUID, and a row owned by another staff member is `SESSION_UNKNOWN`.
  * The stay token keeps `auth_time`, so it never satisfies a step-up.
  * `sessionsEndedAt` (revocation) is checked before the session check.
  * A forged `x-xr-background` header only stops the caller's own idle clock from resetting. On a POST it is ignored.
* **Audit.** Every refusal (`SESSION_IDLE`, `SESSION_MAX_AGE`, `SESSION_UNKNOWN`) writes one REFUSED line through the guard before the 401. Policy changes keep PF-115's single ALLOWED line with the old and new values and the reason.
* **Ordering.** The session check runs before the permission and step-up checks. A request later refused with 403 or 422 still counts as the person's activity. That is reasonable: the person did act.

### (3) Does each Done-when line have a test? Yes
Each part 1 Done-when line has a named pass and fail in `check_pf116_staff_timeout.ts`:
* idle 59:59 / 60:01: `:142-143`
* active every 5 minutes, 11:59:59 / 12:00:01: `:157-158`
* background read vs a person's request: `:168-176`
* step-up 5:00 / 5:01, version written, audit with the old and new values: `:183-188`
* Admin and Support 403, audited: `:195`
* no reason 422: `:199`
* out of range, and idle ≥ absolute: `:201-203`
* DISABLED in test vs production, a stored DISABLED ignored, revert refused: `:208-224`
* firm and client at 61 minutes: `:237-241`
* migration applies, rolls back, applies again: `:273`

The part 2 lines belong to part 2.

**Runs.** `COPY_PREFIX=rev116 bash product/tools/run-suites.sh --only check_pf116_staff_timeout.ts` on d2a74e4 gave PASS, 34 passed, 0 failed (22 s). The run with the dummy later migration is under I1. I did not repeat the builder's main set.

### Questions (for the Lead, P-582; not blocking)
Still open from earlier rounds: sign-out and revocation leave the session row open (n4, challenge m5: needs a backlog row); on Cognito, the idle clock starts when the session is first seen (breaker m3); three more database round trips per `/api/system` call.

### Journey test (journey-test skill, reviewer role)
**Not scored (N/A).** Part 1 has no screen, as in round 1. The API journeys (sign in, work, idle out, stay, the Owner changes the policy, the production refusal) are covered by the suite above. The scored journey is part 2's.

### Verdict
To fix before Approve: I1 (test-first, as above). N1 is optional.

Reviewer: Changes d2a74e467b8437c2c00f94eebfe3babf069b0ea4

## Round 2 on da5cb1d

Diff only: `git diff d2a74e467b..da5cb1dc5f` (REVIEW.md §6; P-277, P-916). Reviewed: `da5cb1dc5f8fd35779695a6d294f8564dfa9949f`. Under §2, I skipped the record file in the diff (`review-part1.md`).

**0 Important, 0 Nit, 0 Pre-existing**

### Round-1 findings
* **I1 (the test failed once any later migration landed): fixed, root cause.**
  * `check_pf116_staff_timeout.ts:263` no longer has `all.at(-1) === NEW`; the unique-stamp test stays.
  * `:280` applies every migration after `NEW` to `EMPTY` before the schema diff. That is the same cure as `check_pf21d_fo_eraser.ts:290`.
  * The later migrations run while the stand-in `_prisma_migrations` table still exists, and that table is dropped afterwards (`:281`), so a later migration that writes to it would also work.
  * **Proof (mine, stronger than the builder's `SELECT 1` dummy).** In a scratch worktree at da5cb1d I added a later migration that changes the schema, `20261231000000_shared__zz_later` (`CREATE TABLE "zz_later" …`). I also added the matching model to `platform-system.prisma`. The suite gave 34 passed, 0 failed, so the unique-stamp test and the `prisma migrate diff` test both hold with later migrations in the folder. The worktree is removed.
* **N1 (stale comments): fixed.** `local.ts:12-13` and `session-policy.ts:109` now say the stay token runs to the sign-in time plus 24 h 5 min (`STAY_TTL_SECONDS`).

Nothing else changed in the diff, so I raise nothing new (§6).

### The breaker's round on d2a74e4 (`break-report-part1.md`): neither is Important for part 1, both fine as follow-ups
* **m5: the fallback can be looser than an unreadable stored value.** Not Important.
  * **A stored value can only fail the schema in two ways,** because every write goes through the schema (PUT and revert, `platform-settings/service.ts:110-150`): a direct database write that skips the service, or a later code change that tightens the schema.
  * **The fallback is a known value.** It is the requirement's go-live value, 60/720 `ENFORCED` (SA-12-28). It is never `DISABLED`, and production still forces `ENFORCED`.
  * **The broken value is visible.** It shows as `valid: false` and is logged, so the Owner can repair it, and the M2 test shows the repair saves.
  * **Follow-up.** Use the newest version that passes, or the stricter value of each field. Also reword the comment "the strict one" at `session-policy.ts:53` to "the go-live one". That line is outside this round's diff, so it is not a finding here (§6).
* **n5: one full error log per call while the value is broken.** Nit level, not Important.
  * The log only shows a real fault, and it stops when the Owner repairs the value.
  * **Follow-up.** Log once per broken version, or rate-limit the log, in the same follow-up row as m5.

**Questions (for the Lead, P-582):**
* **One follow-up row:** m5 + n5 (the unreadable-policy fallback and its log).
* **Still open from earlier rounds:**
  * n4 / challenge m5: sign-out and `end-sessions` leave the row open.
  * Breaker m3: on Cognito, the idle clock starts when the session is first seen.
  * m4: the list does not flag a stored `DISABLED` in production; that belongs to part 2.

**After the reviewed SHA.** HEAD has since moved to `2f2c41850e`. It adds only the breaker's records (`break-report-part1.md`, 55 lines) and touches no studio file.

**Journey test:** not scored (N/A, server only; part 2 carries the scored journey).

Reviewer: Approve da5cb1dc5f8fd35779695a6d294f8564dfa9949f
