# PF-113 part 1 (R1.113, platform-wide maintenance mode: schema + runtime): break report, round 1

Commit ed7774bd2 (branch claude/runtime-pf113-maint), diff `origin/main...ed7774bd2`. Breaker, 2 Dec 2026. Isolated copy
`br_pf113` with PLATFORM_IDENTITY=local and PLATFORM_SYSTEM_IDENTITY=local, database xr_studio_br_pf113. It was first started
on :4433, but another lane's copy (`rv_pf113b`) took :4433 at 07:21:59Z and killed it. It was restarted on :4437 and stopped
there (database dropped). Attacks went through the API, a raw socket and psql. Live AI was off; no priced action was called.
Studio paths are relative to `prototype/studio/`.

## Major

**M1. A maintenance read that hangs leaks one pooled connection about every 7 s. After about 70 s the pool is exhausted,
and our console and `/api/health/ready` stop answering, which locks the Platform Owner out of the way back in.**
`api/src/platform/maintenance/state.ts:59-62` races the read against a 2 s timer. When the timer wins, the query is
abandoned but not cancelled, so its connection stays taken. Every 5 s a new read starts and hangs the same way.
* Steps: turn maintenance on. In psql, hold `LOCK TABLE plat_maintenance IN ACCESS EXCLUSIVE MODE` for 150 s, which is
  what a migration that alters the table or this row's own rollback does. Keep calling a firm route, `GET /api/system/me`
  (Platform Owner) and `GET /api/health/ready`, and count `pg_stat_activity` rows waiting on a lock.
* Expected: the claim "a failed or hung read keeps the last value", and the code's comment "a hung database never holds
  every request". Firm routes keep answering 503; the console and health keep answering 200.
* Actual: firm routes held at 503 (one request every 5 s waits 2.0 s). Lock waiters grew 1→10 over 70 s (07:25:45 to
  07:26:51). From then on `/api/system/me` timed out after 8 s (status 000) and `/api/health/ready` answered 503 after 2 s.
  Both came back only when the lock was released at 07:28:01. While the hang lasts, nobody can see or turn off maintenance.

## Minor

**m1. OPTIONS gets past the guard and runs firm and public controllers during maintenance.** `guard.ts:46` lets every
OPTIONS request through, for "CORS preflights". The claim says every route outside /api/system and /api/health answers 503,
and the web app is same-origin.
* Steps: with maintenance on, send `OPTIONS /api/platform/files/uploads` with a firm staff token, the same without a
  token, and `OPTIONS /api/public/forms/abc/submissions`.
* Expected: 503 MAINTENANCE_MODE.
* Actual: 204 from the tus handler after PF-4's guard checked the firm session against the database; 401 without a token;
  404 FORM_NOT_AVAILABLE after the form lookup. `OPTIONS /api/platform/me` answers 404. I found no way to write data this
  way: @tus/server has no method override, so an OPTIONS request cannot act as POST or PATCH.

**m2. A 422 does not name every missing field when the reason is also missing.**
* Steps: send `{"on":true,"messageEn":"x"}` with no French message and no reason.
* Expected: one 422 naming messageFr and reason (the claim: "422 naming the field").
* Actual: the 422 names only `reason` (REASON_REQUIRED). The guard checks the body against `SetBody` (state.ts:78-84),
  where both messages are optional. With a reason, a missing messageFr reads "This must be text.", not "Write the
  French message.".

**m3. The before and after in the audit line write the end time in two formats.**
* Steps: turn on with end 2026-12-02T23:00:00.123Z, then change the end.
* Actual: the line reads `before.estimatedEnd "2026-12-02T23:00:00.123+00:00"` (from Postgres `jsonb_build_object`,
  migration.sql:105) and `after.estimatedEnd "2026-12-02T23:30:00.000Z"` (from JS, state.ts:140). A text diff of the trail
  sees a change even when the end has not changed.

**m4. The estimated end has no upper limit.**
* Steps: turn on with `9999-12-31T23:59:59.999+14:00`.
* Actual: 200; the guard sends `Retry-After: 251606054441`, about 7,973 years. Part 2's page, which "retries by itself
  after Retry-After", would never retry. The claim only asks for an end in the future, so this is Minor.

**m5. A change can take a little over 5 s to be seen.** `readAt` is stamped when a read finishes (state.ts:55), and a read
starts only when a request comes in.
* Steps: change the state from another session with `plat_maintenance_set`, then poll a firm route every 0.25 s.
* Actual: the guard saw it after 5.2 s (curl time included). With a slow read the delay can reach up to 7 s
  (5 s plus the 2 s timeout).

**m6. The database wall only refuses a firm's session, not an unauthorised one.** As xr_app with no `app.firm_id`,
`select * from plat_maintenance_set(false,null,null,null,'xr_app no firm, no staff key','staff:nobody')` changed the state
with a made-up actor, no audit line and no email (migration.sql:74). This is the same pattern as the other system-plane
definers (pf21b, pf21c, pf21d), so it is a note, not a regression.

