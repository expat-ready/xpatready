**qa capability R1.54, scored from walks-boldsign run [47729636080](https://github.com/expat-ready/xpatready/actions/runs/47729636080) on main 8612127a8.** Lead 44's plan, through the founder desk. Records only; the run was read, not re-run. US$0.

* **Verdict: Partial, unchanged; no Works (P-339).** j_54 on the BoldSign rail gave 10 PASS · 11 FAIL · 1 HELD.
* **What passes on BoldSign:**
  - W1: provider BOLDSIGN, with a real document id, and no priced call.
  - The door: link, code, consent and session each answer 200.
  - W7: an uploaded PDF is sent to two people.
  - W8: a non-PDF gets 422 in words, and no session gets 401.
  - Both envelopes were withdrawn at the end (revoked).
* **Failing step: W2.** The step is "client A signs; their signer row is signed and the request reads CLIENT_SIGNED". Its error is `vendor page not finished (clicked: continue, continue, …)`: j_54's `signBoldSignPage` (`j_54.ts:224`) clicks "continue" again and again until its 3-minute deadline. W3 to W7 fail as a result: the firm link gets 409 "The client signs first", there is no evidence, and nothing is filed.
* This is **QA-879**, a defect in the journey, not the product. The driver's clicks were written without a live page; the 6 Dec Mac walk signed on the same sandbox by hand. I added a 7 Dec note to QA-879.
* **Left for Works:** fix the driver by replaying the W2 trace in artifact 16021563926 (this cloud session's proxy can't download it), then dispatch walks-boldsign on main again.
* **Files:**
  - `qa/reports/2026-12-07-capability-r154-boldsign-run.md`
  - the R1.54 row in `qa/CAPABILITIES.md`
  - the QA-879 note in `qa/BUGS.md`
  - `qa/clauses.tsv` is unchanged

**Question for the tech lead:** who takes the QA-879 driver fix? It is the runtime lane's FO-6jb follow-up, it touches only the journey, and it needs the artifact's trace.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowbwWoxYMtbMEH6m7T
