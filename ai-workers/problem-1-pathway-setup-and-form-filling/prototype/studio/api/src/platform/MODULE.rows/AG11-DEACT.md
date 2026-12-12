Entry points: AG11-DEACT (R1.75): `PrismaNotificationPort.notify` skips a deactivated or suspended recipient and returns `NotifyOutcome` (logs `notification_skipped`, reason and kind); `currentHolders(db, firmId, role)` (a role target resolved when it runs); `Tasks.create(…, { automation: true })` (an inactive assignee → Unassigned).
Tests: tests/check_ag11_deact.ts
