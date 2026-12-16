Title: records: clean-up stage 6 move list, prepared and not run (Track C3)

Records only: one new file, `product/design/repo-cleanup-stage6-move-list-2026-12-07.md` (plus this body). Nothing moves; no code, tool, workflow or `.claude/` file changes.

## What and why
Track C3 brief (Lead 47 via Founder desk 3, 7 Dec): "A stage-6 move list is ready in the notes folder." Lead 48 (7 Dec 13:1x IST): it goes up as its own PR after the hold.
Stage 6 (the folder move) runs only in a window the Lead names with an empty merge queue (P-674); stage 7 (the rename to `platform`, P-675) is separate. The list prepares that window:
1. 19 old → new moves (studio → `app/`, p2/p5/p1/expected/c1-v3 → packages and fixtures, official sources and requirements → `reference/`, product records/rules/design/qa/tools/board → `records/`, `rules/`, `design/`, `factory/`), with file counts measured on main 7f07ae66f.
2. What must change with the move: workflows (169 lines in 20 files), `.mergify.yml` (249), `.claude/` (90), hooks (5), `product/tools` (135 in 73 files), studio literals and climbing paths, module imports into p2/p5, Dockerfile, root instruction files.
3. A checklist for before the window, and stage 5's state (runtime area built locally, held until 110 lands).

## Done when
check-docs passes; the Lead has the list when naming the stage-6 window.

## Explainer
What changed: one planning page for the coming folder move.
Why: so the move window is one prepared PR, not a search for every reader of every path.
What could break: nothing; a records file.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovWDwxJtMdx21qQEpF
