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
4. New `api/src/platform/messages/channels/mailbox/reply.ts`: `MailboxReplies.reply(ctx, emailId, {text, removeCc, idempotencyKey})`: from the mailbox the email belongs to (AG-10-62 rule 3), to its sender (or, for one we sent, its first recipient), Cc its outside To and Cc (the firm's own addresses never), less any the person removes; In-Reply-To its Message-ID, References its chain plus it; SERVICE class. A firm mailbox needs `agent/communication:send-email`; a personal mailbox only its owner. `send(ctx, …)` for a new email from a mailbox (the gate judges its class).
5. New `api/src/platform/messages/channels/mailbox/routes.ts` and the bindings in `features/platform-messages.ts`.

## Done when; stop after 3 tries on the same test
Done when: `tests/check_pf19mi_inbound.ts` passes a pass and a fail for each part-2 case (fake provider), and ci is green.
* (to be filled as built)

Mutation: (to be run before review)

Duplicate check: (to be filled before push)
Docs read: (to be filled)
Breaker: yes (personal data, cross-firm, a new route's permission).
Cost: US$0 (no model call; live AI off).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKoxHY1TojAZinkf2twz
