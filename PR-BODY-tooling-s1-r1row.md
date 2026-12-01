Title: tooling: trace-requirements.py reads AS- and J- rows too (task-spec.py answered "no Release 1 row" for AS-2d1, AS-2c, J-5)

Base: main · Label: none (tooling) · Delete this file before merging: it is the PR text only.

Body:

**What and why.** Lead 10, 1 Dec: `R1_ROW` in `product/tools/trace-requirements.py` accepted only PF/FO/CS/AUD/BK/SEC ids, so `task-spec.py` answered "no Release 1 row" for every AS- and J- row, including AS-2d1, AS-2c and J-5 on main, and S1's AS-2a2 and J-36. One line: the pattern adds AS and J.

**Checks and results:**
- `test_trace_requirements.py`: 22 tests OK. `test_task_spec.py`: 3 tests OK.
- `task-spec.py` exits 0 on AS-2d1, AS-2c, J-5, and on AS-2a2 and J-36 (against S1 batch 5's BACKLOG).
- `--check` on main against main: 0 fails. On S1 batches 3, 4 and 5: 0 fails each.
- `--gaps`: the rows-not-covered count goes from 1,896 to 1,881 (the AS rows' sources now count), and the source-problem count from 1,143 to 1,259, because the AS and J rows' older Source items are now read. That is informational; `--check` only checks new rows.

**Risk:** low. A future records PR adding an AS- or J- row now needs a resolving Source. **How to revert:** revert this PR. **Cost:** US$0.

Item: none (tooling)
Duplicate check: no open PR changes trace-requirements.py (open-PR file lists, 1 Dec).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MXNda6kgH19wDMaFyYpKXr
