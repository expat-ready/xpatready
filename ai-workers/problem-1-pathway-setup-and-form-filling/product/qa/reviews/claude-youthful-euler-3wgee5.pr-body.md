Title: screens: bulk Minor fixes, group F (messages and email) — QA-627, QA-811, QA-571, QA-915, QA-626, QA-1061

No migration. Live AI off, US$0.

Touches: prototype/studio/api/src/platform/messages/channels/email/unsubscribe.ts, prototype/studio/tests/journeys/j_48.ts, prototype/studio/api/src/platform/messages/send/messages.ts, prototype/studio/ports/alert.ts, prototype/studio/api/src/front-office/booking/service.ts, prototype/studio/api/src/platform/messages/consent/consent-store.ts, prototype/studio/web/src/modules/platform/messages/messages-panel.tsx, prototype/studio/tests/check_bulk_minor_messages_f.ts, prototype/studio/tests/check_bulk_minor_messages_f_panel.ts

**Bulk Minor lane F (messages and email).** Item: none (lead). The founder asked on 16 Dec for bulk PRs so the open-bug count moves. Each bug is fixed in its own commit with a check that fails before and passes after. Builders never edit qa/BUGS.md (P-314): qa closes the rows on its retest.

## Plan (step 1 map, on origin/main 236fd5dd13)
Candidates: the brief's 8 rows, plus the messages and email Minors of `qa/BUGS.md` and the close-shard TSVs (`qa/reports/2026-12-16-close-shard-{2,3,4}.tsv`, `2026-12-16-close-sweep-minors.md`). Every open PR's body (46 open PRs, REST) and the `qa/reviews/*.pr-body.md` that the 60 newest `origin/claude/*` branches change were searched for each id: none names one of the rows below. `touch-overlap.py` cannot read the open PRs through GraphQL from a cloud session, so it was run with `TOUCH_PRS` holding every open PR's files read over REST (521 lines): the Touches list above exits 0.

| Row | Still happens on main 236fd5dd13? | Fix | File(s) |
|---|---|---|---|
| QA-627 | yes: `unsubscribeHeaders` adds List-Unsubscribe to SERVICE mail | the one-click headers go on marketing email only (the only thing the click stops); links already sent keep working | `channels/email/unsubscribe.ts`, `tests/journeys/j_48.ts` (its end line said service mail carries them) |
| QA-811 | yes: the 5th refusal writes FAILED with a log line, no alert | a message that ends Failed raises one `send_failed` alert (ids only), as the daily cap raises `send_cap_reached` | `send/messages.ts`, `ports/alert.ts` |
| QA-571 | yes: `booking/service.ts` afterCommit mails the current host only | on a move that changes host, the old host gets a CANCEL email (same event, METHOD:CANCEL), the new host the REQUEST | `booking/service.ts` |
| QA-915 | yes: the mail job carries the booking id only; the person is read when it runs | the job carries the booker (person id) when it is queued; the email goes to that person | `booking/service.ts` |
| QA-626 | yes: the stop is found only through the `msg_outbox` row | the unsubscribe also writes the address on its withdrawal (`source_ref`), and the gate reads the stop from either | `consent/consent-store.ts`, `channels/email/unsubscribe.ts` |
| QA-1061 | yes: "Every email to this person" above "No messages yet." | the card says what it holds: emails sent by the platform (mailbox replies are in Emails) | `messages-panel.tsx` |

Not taken (for qa and the tech lead):
* **QA-603: already fixed on main** by bulk lane A (#7429, 78080e515d): `staff-routes.ts` reads the From back from the stored message (`check_bulk_minor_api_a.ts` QA-603). The brief's pointer (`:109`) is that fix. qa can close it on retest.
* **QA-759: already fixed on main** by bulk lane A (#7429): `check_bulk_minor_api_a.ts` QA-759.
* QA-695 (support and storage senders' own refusal checks): its file `tests/check_pf19r_every_sender.ts` is changed by the open PR #5694, so the overlap check drops it.
* QA-1306 (narrowed: the portal's "Questions? Contact <firm>." gives no way to contact): needs the firm's contact address in the public branding read (`platform/branding/images.ts`, a public answer's shape); its own row.
* QA-696 is a question for the tech lead (Ambiguity), not a fix. No other open Minor of this kind was found; lanes C (#7425) and D (#7449) name none of these rows; lanes E and G had no PR or body on origin at 23:xx IST.

## Done when; stop after 3 tries
* `tests/check_bulk_minor_messages_f.ts` exits 0 (each row's lines fail on main's code and pass here).
* `run-suites.sh --only` on the touched areas' suites exits 0 (below).
* Stop after 3 tries on any one bug, then drop it and say why here.

Mutation: QA-627 — in `channels/email/unsubscribe.ts` put back `r.class === "TRANSACTIONAL"` for `r.class !== "MARKETING"` → `check_bulk_minor_messages_f.ts` "QA-627 fail: a service email carries no unsubscribe header" fails (run: 2/3, exit 1); with the fix 3/3.

Docs read: none (no new library API)

## Explainer
What changed: small fixes to the firm's messages and email: which emails carry the one-click unsubscribe, an alert when a message ends Failed, the old host's cancel when a booking moves to another host, the booking email's person fixed when it is queued, the address-wide unsubscribe kept apart from the message row, and the Messages card's words.
Why: open Minor rows of one kind with no lane (the founder's ask of 16 Dec).
What could break: service emails' headers, the send worker's last refusal, booking moves and their emails, the marketing consent gate, the lead and person pages' Messages card.

## Checks and results
(to come)

Duplicate check: searched open PRs (46, REST), origin claude/ branches' PR bodies, `qa/BUGS.md`, the close-shard TSVs and main's code; no open PR is bulk Minor lane F or of this kind; origin/main 236fd5dd13.
