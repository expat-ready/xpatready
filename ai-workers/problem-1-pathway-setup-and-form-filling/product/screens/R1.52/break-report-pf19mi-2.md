# Break report: PF-19mi part 2 (email out from the connected mailbox), round 1

PR #5612, branch `claude/optimistic-cerf-5gw2oq`, head ef3b2c89f4ea125076a8c8e07e30bdcf069b18a8. Runtime row, no screen: R1.52 (connected mailbox), PF-19mi part 2 and the new `POST /api/platform/emails/:id/reply`. Scope: the PR body's "Scope of part 2"; forward, attachments, the thread read, the sync binding and the PF-18n notification are not in it and are not findings.
How: (1) a scratch harness on the S1-S4 set-up (scratch database on :54329, every migration, `fakeMailbox`, the real AES-GCM secret box, a stub `fetch` for Gmail), dropped after; (2) an isolated copy `brk_mail` on :4472 (`PLATFORM_IDENTITY=local`), started and stopped in one command with a trap, the Owner, a Case officer and sample-solo's Owner signed in, `msg_mailbox`/`msg_email` rows written by psql. Nothing left running, no product file changed.
Paths below are under `prototype/studio/`.

## Findings

**M1 Major: more than 50 outside addresses on the parent, and the reply route answers 500.** Repro (copy :4472): a filed email to `info@` with 60 outside Cc (the sync keeps up to 500 per field, `ports/mailbox.ts` `MailboxMessage.cc`); `POST /api/platform/emails/<id>/reply {"text":"x","idempotencyKey":"w60"}` → `500 "Something went wrong on the server"`, and the log has a `ZodError` (`mailbox.cc` too_big, maximum 50). The harness gives the same answer through `MailboxReplies.reply`. With `removeCc` (also max 50) the person can send only when there are 100 or fewer addresses. Above that the thread can never get a reply, and an outside sender can cause this by adding Cc addresses. Cause: `reply.ts:80` builds Cc with no limit and passes it to `MessageSend.mailbox` (`ports/messages.ts:38` `.max(50)`). `sendAs` (`reply.ts:119`) handles only `MessageRefused`/`MessageRepeated`. Expected: never a 500. Either a 422 in words ("This email has more than 50 people on it: remove some before replying") listing the count, or the rule written down and applied before the outbox.

**M2 Major: after a disconnect and reconnect, a reply to any earlier email is a permanent 409 that tells the person to do what they already did.** Repro (harness): reply works on a filed email in `info@`; disconnect `info@` (DISCONNECTED is final, `connections.ts` header) and connect `info@` again, which makes a new CONNECTED row; reply on the earlier email → `409 MAILBOX_NOT_CONNECTED "This mailbox is not connected. Connect it again, then send."`. Cause: `reply.ts:69` uses only the row the email came through (`e.mailbox`). Expected (AG-10-62 rule 3, "A reply goes out from the address the original arrived at"): when that row is DISCONNECTED, use the firm's live CONNECTED mailbox with the same address and the same owner. If there is none, the words must not promise that reconnecting fixes it.

**m1 Minor: an idempotency key reused on another email returns the first reply's row with the new email's To and Cc.** Repro (harness): reply to email A with key `a2`, then reply to email B (`Cc new-person@other.example`) with key `a2` → `{repeated:true, outboxId:<A's row>, state:"SENT", cc:["new-person@other.example"]}`. Nothing was sent to B's people, but the answer says it was. Cause: the key `mailbox-reply:<staff>:<key>` (`reply.ts:88`) does not include the email id, and `sendAs` builds `to`/`cc` from the new request, not from the stored row. Expected: include the email id in the key, or answer 409 when a key returns a row for another email. A repeated answer carries the row's own To and Cc.

