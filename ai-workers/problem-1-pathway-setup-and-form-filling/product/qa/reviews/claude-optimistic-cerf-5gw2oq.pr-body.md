Title: runtime: R1.52 PF-19mi part 2 — email out from the connected mailbox (reply keeps In-Reply-To, References and outside Cc; the same consent gate and outbox)

**PF-19mi part 2 (R1.52 connected mailbox, map row 52), runtime lane, from Lead 44 via the founder desk and brief (a) of `product/design/ready-ahead-briefs-2026-12-06.md` (part 2).** Part 1 (inbound sync and matching) merged in #5432. This part sends email as the person's or the firm's connected mailbox, through the outbox and consent gate every message already uses. Live AI off, fake provider only, US$0.

## Scope of part 2 (stated before building)
What part 1 left, and where each goes:
* **Sending as the mailbox (this PR).** The row: "`MessagePort` gains a `mailbox` channel (PF-19b's registration) that sends as the connected mailbox with threading headers kept and outside Cc kept on reply (AG-10-9), through the same consent gate and outbox." The brief's Done when for part 2: "a send as the mailbox carries In-Reply-To and References and passes the consent gate, and marketing without consent → blocked".
* **The reply route (this PR).** PF-19ms's approved concept §6: "New, PR 2: Reply only, through PF-19mi part 2's send route." So this PR adds `POST /api/platform/emails/:id/reply`. Lead 44 on #5482, answer 3: a reply on an email that came to a colleague's own mailbox is refused ("This email came to a colleague's own mailbox."), never sent from the firm's address.
* **Not in this PR, already placed elsewhere:** binding the sync and the Unmatched routes in a feature file (PF-19ms PR 1, concept §6 "the feature file binding #5432's sync"); the thread read on a record (PF-19ms PR 1, `GET /api/platform/emails`); forward and attachments (R1.52-later, Lead 44 answer 4). **Not built, a question:** the PF-18n notification to the record's owner (part 1's Question 2; needs a new `NOTIFICATION_KIND` in `ports/notifications.ts`).

