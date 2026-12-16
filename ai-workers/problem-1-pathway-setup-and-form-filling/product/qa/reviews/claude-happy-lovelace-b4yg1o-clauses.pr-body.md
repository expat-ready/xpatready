Title: records: R1.5 and R1.91 Done when back to their clause text (main's `fast` red on clauses)

This PR is records only. It changes one file, `product/qa/CAPABILITIES.md`, two cells in each of two rows. No status, clause or test changes. It costs US$0.

## Why
Since 3e2c8b97c3 (qa after-merge, R1.5, 04:05 UTC) and 1ed9ab984e (qa follow-up, R1.91 held, 05:05 UTC), `tools/clauses.py check` has failed on main:

```
CLAUSES: R1.5: clauses no longer match its Done when (run tools/clauses.py seed; a new or reworded clause starts "not" and needs a qa walk, P-219)
CLAUSES: R1.91: clauses no longer match its Done when (run tools/clauses.py seed; a new or reworded clause starts "not" and needs a qa walk, P-219)
clauses: 300 clauses, 110 R1 rows, 2 problems
```

So the `fast` job fails for every PR tested on main. It took #6284 out of the merge queue at 05:27 UTC (run 48478936085, job 148921878457, "R1.5 … 1 problems" on queue base 9a50f18ce1).

Both commits put a run note at the start of the "Done when (what qa tests)" cell. The acceptance text itself is unchanged. Running `clauses.py seed` instead would cut those notes into fake clauses ("here j_5 41/41 …", "QA-1066") and reset confirmed clauses to "not". So this PR moves each note, word for word, to the front of the same row's "Evidence / note" cell. The Done when goes back to the text the clauses were split from.

## Checks
* `tools/clauses.py check`: 300 clauses, 110 R1 rows, 0 problems (was 2).
* `tools/check-docs.sh`: docs OK.

## For qa
R1.91 is still held (QA-1066) and R1.5's after-merge result still stands. Only the place of the note changed. Writing a hold or run note into the Evidence cell, not into Done when, keeps `clauses.py check` green.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJokXXYCK3kjuerJXK6
