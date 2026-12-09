# qa capability R1.52 re-score — 9 Dec 2026, Works

Cloud qa lane, Opus 5.5 medium, on Lead 89's answers (23:1x IST) to questions 1 and 2 of `2026-12-09-capability-R1.52.md`.
Main **9cbf6e8dd** (the merge of #6177). Isolated copy `qa152` on :4471 (`PLATFORM_IDENTITY=local`, live AI off, MailboxPort's
fake), a fresh copy for each run, stopped in the same command. Sample data only, US$0.

## Verdict
**Works (was Partial 2/3; P-339).** Founder decision **P-987** (9 Dec, which confirms P-960 (1)) takes WhatsApp out of Release 1.
Lead 89 reworded the Done when to: "A connected mailbox sends from the staff address and files replies on the record; no SMS
anywhere (WhatsApp: Release 2, P-987)". Both clauses are confirmed. No Major or Critical is open on R1.52; QA-1061 (UX Minor) is
the only open finding.

## Pack (new line on the row, Lead 89's question 2)
`tests/qa/check_qa_r152_walk.ts` (17 steps) plus `check_pf19m_mailbox_schema.ts`, `check_pf19mc_connect.ts`,
`check_pf19mc_graph.ts`, `check_pf19mi_inbound.ts`, `check_pf19ms_browser.ts`, `check_pf19ms_reply_browser.ts`,
`check_r152_send_from_staff.ts`, `check_r152f3_refile_browser.ts`.

## On GitHub's runners (P-339)
ci **main-smoke** run [48342214594](https://github.com/expat-ready/xpatready/actions/runs/48342214594) on main c084c48b8 finished
with success. All 8 suites passed in its `parts` jobs:
| Suite | Result | Job |
|---|---|---|
| check_pf19ms_browser.ts | 45/45 | 148440019187 |
| check_r152f3_refile_browser.ts | 19/19 | 148440019266 |
| check_pf19ms_reply_browser.ts | 26/26 | 148440019308 |
| check_pf19mc_connect.ts | 85/85 | 148440019380 |
| check_pf19mc_graph.ts | 62/62 | 148440019396 |
| check_pf19mi_inbound.ts | 144/144 | 148440019418 |
| check_pf19m_mailbox_schema.ts | 52/52 | 148440019504 |
| check_r152_send_from_staff.ts | 6/6 | 148440019534 |

From c084c48b8 to 9cbf6e8dd no app file changed: `git diff --stat c084c48b88 9cbf6e8dd -- …/prototype` shows only this lane's
`tests/qa/check_qa_r152_walk.ts`. main-smoke on 9cbf6e8dd
([48361918926](https://github.com/expat-ready/xpatready/actions/runs/48361918926)) finished with success. Its parts were skipped
because the change is records only, so it ran no suites of its own. The walk under `tests/qa/` is not in run-suites. It ran
here, twice, on 9cbf6e8dd.

## The walk on 9cbf6e8dd: 17/17, twice (`2026-12-09-capability-R1.52-works/walk1.txt`, `walk2.txt`)
The same steps as the first report, now with Copilot's four tightened checks from #6161:
* P5d: the same key posted twice gives one answer id, `repeated: true`, and **exactly one** `msg_outbox` row for the key.
* P5e: the Read-only person **sees the lead's thread**, Reply is `aria-disabled="true"` and reads "Your role can't send emails —
  ask a colleague."; the API answers **403**, never 404.
* P6: the lead's thread shows **both** the screen's reply ("Thank you, received. Merci — 谢谢.") and the API's ("Thank you,
  received (API)."); there are 2 OUTBOUND emails filed on the lead, and the send reached SENT.
* P13: the firm has **exactly 3** `mail.refiled` lines, and the moved email's lines are exactly `move,unfile` in order.

The 8 suites, rerun here on 9cbf6e8dd: 8/8 (52, 85, 62, 144, 45, 26, 6, 19).

## Clauses (`qa/clauses.tsv`, reseeded from the new Done when)
1. A connected mailbox sends from the staff address and files replies on the record: confirmed (P1, P2, P4, P5a–e, P6, P13; suites).
2. no SMS anywhere (WhatsApp: Release 2, P-987): confirmed (P7: MsgChannel is EMAIL,WHATSAPP and an SMS field gets 422; P8: no
   WhatsApp page reaches a person).

## Not tested
200% zoom; coverage (c8); a real Gmail or Graph mailbox (sign-in and Google's review belong to the founder).

## Questions for the Lead
None. A note: the row's name still reads "Connected mailbox; WhatsApp (no SMS)". I left it, because only the Done when was asked.
