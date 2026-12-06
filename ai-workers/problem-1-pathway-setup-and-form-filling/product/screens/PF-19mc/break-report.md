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

## Round 2

Commit 2a1f4655764908f672899343ea4a83b75bc8cf27. While I worked, the shared working tree moved on: HEAD 40aeda9d plus an uncommitted change to `connections.ts:263`. So every result below comes from an exact copy of 2a1f465, taken with `git archive` into the scratchpad. The check passes there: 74 passed, 0 failed. I re-ran the round-1 probes. New probes: `p4.ts` (routes with a cookie jar per browser, scratch database `xr_studio_brk19mc_<pid>`, dropped afterwards) and `p5.ts` (adapter against a 127.0.0.1 stand-in). No outside calls, US$0.

### Round-1 findings
- **M1 (login CSRF): fixed.** The Agent's link finished in a browser with no cookie, or with that browser's own cookie from its own start: `other-browser`, no row, the provider not asked. Firm B's person finishing firm A's link: `other-browser`. (`p4` R1-M1)
- **M2 (TRIAL firm): fixed.** A TRIAL Owner connects FIRM: connected, main. PAYMENT_HOLD at the callback: `not-allowed`, the same as `SERVING_STATUSES` in web-address. (`p4` R1-M2, N-status)
- **M3 (Gmail revoke false): fixed.** A working grant: `true`, 2 calls. Refresh revoke hangs: `false` after 1.5 s, and the access token is still sent. Access revoke hangs: `true`. Neither throws. The contract now checks the `true`. (`p1`, `p5` hangRT/hangAT)
- **M4 (no notification after a timeout): fixed.** TIMEOUT, then refused: `revoked` and 1 notification. (`p4` R1-M4)
- **m1 (double notification): fixed.** Three checks at once from CONNECTED: 1 notification. Four checks at once on a mailbox already FAILED (revoked): 0 notifications. (`p4` R1-m1, N6b)
- **m2 (main after disconnect): fixed for the plain case.** The oldest live firm mailbox becomes main, and a personal mailbox never does. Two races remain (n2 and n3 below). (`p4` N7a)
- **m3 (scope deny-list): fixed.** Now an allow-list. Sign-in scopes (`openid email profile` and the userinfo scopes) are accepted. `gmail.metadata`, `drive`, `labels` and an upper-case `OPENID` are refused and revoked. (`p1`, `p5`)
- **m4 (tokens left live): fixed.** No refresh token: the access token is revoked. An unreadable grant: revoked. (`p1` nort, longat: stillLive [])
- **m5 (answer size, long waits): not fixed, still Minor.** A 200 MB token answer is still read whole (process at 918 MB, `oauth.ts:119`). The 15 s per-call limits are unchanged.
- **m6 (no audit line for cancel or refused code): kept as designed.** Still 0 lines. The file header now says these are not audited, because the firm named in that state cannot be trusted yet (`connections.ts:24-26`). The code and its header now agree. I accept this.