**m2 Minor: a `removeCc` entry the server cannot read is ignored without a word, so the person is still sent the email.** Repro: `removeCc:["Keep <keep@other.example>"]` → `keep@other.example` is still Cc'd and the reply is sent. `reply.ts:79` uses `normaliseAddress`, which rejects a display name, and drops the entry. Upper case and `+tag` are handled. Expected: read the entry the way the Cc list is read (`mailAddress`, as on line 76), or answer 422 naming the entry. Never send to someone the person asked to remove.

**m3 Minor: a reply to an email we sent whose first To is a colleague answers 422 "no outside address", even when an outside address is next on To.** Repro: OUTBOUND `info@` → To `a-agent@staff.example, client-a@sample.example`; reply → `422 NO_RECIPIENT`. `reply.ts:77` looks only at `toAddresses[0]`. Expected: the first outside To; the rest become Cc.

**m4 Minor (no route yet): `compose` sends MARKETING on one person's consent to any address.** Repro: person A has express email-marketing consent; `compose(owner, ownMailbox, {to:"victim@other.example", person:{FO_PERSON, A}, class:"MARKETING"})` → `QUEUED`. The gate checks consent by person and suppression by address. It never checks that the address belongs to that person (`reply.ts:43`, `consent-store.ts` `allows`). An unknown person id is SUPPRESSED NO_CONSENT (that part held). Expected: before a route is bound, take the To from the person's record, or refuse a To that is not theirs.

**m5 Minor: a `+tag` form of a suppressed address goes out on Cc.** Repro: `supp@other.example` suppressed (COMPLAINT); parent Cc `supp+1@other.example` → sent on Cc. Upper case and display-name forms are stopped. The gate matches exactly, as it does for the To in every existing sender, so this is the gate's existing rule rather than new code. Firm and staff addresses are already stripped of `+tag` here (`isFirmAddress`). Expected: decide whether the Cc check (`send/messages.ts` `ccGate`) also strips the `+tag`, as the firm-address check does. Unconfirmed: no counsel.

**m6 Minor: the References chain is at most two ids, and one header line can exceed 998 characters.** The sync stores `references: [in_reply_to]` only (`sync.ts:201`), so the "whole References chain" in S1 holds only for the fake provider's data. `gmail.ts:219` writes References on one unfolded line. With the 998-character Message-IDs that `MessageIdHeader` accepts, the harness built a 2,001-character header line (RFC 5322 §2.1.1: at most 998). Gmail's answer to that line was not tested (no live call). Expected: fold long header lines. Keep the parent's References if the full chain is promised.

**m7 Minor: text that is only spaces is sent** (`"   "` → QUEUED; `ReplyBody.text` is `min(1)` and does not trim). **m8 Minor:** cutting the subject to 200 characters can split an emoji (`reply.ts:85`; the last code unit is a lone `d83d`, which Gmail receives as U+FFFD).

**m9 Minor (latent): the route ignores whether the person may see the record.** A filed email in a firm mailbox can be answered by anyone with `agent/communication:send-email` who has its id, even with only `view.own` on the record it is filed to. The answer also shows the record's outside To and Cc. No route built today lists email ids, and the visibility check (`MailMatcher.visible`) is PF-19ms PR 1's. Expected: when PR 1 lands, the reply uses the same visibility check as the thread read.

