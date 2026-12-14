Title: qa: capability QA-REREAD-LEFTOVERS — QA-325 and QA-327 closed, QA-326 open with today's repro

Records, plus one qa check: `qa/BUGS.md`, `qa/BUGS-CLOSED.md`, `history/qa-bugs-closed-2026-12-14.md`, the report `qa/reports/2026-12-14-capability-reread-leftovers.md` and its outputs, this body, and a new probe `studio/tests/qa/check_qa327_barcode_block_by_screens.ts`. No app code. US$0, live AI off. Isolated copies only, never :4400.

## What
Main b98370b0e (#6976). Decisions P-1009 and P-606.
* **QA-325 closed.** Each of the five rows has a recorded gate A PASS by screens (9 Nov; C11.6 again on 18 Nov). Today the packs are green on the configured checkpoint: C6.12 24/24, C6.12-breadth 5/5, C6.13 32/32, C9.2 19/19, C11.6 14/14 (`gate-b.mjs`, exit 0). The gate A walks were not repeated today.
* **QA-327 closed.** C7.6 27/27 and C7.6-screen 8/8 pass (exit 0). The by-screens probe passes 10/10 (exit 0): the barcode form on Paper shows "Blocks: fix it" with no "Pass with a reason…" button, Ready to file is refused, and the pass route answers 409. Row C7.6 now names `no_copy`.
* **QA-326 stays open, re-dated 14 Dec.** `setup_vv_m3.ts` ran 44/46 (exit 1) after `setup_visitor_visa.ts` ran 15/15. Two lines fail: S2w (no signer line in the release check) and S7a ("Cannot PUT /api/library/fees").

## Bugs
0 Blocker · 0 Critical · 0 Major · 1 Minor open (QA-326). Nothing new.

## The tech lead's answer (Lead 9, 14 Dec)
S2w and S7a are expected failures, cited by QA-326. QA-326 is the only BUGS row naming them; the quarantine list and `tools/known-failures.tsv` name neither, so no new row is written. S7a's fix is BACKLOG R2; no backlog row names S2w.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotho9Wpyg3kbekDSpc
