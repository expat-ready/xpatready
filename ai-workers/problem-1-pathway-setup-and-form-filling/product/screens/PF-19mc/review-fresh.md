# PF-19mc (R1.52, connecting a Gmail mailbox): fresh review of the whole head

Fresh reviewer (REVIEW.md §6): a reviewer with no earlier round on PR #5300. I formed my view from the code, the spec and my own runs, and only then read `review.md` and `break-report.md`. Head reviewed: `8f34415adf5b60025f3acde9c956e65f938cd93c`, branch `claude/gallant-goodall-0sfoed`. This is a risky PR (OAuth, secrets, a public callback, more than one firm), so REVIEW.md §5 applies.

**2 Important, 2 Nit, 0 Pre-existing**

## What I ran
- `tsx --tsconfig api/tsconfig.json tests/check_pf19mc_connect.ts` (its own scratch database on 127.0.0.1:54329): exit 0, **76 passed, 0 failed**. This matches the PR body.
- **Mutations**, on a throwaway worktree (now removed). Each file was restored after its run. Every one was caught:

| # | Mutation | Result | What caught it |
|---|---|---|---|
| M1 | `oauth.ts:92` stops checking the single-use nonce | 73/3 | the contract's replay case on GmailMailbox (at the HTTP level the browser binding still refuses the replay: defence in depth) |
| M2 | `oauth.ts:67` seals the state without the firm id | 26/2 | C3: a state with firm B's id put in is still refused (STATE_INVALID) |
| M3 | the credential stored as plain text, not sealed (`connections.ts:184`) | 44/7 | C2 (`sb1.` prefix), and the C5/C6 lines after it |
| M4 | both firm-mailbox key checks removed (`:119`, `:168`) | 73/3 | C5: the Agent is not refused (403); the role taken away mid-flow is not refused |
| M5 | disconnect skips the revoke (`:263`) | 75/1 | C7: tokens still live at the fake |
| M6 | a failed probe is ignored (`:173`) | 75/1 | C4 |
| M7 | notify on every refused refresh (`:243`) | 74/2 | C6: a second check notifies again; C10: two checks at once notify twice |
| M8 | the purge also deletes filed email (`:270`) | 69/7 | C7 (the PF-19m trigger refuses it, so disconnect answers 500), C9 |

- **Done-when coverage.** Every Done-when line has a pass case and a fail case that really exercises it:
  - forged or replayed state: C3 and the contract;
  - firm A's callback cannot attach to firm B: C3, on both the sealed state and HTTP;
  - the token never appears outside SecretBoxPort: C8 (database dump, responses, stdout and stderr with a canary, audit lines);
  - a failed probe: C4;
  - Agent versus firm mailbox: C5;
  - disconnect: C7;
  - a refused refresh gives FAILED and one notification: C6 and C10;
  - Amendment A's grep test: C10, with planted copies.
- **A scratch probe** of `GmailMailbox.listChanges`, using a stubbed fetch with 60 history records of 2 new messages each: **100 ids returned, cursor 1060, 20 ids never returned** (Important 2).

