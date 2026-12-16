# Break report: PF-19mi-2b (R1.52 connected mailbox: mailbox reply hardening), round 1

**Under test:** branch `claude/optimistic-cerf-5gw2oq`, head `5f35f3dc0dec44156cb5d433c4573aa612173850` (local). Scope: the PR body's (`product/qa/reviews/claude-optimistic-cerf-5gw2oq.pr-body.md`), meaning record visibility on `POST /api/platform/emails/:id/reply`, +tag suppression on mailbox sends, and the review leftovers (Nit A, Nit B, m10, m11, m12). Forward, attachments, screens and the PF-18n notification were not checked.

**How:** the commit's own studio tree was exported with `git archive` to the scratchpad. The branch moved to `eb9b27891b` while this ran, so the working tree was not the commit under test. The tests were run there:
* `check_pf19mi_inbound.ts`: 102 passed, 0 failed.
* A scratch harness modelled on it ran `MailboxReplies` and `Messages` with the real `FrontOfficeMailMatcher` and `ConsentStore`, the fake mailbox and fake jobs, on its own database `xr_studio_brk2b_<pid>` on 127.0.0.1:54329. That database was dropped afterwards, along with one left by a failed first start (`xr_studio_pf19mi_24292`).

No isolated copy was started, because `isolated.sh` runs the working tree, which is `eb9b27891b` and not the commit under test. Nothing was left running and no product file was changed. Staff ids are random; "S1/S2" are two staff members, "send" means `agent/communication:send-email`, "view.all" means `agent/prospect:view.all`, "assign" means `agent/prospect:assign`, and "show" means `agent/prospect:show`.

## Findings

### Blocker
None.

### Major
None.

### Minor
**m1. `visible` does not ask the reads' own route key (`agent/prospect:show`).**
* **Repro:** S1 has the send key and view.all but not show, and "everyone sees all" is on (the default). S1 replies to a firm-mailbox email filed to S2's prospect. The answer is `200 QUEUED` with the To and Cc shown. `GET /api/front-office/prospects/:id` refuses the same person, because it requires `agent/prospect:show` (`api/src/front-office/sales/routes.ts:91,115`).
* **Cause:** `api/src/front-office/mail-match/matcher.ts:56-57` (at 5f35f3dc) checks only the own-vs-all rule. The port's doc says "the same as its read" (`ports/mail-match.ts`, `visible`), and that claim does not hold.
* **Why Minor:** no starter role can reach it today. Every role with send-email also has show (`prisma/migrations/20261114015002_pf3_platform_tables/migration.sql:661-664, 970-975`), and role keys are not editable per firm.
* **Expected:** `visible` is false without show.
* **Note:** the later commit `eb9b27891b` (review round 1) adds this check. It is not the commit under test.

**m2. The compose route's 409 still promises "Connect it again" when the address now belongs to another mailbox.**
* **Repro:** the firm mailbox `info@` is disconnected and the same address is reconnected as S2's own mailbox.
  * On compose from the old row, S2 (with send) gets `409 MAILBOX_NOT_CONNECTED` "…Connect it again…", which cannot work.
  * On reply, the same person gets `409 MAILBOX_ADDRESS_ELSEWHERE`.
* **Cause:** `api/src/platform/messages/channels/mailbox/reply.ts:135` calls `mayUse(ctx, m)` without the address, so the m12 branch (`reply.ts:74-79`) is never reached from compose.
* **Expected:** the same truthful 409 on both routes. The other option is for the PR to say the fix covers reply only.

**m3. A suppression stored in tagged form does not cover the same person's plain or other-tag address.**
* **Repro:** `tagged+news@sample.example` is suppressed (COMPLAINT). Replies to `tagged@sample.example` and to `tagged+other@sample.example` are both `QUEUED`.
* **Cause:** `ports/messages.ts:97-105` strips the tag from outgoing addresses only and never compares against the suppressed address's plain form.
* **Expected:** this is not in the Done when, which covers only the outgoing tag, so it is recorded rather than failed. The Lead's words, "a person on the do-not-email list could still be reached at `name+anything@`", cover this case too when the list holds the tagged form. It belongs with the PR's Question 1 (the +tag rule for every sender).

