Title: runtime: STAGING-DOMAIN (P-977, re-scoped by P-979) — RUNBOOK-deploy §6, a short note: staging deploys with xr:domain=lab.expatready.com

No migration. No shared contract changed. Docs only: `prototype/studio/deploy/RUNBOOK-deploy.md` §6.

## Explainer
What changed: §6 of the deploy runbook is now a three-line note.
* Staging runs on `staging.lab.expatready.com`.
* Every hand `cdk deploy` of staging carries `-c xr:domain=lab.expatready.com`, never `xr:domain=none`.
* The empty zone `staging.expatready.com` stays in place.

Why: P-979 (Lead 79, records PR #6104) re-scoped STAGING-DOMAIN. The first version of this PR had a CloudShell procedure that built `staging.expatready.com`. It is **withdrawn**: on the live stack it would have moved staging off `staging.lab.expatready.com` and replaced its load balancer.

What could break: nothing runs differently. One runbook note is added.

## Plan
1. Withdraw the first §6 (the founder's desk, under P-979). 2. Write the short note. 3. Stop: the desk runs the AWS steps in CloudShell under the tech lead's commands.

All three steps are done.

## Done when; stop after 3 tries on any failing test
* **§6 holds only the note (test, by reading):** `grep -c "xr:domain=lab.expatready.com" RUNBOOK-deploy.md` prints 1, and `grep -c "list-hosted-zones-by-name" RUNBOOK-deploy.md` prints 0.

Mutation: none (docs only; no test can fail on a runbook line).

## Checks and results
* Both greps above: 1 and 0.
* `run-suites.sh`, `graph.mjs`, `count-any.mjs`: not run, no code changed.

On the demo: nothing changes at :4400.

Cost: US$0. This lane took no AWS action.

Context share: about 25% of this session.

Docs read: none (no new library API).

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, qa/BUGS.md and RUNBOOK-deploy.md for "STAGING-DOMAIN", "P-977", "P-979" and "lab.expatready.com"; none.

## Questions
* **Question for the tech lead:** keep this note PR, or close it because #6104 records the same fact? Recommendation: keep it. The runbook is what someone reads at the moment they type `cdk deploy`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpBau6bHrCdeuYEDzw
