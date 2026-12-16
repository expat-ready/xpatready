Title: screens: bulk Minor fixes, group F (messages and email) — QA-811, QA-571, QA-915, QA-626, QA-1061

No migration. Live AI off, US$0.

Touches: prototype/studio/api/src/platform/messages/channels/email/unsubscribe.ts, prototype/studio/api/src/platform/messages/send/messages.ts, prototype/studio/ports/alert.ts, prototype/studio/api/src/front-office/booking/service.ts, prototype/studio/api/src/platform/messages/consent/consent-store.ts, prototype/studio/web/src/modules/platform/messages/messages-panel.tsx, prototype/studio/tests/check_bulk_minor_messages_f.ts, prototype/studio/tests/check_bulk_minor_messages_f_panel.ts, prototype/studio/api/src/platform/MODULE.rows/BULK-MINOR-F.md, prototype/studio/api/src/front-office/MODULE.rows/BULK-MINOR-F.md

**Bulk Minor lane F (messages and email).** Item: none (lead). The founder asked on 16 Dec for bulk PRs so the open-bug count moves. Each bug is fixed in its own commit with a check that fails before and passes after. Builders never edit qa/BUGS.md (P-314): qa closes the rows on its retest.

## Plan (step 1 map, on origin/main 236fd5dd13)
Candidates: the brief's 8 rows, plus the messages and email Minors of `qa/BUGS.md` and the close-shard TSVs (`qa/reports/2026-12-16-close-shard-{2,3,4}.tsv`, `2026-12-16-close-sweep-minors.md`). Every open PR's body (46 open PRs, REST) and the `qa/reviews/*.pr-body.md` that the 60 newest `origin/claude/*` branches change were searched for each id: none names one of the rows below. `touch-overlap.py` cannot read the open PRs through GraphQL from a cloud session, so it was run with `TOUCH_PRS` holding every open PR's files read over REST (521 lines): the Touches list above exits 0.

| Row | Still happens on main 236fd5dd13? | Fix | File(s) |
|---|---|---|---|
| QA-811 | yes: the 5th refusal writes FAILED with a log line, no alert | a message that ends Failed raises one `send_failed` alert (ids only), as the daily cap raises `send_cap_reached` | `send/messages.ts`, `ports/alert.ts` |
| QA-571 | yes: `booking/service.ts` afterCommit mails the current host only | on a move or a hand-over that changes host, the old host gets one email "Consultation moved to another host" with the event's CANCEL (same UID, no meeting link: the link is the new host's); the new host keeps the REQUEST. The job is its own recipient, `to: "old_host"` | `booking/service.ts` |
| QA-915 | yes: the mail job carries the booking id only; the person is read when it runs | the job carries the booker (person id) when it is queued; the email goes to that person | `booking/service.ts` |
| QA-626 | yes: the stop is found only through the `msg_outbox` row | the unsubscribe also writes a mark of the address (`msg_address:sha256:<hex>`) as its withdrawal's `source_ref`, and the gate reads the stop from the mark or, for older withdrawals, through the outbox row as before. The mark is treated as the address itself: it stays on the withdrawal row and the audit line records only `msg_address` | `consent/consent-store.ts`, `channels/email/unsubscribe.ts` |
| QA-1061 | yes: "Every email to this person" above "No messages yet." | the card says what it holds: "Messages this app sent to this person, by email or WhatsApp, from any of their leads. Emails from a connected mailbox, and replies to them, are under Emails."; empty: "No messages sent from this app yet." | `messages-panel.tsx` |

