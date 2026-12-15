# qa capability QA-REREAD-LEFTOVERS: QA-325 and QA-327 closed, QA-326 stays open with today's repro. 14 Dec 2026

Mode: `capability QA-REREAD-LEFTOVERS` (the tech lead's row; P-1009, P-606). Main **b98370b0e** (#6976). qa lane, cloud copy, branch `claude/determined-wright-1xgb3c`. Isolated copies only (:4471-:4475), never :4400; live AI off; US$0. No app code changed.

## Verdict
| Row | Re-read today | Evidence (exit code) | Result |
|---|---|---|---|
| QA-325 Gap · Minor (gate A walks for C3.16, C6.13, C9.2, C6.12, C11.6) | Records + packs on main's head | gate-b.mjs on the configured checkpoint: C6.12 24/24, C6.12-breadth 5/5, C6.13 32/32, C9.2 19/19, C11.6 14/14, **exit 0** | **Closed** |
| QA-326 Bug · Minor (`setup_vv_m3.ts` 44/46) | Re-run on a fresh copy | `setup_visitor_visa.ts` 15/15 exit 0, then `setup_vv_m3.ts` **44/46, exit 1** (S2w, S7a) | **Open, re-dated 14 Dec** |
| QA-327 Gap · Minor (C7.6: barcode on Paper; its block refuses a pass; `no_copy` in the row) | Pack + qa's own by-screens probe | C7.6 27/27, C7.6-screen 8/8 (exit 0); `tests/qa/check_qa327_barcode_block_by_screens.ts` **10/10, exit 0** | **Closed** |

## QA-325
The row records a gap in the evidence, not a product fault (Lead 40, 9 Nov): five rows moved to Works without gate A's walk to the next capability's first step. Each part has since been walked by screens and passed:
* C3.16: 9 Nov, to C1.3's first step (`2026-11-09-c316.md`).
* C11.6, C6.12, C9.2: 9 Nov (`2026-11-09-gate-a-walks.md`, fresh reader on Opus). C11.6 was walked again on 18 Nov to C7.7's first step (`2026-11-18-after-merge.md`).
* C6.13: 9 Nov, after #1421 fixed QA-329 (`2026-11-09-c613.md`).
The row stayed open only because nobody closed it. On main's head today, every pack of the four runtime rows is green on fresh isolated copies of the configured checkpoint. Output: `2026-12-14-capability-reread-leftovers/gate-b-packs.txt`. The command was `GATE_B_PORT=4472 GATE_B_NAME=qa_gb GATE_B_DATA=checkpoint GATE_B_NO_DIFF=1 node studio/tools/gate-b.mjs --title "qa: C6.12 C6.13 C9.2 C11.6 C7.6" --kind code`, and it ended "Gate B: passed", exit 0.
**Limit, said plainly:** the gate A walks were not repeated by screens today. C3.16's pack was not re-run (a setup row, not named by the leftovers).

## QA-326 (stays open)
Today's repro on a fresh copy `qa_vvm3` (:4471), on main b98370b0e:
* `tsx studio/tests/runtime/setup_visitor_visa.ts 4471 xr_studio_qa_vvm3`: 15/15, exit 0.
* `tsx studio/acceptance/lib/setup_vv_m3.ts 4471 xr_studio_qa_vvm3`: **44/46, exit 1**.
  * FAIL **S2w** (G8): the only IMM 5476 line from the release check is the Forms warning "Not decided yet (from an earlier release): 7 form fields …". It has no line about a missing signer.
  * FAIL **S7a** (W4, C6.12): "Cannot PUT /api/library/fees". `api/src` has no `library/fees` route today.
* Output: `2026-12-14-capability-reread-leftovers/setup-vv-m3.txt`. The gate-b packs on the checkpoint skip this set-up, so today's C6.12 and C7.6 greens do not depend on it.

## QA-327
* (1) **A barcode form on Paper.** `acceptance/C7.6.test.ts` switches IMM 5257 to Paper with a written reason (`asPaper`). C7.6-6 shows it blocks with no validated copy read back.
* (2) **The block cannot be passed.** C7.6-6b: the pass route answers 409 and nothing is recorded. The pack ran 27/27, exit 0, today.
* (3) **The row's words.** Row C7.6 in `qa/CAPABILITIES.md` now names the `no_copy` warning.
* **By screens (qa's own probe, new):** `studio/tests/qa/check_qa327_barcode_block_by_screens.ts` on copy `qa_327` (:4475), configured checkpoint, case officer, 1440 px, headless. It ran twice, 10/10 exit 0 both times. Output: `2026-12-14-capability-reread-leftovers/qa327-probe.txt`. The Ready to file panel shows "Blocks: fix it · IMM 5257 for Sample Client A: no validated copy read back for today's facts…". That line has **no** "Pass with a reason…" button, while the 22 other lines each have one. Pressing Ready to file is refused, and the filing stays Not started. Underneath, `/prepare` has `barcode_not_validated` naming IMM 5257. Screenshots `01b-barcode-block-line-1440.png` and `02-ready-to-file-refused-1440.png` are git-ignored, as BUGS.md says; the probe recreates them.

## Not tested
No headed walk: the cloud copy has no display. Not covered: 400 and 1024 px, axe, keyboard, the double run of the headless replay for QA-325's rows, coverage (c8), and the graph. The capability rows were not re-scored, because the row asked only for the three findings.

## Questions for the Lead
* QA-326, answered by Lead 9 (14 Dec): S2w and S7a are expected failures if a BUGS row or the quarantine list names them, otherwise each gets its own BUGS row. Checked on main 14 Dec: QA-326 names both (by label, with the failing output); the quarantine list (`tools/pr-suites-quarantine.txt`) and `tools/known-failures.tsv` name neither. So they are **expected failures, cited by QA-326**, and no new row is written. S7a's fix is BACKLOG R2 ("setup S7a"); no backlog row names S2w.

## Suggestions
* *Later · Scaffolding:* label S2w and S7a "not built (W4, G8)" in `setup_vv_m3.ts`'s header, as M3-0 and M3-8 are, so its exit 1 is read as expected.
