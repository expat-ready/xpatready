Entry points: CS-T1's hosts (R1.75 part 2): `case-tasks-host.ts` `CaseTaskHosts` registers the task hosts `case` and `case_client` on TaskHosts (caseScope with agent/case:show; a client by its file owner or a case in scope), labelled "<case number> · <client>" and "<client> (CL-00012)".
Tables: case, caseClient (reads only)
Tests: tests/check_tk4_task_hosts.ts
