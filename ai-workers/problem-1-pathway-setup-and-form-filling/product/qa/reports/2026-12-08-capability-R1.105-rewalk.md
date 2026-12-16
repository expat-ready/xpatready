# qa capability R1.105 — re-walk on main, 8 Dec 2026 (for Lead 57)

**Run.** Lead 57 asked for a re-walk of R1.105 on main and a qa proof PR (P-728). Cloud qa. Live AI off, US$0, no dispatch. Main: **471857333f**.

**The qa proof PR already exists.** #5780 (branch `claude/nice-galileo-bdojyc`, this lane) is R1.105's qa proof. It merged at 19:53 IST on 7 Dec as f19b17829a and moved the row to Works. Its body carries `Completes: R1.105`. Its merge started:
* item-proof [47841406399](https://github.com/expat-ready/xpatready/actions/runs/47841406399): detect, then **prove (R1.105) success**, then report.
* walks [47841406229](https://github.com/expat-ready/xpatready/actions/runs/47841406229): **walk j_105 success**.

## Verdict
**Works (unchanged).** On main 471857333f, j_105 is green twice:

| What | Result |
|---|---|
| `walk.mjs j_105`, walk 1, fresh isolated copy | 22/22, 1 HELD (`2026-12-08-capability-R1.105-rewalk-run/j105_walk1.txt`) |
| `walk.mjs j_105`, walk 2, fresh isolated copy | 22/22, 1 HELD (`j105_walk2.txt`) |

The HELD step is the 90-day close, R1.22-later by P-916 and A601. All 3 clauses still hold. Bugs: 0 new.
