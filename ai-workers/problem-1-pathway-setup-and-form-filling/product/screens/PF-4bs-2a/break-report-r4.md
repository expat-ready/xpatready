# PF-4bs part 2a: break report, round 4 (#3815 at 5d46e92ae)

The breaker (a new Opus session), 30 Nov 2026.

**Scope:** concept r3 §2, doors 1-3 (fetched as `c3214`). I covered three areas: the definer lookup's permissions, the two public doors, and the migration against main.
Not in scope: the web page (part 3), so keyboard, 1024 px and 200 % zoom do not apply. The Cognito adapter (2b) and the round-2 minors the tech lead accepted are also out.

**How I tested:**
* The PR's suite: 42 passed.
* The same suite on the merge of HEAD with origin/main (`git merge-tree`: 1,546 commits behind, no conflicts): 42 passed. `check_pf4b_session_reads` on the merge: 55 passed. `check_pf12b_doors` on HEAD: 33 passed.
* Scratch harnesses built on the suite's setup: `scratchpad/breaker/attack{1,2,3}.mts`.
* Two isolated copies: `brk4_door` on :4621 (stand-in, Sample seed) and `brk4_gate` on :4622 (no `PLATFORM_IDENTITY`).
* Everything is stopped and dropped, and `git status` is clean.

## Blockers
None.

## Majors
None. I checked the round 1-2 Majors myself (see "What held").

## Minors
**m1. The not-active path has no limit: every call writes one audit line on the firm and gives its tries back.** `session/sign-in.ts:194-195`
* This contradicts the file's own header (`:21`): "a refusal line is written only below the limits".
* Repro: deactivate user-O, then send 60 × `POST …/sign-in {email:O, password:<Sample>}` from one address (198.51.100.77).
  * Result: **60 × 401 `STAFF_NOT_ACTIVE`, 60 new `platform.staff.sign_in_refused` lines, no 429.**
* Cause: `give()` runs before the `!p.active` check.
* Today the impact stays on the stand-in, which is local only (`settings.ts:155`), and anyone can do it because the password is the Sample one.
* The door code is shared with 2b. There, a former staff member who knows their own password could fill their old firm's activity log as fast as they can send requests.
* Fix direction: check `active` before giving tries back, or count the not-active answer as a refusal.

