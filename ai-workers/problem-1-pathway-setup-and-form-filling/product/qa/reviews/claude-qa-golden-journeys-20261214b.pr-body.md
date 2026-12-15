qa: golden journeys 14 Dec (b), batch 6 — GJ10 walked by screens on main dfaeb3af8b: parts missing (SIGN #6838, PAY), QA-1265; 11/15 stays

The follow-up to #7112 (merged), on the same lane branch with main merged in (not restarted). It changes qa records and adds one qa check; nothing in the app changes.

* **GJ10 "Client on the portal": parts missing.** P-606 says to score a journey only once all its parts have merged, and CP1-PORTAL-SIGN (#6838, open) and CP1-PORTAL-PAY (no PR) have not. What has merged works by screens for Client A. Signing in, the to-dos (5), the questionnaire door, Still needed updates, the document to-do leads to the case page, the password change ends the old session (401), and forgot password gives the same answer for any email. axe 0 at 375 and 1440 px, no page error, no off-plane API calls. Run on the isolated copy qa_gj10 :4478 (never :4400), US$0.
* **QA-1265 (Gap · Major):** staff have no screen for the portal switch (per case) or the firm default. The API exists (`PUT /api/platform/cases/:id/portal-switch`, `GET|PUT /api/platform/portal/default`), but `web/src` never calls it, and the Settings hub has no portal entry. This is question 3 for the tech lead. The recommendation: a switch on the case page plus a firm default in Settings › Firm.
* Evidence: `tests/qa/check_qa_gj10_portal_screens.ts` gives 23/24 twice, failing only "c2 (by screens)". `check_cp1_portal_q_browser` 18/18 on the same copy.
* Next in this lane: re-walk GJ14 after GJ14-FIX, GJ3 after QA-1263, GJ10 after QA-1265 + SIGN + PAY.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKL4tn5MQ4iUmCZLNDY
