records: DEMO-RESET-TIMELINE — reword the Done when after the reviewer's question on #6973

Row: DEMO-RESET-TIMELINE (Answers Lead, for Lead 7). One row, one cell.

## Explainer
What changed: the row's Done when. The old wording was "two resets in a row leave the won prospect's timeline length unchanged". The new one: resets in a row add no line once the client's code is settled, and a line is added only when the client's code really changed.
Why: the reviewer on https://github.com/expat-ready/xpatready/pull/6973 found that the first reset on a copy can add one correct line per prospect whose client code moved. That line is a true audit entry, so the row should allow it.
What could break: nothing. This is the records text only.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
