# Review: PF-19mc (R1.52, connecting a Gmail mailbox), round 1

**5 Important, 2 Nit, 0 Pre-existing**

Commit reviewed: `f8fd23a617d45907c757eb14cacea51d1e41d537` (branch `claude/gallant-goodall-0sfoed`). This is round 1, the full review. The PR is **risky** (OAuth sign-in, secrets, a public callback, cross-firm; REVIEW.md §5 and LR-133, the rule that each Important on a risky PR is fixed or resolved with a reason before Approve). In scope: the PR's own files only. #4985 (FO-3s2, the shared OAuth helper) was read only where this PR calls it.

## What I ran
- `timeout 600 node_modules/.bin/tsx --tsconfig api/tsconfig.json tests/check_pf19mc_connect.ts` from the studio folder: **56 passed, 0 failed, exit 0.**
- I read every file in scope, the helper `api/src/platform/oauth/oauth.ts`, PF-19m's migration (`prisma/migrations/20261125060000_platform-messages__pf19m_mailboxes/migration.sql`), the schema models and `firm-scope.ts`.
- Journey score: **not scored.** The PR has no screen: the callback lands on a Sample `/account` page and no UI calls these routes, so there is no journey a person can walk in a browser. The API journeys (connect, refused connect, check, disconnect, reconnect) were exercised through C2 to C7 of the run above. No journey-test report was written.

## What holds (checked, no finding)
- **Firm walls.** Every `msgMailbox`, `msgEmail` and `platformStaff` query goes through `firmScope`. The callback runs under `withFirm(grant.firm_id)`, and `firm_id` comes only from the sealed state. `platformRolePermission` is a catalogue with no `firm_id` (schema `platform.prisma:381-390`), so its unscoped count is correct.
- **The state.** It is sealed for (firm, person, `oauth-mailbox-firm|personal`). Changing the firm id in the clear part, or opening the state as the other role, is refused (C3 sealed-state lines). The nonce can be used once. A cancel uses the state up (`connections.ts:90-92`), and an empty code is refused before any network call (`oauth.ts:136`).
- **Checks at the callback.** The person's status, the firm's status and the firm-mailbox key are all read again (`connections.ts:111-116`), and C5 "key taken away" proves the key check.
- **Probe before store.** Nothing is written before the probe answers. Every refusal in `connectIn` revokes the tokens. The probe's address is the stored address. P2002 (two connects at once) is handled.
- **No token leak.** Responses and audit lines carry no token. The DB holds only `sb1.` sealed values (the DB check `msg_mailbox_credential_check` also enforces this). The list shows masked addresses only.
- **The 303 landing.** The base comes from the server's own `STUDIO_PUBLIC_URL`, the path is a constant, and the query holds only enum words (`routes.ts:22-25`). It sends `no-store` and `no-referrer`. There is **no open redirect and no data leak**.
- **Disconnect.** It runs in one transaction at READ COMMITTED and is conditional on the mailbox not already being DISCONNECTED. The purge is `filedId null AND wasFiled false`, and the PF-19m triggers back it up (filed email kept, no insert into a DISCONNECTED mailbox: C7).

## Findings

