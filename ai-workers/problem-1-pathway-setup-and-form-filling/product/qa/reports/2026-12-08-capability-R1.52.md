# qa capability R1.52 — Connected mailbox; WhatsApp (no SMS) — 8 Dec 2026

Main 853f114043 (after #5692, PF-19mi part 3, merged 20:37 UTC). Isolated copy qa152 on :4471, PLATFORM_IDENTITY=local, live AI off, US$0. Cloud qa, Opus 5.5 medium. Main's walks: [48156013914](https://github.com/expat-ready/xpatready/actions/runs/48156013914) green.

## Verdict: Partial

The row is re-read against **P-960 (1)**: WhatsApp is Release 2 (its built code stays switched off), so only the email part and "no SMS" count. **PF-19mx** (IMAP/SMTP) is R1.52-later (P-916).

* **Clause 1 (a connected mailbox sends from the staff address and files replies on the record): not met.**
  * Inbound filing works by screen and by data.
  * A person cannot reply from the record: there is no Reply on screen (QA-926).
  * A reply sent by the API never leaves a local copy (QA-925), so no copy shows the send and the filed outbound copy.
* **Clause 2 (WhatsApp): Release 2.** It is not scored. The walk confirms that no WhatsApp page is reachable.
* **Clause 3 (no SMS anywhere): confirmed.** `MsgChannel` holds EMAIL and WHATSAPP only, and an SMS send is refused with 422.

## The walk

`prototype/studio/tests/qa/check_qa_r152_walk.ts` (Playwright and the data underneath) scored **13/16 in both runs** (`walk5.txt`, `walk6.txt`).

| Step | What a person does / what is checked | Result |
|---|---|---|
| P1 | Admin: Settings → Connections → Connect your email → Allow (test mailbox) | pass |
| P2 | An email from a lead's address is filed by rule and shown under the lead's Emails | pass |
| P3 | The owner gets a `lead-replied` notice; the bell's unread count rises | pass |
| P4 | Unmatched → Link to a prospect with "add this address"; the next email from it files itself | pass |
| P10 | Reload and Back keep the page | pass |
| P5a | A Reply on the lead's email thread | **FAIL** (QA-926) |
| P5b | API reply → outbox row and a `mail.sent` audit line | pass |
| P5c | A blank reply is refused (422) | pass |
| P6 | The reply sends and comes back filed on the lead (OUT) | **FAIL** (QA-925: QUEUED, `MailboxSendRefused NOT_SET_UP`) |
| P7 | No SMS (enum; a send is refused with 422) | pass |
| P8 | No WhatsApp page (Release 2) | pass |
| P13a | Move and Un-file by the API, with `mail.refiled` | pass |
| P13b | Move and Un-file on the screen | **FAIL** (QA-927) |
| P9 | A Case officer is refused at Connections by URL | pass |
| P11 | 400 / 1024 / 1440: no sideways scroll | pass |
| P12 | Disconnect with a confirm | pass |

Screenshots are in `2026-12-08-capability-R1.52/`.

## Suites on 853f114043 (`suites.txt`)

`check_pf19mi_inbound` 144/144, `check_pf19mc_connect` 85/85, `check_pf19m_mailbox_schema` 52/52, `check_pf19ms_browser` 45/45, all exit 0.

## What's missing for Works

1. QA-925 (runtime): give the send channel the same mailbox binding as connect and sync. That is Gmail when it is set, else the local fake.
2. QA-926 (screens): add Reply (and Forward) on the email thread. This is PF-19ms's "PR 2".
3. QA-927 (screens): add Move and Un-file on the screen.
4. Then j_52, as planned in `screens/R1.52/shape.md`.

## Question for the tech lead

On P-960 (1), should R1.52's Done when be narrowed to the email and no-SMS clauses, with WhatsApp moved to an R1.52-later row? Without that, the row cannot reach Works in Release 1.

## Also logged (CI retry passes this day)

QA-928 to QA-932 are first-try failures that passed on retry (B122 F5): PF-28 (rate this one first), PF-22s, FO-7s2, C2.12 and PF-18ns.
