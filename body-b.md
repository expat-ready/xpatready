**What and why.** Enforcement sprint part (b), item 3 (founder A529 / P-881, A530 / P-882 item 3, P-885 / A533 (A); tech lead Lead 9). Records only, two new files:
* `product/design/github-ruleset-2026-12-01.md`: the exact settings for one ruleset on main in Evaluate mode, how to go Active, the Enforcer stamp alarm (45 min), the drift check, and the founder's click-by-click walk (27 min).
* `product/design/CODEOWNERS-draft-2026-12-01`: an inert draft for money, schema and migrations, permissions, pipeline and packages.

**Three changes from the brief, with reasons on the page (§2):**
* No "Require merge queue": it would stop Mergify's API merges.
* Required approval and Code Owner review stay Evaluate-only until production: no PR has a GitHub approval today, and the author account is the only possible human owner.
* The bypass list stays empty: the agents' account is an organization owner.

**Plan.** Read .mergify.yml, the workflows, settings.json, approvals.yml, the heartbeat and conformance-check, plus GET-only API facts. Write the settings and the walk.

**Checks and results** (each command and its exit code):
* Facts F1-F8 checked by the reviewer against the repo and the API (GET only); walk total 27 min re-added.

**Before and after:** nothing visible

**On the demo:** nothing

**Cost:** US$0. Live AI off.

**Risk:** low. A records page; GitHub changes only when the founder does the walk, and then in Evaluate mode, which blocks nothing.

**How to revert:** revert this PR. A ruleset created from it is deleted under Settings → Rules.

**Explainer**
What changed: a written plan for a GitHub ruleset on main (test mode first), an inert CODEOWNERS draft, the stamp alarm and the drift check.
Why: rules written as text drift; GitHub's server-side rules cannot be routed around by a session.
What could break: nothing until the founder acts; turning Active too early would stop merges (the page gates that on rule insights).

**Questions** (each with your recommendation):
* Move the CODEOWNERS draft live right after the walk, so the Evaluate data includes the Code Owner rule? Recommendation: yes. GitHub sends no review request to the PR's own author, so the cost is close to nothing.
* The drift check's allow-list comparison needs about 10 lines in conformance-check.py, which is outside the A529 freeze. Recommendation: grant the exception. Without it, the builders' rights (P-885) have no drift check.
* The stamp alarm waits until the Enforcer writes `refs/heads/enforcer/stamp`. It returned 404 at 09:xx IST.

**Done when:** the page holds every ruleset setting by name, the walk adds up to under 30 minutes (27), and the CODEOWNERS draft is valid syntax and inert (outside .github/, the root and docs/). Test: the reviewer checks each fact against the repo and re-adds the walk times (27, under 30).

Reviewer (Opus, fresh context): round 1 Changes on 110b3913f (4 Important, 4 Nit, all fixed); round 2 `Reviewer: Approve 4d7b6c2724320d82efbedc6ffe2ad7d9b32fbcd2`.

Item: none (pipeline; founder A529, A530 item 3, P-885 (A)).

Duplicate check: searched open PRs and origin/main ed969dc37 at 08:31 IST for .github/CODEOWNERS or a ruleset page; none. library/engineering-system.md notes two existing rulesets (card T8); this page tells the founder to read them first and not duplicate them.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MXNda6uaZZALDEYaeFURfk
