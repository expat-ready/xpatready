Title: runtime: R1.52 — PF-19mc connect a Gmail mailbox: OAuth with PKCE, Connected only after a probe, disconnect revokes and purges (on #4985's helper)

**Depends-On: #4985** (FO-3s2, the one OAuth helper in `api/src/platform/oauth/`, Amendment A). This branch merges #4985's head `5fb80483e` (merged, not rebased); its files show in this diff until #4985 merges. This PR adds **no second PKCE or state code**: it calls `pkcePair`, `oauthState`, `consentUrl`, `exchangeCode`, `refreshTokens` and `revokeToken` from that helper. The check's C10 greps `api/src` for a second one (Amendment A), with a planted fail case.

**What and why.** R1.52, connecting the firm's and each person's own mailbox (row PF-19mc; AG-10-33, -35, -68 rule 7). It is built from the BACKLOG row as Lead 32's brief of 6 Dec asks: MailboxPort with a fake; a Gmail adapter by plain `fetch`; OAuth with PKCE S256 and a sealed, single-use state; tokens only through SecretBoxPort; Connected only after a real probe; disconnect revokes at the provider and purges mail. WhatsApp and IMAP are R1.52-later (P-916). **The Microsoft Graph adapter is not in this PR**; see Question 2 for the evidence and my recommendation.

**As built (my own files, 1,228 lines including the 499-line check):**
- `ports/mailbox.ts`: MailboxPort, zod only (authUrl, exchange, refresh, probe, listChanges, fetchMessage, send, revoke). The provider enum is `GOOGLE` (the `msg_mailbox` column already holds MICROSOFT and IMAP). The least scopes are `gmail.readonly` and `gmail.send`; `FORBIDDEN_SCOPE` refuses any scope that deletes or changes mail. `fakeMailbox()` in the same file, with test controls (consent, failNextProbe, failNextRefresh, deliver, expire, revoked, sent).
- `ports/contracts/mailbox-port.contract.ts`: 11 cases, run by the fake and by GmailMailbox against a node:http Gmail stand-in (PKCE S256 is checked at its `/token`).
- `api/src/platform/messages/mailbox/gmail.ts`: GmailMailbox on #4985's helper. A forbidden or missing granted scope revokes the grant and refuses it. A 401 is refreshed once and the caller told through `onTokens`. The probe reads the profile; listChanges reads history; fetch and send use the Gmail API; revoke revokes the refresh token and then the access token.
- `api/src/platform/messages/mailbox/connections.ts`: MailboxConnections.
  - `start`: a FIRM mailbox needs `agent/integration-mail-receive:manage` (else 403); a PERSONAL one is open to every staff member (AG-10-68 rule 7). With no Google client on the server: 409 NOT_SET_UP in plain words.
  - `callback`: exchange, then run as the state's firm only (`withFirm`). The person, the firm and the key are checked again; then the probe; only then one transaction stores the row. That transaction makes sure the firm's messages records exist, stores the row (the first firm mailbox is main), seals the credential for `{firm, mailbox id, "mailbox"}` and writes the audit line `mailbox.connected`. Every refusal after the provider has given a grant revokes it and writes `mailbox.connect_refused`; a cancel, a bad link or a refused code comes before any firm can be trusted, so it lands on the page with its reason only. An address already live in the firm → address-in-use.
  - `verify` (check again): Connected or FAILED, with a fixed reason word. A refused refresh (REVOKED) sends one `mailbox-failed` notification to the mailbox's person and each Owner, and none again while it stays FAILED.
  - `disconnect`: revoke at the provider (best effort, result recorded), then in one transaction: DISCONNECTED (final), credential null, not main, unfiled never-filed email deleted (the PF-19m table rule allows exactly that), and `mailbox.disconnected`. Filed email is kept, and no new email can enter a DISCONNECTED mailbox (23514 at the database).
- `routes.ts`: `GET /api/platform/mailboxes` (masked addresses, health), `POST mailboxes/connect`, `POST mailboxes/:id/check`, `POST mailboxes/:id/disconnect`. Another firm's mailbox, another person's personal one, or a firm one without the key all answer the same 404. `GET /api/public/mailbox/callback` is `@OpenRead`, because the sealed state is the authority. It answers 303 to the landing page with the outcome, the role and a fixed reason word only (no code, token or address), `Cache-Control: no-store` and `Referrer-Policy: no-referrer`.
- `features/platform-mailbox.ts`: binds GmailMailbox only when the server has Google's client (R1.43 part 0) and a sealing key; otherwise connections are off.
- `ports/notifications.ts` and the web label: the new kind `mailbox-failed` ("A connected mailbox stopped working: check it in Connections"; Sample wording).
- `MODULE.rows/PF-19mc.md`.
- **No migration**: PF-19m's tables already hold all of it. Replay protection is #4985's single-use nonce plus Google's single-use code (Question 4).

**Done when** (the brief and the row; each line names its test, `tests/check_pf19mc_connect.ts`, on the fake, with a pass and a fail each):
- connect → probe → Connected: C2 (the Owner connects; one row CONNECTED, main, a sealed `sb1.` credential; listed masked).
- a failed probe stays Not connected: C4 (no row stored; the tokens revoked at the fake).
- a forged or replayed `state` → refused, nothing stored: C3 (replay, made-up, changed) and C1 (the Gmail sealed state with firm B's id swapped into its clear part → STATE_INVALID).
- a callback for firm A's person cannot attach to firm B: C3 (firm B lists none; B checking or disconnecting A's id → 404).
- the token never appears in a response, a log line or the database outside SecretBoxPort: C8 (every table dumped as text, every response, every console line and every audit entry scanned for the access and refresh tokens).
- an Agent cannot connect a firm mailbox, can connect their own: C5 (403 vs connected personal; plus the key taken away between click and callback → refused and revoked; an Admin cannot check another person's personal mailbox → 404).
- disconnect → token revoked at the fake, sync stopped, unfiled mail purged and filed mail kept: C7.
- a refresh failure → `FAILED` and one notification: C6.
- every connect, refused connect, check and disconnect is audited: C9.
- twice on fresh copies (each run builds its own scratch database with every migration); pr-suites and ci green on GitHub; gate line staged; pushed.

**Checks and results** (6 Dec, a cloud copy, live AI off, fake providers, US$0):
- `tsx tests/check_pf19mc_connect.ts` at round 1's head: run 1 exit 0, 56 passed, 0 failed; run 2 on a fresh copy, exit 0, 56 passed, 0 failed. After round 1's fixes (2a1f46557): exit 0, 74 passed, 0 failed. After round 2's: exit 0, 76 passed, 0 failed, twice on fresh copies. After the fresh review's (9661f18cd): exit 0, 80 passed, 0 failed.
- `node tools/check-port-contracts.mjs`: exit 0, MailboxPort ×2, 0 problems.
- `node ../../product/tools/graph.mjs --check`: G1 0 · G2 0 · G4 0 · G5 0 (G3 and G6 at main's counts).
- `node tools/count-any.mjs --against origin/main`: 413 → 413.
- eslint on my files: exit 0. `tsc -p api/tsconfig.check.json`: no error in my files.
- `run-suites.sh --changed origin/main..HEAD`: it selects almost every suite (#4985's `redact.ts` and the shared `ports/notifications.ts` reach them all), and stopped at my 1,500 s limit (exit 124) before printing results. As the skill says for a selection this wide, I ran the suites of the files I touched; the PR's own check runs the rest when it is ready. At 2a1f46557: `check_pf18n_notifications` exit 0, 34/0; `check_pf18np_port` exit 0, 11/0; `check_pf18n2_lead_notices` exit 0, 32/0; `check_features_registry` exit 0, 27/0; `check_pf12_walls` exit 0, 110/0; `check_pf4_identity` on its isolated copy (pf4 :4541, started and stopped in the same command) exit 0, 120/120.
- `module-cards.py pr`: fails only on the lines below (Card unchanged) and on `api/src/MODULE.cases.md`, which has 41 lines on main already (`c894b27c4`), not this PR.

Card unchanged: api-features: `features/platform-mailbox.ts` is one more feature file under the card's existing rule; no entry point, invariant, table or test of the card changes. web-shell: one label line for a new notification kind; nothing on the card changes. PF-19mc's entry points and test are in `api/src/platform/MODULE.rows/PF-19mc.md`.

**Before and after:** nothing visible. There is no screen in this row's touch list; the callback lands on `/account` (Sample) until Settings → Connections and My account → Email exist (Question 3).

**On the demo:** nothing. :4400 has no Google client set, so every connect answers "not set up", and nothing reaches Google.

**Cost:** US$0. No call to Google, live AI off.

Mutation (run 6 Dec on a separate worktree, file restored after each): (1) the leaky adapter in the check (it answers a replayed state and asks for full mail access) fails exactly the replay and least-scopes contract cases (C1 fail). (2) Removing the key re-check at the callback (`if (!held)` in `connectIn`): 55 passed, 1 failed, C5's "Admin role taken away between the click and the callback". (3) Making the purge delete filed mail too (`deleteMany` on the mailbox id only): 51 passed, 5 failed. PF-19m's table rule refuses the delete, so disconnect answers 500, and C7's four lines and C9 fail. Round 1's fixes, each mutated on a separate worktree at 2a1f46557: (4) no browser binding check → 72/2 (C10's two login-CSRF lines); (5) the old notification gate (`m.status !== "FAILED"` read before the probe) → 72/2 (C10's timeout-then-revoked and two-checks-at-once lines); (6) the purge at REPEATABLE READ → 73/1 (C7: the email inserted while the disconnect waited is left behind); (7) Gmail's revoke needing both answers → 70/4 (the contract's revoke case on Gmail's stand-in, and C10).

Explainer: none (no screen; the plain words a person sees are the notification label and the landing reason words, all Sample).

Duplicate check: searched `BACKLOG*.md` and `history/BACKLOG-done-*.md` (PF-19mc, mailbox, Gmail, OAuth), open PRs (found #4985, FO-3s2's OAuth helper, which this row must reuse by Amendment A; reused, not duplicated), `main`'s code (no `MailboxPort`, no mailbox connect routes; PF-19m's tables only) and `qa/BUGS.md` (0 hits); none besides #4985.

Docs read: Google OAuth endpoints, https://accounts.google.com/.well-known/openid-configuration (5 Dec). Gmail API v1 (users.getProfile, users.history.list, users.messages.get, users.messages.send, scopes), Gmail's Discovery document https://www.googleapis.com/discovery/v1/apis/gmail/v1/rest, revision 20261201 (5 Dec). Microsoft identity platform, https://login.microsoftonline.com/common/v2.0/.well-known/openid-configuration (5 Dec, no `revocation_endpoint`). Microsoft Graph v1.0 OpenAPI, github.com/microsoftgraph/msgraph-metadata (5 Dec; `sendMail` answers 202 with no message id; `revokeSignInSessions` ends every session of the person). developers.google.com and learn.microsoft.com are not reachable from a cloud lane; these are the official machine-readable documents. No new package: plain `fetch` (STANDARDS §1 gate not needed).

Stop rule: stop after 3 tries on any one step, then a "Question for the tech lead" comment.

**Review round 1** (reviewer and breaker on f8fd23a61, both Changes; reports in `screens/PF-19mc/review.md` and `break-report.md`). Answered in 2a1f46557:
- Reviewer I1 / breaker M1, login CSRF (RFC 6749 §10.12): fixed. The start sets an HttpOnly, SameSite=Lax cookie, sent only to the callback's path, holding a random key; this process keeps its hash by the state (10 minutes, taken once). A callback with no cookie or another browser's cookie answers `other-browser` before anything reaches the provider, and the state is used up. C10: pass and fail cases.
- Reviewer I2 / breaker M4 and m1, one notification: fixed. Only the update inside the transaction that moves the row into `revoked` tells; the row is decided under its lock. C10: a timeout and then a refusal tells once; two checks at once tell once.
- Reviewer I3, log scan: fixed. The check keeps everything written to stdout and stderr; a token written through Nest's Logger is found (fail case).
- Reviewer I4, the READ COMMITTED purge: fixed. C7 holds an unfiled email insert open in another session while the disconnect waits; the purge takes it (purged 2).
- Reviewer I5, Amendment A's grep test: added now (C10), since #4985's helper is on this branch.
- Breaker M2, trial firms: fixed. TRIAL and ACTIVE are serving, as `web-address/service.ts`; a locked firm is refused. C10.
- Breaker M3, Gmail's revoke result: fixed. Both tokens are sent, each on its own; confirmed means the refresh token's revoke succeeded. The contract now asserts that revoking a live grant answers true, on the fake and on Gmail's stand-in.
- Breaker m2: fixed. Disconnecting the main firm mailbox moves main to the oldest live firm mailbox (C10). m3: fixed, the granted scopes are an allow-list (Drive is refused and revoked, C10). m4 / reviewer nit 7: fixed, no refresh token or an unreadable answer revokes what was given (C10). Reviewer nit 6: fixed, the callback catches an unexpected error, logs it through `logPort`, revokes and lands on `check-failed`.
- Breaker m5 (answer size), not changed: the token calls' body reading is #4985's shared helper, so a cap belongs there, for both of its users. Proposed as a follow-up on #4985's helper.
- Breaker m6 / reviewer nit 7 (no audit line for a cancel, a bad link or a refused code), not changed: before the exchange succeeds, nothing names a firm that can be trusted, so there is no firm's trail to write to. The header and this body now say so.

**Review round 2** (on 2a1f46557: reviewer Approve, 0 Important, 3 Nits; breaker Approve, 5 Minors). Answered after it:
- Reviewer R2-1, the C7 race on a timer: fixed in b63c623cd. The holder commits once it sees the disconnect waiting on its lock.
- Reviewer R2-2 / breaker n2, the next-main update: the update skips a mailbox disconnected at the same moment (b63c623cd), so the 500 is gone. The rare race of two firm mailboxes disconnected at once can leave the firm with no main until the next firm connect, which takes main (n2, n3). Not changed: moving the main address by hand is part of the Connections screen's row.
- Reviewer R2-3, a thin grep: fixed in b63c623cd. It also catches a hand-rolled HMAC or random state, with planted cases.
- Breaker n1, one account pushing out every pending consent: fixed. At most 20 pending consents per person; their own oldest goes first (C10 pass and fail).
- Breaker n5, two consents from one browser: fixed. Each consent has its own cookie, named by its state; the callback clears only its own (C10).
- Breaker n4 (revoked, then timeout, then revoked tells twice), not changed: each move into "revoked" follows a different failure in between, so a second notice is a fair one. One notice per unbroken refusal holds (C6, C10).
- Breaker m5 and m6: as round 1 (the size cap in #4985's helper; nothing to audit before a firm can be trusted).
- The reviewer's round-2 note for the screens' row: the future screen calls `POST mailboxes/connect` same-origin, so the browser keeps the cookie.

**Break round 3** (diff only, on 8f34415ad): Approve. n1 and n5 fixed; n2's 500 is gone, and what is left is the same rare no-main case as n3 (above). New, Minor, not changed: n6, the Amendment-A grep is a tripwire for plain copies (PKCE names, an S256 challenge, a used-nonce store, an HMAC or random state on one line); a determined rewrite across lines or with other names gets past it. Recommendation: a lint rule for the oauth helper's imports, in a follow-up row, if the tech lead wants a hard guarantee.

**Fresh reviewer** (REVIEW.md §6, the whole head 8f34415ad: Changes, 2 Important, 2 Nits; `screens/PF-19mc/review-fresh.md`). Answered in 9661f18cd:
- I1, a refusal revoked the whole Google grant: fixed. Google's revoke ends the app's grant for that account, so a refused second click on a connected address used to kill the connected mailbox. A refusal now revokes only when its account is named (the probe's address, or a second probe) and no live mailbox of the firm holds it. The fake now revokes grant-wide, as Google does. C5: after the refused second connect, the connected officer@ mailbox still checks Connected. Mutation (always revoke): 76/4.
- I2, `listChanges` could move the cursor past ids it never returned (Gmail's 100 counts records, and one record can add several messages): fixed. Whole records are taken while their ids fit in 100, and the cursor is the last record taken. Contract: 120 new messages over several calls, each once (fake and Gmail); C10: 120 in records of three. The stand-in now pages like Gmail. Mutation (the old code): 79/1, 100 seen.
- Nits: the callback's lines are split, and the misplaced doc comment is moved.
- Its questions are below (6 to 8).
- Fresh reviewer's round 2 (diff only, 9661f18cd): **Approve**, 0 Important, 1 Nit. The Nit: a single history record with more than 100 new messages answers PROVIDER_ERROR and the cursor stays, so the sync would stop on it. That is rare, and nothing calls `listChanges` yet. Left to the sync row, with the reviewer's two fixes: step past it (the unique index stops repeats), or allow one oversized record.

**After #4985 merged (6 Dec):** main merged in at bf1a1f608 (a conflict, P-270: only the two shared notification lists; both kinds kept, as Lead 37 ruled). 3e0934b13 narrows the Amendment-A grep, which had taken FO-3s5's calendar browser mark (an HMAC of a state) for a second state. On the merged code: `check_pf19mc_connect` exit 0, 80/0, twice; `check_pf18n_notifications` 34/0; `check_pf18np_port` 11/0; `check_pf18n2_lead_notices` 32/0; `check_features_registry` 27/0. The diff against main is now only this PR's 10 files. Merge read (diff-only): Approve, 1 Nit (the grep misses a state set as an object property or a query value; the PKCE half still catches a second implementation), left for a follow-up.

**Fix after `fast` on c837dfd (6 Dec).** The QA-182 sweep (`check_qa182_no_box_words.ts`, P-63: no shown message says "box") failed on `gmail.ts:127`, "…start again and tick every box." Now "…start again and allow every permission Google asks for." (FO-3s2's calendar wording), one line in bea6493feda26b68bbb12afd5313af539d312eab. Before: CI `fast` exit 1, 7/8. After: `check_qa182_no_box_words.ts` 8/8; `check_pf19mc_connect.ts` exit 0, 80/0, twice on fresh copies. Diff-only review of that one line: Approve bea6493feda26b68bbb12afd5313af539d312eab, 0 findings. Commits after it are records only.

**Questions for the tech lead** (each with my recommendation; Lead 33 answered 1 and 2 on the PR, 6 Dec: #4985 merges first, then this branch merges main; Microsoft Graph waits as a follow-up row behind P-621, which the Lead adds):
1. **Question for the tech lead: merge order.** This PR waits on #4985 (the OAuth helper). Recommendation: merge #4985 first; this branch then merges main, and its diff shrinks to its own 10 files. Amendment A asks the row that lands second to add the grep test "no second PKCE or state implementation". It is in this PR now (C10, round 1's review asked for it).
2. **Question for the tech lead: the Microsoft Graph adapter.** The brief asks for it. The evidence against building it in this row:
   - Microsoft's OpenID configuration has no `revocation_endpoint`. The only Graph call that revokes, `revokeSignInSessions`, signs the person out of every Microsoft session, not just this grant. So "disconnect revokes" cannot be honest for Microsoft.
   - Graph's `sendMail` answers 202 with no message id, so MailboxPort's `send` promise cannot be kept.
   - Microsoft's app is deferred by P-621 (the same reason FO-3s3 is deferred), so there is no client to prove it against.
   Recommendation: a follow-up row, PF-19mc-ms, behind P-621. Its disconnect deletes the stored tokens and tells the person to remove the app's access at myaccount.microsoft.com; it sends through a draft (create, then send) to get an id. The port's provider enum and contract already make it one adapter file.
3. **Question for the tech lead: where the callback lands.** `/account` (Sample) until the Connections and My account → Email screens exist. Recommendation: keep it, and point the landing at those screens in their row.
4. **Question for the tech lead: replay protection lives in memory.** #4985's nonce store is per process, which is right for one process (P-562). Google also refuses a second use of a code. Recommendation: accept for Release 1; a second API process would need a shared store, which would get its own row then.
5. **For the record:** `access_type=offline` and `prompt=consent` are sent so the first exchange returns a refresh token, as FO-3s2's calendar adapter does.
6. **Question for the tech lead: one Google grant per account.** Google's revoke ends the app's whole grant for an account, and the calendar (FO-3s2) and the mailbox use one Google client. So disconnecting a mailbox also ends the same person's calendar connection, and the same Gmail connected in two firms ends in both. This PR keeps a refusal from revoking a grant the firm's own live mailbox holds. It cannot see the calendar's or another firm's from here. Recommendation: before staging Google's production client, a small row decides it: on disconnect, revoke only when no other connection of ours (calendar, another firm) holds the account, read through one definer lookup; until then, say it on the disconnect confirmation.
7. **For the sync row (not this one):** a purge removes the email rows; their bodies and attachments in file storage go with the sync row that first writes them. A refused refresh is found by "Check now" until the sync runs, and the sync should reuse this PR's one-notification gate.
8. **Not in this row's scope:** a solo firm's first mailbox becoming the firm's (AG-10-68 rule 2), the second-user notice (rule 6) and group addresses (AG-10-62 rule 5), for the Connections row.

---
_Generated by [Claude Code](https://claude.ai/code)_

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSeqADLiYBdQMminhc
