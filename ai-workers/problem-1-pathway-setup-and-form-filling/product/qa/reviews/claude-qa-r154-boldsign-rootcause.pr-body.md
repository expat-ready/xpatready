**qa capability R1.54: root cause of the walks-boldsign W2 failures**, from the recording of run #3 [47772380258](https://github.com/expat-ready/xpatready/actions/runs/47772380258) (artifact 16037954903, trace-1). Founder desk 3, for the current Lead. Records only. US$0.

* **Verdict: Partial, unchanged; no Works (P-339).** The scoring is as in #5703.
* **Root cause: the test, not our code or the sandbox.** BoldSign's Signature dialog answers "Save & use" with the toast **"Choose your signature type"**. One of four style tiles (`role=button`, aria-label "Choose font 1 of 4 for the signature text") must be picked first. j_54's driver never clicks one: it re-clicks Type, sees the name already filled, and clicks Save & use, 102 times, until its 3-minute deadline.
* **Proposed fix row FO-6jb-f2 (QA-879; FO-6ds lane; journey only):** in `signBoldSignPage`, click `getByRole("button", { name: /^Choose font 1 of \d+/i })` before Save & use. Then wait for the dialog to close, or put the toast's words in W2's detail and stop.
* **Files:**
  - `qa/reports/2026-12-07-capability-r154-boldsign-rootcause.md`
  - the R1.54 row in `qa/CAPABILITIES.md`
  - the QA-879 note in `qa/BUGS.md`

**Question for the tech lead:** should the FO-6ds lane take FO-6jb-f2 now, with run #4 dispatched only after it merges?

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowbwWoxYMtbMEH6m7T
