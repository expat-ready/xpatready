Title: qa: capability R1.22 — run 47775662829 read; Works held for a fresh j_22 walk on main's head

Records only (no app code). For Lead 50 (qa lane Q-22).

## What
* walks run 47775662829: `walk j_22` green on b86e98370 (#5677's merge on main).
* Main has moved 96 commits since. PF-4br part 2 (#5530) rewrote the staff session (`web/src/modules/platform/session.ts`) and `PlatformFrame` (`frame.tsx`, which shows the hold banner and wraps Plan and billing and the export page). No later main run walks j_22. So R1.22 stays **Partial**; the row's evidence now names the run and why it is superseded.
* New report `qa/reports/2026-12-07-capability-R1.22-run-read.md`. `qa/clauses.tsv` unchanged (all four R1.22 clauses already confirmed at aa8cca580).

## Ask of the Lead
`gh workflow run walks.yml --ref main -f journeys="j_22"`. On green, a qa follow-up writes Works with that run id.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotn1fQLJUZtVdhFXSK
