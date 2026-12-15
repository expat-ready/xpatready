# qa: GJ10 re-walked after #7146: the portal switch works by screens, QA-1265 closed (GJ10 still parts missing; 12/15)

The tech lead (Lead 3) asked for this re-walk: "Re-walk GJ10 on main now that #7146 merged; close QA-1265 on evidence in your own qa/reports file; PR; Hand-over."

- **Walk:** `check_qa_gj10_portal_screens.ts` passed **24/24 twice** on main 05413e435c, each run in a fresh isolated copy (`qa_gj10r1`, `qa_gj10r2` on :4478), live AI off, US$0.
- **c2 now walks the new screen by screens.** The Owner opens the case page's Details and turns the "Client portal" switch from Off to On. Settings › Advanced offers "Client portal for new cases". The stored value reads back on. The old c2 only looked for a switch and then turned the portal on through the API; the report quotes the old and new lines.
- **QA-1265 (Gap · Major) is closed by evidence:** the fix is #7146. The row is deleted from `qa/BUGS.md`.
- **GJ10 is still parts missing (P-606):** CP1-PORTAL-SIGN #6838 is open and CP1-PORTAL-PAY has no PR. The score stays **12/15**.

Files:
- `qa/reports/2026-12-15-gj10-rewalk-qa1265.md`
- `qa/BUGS.md` (the QA-1265 row deleted)
- `studio/tests/qa/check_qa_gj10_portal_screens.ts` (c2 only)
- this body

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKL4tn5MQ4iUmCZLNDY
