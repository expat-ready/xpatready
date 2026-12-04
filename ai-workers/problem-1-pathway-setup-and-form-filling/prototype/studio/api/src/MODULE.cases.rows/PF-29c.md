Entry points: PF-29c (R1.75 part 2b): `case-tasks-host.ts` registers the unassigned-cases count on TaskHosts (open cases in the reader's caseScope with no current OFFICER), read by `GET /api/platform/tasks/badge` for agent/case:assign holders (P-806 (2)).
Tests: tests/check_tk3_task_queues.ts
Entry points: PF-29c part 2c: `case-tasks-host.ts` registers the case officer's open after-filing items (C8.2 CaseTask) on TaskHosts for My Tasks (P-806 (1)).
