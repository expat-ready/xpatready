# Review, round 1: PR #7450 (bulk Minor lane F, messages and email)

Reviewed head: `6eb56d0d7b59ec690702b8d423190dcdfbf7f98f` (branch `claude/youthful-euler-3wgee5`), scope `git diff origin/main...6eb56d0d7b` (origin/main 236fd5dd13). Reviewer agent, fresh context, rules from root `REVIEW.md`. Not a risky PR (no money, permissions, schema, migration or CI path).

**4 Important, 3 Nit, 1 Pre-existing**

## What I ran
* `check_bulk_minor_messages_f.ts 4529 xr_studio_screens_bmf` at head: 13/13 pass. `check_bulk_minor_messages_f_panel.ts`: 4/4 pass.
* Fail-before: I put the two checks on a scratch worktree of origin/main 236fd5dd13 (outside the clone, since removed). DB check: 7 fail (QA-627, 811, 571, 915 x2, 626 x2). Panel check: 4 fail. Each row's check fails without its fix and passes with it.
* Probe (scratch, not committed): I rendered `MessagesPanel` at head with one WHATSAPP message in the query cache. Output: "Messages Emails this app sent to this person, … Booking confirmation Delivered WhatsApp to +1…0128 · Service". See I1.
* Not run: `j_48` on a live copy, `run-suites.sh --only`. The builder's PR body states both. The clone has uncommitted builder edits to the two checks (a tsconfig self-respawn in the panel check). They are not in 6eb56d0d7b and were not reviewed.

## Findings

**I1 (Important). QA-1061: the card's new words say "Emails", but the card also lists WhatsApp messages.** `web/src/modules/platform/messages/messages-panel.tsx:13-14`. The card reads `GET /platform/messages` with no channel filter (`api/src/platform/messages/staff-routes.ts:98-116`). It shows `CHANNEL.WHATSAPP` rows (`contract.ts:35`; `maskAddress` handles phone numbers). The probe above shows a WhatsApp row under "Emails this app sent to this person". On a case page with only WhatsApp messages, "No emails sent from this app yet." would also mislead. Bug class: label misstates content, the same class QA-1061 is about. This fixes the symptom (the old sentence) but repeats the cause. Fix: "Messages this app sent to this person (email and WhatsApp), from any of their leads. Emails from a connected mailbox, and replies to them, are under Emails." and "No messages sent from this app yet." Also add a WhatsApp row to the panel check.

**I2 (Important). QA-571: the old host's CANCEL carries the booking's current video link, which is now the new host's link. On a leaver hand-over it goes to a deactivated staff member.** `api/src/front-office/booking/service.ts:781` builds every host invite with `where.link`. `inviteIcs` (:1091-1096) puts it in LOCATION and DESCRIPTION. A move to another host sets the new host's link first (:655), and so does `handOverHost` (:952). Then `afterCommit` queues the old-host cancel (:731-734). So the old host's CANCEL attachment holds the new meeting link and the new time. On `handOverHost`, the old host is the leaver whose account is being deactivated. The diff's own test covers only `move` and checks no ICS content beyond METHOD and UID. Bug class: data sent to a revoked user. Fix: for `handedOn`, build the ICS with `link` null (no LOCATION, mode words only). Add a check that runs the hand-over path and asserts that the leaver's ICS has METHOD:CANCEL, the same UID and no meeting link. Sending a cancel to the leaver at all seems right to me: their calendar would otherwise keep a client meeting they no longer hold. FO-3s4 calendar sync already removes it where a calendar is connected (:736).

