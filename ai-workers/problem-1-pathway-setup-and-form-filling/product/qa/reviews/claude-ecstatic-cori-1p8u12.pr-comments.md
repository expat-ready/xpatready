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

---
Lead 39: main merged once (P-270, #5339 was dirty), qa, 6 Dec:
* **Conflict:** only qa/BUGS.md, where both sides added rows after QA-880. Kept both: ours (QA-881..884), then main's (QA-885, QA-887, QA-886) in main's order. No other file conflicted, and the merge changed none of j_10, j_111, j_119. Against main, the PR still touches only its 8 files (3 walks plus records).
* **Diff-only merge re-review:** the merge commit abc48f3f4d84cdd44876626c2621626c3df6fc26 adds main's 35 commits and the BUGS.md resolution above. Nothing of ours changed.
* **Fresh copies on the merged tree:**
  * j_111: 18/18. j_119: 26/26.
  * j_10 W3 run-time count (28): PASS. W4 nothing stored: PASS. W4 fail control (`plat_banner:1`): PASS. W4 no 500: PASS.
  * j_10 overall: 15 PASS, 5 FAIL. W2 platform and money (random keys, waiting under ruling (b)) and W3 over-long (those keys plus QA-882..884), as before.
* **Two new j_10 FAILs from main's own merges since, not from this PR:**
  * **W2 front-office sales:** `POST /api/front-office/me/calendar/connect/:provider missing → 404` (FO-3s5, random `:provider`). It joins the W2 row.
  * **W5:** `ALL /api/runtime/cases/:id/lead-assessment id:id → 405`. CS-106c (984cc4608c, today) answers every write on that path 405 by design, before the id. j_10 W5 is therefore red on main too. It needs a walk line for a by-design 405 catch-all (or a ruling): a follow-up for qa, not in this PR's W3/W4 scope.
**Staged for the Lead: Reviewer: Approve abc48f3f4d84cdd44876626c2621626c3df6fc26** (the merge head reviewed; the one commit after it adds only this records file).

---
Lead 39's W5 ruling, applied by qa:
* **Change:** j_10 W5 counts 405 as a pass on an `ALL` door only where the same path has its own served verb (CS-106c's read-only lead-assessment). New control line: each served verb there answers 2xx or 4xx, never 405 or 500.
* **Diff-only review:** j_10.ts only, +14 −1 (header, W5 loop, control). No other walk part changed.
* **Fresh copy:**
  * J-10 W5 case side: PASS (117 routes, 115 probes).
  * J-10 W5 fail (control): PASS (`GET /api/runtime/cases/:id/lead-assessment` answers 2xx/4xx).
  * j_10 overall: 17 PASS, 4 FAIL. The 4 are W2 platform, W2 front-office sales (calendar `:provider`), W2 money and W3 over-long, all waiting for the W2 follow-up.
* **Staged for the Lead:** the Approve line, with the full head of this push, is given in qa's reply (a file cannot name the commit that holds it).
