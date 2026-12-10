Title: pipeline: LAB-AUTONOMY — the Lead sync runs at a new session only, never at compaction or resume

**Pipeline path (product/tools/): the founder merges this PR (P-214). Live AI off, US$0 beyond CI.**

* **Why:** `SessionStart` fires on `startup`, `resume`, `clear`, `compact` and `fork`. `session-start.sh` ran `lead-sync.sh start` on every one of those in the Lead's copy. That step may stash changed files and recut the branch, so a compaction in the middle of the Lead's work could move uncommitted edits into a stash. This is the same failure as the 7 Dec stash incident (#5624).
* **Source:** https://code.claude.com/docs/en/hooks.md, SessionStart: the matcher values are "`startup`, `resume`, `clear`, `compact`, `fork`", and the input field `source` is "`"compact"` after compaction". Read 9 Dec 2026.
* **Change:** lead-sync runs only when `source` is `startup` or missing. The other sources take the path every other copy already takes: fetch `main`, then fast-forward only if the copy is clean. Nothing is ever stashed. The hook still runs on every source, so the copy's identity and start-read lines come back after a compaction. A `startup`-only matcher in settings.json would have lost those lines, so that option was rejected.
* **Risk:** a Lead session that resumes after hours is no longer recut by the hook. It gets the "behind" line, and `lead-sync-gate.sh` and `copy-gate.sh` still refuse a stale copy as before.
* **Undo:** revert this PR.
* **Not covered:** a *different* session starting in the same Mac copy still runs lead-sync. That was the actual 7 Dec trigger. One Lead per day (plan step 5) removes that case.

## Test
`bash product/tools/check-lead-sync.sh`: **90 passed, 0 failed**. The new case is (2b): a dirty Lead copy at `source: compact` gets no stash, keeps its edit in place, keeps its branch, and still gets its context. Mutation: with the old `case "$LANE" in lead|lead-stale)` restored, the new case fails (89 passed, 1 failed).

Row: LAB-AUTONOMY (founder ask, 9 Dec). Audit: `lab-autonomy-final-2026-12-09.md` in the desk notes.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
