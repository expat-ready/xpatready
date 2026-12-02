# Review: PF-113 part 1 (R1.113, platform-wide maintenance mode: schema + runtime), round 1

**0 Important, 3 Nit, 0 Pre-existing**

* Commit reviewed: `ed7774bd282745a32d39b5ab28b957f176fc3f10` on `claude/runtime-pf113-maint`. Base `e298580f5`; diff read in full with `git diff origin/main...ed7774bd2` (12 files, +778).
* Checked against: the BACKLOG row PF-113 (`task-spec.py PF-113`, part 1 only: its Done when, touch list, tests and rollback), the PR body draft, root `REVIEW.md` and `rules/review-judgement-rules.md`.
* Risky PR (REVIEW.md §5): it changes the schema with a migration, and permissions (a new staff key and a new firm-wall bypass use). There is no open Important finding to resolve.

## What I ran (this copy, exact head)
| Check | Result |
|---|---|
| `tests/check_pf113_maintenance.ts` | 22 passed, 0 failed, exit 0 |
| `tests/check_pf4s_system_signin.ts` (gains the key's Appendix A entry) | 104/104 passed |
| `tests/check_bypass_uses.ts` (the new `maintenance.bypass.ts`) | 52 passed, 0 failed |
| `tests/check_pf6b_permission_rules.ts`, `tests/check_features_registry.ts` (load every feature file) | 42/42, 27/27 |
| `tests/check_pf28_inputs.ts` against an isolated copy on :4433 (input sweep over every route, the new POST included) | 51/51 passed |
| `migration-slots.py check e298580f5..ed7774bd2`; `migration-slots.py mergify --check .mergify.yml` | both PASS |
| Live, isolated copy `rv_pf113` on :4432 (`PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`), stopped afterwards | see below |

The live walk used the Sample Platform Owner and the firm `sample-firm` / `user-R`:
* Off: `GET /api/platform/me` answers 200.
* `POST /api/system/maintenance` with on, both messages, an end one hour ahead and a reason: 200.
* While on:
  * The firm route answers 503 `MAINTENANCE_MODE` with `message.en`, `message.fr`, `estimatedEnd` and `Retry-After: 3600`. It does so signed in and signed out.
  * `/api/health`, `/api/health/ready` and `/api/system/me` answer 200.
  * `/` (the web app) answers 200.
  * `/api/system/../platform/me` and `/api/system/%2e%2e/platform/me` answer 404. Express does not resolve them to the firm route, so the open prefix cannot be used to reach a firm route.
  * `//api/system/me` with the staff token answers 403 from PF-4s's wall (PF-4s: our staff's sign-in).
* The state read shows who, when, the reason and the history.
* Off with a reason only: 200. The firm route answers 200 at once.

## Done when (row, part 1): each line proved
* **MM1, firm and portal routes:**
  * Off, both answer 200. On, both answer 503 with both messages and the end, and `Retry-After` when an end is set. On with no end, there is no `Retry-After`.
  * Proof: `check_pf113_maintenance.ts:136-138`, `:167-172`, `:208-215`. Guard: `guard.ts:43-57`.
  * The PR's mutation lines show that removing the 503 or the header fails these checks.
* **MM2, console and health stay open:** `:173-177`. Matching rule: `guard.ts:22-27`, also unit-checked at `:219-221`.
* **MM3, refused input:**
  * The 422 names the field for each case: no French message, a blank French message, no reason, an end in the past, a message over 500 characters.
  * The state is unchanged, no event is written, and each refusal writes one REFUSED line. Proof: `:141-150`.
* **MM4, staff without the key:**
  * Support and Admin get 403 `MISSING_PERMISSION` with a REFUSED line. Firm and client tokens are refused. Reading without the key is refused. Proof: `:151-156`.
  * Only `platform-owner` gets the key: `migration.sql:144`.
* **MM5, one audit line and the emails:**
  * Each change writes one ALLOWED line with before, after and reason (`:161-166`, `:213-216`).
  * Each active Platform Owner gets one email.
  * No email goes to a deactivated owner or to one whose grant ended. The query is at `state.ts:161-164`.
