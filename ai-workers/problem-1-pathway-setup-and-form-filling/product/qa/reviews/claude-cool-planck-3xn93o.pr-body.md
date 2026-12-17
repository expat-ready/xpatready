Title: qa: explore close-by-evidence shard 2 — QA-335 to QA-504, 57 open Minors on main 4cb1d34531: 5 fixed, 52 still, 0 not-checked

Records only: `product/qa/reports/2026-12-16-close-shard-2.tsv` (one verdict line per row: id, verdict, main sha, evidence, reason) and its evidence folder `product/qa/reports/2026-12-16-close-shard-2/` (check outputs and walk dumps as .txt; screenshots are git-ignored, as every qa screenshot). No app code. `qa/BUGS.md` and `qa/BUGS-CLOSED.md` are not touched: lane QA-CLOSE-SWEEP applies these verdicts.

## Counts
57 open Minors in QA-335 to QA-504 on origin/main 4cb1d34531: **5 fixed · 52 still · 0 not-checked.**
* **Fixed (5):** QA-348, QA-350, QA-362, QA-379 (MINOR-BATCH-F3's `tests/check_forms_minor_batch_f3.ts` 19/19, exit 0) and QA-404 (`tests/check_forms_minor_batch_f3_browser.ts` 11/11, exit 0, on an isolated configured-checkpoint copy).
* **Still, narrowed (part fixed, rest open):** QA-335 (copy fixed by MINOR-BATCH-F2, 35/0; Ready to file per box is the tech lead's #1317 ruling), QA-371 (UCI part passes 2/2; last stage's key details), QA-393 (unknown Studio address now has its h1), QA-413 (no sideways scroll; names broken mid-word), QA-435 (decision numbers gone), QA-437 (Escape returns focus; Stand-in chip still tabbable), QA-442 (stored codes read as words; IRM 0002 list), QA-447 (W5 Self-reviewed passes; W3 open).
* **Decided but not built or recorded:** QA-381 (P-1028 answered; P-133's page not amended), QA-438 (P-1024 "YES, BLOCK"; not built).

## How
* An isolated copy of origin/main per run (`tools/isolated.sh`, :4471 to :4476), configured checkpoint loaded through Demo › Load, every copy stopped and its database dropped after (trap). Never :4400.
* qa's own checks rerun where a row has one: QA-357, 371, 374, 377, 378, 382, 412/413, 447. On-screen rows walked by a temporary Playwright script as Client A, the Representative, the Case officer and the Studio people (not committed): QA-358, 387, 389, 393, 405, 406, 411, 419, 426, 428, 437, 442, 443, 444.
* The rest read in the code at main, with the file named, checking `git log 3896d0d92..4cb1d345` (the 15 Dec re-test) for each file the row cites.

## Notes for QA-CLOSE-SWEEP
* `tests/qa/check_qa357_qa358_c616_words.cjs` stops at its QA-358 step: QA-1127 split Contact information into six parts, so its locator times out. QA-358 was walked instead (still).
* `tests/check_forms_minor_batch_f2.ts` needs `--tsconfig api/tsconfig.json` (decorators) to run.
