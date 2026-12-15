# CP1-PORTAL-PAY: reviewer round 4 (diff only, 24216598..e1dbe538), 15 Dec

Scope: the gates fix agreed by the tech lead (comment 7722822085). Diff: 4 added lines, in `tools/safety/route-sweep.ts:89-90` (one comment line and the ALLOW entry for `POST /api/portal/todos/:id/pay`) and the PR body's "Gates fix" paragraph. Nothing else in route-sweep.ts changed. Findings: 0 Important, 0 Nit, 0 Pre-existing.

1. The reason matches the code. `@PortalClient` is on `@Post(":id/pay")` (portal-todos.ts:115). `payLink` calls `one()` first; a to-do that is not a pay to-do gets the portal's 404 (93-95). The limit is Sample 10 a minute per `accountId|todo` and answers 429 before any write (36-37, 96). A 404 from clientLink becomes `notInFirm("to-do")` (101-103). `clientLink` (pay.ts) takes the row lock `for update` (157), reads only the own person's issued, non-deposit invoice on the own case (158), checks `payAllowed` (159) and `notPayable` under the lock (161), and stores only `sha(token)` (60, 162).
2. The format matches the CP1-PORTAL-Q lines: same comment pattern ("Tech lead agreed 15 Dec." per comment 7722822085), same "guarded by @PortalClient (…)" opening, ending "(CP1-PORTAL-PAY)".
3. `route-sweep.ts --self-test` passes RS1-RS8 (exit 0). The sweep reports 646 writes, 581 guarded, 65 open (41 on the reviewed list, 24 held by the P7 baseline), exit 0. Tree clean.

No round 1-3 finding is reopened.

Reviewer: Approve e1dbe53801ea1c8e0692d9ea830b96313c7a131b