* **MM6, the cache:**
  * A change made elsewhere is seen within 5 s on the fake clock: still 503 at 4 s, 200 at 5 s (`:186-192`).
  * A failed read keeps the last value, twice. Before any read it answers off. Concurrent callers share one read. A hung read times out (`:193-205`).
* **MM7, the key after the migration and after the rollback:** `:238-248`.
* **MM8, apply, roll back, re-apply:**
  * The migration applies, rolls back cleanly and applies again (`:245-250`).
  * `prisma migrate diff` against the schema is empty (`:251-256`).

Also proved: the database rules (one row, no delete, insert-only events, the facts checks) at `:223-228`, and the walls at `:229-233`. On the walls, a firm session may call only `plat_maintenance_current()`. `xr_app` and `xr_staff_bypass` cannot read either table.

## The two stated deviations (judged on the evidence)
1. **The guard is middleware (`server.use`), not a Nest `APP_GUARD`: accepted.**
   * The row's intent is one global check, registered from the feature file and not from `main.ts`. That holds: `features/platform-maintenance.ts:13-16`, and `main.ts` is untouched.
   * Nest runs global guards in registration order. An `APP_GUARD` registered here would run after core.ts's `ConfigReadGuard` and the earlier features' guards. Those answer 401 or 403 first, and read sessions from the database.
   * The suite checks that order on purpose. A case-side read with no person (`/api/runtime-probe`), the firm path in capitals and the firm sign-in must all be 503 (`:168-172`).
   * Installing middleware from a provider constructor is the merged precedent: PF-4s's `SystemPlaneWall` (`system-identity/guard.ts:180-187`) and `web-address/routes.ts:37-39`.
   * The live copy confirms the guard runs before the firm guard: signed out, `/api/platform/me` answers 503, not 401.
2. **The fourth file `maintenance.bypass.ts`: accepted.**
   * `check_bypass_uses.ts` rule B allows `defineBypassUse` only in a `*.bypass.ts` file (P-785 (2)). Rule A keeps `BYPASS_USES` frozen. The suite passes 52/52.
   * The use is limited to `POST /api/system/maintenance` and audits as `platform`. It is needed because the Platform Owners' notices are firm-less `PLATFORM_ACCOUNT` outbox rows (PF-19p, the platform's account mail) in the same transaction.
   * It is a permissions change, so it is in the Lead's P-423 read. The PR body says so.

The extra `.mergify.yml` slot and the Appendix A entry in `check_pf4s_system_signin.ts` belong to the row (judgement rule 12: every file in the diff belongs to the row):
* `migration-slots.py check` refuses a new schema file that has no slot.
* PF-4s DW1 compares every seeded key with its list, so a new key without the entry would fail that suite.

## Findings
**N1 (Nit; class: cache write race).** `api/src/platform/maintenance/state.ts:52-55` and `:65`.
* `put()` sets `last` after a change is committed. A refresh read already in flight was started before the commit; its `.then` runs later and overwrites `last` with the old state, then resets `readAt`.
* The same happens when two owners change it at the same moment: the commits and the `put()` calls can land in opposite orders.
* Scenario: a firm request starts a refresh at t. The Owner's "on" commits at t+10 ms, and `put(on)` runs. The read, snapshotted before the commit, resolves at t+15 ms with off. This process serves firm routes for up to 5 more seconds.
* This stays within the row's "within 5 seconds", so it is not Important. It does contradict the PR's "a change made in this process is seen at once".
* Fix: keep a version counter that `put()` bumps, and have the in-flight read drop its result if the counter moved. Or narrow the claim in the PR body and the comment.

**N2 (Nit; class: inconsistent audit format).** `migration.sql:105` builds `prior` with `jsonb_build_object(..., 'estimatedEnd', cur.estimated_end)`.
* Postgres writes that as `2026-12-02T11:00:00+00:00`. The `after` side is `toISOString()` (`…Z`), from `state.ts:90` and `:140`.
* One audit line therefore holds two date shapes. A reader or export that compares `before.estimatedEnd` with `after.estimatedEnd` as text sees a change where there is none.
* Fix: build the `before` from `r.prior` through `plain()` or `new Date(...).toISOString()`, or have the definer return `to_char(... AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`.