**1. Important: the state is not bound to the browser that started the consent (OAuth login CSRF, or "mailbox injection"). Bug class: missing user-agent binding.**
- Where: `connections.ts:77-83` (`start`), `connections.ts:86-98` (`callback`), `routes.ts:44-48`.
- The problem: the consent URL returned by `POST mailboxes/connect` works in *any* browser. Its state names the person who clicked, and the callback trusts it with no session (the comment at `connections.ts:8-9` says so). An Agent in firm A can start a PERSONAL consent and send the Google link to a colleague, for example the Owner who runs info@, or to anyone with a Gmail address. If that person approves Google's (genuine) consent page, their mailbox is stored as **the Agent's personal mailbox**, with read and send scopes. The Agent then reads that inbox and can send as it once sync lands.
- Why it matters: this is the "attach to the wrong person" case the row's AG-10-33 line ("callback authenticated/verified") guards against. RFC 6749 §10.12 and the OAuth security best current practice (RFC 9700 §4.7) require the state to be bound to the user agent. C3 proves only that the mailbox cannot reach another *firm*.
- Fix:
  - At `start`, set a short-lived cookie: HttpOnly, Secure, SameSite=Lax, Path=`CALLBACK_PATH`, holding a random value. Seal its SHA-256 inside the state (one optional field in `oauthState.issue`).
  - At the callback, refuse with `link-not-valid` (state used up, nothing stored) when the cookie is missing or its hash differs.
  - Add a pass case (same cookie) and a fail case (the URL replayed from another cookie jar).
  - `identity/session/refresh.ts` already sets an HttpOnly cookie the same way, so this is not a new pattern.

**2. Important: the "one notification" gate reads the wrong field and reads it before the transaction. Bug class: check-then-act race.**
- Where: `connections.ts:164` and `connections.ts:185`.
- The problem: `refreshRefused && m.status !== "FAILED"` uses `m`, which was read in `mine()` before a probe that can take up to 15 s. That gives two failures:
  - (a) Two checks at once on a CONNECTED mailbox both see CONNECTED, and **each** sends the notification to the person and every Owner.
  - (b) A mailbox already FAILED for another reason (`timeout`, `provider_error`) whose refresh is then refused sends **no** notification at all, although the refresh failure is exactly what the row says must notify.
- PF-19m's migration also asks writers that update the mailbox row to lock it first (`migration.sql:29-30`, n3).
- Fix: inside the transaction, make the transition itself the gate. For example, `updateMany({ where: firmScope(..., { id, status: { not: "DISCONNECTED" }, NOT: { lastErrorCode: "revoked" } }) ... })`, or `SELECT ... FOR UPDATE`, then re-read. Notify only when this update moved the row into `revoked`. Add a fail case: two checks in parallel, exactly one notification set. Add a second fail case: FAILED(timeout) followed by a refused refresh, which must notify once.

**3. Important: C8's "never in a log line" scan does not see the app's logger. Bug class: test proves nothing.**
- Where: `tests/check_pf19mc_connect.ts:215` (captures) and `:321` (scan).
- The problem: the check wraps `console.*` only. Nest's `ConsoleLogger`, which writes every exception and `Logger.*` line, writes to `process.stdout`/`process.stderr` directly. The run shows this: the Nest `LOG` lines appear in the output but go around the capture. No fail case shows that the log scan can find a token (the two "the scan works" lines prove the DB dump only).
- Why it matters: the Done-when "the token never appears in … a log line" is therefore unproven.
- Fix:
  - Also wrap `process.stdout.write` and `process.stderr.write` for the run.
  - Add a fail case: log one issued test token through `new Logger().error(...)` and assert the scan finds it. Then drop that line before the pass assertion, or use a separate token.

**4. Important: the READ COMMITTED purge has no failing case, which PF-19m left to this writer. Bug class: missing race test.**
- Where: `connections.ts:206-214`, against `migration.sql:27-29` ("Left to the parts that write, with their own failing cases: the disconnect's purge runs at READ COMMITTED (a REPEATABLE READ purge misses an email inserted while it waited; n2)").
- The problem: the code sets `isolationLevel: "ReadCommitted"`, which is correct. But nothing fails if it is changed to `RepeatableRead` or removed under a different database default. The purge would then leave an unfiled email in a DISCONNECTED mailbox for good. That is the AG-10-4 "purge-able" promise, a privacy rule.
- Fix: in the check, open a second psql session that runs `BEGIN; INSERT INTO msg_email (...unfiled, mailbox MB1...);` and holds the insert (for example, `pg_sleep` before `COMMIT`) while `disconnect` runs. Assert `purged` counts that email and no unfiled row remains. Confirm by mutation that the test fails with `RepeatableRead`.

