# PF-116 part 1 (R1.116, our own staff's auto-logout, server only): break report

Branch `claude/runtime-pf116-timeout`, head `5f78d7ea00`. The breaker did not build this and fixed nothing.
How it was run: in-process, as `tests/check_pf116_staff_timeout.ts` does it (two Nest apps, `test` and `production`, one fake
clock, a scratch database `xr_scratch_pf116brk_*` on 127.0.0.1:54329 that is dropped at the end, never :4400). Script:
`/tmp/claude-0/s/102151421821/scratchpad/pf116/break.mts` (+ `race.mts`), log `run1.log` beside it. The branch's own check still
passes 30/30.

## Findings

**M1 (Major): parallel first requests on the Cognito-shaped path (no `sid`) give 500s.** Steps: issue a staff token with no
`sid` (the shape a Cognito token has) and send 20 `GET /api/system/me` with it at the same moment, as a console does when it
first loads after sign-in. Observed: 11 × 200 and **9 × 500**. One row was written. Cause: `find()` runs
`platSystemSession.upsert({ where: { externalKey } … })` (`session-policy.ts:60`), and a concurrent upsert loses on the unique
index with Prisma `P2002 Unique constraint failed on plat_system_session_external_key_key` (reproduced directly in `race.mts`:
1 of 20 parallel upserts rejected). This is the production path (Cognito), not the local stand-in. A 500 here is also a call
with no audit line.

**M2 (Major): a stored `staff.auto_logout` value that fails its schema locks the whole staff console, repair route included.**
Steps: add a newer version whose value no longer passes the schema (`idleMinutes: 3`). This is how a later tightening of the
schema leaves the stored value, and PF-115's list already expects such values ("Breaker m4": shown flagged). Then call as the
Owner. Observed: `GET /api/system/me` 500, `GET /api/system/platform-settings` 500, and the fixing `PUT …/staff.auto_logout`
500. The sign-in door still answers 200 and adds a session row each time. Cause: the guard calls `policy()` →
`PlatformSettingService.get` → `schema.parse` (`platform-settings/service.ts:93`), which throws on every /api/system request
before any route runs. A key with no version does the same. Nobody can repair it from the app.

**m1 (Minor): "Stay signed in" sent with `x-xr-background: 1` gives a new token but does not reset the idle clock.**
Steps: sign in, wait 50 min, `POST /api/system/session/stay` with the header. Observed: 200 with a token, `last_active_at`
unchanged, and the next request at 60:01 is 401 `SESSION_IDLE`. The person chose to stay and is still signed out. Also, `ttl`
is counted from the old `lastActiveAt` (`session-policy.ts:110`), so this token expires at 19:55 when the session's absolute
end is 19:00. That is 55 min past the end, not the documented "+5 min". The guard applies the header on every route
(`guard.ts:115`), including the one route whose purpose is to be the person's action.

**m2 (Minor): a token from a stay before the absolute minutes go up dies with the token's words, not the policy's.** Steps: the
session stays under 720 (token to 12 h 05); the Owner then changes the policy to absolute 1440; the person keeps working every
5 min. Observed: at 12.08 h, 401 `TOKEN_EXPIRED` "Your session has ended. Sign in again.". The session row is still open and the
policy allows 24 h. The person cannot call stay any more (that needs a valid token). This goes against the stay route's own
comment ("the policy, not the token, ends a working session").

**m3 (Minor): with Cognito's shape, the idle clock starts when the session is first seen, not at sign-in.** Steps: a token with
no `sid` and `auth_time` 11 h ago, first request now. Observed: 200; the row is `started 06:00`, `last_active 17:00:03`
(`session-policy.ts:59`). A sign-in left unused for hours (a refreshed Cognito token keeps `auth_time`) is not idle-refused on
first use. Only the absolute end still holds.

**m4 (Minor): in production the registry shows `DISABLED` as the current value while `ENFORCED` is applied.** Steps: store
DISABLED (via the test deployment, or data carried into production), then read both as the Owner on the production app.
Observed: `GET /api/system/platform-settings` gives `value.mode: "DISABLED"` with no flag, and `GET /api/system/session` gives
`mode: "ENFORCED"`. The Owner's view of the policy does not say what is actually in force.

