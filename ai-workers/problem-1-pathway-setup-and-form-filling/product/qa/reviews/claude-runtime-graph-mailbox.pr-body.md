Title: runtime: PF-19mc (L-52m) — Microsoft 365 mailbox adapter over Microsoft Graph (migration; shared contract MailboxPort)

Migration and a changed shared contract: `20261207070000_platform-messages__l52m_graph_cursor` widens `msg_mailbox_cursor_check` so `msg_mailbox.sync_cursor` also takes Microsoft Graph's delta state (`graph:<inbox>:<sent>`); not additive (a CHECK is dropped and re-added), so the tech lead reads it first. It ships a `rollback.sql`. MailboxPort's contract (`ports/mailbox.ts`, `ports/contracts/mailbox-port.contract.ts`) changes: a provider name MICROSOFT, `canRevoke`, `send` may answer a null id, and the cursor type takes the Graph state.

## Explainer
What changed: a firm can now be given a Microsoft 365 mailbox behind the same mailbox door Gmail uses. The new adapter talks to Microsoft directly by plain web calls (no Microsoft library): the sign-in page with PKCE, the code exchange, token refresh, the "whose mailbox is this" check, new mail since the last sync (Graph's delta, for Inbox and Sent Items), reading one message and sending as the mailbox.
Why: L-52m, PF-19mc's Microsoft half (Lead 47 via Founder desk 3), with Lead 47's three rulings below.
What could break: (1) The cursor check now also accepts a `graph:` value; Gmail's history ids read exactly as before (tested). (2) A send through a provider that gives no id now stores the outbox's and the event's provider id as null (both columns were already nullable); Gmail and the platform email path still give an id (tested). (3) Gmail's MIME builder moved to `mime.ts` unchanged (Gmail's suite and PF-19mi's S4 still read the same message). Nothing is switched on: the running app still builds only the Gmail adapter (no Microsoft app registration exists, P-621), so no person sees a change yet.

## Lead 47's rulings (7 Dec 12:3x IST), word for word
Lead 47 (7 Dec 12:3x IST): yes to all three, as you recommend. (1) Migration: add the provider id column (one migration, its own area; nullable where the provider gives none; rollback in the PR). (2) Send returns no id where Graph gives none; the contract and both callers accept a missing id, never a made-up one. (3) Graph revoke always answers "not confirmed" and never fails; the contract says "confirmed only where the provider can revoke"; the caller deletes the tokens; disconnect wording stays in PF-19mm (later). Put these three rulings word for word in the PR body. Start from fresh origin/main on a new branch; never push to claude/runtime-lmia-case-gap (another lane's PR).

How I read ruling (1), said rather than silent: my question's point 1, which the Lead approved "as you recommend", was the cursor (Graph's delta state cannot fit the digits-only cursor rule). The provider id columns ruling (1) names already allow null: `msg_outbox.provider_id` and `msg_event.provider_event_id` (migration `20261115004500_pf19a_platform_messages`, both `TEXT` with no NOT NULL), and `msg_email.provider_message_id` stays NOT NULL because every fetched message has an id. So the one migration, in its own area (`platform-messages__`), with its rollback, widens the cursor check; no column is added. **Question for the tech lead** below if a column was meant.

## What and why
L-52m: the Microsoft Graph adapter behind the existing `MailboxPort`, beside `platform/messages/mailbox/gmail.ts`, plain `fetch`, no SDK; a Graph stand-in (the "Graph fake") in the tests; PF-19mm's disconnect wording not built (R1.52-later).

## Plan
1. Port and contract (`ports/mailbox.ts`, `ports/contracts/mailbox-port.contract.ts`): provider MICROSOFT and its least scopes (offline_access, User.Read, Mail.Read, Mail.Send; Mail.ReadWrite and other changing scopes added to the forbidden list); `canRevoke`; `send` → `{ provider_message_id: string | null }`; the cursor type takes `graph:<inbox>:<sent>` (ruling 1); the contract's probe case accepts any cursor the port's type takes, the revoke case is "confirmed only where the provider can revoke" (ruling 3), the send case "an id or null, never made up" (ruling 2); a harness `endGrant` for a port that cannot revoke.
2. `mailbox/graph.ts` GraphMailbox: the shared OAuth helper (no second PKCE or state, Amendment A); `/me` for the address; delta per folder with `changeType=created` and a `receivedDateTime ge` filter in the initial request; pages asked at most the room left (`Prefer: odata.maxpagesize`), so a page is always taken whole; `@removed` ignored; only the token kept, from links on Graph's own host; ids sorted by received time; `Prefer: IdType="ImmutableId"` on every call; fetch as text with `internetMessageHeaders`; send as MIME through `sendMail` (In-Reply-To and References kept), 202 → null; revoke → false, no call.
3. `mailbox/mime.ts`: Gmail's message builder moved out unchanged, used by both.
4. Callers (ruling 2): `send/messages.ts` `ChannelAdapter.deliver` → `providerId: string | null`; `channels/mailbox/adapter.ts` passes the null on.
5. Migration and rollback (ruling 1). Module card row file updated.

## Done when; stop after 3 tries on any one failing check
Done when: the same suite the Gmail adapter passes runs green on the Graph fake (`tests/check_pf19mc_graph.ts` G1: MailboxPort's contract, 12 of 12 cases on GraphMailbox, the same count as the fake; the Gmail adapter still passes it in `tests/check_pf19mc_connect.ts` C1), each ruling has a passing and a failing case (G2-G4, PF-19mi S5), and the reviewer approves.
* Ruling 1 (cursor): **G2 pass** the probe gives a `graph:` state; Inbox and Sent Items both listed, oldest first; 30 then 101 messages each once; any token round-trips; the database takes the state; **G2 fail** a 101-message page against 100 of room is refused and the cursor stays; `@removed` never listed; a link on another host refused, no link ever stored; a forged cursor NOT_FOUND, a 410 NOT_FOUND; the database refuses free text, a link, an empty token, over 4,010 characters; rollback.sql refuses the state again, and the migration re-applies.
* Ruling 2 (send id): **G3 pass** MIME with In-Reply-To and References, id null; **G3 fail** no id made up; a non-202 refused; **PF-19mi S5 pass** a null-id send → outbox SENT, provider id null in outbox and event; **S5 fail** an id given is kept.
* Ruling 3 (revoke): **G4 pass** false, `canRevoke` false; **G4 fail** no call reaches Microsoft, never throws; **G1 fail** an adapter that claims a confirmed revoke fails the contract's revoke case.
* The grant and safety: **G5** wider grant, no Mail.Send, no refresh token → refused; no scope named → the asked scopes; rotated refresh token reaches onTokens and the old one is refused; no token, code or Microsoft text in any error; immutable ids on every Graph call; **G6** no SDK, no second PKCE or state code.

Mutation: graph.ts revoke returns true -> G1 fail "a Graph adapter that says a revoke was confirmed" and G4 pass fail (exit 1)
Mutation: graph.ts send returns the stand-in's id -> G3 fail "no id is made up" fails (exit 1)
Mutation: graph.ts listChanges without the room check (takes an oversized page) -> G2 fail "a page of 101 when 100 is the room" fails (exit 1)
Mutation: graph.ts placeOf without the host check -> G2 fail "a next or delta link on another host is refused" fails (exit 1)
Mutation: migration.sql without the graph alternative -> G2 database pass fails (exit 1)
Mutation: graph.ts placeOf requiring $deltatoken on a delta link (the round 1 code) -> the r1 I1 case stops the check (exit 1)
Mutation: sync.ts without the NOT_FOUND reset -> PF-19mi L-52m M1 pass fails (exit 1)

## Checks
* After round 1's fixes: `run-suites.sh --only` check_pf19mc_graph 62/62, check_pf19mc_connect 85/85, check_pf19mi_inbound 94/94, check_pf19m_mailbox_schema 52/52 (exit 0); each mutation above run and caught (exit 1), then reverted.
* `run-suites.sh --only` the mailbox and messages suites at 96ee562955 (exit 0): check_pf19mc_graph 58/58, check_pf19mc_connect 83/83, check_pf19mi_inbound 92/92, check_pf19m_mailbox_schema 52/52, check_pf19b_sending 42/42, check_pf19b_mail 29/29, check_pf19b2_ses 46/46, check_pf19b3_delivery 24/24. `--changed` selects ALL (a migration and a shared contract), so the PR's check runs the rest.
* `migration-slots.py check origin/main..HEAD`: PASS (1 new migration).
* Type check of `api` (`tsc --noEmit -p api`): no error in the changed files.
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.
* No walk at 1440 px: no screen in this item, nothing visible changes.

## Review findings, each answered once
Round 1 on 96ee562955 (reviewer: Changes; breaker: open Major). Both said their shell calls were refused by the safety check, so neither ran a test; I re-ran every suite and mutation myself (Checks).
* **Reviewer I1, Important (graph.ts placeOf: a delta link carrying `$skiptoken`, as delta-query-messages' changeType sample shows, was refused, and the mailbox's sync stopped for good): fixed.** The link type says whether the round is done; the parameter it carries is kept and sent back as it came. Fail test: G2 (r1 I1), a stand-in that ends rounds with `$skiptoken` delta links; mutation above.
* **Breaker M1, Major, = reviewer pre-existing 4 (a sync place the provider no longer knows, Graph 410 or Gmail 404, failed every run for good, and graph.ts said "it starts again"): fixed in `sync/sync.ts`** (a file under the row's `mailbox/` touch list): NOT_FOUND from the place clears `sync_cursor`, sets `last_error_code = sync_restarted` (a person sees that mail in the gap may be missing; a check clears it), and the next run probes afresh. The words in graph.ts no longer promise a restart. Fail test: PF-19mi L-52m M1 pass and fail; mutation above.
* **Reviewer nit 2 (the probe case no longer pins Gmail to digits): fixed.** `MailboxCursor` drops the unused `digits:digits` form; check_pf19mc_connect C1 (L-52m r1 nit 2) pins Gmail's probe to digits, and gmail.ts refuses a cursor that is not a history id before it reaches Google.
* **Reviewer nit 3 = breaker m1 (token caps disagreed): fixed.** placeOf checks the encoded length (at most 2,000) before the page is used. Test: G2 (r1 nit 3).
* **Breaker m2 (a 200/204 from sendMail would be retried and the client mailed again): fixed**, any 2xx is sent, no id. Test: G3 (break r1 m2).
* **Breaker m3 (the database took a token over 2,000 that the code refuses): fixed**, the check caps each token at 2,001 with its kind letter. Test: G2 database fail.
* **Breaker m4 (an id with . % ? ~ listed but never read): fixed**, fetch takes any printable id, percent-encoded. Test: G3 (break r1 m4).
* **Breaker m7 (a message answered under another id): fixed**, refused as PROVIDER_ERROR. Test: G3 (break r1 m7).
* **Breaker m5 (429/503 and Retry-After), m6 (no reply size limit), m8 (a scope spelled by resource id refuses the grant): not in this PR**, one-line reasons: m5 and m6 are Gmail's behaviour too (one shared rule belongs to the sync row, not one adapter); m8 fails safe (no connection, nothing exposed) and needs a real Microsoft tenant's answer to spell correctly, so it waits for the app registration (P-621).
* **Reviewer question 1 (folders other than Inbox and Sent Items):** recommendation: a later row (all folders, or the ones the firm picks); Gmail's history covers every label, so this is a known gap, said here.

## Deviations (said, not silent)
* Ruling (1)'s "provider id column": read as above, no column added (question below).
* The cursor holds Graph's tokens, not the whole `@odata.deltaLink` the docs say to save: the adapter rebuilds the address on Graph's own host from the token (the docs: "Microsoft Graph automatically encodes any specified parameters into the token portion"), so a changed database row can never send a bearer token to another host.
* Mail that arrives in the instant of the probe's own delta request is inside that first round and is not listed (the round's items are read past to find its end); Gmail's probe has the same instant. Sample risk only.
* `thread_key` is not sent to Graph (Exchange threads by In-Reply-To and References, which go in the MIME).

## Questions
1. **Question for the tech lead: ruling (1) "add the provider id column".** The provider id columns already allow null (above), so I added none and widened the cursor check instead. Recommendation: keep it so. If a new column was meant, name the table and I add it in this migration.
2. Wiring: the app still builds only the Gmail adapter (`features/platform-mailbox.ts` `gmailFor`); a Microsoft choice in Settings → Connections waits on the Microsoft app registration (P-621) and PF-19mm. Recommendation: wire it in PF-19mm's PR, with the disconnect wording.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (PF-19mc, PF-19mm: the later disconnect wording only), main's code at 7f07ae66f (`graph.microsoft.com`, `GraphMailbox`, `MICROSOFT` in `ports/mailbox.ts`: none), open PRs (no other Microsoft mailbox work in the brief) and qa/BUGS.md (none); none.
Docs read: Microsoft identity platform openid-configuration (https://login.microsoftonline.com/common/v2.0/.well-known/openid-configuration, 7 Dec)
Docs read: Microsoft identity platform auth-code flow (https://raw.githubusercontent.com/MicrosoftDocs/entra-docs/main/docs/identity-platform/v2-oauth2-auth-code-flow.md, 7 Dec)
Docs read: Microsoft Graph v1.0 message-delta, user-sendmail, message-get, user-get, message-reply, outlook-immutable-id, delta-query-messages and their permission tables (https://github.com/microsoftgraph/microsoft-graph-docs-contrib, 7 Dec; learn.microsoft.com does not answer a cloud lane)
Cost: US$0 (no model call; live AI off). Context share: about 45% of this session.
On the demo: nothing to see (the Microsoft adapter is not wired; Gmail's connect at :4400 behaves as before).
Card unchanged: the row's items are in `api/src/platform/MODULE.rows/PF-19mc.md` (two L-52m lines added).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotQC146Tv4xJ3SPwP1