## What held
**Visibility** (`reply.ts:97-100` together with `matcher.ts`, at 5f35f3dc):
* Prospects:
  * S1 (send only) on S2's prospect gets 404.
  * With view.all and everyone-sees-all on, the reply is answered.
  * With everyone-sees-all off and view.all, the answer is 404, and an Admin with every key also gets 404 (no role sees all, QA-477).
  * An unassigned prospect, or one whose owner is deactivated, gets 404 even with assign. This matches `Prospects.seer`.
* Leads:
  * Another person's lead gets 404 and the person's own lead gets 200.
  * An unassigned lead gets 404 with send only and 200 with assign or view.all, even when everyone-sees-all is off.
  * A lead whose owner is deactivated gets 404 with send only and 200 with assign. This matches `Leads.visible`.
* Ids, firms and record kinds:
  * An upper-case email id gives the same answers as the lower-case id.
  * An email in firm A filed to firm B's prospect id gets 404 for an Admin with every key.
  * Firm B's Admin on firm A's email gets 404.
  * The filed kind `case`, which no module owns, gets 404 for an Admin.
  * An upper-case `filedKind` is refused by the database check.
* Order of answers:
  * The answers do not leak whether a record exists. A firm email without the send key gets 404 when its record is not visible and 403 `FORBIDDEN` only when it is visible.
  * A colleague's own-mailbox email gets 404 when its record is not visible and 403 `COLLEAGUE_MAILBOX` only when it is visible.
  * A record that is not visible gets 404 before the 409, so a disconnected mailbox reveals nothing.
* **Own-mailbox exemption (the stated deviation):**
  * S1 can answer an email in their own mailbox that is filed to S2's prospect, or to the kind `case`.
  * The reply shows only that email's own To and Cc, which S1 already holds, so it is not exploitable.
  * The exemption keys on the mailbox's owner (`reply.ts:97`), not the record's owner, and a colleague gets 403 or 404 as above.
* **Repeat after losing sight:** a repeat with the same key after the prospect is reassigned gets 404. The repeat is not used to get around the check.

**+tag** (`ports/messages.ts:97-105`; `send/messages.ts`, at write and in the worker):
* Refused with `SUPPRESSED: COMPLAINT`, nothing sent:
  * `supp+a+b@`, `supp+@` and a full-width `supp＋1@` (NFKC turns it into `+`) as the To;
  * `supp+z@` as a second outside To, which becomes a Cc;
  * compose to `supp+c@`.
* Case and display names: upper case and the `<…>` form are reduced to the kept form (`["supp+y@…","supp@…"]`). A display name or a quoted local part cannot be stored (the `msg_email` check constraints) and is not accepted by `normaliseAddress`, the same as before this change.
* `@sample+x.example` (a + in the domain) is not an address, so the reply gets 422 NO_RECIPIENT.
* A To whose plain address is suppressed after the write: QUEUED at write, then SUPPRESSED in the worker, 0 sent.

**Leftovers:**
* Repeats (Nit B, `reply.ts:162`, `storedRecipients`): a repeat of a SUPPRESSED first send with one Cc removed answers the stored Cc (both people). The file is written for suppressed rows too.
* `liveMailbox` (m10, `adapter.ts:30-49`):
  * A reply queued from S1's own mailbox, after that mailbox is disconnected and the address is reconnected as S2's own, is not sent from S2's mailbox. It ends FAILED "send failed" after its counted tries, with 0 sent.
  * Firm B could not take the same address, and `firmScope` keeps the lookup to the firm in any case.
* `MAILBOX_ADDRESS_ELSEWHERE` (m12): the wording names no one. A person without the send key gets 403 `FORBIDDEN` before it, and a person who cannot see the record gets 404 before it.
* removeCc (m11): 1,000 addresses fit the 5 MB body limit.
* Gmail folding (Nit A):
  * The message had two 270-character To addresses, 50 long Cc addresses and a 985-character In-Reply-To. It also had 50 References of 985 characters and a 190-character non-ASCII subject.
  * The longest header line was 998 characters and no line was over 998.
  * A stored Message-ID of 986 or more characters is dropped from In-Reply-To and References (`reply.ts` safeParse) instead of failing the send.

Verdict: pass 5f35f3dc0dec44156cb5d433c4573aa612173850