## What holds
- **Callback authority** (AG-10-33). The state is sealed with firm, person and purpose in the AES-GCM AAD (the authenticated data bound to the seal), and each state is used once. Only the browser that started a consent can finish it (HttpOnly cookie per state, `SameSite=Lax`, the callback's path only). The work runs as the state's firm only (`withFirm`). The person, the firm's status and the firm-mailbox key are read again at the callback.
- **Probe before store.** The probe's address is the stored address. Unique indexes (`msg_mailbox_one_main`, `msg_mailbox_one_live_address`) settle races. Tokens are only ever SecretBoxPort sealed values, sealed for (firm, mailbox id, "mailbox"). Addresses are masked in lists and audit lines.
- **Least scopes** (read and send). The granted scopes are checked against an allow-list. A wider grant, or one with no refresh token, is revoked.
- **Disconnect.** The purge runs at READ COMMITTED, deletes only email never filed, and the main mailbox moves on.
- **Notifications.** The single notification is gated by a conditional update under the row lock.
- **Audit.** Every connect, refused connect, check and disconnect is audited with ids only.

## Findings

**1. Important: refusing a duplicate (or otherwise refused) connect revokes Google's grant, which also ends the mailbox already connected for that account. Bug class: over-broad revocation.**
- **Where:** `api/src/platform/messages/mailbox/connections.ts:156-161`. `refuse()` always calls `port.revoke(g.tokens)`. It is reached from:
  - `:175` (`address-in-use`)
  - `:193` (P2002, two connects at once)
  - `:165`/`:168` (person or role no longer allowed)
  - `:173` (probe failed)
- **Why it breaks:** Google's revocation ends the app's grant for that Google account and this client, not just the one token pair. The PR's own Gmail stand-in models it that way (`tests/check_pf19mc_connect.ts:92`: revoking a refresh token kills every token for that address). The fake used by C5 does not: it revokes only the new pair, so the test cannot see it. I did not try this against Google (no outside calls).
- **Effect:** a second tab, a double click, or a colleague connecting `info@` again gets `address-in-use`. The live `info@` row's tokens then die at Google. Its next check is FAILED (revoked) and the Owners are notified. A harmless refusal becomes an outage of the firm mailbox.
- **Fix:**
  - On `address-in-use` and P2002, drop the new tokens and do not revoke at the provider. The probe has already shown that the Google account is connected and live.
  - More generally, revoke on a refusal only when no live `msg_mailbox` row (in any firm) holds the probed address for this provider.
  - Add a pass/fail case on a fake or stand-in that revokes the whole grant: a duplicate connect leaves the first row's tokens live.

**2. Important: `GmailMailbox.listChanges` advances the cursor past message ids it never returns. Bug class: data loss at a page edge.**
- **Where:** `api/src/platform/messages/mailbox/gmail.ts:178-185`.
- **Why it breaks:** `maxResults=100` counts history *records*, and one record can hold several `messagesAdded`. The ids are then cut to 100 (`ids.slice(0, 100)`), but the cursor becomes `history.at(-1).id` or `json.historyId`, which is past every record read.
- **Evidence:** my probe returned 100 of 120 ids, with the cursor at the last record, so 20 messages would never be synced. Nothing calls `listChanges` yet, but the next row (sync) will trust the port. The contract (`mailbox-port.contract.ts`) has no case for more than 100 ids.
- **Fix:** stop at the last record whose ids still fit within 100, and return that record's id as the cursor. Add a contract case (stand-in) with more than 100 ids across records, checking that two calls return every id once.

**3. Nit: a misleading one-line `if`. Bug class: readability.**
- **Where:** `routes.ts:67`. `if (state) res.setHeader("Set-Cookie", …); res.setHeader("Cache-Control", …); …` reads as if every header depends on `state`.
- **Fix:** one statement per line, or braces.

**4. Nit: a doc comment on the wrong constant. Bug class: misplaced comment.**
- **Where:** `gmail.ts:27-30`. "Google's own addresses (sources above). Tests point these at a stand-in server." sits above `ALLOWED_GRANT`, not above `GMAIL_ENDPOINTS` (`:32`).
- **Fix:** move it down to `GMAIL_ENDPOINTS`.

## Earlier rounds: has anything come back?
I checked `review.md` (rounds 1 and 2) and `break-report.md` against the head:
- Round 1's I1-I5, the breaker's M1-M4 and m1-m4, and round 2's R2-1 to R2-3 and n1/n5 are fixed at this head. I saw the code and its C10 cases, and my M1/M7/M8 mutations hit them.
- None has come back.
- Finding 1 above is new: round 1 counted "every refusal revokes" as a strength (`review.md:16`).
- Note: `break-report.md` has 35 uncommitted added lines in the shared tree, timestamped 01:00 today. They are not mine. Another lane appears to be writing a further break round.

## Questions (left-out work, for the tech lead's X-rows)
1. **Shared Google registration (P-526) versus "disconnect revokes".** One client covers both the calendar (FO-3s2) and the mailbox. Revoking at mailbox disconnect will end the same person's calendar connection once that is wired. The same happens to a consultant's same Gmail connected in two firms: a disconnect in one firm ends the other. This needs a decision: revoke only when no other live connection uses that account, or warn.
2. **Purge of email files.** Round 1's Question 2: `body_file_key` and `attachment_file_keys` are left in FilesPort when rows are purged. This PR body's Questions do not carry it forward, so the sync row needs it written in.
3. **Not built here, by the row's scope:**
   - AG-10-68 rule 2 (a solo firm's first mailbox becomes the firm mailbox automatically, `roleSource`);
   - rule 6 (the second-user notice);
   - AG-10-62 rule 5 (Group addresses).
4. **A refused refresh is found only by "Check now" (`verify`)** until a sync runs. The sync row should reuse the same gate, so the single notification holds there too.

## Journey score (journey-test skill, reviewer role)
**Not scored (N/A).** This row has no screen: the touch list has none. The callback lands on a Sample `/account` page until Settings → Connections and My account → Email are built. There is no journey a person can walk, so no journey-test report was written. The API-level journeys (connect, refuse, check, disconnect, wrong role, wrong firm) are covered by the suite and the mutations above. The score belongs to the screens' row.

## What I could not check
- Google's live behaviour (revoke scope, history paging): no outside calls; US$0.
- A second API process: the nonce and binding stores are in memory, per P-562; this is the PR's Question 4.

Fresh reviewer: Changes 8f34415adf5b60025f3acde9c956e65f938cd93c

## Round 2: diff only (REVIEW.md §6)

Scope: `git diff 8f34415adf5b60025f3acde9c956e65f938cd93c 9661f18cd4acb48342a060a3ba36564448cdd316 -- '*.ts'`. That covers `connections.ts`, `gmail.ts`, `routes.ts`, `ports/mailbox.ts`, `mailbox-port.contract.ts` and the check. The next commit, `efe60b15b`, changes only the PR body. I raised nothing outside this diff.

**0 Important, 1 Nit, 0 Pre-existing**

**Runs** (a throwaway worktree at `9661f18`, now removed):
- The check: exit 0, **80 passed, 0 failed**.
- Mutation R1, always revoke (`connections.ts`, `held ? false :` removed): **76 passed, 4 failed**. The new C5 line "officer@ still works" fails, and so do the C6 and C9 lines that follow it.
- Mutation R2, the old `listChanges` restored from `8f34415`: **79 passed, 1 failed**. C10's 120-in-records-of-3 line fails (`seen 100, sizes [100]`). The new contract case alone would not catch it: the stand-in's `deliver` makes one record per message, so the old code passes it. C10 is the case that proves the fix.

**Round-1 Important 1 (a refusal revokes the shared Google grant): fixed at the root.**
- **Before:** every refusal called `port.revoke`.
- **Now:** every refusal goes through `release()` (`connections.ts:207-211`). It revokes only when the grant's account can be named and no live `msg_mailbox` row of this firm holds that address:
  - The name is the probe's address. Where no probe has run yet, `release()` probes once more.
  - On `address-in-use` and P2002 the probe's address is passed in, so nothing extra reaches the provider.
- The callback's catch-all uses the same rule, inside `withFirm`.
- **The fake now matches Google.** Its revoke ends every token of that address, so a test that revokes too much can now be seen. My mutation shows the new C5 line catches the old behaviour.
- **Trade-off (accepted):** an account that cannot be named (its probe fails twice) keeps a live but unstored grant at Google, rather than risking a working mailbox. This is the safer choice and the code says so.
- **Still open, not this PR's:** the same account in another firm, or for the calendar, is beyond this firm's rows. That is my Question 1, now in the PR body.

**Round-1 Important 2 (`listChanges` skips ids at the 100 edge): fixed at the root.**
- Whole history records are taken only while their ids fit within 100 (`gmail.ts:184-194`).
- The cursor is the last record taken (`cut || nextPageToken ? last : historyId`), so it never passes an id that was not returned.
- The check's stand-in now pages the way Gmail does: `maxResults` counts records, and it sends `nextPageToken` while more remain.

**Round-1 Nits 3 and 4: fixed.** `routes.ts:66-71` has one statement per line. The doc comment now sits on `GMAIL_ENDPOINTS` (`gmail.ts:31`).

**New in this diff:**
- **R2-1. Nit: one history record holding more than 100 new messages stops the sync for good. Bug class: unrecoverable edge.**
  - **Where:** `gmail.ts:192`. The method answers PROVIDER_ERROR and leaves the cursor where it was, so every later call fails on the same record.
  - **Why only a Nit:** this is rare for `messageAdded` records, and nothing calls `listChanges` yet.
  - **Fix (for the sync row):** return the first 100 ids and step past that record (the repeats are stopped by the `(firm, mailbox, provider message id)` unique index), or let the port's cap grow for one record. Then add a case.

**Questions:** my round-1 Questions 1 to 4 are now carried in the PR body (Questions 6 to 8). No new questions.

**Journey score:** still not scored (N/A): no screen in this row (see round 1).

Fresh reviewer: Approve 9661f18cd4acb48342a060a3ba36564448cdd316

## Merge read: after #4985 merged (diff only, Lead 37 on #5300)

**What I read.**
- `git diff 9661f18cd4..3e0934b13f` over this PR's own files and `api/src/platform/oauth/`.
- The merge `bf1a1f6089`, read with `--cc` for the notification files.
- `git diff origin/main...3e0934b13f`: the diff against main is now only this PR's 10 files (1,516 lines added).

**0 Important, 1 Nit, 0 Pre-existing**

- **No source change to the mailbox since the approved head.**
  - Unchanged since `9661f18`: `ports/mailbox.ts`, the contract, `messages/mailbox/*`, `features/platform-mailbox.ts` and `MODULE.rows/PF-19mc.md`.
  - `api/src/platform/oauth/` is byte-identical between `9661f18` and `3e0934b`, so main's final `oauth.ts` from #4985 is the one I reviewed this PR against. It still serves this PR as before.
- **(a) The conflict resolution keeps both sides.**
  - `ports/notifications.ts`: `MAILBOX_FAILED` and main's `CALENDAR_DISCONNECTED`, both in the `FIRM_AND_CONNECTIONS` group. The item-kind line is main's (it adds `calendar-connection`).
  - `notifications/contract.ts`: both labels.
  - No line from either side is lost or altered.
- **(b) The grep change in the check.** The state clause of the Amendment A grep (`check_pf19mc_connect.ts:241`) is narrowed to creating a state (`state = …randomBytes|randomUUID|createHmac`). The planted HMAC and random states are still found, and a planted mark of a state is not flagged.
  - Main's `front-office/calendar/routes.ts:48` (`signinMark`, FO-3s5) is an HMAC of an existing state, used to bind it to the browser. It creates no state, so leaving it unflagged is correct.
  - The PKCE patterns (`code_challenge`, `code_verifier`, S256) are unchanged. A real second OAuth implementation would still trip them.
- **The check** at `3e0934b`, Node v24.21.0: exit 0, **80 passed, 0 failed**.

**M-1. Nit: the narrowed grep no longer catches two ways of creating a state that it caught before. Bug class: a weakened check.**
- **Evidence:** I tested the old and new patterns on four lines.
  - `{ state: randomBytes(16)… }` and `searchParams.set("state", randomBytes(16)…)`: the old pattern flagged both, the new one flags neither.
  - `let state = randomUUID()`: newly flagged.
  - `signinMark`: no longer flagged, which is intended.
- **Fix:** also match `\bstate\b["']?\s*[:,]\s*[^\n]*(randomBytes|randomUUID|createHmac)`, which leaves `.update(state)` alone. Add the two lines as planted cases.
- **Why only a Nit:** the PKCE half of the grep still guards Amendment A.

Reviewer: Approve 3e0934b13f3f2df4deb95a9a2109695f70a28ebc
