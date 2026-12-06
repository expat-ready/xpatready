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
