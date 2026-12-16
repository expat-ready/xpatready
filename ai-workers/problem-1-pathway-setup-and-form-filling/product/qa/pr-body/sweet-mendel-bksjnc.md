Title: qa: explore close-by-evidence — open Minors (QA-1 to QA-334 here; shards 2-4 applied as they land)

**qa explore close-by-evidence, 16 Dec (Founder desk ask; Item: none, qa).** Main 4cb1d34531. Records only: `qa/BUGS.md`, `qa/BUGS-CLOSED.md`, `qa/reports/2026-12-16-close-sweep-minors.md`, `qa/discovery-rounds.tsv`. No app code, US$0, isolated copies only.

* Applied so far: 235 rows. **Closed with evidence: 26** (QA-137, QA-138, QA-181, QA-202, QA-203, QA-241, QA-265, QA-267, QA-268, QA-269, QA-287, QA-348, QA-350, QA-362, QA-379, QA-404, QA-516, QA-1119, QA-1242, QA-1300, QA-1301, QA-1307, QA-1308, QA-1312, QA-1315, QA-1349). **Still on main: 198** (each row now carries "still on main 4cb1d34531, <file:line>" for the bulk fix lanes). Not checked: 11. New: QA-1365 (UX · Minor, Team's "Last sign-in" date in numbers, no zone; seen by shard 3).
* Open Minors left in `qa/BUGS.md`: 210.
* This lane is the only one editing `qa/BUGS.md`; shard lanes 2-4 write TSVs on their own branches and this branch applies them with further pushes.
* Report with each closure's evidence: `ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reports/2026-12-16-close-sweep-minors.md`.

Done when: every open Minor has moved to BUGS-CLOSED.md with evidence or carries its "still on main" line; the report gives the counts; the branch is pushed with this body.
Duplicate check: no open qa PR sweeps the Minors; origin/main 4cb1d34531 read at 17:09 IST.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqmqU61cu93yoadR29