**5. Important: Amendment A's "no second PKCE or state implementation (a grep test)" is a Done-when line of the row that lands second, and it is not in this PR. Bug class: Done-when line unproven.**
- Where: the spec's Amendment A, and PR body Question 1.
- The problem: this PR depends on #4985, so it is the row that lands second. The helper `api/src/platform/oauth/oauth.ts` is already on this branch, so the test can be written and run now. Deferring it means the PR merges with that Done-when line unproven.
- Fix: add the grep test to `check_pf19mc_connect.ts`. Pass: no `code_challenge`, `createHash("sha256")` on a verifier, `randomBytes` state or nonce store outside `api/src/platform/oauth/` in `messages/mailbox/` (and the calendar adapter). Fail: the same grep run over a scratch string holding a second implementation finds it.
- Resolved instead if: the tech lead answers Question 1 with "add it after #4985 merges" in the PR, with that reason line (LR-133).

**6. Nit: a storage error other than P2002 throws out of the public callback. Bug class: unhandled error on a public door.**
- Where: `connections.ts:138-142` and `routes.ts:46-48`.
- The problem: the browser gets a raw 500 JSON at `/api/public/mailbox/callback` instead of the 303 landing. Example: an address that PF-19m's `msg_address_ok` check refuses, or a transient DB error. The tokens are revoked, so no data is at risk.
- Fix: catch in the controller, and answer 303 with `reason=check-failed`.

**7. Nit: refusals at the exchange stage are neither audited nor fully revoked. Bug class: PR claim wider than code.**
- Where: `gmail.ts:194` and `connections.ts:93-97`.
- The problem: "no refresh token" returns without revoking the access token. Missing or forbidden scopes, and "no refresh token", reach the caller as an exchange error, so no `mailbox.connect_refused` audit line is written. The PR body says "Every refusal revokes at the provider and writes `mailbox.connect_refused`". The row's Done-when does not require refused connects to be audited, so this is not blocking.
- Fix: revoke `t.accessToken` on that path, and either audit exchange-stage refusals or narrow the PR body's sentence.

## Questions (left-out work, P-582: so the Lead can add rows)
1. **Microsoft 365 adapter.** It is deferred, PR Question 2 gives the evidence, and P-621 puts Gmail first. It needs its own row (PF-19mc-ms) with the honest-disconnect wording proposed in the PR.
2. **Purge of email files.** The purge deletes `msg_email` rows, but the bodies and attachments are FilesPort keys (`body_file_key`, `attachment_file_keys`). No sync writes them yet. The row that starts writing them (sync, PF-19mi or similar) must delete the files on purge, or the disconnect must. Please add that line to that row.
3. **Two refusal paths with no case.** The "person or firm not active" refusal at the callback (`connections.ts:112`) and the notification for a *firm* mailbox (Owners only, `connections.ts:195`) have no case in the check.
4. **The calendar callback.** #4985's calendar callback has the same unbound-state shape as finding 1. If the binding goes into the shared helper (as suggested), FO-3s2 inherits it. Otherwise it needs its own row.
5. **Per-process nonce store.** This is PR Question 4. It is acceptable for one process (P-562). A shared store is a row for when a second API process exists.

Verdict: Changes f8fd23a617d45907c757eb14cacea51d1e41d537

---

# Round 2 (diff only)

**0 Important, 3 Nit, 0 Pre-existing**

Commit reviewed: `2a1f4655764908f672899343ea4a83b75bc8cf27`. Round 1 reviewed `f8fd23a617d45907c757eb14cacea51d1e41d537`. I read only `git diff f8fd23a61..2a1f46557` (REVIEW.md §6.2): 7 files, of which 6 are code or tests and 1 is the PR body. This is a fix PR on a risky path (OAuth sign-in, a public callback), so LR-133 applies (each Important on a risky PR is fixed, or resolved with a reason, before Approve). Every round-1 Important is fixed at its **root cause**, not just its symptom.

