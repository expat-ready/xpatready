# PF-19mc (R1.52, connecting a Gmail mailbox): break report, round 1

Commit f8fd23a617d45907c757eb14cacea51d1e41d537, branch claude/gallant-goodall-0sfoed. A runtime PR with no screen, so the screen checks (keyboard, 1024 px, 200 % zoom, uploads) do not apply. In scope: the BACKLOG row's "Done when" plus Amendment A (the shared OAuth helper). Microsoft 365 is deferred (P-621), so it is not a finding.

How I tested: `tests/check_pf19mc_connect.ts` passes as shipped (56 passed, 0 failed). I wrote three probe scripts in the scratchpad: `p1.ts` runs GmailMailbox and `oauth.ts` against a hostile 127.0.0.1 stand-in; `p2.ts` and `p3.ts` run the real routes, PF-4's guard and the fake provider over their own scratch databases `xr_studio_brk19mc_<pid>` (dropped afterwards). No Google call, live AI off, US$0.

## Findings

**M1 Major: the callback is not tied to the browser that started the flow (OAuth login CSRF, RFC 6749 §10.12).**
- Did: a Case officer (an Agent) started PERSONAL and gave the consent link to someone else, who consented as `info@firm-a.example`. The callback ran with no session.
- Expected: refused, because the finishing browser is not the one that started.
- Actual: `mailbox=connected&kind=personal`. The row is CONNECTED with owner = the Agent, so the Agent now syncs the firm's info@ mail. When the Owner then connects info@ as FIRM, the answer is `address-in-use`. In the same way, firm B's Owner consenting on firm A's Admin link made B's address firm A's **main** mailbox.
- The sealed state binds firm, person and role, but not the user agent. Nothing (a cookie, or a nonce kept server-side per session) checks that the browser at the callback is the starter's.
- Where: `connections.ts:238-250`, `routes.ts:415-417`. Probe `p2.ts` steps 1, 1b, 4.

**M2 Major: a TRIAL firm can never connect any mailbox.**
- Did: the Owner of a firm with status TRIAL started FIRM (201) and consented.
- Expected: connected. TRIAL is a serving status elsewhere (`web-address/service.ts:34`, `branding/images.ts:85`), and signup or webhooks put every new firm in it (`billing/webhook.ts:49`).
- Actual: `reason=not-allowed`. Google's consent is used and then revoked. PERSONAL is blocked too.
- Where: `connections.ts:264` (`staff.firm.status !== "ACTIVE"`). Probe `p2.ts` step 3c.

**M3 Major: on Gmail, a successful disconnect is recorded as "not confirmed by the provider".**
- Did: `GmailMailbox.revoke` on a working grant, with a stand-in that behaves like Google: revoking the refresh token also ends its access token. The PR's own stand-in does the same (`check_pf19mc_connect.ts:83`).
- Expected: `true`.
- Actual: `false`. The refresh token is revoked first, so the access-token revoke then answers 400, and `confirmed && …` turns false. Every Gmail disconnect would show `revokedAtProvider: false` in the API answer and in the audit line (AG-10-35).
- The test that asserts `true` (C7) runs only on `fakeMailbox`. The contract (`mailbox-port.contract.ts:85-89`) never checks the boolean.
- Related: if the first revoke times out, `refusal(...)` throws and the access token is never revoked (`gmail.ts:206`).
- Where: `gmail.ts:205-207`. Probe `p1.ts` "revoke on a working grant".

**M4 Major: a refresh failure can end with no notification at all.**
- Did: one check failed with TIMEOUT (FAILED, no notification by design). The next check had its refresh refused (`revoked`).
- Expected: one PF-18n notification (a notification to the mailbox's person and the firm's Owners), as the Done-when line "a refresh failure → FAILED and one notification" requires.
- Actual: 0 notifications. `tell` runs only when the status before the check was not FAILED. The same happens after an earlier `wrong_mailbox` or `credential_unreadable`.
- Where: `connections.ts:337`. Probe `p2.ts` step 7.

**m1 Minor: two checks at the same moment notify twice.**
- Did: two checks ran at once on a CONNECTED mailbox whose refresh is refused.
- Expected: one notification per person.
- Actual: 2 notifications for the one Owner. `m.status` is read before the probe, with no lock and no conditional update.
- Where: `connections.ts:316, 337`. Probe `p2.ts` step 7b.

