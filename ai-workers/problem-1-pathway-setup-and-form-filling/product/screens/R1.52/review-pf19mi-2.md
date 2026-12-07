# Review round 1: PF-19mi part 2 (R1.52 connected mailbox: email out from the person's own mailbox), PR #5612

Reviewed head: `ef3b2c89f4ea125076a8c8e07e30bdcf069b18a8` (branch `claude/optimistic-cerf-5gw2oq`, diff `origin/main...ef3b2c89f4`), round 1, full review under root `REVIEW.md`.
Risky PR (REVIEW.md §5): yes. It adds a new route with its own permission rules (who may send as which mailbox), and it touches personal data across firms.
Screen dimensions and journey score: **not applicable.** This is a runtime row with no screen. The walk by screens belongs to PF-19ms PR 2, so there is no journey-test score for this check.

**2 Important, 2 Nit, 1 Pre-existing**

## What was checked
* Test run: `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf19mi_inbound.ts` gave **84 passed, 0 failed**. All 20 S1-S4 lines passed, and so did I7 (no subject or body in a log or audit line).
* **Firm isolation.** Every query in `reply.ts` runs in `withFirm(ctx.firmId, …)` with `firmScope`. `adapter.ts:38` reads the mailbox with `firmScope(r.firmId, {id, status: CONNECTED})`. The worker uses `r.firmId` from the stored file, which it checks against its hash and firm (`send/messages.ts` deliverFirm). The test shows firm B getting 404 on reply and on compose (S3). No path was found where firm B can send as firm A or reply to firm A's mail.
* **Who may send.** A colleague's personal mailbox gets 403 with Lead 44's words (#5482 answer 3), and its unfiled mail gets 404 even to an Admin. A firm mailbox needs `agent/communication:send-email`. A mailbox that is not CONNECTED gets 409. Each of these has a passing test. The Unmatched-key branch is the exception: see finding 2.
* **Consent gate.**
  * The To and every Cc are checked when the message is written (`ccGate`) and again in the worker.
  * MARKETING with a Cc is refused before anything is written (`mailboxRefusal`).
  * The To's `consentId` is kept, because `ccGate` returns the first decision and the worker writes `decision.consentId`.
  * A Cc suppressed after the write is stopped by the worker.
* **Header injection.**
  * `MessageIdHeader` (`^<[!-;=?-~]+>$`) blocks any line break in In-Reply-To and References, both in the outbox schema and in the port.
  * `ProviderId` holds `threadId` to printable characters only.
  * Cc addresses are normalised by `render`, then parsed again as `MailboxAddress` in `gmail.send`.
  * The subject is held to one line (`Words`, and the control-character strip in `reply.ts`).
  * `gmail.send` now re-parses its whole input (`MailboxOutgoing.parse`). S4 fail proves a CRLF never reaches Gmail.
* **Tokens and logs.** `MailboxSendRefused` carries only a code. The worker logs `e.name` only. The `mail.sent` audit line carries ids, class, state and a Cc count, with no address, subject or body (S3 and I7 pass).
* **Idempotency.** The key is scoped `mailbox-reply:<staff>:<key>`. When `MessageRepeated` fires, the transaction runs once more and returns the first row, and no audit line is written for a repeat. S2 shows the same key twice gives one message.
* **No `mailbox`, no change.** `mailboxRefusal` returns null and `ccGate([])` returns the To's own decision. `render` adds no field, so the stored file and its hash are byte-identical. S4's last line shows the platform adapter is still used.

## Findings

1. **Important: broken rule, unsubscribe missing on marketing mail sent as a mailbox.**
   * Where: `studio/ports/messages.ts:95-101` (`mailboxRefusal`) and `studio/api/src/platform/messages/channels/mailbox/adapter.ts:44-46`. The test that asserts the behaviour is `studio/tests/check_pf19mi_inbound.ts:414` (S2 pass).
   * The problem: PF-19b's row requires "one-click unsubscribe (List-Unsubscribe and List-Unsubscribe-Post) on marketing and service mail". The SES adapter adds those headers through `unsubscribeHeaders` (`channels/email/ses.ts:53`). The mailbox path sends only `To`, `Cc`, `Subject`, the threading headers and the plain text, so it never adds them. It also drops the layout's "Sent by <firm>" line, which lives only in the HTML.
   * Why it is open now: `mailboxRefusal` accepts SERVICE and MARKETING, and `compose` and `MessagePort.send({mailbox})` are callable by any module. S2 pass at test line 414 asserts that MARKETING as the mailbox **is sent**, so the gap is tested in as intended behaviour. An email that may count as a commercial message under Canada's anti-spam law (CASL) goes out with no unsubscribe mechanism (Unconfirmed: no counsel).
   * Fix, either of these:
     * (a) `mailboxRefusal` refuses any class other than TRANSACTIONAL ("a message sent as a mailbox is a person's own email: transactional only, for now"). Then S2 changes to "MARKETING as the mailbox → refused before anything is written", and "without consent → blocked" stays proved at the gate by the existing MARKETING-without-consent line, or by this refusal.
     * (b) `MailboxOutgoing` carries `list_unsubscribe` from `unsubscribeHeaders`, `gmail.send` writes both headers, and S4 asserts them for MARKETING and their absence for TRANSACTIONAL.
     * Option (a) is the smaller change. It also keeps the unbuilt PF-19ad check out of a new marketing path (see Pre-existing 5).

2. **Important: a permission check with no test (untested authorisation branch).**
   * Where: `studio/api/src/platform/messages/channels/mailbox/reply.ts:73`, the clause `e.mailbox.ownerStaffId === null && !ctx.keys.includes(RESOLVE_UNMATCHED_KEY)`. It gives 404 for an unfiled email in a firm mailbox when the person lacks the Unmatched key.
   * The problem: no S-line replies to an unfiled **firm-mailbox** email.
     * `noKeyCtx` and `sendCtx` only reply to `parent`, which is filed.
     * The 404 line (`check_pf19mi_inbound.ts:445`) covers a colleague's personal mailbox, which goes through the `colleagues` clause.
     * Deleting the Unmatched-key clause leaves all 84 lines passing. An Agent who has send-email but not the Unmatched key could then reply to firm mail nobody filed, and learn its addresses from the response's `to` and `cc`.
   * Why it is Important: the code comment (reply.ts header), the MODULE row and the task brief all claim this gate. This is a risky PR (§5), and the claim is not proved.
   * Fix: add an S3 fail line. Use an unfiled email in `INFO_A` and a ctx with `SEND_EMAIL_KEY` but without `RESOLVE_UNMATCHED_KEY`; expect 404 and nothing sent. Add the matching pass: the same email with both keys is sent.

3. **Nit: the References chain cut drops the wrong end (off-by-end).**
   * Where: `reply.ts:82`, `.slice(-50)`.
   * The problem: this keeps the newest 50 and drops the thread's first Message-ID. RFC 5322 §3.6.4's guidance is to keep the first and the most recent. Threading still works through In-Reply-To and `threadId`.
   * Fix: keep `refs[0]` plus the last 49.

4. **Nit: the fake gate differs from the real one (fake/real drift).**
   * Where: `studio/ports/messages.ts:210` (`fakeMessages`).
   * The problem: it passes each raw Cc to `consent.allows` without `normaliseAddress`, and it does not stop at the first refusal the same way `Messages.ccGate` does (it keeps looping on `d.allowed`). A suppressed address given in another spelling would pass in the fake and be stopped in the adapter.
   * Fix: normalise each Cc as `ccGate` does.

5. **Pre-existing: no check that a marketing address belongs to its subject (missing ownership check).**
   * PF-19ad ("a MARKETING send's address must belong to its subject … before any row that sends MARKETING") is not built. The gate checks the subject's consent but not that the To is that person's address. This applies to the platform path too, so this diff did not cause it.
   * It matters here only if finding 1 is fixed by option (b), which would add a second MARKETING path. Logged for the Lead.

## Questions (left-out work, P-582)
* **Record visibility on reply.** `reply()` checks the mailbox and the send key, not whether the person may see the record the email is filed to. The front office has per-record visibility (`sees`/`visibilityOf`, used by `staff-routes.ts`). The thread read in PF-19ms PR 1 will need the same rule; the reply should follow whatever that read decides. Recommendation: put an X-row or a note on PF-19ms PR 1 so the reply route uses the same visibility check as the thread read.
* **PF-18n notification** to the record's owner is still not built, as the PR's own Question 1 says. Agree that it goes with PF-19ms PR 1.
* **Daily cap.** The firm's daily send counter counts one per message, not one per recipient, so Cc recipients are not counted. That is fine for a reply. If bulk use ever comes through `compose`, the Lead should decide whether Cc counts.

## Deviations, judged
* A reply as TRANSACTIONAL (suppression only): accepted. It answers the person's own email, and no unsubscribe header is owed on transactional mail. The PR labels it Unconfirmed: no counsel.
* No `msg_email` write at send, with the sync as the one writer: accepted. S1 pass proves the sent copy files to the parent's record by thread.
* Files outside the brief's touch list: accepted. The row's own words need the port, the gate and the registration.

Verdict: Changes ef3b2c89f4ea125076a8c8e07e30bdcf069b18a8
