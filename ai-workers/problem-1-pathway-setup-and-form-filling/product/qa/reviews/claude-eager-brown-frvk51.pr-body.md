**qa explore close-by-evidence, shard 4 (QA-1065 to QA-1400, open Minors), 16 Dec.** Verdicts only, for QA-CLOSE-SWEEP to apply: this PR edits neither `qa/BUGS.md` nor `qa/BUGS-CLOSED.md`, and changes no code.

Read on origin/main **4cb1d34531** (17:14 IST). Rows in range on that main: 58 open Minors. Each row was checked one of three ways: by reading the code, by running its replayable check, or by a walk on an isolated golden copy (`tools/isolated.sh` + `tools/demo-golden.sh`, :4474 to :4476; never :4400). All copies were stopped afterwards. US$0.

**Verdicts** (`product/qa/reports/2026-12-16-close-shard-4.tsv`, 57 of 58 rows): **fixed 8 · still 49 · not-checked 0**
* Fixed (close by evidence): QA-1119, QA-1300, QA-1301, QA-1307, QA-1308, QA-1312, QA-1315, QA-1349
* Not checked (each line says why): none

In progress: QA-1242's browser check is running.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJo1qjqdMjfKv8BzZ6j
