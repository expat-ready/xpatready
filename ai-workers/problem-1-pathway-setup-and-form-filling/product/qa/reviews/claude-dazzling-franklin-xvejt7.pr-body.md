**qa explore retest-bulk-C: a retest on main of the rows that bulk Minor fix C ([#7425](https://github.com/expat-ready/xpatready/pull/7425), MINOR-BATCH-C1) fixed, 17 Dec.** This PR holds verdicts only. The tech lead's records batch or the qa after-merge round [#7471](https://github.com/expat-ready/xpatready/pull/7471) applies them. It edits neither `qa/BUGS.md` nor `qa/BUGS-CLOSED.md`, and it changes no code.

Tested on origin/main **16935cc55d** (the brief read 74ef5a2c38 at 05:54 IST; main moved before the run). #7425's body names 10 rows as fixed, and all 10 were still open in `qa/BUGS.md`. The rows it lists as skipped or dropped were not retested.

**Verdicts** (`product/qa/reports/2026-12-17-retest-bulk-C.tsv`, 10 of 10 rows): **fixed 7 · still 3 · not-checked 0**
* Fixed (close by evidence): QA-1143, QA-238, QA-259, QA-220, QA-190, QA-281, QA-254
* Still, but narrowed (#7425 fixed the headline; a second point in the row still happens; closing the row would lose that fact, so the rows could be reworded to that point and stay open):
  * QA-1142: an end date before the start date is now flagged. A start date in the future (a residence status from 2099-01-01) is still accepted without a word.
  * QA-217: a form check whose fields are not mapped yet now reads "Waits for the field map". The row's second point is unchanged: a form field whose only printed caption is "*" is still listed as "*" (`api/src/proposals.ts:504`).
  * QA-264: the release now ends the change as Withdrawn, with a note. But withdrawing the field still leaves the who-fills change Approved until the next release (`library-changes.ts:360-365`). The reviewer of #7425 named this the root half.

**How each row was checked:**
* On an isolated copy (`tools/isolated.sh qa_rtc 4474`, Visitor visa set up as the runtime lane does): `check_minor_batch_c1.ts` passed 12/12 (QA-1143, QA-1142, QA-238); qa's own `tests/qa/check_qa_client_link_explore_1213.ts` passed its QA-1142 and QA-1143 steps (its only failure is QA-1144 (a), outside this scope); `check_forms_c34_ai.ts` passed (QA-217); an API probe (`walk_q.mts.txt`) checked QA-1142's future-start part.
* Pure checks, no server: `check_qa190_job_words`, `check_qa220_approved_row`, `check_qa254_one_stop`, `check_qa259_supplies_merged_words`, `check_qa264_fills_field_gone` and `check_qa281_one_press` all passed. Each code line named in the TSV was also read on main.
* Logs: `product/qa/reports/2026-12-17-retest-bulk-C/*.log.txt` (screenshots are git-ignored, `.gitignore:79`).

**Limits:** the walk on screen did not work. My headless script for the questionnaire (QA-1143, QA-1142 at 400, 1024 and 1440 px) failed three times: twice on module setup, and once its "Add an entry" click and text read came back empty. That is the script, not the app, and I stopped there per the 3-try rule. Those verdicts rest on the API checks; #7425's reviewer walked the same two fixes at 400, 1024 and 1440 px. QA-190, QA-220, QA-254 and QA-281 were checked by their tests and code, not walked. The copy was stopped and its database dropped. Live AI off, US$0. No new bugs were logged.

**Question for the tech lead:** should QA-1142, QA-217 and QA-264 be reworded to their remaining point (they stay open), or closed with a new row each for that point?

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpeSS8zPDX6LKWmm6L
