qa: round 15, a firm made by sign-up walked by clicks: QA-1545 Critical, QA-1547 Blocker, QA-1548 and QA-1549 Major, QA-1546 Minor confirmed; QA-1494 Major from the code; R1.19 note

**What.** Lead 21's request: walk a firm made by sign-up and a Case Manager it invited, by clicks, never a Sample person. **Everything here was seen on a local isolated copy of main 215ff1e33e, not on staging.** Live AI off, US$0.
* Report: `product/qa/reports/after-merge-2026-12-19-1051.md`.
* Walk: `prototype/studio/tests/qa/walk_selfserve_firm_1219.ts`, run twice on fresh copies; both runs confirm all eight findings.
* This branch starts from round 14's branch (#7888).

**Confirmed by clicks:**
* **QA-1545 (Critical):** the new firm never starts. Every page says "Free trial: 14 days left", yet the booking page is "not available", there is no web form, and the mailbox is refused.
* **QA-1546 (Minor):** the Owner is told "your role can't connect this mailbox".
* **QA-1548 (Major):** a won client from a hand-added lead says "cannot be opened from here", with no way on.
* **QA-1549 (Major):** Invoices has no way to make an invoice.
* **QA-1547 (Blocker):**
  * by clicks: the invited Case Manager's staff upload is refused (403, "not linked to a case user");
  * the client page's door, by API only: 409 no-case-user;
  * on this local copy the Cases page door opened the case; its refusal off a local copy is not seen here.

**From the code, to be proven by a check:**
* **QA-1494 (Major):** a refused mailbox can revoke the Google grant that a connected calendar of the same person uses (`connections.ts` `release()`).

**Records:**
* R1.19's row gets a note: the step from sign-up to trial was proven by API with the test sending the webhook, not by clicks. No score changed.
* The report lists the 96 Works rows whose evidence names no signed-up firm. No score changed.

**Where the Lead's reading differs:**
* QA-1547's Cases-page door works on a local copy.
* A signed-up firm has no web form at all, rather than a refused one.
* My round 14 web-form note was the Sample firm's form switched off, not QA-1545.

Item: none (qa). Cost: US$0, live AI off, never :4400.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQ9yXNtiFRn4ouDLcJ
