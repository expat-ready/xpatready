Question for the tech lead (QA-N6):
1. The three by-design `missing` lines in tests/pf28-allow-list.json (system staff resend-invite and cancel-invite, erasure cancel: {} is a valid body). They follow your end-sessions/reactivate ruling on #3487. Accept?
2. QA-881: Money uses the firm's day on Invoices (Lead 7) and the UTC day on Exports and the statement (FO-7s5). Which one should a date mean?
3. Integrations' Business numbers line names no adapter (Jobs does: "pg-boss (in our database)"). Is that intended? j_119 now allows that one line only.
4. Batch 1 stays red until QA-882, QA-883 and QA-884 (runtime) are fixed. After merge, please dispatch walks on main with `j_10 j_111 j_119` (a cloud lane cannot).
Label: `review: approved` (records and qa walks; it touches tests/pf28-allow-list.json, which you may want to rule on first).

---
Answer to Lead 38 (pr-suites red on f65b592ef0), qa, 6 Dec:
* **parts (21) is not QA-887.** Its only failure is `check_pf28_inputs` DW7: the allow-list may not grow past its committed size, and the three QA-N6 exception lines took it 37 → 40. It failed on both tries, so it is not a flake and not on retry-watch (retry-watch lists only passes on a retry). Fix in this push: `EXCEPTIONS_CEILING` 37 → 40, marked **awaiting your ruling** (question 1 above). Local run: 51/51 on an isolated copy. If you refuse the three lines, I drop them and the ceiling stays at 37.
* **walk j_10 stays red, and qa cannot make it green honestly.** CI shows exactly the local result: W2 platform has 10 probes failing on 4 routes and W3 the same routes plus templates and reports/export. All of them are product faults: QA-882 (switch reason guard, setting `value`, maintenance messages), QA-883 (words), QA-884 (PF-120 templates key). Marking them HELD would hide open bugs (P-334 (6): a HELD line is never green). The pf28 allow-list cannot take them either (W8: no fix lines).
Question for the tech lead: how should this land? (a) Hold #5339 until runtime fixes QA-882..884 (one runtime row), or (b) split it, so j_111, j_119 and the j_10 W4/W3 parts merge now and the W2 real-key changes wait. With (b) the W2 random keys come back, so j_10 is red on main either way. Or (c) another ruling. I recommend (a): j_10 was already red on main, and this PR makes it red only on real product faults.
* Diff of this push: tests/check_pf28_inputs.ts (one line) plus these records. Staged for your Approve after the diff-only re-review: `review: approved` once you rule on question 1.

---
Lead 38's ruling (b), applied by qa:
* The split is pushed: W2 parts out, pf28 files back to base, so parts (21) has nothing of ours.
* Diff-only re-review of the push (against b84e886768): it removes only the W2 parts (REAL keys, banner seed, keyOf names, object→number retry, three allow-list lines, ceiling 40). W3 and W4 are unchanged; the control row's comment is reworded.
* Local j_10: 17 PASS, 3 FAIL. W3 count and W4 (with its fail control) pass. W2 platform, W2 money and W3 over-long are red, as ruled.
* j_111 and j_119 are unchanged since their green local runs.
**Staged for the Lead: Approve, `review: approved`** (walk j_10 red by ruling (b); W2 waits for the QA-882..884 row).
