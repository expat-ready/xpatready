# AUD-3b part 1: break report (PR #3675, head a9243675e)

**Scope:** the read-only support session as built: the start route, `SupportSessionCalls`, the session tag on lines (hook.ts, context.ts, audit-event.ts) and the `plat_support_session` register and its definers. Later parts are out of scope: change mode, ending the session with the staff member's own session (SA-2-41), the sessions list, the firm's own routes.
**How:** I copied the PR's harness (`tests/check_aud3b_support_session.ts`: the real guards, interceptors and walled pool, on a scratch database on 127.0.0.1:54329, never :4400) into two scratch scripts outside the repo and added about 50 attacks. The PR's own check passes 22/22. `prisma migrate diff` from all migrations to the schema folder gives "an empty migration" (no drift).
**Verdict: Changes.** One Major and seven Minor findings. No Blocker.

## Findings

**M1 (Major): a "Bulk export" works in a read-only session, and it is a GET that writes.**
- Did: the Platform Owner starts a session on firm A, then calls `GET /api/system/firms/A/access-report/export?from&to` with `X-Support-Session: <O>`.
- Expected: 403 SUPPORT_SESSION_REFUSED plus a refusal line. The start answer's own `alwaysBlocked` lists "Bulk export" (SA-2-17), and the design says nothing changes in a session.
- Actual: 200 and a CSV of firm A's access report. A new `audit.exported` line is written, tagged with the session and its reason.
- Cause: `refusalInSession` allows any GET that is `@ReadsFirm` on the session's firm (`api/src/platform/support-session/service.ts:93-98`). It does not look at the route's keys (`system/audit:export`) or its side effects (`api/src/platform/audit/access/report.ts:184-189`, which writes the `audit.exported` line at :154).
- Note: the answer the banner will show (PF-6sb) is therefore untrue. The export is the only GET under /api/system that writes something other than an access line.

**m1: the start line does not carry the session in its column.**
- Did: started a session, then read the `support_session_id` column of its `platform.support_session.started` line.
- Actual: NULL. The id is only in `detail.supportSessionId` (`service.ts:63-65`, a call made without the header). Querying the trail by session (B9) returns only the refusal lines, never the start. SA-2-19's per-session "actions" will miss it.

**m2: the stored reason is not the one the guard checked, and control characters reach the lines.**
- What happens: the guard cleans the reason with `lineText`/`reasonOf` (`api/src/platform/system-identity/guard.ts:39-43`). `StartBody` only trims it (`service.ts:44`), and the raw text is what is kept.
- Did: started a session with the reason `"ticket 42 ‮txt.exe‬"`.
- Actual: `plat_system_audit.reason` holds `ticket 42 txt.exe`. `plat_support_session.reason`, the start line's `detail.reason` and every session line's `detail.supportReason` keep the right-to-left override.
- Same: 150 zero-width spaces after "a" are accepted. Newlines are kept.
- Did: a reason containing NUL (`"ticket\u0000 42"`). Actual: 500 (Prisma 22021, invalid byte sequence 0x00) after the guard had already written an ALLOWED line. No session is opened.
- Expected: the same cleaned text everywhere, and 422 for a NUL.
- Why it matters: the reason is shown on the firm's own trail, so a bidi override can disguise it there.

