# qa lane D hand-over, 3 Dec ~09:1x IST (for the fresh qa D; Lead 5)

Stopped at 76% context (Lead 5). Branch `claude/qa-laneD-3dec` from origin/main 0166f8421; the qa-pr-opener bot opens its PR.

## Done
* Walk lines for every merge to main from 14:00 IST 2 Dec through **#4684 (9bc22f15a, 08:30 IST 3 Dec)**: `qa/reports/2026-12-02-after-merge-laneD.md` (table, one row per merge; #4684's row is the one commit on this branch), and comments on #4629.
* New bugs: **QA-817** (Bug · Major, j_64 W2 flaky: reads scan_state SCANNING after the scan gate may have finished; 2 of 4 runs and GitHub on #4484) and **QA-818** (Bug · Minor, j_20 W9-W10 flaky 1 in 4: an active individual case the step assumes absent). Both in `qa/BUGS.md`, owning lane runtime.
* R1.111 Works on main through #4614 (item-proof 47014252507, walks 47014261849 on c4f09d6d2, cited on #4614); the probe exit fix there (bd425f051).

## Owed (next qa D)
1. **Walk the merges after 9bc22f15a.** At hand-over: #4629 (lane D's records), #4502, #4505, #4404, #4413, #4542, #4671 (03:03-03:06 UTC). All touch `product/` only (no studio, no workflow): a records walk line each (clauses check) is enough. Then every later merge.
2. **R1.60 and R1.107 re-walk** once FO-7s3n or FO-7s3r merges (no PR for either at hand-over). Last scores: j_60 21/23 (W3b, W4 wait on those parts), j_107 14/21 (lane A #4602; R1.107 Partial, 3 of 5 streams, #4615). Then a verdict PR.
3. Split with lane A (A557): lane A takes merges at even minutes; lane D takes odd minutes, and any even one lane A has not branched for (`claude/qa-am-<PR>`) within the hour.

## How (what worked in the cloud copy)
* After a container restart: `bash product/tools/cloud-setup.sh` (starts the database, applies migrations, builds web). After a web change: `bash studio/tools/web-fresh.sh build`.
* Suites: `bash product/tools/run-suites.sh --only "<check_*.ts …>"`, twice. Journeys: `node studio/tests/journeys/walk.mjs j_<n> <scratch dir>`, twice (four when flaky).
* GitHub verdicts: read the walk job's log (`gh api …/actions/jobs/<id>/logs`): a walks job shows success even with FAIL steps; artifacts cannot be downloaded (proxy).
* **Walks overwrite tracked screenshots** (e.g. `screens/CS-D1u/*.png`): never `git commit -a`; add only the report and BUGS.md (or restore `screens/` before committing).
* Workflow dispatch (`gh api …/dispatches`) is refused in this session: ask the Lead to start item-proof / walks runs.
* After #4684: PRs merge when ci, pr-suites, pr-rules and Claude Approvals are green; no Reviewer lines or labels; pipeline-heartbeat and product-brake are gone.