While I reviewed, the branch moved on to `79a863b95c`. That commit changes no code: it adds the PR body's round-1 answers and commits the two round-1 reports. My verdict is for `2a1f46557`. Whether a records-only push keeps this approval is the tech lead's call (§6).

## What I ran
- The check, from the studio folder: `timeout 600 node_modules/.bin/tsx --tsconfig api/tsconfig.json tests/check_pf19mc_connect.ts` at 2a1f46557 gave **74 passed, 0 failed, exit 0**.
- Three mutations, each on a throwaway worktree in the scratchpad (since removed; no source edited):
  - **A:** the purge's `isolationLevel` set to `RepeatableRead`. Result: **73/1**. C7 fails with `purged: 1`.
  - **B:** the notification gate set back to round 1's `refreshRefused && m.status !== "FAILED"`. Result: **72/2**. Both fail: C10 "a timeout, then refused, tells once" and C10 "two checks at once tell once".
  - **C:** the `other-browser` refusal removed. Result: **72/2** when run alone. Both fail: C10 "the Agent's link in the Owner's browser" and "the state is then used up / no cookie".
  - When I ran A, B and C in parallel, C also failed C7 with `purged: 2`. See Nit R2-1.
- Journey score: **not scored**, as in round 1. There is still no screen: the callback lands on the Sample `/account` page and no UI calls these routes. No journey-test report was written.

## Round-1 findings: resolved or not

| # | Finding | Status | Evidence |
|---|---|---|---|
| I1 / M1 | Login CSRF: the state was not tied to the browser | **Resolved** (root cause) | See "I1 / M1 in detail" below the table. |
| I2 / M4 / m1 | The one-notification gate was read before the transaction | **Resolved** (root cause) | See "I2 / M4 / m1 in detail" below the table. |
| I3 | The log scan did not see the app's logger | **Resolved** | The check now wraps `process.stdout.write` and `process.stderr.write` (`check_pf19mc_connect.ts:257-261`). A canary token written through `new Logger(...).warn` is found (`:383-384`, C8 fail case). `logPort.error` writes the error's class and frames only, never its message (`observability/log.ts:18`), so the new callback catch cannot log a token. |
| I4 | The READ COMMITTED purge had no failing case | **Resolved** | C7 holds an unfiled insert open in a second psql session (`:363-366`). PF-19m's insert trigger locks the mailbox row (`migration.sql:209`), so the disconnect waits for it, and the purge must count 2. Mutation A (RepeatableRead) fails it with `purged: 1`. The test is timing-based: see Nit R2-1. |
| I5 | Amendment A's grep test was missing | **Resolved** | C10 walks `api/src`, skips `platform/oauth/` and comments, and finds no match (`:217-230`). A planted S256 copy outside `oauth/` is found, and a comment is not. The pattern is narrow on the state side: see Nit R2-3. |
| M2 | A TRIAL firm could never connect | **Resolved** | `SERVING = ["TRIAL","ACTIVE"]` (`connections.ts:43`, used at `:159`). C10: a TRIAL firm connects; a firm put on SECURITY_LOCK between the click and the callback is refused with nothing stored. |
| M3 | A Gmail disconnect was recorded as "not confirmed" | **Resolved** | See "M3 in detail" below the table. |
| m2 | Disconnecting the main mailbox left the firm with no main | **Resolved** | Main moves to the oldest live firm mailbox inside the disconnect transaction (`connections.ts:262-263`). C10: docs@ is main and the newer info@ is not. A concurrency edge remains: see Nit R2-2. |
| m3 | The scope check was a deny-list | **Resolved** | It is an allow-list now (`gmail.ts:30`, `:121`): the two asked-for scopes plus Google's sign-in scopes. C10: a grant that adds `drive.readonly` is refused, and no token from it is left live. |
| m4 / Nit 7 (revoke part) | Tokens were left live on two refusal paths | **Resolved** | The path with no refresh token revokes the access token (`gmail.ts:117-120`). An unreadable grant revokes the refresh token (`:132-135`). C10 checks the first: `PROVIDER_ERROR:0`, no live token left. |
| Nit 6 | A storage error threw out of the public callback | **Resolved** | The callback wraps `connectIn`. On an unexpected error it logs through `logPort`, revokes the grant and lands with `check-failed` (`connections.ts:139-145`). The revoke inside `connectIn`'s non-P2002 branch moved out to this catch, so there is still exactly one revoke. |
| Nit 7 (audit part) / m6 | No audit line for exchange-stage refusals | **Accepted with a reason** | A cancel, a bad link or a refused code has no trustworthy firm before the exchange succeeds, so there is no firm trail to write to. The file header was narrowed (`connections.ts:24-26`). But the PR body's `callback` bullet (line 13) still says "Every refusal revokes at the provider and writes `mailbox.connect_refused`", even at `79a863b95c`. Please narrow that one sentence (Nit 7 stands as written in round 1; not raised again). |
| m5 | No cap on the provider's answer size | **Accepted with a reason** | The reason: the body is read in #4985's shared helper, so the cap belongs there for both of its users. It was a Minor (not Important) in the break report. See Question 7. |