**m7. Rolling back while maintenance is on leaves the running app closed.** After rollback.sql, every read fails, the
cache keeps "on", firm routes stay 503, and the console route that would turn it off is gone (its functions are dropped).
A freshly started process answers "off" before any read works. The rollback should state that maintenance must be off
first.

## What held
* **Path spellings.** Closed (503): case (`/API/...`), `//api`, `/api//`, a trailing slash, a query string, a `#`,
  `%00`, `/api`, `/api?x`, `/api/healthz`, `/api/systemx`, `/api/%73ystem/me`, `/api/system%2f../`, `/api/health%2F..%2F`,
  backslashes, `;` segments, absolute-form targets, HEAD, PROPFIND and SEARCH.
  Not served (404): `..` and `%2e%2e` under /api/system or /api/health, because Express does not resolve them.
  Served the app's HTML, no API: `//localhost/api/...`.
  503 on a firm's own address (Host `sample-firm.localhost`), `/api/public/site` included.
* **Routes left open.** Every controller under /api/system and /api/health is our console's or a health check's. `/api/system/me`,
  `/api/system/maintenance`, `/api/health` and `/api/health/ready` stayed 200 while maintenance was on.
* **The 503 answer.** It carries `{code, message:{en,fr}, estimatedEnd}`, with Retry-After only when an end is set
  (57632 s for an end about 16 h away), and `Cache-Control: no-store`.
* **Field checks.** Turning on without the French message, without a reason, or with an end in the past (including
  `+05:30` times already past) gave a 422 naming the field, with the state unchanged and a REFUSED line written. Also
  refused: zero-width and bidi characters, blank NBSP-only messages, an end without a zone, unknown fields, a non-boolean
  `on`, an array body and a null body. At the boundary: 500 astral characters (or 250 e plus a combining accent) accepted,
  501 refused. A 500-character reason was accepted, 501 refused (REASON_TOO_LONG). Messages are trimmed before counting.
* **Who may read or change it.** Support: 403 MISSING_PERMISSION on GET and POST, both audited. Firm token: 403
  FIRM_SESSION_REFUSED. No token: 401. The state never changed. Only `platform-owner` holds the key.
* **Concurrent changes.** 12 changes sent at once: 10 × 200 and 2 × 409 SAME_STATE, giving 10 events, 10 ALLOWED lines,
  20 emails (2 owners × 10), and a final database state that matches what the guard answers.
* **Email recipients.** Two active Platform Owners got one email each per change. None went to a deactivated owner, to an
  owner whose grant had ended, or to Support.
* **The database's own rules.** xr_app cannot read or insert into either table. `plat_maintenance_state()` and
  `plat_maintenance_set()` refuse a firm's session; `_current()` exposes nothing about who changed it or why. DELETE and
  TRUNCATE on events are refused, even for the superuser.
* **A hung read (per request).** It kept "on" (`maintenance_read_failed kept:on` was logged), and no route opened.
* **Rollback and reapply.** rollback.sql on the populated copy (22 events, 31 lines) removed the tables, the functions,
  the key and the `_prisma_migrations` row. migration.sql then reapplied cleanly, with the key on `platform-owner` only.

Verdict: Changes ed7774bd2

## Round 2

Diff only: `git diff ed7774bd2..311e3b71a` (guard.ts, state.ts, migration.sql, rollback.sql, the test; 311e3b71a only
edits the PR body). Breaker, 2 Dec 2026. Copy `br2_pf113` on :4442 (PLATFORM_IDENTITY=local, PLATFORM_SYSTEM_IDENTITY=local),
restarted 3 times and started fresh once, then stopped (database dropped). Attacks went through the API, psql and signals sent
to the app's own Postgres backend. Paths are relative to `prototype/studio/`.

### New findings (each in the diff)
**n1. Minor (a fail-open window the fix adds). A new process lets firm and client requests through while its first read is
out.** `state.ts:57` returns `this.last ?? OFF` to every caller while a read is out; before any read has finished `last` is
null, so the answer is "off". In round 1 those callers waited for the read in flight.
* Steps: maintenance on; 16 loops of `GET /api/public/embed/form.js` (200 when open) across `isolated.sh restart`.
* Expected: 503 for every answer once the server listens. Actual: 1 × 200 at 10:02:19.513Z (26 ms) next to the first read
  (the 503 at 19.490Z, 12 ms), 1,811 × 503. The window is as long as the first read: a slow database widens it. New tasks
  start during a deploy, the very time maintenance is on (health checks do not warm the cache).
**n2. Minor (an unbounded wait the fix adds). A read that hangs without a lock wait freezes the state for as long as it
hangs.** `out` (state.ts:57, :70) blocks every new read until the hung one settles, and `lock_timeout` only ends lock waits.
* Steps: maintenance on; `kill -STOP` the app's one xr_app backend; one firm request (its read hangs, 1.003 s, kept "on");
  Prisma opens a new connection, which works. From psql, `plat_maintenance_set(false, …)` at 10:03:50.
* Expected: the change seen within 5 s, the row's figure. Actual: 503 for 90 s, until `kill -CONT` at 10:05:20, then 200 at
  once. Turning on the same way would leave that process serving every route. Trigger: one connection that hangs without
  an error (a dropped network path, a stuck backend). It is rarer than round 1's leak, but nothing bounds it.
