Entry points: PF-29d (R1.75 part 2): `tasks-host.ts` `FrontOfficeTaskHost` registers the task host `fo_person` on TaskHosts (context LEAD: the lead's `visibilityOf` + `sees`, an inactive owner as Unassigned; PROSPECT: the prospect's own rule; agent/prospect:view.own or view.all), labelled "<name> · Lead <number>" or "<name> · <stage> <number>".
Tables: foLead, foProspect, foPerson, platformStaff (reads only)
Tests: tests/check_tk4_task_hosts.ts
