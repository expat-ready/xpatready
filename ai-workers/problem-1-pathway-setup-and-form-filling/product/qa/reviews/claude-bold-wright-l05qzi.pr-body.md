Title: pipeline: PIPE-MAIN-WIDTH-LATCH — a main push run of pr-suites always takes the full width (30), never 3

Draft: a pipeline file (`.github/workflows/pr-suites.yml`), so the founder merges it.

## Explainer
What changed: a push run of pr-suites on main now always runs its parts at the plan's full width, 30. The plan step no longer reads main's newest finished push run, and no longer sets width 3 when that run was red.
Why: on 14 Dec, main's pr-suites push runs stayed queued 3+ hours. A red latest run set width 3 for every new run; at 3 parts at once no run finished, so none could turn main green, and each new push inherited the same 3 (a latch). Measured: runs 49148268562, 49149122961, 49164845637.
What could break: a red main's re-test runs at 30 parts at once again, as every other non-second-track run does; the job cap concern of review rounds 4-5 ("a red main must not stack 24-part runs") is traded for runs that can finish. The second-track PR rule (3 at once) is unchanged.

## What and why
* `pr-suites.yml`, plan step, push branch: the `known=$(gh api …status=completed…)` lookup and the `width=3` branch are gone; `width=30`, with a comment naming PIPE-MAIN-WIDTH-LATCH. The range logic (last green smoke, then before, then ^1) is unchanged.
* `pr-suites.yml`, `max-parallel`: a push run's fallback when the plan gave no width is now `'30'` (was `'3'`); the PR branch of the expression (second track 3, else 30) is unchanged. The comment above it gives the reason and the three run ids.
* `product/tools/check-main-smoke.sh`: its grep check for the push width now asserts 30 and that no `width=3;` and no completed-run lookup remain.

## Checks
* `actionlint .github/workflows/pr-suites.yml`: exit 0.
* `bash product/tools/check-main-smoke.sh`: 16 passed, 0 failed (the `c09qs: command not found` lines are on origin/main too, not this change).

## Review findings, each answered once
* Fresh reviewer round 1 on 664c70f844: Approve. Minor 1 (the negative grep catches only `width=3;`): kept for the founder's read; a bare `width=3` would also have to drop the exact `width=30` line to pass. Nit 2 ("14 Dec" is IST; the runs started 13 Dec UTC), Nit 3 (one run is in progress with parts waiting, not queued), Nit 4 (no BACKLOG row named PIPE-MAIN-WIDTH-LATCH): kept, said here; the reviewer confirmed all three runs are main push runs of 13 Dec 18:40-21:15 UTC (14 Dec IST), unfinished or failed after about 5 h.

## Questions
* None. The width-3 rule for a known-red main could return later as a cap that cannot latch (for example, only while a push run is already running at full width); not proposed here.

Cost: US$0 (no model call).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKouyBQ41c8PHgUkyJ2d