**n1 (Nit): the words for an ended session use the current policy, not the one that ended it.** Steps: idle-out at 60 min, then
the Owner sets idle to 30, then the old token is used again. Observed: first "after 1 hour without activity", later "after 30
minutes without activity" (`session-policy.ts:68`). The audit code is right; the words are not.

**n2 (Nit): background-header spellings fail toward "activity".** Steps: send `true`, `1,0`, or the header twice (Node joins it
as `1, 1`), or `x_xr_background`. Observed: each one moves `last_active_at`. `X-XR-Background: 1` and ` 1 ` are read as
background. This fails safe for security but keeps a tab alive if the console's client ever sends a duplicate.

**n3 (Nit): a server-signed `sid` that matches the verify pattern but is not a UUID gives 500.** Steps: a `sid` of 36 dashes, or
36 hex digits without dashes. Observed: 500, because `local.ts:50` accepts `^[0-9a-f-]{36}$` and Postgres refuses it as a uuid.
This cannot be forged (the token is signed), so it is reachable only by a bug in the issuer.

**n4 (Nit): sign-in rows never close on their own.** 50 sign-ins left 50 open rows. A row ends only when a later request trips
a limit. The table cannot answer "who is signed in now". The sign-in door also writes its ALLOWED line before it creates the
row (`service.ts:105-107`), so a failed insert leaves an ALLOWED line with no session behind it.

## What held
- **Another person's `sid`** (token for X, `sid` of Y's session): 401 `SESSION_UNKNOWN`, one REFUSED line for X. Y's session is
  untouched and still works. An upper-case `sid` resolves to the same session.
- **Stay as a revival:** an ended session (idle or max age) is refused on stay, with one REFUSED line per attempt. A stay at
  11:59:59 gives `expiresIn` 301 s; at 12:00:01 the answer is `SESSION_MAX_AGE`. Stays every 50 min never pass 12 h.
- **Concurrency at the boundary:** 25 parallel requests (half background) at idle + 1 ms are all 401 `SESSION_IDLE`. They write
  exactly 25 REFUSED lines and end the row once. At exactly 60:00, 25 parallel requests all pass.
