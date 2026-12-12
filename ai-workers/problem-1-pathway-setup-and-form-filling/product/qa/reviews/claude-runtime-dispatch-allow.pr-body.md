Title: pipeline: STAGING-DISPATCH-ALLOW — the lane REST guard allows three staging proof dispatches, dry run first

Pipeline row STAGING-DISPATCH-ALLOW (tooling, no Release 1 item). Pipeline file (`tools/lane-rest-guard.py`, the PreToolUse hook in `.claude/settings.json`): **the founder merges**. Claude Approvals blocks it by design.

## Explainer
What changed: the P-911 lane REST guard now allows a third write, C: a `workflow_dispatch` of exactly `staging-wall-user.yml`, `load-sec3.yml` or `zap-baseline.yml`, from `ref=main`, with `inputs[dry_run]` given. `load-sec3.yml` may also take `inputs[firms_today]` (1-999). The guard refuses everything else:
* any other workflow (by exact file name; numeric IDs and other cases refused) or another ref;
* any other input, or a value naming production;
* a real run (`dry_run=false`) without a green dry run of the same workflow on main's current SHA;
* `load-sec3` while `zap-baseline` has a run open, or the other way round (Lead 11 ruling).
The guard reads GitHub for C only (main's SHA, each workflow's last 50 runs), and a read that fails refuses (fail closed). The hook also refuses a `gh api` write if the guard itself crashes, since a crash exit would otherwise let the command run.
Why: staging proofs (wall user, SEC-3 load, ZAP) wait on the founder's click (row STAGING-DISPATCH-ALLOW, records PR #6628, Lead 11 hand-over, P-911).
What could break: nothing on production. No production workflow or stack is named or touched, and the guard only narrows what the settings allow. **On its own this PR does not yet let a lane dispatch.** See Questions 1-3: the settings deny list, the two workflows with no `dry_run` input, and the runs list that cannot tell a dry run from a real one. Each gap fails closed (refused), never open.

## What and why
Done when (the row): check-lane-rest-guard.sh: each of the three dispatched with dry_run on main → allowed (pass); any other workflow, another ref, a production input, a real run without a green dry run on that SHA, or load-sec3 while ZAP runs → refused (fail, one line each); a mutation line in the PR. Stop after 2 tries.
Item: none (tooling).
Duplicate check: searched open PRs (titles and branch names), remote branches and `BACKLOG*.md` on origin/main for STAGING-DISPATCH-ALLOW / staging dispatch; none (the row itself only, merged with #6628 at 1585f501da). Built on origin/main 1585f501da.

## Plan
1. `lane-rest-guard.py`: path C `repos/expat-ready/xpatready/actions/workflows/<file>/dispatches`, with a three-file allow-list and the inputs each one accepts.
2. Field rules: `ref=main`, `inputs[...]` only, the production word refused, `dry_run` true or false required, `firms_today` a whole number.
3. Live state through `staging_state()`, which reads GitHub or `LRG_STATE=<json>` in tests. `runs_summary()` gives the open runs and the green dry run SHAs (workflow_dispatch, main, success, title "dry run: true").
4. The never-together check, then the real-run proof.
5. `check-lane-rest-guard.sh`: one line per case, plus `--runs` for the runs filter.

Docs read: none (no new library API). The dispatch shape and the runs fields are the ones the repository's workflows already use (`zap-baseline.yml` reads `actions/workflows/deploy.yml/runs`). docs.github.com is not reachable from this session.

## Checks
* `bash product/tools/check-lane-rest-guard.sh`: 70 passed, 0 failed (exit 0); the 38 earlier lines unchanged.
  * pass: staging-wall-user.yml dry run on main → allowed
  * pass: load-sec3.yml dry run on main with firms_today=1 → allowed
  * pass: zap-baseline.yml dry run on main → allowed
  * pass: real run of staging-wall-user.yml and of zap-baseline.yml after a green dry run on main's SHA → allowed
  * pass: staging-wall-user.yml dry run while load-sec3 runs → allowed (only load-sec3/ZAP are exclusive)
  * fail: another workflow (deploy.yml, deploy-production.yml, a numeric ID, Staging-Wall-User.yml) → refused
  * fail: another ref (release) or no ref → refused
  * fail: a production input (environment=production; target=https://app.expatready.com; firms_today=prod; dry_run=prod-true refused with "names production") → refused
  * fail: no dry_run, or dry_run=maybe → refused
  * fail: a real run with the dry run green only on another SHA (staging-wall-user) or none at all (load-sec3) → refused
  * fail: load-sec3 while zap-baseline has a run open → refused ("never run together"); zap-baseline while load-sec3 runs → refused
  * fail: an extra field (sha=), ref given twice, a compound command riding along, another repository, a non-dispatch path (/disable) → refused
  * fail: GitHub state unreadable → refused (fail closed), directly and through `--hook`
  * runs filter: of 7 runs only the completed, successful, main, workflow_dispatch one titled "dry run: true" counts; 1 open run counted
* `run-suites.sh --changed origin/main..HEAD`: exit 0 (the suites it chose all PASS, one quarantined by P-205). `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 at base 413, no rise.
* Not run: there is no app code and no screen, so no isolated app copy and no 1440 px walk.

Mutation: never-together check removed -> 3 checks fail (exit 1)
Mutation: ref check removed -> 2 checks fail (exit 1)
Mutation: green-dry-run check removed -> 2 checks fail (exit 1)
Mutation: production check removed -> 1 check fails (exit 1)
Mutation: workflow allow-list removed -> 5 checks fail (exit 1)
Mutation: runs filter's success condition removed -> 1 check fails (exit 1)
Mutation: fail-closed read replaced by a narrower except -> 1 check fails (exit 1)
Each run on a scratch copy, caught; the file in the PR is the unmutated one.

## Questions
Question for the tech lead 1 (settings): `.claude/settings.json` line 43 denies `Bash(gh api -X POST repos/*/actions/*)`, and in Claude Code a deny rule wins before any hook runs. So C stays refused for every session until that line narrows, for example to deny `actions/*` except `actions/workflows/{staging-wall-user,load-sec3,zap-baseline}.yml/dispatches`, with the guard deciding the rest. That is an agent-settings file and a permission widening (P-387, P-892): the founder's merge. Recommendation: the founder adds that narrowing to this PR at the 07:50 IST merge, or a one-line settings row right after it. I did not touch it.
Question for the tech lead 2 (inputs): `load-sec3.yml` (inputs: `firms_today` only) and `zap-baseline.yml` (no inputs) have no `dry_run` input on main, so GitHub answers 422 "Unexpected inputs" to the dispatch the row asks for. Recommendation: a runtime row adds a `dry_run` input (default true) to both, where a dry run checks staging is set and no deploy is open and writes no load or scan. Until then the guard's dry-run dispatch of those two is allowed but GitHub refuses it.
Question for the tech lead 3 (proof of a green dry run): the runs list does not carry a run's inputs, and none of the three workflows sets `run-name`, so a dry run and a real run look the same. The guard therefore counts a dry run only when its title says "dry run: true", so real runs stay refused (fail closed) until each workflow sets e.g. `run-name: "<name> dry run: ${{ inputs.dry_run }}"`. Recommendation: the same runtime row as Question 2.
Note: `load-sec3.yml` is in concurrency group `staging-security-scans`, `zap-baseline.yml` in `staging-scan`. The groups differ, so GitHub itself does not keep them apart; this guard now does for lane dispatches only. A founder click is not covered.

Cost: US$0 (no paid call; a dispatch would use GitHub minutes, public repository).
On the demo: nothing (no app change; the demo copy untouched).
Context share: about 25% of this session.
