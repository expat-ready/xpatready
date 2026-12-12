tooling: MIGRATION-SLOTS — migration-slots.py check no longer reads main's own migration as added when a merge commit brings it in

**What and why.** Tooling row MIGRATION-SLOTS (Lead 43). `migration-slots.py check --batch <base>..<head>` (ci.yml job "fast") diffed `<base>...<head>`, starting at the merge base. In run 47705587754 (#5488's batch), Mergify's own merge commit a46333b had brought main's migration `20261206173000_shared__csw2_evidence_firm_id` into the batch head through a different commit than main's. So the diff, from an older merge base, read that folder as added ("already on main and changed here (A migration.sql)"), and a clean PR was thrown out of the merge queue. Now a path counts only when `<base>` and `<head>` really differ there: a folder the head holds exactly as main does is not this change. The three-dot list still decides what the change adds, so main's newer migrations that the head lacks are not read as deleted.

**Plan.** One filter in `check()`, with its docstring line, and three cases in `test-spd-2.sh`. No other tool changed. The Lead's brief suggested a merge base or a first-parent walk; this content filter is simpler and covers any merge topology (Mergify's or a lane's merge of main).

**Checks and results** (each command and its exit code):
- `bash product/tools/test-spd-2.sh` → 106 passed, 0 failed (exit 0). Before the fix, the two new cases fail with exit 1 and the run's own refusal text (104 passed, 2 failed). A third case proves that the same batch editing that migration is still refused.
- Replay of the real range from run 47705587754, `check --batch b76a174de4..6bd6b67f0c`: the old script gives `REFUSED 20261206173000_shared__csw2_evidence_firm_id … FAIL` (exit 1); the new one gives `PASS migration slots: 0 new migration(s)` (exit 0).

**Before and after:** nothing visible.

**On the demo:** nothing.

**Cost:** US$0.

**Risk:** low, pipeline only. The filter only drops paths whose head content equals main's, so it cannot hide an edit to an applied migration or a new folder. Main's newer migrations missing from the head were never in the three-dot list.

**How to revert:** revert this PR.

**Explainer**
What changed: the migration-slots check ignores files the change holds exactly as main does.
Why: a merge commit that brought in main's own migration made a clean PR look like it edited an applied migration, so it was thrown out of the queue.
What could break: nothing that was refused rightly; an edit or a new migration still differs from main and is still checked.

**Questions** (each with your recommendation): none.

**Done when:** test-spd-2.sh covers the case: it fails before the fix and passes after (shown above). Stop after 3 tries on any failing step.

Duplicate check: no open PR touches migration-slots.py or names MIGRATION-SLOTS (searched the open PRs' titles and branches before starting).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotABdmSXYi3kvGYD7w