## What held
* Cross-firm: firm B (unit harness, and sample-solo's Owner over HTTP) on firm A's email → 404 "No such email."; the adapter reads the mailbox by firm and CONNECTED (`adapter.ts`).
* A colleague's own mailbox: filed → 403 COLLEAGUE_MAILBOX in the concept's words; unfiled → 404, even for an Admin with the Unmatched key; an upper-case id behaves the same. A firm-mailbox email that is unfiled with the send key but not the Unmatched key → 404; with the Unmatched key but not the send key → 403 FORBIDDEN.
* A mailbox in FAILED status → 409 over HTTP. Mail queued and then disconnected is a counted try ("send failed: try 1 of 5", `MailboxSendRefused`), never sent by the platform address. A reply never goes by the platform adapter.
* Header injection: a hostile parent (Subject with CRLF and `Bcc:`, a Message-ID and In-Reply-To with CRLF, a Cc of `"Evil, Person" <…>\r\nBcc:` and of `x@y,evil@…`, a thread id with CRLF) → the thread id is refused when the provider message is read. The bad Cc addresses are dropped by `mailAddress`. The bad Message-IDs are dropped, so the reply goes without In-Reply-To. The subject is flattened to one line. Addresses match `EMAIL_KEPT`, so no comma or angle bracket reaches `To:`/`Cc:`. Gmail's `send` parses `MailboxOutgoing` again.
* Firm and staff spellings on To and Cc (upper case, `+tag`, display name, `INFO+desk@`, `agent+t@`) are never Cc'd. The trailing-dot form is dropped.
* Gate: a suppressed To in another case → SUPPRESSED; a suppressed Cc → the whole reply is held; MARKETING without consent → SUPPRESSED; MARKETING with Cc or an attachment → refused before anything is written.
* Idempotency: six concurrent replies with one key → 1 outbox row, 1 send, 1 `mail.sent` line. The same key again over HTTP → `repeated:true`.
* Route shapes: no session → 401; unknown or bad id → 404 (before the body is read); an extra `bcc` → 422 naming it; GET → 404. Another firm's id with a bad body → 422, the same answer as for any id, so it does not reveal that the email exists.
* Logs and audit: `mail.sent` holds ids, counts and states only (no `@`). The worker line names ids and the error class. The copy's `api.log` had no planted subject, body or address. No token was seen in any answer or log.

Verdict: fail ef3b2c89f4ea125076a8c8e07e30bdcf069b18a8

## Round 2

Head 7e87aedd4f48bcfd33feba5ce25be9bb3291d0f5, diff from ef3b2c89 only (`reply.ts`, `gmail.ts`, `ports/messages.ts`, the check). How: round 1's harness run again unchanged, plus a second scratch harness (B1-E1 below) on the same set-up (scratch database on :54329, dropped after). No copy was started this round. The PR's own `check_pf19mi_inbound.ts` was not run here: plain `tsx` cannot read its decorators in this sandbox, and the harness used `--tsconfig api/tsconfig.json`. No product file changed.

### Round 1 findings
* **M1: fixed.** 60 outside Cc → `422 TOO_MANY_CC` "This reply would copy 60 people; at most 50 can be on Cc. Remove 10 or more, then send."; with 10 removed it is QUEUED. No 500 anywhere. What is left is m11 below (Minor).
* **M2: fixed.** After a disconnect and reconnect of `info@`, the reply is QUEUED from the new row. The fallback held in every case tried:
  * the owner's own mailbox, reconnected → goes from the new personal row; a colleague with the send key → 403 COLLEAGUE_MAILBOX;
  * a personal address later connected as a *firm* mailbox → not used (owner differs): the owner gets 409, a colleague 403;
  * a firm address later connected by a colleague as their own → not used (409);
  * the same address connected in firm B → not used by firm A (409), and B on A's email → 404;
  * a FAILED row → 409 (the live-address unique index means no second live row can exist);
  * spelling: `msg_address_ok` stores addresses in lower case only, so an exact match is safe.
  What is left is m10 and m12 below.
* **m1: fixed for another email** (the key now carries the email id; A5 is a new message). **Still open for the same email:** reply with key `c2` (Cc one@, two@), then again with key `c2` and `removeCc:[one@, two@]` → `{repeated:true, same outboxId, cc:[]}`. The first send went to both people, but the answer says no one was copied. Cause: `reply.ts:143` builds `cc` from the new request, not from the stored row. Minor.
* **m2: fixed.** `"Keep <keep@other.example>"` and `SUPP+1@…` are removed; `"not an address"` → 422 naming it.
* **m3: fixed.** OUTBOUND with a colleague first on To is answered to `client-a@…`.
* **m4: closed.** MARKETING with consent, MARKETING to an unknown person, and SERVICE as a mailbox → `422 REFUSED` "… cannot be sent as a mailbox yet …", nothing written.
* **m5: unchanged** (`supp+1@` still sent on Cc). This is a question for the Lead, as the builder says.
* **m6: partly fixed.** References are folded one id a line, and the harness confirmed CRLF, LF and a space-plus-header in a reference are refused by `MailboxOutgoing` before any byte is built. Two problems are left:
  * With a 998-character Message-ID (which `MessageIdHeader` accepts), `In-Reply-To:` is 1,010 characters and the first `References:` line is 1,009.
  * **The Cc line is not folded.** 50 ordinary addresses (`person.numberNN@client-company.example`) make a 1,992-character `Cc:` line (`gmail.ts:218`, `m.cc.join(", ")`). Real mail will reach this, unlike the 998-character ids. The RFC 5322 §2.1.1 limit is 998. Gmail's answer was not tested (no live call). Minor.
  The two-id chain is unchanged (part 1's sync), as the builder says.
* **m7: fixed** (`"   "` → 422 "write something to send"). **m8: fixed** (195 × `x` + emoji → subject of 199 units, no lone surrogate).
* **m9: unchanged.** This is a question for the Lead, as the builder says.

### New
**m10 Minor: a reply queued just before a disconnect and reconnect never goes out, though the same address is live again.** Repro (harness B5):
1. Reply on a filed email in `info2@` → QUEUED.
2. Disconnect `info2@`, then connect `info2@` again (a new row).
3. Run the worker over 8 simulated days → "send failed: try 1 of 5" … "try 5 of 5: FAILED"; the outbox ends `FAILED`.

The outbox file names the old `mailboxId`, and the adapter reads only that row. The route now falls back to the live row (M2), but the worker does not, so a reply accepted with 200 is lost after the person did exactly what the 409 tells them. Expected: the worker resolves the live row the same way the route does (same firm, address and owner), or the send is refused at write time.

**m11 Minor: an email with more than 550 outside people can never be answered.** Repro (harness C1): parent with 299 outside To and 300 outside Cc (the sync keeps up to 500 per field).
* Reply → 422 "would copy 599 people … Remove 549 or more".
* `removeCc` of 500 → 422 "Remove 50 or more".
* `removeCc` of 549 → `422 INVALID removeCc: Too many items: at most 500`.

The words ask for something the same route refuses. Expected: the limit on `removeCc` covers the largest Cc the sync can store (To + Cc, 1,000). Or the 422 says plainly that this email cannot be answered here.

**m12 Minor: the 409 promises that reconnecting fixes it when it cannot.**
* B1: the firm's `info@` is disconnected, and a colleague has since connected `info@` as their own mailbox. A reply on an old firm email → 409 "Connect it again (Settings → Connections …), then send."
* B3: the same for a personal address that is now a firm mailbox.

In both cases connecting is refused with `address-in-use` (`connections.ts:177`, one live row per address). This is the same promise round 1's M2 objected to, now only in this narrower case. Expected: when another live row holds the address, the words say so ("This address is now connected as someone else's mailbox").

### What held (round 2)
* **Plain platform path:** SERVICE and TRANSACTIONAL with no mailbox are QUEUED and both reach the platform adapter. A TRANSACTIONAL with a mailbox is QUEUED, and a SERVICE with a mailbox is refused. Only callers that name a mailbox are affected; `reply.ts` is the only one in `api/src`.
* **Round 1's held cases:** header injection, firm and staff spellings, gate holds, six concurrent same-key replies → 1 row and 1 send, route shapes, firm B → 404, colleague's mail 403/404, an unfiled firm email by key, and no address or subject in the logs or the `mail.sent` audit.
* **The new 422s come after the who-may checks:** firm B with a bad body still gets the same 422 as for any id.

Verdict: pass 7e87aedd4f48bcfd33feba5ce25be9bb3291d0f5
