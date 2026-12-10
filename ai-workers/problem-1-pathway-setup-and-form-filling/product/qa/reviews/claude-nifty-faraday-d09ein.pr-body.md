qa: capability R1.52 — Partial on main 853f114043: walk 13/16 twice (email part only, P-960 (1)); no Reply on screen, the reply never sends on local, no Move/Un-file control

Desk 7's brief for Lead 64, continued after #5692 merged. Main 853f114043; isolated copy, live AI off, US$0.

* **R1.52 Partial.**
  * Scored against P-960 (1): WhatsApp is Release 2, so the email part and "no SMS" count. PF-19mx is R1.52-later.
  * Clause 3 (no SMS) is confirmed. Clause 1 is not met.
* **Walk:** `tests/qa/check_qa_r152_walk.ts` 13/16 in two runs on 853f114043.
  * Passes: connect, filing by rule, lead-replied notice and bell, Unmatched → Link → learned address, reply API with `mail.sent`, blank refused, no SMS, no WhatsApp page, Move/Un-file API with `mail.refiled`, wrong role refused, three widths, Disconnect.
* **Suites:** pf19mi_inbound 144/144, pf19mc_connect 85/85, pf19m_mailbox_schema 52/52, pf19ms_browser 45/45.
* **Main's walks:** [48156013914](https://github.com/expat-ready/xpatready/actions/runs/48156013914), green.
* **Bugs:**
  * QA-925 (runtime, Major): on local the send channel ignores the fake mailbox. Replies stay QUEUED with `MailboxSendRefused NOT_SET_UP`.
  * QA-926 (screens, Major): no Reply on the record's email thread.
  * QA-927 (screens, Minor): no Move/Un-file control on screen.
  * QA-928 to QA-932: five CI retry passes (B122 F5). Rate PF-28 first.
* **Question for the tech lead:** should R1.52's Done when be narrowed to email and no SMS (WhatsApp to R1.52-later, per P-960 (1))?

Report: `ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reports/2026-12-08-capability-R1.52.md`

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKow2WLm7E3syarLM6eQ
