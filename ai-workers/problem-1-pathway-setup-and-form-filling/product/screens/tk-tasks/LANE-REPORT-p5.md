# LANE-REPORT: PF-29f p5 (Task handover lane), hand-over 3 Dec 2026

Written on Lead 9's order (context near the builder limit, P-446f). This lane stops here; a fresh lane takes over from this note.

## Where things are
* **p4** (Tasks page): branch `claude/elegant-ramanujan-6vxx42`, draft PR expat-ready/xpatready#4799, head 94afa879a. Fresh reviewer and fresh breaker both approved bd1d2c3d0. Waiting to be marked ready/merged by the desk.
* **p5a** (Tasks panel on lead, prospect, client and case pages; Add a task; Edit…): branch `claude/elegant-ramanujan-6vxx42-p5`, **stacked on p4**, draft PR expat-ready/xpatready#4815 (base `main`, so p4's commits also show until #4799 merges). Head after this note: see `git log` on the branch (code head 2c5fc434c).
* PR body: `product/qa/reviews/claude-elegant-ramanujan-6vxx42-p5.pr-body.md` (pr-body-check passed before round 4; re-run it).

## Done
* Rounds 1-3: review r1 and break r1 findings fixed; reviewer **Approve 01c834035** (`review-p5a-r2.md`).
* Breaker re-check on 01c834035: **Changes** (`break-report-p5a-r1.md`, section "Re-check"): R1 Major Reload re-sent the old save; R2 the 200 cap crowded out the reader's own task, silently; R3 the calendar picker a keyboard trap.
* Round 4, commit 2c5fc434c: all three fixed (Reload `type="button"`; `on()` in queries.ts reads in batches of 201 until 200 readable rows or the end, at most 2,010 rows then `more`; the picker `tabIndex=-1 aria-hidden`, and part-typed years ignored). Fail-first: TK7-7 (no PATCH on Reload) and the new TK7-8 (crowding without view.all; Tab from date to time) failed on 01c834035.
* Checks on an isolated copy of 2c5fc434c (`isolated.sh tk7 4805`): tk7 10/10, tk6 19/19; typecheck no new errors (15 known api, web 0).

## Not done (the exact next step)
1. Pull the branch `claude/elegant-ramanujan-6vxx42-p5`. Run a **fresh screen-reviewer and a fresh screen-breaker on 2c5fc434c** (the Approve was on 01c834035, so it is stale). Give them a clean worktree and a port of their own (not 4805, never 4400).
2. Fix what they find. Put the result in the PR body's "Review rounds" line. Run `python3 product/tools/pr-body-check.py` and push. Never leave the PR ready while the reviewer says Changes.
3. Still not run on round 4: the mutation re-run, eslint on the changed files, `count-any --against origin/main`, `graph.mjs --check`. Run them before the review.
4. Watch #4815's CI (it was in progress on 7bd707a0d; it re-runs on each push). The Lead has two open questions in the PR body: BR-9 vs BR-3 on prospects, and whether p5b is the next PR.
5. **p5b** comes after p5a, once the Lead agrees: the Deactivate dialog with the hand-over (BR-13), journey j_75, `qa/built/R1.75.md`, `Completes: R1.75`. Stack it on p5a the same way.

## Notes for the next lane
* Test run: from `prototype/`, `zsh studio/tools/isolated.sh <name> <port> start --ttl 120 AI_LIVE=off PLATFORM_IDENTITY=local`, then `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_tk7_record_tasks_browser.ts <port> xr_studio_<name>`. The web bundle is built at start, so restart the copy after web edits.
* TK7-8 removes `agent/task:view.all` and `agent/task:assign` from the Case Officer's roles on the copy, and puts them back in `finally`.
* TK7-1 failed once (`inPanel: 0`) on a copy that had been reused many times, then passed on the next runs. Watch for flakiness.