**I3 (Important). QA-626: an unsalted sha256 of the email address goes into the hash-chained audit line.** `api/src/platform/messages/consent/consent-store.ts:31` makes the mark. `withdraw` writes it to the audit `detail` and `after` (:112-113). The comment at :28-30 says "no address is written into the withdrawal or its audit line". But a plain sha256 of a lower-cased address can be reversed by hashing candidate addresses (the firm's own person list is enough). It is the address in another form, in a log that an erasure cannot rewrite. That breaks the "ids only, never an address" rule for audit and alert detail (SA-11-37 / BR-16, quoted at `ports/alert.ts:4-5`). The house precedent for a lookup key from an email is a keyed HMAC (`platform/identity/session/passkey-door.ts:131`). The PR body (Plan table, QA-626 row) also says the withdrawal stores "the address", which is not what the code does. Bug class: reversible pseudonym in the audit log. Fix, either of: (a) an HMAC under a stable server secret that is never rotated without a re-mark; or (b) keep the mark only on the `msg_consent_withdrawal` row and write the audit `sourceRef` as the literal `msg_address` (no value) for `via: UNSUBSCRIBE`. Correct the PR body's words. The design otherwise looks sound: old withdrawals are still found through the outbox branch, and merge's `copyConsent` copies `sourceRef`, so a merged person keeps the stop.

**I4 (Important). QA-627 leaves the code's CASL reason for service-email unsubscribe in place and now false, with the legal point unmarked.** `ports/messages.ts:129-137` and `api/src/platform/messages/channels/mailbox/reply.ts:11-13` say "a SERVICE or MARKETING email owes the one-click unsubscribe (PF-19b) … CASL reading Unconfirmed: no counsel". `mailboxRefusal` still answers a staff member who composes a SERVICE email from a mailbox with "it needs the unsubscribe link, which only the platform's address adds". After this diff that reason is false. The opposite reading may also be the right one: CASL s.6(6) exempts the listed relationship and transactional messages only from consent (s.6(1)(a)), not from the unsubscribe mechanism (s.6(2)(c), s.11). The requirements do not settle it (AG-10-22 names no headers). AGENTS rule 4 (a legal point is marked "Unconfirmed: no counsel") applies, and neither the PR body nor `unsubscribe.ts:58-60` says it. Bug class: stale rule left contradictory. Fix: state in the PR body which reading holds, marked Unconfirmed: no counsel. If service email no longer owes the headers, reword `mailboxRefusal`'s SERVICE reason and both comments (run touch-overlap on `ports/messages.ts` first). If it still owes them, keep SERVICE in `unsubscribeHeaders` and send QA-627 to the tech lead as a question.

**N1 (Nit). Rolling deploy: an old-code worker would send the old-host job to the new host as a CANCEL.** `service.ts:224`: `MailJob` is a non-strict `z.object`, so a worker still on main's code strips `hostId`. It then reads `to: "host"` + `kind: "cancelled"` as a CANCEL for `b.staffId` (the new host), with the current SEQUENCE. That removes the new host's event. Old jobs read by new code are fine (both fields fall back as documented). Bug class: payload forward-compat. Fix: give the old-host job its own `to: "old_host"`. Old code's enum then refuses it, the job retries, and new code sends it.

**N2 (Nit). QA-811's platform-account path raises the alert untested.** `send/messages.ts:359`: the check covers only the firm path. Fix: one more case in the check (a platform account send refused `PLATFORM_SEND_TRIES` times gives one `send_failed` with no `firmId`).

**N3 (Nit). The new consent query branch reads `source_ref` with no index.** `consent-store.ts:157-161` runs on every marketing email consent check. `msg_consent_withdrawal` has indexes on (firm, subject…) and (firm, withdrawn_by) only (`prisma/schema/platform-messages.prisma:242-243`). The branch range-scans all of the firm's withdrawals. Fine at Sample scale. Fix: `@@index([firmId, sourceRef])` in a later migration row.

**P1 (Pre-existing). The platform account try count ignores its update's row count.** `send/messages.ts:352` does not check `updateMany`'s count, unlike the firm path (:292-294, `counted: n.count > 0`). Two workers racing the last try can both log FAILED, and with this diff both raise `send_failed` (LogAlerts' repeat window dedupes only within one process). Bug class: unchecked update count. Log for a later row.

## Checked and fine
* QA-811 firm path: alert once per row, only from the try whose guarded update counted. An alert that cannot be raised is logged and never thrown. Detail is ids only and passes `AlertDetail`.
* QA-915: old jobs fall back to `b.personId`. After a merge, the loser row keeps its email (`mergedIntoId` only), so the mail still goes to the booker's typed address.
* QA-627: links already sent on service email still work (`find()` keeps SERVICE). j_28, j_49 and check_pf19b2_ses assert headers on marketing only and still hold.
* QA-571 same-host move: no cancel, one REQUEST (test).

## Questions (left-out work, for the Lead's X-rows)
* QA-811 also asked for "sooner" (about 22 min to Failed). This PR leaves the retry schedule as it is.
* `send_failed` is not in `deploy/cdk/lib/observability.ts:25` `ALARMED_ALERT_KINDS`, so in the cloud it is a log line nobody is paged on (same as `send_cap_reached`; founder-merged path). It needs its own row if QA-811's "a staff alert" means a page.

## Journey test (reviewer role, scored once for this check)
Scope: the one screen part, the lead page's Messages card (QA-1061). The rest is server mail with no screen. Walked as a case officer reading a lead: empty card, card with one email, card with one WhatsApp message (component rendered with each answer; no live browser walk, no axe or width run in this round). Not tested: a real screen reader, 1024/1440 px screenshots, keyboard. The change is two text lines and adds no element.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | the officer sees what the app sent |
| Next step obvious | 1 | points to the Emails card for mailbox mail |
| Plain words | ½ | "Emails" over WhatsApp rows (I1) |
| Feedback and state | 1 | states and events unchanged |
| Correct data | ½ | the card's description misstates its content (I1) |
| Error recovery | 1 | error and 404 lines unchanged |
| Accessibility and sizes | ½ | not re-run this round (text-only change) |
| Speed | 1 | static text |
| Visual quality | ½ | no screenshot this round |
| Trust and sources | ½ | the card claims emails only (I1) |

**Journey score: 7/10** (below the pass line of 8; no criterion at 0). Fix I1 first: that raises plain words, correct data and trust to 1 each (8.5).

Reviewer: Changes 6eb56d0d7b59ec690702b8d423190dcdfbf7f98f

# Round 2: diff only (`git diff 6eb56d0d7b..22f6ab1884`)

Reviewed head: `22f6ab18842809eb5bd857556c2f22cc0cc5a9d8`. I read only the commits since round 1 (baa747ffa6, 86ca402779, 2ae831c4d1, de8d38b243, bff1f77337 and the PR body and record commits).

**0 Important, 1 Nit, 0 Pre-existing (new in this round)**

## What I ran
* Database check at head on :4529 / `xr_studio_screens_bmf`, run as run-suites.sh runs it (with the api tsconfig): 12/12 pass. Panel check (`tsx studio/tests/check_bulk_minor_messages_f_panel.ts`, which re-runs itself under the web tsconfig): 5/5 pass.
* The two new assertions (no meeting link in the old host's CANCEL; audit `sourceRef` is `"msg_address"`) would fail on 6eb56d0d7b, by reading the code: there, `invite()` passed `where.link` into LOCATION and DESCRIPTION, and the audit detail held the full `msg_address:sha256:…` value.
* `git diff origin/main...22f6ab1884`: `tests/journeys/j_48.ts` is back to main. `unsubscribe.ts` differs from main only by QA-626 (the address read and the mark on the withdrawal).

## Round 1 findings
| # | Answer | Closed? |
|---|---|---|
| I1 | 2ae831c4d1: "Messages this app sent to this person, by email or WhatsApp, …" and "No messages sent from this app yet."; the panel check renders a WhatsApp row | **Closed** (`messages-panel.tsx:13-14`; check line "review I1") |
| I2 | 86ca402779: the old host's attachment is `cancelForOldHost`, built with `link` null (`service.ts:783`, :797); the check uses a Video booking with a saved link and asserts the link is in neither the old host's ICS nor their text | **Closed.** The hand-over path uses the same `afterCommit` → `runMail` code, so this check covers it, though it does not run `handOverHost` itself |
| I3 | de8d38b243: the mark stays on the withdrawal row; the audit `detail`/`after` records `"msg_address"` (`consent-store.ts:112-113`); the check reads the audit line | **Closed.** Merge's `copyConsent` goes through the same `withdraw`, so its audit line is clean too |
| I4 | bff1f77337: QA-627 taken out; code and j_48 back to main; the row is a question for the tech lead in the PR body | **Closed** (resolved by scope: nothing contradicts `mailboxRefusal` any more) |
| N1 | 86ca402779: `to: "old_host"`; old code's enum refuses it, so the job is retried and a new worker sends it | Closed |
| N2, N3 | kept with reasons (one shared `failedAlert`; the index needs a migration row) | Accepted |
| P1 | left for its own row | Accepted |

## New in this diff
**R2-N1 (Nit). The old host's CANCEL description says "Video. Your join link will follow."** `service.ts:783` passes `link` null to `inviteIcs`. For a Video booking, `meetWhere` then gives `VIDEO_WORDS.noLink` (`video/service.ts:33`) as the DESCRIPTION. That reads oddly in a cancel sent to someone no longer on the meeting. Most calendar clients drop the event by UID and never show it, so it is harmless. Bug class: wrong words in a cancel. Fix (optional): for the old-host cancel, pass the mode words alone as the description.

Nothing else found. The `old_host` branch returns early when no `hostId` is named or the booking is theirs again (`service.ts:791`). The usage-line change follows run-suites.sh's form (`tsx studio/tests/<file>`; run-suites adds `--tsconfig api`). The PR title and Touches line no longer name QA-627 or j_48.ts.

## Journey test (Messages card, re-scored on the fix)
The I1 fix raises plain words, correct data and trust to 1 each. Accessibility and sizes and visual quality stay ½: this is a text-only change, not re-walked in a browser. **Journey score: 8.5/10** (pass, no criterion at 0).

Reviewer: Approve 22f6ab18842809eb5bd857556c2f22cc0cc5a9d8
