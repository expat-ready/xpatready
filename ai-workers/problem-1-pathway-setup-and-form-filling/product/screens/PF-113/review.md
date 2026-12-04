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

---

# Review: PF-113 part 2 (R1.113, maintenance mode screens: the console band and Maintenance page, the firm and client maintenance page), round 1

**1 Important, 2 Nit, 0 Pre-existing**

* Commit reviewed: `17badbb60078aad8e8788c4d613fac526abd92fa` on `claude/sharp-wright-8a7h6f`, against `origin/main` (`git diff origin/main...17badbb600`, 17 files, +889 −43). Fresh reviewer; I did not build it.
* Read: `concept-part2.md`, `challenge.md` (the Lead's agreement, Lead 12), the BACKLOG row PF-113 "Part 2", the PR body, the whole diff.
* Run on my own copy `pf113r` :4471 (live AI off, no model calls, US$0): `check_pf113_maintenance_browser.ts` **23/23**; `check_pf113_maintenance_web.ts` **13/13**; my own Playwright walk (owner keyboard-only at 1024 px; firm user in Asia/Kolkata; a probe that meets a plain 503). The copy was stopped afterwards. Part 1's suite (40/40) was not re-run: I read the MM11/MM12 cases added to it.

**Verdict: Ship after fixes** (one Important, fix is clear and small).

## Findings
1. **Important: the firm page stops checking for good after one 503 that is not maintenance.** Bug class: retry timer not re-armed. `web/src/components/maintenance-page.tsx:57-60` with `:63-67`. `check()` moves the next check forward only when `status !== 503`, on the theory that a 503 always brings a new maintenance answer from the observer. A 503 without `code: "MAINTENANCE_MODE"` brings none: a load balancer or proxy answering 503 while the API restarts during maintenance (a common shape for "no healthy target"), or a guard body that does not parse. `a` stays the same object, so the effect that sets the timer never runs again. **Reproduced:** on :4471 `/api/session` answered a plain HTML 503 (Playwright route). The probe ran once and then never again over 72 s, and "next check at 09:10:51" stayed in the past. After Turn off and the 503 lifted, the page was **still shown after 36 s** (probes stayed at 1). Every firm and client stays on the maintenance page until they press Check now. This breaks BR-9 ("retries by itself") and challenge M2 ("any other 5xx keeps the page", which means the page keeps checking). The web test W4 checks only `probeOutcome`, never the re-arming. **Fix:** after any probe that is not "open", re-arm unless a newer answer arrived. For example, remember `maintenanceState()` before the fetch, and if it is the same object afterwards (after the clone has been read, or by reading the probe's own body with `maintenanceOf`), set `{...cur, receivedAt: Date.now()}`. **Test (fail first):** in the browser suite, route `/api/session` to a plain 503 once, then let it through after Turn off. The page must leave within 35 s.
2. **Nit: concept mismatch, a missing element.** `components/maintenance-page.tsx:24-25`: §4 asks for the "ExpatReady mark" on the firm and client page, and the card has none. Add the logo the console header uses (`r-04-firm-page.png`).
3. **Nit: content hidden from keyboard users.** `modules/system/maintenance-page.tsx:159-160`: BR-7 says "full text on hover and focus". The truncated message cells take focus (`tabIndex=0`), but the full text is only in `title`, which browsers do not show on focus. A sighted keyboard user cannot read a long message. Show the full text on `:focus` (for example `focus:whitespace-normal`) or in a tooltip.

Checked and holding: the indicator route is `@AnySystemStaff` and returns only `{on, estimatedEnd, known}`, `known:false` is never `on`, and a no-session call or a firm token is refused (MM12). The names come from one LEFT JOIN per read, with no per-row requests and no `staff:` text. The observer is installed once, reads a clone of a 503 only, skips `/api/system` and `/api/health`, and ignores other origins. `useAction` shows no toast for `MAINTENANCE_MODE`. BR-5b re-reads before a dialog opens and before it sends. A 422 is shown on its fields and focuses the first one (my walk: a 501-character French message → focus on French). A 409 shows its words. Return within 30.05 s with typed text kept and focus restored (the builder's run, re-run by me). The faint "Turn off maintenance" button in the 1024 and 1440 screenshots is a `transition-all` frame: settled, it is `rgb(153,27,27)` on white and axe finds nothing.

## D1–D20 (part 2 scope)
D1 Requirement fit 4/5: every BR maps to behaviour and a test, except that BR-9 re-arming fails (#1) · D2 Data integrity 5: the server keeps part 1's 409/422, BR-5b stops silent overwrite · D3 Reuse N/A · D4 Rule integrity N/A · D5 Stability and recovery 3: reload, double press and the 502 are fine; a plain 503 strands the page (#1) · D6 Governance 5: history with names, reason, UTC · D7 AI trust N/A (no AI) · D8 Orientation 5: console › Maintenance, Platform group · D9 Flow 5: one primary action per state · D10 Language 5: plain words, French marked Sample · D11 Feedback 5: status line, band, field errors, "Checking…" · D12 Visual 4: team tokens; the mark is missing (#2) · D13 Accessibility 4: axe 0 at 375/1024/1440, keyboard walk, 200 % zoom; focus-only tooltip (#3) · D14 Team look 5: SystemFrame, Notice, Pill, Table · D15 Speed 5: the band reads the cache, no per-row requests · D16 Testability 4: pass and fail per rule, but the re-arm is untested (#1) · D17 First-use: simulated only · D18 Provenance 5: who, when, why on every change · D19 Closure 4: console → firm → back, apart from #1 · D20 Pain solved: simulated only.

## BIC scorecard
N/A: not a case-side screen (concept §4c; EXPERIENCE §6 scope).

## Graph (P-86)
`graph.mjs` run: no G1, G4 or G5 for this screen. G3 lists `GET /system/maintenance/indicator` as reached by no test, although MM12 calls it and the band is visited in the browser suite. This is the graph's prefix detection (`systemApi`), not a missing test.

## Questions (left-out work, P-582)
PR questions 1 to 3 (j_113, `contract.ts` outside Touch, the two Unverified sources) are the Lead's. I accept `contract.ts` as the console's single home for words and shapes. French is Sample, as agreed.

## Could not check
A real screen reader. An intended user's unaided walk (D17, D20: the founder's). The two best-in-class sources (unreachable here, Unverified). Part 1's suite was not re-run.

## Journey test
Reviewer role, 9/10 (pass: 8 or more, no 0): `journey-test-reviewer-2026-12-04.md`. Error recovery is scored ½ for #1.

Reviewer: Changes 17badbb600

---

# Review: PF-113 part 2, round 2 (diff only: `git diff 17badbb600..0d608f2563`)

**0 Important, 0 Nit, 0 Pre-existing**

* Head reviewed: `0d608f2563` (fixes in `0d169485d1`). I read only that diff (9 files: `components/maintenance-page.tsx`, `lib/maintenance.ts`, `modules/system/maintenance-page.tsx`, the browser test, records). Re-run on my own copy `pf113r` :4471 (live AI off, US$0, stopped afterwards): `check_pf113_maintenance_browser.ts` **25/25**, `check_pf113_maintenance_web.ts` **13/13**.

## Round 1 findings
1. **Important #1 (re-arming the probe timer): fixed, root cause.** `components/maintenance-page.tsx` `check()` now reads the probe's own 503 with `maintenanceOf`. A maintenance answer replaces the current one. Anything else that is not "open" (no answer, another 5xx, a plain 503) re-arms with `receivedAt: Date.now()`, so the timer effect always runs again. My round-1 reproduction, re-run unchanged: with a plain HTML 503 on `/api/session`, the checks now continue (1 → 2 over 72 s, about one every 30 s), and after Turn off the page **left** (it was stuck at round 1). The new browser case B5 proves it (`back5` 29.6 s ≤ 35 s); without the fix it fails, as round 1 showed (still shown after 36 s).
2. **Nit #2 (brand mark): fixed.** Light and dark logos with `alt=""` beside the visible heading; `/brand/expat-ready-notagline-dark.svg` serves 200.
3. **Nit #3 (history text on focus): fixed.** The message cells take `focus:whitespace-normal focus:[overflow-wrap:anywhere]`, so the full text shows on keyboard focus.

## The rest of the diff (no new findings)
* Breaker I1: while the page shows, every other child of `<body>` is `inert` and `aria-hidden`, and the page's own root drops a dialog's `aria-hidden`. This runs in a layout effect, before the heading takes focus. The page takes pointer events, and the cleanup restores each earlier value. B3's new fail case passes: heading focused, Check now clickable, Tab stays inside, not hidden.
* The focus fallback on return goes to the dialog's first field, else the heading, never the body.
* m2: a passed end is not pre-filled. `dir="auto"` is on the messages. The `sideways` helper now ignores `overflow-x: hidden`; that matches the page's own `html { overflow: hidden }` while it covers the app, and the 200 % case with a 480-character word passes.
* The probe's 503 is now read twice (here and by the observer), which sets the same answer twice. This is harmless (one extra render).

**Verdict: Ship.** No open Important. The journey score stays 9/10 from round 1. Error recovery would now score 1 (B5 and my walk), but I am not re-scoring outside the diff.

Reviewer: Approve 0d608f2563

---

# PF-113 part 2, round 3 request on c53b0d7b77: not run

The push after my Approve of `0d608f2563` (diff `b52ea6506f..c53b0d7b77`, break R2-I1: a 10 s timeout on the page's check) would be round 3 for this reviewer (REVIEW.md §6, P-293). PR #4873 has no `Lead allows round 3:` line (comments checked on 4 Dec), and the coordinator's request is not that line. So this reviewer gives no verdict on `c53b0d7b77`. Next: the tech lead writes `Lead allows round 3: diff since b52ea6506f` on the PR, or picks a fresh reviewer for the whole head (`Fresh reviewer: <verdict> c53b0d7b77`). My Approve stands for `0d608f2563` only.

---

# Review: PF-113 part 2, round 3 (diff only: `git diff b52ea6506f..f276a810cf`; Lead 15 on #4873, comment 7401744786: "Lead allows round 3: diff since b52ea6506f… only")

**0 Important, 0 Nit, 0 Pre-existing**

* Head reviewed: `f276a810cf`. The app change is in `c53b0d7b77`; `241a0c3ed9` and `f276a810cf` change records only. Re-run on my own copy `pf113r` :4471 (live AI off, US$0, stopped afterwards; I started the stopped local PostgreSQL cluster for it, then stopped it again with no other copy running): `check_pf113_maintenance_browser.ts` **26/26**.
* **Breaker R2-I1 (a check that never answers froze the checks): fixed, root cause.** `components/maintenance-page.tsx` `check()` passes `signal: AbortSignal.timeout(PROBE_TIMEOUT_S * 1000)` (`lib/maintenance.ts`, 10 s, Sample). The abort rejects the fetch (or the 503 body read, caught as null), so `status` is null and the existing "no answer" branch re-arms the wait from now. While a check hangs, `busy` makes a second Check now a no-op, so no two checks overlap.
* **Test:** the new B5 case hangs the first check for good, turns maintenance off, and needs a second check and the page gone within 45 s. Worst case: 10 s timeout + 30 s wait ≈ 40 s. My run: `hung: 2`, back in 39.6 s. Without the timeout the hung fetch never settles and the page stays, so the case fails without the fix.
* Nothing else in the diff is app code. The breaker's R3-m1 is a follow-up (Lead 15), so it is not raised here.

**Verdict: Ship.** No open Important.

Reviewer: Approve f276a810cf27a5472b719e33a8add47e112402f2

---

# Review: PF-113 part 2, Round 4 (merge of main, diff since f276a810cf)

**0 Important, 2 Nit, 0 Pre-existing**

* Head reviewed: `e8c42476c6328200abbde7ea8c7430286f3d8db5`, a merge of origin/main (the console-routes PR: placeholders for R1.113 to R1.120). Only this branch's side of the conflict resolution is reviewed: `git diff f276a810cf e8c42476c6` and `git diff origin/main e8c42476c6` on `web/src/modules/system/` and `tests/check_console_routes_browser.ts`. Main-only changes are not reviewed.
* **Rounds (REVIEW.md §6):** this merge touches the PR's own files, so it does not keep the approval by itself, and it counts as round 4. I could not read the PR comments (the `gh` call was refused in this session), so I have not checked for a `Lead allows round 4:` line. This verdict counts only if the tech lead's line is on #4873. If it is not there, the tech lead adds it or picks a fresh reviewer.
* **What I ran:** `npx tsc --noEmit -p web` at `e8c42476c6`: exit 0. The coordinator's runs on isolated copies at this head: `check_pf113_maintenance_web` 13/13, `check_pf113_maintenance` 40/40, `check_pf113_maintenance_browser` 26/26, `check_console_routes_browser` 11/11. I did not re-run these.

## The resolution, checked
* `maintenance-page.tsx` and `contract.ts` are unchanged since `f276a810cf`: the branch's built page replaces main's `ComingSoon` placeholder at the same path, with the same named export `MaintenancePage`. Main's `routes.tsx` imports it unchanged (`routes.tsx:17`, `:37`).
* `routes.tsx` is main's version. `/system/maintenance` is registered once, so no duplicate route is left from the branch's own import.
* `frame.tsx`: the branch's one-entry "Platform" group is gone. Main's `PLATFORM_SECTIONS` now feeds the menu, and its `key: string | null` type and `allowed()` filter (`s.key === null || …`) come with it. `sections.tsx:19` keeps Maintenance last with key `system/maintenance-mode:toggle`, so concept §4 / UXL-08 still holds. `MaintenanceBand` and the `band=` prop are kept unchanged, and `MAINTENANCE_KEY` is still used by the band's "Open Maintenance" link.
* `check_console_routes_browser.ts`: the `BUILT` map (`:35`) replaces the "Coming soon" check with `[data-mm-main]` for `/system/maintenance`. C1 needs that marker, an h1 that starts with "Maintenance" (true for "Maintenance mode" plus its ON/OFF pill) and no `[data-coming-soon]` on the page. C3 waits for the same marker after a menu click. The check still fails when the page is broken: with a placeholder or an error state there is no `data-mm-main`, so the route lands in `wrong`. C4's axe run stays on `/system/security`, which is still a placeholder.

## Findings
1. **Nit: merge leftover, misplaced comment.** At `web/src/modules/system/frame.tsx:58`, `// PF-113 part 2 (concept §4, UXL-08): Maintenance is the Platform group's last entry.` now comes after `GROUPS` and directly above the band's doc comment, so it reads as if it described `MaintenanceBand`. `placeholders/sections.tsx:12` already says this. Fix: delete the line, or move it above `GROUPS` at `:55`.
2. **Nit: test coverage gap (fails safe).** At `tests/check_console_routes_browser.ts:82`, a `BUILT` entry is checked only where the Owner holds its key. Without the key, it falls through to `[data-not-yours="/system/maintenance"]` (`:88`). The built page never renders that marker: it renders `[data-mm-refused]` (`maintenance-page.tsx:133`). Today the seed gives the Owner the key, so the path never runs. If that changes, C1 fails loudly; it does not pass silently. Fix: give `BUILT` entries their own no-key marker (`[data-mm-refused]`), or assert `holds(s.key)` for every `BUILT` path.

## Journey test
Not re-scored: this round reviews a diff only. The one user-visible change is that the Owner's "Platform" group now lists main's seven entries, with Maintenance last and opening the built page (C3). The round-1 score stays at **9/10**.

**Verdict: Approve.** No open Important. This counts only if the tech lead's `Lead allows round 4:` line is on #4873 (not checked, see above).

Reviewer: Approve e8c42476c6328200abbde7ea8c7430286f3d8db5

---

# Fresh reviewer (whole head 2cba2fe0ff…): PF-113 part 2

**0 Important, 3 Nit, 0 Pre-existing**

* Head reviewed: `2cba2fe0ff5e097fb5972f17030ba943428ba407` on `claude/sharp-wright-8a7h6f`, whole PR against `git merge-base origin/main HEAD` = `f0f42a5188` (23 files, +1417 −45). A fresh reviewer context (REVIEW.md §6): no earlier round on this PR. Extra care on `160d7711b5` (popstate re-read; Retry in the console dialog) and `2cba2fe0ff` (the "back" live region only for 7 s after a return).
* Read: `concept-part2.md`, the earlier rounds (this file, `break-report.md`), the whole code diff (`lib/maintenance.ts`, `components/maintenance-page.tsx`, `main.tsx`, `lib/api.ts`, `modules/system/{maintenance-page,frame,contract}.tsx|ts`, `api/…/maintenance/{state,routes}.ts`, the tests).
* Ran on my own copies (never :4400; live AI off, no model calls, US$0): `check_pf113_maintenance_browser.ts` on `pf113r` :4468 **31/31**; `check_pf113_maintenance_web.ts` **13/13**; `check_pf113_maintenance.ts` (part 1, scratch databases) **40/40**; `check_screen01_browser.cjs` on a fresh `s01r` :4469 **116/116** (the merge-queue failure is gone); `tsc --noEmit -p web` exit 0. Three probes of my own (Playwright, scratchpad, not committed), described under the findings. Copies stopped; the evidence file screen01 rewrites was checked out again.
* Risky PR (REVIEW.md §5)? It adds a read route for any signed-in staff (`@AnySystemStaff`, `{on, estimatedEnd, known}` only, MM12 refuses no session and a firm token). No schema, migration, money or merge-rule change. No open Important either way.

## The questions asked of this head
1. **Does any page still get an extra live region or `role=status` from the gate while maintenance is off? No.** `components/maintenance-page.tsx:177` starts `said` at `null`, and `:258` draws the region only when `!shown && said !== null`; only a return sets it (`:215`). My probe while off: `/home` has `[P.status.polite, SPAN.status.polite, DIV.polite]` and no `[data-mm-said]` (the first two are the home screen's own, the third is the toast region); `/` has the toast region and the release bar's status only; `/system/firms` only the toast region. `#root` keeps one child (the gate's `display: contents` wrapper). The console's band (`frame.tsx`, `role="status"`) is drawn only while maintenance is ON. B3's new case would fail on the parent commit (read from its code, not run: the old `<p data-mm-said>` was always drawn) and passes here.
2. **Is "back" still announced reliably? Mostly; weaker than before** (Nit 1). Measured on a return: the region is inserted empty in frame 369 and gets its words in frame 370 (about 10 ms later), the same frame the focus is restored, and leaves at 7.0 s. Chromium does fire the change for a region one frame old; whether every screen reader speaks it I could not check (no real screen reader here).
3. **Other tests that would trip on the gate's DOM? None found.** Grep of `tests/` for `role="status"`, `aria-live`, `getByRole("status")`, `#root >`, `body > *`: the strict single-element reads are `check_screen01_browser.cjs:333`, `:340` (pass now: 116/116) and the count reads `check_c82_record_browser.ts:170` and `check_fo9s_merge_browser.ts:137` (filtered by text, and the gate draws nothing while off). Only PF-113's own suite turns maintenance on, and it ends with Turn off in `finally`. No test selects `#root >` or counts `body` children.
4. **Earlier Importants stayed fixed:** round 1 #1 (plain 503 re-arm): B5 `back5` 29.6 s; break R2-I1 (a hung check): B5 `back6` 39.6 s; break I1 (an open dialog over the page): B3 focus, click and Tab cases pass.
5. **160d7711b5:** Back/Forward lifts the page on a console address (B5 Copilot case passes; read from the parent's code, not run, it would fail there, since nothing re-rendered the gate on `popstate`). A 500 on save shows one line with Retry, keeps the words, changes nothing, and Retry sends once more (B1, posts = 2). `fieldWords` gives Retry only for no answer or a 5xx, never for 403/409/422 (`modules/system/maintenance-page.tsx:21-25`).

## Findings
1. **Nit (a11y reliability: live region inserted and filled within one frame; in `2cba2fe0ff`, root-cause fix of the ci failure but a symptom-level regression for readers).** `web/src/components/maintenance-page.tsx:181-186` with `:258`. The region exists for one frame before its words; NVDA and JAWS usually speak that, VoiceOver is known to miss a region that is younger than its change, and the focus move in the same frame (`:206`) can talk over it. BR-10 asks for the words from a live region mounted outside the inert tree. **Fix:** set the words after a short delay (`setTimeout` 150 to 250 ms rather than one `requestAnimationFrame`), or say "ExpatReady is back." through the ToastProvider's polite region that is already on every page (the toast region seen on every page in my probe), which keeps one live region per page and needs no new one.
2. **Nit (stale state after history navigation; in `160d7711b5`).** `web/src/components/maintenance-page.tsx:175-176` with `:250-254`. A firm user on the maintenance page goes Back to a console address (page lifts, the timer stops), maintenance is turned off, then Forward: the page shows again with the old answer and waits for the old clock. **Reproduced** on :4468: after Forward with maintenance already off, the maintenance page stayed **23.5 s**, then left with "ExpatReady is back." This is still within BR-5's "within about 30 seconds", so not Important. **Fix:** when `shown` turns true from false for an answer older than a few seconds, check at once (for example, in the timer effect, use a 0 ms wait when the page was hidden in between).
3. **Nit (focus lost from the pressed control; in `160d7711b5`).** `web/src/modules/system/maintenance-page.tsx:62` clears `errors` at send, which unmounts the Retry button (`:98-101`) under the keyboard user's focus. **Probe:** Retry by Enter, the save fails again: focus is on the dialog container during the send and still there after the second failure (Radix's fallback), not on Retry or the error line. **Fix:** keep `errors.other`/`retry` until the answer arrives (clear them only on success or on a new answer), or, after a non-field failure, focus the Retry button (`tries` effect, `:58`).

Not repeated: round 4's two Nits (the misplaced comment at `frame.tsx:58` is still there; the console-routes no-key marker) stand as written above.

## D1–D20 and BIC
Unchanged from round 1 except: D1 5 (BR-9 re-arm fixed), D5 5 (plain 503, hung check, Retry on save), D12 5 (the mark is on the firm page, `:142-143`), D13 4 (axe 0 at 375/1024/1440 and 200 % zoom, keyboard walks; Nits 1 and 3), D16 5 (each new behaviour has a case that, by its code, fails on the parent: B3 live region, B5 popstate, B1 Retry). D17 and D20: simulated only. BIC: N/A (not a case-side screen, concept §4c).

## Could not check
A real screen reader (Nit 1 is reasoned from the measured timing, not heard). An intended user's unaided walk (D17, D20: the founder's). A visible-browser walk (headless here). The two best-in-class sources (Unverified, as the concept says).

## Journey test
Reviewer role, **9.5/10, pass**: `journey-test-fresh-reviewer-2026-12-04.md`.

**Verdict: Approve.** No open Important; three Nits, none blocking.

Fresh reviewer: Approve 2cba2fe0ff5e097fb5972f17030ba943428ba407