**n3. Minor (a refusal that does not stop the script). With plain `psql -f`, rollback.sql prints its refusal and still rolls
back.** rollback.sql:6-11 raises inside a DO block. The file does not say to run with `-v ON_ERROR_STOP=1 -1`, as
fo7lk's rollback says on its line 4.
* Steps: maintenance on; `psql $URL -f rollback.sql`.
* Actual: ERROR "PF-113 rollback: maintenance mode is on…", then tables, functions, key and `_prisma_migrations` row gone.
  The running app keeps 503 and the console answers 403 MISSING_PERMISSION: m7 again. With `ON_ERROR_STOP=1 -1` (as the
  superuser or as xr_app) it was refused and nothing changed.
**n4. Minor (an unguarded date parse the m3 fix adds; needs database credentials). A stored end of `infinity` makes
turning off fail.** `isoText` (state.ts:104, used at :153) calls `new Date("infinity").toISOString()`.
* Steps: from psql, `plat_maintenance_set(true,'x','y','infinity',…)` (the 30-day limit is the app's only, the m6 path);
  then the Platform Owner's `POST /api/system/maintenance {"on":false,…}`.
* Actual: 500 RangeError at isoText, so the way back fails (before the fix the prior end was written as it came).
  GET of the state also 500s (`iso`, not in the diff).
**n5. Minor (m2 fixed only in part). One 422 still misses fields in two cases.** (a) A message of the wrong type skips the
`superRefine` (state.ts:96): `{"on":true,"messageEn":5,"reason":"r"}` names messageEn ("This must be text.") but not
messageFr. (b) With no reason, the guard's REASON_REQUIRED answer runs before the end checks (state.ts:137-144):
`{"on":true,"messageFr":"y","estimatedEnd":"2020-01-01T00:00:00Z"}` names messageEn and reason, not the past end.

### Round 1 items retested
* **M1 fixed.** Maintenance on and `LOCK TABLE plat_maintenance IN ACCESS EXCLUSIVE MODE` held for 90 s; polled 40 times.
  Firm 503 throughout (one request about every 11 s took 0.90 s, the lock_timeout). `/api/system/me` and
  `/api/health/ready` were 200 in about 10 ms every time, with 1-2 xr_app connections and 0 lasting lock waiters. Locks are
  covered; a hang that is not a lock wait is n2.
* **m1 fixed.** OPTIONS, GET and PUT `/api/platform/files/uploads` with a firm token gave 503. The FO-4b preflight `OPTIONS
  /api/public/forms/<token>/submissions` with an Origin header also gave 503. `OPTIONS /api/system/maintenance`, `/` and
  `*` gave 404 (not closed).
* **m2 mostly fixed.** `{on,messageEn}` names messageFr and reason; `{on}` names all three in the message's own words; an
  unknown key, a bad end or a non-boolean `on` joins the same 422. The gaps are n5.
* **m3 fixed.** An end sent as `….123456+05:30`, then a change of message only: before and after are both
  `2026-12-02T12:36:43.123Z`. On → off: before `….000Z`.
* **m4 fixed.** 30 days − 5 s accepted; 30 days + 5 s, `9999-12-31…+14:00` → 422 "at most 30 days from now"; `2026-13-40` → 422
  format. Retry-After by distance to the end: 17 s → 30, 864 s → 864, 3,586 s → 3586, 3,629 s → 3600, 10 d → 3600, 29.99 d → 3600.
* **m5 fixed.** Six changes made from psql were seen in 0.02, 1.97, 4.02, 2.97, 4.02 and 1.99 s (no read slower than 1 s).
* **m6 not changed**, with a reason (round-1-answers.md); n4 shows the same path. Not raised again.
* **m7 fixed when run as fo7lk's rollback says.** With ON_ERROR_STOP and -1, refused as the superuser and as xr_app
  (through the definer, not FORCE RLS); nothing changed. Without ON_ERROR_STOP it is n3.

### What held
* **The version count (review Nit 1).** Maintenance on; the xr_app backend stopped; a firm request started a read; the
  Platform Owner turned off (200, 40 ms, on a new connection); the backend resumed and the stale "on" came back. The guard
  answered 200 at once and for the next 6 s, and the database said off.
* **lock_timeout in the change path.** On, edit and off still work: the set and the read of the current state in the same
  transaction never wait on themselves.
* **The ceilings.** No end over 30 days gets in through the API, and Retry-After never goes above 3600 s or below 30 s.

### Pre-existing (not in the diff; for a later row)
* An `infinity` end written from psql crashes the whole API process on the next request to a closed route. `guard.ts:37`
  `toISOString()` throws inside the `.then` at `guard.ts:49`, whose second argument does not catch it. Restarting crashes
  it again: isolated.sh's own readiness probe `/api/session` is a closed route. It needs database credentials (m6).

Verdict: Approve 311e3b71abaa33b08edd418c80f0a4e299735e73 (0 Important; Minor n1-n5; 1 Pre-existing)