**N3 (Nit; class: test title contradicts its check).** `tests/check_pf113_maintenance.ts:219`.
* The title says "`//api/system` … stay closed". The check at `:221` asserts `!closedDuringMaintenance("//api/system/me")`, which means open. That matches `guard.ts:26-27`: repeated slashes count as one.
* Fix: change the title to "`//api//platform/me` closed, `//api/system/me` open (read as `/api/system/me`)".

## Questions (left-out work, P-582, for the Lead to row or register)
* **Webhooks get 503 while maintenance is on.**
  * `/api/hooks/stripe` (`billing/routes.ts:27`) and the card Connect hook are under `/api`, so they answer 503 too. The live check confirmed `POST /api/hooks/stripe` → 503.
  * This follows the row ("every route outside `/api/system/`, `/api/health`"). SA-12-20 only names "firm / client endpoints", so whether payment webhooks should stay open is a product call. Stripe retries, but a long maintenance window delays payment events.
  * Recommend a register line, not a change here.
* **Console indicator for every staff member (part 2):** the PR body already raises that the indicator needs a read every staff member can make. I agree with the proposed `GET /api/system/maintenance/status` (on and the end only).
* **The non-superuser branch is not tested.** The F7 branch (lift FORCE inside the statement) in `migration.sql:135-143` and `rollback.sql:8-13` only runs when the runner is neither superuser nor BYPASSRLS. The suite runs as `xr_studio`, which is superuser, so that branch is not exercised here. The same is true of the earlier key seeds (AUD-3, AUD-3b). Worth one test that runs it as a non-superuser runner, as RDS will.

## Journey test
Not applicable to this part. Part 1 has no screen: the console page, the indicator and the firm and client maintenance page are part 2 (`tests/check_pf113_maintenance_browser.ts`). The journey score belongs to part 2's review. No journey report is written for part 1. The API journeys were walked live (above) instead.

Reviewer: Approve ed7774bd282745a32d39b5ab28b957f176fc3f10
Verdict: Approve ed7774bd2

## Round 2 (diff only, REVIEW.md §6)

**1 Important, 3 Nit, 0 Pre-existing**

* Head reviewed: `311e3b71abaa33b08edd418c80f0a4e299735e73`. Only `git diff ed7774bd2..311e3b71a` was read. The code change is `69dfb492b`: `guard.ts`, `state.ts`, the migration and `rollback.sql` of `20261202100000_shared__pf113_maintenance`, and `tests/check_pf113_maintenance.ts`. `311e3b71a` edits only the PR body.
* Answers checked against the code: `screens/PF-113/round-1-answers.md` (FIXSHA `69dfb492b`).

### What I ran
| Check | Result |
|---|---|
| `tests/check_pf113_maintenance.ts` at head | 24 passed, 0 failed, exit 0 (lock-wait read gave up in 918 ms) |
| Mutations 13-21 (runner from `mutations.md`, run in a scratch worktree at head, not in the shared tree) | all 9 make the suite fail, exit 1 |
| `SetBody` probe (5 bodies) | see R2-N3 |
| `MaintenanceCache` probe: 3 concurrent `get()` on a fresh cache, read answers on after 50 ms; head vs `ed7774bd2` | head `[true, false, false]`; `ed7774bd2` `[true, true, true]` (see R2-I1) |
| `rollback.sql` run twice on a fully migrated scratch database; head vs `ed7774bd2` | head: run 2 exit 3 `function plat_maintenance_current() does not exist`; `ed7774bd2`: both runs exit 0 (see R2-N1) |

No isolated copy was started. Every new finding is shown by a unit probe or by plain SQL, so :4441 was not used.