- **Audit:** exactly one REFUSED line per refusal, on read, stay and change routes. A refused change writes no ALLOWED line.
- **Production rule:** `disabled`, `"DISABLED "`, extra fields, an array value and a `__proto__` smuggle are each a 422 from the
  strict schema. DISABLED with a stale `expectedVersion` is still refused with the production words. A revert to a DISABLED
  version gives 409 (the branch's own check). A stored DISABLED is ignored in production. PUT ENFORCED over it works.
- **Firm-plane wall:** a stay token, and an ended session's token, on `/api/platform/me` → 403 `SYSTEM_SESSION_ELSEWHERE`.
- **Cognito-shaped rows:** one row per distinct `auth_time` (needs a signed token). Stay without `sid` returns the session and no
  token, as designed. Under DISABLED in test, stay gives 24 h (`86400`).
- **Deactivated staff:** 401 `STAFF_NOT_ACTIVE` before the session check.

## Round on d2a74e4 (5 Dec)

Head `d2a74e467b` (PF-116's code unchanged since `5f78d7ea00`; main merged with PF-115's security settings and confirm-it's-you).
This round used the running app: an isolated copy `brk116` on :4482 (local, both stand-ins, a fixed system secret so tokens
could be minted, live AI off). It was stopped and its database dropped. Rows were aged by moving `started_at` and
`last_active_at` in the copy's database. Harness: `/tmp/claude-0/s/757995029808/scratchpad/brk/` (`h.py`, `t1.py`-`t5.py`).
The branch's own check passes 34/34. While this round ran, `da5cb1dc5f` landed on the branch. It changes comments and the
test only, so the results stand for it.

### Findings
**m5 (Minor): when the stored policy cannot be read, the fallback can be looser than what was stored.** Steps: store a
version the schema now refuses but whose intent is stricter, e.g. `{idleMinutes: 3, absoluteMinutes: 30, ENFORCED}` (the
"later tightening" case from M2). Then use a session that has been idle 45 min and started 5 h ago. Expected: still signed
out. Either the newest version that passes is used, or the stricter of each field (stored vs go-live), as the comment's
"the strict one" says. Actual: 200, `idleEndsInMs` 899992. The go-live 60/720 applies (`session-policy.ts:53-55`). This only
matters while the value is broken (it shows flagged `valid: false` in the list).

**n5 (Nit): while the value is broken, every /api/system call logs a full `staff_auto_logout_unreadable` error with its
stack.** That was 27 lines in a few minutes for one person (`session-policy.ts:55`). There is no once-per-version or
rate bound, so the error that should alert us floods the log.

**Still open from round 1 (re-checked):** m3: a Cognito-shaped token (no `sid`) whose `auth_time` is 59 min old, seen for
the first time, gives `idleEndsInMs` 3600001, so the idle clock starts at first sight. m4: code read only (the stand-in is
refused in production): `list()` does not apply the production rule (`platform-settings/service.ts:97-103`). n1: the words
still come from the current policy (`session-policy.ts:73`). n4: rows never close on their own. Also, `end-sessions`
leaves the person's row open (`ended_at` null). It is still refused (`SESSION_REVOKED`), but the table cannot show it.

### What held (this round)
- **Idle and absolute limits:** idle at 60:02 → 401 `SESSION_IDLE`, the row ended, and later `stay` refused. 59:58 passes.
  Absolute at 720:02 with recent activity → `SESSION_MAX_AGE` (`stay` too). A `stay` at 719:58 gives a token, which is
  refused with `SESSION_MAX_AGE` 3 s later. Policy 5/60: 5:01 idle refused. Policy 240/1440: `stay` at 1439:50 gives
  `expiresIn` 309 (round 1's m2 fixed).
- **Stay cannot extend forever:** the token's end is fixed at sign-in + 24 h 05 whatever the stays. The ended row wins over
  any live token. An ENFORCED policy over a 30 h session started under DISABLED ends it (`SESSION_MAX_AGE`).
- **Background header:** a GET with `x-xr-background: 1` does not move the clock. `stay` with the header does (round 1's
  m1 fixed).
- **Wrong caller:** anonymous → 401 `NOT_SIGNED_IN`. A garbage token → 401 `TOKEN_REFUSED`. A firm staff token on
  `GET /api/system/session` and on `stay` → 403 `FIRM_SESSION_REFUSED`. Sign-in and `stay` tokens on `/api/platform/me` →
  403 `SYSTEM_SESSION_ELSEWHERE`.
- **Session id confusion:** the Owner's token with Support's `sid`, or with a random `sid` → 401 `SESSION_UNKNOWN`.
  Support's own session is untouched.
- **Races:** 40 parallel first requests with no `sid` → 40 × 200 and one row. 40 parallel `stay` → 40 × 200 (round 1's
  M1 fixed). 30 parallel `stay` at idle + 0.3 s → all `SESSION_IDLE`, row ended once. 40 parallel at idle − 0.4 s → all 200.
- **Broken or extreme policy:** the database refuses a value with no fields, `null` and a bare string
  (`plat_setting_version_known_key`), a seed writer after version 1, and version gaps. Values that get past it (0/0, −5/−1,
  1e12/1e15, mode `OFF`, numbers as strings) never lock anyone out. Go-live applies, the list flags `valid: false`, and the
  Owner's repair `PUT` saves (200) (round 1's M2 fixed). DISABLED (local) signs nobody out.
- **After expiry and PF-115:** a new sign-in after an idle-out works, and the old token stays refused. A step-up-stale token
  on `PUT …/staff.auto_logout` → 401 `STEP_UP_REQUIRED`. `stay` keeps the token's original `auth_time`, so it can never
  refresh a step-up. `end-sessions` → that person's `stay` token gets 401 `SESSION_REVOKED` on read and on `stay`, and they
  can sign in again. Note, not a finding: refused calls (403, 401 step-up) and HEAD count as the person's activity.
- **Migration:** on a fresh database it applies, RLS is on and forced, and `xr_data` has INSERT/SELECT/UPDATE only.
  `rollback.sql` in one transaction drops the table and its migration row. `migrate deploy` applies it again, and
  `migrate diff` against the schema is empty.