Not taken (for qa and the tech lead):
* **Question for the tech lead: QA-627** (service email carries List-Unsubscribe, but the click stops marketing only). Built in round 0, taken out in round 1 (review I4): CASL s.6(6) lifts the consent rule for those messages but perhaps not the unsubscribe duty of s.6(2)(c) and s.11, and `ports/messages.ts:129-137`, `mailbox/reply.ts:11-13` and the mailbox refusal say a service email owes the one-click unsubscribe. Unconfirmed: no counsel. Recommendation: keep the headers (the safer reading) and change the unsubscribe page's words for a service email's link to say what it stops; or the founder rules that service email owes none. The code is as on main.
* **QA-603: already fixed on main** by bulk lane A (#7429, 78080e515d): `staff-routes.ts` reads the From back from the stored message (`check_bulk_minor_api_a.ts` QA-603). The brief's pointer (`:109`) is that fix. qa can close it on retest.
* **QA-759: already fixed on main** by bulk lane A (#7429): `check_bulk_minor_api_a.ts` QA-759.
* QA-695 (support and storage senders' own refusal checks): its file `tests/check_pf19r_every_sender.ts` is changed by the open PR #5694, so the overlap check drops it.
* QA-1306 (narrowed: the portal's "Questions? Contact <firm>." gives no way to contact): needs the firm's contact address in the public branding read (`platform/branding/images.ts`, a public answer's shape); its own row.
* QA-696 is a question for the tech lead (Ambiguity), not a fix. No other open Minor of this kind was found; lanes C (#7425) and D (#7449) name none of these rows; lanes E and G had no PR or body on origin at 23:xx IST.

## Done when; stop after 3 tries
* `tests/check_bulk_minor_messages_f.ts` exits 0 (each row's lines fail on main's code and pass here) and `tests/check_bulk_minor_messages_f_panel.ts` exits 0 (QA-1061).
* `run-suites.sh --only` on the touched areas' suites exits 0 (below).
* Stop after 3 tries on any one bug, then drop it and say why here.

Mutation: QA-915 — in `booking/service.ts` afterCommit take the booker out of the person's mail job (`, to, ...(to === "person" && b.personId ? { personId: b.personId } : {}) }` → `, to }`) → `check_bulk_minor_messages_f.ts` fails its two QA-915 lines (run: 10/12, exit 1); put back: 12/12.

Docs read: none (no new library API)

## Explainer
What changed: small fixes to the firm's messages and email: an alert when a message ends Failed, the old host's cancel when a booking moves to another host, the booking email's person fixed when it is queued, the address-wide unsubscribe kept apart from the message row, and the Messages card's words.
Why: open Minor rows of one kind with no lane (the founder's ask of 16 Dec).
What could break: the send worker's last refusal, booking moves and their emails, the marketing consent gate, the lead and person pages' Messages card.

## Checks and results
All on this cloud lane's own copies (never :4400), live AI off, 16 Dec.
* Each fix's check fails without it and passes with it (each code file put back to main's, or the previous commit's for the review fixes, the check run, then restored): QA-811 4/5 on main's `send/messages.ts`; QA-571 and QA-915 7/10 on main's `booking/service.ts`; QA-571's no-link line (review I2) 13/14 on the round-0 code; QA-626 11/13 on main's `consent-store.ts` and `unsubscribe.ts`, its audit line (review I3) 14/15 on the round-0 code; QA-1061 0/4 on main's `messages-panel.tsx`. The reviewer re-ran both checks on a scratch worktree of main 236fd5dd13: every row's lines fail there.
* `run-suites.sh --only` on the touched areas, 22 suites, exit 0 on 330c6d1b74 (`--changed` picks every suite, as `ports/alert.ts` is a shared port; these were picked by the files they import: messages, consent, unsubscribe, booking, alerts, the panel; the PR's GitHub check runs the rest): check_bulk_minor_messages_f 12/12, check_bulk_minor_messages_f_panel 5/5, check_bulk_minor_api_a 16/16, check_fo3_booking 133, check_fo3pa_public_answers 45, check_fo3s4_calendar_sync 70, check_fo3vr_visibility 24, check_fo9b_phone_doors 26, check_pf12b_bypass_audit 70, check_pf18a_notifications 72, check_pf19b2_ses 46, check_pf19b3_delivery 24, check_pf19b3_panel_browser 24/24, check_pf19b_mail 29, check_pf19b_sending 42, check_pf19p_platform_mail 68, check_pf19r_every_sender 23, check_pf19r_senders 27, check_pf23_observability 101/101, check_pf5v_signup_mail 28, check_qa518_unsubscribe_address 22, check_qa808_merged_messages 15/15 (each 0 failed).
* `npm run typecheck`: no new type errors (15 known, 0 new). `count-any.mjs --against origin/main`: 413, the same as the base. `graph.mjs --check`: exit 0. eslint on every touched file: exit 0.
* `module-cards.py pr` fails on main's own `MODULE.cases.md` (41 lines; the open #6958 fixes it), not on this change; the two card row files name the new checks.
* Walk: the one screen change is the Messages card's two lines; `check_pf19b3_panel_browser.ts` (24/24) walks the lead page's card at 1440 px, and the panel check renders it empty, with a WhatsApp message, and on the person and case views. The API and job changes have no screen.

## Review
* Round 1 (`6eb56d0d7b`): Changes, 4 Important, 3 Nit, 1 Pre-existing (`qa/reviews/claude-youthful-euler-3wgee5.review.md`).
  * I1 (the card's words said emails, but it lists WhatsApp too): fixed in 2ae831c4d1 ("Messages this app sent to this person, by email or WhatsApp, …"; the panel check adds a WhatsApp row).
  * I2 (the old host's cancel carried the new meeting link; on a hand-over, to a leaver): fixed in 86ca402779 (the old host's CANCEL is built with no link; a Video booking with a saved link in the check). The leaver still gets the cancel, which the reviewer agreed is right.
  * I3 (an unsalted hash of the address reached the audit line): fixed in de8d38b243 (the mark stays on the withdrawal row only; the audit line records `msg_address`; the comment and this body no longer say the mark is not personal data).
  * I4 (QA-627 rests on an unsettled CASL reading, and comments and the mailbox refusal still say service email owes the unsubscribe): QA-627 taken out in bff1f77337 (code and `j_48.ts` as on main) and put to the tech lead as a question above.
  * N1 (a worker on older code would send the old-host job to the new host): fixed in 86ca402779 (`to: "old_host"`, which older code refuses, so the job waits for a new worker).
  * N2 (the platform account path's alert has no test case): kept: both paths call the one `failedAlert`; a platform account send needs the platform bypass set-up of `check_pf19p_platform_mail.ts`, a file this PR does not touch. Said here for qa.
  * N3 (no index on `source_ref`): kept for a later migration row (`@@index([firmId, sourceRef])` on msg_consent_withdrawal); fine at Sample scale; this PR has no migration.
  * Pre-existing P1 (the platform account try count does not check its update's row count, so two racing workers could both write FAILED and both raise `send_failed`): left; recommendation: its own row.
* Round 2 (`22f6ab1884`): **Approve**; every round 1 finding closed; 1 new Nit, R2-N1 (the old host's cancel of a Video booking says "Your join link will follow." in its calendar description): kept, as any code push now needs another round; a one-line follow-up (the old-host cancel with the mode words only). Journey score 8.5/10.
* Left for the tech lead (reviewer): QA-811 also asked for Failed "sooner"; the retry schedule (QA-601's 2, 4, 8, 16 minutes) is unchanged. `send_failed` is not among the kinds that page in the cloud (`deploy/cdk/lib/observability.ts:25`, a founder-merged path), as `send_cap_reached` is not: an alarm for it is a deploy row.

Duplicate check: searched open PRs (46, REST), origin claude/ branches' PR bodies, `qa/BUGS.md`, the close-shard TSVs and main's code; no open PR is bulk Minor lane F or of this kind; origin/main 236fd5dd13.