### I1 / M1 in detail (resolved)
- **The start** (`routes.ts:48`, `connections.ts:116-119`) does three things:
  - it sets the cookie `xr_mailbox_browser=<32 random bytes>; Path=/api/public/mailbox/callback; Max-Age=600; HttpOnly; SameSite=Lax`, plus `Secure` on https (`routes.ts:30-32`);
  - it keeps the SHA-256 of that key by state in this process;
  - it never puts the key in the answer body.
- **The callback** (`connections.ts:128-130`) takes the entry once, before the exchange, and compares with `timingSafeEqual`:
  - no entry for the state: `link-not-valid`;
  - a cookie that is missing or different: `other-browser`;
  - either way the entry is gone, so the state is dead.
- **The tests:** C10 has pass and fail cases. In the fail case the Agent's link is finished with the Owner's own cookie: the answer is `other-browser`, nothing is stored and nothing is asked of the provider (`issued` is unchanged). The same state then fails from the Agent's own browser, and no cookie at all also gives `other-browser`. In the pass case the same browser connects, and the callback clears the cookie.
- **Mutation C** fails these cases.
- The binding lives in the mailbox module, not in the shared helper as I suggested in round 1. That works for this PR. The calendar callback does not inherit it (round-1 Question 4 stays open).

### I2 / M4 / m1 in detail (resolved)
- **The gate is now a conditional `updateMany` inside the transaction** (`connections.ts:230-237`). It moves the row into `revoked` only if the row is not already FAILED with `revoked`. The `lastErrorCode: null` branch correctly covers SQL's `<>` dropping NULLs.
- **Under READ COMMITTED, the second of two concurrent checks waits for the row lock.** It then re-checks the WHERE clause against the committed row and matches 0 rows, so it falls through to the plain update and tells no one.
- **The tests:**
  - C10's "a timeout, then refused" case is deterministic (this was M4);
  - C10's "two checks at once" case is m1.
- **Mutation B** fails both.

### M3 in detail (resolved)
- Each token is revoked on its own with `.catch(() => false)`, so a timeout on one no longer skips the other. The method returns the refresh token's answer (`gmail.ts:211-218`).
- The port's doc now says "Never throws" (`ports/mailbox.ts:130-131`). The fake matches.
- The contract asserts that revoking a live grant answers `true` (`mailbox-port.contract.ts:87`). It runs against Gmail's stand-in (C1, `cg`), which kills the access token together with the refresh token. That is exactly M3's case.
- C10 also asserts that a second revoke answers `false` and does not throw.

## New findings (in the diff)