### Round-1 findings: each answer checked
* **Nit 1 (a refresh could undo a change): fixed.** `put()` bumps `version`, and a read started earlier is dropped (`state.ts:59`). Mutation 14 fails the `afterRace` check.
* **Nit 2 (two date shapes on one audit line): fixed.** `isoText` is used on `before.estimatedEnd` (`state.ts`, the ALLOWED line). Mutation 20 fails the `before.estimatedEnd === END2` check.
* **Nit 3 (a test title contradicted its check): fixed.** The title now matches the check, and `//api//platform` is added.
* **Breaker answers:**
  * M1, m1, m2, m3, m4, m5 and m7 each have a mutation (13, 15, 16, 17, 18, 19, 21) that fails the suite.
  * m6 is unchanged, with a reason. That matches the shared shape of the `plat_*_system_only` definers, and I accept it.
  * The M1 fix (`out`) brings in R2-I1 below.

### Findings (all in `69dfb492b`)
**R2-I1 (Important; bug class: fail-open race, a concurrency regression; root cause).** `api/src/platform/maintenance/state.ts:57`.
* The new `|| this.out` check returns `this.last ?? OFF` before the `this.reading ??=` sharing at `:59` can run. Callers that arrive while the first read is out no longer wait for it. They get OFF.
* Shown by the probe: maintenance is on in the database, and three requests reach a freshly started process together. They get `[on, off, off]`. At `ed7774bd2` they got `[on, on, on]`.
* When this happens: a process that starts while maintenance is on, which is exactly a deploy or scale-out during a maintenance window. Its first firm and client requests pass the guard and reach firm routes for as long as the first read takes (milliseconds, up to the 1 s limit on a slow database).
* That breaks MM1 (firm and portal routes answer 503 while on) for those requests.
* The test claim "concurrent callers share one read" (`tests/check_pf113_maintenance.ts:204`, `:215`) is no longer proved. It counts reads (still 1), and its read answers off, so a caller that never shared the read passes too.
* Fix:
  * Share an in-flight read before the `out` check: `if (this.reading) return this.reading;` ahead of `if (this.out) return this.last ?? OFF;`. Keep `out` only for a read that has already timed out.
  * Make the `many` read answer **on** and assert that every concurrent caller gets `on`.
  * The fail test is the probe above: `[true, false, false]` at head.

**R2-N1 (Nit; bug class: dead guard, a rollback that cannot be run again).** `prisma/migrations/20261202100000_shared__pf113_maintenance/rollback.sql:8`.
* Postgres resolves `plat_maintenance_current()` when it parses the whole `IF` expression. The `to_regprocedure(...) IS NOT NULL AND` short-circuit therefore never protects it.
* Once the function is gone, the rollback fails at once. Before this diff it ran a second time cleanly (every other statement is `IF EXISTS`).
* The failure is loud and changes nothing, and the first run (the one the suite proves) works. So this is a Nit, not Important.
* Fix: a nested `IF to_regprocedure(...) IS NOT NULL THEN IF EXISTS (...)`, or `EXECUTE` the check. Add a "rollback runs twice" line to MM8.

**R2-N2 (Nit; bug class: liveness, the cache can freeze).** `state.ts:57` and `:70`.
* While a timed-out read is still out, the cache never reads again. Nothing bounds how long it stays out:
  * `lock_timeout` covers only lock waits.
  * The pool has no `connectionTimeoutMillis`.
  * There is no `statement_timeout`.