**m2 Minor: disconnecting the main firm mailbox leaves the firm with no main, and later the newest mailbox takes it.**
- Did: connected main@ (main) and second@, disconnected main@, then connected third@.
- Expected: AG-10-62 rule 2, "the first live firm mailbox is the main one", so second@ becomes main.
- Actual: no main while second@ is live, then third@ became main ahead of the older second@.
- Where: `connections.ts:279-280, 359`. Probe `p3.ts` step 6.

**m3 Minor: the scope check is a deny-list.**
- A grant that also carries `https://www.googleapis.com/auth/drive` or `gmail.labels` is accepted and stored, with `granted_scopes` listing them.
- An allow-list (exactly readonly and send) would keep the grant "scope-limited" (AG-10-4). The shared Google client (P-526) makes extra granted scopes plausible.
- Where: `gmail.ts:114`, `ports/mailbox.ts:321`. Probe `p1.ts` "drive" and "labels".

**m4 Minor: tokens the adapter received are left live on two refusal paths.**
- No refresh token: the access token is not revoked (`gmail.ts:113`).
- An unreadable grant (an access token over 4,000 characters fails `MailboxGrant`): both tokens stay live (`gmail.ts:125`).
- The forbidden-scope and missing-scope paths do revoke.
- Probe `p1.ts` "nort" and "longat".

**m5 Minor: no limit on the provider's answer size, and long waits on the public callback.**
- A 200 MB token answer is read whole before it is refused (process memory grew to 749 MB): `oauth.ts:119`, `gmail.ts:141`.
- The adapter's limit is 15 s per call (`gmail.ts:97`). One callback can chain exchange, probe (401, refresh, retry) and a two-token revoke: about 90 s before the 303.
- Probe `p1.ts` "huge" and "slow". Each slow call does end as TIMEOUT at its limit, which held.

**m6 Minor: some refused connects leave no audit line.**
- Cancel (`error=`), a refused code, and a provider error at exchange write nothing. The firm is known from the opened state.
- The file header says every refused connect is audited (AG-10-35).
- Where: `connections.ts:241-249`. Probe `p2.ts` step 9: 0 lines.

## What held
- **State attacks:** each of these got STATE_INVALID, and the untouched state still works once:
  - a forged state, and a changed one;
  - a replayed state, including after a cancel, and after an attempt with `code` sent twice (array);
  - an expired one (10 min + 1 ms);
  - one with the staff or firm id swapped in the clear part;
  - a FO-3s2 calendar-purpose state used here (the purpose is in the AES-GCM AAD, `aes-gcm.ts:15`).
- **PKCE:** flow 1's code with flow 2's state: CODE_REFUSED. The consent URL carries S256, offline access and the two least scopes only.
- **Callback parameters:**
  - `state` sent twice, `state[a]=`, no parameters, a 5,000-character state: all `link-not-valid`;
  - a 3,000-character code: `code-refused`;
  - a 20 kB query: 431;
  - `next=` and `redirect_uri=` are ignored: the Location is always the fixed app URL plus three fixed words, with no token, code or address.
- **Who may connect:**
  - the firm locked, or the staff deactivated, between the click and the callback: `not-allowed`, nothing stored;
  - an Agent asking for FIRM: 403; the role removed between the click and the callback: refused (suite C5).
- **Cross-firm:** firm B on firm A's id (also in upper case): 404. A non-uuid id: 404. No token: 401.
- **DISCONNECTED mailboxes:** check and a second disconnect: 409. The old id after a reconnect: 409.
- **Races:** two callbacks at once for one address leave one row; the other gets `address-in-use`. Two first firm mailboxes at once, with the first transaction held open, leave exactly one main.
- **Hostile token answers:** a `gmail.modify` grant and a missing `gmail.send` are refused and revoked. Non-JSON, a 500, and an error body containing a token give the generic PROVIDER_ERROR wording with no provider text.
- **Disconnect:** with the provider already revoked: 201, DISCONNECTED, credential gone. Unfiled mail purged and filed mail kept (suite C7).
- **Token leakage:** none in the database dump, responses, logs or audit (suite C8). Probe audit details hold ids and reason words only.

Verdict: Changes f8fd23a617d45907c757eb14cacea51d1e41d537
