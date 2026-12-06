# Hand-over: PF-4ps part (c), branch claude/great-maxwell-gbowjn (screens lane, 6 Dec)

State at hand-over: code commit e72e34a34 pushed (panel, inbox, test, card rows); PR body pushed (the qa PR opener opens it).
* Done: `web/src/modules/platform/client-access/{panel,contract,copy}`, embed in `web/src/runtime/clients.tsx`, `DemoInbox` platform mail in `web/src/runtime/link-page.tsx`, `tests/check_pf4ps_access_panel_browser.ts` 36/36 on a fresh copy (`isolated.sh screens_pf4ps 4581 start --ttl 30 PLATFORM_IDENTITY=local`), tsc, graph, count-any clean.
* In flight when handed over: run-suites `--only` the 24 directly-selected suites + check_csk1s_clients_browser.ts; Opus reviewer (writes `screens/R1.62/review-pf4ps-c.md`) and breaker (`screens/R1.62/break-report-pf4ps-c.md`) on e72e34a34. Those files are uncommitted on the old copy: if absent on the branch, re-launch both on the head.
Next steps for the new lane:
1. Run the two mutations named in the PR body (panel key filter removed; PORTAL_LINK removed) and replace "planned, not yet run" with results.
2. Fix every Important / Blocker / Major with a fail test; post `Reviewer: <verdict> <full head SHA>` after each round (worse of reviewer and breaker); diff-only round 2.
3. On Approve: `gh pr ready`, label `review: approved`, subscribe to PR activity; answer Copilot.
4. When the PR is open: close draft #3771 with a comment pointing to it.
Notes: the Suspend field shows the field's own "This is required." before the server is asked (test accepts it or the server's "Give a reason."). The bare `runtime_case` fixture uses `session_replication_role = replica` (as check_a24). Lead: Lead 37.
