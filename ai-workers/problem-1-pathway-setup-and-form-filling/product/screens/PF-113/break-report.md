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