* A socket that hangs during a database failover therefore freezes this process on its last value until TCP gives up (minutes). That breaks "a change made on another process is seen within 5 seconds" (`state.ts:59-62`) for that time.
* Changes made in this process still work through `put()`.
* Fix: forget `out` after a ceiling (for example 30 s, Sample) and log it. Or give the read a `statement_timeout` (`SET LOCAL` in the read's transaction) so that it always settles.

**R2-N3 (Nit; bug class: claim vs code, "one 422 names every field").** `state.ts:96-97`.
* Zod skips the `superRefine` once another field has failed its type. Two cases from the probe:
  * `{on:true, messageEn:"x", reason:5}` gives a 422 naming only `reason`, with Zod's English default "Invalid input: expected string, received number".
  * `{on:true, messageEn:5}` names only `messageEn`.
* In both cases the missing French message is not named.
* The console sends strings, so this is small.
* Fix: give `reason` its own words (`z.string({ error: "Write the reason as text." })`), or do the message checks outside the schema the way the end's checks are done (`state.ts:135-140`).

### Journey test
Not applicable to part 1, as in round 1: there is no screen. The journey score belongs to part 2's review.

Reviewer: Block 311e3b71abaa33b08edd418c80f0a4e299735e73
Verdict: Block 311e3b71a. To fix: R2-I1 (share the in-flight first read, then a test where every concurrent caller gets on). The round limit is reached, so the tech lead decides whether a round 3 (`Lead allows round 3:`) or a fresh reviewer checks the fix.

## Round 3 (diff only; the tech lead's line: "Lead allows round 3: diff since 311e3b71a (Lead 2)")

**0 Important, 2 Nit, 0 Pre-existing**

* Head reviewed: `47d9ee7f362549c3c7e7f4698bbeab72c0fa4a88`. Only `git diff 311e3b71a..47d9ee7f3` was read. The code change is `3975794a0`: `api/src/platform/maintenance/state.ts`, `rollback.sql` of `20261202100000_shared__pf113_maintenance`, `tests/check_pf113_maintenance.ts`. The other commits are records.
* Answers checked against the code: `pr-body.md` "Round 2 findings, each answered once".

### What I ran
| Check | Result |
|---|---|
| `tests/check_pf113_maintenance.ts` at head, in a scratch worktree (not the shared tree) | 24 passed, 0 failed, exit 0 |
| Mutations 22-24 (runner from `mutations.md`, pointed at the scratch worktree) | all 3 make the suite fail, exit 1: 22 (no in-flight sharing) and 23 (`out` never forgotten) fail MM6; 24 (the AND back) fails MM7/MM8 |

The demo database (127.0.0.1:54329) was down at the start, so I started it with `pg_ctl` (no app server). No isolated copy was started: every check is a unit or SQL check, so :4441 was not used, and :4400 was not touched.

### Round-2 findings: each answer checked
* **R2-I1 (fail-open race at a fresh process): fixed.** `state.ts:63` `if (this.reading) return this.reading;` now runs before the freshness and `out` check. Every caller that arrives while the first read is out gets that read's answer. `out` now only matters once the read has timed out and `reading` is cleared. After a `put()` during a read, callers still get the put value (`return this.last ?? v` with the version check). The test is now real: the `many` read answers on, and the check requires `together === "true,true,true"` (`tests/check_pf113_maintenance.ts:204-205`, `:217-218`). Mutation 22 removes the line and MM6 fails: without it the second and third callers get OFF.
* **R2-N2 (a timed-out read could freeze the cache): fixed.** `OUT_FORGET_MS` (Sample 10 s, `state.ts:42`). `outAt` is set when the read starts (`:78`). A new read's `out` is not cleared by the old one's `finally` (`this.out === out`). So a hung database costs at most one more connection every 10 s. The test steps the clock to exactly `REFRESH_MS + OUT_FORGET_MS` and expects one more read (`readsAfterForget === 3`); mutation 23 fails it.
* **R2-N1 (the rollback could not run twice): fixed.** The check is nested (`rollback.sql:10-15`). PL/pgSQL prepares the inner expression only when it is reached. MM7/MM8 now runs the rollback twice; mutation 24 fails it.
* **R2-N3: left with a reason** (part 2's console sends typed fields; noted for part 2's form). Accepted: it was a Nit.

### Findings (all in this diff)
**R3-N1 (Nit; bug class: claim vs code).** `pr-body.md:86` says the suite runs the rollback "that way", meaning `-v ON_ERROR_STOP=1 -1`. `tests/check_pf113_maintenance.ts:31` (`psqlFile`) passes `ON_ERROR_STOP=1` but not `-1`. With `ON_ERROR_STOP` the refusal still stops before any drop, so the behaviour proved is the same. Fix: add `"-1"` to `psqlFile`'s arguments, or say "with ON_ERROR_STOP" in the PR body.

**R3-N2 (Nit; bug class: stale record).** `mutations.md:3` says "Indexes 13-21 run at 69dfb492b, each exit 1" and, in the same paragraph, "13-21 (the round-2 fixes' own mutations) not yet run". Fix: drop the old clause and record 22-24's run at `3975794a0`.

### Journey test
Not applicable to part 1, as in rounds 1 and 2: there is no screen. The journey score belongs to part 2's review.

Reviewer: Approve 47d9ee7f362549c3c7e7f4698bbeab72c0fa4a88
Verdict: Approve 47d9ee7f3. No open Important. R3-N1 and R3-N2 are records Nits; neither blocks.

## Round 4 (diff only; the tech lead's line: "Lead allows round 4: diff since 47d9ee7f3 (Lead 2)")

**0 Important, 0 Nit, 0 Pre-existing**

* Head reviewed: `17807a5c5314c853c44d250866f1de1ebca5b9e4`. Read only `git diff 47d9ee7f3..HEAD -- <this PR's files>` and `git show 17807a5c5 --stat -M`. First-parent commits since round 3: `22aff0d15` (records), `47b94300f` and `d9c409289` (merges of origin/main), `17807a5c5` (the migration's new stamp). Main's own files were not reviewed.

### What I ran
| Check | Result |
|---|---|
| Both merges: `git merge-tree --write-tree <parent1> <parent2>` compared with the merge's tree | identical for both (`7154d1a5d`, `2990bab90`). They are plain automatic merges with no hand edits. Neither touches a file of this PR (`git diff --name-only <m>^1 <m> -- <PR files>` is empty). HEAD also merges cleanly with today's origin/main `a9ca69927`. |
| `git show 17807a5c5 -M` | `migration.sql` is a pure rename (100% similar, no SQL change). `rollback.sql` changes only the stamp in its head comment and in the `_prisma_migrations` delete. The other 7 files change one line each, the stamp only. |
| `git grep 20261202100000 HEAD` | 3 hits, all in `review.md` (history). No stale reference elsewhere. |
| Migration order | `20261202233700_shared__pf113_maintenance` is after main's newest, `20261202110000_shared__pf11_firm_export`. Main has gained no newer migration since. |
| `python3 -I …/tools/migration-slots.py check origin/main..HEAD` | PASS (1 new migration against main's newest 20261202110000), exit 0 |
| `tests/check_pf113_maintenance.ts` at head, in a scratch worktree (`tsx --tsconfig api/tsconfig.json`) | 24 passed, 0 failed, exit 0. This covers: the migration's own stamp after every earlier one; MM7 (the key after the migration); MM8 (refused while on); MM7/MM8 (rollback, then a harmless second run); MM8 (applies again after the rollback; `prisma migrate diff` empty) |
| `pr-body-check.py --body qa/reviews/claude-runtime-pf113-maint.pr-body.md --base origin/main` | PASS. `screens/PF-113/pr-body.md` and the `qa/reviews` copy are byte-identical. |

The demo database (127.0.0.1:54329) was not answering at the start, so I started it as the cluster's owner with `pg_ctl` and left it running. No app server and no isolated copy were started, so :4441 was not used and :4400 was not touched. My first run, with plain `node`, failed before its cleanup and left three `xr_studio_pf113_1741*` scratch databases behind; I dropped them. The shared tree was not changed except this section.

### Round-3 Nits: each fix checked
* **R3-N1 (claim vs code): fixed** in the PR body's wording (`pr-body.md:86`). It now says the suite runs the rollback with `ON_ERROR_STOP=1`, which matches `psqlFile` (`tests/check_pf113_maintenance.ts:31`). It also says correctly that `-1` only adds the one transaction. Both PR-body copies carry the fix.
* **R3-N2 (stale record): fixed** (`mutations.md:3`). The self-contradicting clause is gone. The file now records the run per range: 0-12 at `ed7774bd2`, 13-21 at `69dfb492b`, 22-24 at `3975794a0`, plus round 3's re-run of 22-24 at `47d9ee7f3`. All three SHAs are ancestors of HEAD. The runner's `MG` path names the new folder.

### Findings
None in this diff.

### Journey test
Not applicable to part 1 (no screen), as in rounds 1-3. The journey score belongs to part 2's review.

Reviewer: Approve 17807a5c5314c853c44d250866f1de1ebca5b9e4
Verdict: Approve 17807a5c5. No open Important. The rename is complete and orders after main's newest migration; migrate, rollback and re-apply are proven at this head.