### New findings
**n1 Minor: anyone with a staff account can push every pending consent out of the browser map.**
- Did: a victim Owner started FIRM. Then the Owner of a TRIAL firm (any firm's staff will do) sent 10,000 `POST /mailboxes/connect` requests (24.6 s on 127.0.0.1; every one answered 201). Then the victim's own browser finished.
- Expected: connected. A limit per person or per firm, so one account cannot push out other firms' entries.
- Actual: `link-not-valid`. The cap evicts the oldest entry first, for the whole platform (`connections.ts:55`), and nothing limits starts per person.
- Only availability is hurt: nothing is stored or leaked.

**n2 Minor: two disconnects at once, of the main mailbox and the one that would take main, end in a 500. The main mailbox's tokens are revoked, but it stays CONNECTED and main.**
- Did: held b@'s disconnect transaction open (a slow audit write), then disconnected main m@.
- Actual: m@ answered 500. Its update set `is_main` on the now-DISCONNECTED b@, and the database refused it with check 23514. This happened after `revoke` at Google had already succeeded. m@ stays `CONNECTED:main` with a dead grant: its next check gives FAILED (revoked) plus a notification. A retry of the disconnect works.
- Where: `connections.ts:262-263`. `next` is read without a lock, and the update does not re-check `status`.
- The uncommitted change in the working tree adds that status check. The 500 would then become "no main", which is n3.

**n3 Minor: a connect still in flight while main is disconnected leaves a live firm mailbox and no main.**
- Did: held the connect transaction of new@ open, then disconnected main m@ (201).
- Actual: new@ is `CONNECTED:firm:false`, and the firm has no main. The connect counted the old main (`connections.ts:174`). The disconnect could not see new@, which was not yet committed.

**n4 Minor: one break that is never fixed can notify twice.**
- Did: checks gave revoked, then timeout, then revoked again.
- Actual: 2 notifications to the one Owner. The conditional update only looks at the row's current error code, so a timeout in between resets it (`connections.ts:230-231`). AG-16-16 says once per break.

**n5 Minor: two consents started from one browser cannot both finish.**
- One cookie name and path: a second start overwrites the first start's key (`routes.ts:48`), and every callback clears the cookie (`routes.ts:64`).
- Start FIRM, then PERSONAL, then finish both: both `other-browser`. Finish the second first: it connects, then the first is `other-browser`.
- The word "another browser" is wrong for the person, who used one browser.

### What held (round 2)
- **Cookie checks:**
  - no cookie, a wrong 43-character key, a key from another start, two cookies (even with the same right value), a padded value: all `other-browser`;
  - the right cookie with other cookies around it and odd spacing: connected;
  - the start answer body holds no key.
- **Each entry is used once:** after any `other-browser` or cancel, the state is `link-not-valid`, even from the true browser. So no replay with a code after a cancel. Cancel with the right cookie: `cancelled`.
- **The cookie itself:** HttpOnly, SameSite=Lax, path set to the callback only, Max-Age=600, Secure when the app URL is https. The comparison is `timingSafeEqual` over SHA-256 values of fixed length, and the map key is the state only.
- **The callback's catch-all:**
  - The audit write failed inside the connect transaction: `check-failed`, no row, both tokens revoked.
  - Nothing runs after the commit that could throw, so a stored row cannot be hidden.
  - `logPort.error` writes only the error's class, code and frames, never its message. No leak.
  - When the audit write of an address-in-use refusal fails, the page says `check-failed` instead of `address-in-use`. This is acceptable.
- **Main and FAILED mailboxes:** a FAILED firm mailbox can become main (`N7a`). The code means "live" as "not DISCONNECTED" everywhere, as in the one-live-address index. I note this and do not count it as a finding.

Verdict: Approve 2a1f4655764908f672899343ea4a83b75bc8cf27

## Round 3

Commit 8f34415adf5b60025f3acde9c956e65f938cd93c, diff from 2a1f465 (`*.ts` only). I ran an exact copy (`git archive` into the scratchpad); the check passes there: 76 passed, 0 failed. New probes: `p7.ts` (the real routes, a cookie jar per browser that keeps each cookie by name, scratch database `xr_studio_brk19mc_<pid>`, dropped afterwards) and `p6.mjs` (the grep's pattern on its own). No outside calls, US$0.

### Round-2 findings
- **n5 (two consents from one browser): fixed.** Start FIRM, then PERSONAL, and finish both in order: both connected, and the browser is left with no cookies. Five tabs, cancel the 2nd, then finish the 5th, 3rd and 4th: cancelled, then connected three times. Only the unused 1st tab's cookie is left. Each callback clears only its own cookie (`routes.ts:66`).
- **n1 (one account pushes everyone out): fixed as filed.** A TRIAL firm's Owner sent 10,000 starts (25.4 s, against 24.6 s in round 2, so the per-person scan costs nothing measurable). The victim Owner's pending FIRM consent then connects. One residual remains, and I do not count it as a new finding: 501 accounts in one firm, 20 starts each, still push the victim's consent out (`link-not-valid`), because the 10,000 total still drops the oldest entry platform-wide (`connections.ts:61`). A fresh start then connects. This needs about 500 staff accounts and hurts only availability.
- **n2 (two disconnects at once): the 500 is gone.** Main m@ and b@ both answer 201. But the firm then has no main while c@ is live (`CONNECTED:firm:false`), because `next` (b@) is still chosen without a lock and the guarded update now changes 0 rows (`connections.ts:268-269`). It is now the same "live firm mailbox, no main" result as n3. **Minor, still open.**
- **n3, n4:** outside this diff. n3 unchanged: a connect still in flight while main is disconnected leaves the firm with no main.

### New findings
**n6 Minor: the wider Amendment-A grep misses common hand-rolled states and PKCE.** (Amendment A: no second PKCE or OAuth-state code outside `api/src/platform/oauth/`.)
- Did: ran the C10 pattern (`tests/check_pf19mc_connect.ts:222`) on 10 small second implementations.
- Missed: `const state = randomUUID()`; `searchParams.set("state", crypto.randomUUID())`; a nonce from `randomBytes` on one line and `set("state", nonce)` on the next; an HMAC seal over two lines; `getRandomValues`; `createHash("sha256").update(v)` with the verifier named `v`; `makeOauthState = () => …` and `pkce = () => …` (arrow functions, not `function`); a used-nonce `Set` class that does not say `implements UsedNonces`.
- Caught: only the planted shapes, plus a false positive (`useState(randomBytes(4))` next to `state`).
- The pattern works line by line on words, so it guards against copying the exact helper, not against a second implementation. The suite stays green either way.

### What held (round 3)
- **Login CSRF (M1) still closed:**
  - the Agent's link in a browser with no cookie, or in one holding two cookies from that browser's own starts: `other-browser`, no row;
  - the two cookies' values swapped between their names: both `other-browser`;
  - the right value under the old name `xr_mailbox_browser`, under the name plus one character, or under the name in another letter case: `other-browser`;
  - the same name twice: `other-browser`, and the state is used up.
- **Hostile states:**
  - no state, or two `state` parameters: no Set-Cookie, `link-not-valid`;
  - a state with `;`, `Domain=` and CR/LF: the cookie name is a hash, so the Set-Cookie line stays clean (`xr_mailbox_browser_gXFmuBr9V05e=; Path=/api/public/mailbox/callback; Max-Age=0; HttpOnly; SameSite=Lax`);
  - a 6,000-character state: 303, `link-not-valid`.
- **Per-person cap:** the Agent's 25 starts drop only the Agent's oldest (C10 in the suite). Another person's pending consent survives.
- **C7 race test:**
  - the holder now waits for a lock waiter, not a timer;
  - mutated the disconnect to REPEATABLE READ: C7 fails (`purged: 1`), 75 passed, 1 failed, in 12 s, so the 15 s cap is never reached;
  - the source was restored, and the diff against the commit is empty.

Verdict: Approve 8f34415adf5b60025f3acde9c956e65f938cd93c