## Plan
1. `ports/mailbox.ts`: `MailboxOutgoing` gains `cc`, `references` and `thread_key` (each optional, one line each); the Gmail adapter writes `Cc:` and the whole `References:` chain and sends in the provider thread (`threadId`); the fake keeps them.
2. `ports/messages.ts`: `MessageSend` gains an optional `mailbox` (`mailboxId`, `cc`, `inReplyTo`, `references`, `threadKey`), EMAIL only; the rendered message carries it. `send/messages.ts`: the gate judges each Cc address too, at write time and again in the worker (a MARKETING message never goes with Cc).
3. New `api/src/platform/messages/channels/mailbox/adapter.ts`: the EMAIL channel's adapter, wrapped: a rendered message with `mailbox` goes out through `MailboxPort.send` as that CONNECTED mailbox of the same firm (tokens opened through the secret box, re-sealed on refresh); any other goes by the platform's email adapter as before.
4. New `api/src/platform/messages/channels/mailbox/reply.ts`: `MailboxReplies.reply(ctx, emailId, {text, removeCc, idempotencyKey})`: from the mailbox the email belongs to (AG-10-62 rule 3), to its sender (or, for one we sent, its first recipient), Cc its outside To and Cc (the firm's own addresses never), less any the person removes; In-Reply-To its Message-ID, References its chain plus it; TRANSACTIONAL (see Deviations). A firm mailbox needs `agent/communication:send-email`; a personal mailbox only its owner. `compose(ctx, …)` for a new email from a mailbox (the gate judges its class).
5. New `api/src/platform/messages/channels/mailbox/routes.ts` and the bindings in `features/platform-messages.ts`.

## Explainer
What changed: a firm can now send email as one of its connected mailboxes. `ports/messages.ts`'s `MessageSend` takes an optional `mailbox` (which mailbox, the Cc, In-Reply-To, References, the provider thread); the outbox stores it with the message. The EMAIL channel is registered through `withMailbox` (`channels/mailbox/adapter.ts`): a stored message naming a mailbox goes out through `MailboxPort.send` as that CONNECTED mailbox of the same firm; any other message goes by the platform's email adapter exactly as before. `MailboxReplies` (`channels/mailbox/reply.ts`) builds a reply from a filed email and `POST /api/platform/emails/:id/reply` (`channels/mailbox/routes.ts`) is its door for PF-19ms's thread panel. The gate now also judges every Cc address, at write and again in the worker. The Gmail adapter writes Cc, the whole References chain and the thread id.
Why: R1.52's launch-day line (P-916) "sends from the staff address, replies filed"; the row's part 2 (AG-10-9 threading and outside Cc; AG-10-62 rule 3 reply from the address it arrived at; AG-10-69 personal mail stays personal).
What could break: every firm message passes `mailboxRefusal` and the Cc gate, both no-ops when `mailbox` is absent (S4 pass proves a plain message still goes by the platform adapter; PF-19b's own suites pass). Sending as a mailbox needs Google's client and a sealing key on the server; without them a mailbox send fails as a counted try, never by another address.

## Done when; stop after 3 tries on the same test
Done when: `tests/check_pf19mi_inbound.ts` passes a pass and a fail for each part-2 case (fake provider; the Gmail adapter by a stub fetch), and ci is green.
* A send as the mailbox carries In-Reply-To and References: **S1 pass** (In-Reply-To the parent's Message-ID, References its chain then it, the provider thread kept; to the sender, Cc the outside To and Cc, never a firm or staff address; the sent copy comes back through the sync and files to the parent's record by thread) / **S1 fail** (a Cc the person removes is not sent; a threading header with a line break is refused by the outbox schema and by the port).
* It passes the consent gate, and marketing without consent → blocked: **S2 pass** (the reply passes the gate at write and in the worker; MARKETING with the person's express consent is sent; the same key twice → one message) / **S2 fail** (MARKETING without consent → SUPPRESSED `NO_CONSENT: MARKETING`, nothing sent; a suppressed Cc stops the whole reply at write, and a Cc suppressed after the write is stopped by the worker; MARKETING with Cc, or an attachment, is refused before anything is written).
* Who may send (AG-10-69, Lead 44 on #5482 answer 3): **S3 pass** (the owner replies from their own mailbox; one `mail.sent` audit line of ids each) / **S3 fail** (a colleague's own mailbox → 403 "This email came to a colleague's own mailbox.", its unfiled mail → 404 even to an Admin; a firm mailbox without `agent/communication:send-email` → 403; firm B → 404; a mailbox no longer connected → 409, and a queued message for it is a counted try, never sent another way).
* The Gmail adapter: **S4 pass** (the raw message carries In-Reply-To, the whole References chain, Cc and threadId; a message naming no mailbox still goes by the platform adapter) / **S4 fail** (a new email carries none of them; a header with a line break never reaches Gmail).

Mutation: adapter.ts the References chain not passed to MailboxPort.send -> S1 pass "In-Reply-To ... and References its chain then it" fails (run: FAIL)
Mutation: messages.ts the worker's Cc gate removed -> S2 fail "a Cc suppressed after the write is stopped again by the worker's gate" fails (run: FAIL)
Mutation: reply.ts the colleague's-mailbox check removed -> S3 fail "a colleague's own mailbox → 403 in the concept's words" fails (run: FAIL)

## Checks
* `tsx studio/tests/check_pf19mi_inbound.ts`: 84 passed, 0 failed (exit 0); S1-S4 are 20 of them.
* `typecheck.mjs` (CI's step): PASS, no new type errors (api 15 known, web 0).
* `run-suites.sh --changed origin/main..HEAD` chose 810 suites (a shared contract, `ports/messages.ts`), so by the skill's rule the suites of the touched files ran with `--only`: check_pf19mi_inbound, check_pf19mc_connect, check_pf19b_sending, check_pf19b_mail, check_pf19b2_ses, check_pf19b3_delivery, check_pf19p_platform_mail, check_pf19r_every_sender, check_pf19r_senders, check_qa518_unsubscribe_address, check_qa808_merged_messages, check_pf21rs_r0, check_pf13_branding, check_pff3_gate, check_pf23w_jobs_wired, check_codeql_critical, check_pf21w_routes, check_pf12b_bypass_audit, check_fo12c_bulk: all PASS. check_pf28_inputs found the new route answering 422 for a bad id (PF-28 wants 404 first): fixed (id checked before the body); re-run: check_pf28_inputs 51/51 PASS (exit 0).
* `graph.mjs --check`: exit 0. count-any: 413, the same as the base.
* Walk (API, isolated copy on :4471, PLATFORM_IDENTITY=local, the Owner signed in): unknown email → 404 "No such email."; an extra body field (`bcc`) → 422 naming it; a bad id → 404; no session → 401. A walk by screens is PF-19ms PR 2's (this row has no screen; the running app binds Gmail only, so a send end to end needs PF-19ms PR 1's local fake binding).

## Deviations (said, not silent)
* A reply is TRANSACTIONAL, not SERVICE: the consent store refuses a SERVICE message without a person record ("a service or marketing message names its subject"), and a reply answers an address that may belong to no record or to several. TRANSACTIONAL checks the suppression list only, which is all a SERVICE email needs too (AG-2-83 rule 3). Unconfirmed: no counsel. A Cc is judged the same way (it names no person; MARKETING never has a Cc).
* The sent reply is not written to `msg_email` at send: the provider's own copy comes back through the sync with its real Message-ID and is filed by thread (S1 pass), so there is one writer of `msg_email`. Until PF-19ms PR 1 binds the sync, a sent reply is in the outbox (SENT) but not yet on the record.
* `ports/messages.ts`, `send/messages.ts`, `send/channels.ts`'s caller `features/platform-messages.ts`, `ports/mailbox.ts` and `mailbox/gmail.ts` are outside the brief's part-2 touch list (`channels/mailbox/*.ts` and the test): the row's own words "MessagePort gains a mailbox channel (PF-19b's registration) ... through the same consent gate and outbox" need the port, the gate and the registration, and threading needs the mailbox port to carry References. No other open PR touches them (checked at 01:55 UTC).
* `compose` (a new email from a mailbox) has no route: no screen asks for one yet; it is the S2 marketing proof and the door the front office's record will call.

## Questions
1. **Question for the tech lead: the PF-18n notification** to the record's owner on a filed email (part 1's Question 2) is still not built: it needs a new `NOTIFICATION_KIND` in `ports/notifications.ts`. Recommendation: it goes with PF-19ms PR 1, which binds the sync.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (only row PF-19mi), open PRs (01:55 UTC 7 Dec: none on mailbox sending, reply or PF-19mi part 2; #5612 is this one), origin/main's code at 619f64d18 (no `channels/mailbox/`, no `emails/:id/reply`, `MailboxOutgoing` had no References or Cc) and qa/BUGS.md (none); none.
Docs read: none (no new library API: Prisma, zod and Nest as across `api/src`; Gmail's `messages.send` `threadId` is in the Discovery document gmail.ts already cites, rev 20261201).
Reviewer: (round 1 pending)
Breaker: yes (personal data, cross-firm, a new route's permission).
Cost: US$0 (no model call; live AI off).
On the demo: nothing visible (no screen; the reply route answers 404 until an email is filed, which needs PF-19ms PR 1's sync binding).
Card unchanged: the row's items are in `api/src/platform/MODULE.rows/PF-19mi-2.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKoxHY1TojAZinkf2twz
