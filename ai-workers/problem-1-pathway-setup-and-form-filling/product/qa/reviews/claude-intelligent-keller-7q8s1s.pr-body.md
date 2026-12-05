**qa capability R1.117 (for Lead 31): Partial — parts missing: PF-117 part 2 and part 3; no Works verdict (P-606).** Report: `product/qa/reports/2026-12-05-capability-R1.117.md`. Main tested: 2bde24aac (merge of #4951, PF-117 part 1). Isolated copy, live AI off, US$0. Duplicate check: the open qa PRs (#5219, #5044) do not touch R1.117.

* **Screens:** `/system/staff` is "Coming soon" at 400, 1024 and 1440 px; the emailed invite link opens the firm Studio's shell (new **QA-875**, UX Minor, check `tests/qa/qa_r117_qa875.ts` red 0/2).
* **Part 1, walked through the API on the copy, works:** approved-domain refusal (gmail, sub-domain), the link (look, password ≥ 12, second step, reuse 410), Resend (old link 410 replaced), Cancel (410 cancelled; twice 409), reactivate as a new hire with a fresh link, list filters and Show deactivated, double click (201 + 409, one email), only hashes stored.
* **Clauses:** 1/4 confirmed (domain refusal). 2 (deactivation destroys methods + handover), 3 (reset forces a new set-up), 4 (all audited) stay `not` until part 2.
* **Part 2 gaps seen today (stand-in):** an invited person who never opened the link signs in by email alone (200); a seeded staff member on a non-approved domain signs in (200). Both named in #4951 as part 2.
* **Suites on 2bde24aac:** check_pf117_invites 38/0 · check_pf4s_system_signin 104/104 · check_aud3_access 67/0.
* Bugs: 0 Blocker · 0 Critical · 0 Major · 1 Minor (QA-875).
* Questions for the tech lead: in the report (clause 4 kept `not`; part 2's Done when to carry a failing case for email-only sign-in).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiS1XKgQRiRCdxndsjM