**m2. Successful password posts have no limit per address.** `sign-in.ts:194`
* Repro: 80 × the right password from one address gives **80 × 200**. Each call costs 3 queries and a seal.
* Guesses are not laundered by this. 40 rounds of (a guess at R, then the attacker's own right password) gave exactly 25 × 401, then 15 × 429.
* Stand-in only today. In 2b, each success is an `AdminInitiateAuth` call, and the account-wide Cognito quota is shared by every firm. It belongs on the 2b list.

**m3. A cross-site form post reaches the doors and moves the limiters.** `session/routes.ts:39-42`, plus the app-wide urlencoded parser
* Repro on :4621: 26 × `curl -H 'Origin: https://evil.example' --data-urlencode email=… --data-urlencode password=…`.
  * Result: 25 × 401 `SIGN_IN_REFUSED`, then 429. The preflight `OPTIONS` call answers 404, so the request needs no CORS approval.
* A web page can use its visitors' browsers to post to the doors. That uses up each visitor's address limit (25), which can lock an office behind one NAT out of sign-in. It also feeds the accepted per-email backstop lockout from many free addresses.
* The page cannot read the answers, and no session or cookie is created.
* Fix direction: the two doors accept `application/json` only (a 415 otherwise).

**m4. A refused sign-in is written with the victim as the actor, and the action has no words in the activity log.** `sign-in.ts:179`, `audit/firm-read/action-names.ts:55`
* `actor: staff:<id>` says the staff member acted. In fact anyone who typed their email did.
  * On :4621, the seven refusal lines show `staff:66b7…` as the actor for my own wrong guesses.
* `platform.staff.sign_in_refused` is not registered with `AuditActionNames`, so the firm's log shows the bare code under Advanced.
* Suggestion: a `system:sign-in` actor with `detail.staffId`, and registered words such as "Sign-in refused".

**m5. The burst timing signal is weak, and only the first call shows it.** `sign-in.ts:131-132`, `:188`
* Sequential calls, 20 of each:
  * known email, wrong password: median 252.4 ms;
  * unknown email: 251.9 ms;
  * empty password: 252.2 ms.
* Parallel bursts from one address (5, 10 or 20 at once), repeated:
  * the medians differ by at most 2 ms;
  * the only outlier (288-385 ms) is the first known-email burst after start-up.
* Not usable on a warm server, so this is recorded as residual only. There is no index on `platform_staff.email` alone; the lookup scans the table, as the existing `platform_staff_email_taken` already does. The floor absorbs the scan at today's sizes.

## What held
* **Definer lookup** (`20261130104900…/migration.sql`):
  * Owner `xr_wall_reader`, SECURITY DEFINER, `search_path=pg_catalog, public, pg_temp`. ACL: `xr_wall_reader`, `xr_app` and `xr_staff_bypass` only. `xr_data` gets "permission denied".
  * `xr_app` has no CREATE on any schema, and it cannot SET ROLE to `xr_wall_reader`. So the function cannot be hijacked through `search_path`, and `xr_app` cannot alter it.
  * It returns a uuid or null and nothing else.
    * `NULL`, `''`, `'%'` and a 100,000-character string all give null.
    * Equality only: no pattern matching, so no wildcard oracle.
    * Two rows with one email give null.
  * The door then reads the person as their firm: `withFirm(firmId, …)` at `:174` and `:179`, and in `localSessionAfterCode`.
* **Schema:**
  * `migration-slots.py check origin/main..HEAD` gives PASS (after main's newest, 20261130045200).
  * Purely additive (one CREATE FUNCTION).
  * On a database built from origin/main's 186 migrations, it applies cleanly with the same ACL. Main's `GRANT CREATE ON SCHEMA public TO xr_wall_reader` (r196) is what lets the ownership change work.
  * `rollback.sql` drops the function, is safe to run twice (IF EXISTS), and re-applying the migration afterwards works.
* **Enumeration:** wrong password and unknown email give the same 401, the same words and the same floor. Invalid, upper-case, non-English, invisible-character and 400-character emails give 422 or 401 and say nothing about the person.
* **Brute force (all fixed earlier, re-checked):**
  * Per pair: 5, then the same 401, even with the right password.
  * Per address: 25, then 429. The key is the last `X-Forwarded-For` hop: spoofed first hops share one bucket, and two headers are joined so the last one counts.
  * 30 parallel tries for one email from one address: the provider was asked 5 times.
  * Codes: 30 wrong codes over 6 attempts from 30 addresses reached the provider 10 times. 40 parallel wrong codes over 4 attempts also reached it 10 times.
  * Limiter at its cap (round-2 M1): 2,000 new keys admitted, median 0.003 ms each. A blocked key that is tried again stays blocked. The worst-case heap for two full maps with 250-character keys is 86 MB, against a 2 GB task.
* **Replay and sealing:**
  * A used attempt gives `ATTEMPT_EXPIRED`. The same TOTP code on a new attempt gives `CODE_REFUSED`. At 15 minutes, `ATTEMPT_EXPIRED`.
  * Eight tampered forms (flipped ciphertext, v0, v2, v999999, `fake1`, six parts, empty, short iv) all give 401 `SIGN_IN_REFUSED`, never a 500.
  * Nothing else seals with this owner or purpose.
* **Input (PF-28):** missing, extra, wrong-type or oversized fields, and `__proto__`, give 422 naming the field. An array body gives 422. A `null` body or bad JSON gives 400 `BODY_NOT_JSON`, with no echo of the body. 300 KB gives 413.
* **Between the doors:** deactivated after the password step gives 401 `STAFF_NOT_ACTIVE`. Firm deleted gives 401 `FIRM_CLOSED`.
* **Real-time flow on :4621:** set-up, then a token. The second sign-in goes straight to the code step with no key shown. The old token gets 401 on `/me` (AG-1-55).
* **Gate:** with no stand-in, both doors answer 503 `SIGN_IN_NOT_SET_UP` for an empty or a full body.
* **The password** appears nowhere in `api.log` (364 lines, including the bad-JSON and wrong-type paths), in no audit line, and in no harness output.

Verdict: Approve

## Round 5 (diff-only: 5d46e92ae..f83a2cf45)
**Scope:** only the diff: the not-active refusal moved before the give-back (`sign-in.ts:195-197`), four new DW3 checks, one new DW4 check and header wording. I ran the code from a `git archive` of f83a2cf45. The suite there: 47 passed, 0 failed. No server was started. I read the new checks (I1a-d and the r4 m1 check) against the code and each tests what its name says; I did not mutate the code to confirm each goes red.
* **m1 is fixed.** A deactivated person, the right password, one address, 30 tries: 5 × `STAFF_NOT_ACTIVE` with 5 lines, then 20 × 401 `SIGN_IN_REFUSED` with no line, then 5 × 429. With 20 of those tries sent in parallel: 5 lines, then the same 401. The code door writes no line for not-active (`recordSignIn` returns "inactive"), and no attempt can be made for a deactivated person, so there is no second path for lines.
* **No new enumeration (held).** Once a limit applies, the answers are identical: 401 `SIGN_IN_REFUSED`, median 252.1 ms for a deactivated person with the right password, 251.6 ms for an unknown email, 251.8 ms for an active person with a wrong password. The 5 `STAFF_NOT_ACTIVE` answers before the limit take 6 ms, without the floor; they need the right password and the words already differ, so this is unchanged and not a finding.
* **Lockout of others at the same address (held, not new).** A deactivated person's 25 retries make the address answer 429; a colleague's right password there then gets 429. That is exactly what 25 wrong passwords from any typist do (30 typos: 25 × 401, then 429). It is the accepted NAT minor.
* **n1 (Minor, new and small): the backstop outlives a reactivation.** Send 25 not-active tries (5 addresses × 5), then reactivate the person. The right password from a new address answers 401 `SIGN_IN_REFUSED` until the 15-minute window passes; after it: 200 `set-up`. This is the accepted per-email backstop residual, now reachable by tries that answer `STAFF_NOT_ACTIVE`. On Cognito it needs the person's real password. No change needed for this PR; it could go in the reactivation help text.

Verdict: Approve

## Round after CI (diff-only, bd5d9f13..e447c84d)
**Scope:** only `git diff bd5d9f132 e447c84d2` (sign-in.ts `Person.locked` and FIRM_LOCKED, service.ts `localSessionAfterCode`, the migration's grant/revoke pair), run in the working tree at e447c84d2. Scratch harness: `scratchpad/breaker/attack6.mts`. I started no server and dropped every scratch database and cluster.
* **No token for a locked firm (held).** Right password while locked: 401 `FIRM_LOCKED`, counted like a refusal. From one address: 5 × `FIRM_LOCKED` with 5 "firm locked" lines, then `SIGN_IN_REFUSED` with no line. 20 parallel: 5 × `FIRM_LOCKED` and 15 × `SIGN_IN_REFUSED`. Locked between the steps: `FIRM_LOCKED`, no token. With the lock in flight (a second session holding the firm's staff rows `FOR UPDATE` and setting `SECURITY_LOCK`), the waiting code step answers `FIRM_LOCKED` with no token when the lock commits, and 200 when it rolls back. A token issued before a lock gets 401 `FIRM_LOCKED` on `/me` (main's guard). A deactivated person in a locked firm gets `STAFF_NOT_ACTIVE`.
* **No leak without the password (held).** Wrong passwords for a locked firm's staff: the usual 401 `SIGN_IN_REFUSED` and "wrong password" lines, no 500. Timing at the limit: 253-256 ms locked, 251-256 ms unknown. The 5 `FIRM_LOCKED` answers before the limit take 8-24 ms, without the floor, but they need the right password and their words differ anyway (the same as `STAFF_NOT_ACTIVE`, round 5).
* **Migration (held).** In the end state, `nspacl` on public has no `xr_wall_reader=C` and the function's owner and ACL are as before. On the shared local cluster, `has_schema_privilege` stays true only because `xr_wall_reader` is a member of the superuser `xr_studio` there, which this PR did not set up. The clean-cluster checks are authoritative and pass with `PGBIN` unset (runuser, /usr/lib/postgresql/18/bin) on ports 4621-4627:
  * f4: 9/9, including the grant-first, revoke-after rule;
  * f5, non-superuser RDS shape: 14/14;
  * f6: 26/26; f7: 17/17; f8: 15/15.

  The rollback still drops the function.
* Nit, not a finding: the code door's `FIRM_LOCKED` gives its tries back (`sign-in.ts:228`, before `localSessionAfterCode`). That needs a live attempt and a fresh TOTP step, so it stays bounded.

Verdict: Approve
