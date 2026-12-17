records: rename the BACKLOG row MINOR-BATCH-S4 to MINOR-BATCH-S5 (S4 is taken too)

Why: the row from https://github.com/expat-ready/xpatready/pull/6931 (QA-313, QA-319, QA-320, QA-185 units, the Changed-state prefill) was renamed S3 → S4 in https://github.com/expat-ready/xpatready/pull/6944 because https://github.com/expat-ready/xpatready/pull/6921 is S3. https://github.com/expat-ready/xpatready/pull/6932 is S4. So the row becomes S5 (no other S5 on main).

* **MINOR-BATCH-S4 → MINOR-BATCH-S5**, with pointers to #6921 (S3) and #6932 (S4).

Records only. Docs check exit 0.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
