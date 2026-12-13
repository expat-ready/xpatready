records: rename the BACKLOG row MINOR-BATCH-S3 to MINOR-BATCH-S4 (the id is taken)

Why: https://github.com/expat-ready/xpatready/pull/6931 added a row named MINOR-BATCH-S3 (QA-313, QA-319, QA-320, QA-185 units, the Changed-state prefill). https://github.com/expat-ready/xpatready/pull/6921 already builds a batch named MINOR-BATCH-S3 with other findings (QA-347, QA-354 …). One id, two rows: the later one becomes S4.

* **MINOR-BATCH-S3 → MINOR-BATCH-S4**, with a pointer to #6921 as S3.

Records only. Docs check exit 0.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