**m3: two different length limits and two ways of counting.**
- Did: started with reasons of 201 and 501 characters.
- Actual: 201-500 characters gets 422 INVALID "at most 200 characters". 501 and over gets REASON_TOO_LONG "at most 500 characters" (the guard's `REASON_MAX`).
- Counting: the route's zod `max(200)` counts UTF-16 units (read in the code). The database check counts characters: B4b, 200 emoji (400 units) passed straight to the definer, gives STARTED. So non-English reasons with emoji or supplementary-plane characters under 200 characters are refused by the API but would be accepted by the database.

**m4: refusal lines are not throttled.**
- Did: 40 refused calls (`GET /api/system/firms` in firm A's session).
- Actual: 40 `platform.support_session.refused` lines on firm A's trail. One person in their own session can flood the trail the firm Owner will read (SA-2-29).

**m5: starting a session while sending an ended session's header.**
- Did: `POST /firms/A/support-sessions` with the header of an expired session.
- Actual: 401 SUPPORT_SESSION_ENDED, "Start a new one". The same request without the header gives 201. A client that keeps the old header can never start the session the message asks for.

**m6: a HEAD read is refused as if it were a change.**
- Did: `HEAD /api/system/firms/A` in firm A's own session.
- Actual: 403, plus a refusal line on firm A that says "read-only: no change is made in it". Fail-closed, but the line's words are wrong (`service.ts:93`).

**m7 (from reading the code, not run): a change sent with `If-Match` gets no refusal line.**
- Cause: `platform-if-match.ts` loads before `platform-support-session.ts`, so its interceptor runs first and refuses a POST to an unversioned route with an `If-Match` header (`api/src/platform/http/if-match.ts:40-41`) before the session check runs.
- Effect: SA-2-17's "a refusal is logged" line is missing for that call.

**Design note (not scored; for the reviewer to confirm it is intended in part 1):** read-only is enforced only on calls that send the header.
- B5: with a read-only session open on firm A, the same Owner places a legal hold on A without the header. Answer 201; the line's `support_session_id` is NULL.
- B6: the same Owner reads firm B without the header (200).
- So SA-2-17's "every action is tagged with the session" depends on the client sending the header. Nothing on the server applies the session to a staff member who has one open.

## What held (each run)
- Start:
  - Billing and the Auditor get 403; no token gets 401; a sign-in older than 5 minutes gets STEP_UP_REQUIRED.
  - Unknown or malformed firm gets 404; blank reason or extra field gets 422.
  - 10 starts in parallel by one person gives one 201, nine 409, one row and one line.
- Session ids:
  - Another person's, unknown, malformed, empty or expired id gets 401 and nothing is read.
  - A duplicated header (two lines, same or different ids) gets 401.
  - Header name in capitals and a padded value are honoured; upper-case session and firm ids are lowercased and the line is right.
- Cross-firm:
  - Firm B by id, mixed-case `/API/System/...`, a trailing slash, or an id with a space all get 403.
  - The firms list, the holds list filtered to the session's own firm, and starting another session from inside one all get 403. All refusal lines land on the session's firm only; none ever on firm B.
  - The other firm's id is never written on firm A's line.
- Wrong plane:
  - A firm-plane token with the header gets 403 on /api/system.
  - On a firm route the header is ignored, and no line carries a session.
  - OPTIONS gets Express's 404 with no handler run.
- Session tag:
  - A JSON-shaped reason stays a string; `detail.firmId` stays the session's firm (`firmId` is spread last, `audit-event.ts:67`).
  - Lines written without the header never carry `supportReason`.
- Database:
  - xr_app reads nothing and updates nothing directly (forced row-level security, no policy).
  - The definers refuse while `app.firm_id` is set.
  - The owner cannot delete, truncate, rewrite the reason or `ends_at`, or end a session twice. An end set in the future is clamped to `ends_at`.
  - An insert with chosen `started_at`/`ends_at`/`ended_at` gets the database's own times and an open session.
  - The definers belong to xr_wall_reader, are SECURITY DEFINER, and EXECUTE goes to xr_data only.
- By design (the pattern of PF-21b, said in the migration header):
  - With no firm set, xr_app (a member of xr_data) can call `plat_support_session_start` for any staff member and any firm, and `_open` with known ids (D2, D5).
  - xr_app can clear `app.firm_id` itself and then call them (D4).
  - The code's guard is the only gate.

Scratch scripts (outside the repo): `/tmp/claude-0/-home-user-xpatready/c210fc55-d3ce-57a3-9b9d-c9e34f64fbbe/scratchpad/aud3b-break/break.ts`, `break2.ts`; results in `out.txt` and `out2.txt` in the same folder.

# Round 8 (breaker, b8b88a8ea…)

**Head:** b8b88a8eaab9ba566c08a93f5e24cff1f1730ee4 (`git rev-parse HEAD`). **Focus:** schema and permissions, through the API and the database. **Verdict: Approve.** No Blocker and no Major. Six Minor findings are below. Round 1's M1 holds: an export in a session gets 403 by GET and by HEAD.
**How:** (1) `check_aud3b_support_session.ts` gives 26/0, exit 0. (2) A scratch copy of its harness (real guards, interceptors, walled pool; scratch database) with about 45 attacks. Exit 0. (3) A full-app probe on an isolated copy (`isolated.sh br8 4439`, never :4400) with 25 in-session calls across every /api/system controller. Exit 0. The scripts are outside the repo, in `/tmp/claude-0/-home-user-xpatready/a35f29cd-53c4-58c9-a581-966d32480c62/scratchpad/br8/` (`break8.mts`, `break8b.mts`, `full8.mts`, outputs `out8*.txt`, `full8.txt`).

## Findings
**R8-m1 (Minor): a staff member who loses system/firm:impersonate keeps working in their session.**
- Did: Support starts a session on A. Their Support role grant is then ended and replaced by Auditor (SQL: the API's role change hits an unrelated harness clock check). Support then calls `GET /firms/A/access-report` with the header.
- Expected: 401/403. The person can no longer start a session (a new start does get 403 MISSING_PERMISSION).
- Actual: 200. The line on A's trail carries the session and its reason, so it reads "ExpatReady support" for someone whose role (Auditor) can never start one.
- Cause: `SupportSessions.open` checks the id, the person and the time, never the key (service.ts:88-92). No extra data is reachable: each route still checks its own keys. Deactivation holds (401 STAFF_NOT_ACTIVE).

**R8-m2 (Minor): the definers are not "the only ways in". The bypass role writes the register, and "one open session" is not a database rule.**
- Grants: xr_data holds `arw` on plat_support_session; the migration revokes only DELETE and TRUNCATE (migration.sql:91). xr_staff_bypass is BYPASSRLS and a member of xr_data, and xr_app may `SET ROLE xr_staff_bypass` (the walled pool's bypass). So the forced RLS with no policy does not stop it.
- Did, as xr_app with `set role xr_staff_bypass`: read every session and reason, inserted a second open session for a staff member who already had one, and ended a session.
- Actual: 2 open sessions for one person. The API honours both: the firm B read in the second gets 200, the firm A read in the first gets 200. A new start gets 409 naming the bypass one.
- Expected: what the migration header (:8-15) and the Prisma comment say: the definers are the only way in, one session at a time. The advisory lock lives only in `_start`.
- Same pattern as plat_legal_hold, which is the stated model. plat_data_request revokes all from xr_data, so a stricter precedent exists.

**R8-m3 (Minor): the database and the line writer accept reasons the start route refuses, and the line then carries them.**
- Reasons accepted: an email address, a right-to-left override, a tab only, BEL only. They get in both by a bypass insert and through `plat_support_session_start` called as xr_app with no firm set (STARTED).
- Cause: the check counts `btrim` of spaces only (migration.sql:50). `end_reason` may be '' or any length (:51; D3: '' accepted).
- Did: put a bypass row with reason `Sample ticket client.a@sample-firm.example`, then made a read and a refused call in it.
- Actual: 200 and 403. The `platform.bypass`, `platform.system.firm_read` and `support_session.refused` lines on A each hold the email in `detail.supportReason`.
- Cause: the reason is added after `AuditEntry.parse` (audit-event.ts:67), so AuditDetail's no-email rule never sees it. Only the start route checks it (service.ts:66-70).

**R8-m4 (Minor): a refusal made first by the key guard, or by the reason or step-up check, writes no refusal line on the firm's trail.**
- Did: Support in A's session tries the export (403 MISSING_PERMISSION) and a legal hold (403 MISSING_PERMISSION). The Owner in a session places a hold with no reason (422 REASON_REQUIRED). Full app: `POST /switches/:key` gets 404 from the guard.
- Actual: 0 `platform.support_session.refused` lines for any of them. Only the guard's own `plat_system_audit` line is written.
- Expected: the PR's "403 plus one refusal line". The header states only the If-Match case (m7). For Support, the main user, most always-blocked actions go this way, so the firm Owner never sees them attempted.

**R8-m5 (Minor): non-English reasons are changed without a word.**
- Persian `نمی‌تواند` loses its ZWNJ (U+200C) and becomes `نمیتواند`, which changes the spelling.
- A family emoji loses its ZWJs and becomes three separate people.
- The 201 answer and the stored reason differ from what was typed. Cause: `lineText` removes all of `\p{Cf}` (guard.ts:40). Devanagari, Arabic letters and combining marks are kept as typed.

**R8-m6 (Minor): email addresses in disguise pass "no email".**
- Did: started sessions with `client.a＠sample-firm.example` (full-width at sign) and `client.a @ sample-firm.example`.
- Actual: 201 each. The reason is kept and shown on the firm's trail.
- Cause: `EMAILISH` needs an ASCII `@` with no spaces (ports/audit.ts:16). It is a platform-wide floor, flagged here because the PR promises "no email".

## What held (round 8)
- **Database:**
  - The bypass role cannot delete, truncate, change mode, staff or `ends_at`, or upsert into CHANGE. A backdated end through upsert is clamped by the trigger.
  - It cannot `DISABLE TRIGGER`, `NO FORCE RLS` or `session_replication_role=replica`.
  - An insert with mode CHANGE is refused.
  - EXECUTE on the 3 functions: none for xr_case_lookup or PUBLIC.
  - Neither xr_app nor bypass has CREATE on public. The definers' `search_path` (pg_catalog first) leaves nothing to hijack.
- **Time and races:**
  - 1.5 s before the end gives 200; after it, 401 SUPPORT_SESSION_ENDED, and a new start gets 201.
  - 8 parallel starts by one person across 3 firms: one 201, seven 409, one row, one line.
- **Paths and headers (raw HTTP):**
  - In A's session these all get 403 with nothing on B: `/api//system/firms/B`, `/%61pi/system/...`, `B%2F`, absolute-form `http://…/firms/B`, `?id=A` on B's path, B in capitals.
  - `/api/system//…` and `/A/../B` get 404.
  - `X-HTTP-Method-Override` is ignored.
  - A tab-padded or upper-case id is honoured. An id with a suffix, `urn:uuid:` or braces gets 401.
- **Full app:**
  - 200: switches, me, HEAD of A, A's access report.
  - 403 plus one line each: support tickets (also `?firm=A`), a ticket, a reply, breaches, requests, holds `?firm=A`, erasure, signup-links, web-address, firm B, the firms list.
  - 404, no handler: DELETE, PATCH, PUT, OPTIONS.
  - No line under the session lands outside A.
  - Billing and the Auditor get 403 at start and 401 using the Owner's session id.

Breaker: Approve b8b88a8eaab9ba566c08a93f5e24cff1f1730ee4