**R2-1. Nit: C7's held-insert race is timed, not synchronised. Bug class: flaky concurrency test.**
- Where: `tests/check_pf19mc_connect.ts:363-366`.
- The problem: the holder sleeps a fixed 1.5 s, and the check polls `pg_stat_activity` for up to about 2.5 s to see it. I ran three copies of the check in parallel (load average about 2.4). One copy, whose mutation had nothing to do with the purge, failed C7 with `purged: 2`: `raceHeld` was false because the poll did not see the sleep in time. Run alone, the same copy passed C7.
- It fails closed, so a real bug cannot hide behind it. But it will flake on a busy CI runner. The other risk: if the disconnect ever takes longer than 1.5 s before its UPDATE, the insert commits first and a RepeatableRead purge would pass vacuously.
- Fix: release the holder on a signal, not a timer. The holder takes `pg_advisory_lock(k)` after its insert and before `COMMIT`; the check holds `k` first. Then:
  1. Wait until `pg_stat_activity` shows the API's UPDATE in `wait_event_type = 'Lock'`.
  2. Release `k`.
  3. Await the disconnect.

**R2-2. Nit: promoting the next main can collide with a second disconnect running at the same time. Bug class: check-then-act race.**
- Where: `connections.ts:262-263`.
- The problem: the promotion's `updateMany` matches on `id` only. Two Owners disconnect the main mailbox (M1) and the next live one (M2) at the same moment:
  1. tx1 picks M2 as the next main (it is still live in tx1's snapshot).
  2. tx1's update of M2 waits for tx2, which is disconnecting M2.
  3. tx2 commits. tx1's update then re-checks only `id`, sets `is_main = true` on a DISCONNECTED row, hits `msg_mailbox_status_check` (and the "DISCONNECTED is final" trigger), and rolls back.
- The effect: the first disconnect answers 500 after its tokens are already revoked, and the row stays CONNECTED until the next check marks it FAILED (revoked). A retry succeeds, and no data is lost, so this is a Nit.
- Fix: add `status: { not: "DISCONNECTED" }` to the promotion's `where`. If it matches 0 rows, look for the next live mailbox again, or leave the firm with no main. Also read `isMain` under the row's lock rather than from `mine()`.

**R2-3. Nit: the Amendment A grep is strong on PKCE but thin on "state". Bug class: weak guard pattern.**
- Where: `tests/check_pf19mc_connect.ts:222`.
- The problem: a second state implementation is caught only if it names `implements UsedNonces` or a function containing `oauthState`. A hand-rolled state, such as `randomBytes(...)` stored by `state` or an HMAC over a `state`, passes.
- Fix: add, for example, `\bstate\b[^\n]*randomBytes|randomBytes[^\n]*\bstate\b|createHmac[^\n]*\bstate\b`, and add a planted case for it. The mailbox module's own `BrowserBinds` (`connections.ts:51-66`) does not use either form, so it would still pass.

## Questions (left-out work, P-582)
Round 1's Questions 1 to 5 still stand. Two more:

6. **The screen row that calls `POST mailboxes/connect`** must call it same-origin, or with `credentials: "include"`. Otherwise the browser does not keep the cookie and every callback answers `other-browser`. Also, there is one cookie name for both roles: a person who starts FIRM in one tab and PERSONAL in another gets `other-browser` on the first. The landing words should say "start again from this browser".
7. **m5 (no cap on the token answer's size)** needs its follow-up row on #4985's helper, as the PR body proposes.

Reviewer: Approve 2a1f4655764908f672899343ea4a83b75bc8cf27

## Round (diff-only, QA-182 fix)
0 Important, 0 Nit, 0 Pre-existing.

Scope: `git diff c837dfd6f2c3bfac92db48beb3bd7113d73c6fe1 bea6493feda26b68bbb12afd5313af539d312eab` (REVIEW.md, P-277 diff only). One file, one line: `api/src/platform/messages/mailbox/gmail.ts:127`. The missing-scope refusal now reads "Email access was not fully allowed: start again and allow every permission Google asks for." instead of "...tick every box."

- Accurate: the refusal fires when Google returns fewer scopes than `MAILBOX_SCOPES.GOOGLE`, which happens when the person unticks a permission on Google's consent page. "Allow every permission Google asks for" tells them what to do, in plain words, without the word box (QA-182 sweep, P-63: no shown message says box).
- Consistent: it matches FO-3s2's calendar adapter word for word, apart from Email/Calendar (`api/src/front-office/calendar/google.adapter.ts:90`).
- No test asserts the old text: a search of `prototype/studio` (excluding node_modules and dist) finds "tick every box" nowhere. "not fully allowed" appears only in the two adapters.
- Nothing else changed: the diff stat shows 1 file, 1 insertion and 1 deletion.
- Reran from `studio/`: `tests/check_qa182_no_box_words.ts` 8/8 passed; `tests/check_pf19mc_connect.ts` 80 passed, 0 failed.

The earlier rounds' Questions still stand. This round adds no new finding.

Reviewer: Approve bea6493feda26b68bbb12afd5313af539d312eab

## Round (diff-only, CI PF-28/QA-53/FO-3s2 fixes)
0 Important, 0 Nit, 0 Pre-existing.

Scope: `git diff bea6493feda26b68bbb12afd5313af539d312eab 07faf2c63d53c73ab99cd60b3daf47c5a7df38a2` (REVIEW.md, P-277: diff only). Code: `mailbox/connections.ts`, `mailbox/routes.ts`, `mailbox/gmail.ts`, `tests/check_forms_qa53.ts`, `tests/check_pf19mc_connect.ts`. The rest is records. It fixes three CI suites: PF-28 (every input checked by a schema at the edge), QA-53 (every open route is reviewed and listed) and FO-3s2's Amendment-A grep (no second PKCE or state implementation).

Checked:
- **Connect body (`connections.ts:42`, `:121`).** `ConnectBody = z.strictObject({ kind: MailboxKind })` goes through `parseInput` before the firm-mailbox key check and before `authUrl`. So an unknown field, a wrong kind or a missing body is 422 naming the field, and nothing reaches the provider. The new test also checks that no browser cookie is set. `body ?? {}` turns a missing body into "kind: This is required." The old 400 / `BAD_KIND` is gone: nothing in `api`, `web` or `tests` reads that code, and C5 now expects 422 naming `kind`. The 422 wording ("This is not one of the allowed choices.") is less specific than the old sentence, but only API callers reach it, because the UI sends only FIRM or PERSONAL.
- **Callback refuses before it reads the state (`routes.ts:66-68`).** `parseInput` throws before `this.m.callback(...)`. So `binds.take` does not run (the single-use browser binding is not used up), `port.exchange` is not called (the sealed state is not used up), no row is written, and no 303 or `Set-Cookie` is sent. The test proves all of it: the 422 names `redirect`, there is no Location, the row count is unchanged, and the **same** consent then connects (`rows + 1`). That shows the refusal used nothing up. The browser cookie stays until its 10 minutes run out, the same as FO-3s5's calendar callback ("nothing stored, the cookie kept", `front-office/calendar/routes.ts:109`).
- **Could a real Google return be refused?** The list is OAuth 2.0 §4.1.2/§4.1.2.1 (`code`, `state`, `error`, `error_description`, `error_uri`) plus Google's extras (`scope`, `authuser`, `prompt`, `hd`, `iss`, where `iss` is RFC 9207). That is the calendar list (`front-office/calendar/routes.ts:63`) without the Microsoft-only `session_state`, `client_info` and `error_subcode`. That fits, because the mailbox has only a Gmail adapter (Microsoft Graph is a follow-up row). The bound (4096 per value) matches the calendar's. A repeated key becomes an array, which is 422 "must be text". If Google ever added a new field, the person would see a 422 page instead of the landing. That is the trade-off PF-28 and FO-3s5 already accepted for this kind of callback, so it is not a finding on this PR. If Microsoft is added, its three fields must come back into the list (the follow-up row's job).
- **A thrown 422 under `@Res()` (not passthrough).** Nest's exception filter writes to the same response when a handler throws before it sends anything. Here the throw comes before `res.status(303)`, so no headers have been sent. Proven at run time: the new case gets 422 with `fields.redirect`. The PF-28 sweep's own probe of `GET /api/public/mailbox/callback` also answered 422 (API log of the isolated copy below).
- **QA-53.** `@OpenRead(...) @Get("mailbox/callback")` is now on one line. The suite's route regex (`check_forms_qa53.ts:47`) handles a quoted reason with parentheses (`"(AG-10-33)"`). The skip rule for a controller-level mark (`:43`, a line ending in `)`) no longer matches, because the line ends in `{`. That is the same form as `web-address/routes.ts:70` and the calendar callback. The REVIEWED entry's comment is accurate: the state is sealed and single-use, the HttpOnly cookie must match, and the answer is a 303 or a 422.
- **FO-3s2 grep (`gmail.ts:6`).** It is a comment-only change and still cites the same source. `code_challenge_methods_supported` now appears nowhere under `studio/api/src`.
- Code comments match the code (`routes.ts:29-30`, `connections.ts:41`).

Reran from `prototype/` (node v24.21.0, Postgres 127.0.0.1:54329 up):
- `tests/check_pf19mc_connect.ts`: **83 passed, 0 failed, exit 0**, twice. This includes the four new or changed cases (C5 422 naming kind, PF-28 connect, PF-28 callback refused, PF-28 then connects).
- `tests/check_pf28_inputs.ts` on an isolated copy at :4487 (the suite's own port, not :4400): 29/51. The failures come from this environment, not this PR. Platform sign-in answers 503 in this cloud copy, so every staff probe gets 401 and sign-in probes count as 500. No mailbox route appears in any failure list. In the API log, the sweep's callback probe answered 422, and connect, check and disconnect answered 401 (signed out, the same as every other staff door here). CI has to give the real verdict for this suite.
- `tests/check_forms_qa53.ts`: did not run here. It needs isolated copies and the Mac's `/opt/homebrew/.../psql`, and stopped with "fetch failed". I checked the parser lines by hand as described above. CI has to give the real verdict.

The earlier rounds' Questions still stand. This round adds no new finding.

Reviewer: Approve 07faf2c63d53c73ab99cd60b3daf47c5a7df38a2

## Round (merge-only, main for QA-887)

0 Important, 0 Nit, 0 Pre-existing. Diff-only (P-277); asked for by Lead 38 under P-933. Reviewed `e3bfafd7f72a69788a6f8408223793ed6e94451b` against the last approved head `6d45691d4a64dab848c7f950afbeaf8186faae61` (code approved at `07faf2c6`).

- **A true merge.** The parents are `6d45691d` and main `ad77fe82`. The merge base is `7e0b8df1`.
- **No hand edits in the merge.** `git diff 6d45691d e3bfafd7` is byte-identical to `git diff <base> ad77fe82`, which is exactly what main brought in: 65 files, +236/−51. `git diff ad77fe82 e3bfafd7` is byte-identical to `git diff <base> 6d45691d`, which is this PR's own 16 files. The PR's branch and main changed no file in common, so the merge had nothing to resolve.
- **This PR's files are unchanged.** `api/src/platform/messages/mailbox/*`, `ports/mailbox.ts`, `ports/contracts/mailbox-port.contract.ts` and `tests/check_pf19mc_connect.ts` show no diff from `6d45691d`.
- **What main brought into studio.** Only two files: `api/src/platform/system-identity/staff.ts` and `tests/check_pf117_deactivate_handover.ts`. That is the QA-887 fix from #5389. The rest of main's changes are records.
- I did not rerun any suite (the brief said not to). The lead's results on this head stand: pf19mc 83/0 twice, pf117 34/0, pf18n 34/0, pf18np 11/0, features_registry 27/0, fo3s2 83/0, qa182 8/8, qa53 53/0, pf28 51/51.

Verdict: Approve e3bfafd7f72a69788a6f8408223793ed6e94451b
