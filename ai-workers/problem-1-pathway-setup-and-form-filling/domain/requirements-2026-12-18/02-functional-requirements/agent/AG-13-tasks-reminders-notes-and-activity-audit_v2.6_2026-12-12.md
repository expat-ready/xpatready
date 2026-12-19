# AG-13 Tasks, reminders, notes, timeline and audit log

Version 2.6 · 12 Dec 2026 · Status: AG07-D44 applied (the product owner, 12 Dec): when a case's officer changes, the old officer's open tasks on it move too unless the person unticks the box (AG-7-35 rule 8a); previously (v2.5): Batch 6 (30 Nov) rulings applied (AG02-D67, AG02-D68, AG02-D72, AG02-D79; the product owner, 30 Nov); previously (v2.5, batch 5): Batch 5 (30 Nov) rulings applied (AG02-D51, AG02-D57, AG02-D61, AG02-D62, AG02-D63; the product owner, 30 Nov); previously: AG02-D38 knock-on (the product owner, 30 Nov): AG-13-5 rule 12a, a My Tasks row "Open a case for <name>"; previously: AG02-D31 knock-on (the product owner, 30 Nov): AG-13-61 says the Notification Doer is required before Release 1 go-live; previously (v2.4): AG07-D35 knock-on (the product owner, 22 Nov): AG-13-61 rule 3 and A2 "Notification" name three staff notifications; previously (v2.3): AG-09 knock-ons applied to v2.2 (AG09-D2(9), AG09-D9(4), AG13-D14(8)(9), BUILD-39, lead's ruling L6): the document timeline source is read at read time with no AG-09 event, the document has a Notes tab, and the audit view lists document access and download; the list is in Part D (D2, row 2.3). Previously (v2.2): AG-10 v2.1 knock-ons applied to v2.1 (AG10-D1, AG10-D5, AG10-D18); the list is in Part D (D2, row 2.2). v2.1 was approved decisions applied to v2.0; v2.0 was the rewrite of v1.20 in the X-1 format (the AG-07 layout).  
Replaces v2.5, v2.4, v2.3, v2.2, v2.1, v2.0 and v1.20. All seven are frozen in `_archive/`. Do not build from v2.5 or earlier. v2.6 is the only build source.
Previous version: `_archive/AG-13-tasks-reminders-notes-and-activity-audit_v2.5_2026-11-30.md` (v2.4 is `_archive/AG-13-tasks-reminders-notes-and-activity-audit_v2.4_2026-11-22.md`; v2.3 is `_archive/AG-13-tasks-reminders-notes-and-activity-audit_v2.3_2026-11-18.md`; v2.2 is `_archive/AG-13-tasks-reminders-notes-and-activity-audit_v2.2_2026-11-17.md`; v2.1 is `_archive/AG-13-tasks-reminders-notes-and-activity-audit_v2.1_2026-11-17.md`; v2.0 is `_archive/AG-13-tasks-reminders-notes-and-activity-audit_v2.0_2026-11-16.md`; v1.20 is `_archive/AG-13-tasks-reminders-notes-and-activity-audit_v1.20_2026-11-16.md`). The change history is in Part D (D2).  
Part of: Agent (RCIC/Lawyer) Console — Functional Requirements.

---

# Part A — Start here

**Read Part A, then only your chapter.** Part A gives you the story, the words and the build order. One chapter in Part B gives you everything for your slice. You do not need the rest of the file to build one chapter.

Every requirement has a full build card, so a developer or a coding agent can build from one card without asking a question. That makes the file long. The reading path keeps it short for you: Part A, then one chapter, then the parts of Part C that a card names.

## How this file is laid out

| Part | What it holds |
|---|---|
| **A. Start here** | Purpose, key terms, the main flow, one worked example (the Client E family), build order. |
| **B. Build cards** | Nine chapters, one card per requirement, in build order inside each chapter. |
| **C. Rules and tests** | C1 business rules, C2 states, C3 data model, C4 permissions, C5 non-functional rules, C6 what is built today, C7 acceptance tests. |
| **D. Appendix** | Decisions, history, closed questions, withdrawn items and background. Nothing in D is a build instruction. |

The nine chapters:

| Ch | Chapter | Cards | Build-plan package |
|---|---|---|---|
| 1 | Shared rules: attach to any record, who can see it, delete and restore | AG-13-67, AG-13-70 | F2, F3-tasks |
| 2 | Tasks | AG-13-1, AG-13-2, AG-13-3, AG-13-4, AG-13-5, AG-13-6, AG-13-8, AG-13-69 | F3-tasks |
| 3 | Tasks with no owner, and staff who leave | AG-13-62, AG-13-63, AG-13-64 | F3-tasks |
| 4 | Notes | AG-13-20, AG-13-21, AG-13-22, AG-13-23, AG-13-24, AG-13-25 | F3-core (AG-13-21: F2) |
| 5 | Reminders | AG-13-10, AG-13-11, AG-13-12, AG-13-13, AG-13-14, AG-13-15, AG-13-16, AG-13-72 | F3-core (AG-13-11: F10; AG-13-72: J9) |
| 6 | Timeline | AG-13-30, AG-13-31, AG-13-32, AG-13-33, AG-13-34 | F3-core (AG-13-33: J6) |
| 7 | Audit log | AG-13-40, AG-13-41, AG-13-42, AG-13-43, AG-13-44, AG-13-45 | F3-core |
| 8 | Time entries and the timer | AG-13-50, AG-13-51, AG-13-52 | F3-core |
| 9 | Hand-offs with other modules | AG-13-60, AG-13-61, AG-13-65, AG-13-66, AG-13-68, AG-13-71, AG-13-73 | F3-tasks, J1, J8, J9 |

AG-13-7 is withdrawn (AG16-22). It has no card. It is in Part D only.

## How to read a card

Every card has 14 fields, in this order: 1 Outcome, 2 Why, 3 Where, 4 Engine, 5 Rules, 6 States, 7 Data, 8 Access, 9 Events, 10 Safety, 11 Tests, 12 Edge cases, 13 Non-goals, 14 Mode. Field 5 starts with a Client E example, then numbered rules with `input → output`. A business rule quoted in a card is copied by script from Part C1, with its BR number; nobody retypes it. Field 7 writes each field as `plain name (codeName: type)`. A word in a card that is a key term is defined once in A2 and is not redefined in the card. The card header shows the decision IDs that decide the rule and the build status: Built, Partly built, Not built, or Pointer. A Pointer card keeps its ID and names the epic that holds the rule; it has no 14 fields. Build status comes from the code check in C6, not from older documents.

---

## A1 — Purpose in five lines

1. **What it is.** AG-13 holds the work to do, the things to remember, what was said, what happened, and who did what. It is not a place a user goes to. It shows as panels on every record: a person, a client, a case, a document checklist. Every other module uses AG-13. AG-13 uses none of them.
2. **What it covers.** Tasks, subtasks and task templates. My Tasks and the Unassigned task list. Reminders. Notes. The timeline. The audit log. Time entries and the timer. The hand-offs with the automation engine (the Conductor, AG-11) and with other modules.
3. **The outcome.** An immigration firm lives by deadlines and by being able to show what it did. AG-13 makes four things true:
   - Nothing that must be done is forgotten. Every obligation is a task with an owner and a due date, shown in My Tasks, and backed by a reminder when it matters.
   - Nothing that must be remembered is lost. Reminders fire at the right local time, repeat where needed, and stay when staff leave, because they live on the record and not with one person.
   - The full story of a relationship or a case can be rebuilt in seconds, from one timeline per record that can be filtered.
   - Every consequential action can be proved. An audit log that cannot be changed answers who did what to which record, when, and what changed, including who exported client data (AG7-D10).
4. **How.** One attach key, `(entityType, entityId)`, puts any AG-13 record on any host record. It is defined here and reused by every module. Due dates and reminder times are worked out in the firm or office time zone, with business hours. System copy is per locale. What a deadline means comes from the firm's Country Pack, never from code. The same subsystem serves a firm set up for Canada, Australia or the UK with no code change per country (FD-68). A firm with one time zone is the simplest case. The Conductor decides when and why a task or reminder is created. AG-13 keeps the record (BR-18).
5. **What it never does.** It never shows an internal-only note to a client; the wall is enforced on the server (BR-4). It never edits or deletes an audit entry; a correction to a record is a new action that writes its own entry (BR-10). It never masks personal data: a person who may see a record sees it in full, and every export is audited (BR-12, AG7-D10). It never pushes an overdue task to other people: the assignee is reminded, and the "Overdue by person" list shows the rest (AG16-22). It never drops a reminder silently on snooze (BR-9). It never sends a client email with its own code: a client reminder email goes through AG-10's one send path, and AG-13 adds no copy rule of its own: on a case the email is copied like any email a staff member writes on that case (BR-22, AG-10-89). It never sends an automatic message to a client: only a reminder that a person creates may go to the client, and a reminder from the Conductor or the Minder goes to staff only (AG13-D5). It never makes a task from an email by itself (AG16-36, AG16-76). It never holds automation rule logic (BR-18). The timeline writes nothing (BR-16).

**Who uses it.** Every firm role uses AG-13, because every role does work, remembers things, writes notes and is audited. The table gives each job-to-be-done and the chapter that builds it.

| Who | The job | Built in |
|---|---|---|
| Intake (any role; a firm may add a Sales / Intake role, SA6-D12) | "When I finish a call, I want to log a note and set a 'call back Thursday' reminder in two keystrokes, so the next touch isn't lost." | Ch 4, AG-13-20; Ch 5, AG-13-10 |
| Intake (any role; a firm may add a Sales / Intake role, SA6-D12) | "When I start my day, I want one queue of every task due across all my leads, in my time zone." | Ch 2, AG-13-5 |
| Case Officer (the heaviest user of tasks and notes) | "When a case opens, I want a checklist of tasks created from a template, with due dates anchored to the file-open date." | Ch 2, AG-13-4 |
| Case Officer | "When I write a risk on the file, I want it internal-only so it never shows in the client portal." | Ch 4, AG-13-21 |
| Case Officer | "When biometrics are due in 30 days, I want a reminder I can snooze if the client asks for time." | Ch 5, AG-13-10, AG-13-13 |
| Licensed user (consultant) | "When I give advice, I want it on the timeline and in the audit trail under my name (the licensed person), not a staff member's." | Ch 6, AG-13-30; Ch 7, AG-13-40 |
| Licensed user (consultant) | "When I review a junior's file, I want to see every action taken and reassign overdue tasks." | Ch 6, AG-13-30; Ch 2, AG-13-6 |
| Case Manager / Team Lead | "When I review the team, I want to see overdue tasks by person and reassign in bulk." The Owner checks the same "Overdue by person" list on the team view. | Ch 9, AG-13-68; Ch 2, AG-13-6 |
| Owner / Principal | "When the regulator or a client disputes something, I want an audit trail that cannot be changed, proving who did what and when." | Ch 7, AG-13-40 to AG-13-44 |
| Owner / Principal | "When staff leave, I want their reminders and tasks to stay on the records." | Ch 3, AG-13-63, AG-13-64; Ch 5 |
| Billing / Finance | "When I or a consultant spend time on a file, I want a time entry that flows to the invoice." Billing is owned by AG-6; this role uses AG-13's time entries and audit. | Ch 8, AG-13-50, AG-13-52 |
| Client (portal, read-restricted) | "When I log in, I want to see the status notes my firm shared with me — and never their internal notes." The client-visibility flag is the guard. The client never sees staff tasks; the client's to-dos are AG-15 work items (AG-15-18; CP-01). | Ch 4, AG-13-21; Ch 6, AG-13-33 |
| Super Admin (control plane, outside the firm's scope) | "When investigating an incident, I want a cross-tenant audit read." It uses a separate `system/*` permission and is never a firm user. | Ch 7, AG-13-44 |

**There is no single "AG-13 screen".** AG-13 shows as panels on every host record: a Tasks tab, a Notes tab, an Activity/Timeline tab, and reminders inline. It adds two screens that cross records: **My Tasks** (my tasks and reminders, ranked, in my time zone) and the **audit log viewer**. Permissions (C4) keep three things apart: doing work, seeing all the firm's work, and reading the audit log.

---

## A2 — Key terms

<!-- KEY-TERMS: blocks marked "glossary" are copied word for word from 99-Phasing-and-Glossary v1.23; do not edit them here. Blocks marked "new" are written from AG-13 v1.20 and are to be added to the glossary. -->

**The records and how they attach**

<!-- new -->
<!-- term:attach-key -->
**Attach key** (`entityType`, `entityId`) — The attach key is the pair that puts an AG-13 record on its host record: a type value and the host's id. Every task, subtask, reminder, note, time entry, timeline event and audit entry uses it, and each row also carries `firm_id`. `entityType` is a controlled value (`party | client | case | document | …`); a new host type is configuration, not a migration. *Example:* Client C adds a note to case C-2026-00012. The note is saved with `entityType` = `case`, the case's id as `entityId`, and Maple Immigration's `firm_id`. *Not the same as:* one column per host type, which AG-13 does not use.
<!-- /term -->

<!-- new -->
<!-- term:context-tag -->
**Context tag** (`contextType`, `contextId`) — Work about a lead or a prospect attaches to the person (`entityType` = `party`). The context tag says which lead, prospect or case the item relates to: `contextType` is `LEAD`, `PROSPECT` or `CASE`, and `contextId` is its id (AG-02 C3.7). There is no prospect host. Nothing is re-pointed or moved when the person is engaged, becomes a client, or a case opens. *Example:* Client C's task on Client B as a lead sits on Client B's person record with `contextType` = `LEAD`. It is still there, with the same tag, after Client B becomes a client. *Not the same as:* the attach key, which names the host record itself.
<!-- /term -->

<!-- glossary -->
<!-- term:person-record -->
**Person record** (`Party`) — Every real person on a case has one person record, kept once and reused on all their cases. Their details, answers and consent are stored with it. *Example:* Client D, age 8, gets her own person record when she is added to the case. Her record gives her no portal login and no emails. *Not the same as:* the client file record, which holds the firm's own fields.
<!-- /term -->

<!-- glossary -->
<!-- term:client-file-record -->
**Client file record** (`ClientFile`) — The client file record holds the firm's own details for one person or employer who is a lead or client: the lifecycle stage, the client number, the file owner and the office. It is AG-02's table; client fields never go on the person record (BUILD-1). It is created when a person becomes a lead, or when a person becomes a client directly through Add client, the client import, a work-permit case or "make this person a client" (BUILD-3). *Example:* Client B becomes a client. His record shows client number CL-00001, file owner Client C and his office. *Not the same as:* the person record, which holds name, email, phone and language.
<!-- /term -->

<!-- glossary -->
<!-- term:lead -->
**Lead** (`Lead`) — A lead is a person who showed interest. It records how and when they arrived, who owns it (`Lead.ownerUserId`) and when the firm first answered. It has no type, stage or value. *Example:* Client B's Meta ad form of Mon 12 Oct 2026 is lead L-00031. *Not the same as:* a prospect, which is a sale being worked, or a lead representative, who is a licensed person on a case.
<!-- /term -->

<!-- glossary -->
<!-- term:prospect -->
**Prospect** (`Prospect`) — A prospect is a sale being worked. It has a type (Individual or Corporate), a pipeline, a stage, an owner and an expected value. A click on Engage creates it. *Example:* P-00017 is Client B's sale, Individual, now in stage Engaged. *Not the same as:* a lead, who is only a person who showed interest.
<!-- /term -->

<!-- glossary -->
<!-- term:client -->
**Client** (client file record and `Party`) — A client is the person or employer the firm works for. It is a person record, or an employer record, with a client file record added. *Example:* Client B became client CL-00001 when his retainer was signed by him and by the firm (one of the three ways to become a client, AG02-D2). *Not the same as:* an applicant, who is any person named on a filing.
<!-- /term -->

<!-- glossary -->
<!-- term:case -->
**Case** (`Case`) — A case is the firm's work for one client in one destination country. It holds one or more filings and the people on them. *Example:* Case C-2026-00012 is the Client E family's move to Canada. It holds three filings. They are Client B's employer-specific work permit, Client A's open work permit and Client D's study permit. *Not the same as:* a filing, which is one application inside a case.
<!-- /term -->

**Tasks**

<!-- new -->
<!-- term:task -->
**Task** (`Task`) — A task is one unit of work. It is attached to any record, or to nothing but the firm. It has a title, an optional description, an optional assignee, a due date, a priority (Low, Medium, High, Urgent), a status (Open, In Progress, Completed, Cancelled), an optional category, subtasks, and an optional template it came from. A person, a template or the Conductor can create it. *Example:* Client C has the task "Collect documents" on case C-2026-00012, due Fri 20 Nov 2026. *Not the same as:* a reminder, which is a nudge at a set time; or a small checklist tick inside the file, which has no owner and date and never becomes a task (AG-13-65).
<!-- /term -->

<!-- new -->
<!-- term:subtask -->
**Subtask** (`Subtask`) — A subtask is one ordered item inside a task. It is done or not done, and it may have its own assignee and due date. It is marked required or optional. The parent task shows progress (done subtasks out of all subtasks) and cannot be completed while a required subtask is open (BR-5). Subtasks never change on their own (AG13-D2). *Example:* "Collect documents" has three required subtasks: passport, ECA and IELTS. Two are done, so the task shows "2 of 3". *Not the same as:* a task created from a template, which is a full task of its own.
<!-- /term -->

<!-- new -->
<!-- term:task-template -->
**Task template** (`TaskTemplate`) — A task template is a reusable, ordered set of task and subtask definitions. Each item's due date is a number of days (`relativeDueDays`) from an anchor event (`anchorEvent`), such as case-opened, biometrics-requested or decision-received. Applying a template to a record creates real tasks, once per template and record (BR-6). A template belongs to the firm or is seeded by the system. A Service may link one template (AG-13-4). *Example:* A template item is due 30 days after the case opens on Thu 5 Nov 2026. That is Sat 5 Dec 2026, a closed day, so the task is due Fri 4 Dec 2026. *Not the same as:* a Conductor rule, which decides when and why work is created.
<!-- /term -->

<!-- new -->
<!-- term:my-tasks -->
**My Tasks** (no code name) — My Tasks is the personal task list. It shows every task assigned to me and every task I assigned to others, sorted by urgency: overdue, then due today, then due this week. It is never filtered by the Individual / Corporate view; each task shows a workspace label (Individual or Corporate), and a lead's task shows the label of the lead's own workspace like any other task (AG17-D6, AG17-D61; AG02-D79). Tasks assigned to me that are due today or overdue also show as the "My Tasks" section of the home screen (AG-11-115). *Example:* On Mon 16 Nov 2026 Client C opens My Tasks and sees his Client E tasks first, because one is overdue. *Not the same as:* the list of other people's tasks, which needs `agent/task:view.all`; or Needs you, which holds drafts waiting for approval.
<!-- /term -->

<!-- new -->
<!-- term:overdue -->
**Overdue** (no code name) — Overdue is a flag worked out each time a list is read, in the firm or office time zone. It is never a stored status (BR-3). An overdue task reminds its assignee and nobody else (AG16-22). *Example:* Client C's task is due Fri 20 Nov 2026. On Mon 23 Nov the list shows it as overdue; no "overdue" value is saved. *Not the same as:* a task status, which is Open, In Progress, Completed or Cancelled.
<!-- /term -->

<!-- new -->
<!-- term:unassigned-task-list -->
**Unassigned task list** (no code name) — The Unassigned task list holds open tasks with no assignee. It is a filter beside My Tasks. Holders of `agent/task:assign` and of `agent/task:view.all` can open it and assign tasks one at a time or in bulk. A home-screen badge counts unassigned work until it is cleared. There are no alert emails and no repeat reminders (AG1-D7). *Example:* Client F skips Client H's tasks in the handover. They appear in the Unassigned task list. *Not the same as:* Unassigned leads, AG-02's list, where a lead's task with no assignee shows on the lead's row (AG-2-13c); or an Unassigned case, which has no case officer.
<!-- /term -->

<!-- glossary -->
<!-- term:unassigned -->
**Unassigned** (no code name) — A case is Unassigned when it has no case officer. A missing reviewer or lead representative does not make it Unassigned. *Example:* The Client E case has no case officer yet, so it appears in the Unassigned list. *Not the same as:* "Needs a lead representative", a separate filter for cases with no lead representative.
<!-- /term -->

<!-- glossary -->
<!-- term:take-it -->
**Take it** (`agent/case:edit`) — Take it is one click that makes you the case officer of an unassigned case. Anyone who can edit cases may use it, for themselves only. *Example:* Client C clicks Take it on the Client E case and becomes its case officer. Adding a colleague instead needs the permission to assign cases. *Not the same as:* Take it on a mailbox conversation, which makes you the owner of an email thread.
<!-- /term -->

<!-- glossary -->
<!-- term:handover -->
**Handover** (`agent/case:assign`) — When someone leaves, "Hand all open work to" moves their open cases to one colleague. ExpatReady pre-selects the colleague who shares most of their cases, otherwise the Owner. *Example:* Client H leaves, and the screen suggests Client C, "already on 6 of Client H's 8 cases". Skipped cases land in Unassigned tagged "From Client H", and closed cases stay with her. *Not the same as:* Take it, which claims one unassigned case for yourself.
<!-- /term -->

<!-- new -->
<!-- term:overdue-by-person -->
**"Overdue by person"** (no code name) — "Overdue by person" is a list on the team view. It groups overdue tasks by assignee, for users who can see those tasks. Under each owner it also lists each filed conversation that AG-10 marks Waiting on us for more than 2 working days. It sends no alert to anyone (AG16-22, AG16-29). *Example:* Client F opens the list and reads "Client C — 2 overdue tasks · 1 waiting on us". *Not the same as:* an escalation, which pushes an alert to other people; AG-13 has none for tasks.
<!-- /term -->

<!-- new -->
<!-- term:make-task -->
**"Make task"** (`sourceMessageId`) — "Make task" is a button on an email, placed by AG-10. It opens a task with the title filled from the subject, assigned to the email's owner, due in 2 working days and linked to the email. One click saves it (AG-13-71). *Example:* Client I clicks Make task on Client B's email on Fri 13 Nov 2026. The task is for Client C and is due Tue 17 Nov 2026. *Not the same as:* an automatic task; ExpatReady never makes a task from an email by itself.
<!-- /term -->

**Reminders**

<!-- new -->
<!-- term:reminder -->
**Reminder** (`Reminder`) — A reminder is a nudge at a set time, attached to any record. It is delivered on a channel (In-App, Email or Both) to a recipient scope (the assigned user, the client, or both), and it may repeat. A person or the Conductor creates it; both write the same record type on the same queue (BR-7). *Example:* Client C sets "Remind me about this case, Mon 16 Nov 2026, 09:00". *Not the same as:* a task, which is work with an owner; or the reply reminder, which is AG-02's firm setting for new leads.
<!-- /term -->

<!-- new -->
<!-- term:reminder-occurrence -->
**Reminder occurrence** (`Reminder` row; `seriesId`, `occurrenceIndex`) — A reminder occurrence is one scheduled firing of a reminder. Its status is Pending, Sent, Cancelled, Snoozed, Skipped or Failed. After each send, a repeating reminder schedules its next occurrence. *Example:* A monthly reminder for "the 1st at 9am" has one occurrence for 1 Dec 2026 and, after it is sent, a new one for 1 Jan 2027. *Not the same as:* the series, which is all the occurrences of one reminder.
<!-- /term -->

<!-- new -->
<!-- term:snooze -->
**Snooze** (`snoozedFromId`) — Snooze moves a fired or pending reminder to a later time: 15 minutes, 1 hour, tomorrow, or a custom time. It creates the next occurrence at the new time and marks the current one Snoozed. The action is audited. The obligation is never dropped (BR-9). *Example:* On Mon 16 Nov 2026 Client C snoozes a reminder to "tomorrow". A new occurrence is set for Tue 17 Nov 2026. *Not the same as:* cancel, which takes the reminder off the queue for good.
<!-- /term -->

<!-- new -->
<!-- term:recurrence -->
**Recurrence** (`recurrence`, `maxRepeatCount`) — Recurrence is how a reminder repeats: Once, Every Month, Every Year, or Repeat After N Days, with an optional cap on the number of repeats. The next time is worked out in the firm or office time zone and is safe across daylight-saving changes. *Example:* "9am on the 1st" fires at 9am local time every month, before and after a clock change. *Not the same as:* snooze, which moves one occurrence once.
<!-- /term -->

<!-- new -->
<!-- term:skip-if-stale -->
**Skip-if-stale** (status `Skipped`) — Before a reminder fires, the worker checks that it still applies. It is skipped if the host case is closed or inactive, if the Conductor rule that created it no longer matches, if its record is deleted, or if its lead or prospect is closed or lost. A skipped reminder is not delivered and is marked Skipped (BR-8). Reminders on recorded dates, such as a permit expiry, and the expiry-watch reminders are not skipped when the case closes (AG-7-34, AG17-D63). *Example:* A reminder is pending on a case that has since closed. At its time it is skipped and Client C gets nothing. *Not the same as:* the daily duplicate check, which stops the same reminder reaching the same person twice in a day.
<!-- /term -->

<!-- new -->
<!-- term:remind-me-if-no-reply -->
**"Remind me if no reply"** (`kind` = `NO_REPLY_WATCH`) — "Remind me if no reply" is an option on sending an email, placed by AG-10. The person asks to be reminded in 3 days (the default), 7 days or on a date. If no reply has come by then, the home screen shows "No reply from [client] · N days". It clears itself when a reply arrives, on any channel (email, WhatsApp or portal chat), and "No reply needed" clears it in one click. An automatic reply does not count as a reply (AG-13-72, AG13-D4, AG10-D18(7)). *Example:* Client C sends an email on Mon 16 Nov 2026 with 3 days. From Thu 19 Nov his home screen shows "No reply from Client B · 3 days". *Not the same as:* the reply reminder, AG-02's firm setting for new leads; or a follow-up email, which this never sends.
<!-- /term -->

<!-- glossary -->
<!-- term:reply-reminder -->
**Reply reminder** (firm timing) — The reply reminder is one optional setting on the Timings screen: "Remind us if a new lead has no reply after: Off / 1 hour / 4 hours / 1 working day / custom". It is Off by default. When a firm switches it on, 1 hour is pre-selected (AG02-D13(1)). When on, it covers leads from the reminder doors only. The reply is the first response: a logged call, inbound or outbound; a message a person writes and sends; or a booking a staff member makes with the person (AG02-D13(3), AG02-D14(2)). Unassigned leads always shows how long each lead has waited, in the firm's open hours, and `firstResponseAt` records the first response (AG02-D7). *Example:* L-00031 arrives at 08:20, Maple opens at 09:00 and Client C calls at 09:20, so the lead waited 20 open minutes. *Not the same as:* a target or a breach. There is no response clock.
<!-- /term -->

<!-- glossary -->
<!-- term:expiry-watch -->
**Expiry watch** (no code name) — Expiry watch reminds staff before a person's status expires, such as a work permit, study permit, visitor record or PR card. Staff get reminders 30, 15, 7 and 2 days before. For a closed case, one more comes 90 days before. The watch keeps running after the case closes. It stops by itself when a new expiry is recorded for the same status, or when a renewal or extension is submitted. Staff may also click "Stop watching" and give a reason. Clients get reminders 30 and 7 days before: on by default for an open case, off for a closed one, with an unsubscribe link in every email. *Example:* Client B's work permit expiry is recorded, so Client F gets reminders before it, even after the Client E case closes. *Not the same as:* a government deadline, which sits on a government step. The full list of status dates is specified in the AG-11 review.
<!-- /term -->

**Notes**

<!-- new -->
<!-- term:note -->
**Note** (`Note`) — A note is a dated, authored, rich-text entry attached to any record. It may have attachments. It shows on the record's Notes tab and on its timeline, under the author's name. Every note is internal-only or client-visible. *Example:* Client C writes a note on case C-2026-00012 after a call with Client B. *Not the same as:* a message to the client, which is sent through AG-10.
<!-- /term -->

<!-- new -->
<!-- term:internal-only-note -->
**Internal-only note** (`visibility` = `internal-only`) — An internal-only note is seen only by firm staff who have note access on that record. It is the default. It never reaches the client portal, by any client-facing path (BR-4). *Example:* Client C writes "work history looks weak, refusal risk" on Client B's case and leaves it internal-only. Client B opens the portal and the note is not there. *Not the same as:* a client-visible note.
<!-- /term -->

<!-- new -->
<!-- term:client-visible-note -->
**Client-visible note** (`visibility` = `client-visible`) — A client-visible note is shown to the client in the portal as a status or update note. Marking a note client-visible is a deliberate action. It needs `agent/note:share-with-client`, it is audited, and the composer shows the badge "This will be visible to the client". *Example:* Client C marks the note "Your documents are complete" client-visible. Client B sees exactly that note in the portal. *Not the same as:* an internal-only note, which the portal never returns.
<!-- /term -->

<!-- new -->
<!-- term:mention -->
**@mention** (`mentions[]`) — An @mention names a colleague inside a note. Typing `@` offers only active staff of the same firm who can see the record the note is on. Saving the note raises a `note-mention` notification that links to the note. A deactivated user is never offered, mentioned or notified (BR-15). A suspended person is not offered. A mention never grants access to a record (AG-13-22). *Example:* Client C types `@` and picks Client F in a note. Client F gets a `note-mention` notification that opens the note. *Not the same as:* assigning a task, which gives the person work with a due date.
<!-- /term -->

<!-- new -->
<!-- term:pin -->
**Pin** (`isPinned`) — A pin keeps an important note at the top of the record. It is set per note, it is audited, and a pinned note is shown differently from the others. *Example:* Client C pins the note that holds Client B's key instruction, so it stays at the top of the case. *Not the same as:* priority on a task.
<!-- /term -->

<!-- new -->
<!-- term:recently-deleted -->
**Recently deleted** (no code name) — Recently deleted holds a deleted note or task for 30 days. "Undo" shows for 10 seconds first. After that, a person can restore the item, back to where it was, if they hold the delete key for that kind of record and can see the record. The Owner and Admin hold all delete keys. A deleted note is narrower: only a person who could have deleted it can restore it, so its author, the Owner or an Admin. After 30 days it is removed permanently. The screen is in Settings → Security & your data and is owned by AG-16. It is for staff only (AG-13-70, AG16-21). *Example:* Client C deletes a note on Mon 16 Nov 2026. He can restore it from Recently deleted for 30 days. *Not the same as:* the audit log, which is never deletable.
<!-- /term -->

**Timeline and audit**

<!-- glossary -->
<!-- term:timeline -->
**Timeline** (no code name) — The timeline is a case's history in one paged list. It shows stage changes, documents, forms, deficiencies, submissions, government steps, decisions, notes, tasks, messages, reminders and appointments (bookings on the case, AG-7-110). It is built from the other modules and is not a log of its own. *Example:* Client C opens the Client E timeline and sees "Biometrics requested" for Client A on 2 Dec 2026. *Not the same as:* the audit log, which is the compliance record.
<!-- /term -->

<!-- new -->
<!-- term:timeline-source -->
**Timeline source** (`sourceType`, `sourceId`) — A timeline source is one kind of typed record that the timeline reads: note, task, reminder, call, comm, document, timer, stage or audit. The timeline creates no events of its own. The list of sources is configuration: a new module that writes a typed record with `(entityType, entityId, occurredAt)` appears on the timeline with no change to timeline code. Each source has a presenter that gives the icon, the verb, the summary line and the link. *Example:* A time entry on case C-2026-00012 appears on the case timeline through the `timer` source. *Not the same as:* a timeline row; the timeline stores none (BR-16).
<!-- /term -->

<!-- glossary -->
<!-- term:audit-log -->
**Audit log** (`AuditLog`) — The audit log is the record of sensitive actions, and it cannot be changed. Each entry shows who did what, to what, and the values before and after. *Example:* Client I passes Client D's warning. The audit log records Client I, the reason and the time. *Not the same as:* the timeline, which is a readable history for staff.
<!-- /term -->

<!-- new -->
<!-- term:audit-entry -->
**Audit entry** (one row of `AuditLog`) — An audit entry records one consequential action: who did it, to which record, when, from which browser (user agent), and the values before and after, with secrets removed. The fields follow SA-11-2; the IP address rules are SA-11's (SA11-D16). It is inserted once and never changed. A correction to a record is a new action that writes its own entry (BR-10). *Example:* Client C marks a note client-visible. An audit entry records Client C, the note, the time, and the visibility before and after. *Not the same as:* a timeline item, which is the readable history for staff.
<!-- /term -->

<!-- new -->
<!-- term:hash-chain -->
**Hash chain** (`prevHash`, `entryHash`) — The hash chain seals the audit log. Each entry stores `entryHash = H(payload ‖ prevHash)`, so each entry is tied to the one before it. The chain is per firm, or global with a partition per firm. A verifier walks the chain on a schedule and flags any broken link (BR-11). A broken link raises the platform alarm `audit.chain_integrity_failure` and the Super Admin console banner (SA-11-6). The firm Owner is not alerted, and the firm viewer shows no badge. *Example:* The verifier finds an entry in Maple's log whose `prevHash` does not match. The platform alarm is raised. Client F is not alerted. *Not the same as:* a signature or an outside store; the chain sits in the database.
<!-- /term -->

<!-- glossary -->
<!-- term:notification -->
**Notification** (`Notification`) — A notification alerts a staff member only when someone hands them work. AG-07 raises three: assigned to me, review requested from me and my review sent back (AG07-D35, 22 Nov: an approval waiting shows in Needs you and raises no notification). The notice itself is sent by AG-11's Notification Doer once it is built; until then the work shows in the queues and Needs you (BUILD-27). Everything else shows on the case, the timeline and the queue, with no alert. *Example:* Client I is notified "review requested from me" when Client C sends the Client E case for review. A document arriving sends no alert. *Not the same as:* a class-2 message box, which writes to the client.
<!-- /term -->

**Time**

<!-- new -->
<!-- term:time-entry -->
**Time entry** (`TimerEntry`) — A time entry is the record of effort on a record: the date, the minutes, a description, an activity type, whether it is billable, the rate per hour and the amount worked out from them. It flows to billing in AG-6 and appears on the timeline as an effort event (BR-17). *Example:* Client C logs 85 minutes on case C-2026-00012 with the description "Drafted memorandum". *Not the same as:* a task, which is work to do; or the timer, which is the live control.
<!-- /term -->

<!-- new -->
<!-- term:timer -->
**Timer** (no code name) — The timer is the live start/stop control. Each person has one timer. It starts from a case *(changed batch 6 knock-on — AG02-D68)* and shows in the header with the elapsed time. The start time is stored on the server, so it survives a reload or another device. Stop opens the time-entry form filled with the exact minutes; nothing is saved until the person saves (AG-13-51, AG13-D3). *Example:* Client C starts the timer on the Client E case and stops it after 1 h 25 min. The form opens with 85 minutes. *Not the same as:* a time entry, which is the saved record.
<!-- /term -->

<!-- new -->
<!-- term:activity-type -->
**Activity type** (`TimerActivityType`) — An activity type says what kind of work a time entry records. A type belongs to the firm or is a system type. It is managed with `agent/activity-type:manage`. *Example:* Client C picks the activity type "Drafting" on his time entry. *Not the same as:* a timeline source type, which says where a timeline item comes from.
<!-- /term -->

**Clocks and days**

<!-- new -->
<!-- term:working-day -->
**Working day and calendar day** (no code name) — A working day is a day the case's office is open: not a weekend and not one of the firm's closed days (AG16-6, AG16-45). A calendar day is any day. AG-13 counts in calendar days for task-template due dates (AG13-D1) and for "Remind me if no reply". It counts in working days for "Make task" (2 working days), for the Waiting on us threshold (more than 2 working days), and for a due date counted back from a government date (AG-13-69). A date that lands on a closed day moves earlier, never later; the government date itself never moves. *Example:* A permit expires Sun 7 Mar 2027. "2 working days before" gives Thu 4 Mar 2027. *Not the same as:* business hours, which are the open hours inside a working day.
<!-- /term -->

<!-- glossary -->
<!-- term:business-hours -->
**Business hours and closed days** (no code name) — Business hours are the days and hours the firm is open. The default is Monday to Friday, 9:00 to 17:00. The closed days are the firm's own list, empty at first, so every weekday counts as open. *Example:* The firm adds 1 Jan as a closed day. ExpatReady offers suggested holidays but saves nothing until the firm clicks Add. *Not the same as:* a government date, which closed days never move.
<!-- /term -->

<!-- glossary -->
<!-- term:government-date -->
**Government date** (no code name) — A government date is a calendar date that never moves for the firm's closed days. A reminder counted back from it lands on the last open day on or before the computed day. The case shows the date with its weekday. *Example:* The firm has closed 1 Jan. Client A's deadline stays Fri 1 Jan 2027. The "2 working days before" reminder lands on Wed 30 Dec 2026. *Not the same as:* the target date, which follows the firm's closed days.
<!-- /term -->

<!-- glossary -->
<!-- term:office-time -->
**Office time** (`Office.timezone`) — A time tied to an office is shown in that office's time zone. It is labelled, such as "10:00 (Calgary)", when it differs from yours; nothing is converted. *Example:* Client C in Toronto sees the Client E booking as "10:00 (Calgary)". *Not the same as:* the person time zone, which decides when messages reach the client.
<!-- /term -->

<!-- glossary -->
<!-- term:person-time-zone -->
**Person time zone** (`PartyProfile.timezone`) — The person time zone is the person's own IANA time zone, held on their details. ExpatReady fills it from the address, else a phone code that covers one zone, else the case's office. It shows "(auto)", and staff can edit it. *Example:* Client B's address is in Dubai, so his details show "Time zone: Dubai (auto)". *Not the same as:* office time, which is shown in the office's time zone.
<!-- /term -->

<!-- glossary -->
<!-- term:country-pack -->
**Country pack** (`CountryPack`) — The pack is the set of programs, forms, document lists and government steps that ExpatReady keeps for one country. Firms use it but cannot change it. They can only add document requests to a case. *Example:* The Client E case runs on the Canada pack, so its forms and government steps come from there. *Not the same as:* a Playbook, which is a ready-made automation.
<!-- /term -->

**People and lists**

<!-- glossary -->
<!-- term:starter-roles -->
**Starter roles** (`firm-owner` to `firm-read-only`) — A firm starts with six roles: Owner, Admin, Case Manager, Case Officer, Billing / Finance and Read-only. They say what a user may do. *Example:* Client C holds the Case Officer role, so he can edit cases. On the Client E case he is also its case officer. *Not the same as:* the case officer team slot, which is one person on one case.
<!-- /term -->

<!-- glossary -->
<!-- term:case-officer -->
**Case officer** (`OFFICER`) — The case officer does the day-to-day work on a case: documents, forms and getting it ready. A paralegal does this job too, so there is no separate paralegal role. *Example:* Client C is case officer on the Client E case and collects the family's documents. *Not the same as:* the lead representative, who is accountable for the file.
<!-- /term -->

<!-- glossary -->
<!-- term:file-owner -->
**File owner** (`fileOwnerUserId`) — The file owner is the staff member who owns a client. It is set on the client file record, not on a case. It is set from the facts: an existing file owner stays; otherwise the person who adds the client, the person who makes someone a client, the employer's file owner for a work-permit case, or the owner the import gives (BUILD-18). A client with no file owner shows in **Unassigned clients**, where anyone who can edit clients can **Take it** or **Assign** it, even with own-only visibility (BUILD-25). *Example:* Client C is file owner of client CL-00001. *Not the same as:* the case officer, who does the day-to-day work on one case.
<!-- /term -->

<!-- glossary -->
<!-- term:unassigned-leads -->
**Unassigned leads** (no code name) — Unassigned leads is the list of open leads that have no owner (`Lead.ownerUserId` empty). *Example:* Lead L-00031 sits in Unassigned leads from 08:20 until Client C takes it. *Not the same as:* Unassigned cases, tasks or conversations. Those are different lists in other epics. A one-user firm never sees it: its user owns every lead (X-4).
<!-- /term -->

<!-- glossary -->
<!-- term:needs-you -->
**Needs you** (no code name) — Needs you is each person's list of drafts and proposals waiting for their approval. Nothing in it runs by itself, and a draft is approved inline when the approver is already acting. *Example:* A Filler draft for Client B's form waits in Client F's Needs you until she approves it. *Not the same as:* the whole Home screen, because Needs you is only section 1 of it.
<!-- /term -->

**Automation**

<!-- new -->
<!-- term:conductor -->
**The Conductor** (AG-11) — The Conductor is the automation engine. It owns when and why a task is created or a reminder is scheduled: the rules, triggers, date-field planners and sequences. It calls AG-13's task-create and reminder-schedule services, the same services a person uses, and it listens to AG-13's events (BR-18). *Example:* The rule "remind 14 days before every document deadline" is the Conductor's. The reminder it creates is an AG-13 record. *Not the same as:* AG-13, which owns the records, their life cycle, their screens and their APIs.
<!-- /term -->

<!-- new -->
<!-- term:doer -->
**Doer** (no code name) — A Doer is a named action that the Conductor invokes. The subsystem a Doer acts on is this module. AG-13 names three everyday Doers that follow rules and need no AI: the Tasker, the Reminder and the Minder. *Example:* A Conductor rule runs the Tasker, and a normal task appears on Client B's record. *Not the same as:* the record the Doer writes, which AG-13 owns.
<!-- /term -->

<!-- new -->
<!-- term:tasker -->
**Tasker** (Doer) — The Tasker is the Doer whose record is the task. It creates a task through AG-13's task-create service. *Example:* "Make task" on Client B's email uses the Tasker (AG-13-71). *Not the same as:* a task template, which is a stored set of task definitions.
<!-- /term -->

<!-- new -->
<!-- term:reminder-doer -->
**Reminder** (Doer) — The Reminder is the Doer whose record is the reminder. It schedules a reminder through AG-13's reminder-schedule service. *Example:* "Remind me if no reply" uses the Reminder Doer (AG-13-72). *Not the same as:* a reminder, the record itself; or the Minder.
<!-- /term -->

<!-- new -->
<!-- term:minder -->
**Minder** (Doer) — The Minder is the Doer that holds standard deadlines. Any module registers a standard deadline with the Minder directly. It is always on and needs no firm set-up (AG-11-47, AG17-D55, AG17-D70). A standard deadline with an owner and a due date can create a task (AG-13-65). *Example:* A government step on the Client E case registers its deadline with the Minder, and Client C gets a task for it in My Tasks. *Not the same as:* the Conductor, which drives only the reminders a firm designs.
<!-- /term -->

---

## A3 — The main flow

One subsystem, defined once, attached to any host record. Each box names the chapter that builds it. Solid lines are data. Dotted lines are the audit trail and the notifications.

```mermaid
flowchart TB
    subgraph Entities["Any host record (the attach targets)"]
      P["Person<br/>(a lead or prospect is a<br/>context tag on the person)"]
      CL[Client]
      CA[Case]
      DOC["Document and other records"]
    end
    subgraph CC13["AG-13, defined once"]
      T["Task and subtask<br/>Ch 2; no owner or staff leave: Ch 3"]
      R["Reminder occurrence<br/>Ch 5"]
      N["Note<br/>Ch 4"]
      TM["Time entry and timer<br/>Ch 8"]
      A[("Timeline<br/>built at read time<br/>Ch 6")]
      AU[("Audit log<br/>append-only<br/>Ch 7")]
    end
    Entities -- "(entityType, entityId) + firm_id, Ch 1" --> T
    Entities -- "(entityType, entityId) + firm_id, Ch 1" --> R
    Entities -- "(entityType, entityId) + firm_id, Ch 1" --> N
    Entities -- "(entityType, entityId) + firm_id, Ch 1" --> TM
    T --> A
    R --> A
    N --> A
    TM --> A
    T -. "every change" .-> AU
    N -. "every change" .-> AU
    R -. "every change" .-> AU
    COND[["Automation engine<br/>(the Conductor, AG-11)<br/>hand-off: Ch 9"]] -- "creates a task" --> T
    COND -- "schedules a reminder" --> R
    NOTIF[["Notification Doer (AG-11)<br/>Ch 9"]] -. "@mention · task-assigned · reminder-fired" .-> N
```

**How an audit entry is written (Ch 7).** No UPDATE and no DELETE reach the table. The chain makes a change visible.

```mermaid
flowchart LR
    ACT["Any action that changes data:<br/>create, update, delete, export, login"] --> INT["Audit interceptor or service"]
    INT --> DIFF["Work out the before → after diff<br/>and remove secrets"]
    DIFF --> SEAL["Seal the row: prevHash + entryHash<br/>(hash chain)"]
    SEAL --> APP[("FirmAuditEvent<br/>INSERT only")]
    APP -. "read inside the firm" .-> AR1["Owner / Admin<br/>agent/audit:read"]
    APP -. "read across firms" .-> AR2["Super Admin<br/>(SA-11)"]
    APP -. "check on a schedule" .-> VER["Chain check:<br/>platform alarm on a broken link"]
    X["UPDATE / DELETE"] -.->|"denied by the database (RLS, no grant)"| APP
    note1["Retention: kept for 7 years;<br/>no firm setting; no entry is deleted"]
    APP --- note1
```

**Where a task sits (C2.1).** The status is the behaviour; a firm may change the labels.

```mermaid
stateDiagram-v2
    [*] --> Open : create (manual / template / Conductor)
    Open --> InProgress : start work
    InProgress --> Open : reopen / unstart
    Open --> Completed : complete (all required subtasks done)
    InProgress --> Completed : complete
    Open --> Cancelled : cancel (reason)
    InProgress --> Cancelled : cancel (reason)
    Completed --> Open : reopen (audited)
    Cancelled --> [*]
    Completed --> [*]
    note right of Completed : completedAt + completedBy stamped;<br/>may advance a Conductor sequence
    note right of Open : dueDate evaluated in firm/office time zone;<br/>overdue is a derived flag, not a stored state
```

**Where a reminder occurrence sits (C2.2).** A person or the Conductor creates it as **Pending**. Only a person's reminder may go to the client; a reminder from the Conductor or the Minder goes to staff only (AG13-D5). At its time it fires and becomes **Sent**; a repeating reminder then creates the next Pending occurrence. If it is stale at its time, it is not delivered and is marked **Skipped**. Cancel ends the whole series and makes it **Cancelled**. If its email cannot be delivered after AG-10's retries, it becomes **Failed** and the person who set it is told. Snooze creates the next Pending occurrence and marks the current one **Snoozed**.

**The other records.** A note goes Draft → Saved (internal-only or client-visible) → Edited → Deleted (C2.3). An audit entry is Sealed and never moves (C2.4). A time entry goes Running → Stopped/Saved → Edited, and its billing states follow AG-6-67: not invoiced, on a draft invoice, invoiced (C2.5). AG-13 has no write-off of a time entry.

---

## A4 — How the work moves: the Client E family

One worked example runs through every chapter. The firm is Maple Immigration. Its people are Client F (Owner, licensed user, lead representative), Client C (case officer), Client I (case reviewer) and Client H (a staff member who later leaves). The client is Client B (CL-00001), with his wife Client A and their daughter Client D (8). The case is C-2026-00012. Each moment below ends with where it is built.

1. **A task on Client B while he is a lead (Mon 12 Oct 2026).** Client B is a lead. Client C adds the task "Call Client B back", due Tue 13 Oct 2026. The task attaches to Client B's person record (`entityType` = `party`) with the context tag `contextType` = `LEAD`. There is no prospect host and no lead host. In My Tasks the task shows the label of the lead's own workspace, "Individual" or "Corporate", like any other task (AG02-D79). Who can see the task is decided by the one shared check of AG-7-90. Client B is then engaged, becomes a client on Sun 1 Nov 2026, and his case opens on Thu 5 Nov 2026. Nothing is re-pointed: his tasks and notes stay on his person record, each with its tag. → Ch 1, attach model (C3.1, BR-1) and AG-13-67; Ch 2, AG-13-1, AG-13-5.

2. **A task template when the case opens (Thu 5 Nov 2026).** Maple's Service for this case links one task template. When case C-2026-00012 opens, the template is applied once, as a person would apply it. Real tasks are created. The case starts with no case officer, so the tasks are created unassigned and show in the Unassigned task list. Client C clicks Take it the same day and becomes the case officer. The unassigned template tasks that named the case officer, or named no role, are assigned to him. A task that named the case reviewer waits until the case has a reviewer. Due dates count calendar days from the case-opened day. "7 days after" gives Thu 12 Nov 2026. "3 days after" gives Sun 8 Nov, a closed day, so the task is due Fri 6 Nov 2026. "30 days after" gives Sat 5 Dec, so the task is due Fri 4 Dec 2026. A date never moves before the anchor day. Applying the template again is blocked: "already applied to this entity". If Maple changes the template next week, Client B's tasks do not change. → Ch 2, AG-13-4 (AG13-D1, AG13-D10, AG13-D12, BR-6); Ch 3, AG-13-62.

3. **Subtasks, complete and reopen (Mon 9 Nov to Thu 12 Nov 2026).** The task "Collect documents" has three required subtasks: passport, ECA and IELTS. On Mon 9 Nov Client C ticks two. The task shows "2 of 3" and cannot be completed. On Tue 10 Nov he ticks the third and completes the task. `completedAt` and `completedBy` are stamped and `task.completed` is emitted. An open optional subtask stays open; completing does not tick it. On Thu 12 Nov Client C reopens the task. The reopen is audited. Every subtask stays as it was; Client C unticks the one that needs redoing. Who ticked each subtask, and when, is kept. → Ch 2, AG-13-3, AG-13-8 (AG13-D2, BR-5).

4. **An internal note with an @mention, and a client-visible note (Tue 10 Nov 2026).** Client C writes a note on the case: "work history looks weak, refusal risk". He leaves it internal-only, which is the default, and pins it. He types `@`, picks Client F, and saves. Client F gets a `note-mention` notification that links to the note. Client B opens the portal and the note is not there. Client C then writes a status note and marks it client-visible. The composer shows "This will be visible to the client", and the action is audited. Client B sees exactly that note in the portal. → Ch 4, AG-13-20, AG-13-21, AG-13-22, AG-13-23 (BR-4, BR-15).

5. **A personal reminder and a snooze (Mon 16 Nov 2026).** Client C sets a reminder on the case for Mon 16 Nov, 09:00, for himself. Maple's time zone is America/Toronto. At 09:00 Toronto time the reminder fires and is marked Sent, whatever the server clock says. Client C snoozes it to "tomorrow". A new occurrence is set for Tue 17 Nov 2026, the current one is marked Snoozed, and the action is audited. The obligation is not dropped. → Ch 5, AG-13-10, AG-13-13 (BR-3, BR-9).

6. **"Make task" from an email (Fri 13 Nov 2026).** An email from Client B, subject "Re: Documents", is filed to the case. Client I clicks **Make task**. The form opens with the title "Re: Documents", the assignee Client C (the email's owner is the case officer), and the due date Tue 17 Nov 2026: 2 working days after Friday, with the weekend skipped. The task is linked to the email and attached to the case. Client I clicks Save. She needs `agent/task:create`; the default assignee needs no `agent/task:assign`. With AI on, the Sorter suggests a clearer title, and Client I accepts or ignores it. With AI off, the title is the subject. The timeline shows "Task from email". → Ch 9, AG-13-71 (AG16-61, AG13-D4).

7. **"Remind me if no reply" (Mon 16 Nov 2026).** Client C sends Client B an email and turns on "Remind me if no reply" with 3 days. The due date is the send date plus 3 calendar days: Thu 19 Nov 2026. Client B's out-of-office reply arrives on Tue 17 Nov; it is an automatic reply and does not count. From the start of Thu 19 Nov, in Client C's office time zone, his home screen shows "No reply from Client B · 3 days" in the section "Waiting on us / No reply". Client B replies that afternoon and the item disappears. If no reply were needed, Client C would click "No reply needed" once. Nothing is sent to Client B, and no other alert is sent. → Ch 5, AG-13-72 (AG16-36, AG13-D4).

8. **The timeline.** Client I opens the timeline of C-2026-00012. She sees one typed list, newest first: the notes, the tasks, the reminder, the email and the time entry. The list is built at read time from those records; no timeline row is written. It loads one page at a time and never fetches the full history. Client I filters to notes with one click. Client B's portal timeline shows only client-visible items. A user who cannot see the case does not find its timeline. → Ch 6, AG-13-30, AG-13-31, AG-13-32, AG-13-33 (BR-16).

9. **A time entry with the live timer (Tue 17 Nov 2026).** Client C clicks Start on the case. The header shows the elapsed time. The start time is on the server, so a reload does not lose it. After 1 h 25 min he clicks Stop. The time-entry form opens with 85 minutes. He adds "Drafted memorandum" and saves; nothing is saved without that click. On a case whose fee is Hourly, the rate is filled from the case's hourly rate, for example CAD 200, and Client C may change it on the entry. The entry appears on the case timeline and is available to AG-6 for the invoice. → Ch 8, AG-13-50, AG-13-51, AG-13-52 (AG13-D3, BR-17).

10. **An audit entry.** Each change above wrote an audit entry. Client F holds `agent/audit:read`, which Owner and Admin have by default. She opens the firm audit viewer and finds the entry for the note Client C made client-visible: who, which note, when, and the visibility before and after. Her view is firm-wide: it includes entries about records she could not otherwise open. There is no edit and no delete. A correction to a record is a new action that writes its own entry. The whole log is kept for 7 years, and Maple has no setting for that. Client F can export the firm audit list as a CSV file, and the export is itself an entry (`export.egress`). If the chain broke, the platform alarm and the Super Admin console banner would show it; Client F is not alerted. → Ch 7, AG-13-40, AG-13-41, AG-13-42, AG-13-44, AG-13-45 (BR-10, BR-11, BR-13).

11. **Client H leaves: the task handover (Mon 23 Nov 2026).** Client F deactivates Client H. The handover screen of AG-01 shows the main choice "Hand all open work to ___". Every active staff member of the firm is offered. Client F picks Client C and confirms. A task of Client H's on a case follows the case to Client C. A task tagged to a lead or prospect follows that lead or prospect to Client C. Every other task is a personal task and follows the main choice to Client C. Only open tasks move. Client H's completed and cancelled tasks keep her name, shown as "(Inactive) Client H". From now on Client H is never offered as an assignee or an @mention, and she gets no task, reminder or mention notification. → Ch 3, AG-13-63, AG-13-64 (AG01-8, AG1-D5, AG1-D6, BR-19).

12. **The Unassigned task list.** If Client F chooses "Skip for now", Client H's open tasks become unassigned. They appear in the Unassigned task list, each tagged "From Client H", and the home-screen badge counts them until they are cleared. One click filters the list to the tasks tagged "From Client H". No alert email is sent, no reminder repeats, and no overdue reminder goes out, because there is no assignee. A user who holds `agent/task:assign` opens the list and assigns the tasks, one at a time or in bulk. A task on a client or case shows there only to a user who can also see that client or case. The same list receives a task that a Conductor rule would have given to a deactivated person. → Ch 3, AG-13-62 (AG1-D7, AG01-21, AG-11-46).

**Side moments used by later chapters.** Client F opens "Overdue by person" and reads "Client C — 2 overdue tasks · 1 waiting on us"; nothing is sent to anyone (Ch 9, AG-13-68). Client C deletes a note; "Undo" shows for 10 seconds, then the note can be restored from Recently deleted for 30 days (Ch 1, AG-13-70). A permit expires Sun 7 Mar 2027; a task due "2 working days before" is due Thu 4 Mar 2027 (Ch 2, AG-13-69). A standard deadline fires on a file whose owner is deactivated; the task is created unassigned, and the users who hold `agent/case:assign` are told "<file> — <deadline> — no active owner. Reassign?" (Ch 9, AG-13-66).

---

## A5 — Build order and dependencies

Build the chapters in this order. The packages and their gates come from the build plan (`BUILD-PLAN_v1.2_2026-11-15.md` §3.1 and §7). "Build after" lists the chapters whose contract a chapter needs. "Pending" is work that blocks or limits the chapter. Code paths are in `ERv2-sanitized` at `dev` `3973bc22d`; C6 has the full evidence.

**Hard gate (build plan §3.1).** The contract owner freezes the F2 attach contract, including the person-level parent kind and where case and client documents attach, before anyone builds F3-tasks. F3-tasks also waits for the F3-core timeline and reminder interfaces (stubs are allowed) and for AG07-ME1 on `dev`.

| Ch | Build after | Build-plan package | Other epics and built code it needs | Pending (blocks or limits the chapter) |
|---|---|---|---|---|
| **1 Shared rules** | None inside AG-13. F1 (person, client file, case core) comes first. | F2 (attach contract, one visibility rule); F3-tasks (AG-13-67, AG-13-70; the notes half of AG-13-70 is built in F3-core) | AG-07: shared visibility check (AG-7-88, AG-7-90). AG-02: context tag (AG-02 C3.7). SA-06: SA6-D6. AG-16: Recently deleted screen. Built: the `Note` table attaches by `entity_type` + `entity_id` with `firm_id` and forced row-level security (`apps/api/prisma/models/firm-records.prisma:77-92`; `apps/api/infra/02-rls-policies.sql:128-133`); an entity-type registry with 27 rows (`packages/contracts/src/schemas/entity-type.ts:124-252`). | The F2 contract freeze. The registry has no row for a task, a reminder or a time entry. No shared visibility check and no Recently deleted exist on `dev` (C6.3). |
| **2 Tasks** | 1; the Ch 5 reminder interface and the Ch 6 timeline interface (stubs allowed) | F3-tasks. AG-13-4 and AG-13-5 are needed by J1. AG-13-69 needs F6. | AG07-ME1 on `dev`. AG-11: the Conductor, home screen (AG-11-115), clocks (AG-11-110, AG-11-119), letter task (AG-11-122). AG-10: letter task (AG-10-71). AG-16 and AG-02: Services and the template link. AG-01: office time zone, business hours, closed days. AG-17: type label (AG17-D6). AG-2-45: Nurture rows. F6: the open-day calendar. Built: nothing. The `tasker` capability name is reserved (`packages/contracts/src/schemas/capability.ts:290-303`). Screens exist on an in-memory store only (`ERv2-frontend/src/features/tasker/tasker-store.ts:1-6`). | The four corrections to the Tasks work plan before its T0 freeze (build plan §7). `TASK_PORT` and `TASK_CREATE_PORT` are on an unmerged branch only (C6.3). No working-day calendar on `dev`. Template content is pending the immigration expert. |
| **3 Tasks with no owner, and staff who leave** | 2 | F3-tasks | AG-01: deactivation screen and handover (AG1-D5, AG1-D6, AG01-8), suspension (AG01-29(3)). AG-11: unassigned automation tasks (AG-11-46), badge (AG-11-115). AG-02: Unassigned leads (AG-2-13c). AG-07: in-file checklist items move with the case. Built: nothing. | No "(Inactive) Name" label on `dev` (C6.3). |
| **4 Notes** | 1 | F3-core; AG-13-21 in F2 | AG-11: Notification Doer for `note-mention`. CP-01 and AG-15: the portal read. Built: the `Note` table and one insert function used by the import only (`apps/api/src/notes/note.service.ts:44-61`); a `note.created` event (`packages/contracts/src/events/platform.events.ts:311-315`). | No notes route. `NoteService.create` cannot complete (`note.service.ts:191-196`). `Note` has no visibility, rich text, mention, pin, author, edit, delete or deleted marker (C6.3). The catalogue holds `agent/note:view.all` and `agent/note:write`; AG-13 names `agent/note:list`, `:create`, `:edit`, `:delete` and `:share-with-client` (C6.2, C4). |
| **5 Reminders** | 1 | F3-core. AG-13-11: F10. AG-13-72: J9. | AG-10: the one send path and consent gate (AG-10 BR-1, AG-10-22, AG-10-89), the composer option, "Tell the client" (AG-10-73). AG-11: the Conductor, the Minder (AG-11-47), expiry watch (AG-11 §3.4a), home screen (AG-11-115). AG-12: the Automatic messages page, the only home of automatic client messages (AG16-76). SA-05: the "Reminder from your consultant" frame (A.10 #1, SA-5-68). AG-07: reminders on recorded dates (AG-7-34). AG-01: office time zone and business hours. Built: nothing. The `minder` capability name is reserved (`capability.ts:290-303`). `OnboardingReminder` belongs to AG-01, not to this chapter. | F10 (thin automation core) for AG-13-11. No notification store or Notification Doer exists (C6.3). |
| **6 Timeline** | 1. It grows as Ch 2, 4, 5 and 8 add their sources. | F3-core. AG-13-33: J6. The screen part is F9 (one timeline). | The source records of other epics: `Call`, `Communication`, `Document` (AG-10, AG-09), stage changes (AG-07). AG-2 §7: the same timeline choice. CP-01 and AG-15: the portal timeline. Build plan rule: no second copy of the timeline (D-7). Built: nothing. | None beyond Ch 1. |
| **7 Audit log** | None. Most of it is built. | F3-core (audit hook-up) | SA-11: the Super Admin audit read, and the 7-year keep period (SA-11-14). Built: AG-13-41 (`apps/api/infra/02-rls-policies.sql:1420-1427`), AG-13-42 (`apps/api/src/audit/chain-append.service.ts:141-168`; `apps/api/src/audit/chain-verify.service.ts:103`), AG-13-44 (`apps/api/src/governance/audit-read.controller.ts:88-136`). Partly built: AG-13-40 (`chain-append.service.ts:87`), AG-13-43 (`apps/api/src/governance/export/export-release.service.ts:408-409`), AG-13-45 (no delete grant on audit rows, `apps/api/infra/02-rls-policies.sql:1426-1427`). | Build work: the value-level diff and the user agent on an entry; the filters and search in the firm viewer; the platform alarm and console banner (SA-11-6); the export of the audit list as CSV (AG-13-43). The key for that export is an open question (D9, row 85). |
| **8 Time entries and the timer** | 1 | F3-core; needed by J3 and J4 for hourly fees | AG-05 and AG-06: the Fees panel hourly rate, "Bill unbilled time", invoicing. Built: nothing. Screens exist on an in-memory store only. | None beyond Ch 1. |
| **9 Hand-offs with other modules** | 2 and 5; AG-13-66 also needs 3 | F3-tasks (AG-13-60, AG-13-61, the task half of AG-13-68); J1 (AG-13-71); J8 (AG-13-65, AG-13-66); J9 (the Waiting on us half of AG-13-68). AG-13-60 is needed by F10 and AG-13-61 by F4. | AG-11: the Conductor, the Minder (AG-11-47), the Notification Doer (BUILD-27), home screen (AG-11-115), clocks (AG-11-110, AG-11-119). AG-10: Waiting on us and conversation owner (AG-10-76), the Make task button. AG-16: each person's notification settings (AG16-14). AG-07: the case notification rule (AG-7-39). AG-01: `agent/case:assign`. AG-05 and AG-06: the home-screen items of AG-13-73. Built: a domain-event outbox (`apps/api/prisma/models/events-rails.prisma:15`); `ConductorBus` with no consumer (`apps/api/src/events/conductor-bus.ts:23-24`). | The Minder and the Notification Doer are not built. Until the Notification Doer is built, an assigned task shows in My Tasks with no notice (BUILD-27). F10 for the Conductor. F6 for the closed days. |

**Content the immigration expert must supply, with the founder as final authority.** AG-13 defines structure and behaviour. These values are confirmed by the expert:

- The content of the seeded task templates for each country pack: which tasks, which anchors, and which `relativeDueDays` for biometrics, medical, PR-card and document deadlines.
- The deadline meaning that a reminder is anchored to: what a given date means in law, and how far ahead to nudge.
- Which note and timeline items are fit to show as client-visible by convention.
- The bilingual (FR-CA) wording of the system copy for tasks, reminders and notes.

**Who owns what — the Conductor and AG-13 (BR-18).**

| Side | Owns |
|---|---|
| **AG-13** | The records, their life cycle, their screens and their APIs: tasks, reminders, notes, the timeline, the audit log and time entries. |
| **The Conductor (AG-11)** | The automation: when and why a task is created or a reminder is scheduled (rules, triggers, date-field planners, sequences). |
| **The contract between them** | The Conductor calls AG-13's task-create and reminder-schedule services, the same services a person calls. AG-13 emits events (`task.completed`, `note.created` and others) that the Conductor can listen to; for example, completing a task advances a sequence. Neither side builds the other's part again. |
| **Doers** | The Tasker and the Reminder are Doers. The Doer is the action the Conductor invokes. The subsystem it acts on is this module. |

Two examples. "Remind 14 days before every document deadline" is a Conductor rule that calls AG-13 to create reminder occurrences. "Remind me about this lead Thursday" is a person calling the same AG-13 reminder service directly. Both produce the same `Reminder` rows on the same queue: one record type, two creators, no duplication (BR-7). They differ in the recipient. Only the person's reminder may go to the client. The Conductor's reminder goes to staff only, as a notification (AG13-D5, BR-22).

---

# Part B — Build cards

One chapter per area, in build order. Each card is complete on its own.

## Chapter 1 — Shared rules: attach to any record, who can see it, delete and restore

### What you build

This chapter builds the three rules that every other chapter of AG-13 stands on. The first is the attach model: one way to attach a note, task, reminder, time entry, activity event or audit entry to any record. The second is the visibility rule: who can see an attached item (AG-13-67). The third is the delete rule: Undo, then 30 days in Recently deleted, then permanent removal (AG-13-70). AG-13 is where the attach model is defined. The attach model has no requirement ID of its own in AG-13; this chapter opening carries it in full, and C3.1 holds the same model as data.

The attach model, in full:

1. **One key for every cross-cutting record.** A Note, Task, Reminder, Time entry, Activity event or Audit entry is attached to its host by a type value and an id: `(entityType, entityId)`. It is not attached by one column per host type. This is the most important structural decision in the module.
2. **Host type.** `entityType` is a controlled reference value that can be extended: `party | client | case | document | …`. Adding a new host type is configuration, not a migration.
3. **Leads and prospects attach to the person.** Work about a lead or a prospect attaches to the person (`entityType = party`) with a context tag: `contextType` (`LEAD`, `PROSPECT` or `CASE`) and `contextId` (AG-02 C3.7). There is no prospect host (AG02-D10(11), AG02-D14(5), BUILD-40). There is one person record per real person, and items about a lead, prospect or client attach to that person (X-2). One attach rule everywhere: notes, tasks and documents attach to the person with a context tag, so a note written on the prospect still shows on the client and the case (AG02-D42(b)). The client screen uses the same contact block and the same composer as the prospect screen (Log a call, Note, Email, WhatsApp, Task, Reminder), so a note, task or reminder written there behaves as it does before signing; AG-13 owns note, task and reminder (AG02-D41).
4. **Host id.** `entityId` is the host's id, a string UUID. The model changes legacy integer ids to strings at the boundary, so the column is uniform.
5. **Index.** `(firm_id, entityType, entityId, occurredAt)` is on every cross-cutting table. "All tasks, notes or activity for this entity, newest first" is one covering index scan.
6. **Tenant key on every row.** Every cross-cutting row carries `firm_id`, enforced by row-level security (RLS). Isolation never depends on the join to the host record.
7. **Nothing is re-pointed.** When a person is engaged, becomes a client, or a case opens, nothing is re-pointed or moved. The notes, tasks and timeline stay on the person record, each tagged with the lead, prospect or case it relates to. Nothing is orphaned (AG02-D10(11), BUILD-40, AG-02 C3.7).
8. **The host must exist in the caller's firm.** `(entityType, entityId)` must resolve within the caller's `firm_id`. An attach to a host that does not exist, or to a host of another firm, is rejected.

  > **BR-1** (copied from Part C1): <!-- br:BR-1 -->Every cross-cutting record (Task, Subtask, Reminder, Note, Timer, Activity, Audit) is keyed by `(entityType, entityId)` and is also stamped with `firm_id`. Isolation never depends on the join to the host record. `entityType` is a controlled value that can be extended by configuration.<!-- /br -->

Design implications:

- New host types and new timeline sources are configuration, not migrations. One pattern scales to Client, Document, SQR and Invoice without touching the cross-cutting schemas.
- No service holds one branch per host type. A new host needs no schema change and no service change on the cross-cutting tables.
- No fetch is unbounded. My Tasks, the entity panels and the timeline are all paginated. Budgets: read p95 ≤ 300 ms; write p95 ≤ 600 ms.
- `firm_id` is stamped on every cross-cutting row, RLS is enabled and forced, and every resolve is firm-scoped, including edit and delete. Until RLS exists on a table, application-side scoping is the backstop.
- The model is locked as the structural backbone of the module: `(entityType, entityId)` plus `firm_id` on every row; items about a lead or prospect attach to the person with a context tag and are never re-pointed (AG02-D10(11), BUILD-40, AG-02 C3.7).

Depends on: build-plan package F2 holds the attach contract itself (the attach-to-anything model, the one visibility rule, the person-level parent kind, and the note client-visible flag and share key). **Hard gate:** the contract owner freezes the F2 attach contract first, before anyone builds F3-tasks. AG-13-67 and AG-13-70 are in package F3-tasks; the notes half of AG-13-70 is built with the notes work in F3-core. Other chapters: every chapter of AG-13 uses this one; Chapter 2 (tasks) and Chapter 4 (notes) hold the records that AG-13-70 deletes. Other epics: AG-07 (the shared-core visibility check AG-7-88, and AG-7-90 for items on a person), AG-02 (the person record and the context tag, AG-02 C3.7), AG-16 (the Recently deleted screen in Settings → Security & your data; the build plan lists it as AG-16-65 in package F5). Pending outside AG-13: the F2 contract freeze; the AG-07 visibility check, which is not in code (C6.3); the Recently deleted screen.

### The Client E family here

Client B was a lead, then a prospect, and became a client of Maple Immigration on Sun 1 Nov 2026. His case C-2026-00012 was created on Thu 5 Nov 2026. The notes and tasks written while Client B was a lead stay on his person record, tagged `LEAD`. The ones written while he was a prospect stay there too, tagged `PROSPECT`. Nothing moved on 1 Nov or on 5 Nov. Client C, the case officer, adds a note and a task to the case. Client H cannot open C-2026-00012. Client C assigns her one task on it. Client H sees the task and its title in My Tasks, the parent shows "restricted", and she completes the task. On Mon 16 Nov 2026 Client C deletes a note by mistake. "Undo" shows for 10 seconds. He misses it, opens Recently deleted and restores the note to the case.

### Screens

- No screen of its own for the attach model. It shows as the Tasks, Notes, Timeline and Reminders panels on every host record.
- My Tasks and the task itself: a task on a record the user cannot open shows the parent as "restricted", with no name, number, status or link.
- After a delete: "Undo", shown for 10 seconds.
- Recently deleted: Settings → Security & your data. The screen is owned by AG-16. It is staff-only. Each person sees there what they could restore (AG16-105(1)).

### Data flow

1. A person or the automation engine (the Conductor, AG-11) creates a cross-cutting record on a host.
2. The server validates the input by schema and resolves `(entityType, entityId)` inside the caller's `firm_id`. A host that does not exist, or a host of another firm, is rejected.
3. The row is written with `entityType`, `entityId` and `firm_id`. A row about a lead or a prospect is written on the person (`entityType = party`) with `contextType` and `contextId`.
4. Every read is scoped to the caller's `firm_id` and then passes the visibility check of AG-13-67.
5. A list for one host is read through the index `(firm_id, entityType, entityId, occurredAt)`, newest first, one page at a time.
6. When the person is engaged, becomes a client or a case opens, no row is changed.
7. A delete of a note or task shows "Undo" for 10 seconds, then moves the item to Recently deleted for 30 days, then removes it permanently (AG-13-70).

### What is built today

- The tenant key is `firm_id` with RLS enabled and forced on `Note` (`apps/api/infra/02-rls-policies.sql:128-133`) (C6.2).
- One cross-cutting table uses the attach pair today: `Note`, with `entity_type` + `entity_id` and no database foreign key (`apps/api/prisma/models/firm-records.prisma:72-92`) (C6.2).
- An entity-type registry gates the note write (`apps/api/src/platform/entity-type-registry.service.ts:8`). It has 27 rows, including `CLIENT`, `CASE`, `PARTY`, `PROSPECT`, `DOCUMENT` and `NOTE` (`packages/contracts/src/schemas/entity-type.ts:124-252`). It has no row for a task, reminder or time entry (C6.2).
- No shared visibility check exists on `dev` at `3973bc22d` (C6.3). The firm audit read applies no record visibility (`apps/api/src/audit/audit-read.service.ts:457-487`).
- `Note` has no deleted marker, and there is no Recently deleted code (C6.3, C6.4).

### Cards in build order

#### AG-13-67 — Visibility of tasks, reminders, notes and time entries      Decision: SA6-D1, SA6-D6(a), SA6-D6(b), SA6-D6(c), SA6-D6 (assignee), SA6-D10, AG02-D14(5), X-2, AG13-D12   Status: Not built

- **1. Outcome.** A user sees a note, task, reminder or time entry only when they can see the record it is attached to; a user who is assigned a task on a record they cannot open still sees that task and can complete it.
- **2. Why.** Visibility is open by default, and a firm makes a role own-only by removing the "see all" keys (SA6-D1). An attached item must not show more than its parent shows (SA6-D6). Work that is assigned must still reach the person who has to do it (SA6-D6, assignee).
- **3. Where.** AG-13, every read path of tasks, notes, reminders, time entries and the timeline. The check itself is the AG-07 shared-core visibility check (AG-7-88), and AG-7-90 for items on a person; AG-13 calls it and does not write a second one. NEW: no shared visibility check exists in `ERv2-sanitized` (C6.3; C6.4 "No code found"). The existing firm audit read applies no record visibility (`apps/api/src/audit/audit-read.service.ts:457-487`), which matches rule 13. Code names that differ from AG-13: the search binding for notes uses the key `agent/note:view.all` (`packages/contracts/src/schemas/finder-binding.ts:99`), a key AG-13 does not use (rule 11).
- **4. Engine.** Rules. Doer: none. No AI step; identical with AI off.
- **5. Rules.** Example: Client H cannot open C-2026-00012. Client C assigns her the task "Call the translator" on that case. Client H sees the task and its title in My Tasks. The parent shows "restricted". She completes the task. She sees no name, number, status or link of the case.
  1. A note, task, reminder or time entry attached to a client or case is visible exactly to the users who can see that client or case. The AG-07 shared-core visibility check (AG-7-88) decides. Client C can see C-2026-00012 → Client C sees its notes; Client H cannot open it → Client H does not see its notes.
  2. An item attached to a person, with a context tag of a lead, prospect or case, is visible as AG-7-90's one shared check decides. AG-02 adds no rule of its own (AG02-D14(5)). A note on Client B's person record tagged `LEAD` → shown to the users AG-7-90 allows.
  3. The server applies the check on every read path: the entity's Tasks, Notes and Reminders tabs, My Tasks, the Unassigned list, the timeline, search, counts and badges, notifications, @mention pickers (a user is not offered a record they cannot see), and export.
  4. A task not attached to a client or case is listed with `agent/task:view.own` for its own assignee or creator, and with `agent/task:view.all` for every firm task. Client C creates an unattached task "Order letterhead" → Client C sees it with `agent/task:view.own`; Client F sees it with `agent/task:view.all`.
  5. `agent/task:view.all` is seeded on all six firm starter roles: Owner, Admin, Case Manager, Case Officer, Billing / Finance and Read-only. A firm removes it from a role to make that role own-only (SA6-D1).
  6. An unassigned task is visible to holders of `agent/task:view.all` and to holders of `agent/task:assign` (SA6-D6; AG-13-62). A note or task on a person follows AG-7-90 (AG02-D14(5)).
  7. My Tasks still shows the user's own items.
  8. Visibility is evaluated at read time against the user's current role and the parent's current owner. A reassignment takes effect on the next read.
  9. Being assigned an item on a record the user cannot see does not, by itself, reveal the record. A user who is assigned a task attached to a client or case they cannot open sees the task and its title in My Tasks and on the task itself. The parent record is shown as "restricted": no name, number, status or link. The assignee can complete the task (SA6-D6, assignee).
  10. Nothing else of the parent is shown through the task: not the client or case name, its other tasks, notes, documents or timeline. The task does not appear on the parent's own tabs or timeline for this user.
  11. Search, counts, notifications and @mention pickers follow the same rule. They may carry the task title, never the parent's details. The @mention picker offers only active staff who can see the record the note is on, and a mention never grants access to a record (AG-13-22, AG13-D12). Client C types `@` in a note on C-2026-00012 → Client H, who cannot see the case, is not offered. Notes have no see-all key: a note follows its parent's visibility.
  12. Per record type, the keys carry the same limit. Reminders: only reminders whose parent the user can see, or the user's own unattached reminders. Time entries: an entry attached to a client or case is visible only to users who can see that parent, for `agent/time-entry:view.own` and for `agent/time-entry:view.all`. Timeline: the read returns an item only if the viewer may see the entity the timeline belongs to, and each typed source also applies the visibility of its own record; a timeline on a case the user cannot see is not found (AG-13-30).
  13. The check does not apply to the audit viewer. The firm audit read is firm-wide for every holder of `agent/audit:read` (AG-13-44).
  14. The rule is enforced on the server on every path of rule 3, and never by hiding rows in the client. Every endpoint is checked at route level and at object level (`firm_id`), and reads also pass the parent's visibility check.
  > **BR-21** (copied from Part C1): <!-- br:BR-21 -->A cross-cutting record attached to a client or case is visible only to users who can see that client or case (AG-7-88). There is one exception: the assignee of a task sees that task and its title, with the parent shown as "restricted", and can complete it (AG-13-67). A record attached to a person (context lead, prospect or case) is visible as AG-7-90 decides (AG02-D14(5)). An unattached task is visible by `agent/task:view.own` (own) or `agent/task:view.all` (all). An unassigned task is visible by `agent/task:view.all` or `agent/task:assign`. This is enforced on the server on every path in AG-13-67, and never by hiding rows in the client.<!-- /br -->
  > **BR-2** (copied from Part C1): <!-- br:BR-2 -->Every read, write, edit and delete is scoped to the caller's `firm_id`, enforced by row-level security (RLS). An edit or a delete by id alone is forbidden. A cross-tenant read is for the Super Admin only, through `system/*`.<!-- /br -->
- **6. States.** None. Visibility is computed at each read and is never stored.
- **7. Data.** No new entity and no new field. The check reads, on each record (C3.1): firm (`firm_id`: reference; tenant key), host type (`entityType`: reference value), host id (`entityId`: reference), and for items on a person the context type (`contextType?`: `LEAD` / `PROSPECT` / `CASE`) and context id (`contextId?`: reference). For tasks it also reads the assignee (`assigneeUserId?`: reference) and the creator (`createdBy`: reference). Tenant boundary: `firm_id`. Retention: none; nothing is stored.
- **8. Access.** `agent/task:view.own`; `agent/task:view.all`; `agent/task:assign` (opens the Unassigned list); `agent/reminder:list`; `agent/reminder:delete`; `agent/note:list`; `agent/note:create`; `agent/note:edit`; `agent/note:delete`; `agent/timeline:list`; `agent/time-entry:view.own`; `agent/time-entry:view.all`. The parent's own visibility comes from AG-07 (AG-7-88; AG-07 holds `agent/case:view.all`) and from AG-7-90 for a person. `agent/audit:read` is outside this check (rule 13). Default-deny, additive, always inside the caller's `firm_id`.
- **9. Events.** None. The check writes no audit entry and emits no domain event. AG-13 states none.
- **10. Safety.** The check runs on the server; hiding a row on the screen is never the control. A notification, a count or a search result never carries the details of a parent the user cannot see.
  **Person decides:** the firm decides which roles keep `agent/task:view.all`. A person with `agent/task:assign` decides who gets a task. The check itself decides nothing for a person.
  **Duplicate beats a miss (AG16-60):** a task assigned to a user is always listed for that user, with the parent shown as "restricted", so assigned work is not missed. No client message is involved.
- **11. Tests.**
  - Given Client C can see C-2026-00012 and Client H cannot, when each opens the case's Notes tab, then Client C sees the notes and Client H gets nothing of the case.
  - Given Client C assigns Client H a task on C-2026-00012, when Client H opens My Tasks, then she sees the task and its title, the parent shows "restricted" with no name, number, status or link, and she can complete the task.
  - Failure state: given Client H holds that task, when she searches, reads counts, receives the notification or opens the case's tabs or timeline, then she gets the task title only and never the case name, its other tasks, notes, documents or timeline.
  - Given an unassigned task, when a holder of `agent/task:view.all` or of `agent/task:assign` opens the Unassigned list, then the task is listed.
  - Given Maple removes `agent/task:view.all` from Client H's role, when Client H lists tasks, then she sees only her own unattached tasks and the tasks on records she can see.
  - Given C-2026-00012 is reassigned from Client C to another officer, when Client C reads again, then the result follows his current role and the case's current owner.
  - Given Client F holds `agent/audit:read`, when she opens the audit viewer, then she sees audit rows about records she cannot otherwise see.
  - Failure state: given Client H cannot see C-2026-00012, when Client C types `@` in a note on that case, then Client H is not offered in the picker.
  - AI OFF: same results (no AI step).
- **12. Edge cases.** A task assigned to a user who cannot open its client or case → the assignee sees the task and title in My Tasks, the parent shows "restricted" with no name, number, status or link, and the assignee can complete the task; nothing else of the parent is shown, and the task does not appear on the parent's own tabs or timeline for this user. A person is engaged, becomes a client, or a case opens → nothing is re-pointed or moved; rows stay on the person with their context tag (`LEAD`, `PROSPECT` or `CASE`); nothing is orphaned; rule 2 still decides who sees them. The parent is reassigned → the next read uses the new owner (rule 8). **Clicks:** none added or removed.
- **13. Non-goals.** No second visibility check inside AG-13; AG-7-88 and AG-7-90 decide. No rule from AG-02: items on a person do not use the prospect keys `agent/prospect:view.all` / `agent/prospect:view.own` (AG-2-64); AG-7-90 decides (AG02-D14(5)). No see-all key for notes. No record-visibility check on the audit viewer (AG-13-44). No hiding of rows in the client as the control. No "Contact" record: one person record per real person (X-2). No access to a record through a mention (AG13-D12).
- **14. Mode.** HARDEN (tenancy, auth).
<!-- src: 71, 90, 98-102, 106, 297, 302, 459, 482, 493, 506, 513, 629, 756, 768, 797, 799, 800, 803, 806-809, 812, 813, 820 -->

#### AG-13-70 — Deleting notes and tasks      Decision: AG16-21, AG16-104, AG16-105(1), AG13-D4, AG13-D12, AG13-D13, AG13-D14   Status: Not built

- **1. Outcome.** A person who deletes a note or a task can undo it for 10 seconds, and a person who holds the delete key for that kind of record and can see the record can restore it for 30 days, back to where it was. A deleted note can be restored only by a person who could have deleted it.
- **2. Why.** A delete made by mistake must not lose the firm's record (AG16-21). The firm needs no settings and no approval step for this.
- **3. Where.** AG-13 note and task delete paths; the Recently deleted screen in Settings → Security & your data, owned by AG-16. NEW: no delete, soft-delete or Recently deleted code exists for notes or tasks (C6.3; C6.4 "No code found"). `Note` has no deleted marker (`apps/api/prisma/models/firm-records.prisma:77-92`). The application role may `DELETE` rows of `Note` today (`apps/api/infra/02-rls-policies.sql:134`). `note.deleted` is defined with no emitter (`packages/contracts/src/events/platform.events.ts:365`).
- **4. Engine.** Rules. Doer: none. No AI step; identical with AI off.
- **5. Rules.** Example: On Mon 16 Nov 2026 Client C deletes a note that he wrote on C-2026-00012. "Undo" shows for 10 seconds. Client C misses it. The note sits in Recently deleted for 30 days. Client C is the author, holds `agent/note:delete` and can see the case, so he restores it, and it is back on the case's Notes tab.
  1. After a delete, "Undo" shows for 10 seconds. The value is fixed; there is no setting (AG13-D12). Client C deletes a note and clicks Undo within 10 seconds → the note is back. Undoing a whole import (AG-18-39) is a different action: its button reads "Undo this import", so it is not mixed with this 10-second Undo (AG13-D12(2)).
  2. The note or task moves to Recently deleted (Settings → Security & your data; screen owned by AG-16) for 30 days. After the 10 seconds of "Undo", the item can be restored from Recently deleted for those 30 days. Then it is removed permanently.
  3. A person may restore an item, back to where it was, if they hold the delete key for that kind of record and can see the record. The Owner and Admin hold all delete keys (AG16-104, AG16-105(1), AG-16-65). A person who is not the deleter, holds the key and can see the record may restore. Client C deleted a task on C-2026-00012 → Client I, who holds `agent/task:delete` and can see C-2026-00012, restores it to the case. Client H cannot see C-2026-00012 → Client H cannot restore it.
  3a. A note is narrower. A person can restore a deleted note only if they could have deleted it: the author, holding `agent/note:delete`, the Owner or an Admin (AG13-D13(8); AG-13-24 rule 2). Every other kind of record keeps the test of rule 3. Client C wrote and deleted a note on C-2026-00012 → Client C restores it, or Client F, the Owner, restores it. Client I holds `agent/note:delete` and can see the case, and she is not the author, the Owner or an Admin → she cannot restore it.
  4. Restoring from Recently deleted uses the same key as deleting that kind of record. There is no new key (AG16-104). A note is restored with `agent/note:delete`, by the people of rule 3a; a task with `agent/task:delete`.
  5. A deleted client-visible note leaves the client portal at once. The bin is staff-only.
  6. When a client-visible note is deleted or made internal, the portal shows the client nothing. The audit log keeps the record, and a deleted note can be restored from Recently deleted for 30 days (AG16-21, AG13-D4, AG13-D12). Client C deletes a client-visible status note → Client B's portal shows nothing in its place.
  7. The audit log is never deletable. Sent messages are not deletable.
  8. An approved "delete my data" request skips Recently deleted. It has its own 7-day grace and Cancel.
  9. An item on legal hold cannot be deleted (AG16-21(7)).
  10. There are no bin settings, no per-item retention and no approval step.
  11. A bulk delete of tasks goes to Recently deleted like any other delete, with an audit entry. Deleted tasks can be restored from Recently deleted for 30 days. A batch that holds any id of another firm is rejected as a whole.
  12. A delete is a soft delete and is audited. It resolves the item inside the caller's `firm_id`; a delete by id alone is forbidden.
  13. Recently deleted shows each person what they could restore: items whose delete key they hold (AG16-104), from records they are allowed to see (SA6-D1 visibility). The Owner and an Admin see everything. There is no new key and no setting (AG16-105(1)). A deleted note is listed only for the people of rule 3a: its author, the Owner and an Admin (AG13-D13(8)). Client C wrote the note, holds `agent/note:delete` and can open C-2026-00012 → his Recently deleted lists the deleted note. Client I is not the author, the Owner or an Admin → hers does not list it. Client H cannot open C-2026-00012 → hers does not list it. Client F, the Owner → hers lists it.
  > **BR-10** (copied from Part C1): <!-- br:BR-10 -->The audit table (`FirmAuditEvent`) is INSERT-only at the database: there is no UPDATE or DELETE grant, and RLS is forced. An entry is never edited. A correction to a record is a new action that writes its own entry. No API edits or deletes an audit entry, and the audit log is never deletable (AG16-21).<!-- /br -->
  > **BR-14** (copied from Part C1): <!-- br:BR-14 -->A bulk delete of tasks goes to Recently deleted like any other delete, with an audit entry. It is never an irreversible `deleteMany`. Deleted tasks can be restored from Recently deleted for 30 days (AG-13-70). A bulk action checks that every id belongs to the caller's firm before it acts. A batch with any id of another firm is rejected.<!-- /br -->
  > **BR-2** (copied from Part C1): <!-- br:BR-2 -->Every read, write, edit and delete is scoped to the caller's `firm_id`, enforced by row-level security (RLS). An edit or a delete by id alone is forbidden. A cross-tenant read is for the Super Admin only, through `system/*`.<!-- /br -->
- **6. States.** Note (C2.3): Saved or Edited → Deleted (soft, audited). "Undo" shows for 10 seconds; then the note sits 30 days in Recently deleted; a restore puts it back where it was; after 30 days it is removed permanently. Task: C2.1 names no Deleted state; a deleted task goes to Recently deleted (BR-14) and follows the same 10 seconds of Undo, 30 days and restore.
- **7. Data.** No new entity is named. C3 lists one field for the archived state on each record: archived at (`archivedAt?`: date-time) on `Note` (C3.6) and on `Task` (C3.2). AG-13 names no field for the deleter, the delete time or the permanent-removal date; the backend lead names them. Tenant boundary: `firm_id`. Retention: 30 days in Recently deleted, then permanent removal. The audit log is kept and is never deletable.
- **8. Access.** Delete a note: `agent/note:delete`. Delete a task: `agent/task:delete`. Bulk task delete (to Recently deleted): `agent/task:bulk` to open the bulk bar, and also `agent/task:delete` (AG-13-6, AG13-D10). Restore: the same key as deleting that kind of record, and the person must be able to see the record; the Owner and Admin hold all delete keys (AG16-104, AG16-105(1), AG-16-65). Restore of a note: only a person who could have deleted it, so the author with `agent/note:delete`, the Owner or an Admin (AG13-D13(8)). Recently deleted shows each person the items whose delete key they hold, from records they are allowed to see; the Owner and an Admin see everything (AG16-105(1)); a deleted note is listed only for its author, the Owner and an Admin. The bin is staff-only. Visibility of the item follows AG-13-67.
- **9. Events.** Audit entry on each delete (soft, audited) and on each bulk delete. AG-13 names no audit entry for a restore and no audit entry for the permanent removal. Domain events: `note.*` and `task.*` (AG-13-60). A note delete emits `note.deleted`. AG-13 names no single event for a task delete or for a restore.
- **10. Safety.** A delete is never irreversible at once: Undo, then 30 days. A deleted or internal note shows the client nothing. The audit log cannot be deleted. Nothing is sent to anyone on a delete or a restore.
  **Person decides:** the person decides to delete, to undo and to restore. ExpatReady only keeps the item for 30 days and removes it after that.
  **Duplicate beats a miss (AG16-60):** the deleted item stays visible to staff in Recently deleted for 30 days instead of being lost. No client message is involved.
- **11. Tests.**
  - Given Client C deletes a note on C-2026-00012, when he clicks "Undo" within 10 seconds, then the note is back on the Notes tab.
  - Given Client C deleted the note and 10 seconds have passed, then "Undo" no longer shows, and the note can be restored only from Recently deleted, for 30 days.
  - Given Client C deleted the note that he wrote and "Undo" is gone, when Client C, who holds `agent/note:delete` and can see C-2026-00012, restores it from Recently deleted within 30 days, then it is back where it was.
  - Given Client C deleted a task on C-2026-00012, when Client I, who is not the deleter, holds `agent/task:delete` and can see C-2026-00012, restores it from Recently deleted, then it is back where it was.
  - Failure state: given Client C wrote and deleted a note on C-2026-00012, when Client I, who holds `agent/note:delete`, can see the case and is not the author, the Owner or an Admin, sends a restore for it, then it is denied, and the note is not listed in her Recently deleted (AG13-D13(8)).
  - Given Client C wrote and deleted a note on C-2026-00012, when Client F, the Owner, restores it from Recently deleted, then it is back where it was.
  - Failure state: given a person who can see C-2026-00012 and does not hold `agent/note:delete`, when they send a restore for the deleted note, then it is denied.
  - Given a deleted task, when 30 days have passed, then it is removed permanently.
  - Given a client-visible note, when Client C deletes it or makes it internal, then Client B's portal shows nothing for it at once, and the audit log keeps the record.
  - Failure state: given a user of another firm sends a delete with the id of Client C's note or task, then it is denied and nothing changes.
  - Failure state: given an item on legal hold, when a person deletes it, then the delete is refused.
  - Failure state: given any user tries to delete an activity-log entry or a sent message, then nothing is deleted.
  - Given Client F deletes 12 tasks in bulk, then the 12 tasks go to Recently deleted, the action is audited, and they can be restored from Recently deleted for 30 days.
  - Given Client C deleted a note that he wrote on C-2026-00012, when Client C, who holds `agent/note:delete` and can open the case, opens Recently deleted, then the note is listed. When Client F, the Owner, opens it, then the note is listed.
  - Failure state: given Client H cannot open C-2026-00012, when she opens Recently deleted, then the deleted note of that case is not listed.
  - Given an approved "delete my data" request, then its items skip Recently deleted and follow its own 7-day grace and Cancel.
  - AI OFF: same results (no AI step).
- **12. Edge cases.** Delete a note or task by id from another firm → denied (firm-scoped resolve). Bulk action over a mix of own-firm and other-firm ids → the entire batch is rejected, with no partial cross-tenant action; a bulk delete goes to Recently deleted. A deleted item of a record the person cannot see → not listed in that person's Recently deleted (AG16-105(1)). A person who is not the deleter, holds the delete key for that kind of record and can see the record → may restore the item; a deleted note is the exception. A deleted note, and the person is not its author, the Owner or an Admin → cannot restore it and does not see it in Recently deleted, even with `agent/note:delete` (rule 3a). "Undo" after 10 seconds → it no longer shows; the item is restored from Recently deleted. A client-visible note is deleted or made internal → the portal shows the client nothing. An attempt to change or delete an audit row → denied (BR-10). An approved "delete my data" request → skips Recently deleted. An item on legal hold → cannot be deleted. **Clicks:** none added to a delete. Undo is 1 optional click; a restore is done from Recently deleted.
- **13. Non-goals.** No bin settings. No setting for the Undo time; it is fixed at 10 seconds (AG13-D12). No rule that only the deleter restores. No restore of a note by a person who could not have deleted it (AG13-D13(8)). No per-item retention. No approval step. No new restore key (AG16-104). No new key or setting for what Recently deleted shows (AG16-105(1)). No delete of the audit log. No delete of sent messages. No message to the client when a note is deleted or made internal. AG-13 does not build the Recently deleted screen; AG-16 owns it.
- **14. Mode.** HARDEN (destructive actions, tenancy, schema).
<!-- src: 40, 86, 87, 114, 478, 519, 610, 618, 622, 661, 757, 776, 780, 801, 806, 820, 918, 920 -->

---

## Chapter 2 — Tasks

### What you build

This chapter builds the task: a unit of work with an owner, a due date and a place where it cannot hide. A task is the record of the Tasker Doer. A task is attached to any record through `(entityType, entityId)`, or to nothing but the firm. A person creates it, a task template creates it, or the automation engine (the Conductor, AG-11) creates it through the same service. A task may carry one of four fixed categories: Client request, Complaint, Regulator enquiry or Other. The category is optional, and a firm cannot add values. A client open item is such a task on the client or the lead, and a client's request for a copy of their file or for the deletion of their data is tracked the same way, due in 30 days by default (AG-13-1). A task may own ordered subtasks, and a required subtask holds the parent open. Completing a task stamps who and when, and can advance a Conductor sequence. The assignee can always complete and reopen their own task; any other person needs `agent/task:edit`, and cancelling a task always needs that key. Starting a task, and moving it back to Open, follow the rule for complete. My Tasks is each person's own list, sorted by urgency. The My Tasks page has a reminders lane beside the tasks, with the person's own upcoming and overdue reminders. Task templates create a whole checklist with due dates counted from an anchor event. A template task goes to the assignee the person picks, else to the holder of the task's default-owner role, else to the record's owner (the case officer on a case, the file owner on a client, the lead owner on a lead or prospect), and is created unassigned when there is nobody. The roles a template task may name are a fixed list: case officer, case reviewer, lead representative, file owner. When an empty role on the record is filled, the unassigned template tasks that named that role go to its new holder. Bulk actions let a manager triage many tasks at once, and a bulk delete goes to Recently deleted like any other delete. `agent/task:bulk` opens the bulk bar, and each bulk action also needs its own key. Build order: create (AG-13-1), assign (AG-13-2), subtasks (AG-13-3), complete and reopen (AG-13-8), My Tasks (AG-13-5), task templates (AG-13-4), due dates in working days (AG-13-69), bulk actions (AG-13-6).

Depends on: Chapter 1 (AG-13-67 decides who sees a task; AG-13-70 decides delete, Undo and Recently deleted). Chapter 3 (the Unassigned task list, AG-13-62; deactivated and suspended users, AG-13-64). Chapter 9 (AG-13-60 the Conductor interface; AG-13-61 notification wiring; AG-13-65 tasks from dated case items; AG-13-68 "Overdue by person"; AG-13-71 task from an email). Other epics: AG-11 (the Conductor, the Notification Doer, the home screen AG-11-115, office clocks AG-11-119, letter tasks AG-11-122), AG-01 (firm time zone, business hours and closed days), AG-16 (Settings → Services; Settings → Your firm), AG-02 (the list of Services; AG-2-45; AG-2-56), AG-07 (the shared visibility checks AG-7-88 and AG-7-90; the client screen AG-7-84, which shows client open items and holds the engine actions for client data requests), SA-11 (the "Delete my data" flow, SA11-X10), SA-05 (the two request email templates, SA-5-103; the task categories, SA05-Q3), AG-10 (AG-10-71). Build-plan package: F3-tasks. Pending outside AG-13: AG-11's Notification Doer sends the task-assigned notice once it is built (BUILD-27); until then the task shows in My Tasks (AG-13-61).

### The Client E family here

On Thu 5 Nov 2026 Client F opens case C-2026-00012 for Client B at Maple Immigration. Client C, the case officer, applies a checklist template to the case. Real tasks appear in Client C's My Tasks, each with a due date counted from the case-opened day. One task is "Collect documents". It has three required subtasks: passport, ECA and IELTS. Client C ticks two. The task shows "2 of 3" and cannot be completed until the third is ticked. Client C assigns one task to Client I, and the task-assigned event is raised for her. Later Client C goes on leave with 12 overdue tasks. Client F selects all 12 and reassigns them in one action. Nothing is hard-deleted at any point.

### Screens

- Task panel on every record: the list, inline create, the subtask checklist with a progress bar, and drag-to-reorder for subtasks.
- Quick-add: ⌘K "add task on this record", with minimal fields and a natural-language due-date picker in the firm time zone.
- My Tasks queue: ranked, filterable, with a bulk bar. A reminders lane sits beside the tasks: the person's own upcoming and overdue reminders, with snooze and cancel (AG-13-5).
- Unassigned list: a filter beside My Tasks; assign or bulk-assign (Chapter 3, AG-13-62).
- Template picker: "Apply checklist" → choose the template and the anchor date → preview the computed due dates → confirm.
- Template manager: for the Owner and the Case Manager; define task and subtask sets and anchors.

### Data flow

1. A task is created or assigned: by a person, by a template, or by the Conductor.
2. The input is validated by schema.
3. The server writes the Task, and its Subtasks if any, with `(entityType, entityId)` and `firm_id`. A standalone task has no `entityType` and no `entityId`.
4. The server emits `task.created` or `task.assigned`.
5. A `task-assigned` Notification goes to the assignee, if there is one.
6. An audit entry is written.
7. The task appears on the record's timeline (Chapter 6) and in My Tasks.
8. On completion the server stamps `completedAt` and `completedBy`, emits `task.completed`, optionally advances a Conductor sequence, writes an audit entry, and the timeline shows it.

### What is built today

- No task, subtask or task-template table, service, route, event or permission key exists in `ERv2-sanitized` at `dev` `3973bc22d` (C6.3; C6.4 rows AG-13-1 to AG-13-8 and AG-13-69).
- The capability registry reserves the name `tasker` (interface name `TaskerService`, feature key `feature.tasks`): `packages/contracts/src/schemas/capability.ts:290-303`. No class of that name exists under `apps/` (C6.2).
- The entity-type registry has no row for a task: `packages/contracts/src/schemas/entity-type.ts:124-252` (C6.2).
- `TASK_PORT` and `TASK_CREATE_PORT` are not on `dev`. They exist on the unmerged branch `origin/feat/AG07-ME1-clients`, registered as "external:AG-13" with absent adapters: `apps/api/src/case-shared/ports/port-registry.ts:329-330` on that branch (C6.3).
- The frontend holds mock screens for My Tasks, task detail and templates. They run on an in-memory store that resets on reload: `ERv2-frontend/src/features/tasker/tasker-store.ts:1-6` (C6.2).
- No working-day calendar exists on `dev` (C6.3).

### Cards in build order

#### AG-13-1 — Create a task on any record      Decision: AG1-D4, AG02-D10(11), BUILD-40, SA05-Q3, SA5-X42, SA11-X10, AG13-D10, AG13-D12   Status: Not built

- **1. Outcome.** A staff member, a template or the Conductor can create a task on any record, or on no record, so every piece of work has a title, an owner and a due date.
- **2. Why.** "Every obligation has an owner, a due date, and a place it can't hide" (v1.20 §3.1). An intake rep wants one queue of every task due across all their leads, in their time zone (v1.20 §2). The system also creates tasks for people, so a person does not have to remember to create them. This is the engine against dropped work (v1.20 §3.1).
- **3. Where.** Module AG-13, Tasks. Screens: the task panel on every record (list and inline create) and Quick-add (⌘K "add task on this record"). NEW: the `Task` table, the task-create service and its routes. Existing code: none (C6.4, AG-13-1: the C6.1 search found no task table, service or key). The name `tasker` is reserved at `packages/contracts/src/schemas/capability.ts:290-303`. The entity-type registry has no task row (`packages/contracts/src/schemas/entity-type.ts:124-252`).
- **4. Engine.** Rules. Doer: Tasker. No AI step; identical with AI off.
- **5. Rules.** Example: on Thu 5 Nov 2026 Client C opens case C-2026-00012 and adds the task "Call Client B about his IELTS result", assigned to himself, due Mon 9 Nov 2026, priority High. The task is saved with `entityType` = `case`, the case's id as `entityId`, and Maple Immigration's `firm_id`.
  1. A task is created on any record through the polymorphic key `(entityType, entityId)`. Client C creates a task on C-2026-00012 → one `Task` row with `entityType` = `case`.
  > **BR-1** (copied from Part C1): <!-- br:BR-1 -->Every cross-cutting record (Task, Subtask, Reminder, Note, Timer, Activity, Audit) is keyed by `(entityType, entityId)` and is also stamped with `firm_id`. Isolation never depends on the join to the host record. `entityType` is a controlled value that can be extended by configuration.<!-- /br -->
  2. A task may be standalone. It is then attached to nothing but the firm. Host type (`entityType`) and host id (`entityId`) are both empty for a standalone task, and both are set otherwise. Client F creates "Renew office lease" with no record → the task is saved with Maple's `firm_id` only, with no `entityType` and no `entityId`.
  3. Fields: title; rich description (optional); assignee (optional; an active user of the firm, or none); due date (evaluated in the firm or office time zone); priority (`Low | Medium | High | Urgent`); status (`Open | In Progress | Completed | Cancelled`); category (optional; one of the four values of rule 13); subtasks (AG-13-3); template origin (optional, AG-13-4).
  4. The assignee is optional. A task with no assignee is unassigned and is listed as Unassigned (AG-13-62). Client C saves a task with no assignee → it shows in the Unassigned task list, not in anyone's "assigned to me".
  5. Work about a lead or a prospect attaches to the person (`entityType` = `party`), with `contextType` (`LEAD`, `PROSPECT` or `CASE`) and `contextId`. There is no prospect host. Nothing is re-pointed or moved when the person is engaged, becomes a client, or a case opens. A task made for Client B when he was a lead stays on Client B's person record with context `LEAD`.
  6. The host must resolve inside the caller's `firm_id`. A host that does not exist, or that belongs to another firm → the create is rejected.
  > **BR-2** (copied from Part C1): <!-- br:BR-2 -->Every read, write, edit and delete is scoped to the caller's `firm_id`, enforced by row-level security (RLS). An edit or a delete by id alone is forbidden. A cross-tenant read is for the Super Admin only, through `system/*`.<!-- /br -->
  7. All input is validated by schema (Zod or class-validator), never by an ad-hoc if/else chain. The server rejects early with a clear, localised message and never persists on a validation failure (C5.1). A create with no title → rejected, nothing saved.
  8. The Conductor creates tasks through this same service (AG-13-60). A task made by the Conductor is a normal task, the same as one made by a person. Examples, not rules: the "Call now" task for a new lead from a web form (AG-2-56), a post-consult task, a case-stage-entry task, a document-overdue task. The "Call now" task comes from the speed-to-lead recipe of AG-11; it is not the lead reply reminder.
  9. On create the server writes the Task with `(entityType, entityId)` and `firm_id`, emits `task.created`, writes an audit entry, and the task appears on the record's timeline and in My Tasks (AG-13-5).
  10. Quick-add (⌘K "add task on this record") asks for minimal fields. Its due-date picker reads natural language in the firm time zone.
  11. Only work that has an owner and a due date reaches My Tasks. Small checklist ticks stay inside the file (AG-13-65).
  12. Budgets: read p95 ≤ 300 ms; write p95 ≤ 600 ms (C5.4).
  13. The task category is one of four fixed values: Client request, Complaint, Regulator enquiry, Other (SA05-Q3, SA5-X42(a), AG13-D10). The category is optional; a task may have none. Firms cannot add values. Client C adds the task "Client B asks to change his email address" on Client B's client record with the category Client request → the task is saved with that category. Client F saves "Renew office lease" with no category → the task is saved with none.
  14. A client open item is a normal task on the client or the lead, with one of the four categories. It tracks something to act on for a client outside case processing and government-step tracking. It is a tracker, not a reply mechanism. There is no new list: the item shows on the client screen (AG-7-84) and in My Tasks. Its visibility follows the client (AG-7-90). There is no Owner-only rule (SA05-Q3). Client B sends a complaint → Client C adds a task with the category Complaint on Client B's client record, and it shows on the client screen and in the assignee's My Tasks.
  15. A client's request for a copy of their file ("Copy of my file") or for the deletion of their data ("Delete my data") is tracked as the same kind of task. A "Copy of my file" or "Delete my data" task carries the category Client request (AG13-D10). Its default due date is 30 days (SA05-Q3, SA5-X42(c)). The due date is a reminder: an erasure approved after day 23 completes after the due date (SA11-X10). Client B asks for a copy of his file on Mon 16 Nov 2026 → the task has the category Client request and is due Wed 16 Dec 2026 by default.
  16. AG-13 holds only the task of rule 15. The engine actions for the two requests on the client screen have their home in AG-07 (AG-7-84; SA5-X42(b)). The "Delete my data" flow has its home in SA-11 (SA11-X10). The two email templates have their home in SA-05 (SA-5-103; SA5-X42(d)).
  17. Cancelling a task needs a reason and the key `agent/task:edit`. The assignee without that key cannot cancel the task (AG13-D10). Client F holds `agent/task:edit` and cancels "Renew office lease" with the reason "Lease already renewed" → the task is Cancelled and the reason is saved. Client I is the assignee of a task and does not hold `agent/task:edit` → her cancel is refused. Who may complete or reopen a task is in AG-13-8.
  18. Moving a task Open → In Progress (start) and In Progress → Open (unstart) follows the rule for complete: the assignee, or a holder of `agent/task:edit`, makes the move (AG13-D12). Client C is the assignee of "Collect documents" and does not hold `agent/task:edit` → he moves it to In Progress, and he can move it back to Open. Client I is not the assignee and does not hold `agent/task:edit` → her move is refused.
  19. **Tasks & reminders section on the person screen** *(new, batch 5 (30 Nov) — AG02-D57)*. The Overview of the person screen (AG-2-94) has a "Tasks & reminders" section. It lists the person's open tasks and reminders (reminders are AG-13-10), with **complete** (AG-13-8), the **assignee** and an **overdue** mark on each row. A task completed here is the same task as in My Tasks. The side panel also shows a one-line "Coming up" with the next task or reminder. The section reads from AG-13 and adds no rule of its own.
- **6. States.** The state (`status`) is the behaviour. A firm may change the labels. "Overdue" is not a state; it is a flag derived at read time in the firm time zone (BR-3).
  - `[*]` → Open: create (manual, template or Conductor).
  - Open → In Progress: start work. The assignee, or a person who holds `agent/task:edit`, makes the move (AG13-D12). Side effects: timeline entry and `task.updated`.
  - In Progress → Open: "reopen / unstart". The assignee, or a person who holds `agent/task:edit`, makes the move (AG13-D12). No other guard. AG-13 states no side effect.
  - Open or In Progress → Completed: all required subtasks are done (BR-5). The assignee, or a person who holds `agent/task:edit`, makes the move. Side effects in AG-13-8.
  - Open or In Progress → Cancelled: a reason is required, and the person must hold `agent/task:edit`. Side effects: audit entry; timeline entry. No move leaves Cancelled.
  - Completed → Open: reopen, by the assignee or by a person who holds `agent/task:edit`; audited (AG-13-8).
- **7. Data.** `Task` (C3.2):
  - id (`id`: reference); firm (`firm_id`: reference; tenant key).
  - host type (`entityType?`: reference value, C3.1) and host id (`entityId?`: reference). Both are empty for a standalone task, and both are set otherwise.
  - context type (`contextType?`: `LEAD` / `PROSPECT` / `CASE`) and context id (`contextId?`: reference); set when the host is a person (AG02-D10(11), BUILD-40, AG-02 C3.7).
  - title (`title`: text); description (`description`: rich text).
  - assignee (`assigneeUserId?`: reference; empty means Unassigned; never a deactivated user for a new assignment); assigned by (`assignedByUserId`: reference).
  - due date (`dueDate?`: date-time; stored in UTC, intent in the firm time zone).
  - priority (`priority`: Low / Medium / High / Urgent); status (`status`: Open / InProgress / Completed / Cancelled).
  - category (`category?`: one of four fixed values: Client request, Complaint, Regulator enquiry, Other; empty means no category; firms cannot add values; SA05-Q3, AG13-D10); template (`templateId?`: reference); sort order (`sortOrder`: number).
  - completed at (`completedAt?`: date-time) and completed by (`completedByUserId?`: reference); cancel reason (`cancelReason?`: text); archived at (`archivedAt?`: date-time).
  - created at (`createdAt`: date-time) and created by (`createdBy`: reference).
  - source item (`sourceItemRef?`: reference; AG-13-65) and source email (`sourceMessageId?`: reference; AG-13-71).
  - The type label (individual / corporate) is derived at read time from the client type of the host file. It is not stored. A task with context `LEAD` shows the label of the lead's own workspace (AG02-D23, AG02-D79; replaces AG02-D0 S1).
  - Index: `(firm_id, entityType, entityId, occurredAt)` (C3.1). Tenant boundary: `firm_id`, stamped on every row and enforced by row-level security (RLS); isolation never depends on the join to the host. Retention: a deleted task sits 30 days in Recently deleted, then is removed permanently (AG-13-70).
- **8. Access.** `agent/task:create` (create a task on an entity). `agent/task:edit` (edit a task on an entity; cancel a task; complete or reopen a task of which the person is not the assignee, AG-13-8; AG13-D10). The assignee without `agent/task:edit` cannot cancel. Start and unstart (Open → In Progress, In Progress → Open): the assignee, or a holder of `agent/task:edit` (AG13-D12). C4 also lists `agent/task:delete` (delete a task on an entity; the delete rules are AG-13-70). Every endpoint is checked at route level (`@RequirePermissions`) and at object level (`firm_id` ownership on every read, write, edit and delete). Reads pass the parent's visibility check (AG-13-67). A client open item has no key of its own: its visibility follows the client (AG-7-90), and there is no Owner-only rule (SA05-Q3). Default roles (seeded by SA-06, the home of seeding): `agent/task:create`, `agent/task:edit` and `agent/task:delete` are on Owner, Admin, Case Manager and Case Officer.
- **9. Events.** Domain events: `task.created`; `task.updated` on Open → In Progress. Audit entries: task created; task cancelled (with the reason). Timeline: the task appears on the record's timeline. The Conductor may subscribe to `task.*` events (AG-13-60).
- **10. Safety.** The tenant key `firm_id` is stamped on every task. An edit or a delete by id alone is forbidden (BR-2). Personal data is never written to system logs or traces (C5.3).
  **Person decides:** the title, the assignee, the due date and the priority of a task they create. The Conductor only creates the tasks that the firm's recipes ask for.
  **Duplicate beats a miss (AG16-60):** a task with no assignee is kept and listed as Unassigned; it is never dropped.
- **11. Tests.**
  - Given Client C holds `agent/task:create` and can open C-2026-00012, when he creates "Call Client B about his IELTS result" due Mon 9 Nov 2026, then one `Task` row is saved with `entityType` = `case`, the case id and Maple's `firm_id`, `task.created` is emitted, an audit entry is written, and the task shows on the case timeline and in Client C's My Tasks.
  - Given Client C creates a task with no assignee, then it is saved, it is listed in the Unassigned task list (AG-13-62), and no assignment notification fires (AG-13-2).
  - Failure state: given a host id that belongs to another firm, when the create is sent, then it is rejected and nothing is saved.
  - Failure state: given a user of another firm sends an edit or a delete with the id of Client C's task, then it is denied (firm-scoped resolve).
  - US-13: **Given** the recipe that creates the "Call now" task for a new lead from a web form (AG-2-56), **When** such a lead is created, **Then** the Conductor calls AG-13's task-create service and a normal Task is produced, the same as one created by a person. (The second part of US-13 is in AG-13-8.)
  - Given Client F opens the Overview of a prospect with two open tasks, one overdue, then the "Tasks & reminders" section lists both with the assignee and the overdue mark on one, and Client F can complete either from the row *(new, batch 5 (30 Nov) — AG02-D57)*.
  - Given Client B sends a complaint, when Client C creates a task on Client B's client record with the category Complaint, then the task is saved with that category, and it shows on the client screen (AG-7-84) and in the assignee's My Tasks.
  - Given Client B asks for a copy of his file on Mon 16 Nov 2026, when the task for the request is created that day, then its category is Client request and its default due date is Wed 16 Dec 2026.
  - Given Client F creates "Renew office lease" with no record and no category, then the task is saved with no `entityType`, no `entityId` and no category.
  - Given Client F holds `agent/task:edit`, when she cancels "Renew office lease" with the reason "Lease already renewed", then the task is Cancelled, the reason is saved, and an audit entry is written.
  - Failure state: given Client I is the assignee of a task and does not hold `agent/task:edit`, when she cancels the task, then the cancel is refused and the task is unchanged.
  - Given Client C is the assignee of an Open task and does not hold `agent/task:edit`, when he moves it to In Progress and later back to Open, then both moves succeed.
  - Failure state: given Client I is not the assignee of that task and does not hold `agent/task:edit`, when she moves it to In Progress or back to Open, then the move is refused and the task is unchanged.
  - Failure state: given a create that names a category outside the four values, when it is sent, then it is rejected and nothing is saved.
  - Failure state: given Client I cannot see Client B's client record, when she lists tasks, then Client B's open items are not shown to her (AG-7-90).
  - AI OFF: same results (no AI step).
- **12. Edge cases.**
  - Attach to a host that does not exist or belongs to another firm → rejected; `(entityType, entityId)` must resolve within the caller's `firm_id`.
  - A person is engaged, becomes a client, or a case opens → nothing is re-pointed or moved. Rows stay on the person with their context tag (`LEAD`, `PROSPECT` or `CASE`); nothing is orphaned.
  - Edit or delete a task by id from another firm → denied (firm-scoped resolve).
  - An automation tries to assign a task to a deactivated or suspended user → the task is created unassigned, not lost (AG-13-62; AG-11-46).
  - The assignee does not hold `agent/task:edit` and wants to cancel their own task → refused; the assignee can still complete it (AG-13-8).
  - A task with no category → allowed; the category is optional.
  - A person who is not the assignee and does not hold `agent/task:edit` wants to start or unstart a task → refused.
  - **Clicks:** AG-13 states none for this card.
- **13. Non-goals.** No new permission key for start or unstart (AG13-D12). No workflow rule logic inside AG-13: the Conductor owns when and why a task is created (BR-18, AG-13-60). No task from a small checklist tick that has no owner and no date (AG-13-65). No one column per host type. No new list for client open items. No fifth category and no category that a firm adds (AG13-D10). No new permission key for cancel. No engine action, erase flow or email template for a client data request in AG-13 (AG-07, SA-11, SA-05).
- **14. Mode.** HARDEN (schema, tenancy).
<!-- src: 304, 306, 314, 318, 323, 325, 455, 297-302, 440-446, 609, 610, 626, 636-650, 673, 71, 75, 151, 737-738, 755, 756, 757, 767, 785, 798, 820, 827, 834, 838, 841, 846 -->

#### AG-13-2 — Assign and reassign a task      Decision: AG1-D4, AG1-D6, AG01-29(3), AG07-D44   Status: Not built

- **1. Outcome.** A staff member can assign or reassign a task to an active user of the same firm, and the new assignee is told.
- **2. Why.** A task needs an owner who is at work. A person who has left, or who is suspended, must get no new work (AG1-D4, AG01-29(3)). A consultant who reviews a junior's file wants to reassign overdue tasks (v1.20 §2).
- **3. Where.** Module AG-13, Tasks: the assignee picker on the task panel, on the task itself and in My Tasks. NEW: the assign service and the `task-assigned` notification wiring (AG-13-61). Existing code: none (C6.4, AG-13-2).
- **4. Engine.** Rules. Doer: Tasker. The notice is sent by AG-11's Notification Doer (AG-13-61). No AI step; identical with AI off.
- **5. Rules.** Example: on Fri 6 Nov 2026 Client C assigns the task "Check Client A's marriage certificate" on C-2026-00012 to Client I. The `task-assigned` event is raised for Client I, and the task shows in Client I's My Tasks.
  1. A task is assigned or reassigned to an active user of the same firm. Client C picks Client I → the task's assignee is Client I.
  2. A deactivated or suspended user is never offered in the assignee picker. Client H is deactivated → Client H is not in the list. Client C is suspended → Client C is not in the list.
  > **BR-19** (copied from Part C1): <!-- br:BR-19 -->A task may exist with no assignee and is then listed as Unassigned (AG-13-62). A deactivated or suspended user is never chosen as a new assignee, by a person or by the Conductor. Past assignments stay as history, shown "(Inactive) Name", or "(Deleted) Name" once the user is deleted (AG1-D1, AG1-D4).<!-- /br -->
  3. Assign and reassign fire the `task-assigned` Notification to the assignee *(changed v2.6 — AG07-D44: tasks moved with a case officer change under AG-7-35 rule 8a fire no per-task notice; the case's one "assigned to me" notice says how many came with it)*, in-app and email as their own settings say. Each person's own settings decide the channel (My account → Notifications); there is no firm notification matrix (AG-13-61).
  4. A task with no assignee fires no assignment notification.
  5. The task-assigned event is raised now. The notice is sent by AG-11's Notification Doer once it is built. Until then the task shows in My Tasks (AG-13-61, BUILD-27).
  6. Task assigned is the "assigned to me" notification. The case rule is AG-7-39, each person's choices are in AG-16, and AG-13 adds no control (AG-13-61).
  7. On assign the server emits `task.assigned`, writes an audit entry, and the task appears in the assignee's My Tasks.
  8. Past assignments stay as history. A past assignee who is deactivated shows as "(Inactive) Name", and as "(Deleted) Name" once the firm has deleted the user (AG-13-64).
  9. The same people can be assigned a task in everyday assignment and in the staff-leaving handover: every active staff member of the firm. No task permission is checked in either place (AG-13-63, AG13-D11).
  10. Passport and financial numbers are never put into the content of a notification (C5.3).
- **6. States.** None of its own. Assigning does not change `status` (AG-13-1, field 6).
- **7. Data.** `Task` (C3.2): assignee (`assigneeUserId?`: reference; empty means Unassigned; never a deactivated user for a new assignment); assigned by (`assignedByUserId`: reference). Tenant boundary: `firm_id`. Retention: as AG-13-1. `Notification` and `NotificationPreference` are used here and defined elsewhere (C3.10).
- **8. Access.** `agent/task:assign` (assign or reassign a task to another user; it also opens the Unassigned list, SA6-D6). Default roles (seeded by SA-06, the home of seeding): Owner, Admin and Case Manager. A task made from an email is assigned to the email's owner by default without this key (AG-13-71).
- **9. Events.** Domain event: `task.assigned`. Notification: `task-assigned` to the assignee, if there is one. Audit entry: task assigned or reassigned.
- **10. Safety.** The assignee must be a user of the caller's firm. The notification follows AG-13-67: it may carry the task title, never the details of a parent the assignee cannot see.
  **Person decides:** who gets the task. The picker only removes people who are deactivated or suspended.
  **Duplicate beats a miss (AG16-60):** until the Notification Doer is built, the task still shows in the assignee's My Tasks, so the work is seen.
- **11. Tests.**
  - Given Client C holds `agent/task:assign`, when he assigns a task on C-2026-00012 to Client I, then `task.assigned` is emitted, the `task-assigned` Notification is raised for Client I, an audit entry is written, and the task shows in Client I's My Tasks.
  - Given a task is saved with no assignee, then no assignment notification fires.
  - Failure state: given Client H is deactivated, when Client C opens the assignee picker, then Client H is not offered.
  - US-14 (second line): **Given** Client C is suspended, **When** I assign or reassign a task by hand, **Then** Client C is not offered in the assignee picker (AG-13-2).
  - US-7 (shared with AG-13-6): **Given** an officer with 12 overdue tasks is on leave, **When** I multi-select and bulk-reassign to another officer, **Then** all 12 are re-pointed (tenant-validated), each new assignee is notified, the action is audited, and nothing is hard-deleted.
  - AI OFF: same results (no AI step).
- **12. Edge cases.**
  - An automation tries to assign a task to a deactivated or suspended user → the task is created unassigned, not lost, and appears in the Unassigned list; the assignee is never notified (AG-11-46; AG-13-62).
  - A task whose assignee is deactivated → it stays with them, shown "(Inactive) Name", until it is reassigned through the handover (AG-13-63) or bulk reassign (AG-13-6).
  - The assignee cannot open the task's client or case → they see the task and its title, the parent shows "restricted", and they can complete the task (AG-13-67; AG-13-5).
  - **Clicks:** AG-13 states none for this card.
- **13. Non-goals.** No firm notification matrix (AG16-14). No push of an overdue task to anyone other than its assignee (AG-13-5). No permission filter on who can be assigned a task (AG13-D11).
- **14. Mode.** HARDEN (tenancy, async notification).
<!-- src: 306, 325, 456, 503, 508, 39, 64, 70, 89, 151, 153, 627, 673, 681, 715-716, 741-742, 764, 765, 767, 768, 800, 837 -->

#### AG-13-3 — Subtasks and checklists      Decision: AG13-D2, AG13-D10   Status: Not built

- **1. Outcome.** A task can own an ordered checklist of subtasks, the parent shows its progress, and a required subtask keeps the parent open.
- **2. Why.** A flat list of separate tasks is not a checklist: it has no parent with progress and no "3 of 7 done". Case officers need this: "Documents collected: passport ✓, ECA ✓, IELTS ☐" (v1.20 §3.1).
- **3. Where.** Module AG-13, Tasks: the subtask checklist on the task panel, with a progress bar and drag-to-reorder. NEW: the `Subtask` table and its service. Existing code: none (C6.4, AG-13-3).
- **4. Engine.** Rules. Doer: Tasker. No AI step; identical with AI off.
- **5. Rules.** Example: Client C's task "Collect documents" on C-2026-00012 has three required subtasks: passport, ECA and IELTS. Client C ticks passport and ECA. The parent shows "2 of 3" and cannot be completed.
  1. A task owns ordered subtasks. Each subtask has its own done or not-done, an optional assignee and an optional due date.
  2. Each subtask has a `required` flag. A subtask is required or optional.
  3. The parent shows derived progress: `completedSubtasks / totalSubtasks`. Two of three ticked → "2 of 3".
  4. The parent cannot reach `Completed` while a required subtask is open. An open optional subtask does not block. IELTS is required and open → complete is blocked with a clear message. The gate applies when a person completes the task itself; a completed case item completes its task even when a required subtask is open, and the subtasks stay as they are (AG-13-65, AG13-D10).
  > **BR-5** (copied from Part C1): <!-- br:BR-5 -->A Task with open required subtasks cannot reach `Completed`. Completion stamps `completedAt` and `completedBy`, and may emit an event that the Conductor consumes. Reopen is allowed and audited. Subtasks never change on their own: completion does not tick open optional subtasks, and reopening leaves every subtask as it was. For a task created from a dated case item or a standard deadline, completing the case item completes the task and leaves its subtasks as they are; the required-subtask gate applies only when a person completes the task itself (AG-13-65).<!-- /br -->
  5. Subtasks never change on their own. Reopening a completed task leaves every subtask as it was; the person unticks what needs redoing. Client C reopens "Collect documents" → passport, ECA and IELTS stay ticked.
  6. Completing a task does not tick its open optional subtasks. Client C completes a task with one open optional subtask → the subtask stays open.
  7. Who ticked each subtask, and when, is kept (`doneAt`, `doneByUserId`).
  8. Subtasks are reordered by drag on the task panel (`sortOrder`).
- **6. States.** A subtask is done or not done (`isDone`). A person makes each change. Nothing changes a subtask automatically.
- **7. Data.** `Subtask` (C3.3): id (`id`: reference); task (`taskId`: reference to Task); firm (`firm_id`: reference; tenant key); title (`title`: text); done (`isDone`: yes/no); required (`required`: yes/no); assignee (`assigneeUserId?`: reference); due date (`dueDate?`: date-time); sort order (`sortOrder`: number); done at (`doneAt?`: date-time) and done by (`doneByUserId?`: reference). Progress (`completedSubtasks / totalSubtasks`) is derived, not stored. Tenant boundary: `firm_id`. Retention: AG-13 states none.
- **8. Access.** AG-13 names no separate key for subtasks.
- **9. Events.** AG-13 names no subtask event. The completion event of the parent is in AG-13-8.
- **10. Safety.** The gate is on required subtasks only. A subtask carries `firm_id` like its task.
  **Person decides:** which subtasks are required, and which ticks to undo after a reopen.
  **Duplicate beats a miss (AG16-60):** no tick is removed or added by the system, so no finished or unfinished item is hidden.
- **11. Tests.**
  - US-2 (first line): **Given** a Task with three required subtasks (passport / ECA / IELTS), two done, **When** I mark the parent Completed, **Then** it is blocked until the third required subtask is done, and the parent shows "2 of 3."
  - Given a completed task with all subtasks ticked, when Client C reopens it, then every subtask is still ticked, with its `doneAt` and `doneByUserId` kept.
  - Given a task whose only open subtask is optional, when Client C completes the task, then the task is Completed and the optional subtask stays open.
  - Failure state: given one required subtask is open, when Client C completes the parent, then it is blocked with a clear message.
  - AI OFF: same results (no AI step).
- **12. Edge cases.**
  - Complete a parent task with an open required subtask → blocked with a clear message; optional subtasks do not block.
  - **Clicks:** AG-13 states none for this card.
- **13. Non-goals.** No automatic ticking or unticking of subtasks, on complete or on reopen (AG13-D2). No flat list of sibling tasks used as a checklist.
- **14. Mode.** HARDEN (schema, tenancy).
<!-- src: 308, 323, 457, 83, 613, 674, 694-696, 758 -->

#### AG-13-8 — Complete and reopen a task      Decision: AG13-D2, AG13-D10, AG13-D12, SA6-D6   Status: Not built

- **1. Outcome.** A staff member can complete a task, which records who and when and can move the firm's automation on, and can reopen it with a record of the reopen.
- **2. Why.** Completion can drive the workflow: completing "Send retainer" can advance the prospect's sequence or fire a Conductor rule. Work and automation are two sides of one wire (v1.20 §3.1).
- **3. Where.** Module AG-13, Tasks: the task panel, the task itself and My Tasks. NEW: the complete and reopen services and the `task.completed` event. Existing code: none (C6.4, AG-13-8: no `task.*` event).
- **4. Engine.** Rules. Doer: Tasker. No AI step; identical with AI off.
- **5. Rules.** Example: on Mon 9 Nov 2026 Client C ticks IELTS, the last required subtask of "Collect documents", and completes the task. `completedAt` and `completedBy` are stamped, the case timeline shows it, and `task.completed` is emitted.
  1. Completing a task stamps `completedAt` and `completedBy`. Client C completes the task → both are set.
  2. Completing emits `task.completed`. It may advance a Conductor sequence. An audit entry is written and the timeline shows the completion.
  > **BR-18** (copied from Part C1): <!-- br:BR-18 -->AG-13 never embeds workflow rule logic. The Conductor never embeds task or reminder persistence. The contract is service calls one way and events the other way.<!-- /br -->
  3. A task with an open required subtask cannot be completed (AG-13-3). This gate applies when a person completes the task itself. It does not apply when a completed case item completes its task (rule 6, AG-13-65).
  > **BR-5** (copied from Part C1): <!-- br:BR-5 -->A Task with open required subtasks cannot reach `Completed`. Completion stamps `completedAt` and `completedBy`, and may emit an event that the Conductor consumes. Reopen is allowed and audited. Subtasks never change on their own: completion does not tick open optional subtasks, and reopening leaves every subtask as it was. For a task created from a dated case item or a standard deadline, completing the case item completes the task and leaves its subtasks as they are; the required-subtask gate applies only when a person completes the task itself (AG-13-65).<!-- /br -->
  4. Reopen is allowed and audited. The move Completed → Open clears the completion stamps.
  5. Neither completing nor reopening changes any subtask. Completing does not tick open optional subtasks. Reopening leaves every subtask as it was.
  6. A task made from a dated case item is completed in both places: completing the task completes the item on the file, and completing the item completes the task. Reopening one reopens the other (AG-13-65). Completing the item completes the task even when a required subtask is open, and the subtasks stay as they are (AG13-D10).
  7. The assignee can always complete and reopen their own task, with no extra key. This includes the assignee of a task on a record they cannot open (SA6-D6, AG-13-67). Client C is the assignee of "Collect documents" and does not hold `agent/task:edit` → he completes it, and he can reopen it.
  8. Any other person needs `agent/task:edit` to complete or reopen a task (AG13-D10). Client I is not the assignee of "Collect documents" and does not hold `agent/task:edit` → her complete is refused. Client F is not the assignee and holds `agent/task:edit` → she completes it. Cancelling a task is in AG-13-1, rule 17. Starting a task (Open → In Progress) and moving it back (In Progress → Open) follow this same rule: the assignee, or a holder of `agent/task:edit` (AG13-D12; AG-13-1, rule 18).
- **6. States.** Open or In Progress → Completed: guard, all required subtasks are done; who, the assignee or a person who holds `agent/task:edit`; side effects, stamp `completedAt` and `completedBy`, emit `task.completed`, may advance a Conductor sequence, audit entry. Completed → Open: who, the assignee or a person who holds `agent/task:edit`; the reopen is audited; the completion stamps are cleared. The full task state list is in AG-13-1, field 6.
- **7. Data.** `Task` (C3.2): status (`status`: Open / InProgress / Completed / Cancelled); completed at (`completedAt?`: date-time); completed by (`completedByUserId?`: reference). Tenant boundary: `firm_id`. Retention: as AG-13-1.
- **8. Access.** The assignee completes and reopens their own task with no extra key. This includes the assignee of a task on a record they cannot open (SA6-D6, AG-13-67). Any other person needs `agent/task:edit` to complete or reopen a task (AG13-D10). There is no separate key for complete or reopen. Default roles for `agent/task:edit` (seeded by SA-06, the home of seeding): Owner, Admin, Case Manager and Case Officer.
- **9. Events.** Domain event: `task.completed`; the Conductor may subscribe to it (AG-13-60). Audit entries: task completed; task reopened. Timeline: the completion shows on the record's timeline.
- **10. Safety.** When a person completes a task, completion is blocked only by open required subtasks. A person who is not the assignee and does not hold `agent/task:edit` cannot complete or reopen the task. A reopen is always recorded.
  **Person decides:** when a task is done, and whether to reopen it. After a reopen the person unticks what needs redoing.
  **Duplicate beats a miss (AG16-60):** AG-13 states none for this card.
- **11. Tests.**
  - US-2 (second line): **Given** all required subtasks are done, **When** I complete the parent, **Then** `completedAt` and `completedBy` are stamped, the timeline shows it, and the linked Conductor sequence advances.
  - US-13 (second part): **Given** I complete it, **Then** AG-13 emits `task.completed` and the Conductor's sequence advances. Neither side re-implements the other.
  - Given Client C reopens a completed task, then the status is Open, the completion stamps are cleared, the reopen is audited, and every subtask is as it was.
  - Given Client C is the assignee of "Collect documents" and does not hold `agent/task:edit`, when he completes the task and later reopens it, then both moves succeed and the reopen is audited.
  - Given Client I is the assignee of a task on a case she cannot open, when she completes the task, then it is Completed (SA6-D6).
  - Given Client F is not the assignee and holds `agent/task:edit`, when she completes Client C's task, then it is Completed and `completedBy` is Client F.
  - Failure state: given one required subtask is open, when Client C completes the parent, then it is blocked with a clear message.
  - Failure state: given Client I is not the assignee of "Collect documents" and does not hold `agent/task:edit`, when she completes or reopens the task, then the request is refused and the task is unchanged.
  - AI OFF: same results (no AI step).
- **12. Edge cases.**
  - Complete a parent task with an open required subtask → blocked with a clear message; optional subtasks do not block.
  - A task that came from a case item is completed in My Tasks, or the item is completed on the file → both are completed; reopening one reopens the other (AG-13-65).
  - The case item is completed while its task has an open required subtask → the task is completed and its subtasks stay as they are; the gate applies only when a person completes the task itself (AG-13-65).
  - A person who is not the assignee and does not hold `agent/task:edit` → cannot complete or reopen the task.
  - **Clicks:** AG-13 states none for this card.
- **13. Non-goals.** No workflow rule logic in AG-13; the Conductor decides what a completion starts (BR-18). No automatic change to subtasks (AG13-D2). No new permission key for complete or reopen (AG13-D10).
- **14. Mode.** HARDEN (tenancy, domain event).
<!-- src: 306, 321, 325, 462, 83, 613, 626, 636-650, 673, 694-696, 737-738, 758, 772 -->

#### AG-13-5 — My Tasks      Decision: AG17-D6, AG17-D61, SA6-D6(c), SA6-D6 (assignee), SA6-D10, AG16-40, AG16-61, AG16-22, AG02-D0 (S1), AG02-D10(10), AG13-D1, AG13-D10, AG13-D13   Status: Not built

- **1. Outcome.** Each staff member gets one list, across all records, of the tasks assigned to them and the tasks they assigned to others, sorted by urgency. Beside it, a reminders lane shows the person's own upcoming and overdue reminders.
- **2. Why.** "When I start my day, I want one queue of every task due across all my leads, in my time zone" (v1.20 §2). My Tasks is the personal work list of the intake rep and the case officer.
- **3. Where.** Module AG-13, Tasks: the My Tasks page, with the My Tasks queue (ranked, filterable, with a bulk bar) and a reminders lane beside the tasks. The home-screen section of the same name is specified only in AG-11-115; AG-13 adds nothing to it. NEW: the list service and route. Existing code: none (C6.4, AG-13-5). A mock screen only: `ERv2-frontend/src/features/tasker/tasker-store.ts:1-6`.
- **4. Engine.** Rules. Doer: Tasker. No AI step; identical with AI off.
- **5. Rules.** Example: on Mon 9 Nov 2026 Client C opens My Tasks. He sees "Collect documents" on C-2026-00012 (assigned to him, due today), and "Check Client A's marriage certificate" (assigned by him to Client I, for follow-up). Each row shows the type label "individual", from Client B's client type.
  1. My Tasks lists everything assigned to me, plus everything I assigned to others, for follow-up.
  2. Filters: status, priority, due window, entity type.
  3. Sort: by urgency: overdue → due today → due this week.
  4. "Overdue" is a flag derived in the firm or office time zone. It is never a stored state, so it is correct whenever the list is read.
  > **BR-3** (copied from Part C1): <!-- br:BR-3 -->Task due dates, "overdue", reminder fire times and recurrence are computed in the firm or office time zone, safe across daylight-saving changes, and never on the server clock. "Overdue" is derived at read time and is never a stored state. A due date counted in working days uses the firm's closed days and moves earlier, never later (AG-13-69). Once a second office exists, the time zone and closed days of the case's office apply (AG-11-119).<!-- /br -->
  5. My Tasks is never filtered by the Individual / Corporate view (AG17-D6). Every task assigned to me appears. Client C is in the Individual view and has a task on a corporate file → the task is still shown.
  6. Each task shows a type label (individual / corporate), taken from the client type of its file. A lead's task shows the label of the lead's own workspace, "Individual" or "Corporate", like any other task; it is still never hidden by the workspace *(changed batch 6 (30 Nov) — AG02-D79; replaces AG02-D0 S1)*.
  7. The personal work list is named "My Tasks" everywhere (AG17-D61).
  8. My Tasks shows the user's own items: assigned to me and assigned by me. A task attached to a client or case that the user cannot open still appears for its assignee, with the parent shown as "restricted" (AG-13-67).
  > **BR-21** (copied from Part C1): <!-- br:BR-21 -->A cross-cutting record attached to a client or case is visible only to users who can see that client or case (AG-7-88). There is one exception: the assignee of a task sees that task and its title, with the parent shown as "restricted", and can complete it (AG-13-67). A record attached to a person (context lead, prospect or case) is visible as AG-7-90 decides (AG02-D14(5)). An unattached task is visible by `agent/task:view.own` (own) or `agent/task:view.all` (all). An unassigned task is visible by `agent/task:view.all` or `agent/task:assign`. This is enforced on the server on every path in AG-13-67, and never by hiding rows in the client.<!-- /br -->
  9. Seeing other people's tasks is a separate list. It needs `agent/task:view.all`. My Tasks does not need that key.
  10. Tasks assigned to me that are due today or overdue also show as the "My Tasks" section of the home screen. That section is specified only in AG-11-115, and it stays as AG-11-115 defines it: AG-13 adds nothing to it. The full list stays here.
  11. A task made from a government letter shows in My Tasks from the day it is created until it is done. It is due 2 working days after the letter is filed and never later than the government deadline. The rule is AG-10-71 and AG-11-122; it is not repeated here.
  12. A prospect parked in Nurture shows in its owner's My Tasks on its "Nurture until" date, on a reply from the person, or when the person's answers are updated. The row shows the cause: "Nurture date reached", "Replied" or "Answers updated". The prospect is still in Nurture; nothing moves its stage. The owner opens it and moves it to an active stage, or leaves it. The row stays every day until a person moves it. The rule is AG-2-45; this list only shows it.
  12a. A client who has never had a case shows in the file owner's My Tasks as "Open a case for <name>" (AG02-D38). The row stays until a case is opened or the owner dismisses it. A client whose cases are all closed gets no row *(changed batch 6 (30 Nov) — AG02-D72)*. Nothing opens a case by itself; the owner opens it. The list and the notice are AG-07's and AG-02's (AG-7-75, AG-2-48a); this list only shows the row.
  13. Only work that has an owner and a due date reaches My Tasks. A task made from a dated case item appears here with its type label (AG-13-65).
  14. An overdue task reminds its assignee. It is not pushed to others. No task escalation to a "manager" exists, and no firm rule builder exists. Push alerts to others are only for government deadlines and overdue Needs-you items (AG-16 / AG-11).
  15. A task linked to a government deadline is covered by the deadline alert (AG-16 / AG-11, AG16-22), so the same overdue task never raises two alerts.
  16. The list is paginated. No fetch is unbounded (C5.4). Budget: read p95 ≤ 300 ms.
  17. The My Tasks page has a reminders lane beside the tasks. The lane shows the person's own upcoming and overdue reminders. The person snoozes or cancels them there (AG-13-13, AG-13-16; AG13-D10). Client C has a reminder on C-2026-00012 for Mon 16 Nov 2026, 09:00 → it shows in the reminders lane of Client C's My Tasks page, and Client C can snooze it or cancel it there. A reminder whose email could not be delivered shows in the lane as Failed (AG-13-10 rule 16; AG13-D13(1)).
- **6. States.** None of its own. "Overdue" is a derived flag, not a state. A reminder in the lane follows the reminder states (C2.2).
- **7. Data.** No new entity. The reminders lane reads `Reminder` (C3.5). The list reads `Task` (C3.2): assignee (`assigneeUserId?`: reference), assigned by (`assignedByUserId`: reference), due date (`dueDate?`: date-time; stored in UTC, intent in the firm time zone), priority (`priority`), status (`status`), host type (`entityType`) and host id (`entityId`), context type (`contextType?`). The type label is derived at read time and not stored. Index: `(firm_id, entityType, entityId, occurredAt)` (C3.1). Tenant boundary: `firm_id`. Retention: none of its own.
- **8. Access.** `agent/task:view.own`: list the user's own tasks, and tasks attached to a client, case or person the user can see; a task assigned to the user on a record they cannot open is listed with the parent shown as "restricted" (SA6-D6). It is seeded on all six starter roles. `agent/task:view.all` is for the separate list of all firm tasks; it is seeded on all six starter roles; a task attached to a client or case still needs the user to be able to see that parent. The reminders lane has no key of its own: listing, snoozing and cancelling a reminder use the keys of AG-13-10, AG-13-13 and AG-13-16 (`agent/reminder:list`, `agent/reminder:snooze`, `agent/reminder:delete`).
- **9. Events.** None. The list is a read. A snooze or a cancel made in the reminders lane raises the events of AG-13-13 or AG-13-16.
- **10. Safety.** The visibility check of AG-13-67 runs on the server on every read. A task on a restricted parent shows its title only: no name, number, status or link of the parent. The list is quiet: an overdue task alerts nobody but its assignee.
  **Person decides:** what to work on first, and whether a Nurture prospect moves to an active stage.
  **Duplicate beats a miss (AG16-60):** a task shows in My Tasks whatever view the person is in, so a corporate-file task is never hidden by the Individual view.
- **11. Tests.**
  - US-1 (first line, shared with AG-13-4): **Given** a new case opened today and the "EE post-ITA" template (anchor = case-opened), **When** I apply it, **Then** real Tasks and subtasks are created, each `dueDate = today + relativeDueDays` in the firm time zone, assigned to the case officer, and visible in My Tasks. If that date is a closed day for the case's office, it moves to the last open day before it. The date never moves before the anchor day. If moving earlier would do that, it moves to the next open day after instead (AG13-D1).
  - Given Client C has one overdue task, one due today and one due this week, when he opens My Tasks, then they show in that order.
  - Given Client C has one reminder set for Mon 16 Nov 2026, 09:00 and one overdue reminder, when he opens the My Tasks page, then both show in the reminders lane beside his tasks, and he can snooze or cancel each one there (AG-13-13, AG-13-16).
  - Failure state: given a reminder that is Client I's and not Client C's, when Client C opens the My Tasks page, then that reminder is not in his reminders lane.
  - Failure state: given the email of a reminder that Client C set could not be delivered after AG-10's retries, when Client C opens the My Tasks page, then that reminder shows as Failed in his reminders lane (AG-13-10; AG13-D13(1)).
  - Given Client B is a client who has never had a case and Client C is his file owner, when Client C opens My Tasks, then "Open a case for Client B" shows; once a case is opened, or Client C dismisses it, the row is gone (AG02-D38).
  - Given Client D is a client whose only case is closed, when her file owner opens My Tasks, then no "Open a case for Client D" row shows *(new batch 6 (30 Nov) — AG02-D72)*.
  - Given Client C is in the Individual view and has a task on a corporate file, when he opens My Tasks, then the task is shown with the label "corporate".
  - Given Client A is a lead in the Corporate workspace with the task "Call now", when Client C opens My Tasks, then the task shows the label "Corporate" *(new batch 6 (30 Nov) — AG02-D79)*.
  - Given Client I is assigned a task on a case she cannot open, when she opens My Tasks, then she sees the task and its title, the parent shows "restricted", and she can complete the task.
  - Failure state: given a user without `agent/task:view.all`, when they ask for other people's tasks, then the request is denied.
  - AI OFF: same results (no AI step).
- **12. Edge cases.**
  - A task assigned to a user who cannot open its client or case → the assignee sees the task and title in My Tasks, the parent shows "restricted" with no name, number, status or link, and the assignee can complete the task. Nothing else of the parent is shown, and the task does not appear on the parent's own tabs or timeline for this user (AG-13-67).
  - A corporate-file task viewed while in the Individual view → still shown in My Tasks with its type label; the view never hides it.
  - An overdue task → the assignee is reminded as usual; no one else is alerted, except through the government-deadline alert when the task is linked to one.
  - An overdue task with no assignee → no one is reminded; it stays visible in the Unassigned list (AG-13-62) and under "Overdue by person" (AG-13-68).
  - **Clicks:** AG-13 states none for this card.
- **13. Non-goals.** No cross-entity saved task views and no advanced My Tasks analytics (Release 2); the ranked My Tasks ships now. No filter by the Individual / Corporate view. No home-screen specification here, and no addition to the home-screen "My Tasks" section (AG-11-115). No reminder rule here: snooze and cancel are AG-13-13 and AG-13-16. No Nurture rule here (AG-2-45). No rule here for when a client counts as having no case (AG-7-75). No letter-task rule here (AG-10-71, AG-11-122). No escalation of overdue tasks to a manager (AG16-22).
- **14. Mode.** HARDEN (tenancy, visibility).
<!-- src: 312, 314, 320, 323, 459, 461, 47, 55, 73, 74, 104, 120, 129, 131, 147, 611, 629, 673, 689-691, 768, 769, 770, 773, 797, 799, 841, 846, 931 -->

#### AG-13-4 — Task templates      Decision: AG13-D1, MS-D16(5), MS-D18(2), MS-D18(3), MS-D24, MS-D16(1), AG16-6, AG16-7, AG16-45, SA5-X30, AG13-D10, AG13-D12, AG13-D13, AG13-D14   Status: Not built

- **1. Outcome.** A case officer can apply a reusable checklist to a record, and real tasks and subtasks appear with due dates counted from an anchor event.
- **2. Why.** "When a case opens, I want a checklist of tasks auto-created from a template with due dates anchored to the file-open date" (v1.20 §2, Case Officer). A firm also wants the checklist of a Service to appear when a case of that Service opens (MS-D16(5), MS-D18(2)). A template counts forward only: every anchor is an event that has already happened, and counting back from a government date is the Minder's job (AG-13-65, AG-13-69).
- **3. Where.** Module AG-13, Tasks. Screens: the template picker ("Apply checklist" → choose the template and the anchor date → preview the computed due dates → confirm) and the template manager (Owner and Case Manager: define task and subtask sets and anchors). The link from a Service to a template is held by the Service (AG-16 Settings → Services; the list is owned by AG-02). The Templates area (AG-12) has no tab for to-do lists: it shows the link "To-do list templates are in Tasks", which opens this template manager. NEW: the `TaskTemplate` table, the apply service and its queue job. Existing code: none (C6.4, AG-13-4).
- **4. Engine.** Rules. Doer: Tasker. No AI step; identical with AI off.
- **5. Rules.** Example: case C-2026-00012 opens on Thu 5 Nov 2026. Client C applies a template whose anchor is case-opened. An item with `relativeDueDays` = 3 gives Sun 8 Nov 2026. Sunday is a closed day for Maple, so the task is due Fri 6 Nov 2026.
  1. A task template is a reusable, ordered set of task and subtask definitions. Each item has a relative due date anchored to an event: `relativeDueDays` from an `anchorEvent`, such as case-opened, biometrics-requested or decision-received. `relativeDueDays` is zero or more (rule 18).
  2. Applying a template to a record materialises real tasks, and their subtasks, with computed due dates. Client C applies "Express Entry post-ITA checklist" to the new case → the tasks exist as normal tasks.
  3. Each task definition in a template may have a default owner (SA5-X30). The default owner is a role on the record, for example the case officer. It is not a named person. The roles a template task may name are a fixed list: case officer, case reviewer, lead representative, file owner. Firms cannot add roles (AG13-D12). The role is resolved to its current holder when the template is applied, as AG-11 resolves role targets (AG13-D10). Each created task gets its assignee in this order:
     - First, the assignee that the person applying the template picks. That choice wins.
     - Else, the current holder of the task's default-owner role. If that role is empty on the record, the task is created unassigned.
     - Else, when the task definition has no default-owner role, the record's owner: the case officer on a case, the file owner on a client, the lead owner on a lead or prospect. This is the same meaning of "the record's owner" as in AG-10-76 rule 1 (AG13-D13(7)).
     - Else, when the record has no owner, nobody: the task is created unassigned and shows in the Unassigned task list (AG-13-62; AG13-D10(6)).
     Client F sets the default-owner role "case officer" on the item "Book biometrics" of Maple's template. The template is applied to C-2026-00012 while Client C is its case officer, and no assignee is picked → "Book biometrics" is assigned to Client C. Client C applies the template and picks Client I as the assignee → the task is assigned to Client I. "Collect documents" names no role. Applied to C-2026-00012 while Client C is its case officer → it is assigned to Client C. Applied to Client B's client record CL-00001 while Client C is its file owner → it is assigned to Client C. Applied to a lead whose lead owner is Client I → it is assigned to Client I. Applied to a client record with no file owner → it is created unassigned.
  4. Applying is idempotent per (template, entity). The same checklist cannot be applied twice. A second apply → blocked with "already applied to this entity", and no duplicate checklist is created.
  > **BR-6** (copied from Part C1): <!-- br:BR-6 -->Applying a task template to an entity is idempotent per (template, entity): the same checklist cannot be created twice. Due dates are computed from `anchorEvent + relativeDueDays` in the firm time zone, in calendar days. A closed day moves the date earlier, never before the anchor day (AG-13-4).<!-- /br -->
  5. Due dates count calendar days. Due date = anchor date + `relativeDueDays` in calendar days, in the firm time zone (AG13-D1).
  6. If that date is a closed day for the case's office (weekends and the firm's closed days, AG16-6, AG16-45), it moves to the last open day before it (AG16-7's "earlier, never later"). A case opens on Thursday; "3 days after" gives Sunday → the task is due Friday.
  7. The date never moves before the anchor day. If moving earlier would do that, it moves to the next open day after instead. A case opens on Saturday; "1 day after" gives Sunday; Friday is before the anchor → the task is due Monday.
  8. Dates counted in working days stay as decided (AG-13-69, AG-13-71, AG16-61).
  9. A Service (AG-16 Settings → Services; the list is owned by AG-02) may link one existing task template. When a case of that Service opens, whether a programme case or a firm-service case, the linked template must be applied to it once, as a person would apply it.
  10. The link is held by the Service. The template stays here, and AG-13 adds no field for the link.
  11. A later change to the Service or to the template must not change tasks already created (copied on use, MS-D18(3)).
  12. On a firm-service case the template's due dates are anchored to the case open date, because a firm-service case has no government steps or deadlines to anchor on (MS-D24; MS-D16(1)).
  13. A template is firm-scoped or system-seeded (`scope`: SYSTEM / FIRM). The content of a template (which tasks, what timing) is an immigration value. It comes from the immigration subject-matter expert, per country pack; the founder is the final authority.
  14. A template that names an unknown anchor event is rejected at validation.
  15. A template materialises in one transaction: all tasks and subtasks, or none. There are no partial checklists (C5.4).
  16. Template materialisation is queue-backed (Bull) and scales horizontally; workers scale independently of the API (C5.2). It is bounded by the queue and the transaction (C5.4).
  17. A template task that has nobody to take it is created unassigned and shows in the Unassigned task list (AG-13-62). When an empty role on the record is filled, the unassigned template tasks that named that role are assigned to its new holder. Template tasks with no named role go to the record's owner (rule 3); on a case that is the case officer (AG13-D10, AG13-D12, AG13-D13). Take it fills the case officer role. So the tasks that named the case officer, and the tasks that named no role, go to the person who takes the case. A task that named the case reviewer waits for a reviewer. Case C-2026-00012 opens on Thu 5 Nov 2026 with no case officer and no case reviewer, and its Service links a template. "Book biometrics" names the case officer, "Collect documents" names no role, and "Review the forms" names the case reviewer → the three tasks are created unassigned. Client C clicks Take it the same day → "Book biometrics" and "Collect documents" are assigned to Client C, and "Review the forms" stays unassigned. Client F makes Client I the case reviewer on Fri 6 Nov 2026 → "Review the forms" is assigned to Client I. When a client's file owner, or the owner of a lead or prospect, is set later, the unassigned template tasks with no named role go to that person (AG13-D14). Client B's client record CL-00001 has no file owner when a template is applied, and "Collect documents" names no role, so it is created unassigned. Client F is set as file owner on Mon 9 Nov 2026 → "Collect documents" is assigned to Client F.
  18. `relativeDueDays` is zero or more. A negative value is refused when a template is saved (AG13-D10). `relativeDueDays` = -2 on an item → the template is not saved.
- **6. States.** None for the template. The created tasks start in Open (AG-13-1, field 6).
- **7. Data.** `TaskTemplate` (C3.4): id (`id`: reference); firm (`firm_id?`: reference; null means a system template); name (`name`: text); scope (`scope`: SYSTEM / FIRM); country pack (`countryPackRef?`: reference); items (`items[]`: list). Each item has: title (`title`: text), description (`description?`: text), priority (`priority`), relative due days (`relativeDueDays`: number, zero or more), anchor event (`anchorEvent`), sort order (`sortOrder`: number), subtasks (`subtasks[]`: list), default-owner role (a role on the record, one of a fixed list: case officer, case reviewer, lead representative, file owner; firms cannot add roles; optional; no code name is decided, the backend lead names it; SA5-X30, AG13-D10, AG13-D12). On a created task: template (`templateId?`: reference) on `Task` (C3.2). AG-13 adds no field for the Service link. Tenant boundary: `firm_id`; a row with no `firm_id` is a system template. Retention: AG-13 states none.
- **8. Access.** `agent/task:template` (define and apply task templates). Default roles (seeded by SA-06, the home of seeding): Owner, Admin and Case Manager. The template manager screen is for the Owner and the Case Manager (v1.20 §3.1).
- **9. Events.** Each created task follows AG-13-1: `task.created`, `task.assigned` when it has an assignee, an audit entry, and a timeline line. AG-13 names no template event.
- **10. Safety.** A closed day moves a template date earlier, and never before the anchor day. Tasks already created are never changed by a later edit of the template or the Service.
  **Person decides:** which template to apply and the anchor date, and confirms after the preview. The person may pick an assignee, and that choice wins over the default-owner role. For a Service, the firm decides which template the Service links.
  **Duplicate beats a miss (AG16-60):** a template task with nobody to take it is created unassigned and stays visible in the Unassigned task list; it is never dropped. A second apply of the same template to the same record is blocked (BR-6).
- **11. Tests.**
  - US-1: **Given** a new case opened today and the "EE post-ITA" template (anchor = case-opened), **When** I apply it, **Then** real Tasks and subtasks are created, each `dueDate = today + relativeDueDays` in the firm time zone, assigned to the case officer, and visible in My Tasks. If that date is a closed day for the case's office, it moves to the last open day before it. The date never moves before the anchor day. If moving earlier would do that, it moves to the next open day after instead (AG13-D1).
  - US-1: **Given** the template was already applied to this case, **When** I apply it again, **Then** it is blocked ("already applied to this entity") and no duplicate checklist is created.
  - US-15 (first line): **Given** Maple's Service "Work permit extension" links the task template "Extension checklist", **When** Client F opens a case for Client B under that service, **Then** the checklist's tasks are created once, assigned to the case's officer, or created unassigned when the case has no case officer (AG13-D10). **When** Client C edits the template next week, **Then** Client B's tasks do not change. (AG-13-4)
  - US-15 (second line): **Given** a firm-service case for Client B whose Service links a template, **When** the case opens, **Then** the template is applied the same way. (AG-13-4)
  - Given a case opened Thu 5 Nov 2026 and an item with `relativeDueDays` = 3, when the template is applied, then the task is due Fri 6 Nov 2026 (Sun 8 Nov is a closed day).
  - Given a case opened Sat 7 Nov 2026 and an item with `relativeDueDays` = 1, when the template is applied, then the task is due Mon 9 Nov 2026 (Sun 8 Nov is closed; Fri 6 Nov is before the anchor day).
  - Given Client F sets the default-owner role "case officer" on the item "Book biometrics" of a template, when she saves the template, then the item keeps that role. Given the template is then applied to C-2026-00012 while Client C is its case officer, and no assignee is picked, then "Book biometrics" is assigned to Client C.
  - Given Client C applies the template and picks Client I as the assignee, then the task is assigned to Client I, not to the holder of the default-owner role.
  - Given an item whose default-owner role is empty on the record, when the template is applied and no assignee is picked, then that task is created unassigned.
  - Given case C-2026-00012 opens on Thu 5 Nov 2026 with no case officer and no case reviewer, and its Service links a template whose items name the case officer ("Book biometrics"), no role ("Collect documents") and the case reviewer ("Review the forms"), when the template is applied, then the three tasks are created unassigned and show in the Unassigned task list (AG-13-62). Given Client C clicks Take it the same day, then "Book biometrics" and "Collect documents" are assigned to Client C and "Review the forms" stays unassigned.
  - Given "Review the forms" is unassigned because the case had no case reviewer, when Client F makes Client I the case reviewer on Fri 6 Nov 2026, then "Review the forms" is assigned to Client I.
  - Given a template item "Collect documents" that names no role, and Client C is the file owner of Client B's client record CL-00001, when the template is applied to CL-00001 and no assignee is picked, then "Collect documents" is assigned to Client C. Given the same template is applied to a lead whose lead owner is Client I, then the task is assigned to Client I (AG13-D13(7)).
  - Failure state: given a client record with no file owner, when the template is applied and no assignee is picked, then "Collect documents" is created unassigned and shows in the Unassigned task list (AG13-D10(6)).
  - Given "Collect documents" (no named role) was created unassigned on Client B's client record CL-00001 because it had no file owner, when Client F is set as file owner on Mon 9 Nov 2026, then the task is assigned to Client F and leaves the Unassigned list. Given the same on a lead with no lead owner, when Client I is set as lead owner, then the task is assigned to Client I (AG13-D14).
  - Given Client F edits a template item, when she picks its default-owner role, then the four roles offered are case officer, case reviewer, lead representative and file owner, and no other role can be added.
  - Failure state: given a template that names an unknown anchor event, when it is applied, then it is rejected at validation and no task is created.
  - Failure state: given a template item with `relativeDueDays` = -2, when Client F saves the template, then the save is refused and the template is not saved.
  - AI OFF: same results (no AI step).
- **12. Edge cases.**
  - Apply a template twice → blocked (idempotent per template and entity).
  - Apply a template that references an unknown anchor event → rejected at validation.
  - A template item with a negative `relativeDueDays` → refused when the template is saved.
  - A template item has a default-owner role and the record has an officer → the task goes to the current holder of the default-owner role, unless the person applying the template picks an assignee.
  - The default-owner role is empty on the record → the task is created unassigned.
  - The case has no case officer when the template is applied → the tasks that named the case officer, and the tasks that named no role, are created unassigned; when a person takes the case, those tasks are assigned to that person.
  - A task with no named role, on a record that is not a case → it goes to the file owner on a client, or to the lead owner on a lead or prospect; with no owner, it is created unassigned (rule 3).
  - An empty role on the record is filled later → the unassigned template tasks that named that role are assigned to its new holder; a task that named another empty role keeps waiting.
  - A client's file owner, or a lead's or prospect's lead owner, is set later → the unassigned template tasks with no named role go to that person (rule 17).
  - **Clicks:** AG-13 states none for this card.
- **13. Non-goals.** No named person as the default owner of a template task; it is a role on the record. No role outside the fixed list of four, and no role that a firm adds (AG13-D12). No counting back from a date in a template; that is the Minder's job (AG-13-65, AG-13-69). No working-day count for template dates (AG13-D1); working-day dates are AG-13-69, AG-13-71 and AG16-61. No field on the template for the Service link. No change to tasks already created when a template or a Service changes. No template content decided here; it is an immigration value.
- **14. Mode.** HARDEN (schema, tenancy, worker).
<!-- src: 310, 323, 458, 77, 79, 82, 614, 673, 675, 689-692, 744-746, 759, 802, 828, 845, 846, 934 -->

#### AG-13-69 — Due dates in working days      Decision: AG16-7, AG16-6, AG16-45, AG16-51   Status: Not built

- **1. Outcome.** A task or reminder that is due some working days before a government date lands on an open day of the firm, on or before the computed day.
- **2. Why.** A due date on a closed day is seen too late. A reminder or approval due date on a closed day moves earlier, never later (AG16-7), so the government date is still met.
- **3. Where.** Module AG-13: the due-date calculation used by tasks and reminders. It reads the firm's business hours and closed days (Settings → Your firm; AG16-6; firm configuration is AG-1). NEW. Existing code: none (C6.4, AG-13-69; the C6.1 search also looked for `countBackOpenDays`). No working-day calendar exists on `dev` (C6.3).
- **4. Engine.** Rules. Doer: Tasker for tasks; the Reminder Doer for reminders. No AI step; identical with AI off.
- **5. Rules.** Example: a date on Client B's file shows "Expires Sun 7 Mar (weekend)". With "2 working days before", the due date is Thu 4 Mar.
  1. A task or reminder due date counted in working days back from a government date must use the firm's business hours and closed days (Settings → Your firm; AG16-6).
  2. The date must move earlier, never later. It lands on the last open day on or before the computed day.
  > **BR-3** (copied from Part C1): <!-- br:BR-3 -->Task due dates, "overdue", reminder fire times and recurrence are computed in the firm or office time zone, safe across daylight-saving changes, and never on the server clock. "Overdue" is derived at read time and is never a stored state. A due date counted in working days uses the firm's closed days and moves earlier, never later (AG-13-69). Once a second office exists, the time zone and closed days of the case's office apply (AG-11-119).<!-- /br -->
  3. The government date itself never moves.
  4. Once a second office exists, the case's office decides the time zone and the closed days. The rule is AG-11-119; it is one line here (AG16-45).
  5. The file shows the date with its weekday, for example "Expires Sun 7 Mar (weekend)".
  6. This rule applies only where a due date is counted in working days back from a government date. Task-template due dates count calendar days (AG-13-4, AG13-D1).
  7. Other working-day dates stay as decided in their homes: "Make task" is due in 2 working days (AG-13-71); a task made from a government letter is due 2 working days after the letter is filed and never later than the government deadline (AG16-61; AG-10-71, AG-11-122).
  8. Deadline semantics come from the Country Pack. The country is the firm's one (FD-68). Time zone and locale are the axes that vary inside a firm (C5.2).
- **6. States.** None.
- **7. Data.** No new entity. It sets due date (`dueDate?`: date-time; stored in UTC, intent in the firm time zone) on `Task` (C3.2), and scheduled at (`scheduledAt`: date-time; UTC, computed from the firm time zone intent) on `Reminder` (C3.5). It reads firm configuration from AG-1: the office time zone, the business-hours profile and the closed-days list (C3.10). Tenant boundary: `firm_id`. Retention: none of its own.
- **8. Access.** None of its own. The calculation runs inside task and reminder writes, under their keys.
- **9. Events.** None of its own.
- **10. Safety.** The date only ever moves earlier, so the government date is not missed because of a closed day. The government date is never changed.
  **Person decides:** nothing in this card. The firm sets its business hours and closed days in Settings → Your firm.
  **Duplicate beats a miss (AG16-60):** AG-13 states none for this card.
- **11. Tests.**
  - Given a government date shown as "Expires Sun 7 Mar (weekend)" and a due date of "2 working days before", when the due date is computed, then it is Thu 4 Mar.
  - Given the computed day is a closed day of the firm, when the due date is set, then it is the last open day before it, never a later day.
  - Failure state: given any computed due date, then the government date itself is unchanged.
  - AI OFF: same results (no AI step).
- **12. Edge cases.** AG-13 lists none for this card in its edge cases. **Clicks:** AG-13 states none for this card.
- **13. Non-goals.** No escalation by office (AG16-51). No move of a government date. No working-day count for task-template dates (AG13-D1). No office rule here beyond the one line; the rule is AG-11-119.
- **14. Mode.** HARDEN (date calculation used by worker jobs).
<!-- src: 518, 37, 38, 49, 50, 55, 82, 611, 676, 681, 831 -->

#### AG-13-6 — Bulk actions on tasks      Decision: AG16-21, AG1-D13, AG13-D10, AG07-D44   Status: Not built

- **1. Outcome.** A manager can select many tasks and reassign, reprioritise, reschedule, complete or delete them in one action, and nothing is purged.
- **2. Why.** "When I review the team, I want to see overdue tasks by person and reassign in bulk" (v1.20 §2, Case Manager). A bulk delete must never be an irreversible purge (v1.20 §3.1).
- **3. Where.** Module AG-13, Tasks: multi-select in My Tasks or in a record's task tab, with a bulk bar. NEW: the bulk service and route. Existing code: none (C6.4, AG-13-6).
- **4. Engine.** Rules. Doer: Tasker. No AI step; identical with AI off.
- **5. Rules.** Example: Client C is on leave with 12 overdue tasks. On Mon 16 Nov 2026 Client F selects the 12 tasks and bulk-reassigns them to Client I. All 12 move to Client I, Client I is notified, and the action is audited.
  1. Multi-select in My Tasks or in a record's task tab → reassign, reprioritise, reschedule, complete, or delete.
  2. A bulk action checks that every id belongs to the caller's firm before it acts. A batch with any id of another firm is rejected as a whole; there is no partial cross-tenant action.
  3. A bulk delete of tasks goes to Recently deleted like any other delete, with an audit entry (AG-13-70). It is never an irreversible `deleteMany`. Client F bulk-deletes 12 tasks → the 12 tasks are in Recently deleted for 30 days.
  > **BR-14** (copied from Part C1): <!-- br:BR-14 -->A bulk delete of tasks goes to Recently deleted like any other delete, with an audit entry. It is never an irreversible `deleteMany`. Deleted tasks can be restored from Recently deleted for 30 days (AG-13-70). A bulk action checks that every id belongs to the caller's firm before it acts. A batch with any id of another firm is rejected.<!-- /br -->
  4. On bulk reassign each new assignee is notified (AG-13-2).
  5. `agent/task:bulk` opens the bulk bar for all five bulk actions: reassign, reprioritise, reschedule, complete and delete. Each action also needs its own key. Reassign needs `agent/task:assign`. Reprioritise, reschedule and complete need `agent/task:edit`. Delete needs `agent/task:delete` (AG13-D10; C4.2). Client F holds `agent/task:bulk` and `agent/task:assign` and not `agent/task:delete` → she can bulk-reassign, and her bulk delete is refused.
  6. Managers can find any person's open tasks with the assignee filter and use bulk reassign. This stays for cases outside the staff-leaving handover (AG-13-63, AG1-D13). Moving one case's officer does not need it: the change box moves the old officer's open tasks on that case (AG-7-35 rule 8a; AG07-D44). The "Overdue by person" list also offers bulk reassign (AG-13-68).
  7. All bulk input is validated by schema (C5.1).
  8. In a bulk complete, a task that has an open required subtask is skipped. The other selected tasks are completed. The result says how many were skipped and why. The batch is not refused (AG13-D10). The whole-batch refusal for an id of another firm is unchanged (rule 2, BR-14). Client F selects 12 tasks and completes them in bulk; one has an open required subtask → 11 tasks are completed, and the result says that 1 task was skipped because it has an open required subtask.
- **6. States.** Each task follows the task states of AG-13-1, field 6. A bulk-deleted task is in Recently deleted (AG-13-70). A task skipped in a bulk complete keeps its state.
- **7. Data.** No new entity. It writes `Task` (C3.2): assignee (`assigneeUserId?`: reference), priority (`priority`), due date (`dueDate?`: date-time), status (`status`), archived at (`archivedAt?`: date-time). Tenant boundary: `firm_id`. Retention: a deleted task sits 30 days in Recently deleted, then is removed permanently (AG-13-70).
- **8. Access.** `agent/task:bulk` opens the bulk bar for all five bulk actions: reassign, reprioritise, reschedule, complete, delete (to Recently deleted). Each action also needs its own key: reassign needs `agent/task:assign`; reprioritise, reschedule and complete need `agent/task:edit`; delete needs `agent/task:delete` (AG13-D10). Default roles (seeded by SA-06, the home of seeding): `agent/task:bulk` and `agent/task:assign` are on Owner, Admin and Case Manager; `agent/task:edit` and `agent/task:delete` are on Owner, Admin, Case Manager and Case Officer.
- **9. Events.** Audit entry for the bulk action. For a bulk complete, the audit entry lists the changed tasks and the skipped count. On reassign: the `task-assigned` Notification to each new assignee (AG-13-2). AG-13 names no separate bulk event.
- **10. Safety.** The whole batch is tenant-validated before anything changes. Nothing is hard-deleted.
  **Person decides:** which tasks to select and which action to apply.
  **Duplicate beats a miss (AG16-60):** a bulk-deleted task is kept in Recently deleted for 30 days and can be restored (AG-13-70).
- **11. Tests.**
  - US-7: **Given** an officer with 12 overdue tasks is on leave, **When** I multi-select and bulk-reassign to another officer, **Then** all 12 are re-pointed (tenant-validated), each new assignee is notified, the action is audited, and nothing is hard-deleted.
  - Given Client F bulk-deletes 12 tasks, then the 12 go to Recently deleted, the action is audited, and they can be restored from Recently deleted for 30 days.
  - Given Client F selects 12 tasks, one of which has an open required subtask, when she completes them in bulk, then 11 tasks are Completed, the one task is skipped and stays as it was, the result says that 1 task was skipped because it has an open required subtask, and the audit entry lists the 11 changed tasks and the skipped count of 1.
  - Failure state: given a batch that mixes ids of Maple and ids of another firm, when the bulk action is sent, then the entire batch is rejected and nothing changes.
  - Failure state: given Client F holds `agent/task:bulk` and not `agent/task:delete`, when she sends a bulk delete, then it is refused and nothing changes.
  - Failure state: given a user without `agent/task:bulk`, when they open My Tasks, then the bulk bar is not offered and a bulk request is denied.
  - AI OFF: same results (no AI step).
- **12. Edge cases.**
  - A bulk action over a mix of own-firm and other-firm ids → the entire batch is rejected (no partial cross-tenant action); a bulk delete goes to Recently deleted.
  - A bulk complete includes a task with an open required subtask → that task is skipped, the others are completed, and the result says how many were skipped and why; the batch is not refused.
  - A person holds `agent/task:bulk` and not the key of the action → that bulk action is refused.
  - A task whose assignee is deactivated → it stays with them until reassigned, through the handover (AG-13-63) or bulk reassign.
  - **Clicks:** AG-13 states none for this card.
- **13. Non-goals.** No irreversible `deleteMany`. No bulk action across firms. No bin settings, no per-item retention and no approval step for deleted tasks (AG-13-70).
- **14. Mode.** HARDEN (tenancy, destructive action).
<!-- src: 319, 323, 460, 507, 517, 157, 622, 673, 715-716, 765, 776, 785, 801, 820 -->

---

## Chapter 3 — Tasks with no owner, and staff who leave

### What you build

This chapter makes sure no task is lost when it has no owner or when its owner leaves. It builds three things. The first is the Unassigned task list: a filter beside My Tasks that shows open tasks with no assignee, with single and bulk assignment, and a home-screen badge that counts unassigned work. The second is the task part of the staff-leaving handover. On the AG-01 handover screen the main choice is "Hand all open work to ___". A task on a case follows the case. A task tagged to a lead or prospect follows that lead or prospect. Every other task is a personal task and follows the main choice. A skipped task becomes unassigned. The third is how a deactivated, deleted or suspended user is treated: never offered for new work, never notified, and shown by name with a tag on past work. The chapter sends no alert emails and no repeat reminders. The one exception, an orphaned standard deadline, is in Chapter 9 (AG-13-66). Build order: the Unassigned task list (AG-13-62), task handover (AG-13-63), deactivated and deleted users (AG-13-64).

Depends on: Chapter 2 (the task, AG-13-1; assign, AG-13-2; bulk actions, AG-13-6). Chapter 1 (AG-13-67 decides who sees an unassigned task). Chapter 9 (AG-13-66 orphaned standard deadlines; AG-13-68 "Overdue by person"; AG-13-61 notification wiring). Other epics: AG-01 (the handover screen at deactivation, AG1-D5, AG01-8; deactivate, suspend and delete a user), AG-11 (automations whose assignee is deactivated, AG-11-46; the home screen and its badge, AG-11-115), AG-02 (Unassigned leads, AG-2-13c), AG-07 (in-file checklist items move with the case; the visibility checks AG-7-88 and AG-7-90). Build-plan package: F3-tasks. Pending outside AG-13: the AG-01 handover screen and the AG-11 home screen.

### The Client E family here

Client H is a staff member at Maple Immigration. She holds four open tasks. Three are on cases, one of them Client B's case C-2026-00012. One is a personal task. On Mon 16 Nov 2026 Client F deactivates Client H. The AG-01 handover screen shows the main choice "Hand all open work to ___". Client F picks Client C and confirms. Client H's cases go to Client C, and the three case tasks follow their cases to Client C. The personal task follows the main choice and also goes to Client C. Client H's completed tasks stay hers and show "(Inactive) Client H". If Client F had chosen "Skip for now", the four tasks would have no assignee. They would show in the Unassigned task list, each tagged "From Client H", and in the home-screen badge until someone assigned them. After the deactivation Client H is not offered in any assignee picker or @mention list, and she gets no notification.

### Screens

- Unassigned list: a filter beside My Tasks; assign one task or bulk-assign. Tasks skipped in a handover show the tag "From <name>", with a one-click filter for the tag.
- Home-screen badge: counts unassigned work; it links to the lists (the home screen is AG-11-115).
- The AG-01 handover screen at deactivation: the main choice "Hand all open work to ___"; "Choose per type" and "Skip for now" are optional and collapsed (the screen is AG-01's; AG01-8).
- Names on past tasks, notes and the audit trail: "(Inactive) Name", "(Deleted) Name", and a "Suspended" tag beside a suspended person's name on their open tasks.

### Data flow

1. A task has no owner in one of four ways: a person saves it with no assignee; an automation would have given it to a deactivated or suspended person (AG-11-46); a manager skips it in the staff-leaving handover; or a template is applied and there is nobody to take the task, for example on a record with no officer (AG-13-4).
2. The task is saved with no assignee. No assignment notification fires.
3. The task shows in the Unassigned task list for users who may see it, and the home-screen badge counts it.
4. A user who may assign picks an assignee, for one task or in bulk. The task follows AG-13-2 from there. When an empty role on a record is filled, the unassigned template tasks that named that role are assigned to its new holder. A person who takes a case gets the tasks that named the case officer and the tasks that named no role (AG-13-4).
5. When a person is deactivated, the AG-01 handover screen moves their open work. A task on a case follows the case. A task tagged to a lead or prospect follows that lead or prospect. Every other task is a personal task and follows the main choice, "Hand all open work to ___". "Skip for now" makes the tasks unassigned (step 2) and tags each one "From <name>" (AG01-21).
6. From deactivation on, the person is not offered as an assignee or an @mention and gets no notification. Their name on past work shows "(Inactive) Name", or "(Deleted) Name" once the firm deletes the user.

### What is built today

- Nothing in this chapter exists in `ERv2-sanitized` at `dev` `3973bc22d`: C6.4 rows AG-13-62, AG-13-63 and AG-13-64 are Not built (the C6.1 search; for AG-13-64 the search also covered `(Inactive)` and `staffNameLabel`).
- No task table or `agent/task:*` permission key exists (C6.3).
- No "(Inactive) Name" label exists on `dev` (C6.3).
- The frontend holds a mock Unassigned list on an in-memory store that resets on reload: `ERv2-frontend/src/features/tasker/tasker-store.ts:1-6` (C6.2).

### Cards in build order

#### AG-13-62 — Unassigned task list      Decision: AG1-D4, AG1-D7, AG1-D13, AG01-21, SA6-D6, SA6-D6(a), AG02-D1, AG02-D13(2), AG02-D13(5), AG02-D21, AG16-22, AG17-D56, AG01-30(1), X-2, AG13-D10, AG13-D12, AG13-D13, AG13-D14   Status: Not built

- **1. Outcome.** A user who may reassign work gets one list of open tasks that have no assignee, and can assign them one by one or in bulk.
- **2. Why.** A task may have no assignee. Tasks end up unassigned when an automation would have given the work to a deactivated or suspended person, or when a manager skips a task in the staff-leaving handover (v1.20 §3.1). Such a task must stay visible until someone takes it. "When staff leave, I want their reminders and tasks to survive on the records" (v1.20 §2, Owner).
- **3. Where.** Module AG-13, Tasks: the Unassigned list, a filter beside My Tasks. The home-screen badge is shown on the home screen (AG-11-115). NEW: the list service and route, and the badge count. Existing code: none (C6.4, AG-13-62). A mock screen only: `ERv2-frontend/src/features/tasker/tasker-store.ts:1-6`.
- **4. Engine.** Rules. Doer: Tasker. No AI step; identical with AI off.
- **5. Rules.** Example: on Mon 16 Nov 2026 Client F deactivates Client H and skips Client H's four open tasks in the handover. The four tasks now have no assignee. Client F opens the Unassigned list, sees the four tasks, selects them and assigns them to Client C.
  1. The system must provide an Unassigned filter and list of open tasks with no assignee.
  2. The list is visible to holders of `agent/task:view.all` and to holders of `agent/task:assign`. They can open it and work through it.
  > **BR-19** (copied from Part C1): <!-- br:BR-19 -->A task may exist with no assignee and is then listed as Unassigned (AG-13-62). A deactivated or suspended user is never chosen as a new assignee, by a person or by the Conductor. Past assignments stay as history, shown "(Inactive) Name", or "(Deleted) Name" once the user is deleted (AG1-D1, AG1-D4).<!-- /br -->
  3. The list offers single assignment and bulk assignment.
  4. Tasks arrive in the list from the staff-leaving handover (AG1-D7; AG-13-63), from automations whose assignee is deactivated or suspended (AG-11-46; AG1-D4; AG01-29(3)), and from a template applied when there is nobody to take the task (rule 17; AG-13-4). An automation tries to assign a task to Client H after she is deactivated → the task is created unassigned, not lost, and Client H is never notified.
  5. A home-screen badge counts all unassigned work for anyone who can reassign, until it is cleared (AG1-D7).
  6. The badge is one per unassigned lead or prospect, plus unassigned tasks not on a lead. A lead's "Call now" task is not counted again. The badge equals the rows in the lists it opens (AG02-D21; home AG-11-115).
  7. There are no alert emails and no repeat reminders.
  8. No overdue reminder is sent for an unassigned task, because there is no assignee. The task stays visible in the list.
  9. Exception, orphaned standard deadlines: if a standard deadline fires on a file whose owner has been deactivated, the task is created unassigned and the firm's users who can reassign cases are notified. If the owner is suspended, there is the alert only and no task. The rule is AG-13-66 (AG17-D56; AG01-30(1)).
  10. Visibility: the list shows an unassigned task attached to a client or case only to a user who can also see that client or case. The badge count follows the same rule (SA6-D6(a)).
  11. An unassigned task attached to nothing is visible to holders of `agent/task:view.all` and of `agent/task:assign`. One attached to a client or case still needs the viewer to be able to see that parent, as `agent/task:view.all` itself does (SA6-D6). A task on a person follows AG-7-90 (AG-13-67, AG02-D14(5)). There is no prospect host: a task about a prospect is on the person with context `PROSPECT`, and it follows AG-7-90 (X-2, AG02-D14(5), BUILD-40).
  > **BR-21** (copied from Part C1): <!-- br:BR-21 -->A cross-cutting record attached to a client or case is visible only to users who can see that client or case (AG-7-88). There is one exception: the assignee of a task sees that task and its title, with the parent shown as "restricted", and can complete it (AG-13-67). A record attached to a person (context lead, prospect or case) is visible as AG-7-90 decides (AG02-D14(5)). An unattached task is visible by `agent/task:view.own` (own) or `agent/task:view.all` (all). An unassigned task is visible by `agent/task:view.all` or `agent/task:assign`. This is enforced on the server on every path in AG-13-67, and never by hiding rows in the client.<!-- /br -->
  12. Leads are not in this list. A task with context `LEAD` and no assignee (for example the "Call now" task of a lead nobody owns yet) is left out of this list. It shows on the lead's row in Unassigned leads.
  13. Unassigned leads is AG-02's list, specified only in AG-2-13c: oldest first, with "Take it", "Skip me for now" and the weekly count ("This week: Client C 5 · Client AY 3", as in AG-02; shown to Owner and Admin). AG-13 adds no lead list. The home screen shows only a badge or section that links to it (AG-11-115).
  14. When the lead gets an owner, its "Call now" task gets the same owner (AG-2-13c).
  15. The list is paginated; no fetch is unbounded (C5.4).
  16. A task skipped in the staff-leaving handover goes to this list tagged "From <name>", with the name of the person who left. There is no second list. One click filters the list to the tasks with that tag (AG01-21). Client F skips Client H's four open tasks → each shows "From Client H" in the Unassigned list, and one click on the filter shows only those four.
  17. A template task that has nobody to take it is created unassigned and shows in this list (AG-13-4). When an empty role on the record is filled, the unassigned template tasks that named that role are assigned to its new holder and leave the list. Template tasks with no named role go to the record's owner: the case officer on a case, the file owner on a client, the lead owner on a lead or prospect (AG-13-4 rule 3; AG13-D10, AG13-D12, AG13-D13). Take it fills the case officer role, so the tasks that named the case officer, and the tasks that named no role, go to the person who takes the case. A task that named the case reviewer waits for a reviewer. Case C-2026-00012 opens on Thu 5 Nov 2026 with no case officer and no case reviewer → its template tasks show in the Unassigned list. Client C clicks Take it the same day → "Book biometrics" (case officer) and "Collect documents" (no role) are assigned to Client C and leave the list; "Review the forms" (case reviewer) stays in the list. Client F makes Client I the case reviewer on Fri 6 Nov 2026 → "Review the forms" is assigned to Client I and leaves the list. When a client's file owner, or the owner of a lead or prospect, is set later, the unassigned template tasks with no named role go to that person and leave the list (AG13-D14). On Mon 9 Nov 2026 Client F is set as file owner of Client B's client record CL-00001 → its unassigned "Collect documents" task (no role) is assigned to Client F and leaves the list.
- **6. States.** None of its own. A task in the list is in Open or In Progress with no assignee (AG-13-1, field 6). It leaves the list when it gets an assignee.
- **7. Data.** No new entity. The list reads `Task` (C3.2): assignee (`assigneeUserId?`: reference; empty means Unassigned), status (`status`), host type (`entityType`) and host id (`entityId`), context type (`contextType?`: `LEAD` / `PROSPECT` / `CASE`). The badge count is derived, not stored. AG-13 names no field for the "From <name>" tag (AG01-21); the backend lead names it. Tenant boundary: `firm_id`. Retention: none of its own.
- **8. Access.** `agent/task:view.all` (view all firm tasks, including unassigned tasks; seeded on all six starter roles) or `agent/task:assign` (assign or reassign a task to another user; it also opens the Unassigned list). Default roles for `agent/task:assign` (seeded by SA-06, the home of seeding): Owner, Admin and Case Manager. The parent visibility check of AG-13-67 applies on every read, and to the badge count.
- **9. Events.** None of its own. Assigning from the list follows AG-13-2: `task.assigned`, the `task-assigned` Notification and an audit entry. No alert email and no repeat reminder is sent for a task in the list.
- **10. Safety.** The list is quiet: it shows, it does not push. Visibility is enforced on the server, never by hiding rows in the client (BR-21).
  **Person decides:** who takes each unassigned task, and when.
  **Duplicate beats a miss (AG16-60):** a task whose automation assignee is deactivated or suspended is created unassigned, not lost, and stays visible in the list and in the badge until a person assigns it.
- **11. Tests.**
  - Given Client F skips Client H's four open tasks in the handover, when Client F opens the Unassigned list, then the four tasks are listed, each tagged "From Client H", and the home-screen badge counts them.
  - Given the Unassigned list holds Client H's four skipped tasks and two other unassigned tasks, when Client F clicks the "From Client H" filter, then only the four tasks tagged "From Client H" are shown.
  - Given Client F selects the four tasks and assigns them to Client C, then they leave the list, Client C is notified (AG-13-2), and the badge no longer counts them.
  - Given an unassigned task attached to C-2026-00012 and a user who holds `agent/task:assign` but cannot see that case, when the user opens the list, then the task is not shown and the badge does not count it for that user.
  - Given a lead nobody owns with a "Call now" task, when the list is opened, then the task is not in it; it shows on the lead's row in Unassigned leads, and the badge counts the lead once.
  - Failure state: given a user who holds neither `agent/task:view.all` nor `agent/task:assign`, when they open the Unassigned list, then the request is denied.
  - Given an overdue task with no assignee, then no reminder is sent to anyone and the task stays in the list.
  - Given case C-2026-00012 opens on Thu 5 Nov 2026 with no case officer and no case reviewer and a template is applied, when Client F opens the Unassigned list, then the template tasks are listed. Given Client C clicks Take it on the case the same day, then the tasks that named the case officer, and the tasks that named no role, are assigned to Client C and leave the list, and the task that named the case reviewer stays in the list.
  - Given that task is still in the list, when Client F makes Client I the case reviewer on Fri 6 Nov 2026, then it is assigned to Client I and leaves the list.
  - Given the unassigned "Collect documents" task (no named role) on Client B's client record CL-00001, which has no file owner, when Client F is set as file owner on Mon 9 Nov 2026, then the task is assigned to Client F and leaves the list. Given the same on a lead with no lead owner, when Client I is set as lead owner, then the task is assigned to Client I (AG13-D14).
  - AI OFF: same results (no AI step).
- **12. Edge cases.**
  - An automation tries to assign a task to a deactivated or suspended user → the task is created unassigned, not lost, and appears in the Unassigned list; the assignee is never notified (AG-11-46).
  - An overdue task with no assignee → no one is reminded (there is no assignee); it remains visible in the Unassigned list and under "Overdue by person" (AG-13-68).
  - A skipped task in the handover → it becomes unassigned and appears in the Unassigned list, tagged "From <name>" (AG-13-63, AG01-21).
  - A standard deadline fires on a file whose owner is deactivated → the task is created unassigned and the firm's reassign-capable users are notified (AG-13-66); if the case is later reassigned, the task can be assigned from the Unassigned list. Owner suspended → the same users are alerted, no task is created, the suspended person gets nothing and the case stays with them (AG01-30(1)).
  - A template is applied to a record with no officer → the tasks that named the case officer, and the tasks that named no role, are created unassigned and show in this list; when a person takes the case, those tasks are assigned to that person (AG-13-4).
  - A template task named a role that is empty on the record, for example the case reviewer → it stays in this list until that role is filled; then it is assigned to the new holder (AG-13-4).
  - A task about a prospect with no assignee → it is on the person with context `PROSPECT` and follows AG-7-90; there is no prospect host.
  - **Clicks:** AG-13 states none for this card.
- **13. Non-goals.** No alert emails and no repeat reminders for unassigned work. No lead list in AG-13 (AG-2-13c). No second list for handover leftovers (AG01-21). No overdue reminder for an unassigned task. No home-screen specification here (AG-11-115). The orphaned-deadline notice is not built here (AG-13-66).
- **14. Mode.** HARDEN (tenancy, visibility).
<!-- src: 315, 323, 506, 69, 70, 72, 85, 99, 101, 151, 154, 155, 627, 629, 673, 765, 767, 769, 771, 799, 800, 841, 902 -->

#### AG-13-63 — Task handover when a person is deactivated      Decision: AG01-8, AG1-D5, AG1-D6, AG1-D7, AG1-D13, AG01-21, AG17-D10, AG13-D11, AG13-D12, AG07-D44   Status: Not built

- **1. Outcome.** When a manager deactivates a staff member, that person's open tasks get a new owner in the same handover as their cases and leads, or are skipped and stay visible as unassigned.
- **2. Why.** "When staff leave, I want their reminders and tasks to survive on the records" (v1.20 §2, Owner). Open work of a person who has left must get a new owner or stay visible as unassigned (AG1-D5, AG1-D7). The handover is one click, so a task goes where its case, lead or prospect goes (AG01-8, AG13-D12).
- **3. Where.** The AG-01 handover screen at deactivation (AG1-D5, AG01-8) is the screen, and its home is AG-01. AG-13 states what happens to tasks and moves them. NEW. Existing code: none (C6.4, AG-13-63).
- **4. Engine.** Rules. Doer: Tasker. No AI step; identical with AI off.
- **5. Rules.** Example: on Mon 16 Nov 2026 Client F deactivates Client H. Client H has four open tasks: three on cases and one personal task. On the handover screen Client F chooses "Hand all open work to Client C" and confirms. Client H's cases go to Client C, and the three case tasks follow their cases to Client C. The personal task follows the main choice and also goes to Client C. Client H's completed tasks keep Client H as owner.
  1. The main choice on the AG-01 handover screen is "Hand all open work to ___" (AG01-8). The screen, its suggestion and its preview line are specified in AG-01; AG-13 adds no screen.
  1a. A task on a case follows the case. A task tagged to a lead or prospect follows that lead or prospect (AG01-8, AG13-D12). The task goes where that case, lead or prospect goes in the handover. Client H's task on C-2026-00012 → the case goes to Client C, so the task goes to Client C. *(changed v2.6 — AG07-D44)* On an everyday change of a case's officer, outside a handover, the outgoing officer's open tasks on that case move with it too, through the ticked line of AG-7-35 rule 8a; the person may untick it. A task with `contextType` = `LEAD` whose lead goes to Client I → the task goes to Client I.
  1b. Every other task is a personal task and follows the main choice (AG13-D12). Client H's personal task is on no record, and the main choice is "Hand all open work to Client C" → the task goes to Client C. A task on a client record that is on no case and carries no lead or prospect tag → it is a personal task too.
  1c. "Choose per type" and "Skip for now" are optional and collapsed on the screen (AG01-8).
  2. Only owned, dated LMIA work lives in tasks (AG17-D10). In-file checklist items move with the case when the case is reassigned (AG-07).
  3. Only open tasks move. Completed and cancelled tasks keep the departed owner.
  4. The people offered as the new owner of tasks are the same people who can be assigned a task on any other day: every active staff member of the same firm (AG-13-2). A deactivated or suspended person is not offered (BR-19). No task permission is checked (AG13-D11). Client F hands Client H's tasks over → Client C, Client I and a colleague on the Billing / Finance role are all offered; a suspended colleague is not.
  > **BR-19** (copied from Part C1): <!-- br:BR-19 -->A task may exist with no assignee and is then listed as Unassigned (AG-13-62). A deactivated or suspended user is never chosen as a new assignee, by a person or by the Conductor. Past assignments stay as history, shown "(Inactive) Name", or "(Deleted) Name" once the user is deleted (AG1-D1, AG1-D4).<!-- /br -->
  5. Tasks skipped with "Skip for now" become unassigned and appear in the Unassigned task list and the home-screen badge (AG-13-62, AG1-D7). Each skipped task is tagged "From <name>", and the list has a filter for the tag (AG01-21). Client F chooses "Skip for now" for Client H's four tasks → the four tasks show "From Client H" in the Unassigned list.
  6. Managers can also find any person's open tasks with the assignee filter and use bulk reassign (AG-13-6, US-7).
  7. Nothing is deferred: the handover prompt, the eligible-owner filter, the Unassigned list and the badge all ship together; bulk reassign stays for other cases (AG1-D13).
- **6. States.** None of its own. A moved task keeps its `status`; only its assignee changes.
- **7. Data.** No new entity. It writes assignee (`assigneeUserId?`: reference; empty means Unassigned) and assigned by (`assignedByUserId`: reference) on `Task` (C3.2). A skipped task also gets the "From <name>" tag; AG-13 names no field for it (AG-13-62). Tenant boundary: `firm_id`. Retention: none of its own.
- **8. Access.** The handover screen belongs to AG-01's deactivation action; AG-13 names no key for it. No task key is checked for the offered owners: every active staff member of the firm is offered (AG13-D11).
- **9. Events.** Each reassigned task follows AG-13-2: `task.assigned`, the `task-assigned` Notification to the new owner, and an audit entry. A skipped task fires no assignment notification.
- **10. Safety.** Completed and cancelled tasks are history and are not moved. A skipped task is not lost; it is listed as Unassigned.
  **Person decides:** the person named in "Hand all open work to ___", or "Choose per type", or "Skip for now".
  **Duplicate beats a miss (AG16-60):** skipped tasks stay visible in the Unassigned list and the badge until someone assigns them.
- **11. Tests.**
  - Given Client F hands over Client H's tasks, when she chooses the new owner, then every active staff member of Maple Immigration is offered, whatever their role, and a deactivated or suspended person is not offered (AG13-D11).
  - Given Client H has four open tasks (three on cases, one personal task) and two completed tasks, when Client F deactivates Client H and confirms "Hand all open work to Client C", then the three case tasks follow their cases to Client C, the personal task goes to Client C, and the two completed tasks keep Client H, shown "(Inactive) Client H".
  - Given Client H has an open task tagged to a lead (`contextType` = `LEAD`), when the handover gives that lead to Client I, then the task goes to Client I.
  - Given Client H has an open task on Client B's client record that is on no case and carries no lead or prospect tag, when Client F confirms "Hand all open work to Client C", then the task is treated as a personal task and goes to Client C.
  - Given the same screen, when Client F chooses "Skip for now", then the four tasks have no assignee and appear in the Unassigned list tagged "From Client H" (AG-13-62).
  - Failure state: given a deactivated or suspended user, when the screen offers new owners, then that user is not offered.
  - US-7 (the bulk path, AG-13-6): **Given** an officer with 12 overdue tasks is on leave, **When** I multi-select and bulk-reassign to another officer, **Then** all 12 are re-pointed (tenant-validated), each new assignee is notified, the action is audited, and nothing is hard-deleted.
  - AI OFF: same results (no AI step).
- **12. Edge cases.**
  - A task whose assignee is deactivated → it stays with them, shown "(Inactive) Name", until it is reassigned through the handover or bulk reassign (AG-13-6). A skipped task becomes unassigned and appears in the Unassigned list, tagged "From <name>" (AG-13-62, AG01-21).
  - A task tagged to a lead or prospect → it follows that lead or prospect.
  - A task that is not on a case and is not tagged to a lead or prospect, for example a task on a client with no case or a task on no record (a personal task) → it follows the main choice.
  - **Clicks:** AG-13 states none for this card.
- **13. Non-goals.** No handover screen in AG-13; the screen is AG-01's (AG01-8). No move of completed or cancelled tasks. No move of in-file checklist items here; they move with the case (AG-07). No handover for a suspended person: their open tasks stay with them and nothing moves automatically (AG-13-64). No permission filter on who is offered as a task's new owner, at handover or in everyday assignment (AG13-D11).
- **14. Mode.** HARDEN (tenancy, bulk change of ownership).
<!-- src: 315, 507, 152, 153, 154, 155, 157, 627, 673, 715-716, 765 -->

#### AG-13-64 — Deactivated, deleted and suspended users      Decision: AG1-D1, AG1-D4, AG01-29(3)   Status: Not built

- **1. Outcome.** A person who has left the firm, or who is suspended, gets no new work and no notifications, and past work still shows who did it.
- **2. Why.** No new work may go to a deactivated person (AG1-D4), and suspended staff get no new work (AG01-29(3)). History must stay: a firm may delete a staff member only once deactivated, and the name stays on past work (AG1-D1).
- **3. Where.** Module AG-13: every assignee picker and @mention picker, every task, reminder and mention notification, and every place a staff name shows on past tasks, notes and the audit trail. NEW. Existing code: none (C6.4, AG-13-64; the C6.1 search also looked for `(Inactive)` and `staffNameLabel`). No "(Inactive) Name" label exists on `dev` (C6.3).
- **4. Engine.** Rules. Doer: Tasker for tasks; the notices go through AG-11's Notification Doer (AG-13-61). No AI step; identical with AI off.
- **5. Rules.** Example: Client H is deactivated on Mon 16 Nov 2026. On Tue 17 Nov 2026 Client C types `@` in a note on C-2026-00012. The list offers Client F and Client I, not Client H. A task Client H completed on Mon 9 Nov 2026 shows "(Inactive) Client H".
  1. A deactivated user must never be offered as an assignee or an @mention.
  > **BR-15** (copied from Part C1): <!-- br:BR-15 -->An `@mention` resolves only to users of the same firm. A cross-tenant mention is impossible. The picker offers only active staff who can see the record; suspended people are not offered; a mention never grants access to a record (AG13-D12). Deactivated users are never offered, mentioned or notified (AG-13-64).<!-- /br -->
  2. A deactivated user must receive no task, reminder or mention notification.
  3. A deactivated user must appear on past tasks, notes and the audit trail as "(Inactive) Name".
  4. Once the firm has deleted the deactivated user, the name shows as "(Deleted) Name" (AG1-D1, AG1-D4). Past task assignments show "(Deleted) Name" and the tasks themselves are unchanged.
  > **BR-19** (copied from Part C1): <!-- br:BR-19 -->A task may exist with no assignee and is then listed as Unassigned (AG-13-62). A deactivated or suspended user is never chosen as a new assignee, by a person or by the Conductor. Past assignments stay as history, shown "(Inactive) Name", or "(Deleted) Name" once the user is deleted (AG1-D1, AG1-D4).<!-- /br -->
  5. A suspended person is treated the same way for new work only (AG01-29(3)): never offered as a new assignee, and no new task, reminder or mention notification. A suspended person is not offered in the @mention picker (AG-13-22, AG13-D12).
  6. A suspended person's open tasks stay with them and show a "Suspended" tag beside their name. Nothing moves automatically.
  7. A task whose assignee is deactivated stays with them, shown "(Inactive) Name", until it is reassigned through the handover (AG-13-63) or bulk reassign (AG-13-6).
  8. An automation that would assign a task to a deactivated or suspended user creates the task unassigned (AG-13-62; AG-11-46).
- **6. States.** None in AG-13. The user's state (active, suspended, deactivated, deleted) is AG-01's.
- **7. Data.** No new entity in AG-13. The rule reads the user's state from AG-01. It applies to assignee (`assigneeUserId?`: reference; never a deactivated user for a new assignment) on `Task` (C3.2) and `Subtask` (C3.3), to assigned users (`assignedUserIds?`: list of references) on `Reminder` (C3.5), and to mentions (`mentions[]`: list of same-firm user ids) on `Note` (C3.6). The labels "(Inactive) Name", "(Deleted) Name" and the "Suspended" tag are shown at read time; AG-13 names no stored field for them. Tenant boundary: `firm_id`. Retention: none of its own.
- **8. Access.** None of its own. The rule applies inside every picker and every notification, under the keys of the action in use.
- **9. Events.** None of its own. No task, reminder or mention notification is raised for a deactivated user, and no new one for a suspended user.
- **10. Safety.** History is kept: past assignments, notes and audit entries keep the person's name with the tag. A cross-tenant mention is impossible (BR-15).
  **Person decides:** who takes over the person's open tasks (AG-13-63, AG-13-6). For a suspended person nothing moves until a person moves it.
  **Duplicate beats a miss (AG16-60):** work that an automation would have given to a deactivated or suspended person is created unassigned and stays visible (AG-13-62).
- **11. Tests.**
  - Given Client H is deactivated, when Client C opens an assignee picker or types `@` in a note, then Client H is not offered.
  - Given Client H is deactivated, then she receives no task, reminder or mention notification.
  - Given a task Client H completed before she left, when Client C opens it, then the name shows "(Inactive) Client H". Given Maple later deletes Client H, then it shows "(Deleted) Client H" and the task is unchanged.
  - US-14 (second line): **Given** Client C is suspended, **When** I assign or reassign a task by hand, **Then** Client C is not offered in the assignee picker (AG-13-2).
  - Given Client C is suspended and has three open tasks, then the three tasks stay with Client C, show a "Suspended" tag beside his name, and nothing moves.
  - Failure state: given an automation that names Client H as assignee after she is deactivated, then the task is created unassigned and Client H is not notified.
  - AI OFF: same results (no AI step).
- **12. Edge cases.**
  - @mention a deactivated or cross-tenant user → cross-tenant is impossible; a deactivated user is never offered as an @mention or as an assignee, and is not notified (BR-15).
  - A task whose assignee is deactivated → it stays with them, shown "(Inactive) Name", until reassigned: through the handover (AG-13-63) or bulk reassign (AG-13-6). A skipped task becomes unassigned and appears in the Unassigned list (AG-13-62).
  - A task whose past assignee has been deleted → the firm deleted the deactivated user; past task assignments show "(Deleted) Name" and the tasks themselves are unchanged (AG1-D1; BR-19).
  - An automation tries to assign a task to a deactivated or suspended user → the task is created unassigned, not lost, and appears in the Unassigned list; the assignee is never notified (AG-11-46).
  - **Clicks:** AG-13 states none for this card.
- **13. Non-goals.** No automatic move of a suspended person's open tasks. No change to past tasks when a user is deleted. No user state defined here; deactivate, suspend and delete are AG-01's.
- **14. Mode.** HARDEN (tenancy, PII: staff names on history).
<!-- src: 315, 508, 70, 150, 151, 623, 627, 673, 674, 676, 677, 741-742, 764, 765, 766, 767 -->

---

## Chapter 4 — Notes

### What you build

This chapter builds notes: the record of what was said and thought on a file, with a hard wall between internal notes and client-visible notes. A note is a timestamped, authored, rich-text entry attached to any record, with optional attachments. It shows on the record's Notes tab and on its timeline, with its author. The composer has rich text (bold, lists, links), @mention of firm users, pin, and the most important field of this chapter: the visibility flag, `internal-only` or `client-visible`. The default is `internal-only`. The wall is enforced on the server on every read path. One notes service serves every host record, and there is no per-host note controller; this is a design rule, not build work (AG-13-25). Build order: create a note (AG-13-20), the visibility flag (AG-13-21), firm-scoped edit and delete (AG-13-24), @mention (AG-13-22), pin (AG-13-23).

Depends on: Chapter 1 (the attach model and build-plan package F2, whose contract the contract owner freezes first; the visibility rule AG-13-67; Undo and Recently deleted, AG-13-70). The cards of this chapter are in package F3-core, except AG-13-21, which is in F2 (the note client-visible flag and the share key). Other chapters: Chapter 6 (the timeline shows a note as an event, AG-13-30; the portal timeline shows the client-visible subset only, AG-13-33), Chapter 9 (notification wiring AG-13-61; `note.*` events for the Conductor, AG-13-60), Chapter 3 (deactivated users, AG-13-64), Chapter 7 (audit entries). Other epics: AG-07 (AG-7-88 and AG-7-90 decide who sees the parent), AG-11 (the Notification Doer and the `Notification` and `NotificationPreference` records; BUILD-27), AG-16 (Recently deleted; My account → Notifications), the client portal (it reads the client-visible subset). Pending outside AG-13: the F2 contract freeze; AG-11's Notification Doer; the client portal's note read; the immigration subject-matter expert confirms which note items are appropriate to expose as client-visible by convention.

### The Client E family here

On Mon 9 Nov 2026 Client C, the case officer, writes a candid note on C-2026-00012: "Client B's work history has a gap in 2024." He leaves it `internal-only`, the default. Client B never sees it in the portal. On Tue 10 Nov Client C writes a status note, "We received your passport copies", and marks it `client-visible`. The composer shows "This will be visible to the client". The change is audited, and Client B sees exactly that note in the portal. On Wed 11 Nov Client C types `@`, picks Client F, the lead representative, and writes "please review the employment letter note before I file". Client F gets a `note-mention` notification that links to the note. Client C pins Client B's key instruction, "Call Client A, not Client B, during work hours", so it stays at the top of the case. On Thu 12 Nov Client C corrects a typing mistake in his own note; the edit is audited with before and after.

### Screens

- Notes tab on every host record: rich composer, the visibility toggle with a clear client-visible warning badge ("This will be visible to the client"), @mention autocomplete, attach file, pin.
- Pinned-notes strip at the top of the record.
- Client portal: shows the client-visible subset only.
- After a delete: "Undo" for 10 seconds, then Recently deleted (Chapter 1, AG-13-70).

### Data flow

1. Create. The server validates the input by schema. It sanitises the rich-text HTML. It resolves the @mentions to same-firm user ids.
2. The server writes the Note with `(entityType, entityId)`, `firm_id`, `visibility` and the author.
3. The server fires the `note-mention` notifications.
4. The server writes the audit entry. The note shows on the timeline.
5. Edit or delete. The server resolves the note inside the caller's firm (firm-scoped resolve). It checks that the caller is the note's author, or is the Owner or an Admin. It updates the note and writes the audit entry with before and after.
6. Portal read. The server filters to `visibility = client-visible` for that record. Internal notes are filtered in the query, not in the screen component.

### What is built today

- The `Note` table exists with `id`, `firmId` (`firm_id`), `entity_type`, `entity_id`, `body` (plain string), `createdAt` and `importNaturalKey` (`apps/api/prisma/models/firm-records.prisma:77-92`). RLS is enabled and forced on `firm_id` (`apps/api/infra/02-rls-policies.sql:128-133`) (C6.2).
- One insert function exists (`apps/api/src/notes/note.service.ts:44-61`). Only the import engine uses it (`apps/api/src/import/targets/note.target.ts:3`). `NoteService.create` cannot complete (`note.service.ts:191-196`). There is no notes route (C6.2).
- `note.created` is written to the outbox with the insert (`note.service.ts:122-127`; `packages/contracts/src/events/platform.events.ts:311-315`). `note.updated` and `note.deleted` are defined with no emitter (`platform.events.ts:338`, `:365`) (C6.2).
- The permission catalogue holds `agent/note:view.all` and `agent/note:write` (`packages/contracts/src/schemas/permission-catalog-rows.ts:364-386`), not the AG-13 keys (C6.2).
- On `Note` there is no visibility flag, no rich text, no mention, no pin, no author column, no edit or delete code, no soft delete and no Recently deleted (C6.3).

### Cards in build order

#### AG-13-20 — Create a note on any record, in rich text      Decision: AG02-D14(5), BUILD-40, AG13-D12, AG09-D9(4)   Status: Partly built

- **1. Outcome.** A staff member can write a rich-text note on any record they can see, and the note shows on that record's Notes tab and timeline with its author.
- **2. Why.** The firm's record of what was said and thought must live on the file, with its author and time, so any colleague can pick up the file. A plain string cannot hold lists or links.
- **3. Where.** AG-13 notes service; Notes tab on every host record; API. Existing code: the `Note` table with the attach pair and `firm_id` (`apps/api/prisma/models/firm-records.prisma:77-92`); forced RLS (`apps/api/infra/02-rls-policies.sql:128-133`); one insert function (`apps/api/src/notes/note.service.ts:44-61`), used by import only (`apps/api/src/import/targets/note.target.ts:3`); `NoteService.create` checks the entity type against the registry (`note.service.ts:152`) and cannot complete, because its firm resolver always throws (`note.service.ts:191-196`). NEW: a notes route, rich text, the author, attachments, the audit entry and the timeline line. Code names that differ from AG-13: the columns are `entity_type` and `entity_id`, where AG-13 writes `entityType` and `entityId`; `body` is a plain string; there is no author column (C6.2, C6.3). The event written with the insert is `note.created` (`note.service.ts:122-127`; `packages/contracts/src/events/platform.events.ts:311-315`), the name AG-13 uses.
- **4. Engine.** Rules. Doer: none. No AI step; identical with AI off.
- **5. Rules.** Example: On Mon 9 Nov 2026 Client C writes a note on C-2026-00012 with a bold line and a link. It is saved with `entityType` = `case`, the case's id as `entityId`, Maple Immigration's `firm_id`, Client C as author and `visibility` = `internal-only`. It shows on the case's Notes tab and timeline under Client C's name.
  1. A note is a timestamped, authored, rich-text entry attached to any record by `(entityType, entityId)` and stamped with `firm_id`.
  2. The body is rich text: bold, lists and links. It is stored as HTML that the server sanitises. Client C pastes a body that holds a script → the server strips scripts and handlers; nothing executable is stored or rendered.
  3. A note may carry attachments (S3-backed media).
  4. A note shows on the record's Notes tab and on its timeline, attributed to the author.
  5. The host must resolve within the caller's `firm_id`. A note on a host that does not exist, or on a host of another firm → rejected.
  6. A note about a lead or a prospect attaches to the person (`entityType = party`) with the context tag (Chapter 1). There is no prospect host (AG02-D14(5), BUILD-40). The note carries the same context tag as a task: `contextType` (`LEAD`, `PROSPECT` or `CASE`) and `contextId` (AG13-D12). The note follows the visibility of the lead or prospect it is tagged to. Client C writes a note about Client B while Client B is a lead → the note is saved on Client B's person record with `contextType` = `LEAD`.
  7. Every create is validated by schema, never by an ad-hoc if/else chain. An invalid input → rejected early with a clear, localised message; nothing is saved.
  8. A new note is `internal-only` unless the author marks it `client-visible` (AG-13-21).
  9. A note is created only on a record the user can see (AG-13-67).
  10. Order of work on create: validate, sanitise, resolve @mentions, write the note, fire `note-mention` notifications, write the audit entry, show on the timeline.
  11. The notes list of a record is paginated and read through the index `(firm_id, entityType, entityId, occurredAt)`, newest first. Budgets: read p95 ≤ 300 ms; write p95 ≤ 600 ms.
  > **BR-1** (copied from Part C1): <!-- br:BR-1 -->Every cross-cutting record (Task, Subtask, Reminder, Note, Timer, Activity, Audit) is keyed by `(entityType, entityId)` and is also stamped with `firm_id`. Isolation never depends on the join to the host record. `entityType` is a controlled value that can be extended by configuration.<!-- /br -->
  > **BR-2** (copied from Part C1): <!-- br:BR-2 -->Every read, write, edit and delete is scoped to the caller's `firm_id`, enforced by row-level security (RLS). An edit or a delete by id alone is forbidden. A cross-tenant read is for the Super Admin only, through `system/*`.<!-- /br -->
  12. A document is a host record and has a Notes tab. The rule is AG-9-25 (AG09-D9(4)).
- **6. States.** Draft (in the composer) → Saved (`internal-only` or `client-visible`) (C2.3). The later states are in AG-13-24 and AG-13-70.
- **7. Data.** `Note` (C3.6): id (`id`: reference); firm (`firm_id`: reference; tenant key); host type (`entityType`: reference value) and host id (`entityId`: reference); context type (`contextType?`: `LEAD` / `PROSPECT` / `CASE`) and context id (`contextId?`: reference), set when the note is about a lead or prospect (AG13-D12); subject (`subject?`: text); body (`body`: rich text / HTML, sanitised on the server); visibility (`visibility`: `internal-only` (default) / `client-visible`); pinned (`isPinned`: yes/no); mentions (`mentions[]`: list of same-firm user ids); attachments (`mediaId?`: reference / `attachments[]`: list); author (`authorUserId`: reference); created at (`createdAt`: date-time); edited at (`editedAt?`: date-time); archived at (`archivedAt?`: date-time). The names and placement of the two context fields are the F2 attach contract owner's (C3.1). Tenant boundary: `firm_id`. Retention: a deleted note sits 30 days in Recently deleted, then is removed permanently (AG-13-70). Index: `(firm_id, entityType, entityId, occurredAt)`.
- **8. Access.** `agent/note:create`: only on a client, case or person the user can see (SA6-D6(a)). `agent/note:list` to read the list: only notes whose client, case or person the user can see. A note about a lead or prospect sits on the person and follows the visibility of the lead or prospect it is tagged to (AG02-D14(5), BUILD-40). Route-level and object-level (`firm_id`) checks apply. Default roles (seeded by SA-06, the home of seeding): `agent/note:list` on all six starter roles; `agent/note:create` on Owner, Admin, Case Manager and Case Officer.
- **9. Events.** Audit entry on create. The timeline shows the note as an event. Domain events: `note.*`, which the Conductor may subscribe to (AG-13-60). The note events are `note.created`, `note.updated` and `note.deleted`; a create emits `note.created`. Notifications: `note-mention` (AG-13-22).
- **10. Safety.** Nothing executable is stored or rendered. The note is internal unless a person marks it client-visible. Personal data is never written to system logs or traces.
  **Person decides:** the author decides what to write, where to attach it and who may see it. ExpatReady only stores and shows the note.
  **Duplicate beats a miss (AG16-60):** AG-13 states none for this card. Two notes with the same text are both kept.
- **11. Tests.**
  - Given Client C can see C-2026-00012, when he saves a note with a bold line and a link, then the note is stored with the case's `(entityType, entityId)`, Maple's `firm_id`, Client C as author and `internal-only`, and it shows on the Notes tab and the timeline.
  - Given Client B is a lead, when Client C saves a note about him, then the note is stored on Client B's person record (`entityType` = `party`) with `contextType` = `LEAD` and the lead's id as `contextId`.
  - Failure state: given a body that holds a script, when Client C saves, then the script and handlers are stripped and nothing executable is stored or rendered.
  - Failure state: given a host id of another firm, when a note is created on it, then the create is rejected and nothing is saved.
  - Failure state: given an input that fails the schema, then the create is rejected with a clear message and nothing is saved.
  - AI OFF: same results (no AI step).
- **12. Edge cases.** Attach to a host that does not exist or belongs to another firm → rejected; `(entityType, entityId)` must resolve within the caller's `firm_id`. A rich-text note with malicious HTML or script → the server strips scripts and handlers; nothing executable is stored or rendered. The person is engaged, becomes a client, or a case opens → the note stays on the person with its context tag; nothing is re-pointed. **Clicks:** none added or removed.
- **13. Non-goals.** No note table or column per host type. No prospect host and no lead host. No plain-string-only body. No AI-written note. Visibility, mentions, pin, edit and delete are in their own cards (AG-13-21, AG-13-22, AG-13-23, AG-13-24).
- **14. Mode.** HARDEN (schema, tenancy, PII).
<!-- src: 297, 352, 370, 372, 444, 474, 502, 609, 610, 661, 677, 755, 756, 775, 785, 806, 838, 841, 846 -->

#### AG-13-21 — Internal-only or client-visible: the visibility wall      Decision: AG13-D4, SA6-D10   Status: Not built

- **1. Outcome.** A staff member can keep a candid note internal by default, and can deliberately share a status note with the client; the client portal can only ever read the notes marked `client-visible`.
- **2. Why.** A firm in a regulated profession cannot work without this wall. A candid risk assessment must never reach the client portal. The wall is the difference between candid file-keeping and a portal leak.
- **3. Where.** AG-13 notes service; the visibility toggle in the note composer; the client portal's note read. NEW: `Note` has no visibility column and there is no portal note read (`apps/api/prisma/models/firm-records.prisma:77-92`; C6.4). Build-plan package F2 holds the flag and the share key.
- **4. Engine.** Rules. Doer: none. No AI step; identical with AI off.
- **5. Rules.** Example: Client C's note "Client B's work history has a gap in 2024" stays `internal-only`. Client B opens the portal and the note is not there. Client C marks "We received your passport copies" as `client-visible`. The composer shows "This will be visible to the client". Client B sees exactly that note.
  1. Every note carries `visibility`: `internal-only` or `client-visible`.
  2. `internal-only` is the default. An internal note is visible only to firm staff with note access on that record. Client C saves a note and touches nothing → `internal-only`.
  3. `client-visible` shows the note to the client in their portal as a status or update note.
  4. Marking a note `client-visible` is a deliberate action. It is audited. The composer shows a clear badge: "This will be visible to the client".
  5. The wall is enforced on the server, on every read path, by the portal's role. It is never enforced by hiding in the screen alone.
  6. The portal note read returns only `client-visible` notes for that record. Internal notes are filtered in the query, not in the component. A fetch of an internal note through any client path → returns nothing.
  7. Attachments inherit the visibility of their note. A client-visible note cannot show an internal-only file.
  8. Visibility can be changed, and the change is audited. A client-visible note made internal stops appearing in the portal from then on. The history of the exposure stays in the audit trail.
  9. When a client-visible note is deleted or made internal, the portal shows the client nothing (AG13-D4; AG-13-70).
  10. Marking a note `client-visible` is checked against its own key, `agent/note:share-with-client`. It does not ride on the edit key.
  11. There is no see-all key for notes. Notes follow their parent's visibility (AG-13-67).
  > **BR-4** (copied from Part C1): <!-- br:BR-4 -->`internal-only` is the default. `client-visible` is a deliberate, audited and badged action. Portal and client reads return only `client-visible` notes and timeline items, filtered on the server. An internal note can never be exposed by a client-facing path.<!-- /br -->
  12. **No client option on a lead or prospect** *(new, batch 5 (30 Nov) — AG02-D61)*. A lead or a prospect has no portal. When a note is written in a lead or prospect context, the composer does not show the "visible to the client" toggle, and the note is `internal-only`. The toggle shows again once the person is a client.
- **6. States.** Saved (`internal-only` or `client-visible`) (C2.3). The visibility may be changed while the note is Saved or Edited; each change is audited.
- **7. Data.** `Note` (C3.6): visibility (`visibility`: `internal-only` (default) / `client-visible`). The timeline read shape carries visibility (`visibility`) too; it drives the portal filter (C3.9). Tenant boundary: `firm_id`. Retention: as the note (AG-13-70); the audit trail keeps the history of exposure.
- **8. Access.** `agent/note:share-with-client` to mark a note `client-visible`; it is separate from creating an internal note. `agent/note:list` for staff reads. The client reads through the portal's role and gets `client-visible` notes only. Default roles (seeded by SA-06, the home of seeding): `agent/note:share-with-client` on Owner, Admin, Case Manager and Case Officer; `agent/note:list` on all six starter roles.
- **9. Events.** Audit entry when a note is marked `client-visible`, and on every change of visibility. Domain events: AG-13 names none for a visibility change.
- **10. Safety.** The safe default is internal. Sharing needs a deliberate act, shows a badge first and is audited. No client path can return an internal note or an internal attachment. Nothing is sent to the client when the visibility changes.
  **Person decides:** the staff member decides whether a note is shared with the client. ExpatReady never marks a note `client-visible` by itself.
  **Duplicate beats a miss (AG16-60):** AG-13 states none for this card. The rule here is the opposite risk: a leak. An internal note is never shown to the client.
- **11. Tests.**
  - US-5: **Given** I add a note with `visibility = internal-only`, **When** the client views their portal timeline or notes, **Then** that note is absent (filtered on the server), and any attempt to fetch it through a client path returns nothing.
  - US-5: **Given** I deliberately mark a status note `client-visible` (with the warning badge), **When** the client opens the portal, **Then** they see exactly that note, and the visibility change is audited.
  - Given a client-visible note that Client C makes internal, when Client B opens the portal, then the note is gone, nothing shows in its place, and the audit trail keeps the history of the exposure.
  - Failure state: given a user without `agent/note:share-with-client`, when they try to mark a note `client-visible`, then it is denied and the note stays `internal-only`.
  - Given Client C writes a note on Client B while Client B is a prospect, then the composer shows no "visible to the client" toggle and the note is saved `internal-only` *(new, batch 5 (30 Nov) — AG02-D61)*.
  - Failure state: given a client-visible note with an attachment, then the attachment follows the note's visibility and no internal-only file is shown to the client.
  - AI OFF: same results (no AI step).
- **12. Edge cases.** A client-visible note containing internal-only attachments → attachments inherit the note's visibility; a client-visible note cannot surface an internal-only file. A client-visible note made internal → it stops appearing in the portal from then on; the portal shows nothing. A fetch of an internal note through a client path → nothing is returned. **Clicks:** an internal note adds 0. Sharing a note with the client adds 1 (the toggle); the reason is that sharing must be deliberate.
- **13. Non-goals.** No sharing by default. No hiding in the screen as the only control. No see-all key for notes. No "removed" marker in the portal for a note that is deleted or made internal. No convention in AG-13 for which notes to share; the immigration subject-matter expert confirms that.
- **14. Mode.** HARDEN (auth, PII, client-facing read).
<!-- src: 86, 104, 356-359, 366, 370, 372, 475, 519, 612, 661, 677, 680, 774, 807, 820, 835, 908, 920, 935 -->

#### AG-13-24 — Edit and delete a note, firm-scoped and audited      Decision: AG16-21, SA6-D6(a), SA6-D10, AG13-D12, AG13-D13   Status: Not built

- **1. Outcome.** The author of a note can edit or delete it, the Owner and an Admin can edit or delete another person's note, and no user can change or delete a note of another firm.
- **2. Why.** An edit or a delete by id alone lets a user of one firm change another firm's note. Every resolve must be firm-scoped (BR-2). Notes are the firm's record, so every change must show who made it, when, and what changed.
- **3. Where.** AG-13 notes service; Notes tab; API. NEW: no edit or delete code exists for `Note` (C6.4). `note.updated` and `note.deleted` are defined with no emitter (`packages/contracts/src/events/platform.events.ts:338`, `:365`). The application role may `SELECT`, `INSERT`, `UPDATE` and `DELETE` rows of `Note` under forced RLS on `firm_id` (`apps/api/infra/02-rls-policies.sql:128-134`). Code names that differ from AG-13: the catalogue holds the single key `agent/note:write` (`packages/contracts/src/schemas/permission-catalog-rows.ts:377-386`), where AG-13 uses `agent/note:create`, `agent/note:edit` and `agent/note:delete`.
- **4. Engine.** Rules. Doer: none. No AI step; identical with AI off.
- **5. Rules.** Example: On Thu 12 Nov 2026 Client C corrects a typing mistake in his own note on C-2026-00012. The audit entry shows Client C, the time, and the text before and after. A user of another firm who sends the same note id gets a denial.
  1. Editing or deleting a note is firm-scoped. The server resolves the note inside the caller's `firm_id`. An edit or a delete by id alone is forbidden. A request with a note id of another firm → denied.
  2. A note's author may edit it with `agent/note:edit` and delete it with `agent/note:delete`. For another person's note, only the Owner and Admin may edit or delete (AG13-D12). Client I holds `agent/note:edit` and tries to edit Client C's note; she is not the author, the Owner or an Admin → denied. Client F, the Owner, edits Client C's note → the edit is saved.
  3. Every edit and every delete is audited: who, when, before and after.
  4. Order of work: firm-scoped resolve, the check of rule 2 (the author, or the Owner or an Admin), update, audit entry with before and after.
  5. A deleted note shows "Undo" for 10 seconds, then sits in Recently deleted for 30 days (AG-13-70). A person can restore a deleted note only if they could have deleted it: the author, holding `agent/note:delete`, the Owner or an Admin. Recently deleted lists the note only for those people (AG13-D13(8); AG-13-70 rule 3a). Client C wrote and deleted a note → Client C or Client F, the Owner, restores it; Client I cannot.
  6. Only notes whose client, case or person the user can see can be edited or deleted (SA6-D6(a); AG-13-67). A note about a lead or prospect follows the visibility of the lead or prospect it is tagged to (AG02-D14(5), BUILD-40).
  7. The wrong-firm edit or delete is closed by firm-scoping the resolve. It is not closed by a new permission.
  8. The timeline shows the note as an event.
  > **BR-2** (copied from Part C1): <!-- br:BR-2 -->Every read, write, edit and delete is scoped to the caller's `firm_id`, enforced by row-level security (RLS). An edit or a delete by id alone is forbidden. A cross-tenant read is for the Super Admin only, through `system/*`.<!-- /br -->
  > **BR-10** (copied from Part C1): <!-- br:BR-10 -->The audit table (`FirmAuditEvent`) is INSERT-only at the database: there is no UPDATE or DELETE grant, and RLS is forced. An entry is never edited. A correction to a record is a new action that writes its own entry. No API edits or deletes an audit entry, and the audit log is never deletable (AG16-21).<!-- /br -->
- **6. States.** Saved → Edited (audited) → Deleted (soft, audited; "Undo" for 10 seconds, then 30 days in Recently deleted, AG-13-70) (C2.3).
- **7. Data.** `Note` (C3.6): edited at (`editedAt?`: date-time); archived at (`archivedAt?`: date-time); author (`authorUserId`: reference), read by the author check. The audit entry holds the before and after (`changes`, C3.8). Tenant boundary: `firm_id`. Retention: a deleted note sits 30 days in Recently deleted, then is removed permanently (AG-13-70).
- **8. Access.** `agent/note:edit` and `agent/note:delete`. Both must be firm-scoped. Both apply only to notes whose client, case or person the user can see (SA6-D6(a)). The author edits their own note with `agent/note:edit` and deletes it with `agent/note:delete`. For another person's note, only the Owner and Admin may edit or delete (AG13-D12). Restore of a deleted note: only a person who could have deleted it, so the author with `agent/note:delete`, the Owner or an Admin (AG13-D13(8); AG-13-70). There is no new key. Default roles (seeded by SA-06, the home of seeding): both keys on Owner, Admin, Case Manager and Case Officer.
- **9. Events.** Audit entry on every edit and every delete, with who, when, before and after. Domain events: `note.updated` on an edit and `note.deleted` on a delete (`note.*`, AG-13-60).
- **10. Safety.** No edit or delete crosses firms. Every change is audited with before and after. A delete can be undone (AG-13-70). Nothing is sent to the client.
  **Person decides:** the author decides to edit or delete their own note. The Owner or an Admin decides for another person's note. ExpatReady only records the change.
  **Duplicate beats a miss (AG16-60):** AG-13 states none for this card. A deleted note stays in Recently deleted for 30 days (AG-13-70).
- **11. Tests.**
  - Given Client C is the author of a note on C-2026-00012, when he edits it, then the note is updated, `editedAt` is set, and an audit entry shows Client C, the time, before and after.
  - Given Client C deletes his note, then "Undo" shows for 10 seconds, the note moves to Recently deleted for 30 days, and the delete is audited.
  - Given Client F is the Owner, when she edits or deletes Client C's note, then the change is saved and an audit entry shows Client F, the time, before and after.
  - Failure state: given a user of another firm sends an edit or a delete with the id of Client C's note, then it is denied and the note is unchanged.
  - Failure state: given Client I holds `agent/note:edit` and `agent/note:delete` and is not the author, the Owner or an Admin, when she edits or deletes Client C's note, then it is denied.
  - Failure state: given Client C does not hold `agent/note:edit`, when he edits his own note, then it is denied.
  - Failure state: given Client C wrote and deleted a note on C-2026-00012, when Client I, who holds `agent/note:delete`, can see the case and is not the author, the Owner or an Admin, sends a restore, then it is denied. When Client C or Client F, the Owner, restores it, then it is back where it was (AG13-D13(8)).
  - AI OFF: same results (no AI step).
- **12. Edge cases.** Edit or delete a note by id from another firm → denied (firm-scoped resolve). A note on a record the user cannot see → not editable and not deletable (AG-13-67). Another person's note, and the user is not the Owner or an Admin → not editable and not deletable, even with the two keys. Another person's deleted note, and the user is not the Owner or an Admin → not restorable and not listed in that user's Recently deleted (AG-13-70). **Clicks:** none added or removed.
- **13. Non-goals.** No new permission to close the wrong-firm edit or delete; the firm-scoped resolve closes it. No new key for editing or deleting another person's note; only the Owner and Admin may do it (AG13-D12). No edit or delete by id alone. No hard delete at once (AG-13-70). No edit of an audit entry.
- **14. Mode.** HARDEN (tenancy, auth, destructive actions).
<!-- src: 40, 99, 102, 114, 367, 372, 478, 610, 618, 661, 677, 757, 806, 820, 834 -->

#### AG-13-22 — @mention a colleague in a note      Decision: AG07-D20(g), AG16-14, AG16-105(2), AG1-D4, AG13-D12   Status: Not built

- **1. Outcome.** A staff member can mention a colleague of the same firm who can see the record in a note, and the colleague gets a notification that links straight to the note.
- **2. Why.** Mentions turn notes into collaboration, not only a logbook. The firm's internal conversation lives on the record, not in side-channels. A case officer brings in the lead representative this way.
- **3. Where.** AG-13 notes service; the @mention autocomplete in the note composer; the notification is sent through the Notification Doer (AG-13-61), and AG-11 owns `Notification` and `NotificationPreference`. NEW: `Note` has no mention field, and no notification store or Notification Doer exists (C6.3; C6.4 "No code found").
- **4. Engine.** Rules. Doer: the Notification Doer (AG-11) sends the notice (AG-13-61). No AI step; identical with AI off.
- **5. Rules.** Example: On Wed 11 Nov 2026 Client C types `@` in a note on C-2026-00012. The list offers Client F and Client I. He picks Client F and writes "please review the employment letter note before I file". Client F gets a `note-mention` notification that links to the note in context.
  1. Typing `@` in a note opens the @mention picker. The picker offers only active staff who can see the record the note is on (AG13-D12). Client C types `@` in a note on C-2026-00012 → Client F and Client I, who can see the case, are offered; Client H, who cannot see the case, is not offered.
  2. Mentioning a colleague fires a `note-mention` Notification that links straight to the note in context. Mention notifications are notification group 5 "Mentions": in-app and email, both on by default. Each person may switch either off (My account → Notifications). There is no firm notification matrix (AG16-14, AG16-105(2); home AG-16). Client F switches off email for Mentions → she gets the in-app notice only.
  3. Mentions are tenant-scoped: a person can mention same-firm users only. The server resolves @mentions to same-firm user ids. A cross-tenant mention is impossible.
  4. Deactivated and suspended people are not offered. A deactivated user is never mentioned and is not notified (AG-13-64). After Client H is deactivated → Client H is not in the list.
  5. The @mention picker follows AG-13-67: a user is not offered a record they cannot see. A mention never grants access to a record (AG13-D12). Client H cannot see C-2026-00012 → Client H is not offered, and no mention lets her open the case.
  6. The `note-mention` notification is a staff notice. It is not a client email and is never copied.
  7. The `note-mention` notification is kept as one of the notifications beyond "handed work" (AG07-D20(g)).
  8. Passport and financial numbers are never put into the content of a notification.
  > **BR-15** (copied from Part C1): <!-- br:BR-15 -->An `@mention` resolves only to users of the same firm. A cross-tenant mention is impossible. The picker offers only active staff who can see the record; suspended people are not offered; a mention never grants access to a record (AG13-D12). Deactivated users are never offered, mentioned or notified (AG-13-64).<!-- /br -->
  > **BR-22** (copied from Part C1): <!-- br:BR-22 -->A reminder emailed to the client is one that a person created (recipient scope Client or Both, channel Email or Both). It is sent through AG-10's single send path (AG-10 BR-1) and its consent gate (AG-10-22). It is an email a person writes. On a case it is copied like any email a staff member writes on that case (CC-8, AG13-D7); the home of the copy rule is AG-10-89, and AG-13 adds no copy rule of its own. When the person writes the reminder on a case, the case's copy list is shown as Cc chips, pre-filled, and the person may remove any chip for this reminder. A reminder on a record with no case is not copied (AG-10-89). A reminder that the Conductor creates, or that the Minder creates for a standard deadline, goes to staff only, as a notification, and never emails or messages the client (AG13-D5). Reminders and notifications to staff (the assigned user's part of a reminder, `note-mention`, `reminder-fired`, the orphaned-deadline notice, "Remind me if no reply", reminders from the Conductor or the Minder) are not client emails and are never copied.<!-- /br -->
- **6. States.** None of its own. The mention is saved with the note (C2.3).
- **7. Data.** `Note` (C3.6): mentions (`mentions[]`: list of same-firm user ids). `Notification` and `NotificationPreference` are defined elsewhere and are wired for `note-mention` (C3.10). Tenant boundary: `firm_id`. Retention: as the note.
- **8. Access.** `agent/note:create` or `agent/note:edit`, the key of the note being written. AG-13 names no separate key for a mention. A person is offered in the picker only if they are active staff and can see the record the note is on (AG-13-67, AG13-D12). A mention grants no access.
- **9. Events.** Notification: `note-mention`. Audit entry: the note's own create or edit entry. Domain events: `note.*` (AG-13-60).
- **10. Safety.** A mention never crosses firms. A mention never grants access to a record. A deactivated or suspended person is not offered, and a deactivated user gets nothing. The notice goes to staff only and is never copied to a client's copy list.
  **Person decides:** the author decides whom to mention. The mentioned person decides what to do. ExpatReady only notifies.
  **Duplicate beats a miss (AG16-60):** AG-13 states none for this card.
- **11. Tests.**
  - US-6: **Given** I type `@` and select the file's lead representative in a note, **When** I save, **Then** the lead representative gets a `note-mention` Notification linking to the note, and I can only mention same-firm users.
  - Given Client F has in-app and email on for the group "Mentions" (the default), when Client C mentions her, then she gets the notice in-app and by email. Given she has switched email off for that group, then she gets the in-app notice only.
  - Failure state: given Client H is deactivated, when Client C types `@`, then Client H is not offered and gets no notification.
  - Failure state: given Client H is active and cannot see C-2026-00012, when Client C types `@` in a note on that case, then Client H is not offered, and she still cannot open the case.
  - Failure state: given a suspended colleague, when Client C types `@`, then that colleague is not offered.
  - Failure state: given a user id of another firm is sent as a mention, then it does not resolve and no notification is sent.
  - AI OFF: same results (no AI step).
- **12. Edge cases.** @mention a deactivated or cross-tenant user → cross-tenant is impossible; a deactivated user is never offered as an @mention or as an assignee, and is not notified (BR-15, AG-13-64). A suspended person → not offered in the picker. An active colleague who cannot see the record the note is on → not offered; a mention never grants access to the record. **Clicks:** none added or removed.
- **13. Non-goals.** No mention of a user of another firm. No mention of a person who cannot see the record the note is on. No access to a record through a mention (AG13-D12). No firm-wide notification matrix (AG16-14). No client email and no Cc from a mention (BR-22). No AI suggestion of whom to mention.
- **14. Mode.** HARDEN (tenancy, async notification).
<!-- src: 39, 65, 361, 368, 370, 372, 476, 503, 513, 623, 630, 677, 681, 764, 837, 838 -->

#### AG-13-23 — Pin and unpin a note      Decision: AG13-D12, AG13-D13   Status: Not built

- **1. Outcome.** A staff member can pin a note so that critical context stays at the top of the record.
- **2. Why.** A key client instruction or a critical date note must not sink under newer notes.
- **3. Where.** AG-13 notes service; Notes tab and the pinned-notes strip at the top of the record. NEW: `Note` has no pin column (`apps/api/prisma/models/firm-records.prisma:77-92`; C6.4).
- **4. Engine.** Rules. Doer: none. No AI step; identical with AI off.
- **5. Rules.** Example: Client C pins the note "Call Client A, not Client B, during work hours" on C-2026-00012. The note shows in the pinned-notes strip at the top of the case. Client C unpins it later, and it returns to its place in the list.
  1. A note can be pinned and unpinned. Client C pins a note → `isPinned` is yes.
  2. Pinned notes show first, at the top of the record. Among the pinned notes, the newest shows first (AG13-D13(6)). Client C pins a note of Mon 9 Nov 2026 and a note of Wed 11 Nov 2026 → both show above the other notes, and the note of Wed 11 Nov is first.
  3. The pin state is per note.
  4. Each pin and each unpin is audited.
  5. A pinned note is shown distinctly.
  6. Pin and unpin need `agent/note:edit`. There is no new key (AG13-D12). A user without `agent/note:edit` sends a pin → denied.
  7. A person may pin any note on a record they can see, not only their own (AG13-D12). The author rule of AG-13-24 is for editing and deleting a note; it does not limit pin and unpin. Client I holds `agent/note:edit` and can see C-2026-00012 → she pins Client C's note.
  8. There is no limit on the number of pinned notes on a record (AG13-D13(6)). C-2026-00012 has five pinned notes and Client C pins a sixth → it is pinned.
  9. **Pinned notes strip on the person screen** *(new, batch 5 (30 Nov) — AG02-D51)*. On the person screen (AG-2-94), the pinned notes show as a strip at the top of the Overview, on a lead, a prospect and a client alike. The strip is this rule's pinned-notes strip; the rules above apply to it unchanged.
- **6. States.** None of its own. Pinned is a flag on a Saved or Edited note (C2.3).
- **7. Data.** `Note` (C3.6): pinned (`isPinned`: yes/no). Tenant boundary: `firm_id`. Retention: as the note.
- **8. Access.** `agent/note:edit` to pin and to unpin, on any note on a record the person can see, not only their own (AG13-D12). There is no new key. Visibility follows AG-13-67. Default roles (seeded by SA-06, the home of seeding): `agent/note:edit` on Owner, Admin, Case Manager and Case Officer.
- **9. Events.** Audit entry on pin and on unpin. Domain events: AG-13 names none.
- **10. Safety.** A pin changes only the order and the look of a note. It does not change who can see the note.
  **Person decides:** a person decides which notes are pinned. ExpatReady never pins a note by itself.
  **Duplicate beats a miss (AG16-60):** AG-13 states none for this card.
- **11. Tests.**
  - Given a note on C-2026-00012, when Client C pins it, then it shows at the top of the case, shown distinctly, and the pin is audited.
  - Given a pinned note, when Client C unpins it, then it leaves the pinned-notes strip and the unpin is audited.
  - Given C-2026-00012 has five pinned notes, when Client C pins a sixth, then it is pinned, and the six pinned notes show first, newest first (AG13-D13(6)).
  - Given Client I holds `agent/note:edit` and can see C-2026-00012, when she pins a note that Client C wrote, then the note is pinned and the pin is audited.
  - Failure state: given a user who cannot see C-2026-00012, when they send a pin for one of its notes, then it is denied (AG-13-67).
  - Failure state: given a user who can see C-2026-00012 and does not hold `agent/note:edit`, when they send a pin or an unpin, then it is denied.
  - Given Client C pinned a note on Client B while Client B was a prospect, when staff open Client B's person screen, then the Overview shows the note in a strip at the top *(new, batch 5 (30 Nov) — AG02-D51)*.
  - AI OFF: same results (no AI step).
- **12. Edge cases.** A person pins or unpins another person's note → allowed with `agent/note:edit` on a record they can see. A person without `agent/note:edit` → cannot pin or unpin. Many pinned notes on one record → all stay pinned; there is no limit; they show first, newest first. **Clicks:** none added or removed.
- **13. Non-goals.** No automatic pin. No pin order setting: pinned notes show first, newest first. No limit on the number of pinned notes (AG13-D13(6)). No change of visibility by a pin. No separate key for pin and unpin (AG13-D12).
- **14. Mode.** HARDEN (schema: one new field).
<!-- src: 352, 363, 370, 477, 677 -->

#### AG-13-25 — One notes service for every host record      Decision: AG13-D12   Status: Pointer

AG-13-25 is a design rule, not build work (AG13-D12). There is one notes service for every host record, and there is no per-host note controller. The built `NoteService` is recorded in C6 (C6.2 and C6.4: `apps/api/src/notes/note.service.ts:44-61`), and the cards AG-13-20 to AG-13-24 build on that one service. A document is one of the host records; its Notes tab is AG-9-25 (AG09-D9(4)).
<!-- src: 354, 479 -->

---

## Chapter 5 — Reminders

### What you build

This chapter builds the reminder: a time-based nudge attached to any record. A reminder is delivered on a channel (`In-App | Email | Both`) to a recipient scope (the assigned user, the client, or both), at a scheduled moment, and it may repeat. A reminder whose recipient scope includes the client is sent once and does not repeat (AG13-D6). There is one reminder record type and it has two creators: a person, and the automation engine (the Conductor, AG-11). Both write the same `Reminder` rows and use the same queue. Only a reminder that a person creates may have the client as a recipient. A reminder that a Conductor rule creates, or that the Minder creates for a standard deadline, goes to staff only, as a notification. It never emails or messages the client (AG13-D5). Automatic messages to clients come only from the firm's Automatic messages rows (home AG-12; AG16-76). AG-13 adds no automatic client message. Standard deadlines are registered directly with the Minder by any module, always on, with no firm set-up (AG-11-47, AG17-D70). The Conductor drives only firm-designed reminders. The chapter also builds recurrence, snooze, cancel, the skip of a reminder that no longer applies, the rule that one recipient never gets the same reminder twice in a day, and "Remind me if no reply" on a sent email. Build order: the reminder a person creates first (AG-13-10), then recurrence, snooze, cancel, the two fire-time checks, the Conductor path, and last "Remind me if no reply". Build-plan packages: F3-core for all cards, except AG-13-11 (F10) and AG-13-72 (J9).

Depends on: Chapter 1 (attach to any record; who can see a reminder, AG-13-67). Chapter 2 (My Tasks, AG-13-5, which shows the reminders lane; working-day due dates, AG-13-69). Chapter 3 (deactivated and suspended staff, AG-13-64). Chapter 9 (the Conductor interface, AG-13-60; notification wiring, AG-13-61; orphaned standard deadlines, AG-13-66). Other epics: AG-10 (the single send path AG-10 BR-1, the consent gate AG-10-22, AG-10-89, the composer option, AG-10-73), AG-11 (the Conductor, the Minder AG-11-47, the office time zone AG-11-119, the home screen AG-11-115, the expiry watch AG-11 §3.4a), AG-07 (AG-7-34), AG-1 firm configuration (office time zone, business hours, closed days), AG-16 (each person's notification settings), AG-12 (the Automatic messages page, the only home of automatic client messages), SA-05 (the "Reminder from your consultant" frame: SA-05 A.10 #1, free-text slot SA-5-68), the Country Pack (deadline meaning), AG-18 (the home of the import rules: an imported date in the past creates no reminder by default, AG-13-11). Pending outside AG-13: the Notification Doer of AG-11 (C6.3 finds none in code); the Minder (AG-11-47; C6.2 finds the name reserved and no class); AG-10's send path and composer option and the home-screen section of AG-11-115 are owned outside AG-13.

### The Client E family here

On Mon 9 Nov 2026 Client C opens case C-2026-00012 and clicks "Remind me…". He picks Thu 12 Nov 2026 at 09:00, channel Both, recipient scope "assigned user". Maple Immigration's time zone is America/Toronto. On Thu 12 Nov at 09:00 Toronto time Client C gets an in-app and an email nudge that links to the case, and the reminder is marked Sent. Client B asks for more time, so Client C snoozes the reminder to "tomorrow": a new occurrence is set for Fri 13 Nov and the current one is marked Snoozed. Client C creates a second reminder on the case and writes it for Client B. It has recipient scope Both and channel Email. When it fires, Client B gets one email in the "Reminder from your consultant" frame, and it is an email a person writes. Client A is on the case's copy list, so when Client C writes the reminder she shows as a Cc chip, pre-filled. Client C leaves the chip, and Client A is in Cc on Client B's email. Client C gets his own staff nudge, which is not copied. Maple's rule "remind 14 days before every document deadline" also creates a reminder on the case. That one goes to Client C as a notification, and nothing goes to Client B. On Mon 16 Nov Client C emails Client B and ticks "Remind me if no reply" with 3 days. Client B does not answer, so from Thu 19 Nov Client C's home screen shows "No reply from Client B · 3 days".

### Screens

- Reminder inline on any record: "Remind me…" → date and time in the firm time zone, channel, recipient scope, optional recurrence. No recurrence choice is shown when the recipient scope includes the client (AG13-D6). When a person writes a reminder for the client on a case, the case's copy list is shown as Cc chips, pre-filled. The person may remove any chip for this reminder (AG13-D7).
- Snooze control on a fired reminder, in My Tasks and in the Notification.
- My Tasks reminders lane: upcoming and overdue nudges beside the tasks.
- Reminder policy (Owner and Conductor side): "remind N days before X deadline", and recurring policy nudges.
- "Remind me if no reply" in the email composer (placed by AG-10), and the line in the home-screen section "Waiting on us / No reply" (AG-11-115).

### Data flow

1. A person creates a reminder, or a Conductor rule creates one. Both use the same reminder service. Only a person's reminder may have the client as a recipient. A reminder from the Conductor or the Minder goes to staff only (AG13-D5).
2. The input is validated by schema.
3. The server writes a `Reminder` with status `Pending`, `scheduledAt` in UTC computed from the firm time zone intent, `(entityType, entityId)` and `firm_id`.
4. The reminder is put on the Bull queue with a delay.
5. At fire time the worker re-checks that the reminder still applies (skip if stale, AG-13-14) and runs the per-recipient daily dedup (AG-13-15).
6. The worker delivers: a Notification, and an email through the Mailer where the channel includes Email. Only a reminder that a person created can send a client email. That email goes through AG-10's single send path, in the "Reminder from your consultant" frame. On a case it is copied like any email a staff member writes on that case; with no case it is not copied (BR-22, AG-10-89).
7. The worker marks the reminder `Sent`. If the email cannot be delivered after AG-10's retries, the reminder becomes `Failed`. The person who set it is told, and it shows as Failed in the My Tasks reminders lane (AG-13-10).
8. If the reminder repeats, the worker computes the next occurrence in the firm time zone and queues it.
9. The fire adds a line to the timeline and writes an audit entry.
10. Snooze marks the current occurrence snoozed and schedules the next one at the new time.
11. Cancel ends the whole series. The pending occurrence leaves the queue and is marked `Cancelled`, and no further occurrence is created (AG-13-16).

### What is built today

- No reminder table, queue, recurrence code, snooze, skip-if-stale check or delivery dedup exists in `ERv2-sanitized` at `3973bc22d`. No reminder permission key exists (C6.3; C6.4 rows AG-13-10 to AG-13-16 and AG-13-72: Not built).
- The capability registry reserves the name `minder` (`MinderService`, `feature.minder`) at `packages/contracts/src/schemas/capability.ts:290-303`. No class of that name exists under `apps/` (C6.2).
- `OnboardingReminder` (`apps/api/prisma/models/firm-setup.prisma:184`) belongs to firm onboarding (AG-01). It is not this reminder (C6.2).
- The entity-type registry has no row for a reminder (`packages/contracts/src/schemas/entity-type.ts:124-252`, C6.2).
- No notification store or Notification Doer exists (C6.3). A domain-event outbox exists (`apps/api/prisma/models/events-rails.prisma:15`), and `ConductorBus` has no production consumer (`apps/api/src/events/conductor-bus.ts:23-24`) (C6.2).
- The frontend has a mock reminders screen on an in-memory store that resets on reload (`ERv2-frontend/src/features/tasker/tasker-store.ts:1-6`, C6.2).

### Cards in build order

#### AG-13-10 — Reminders a person creates      Decision: AG-10-89, CC-8, AG13-D5, AG13-D6, AG13-D7, AG13-D8, AG13-D12, AG13-D13, AG13-D14, AG10-D8, AG16-14, O11   Status: Not built

- **1. Outcome.** A person can set a reminder on any record, and it fires at the chosen local time on the chosen channel to the chosen recipients. Only a reminder that a person creates may have the client as a recipient.
- **2. Why.** A firm needs its own reminders every day, for example "remind me about this lead Thursday 9am", so the next touch is not lost. In the earlier V1.5 code only the Conductor created reminders; a user could only list and cancel them. A reminder lives on the record, not in a person's head, so it survives staff turnover.
- **3. Where.** AG-13 reminder service and worker; "Remind me…" inline on any record; My Tasks reminders lane. NEW: no reminder table, queue or key exists in `ERv2-sanitized` (C6.3). The entity-type registry has no reminder row (`packages/contracts/src/schemas/entity-type.ts:124-252`). Mock screen only: `ERv2-frontend/src/features/tasker/tasker-store.ts:1-6`. A client email is sent by AG-10; AG-13 has no send code of its own.
- **4. Engine.** Rules. Doer: Reminder and Minder (the reminder is their record); the Mailer sends the email; the Notification Doer sends the staff notice. No AI step; identical with AI off.
- **5. Rules.** Example: on Mon 9 Nov 2026 Client C sets a reminder on C-2026-00012 for Thu 12 Nov 2026 at 09:00, channel Both, for himself. On Thu 12 Nov at 09:00 Toronto time he gets an in-app and an email nudge linking to the case.
  1. A person creates a reminder on any record with "Remind me…". The inputs are: date and time in the firm time zone, channel, recipient scope, and optional recurrence. When the recipient scope includes the client, the reminder is sent once and no recurrence choice is shown (AG13-D6; AG-13-12 rule 7). Client C picks Thu 12 Nov 09:00, Both, himself → one `Reminder` is created.
  2. The channel is `In-App | Email | Both`. The recipient scope is the assigned user, the client, or both. Only a reminder that a person creates may have the client as a recipient (AG13-D5).
  3. The input is validated by schema. The host `(entityType, entityId)` must resolve within the caller's `firm_id`. A host that does not exist, or belongs to another firm → rejected, nothing saved.
  > **BR-1** (copied from Part C1): <!-- br:BR-1 -->Every cross-cutting record (Task, Subtask, Reminder, Note, Timer, Activity, Audit) is keyed by `(entityType, entityId)` and is also stamped with `firm_id`. Isolation never depends on the join to the host record. `entityType` is a controlled value that can be extended by configuration.<!-- /br -->
  4. The server writes the `Reminder` with status `Pending`. `scheduledAt` is stored in UTC and is computed from the firm time zone intent. Thu 12 Nov 09:00 Toronto → the UTC moment for that local time.
  > **BR-3** (copied from Part C1): <!-- br:BR-3 -->Task due dates, "overdue", reminder fire times and recurrence are computed in the firm or office time zone, safe across daylight-saving changes, and never on the server clock. "Overdue" is derived at read time and is never a stored state. A due date counted in working days uses the firm's closed days and moves earlier, never later (AG-13-69). Once a second office exists, the time zone and closed days of the case's office apply (AG-11-119).<!-- /br -->
  5. The reminder is put on the Bull queue with a delay. Scheduling and firing run on the queue. The API never blocks on delivery.
  6. At fire time the worker first re-checks that the reminder still applies (AG-13-14) and runs the per-recipient daily dedup (AG-13-15).
  7. The worker then delivers a Notification and, where the channel includes Email, an email through the Mailer. It marks the reminder `Sent` (the narrative also writes this status as `SENT`). For a repeating reminder it schedules the next occurrence (AG-13-12). The fire adds a timeline line and an audit entry.
  8. Only a reminder that a person created, whose recipient scope includes the client and whose channel includes Email, sends an email to the client. The reminder that the person writes for the client is sent in the "Reminder from your consultant" frame. The frame's home is SA-05 (A.10 #1; free-text slot SA-5-68; manual sends only, O11); AG-13 does not specify the template. That email must be sent through AG-10's single send path (AG-10 BR-1) and its consent gate (AG-10-22). It is an email a person writes. On a case it is copied like any email a staff member writes on that case (CC-8, AG13-D7). The home of the copy rule is AG-10-89; AG-13 adds no copy rule of its own. When the person writes the reminder on a case, the case's copy list is shown as Cc chips, pre-filled. The person may remove any chip for this reminder. A reminder on a record with no case is not copied (AG-10-89). A reminder that the Conductor or the Minder creates never emails or messages the client (AG-13-11). Scope Both, channel Email, Client A on the copy list, chip left in place → Client B gets one email with Client A in Cc. Client C removes Client A's chip → Client B gets the email; Client A gets no copy.
  8a. A reminder that a person writes now and schedules for a later time is a manual send. The person wrote it, chose the recipient and chose the time, so the "manual sends only" rule of the frame is met (O11; AG13-D8(1)). Client C writes the reminder on Mon 9 Nov 2026 for Thu 12 Nov 2026 09:00 → it is a manual send.
  8b. At the send time the email uses the Cc chips that the person left when they wrote the reminder, minus anyone whose copy on the case has ended by then. Nobody is added at the send time (AG13-D8(3); AG-10-89 rules 5 and 7). Client C leaves Client Q's chip on Mon 9 Nov; Client Q clicks "Stop copying" on Tue 10 Nov → on Thu 12 Nov Client B gets the email and Client Q gets no copy. A person added to the copy list on Tue 10 Nov → gets no copy of this reminder.
  9. The reminder or notification to the assigned user is a staff message, not a client email. With scope Both, the staff part is the same. It is delivered to that user on its own (per-recipient delivery, AG-13-15) and must not be copied. The same holds for every other staff notice in this epic: `note-mention`, `reminder-fired`, the orphaned-deadline notice of AG-13-66, and "Remind me if no reply" (AG-13-72).
  > **BR-22** (copied from Part C1): <!-- br:BR-22 -->A reminder emailed to the client is one that a person created (recipient scope Client or Both, channel Email or Both). It is sent through AG-10's single send path (AG-10 BR-1) and its consent gate (AG-10-22). It is an email a person writes. On a case it is copied like any email a staff member writes on that case (CC-8, AG13-D7); the home of the copy rule is AG-10-89, and AG-13 adds no copy rule of its own. When the person writes the reminder on a case, the case's copy list is shown as Cc chips, pre-filled, and the person may remove any chip for this reminder. A reminder on a record with no case is not copied (AG-10-89). A reminder that the Conductor creates, or that the Minder creates for a standard deadline, goes to staff only, as a notification, and never emails or messages the client (AG13-D5). Reminders and notifications to staff (the assigned user's part of a reminder, `note-mention`, `reminder-fired`, the orphaned-deadline notice, "Remind me if no reply", reminders from the Conductor or the Minder) are not client emails and are never copied.<!-- /br -->
  10. Fire times respect the office's time zone. Once a second office exists, the time zone of the case's office applies (AG-11-119, BR-3).
  11. A reminder lives on the record, not in a person's calendar. Reassigning an owner re-targets future nudges. Nothing is lost when someone leaves.
  12. A reminder a person creates and a reminder the Conductor creates are the same record type on the same queue (AG-13-11). They differ in the recipient: only the person's reminder may have the client as a recipient.
  > **BR-7** (copied from Part C1): <!-- br:BR-7 -->Reminders created by a user and reminders created by the Conductor are the same record type on the same queue. The Conductor owns when and why. AG-13 owns the record and its lifecycle (AG-13-60).<!-- /br -->
  13. A reminder due date counted in working days back from a government date follows AG-13-69: earlier, never later.
  14. A reminder about a lead or a prospect attaches to the person (`entityType` = `party`) and carries the same context tag as a task: `contextType` (`LEAD`, `PROSPECT` or `CASE`) and `contextId` (AG13-D12). Client C sets "remind me about this lead Thursday 9am" on Client B while Client B is a lead → the reminder is saved on Client B's person record with `contextType` = `LEAD`.
  15. A reminder that a person sets for a time already past is refused with the message "Pick a future date". Nothing is saved. This rule is for a person's own entry. Reminders that the Conductor or the Minder creates keep their own rules (AG-13-11, AG-18) (AG13-D13(2)). On Mon 9 Nov 2026 Client C picks Fri 6 Nov 2026 at 09:00 → refused with "Pick a future date"; no `Reminder` is saved.
  16. A reminder becomes `Failed` when its email cannot be delivered after AG-10's retries. `failureReason` holds the reason. The person who set the reminder is told, and nobody else (AG10-D8(1)). The reminder shows as Failed in the My Tasks reminders lane (AG-13-5). The failed email does not stop the in-app part. The in-app notice follows AG-13-61: it is sent once the Notification Doer is built, and until then the reminder shows in the reminders lane and Needs you (BUILD-27). AG-13 does not re-send. The retries are AG-10's; AG-13 adds none (AG13-D13(1)). Client C's reminder for himself, channel Both, fires on Thu 12 Nov 2026 at 09:00 and the email cannot be delivered after AG-10's retries → the reminder is `Failed`, Client C is told, and the reminder shows as Failed in his reminders lane and Needs you.
  17. **No client recipient on a lead or prospect** *(new, batch 5 (30 Nov) — AG02-D61)*. A lead or a prospect has no portal. When a reminder is set in a lead or prospect context, the recipient choice does not offer "client"; the recipient is the assigned user. The choice shows again once the person is a client. Rule 2 is otherwise unchanged.
- **6. States.** `Pending` → `Sent` on fire. `Pending` → `Skipped` when stale at fire time (AG-13-14). `Pending` → `Cancelled` on cancel (AG-13-16). Snooze marks the current occurrence `Snoozed` and creates the next `Pending` one (AG-13-13). `Pending` → `Failed` when the email cannot be delivered after AG-10's retries; `failureReason` holds the reason (rule 16). AG-13 does not re-send a `Failed` reminder.
- **7. Data.** Reminder (`Reminder`, C3.5):
  - id (`id`: reference); firm (`firm_id`: reference; tenant key).
  - host type (`entityType`) and host id (`entityId`: reference), the attach key of C3.1.
  - context type (`contextType?`: `LEAD` / `PROSPECT` / `CASE`) and context id (`contextId?`: reference); set when the reminder is about a lead or prospect (AG13-D12). The names and placement of the two fields are the F2 attach contract owner's (C3.1).
  - title (`title`: text).
  - channel (`channel`: InApp / Email / Both).
  - recipient scope (`recipientScope`: Client / Agent / Both). Client and Both are allowed only on a reminder that a person created; a reminder that the Conductor or the Minder created is Agent only (AG13-D5). The Client part of an Email reminder is a client email sent through AG-10. On a case it is copied like any email a staff member writes on that case; with no case it is not copied (AG-10-89, AG13-D7). The Agent part is a staff message and is never copied (BR-22, CC-8).
  - the Cc chips the person left on a client reminder: AG-13 names no field for them; the backend lead names it (AG13-D8(3)).
  - assigned users (`assignedUserIds?`: list of references).
  - scheduled at (`scheduledAt`: date-time; UTC, computed from the firm time zone intent).
  - status (`status`: Pending / Sent / Cancelled / Snoozed / Skipped / Failed).
  - created by (`createdBy`: a person or the Conductor).
  - sent at (`sentAt?`: date-time); failure reason (`failureReason?`: text), which holds the reason when the status is `Failed`.
  - kind (`kind`: STANDARD / NO_REPLY_WATCH); a reminder of this card is STANDARD (AG-13-72 uses the other value).
  - Read from firm configuration (AG-1): the office time zone, the business-hours profile and the closed-days list (they drive BR-3 and AG-13-69). Deadline meaning comes from the Country Pack.
  - Index: `(firm_id, entityType, entityId, occurredAt)` on every cross-cutting table (C5.4).
  - Tenant boundary: `firm_id`. Retention: AG-13 states none.
- **8. Access.** `agent/reminder:create` to create an ad-hoc reminder. `agent/reminder:list` to list reminders: only reminders whose parent the user can see, or the user's own unattached reminders (SA6-D6(a)). The visibility check of AG-13-67 applies on every read path. Default roles (seeded by SA-06, the home of seeding): `agent/reminder:list` on all six starter roles; `agent/reminder:create` on Owner, Admin, Case Manager, Case Officer and Billing / Finance (not Read-only). Neither key is in the code catalogue today (C6.3).
- **9. Events.** The fire writes a timeline line and an audit entry. The `reminder-fired` Notification goes through the Notification Doer (AG-13-61); each person's own settings decide the channel, and there is no firm matrix (AG16-14). AG-13 emits `reminder.*` events that the Conductor subscribes to (AG-13-60). AG-13 names no single `reminder.*` event. When a reminder becomes `Failed`, the person who set it is notified and nobody else (AG10-D8(1)), and an audit entry records the failure with the actor "system" (SA-11). AG-13 does not name that entry; the backend lead names it.
- **10. Safety.** A client gets a reminder only when a person created it for the client. AG-13 adds no automatic client message (AG13-D5, AG16-76). A client email passes AG-10's consent gate (AG-10-22). On a case it is copied like any email a staff member writes on that case; the person sees the Cc chips and may remove any chip for this reminder (BR-22, AG-10-89). A staff reminder or staff notice is never copied. Personal data is never written to system logs or traces. Passport and financial numbers are never put into the content of emails, WhatsApp messages or notifications (C5.3). Reminder copy is per locale (C5.2).
  **Person decides:** whether to set a reminder, its date and time, its channel, its recipient scope (so whether the client gets it), what the reminder says to the client, which Cc chips stay on a reminder written for the client on a case (AG13-D7), and, for a staff reminder, whether it repeats. A reminder to the client is sent once; to nudge the client again, the person sets another reminder (AG13-D6). Only a person can make the client a recipient.
  **Duplicate beats a miss (AG16-60):** a reminder set for a past time is refused with a message, so it is never lost silently (rule 15). A reminder whose email cannot be delivered is marked `Failed` and the person who set it is told (rule 16). The reminder also shows in the My Tasks reminders lane. No extra message goes to a client: a client reminder is one email, and on a case its copies are the Cc of that same email (AG-10-89).
- **11. Tests.**
  - Given Client C leaves Client Q's Cc chip on a reminder for Client B, and Client Q stops his copies before the send time, when the reminder fires, then Client B gets the email and Client Q gets no copy (AG13-D8(3)).
  - Given a person is added to the case's copy list after Client C wrote the reminder, when it fires, then that person gets no copy of it.
  - US-3: **Given** I create a reminder for 09:00 next Monday (firm time zone = America/Toronto), **When** Monday 09:00 Toronto arrives, **Then** I receive an in-app and email nudge linking to the lead, and the reminder is marked Sent, whatever the server clock or daylight-saving time says.
  - US-3: **Given** Client A is on the copy list of Client B's case and the assigned officer writes a reminder for Client B on that case with recipient scope Both and channel Email, **When** the officer writes it, **Then** Client A is pre-filled as a Cc chip that the officer may remove for this reminder. **When** it fires with the chip left in place, **Then** Client B gets one email through the AG-10 send path with Client A in Cc (a staff-written email, AG-10-89), and the assigned officer gets a separate staff nudge that is not copied. **Given** the same reminder on a client with no case, **Then** Client B's email is not copied.
  - Given Client C creates a reminder on C-2026-00012 with recipient scope Client and channel Email, writes it for Client B and removes Client A's chip, when it fires, then Client B gets one email in the "Reminder from your consultant" frame through the AG-10 send path, and Client A gets no copy.
  - Given Client C sets a reminder on a prospect, then the recipient choice does not offer "client" *(new, batch 5 (30 Nov) — AG02-D61)*.
  - Given Client C writes a reminder for Client B on Client B's client record CL-00001, with no case, with recipient scope Client and channel Email, when it fires, then Client B gets one email and nobody is copied (AG-10-89).
  - Given a reminder on C-2026-00012 that the Conductor created, when it fires, then Client B gets no email and no message (AG-13-11).
  - Failure state: given Client C sends a create request whose host id belongs to another firm, then it is rejected and no `Reminder` is saved.
  - Failure state: given a user without `agent/reminder:create`, when they try to create a reminder, then it is denied.
  - Failure state: given it is Mon 9 Nov 2026, when Client C sets a reminder for Fri 6 Nov 2026 at 09:00, then it is refused with "Pick a future date" and no `Reminder` is saved (AG13-D13(2)).
  - Failure state: given Client C's reminder for himself on C-2026-00012 with channel Both, when it fires on Thu 12 Nov 2026 at 09:00 and the email cannot be delivered after AG-10's retries, then the reminder is `Failed`, `failureReason` holds the reason, Client C is told and nobody else, the reminder shows as Failed in his My Tasks reminders lane and in Needs you (the in-app notice follows AG-13-61), AG-13 does not send the email again, and an audit entry records the failure with the actor "system" (AG13-D13(1), AG10-D8(1)).
  - Given Client B is a lead, when Client C creates a reminder about him, then the `Reminder` is saved on Client B's person record (`entityType` = `party`) with `contextType` = `LEAD` and the lead's id as `contextId`.
  - AI OFF: same results (no AI step).
- **12. Edge cases.**
  - A person sets a reminder for a time already past → refused with "Pick a future date" (rule 15). It is never lost silently. A reminder that the Conductor or the Minder creates keeps its own rules (AG-13-11, AG-18).
  - The email of a reminder cannot be delivered after AG-10's retries → the reminder is `Failed`; the person who set it is told; the in-app notice follows AG-13-61; AG-13 does not re-send (rule 16).
  - Reminder on a case that is already closed, on a lead or prospect that is closed or lost, or on a deleted record → skipped at fire time and marked Skipped (AG-13-14).
  - Attach to a host that does not exist or belongs to another firm → rejected.
  - Recipient is deactivated, or suspended → that person gets no reminder notification (AG-13-64).
  - A reminder that no person created → the client is never a recipient; it goes to staff only (AG-13-11).
  - A Cc chip removed when the person writes a reminder for the client on a case → that person gets no copy of this reminder.
  - A reminder for the client on a record with no case → not copied (AG-10-89).
  - The case's copy list changes between the writing of the reminder and its send time → the email uses the chips the person left, minus anyone whose copy has ended; nobody is added (rule 8b, AG13-D8(3)).
  - **Clicks:** adds one "Remind me…" action per reminder a person chooses to set; the Cc chips are pre-filled and add no click; removing a chip is one click; removes none.
- **13. Non-goals.** Live SMS / WhatsApp reminder channels are Release 2, through the Messenger; email and in-app reminders ship now. No send code in AG-13 for client email (AG-10 owns it). No automatic client message from AG-13 (AG13-D5). No template for the client reminder here; the frame's home is SA-05. AG-13 owns no copy rule; AG-10-89 does. No firm notification matrix (AG16-14). No workflow rule logic in AG-13 (AG-13-11, BR-18). AG-13 has no business-hours option for reminders: staff notifications have no quiet hours (AG16-14), and a reminder a person writes for a client is a manual send and is never held (AG-10-8; AG13-D8(1)). No re-send and no retry by AG-13 of a `Failed` reminder; the retries are AG-10's.
- **14. Mode.** HARDEN (schema, tenancy, worker, client email).
<!-- src: 76, 81, 329-330, 332, 342, 344, 346, 348, 465, 508, 518, 609, 611, 615, 630, 654-658, 676, 681, 698-700, 702, 755, 760, 785, 803-804, 828, 831, 837, 841-842, 846, 909, 933 -->

#### AG-13-12 — Recurrence      Decision: AG16-45, AG13-D6   Status: Not built

- **1. Outcome.** A repeating reminder fires at the same local time on every occurrence, with no drift across daylight-saving changes or offices.
- **2. Why.** In the earlier V1.5 code the next occurrence was computed on the server clock with no time zone (`Date.setMonth/setDate`). A reminder set for "9am monthly" drifted across daylight-saving changes and across offices. The fix is to compute fire times in the firm or office time zone.
- **3. Where.** AG-13 reminder worker (next-occurrence step) and the recurrence input of "Remind me…". NEW: no recurrence code exists in `ERv2-sanitized` (C6.3).
- **4. Engine.** Rules. Doer: Reminder and Minder. No AI step; identical with AI off.
- **5. Rules.** Example: Client C sets a monthly reminder on C-2026-00012 for "the 1st at 9am". It fires on Tue 1 Dec 2026 at 09:00 Toronto time and on Fri 1 Jan 2027 at 09:00 Toronto time.
  1. Recurrence is one of `Once | Monthly | Yearly | Repeat-after-N-days`, with an optional maximum repeat count. Monthly, no cap → an occurrence every month.
  2. The worker schedules the next occurrence after each send. Sent on Tue 1 Dec 2026 → the next occurrence for Fri 1 Jan 2027 is created as `Pending`.
  3. The next occurrence must be computed in the firm or office time zone, safe across daylight-saving changes, and never on the server clock. "9am on the 1st" → 09:00 local every month.
  > **BR-3** (copied from Part C1): <!-- br:BR-3 -->Task due dates, "overdue", reminder fire times and recurrence are computed in the firm or office time zone, safe across daylight-saving changes, and never on the server clock. "Overdue" is derived at read time and is never a stored state. A due date counted in working days uses the firm's closed days and moves earlier, never later (AG-13-69). Once a second office exists, the time zone and closed days of the case's office apply (AG-11-119).<!-- /br -->
  4. Once a second office exists, the time zone of the case's office applies (AG-11-119, BR-3).
  5. A date that does not exist in a month is resolved in the firm time zone by clamping to the month end. "31st monthly" in a 30-day month → the 30th. There is no drift and no double fire.
  6. Recurrence runs on the Bull queue, not in the request.
  7. A reminder whose recipient scope is Client or Both is sent once. Its recurrence is always `Once`: no recurrence choice is shown for it, and the service accepts no other value for it. To nudge the client again, the person sets another reminder. A repeating reminder is for staff only (AG13-D6). Client C sets a reminder to Client B for Thu 12 Nov 2026 09:00 → no Repeat choice is shown, and Client B gets one email.
- **6. States.** `Sent` → for a repeating reminder, the next occurrence is created as `Pending`. No other state.
- **7. Data.** Reminder (`Reminder`, C3.5):
  - recurrence (`recurrence`: Once / Monthly / Yearly / RepeatAfterDays).
  - maximum repeat count (`maxRepeatCount?`: number).
  - series (`seriesId`: reference) and occurrence index (`occurrenceIndex`: number).
  - scheduled at (`scheduledAt`: date-time; UTC, computed from the firm time zone intent).
  - Read from firm configuration (AG-1): the office time zone.
  - Tenant boundary: `firm_id`. Retention: AG-13 states none.
- **8. Access.** No key of its own. Recurrence is set when the reminder is created: `agent/reminder:create` (AG-13-10). The system creates the next occurrence.
- **9. Events.** Each occurrence that fires writes its timeline line and audit entry (AG-13-10). AG-13 states no separate event for creating the next occurrence.
- **10. Safety.** The local time intent is kept on every occurrence, so a reminder does not arrive at the wrong hour.
  **Person decides:** for a staff reminder, whether it repeats, how, and the maximum repeat count. For a reminder to the client, whether to set another one after the first is sent.
  **Duplicate beats a miss (AG16-60):** AG-13 states no rule for this card beyond "no drift, no double fire".
- **11. Tests.**
  - US-3: **Given** a monthly recurring reminder for "the 1st at 9am", **When** a daylight-saving boundary passes, **Then** the next occurrence is still 09:00 local on the 1st (no drift).
  - Given Client C sets a reminder whose recipient scope is Client, when he fills in "Remind me…", then no recurrence choice is shown and the reminder is sent once (AG13-D6).
  - Failure state: given a create call with recipient scope Client and recurrence `Monthly`, then the call is refused and no reminder is created.
  - Given Client C's monthly reminder fired on Tue 1 Dec 2026, when the worker marks it Sent, then the next occurrence is Pending for Fri 1 Jan 2027 at 09:00 Toronto time.
  - Failure state: given a monthly reminder for the 31st and a 30-day month, then it fires once on the 30th and not twice.
  - AI OFF: same results (no AI step).
- **12. Edge cases.** Recurrence across a daylight-saving change or a month end (for example "31st monthly" in a 30-day month) → resolved the same way every time in the firm time zone, clamped to the month end, with no drift and no double fire. **Clicks:** none added or removed.
- **13. Non-goals.** No next-occurrence maths on the server clock. No recurrence kinds beyond the four listed. No repeating reminder to a client (AG13-D6): repeating messages to clients are the firm's Automatic messages rows (AG-12).
- **14. Mode.** HARDEN (worker, time zone).
<!-- src: 49, 336, 467, 611, 654, 676, 681, 701, 761, 831, 842 -->

#### AG-13-13 — Snooze      Decision: X-3   Status: Not built

- **1. Outcome.** A person can snooze a fired or pending reminder to a later time, and the obligation is kept.
- **2. Why.** A case officer needs a "the client asked for a week" button. The job: "When biometrics are due in 30 days, I want a reminder I can snooze if the client asks for time." Snooze must never drop the obligation silently.
- **3. Where.** AG-13 reminder service; the Snooze control on a fired reminder, in My Tasks and in the Notification. NEW: no snooze code exists in `ERv2-sanitized` (C6.3).
- **4. Engine.** Rules. Doer: Reminder and Minder. No AI step; identical with AI off.
- **5. Rules.** Example: on Thu 12 Nov 2026 Client C's reminder on C-2026-00012 fires. Client B asks for time. Client C snoozes it to "tomorrow". A new occurrence is scheduled for Fri 13 Nov 2026 and the current one is marked Snoozed.
  1. A fired or a pending reminder can be snoozed. Both are supported.
  2. The choices are: 15 minutes, 1 hour, tomorrow, or a custom time.
  3. Snooze creates the next occurrence at the new time and marks the current one snoozed. "Tomorrow" on Thu 12 Nov → a new `Pending` occurrence for Fri 13 Nov, in the firm time zone.
  4. Snooze always schedules a fresh occurrence and marks the source state correctly.
  5. The snooze is audited.
  > **BR-9** (copied from Part C1): <!-- br:BR-9 -->Snooze creates the next occurrence and marks the current one snoozed, audited. It never silently drops the obligation.<!-- /br -->
  6. Snooze applies to the expiry-watch reminders before a person's status expires (rules in AG-11 §3.4a).
  7. Snooze runs on the Bull queue, not in the request.
- **6. States.** Snooze marks the current occurrence `Snoozed` and creates the next `Pending` one. It applies to a `Sent` and to a `Pending` occurrence.
- **7. Data.** Reminder (`Reminder`, C3.5):
  - snoozed from (`snoozedFromId?`: reference).
  - status (`status`: the value `Snoozed`).
  - scheduled at (`scheduledAt`: date-time) of the new occurrence.
  - series (`seriesId`: reference) and occurrence index (`occurrenceIndex`: number).
  - Tenant boundary: `firm_id`. Retention: AG-13 states none.
- **8. Access.** `agent/reminder:snooze`. Default roles (seeded by SA-06, the home of seeding): Owner, Admin, Case Manager, Case Officer and Billing / Finance (not Read-only). The key is not in the code catalogue today (C6.3). The visibility check of AG-13-67 applies.
- **9. Events.** An audit entry for the snooze. AG-13 states no other event.
- **10. Safety.** The obligation is never dropped: a snooze always leaves a `Pending` occurrence.
  **Person decides:** whether to snooze, and to when.
  **Duplicate beats a miss (AG16-60):** a snooze replaces the nudge with a later one; it never removes it.
- **11. Tests.**
  - US-4: **Given** a fired "biometrics due in 14 days" reminder, **When** I snooze it to "tomorrow", **Then** a new occurrence is scheduled for tomorrow (firm time zone), the current one is marked Snoozed, and the action is audited. The obligation is not dropped.
  - Given a Pending reminder on C-2026-00012, when Client C snoozes it by 1 hour, then a fresh occurrence is scheduled 1 hour later and the source is marked Snoozed.
  - Failure state: given a user without `agent/reminder:snooze`, when they try to snooze, then it is denied and nothing changes.
  - AI OFF: same results (no AI step).
- **12. Edge cases.** Snooze an already-Sent reminder or a Pending one → both are supported; snooze always schedules a fresh occurrence and marks the source state correctly. **Clicks:** adds one click per snooze a person chooses; removes none.
- **13. Non-goals.** No silent drop of a snoozed reminder. No snooze choices beyond the four listed.
- **14. Mode.** HARDEN (worker).
<!-- src: 68, 277, 334, 338, 346, 348, 468, 617, 658, 676, 705, 763, 805, 842 -->

#### AG-13-16 — Cancel a reminder      Decision: SA6-D6(a), AG13-D13   Status: Not built

- **1. Outcome.** A person can cancel a reminder, so the whole series ends, leaves the queue and never fires.
- **2. Why.** A reminder that is no longer wanted must stop. The cancel must be firm-scoped, so no user can stop a reminder of another firm.
- **3. Where.** AG-13 reminder service; the reminder list and the reminder on its record. NEW: no reminder code exists in `ERv2-sanitized` (C6.3). V1.5 behaviour reference only: `CancelReminderDto` (not in the workspace, C6.1).
- **4. Engine.** Rules. Doer: Reminder and Minder. No AI step; identical with AI off.
- **5. Rules.** Example: Client C cancels his reminder on C-2026-00012 before Thu 12 Nov 2026. It leaves the queue, is marked Cancelled, and nothing fires on Thu 12 Nov.
  1. A person has one action on a reminder: Cancel. Cancel ends the whole series. The pending occurrence leaves the queue and becomes `Cancelled`, and no further occurrence is created (AG13-D13(4)). Client C cancels his monthly reminder "the 1st at 9am" on Wed 18 Nov 2026 → the occurrence for Tue 1 Dec 2026 is `Cancelled`, and none is created for Fri 1 Jan 2027.
  2. The cancel is firm-scoped: the reminder is resolved inside the caller's `firm_id`. A reminder id of another firm → not found, nothing changes.
  > **BR-2** (copied from Part C1): <!-- br:BR-2 -->Every read, write, edit and delete is scoped to the caller's `firm_id`, enforced by row-level security (RLS). An edit or a delete by id alone is forbidden. A cross-tenant read is for the Super Admin only, through `system/*`.<!-- /br -->
  3. A user may cancel only a reminder whose parent the user can see, or the user's own unattached reminder (SA6-D6(a)).
  4. A reminder has no separate disabled flag. "Disabling" means switching off an automation rule in AG-11. That cancels the pending reminders of that rule (AG13-D13(4)). Client F switches off Maple's rule "remind 14 days before every document deadline" → the pending reminders that the rule created become `Cancelled`.
  5. A cancel writes an audit entry, as every change to a reminder does (AG-13-40). A cancel that the system makes, as in rule 4, is logged with the actor "system" (SA-11). AG-13 does not name the entry; the backend lead names it. Client C cancels his reminder → one audit entry shows Client C, the time and the cancel.
- **6. States.** `Pending` → `Cancelled` on cancel. Cancelled is terminal: no move leaves it, and no further occurrence of the series is created.
- **7. Data.** Reminder (`Reminder`, C3.5):
  - status (`status`: the value `Cancelled`).
  - cancelled at (`cancelledAt?`: date-time).
  - series (`seriesId`: reference), read to end the whole series.
  - Tenant boundary: `firm_id`. Retention: AG-13 states none.
- **8. Access.** `agent/reminder:delete` to cancel. `agent/reminder:list` to list. Both: only reminders whose parent the user can see, or the user's own unattached reminders (SA6-D6(a)). Default roles (seeded by SA-06, the home of seeding): `agent/reminder:delete` on Owner, Admin, Case Manager, Case Officer and Billing / Finance (not Read-only); `agent/reminder:list` on all six starter roles. Neither key is in the code catalogue today (C6.3).
- **9. Events.** An audit entry on every cancel (AG-13-40). A cancel that the system makes is logged with the actor "system" (SA-11). AG-13 does not name the entry; the backend lead names it. AG-13 names no domain event for a cancel.
- **10. Safety.** The cancel is checked at route level and at object level (`firm_id`), and it passes the parent's visibility check (C4.2, AG-13-67).
  **Person decides:** whether to cancel the reminder. The firm decides whether to switch off an automation rule (AG-11).
  **Duplicate beats a miss (AG16-60):** AG-13 states no rule for this card.
- **11. Tests.**
  - Given Client C's Pending reminder on C-2026-00012, when he cancels it, then it is off the queue, its status is Cancelled, nothing is delivered at the scheduled time, and an audit entry records the cancel.
  - Given Client C's monthly reminder "the 1st at 9am" with a Pending occurrence for Tue 1 Dec 2026, when he cancels it on Wed 18 Nov 2026, then that occurrence is Cancelled and no occurrence is created for Fri 1 Jan 2027 (AG13-D13(4)).
  - Given Maple's rule "remind 14 days before every document deadline" has Pending reminders, when Client F switches the rule off in AG-11, then those reminders become Cancelled and the audit entries show the actor "system".
  - Failure state: given a user of another firm sends a cancel with the id of Client C's reminder, then nothing is found and the reminder stays Pending.
  - Failure state: given a user who cannot see C-2026-00012, when they try to cancel its reminder, then it is denied.
  - AI OFF: same results (no AI step).
- **12. Edge cases.** A cancel on a repeating reminder → the whole series ends; the pending occurrence is Cancelled and no further occurrence is created. An automation rule is switched off in AG-11 → the pending reminders of that rule are cancelled. The "Stop watching" action on an expiry-watch reminder is in AG-13-14. **Clicks:** adds one click per cancel a person chooses; removes none.
- **13. Non-goals.** No cancel by id alone across firms. No delete of the reminder row is described; cancel is a status. No disabled flag on a reminder and no separate "disable" action for a person (AG13-D13(4)). The switch that turns an automation rule off is in AG-11, not here.
- **14. Mode.** HARDEN (tenancy, worker).
<!-- src: 329, 348, 471, 610, 656-657, 676, 803, 820 -->

#### AG-13-14 — Skip a reminder that no longer applies      Decision: AG17-D63, X-3, AG13-D13, AG13-D14   Status: Not built

- **1. Outcome.** A reminder that no longer applies is skipped at fire time, so nobody is nagged about a closed matter.
- **2. Why.** A stale reminder is noise. The check exists so that a reminder on a closed case, or from a rule that no longer matches, does not fire. Reminders on recorded dates, such as a permit expiry, must keep working after the case closes.
- **3. Where.** AG-13 reminder worker, at fire time, for reminders of both creators. NEW: no skip-if-stale check exists in `ERv2-sanitized` (C6.3). V1.5 behaviour reference only: `shouldSkipReminder` (not in the workspace, C6.1).
- **4. Engine.** Rules. Doer: Reminder and Minder. No AI step; identical with AI off.
- **5. Rules.** Example: Client C has a Pending reminder on a case. The case is closed before the fire time. At fire time the reminder is skipped, marked Skipped, and Client C gets nothing.
  1. Before a reminder fires, the worker checks that it still applies.
  2. A reminder that the Conductor created is skipped when the host case is closed or inactive. Case closed → not delivered, marked `Skipped`.
  3. A reminder that the Conductor created is skipped when the Conductor rule that created it no longer matches.
  4. The same check applies to ad-hoc reminders. A reminder is skipped when its record is deleted, when its case is closed, or when its lead or prospect is closed or lost (AG13-D13(3)). Client C sets a reminder about a lead for Thu 12 Nov 2026; the lead is closed as lost on Tue 10 Nov → on Thu 12 Nov the reminder is not delivered and is marked `Skipped`.
  5. A reminder that the Conductor created for a record that was later deleted is skipped. There is no orphaned nag.
  > **BR-8** (copied from Part C1): <!-- br:BR-8 -->Before a reminder fires, it is skipped if its record is deleted, if its case is closed, if its lead or prospect is closed or lost, or if the rule that created it no longer matches. A reminder on a recorded date, such as a permit expiry, is not skipped because its case is closed (AG-7-34, AG17-D63). The same reminder is never delivered to the same recipient twice in a day. The day is counted in the firm time zone, or in the case's office time zone once a second office exists (BR-3, AG-11-119). Delivery is idempotent when the queue delivers again.<!-- /br -->
  6. Exception: reminders on recorded dates (for example a permit expiry) continue after the case closes (AG-7-34, AG17-D63).
  7. Exception: the expiry-watch reminders before a person's status expires (rules in AG-11 §3.4a) are also exempt from this skip. They keep running after the case closes. They stop by themselves when a new expiry is recorded or a renewal or extension is submitted. Staff can click "Stop watching", with a reason; the action is audited and reversible. Each fires once, and Snooze applies to it (AG-13-13).
  8. The check at fire time is a cheap indexed lookup (C5.4).
  9. A skip writes an audit entry with its reason, as every change to a reminder does (AG-13-40). The skip is a system action, so the entry has the actor "system" (SA-11). AG-13 does not name the entry; the backend lead names it. The case closes and Client C's reminder is skipped → one audit entry shows the actor "system", the skip and the reason "case closed".
- **6. States.** `Pending` → `Skipped` when the reminder is stale at fire time. It is not delivered. No move leaves Skipped.
- **7. Data.** Reminder (`Reminder`, C3.5):
  - status (`status`: the value `Skipped`).
  - host type (`entityType`) and host id (`entityId`: reference), read to check the host.
  - workflow (`workflowId?`: reference) and workflow action (`workflowActionId?`: reference), set when the Conductor created the reminder.
  - Tenant boundary: `firm_id`. Retention: AG-13 states none.
- **8. Access.** The system runs the check. No permission key. AG-13 names no key for "Stop watching"; its rules are in AG-11 §3.4a.
- **9. Events.** "Stop watching" is audited. A skip writes an audit entry with its reason, with the actor "system" (AG-13-40, SA-11). AG-13 does not name the entry; the backend lead names it. AG-13 names no domain event for a skip.
- **10. Safety.** A skipped reminder is marked Skipped; it is not removed.
  **Person decides:** whether to click "Stop watching" on an expiry-watch reminder, and the reason.
  **Duplicate beats a miss (AG16-60):** reminders on recorded dates and expiry-watch reminders are never skipped because the case closed, so an expiry is not missed.
- **11. Tests.**
  - Given a Pending reminder on a case that is closed before the fire time, when the fire time arrives, then it is not delivered and is marked Skipped, and an audit entry records the skip and its reason with the actor "system".
  - Given Client C's Pending reminder about a lead, and the lead is closed as lost before the fire time, when the fire time arrives, then it is not delivered and is marked Skipped (AG13-D13(3)).
  - Given a Pending reminder that a person created on a record that is deleted before the fire time, when the fire time arrives, then it is skipped.
  - Given a reminder on a recorded permit expiry date and the case is closed, when the fire time arrives, then the reminder still fires (AG-7-34, AG17-D63).
  - Given a reminder that the Conductor created for a record that was later deleted, when the fire time arrives, then it is skipped.
  - Failure state: given a Conductor rule that no longer matches, when its reminder comes due, then nothing is delivered and the reminder is marked Skipped.
  - AI OFF: same results (no AI step).
- **12. Edge cases.**
  - Reminder on a case that is already closed, or on a lead or prospect that is closed or lost → skip-if-stale at fire time, marked Skipped.
  - Reminder on a recorded date, such as a permit expiry, and the case is closed → not skipped; it still fires (rule 6).
  - Reminder created by the Conductor for a record that is later deleted → skip-if-stale; no orphaned nag.
  - **Clicks:** none added or removed.
- **13. Non-goals.** No skip of a reminder on a recorded date because its case closed. No delete of a skipped reminder.
- **14. Mode.** HARDEN (worker).
<!-- src: 68, 145, 338, 348, 469, 616, 656, 676, 760, 783, 842 -->

#### AG-13-15 — One delivery per recipient per day      Decision: AG13-D13   Status: Not built

- **1. Outcome.** A recipient never gets the same reminder twice in a day, even when the queue delivers the job again.
- **2. Why.** A queue can deliver the same job more than once. Without this check a redelivered occurrence would notify a person twice.
- **3. Where.** AG-13 reminder worker, at fire time, before delivery. NEW: no delivery dedup exists in `ERv2-sanitized` (C6.3). V1.5 behaviour reference only: the guard `hasDuplicateRecipientDeliveryToday` (not in the workspace).
- **4. Engine.** Rules. Doer: Reminder and Minder. No AI step; identical with AI off.
- **5. Rules.** Example: Client C's reminder fires on Thu 12 Nov 2026 at 09:00. The queue delivers the same job again a moment later. Client C gets one nudge, not two.
  1. The worker must not deliver the same reminder to the same recipient twice in a day.
  2. Delivery is idempotent when the queue delivers again. A redelivered occurrence does not notify twice.
  > **BR-8** (copied from Part C1): <!-- br:BR-8 -->Before a reminder fires, it is skipped if its record is deleted, if its case is closed, if its lead or prospect is closed or lost, or if the rule that created it no longer matches. A reminder on a recorded date, such as a permit expiry, is not skipped because its case is closed (AG-7-34, AG17-D63). The same reminder is never delivered to the same recipient twice in a day. The day is counted in the firm time zone, or in the case's office time zone once a second office exists (BR-3, AG-11-119). Delivery is idempotent when the queue delivers again.<!-- /br -->
  3. Delivery is per recipient. With recipient scope Both, which only a reminder a person created can have (AG-13-10), the client's email and the staff message are separate deliveries; the staff message goes to that user on its own and is never copied (AG-13-10, BR-22). A copy of the client's email on a case is a Cc of that one email (AG-10-89), not a separate delivery.
  4. The check at fire time is a cheap indexed lookup (C5.4).
  5. A day is counted in the firm time zone, or in the case's office time zone once a second office exists (BR-3, AG-11-119; AG13-D13(5)). Maple's time zone is America/Toronto. Client C gets a reminder at 23:50 on Thu 12 Nov 2026, Toronto time. The same reminder comes up again at 23:55 → it is held back, because it is still Thursday in Toronto. A new occurrence of the same reminder is due at 00:10 on Fri 13 Nov, Toronto time → it is a new day in Toronto, so it is delivered.
  > **BR-3** (copied from Part C1): <!-- br:BR-3 -->Task due dates, "overdue", reminder fire times and recurrence are computed in the firm or office time zone, safe across daylight-saving changes, and never on the server clock. "Overdue" is derived at read time and is never a stored state. A due date counted in working days uses the firm's closed days and moves earlier, never later (AG-13-69). Once a second office exists, the time zone and closed days of the case's office apply (AG-11-119).<!-- /br -->
- **6. States.** None. The check changes no state of its own.
- **7. Data.** No field of its own is named. The check reads the reminder (`Reminder`: `id`), its recipients (`recipientScope`, `assignedUserIds?`) and its sends (`sentAt?`). AG-13 names no delivery record. It reads the firm time zone, or the office time zone of the case, from firm configuration (AG-1) to count the day. Tenant boundary: `firm_id`. Retention: AG-13 states none.
- **8. Access.** The system runs the check. No permission key.
- **9. Events.** None named.
- **10. Safety.** The first delivery is always made. Only a repeat of the same reminder to the same recipient on the same day is held back.
  **Person decides:** nothing. The check is automatic.
  **Duplicate beats a miss (AG16-60):** the reminder stays visible in the My Tasks reminders lane. The check never holds back a different reminder, and never the first delivery.
- **11. Tests.**
  - Given Client C's reminder fired at 09:00 on Thu 12 Nov 2026, when the queue redelivers the same occurrence, then Client C is not notified a second time.
  - Given a reminder with recipient scope Both and channel Email, when it fires, then Client B gets one email and Client C gets one separate staff nudge.
  - Failure state: given the same occurrence is fired twice by mistake on one day, then each recipient still gets one delivery.
  - Given Maple's time zone is America/Toronto and Client C got a reminder at 23:50 on Thu 12 Nov 2026, Toronto time, when the same reminder comes up at 23:55 that day, then Client C is not notified again. When a new occurrence of the same reminder is due at 00:10 on Fri 13 Nov 2026, Toronto time, then it is delivered, because the day is counted in the firm time zone (AG13-D13(5)).
  - AI OFF: same results (no AI step).
- **12. Edge cases.** Queue redelivery or a duplicate fire → the per-recipient daily dedup makes delivery idempotent; a redelivered occurrence does not notify twice. Two occurrences of the same reminder on each side of midnight in the firm time zone → they are on two days, so both are delivered (rule 5). **Clicks:** none added or removed.
- **13. Non-goals.** No dedup across different reminders. No merge of two reminders into one.
- **14. Mode.** HARDEN (worker).
<!-- src: 330, 343, 348, 470, 616, 676, 762, 842 -->

#### AG-13-11 — Reminders the Conductor creates      Decision: AG17-D55, AG17-D70, AG18-D3, AG18-D14, AG13-D5, AG13-D8, AG13-D15, O18   Status: Not built

- **1. Outcome.** A firm sets a reminder policy once, and every relevant record gets its reminder without a person creating it. These reminders go to staff only.
- **2. Why.** Reminders anchor to immigration deadlines: biometrics due, medical expiry, PR-card expiry, a document-request deadline. The firm sets the policy once ("nudge 14 days before any document deadline") and every relevant record gets it. Two engines must not each keep their own reminder store.
- **3. Where.** AG-13 reminder-schedule service (the same service a person calls), called by the Conductor (AG-11); the Reminder policy screen on the Owner and Conductor side. NEW: no reminder code exists in `ERv2-sanitized` (C6.3). `ConductorBus` exists with no production consumer (`apps/api/src/events/conductor-bus.ts:23-24`). `OnboardingReminder` (`apps/api/prisma/models/firm-setup.prisma:184`) is firm onboarding, not this (C6.4). V1.5 behaviour reference only: the Workflow action executor calling `scheduleOccurrenceFromWorkflow` (not in the workspace).
- **4. Engine.** Rules. Doer: Reminder and Minder; the Conductor invokes them, and this module is the subsystem they act on. No AI step; identical with AI off.
- **5. Rules.** Example: Maple has the firm-designed rule "remind 14 days before every document deadline". For a document deadline on C-2026-00012, the Conductor calls AG-13 and a `Reminder` row is created. It is the same kind of row as the one Client C creates by hand.
  1. Conductor-driven reminders come from rule triggers and date-field triggers. They write the same `Reminder` rows on the same Bull queue as reminders a person creates.
  > **BR-7** (copied from Part C1): <!-- br:BR-7 -->Reminders created by a user and reminders created by the Conductor are the same record type on the same queue. The Conductor owns when and why. AG-13 owns the record and its lifecycle (AG-13-60).<!-- /br -->
  2. The Conductor calls AG-13's reminder-schedule service to create reminder occurrences. A person calls the same service directly. One record type, two creators, no duplication.
  3. The Conductor owns the automation: when and why a reminder is scheduled (rules, triggers, date-field planners, sequences). AG-13 owns the record, its lifecycle, its screens and its APIs.
  > **BR-18** (copied from Part C1): <!-- br:BR-18 -->AG-13 never embeds workflow rule logic. The Conductor never embeds task or reminder persistence. The contract is service calls one way and events the other way.<!-- /br -->
  4. Standard deadlines are registered directly with the Minder by any module, always on, with no firm set-up (AG-11-47, AG17-D70). The Conductor drives only firm-designed reminders: firm-designed deadline rules and recurring policy nudges.
  5. The meaning of a deadline comes from the Country Pack. The immigration subject-matter expert confirms those values.
  6. A reminder that a Conductor rule creates goes to staff only, as a notification. Its recipient is staff, never the client. It never emails or messages the client. A reminder that the Minder creates for a standard deadline also goes to staff only, as a notification (AG13-D5, O18). Maple's rule fires for the document deadline on C-2026-00012 → Client C gets a notification; Client B gets nothing.
  6a. The client is not offered as a recipient of a reminder action. The home of the automation pickers is AG-11. If a Conductor or Minder call still names the client, the reminder service drops the client part, delivers the reminder to staff, and logs the skip with its reason. The run continues and the call is not refused (AG13-D8(2)). A rule on C-2026-00012 names "client and case officer" → Client C gets the notification, Client B gets nothing, and the log shows "client recipient not allowed on an automation reminder".
  > **BR-22** (copied from Part C1): <!-- br:BR-22 -->A reminder emailed to the client is one that a person created (recipient scope Client or Both, channel Email or Both). It is sent through AG-10's single send path (AG-10 BR-1) and its consent gate (AG-10-22). It is an email a person writes. On a case it is copied like any email a staff member writes on that case (CC-8, AG13-D7); the home of the copy rule is AG-10-89, and AG-13 adds no copy rule of its own. When the person writes the reminder on a case, the case's copy list is shown as Cc chips, pre-filled, and the person may remove any chip for this reminder. A reminder on a record with no case is not copied (AG-10-89). A reminder that the Conductor creates, or that the Minder creates for a standard deadline, goes to staff only, as a notification, and never emails or messages the client (AG13-D5). Reminders and notifications to staff (the assigned user's part of a reminder, `note-mention`, `reminder-fired`, the orphaned-deadline notice, "Remind me if no reply", reminders from the Conductor or the Minder) are not client emails and are never copied.<!-- /br -->
  7. Automatic messages to clients come only from the firm's Automatic messages rows (home AG-12; standing rule AG16-76). AG-13 adds no automatic client message.
  8. A reminder the Conductor creates follows the other cards of this chapter: the staff-notice rule of AG-13-10 (rule 9), recurrence (AG-13-12), snooze (AG-13-13), cancel (AG-13-16), skip-if-stale (AG-13-14) and the daily dedup (AG-13-15).
  9. A task that the Minder creates for an imported date follows the normal rules of AG-13 (AG-13-65). There is one exception: an imported date already in the past creates no reminder; it is marked "expired before import". A date still ahead follows the normal rules. The home of the import rules is AG-18 (AG18-D3, AG18-D14). Maple imports Client B's file with a key date that is already past → the date is recorded and marked "expired before import", and no reminder is created.
- **6. States.** The same as AG-13-10: `Pending` → `Sent`, `Skipped` or `Cancelled`; snooze marks `Snoozed`. `Pending` → `Failed` when the email cannot be delivered after AG-10's retries (AG-13-10 rule 16). No person set this reminder, so the staff member it was for is told: it shows as `Failed` in their own My Tasks reminders lane, and the in-app copy is still delivered. Nobody else is told (AG13-D15(1)).
- **7. Data.** Reminder (`Reminder`, C3.5), the same row as AG-13-10, with:
  - created by (`createdBy`: the Conductor).
  - recipient scope (`recipientScope`: Agent only for this creator; AG13-D5).
  - workflow (`workflowId?`: reference) and workflow action (`workflowActionId?`: reference); set when the Conductor created the reminder.
  - Defined elsewhere and used here: the Conductor's `Workflow` and `WorkflowAction` (they drive reminders and tasks) (C3.10).
  - Tenant boundary: `firm_id`. Retention: AG-13 states none.
- **8. Access.** The Conductor calls the service as the system. AG-13 names no permission key for this path. Listing and cancelling these reminders use `agent/reminder:list` and `agent/reminder:delete` (AG-13-16).
- **9. Events.** AG-13 emits `reminder.*` events that the Conductor subscribes to (AG-13-60). AG-13 names no single `reminder.*` event. The fire writes a timeline line and an audit entry (AG-13-10).
- **10. Safety.** A reminder that the Conductor or the Minder creates never emails or messages the client (AG13-D5). The staff notification is a staff message and is never copied (BR-22). A deactivated or suspended person gets no reminder notification (AG-13-64).
  **Person decides:** the firm designs the rule (the policy). People decide what to do when a reminder fires.
  **Duplicate beats a miss (AG16-60):** standard deadlines do not depend on a firm-designed rule; they go straight to the Minder, always on (AG-11-47, AG17-D70).
- **11. Tests.**
  - Failure state: given a Conductor call that names the client and the case officer as recipients, when the reminder fires, then the case officer gets the notification, the client gets nothing, the skip is logged with its reason, and the run completes (AG13-D8(2)).
  - Given Maple's rule "remind 14 days before every document deadline" and a document deadline on C-2026-00012, when the rule runs, then the Conductor calls AG-13's reminder-schedule service and a `Reminder` row is created on the same queue as a person's reminder.
  - Given that reminder fires, then Client C gets a staff notification, and Client B gets no email and no message.
  - Given a standard deadline on C-2026-00012 that is registered with the Minder, when its reminder fires, then it goes to staff as a notification and Client B gets no email and no message.
  - Failure state: given the Conductor created a reminder for a record that is later deleted, when the fire time arrives, then the reminder is skipped (AG-13-14).
  - Failure state: given the Minder created a reminder for Client I and her email address bounces, when the reminder fires, then Client I gets the in-app copy, the reminder shows as `Failed` in her reminders lane, and nobody else is told (AG13-D15(1)).
  - Given Maple imports Client B's file (AG-18) with a key date that is already past, when the import runs, then the date is saved marked "expired before import" and no reminder is created for it.
  - AI OFF: same results (no AI step).
- **12. Edge cases.** Reminder created by the Conductor for a record later deleted → skip-if-stale; no orphaned nag (AG-13-14). An imported date in the past → marked "expired before import", no reminder (AG-18). A Conductor call that names the client as a recipient → the client gets nothing; the client part is dropped, staff still get the reminder, and the skip is logged (rule 6a, AG13-D8(2)). The email of a reminder the Conductor or the Minder created bounces → the staff member it was for sees it as `Failed` in their own reminders lane; nobody else is told (AG13-D15(1)). **Clicks:** removes the manual "Remind me…" for every record a firm rule covers; adds none.
- **13. Non-goals.** No client as a recipient of a reminder that the Conductor or the Minder creates. No automatic client message from AG-13; those are the firm's Automatic messages rows (AG-12). No workflow rule logic in AG-13. No reminder persistence in the Conductor. No second reminder table or queue. Standard deadlines are not built here: they are registered with the Minder (AG-11-47). No import rules here; AG-18 is their home.
- **14. Mode.** HARDEN (worker, tenancy).
<!-- src: 141, 332, 341, 346, 348, 442-446, 465-466, 502, 508, 615, 626, 676, 681, 783, 909, 935 -->

#### AG-13-72 — "Remind me if no reply"      Decision: AG16-36, AG16-40, AG16-51, AG16-54 #14, AG16-75, AG16-76, AG13-D4, AG13-D14, AG10-D5(4), AG10-D18(7)   Status: Not built

- **1. Outcome.** A person who sends an email can be reminded on the home screen if the client has not replied.
- **2. Why.** Clients are chased by hand today. The reminder follows the person's own send (the nudge pattern of Front, HubSpot and Gmail, AG16-36).
- **3. Where.** The reminder record of this chapter: one record type, a new kind. The composer option is placed by AG-10. The item shows in the home-screen section "Waiting on us / No reply" (AG-11-115). NEW: no reminder code exists in `ERv2-sanitized` (C6.3).
- **4. Engine.** Rules. Doer: Reminder. No AI step; it works with AI off.
- **5. Rules.** Example: Client C emails Client B on Mon 16 Nov 2026 and picks 3 days. From Thu 19 Nov the home screen shows "No reply from Client B · 3 days". A reply on Wed 18 Nov → the item never shows. A reply on Thursday → the item disappears.
  1. In the composer, "Remind me if no reply" is off until the person turns it on. The choices are 3 days (default), 7 days, or a date.
  2. Due date = the send date + N calendar days, or the chosen date. From the start of the due date in the sender's office time zone, the item shows if no reply has arrived. Sent Mon 16 Nov, 3 days → shows from the start of Thu 19 Nov.
  3. A reply is any inbound message in the conversation the sent message went into, on any channel (email, WhatsApp or portal chat), received after the send, except an automatic reply (AG10-D18(7)). An automatic reply is one marked `Auto-Submitted` (RFC 3834). It does not count as a reply and does not clear the item (AG13-D4, AG10-D5(4)). Client C emails Client B on Mon 16 Nov and Client B answers by WhatsApp on Tue 17 Nov → the item never shows. Client B's out-of-office reply arrives → the item still shows. The conversation and its channels are AG-10's (AG-10-16, AG-10-79).
  4. The item reads "No reply from [client] · N days", where N is the days since the send: "No reply from Client B · 3 days". It clears itself when a reply arrives.
  5. "No reply needed" clears the item in one click, on the item and on the email (AG13-D4). The clear is recorded: cleared by holds the value `NO_REPLY_NEEDED`, and an audit entry is written. On Thu 19 Nov Client C clicks "No reply needed" on the item → the item is cleared, and the record shows that a person cleared it.
  6. No other alert is sent.
  7. It is a staff reminder, not a client email, and is never copied.
  > **BR-22** (copied from Part C1): <!-- br:BR-22 -->A reminder emailed to the client is one that a person created (recipient scope Client or Both, channel Email or Both). It is sent through AG-10's single send path (AG-10 BR-1) and its consent gate (AG-10-22). It is an email a person writes. On a case it is copied like any email a staff member writes on that case (CC-8, AG13-D7); the home of the copy rule is AG-10-89, and AG-13 adds no copy rule of its own. When the person writes the reminder on a case, the case's copy list is shown as Cc chips, pre-filled, and the person may remove any chip for this reminder. A reminder on a record with no case is not copied (AG-10-89). A reminder that the Conductor creates, or that the Minder creates for a standard deadline, goes to staff only, as a notification, and never emails or messages the client (AG13-D5). Reminders and notifications to staff (the assigned user's part of a reminder, `note-mention`, `reminder-fired`, the orphaned-deadline notice, "Remind me if no reply", reminders from the Conductor or the Minder) are not client emails and are never copied.<!-- /br -->
  8. This card is the home of "Remind me if no reply": the record, its states and how it clears. AG-10-79 holds the button on the email and points here (AG13-D14).
- **6. States.** Waiting → Due (shown) → Cleared (by a reply, or by "No reply needed"). Waiting → Cleared (by a reply before the due date, or by "No reply needed"). AG-13 does not map these states to `Reminder.status`.
- **7. Data.** Reminder (`Reminder`, C3.5):
  - kind (`kind`: the value `NO_REPLY_WATCH`; written `Reminder.kind = NO_REPLY_WATCH`).
  - watched thread (`watchThreadId?`: reference; it points to the thread or conversation the message went into, whatever its channel); watch sent at (`watchSentAt?`: date-time); watch due at (`watchDueAt?`: date-time).
  - cleared at (`clearedAt?`: date-time); cleared by (`clearedBy?`: `REPLY` for a reply on any channel, or `NO_REPLY_NEEDED` for the manual clear by "No reply needed"; AG13-D4, AG10-D18(7)). The meaning of the two values is fixed; the backend lead may adjust the spelling of `NO_REPLY_NEEDED`.
  - Existing reminder fields: the recipient is the sender; the host record is the record the thread is filed to.
  - Tenant boundary: `firm_id`. Retention: AG-13 states none.
- **8. Access.** `agent/reminder:create` (not in the code catalogue today, C6.3). The item is shown only to the person who set it.
- **9. Events.** Audit entries "no-reply reminder set" and "cleared by reply", and an entry for the manual clear by "No reply needed" (AG13-D4). AG-13 does not name the entry for the manual clear; the backend lead names it. A timeline line on the record.
- **10. Safety.** Quiet by default (AG16-42): a home-screen item only, with no email and no in-app notification (AG16-54 #14; AG-11 §13 Q50). It reminds the person only and sends nothing to the client (AG16-75).
  **Person decides:** whether to turn it on (off by default, also on the message opened by "Tell the client", AG-10-73), and what to do when it shows. A deactivated sender's reminder is dropped (BR-15).
  > **BR-15** (copied from Part C1): <!-- br:BR-15 -->An `@mention` resolves only to users of the same firm. A cross-tenant mention is impossible. The picker offers only active staff who can see the record; suspended people are not offered; a mention never grants access to a record (AG13-D12). Deactivated users are never offered, mentioned or notified (AG-13-64).<!-- /br -->
  **Duplicate beats a miss (AG16-60):** AG-13 states no rule for this card. An automatic reply does not clear the item, so the item stays visible.
- **11. Tests.**
  - Given an email sent on Mon 16 Nov 2026 with 3 days and no reply, when Thu 19 Nov starts, then the sender's home screen shows "No reply from Client B · 3 days".
  - Given a reply on Wed 18 Nov, then no item ever shows.
  - Given an email sent on Mon 16 Nov 2026 and the client answers by WhatsApp on Tue 17 Nov, then no item ever shows and `clearedBy` holds `REPLY` (AG10-D18(7)).
  - Given an automatic reply (marked `Auto-Submitted`) from the client on Tue 17 Nov, then the item still shows on Thu 19 Nov.
  - Given the item "No reply from Client B · 3 days" shows on Thu 19 Nov 2026, when Client C clicks "No reply needed", then the item is cleared in one click, `clearedAt` is set, `clearedBy` holds `NO_REPLY_NEEDED`, and an audit entry records the manual clear (AG13-D4).
  - Failure state: given a sender without `agent/reminder:create`, then the option is not offered.
  - AI OFF: same results (no AI step).
- **12. Edge cases.**
  - Chosen date in the past → refused with "Pick a future date".
  - Thread deleted or un-filed → the reminder stays on the thread.
  - Out-of-office and other automatic replies → do not count as a reply (AG13-D4).
  - **Clicks:** one optional tick when sending, off by default; none added otherwise.
- **13. Non-goals.** No automatic follow-up email. No repeat reminders. No firm setting.
- **14. Mode.** THIN SLICE.
<!-- src: 43, 46-48, 50, 52, 56, 58-59, 86, 122, 133, 522, 581-605, 623, 630, 676, 924 -->

---

## Chapter 6 — Timeline

### What you build

This chapter builds the timeline: one feed per record that tells the whole story of that record. The feed is typed, filterable and newest first. It shows notes added, tasks created and completed, reminders set and fired, calls logged (Dialer), emails and messages sent and received (Mailer, Messenger), documents requested, uploaded and approved, stage changes, assessments run, appointments, payment and e-sign events, time entries, and field changes taken from the audit stream. The timeline is built at read time from the records that other modules already write. It writes nothing of its own. A page is read with one cursor, `{occurredAt, sourceType, sourceId}`. A list of sources (the source registry) says which records appear. The client portal shows only the client-visible part of the same feed. Build order: the timeline read first (AG-13-30), then the source registry (AG-13-34), the cursor (AG-13-31), the filters (AG-13-32), and last the portal timeline (AG-13-33).

Depends on: Chapter 1 (the attach model `(entityType, entityId)` and the visibility check AG-13-67). Chapters 2, 4, 5 and 8 write the tasks, notes, reminders and time entries that the timeline reads. Chapter 7 gives the audit-derived field changes. Other epics: AG-07 (the shared visibility check AG-7-88; AG-7-90 for items on a person); AG-10 (AG-10-20 and AG-10-21 point here: there is one timeline per record, its home is AG-13, and AG-10's message history is a filtered view of it; `BUILD-PLAN_v1.2_2026-11-15.md:282`, D-7 / Ruling 4); the modules that own `Call`, `Communication` and `Document` (C3.10); AG-2 §7 (the same timeline choice); AG-18 (the home of the import rules: imported notes and history show on the timeline marked "imported" and historical, AG-13-30). Pending outside AG-13: the client portal (build-plan package J6) must exist before AG-13-33 can show anything; which items are right to show a client by convention is with the immigration subject-matter expert (Part D, D7.4).

### The Client E family here

Client C opens case C-2026-00012 on Mon 16 Nov 2026. The Activity tab shows the story of the case since Thu 5 Nov 2026, newest first: the note Client C wrote on Mon 9 Nov, the task "Collect documents", Client A's marriage certificate uploaded, a 90-minute time entry, and a stage change. Client C clicks the "Documents" chip and sees only the document lines. He scrolls down and the next page loads; no line is shown twice and no line is missed. Client I cannot open this case, so for her its timeline is not found. Client B opens the portal and sees only the items marked for the client. Client C's internal note about a risk is not there.

### Screens

- Activity / Timeline tab on every entity: typed filter chips, an author filter, a date range, and infinite scroll through the composite cursor.
- Portal timeline: the client-visible subset.
- No screen ever loads everything. Every read is one page behind the cursor.

### Data flow

1. A person opens the Activity / Timeline tab of a record.
2. The server checks that the person may see the record (AG-13-67).
3. The server reads each registered typed source for `(firm_id, entityType, entityId)`. Each source read is bounded by the cursor window.
4. The server merge-sorts the results by `{occurredAt, sourceType, sourceId}`.
5. The server returns one page and the next cursor.
6. A presenter renders each line for its source and for the reader's locale.
7. Nothing is written. The timeline is a pure read projection.

### What is built today

- No timeline or activity-feed code exists, and no `agent/timeline:list` key exists (C6.3; C6.4 rows AG-13-30 to AG-13-34).
- The frontend has a mock timeline screen on an in-memory store that resets on reload (`ERv2-frontend/src/features/tasker/tasker-store.ts:1-6`; C6.2).
- One future source exists as a table: `Note`, attached by `entity_type` + `entity_id` with `firm_id` (`apps/api/prisma/models/firm-records.prisma:77-92`; C6.2). It has no visibility flag (C6.3).
- No task, reminder or time-entry table exists yet (C6.3), so those sources arrive with Chapters 2, 5 and 8.

### Cards in build order

#### AG-13-30 — One timeline per record      Decision: SA6-D6(a), BUILD-39, AG18-D3, AG18-D6, AG18-D10(j), AG10-D1   Status: Not built

- **1. Outcome.** Any staff member who may see a record gets one feed that shows everything that happened to it, newest first.
- **2. Why.** The timeline is the "golden thread". It is the most valuable read surface for a case officer who picks up a colleague's file, and for a manager who reviews what happened. A regulated profession needs every touch to be reconstructable, and the timeline gives that record without sending anyone to the raw audit viewer. The licensed user wants advice shown on the timeline and in the audit trail under their own name. Reading at request time avoids a fan-out table that multiplies writes, and it avoids the drift between two write paths that a stored feed brings; this holds at the volumes of the demo and of an ordinary firm. The typed sources are already indexed by `(firm_id, entityType, entityId, occurredAt)`. This is the same choice as the AG-2 §7 timeline decision.
- **3. Where.** NEW: a timeline read service in AG-13 and the Activity / Timeline tab on every entity. Existing code: none (C6.4: no code found; C6.3). Mock screen only: `ERv2-frontend/src/features/tasker/tasker-store.ts:1-6`.
- **4. Engine.** Rules. Doer: none. No AI step; identical with AI off.
- **5. Rules.** Example: Client C opens the Activity tab of C-2026-00012 on Mon 16 Nov 2026. He sees his note of Mon 9 Nov, the task "Collect documents", Client A's uploaded marriage certificate and a 90-minute time entry in one feed, newest first.
  1. Every record has one timeline. It is a unified, reverse-chronological, typed and filterable feed of everything that happened to that entity. Client C opens Client B's client record → he sees that record's one feed.
  2. The feed covers: notes added; tasks created and completed; reminders set and fired; calls logged (Dialer); emails and messages sent and received (Mailer, Messenger); documents requested, uploaded and approved; stage changes; assessments run; appointments; payment and e-sign events; time entries; and field changes (from the audit stream).
  3. The timeline is assembled at read time from the typed cross-cutting sources: `Note`, `Task`, `Reminder`, `Call`, `Communication`, `Document`, `Timer`, plus stage-change and audit events. Each source is ordered by `occurredAt`. Client C's note of Mon 9 Nov is read from the note record → it shows as a note line.
  4. The timeline writes nothing. It is a pure read projection.
  > **BR-16** (copied from Part C1): <!-- br:BR-16 -->The timeline writes nothing. It aggregates typed sources at read time behind the composite cursor. If it is ever promoted to a materialised table, the cursor contract stays identical.<!-- /br -->
  5. The read is for `(firm_id, entityType, entityId)`. A read never crosses firms.
  > **BR-1** (copied from Part C1): <!-- br:BR-1 -->Every cross-cutting record (Task, Subtask, Reminder, Note, Timer, Activity, Audit) is keyed by `(entityType, entityId)` and is also stamped with `firm_id`. Isolation never depends on the join to the host record. `entityType` is a controlled value that can be extended by configuration.<!-- /br -->
  6. The aggregation returns an item only if the viewer may see the entity the timeline belongs to. Each typed source also applies the visibility of its own record (AG-13-67). A timeline on a case the user cannot see is not found. Client I cannot open C-2026-00012 → its timeline is not found for her.
  > **BR-21** (copied from Part C1): <!-- br:BR-21 -->A cross-cutting record attached to a client or case is visible only to users who can see that client or case (AG-7-88). There is one exception: the assignee of a task sees that task and its title, with the parent shown as "restricted", and can complete it (AG-13-67). A record attached to a person (context lead, prospect or case) is visible as AG-7-90 decides (AG02-D14(5)). An unattached task is visible by `agent/task:view.own` (own) or `agent/task:view.all` (all). An unassigned task is visible by `agent/task:view.all` or `agent/task:assign`. This is enforced on the server on every path in AG-13-67, and never by hiding rows in the client.<!-- /br -->
  7. There is one timeline, and it is the only user-facing feed of what happened. No second write path feeds it, and no other per-entity event feed is built beside it. The audit log (Chapter 7) is a compliance log, not a user-facing story feed.
  8. The three concerns stay apart, one of each: the timeline is "what happened" (a read-time aggregate, user-facing); the audit log is "who did what, provably" (append-only, compliance); the time entry is "effort and money" (distinct).
  9. The timeline also serves as the reconstructable record of every touch, so nobody is forced into the raw audit viewer.
  10. A materialised `ActivityEvent` table is deferred to Release 2, and only if the read cost grows. Read-time aggregation ships now. If the table is ever built, it is an append-only table with the same `ActivityEvent` shape behind the identical cursor contract: a swap, not a redesign. The trigger is a tenant that exceeds the read budget of AG-13-31.
  11. Imported notes and imported history appear on the timeline marked "imported" and historical. The home of the import rules is AG-18 (AG18-D3, AG18-D6, AG18-D10(j)). AG-18 defines the minimal fields for the mark until AG-13 adopts them. Maple imports an old note about Client B → the note shows on Client B's timeline marked "imported".
  12. **General messages (AG10-D1).** An email from a known client with no single open case is stored once on the person as General (AG-10-59); it is never copied. The client's own timeline shows it as General. The timeline of each open case where the person is the client also shows it, marked "General – not filed to a case", with a one-click "File to this case"; once filed it shows on that case only. It does not show on a case where the person is a family member, a worker or a related contact. With no open case it shows on the client file only. Client B has two open cases and writes a general question → both case timelines show the line marked "General – not filed to a case"; Client C clicks "File to this case" on C-2026-00012 → it shows there only. The filing rule is AG-10-10 and AG-10-59; AG-13 holds only this read rule.
  13. **Imported message dates.** An imported message takes its original date (`originalAt`) on the timeline, and the fields that mark it are defined in AG-10-53 (AG18-D20(4)); AG-13 decides nothing for it. A message the firm sends or receives is listed with its opt-out or "not copied" note as AG-10 holds it; AG-13 adds no rule.
  14. **One filter set for every timeline** *(new, batch 5 (30 Nov) — AG02-D62)*. AG-13 owns the one set of timeline filters. Every epic that shows a timeline (the person screen of AG-02, the client screen and the case of AG-07, AG-10 and AG-09) uses it and keeps no list of its own. The set: (a) **Type**, 13 types: Calls, Emails, Messages, Notes, Tasks, Reminders, Documents, Stage changes, Assessments, Appointments, Retainer & payments, Automation, and Changes (the audited field edits, such as owner, value and labels) *(changed batch 6 (30 Nov) — AG02-D67; was 12 types)*; (b) **Item**, the lead, prospect or case tag (on a person screen); (c) under **Filters**: channel, direction, author and date range. Active filters show as chips. A filtered read follows AG-13-32. The older list in AG-13-32 (notes / tasks / comms / documents / system) is replaced by this one.
- **6. States.** None. The timeline has no state of its own.
- **7. Data.** No new table. The read shape is the activity event (`ActivityEvent`, C3.9); it is not necessarily a table:
  - occurred at (`occurredAt`: date-time);
  - source type (`sourceType`: note / task / reminder / call / comm / document / timer / stage / audit);
  - source id (`sourceId`: reference);
  - firm (`firm_id`: reference; tenant key);
  - host type (`entityType`) and host id (`entityId`: reference);
  - actor (`actorUserId?`: reference);
  - summary (`summary`: text from a per-locale presenter);
  - visibility (`visibility`; it drives the portal filter);
  - deep link (`deepLink`: link).
  - The "imported" and historical mark of an imported item: AG-13 names no field; AG-18 owns the note fields (AG-18 §7) and AG-10-53 owns the message fields.
  - Tenant boundary `firm_id`. Retention: none of its own; it writes nothing.
- **8. Access.** `agent/timeline:list`, only for an entity the user can see (AG-13-67). The parent's visibility check is the AG-07 shared-core check (AG-7-88), and AG-7-90 for items on a person. Default roles (seeded by SA-06, the home of seeding): Owner, Admin, Case Manager, Case Officer and Read-only (not Billing / Finance).
- **9. Events.** None. The timeline writes no audit entry and emits no domain event. It reads the records that tasks, reminders, notes and time entries write.
- **10. Safety.** Visibility is enforced on the server on every read, never by hiding rows in the client. Isolation never depends on the join to the host; every row read carries `firm_id` with row-level security (C5.3).
  **Person decides:** nothing. The timeline shows what happened; it changes nothing.
  **Duplicate beats a miss (AG16-60):** no line is merged or hidden to remove a repeat. A line is left out only when the viewer may not see its record.
- **11. Tests.**
  - Given an entity with hundreds of mixed events (notes / tasks / calls / docs / timer), When I open its timeline, Then I see a typed feed, newest first, paginated by `{occurredAt, sourceType, sourceId}`. Two events with the same timestamp never skip or duplicate across pages. The first load does not fetch the full history. (US-8)
  - Given all required subtasks are done, When I complete the parent, Then `completedAt` and `completedBy` are stamped, the timeline shows it, and the linked Conductor sequence advances. (US-2; the timeline part)
  - Given I log a billable time entry (90 min at a rate) on a case, When saved, Then the entry appears on the case timeline. (US-12; the timeline part)
  - Given Client C opens the Activity tab of a person, then the Type filter offers the 13 types, the Item filter offers the lead, prospect and case tags, and the Filters panel offers channel, direction, author and date range *(new, batch 5 (30 Nov) — AG02-D62)*.
  - Failure state: Given Client I cannot see C-2026-00012, When she requests its timeline, Then it is not found.
  - Given Client C reads the timeline of C-2026-00012, Then no row is written anywhere.
  - Given Maple imported an old note about Client B (AG-18), When Client C opens Client B's timeline, Then the note shows marked "imported" and historical.
  - Given Client B (client) has two open cases and a General email, When Client C opens either case timeline, Then the email shows marked "General – not filed to a case" with "File to this case"; given Client C files it to C-2026-00012, Then it shows on that case only (AG10-D1).
  - Failure state: given a General email from Client B and a case where Client B is a family member, When Client C opens that case timeline, Then the email does not show (AG10-D1).
  - AI OFF: same results (no AI step).
- **12. Edge cases.** A task assigned to a user who cannot open its client or case → the task does not appear on the parent's own tabs or timeline for this user (AG-13-67). An imported note or history item → shown marked "imported" and historical (AG-18). **Clicks:** none added or removed.
- **13. Non-goals.** No import rules here; AG-18 is their home. No materialised `ActivityEvent` table in Release 1. No write path into the timeline. No second per-entity feed beside it. The timeline does not replace the audit log.
- **14. Mode.** HARDEN (tenancy and record visibility on every read).
<!-- src: 99, 180-212, 259, 278, 325, 348, 372, 374-380, 386, 391, 427, 433, 436, 482, 609, 624, 629, 680, 696, 718-719, 735, 768, 808, 820, 829, 834, 907, 930 -->

#### AG-13-34 — Source registry: a new source appears by configuration      Decision: BUILD-39, AG09-D2(9), AG09-D18(5)   Status: Not built

- **1. Outcome.** A developer adds a new kind of record to the timeline by registering it, with no change to the timeline code.
- **2. Why.** The timeline does not invent events. It reads the typed records that each Doer or module already writes. New attachable hosts and new timeline sources are configuration, not migrations, so one pattern scales to Client, Document, SQR and Invoice without touching the cross-cutting schemas (C5.2).
- **3. Where.** NEW: the source registry and one presenter per source, in the AG-13 timeline service. Existing code: none (C6.4: no code found). The entity-type registry at `packages/contracts/src/schemas/entity-type.ts:124-252` lists host types for the note write; it is not a timeline source registry (C6.2).
- **4. Engine.** Rules. Doer: none. No AI step; identical with AI off.
- **5. Rules.** Example: a time entry of 90 minutes on C-2026-00012 is a typed record with `(entityType, entityId, occurredAt)`. Its source is registered, so it shows on the case timeline as an effort event.
  1. The timeline reads only registered sources. The registry of sources can be extended by configuration.
  2. A new Doer that writes a typed record with `(entityType, entityId, occurredAt)` appears on the timeline automatically, with no timeline code change. A new source is registered → its records show on the next read.
  3. A source that is not registered does not appear. This is fail-safe, not fail-noisy: no error is raised.
  4. Each source has a presenter. The presenter renders the icon, the verb, the summary line and the deep link.
  5. The source types are: note, task, reminder, call, comm, document, timer, stage, audit (`sourceType`, C3.9). `Call`, `Communication` and `Document` are defined in other modules and are timeline sources (C3.10).
  6. Time entries appear on the timeline as effort events.
  > **BR-17** (copied from Part C1): <!-- br:BR-17 -->Time entries are effort and money records, separate from Tasks and from the Activity feed. Billing semantics live in AG-6. Time entries are stamped with the tenant key and appear on the timeline as effort events.<!-- /br -->
  7. The earlier codebase (V1.5; C6.5) kept case activity in two legacy tables, `caseActivityLog` and `corporateCaseActivityLog`, filled by the `case-activity-logger` middleware for cases only. Any of those historical rows that are still valuable are migrated in as timeline sources. The middleware is retired. The dead `activity-log` module, whose `log()` writes nothing, is deleted and not rebuilt (Part D, D8.1).
  8. The `document` source is read from the document records at read time. AG-09 sends AG-13 no event (AG-9-75 rule 13; BUILD-39). Its entries are: requested, uploaded, received, accepted, needs replacing, new version, part replaced or removed, and quarantined. A moved document shows "A document was moved to another record by Client C" on the source record, without the target name (AG09-D2(9)). Which entries the client sees is AG-13-33.
- **6. States.** None.
- **7. Data.** No new table. The registry is configuration; AG-13 names no fields for it. A registered source must give `entityType`, `entityId` and `occurredAt`, and carries `firm_id` (C3.1). Tenant boundary `firm_id`. Retention: AG-13 states none.
- **8. Access.** None of its own. Reads go through `agent/timeline:list` (AG-13-30). AG-13 names no key for changing the registry.
- **9. Events.** None.
- **10. Safety.** A source that is not registered is left out silently, so a faulty source cannot break the feed. Each source still applies the visibility of its own record (AG-13-30 rule 6).
  **Person decides:** nothing.
  **Duplicate beats a miss (AG16-60):** the registry removes no line as a repeat. A record of a registered source always shows to a viewer who may see it.
- **11. Tests.**
  - Given a new source is registered and writes a record with `(entityType, entityId, occurredAt)` on C-2026-00012, When Client C opens the timeline, Then the record shows, and no timeline code was changed.
  - Failure state: Given a source that is not registered writes a record, When Client C opens the timeline, Then the record does not show and no error is raised.
  - Given Client C logs 90 minutes on C-2026-00012, Then the entry shows on the case timeline as an effort event.
  - AI OFF: same results (no AI step).
- **12. Edge cases.** A new Doer adds a source → it appears on the timeline through the registry without a timeline code change; an unregistered source does not appear (fail-safe, not fail-noisy). **Clicks:** none added or removed.
- **13. Non-goals.** No hardcoded list of models to watch. No migration to add a source. No rebuild of the `activity-log` or `case-activity-logger` modules.
- **14. Mode.** THIN SLICE.
<!-- src: 380, 382, 417, 419, 423, 425-436, 486, 625, 680, 681, 778, 827, 886, 906 -->

#### AG-13-31 — Composite keyset cursor      Decision: None   Status: Not built

- **1. Outcome.** A reader pages through a long timeline without a missed line, a repeated line or a slow first load.
- **2. Why.** Sources share timestamps. Two events can have the same `occurredAt`, and a cursor on time alone would skip or repeat one of them at a page edge. A full-history fetch does not stay fast on a large record.
- **3. Where.** NEW: the cursor contract of the AG-13 timeline read, used by the Activity / Timeline tab (infinite scroll). Existing code: none (C6.4: no code found).
- **4. Engine.** Rules. Doer: none. No AI step; identical with AI off.
- **5. Rules.** Example: a note and a document upload on C-2026-00012 both have `occurredAt` 10:15 on Tue 10 Nov 2026. The note is the last line of page 1. Page 2 starts with the document upload. Neither is shown twice and neither is missed.
  1. The cursor is composite: `{occurredAt, sourceType, sourceId}`. It gives stable keyset pagination across sources.
  2. Equal timestamps are tie-broken by `sourceType`, then by `sourceId`, so equal timestamps never skip or duplicate across page edges.
  3. The timeline is always cursor-paginated. There is never a full-history fetch, and the first load does not fetch the full history.
  4. Each source read is bounded by the cursor window. The default page is ≤ 50. The merge-sort is over a small, bounded set. The response is one page and the next cursor.
  5. Read budget: p95 ≤ 300 ms, even on large entities. All lists and feeds are paginated (C5.4).
  6. The composite index `(firm_id, entityType, entityId, occurredAt)` is on every cross-cutting table. It makes "this entity's timeline, newest first" one covering scan.
  7. If the timeline is ever promoted to a materialised table, the cursor contract stays identical (AG-13-30 rule 10).
  > **BR-16** (copied from Part C1): <!-- br:BR-16 -->The timeline writes nothing. It aggregates typed sources at read time behind the composite cursor. If it is ever promoted to a materialised table, the cursor contract stays identical.<!-- /br -->
  8. The cursor and the page size are checked by schema before the read runs (C5.1).
- **6. States.** None.
- **7. Data.** No new entity. Request input: the cursor, made of occurred at (`occurredAt`: date-time), source type (`sourceType`) and source id (`sourceId`: reference). Index: `(firm_id, entityType, entityId, occurredAt)` (C3.1). Tenant boundary `firm_id`. Retention: none.
- **8. Access.** `agent/timeline:list` (AG-13-30).
- **9. Events.** None.
- **10. Safety.** No unbounded fetch exists. A page never holds a line the viewer may not see (AG-13-30 rule 6).
  **Person decides:** nothing.
  **Duplicate beats a miss (AG16-60):** not applicable to paging; the tie-break exists so that no line is missed at a page edge.
- **11. Tests.**
  - Given an entity with hundreds of mixed events (notes / tasks / calls / docs / timer), When I open its timeline, Then I see a typed feed, newest first, paginated by `{occurredAt, sourceType, sourceId}`. Two events with the same timestamp never skip or duplicate across pages. The first load does not fetch the full history. (US-8)
  - Failure state: Given a request with a malformed cursor, When it is sent, Then it is rejected by schema and nothing is read.
  - AI OFF: same results (no AI step).
- **12. Edge cases.**
  - Timeline equal-timestamp boundary → the composite cursor tie-breaks by `sourceType` then `sourceId`; no skip and no duplicate across page edges.
  - Timeline at scale → always cursor-paginated; never a full-history fetch.
  - **Clicks:** none added or removed.
- **13. Non-goals.** No offset paging. No "load everything" request. No materialised table in Release 1.
- **14. Mode.** THIN SLICE.
<!-- src: 299, 378, 389, 391, 483, 624, 680, 719, 777, 785, 841, 843, 846 -->

#### AG-13-32 — Typed filters and per-locale presenters      Decision: AG13-D14   Status: Not built

- **1. Outcome.** A reader narrows the timeline to one kind of event, one author or one date range in one click, and reads each line in their own language.
- **2. Why.** The timeline is typed and filterable, not a wall of text. "Show me only what the client saw" or "only document events this month" is one click.
- **3. Where.** NEW: filter inputs on the AG-13 timeline read, and the filter chips, author filter and date range on the Activity / Timeline tab. NEW: one presenter per source with labels per locale. Existing code: none (C6.4: no code found).
- **4. Engine.** Rules. Doer: none. No AI step; identical with AI off.
- **5. Rules.** Example: Client C clicks the "Documents" chip on the timeline of C-2026-00012. Only document-source events show, such as Client A's marriage certificate uploaded.
  1. The timeline can be filtered by type, using the 13 types, the Item tag, and channel, direction, author and date range set in AG-13-30 rule 14 *(changed batch 5 (30 Nov) — AG02-D62; replaces notes / tasks / comms / documents / system)*. "Documents" chosen → only document-source events show.
  2. The timeline can be filtered by author (under Filters, rule 1). Author = Client C → only Client C's events show.
  3. The timeline can be filtered by date range. 1 Nov to 30 Nov 2026 → only events of that month show.
  4. Each filter is one click on the Activity / Timeline tab: typed filter chips, an author filter and a date range.
  5. A filtered read uses the same cursor and the same visibility rules as an unfiltered read (AG-13-30, AG-13-31).
  6. Each source has a presenter with labels per locale. Presenters are built translation-ready. Release 1 shows English (AG16-88). Presenters are pure: they read and render, and change nothing.
  7. Every filter input is checked by schema before the read runs (C5.1).
- **6. States.** None.
- **7. Data.** No new entity. Request inputs: source type, author and date range; AG-13 gives no code names for them. The line text is the summary (`summary`: text from a per-locale presenter, C3.9). Tenant boundary `firm_id`. Retention: none.
- **8. Access.** `agent/timeline:list` (AG-13-30).
- **9. Events.** None.
- **10. Safety.** A filter only narrows what the viewer may already see. It never widens it.
  **Person decides:** which filter to apply.
  **Duplicate beats a miss (AG16-60):** a filter hides lines only while it is on. No line is removed.
- **11. Tests.**
  - Given I filter to "documents only", When applied, Then only document-source events show. (US-8)
  - Given Client C filters by author Client C and the date range 1 Nov to 30 Nov 2026, Then only Client C's events of that month show.
  - Failure state: Given a filter value that is not a known source type, When it is sent, Then it is rejected by schema with a clear message and nothing is read.
  - AI OFF: same results (no AI step).
- **12. Edge cases.** AG-13 states none for filters. **Clicks:** one click applies a filter; none removed.
- **13. Non-goals.** No free-text search of the timeline is named in AG-13. No saved filter views. The wording of system copy in French is confirmed by the immigration subject-matter expert (Part D, D7.4).
- **14. Mode.** THIN SLICE.
<!-- src: 266, 382, 385, 389, 391, 484, 680, 720, 785, 831, 838, 843, 879, 935 -->

#### AG-13-33 — Portal timeline shows client-visible items only      Decision: AG13-D14   Status: Not built

- **1. Outcome.** The client sees, in the portal, only the timeline items that the firm meant for them.
- **2. Why.** The client wants to see the status notes and tasks the firm shared, and never the firm's internal notes. The wall between internal and client that protects notes must hold for the whole feed.
- **3. Where.** NEW: a client-facing timeline read in AG-13 with a server-side filter, shown on the portal timeline. Build-plan package J6. Existing code: none (C6.4: no code found). `Note` has no visibility column today (`apps/api/prisma/models/firm-records.prisma:77-92`; C6.3).
- **4. Engine.** Rules. Doer: none. No AI step; identical with AI off.
- **5. Rules.** Example: Client C writes an internal note about a risk on C-2026-00012 and a client-visible status note. Client B opens the portal timeline. He sees the status note. The risk note is not there.
  1. The client portal's timeline shows only client-visible items: client-visible notes, shared documents and appointments.
  2. This is the same internal / client wall as notes, applied to the whole feed.
  3. The filter runs on the server. The visibility value of each activity event (`visibility`) drives the portal filter. A client path can only return `client-visible` items.
  > **BR-4** (copied from Part C1): <!-- br:BR-4 -->`internal-only` is the default. `client-visible` is a deliberate, audited and badged action. Portal and client reads return only `client-visible` notes and timeline items, filtered on the server. An internal note can never be exposed by a client-facing path.<!-- /br -->
  4. An internal note is absent from the portal timeline, and any attempt to fetch it through a client path returns nothing.
  5. When a client-visible note is deleted or made internal, the portal shows the client nothing in its place (AG-13-70).
  6. The portal timeline is cursor-paginated like every timeline read (AG-13-31).
  7. A government or delivery step shows the firm's renamed client name (SA1-X8, home SA-01).
- **6. States.** None.
- **7. Data.** No new entity. The portal filter reads visibility (`visibility`) on the activity event (`ActivityEvent`, C3.9). For a note the value comes from the note's visibility (`visibility`: `internal-only` (default) / `client-visible`, C3.6). Tenant boundary `firm_id`. Retention: none.
- **8. Access.** No staff key. The client's access follows CP-01 and AG-15. The client is read-restricted: the portal returns only `client-visible` items. `agent/note:share-with-client` is the key that marks a note `client-visible` (Chapter 4).
- **9. Events.** None from the read. The change of a note's visibility is audited in Chapter 4 (AG-13-21).
- **10. Safety.** The filter is on the server, never in the client. An item with no client-visible mark is not shown. Attachments inherit the visibility of their note, so a client-visible note cannot show an internal-only file (C5.3).
  **Person decides:** which notes are client-visible; a staff member marks each one on purpose.
  **Duplicate beats a miss (AG16-60):** not applied toward the client. An item that is not marked client-visible stays hidden from the client; staff still see every item on the staff timeline.
- **11. Tests.**
  - Given I add a note with `visibility = internal-only`, When the client views their portal timeline or notes, Then that note is absent (filtered on the server), and any attempt to fetch it through a client path returns nothing. (US-5)
  - Given I deliberately mark a status note `client-visible` (with the warning badge), When the client opens the portal, Then they see exactly that note, and the visibility change is audited. (US-5)
  - Failure state: Given Client B requests an internal item by its id through a client path, Then nothing is returned.
  - AI OFF: same results (no AI step).
- **12. Edge cases.** A client-visible note made internal → it stops appearing in the portal from then on. **Clicks:** none added or removed.
- **13. Non-goals.** No internal item on any client path. No "removed" marker shown to the client for a deleted note. Which note and timeline items are right to show a client by convention is not set here; it is confirmed by the immigration subject-matter expert (Part D, D7.4).
- **14. Mode.** HARDEN (client-facing read of personal data; tenancy).
<!-- src: 282, 387, 389, 485, 519, 612, 661, 680, 709-710, 774, 835, 879, 935 -->

---

## Chapter 7 — Audit log

### What you build

This chapter builds the audit log: the firm's proof of who did what, to which record, when, and what changed. Every consequential action writes one entry by itself. An entry can never be changed or deleted, because the database refuses it. Each entry is sealed into a hash chain, and a scheduled verifier flags any broken link to the platform (SA-11-6). The log is read on two planes: holders of `agent/audit:read` read their own firm's whole history, and the Super Admin reads across firms on the control plane (SA-11). Every export is itself an entry. The whole log is kept for 7 years, with no firm setting, and nothing in the product deletes an entry; the home of that rule is SA-11-14. Build order: capture (AG-13-40), append-only (AG-13-41), the hash chain (AG-13-42), the two read planes (AG-13-44), export logging (AG-13-43), then retention (AG-13-45).

Depends on: Chapter 1 (the attach model `(entityType, entityId)` with `firm_id`; the visibility check AG-13-67, which does not apply to the audit viewer). Chapters 2 to 5 and 8 write audit entries through this chapter. Chapter 6 reads field changes from the audit stream. Other epics: SA-06 (the permission names and the firm-wide read, SA6-D10, SA6-D11); SA-11 (the Super Admin audit read and its key, the IP address rules, SA11-D16; the broken-chain alarm and console banner, SA-11-6; the entry fields, SA-11-2; the home of the 7-year keep period, SA-11-14); AG-07 (AG-7-40 writes case audit entries to this log). Pending outside AG-13: AG-13 states none.

### The Client E family here

On Mon 9 Nov 2026 Client C corrects Client D's date of birth on case C-2026-00012. One audit entry is written: actor Client C, the record, the time, and the value before and after. Nobody can edit or delete that entry, not even Client F. On Tue 10 Nov Client F, the Owner, opens the firm audit viewer and reads "Client C changed the date of birth from A to B on 9 Nov 2026". She sees the personal data in full. Client I does not hold `agent/audit:read`, so she cannot open the viewer. Client F exports the firm audit list as a CSV file, and the export is itself a new entry. If a link of the chain ever broke, the platform alarm would sound and the Super Admin console would show a banner. Client F would not be alerted, and the viewer shows no badge (SA-11-6).

### Screens

- Entity audit panel: "history" on a record, for holders of `agent/audit:read`; diff-rendered; filterable by action, actor and date.
- Firm audit viewer: firm-wide and searchable, for holders of `agent/audit:read`.
- Super Admin audit viewer: cross-tenant, on the control plane (SA-11).
- Integrity status: the platform alarm `audit.chain_integrity_failure` and the Super Admin console banner (SA-11-6). The firm viewer shows no integrity badge.
- The audit log is read-only everywhere. There is no edit or delete control, on purpose.

### Data flow

1. A person or the system performs an action.
2. The interceptor or the service captures the actor, the target and, for an UPDATE or DELETE, the state before.
3. It computes the diff and sanitises secrets.
4. It seals the entry: `prevHash` → `entryHash`.
5. It inserts the entry into `FirmAuditEvent` with `firm_id`. INSERT is the only write.
6. The integrity verifier walks the chain on a schedule, apart from the write.
7. Reads are scoped to `firm_id` (tenant plane) or are `global` (Super Admin). They are paginated and diff-rendered.
8. An export is audited as an ordinary export event (`export.egress`).
9. An UPDATE or DELETE on the table is denied by the database.

### What is built today

- An append-only firm audit table with a per-firm hash chain exists: `FirmAuditEvent` (`apps/api/prisma/models/security-governance.prisma:143-170`); grants and forced row-level security at `apps/api/infra/02-rls-policies.sql:1420-1427` (C6.2).
- The chain writer and the verifier exist: `apps/api/src/audit/chain-append.service.ts:141-168`; `apps/api/src/audit/chain-verify.service.ts:103`, `:113` (C6.2). The code names are `entryHash` and `prevHash`.
- Both read planes exist in one controller: `apps/api/src/governance/audit-read.controller.ts:88-111` (firm) and `:114-136` (platform) (C6.2). The audit-log screen calls the firm route (`ERv2-frontend/src/features/tasker/audit-log-page.tsx:14`, `:21`).
- The generic record events hold a digest of the record before and after, not the values (`packages/contracts/src/schemas/audit-event-metadata.ts:360-388`), and have no writer on `dev`; the AG-07 branch writes the values for a client edit (AG13-D9). An entry holds no user agent today (C6.2); adding it is build work (SA-11-2).
- No export of the audit log exists (C6.3); it is build work (AG-13-43).
- The application role cannot change or delete an audit row: `UPDATE` and `DELETE` are revoked (`apps/api/infra/02-rls-policies.sql:1426-1427`). No retention class or firm setting exists for audit rows (`packages/contracts/src/schemas/data-classification.ts:52-58`; C6.2).
- C6.4 status: AG-13-41, AG-13-42 and AG-13-44 Built; AG-13-40, AG-13-43 and AG-13-45 Partly built.

### Cards in build order

#### AG-13-40 — Every consequential action is captured automatically      Decision: AG7-D10, AG13-D9, AG13-D14   Status: Partly built

- **1. Outcome.** The firm gets one audit entry for every consequential action, written without anyone having to remember to log it.
- **2. Why.** Immigration firms are deadline-and-accountability businesses. "Who changed this client's date of birth, and when?" with no answer is a liability. The Owner wants a trail that proves who did what and when. The licensed user wants advice shown in the audit trail under their own name. The log is the firm's evidentiary record under privacy law and regulator scrutiny.
- **3. Where.** The shared audit module. The built audit table is `FirmAuditEvent` (`apps/api/prisma/models/security-governance.prisma:143-170`). Existing code (C6.2, C6.4): each service calls the chain writer itself (`apps/api/src/audit/chain-append.service.ts:87`); the entry shape is at `apps/api/src/audit/audit-entry.schema.ts:30-62` (actor, actor pool and persona, optional subject person, optional target pair `targetEntityType` + `targetEntityId`, request ID, sealed source IP, outcome `SUCCESS`, `DENIED` or `FAILED`); a lint rule requires every new mutating route to reach the chain writer (`eslint-rules/audit-coverage-presence.mjs:1-6`); record events keep a digest before and after (`packages/contracts/src/schemas/audit-event-metadata.ts:360-388`). There is no interceptor and no `@AuditLog` decorator in the code.
- **4. Engine.** Rules. Doer: none. No AI step; identical with AI off.
- **5. Rules.** Example: on Mon 9 Nov 2026 Client C corrects Client D's date of birth on C-2026-00012. One entry is written with actor Client C, the record, the time, Client C's user agent, and the diff "date of birth: A → B". The IP address follows SA-11 (SA11-D16).
  1. The audit log records every consequential action in the firm: create, update and delete of records, with a before→after diff; and security-significant events: login, permission change, export. A view is logged only for document access and download and for an export (SA-11, built catalogue); there is no general view logging. Client C edits a record → one `DATA_CHANGE` entry with action `UPDATE`.
  2. The fields of an entry follow SA-11-2: the actor, the target entity, the timestamp and the user agent, among others. The IP address rules are SA-11's (SA11-D16).
  3. Each service writes its own entries through the chain writer (`apps/api/src/audit/chain-append.service.ts:87`); a build check refuses any route that changes data and writes no entry (`eslint-rules/audit-coverage-presence.mjs`). Events that are not HTTP requests are written the same way. No one has to remember to log: the build fails.
  4. For an UPDATE or a DELETE the state before is captured. On an UPDATE the entry lists each changed field once, with its value before and after. Each record's epic names its audited fields (for a client: AG-7-87 rule 1). A long value is cut and marked as cut. Never stored: secrets (rule 5), passport numbers, bank and card numbers, and message content (SA-11-37). The viewer shows a readable line: "Client C changed date of birth from A to B on 9 Nov 2026", not a raw JSON dump (AG-13-44). After an approved "Delete my data", the entries keep these values for the log's 7 years (SA-11 BR-8, AG-13-45). Built pattern: `data.client_updated` on the AG-07 branch `feat/AG07-ME1-clients` (`apps/api/src/clients/edit/client-edit-audit.ts`; `packages/contracts/src/schemas/audit-event-metadata-party-client.ts`). The fingerprint-only events `record.created`, `record.updated`, `record.deleted` (`packages/contracts/src/schemas/audit-event-metadata.ts:360-388`; no writer on `dev`) are not the pattern.
  5. Secrets are sanitised before the entry is stored: `password`, `hashedRt`, `hash`, tokens and hashes. A diff never leaks a secret. Write-only API keys and tokens stay write-only.
  > **BR-11** (copied from Part C1): <!-- br:BR-11 -->Each audit row is sealed into a hash chain. A periodic verifier flags any broken link to the platform (SA-11-6). Secrets (`password`, tokens, hashes) are never stored in audit payloads; they are sanitised.<!-- /br -->
  6. Failed attempts are logged too. Client I tries an action she has no permission for → one entry records the failed attempt.
  7. Each entry is scoped to its parent entity by `(entityType, entityId)` and is stamped with `firm_id`. The firm is resolved from the user (AG-13 calls this `clientId` resolution; the tenant key is `firm_id`, C3.8).
  > **BR-1** (copied from Part C1): <!-- br:BR-1 -->Every cross-cutting record (Task, Subtask, Reminder, Note, Timer, Activity, Audit) is keyed by `(entityType, entityId)` and is also stamped with `firm_id`. Isolation never depends on the join to the host record. `entityType` is a controlled value that can be extended by configuration.<!-- /br -->
  8. Every mutation of a task, a note or a reminder writes an entry. Edits of a time entry are audited.
  9. The entry is written in the same database transaction as the action, as its last statement (`appendInTx`; every audit write in `apps/api/src` at `dc1f0214d`). An action is never saved without its entry; if the entry cannot be written, the action is not saved either.
  10. Personal data in an entry is never masked, with one exception that AG-13 does not decide: the IP address follows SA-11 (SA11-D16). Anyone allowed to see the audit log sees the rest in full (AG7-D10). Personal data is never written to system logs or traces.
  - **Gap between this rule and the code today**: no user agent on an entry (build work, SA-11-2); no writer on `dev` records the values yet; the AG-07 branch does for a client edit (rule 4, AG13-D9; DEV-TASKS O5); the source IP is sealed (C6.2, C6.4). The capture mechanism (rules 3 and 9) follows the code.
- **6. States.** One state: Sealed. An entry is inserted and never changes (C2.4).
- **7. Data.** The audit entry (`AuditLog`, C3.8):
  - id (`id`: reference);
  - firm (`firm_id`: reference; tenant key);
  - category (`category`: DATA_CHANGE / API_CALL / AUTH_EVENT);
  - action (`action`: CREATE / UPDATE / DELETE / `export.egress` / …); a view is logged only for document access and download and for an export (SA-11);
  - entity type (`entityType`) and entity id (`entityId`: reference);
  - entity name (`entityName?`: text);
  - actor (`actorUserId`: reference);
  - user agent (`userAgent?`: text; SA-11-2);
  - IP address (`ipAddress?`: text); its rules are SA-11's (SA11-D16);
  - changes (`changes`: each changed field once with its value before and after, a long value cut, with secrets sanitised; AG13-D9);
  - previous hash (`prevHash`) and entry hash (`entryHash`);
  - occurred at (`occurredAt`: date-time; immutable; INSERT-only).
  - Tenant boundary `firm_id`. Retention: AG-13-45.
- **8. Access.** The system writes the entry; no permission key writes one. Reading is AG-13-44.
- **9. Events.** Audit entries only. No domain event.
- **10. Safety.** The log records; it never blocks an action. Personal data is never written to system logs or traces. Passport and financial numbers are never put into the content of emails, WhatsApp messages or notifications (C5.3).
  **Person decides:** nothing. The log records what people decided and did.
  **Duplicate beats a miss (AG16-60):** no entry is merged or dropped to remove a repeat. A failed attempt gets its own entry.
- **11. Tests.**
  - Given Client C corrects Client D's date of birth on C-2026-00012, When he saves, Then one entry holds actor Client C, the record, the timestamp, the user agent and the diff from the old value to the new value.
  - Given a record with a `password` field is updated, Then the entry's diff holds no secret.
  - Failure state: Given the audit write fails, When Client C saves a change, Then Client C's change still succeeds and the audit failure is itself logged.
  - Given Client I attempts an action that is denied, Then an entry records the failed attempt.
  - AI OFF: same results (no AI step).
- **12. Edge cases.** Audit write fails mid-action → the action's audit failure is itself logged; the business action's success or failure is unaffected (audit is non-blocking but durable on a best-effort basis). **Clicks:** none added or removed.
- **13. Non-goals.** AG-13 does not decide the IP address: it is masked or revealed as SA-11 rules (SA11-D16). No general view logging. No masking of other personal data in an entry. No `PII_REVEAL` or `UNMASKED_EXPORT` category and no `REVEAL` or `EXPORT_UNMASKED` action (AG7-D10). No audit write on the request path that could slow or fail the business action.
- **14. Mode.** HARDEN (tenancy, PII, async write).
<!-- src: 206-208, 236-239, 256, 260, 278, 280, 395, 397, 408, 413, 423, 489, 499, 609, 619, 679, 779, 837, 844 -->

#### AG-13-41 — Append-only at the database      Decision: AG16-21, AG13-D14   Status: Built

- **1. Outcome.** Nobody, and no code path of the application, can change or delete an audit entry.
- **2. Why.** A compliance log that the application could edit proves nothing. With the block in the database, the application cannot change history: "provably unaltered" in place of "trust us".
- **3. Where.** The firm audit table. Existing code (C6.2, C6.4): table `FirmAuditEvent` (`apps/api/prisma/models/security-governance.prisma:143-170`); row-level security enabled and forced (`apps/api/infra/02-rls-policies.sql:1420-1421`); the policy limits rows to the current firm (`02-rls-policies.sql:1423-1425`); the application role gets `SELECT` and `INSERT` only, with `UPDATE` and `DELETE` revoked (`02-rls-policies.sql:1426-1427`); the tenancy manifest marks the table `appendOnly: true` (`packages/contracts/src/schemas/tenancy-manifest-entries.ts:221`); a gate script `check:audit-immutability` is declared (`apps/api/package.json:73`).
- **4. Engine.** Rules. Doer: none. No AI step; identical with AI off.
- **5. Rules.** Example: Client F sees an audit entry that shows a wrong date of birth for Client B. The entry cannot be changed. She corrects Client B's record. That correction is a new action, and it writes its own new entry. The first entry stays as it was.
  1. The audit log is append-only at the database, not only in application code. The application role has no UPDATE grant and no DELETE grant on `FirmAuditEvent`. An UPDATE on a row → denied by the database.
  2. Row-level security is forced on the table.
  3. An entry is never edited. A correction to a record is a new action, and it writes its own entry. There is no separate "annotate" feature.
  4. No API edits or deletes an audit entry. The audit log is read-only everywhere, and no screen has an edit or delete control.
  5. The audit log is never deletable (AG16-21).
  > **BR-10** (copied from Part C1): <!-- br:BR-10 -->The audit table (`FirmAuditEvent`) is INSERT-only at the database: there is no UPDATE or DELETE grant, and RLS is forced. An entry is never edited. A correction to a record is a new action that writes its own entry. No API edits or deletes an audit entry, and the audit log is never deletable (AG16-21).<!-- /br -->
  6. The table is append-only and partitioned by `firm_id` and time (C5.2).
  - **Gap between this rule and the code today:** none found for the grants and the forced row-level security. The built table is `FirmAuditEvent` (C6.2).
- **6. States.** Sealed (INSERT) → immutable. There is no further move. A correction to a record is a new action with its own entry (C2.4).
- **7. Data.** No new field. The audit entry (`AuditLog`, C3.8): occurred at (`occurredAt`: date-time) is immutable and INSERT-only. Tenant boundary `firm_id`, with row-level security forced. Retention: AG-13-45.
- **8. Access.** No permission key allows an edit or a delete of an audit entry. None exists.
- **9. Events.** None of its own. A correction to a record is a new action, and it writes its own audit entry.
- **10. Safety.** The block is in the database, so a fault in application code cannot change history.
  **Person decides:** nothing.
  **Duplicate beats a miss (AG16-60):** a correction adds an entry and removes none. Staff with `agent/audit:read` see both rows.
- **11. Tests.**
  - Given any attempt (even one at database level by the application role) to UPDATE or DELETE a `FirmAuditEvent` row, When executed, Then it is denied. A correction to a record is a new action with its own entry. (US-9)
  - Given Client F corrects Client B's record, Then the first entry is unchanged and the correction writes a new entry.
  - Failure state: Given any user looks for an edit or delete control or endpoint for an audit entry, Then none exists and nothing changes.
  - AI OFF: same results (no AI step).
- **12. Edge cases.** Attempt to mutate or delete an audit row → denied. **Clicks:** none added or removed.
- **13. Non-goals.** No audit-edit API and no audit-delete API. No separate annotate feature. No edit or delete control on any screen. No soft delete, Undo or Recently deleted for audit entries.
- **14. Mode.** HARDEN (tenancy, destructive actions).
<!-- src: 114, 232, 243, 400, 411, 413, 490, 519, 618, 663, 724, 780, 830, 834, 836 -->

#### AG-13-42 — Tamper-evident hash chain and integrity verifier      Decision: AG13-D14   Status: Built

- **1. Outcome.** The firm can show that the audit log was not altered, and the platform learns when a link of the chain is broken.
- **2. Why.** Append-only stops the application. A hash chain also shows a change made outside the application, or a missing row. It turns "trust us, it is append-only" into "provably unaltered".
- **3. Where.** The audit writer and a scheduled worker job. Existing code (C6.2, C6.4): the writer takes a per-firm advisory lock (`apps/api/src/audit/chain-append.service.ts:126`), reads the chain head (`chain-append.service.ts:141-142`), takes the previous hash or the firm's genesis hash (`chain-append.service.ts:146-147`) and sets `entryHash = sha256Hex(prevHash + canonical entry)` (`chain-append.service.ts:167-168`). Verifier: `apps/api/src/audit/chain-verify.service.ts:103` and `:113`; schedule every hour at minute 30 and weekly on Sunday 04:00 by default (`apps/worker/src/config/env/crons.shape.ts:172-180`, `:189-197`). A broken chain is written as an error log line (`apps/worker/src/jobs/chain-verify.job.ts:80`); the alarm and the console banner (SA-11-6) are build work. The built names are `entryHash` and `prevHash`.
- **4. Engine.** Rules. Doer: none. No AI step; identical with AI off.
- **5. Rules.** Example: the verifier runs and finds a row of Maple Immigration's audit log whose `prevHash` does not match the row before it. The platform raises the alarm `audit.chain_integrity_failure`, and the Super Admin console shows a banner (SA-11-6). Client F, the Owner, is not alerted, and her viewer shows no badge.
  1. Each row stores `entryHash = H(payload ‖ prevHash)`. It chains to the previous row. The chain is per firm, or global with a per-firm partition.
  2. A periodic integrity verifier walks the chain and flags any broken link: a change made outside the application, or a missing row.
  > **BR-11** (copied from Part C1): <!-- br:BR-11 -->Each audit row is sealed into a hash chain. A periodic verifier flags any broken link to the platform (SA-11-6). Secrets (`password`, tokens, hashes) are never stored in audit payloads; they are sanitised.<!-- /br -->
  3. A broken link raises the platform alarm `audit.chain_integrity_failure` and the Super Admin console banner (SA-11-6). The firm Owner is not alerted, and no firm badge is shown.
  4. The firm viewer shows no integrity status. The alarm and the banner are SA-11's.
  5. Verification runs asynchronously on a schedule. It never runs on the write path.
  6. The in-database hash chain and the write-once anchor are built (SA-11). Only an external timestamp authority is not built.
  - **Gap between this rule and the code today:** a broken chain is written as an error log line; C6 reports no platform alarm and no console banner (C6.2). Both are build work (SA-11-6).
- **6. States.** The row has no state beyond Sealed. `Verified` and `Integrity-flagged` are a status of the chain, set by the periodic verifier. They are not a change to a row (C2.4).
- **7. Data.** The audit entry (`AuditLog`, C3.8): previous hash (`prevHash`) and entry hash (`entryHash`). AG-13 names no field for a chain status. Tenant boundary `firm_id`. Retention: AG-13-45.
- **8. Access.** The system seals and verifies. The alarm and the console banner are for the Super Admin (SA-11-6). The firm Owner is not alerted. AG-13 names no permission key for them.
- **9. Events.** The platform alarm `audit.chain_integrity_failure` and the Super Admin console banner (SA-11-6). No alert to the firm Owner.
- **10. Safety.** Verification is apart from the write, so it cannot slow or fail an action. A broken link is always flagged to the platform, never hidden.
  **Person decides:** what to do about a flagged link. The system only flags it.
  **Duplicate beats a miss (AG16-60):** not applicable; a broken link is always flagged.
- **11. Tests.**
  - Given the periodic integrity verifier runs, When a row's `entryHash` / `prevHash` chain is broken, Then the platform alarm `audit.chain_integrity_failure` and the Super Admin console banner are raised with the affected row, and the firm Owner is not alerted. (US-9)
  - Given the verifier runs and every link holds, Then no alarm is raised and no firm badge is shown.
  - Failure state: Given a row is missing from the chain, When the verifier runs, Then the broken link raises the platform alarm.
  - AI OFF: same results (no AI step).
- **12. Edge cases.** AG-13 states none beyond the tests. **Clicks:** none added or removed.
- **13. Non-goals.** No external timestamp authority (not built). No alert to the firm Owner and no firm badge. No verification on the write path.
- **14. Mode.** HARDEN (tenancy, worker job).
<!-- src: 232, 238, 242, 401, 404, 407, 411, 413, 491, 619, 663, 679, 725, 836, 844, 912, 931 -->

#### AG-13-44 — Two read planes: the firm and the Super Admin      Decision: SA6-D10, SA6-D11, SA6-D5, AG13-D14   Status: Built

- **1. Outcome.** An Owner or Admin reads their own firm's whole audit history, and a Super Admin reads across firms for incident forensics.
- **2. Why.** The Owner owns the firm's compliance position and must see the full history. The Super Admin investigates incidents across tenants. The two planes must never blur: the firm plane is bounded by `firm_id`, and the platform plane by an explicit `system/*` permission.
- **3. Where.** The audit read service and three screens: the entity audit panel, the firm audit viewer and the Super Admin audit viewer. Existing code (C6.2, C6.4): firm plane `GET /governance/audit-events` and `GET /governance/audit-events/:id`, guarded by `agent/audit:read` (`apps/api/src/governance/audit-read.controller.ts:88-111`); the firm read is firm-wide, by `firmId` and a cursor, newest first (`apps/api/src/audit/audit-read.service.ts:457-487`); `agent/audit:read` is seeded on the Owner and Admin starter roles (`packages/contracts/src/schemas/role-template.ts:172`, `:279`). Platform plane `GET /governance/firms/:firmId/audit-events` (`audit-read.controller.ts:114-136`); the platform read key is SA-11's (SA11-D16). Build work: the filters by action, actor and date, the search, and the readable change line (AG13-D9); the code today has none of them (`packages/contracts/src/api/routes/audit-read-shared.ts:72-83`). Each platform read first appends its own audit entry to the target firm's chain (`apps/api/src/audit/audit-cross-firm-read.service.ts:78`). Frontend: `ERv2-frontend/src/features/tasker/audit-log-page.tsx:14`, `:21`.
- **4. Engine.** Rules. Doer: none. No AI step; identical with AI off.
- **5. Rules.** Example: Client F, the Owner, opens the firm audit viewer and sees every entry of Maple Immigration, and no entry of any other firm. Client I does not hold `agent/audit:read` and cannot open it.
  1. The audit log is read on two planes. The tenant plane is for holders of `agent/audit:read`. The cross-tenant plane is for the Super Admin, on the control plane. Its key is SA-11's (SA11-D16).
  2. `agent/audit:read` is seeded on Owner and Admin by default. The firm may grant it to any role.
  3. The tenant read is firm-wide for every holder of `agent/audit:read`, and covers their firm only. An audit row about a client or case that the viewer cannot otherwise open stays visible to them. Client F holds the key → she sees an entry about a case she is not on.
  4. The record-visibility check of AG-13-67 does not apply to the audit viewer.
  5. The Super Admin read is cross-tenant (`global`). It is a separate permission, and a Super Admin is never a firm user. No firm user can reach the platform viewer. It is the only path that bypasses `firm_id` scoping, and it is gated by `system/*`.
  > **BR-2** (copied from Part C1): <!-- br:BR-2 -->Every read, write, edit and delete is scoped to the caller's `firm_id`, enforced by row-level security (RLS). An edit or a delete by id alone is forbidden. A cross-tenant read is for the Super Admin only, through `system/*`.<!-- /br -->
  6. Reads are paginated and diff-rendered. The entity audit panel ("history" on a record) is filterable by action, actor and date. The firm audit viewer is firm-wide and searchable.
  7. Personal data is shown in full in the audit viewer to anyone who holds the audit permission. There is no masked view and no reveal step (AG7-D10). The IP address is the one field AG-13 does not decide: it follows SA-11 (SA11-D16).
  8. The audit log is read-only on both planes.
  9. Every audit-read filter is checked by schema before the read runs (C5.1).
  10. The "Access history" view of a document is the entity audit panel filtered to `document.accessed` and `document.downloaded`. The rule is AG-9-32 (AG13-D14(8)(9)).
  - **Gap between this rule and the code today:** the firm read accepts only `limit` and `cursor`, with no filter by action, actor or date and no search (`packages/contracts/src/api/routes/audit-read-shared.ts:72-83`), and returns no rendered diff. This is build work (field 3; C6.2, C6.4).
- **6. States.** None. A read changes nothing.
- **7. Data.** Reads the audit entry (`AuditLog`, C3.8). Request inputs: page cursor and filters by action, actor and date; AG-13 gives no code names for them. Tenant boundary `firm_id` on the tenant plane; the platform plane is the one read that crosses it.
- **8. Access.** `agent/audit:read`: read the firm-scoped audit log, read-only; firm-wide for every holder; seeded on Owner and Admin; the firm may grant it to any role (SA6-D11). The Super Admin cross-tenant audit read: its key is SA-11's (SA11-D16); AG-13 names none.
- **9. Events.** AG-13 names no event for a read. (In code, a platform read appends its own audit entry; field 3.)
- **10. Safety.** The tenant read never crosses firms. The platform read needs the explicit `system/*` key. The entity audit panel and the firm audit viewer are for holders of `agent/audit:read`.
  **Person decides:** the firm decides which roles get `agent/audit:read`.
  **Duplicate beats a miss (AG16-60):** the firm read hides no entry from a holder, including entries about records the holder cannot open.
- **11. Tests.**
  - Given I hold `agent/audit:read` (Owner or Admin by default), When I open the audit viewer, Then I see only my firm's rows. (US-11)
  - Given I am a Super Admin with the SA-11 audit read key, When I open the platform viewer, Then I see cross-tenant rows, and no firm user can reach this. (US-11)
  - Given Client F holds `agent/audit:read` and cannot open a certain case, When she opens the firm audit viewer, Then the entries about that case are shown.
  - Failure state: Given Client I does not hold `agent/audit:read`, When she requests the audit log, Then she is refused.
  - AI OFF: same results (no AI step).
- **12. Edge cases.** A deactivated user shows on the audit trail as "(Inactive) Name", or "(Deleted) Name" once the firm has deleted the deactivated user (AG-13-64). **Clicks:** none added or removed.
- **13. Non-goals.** No record-visibility filter on the audit viewer. No masked view and no reveal action in AG-13 (the IP address: SA-11, SA11-D16). No firm user on the platform plane. No edit or delete on either plane.
- **14. Mode.** HARDEN (tenancy, auth, PII).
<!-- src: 102, 103, 105, 240-241, 283, 285, 395, 402, 409, 411, 413, 493, 508, 610, 731-732, 785, 809, 818, 820 -->

#### AG-13-43 — Every export is a logged event      Decision: AG7-D10, AG13-D14, AG13-D15   Status: Partly built

- **1. Outcome.** The firm can show who exported which data, from which entity or list, and when. The firm can export its audit list as a CSV file.
- **2. Why.** An export takes client data out of the product. The audit log must answer "who did what to which record, when, and what changed", including who exported client data.
- **3. Where.** Every export path, and the audit module. Existing code (C6.2, C6.4): two export paths write an `export.egress` audit entry: the firm data export (`apps/api/src/firm/offboarding/firm-data-export-serving.service.ts:252-253`) and the per-person export release (`apps/api/src/governance/export/export-release.service.ts:408-409`); catalogue rows at `packages/contracts/src/schemas/audit-event-catalog-entries.ts:227-231` and `:325-330`. Build work: the same entry for every list export, and the CSV export of the firm audit list with its own `export.egress` entry.
- **4. Engine.** Rules. Doer: none. No AI step; identical with AI off.
- **5. Rules.** Example: on Tue 10 Nov 2026 Client F exports a list that includes Client B. The file shows the data in full. One audit entry records Client F, the data, the list and the time.
  1. Every export is itself a logged event. The entry records who exported, which data, from which entity or list, and when. It is an ordinary export event (`export.egress`).
  1a. The firm audit list can be exported as a CSV file. Anyone who holds `agent/audit:read` can export it. That export is logged as `export.egress`, like any other export (AG13-D15(2)).
  2. An export is governed only by the existing export permissions. Export is checked against its own key; it does not ride on an edit or delete key.
  3. Personal data is never masked. Anyone allowed to see a record or the audit log sees it in full.
  > **BR-12** (copied from Part C1): <!-- br:BR-12 -->Personal data is never masked; the IP address follows SA-11 (SA11-D16). An export is governed by the existing export permissions and writes an audit event (`export.egress`) with the actor, the data, the entity or list, and the time.<!-- /br -->
  4. Personal data is shown in full in the audit viewer and in audit exports to anyone who holds the existing audit-log and export permissions. There is no masked variant and no unmasked variant. The IP address follows SA-11 (SA11-D16).
  5. The entry is the event `export.egress`. There is no `PII_REVEAL` or `UNMASKED_EXPORT` category and no `REVEAL` or `EXPORT_UNMASKED` action.
  6. Personal data is never written to system logs or traces. Passport and financial numbers are never put into the content of emails, WhatsApp messages or notifications.
  - **Gap between this rule and the code today:** no export of the audit log exists and no list export exists. Both are build work. The two existing export paths already write the entry as `export.egress` (C6.2, C6.4).
- **6. States.** None. The entry is Sealed like every audit entry.
- **7. Data.** The audit entry (`AuditLog`, C3.8) with action (`action`: `export.egress`), actor (`actorUserId`: reference), entity type (`entityType`) and entity id (`entityId`: reference), and occurred at (`occurredAt`: date-time). Tenant boundary `firm_id`. Retention: AG-13-45.
- **8. Access.** The firm audit export uses `agent/audit:read` (Owner and Admin by default); there is no separate audit export key (AG13-D15(2)). Other exports keep their own export keys (SA-06). No key reveals personal data and no key allows an unmasked export.
- **9. Events.** One audit entry per export: actor, data, entity or list, time.
- **10. Safety.** The export shows personal data in full to a person who is allowed to export. The entry itself goes to the audit log, never to system logs or traces.
  **Person decides:** whether to export. The system records it.
  **Duplicate beats a miss (AG16-60):** every export writes its own entry, including a repeat of the same export.
- **11. Tests.**
  - Given I hold the export permission, When I export data, Then an audit event records who exported which data, from which entity or list, and when. The exported data is shown in full. There is no masked variant. (US-10)
  - Given Client F exports the firm audit list as CSV, Then one `export.egress` entry records Client F, the audit list and the time.
  - Failure state: Given Client C does not hold the export permission for a list, When he tries to export it, Then the export is refused.
  - AI OFF: same results (no AI step).
- **12. Edge cases.** AG-13 states none. **Clicks:** none added or removed.
- **13. Non-goals.** No masked export and no unmasked export variant. No `agent/audit-log:reveal-pii` key and no `agent/pii:export-unmasked` key; neither exists (AG7-D10). No reveal step anywhere in AG-13 (the IP address: SA-11, SA11-D16).
- **14. Mode.** HARDEN (export, PII).
<!-- src: 260, 262, 402, 407, 413, 492, 620, 679, 728, 810-811, 820, 836, 837, 880, 913 -->

#### AG-13-45 — Retention: the audit log is kept for 7 years      Decision: R9-pass ruling 3, SA11-D11, SA11-X4, AG13-D14   Status: Partly built

- **1. Outcome.** The firm's whole audit log is kept for 7 years, and no entry is deleted.
- **2. Why.** The audit log is the firm's evidentiary record. It is kept for one period, the same for every firm, for security (R9-pass ruling 3, SA-11-14).
- **3. Where.** The home of this rule is SA-11-14 (SA-11). AG-13 states the outcome and builds no setting, no retention class and no job for it. Existing code (C6.2, C6.4): the application role gets `SELECT` and `INSERT` only on the audit table, and `UPDATE` and `DELETE` are revoked (`apps/api/infra/02-rls-policies.sql:1426-1427`). A `RetentionPolicy` table exists for other data classes, one row per firm and retention class, above a floor held in code (`apps/api/prisma/models/security-governance.prisma:353-369`); its classes are `standard`, `financial-7yr`, `legal-hold`, `export-artifact` and `form-output`, and none is an audit-log class (`packages/contracts/src/schemas/data-classification.ts:52-58`).
- **4. Engine.** Rules. Doer: none. No AI step; identical with AI off.
- **5. Rules.** Example: on Mon 9 Nov 2026 Client C corrects Client D's date of birth on C-2026-00012, and one audit entry is written. On Tue 10 Nov 2026 Client F looks for a way to shorten how long Maple Immigration keeps its audit log. There is no such setting. The entry is kept for 7 years.
  1. The whole audit log is kept for 7 years. It is one number, the same for every firm (R9-pass ruling 3, SA11-D11). The audit entry of Mon 9 Nov 2026 → kept for 7 years.
  2. There is no firm setting to shorten or lengthen the period. Client F looks for a retention setting for the audit log → none exists.
  3. Nothing in the product deletes an audit entry (SA-11-14; AG-13-41). A delete of the entry of Mon 9 Nov 2026 → denied by the database.
  > **BR-13** (copied from Part C1): <!-- br:BR-13 -->The whole audit log is kept for 7 years, one number for every firm. There is no firm setting to shorten or lengthen it, and nothing in the product deletes an audit entry. The home of this rule is SA-11-14.<!-- /br -->
  4. The product wording is: "Your activity log is kept for 7 years for security." (SA11-X4).
  5. The home of this rule is SA-11-14. SA-11-14 holds the full rule and the full product wording. AG-13 adds no control of its own.
  - **Gap between this rule and the code today:** none found in C6. The application role cannot delete an audit row, and no retention class or firm setting exists for audit rows (C6.2, C6.3). C6 holds no fact about where the product wording is shown.
- **6. States.** None named in AG-13.
- **7. Data.** No new field and no setting. The audit entry (`AuditLog`, C3.8) is append-only and partitioned by `firm_id` and time (C5.2). Tenant boundary `firm_id`. Retention: 7 years (SA-11-14).
- **8. Access.** None. There is no setting, so there is no key.
- **9. Events.** None. Nothing is removed, so no event is written.
- **10. Safety.** No audit entry is deleted. The period is the same for every firm, and no person can change it.
  **Person decides:** nothing. There is no setting.
  **Duplicate beats a miss (AG16-60):** not applicable; nothing is removed.
- **11. Tests.**
  - Given the audit entry of Mon 9 Nov 2026 on C-2026-00012, When any user or any job of the product tries to delete it, Then it is not deleted.
  - Failure state: Given Client F is the Owner of Maple Immigration, When she looks for a setting that shortens or lengthens the audit keep period, Then no such setting exists.
  - Given a screen that states the keep period, Then it reads "Your activity log is kept for 7 years for security." (SA-11-14).
  - AI OFF: same results (no AI step).
- **12. Edge cases.** Attempt to delete an audit row → denied (AG-13-41, BR-10). An entry older than 7 years: what happens to it is an open point of SA-11-14, not decided in AG-13. **Clicks:** none added or removed.
- **13. Non-goals.** No firm setting for the keep period. No retention class and no archive job for audit entries in AG-13. No second copy of the rule here: SA-11-14 is its home.
- **14. Mode.** HARDEN (destructive actions).
<!-- src: 244, 404, 407, 494, 621, 681, 780, 830, 836, 912 -->

---

## Chapter 8 — Time entries and the timer

### What you build

This chapter builds the record of effort on a file. A time entry records the date, the minutes, an activity type, a description, a billable flag, a rate per hour and a derived amount (minutes ÷ 60 × the rate, rounded to the nearest cent). It attaches to a case only *(changed batch 6 knock-on — AG02-D68)*, by `(entityType, entityId)`, and carries `firm_id`. A person creates a time entry in two ways: by hand, or with the timer, a live start/stop control. Both ways are in Release 1 (AG13-D3). A time entry is separate from a task (work to do) and from the timeline (what happened). It is effort accounting, and it has a money side. Time entries show on the timeline as effort events and flow to billing in AG-06. The deeper billing behaviour (rate cards, invoice roll-up) belongs to AG-06, not to this chapter. AG-13 has no write-off of a time entry. Build order: AG-13-50 first (the record), then AG-13-51 (the timer), then AG-13-52 (the flow to AG-06).

Depends on: Chapter 1 (attach to any record, who can see it: AG-13-67), Chapter 6 (the timeline shows time entries), Chapter 7 (edits are audited). Other epics: AG-06 (billing, invoices, "Bill unbilled time", AG-6-67), AG-05 and AG-06 (the Fees panel that holds a case's hourly rate; the "above the estimate" warning), SA-06 v3.0 (permission keys and default roles). Build-plan package: F3-core. Pending outside AG-13: AG-06's "Bill unbilled time" and the Fees panel.

### The Client E family here

Client B's case C-2026-00012 has an hourly rate of CAD 200. On Mon 9 Nov 2026 Client C starts the timer on the case. The header shows the elapsed time. He stops it after 1 h 25 min. The time-entry form opens with 85 minutes filled in and the rate CAD 200. Client C adds "Drafted memorandum" and saves. On Tue 10 Nov Client F adds a time entry by hand for 90 minutes. Both entries show on the case timeline. Later Client C uses "Bill unbilled time" in AG-06. The draft invoice gets one line, and the entries show as on a draft invoice. When the invoice is issued, they show Invoiced.

### Screens

- The timer: one click to start or stop, from a case only *(changed batch 6 knock-on — AG02-D68)*. The header shows the running timer with the elapsed time.
- The time-entry form: date, minutes, activity type, description, billable, rate. It opens empty for a manual entry, or pre-filled with the exact minutes when the timer stops.
- The timeline of the record: each time entry shows as an effort event (Chapter 6).
- "Bill unbilled time" is AG-06's control. AG-13 adds no billing screen.

### Data flow

1. A person starts and stops the timer, or opens the time-entry form by hand.
2. The server computes time spent (`timeSpent`, in minutes) and, if the entry is billable, the billing amount (`billingAmount`).
3. The server writes the time entry with `(entityType, entityId)` and `firm_id`.
4. The entry shows as an event on the timeline.
5. AG-06 billing consumes the entry.
6. An edit or a delete is firm-scoped and writes an audit entry.

### What is built today

- No time-entry table, no timer and no billable-time code exist in `ERv2-sanitized` at `dev` `3973bc22d` (C6.3; C6.4 rows AG-13-50, AG-13-51, AG-13-52).
- No `agent/time-entry:*` key and no `agent/activity-type:manage` key exist in the permission catalogue (C6.3).
- The entity-type registry has no row for a time entry (`packages/contracts/src/schemas/entity-type.ts:124-252`; C6.2).
- The frontend holds a mock time-entry screen on an in-memory store that resets on reload (`ERv2-frontend/src/features/tasker/tasker-store.ts:1-6`; C6.2).

### Cards in build order

#### AG-13-50 — Record billable and non-billable time      Decision: MS-D21(6), SA6-D10, SA6-D6(a), AG13-D12, AG13-D14   Status: Not built

- **1. Outcome.** A staff member records the time spent on a case *(changed batch 6 knock-on — AG02-D68)*, as billable or non-billable, with the amount worked out for them.
- **2. Why.** Accounts and billing staff need the effort on a file to reach the invoice: "When I or a consultant spend time on a file, I want a time entry that flows to the invoice." A time entry is effort accounting with a money side. It is a different concern from a task (work to do) and from the timeline (what happened), so it is its own record.
- **3. Where.** AG-13 time-entry service and the time-entry form on any record. NEW: the `TimerEntry` and `TimerActivityType` tables, the service, the routes and the six permission keys. Existing code: none (C6.4: no code found for time-entry tables, keys or `billable`). A mock screen only: `ERv2-frontend/src/features/tasker/tasker-store.ts:1-6`. The entity-type registry has no row for a time entry yet (`packages/contracts/src/schemas/entity-type.ts:124-252`).
- **4. Engine.** Rules. Doer: Timer (AG-13 names the Timer as a Doer, related to the others but distinct). No AI step; identical with AI off.
- **5. Rules.** Example: on Tue 10 Nov 2026 Client F adds a time entry on C-2026-00012: 90 minutes, with an activity type, billable. The rate shows CAD 200, the case's hourly rate. She saves. The amount is derived, the entry carries Maple Immigration's `firm_id`, and it shows on the case timeline.
  1. A time entry records: the date, the time spent in minutes, an activity type, a description, a billable flag, a billing rate per hour, and a derived billing amount. `90 min, billable, rate CAD 200 → entry saved with a derived amount`.
  2. A time entry is billable or non-billable. The billing amount is computed only if the entry is billable. The amount is the minutes ÷ 60 × the rate per hour, rounded to the nearest cent. The minutes are not rounded (AG13-D3(3)). `non-billable entry → no amount computed`. `50 minutes at CAD 200 → CAD 166.67`.
  3. A time entry attaches to a case only, through `(entityType, entityId)`. A client or a person with no case, a lead and a prospect have no time entry (rule 12) *(changed batch 6 (30 Nov) — AG02-D68; batch 6 knock-on)*. `entry on C-2026-00012 → entityType = case, entityId = the case's id`.
  > **BR-1** (copied from Part C1): <!-- br:BR-1 -->Every cross-cutting record (Task, Subtask, Reminder, Note, Timer, Activity, Audit) is keyed by `(entityType, entityId)` and is also stamped with `firm_id`. Isolation never depends on the join to the host record. `entityType` is a controlled value that can be extended by configuration.<!-- /br -->
  4. Every time entry is stamped with `firm_id`. Isolation never depends on the link to the host record. `new entry → firm_id set on write, always`.
  > **BR-2** (copied from Part C1): <!-- br:BR-2 -->Every read, write, edit and delete is scoped to the caller's `firm_id`, enforced by row-level security (RLS). An edit or a delete by id alone is forbidden. A cross-tenant read is for the Super Admin only, through `system/*`.<!-- /br -->
  5. On a case whose fee is Hourly, a new entry's rate must pre-fill from the case's hourly rate (the Fees panel, AG-05 / AG-06). The person may change the rate on that entry. `case rate CAD 200 → new entry shows CAD 200; Client F may change it on this entry`.
  6. The activity type and the billable flag have defaults per firm.
  7. Activity types are a list the firm manages. A type with no `firm_id` is a system type.
  8. An edit or a delete of a time entry is firm-scoped and audited.
  9. A time entry shows on the timeline as an effort event.
  10. A time entry is its own record. It is not a task and not a timeline row.
  > **BR-17** (copied from Part C1): <!-- br:BR-17 -->Time entries are effort and money records, separate from Tasks and from the Activity feed. Billing semantics live in AG-6. Time entries are stamped with the tenant key and appear on the timeline as effort events.<!-- /br -->
  11. All input on create and edit is validated by schema. A failed validation saves nothing and returns a clear, localised message (C5.1).
  12. **No LEAD or PROSPECT tag on a time entry** *(changed batch 6 (30 Nov) — AG02-D68; replaces the earlier rule 12, AG13-D12 for time entries)*. A time entry has no `LEAD` or `PROSPECT` context tag, and a lead or a prospect has no time entries. Time is logged on cases. The consult's length stays in the booking, and a paid consult is billed through AG-04 and AG-06. `Client C opens Client B's prospect screen → no Log time, no timer`.
  13. **No time entry on the sales screens** *(new, batch 5 (30 Nov) — AG02-D63)*. The lead and prospect screens have no "Log time" and no timer. Time is logged on a case; the AG-04 consult record logs no time against a prospect *(changed batch 6 (30 Nov) — AG02-D68)*.
- **6. States.** Time entry states (C2.5): Running → Stopped/Saved → Edited. This card creates an entry as Stopped/Saved and moves it to Edited on an audited edit. Running is AG-13-51. The billing states (not invoiced, on a draft invoice, invoiced) follow AG-6-67 (AG-13-52). AG-13 has no write-off of a time entry.
- **7. Data.** Time entry (`TimerEntry`, time-and-activity), C3.7:
  - id (`id`: reference).
  - firm (`firm_id`: reference; tenant key).
  - host type (`entityType`) and host id (`entityId`: reference); the attach model of C3.1.
  - context type (`contextType?`: `CASE` only for a time entry; no `LEAD` or `PROSPECT`, AG02-D68) and context id (`contextId?`: reference). The names and placement of the two fields are the F2 attach contract owner's (C3.1).
  - activity type (`activityTypeId`: reference).
  - date (`date`: date).
  - time spent (`timeSpentMinutes`: number of minutes; AG-13 also calls it `timeSpent`).
  - description (`description`: text).
  - billable (`isBillable`: yes/no).
  - billing rate per hour (`billingRatePerHour?`: money).
  - billing amount (`billingAmount?`: money; derived: minutes ÷ 60 × the rate per hour, rounded to the nearest cent; no rounding of the minutes).
  - created by (`createdByUserId`: reference) and created at (`createdAt`: date-time).
  - Activity type (`TimerActivityType`): id (`id`: reference); firm (`firm_id?`: reference; null means a system type); name (`name`: text); description (`description?`: text).
  - Tenant boundary: `firm_id`, enforced by RLS. Index: `(firm_id, entityType, entityId, occurredAt)` (C3.1). Retention: AG-13 states none.
- **8. Access.** Six keys (SA-06 v3.0, SA6-D10):
  - `agent/time-entry:view.own`: see the user's own time entries. Default roles: all six starter roles, including Read-only.
  - `agent/time-entry:view.all`: see every firm user's time entries. Default roles: Owner, Admin, Case Manager and Billing / Finance.
  - `agent/time-entry:create`: create a time entry. Default roles: Owner, Admin, Case Manager, Case Officer and Billing / Finance (not Read-only).
  - `agent/time-entry:edit`: edit a time entry. Default roles: Owner, Admin, Case Manager, Case Officer and Billing / Finance (not Read-only).
  - `agent/time-entry:delete`: delete a time entry. Default roles: Owner, Admin and Case Manager.
  - `agent/activity-type:manage`: create, edit and delete activity types for time entries. Default roles: Owner and Admin.
  - A time entry attached to a client or case is visible only to users who can see that client or case (SA6-D6(a), AG-13-67). This limit also applies to `agent/time-entry:view.all`.
  - Every endpoint is checked at route level and at object level (`firm_id` ownership on every read, write, edit and delete) (C4.2).
- **9. Events.** Audit entry on every edit and every delete. A timeline event for the entry. AG-13 names no domain event for a time entry.
- **10. Safety.** Tenant isolation: `firm_id` on every row, RLS enabled and forced, every resolve firm-scoped, edit and delete included (C5.3). Personal data is never written to system logs or traces. Lists of time entries are paginated; no fetch is unbounded (C5.4). Budgets: read p95 ≤ 300 ms, write p95 ≤ 600 ms.
  **Person decides:** the person decides what to record, whether it is billable, and the rate on the entry. ExpatReady only pre-fills the rate and derives the amount.
  **Duplicate beats a miss (AG16-60):** AG-13 states none for this card. Nothing is suppressed or merged.
- **11. Tests.**
  - US-12: Given I log a billable time entry (90 min at a rate) on a case, when saved, then `billingAmount` is derived, the entry is stamped with the tenant key (`firm_id`), appears on the case timeline, and is available to AG-6 for invoicing. Edits are audited.
  - US-15: Given Client B's case has an hourly rate of CAD 200, when Client F adds a time entry, then the rate shows CAD 200 and she can change it on that entry.
  - Given Client F saves a non-billable entry on C-2026-00012, then no billing amount is computed.
  - Given Client C saves a billable entry of 50 minutes at CAD 200, then `billingAmount` is CAD 166.67.
  - Failure state: given a user of another firm sends an edit or a delete with the id of Client F's entry, then it is denied and nothing changes.
  - Failure state: given a time entry whose host `(entityType, entityId)` does not resolve inside Maple Immigration's `firm_id`, then it is rejected.
  - Given Client I cannot see C-2026-00012, then she does not see the time entries attached to it.
  - Given Client C opens a prospect's person screen, then there is no "Log time" and no timer *(new, batch 5 (30 Nov) — AG02-D63)*.
  - Given Client C opens a client who has no case, or a person with no case, then there is no "Log time" and no timer; both appear once a case is open *(new, batch 6 knock-on — AG02-D68)*.
  - AI OFF: same results (no AI step).
- **12. Edge cases.**
  - Attach to a host that does not exist, or to a host of another firm → rejected. `(entityType, entityId)` must resolve within the caller's `firm_id`.
  - A time entry with no `firm_id` (a legacy row) → the migration fills the tenant key from the host. New writes always stamp it.
  - Edit or delete by id from another firm → denied (firm-scoped resolve).
  - **Clicks:** none added. The rate pre-fill on an hourly case removes typing the rate on each entry.
- **13. Non-goals.** No rate cards and no invoice roll-up here; they belong to AG-06. No write-off of a time entry in AG-13. No rounding of the minutes. No change to a task or to the timeline record: a time entry is separate from both. No key that reveals or masks personal data (AG7-D10).
- **14. Mode.** HARDEN (schema, tenancy, money).
<!-- src: 16, 78, 104, 281, 415-423, 497, 609, 610, 625, 665, 678, 734-735, 744, 748, 755, 757, 782, 785, 812-817, 820, 827, 834, 841, 846 -->

#### AG-13-51 — Live start/stop timer and manual entry      Decision: AG13-D3, AG13-D14   Status: Not built

- **1. Outcome.** A staff member starts a timer on a record with one click, stops it, and saves the time entry with the exact minutes; or enters the time by hand.
- **2. Why.** AG-13 names a one-click start/stop timer with live elapsed time, beside manual entry, as the intended behaviour for recording time. The product owner ruled on 14 Nov 2026 that the live start/stop timer and manual entry are both in Release 1 (AG13-D3).
- **3. Where.** AG-13 time-entry service; the timer control on a case *(changed batch 6 knock-on — AG02-D68)*; the application header. NEW: all of it. Existing code: none (C6.4: no code found). A mock screen only: `ERv2-frontend/src/features/tasker/tasker-store.ts:1-6`.
- **4. Engine.** Rules. Doer: Timer. No AI step; identical with AI off.
- **5. Rules.** Example: Client C starts the timer on Client B's judicial-review case, stops it after 1 h 25 min, adds "Drafted memorandum" and saves.
  1. A person can start and stop a live timer with one click, from a case only *(changed batch 6 knock-on — AG02-D68)*. This is in addition to manual entry. The live timer and manual entry are both in Release 1. `Client C clicks Start on the case → the timer runs`.
  2. There is one timer per person. It is started from a case only *(changed batch 6 knock-on — AG02-D68)*. `Client C has a timer running → he has no second timer`.
  3. The header shows the running timer with the elapsed time.
  4. The start time is stored on the server, so the timer survives a reload or another device. `Client C reloads the page → the timer still runs, with the right elapsed time`.
  5. Stop opens the time-entry form pre-filled with the exact minutes. `stop after 1 h 25 min → form shows 85 minutes`.
  6. The person edits the form and saves. Nothing is saved without that click. `Client C stops the timer and closes the form without Save → no time entry exists`.
  7. There is no auto-stop, no reminder, no rounding rule, no timesheet approval and no parallel timer.
  8. A manual entry uses the same time-entry form and the rules of AG-13-50.
- **6. States.** Time entry states (C2.5): Running (the timer is live) → Stopped/Saved (the time entry is saved). A person makes both moves.
- **7. Data.** The saved record is the time entry of AG-13-50 (`TimerEntry`, C3.7), with time spent (`timeSpentMinutes`: number of minutes) set from the timer. AG-13 names no field for the start time of a running timer; it states only that the start time is stored on the server. The backend lead names it. Tenant boundary: `firm_id`. Retention: AG-13 states none.
- **8. Access.** The timer uses `agent/time-entry:create`, to start it and to save the entry (AG-13-50). There is no separate key for starting or stopping the timer. A record's time entries follow the visibility of that record (AG-13-67).
- **9. Events.** AG-13 names no audit entry and no domain event for starting or stopping the timer. The saved entry follows AG-13-50: a timeline event, and an audit entry on edit.
- **10. Safety.** Nothing is saved without the person's click on Save. The timer never stops by itself and never sends a reminder.
  **Person decides:** the person starts and stops the timer, edits the minutes and the description, and saves. ExpatReady only counts the time and pre-fills the form.
  **Duplicate beats a miss (AG16-60):** AG-13 states none for this card.
- **11. Tests.**
  - Given Client C starts the timer on Client B's case, when he stops it after 1 h 25 min, then the time-entry form opens with 85 minutes; when he adds "Drafted memorandum" and saves, then one time entry exists.
  - Given Client C's timer is running, when he reloads the page or opens ExpatReady on another device, then the header shows the same timer with the correct elapsed time.
  - Failure state: given Client C stops the timer and does not click Save, then no time entry is saved.
  - Failure state: given Client C's timer is running, when he starts another, then he still has one timer only (no parallel timers).
  - Given Client F adds 90 minutes by hand with no timer, then the entry is saved under AG-13-50.
  - AI OFF: same results (no AI step).
- **12. Edge cases.**
  - Reload, or a second device, while the timer runs → the timer continues; the start time is on the server.
  - The person forgets to stop the timer → it keeps running. There is no auto-stop and no reminder.
  - **Clicks:** one click to start, one to stop, one to save. Removes working out and typing the minutes.
- **13. Non-goals.** No auto-stop. No reminders. No rounding rules. No timesheet approval. No parallel timers.
- **14. Mode.** HARDEN (schema: the start time is stored on the server).
<!-- src: 84, 421, 423, 498, 665, 881, 914 -->

#### AG-13-52 — Flow to AG-06 billing      Decision: MS-D21(6), AG13-D14   Status: Not built

- **1. Outcome.** Billing staff bill recorded time from AG-06 without typing it again, and a time entry is never billed twice.
- **2. Why.** Recorded time has value only when it reaches the invoice. Entries roll into the case's billable total and into the invoice without re-keying. Billing behaviour has one home, AG-06, so AG-13 does not copy it.
- **3. Where.** AG-13 time-entry service (the read that AG-06 consumes, and the Invoiced mark); AG-06 owns "Bill unbilled time", the roll-up and the invoice. NEW: all of it. Existing code: none (C6.4: no code found).
- **4. Engine.** Rules. Doer: Timer. No AI step; identical with AI off.
- **5. Rules.** Example: Client B's hourly case has 3 hours unbilled, in three entries. Client C uses "Bill unbilled time" in AG-06. The draft invoice has one line for the 3 hours, and the three entries show as on a draft invoice. When the invoice is issued, they show Invoiced. He uses it again, and those entries are not billed again.
  1. Time entries flow to AG-06 billing (roll-up, invoice). Entries roll into the case's billable total and the invoice without re-keying. `Client F's 90-minute billable entry → available to AG-06 for invoicing`.
  2. Deeper billing stays in AG-06: rate cards and invoice roll-up. AG-13 has no write-off of a time entry (AG13-D14).
  3. An edit of a time entry is audited.
  4. A time entry appears on the timeline.
  5. On an hourly case, AG-06's "Bill unbilled time" must add the unbilled billable entries to a draft invoice as one line (AG-6-67). The billing states of an entry are: not invoiced, on a draft invoice, invoiced. `three unbilled entries, 3 hours → one invoice line; three entries on a draft invoice, then Invoiced when the invoice is issued`.
  6. An Invoiced entry must not be billed again. `"Bill unbilled time" used a second time → those entries are left out`.
  7. The warning "above the estimate" (hours against the estimated hours) belongs to AG-06 and AG-05, not to AG-13.
  > **BR-17** (copied from Part C1): <!-- br:BR-17 -->Time entries are effort and money records, separate from Tasks and from the Activity feed. Billing semantics live in AG-6. Time entries are stamped with the tenant key and appear on the timeline as effort events.<!-- /br -->
- **6. States.** Time entry states (C2.5): Stopped/Saved or Edited → not invoiced → on a draft invoice → invoiced (AG-6-67). AG-06 makes these moves. AG-13 states no move out of invoiced, and no write-off of a time entry.
- **7. Data.** No new field named by AG-13. Reads the time entry of AG-13-50 (`TimerEntry`, C3.7): billable (`isBillable`: yes/no), billing rate per hour (`billingRatePerHour?`: money), billing amount (`billingAmount?`: money; derived), time spent (`timeSpentMinutes`: number of minutes). AG-13 names no field that holds the billing state (AG-6-67: "AG-13 field"); the backend lead names it. The billing amount is minutes ÷ 60 × the rate, rounded to the nearest cent. Tenant boundary: `firm_id`. Retention: AG-13 states none.
- **8. Access.** AG-13 states no key of its own for this flow. Reading time entries uses `agent/time-entry:view.own` or `agent/time-entry:view.all`, and editing uses `agent/time-entry:edit` (AG-13-50). The key for "Bill unbilled time" is AG-06's.
- **9. Events.** Audit entry on every edit of a time entry. A timeline event for the entry. AG-13 names no domain event for the hand-off to AG-06.
- **10. Safety.** An Invoiced entry is never billed again. Every read is firm-scoped by `firm_id`.
  **Person decides:** the person decides when to use "Bill unbilled time" and reviews the draft invoice in AG-06. ExpatReady only gathers the unbilled entries into one line.
  **Duplicate beats a miss (AG16-60):** AG-13 states none for this card.
- **11. Tests.**
  - US-12: Given I log a billable time entry (90 min at a rate) on a case, when saved, then `billingAmount` is derived, the entry is stamped with the tenant key (`firm_id`), appears on the case timeline, and is available to AG-6 for invoicing. Edits are audited.
  - US-15: Given Client B's hourly case has 3 hours unbilled, when Client C uses Bill unbilled time, then the draft invoice has one line for the 3 hours and the three entries show as on a draft invoice, and Invoiced once the invoice is issued. When he uses it again, then those entries are not billed again.
  - Given Client C has a billable entry of 50 minutes at CAD 200, then its amount on the invoice line is CAD 166.67 (minutes ÷ 60 × the rate, rounded to the nearest cent).
  - Failure state: given an entry already shows Invoiced, when "Bill unbilled time" runs, then that entry is not added to any invoice.
  - Given Client C edits a saved time entry, then an audit entry records the edit.
  - AI OFF: same results (no AI step).
- **12. Edge cases.**
  - "Bill unbilled time" used twice → the entries marked Invoiced the first time are not billed again.
  - Hours go above the estimated hours → the warning is AG-06's and AG-05's; AG-13 shows nothing.
  - **Clicks:** none added in AG-13. Removes re-keying each time entry into the invoice.
- **13. Non-goals.** No rate cards and no invoice roll-up logic in AG-13. No write-off of a time entry in AG-13. No "above the estimate" warning in AG-13. No billing screen in AG-13.
- **14. Mode.** HARDEN (money: entries feed an invoice).
<!-- src: 78, 417, 419, 421, 423, 499, 625, 665, 734-735, 744, 749 -->

---

## Chapter 9 — Hand-offs with other modules

### What you build

This chapter builds the places where AG-13 meets other modules. It builds the contract with the automation engine (the Conductor, AG-11): the Conductor calls AG-13's task-create and reminder-schedule services, and AG-13 emits events back. It wires the four staff notifications that AG-13 raises. It builds "Make task" on an email, the tasks that come from dated case items, the notice for a standard deadline that has no active owner, and the "Overdue by person" list on the team view. The last card is a pointer: money and signing items on the home screen belong to other epics. AG-13 owns the records, the lifecycle, the screens and the APIs of tasks, reminders, notes, the timeline, the audit log and time entries. The Conductor owns the automation: when and why a task is created or a reminder is scheduled. Neither side builds the other's part again. Build order: AG-13-60 and AG-13-61 first, because the other cards use them; then AG-13-71; then AG-13-65 and AG-13-66, which wait for the Minder; then AG-13-68; AG-13-73 needs no build.

Depends on: Chapter 1 (who can see a record: AG-13-67), Chapter 2 (tasks, My Tasks, bulk reassign, working-day due dates), Chapter 3 (the Unassigned list AG-13-62, deactivated users AG-13-64), Chapter 4 (notes and @mentions), Chapter 5 (reminders). Other epics: AG-11 (the Conductor, the Minder AG-11-47, the Notification Doer, the home screen AG-11-115, the clocks AG-11-110 and AG-11-119), AG-10 (email threads, the "Waiting on us" mark AG-10-76, the "Make task" button), AG-16 (each person's notification settings), AG-07 (the notification rule AG-7-39), AG-06 and AG-05 (money and signing items). Build-plan packages: F3-tasks (AG-13-60, AG-13-61, AG-13-68), J1 (AG-13-71), J8 (AG-13-65, AG-13-66), J9 (the Waiting-on-us half of AG-13-68). Pending outside AG-13: the Minder (AG-11-47) and AG-11's Notification Doer are not built; the thread data and the "Waiting on us" mark come from AG-10.

### The Client E family here

On Mon 9 Nov 2026 Client B emails Maple Immigration with the subject "Re: Re: Documents". The email is filed to case C-2026-00012, whose case officer is Client C. Client F clicks "Make task" and Save. Client C gets a task due Wed 11 Nov, linked to the email. A Conductor rule also creates a reminder on the case, through the same reminder service Client C uses by hand. Nobody answers Client B's email. On Thu 12 Nov Client F opens "Overdue by person" on the team view and sees "Client C — 2 overdue tasks · 1 waiting on us". Nothing is sent to anyone; Client F decides what to do. Later Client H leaves the firm and is deactivated. A standard deadline fires on a file she owned. The task is created unassigned, and Client F, who holds `agent/case:assign`, gets the notice "<file> — <deadline> — no active owner. Reassign?".

### Screens

- An email thread (AG-10): the "Make task" button, placed by AG-10 in the thread actions, and the task form it opens.
- My Tasks: tasks from an email and tasks from dated case items show here, each with its type label (AG-13-5).
- The Unassigned list (AG-13-62): the task of a standard deadline whose owner is deactivated.
- The team view: the "Overdue by person" list.
- My account → Notifications (AG-16): where each person sets the channel of their own notifications. AG-13 adds no control.
- The home screen (AG-11-115): specified only in AG-11. AG-13 adds no item to it in this chapter.

### Data flow

1. A Conductor rule fires. The Conductor calls AG-13's task-create or reminder-schedule service. The service validates the input by schema and writes a normal `Task` or `Reminder` row with `(entityType, entityId)` and `firm_id`.
2. A person does the same by hand, through the same service. The rows are identical.
3. AG-13 emits `task.*`, `note.*` and `reminder.*` events. The Conductor subscribes to them. For example, `task.completed` advances a Conductor sequence.
4. AG-13 raises the events for its four staff notifications. AG-11's Notification Doer sends each notice on the channel the person chose.
5. A person clicks "Make task" on an email. AG-13 creates a task linked to the email and attached to the record the email is filed to.
6. A dated case item, or a standard deadline registered with the Minder, creates a task. Completing either the task or the item completes both.
7. A standard deadline fires on a file whose owner is deactivated. AG-13 creates the task unassigned and notifies the users who hold `agent/case:assign`.
8. A person opens "Overdue by person". The server reads the overdue tasks and the "Waiting on us" threads the person may see, and groups them by person. Nothing is sent.

### What is built today

- No task-create or reminder-schedule service exists, and no `task.*` or `reminder.*` event (C6.4 row AG-13-60; C6.3).
- Only `note.created` is emitted, and only search consumes it (`apps/api/src/notes/note.service.ts:122-127`; `packages/contracts/src/events/platform.events.ts:311-315`).
- A domain-event outbox exists (`apps/api/prisma/models/events-rails.prisma:15`). The in-process bus `ConductorBus` has no production consumer (`apps/api/src/events/conductor-bus.ts:23-24`).
- The capability registry reserves the names `tasker` and `minder`; no class of either name exists (`packages/contracts/src/schemas/capability.ts:290-303`).
- No notification store and no Notification Doer exist. `StaffNotificationPreference` belongs to mailbox alerts (`apps/api/prisma/models/sa8-messaging.prisma:138`; C6.3).
- No code exists for "Make task", tasks from case items, the orphaned-deadline notice or "Overdue by person" (C6.4 rows AG-13-71, AG-13-65, AG-13-66, AG-13-68).

### Cards in build order

#### AG-13-60 — The Conductor interface      Decision: AG13-D14   Status: Not built

- **1. Outcome.** The Conductor creates tasks and schedules reminders through AG-13's own services, and reacts to AG-13's events, so automated work and hand-made work are the same records.
- **2. Why.** This is the most important "do not build twice" boundary in the module. Without it, the Conductor would keep its own tasks and reminders, or AG-13 would hold workflow rules. With it there is one record type, two creators and no duplication. Tasks are created for people by the system, not only by people, so a person does not have to remember to create them.
- **3. Where.** AG-13 task service and reminder service (the same services a person's request calls), and the AG-13 event emitters. The Conductor side is AG-11. NEW: the task-create service, the reminder-schedule service, and the `task.*` and `reminder.*` events. Existing code: no task-create or reminder-schedule service and no `task.*` or `reminder.*` event (C6.4). A domain-event outbox exists (`apps/api/prisma/models/events-rails.prisma:15`). `ConductorBus` exists with no production consumer (`apps/api/src/events/conductor-bus.ts:23-24`). The capability registry reserves `tasker` (`TaskerService`) and `minder` (`MinderService`) with no class behind them (`packages/contracts/src/schemas/capability.ts:290-303`). The one note event emitted in code is `note.created` (`apps/api/src/notes/note.service.ts:122-127`; `packages/contracts/src/events/platform.events.ts:311-315`); `note.updated` and `note.deleted` are defined with no emitter (`platform.events.ts:338`, `:365`). AG-13 uses these three built names. The ports `TASK_PORT` and `TASK_CREATE_PORT` are on the unmerged branch `origin/feat/AG07-ME1-clients` only, registered as "external:AG-13" with absent adapters (`apps/api/src/case-shared/ports/port-registry.ts:329-330` on that branch).
- **4. Engine.** Rules. Doer: Tasker and Reminder. The Doer is the action the Conductor invokes; the subsystem it acts on is this module. No AI step; identical with AI off.
- **5. Rules.** Example: a Conductor rule "remind 14 days before every document deadline" calls AG-13 to create reminder occurrences on C-2026-00012. Client C sets "remind me about this lead Thursday" by hand, through the same AG-13 reminder service. Both produce identical `Reminder` rows on the same queue.
  1. AG-13 owns the records, the lifecycle, the screens and the APIs of tasks, reminders, notes, the timeline, the audit log and time entries.
  2. The Conductor owns the automation: when and why a task is created or a reminder is scheduled (rules, triggers, date-field planners, sequences).
  3. The Conductor calls AG-13's task-create service and reminder-schedule service to create work. These are the same services a person's request calls. `Conductor rule fires → AG-13 task-create → a normal Task, the same as one a person creates`.
  4. AG-13 emits `task.*`, `note.*` and `reminder.*` events that the Conductor subscribes to, for example `task.completed` and `note.created`. The note events are `note.created`, `note.updated` and `note.deleted`. `Client C completes the task → AG-13 emits task.completed → the Conductor's sequence advances`.
  5. Neither side re-implements the other. The contract is thin and documented.
  > **BR-18** (copied from Part C1): <!-- br:BR-18 -->AG-13 never embeds workflow rule logic. The Conductor never embeds task or reminder persistence. The contract is service calls one way and events the other way.<!-- /br -->
  6. Both paths exist for tasks and for reminders: the Conductor path and the path a person starts. Both write the same record type.
  > **BR-7** (copied from Part C1): <!-- br:BR-7 -->Reminders created by a user and reminders created by the Conductor are the same record type on the same queue. The Conductor owns when and why. AG-13 owns the record and its lifecycle (AG-13-60).<!-- /br -->
  7. A Conductor recipe can create a task with a due date. Examples: the "Call now" task for a new lead from a web form (AG-2-56), a post-consult task, a case-stage-entry task, a document-overdue task. These are examples, not rules.
  8. Standard deadlines are registered directly with the Minder by any module, always on, with no firm set-up (AG-11-47). The Conductor drives only firm-designed reminders.
  9. The Conductor never gives a new task to a deactivated or suspended user. Such a task is created unassigned and appears in the Unassigned list (AG-11-46, AG-13-62). `rule would assign to Client H, who is deactivated → task created with no assignee`.
  > **BR-19** (copied from Part C1): <!-- br:BR-19 -->A task may exist with no assignee and is then listed as Unassigned (AG-13-62). A deactivated or suspended user is never chosen as a new assignee, by a person or by the Conductor. Past assignments stay as history, shown "(Inactive) Name", or "(Deleted) Name" once the user is deleted (AG1-D1, AG1-D4).<!-- /br -->
  10. Every service call is validated by schema, the same for the Conductor as for a person (C5.1).
  11. Reminder scheduling, firing, recurrence and snooze run on the queue (Bull), not in the request. The API never blocks on delivery (C5.4).
- **6. States.** None of its own. A task created by the Conductor follows the task states (C2.1). A reminder created by the Conductor follows the reminder occurrence states (C2.2).
- **7. Data.** No new entity. The services write the `Task` (C3.2) and `Reminder` (C3.5) records. A reminder the Conductor created carries: created by (`createdBy`: a person or the Conductor), workflow (`workflowId?`: reference) and workflow action (`workflowActionId?`: reference). The Conductor's own records, `Workflow` and `WorkflowAction`, are defined in AG-11 (C3.10). Tenant boundary: `firm_id` on every row the services write. Retention: that of the task or reminder.
- **8. Access.** The Conductor's calls are system actions, logged as system (SA-11); they need no permission key. A person's call to the same services uses `agent/task:create` and `agent/reminder:create`. Every write is scoped to `firm_id`.
- **9. Events.** Emitted by AG-13 and read by the Conductor: `task.*` (AG-13 names `task.created`, `task.assigned`, `task.updated` and `task.completed`), `note.*` (AG-13 names `note.created`, `note.updated` and `note.deleted`) and `reminder.*` (AG-13 names no single reminder event). Audit entries are those of the task and reminder cards.
- **10. Safety.** AG-13 holds no workflow rule logic. The Conductor holds no task or reminder storage. A task the Conductor cannot assign is created unassigned, not lost.
  **Person decides:** the firm decides its automation rules in AG-11. A person completes, reassigns or cancels each task and reminder the Conductor created, the same as their own.
  **Duplicate beats a miss (AG16-60):** AG-13 states none for this card.
- **11. Tests.**
  - US-13: Given the recipe that creates the "Call now" task for a new lead from a web form (AG-2-56), when such a lead is created, then the Conductor calls AG-13's task-create service and a normal Task is produced, the same as one created by a person. Given I complete it, then AG-13 emits `task.completed` and the Conductor's sequence advances. Neither side re-implements the other.
  - Given a Conductor rule and Client C each create a reminder on C-2026-00012, then both are `Reminder` rows of the same type on the same queue.
  - Failure state: given a Conductor rule would assign a task to Client H, who is deactivated, then the task is created unassigned, appears in the Unassigned list, and Client H is not notified.
  - Failure state: given a Conductor call with input that fails the schema, then nothing is saved.
  - AI OFF: same results (no AI step).
- **12. Edge cases.**
  - Automation tries to assign a task to a deactivated or suspended user → the task is created unassigned, not lost, and appears in the Unassigned list. The assignee is never notified (AG-11-46).
  - A reminder created by the Conductor for a record that is later deleted → skipped as stale at fire time. No orphaned nag.
  - **Clicks:** none added or removed.
- **13. Non-goals.** No workflow rule logic in AG-13. No task or reminder storage in the Conductor. No second task or reminder record type for automation.
- **14. Mode.** HARDEN (service contract, worker and queue, tenancy).
<!-- src: 75, 306, 318, 325, 332, 341, 438-446, 502, 615, 626, 627, 737-738, 767, 783, 785, 828, 842 -->

#### AG-13-61 — Notification wiring      Decision: AG16-14, AG16-105(2), AG16-22, AG07-D6, AG07-D20(g), BUILD-27, AG13-D12, AG13-D14   Status: Not built

- **1. Outcome.** A staff member is told when a task is assigned to them, when someone @mentions them, when their reminder fires, and when a deadline has no active owner, on the channel they chose themselves.
- **2. Why.** A notification is useful only when it hands a person work. The product owner ruled that staff are notified only when handed work (AG07-D6), that each person sets their own channel with no firm matrix (AG16-14), and that three more notices are kept: @mentions, a person's own reminders, and "a deadline nobody is watching" (AG07-D20(g)).
- **3. Where.** AG-13 raises the events in the task, note and reminder services. AG-11's Notification Doer sends the notices; AG-11 owns `Notification` and `NotificationPreference` (BUILD-27). Personal settings are in AG-16 (My account → Notifications). NEW: all of it. Existing code: no notification store and no Notification Doer (C6.4: no code found). The table `StaffNotificationPreference` belongs to mailbox alerts, not to this card (`apps/api/prisma/models/sa8-messaging.prisma:138`).
- **4. Engine.** Rules. Doer: the Notification Doer (AG-11). No AI step; identical with AI off.
- **5. Rules.** Example: Client F assigns a task on C-2026-00012 to Client C. AG-13 raises the task-assigned event. Client C's own settings say in-app and email, so the Notification Doer sends both. Until the Notification Doer lands (it is required before go-live, AG02-D31), the task shows in Client C's My Tasks.
  1. AG-13 wires four notifications, sent through the Notification Doer: task-assigned, `note-mention`, `reminder-fired` and orphaned-deadline (AG-13-66).
  2. Each person's own settings decide the channel (My account → Notifications). There is no firm notification matrix (AG16-14). `Client C chose in-app only → Client C gets in-app only`. Mention notifications are notification group 5 "Mentions": in-app and email, both on by default; each person may switch either off (AG16-14, AG16-105(2); home AG-16). `Client F changes nothing → a mention reaches her in-app and by email`.
  3. A case event raises no staff notification from this module. Staff are notified only when handed work: assigned to me, review requested from me, my review sent back (AG07-D6; "approval waiting" removed by AG07-D35, 22 Nov).
  4. Task assigned is the "assigned to me" notification. Creating or reassigning a task raises it for the assignee, if there is one. The case rule is AG-7-39. Each person's choices are in AG-16. AG-13 adds no control.
  5. The four events are raised now. The notices are sent by AG-11's Notification Doer. The Doer is required before Release 1 go-live and lands before or with AG02-ME2 (AG02-D31, 30 Nov). Until it lands, no notice is sent for task assigned, note mention, reminder fired or the orphaned-deadline notice. The work shows in My Tasks, the reminders lane and Needs you (BUILD-27).
  6. `note-mention`, `reminder-fired` and the orphaned-deadline notice ("a deadline nobody is watching") are kept as written (AG07-D20(g)). "Client messaged me" is kept in AG-10.
  7. A `note-mention` notification links to the note in context (AG-13-22). It goes only to active staff who can see the record the note is on, because only they are offered in the picker; a mention never grants access to a record (AG13-D12). A `reminder-fired` notification is the staff part of a fired reminder (Chapter 5).
  8. Push alerts to other people exist only for government deadlines and overdue Needs-you items. AG-16 and AG-11 own them.
  9. An overdue task reminds its assignee as usual. Nobody else is alerted, except through the government-deadline alert when the task is linked to one. "Overdue by person" (AG-13-68) is a list and sends no alert (AG16-22).
  10. A staff notice is not a client email and is never copied.
  > **BR-22** (copied from Part C1): <!-- br:BR-22 -->A reminder emailed to the client is one that a person created (recipient scope Client or Both, channel Email or Both). It is sent through AG-10's single send path (AG-10 BR-1) and its consent gate (AG-10-22). It is an email a person writes. On a case it is copied like any email a staff member writes on that case (CC-8, AG13-D7); the home of the copy rule is AG-10-89, and AG-13 adds no copy rule of its own. When the person writes the reminder on a case, the case's copy list is shown as Cc chips, pre-filled, and the person may remove any chip for this reminder. A reminder on a record with no case is not copied (AG-10-89). A reminder that the Conductor creates, or that the Minder creates for a standard deadline, goes to staff only, as a notification, and never emails or messages the client (AG13-D5). Reminders and notifications to staff (the assigned user's part of a reminder, `note-mention`, `reminder-fired`, the orphaned-deadline notice, "Remind me if no reply", reminders from the Conductor or the Minder) are not client emails and are never copied.<!-- /br -->
  11. A deactivated or suspended user is never notified (AG-13-64).
  > **BR-15** (copied from Part C1): <!-- br:BR-15 -->An `@mention` resolves only to users of the same firm. A cross-tenant mention is impossible. The picker offers only active staff who can see the record; suspended people are not offered; a mention never grants access to a record (AG13-D12). Deactivated users are never offered, mentioned or notified (AG-13-64).<!-- /br -->
  12. Passport and financial numbers are never put into the content of a notification (C5.3).
- **6. States.** None in AG-13. The state of a notification belongs to AG-11.
- **7. Data.** No new entity in AG-13. `Notification` and `NotificationPreference` are defined elsewhere and owned by AG-11 (C3.10, BUILD-27). They are wired for task-assigned, `note-mention`, `reminder-fired` and orphaned-deadline. Tenant boundary: `firm_id`. Retention: AG-13 states none.
- **8. Access.** AG-13 states no permission key for receiving a notification. The orphaned-deadline notice goes to users holding `agent/case:assign` (AG-13-66). An @mention reaches same-firm users only, and only active staff who can see the record the note is on (AG-13-22, AG13-D12).
- **9. Events.** AG-13 raises the events behind task-assigned (`task.assigned`), `note-mention`, `reminder-fired` and orphaned-deadline. The Notification Doer consumes them. AG-13 names no audit entry for a notification.
- **10. Safety.** Quiet by default: only the four notices above leave this module. Personal data is never written to system logs or traces. Passport and financial numbers are never put into a notification.
  **Person decides:** each person chooses their own channels in AG-16. The firm sets nothing for them.
  **Duplicate beats a miss (AG16-60):** the orphaned-deadline notice (AG-13-66) goes to every user who holds `agent/case:assign`, so a deadline with no active owner is not missed. No extra message goes to a client.
- **11. Tests.**
  - Given Client F assigns a task to Client C, then the task-assigned event is raised; once AG-11's Notification Doer lands (required before go-live, AG02-D31), Client C is notified on the channels he chose; until then the task shows in his My Tasks.
  - Given Client C @mentions Client F in a note, then Client F gets a `note-mention` notification that links to the note. Given Client F has changed no setting, then it reaches her in-app and by email (group 5 "Mentions", both on by default).
  - Given the stage of C-2026-00012 changes, then AG-13 raises no staff notification.
  - Failure state: given Client H is deactivated, then she is never notified.
  - Given Client C has an overdue task, then Client C is reminded as usual and nobody else is alerted.
  - AI OFF: same results (no AI step).
- **12. Edge cases.**
  - @mention of a deactivated user or a user of another firm → a cross-tenant mention is impossible; a deactivated user is never offered as an @mention or as an assignee, and is not notified (BR-15, AG-13-64).
  - @mention of a suspended person, or of a colleague who cannot see the record the note is on → not offered in the picker, so no `note-mention` is sent (AG-13-22).
  - Automation tries to assign a task to a deactivated or suspended user → the assignee is never notified (AG-11-46).
  - Overdue task → the assignee is reminded as usual; no one else is alerted, except through the government-deadline alert when the task is linked to one.
  - Overdue task with no assignee → no one is reminded, because there is no assignee.
  - **Clicks:** none added or removed.
- **13. Non-goals.** No firm notification matrix. No notification for a case event. No notification to anyone else about an overdue task: "Overdue by person" is a list, with no alert. No notification control in AG-13. No copy (Cc) on a staff notice.
- **14. Mode.** HARDEN (worker and async delivery, personal data in notices).
<!-- src: 39, 41, 64, 65, 70, 89, 113, 211, 306, 320, 325, 329, 330, 361, 503, 623, 630, 681, 764, 767, 769, 770, 837, 882, 927 -->

#### AG-13-71 — Task from an email ("Make task")      Decision: AG16-36, AG16-29, AG16-33, AG16-61, AG16-63, AG16-76, AG13-D4   Status: Not built

- **1. Outcome.** Staff turn an email into a task in one click, assigned to the right person.
- **2. Why.** About 65% of the human email threads in 14 days asked for an action (`research/research-notes/Mailbox connection design for ExpatReady/inbox_mix_snapshot.md` §3).
- **3. Where.** AG-13 task service (create). The "Make task" button on a thread is AG-10's; AG-10 places it in the thread actions. `Task` gains `sourceMessageId` (C3.2). NEW: the task service, the link and the button. Existing code: none (C6.4: no code found).
- **4. Engine.** Rules + AI. Doer: Tasker. AI step: the Sorter suggests a clearer title; it is plan-gated and locked until the provider is recorded. AI OFF: the title is the email subject.
- **5. Rules.** Example: the subject is "Re: Re: Documents", from Client B, on case C-2026-00012, whose owner is Client C. Today is Mon 9 Nov 2026, with no closed days. The form shows title "Re: Re: Documents", assignee Client C, due Wed 11 Nov. On Fri 13 Nov the due date is Tue 17 Nov. With AI on, the suggestion is "Send Client B the missing ECA".
  1. "Make task" is available on any email. A click opens a task form with these values:
     - title = the email subject;
     - assignee = the email's owner (the case officer for a case, the file owner for a client, the lead owner for a lead) (AG16-29);
     - due = 2 working days after today; weekends and the closed days of the case's office are skipped (AG-11-110, AG-11-119; AG16-61(5));
     - linked to the email;
     - attached to the record the email is filed to.
     `Mon 9 Nov → due Wed 11 Nov; Fri 13 Nov → due Tue 17 Nov`.
  2. One click on Save creates the task.
  3. With AI on, the Sorter's suggested title is shown for the person to accept or ignore. `subject "Re: Re: Documents" → suggestion "Send Client B the missing ECA"`.
  4. The task appears in the assignee's My Tasks. When it is due today or overdue, it also appears on their home screen (AG-11-115).
  5. The default assignment to the email's owner needs no `agent/task:assign`. Choosing a different assignee needs that key (AG13-D4).
- **6. States.** Task states (C2.1).
- **7. Data.** On the task (`Task`, C3.2): source email (`sourceMessageId?`: reference; the id of the stored email, AG-10); host type and host id (`entityType/entityId`, that is `entityType` and `entityId`: reference) = the record the email is filed to. Tenant boundary: `firm_id`. Retention: that of a task (30 days in Recently deleted after a delete, AG-13-70).
- **8. Access.** `agent/task:create`. "Make task" assigns the email's owner by default without `agent/task:assign`; choosing a different assignee still needs `agent/task:assign` (AG13-D4). Visibility follows the record (AG-13-67).
- **9. Events.** `task.created`; an audit entry; the timeline shows "Task from email".
- **10. Safety.** The subject is personal data: it is not written to logs. The title is sent to the model only as delimited data (AG-11-94). The AI gives a suggestion only; the person decides (AG-11-113).
  **Person decides:** the person chooses to make the task, accepts or ignores the suggested title, and may change the assignee and the date. ExpatReady never makes a task by itself (AG16-36, AG16-76).
  **Duplicate beats a miss (AG16-60):** AG-13 states none for this card.
- **11. Tests.**
  - Given an email filed to Client B's case whose owner is Client C, when Client F clicks Make task and Save, then a task exists for Client C, due in 2 working days, linked to the email.
  - Given Client F clicks Make task on a Friday, then the due date is the following Tuesday; given the Monday is a closed day, then it is Wednesday.
  - Failure state: given Client I cannot see Client B's case, then she has no Make task button for that email.
  - AI OFF: given AI OFF, then the title equals the subject and no model call is logged.
- **12. Edge cases.**
  - Email not filed to any record (Unmatched) → the task is attached to nothing and assigned to the person who clicked.
  - Email later moved to another record → the task stays where it is.
  - Owner deactivated → the task is created unassigned (AG-13-62).
  - **Clicks:** one click on Make task and one on Save; none added.
- **13. Non-goals.** No automatic tasks from every email, no email-triggered task templates, no rules engine (AG16-36). No two-way completion with the email.
- **14. Mode.** THIN SLICE.
<!-- src: 44, 45, 46, 55, 56, 59, 86, 521, 556-579, 673, 883, 884, 923, 925 -->

#### AG-13-65 — Tasks from dated case items      Decision: AG17-D10, AG17-D55, AG17-D70, AG13-D2, AG13-D10, AG13-D14   Status: Not built

- **1. Outcome.** A case officer sees each dated item of a case as a task in My Tasks, and ticks it off in one place only.
- **2. Why.** Only work that has an owner and a due date belongs in My Tasks; small checklist ticks stay inside the file. A person must not have to complete the same work twice, once on the file and once in My Tasks.
- **3. Where.** AG-13 task service (create, complete, reopen). The dated items belong to the case modules; standard deadlines are registered with the Minder (AG-11-47). NEW: all of it. Existing code: none (C6.4: no code found). This card depends on the Minder; the name `minder` is reserved in the capability registry and no class exists (`packages/contracts/src/schemas/capability.ts:290-303`).
- **4. Engine.** Rules. Doer: Tasker and Minder. No AI step; identical with AI off.
- **5. Rules.** Example: C-2026-00012 has a dated item owned by Client C and due Fri 20 Nov 2026. A task for Client C, due Fri 20 Nov, appears in his My Tasks with a link to the file. Client C completes the task in My Tasks, and the item on the file is completed too.
  1. AG-13 must accept tasks created from dated case items (for example an LMIA step). Only an item with an owner and a due date creates a task. `item with owner Client C and due date 20 Nov → task`.
  2. Each such task carries the owner, the due date and a link to the file.
  3. This includes standard deadlines registered with the Minder (AG-11-47). Any module registers them directly, always on, with no firm set-up.
  4. A small checklist tick without an owner and a date must not create a task. `checklist tick, no owner, no date → no task; it stays inside the file`.
  5. Completing in either place completes both. Completing the task completes the case item. Completing the item completes the task. `Client C completes the task in My Tasks → the item on the file is completed`.
  6. Reopening one reopens the other.
  7. The task appears in My Tasks with its type label (AG-13-5). The Individual / Corporate view never hides it.
  8. For a task created from a dated case item or a standard deadline, completing the case item completes the task. The task's subtasks stay as they are (AG13-D2). Recording the case item is never blocked by a subtask (AG13-D10). `the item on the file is completed while the task has one open required subtask → the task is Completed; the subtask stays open`.
  9. The required-subtask gate applies only when a person completes the task itself. `Client C completes the task in My Tasks while a required subtask is open → blocked`.
  > **BR-5** (copied from Part C1): <!-- br:BR-5 -->A Task with open required subtasks cannot reach `Completed`. Completion stamps `completedAt` and `completedBy`, and may emit an event that the Conductor consumes. Reopen is allowed and audited. Subtasks never change on their own: completion does not tick open optional subtasks, and reopening leaves every subtask as it was. For a task created from a dated case item or a standard deadline, completing the case item completes the task and leaves its subtasks as they are; the required-subtask gate applies only when a person completes the task itself (AG-13-65).<!-- /br -->
- **6. States.** Task states (C2.1). The moves to Completed and back to Open are mirrored between the task and its case item. The move to Completed that follows a completed case item has no subtask guard; the move a person makes on the task itself keeps the guard of BR-5.
- **7. Data.** On the task (`Task`, C3.2): source item (`sourceItemRef?`: reference). It is the link to the dated case item or Minder deadline that created the task, and it drives two-way completion. Also assignee (`assigneeUserId?`: reference) = the item's owner, and due date (`dueDate?`: date-time) = the item's due date. Tenant boundary: `firm_id`. Retention: that of a task (AG-13-70).
- **8. Access.** Tasks made from case items are system actions, logged as system (SA-11); AG-13 names no permission key for them. The task is visible by the rule of AG-13-67.
- **9. Events.** AG-13 names no event specific to this card. The task's create and complete follow the task cards (`task.created`, `task.completed`).
- **10. Safety.** A small tick never becomes a task, so My Tasks holds only owned, dated work. Recording a case item is never blocked by a subtask of its task.
  **Person decides:** the person completes or reopens the work, in My Tasks or on the file. ExpatReady only keeps the two in step.
  **Duplicate beats a miss (AG16-60):** AG-13 states none for this card.
- **11. Tests.**
  - Given a dated item on C-2026-00012 with owner Client C and due date Fri 20 Nov 2026, then a task for Client C, due that day and linked to the file, appears in his My Tasks with its type label.
  - Given Client C completes that task in My Tasks, then the item on the file is completed. Given the item is completed on the file, then the task is completed.
  - Given Client C reopens the task, then the item is reopened.
  - Given the task from that item has one open required subtask, when the item is completed on the file, then the item is recorded, the task is Completed, and the subtask stays open.
  - Failure state: given the same task with one open required subtask, when Client C completes the task itself in My Tasks, then it is blocked with a clear message, and the item on the file is not completed.
  - Failure state: given a checklist tick with no owner and no date, then no task is created.
  - AI OFF: same results (no AI step).
- **12. Edge cases.**
  - A task that came from a case item is completed in My Tasks, or the item is completed on the file → both are completed; reopening one reopens the other.
  - The case item is completed while its task has an open required subtask → the task is completed and its subtasks stay as they are; recording the case item is never blocked by a subtask.
  - A person completes the task itself while a required subtask is open → blocked (BR-5).
  - A corporate-file task viewed while in the Individual view → still shown in My Tasks with its type label; the view never hides it (AG-13-5).
  - **Clicks:** removes one tick per item (the person completes it once, not twice); none added.
- **13. Non-goals.** No task from a checklist tick that has no owner and no date. No second copy of the case item's data in the task beyond the owner, the due date and the link.
- **14. Mode.** HARDEN (schema: `sourceItemRef`; depends on the Minder worker).
<!-- src: 140, 141, 314, 332, 511, 673, 772, 773, 876 -->

#### AG-13-66 — Orphaned standard deadlines      Decision: AG17-D56, AG01-30(1), AG17-D81, AG13-D14   Status: Not built

- **1. Outcome.** When a standard deadline falls on a file whose owner is no longer active, the people who can reassign cases are told, so the deadline still reaches someone.
- **2. Why.** Work for a person who has left goes quietly to the Unassigned list, with no alert emails and no repeat reminders. For a standard deadline that is not safe: a deadline nobody is watching would be missed. This is the one narrow exception (AG17-D56; AG01-30(1)).
- **3. Where.** AG-13 task service and the event behind the orphaned-deadline notice. The Minder (AG-11-47) fires the standard deadline. AG-11's Notification Doer sends the notice (AG-13-61). NEW: all of it. Existing code: none (C6.4: no code found).
- **4. Engine.** Rules. Doer: Minder (fires the deadline), Tasker (creates the task), the Notification Doer (sends the notice). No AI step; identical with AI off.
- **5. Rules.** Example: Client H has left Maple Immigration and is deactivated. A standard deadline fires on a file she owned. The task is created unassigned and shows in the Unassigned list. Client F, who holds `agent/case:assign`, is notified: "<file> — <deadline> — no active owner. Reassign?".
  1. When a standard deadline fires on a file whose owner has been deactivated, the task must be created unassigned (AG-13-62, AG-13-64). `owner Client H deactivated → task with no assignee, in the Unassigned list`. If the case is later reassigned, the task can be assigned from the Unassigned list.
  2. In the same case, the firm's users who can reassign cases (users holding `agent/case:assign`) must be notified. The notice reads: "<file> — <deadline> — no active owner. Reassign?".
  3. When the file owner is suspended, the same alert goes out to the same users. No task is created and nothing is moved. The suspended person gets nothing. The case stays with them (AG01-30(1)). `owner Client C suspended, deadline in 2 days → holders of agent/case:assign alerted; no task; the case is still Client C's`.
  4. This applies to standard deadlines only. Other automation tasks keep the quiet Unassigned-list behaviour (AG-11-46): no alert email and no repeat reminder.
  5. The notice follows each recipient's own notification settings (AG-13-61, AG16-14). Until the Notification Doer is built, no notice is sent (AG-13-61 rule 5).
  6. The notice is a staff notice. It is not a client email and is never copied.
  > **BR-22** (copied from Part C1): <!-- br:BR-22 -->A reminder emailed to the client is one that a person created (recipient scope Client or Both, channel Email or Both). It is sent through AG-10's single send path (AG-10 BR-1) and its consent gate (AG-10-22). It is an email a person writes. On a case it is copied like any email a staff member writes on that case (CC-8, AG13-D7); the home of the copy rule is AG-10-89, and AG-13 adds no copy rule of its own. When the person writes the reminder on a case, the case's copy list is shown as Cc chips, pre-filled, and the person may remove any chip for this reminder. A reminder on a record with no case is not copied (AG-10-89). A reminder that the Conductor creates, or that the Minder creates for a standard deadline, goes to staff only, as a notification, and never emails or messages the client (AG13-D5). Reminders and notifications to staff (the assigned user's part of a reminder, `note-mention`, `reminder-fired`, the orphaned-deadline notice, "Remind me if no reply", reminders from the Conductor or the Minder) are not client emails and are never copied.<!-- /br -->
  7. A deactivated or suspended user is never chosen as the assignee of the new task.
  > **BR-19** (copied from Part C1): <!-- br:BR-19 -->A task may exist with no assignee and is then listed as Unassigned (AG-13-62). A deactivated or suspended user is never chosen as a new assignee, by a person or by the Conductor. Past assignments stay as history, shown "(Inactive) Name", or "(Deleted) Name" once the user is deleted (AG1-D1, AG1-D4).<!-- /br -->
- **6. States.** The task is created Open with no assignee (C2.1). AG-13 states no state for the notice.
- **7. Data.** No new field. The task (`Task`, C3.2) has an empty assignee (`assigneeUserId?`: reference; empty means Unassigned) and a source item (`sourceItemRef?`: reference) that points to the Minder deadline (AG-13-65). The notice uses `Notification`, defined elsewhere (C3.10). Tenant boundary: `firm_id`. Retention: that of a task (AG-13-70).
- **8. Access.** The notice goes to users holding `agent/case:assign`. The unassigned task is visible to holders of `agent/task:view.all` or `agent/task:assign` (AG-13-62, BR-21).
- **9. Events.** `task.created` for the unassigned task. The orphaned-deadline notification (AG-13-61). AG-13 names no audit entry specific to this card.
- **10. Safety.** No work moves by itself: the case is not reassigned, and a suspended person's case stays with them. Only standard deadlines raise this notice.
  **Person decides:** a person who holds `agent/case:assign` decides whether to reassign the case and who takes the task. ExpatReady only asks "Reassign?".
  **Duplicate beats a miss (AG16-60):** every user who holds `agent/case:assign` gets the notice, so the deadline is not missed if one of them is away. No extra message goes to a client.
- **11. Tests.**
  - Given Client H is deactivated and owns a file, when a standard deadline fires on it, then the task is created unassigned and the holders of `agent/case:assign` are notified "<file> — <deadline> — no active owner. Reassign?".
  - US-14: Given Client C is suspended and owns a case with a standard deadline in 2 days, when the reminder is due, then Client C gets nothing and the holders of `agent/case:assign` are alerted "<file> — <deadline> — no active owner. Reassign?", with no task created and the case still Client C's.
  - Failure state: given another automation task (not a standard deadline) whose assignee is deactivated, then the task goes to the Unassigned list and no notice is sent.
  - AI OFF: same results (no AI step).
- **12. Edge cases.**
  - A standard deadline fires on a file whose owner is deactivated → the task is created unassigned and the firm's reassign-capable users are notified. If the case is later reassigned, the task can be assigned from the Unassigned list.
  - The owner is suspended → the same reassign-capable users are alerted, no task is created, the suspended person gets nothing and the case stays with them. There is no task to assign later (AG01-30(1)).
  - **Clicks:** none added or removed.
- **13. Non-goals.** No notice for automation tasks that are not standard deadlines. No automatic reassignment of the case or the task. No task when the owner is only suspended. The alert to users who can reassign cases 2 days before a government deadline and on the day is the escalation rule of AG-16 and AG-11 (AG16-22, AG17-D81); it is not this card.
- **14. Mode.** HARDEN (worker and async, notification).
<!-- src: 69, 70, 142, 146, 315, 330, 512, 627, 630, 681, 740-741, 771, 876, 915 -->

#### AG-13-68 — "Overdue by person" also lists Waiting-on-us threads      Decision: AG16-22, AG16-29, AG16-42, AG16-51, AG16-55, AG16-60, AG16-63, AG16-67, AG16-76, AG16-83, AG16-89, SA6-D6, AG10-D5(3)(4), AG10-D18(2)   Status: Not built

- **1. Outcome.** The Owner (or anyone who may see the items) checks in one list which person has overdue tasks or client emails waiting for an answer, with no alert sent.
- **2. Why.** Clients re-asked after 1 to 4 days in 4 threads in 14 days, and only about 4 human replies left info@ in that time (`research/research-notes/Mailbox connection design for ExpatReady/inbox_mix_snapshot.md` §3). The product owner chose lists over alerts, 15 and 17 Oct. Case Manager job: "When I review the team, I want to see overdue tasks by person and reassign in bulk."
- **3. Where.** AG-13 team view (this card). The thread data and the "Waiting on us" mark are AG-10's. The clocks are AG-11-110 and AG-11-119. NEW: the read model, for both the overdue-task part and the thread part. Existing code: none (C6.4: no code found).
- **4. Engine.** Rules (a list). Doer: none. No AI step; identical with AI off.
- **5. Rules.** Example: Client B writes on Mon 9 Nov 2026 on a thread filed to C-2026-00012, owned by Client C. Nobody answers, and there are no closed days. On Thu 12 Nov the thread is listed under Client C as "Waiting on us · 3 days". On Wed 11 Nov it is not listed. Client C also has 2 overdue tasks, so his row reads "Client C — 2 overdue tasks · 1 waiting on us".
  1. The team view must list overdue tasks grouped by assignee, for users who can see those tasks (AG-13-67), with bulk reassign (AG-13-6). "Overdue" is derived at read time.
  > **BR-3** (copied from Part C1): <!-- br:BR-3 -->Task due dates, "overdue", reminder fire times and recurrence are computed in the firm or office time zone, safe across daylight-saving changes, and never on the server clock. "Overdue" is derived at read time and is never a stored state. A due date counted in working days uses the firm's closed days and moves earlier, never later (AG-13-69). Once a second office exists, the time zone and closed days of the case's office apply (AG-11-119).<!-- /br -->
  2. The list must also show each filed conversation with a client or lead that AG-10 marks Waiting on us for more than 2 working days. It is listed under its owner, whether it is in a firm mailbox, a personal mailbox, WhatsApp or portal chat (AG16-67, AG10-D5(3), AG-10-76).
  3. The owner is the conversation owner (AG-10-76): the record's owner (case officer, file owner, lead owner), unless the thread was assigned to someone else in AG-10 (AG-10-76, AG16-89). For a WhatsApp or portal-chat conversation, the owner is the officer of the case the client's last message is tagged to; a General message goes to the file owner; a manual assignment sticks (AG10-D18(2); the rule is AG-10-76's). Client B's last portal message is tagged to C-2026-00012 → listed under Client C.
  4. A reply sent outside ExpatReady (for example from Gmail) is synced and resets the wait. What starts and what clears "Waiting on us" is AG-10-76's rule (AG10-D5(4)): an automatic reply from the client does not start it, an automatic message from the firm does not clear it, and only a person's reply or "No reply needed" clears it. This list reads that state and adds no rule.
  5. The label counts calendar days. The threshold counts working days, on the closed days of the office of the thread's case (AG-11-110, AG-11-119). The counting is the same as AG-11-115. `client writes Mon 9 Nov, today Thu 12 Nov, no closed days → "Waiting on us · 3 days"; today Wed 11 Nov → not listed`.
  6. A person's row reads "Client C — 2 overdue tasks · 1 waiting on us". A person with neither is not listed. Rows are ordered by name.
  7. A thread with no owner is listed under "Unassigned" (AG16-55).
  8. A personal-mailbox thread shows its subject and age. The email is already filed and follows normal case visibility (AG16-67(4)).
  9. Tasks can be reassigned in bulk (AG-13-6). Threads are assigned one at a time in AG-10 ("Assign to…", "Take it"; AG16-89).
  10. No alert goes to anyone. It is a list the Owner checks anytime, not an alert (AG16-51).
- **6. States.** None.
- **7. Data.** None new. `firm_id` on every read. The list is paginated (C5.4). Retention: none; the list stores nothing.
- **8. Access.** Tasks: the visibility of AG-13-67. Threads: the visibility of the record the thread is filed to (SA6-D1). The team view itself: users who can see those items. AG-13 names no separate permission key for the team view.
- **9. Events.** None.
- **10. Safety.** Quiet by default (AG16-42): nothing is pushed. An item on a record the viewer cannot see is not listed (SA6-D6, AG16-83 item 12). The subject is shown on screen only to users who can see the record the thread is filed to (AG16-67(4)). "Never logged" means the subject is never written to logs; it does not hide the subject from screens (AG16-83 item 12).
  **Person decides:** the Owner decides whether to ask the person, reassign or do nothing; nothing is sent by this list.
  **Duplicate beats a miss (AG16-60):** a client message in a personal mailbox or WhatsApp is listed here, so it is no longer invisible to the firm. This is a duplicate for what staff can see; no message goes to a client.
- **11. Tests.**
  - Given Client C has 2 overdue tasks and 1 thread waiting 3 working days, when Client F opens Overdue by person, then Client C's row shows both counts and nothing is sent to anyone.
  - Given a thread waiting exactly 2 working days, then it is not listed.
  - Failure state: given a viewer who cannot see Client C's client, then that client's items are not listed.
  - Given a client WhatsApp message unanswered for 3 working days on Client C's file, then it is listed under Client C; given Client C replies from Gmail, then it disappears at the next read.
  - Given a client portal-chat message unanswered for 3 working days, tagged to C-2026-00012 owned by Client C, then it is listed under Client C (AG10-D5(3), AG10-D18(2)).
  - AI OFF: same results (no AI step).
- **12. Edge cases.**
  - Thread answered while the list is open → it disappears at the next read.
  - A thread on a case whose office has a closed day inside the period → that day is not counted.
  - Overdue task with no assignee → no one is reminded, because there is no assignee; it stays visible in the Unassigned list (AG-13-62) and under "Overdue by person".
  - Overdue task → the assignee is reminded as usual; no one else is alerted, except through the government-deadline alert when the task is linked to one.
  - **Clicks:** none added; the Owner sees the full picture in one list instead of three places.
- **13. Non-goals.** No alert, no email, no ticket numbers, no statuses, no SLA settings, no "someone is replying" marker (AG16-29). No notification to a manager about an overdue task: this is a list, with no alert (AG16-22).
- **14. Mode.** THIN SLICE.
<!-- src: 41, 44, 48, 50, 53, 54, 56, 57, 59, 61, 63, 112, 121, 132, 279, 320, 517, 529-554, 611, 769, 770, 841, 883, 884, 926 -->

#### AG-13-73 — Money and signing items on the home screen      Decision: MS-D6, MS-D12, MS-D20(6), MS-D20(8), AG05-D4   Status: Pointer

Pointer only. The home screen is specified only in AG-11-115. The five items below appear there. AG-13 adds no task, reminder, notification or control for any of them, and each rule stays in its home epic.

1. **Deposit request** waiting to be sent: in Needs you, for the case lead, or for the file owner before a case exists. Home: AG-06 (MS-D6(1), MS-D20(8)).
2. **Close-out**: one item for a closed case that still has money to settle, for the same person. Home: AG-06 (MS-D12, MS-D20(8)).
3. **To move**: one item, and only when something has waited more than 25 days. Home: AG-06 (MS-D20(6)).
4. **Declined retainer**: "Declined" shows on the prospect or case and gives the case lead, or the file owner, one item. Home: AG-05 (AG05-D4(8)).
5. **Countersign**: a countersign request notifies only the retainer's representative; a wait for the firm shows on the representative's Needs you. Home: AG-05 (AG05-D4(2), (6)).

Test (US-15): Given a deposit request waits for Client C, then it shows in his Needs you (AG-11-115) and no task appears in My Tasks from AG-13.
<!-- src: 80, 523, 744, 750 -->

---

# Part C — Rules and tests

Part C holds what every chapter shares: the business rules, the states, the data model, the permission keys, the non-functional rules, what exists in code today, and the acceptance tests. Read it when a card points to it. A card never says "as in Part C" in place of a rule; the card names what it needs and copies its business rules by script from C1.

### C1 Business rules

There are 22 rule numbers, BR-1 to BR-22. 21 rules are live. BR-20 is withdrawn and keeps its number. Each rule sits under its own heading. The text between the `br` markers is the one text that cards copy, with its ID. "Used by" lists the AG-13 requirement IDs that AG-13 ties to the rule. "Decisions" lists the decision IDs that shaped the rule. Examples use the Client E family of Part A. "The Conductor" is the automation engine (the Conductor, AG-11).

#### BR-1 Attach to any record

<!-- br:BR-1 -->
Every cross-cutting record (Task, Subtask, Reminder, Note, Timer, Activity, Audit) is keyed by `(entityType, entityId)` and is also stamped with `firm_id`. Isolation never depends on the join to the host record. `entityType` is a controlled value that can be extended by configuration.
<!-- /br -->

Copied into cards (by script): AG-13-1, AG-13-20, AG-13-10, AG-13-30, AG-13-40, AG-13-50.

Example: Client C adds a note to case C-2026-00012. The note is saved with `entityType` = `case`, the case's id as `entityId`, and Maple Immigration's `firm_id`.
Used by: AG-13 names no requirement ID for this rule. The attach model is in C3.1.
Decisions: None.

#### BR-2 Tenant isolation on every row and every path

<!-- br:BR-2 -->
Every read, write, edit and delete is scoped to the caller's `firm_id`, enforced by row-level security (RLS). An edit or a delete by id alone is forbidden. A cross-tenant read is for the Super Admin only, through `system/*`.
<!-- /br -->

Copied into cards (by script): AG-13-67, AG-13-70, AG-13-1, AG-13-20, AG-13-24, AG-13-16, AG-13-44, AG-13-50.

Example: A user of another firm sends an edit request with the id of Client C's note. The server resolves the note inside the caller's own firm, finds nothing, and denies the request.
Used by: AG-13-24.
Decisions: None.

#### BR-3 Time zone correctness

<!-- br:BR-3 -->
Task due dates, "overdue", reminder fire times and recurrence are computed in the firm or office time zone, safe across daylight-saving changes, and never on the server clock. "Overdue" is derived at read time and is never a stored state. A due date counted in working days uses the firm's closed days and moves earlier, never later (AG-13-69). Once a second office exists, the time zone and closed days of the case's office apply (AG-11-119).
<!-- /br -->

Copied into cards (by script): AG-13-5, AG-13-69, AG-13-10, AG-13-12, AG-13-15, AG-13-68.

Example: Client C's task on C-2026-00012 is due Fri 20 Nov 2026. Whether it is overdue is worked out in Maple's time zone (America/Toronto) each time the list is read. No "overdue" status is saved.
Used by: AG-13-69.
Decisions: AG16-7, AG16-45, AG16-51, AG16-14.

#### BR-4 Note visibility wall

<!-- br:BR-4 -->
`internal-only` is the default. `client-visible` is a deliberate, audited and badged action. Portal and client reads return only `client-visible` notes and timeline items, filtered on the server. An internal note can never be exposed by a client-facing path.
<!-- /br -->

Copied into cards (by script): AG-13-21, AG-13-33.

Example: Client C writes a note about a risk on Client B's case and leaves it `internal-only`. Client B opens the portal and the note is not there.
Used by: AG-13 names no requirement ID for this rule.
Decisions: None.

#### BR-5 Task completion gating

<!-- br:BR-5 -->
A Task with open required subtasks cannot reach `Completed`. Completion stamps `completedAt` and `completedBy`, and may emit an event that the Conductor consumes. Reopen is allowed and audited. Subtasks never change on their own: completion does not tick open optional subtasks, and reopening leaves every subtask as it was. For a task created from a dated case item or a standard deadline, completing the case item completes the task and leaves its subtasks as they are; the required-subtask gate applies only when a person completes the task itself (AG-13-65).
<!-- /br -->

Copied into cards (by script): AG-13-3, AG-13-8, AG-13-65.

Example: Client C's task "Collect documents" has three required subtasks: passport, ECA and IELTS. Two are done. Client C cannot complete the task until the third is done.
Used by: AG-13-3, AG-13-8, AG-13-65.
Decisions: AG13-D2, AG13-D10.

#### BR-6 A template is applied once

<!-- br:BR-6 -->
Applying a task template to an entity is idempotent per (template, entity): the same checklist cannot be created twice. Due dates are computed from `anchorEvent + relativeDueDays` in the firm time zone, in calendar days. A closed day moves the date earlier, never before the anchor day (AG-13-4).
<!-- /br -->

Copied into cards (by script): AG-13-4.

Example: A template item has `relativeDueDays` = 30 and the anchor is the case-opened day, Thu 5 Nov 2026. The date is Sat 5 Dec 2026. If Saturday is a closed day for Maple, the due date is Fri 4 Dec 2026.
Used by: AG-13-4.
Decisions: AG13-D1.

#### BR-7 One reminder record, two creators

<!-- br:BR-7 -->
Reminders created by a user and reminders created by the Conductor are the same record type on the same queue. The Conductor owns when and why. AG-13 owns the record and its lifecycle (AG-13-60).
<!-- /br -->

Copied into cards (by script): AG-13-10, AG-13-11, AG-13-60.

Example: Client C sets a reminder on Client B's case by hand. A Conductor rule sets a reminder 14 days before a document deadline. Both are `Reminder` rows on the same queue.
Used by: AG-13 names no requirement ID for this rule.
Decisions: None.

#### BR-8 Reminder relevance and no double delivery

<!-- br:BR-8 -->
Before a reminder fires, it is skipped if its record is deleted, if its case is closed, if its lead or prospect is closed or lost, or if the rule that created it no longer matches. A reminder on a recorded date, such as a permit expiry, is not skipped because its case is closed (AG-7-34, AG17-D63). The same reminder is never delivered to the same recipient twice in a day. The day is counted in the firm time zone, or in the case's office time zone once a second office exists (BR-3, AG-11-119). Delivery is idempotent when the queue delivers again.
<!-- /br -->

Copied into cards (by script): AG-13-14, AG-13-15.

Example: A reminder is pending on a case that has since been closed. At fire time it is skipped and Client C gets nothing.
Used by: AG-13 names no requirement ID for this rule.
Decisions: AG13-D13, AG17-D63.

#### BR-9 Snooze

<!-- br:BR-9 -->
Snooze creates the next occurrence and marks the current one snoozed, audited. It never silently drops the obligation.
<!-- /br -->

Copied into cards (by script): AG-13-13.

Example: On Mon 16 Nov 2026 Client C snoozes a fired reminder to "tomorrow". A new occurrence is scheduled for Tue 17 Nov 2026 and the current one is marked Snoozed.
Used by: AG-13 names no requirement ID for this rule.
Decisions: None.

#### BR-10 The audit log is append-only

<!-- br:BR-10 -->
The audit table (`FirmAuditEvent`) is INSERT-only at the database: there is no UPDATE or DELETE grant, and RLS is forced. An entry is never edited. A correction to a record is a new action that writes its own entry. No API edits or deletes an audit entry, and the audit log is never deletable (AG16-21).
<!-- /br -->

Copied into cards (by script): AG-13-70, AG-13-24, AG-13-41.

Example: Client F sees an audit entry with a wrong date of birth for Client B. The entry cannot be changed. She corrects Client B's record, and the correction writes its own new entry.
Used by: AG-13-24, AG-13-70.
Decisions: AG16-21, AG13-D14.

#### BR-11 Audit integrity

<!-- br:BR-11 -->
Each audit row is sealed into a hash chain. A periodic verifier flags any broken link to the platform (SA-11-6). Secrets (`password`, tokens, hashes) are never stored in audit payloads; they are sanitised.
<!-- /br -->

Copied into cards (by script): AG-13-40, AG-13-42.

Example: The verifier runs and finds a row of Maple's audit log whose `prevHash` does not match. It raises the platform alarm and the Super Admin console banner. The firm Owner is not alerted.
Used by: AG-13 names no requirement ID for this rule.
Decisions: AG13-D14.

#### BR-12 An export is auditable

<!-- br:BR-12 -->
Personal data is never masked; the IP address follows SA-11 (SA11-D16). An export is governed by the existing export permissions and writes an audit event (`export.egress`) with the actor, the data, the entity or list, and the time.
<!-- /br -->

Copied into cards (by script): AG-13-43.

Example: Client F exports a list that includes Client B. The export shows the data in full, and an audit event records Client F, the data, the list and the time.
Used by: AG-13 names no requirement ID for this rule.
Decisions: AG7-D10, AG13-D14.

#### BR-13 Audit log keep period

<!-- br:BR-13 -->
The whole audit log is kept for 7 years, one number for every firm. There is no firm setting to shorten or lengthen it, and nothing in the product deletes an audit entry. The home of this rule is SA-11-14.
<!-- /br -->

Copied into cards (by script): AG-13-45.

Example: Client F looks for a setting to shorten how long Maple keeps its audit log. There is none. Maple's audit entries are kept for 7 years.
Used by: AG-13-45.
Decisions: R9-pass ruling 3, SA11-D11, SA11-X4.

#### BR-14 Bulk safety

<!-- br:BR-14 -->
A bulk delete of tasks goes to Recently deleted like any other delete, with an audit entry. It is never an irreversible `deleteMany`. Deleted tasks can be restored from Recently deleted for 30 days (AG-13-70). A bulk action checks that every id belongs to the caller's firm before it acts. A batch with any id of another firm is rejected.
<!-- /br -->

Copied into cards (by script): AG-13-70, AG-13-6.

Example: Client F selects 12 tasks and deletes them in bulk. The 12 tasks go to Recently deleted, the action is audited, and they can be restored from Recently deleted for 30 days.
Used by: AG-13-24, AG-13-70.
Decisions: AG16-21.

#### BR-15 Mention scope

<!-- br:BR-15 -->
An `@mention` resolves only to users of the same firm. A cross-tenant mention is impossible. The picker offers only active staff who can see the record; suspended people are not offered; a mention never grants access to a record (AG13-D12). Deactivated users are never offered, mentioned or notified (AG-13-64).
<!-- /br -->

Copied into cards (by script): AG-13-64, AG-13-22, AG-13-72, AG-13-61.

Example: Client C types `@` in a note. The list offers Client F and Client I. After Client H is deactivated, Client H is not offered.
Used by: AG-13-64, AG-13-72.
Decisions: AG1-D4, AG13-D12.

#### BR-16 The timeline is a read projection

<!-- br:BR-16 -->
The timeline writes nothing. It aggregates typed sources at read time behind the composite cursor. If it is ever promoted to a materialised table, the cursor contract stays identical.
<!-- /br -->

Copied into cards (by script): AG-13-30, AG-13-31.

Example: Client C opens the timeline of C-2026-00012. The notes, tasks and time entries are read from their own records and merged for the page. No timeline row is written.
Used by: AG-13 names no requirement ID for this rule.
Decisions: None.

#### BR-17 A time entry is its own record

<!-- br:BR-17 -->
Time entries are effort and money records, separate from Tasks and from the Activity feed. Billing semantics live in AG-6. Time entries are stamped with the tenant key and appear on the timeline as effort events.
<!-- /br -->

Copied into cards (by script): AG-13-34, AG-13-50, AG-13-52.

Example: Client C logs 90 minutes on C-2026-00012. The entry is not a task. It appears on the case timeline as an effort event.
Used by: AG-13 names no requirement ID for this rule.
Decisions: None.

#### BR-18 Conductor boundary

<!-- br:BR-18 -->
AG-13 never embeds workflow rule logic. The Conductor never embeds task or reminder persistence. The contract is service calls one way and events the other way.
<!-- /br -->

Copied into cards (by script): AG-13-8, AG-13-11, AG-13-60.

Example: A Conductor rule needs a task on Client B's case. It calls AG-13's task-create service. When Client C completes the task, AG-13 emits `task.completed` and the Conductor reads it.
Used by: AG-13 names no requirement ID for this rule.
Decisions: None.

#### BR-19 Assignee is optional; never a deactivated or suspended user

<!-- br:BR-19 -->
A task may exist with no assignee and is then listed as Unassigned (AG-13-62). A deactivated or suspended user is never chosen as a new assignee, by a person or by the Conductor. Past assignments stay as history, shown "(Inactive) Name", or "(Deleted) Name" once the user is deleted (AG1-D1, AG1-D4).
<!-- /br -->

Copied into cards (by script): AG-13-2, AG-13-62, AG-13-63, AG-13-64, AG-13-60, AG-13-66.

Example: Client H leaves Maple and is deactivated. She is not offered in the assignee picker. Her past task shows "(Inactive) Client H".
Used by: AG-13-2, AG-13-62, AG-13-64.
Decisions: AG01-29(3), AG1-D1, AG1-D4.

#### BR-20 (withdrawn)

Withdrawn — AG16-22; see Part D.

#### BR-21 Attached records follow their parent

<!-- br:BR-21 -->
A cross-cutting record attached to a client or case is visible only to users who can see that client or case (AG-7-88). There is one exception: the assignee of a task sees that task and its title, with the parent shown as "restricted", and can complete it (AG-13-67). A record attached to a person (context lead, prospect or case) is visible as AG-7-90 decides (AG02-D14(5)). An unattached task is visible by `agent/task:view.own` (own) or `agent/task:view.all` (all). An unassigned task is visible by `agent/task:view.all` or `agent/task:assign`. This is enforced on the server on every path in AG-13-67, and never by hiding rows in the client.
<!-- /br -->

Copied into cards (by script): AG-13-67, AG-13-5, AG-13-62, AG-13-30.

Example: Client I cannot open C-2026-00012. Client C assigns her a task on it. Client I sees the task and its title in My Tasks, the parent shows "restricted", and she can complete the task.
Used by: AG-13-67.
Decisions: SA6-D6(a), SA6-D6(b), SA6-D6(c), SA6-D6 (assignee), AG02-D14(5).

#### BR-22 A client reminder email goes through AG-10 and, on a case, is copied like any email a staff member writes; staff notices are not client emails

<!-- br:BR-22 -->
A reminder emailed to the client is one that a person created (recipient scope Client or Both, channel Email or Both). It is sent through AG-10's single send path (AG-10 BR-1) and its consent gate (AG-10-22). It is an email a person writes. On a case it is copied like any email a staff member writes on that case (CC-8, AG13-D7); the home of the copy rule is AG-10-89, and AG-13 adds no copy rule of its own. When the person writes the reminder on a case, the case's copy list is shown as Cc chips, pre-filled, and the person may remove any chip for this reminder. A reminder on a record with no case is not copied (AG-10-89). A reminder that the Conductor creates, or that the Minder creates for a standard deadline, goes to staff only, as a notification, and never emails or messages the client (AG13-D5). Reminders and notifications to staff (the assigned user's part of a reminder, `note-mention`, `reminder-fired`, the orphaned-deadline notice, "Remind me if no reply", reminders from the Conductor or the Minder) are not client emails and are never copied.
<!-- /br -->

Copied into cards (by script): AG-13-22, AG-13-10, AG-13-11, AG-13-72, AG-13-61, AG-13-66.

Example: Client A is on the copy list of C-2026-00012. Client C creates a reminder on the case with recipient scope Both and channel Email, and writes it for Client B. Client A shows as a Cc chip, pre-filled, and Client C leaves it. Client B gets one email with Client A in Cc. Client C gets a separate staff nudge, which is not copied. If Client C removes Client A's chip, Client A gets no copy of this reminder. A reminder that Client C writes for Client B on Client B's client record, with no case, is not copied. A reminder that Maple's Conductor rule creates on the same case goes to Client C only.
Used by: AG-13-10, AG-13-11, AG-13-66, AG-13-72.
Decisions: AG-10-89, CC-8, AG13-D5, AG13-D7.

### C2 States

Each sub-section gives one record: its states, what each state means, the allowed moves, and who or what makes the move. A state or a move that AG-13 does not name is not listed. "System" means no person acts.

#### C2.1 Task

The state (`status`) is the behaviour. A firm may change the labels.

```mermaid
stateDiagram-v2
    [*] --> Open : create (manual / template / Conductor)
    Open --> InProgress : start work
    InProgress --> Open : reopen / unstart
    Open --> Completed : complete (all required subtasks done)
    InProgress --> Completed : complete
    Open --> Cancelled : cancel (reason)
    InProgress --> Cancelled : cancel (reason)
    Completed --> Open : reopen (audited)
    Cancelled --> [*]
    Completed --> [*]
    note right of Completed : completedAt + completedBy stamped;<br/>may advance a Conductor sequence (two sides, one wire)
    note right of Open : dueDate evaluated in firm/office timezone;<br/>overdue is a derived flag, not a stored state
```

| State | Meaning | Allowed moves | Who or what moves it |
|---|---|---|---|
| Open | The task exists and work has not started. It is created by hand, from a template, or by the Conductor | To In Progress. To Completed. To Cancelled | To In Progress and to Completed: the assignee, or a person who holds `agent/task:edit`. To Cancelled: a person who holds `agent/task:edit` |
| In Progress | Work has started | To Open. To Completed. To Cancelled | To Open and to Completed: the assignee, or a person who holds `agent/task:edit`. To Cancelled: a person who holds `agent/task:edit` |
| Completed | The work is done. `completedAt` and `completedBy` are stamped | To Open (reopen) | The assignee, or a person who holds `agent/task:edit`. The reopen is audited |
| Cancelled | The task is stopped, with a reason | None | — |

The assignee can always complete and reopen their own task, with no extra key. This includes the assignee of a task on a record they cannot open (SA6-D6). Any other person needs `agent/task:edit` to complete, reopen or cancel a task. The assignee without `agent/task:edit` cannot cancel (AG13-D10). Moving a task Open → In Progress and In Progress → Open follows the rule for complete: the assignee, or a holder of `agent/task:edit` (AG13-D12). A completed case item also completes its task (AG-13-65).

Moves, guards and side effects:

| From | To | Guard | Side effects |
|---|---|---|---|
| Open | In Progress | The person is the assignee or holds `agent/task:edit` (AG13-D12) | Timeline entry and `task.updated` |
| In Progress | Open | The person is the assignee or holds `agent/task:edit` (AG13-D12). No other guard ("reopen / unstart") | AG-13 states none |
| Open or In Progress | Completed | All required subtasks are done (BR-5), when a person completes the task itself. The person is the assignee or holds `agent/task:edit` | Stamp `completedAt` and `completedBy`; emit `task.completed`; may advance a Conductor sequence; audit entry |
| Open or In Progress | Cancelled | A reason is required. The person holds `agent/task:edit` | Audit entry; timeline entry |
| Completed | Open | The person is the assignee or holds `agent/task:edit` | The reopen is audited; the completion stamps are cleared |

"Overdue" is not a state. It is a flag derived at read time in the firm time zone (BR-3).

#### C2.2 Reminder occurrence

This is the execution lifecycle of one occurrence of a reminder.

```
 create (user/Conductor) ──► [Pending] ──fire──► [Sent] ──recurring?──► next [Pending]
                                 │                  ▲
                           cancel              (skip-if-stale → not delivered, marked skipped)
                                 ▼
                            [Cancelled]      snooze ──► next [Pending] (current marked Snoozed)

 [Pending] ──the email cannot be delivered after AG-10's retries──► [Failed]
```

| State | Meaning | Allowed moves | Who or what moves it |
|---|---|---|---|
| Pending | The occurrence is created and waits on the queue for its time | To Sent (fire). To Skipped (stale at fire time). To Cancelled (cancel; it ends the whole series). To Snoozed (snooze). To Failed (the email cannot be delivered after AG-10's retries) | Created by a user or by the Conductor. System fires, skips or marks Failed. A person cancels or snoozes. Switching off an automation rule in AG-11 cancels the pending reminders of that rule |
| Sent | The occurrence fired and was delivered | For a recurring reminder, the next occurrence is created as Pending. To Snoozed (snooze; a new Pending occurrence is created) | System creates the next occurrence. A person snoozes |
| Skipped | At fire time the reminder was stale: its record is deleted, its case is closed, its lead or prospect is closed or lost, or the rule that created it no longer matches. A reminder on a recorded date, such as a permit expiry, is not skipped because its case is closed. It was not delivered and is marked skipped (BR-8, AG-13-14) | None | System |
| Snoozed | A person snoozed this occurrence. The next occurrence is Pending (BR-9) | None | A person |
| Cancelled | The reminder was cancelled. It left the queue, and no further occurrence of the series is created (AG-13-16) | None | A person; or the system, when an automation rule is switched off in AG-11 |
| Failed | The email could not be delivered after AG-10's retries. `failureReason` holds the reason. The person who set the reminder is told, and the reminder shows as Failed in the My Tasks reminders lane. The in-app notice follows AG-13-61. AG-13 does not re-send (AG-13-10, AG10-D8(1)) | AG-13 states none | System |

#### C2.3 Note

| State | Meaning | Allowed moves | Who or what moves it |
|---|---|---|---|
| Draft | The note is in the composer | To Saved | A person |
| Saved | The note is saved as `internal-only` or `client-visible` | To Edited. To Deleted. Visibility may be changed (audited) | Edit and delete: the author, with `agent/note:edit` or `agent/note:delete`; for another person's note, the Owner or an Admin only (AG-13-24, AG13-D12). Visibility: a person who holds `agent/note:share-with-client` (AG-13-21) |
| Edited | The note was changed. The edit is audited | To Deleted. Visibility may be changed (audited) | As for Saved |
| Deleted | A soft delete, audited. "Undo" shows for 10 seconds. Then the note sits 30 days in Recently deleted (AG-13-70) | Restore and permanent removal are in AG-13-70 | The person who may delete the note (see Saved); AG-13-70 gives the rest |

When a client-visible note is made internal, it stops appearing in the portal from then on. The history of the exposure stays in the audit trail.

#### C2.4 Audit entry

| State | Meaning | Allowed moves | Who or what moves it |
|---|---|---|---|
| Sealed | The row is inserted. It is immutable | None. A correction to a record is a new action with its own entry | System |

`Verified` and `Integrity-flagged` are a status of the chain, set by the periodic verifier. They are not a change to a row. A broken link raises the platform alarm `audit.chain_integrity_failure` and the Super Admin console banner (SA-11-6).

#### C2.5 Time entry

| State | Meaning | Allowed moves | Who or what moves it |
|---|---|---|---|
| Running | The timer is live | To Stopped/Saved | A person |
| Stopped/Saved | The time entry is saved | To Edited. To the billing states (not invoiced, on a draft invoice, invoiced), which follow AG-6-67 | A person edits; AG-6 invoices |
| Edited | The time entry was changed. The edit is audited | To the billing states, which follow AG-6-67 | AG-6 |
| Invoiced | The time entry was consumed by AG-6 | AG-13 states none | — |

AG-13 has no write-off of a time entry (AG13-D14).

### C3 Data model

Names follow the rebuild conventions: `firm_id` is the tenant key, row-level security (RLS) enforces it, and cross-cutting records attach polymorphically. Where the code differs, C6 says so. Code names are exact. A question mark after a code name (`dueDate?`) means the field is optional. Each field is written as plain name (`codeName`: type). The type is given where AG-13 states one; for a field with no stated type it is read from the name (ids are references, `...At` are date-times, flags are yes/no), and the backend lead confirms it.

#### C3.1 The attach model

Every cross-cutting record uses one polymorphic key, `(entityType, entityId)`. A Note, Task, Reminder, Time entry, Activity event or Audit entry is attached to its host by a type value and an id. It is not attached by one column per host type. AG-13 is where the attach model is defined.

1. Host type (`entityType`: controlled, extensible reference value: `party | client | case | document | …`). Adding a new host type is configuration, not a migration.
2. Work about a lead or a prospect attaches to the person (`entityType` = `party`) with a context tag: context type (`contextType`: `LEAD`, `PROSPECT` or `CASE`) and context id (`contextId`) (AG-02 C3.7). There is no prospect host (AG02-D10(11), AG02-D14(5), BUILD-40). Notes and reminders about a lead or prospect carry the same context tag as tasks (AG13-D12); time entries do not, because they attach to a case only *(changed batch 6 knock-on — AG02-D68)*. The names and the placement of the two fields are the F2 attach contract owner's.
3. Host id (`entityId`: string UUID). The model changes legacy integer ids to strings at the boundary, so the column is uniform.
4. Index: `(firm_id, entityType, entityId, occurredAt)`. "All tasks, notes or activity for this entity, newest first" is one covering index scan.
5. Tenant boundary: every cross-cutting row carries `firm_id`, enforced by RLS. Isolation never depends on the join to the host.
6. Nothing is re-pointed or moved when a person is engaged, becomes a client, or a case opens. The records stay on the person, each tagged with the lead, prospect or case it relates to.

Example: Client B was a lead, then a prospect, and became a client on Sun 1 Nov 2026. His case C-2026-00012 opened on Thu 5 Nov 2026. His notes, tasks and timeline stay on his person record the whole way, each tagged with the lead, prospect or case it relates to.

#### C3.2 Task (`Task`)

- Id (`id`: reference)
- Firm (`firm_id`: reference; tenant key)
- Host type (`entityType?`: reference value, C3.1) and host id (`entityId?`: reference). Both are empty for a standalone task, and both are set otherwise
- Context type (`contextType?`: `LEAD` / `PROSPECT` / `CASE`) and context id (`contextId?`: reference); set when the host is a person (AG02-D10(11), BUILD-40, AG-02 C3.7)
- Title (`title`: text)
- Description (`description`: rich text)
- Assignee (`assigneeUserId?`: reference). Empty means Unassigned. Never a deactivated user for a new assignment
- Assigned by (`assignedByUserId`: reference)
- Due date (`dueDate?`: date-time; stored in UTC, intent in the firm time zone)
- Priority (`priority`: Low / Medium / High / Urgent)
- Status (`status`: Open / InProgress / Completed / Cancelled)
- Category (`category?`: one of four fixed values: Client request, Complaint, Regulator enquiry, Other). It is optional; a task may have none. Firms cannot add values. A "Copy of my file" or "Delete my data" task carries Client request (SA05-Q3, AG13-D10)
- Template (`templateId?`: reference)
- Sort order (`sortOrder`: number)
- Completed at (`completedAt?`: date-time) and completed by (`completedByUserId?`: reference)
- Cancel reason (`cancelReason?`: text)
- Archived at (`archivedAt?`: date-time)
- Created at (`createdAt`: date-time) and created by (`createdBy`: reference)
- Source item (`sourceItemRef?`: reference). The link to the dated case item or Minder deadline that created the task. It drives two-way completion (AG-13-65)
- Source email (`sourceMessageId?`: reference). The email a task was made from (AG-13-71)

The type label (individual / corporate) is derived at read time from the client type of the host file. It is not stored. A task with context `LEAD` shows the label of the lead's own workspace (AG02-D23, AG02-D79; replaces AG02-D0 S1).

Tenant boundary: `firm_id`. Retention: a deleted task sits 30 days in Recently deleted, then is removed permanently (AG-13-70). Index: C3.1.

#### C3.3 Subtask (`Subtask`)

- Id (`id`: reference)
- Task (`taskId`: reference to Task)
- Firm (`firm_id`: reference; tenant key)
- Title (`title`: text)
- Done (`isDone`: yes/no)
- Required (`required`: yes/no)
- Assignee (`assigneeUserId?`: reference)
- Due date (`dueDate?`: date-time)
- Sort order (`sortOrder`: number)
- Done at (`doneAt?`: date-time) and done by (`doneByUserId?`: reference)

Tenant boundary: `firm_id`. Retention: AG-13 states none.

#### C3.4 Task template (`TaskTemplate`)

- Id (`id`: reference)
- Firm (`firm_id?`: reference; null means a system template)
- Name (`name`: text)
- Scope (`scope`: SYSTEM / FIRM)
- Country pack (`countryPackRef?`: reference)
- Items (`items[]`: list). Each item has: title (`title`: text), description (`description?`: text), priority (`priority`), relative due days (`relativeDueDays`: number, zero or more; a negative value is refused when the template is saved), anchor event (`anchorEvent`), sort order (`sortOrder`: number), subtasks (`subtasks[]`: list), default-owner role (a role on the record, not a named person; one of a fixed list: case officer, case reviewer, lead representative, file owner; firms cannot add roles (AG13-D12); optional; it is resolved to the current holder when the template is applied; no code name is decided, the backend lead names it; SA5-X30, AG13-D10)

A task whose item names no role goes to the record's owner: the case officer on a case, the file owner on a client, the lead owner on a lead or prospect. If the record has no owner, the task is created unassigned (AG13-D13, AG13-D10; AG-13-4 rule 3).

The content of templates is immigration value and comes from the immigration subject-matter expert.

Tenant boundary: `firm_id`; a row with no `firm_id` is a system template. Retention: AG-13 states none.

#### C3.5 Reminder (`Reminder`)

- Id (`id`: reference)
- Firm (`firm_id`: reference; tenant key)
- Host type (`entityType`) and host id (`entityId`: reference), C3.1
- Context type (`contextType?`: `LEAD` / `PROSPECT` / `CASE`) and context id (`contextId?`: reference); set when the reminder is about a lead or prospect (AG13-D12; C3.1)
- Title (`title`: text)
- Channel (`channel`: InApp / Email / Both)
- Recipient scope (`recipientScope`: Client / Agent / Both). Client and Both are allowed only on a reminder that a person created; a reminder that the Conductor or the Minder created is Agent only (AG13-D5). The Client part of an Email reminder is a client email sent through AG-10. On a case it is copied like any email a staff member writes on that case; with no case it is not copied (AG-10-89, AG13-D7). The Agent part is a staff message and is never copied (BR-22, CC-8)
- Assigned users (`assignedUserIds?`: list of references)
- Scheduled at (`scheduledAt`: date-time; UTC, computed from the firm time zone intent)
- Status (`status`: Pending / Sent / Cancelled / Snoozed / Skipped / Failed)
- Recurrence (`recurrence`: Once / Monthly / Yearly / RepeatAfterDays) with maximum repeat count (`maxRepeatCount?`: number). `Once` is the only value allowed when the recipient scope is Client or Both (AG13-D6)
- Series (`seriesId`: reference) and occurrence index (`occurrenceIndex`: number)
- Snoozed from (`snoozedFromId?`: reference)
- Created by (`createdBy`: a person or the Conductor)
- Workflow (`workflowId?`: reference) and workflow action (`workflowActionId?`: reference); set when the Conductor created the reminder
- Sent at (`sentAt?`: date-time)
- Cancelled at (`cancelledAt?`: date-time)
- Failure reason (`failureReason?`: text); holds the reason when the status is Failed (AG-13-10)
- Kind (`kind`: STANDARD / NO_REPLY_WATCH) (AG-13-72)
- Watched thread (`watchThreadId?`: reference), watch sent at (`watchSentAt?`: date-time), watch due at (`watchDueAt?`: date-time) (AG-13-72)
- Cleared at (`clearedAt?`: date-time) and cleared by (`clearedBy?`: `REPLY` or `NO_REPLY_NEEDED`; AG13-D4, AG10-D18(7)) (AG-13-72)

Tenant boundary: `firm_id`. Retention: AG-13 states none. Index: C3.1.

#### C3.6 Note (`Note`)

- Id (`id`: reference)
- Firm (`firm_id`: reference; tenant key)
- Host type (`entityType`) and host id (`entityId`: reference), C3.1
- Context type (`contextType?`: `LEAD` / `PROSPECT` / `CASE`) and context id (`contextId?`: reference); set when the note is about a lead or prospect (AG13-D12; C3.1)
- Subject (`subject?`: text)
- Body (`body`: rich text / HTML, sanitised on the server)
- Visibility (`visibility`: `internal-only` (default) / `client-visible`)
- Pinned (`isPinned`: yes/no)
- Mentions (`mentions[]`: list of same-firm user ids)
- Attachments (`mediaId?`: reference / `attachments[]`: list)
- Author (`authorUserId`: reference)
- Created at (`createdAt`: date-time)
- Edited at (`editedAt?`: date-time)
- Archived at (`archivedAt?`: date-time)

Tenant boundary: `firm_id`. Retention: a deleted note sits 30 days in Recently deleted, then is removed permanently (AG-13-70). Index: C3.1.

#### C3.7 Time entry (`TimerEntry`, time-and-activity) and activity type (`TimerActivityType`)

Time entry:

- Id (`id`: reference)
- Firm (`firm_id`: reference; tenant key)
- Host type (`entityType`) and host id (`entityId`: reference), C3.1. The host is a case only *(changed batch 6 knock-on — AG02-D68)* (AG13-D14 allowed a client or a person; AG02-D68 narrows it)
- Context type (`contextType?`: `CASE` only for a time entry; no `LEAD` or `PROSPECT`, AG02-D68) and context id (`contextId?`: reference) (C3.1)
- Timer start (the field for the start time of a running timer; the backend lead names it)
- Billing state (the field for not invoiced, on a draft invoice, invoiced; AG-6-67; the backend lead names it)
- Activity type (`activityTypeId`: reference)
- Date (`date`: date)
- Time spent (`timeSpentMinutes`: number of minutes)
- Description (`description`: text)
- Billable (`isBillable`: yes/no)
- Billing rate per hour (`billingRatePerHour?`: money)
- Billing amount (`billingAmount?`: money; derived: minutes ÷ 60 × the rate per hour, rounded to the nearest cent; no rounding of the minutes, AG13-D3(3))
- Created by (`createdByUserId`: reference)
- Created at (`createdAt`: date-time)

Activity type:

- Id (`id`: reference)
- Firm (`firm_id?`: reference; null means a system type)
- Name (`name`: text)
- Description (`description?`: text)

Tenant boundary: `firm_id`. Retention: AG-13 states none. Index: C3.1.

#### C3.8 Audit entry (`AuditLog`; the built table is `FirmAuditEvent`, C6.2)

- Id (`id`: reference)
- Firm (`firm_id`: reference; tenant key)
- Category (`category`: DATA_CHANGE / API_CALL / AUTH_EVENT). There is no PII_REVEAL or UNMASKED_EXPORT category (AG7-D10)
- Action (`action`: CREATE / UPDATE / DELETE / `export.egress` / …). A view is logged only for document access and download and for an export (SA-11). There is no REVEAL or EXPORT_UNMASKED action (AG7-D10)
- Entity type (`entityType`) and entity id (`entityId`: reference)
- Entity name (`entityName?`: text)
- Actor (`actorUserId`: reference)
- User agent (`userAgent?`: text; SA-11-2)
- IP address (`ipAddress?`: text); its rules are SA-11's (SA11-D16)
- Changes (`changes`: before and after diff, with secrets sanitised)
- Parent-scope keys; in the rebuild these are the polymorphic `entityType` / `entityId`
- Previous hash (`prevHash`) and entry hash (`entryHash`); the tamper evidence
- Occurred at (`occurredAt`: date-time; immutable; INSERT-only)

Tenant boundary: `firm_id`. Retention: 7 years, one number for every firm; there is no firm setting, and nothing in the product deletes an audit entry (BR-13; home SA-11-14). The table is append-only and partitioned by `firm_id` and time (C5.2).

#### C3.9 Activity event (`ActivityEvent`)

This is the shape of the timeline read. It is not necessarily a table.

- Occurred at (`occurredAt`: date-time)
- Source type (`sourceType`: note / task / reminder / call / comm / document / timer / stage / audit)
- Source id (`sourceId`: reference)
- Firm (`firm_id`: reference; tenant key)
- Host type (`entityType`) and host id (`entityId`: reference)
- Actor (`actorUserId?`: reference)
- Summary (`summary`: text from a per-locale presenter)
- Visibility (`visibility`); it drives the portal filter
- Deep link (`deepLink`: link)

Chosen implementation: aggregation at read time behind the composite cursor `{occurredAt, sourceType, sourceId}`. It can be promoted to a materialised append-only table behind the same contract.

Tenant boundary: `firm_id`. Retention: none of its own; it writes nothing (BR-16).

#### C3.10 Records used here and defined elsewhere

- `Notification` and `NotificationPreference`: wired for task-assigned, note-mention, reminder-fired and orphaned-deadline (AG-13-66). Each person's own settings decide the channel. There is no firm matrix (AG16-14).
- Conductor `Workflow` and `WorkflowAction`: they drive reminders and tasks.
- `Call`, `Communication` and `Document`: timeline sources.
- Firm configuration (AG-1): the office time zone, the business-hours profile and the closed-days list (they drive BR-3 and AG-13-69); the Country Pack (deadline semantics).

### C4 Permissions

Permission keys of this module start with `agent/`. The Super Admin audit read is on the control plane, and its key is SA-11's (SA11-D16); AG-13 names none. The rules: default-deny, additive, and always evaluated within the caller's `firm_id`. Earlier names are in Part D. The column "In code today" is as AG-13 v1.20 states it; C6 gives the evidence. The column "Default roles" is copied from SA-06's seeding of the six starter roles (Owner, Admin, Case Manager, Case Officer, Billing / Finance, Read-only). The home of seeding is SA-06.

#### C4.1 Keys

| Key | What it allows | Default roles | In code today |
|---|---|---|---|
| `agent/task:view.own` | List the user's own tasks, and tasks attached to a client, case or person the user can see ("My Tasks", AG-13-67). A task assigned to the user on a record they cannot open is listed with the parent shown as "restricted" (SA6-D6) | All six starter roles | Yes, under an earlier name |
| `agent/task:create` | Create a task on an entity | Owner, Admin, Case Manager and Case Officer | Yes |
| `agent/task:edit` | Edit a task on an entity. Cancel a task. Complete or reopen a task of which the person is not the assignee. The assignee completes and reopens their own task without this key, and cannot cancel without it (AG13-D10). Start or unstart a task (Open → In Progress, In Progress → Open) of which the person is not the assignee; the assignee makes these moves without this key (AG13-D12). In a bulk action it is also needed to reprioritise, reschedule or complete | Owner, Admin, Case Manager and Case Officer | Yes |
| `agent/task:delete` | Delete a task on an entity. Restore a deleted task from Recently deleted, on a record the person can see (AG16-104, AG-13-70) | Owner, Admin, Case Manager and Case Officer | Yes |
| `agent/task:view.all` | View all firm tasks, including unassigned tasks (SA6-D6). A task attached to a client or case still needs the user to be able to see that parent. "My Tasks" does not need this key | All six starter roles | Yes, under an earlier name |
| `agent/task:assign` | Assign or reassign a task to another user. It also opens the Unassigned list (SA6-D6) | Owner, Admin and Case Manager | No |
| `agent/task:bulk` | Opens the bulk bar for all five bulk task actions: reassign, reprioritise, reschedule, complete, delete (to Recently deleted). Each action also needs its own key: reassign needs `agent/task:assign`; reprioritise, reschedule and complete need `agent/task:edit`; delete needs `agent/task:delete` (AG13-D10) | Owner, Admin and Case Manager | No; today these ride on `agent/task:edit` and `agent/task:delete` |
| `agent/task:template` | Define and apply task templates | Owner, Admin and Case Manager | No |
| `agent/reminder:list` | List reminders. Only reminders whose parent the user can see, or the user's own unattached reminders (SA6-D6(a)) | All six starter roles | Yes |
| `agent/reminder:delete` | Cancel reminders. Only reminders whose parent the user can see, or the user's own unattached reminders (SA6-D6(a)) | Owner, Admin, Case Manager, Case Officer and Billing / Finance (not Read-only) | Yes |
| `agent/reminder:create` | Create ad-hoc reminders | Owner, Admin, Case Manager, Case Officer and Billing / Finance (not Read-only) | No; today only the Conductor creates reminders |
| `agent/reminder:snooze` | Snooze a reminder | Owner, Admin, Case Manager, Case Officer and Billing / Finance (not Read-only) | No |
| `agent/note:list` | List notes. Only notes whose client, case or person the user can see (SA6-D6(a)). A note about a lead or prospect sits on the person and follows the visibility of the lead or prospect it is tagged to (AG02-D14(5), BUILD-40) | All six starter roles | Yes |
| `agent/note:create` | Create a note. Only on a client, case or person the user can see (SA6-D6(a)). A note about a lead or prospect sits on the person and follows the visibility of the lead or prospect it is tagged to (AG02-D14(5), BUILD-40) | Owner, Admin, Case Manager and Case Officer | Yes |
| `agent/note:edit` | Edit a note. The edit must be firm-scoped (security fix). Only notes whose client, case or person the user can see (SA6-D6(a)); a note about a lead or prospect follows the visibility of the lead or prospect it is tagged to (AG02-D14(5), BUILD-40). The author edits their own note with this key; for another person's note, only the Owner and Admin may edit (AG13-D12). Pin and unpin also need this key, on any note on a record the person can see, not only their own (AG13-D12) | Owner, Admin, Case Manager and Case Officer | Yes; the code path is not firm-scoped today |
| `agent/note:delete` | Delete a note. The delete must be firm-scoped (security fix). Only notes whose client, case or person the user can see (SA6-D6(a)); a note about a lead or prospect follows the visibility of the lead or prospect it is tagged to (AG02-D14(5), BUILD-40). The author deletes their own note with this key; for another person's note, only the Owner and Admin may delete (AG13-D12). Restore a deleted note from Recently deleted: only a person who could have deleted the note, so the author with this key, the Owner or an Admin (AG13-D13; AG-13-70) | Owner, Admin, Case Manager and Case Officer | Yes; the code path is not firm-scoped today |
| `agent/note:share-with-client` | Mark a note `client-visible`. It is separate from creating an internal note. There is no see-all key for notes: notes follow their parent's visibility | Owner, Admin, Case Manager and Case Officer | No |
| `agent/timeline:list` | Read an entity's unified activity timeline. Only for an entity the user can see (AG-13-67, SA6-D6(a)) | Owner, Admin, Case Manager, Case Officer and Read-only (not Billing / Finance) | No |
| `agent/audit:read` | Read the firm-scoped audit log, read-only. It is firm-wide for every holder: an audit row about a record the viewer cannot otherwise see stays visible to them. The firm may grant it to any role (SA6-D11). A holder can also export the firm audit list as CSV; there is no separate audit export key (AG13-D15(2)) | Owner and Admin | Yes, under an earlier name |
| `agent/time-entry:view.own` | See the user's own time entries. An entry attached to a client or case is visible only to users who can see that parent (SA6-D6(a)) | All six starter roles, including Read-only | Yes, under an earlier name |
| `agent/time-entry:view.all` | See every firm user's time entries, still limited by parent visibility (SA6-D10) | Owner, Admin, Case Manager and Billing / Finance | No |
| `agent/time-entry:create` | Create a time entry | Owner, Admin, Case Manager, Case Officer and Billing / Finance (not Read-only) | Yes, under an earlier name |
| `agent/time-entry:edit` | Edit a time entry | Owner, Admin, Case Manager, Case Officer and Billing / Finance (not Read-only) | Yes, under an earlier name |
| `agent/time-entry:delete` | Delete a time entry | Owner, Admin and Case Manager | Yes, under an earlier name |
| `agent/activity-type:manage` | Create, edit and delete activity types for time entries | Owner and Admin | Yes, under an earlier name |

There is no key in AG-13 that reveals personal data and no key for an unmasked export. Personal data is never masked; the IP address follows SA-11 (SA11-D16). The key for the firm-side audit export is an open question (D9, row 85). Exports are governed by the existing export permissions and are audited (AG7-D10).

#### C4.2 Enforcement

1. Every endpoint is checked at route level (`@RequirePermissions`) and at object level (`firm_id` ownership on every read, write, edit and delete).
2. Reads also pass the parent's visibility check: the AG-07 shared-core check (AG-7-88), and AG-7-90 for items on a person (AG02-D14(5)). See AG-13-67 and BR-21 (SA6-D6).
3. The note edit and delete IDOR is closed by firm-scoping the resolve. It is not closed by a new permission.
4. Marking a note `client-visible` and export are checked against their own keys. They do not ride on an edit or delete key. A bulk task action is checked against `agent/task:bulk` and also against the key of the action: `agent/task:assign` to reassign; `agent/task:edit` to reprioritise, reschedule or complete; `agent/task:delete` to delete (AG13-D10).
5. The Super Admin cross-tenant read is the only path that bypasses `firm_id` scoping. It is gated by `system/*`.
6. Complete and reopen: the server allows the move when the caller is the task's assignee, or when the caller holds `agent/task:edit`. This includes the assignee of a task on a record they cannot open (SA6-D6). Cancel: the server allows the move only when the caller holds `agent/task:edit`; being the assignee is not enough. A reopen is audited. No new key is created (AG13-D10). Start and unstart (Open → In Progress, In Progress → Open) follow the rule for complete: the caller is the task's assignee, or holds `agent/task:edit` (AG13-D12).
7. Note edit and delete: the server allows the author to edit their own note with `agent/note:edit` and to delete it with `agent/note:delete`. For another person's note, the server allows only the Owner and Admin. Every edit and delete is audited (AG13-D12; AG-13-24).
8. Pin and unpin of a note are checked against `agent/note:edit`, on any note on a record the caller can see, not only the caller's own. There is no new key (AG13-D12; AG-13-23).
9. Restore from Recently deleted: the server allows it when the caller holds the delete key for that kind of record and can see the record. The Owner and Admin hold all delete keys (AG16-104, AG16-105(1), AG-16-65; AG-13-70). A note is narrower: the server allows the restore of a deleted note only for a person who could have deleted it. That is the author, holding `agent/note:delete`, the Owner or an Admin. Recently deleted lists a note only for those people (AG13-D13; AG-13-70, AG-13-24).
10. The @mention picker offers only active staff who can see the record the note is on. Deactivated and suspended people are not offered. A mention never grants access to a record (AG13-D12; AG-13-22).

### C5 Non-functional rules

Every card follows these rules. They hold for every endpoint, list, screen and job in this epic.

#### C5.1 Validation

All input is validated by a schema (Zod or class-validator), never by an ad-hoc if/else chain. Inputs include every create and edit, template apply, reminder schedule, bulk action and audit-read filter. Reject early with a clear, localised message. Never persist on a validation failure.

#### C5.2 Scalability and expandability

1. Polymorphic, configuration-driven attach (all functions). New host types and new timeline sources are configuration, not migrations. One pattern scales to Client, Document, SQR and Invoice without touching the cross-cutting schemas.
2. Tasks and reminders. Reminder execution and template materialisation are queue-backed (Bull) and scale horizontally. Workers scale independently of the API.
3. Timeline. Aggregation at read time avoids a fan-out table that multiplies writes. It can be promoted to a materialised table behind the same cursor contract if a tenant grows past the read-cost limits. That is a swap, not a redesign.
4. Audit. The table is append-only and partitioned by `firm_id` and time.
5. Country, time zone and locale everywhere. Deadline semantics come from the Country Pack, fire times are in the office time zone, and copy is per locale. Presenters are built translation-ready; Release 1 shows English (AG16-88). The country is the firm's one (FD-68). Time zone and locale are the axes that vary inside a firm. A firm with one office and one locale is the simplest case.

#### C5.3 Security

1. Tenant isolation. The tenant key is `firm_id`. It is stamped on every cross-cutting row. PostgreSQL row-level security (RLS) is enabled and forced. Every resolve is firm-scoped, including edit and delete. Until RLS exists, application-side scoping and the IDOR fixes are the backstop (C6). Today, isolation is application filtering on `clientId` with no database RLS, time-and-activity has no tenant column and isolates only through the entity link, and note edit and delete do not scope by tenant (C6).
2. Note visibility wall. Internal versus client is enforced on the server on every read path. Client paths can only return `client-visible` items. Attachments inherit the visibility of their note.
3. Audit immutability and integrity. The log is append-only at the database (no UPDATE or DELETE grant). It has hash-chain tamper evidence and a periodic verifier. Secrets are sanitised. Every export is logged. The whole log is kept for 7 years and no entry is deleted (BR-13). This function has the highest security bar, because it is the firm's evidentiary record.
4. Personal data. Personal data is never masked and never revealed through a separate action. Exports are governed by the existing export permissions and are audited. Personal data is never written to system logs or traces. Passport and financial numbers are never put into the content of emails, WhatsApp messages or notifications. Audit `changes` diffs are sanitised so a diff never leaks a secret; write-only API keys and tokens stay write-only (AG7-D10).
5. Input validation everywhere. Schema validation on every path (C5.1). Rich-text notes are sanitised on the server against XSS. @mentions resolve to same-firm ids only.

#### C5.4 Performance (highest priority)

1. Indexed and paginated, always. The composite index `(firm_id, entityType, entityId, occurredAt)` is on every cross-cutting table. It makes "this entity's tasks, notes or timeline, newest first" one covering scan. No fetch is unbounded: My Tasks, entity panels and the timeline are all paginated. The timeline uses the composite keyset cursor.
2. Reminders run on the queue, not in the request. Scheduling, firing, recurrence and snooze run on Bull. The API never blocks on delivery. The relevance and no-double-delivery checks at fire time are cheap indexed lookups.
3. Timeline read budget. Aggregation at read time is bounded per source by the cursor window (default page ≤ 50). The merge-sort is over a small, bounded set. Presenters are pure. Target: read p95 ≤ 300 ms even on large entities. Promote to a materialised table only if a tenant exceeds that.
4. Audit write is non-blocking, durable best-effort. The interceptor writes after the response in a `tap`, so it never adds latency to the business action. Failures are themselves logged. Integrity verification runs asynchronously on a schedule, never on the write path.
5. Templates materialise in a transaction: all tasks and subtasks, or none. They are idempotent. There are no partial checklists.
6. Budgets: read p95 ≤ 300 ms; write p95 ≤ 600 ms. All lists and feeds are paginated. Reminder delivery and template materialisation are bounded by the queue and the transaction.

### C6 What is built today

This section says what exists in code and what does not. It is read-only evidence. The cards cite it for "Built" and "Partly built" status. Paths are in `ERv2-sanitized` unless a path names another repository. Nothing here is a build instruction.

#### C6.1 What was checked, and when

| Date | What was read | Result |
|---|---|---|
| 16 Nov 2026 | Local checkout `ERv2-sanitized`, branch `dev`, commit `3973bc22d` (commit dated 10 Nov 2026; confirmed with `git log -1`; no `git fetch` was run). Method: listed `apps/api/src` and `apps/api/prisma/models`; opened the audit, notes, events and permission files named in C6.2; searched `apps/`, `packages/contracts/src` and `apps/api/prisma` | Findings in C6.2 and C6.3. Every status in C6.4 is a statement about this commit |
| 16 Nov 2026 | The remote-tracking ref `origin/dev` as already held in the local clone: commit `dc1f0214d` (dated 15 Nov 2026), 257 commits ahead of the checkout. Read with `git ls-tree`, `git grep` and `git show` only | `Docs/build-planning/AG-13-Tasks/` exists there (C6.2, last bullet). No task, reminder, timeline or time-entry code was found there. The `Note` model is unchanged there |
| 16 Nov 2026 | The remote-tracking ref `origin/feat/AG07-ME1-clients` (commit `59420efba`). It is not merged into `origin/dev` | It holds two AG-07 ports that AG-13 is expected to fill (C6.3) |
| 16 Nov 2026 | Local checkout `ERv2-frontend`, branch `dev`, commit `79791bd7` (dated 13 Nov 2026). One pass over `src/features/tasker` | Mock screens for tasks, reminders, notes, timeline and time entries; a real audit-log screen (C6.2) |
| 16 Nov 2026 | The whole workspace, searched for the modules that AG-13 v1.20 §12 names (`task-management`, `time-and-activity`, `case-activity-logger`, `audit-log`, `activity-log`, `unifiedNote`, `shouldSkipReminder`, `CancelReminderDto`) | None is in the workspace (C6.5) |

The search behind every "no code found" in C6.4 is the same. It covered `apps/api/src`, `apps/worker/src`, `packages/contracts/src` and `apps/api/prisma/models` at `3973bc22d`. It looked for directory names containing `task`, `reminder`, `timeline`, `activity`, `timer` or `time-entr`; for the strings `TASK_PORT`, `TASK_CREATE_PORT`, `ReminderPort`, `TimeEntry`, `ActivityEvent`, `Timeline`, `billable`, `Recently deleted`; for Prisma models whose name contains `Task`, `Reminder`, `Time`, `Notification` or `Note`; for permission keys starting `agent/task`, `agent/note`, `agent/reminder`, `agent/timeline`, `agent/audit`, `agent/time-entry`, `agent/time-and-activity` or `agent/activity-type`; and for event names starting `task.`, `reminder.`, `note.` or `time`. C6.4 calls this "the C6.1 search".

No test, database or gate was run. Statements about database behaviour are read from the generated SQL file, not observed on a live database.

#### C6.2 Exists in code

**Audit log**

- The firm audit table is `FirmAuditEvent` (`apps/api/prisma/models/security-governance.prisma:143-170`). Its columns are `firmId` (`firm_id`), `sequenceNo`, `prevHash`, `entryHash`, `canonicalVersion`, `eventType`, `actorId`, `actorPool`, `actorPersona`, `subjectPartyId`, `targetEntityType`, `targetEntityId`, `occurredAt`, `recordedAt`, `requestId`, `sourceIp`, `outcome` and `metadata`. `(firmId, sequenceNo)` is unique (`security-governance.prisma:166`).
- The table is append-only at the database. Row-level security is enabled and forced (`apps/api/infra/02-rls-policies.sql:1420-1421`). The policy limits rows to the current firm (`02-rls-policies.sql:1423-1425`). The application role gets `SELECT` and `INSERT` only, and `UPDATE` and `DELETE` are revoked (`02-rls-policies.sql:1426-1427`). The tenancy manifest marks the table `appendOnly: true` (`packages/contracts/src/schemas/tenancy-manifest-entries.ts:221`). A gate script `check:audit-immutability` is declared (`apps/api/package.json:73`). No trigger on the table was found in `apps/api/infra/*.sql`.
- There is a hash chain per firm. The writer takes a per-firm advisory lock (`apps/api/src/audit/chain-append.service.ts:126`), reads the chain head (`chain-append.service.ts:141-142`), takes the previous hash or the firm's genesis hash (`chain-append.service.ts:146-147`), and sets `entryHash = sha256Hex(prevHash + canonical entry)` (`chain-append.service.ts:167-168`). The model comment states the same formula (`security-governance.prisma:133-134`). The code names are `entryHash` and `prevHash`; no column is called `rowHash`.
- There is an integrity verifier. `ChainVerifyService.verifyIncremental` and `verifyDeepAudit` are at `apps/api/src/audit/chain-verify.service.ts:103` and `:113`. The worker runs the first every hour at minute 30 by default (`apps/worker/src/config/env/crons.shape.ts:172-180`) and the second weekly, Sunday 04:00 by default (`crons.shape.ts:189-197`). A broken chain is written as an error log line (`apps/worker/src/jobs/chain-verify.job.ts:80`).
- A second, platform-side chain exists: `PlatformAuditEvent` (`apps/api/prisma/models/entitlements-platform.prisma:508-531`), also with `UPDATE` and `DELETE` revoked (`02-rls-policies.sql:1920`, `:1924`). It records Super Admin actions. It is not the firm audit log.
- There are two read planes, in one controller. The firm plane is `GET /governance/audit-events` and `GET /governance/audit-events/:id`, guarded by `agent/audit:read` (`apps/api/src/governance/audit-read.controller.ts:88-111`). The platform plane is `GET /governance/firms/:firmId/audit-events`, guarded by `system/audit:read` (`audit-read.controller.ts:114-136`). Each platform read first appends its own audit entry to the target firm's chain (`apps/api/src/audit/audit-cross-firm-read.service.ts:78`, `:87`, `:114-115`).
- The firm read is firm-wide. The list filters by `firmId` and a cursor only, newest first (`apps/api/src/audit/audit-read.service.ts:457-487`). No per-record visibility check is in it. The query accepts only `limit` and `cursor` (`packages/contracts/src/api/routes/audit-read-shared.ts:72-83`); there is no filter by action, actor or date.
- Permission keys in the catalogue: `agent/audit:read` (`packages/contracts/src/schemas/permission-catalog-rows.ts:673`), `system/audit:read` (`permission-catalog-rows.ts:684`), `agent/audit-ip:reveal` (`permission-catalog-rows.ts:427`), and `system/audit-log:list`, which carries the marker "SA-11 audit-read routes not yet built" (`packages/contracts/src/schemas/permission-catalog-rows.superadmin-spine.ts:337-346`). `agent/audit:read` is seeded on the Owner and Admin starter roles only (`packages/contracts/src/schemas/role-template.ts:172`, `:279`).
- How an entry is written. There is no interceptor and no `@AuditLog` decorator. Each service calls the chain writer itself (`chain-append.service.ts:87`). The entry carries the actor, the actor's pool and persona, an optional subject person, an optional target pair `targetEntityType` + `targetEntityId`, the request ID, a sealed source IP and an outcome of `SUCCESS`, `DENIED` or `FAILED` (`apps/api/src/audit/audit-entry.schema.ts:30-62`). It carries no user agent, HTTP method or path. A lint rule requires every new mutating route to reach the chain writer (`eslint-rules/audit-coverage-presence.mjs:1-6`).
- Before and after. The generic record events keep a digest of the record before and after, never the values (`packages/contracts/src/schemas/audit-event-metadata.ts:360-388`). Some firm-setup events keep a list of changed field names (`packages/contracts/src/schemas/audit-event-metadata-firm-setup.ts:97`, `:104`, `:149`, `:176`). No value-level before→after diff was found.
- Export. Two existing export paths write an `export.egress` audit entry: the firm data export (`apps/api/src/firm/offboarding/firm-data-export-serving.service.ts:252-253`) and the per-person export release (`apps/api/src/governance/export/export-release.service.ts:408-409`). The catalogue rows are at `packages/contracts/src/schemas/audit-event-catalog-entries.ts:227-231` and `:325-330`. No export of the audit log itself was found.
- Retention. A `RetentionPolicy` table lets a firm raise retention above a floor held in code, one row per firm and retention class (`security-governance.prisma:353-369`). The retention classes are `standard`, `financial-7yr`, `legal-hold`, `export-artifact` and `form-output` (`packages/contracts/src/schemas/data-classification.ts:52-58`). None is an audit-log class.
- Frontend: the audit-log screen calls the real firm route (`ERv2-frontend/src/features/tasker/components/audit/tasker-audit-api.ts:17-18`, `:46`, `:55`; used by `ERv2-frontend/src/features/tasker/audit-log-page.tsx:14`, `:21`).

**Notes**

- The `Note` table (`apps/api/prisma/models/firm-records.prisma:77-92`) has `id`, `firmId` (`firm_id`), `entity_type`, `entity_id`, `body` (plain string), `createdAt` and `importNaturalKey`. The attach key is the pair `entity_type` + `entity_id`, with no database foreign key (`firm-records.prisma:72-76`).
- Row-level security on `Note` is enabled and forced, keyed on `firm_id` (`02-rls-policies.sql:128-133`). The application role may `SELECT`, `INSERT`, `UPDATE` and `DELETE` (`02-rls-policies.sql:134`).
- One insert function exists (`apps/api/src/notes/note.service.ts:44-61`). It writes `firm_id`, `entity_type`, `entity_id`, `body` and `import_natural_key`. The input schema is `entityType`, `entityId`, `body` (`note.service.ts:17-21`).
- Two callers use it. The import engine's NOTE target calls `createNoteFromImport` (`note.service.ts:114-129`; `apps/api/src/import/targets/note.target.ts:3`). `NoteService.create` (`note.service.ts:147-179`) checks the entity type against the registry and checks the firm, but its firm resolver always throws "no resolver registered" (`note.service.ts:191-196`). No controller and no module references `NoteService`, so there is no notes route.
- A `note.created` event is defined and written to the outbox in the same transaction as the insert (`note.service.ts:122-127`, `:171-176`; `packages/contracts/src/events/platform.events.ts:311-315`). Its only consumer is search. `note.updated` and `note.deleted` are defined (`platform.events.ts:338`, `:365`) and the search consumer handles them (`apps/worker/src/consumers/search-projection.consumer.ts:168`, `:184`), but no code emits them.
- Permission keys in the catalogue: `agent/note:view.all`, marked "no route directly references this key" (`permission-catalog-rows.ts:364-374`), and `agent/note:write`, marked "notes write surface not yet built" (`permission-catalog-rows.ts:377-386`). `agent/note:view.all` is seeded on Owner, Admin, Case Manager and Read-only (`role-template.ts:154`, `:264`, `:341`, `:427`). `agent/note:write` is seeded on Owner, Admin, Case Manager and Case Officer (`role-template.ts:155`, `:265`, `:342`, `:376`). The search binding for notes uses `agent/note:view.all` (`packages/contracts/src/schemas/finder-binding.ts:99`).

**The attach model and the tenant key**

- The tenant key is `firm_id`, with row-level security enabled and forced, on `Note`, `FirmAuditEvent` and `RetentionPolicy` (`02-rls-policies.sql:128-133`, `:1420-1425`, `:1532-1535`). The manifest lists `Note` as a tenant table keyed on `firm_id` (`tenancy-manifest-entries.ts:73`). No `clientId` tenant key was found; `ClientDocument.clientId` is a link to a person record, not a tenant key (`firm-records.prisma:8-11`, `:59-60`).
- Two attach patterns exist today. `Note` uses the pair `entity_type` + `entity_id`. `ClientDocument` uses one named foreign key to `Party` (`firm-records.prisma:60`). `FirmAuditEvent` points at its subject with `targetEntityType` + `targetEntityId` (`security-governance.prisma:155-156`), both present or both absent (`audit-entry.schema.ts:69-82`).
- An entity-type registry gates the note write (`apps/api/src/platform/entity-type-registry.service.ts:8`; called at `note.service.ts:152`). It has 27 rows, including `CLIENT`, `CASE`, `PARTY`, `PROSPECT`, `DOCUMENT` and `NOTE` (`packages/contracts/src/schemas/entity-type.ts:124-252`; `NOTE` at `:158`). It has no row for a task, reminder or time entry.

**Events and names reserved for later**

- A domain-event outbox exists (`apps/api/prisma/models/events-rails.prisma:15`). An in-process bus named `ConductorBus` exists with no production consumer registered (`apps/api/src/events/conductor-bus.ts:23-24`).
- The capability registry reserves `tasker` (interface name `TaskerService`, feature key `feature.tasks`) and `minder` (`MinderService`, `feature.minder`) (`packages/contracts/src/schemas/capability.ts:290-303`). No class of either name exists under `apps/`.
- Two tables with similar names belong to firm onboarding (AG-01), not to AG-13: `OnboardingTask` (`apps/api/prisma/models/firm-setup.prisma:25`) and `OnboardingReminder` (`firm-setup.prisma:184`).

**Frontend and planning documents**

- `ERv2-frontend/src/features/tasker` holds screens for My Tasks, task detail, the Unassigned list, templates, reminders, notes, the timeline and time entries. They run on an in-memory store that resets on reload (`ERv2-frontend/src/features/tasker/tasker-store.ts:1-6`). Only the audit-log screen calls a real route.
- `Docs/build-planning/` does not exist at `3973bc22d`. On `origin/dev` at `dc1f0214d` it holds `AG-13-Tasks/`: a feature spec taken from AG-13 v1.19, a repository inventory, and a build plan with task cards, for the Tasks half of AG-13 only (`Docs/build-planning/AG-13-Tasks/plan/PLAN.md:1-15` on `origin/dev`). It holds no code.

#### C6.3 Does not exist

- No task, subtask or task-template table, service, route, event or permission key. The C6.1 search found nothing.
- No reminder table, queue, recurrence code, snooze, skip-if-stale check or delivery dedup. No reminder permission key.
- No timeline or activity-feed code, and no `agent/timeline:list` key.
- No time-entry table, no timer, no billable-time code, and no `agent/time-entry:*`, `agent/time-and-activity:*` or `agent/activity-type:manage` key.
- No notification store or Notification Doer. The only related table is `StaffNotificationPreference` (`apps/api/prisma/models/sa8-messaging.prisma:138`), which belongs to mailbox alerts.
- On `Note`: no visibility flag, no rich text, no mention, no pin, no author column, no edit or delete code, no soft delete and no Recently deleted.
- No value-level before→after diff, user agent, method or path on an audit entry. No export of the audit log. No retention class, archive or cold storage for audit rows.
- `TASK_PORT` and `TASK_CREATE_PORT` are not on `dev` at `3973bc22d` and not on `origin/dev` at `dc1f0214d`. They exist on `origin/feat/AG07-ME1-clients`, registered as "external:AG-13" with absent adapters (`apps/api/src/case-shared/ports/port-registry.ts:329-330` on that branch).
- No shared visibility check, working-day calendar or "(Inactive) Name" label on `dev` at `3973bc22d`.

#### C6.4 Status of each requirement

Status is for `ERv2-sanitized` `dev` at `3973bc22d`. "Coverage" is `COVERAGE_v1.4_2026-11-16.md` lines 1212–1260. "No code found" means the C6.1 search returned nothing for that requirement.

| ID | Status | Evidence | Coverage file says | Agrees |
|---|---|---|---|---|
| AG-13-1 | Not built | No code found (C6.1 search: task tables, services, keys) | Not built | Yes |
| AG-13-2 | Not built | No code found (C6.1 search) | Not built | Yes |
| AG-13-3 | Not built | No code found (C6.1 search) | Not built | Yes |
| AG-13-4 | Not built | No code found (C6.1 search) | Not built | Yes |
| AG-13-5 | Not built | No code found (C6.1 search). Mock screen only: `ERv2-frontend/src/features/tasker/tasker-store.ts:1-6` | Not built | Yes |
| AG-13-6 | Not built | No code found (C6.1 search) | Not built | Yes |
| AG-13-7 | Withdrawn | AG-13 v1.20 line 461 | Retired / pointer | Yes |
| AG-13-8 | Not built | No code found (C6.1 search: no `task.*` event) | Not built | Yes |
| AG-13-10 | Not built | No code found (C6.1 search: reminder tables, services, keys) | Not built | Yes |
| AG-13-11 | Not built | No code found (C6.1 search). `OnboardingReminder` (`firm-setup.prisma:184`) is firm onboarding, not this | Not built | Yes |
| AG-13-12 | Not built | No code found (C6.1 search) | Not built | Yes |
| AG-13-13 | Not built | No code found (C6.1 search) | Not built | Yes |
| AG-13-14 | Not built | No code found (C6.1 search) | Not built | Yes |
| AG-13-15 | Not built | No code found (C6.1 search) | Not built | Yes |
| AG-13-16 | Not built | No code found (C6.1 search) | Not built | Yes |
| AG-13-20 | Partly built | Table with `entity_type` + `entity_id` and `firm_id`: `firm-records.prisma:77-92`. Forced row-level security: `02-rls-policies.sql:128-133`. Insert function: `note.service.ts:44-61`, used by import only (`note.target.ts:3`). `NoteService.create` cannot complete (`note.service.ts:191-196`). No route. `body` is a plain string | Not built | No |
| AG-13-21 | Not built | No visibility column on `Note` (`firm-records.prisma:77-92`); no portal note read | Not built | Yes |
| AG-13-22 | Not built | No code found (C6.1 search) | Not built | Yes |
| AG-13-23 | Not built | No pin column on `Note` (`firm-records.prisma:77-92`) | Not built | Yes |
| AG-13-24 | Not built | No edit or delete code for `Note`; `note.updated` and `note.deleted` have no emitter (`platform.events.ts:338`, `:365`) | Not built | Yes |
| AG-13-25 | Pointer | A design rule, not build work (AG13-D12): one notes service for every host record, no per-host note controller. The built `NoteService` is at `note.service.ts:44-61`, `:147-179`. No notes controller of any kind exists in `apps/api/src`. The `case/note/app` and `corporate-case/note/app` controllers are not in this codebase | Retired / pointer | Yes |
| AG-13-30 | Not built | No code found (C6.1 search) | Not built | Yes |
| AG-13-31 | Not built | No code found (C6.1 search) | Not built | Yes |
| AG-13-32 | Not built | No code found (C6.1 search) | Not built | Yes |
| AG-13-33 | Not built | No code found (C6.1 search) | Not built | Yes |
| AG-13-34 | Not built | No code found (C6.1 search) | Not built | Yes |
| AG-13-40 | Partly built | A chain writer records actor, sealed IP, request ID, target pair and outcome, failed and denied attempts included: `chain-append.service.ts:87`, `audit-entry.schema.ts:30-62`. A lint rule covers new mutating routes: `eslint-rules/audit-coverage-presence.mjs:1-6`. No interceptor, no user agent, method or path, and digests in place of a value diff (`audit-event-metadata.ts:360-388`) | Not built | No |
| AG-13-41 | Built | `02-rls-policies.sql:1420-1427`; `tenancy-manifest-entries.ts:221` | Built | Yes |
| AG-13-42 | Built | Chain: `chain-append.service.ts:141-168`. Verifier: `chain-verify.service.ts:103`, `:113`; schedule `crons.shape.ts:172-180`, `:189-197`. Code names are `entryHash` and `prevHash` | Built | Yes |
| AG-13-43 | Partly built | Two export paths write an `export.egress` audit entry: `firm-data-export-serving.service.ts:252-253`, `export-release.service.ts:408-409`. No audit-log export and no list export exist | Not built | No |
| AG-13-44 | Built | Firm plane, `agent/audit:read`: `audit-read.controller.ts:88-111`; firm-wide read: `audit-read.service.ts:457-487`; seeded on Owner and Admin: `role-template.ts:172`, `:279`. Platform plane: `audit-read.controller.ts:114-136`, guarded by `system/audit:read`, not `system/audit-log:list`. The read returns no rendered diff and has no filters | Built | Yes, with the key difference in C6.5 item 4 |
| AG-13-45 | Partly built | The rule: kept 7 years, no firm setting, nothing deletes an entry (home SA-11-14). The application role cannot delete an audit row: `UPDATE` and `DELETE` are revoked (`02-rls-policies.sql:1426-1427`). No retention class or firm setting exists for audit rows; `RetentionPolicy` (`security-governance.prisma:353-369`) covers other data classes (`data-classification.ts:52-58`). Not checked: where the product wording "Your activity log is kept for 7 years for security." is shown | Not built | No; the coverage file checks a per-firm retention setting and an archive, which the rule does not have |
| AG-13-50 | Not built | No code found (C6.1 search: time-entry tables, keys, `billable`). Mock screen only | Not built | Yes |
| AG-13-51 | Not built | No code found (C6.1 search) | Not built | Yes |
| AG-13-52 | Not built | No code found (C6.1 search) | Not built | Yes |
| AG-13-60 | Not built | No task-create or reminder-schedule service; no `task.*` or `reminder.*` event. Only `note.created` is emitted, to search (`note.service.ts:122-127`; `platform.events.ts:311-315`). `ConductorBus` has no consumer (`conductor-bus.ts:23-24`). The two task ports are on an unmerged branch (C6.3) | Not built | Yes |
| AG-13-61 | Not built | No code found (C6.1 search: no notification store or Doer) | Not built | Yes |
| AG-13-62 | Not built | No code found (C6.1 search). Mock screen only | Not built | Yes |
| AG-13-63 | Not built | No code found (C6.1 search) | Not built | Yes |
| AG-13-64 | Not built | No code found (C6.1 search; also `(Inactive)`, `staffNameLabel`) | Not built | Yes |
| AG-13-65 | Not built | No code found (C6.1 search) | Not built | Yes |
| AG-13-66 | Not built | No code found (C6.1 search) | Not built | Yes |
| AG-13-67 | Not built | No code found (C6.1 search; also `isRecordParentVisible`). The audit read applies no record visibility (`audit-read.service.ts:457-487`) | Not built | Yes |
| AG-13-68 | Not built | No code found (C6.1 search) | Not built | Yes |
| AG-13-69 | Not built | No code found (C6.1 search; also `countBackOpenDays`) | Not built | Yes |
| AG-13-70 | Not built | No code found (C6.1 search; also `Recently deleted`). `Note` has no deleted marker (`firm-records.prisma:77-92`) | Not built | Yes |
| AG-13-71 | Not built | No code found (C6.1 search) | Not built | Yes |
| AG-13-72 | Not built | No code found (C6.1 search) | Not built | Yes |
| AG-13-73 | Pointer | AG-13 v1.20 line 523 | Retired / pointer | Yes |

Counts: Built 3, Partly built 4, Not built 39, Pointer 2, Withdrawn 1. Total 49.

#### C6.5 Which codebase AG-13 v1.20 §12 described

1. The modules that §12 lists as existing (`task-management`, `reminder`, `notes` / `unifiedNote`, `audit-log`, `time-and-activity`, `case-activity-logger`, `activity-log`) are not in `ERv2-sanitized` and not anywhere in the workspace. `rea-main` is an unrelated tool and holds none of them. The planning inventory on `origin/dev` states that the "EXISTING" block describes the legacy codebase (`Docs/build-planning/AG-13-Tasks/inventory/repo-state.md`, section 0, on `origin/dev`). AG-07 C6.6 names that codebase V1.5.
2. §12 says the tenant key is `clientId` with filtering in the application. In `ERv2-sanitized` the tenant key is `firm_id` with forced row-level security (C6.2).
3. §12 says cross-cutting tables use four named foreign-key columns. In `ERv2-sanitized` the one cross-cutting table, `Note`, already uses `entity_type` + `entity_id` (C6.2).
4. §12 names the platform read key `system/audit-log:list`. In `ERv2-sanitized` the platform read route is guarded by `system/audit:read`; `system/audit-log:list` is in the catalogue with no route (C6.2).
5. §12 says the audit log is append-only by convention with no tamper evidence. In `ERv2-sanitized` it is append-only at the database with a hash chain and a verifier (C6.2).
6. §12 says tasks, reminders, notes with file attachments and a timer exist. In `ERv2-sanitized` none of them exists except the `Note` table and its import-only insert (C6.2, C6.3).
7. AG-13 v1.20 named the note event `note.added`. The built names are `note.created`, `note.updated` and `note.deleted` (C6.2). Built stays: AG-13 uses the built names. The five note keys of AG-13 are SA-06's; the code catalogue still holds `agent/note:view.all` and `agent/note:write` (C6.2).

### C7 Acceptance tests

These are Given / When / Then tests. They become the QA agent's test cases. There are 15 stories, US-1 to US-15. Each story is whole here, and each names the cards it tests. The chapter cards copy the lines they own into their field 11.

#### C7.1 US-1 — Case officer: a checklist is created with correct due dates

As a case officer, I want to apply a template checklist to a new case so that all the required tasks exist with deadlines anchored to the file-open date.

- **Given** a new case opened today and the "EE post-ITA" template (anchor = case-opened), **When** I apply it, **Then** real Tasks and subtasks are created, each `dueDate = today + relativeDueDays` in the firm time zone, assigned to the case officer, and visible in My Tasks. If that date is a closed day for the case's office, it moves to the last open day before it. The date never moves before the anchor day. If moving earlier would do that, it moves to the next open day after instead (AG13-D1).
- **Given** the template was already applied to this case, **When** I apply it again, **Then** it is blocked ("already applied to this entity") and no duplicate checklist is created.

Cards: AG-13-4, AG-13-5. Rules: BR-6.

#### C7.2 US-2 — Officer: a parent task waits for its required subtasks

- **Given** a Task with three required subtasks (passport / ECA / IELTS), two done, **When** I mark the parent Completed, **Then** it is blocked until the third required subtask is done, and the parent shows "2 of 3."
- **Given** all required subtasks are done, **When** I complete the parent, **Then** `completedAt` and `completedBy` are stamped, the timeline shows it, and the linked Conductor sequence advances.

Cards: AG-13-3, AG-13-8. Rules: BR-5.

#### C7.3 US-3 — Rep: an ad-hoc reminder fires at the right local time

As a rep in a Toronto office, I want to set "remind me about this lead at 9am next Monday" so the next touch is not lost.

- **Given** I create a reminder for 09:00 next Monday (firm time zone = America/Toronto), **When** Monday 09:00 Toronto arrives, **Then** I receive an in-app and email nudge linking to the lead, and the reminder is marked Sent, whatever the server clock or daylight-saving time says.
- **Given** a monthly recurring reminder for "the 1st at 9am", **When** a daylight-saving boundary passes, **Then** the next occurrence is still 09:00 local on the 1st (no drift).
- **Given** Client A is on the copy list of Client B's case and the assigned officer writes a reminder for Client B on that case with recipient scope Both and channel Email, **When** the officer writes it, **Then** Client A is pre-filled as a Cc chip that the officer may remove for this reminder. **When** it fires with the chip left in place, **Then** Client B gets one email through the AG-10 send path with Client A in Cc (a staff-written email, AG-10-89), and the assigned officer gets a separate staff nudge that is not copied. **Given** the same reminder on a client with no case, **Then** Client B's email is not copied.

Cards: AG-13-10, AG-13-12. Rules: BR-3, BR-22.

#### C7.4 US-4 — Officer: snooze a deadline reminder

- **Given** a fired "biometrics due in 14 days" reminder, **When** I snooze it to "tomorrow", **Then** a new occurrence is scheduled for tomorrow (firm time zone), the current one is marked Snoozed, and the action is audited. The obligation is not dropped.

Cards: AG-13-13. Rules: BR-9.

#### C7.5 US-5 — Officer: an internal note never leaks to the client

As a case officer, I want a candid risk note kept internal so it never appears in the client portal.

- **Given** I add a note with `visibility = internal-only`, **When** the client views their portal timeline or notes, **Then** that note is absent (filtered on the server), and any attempt to fetch it through a client path returns nothing.
- **Given** I deliberately mark a status note `client-visible` (with the warning badge), **When** the client opens the portal, **Then** they see exactly that note, and the visibility change is audited.

Cards: AG-13-21, AG-13-33. Rules: BR-4.

#### C7.6 US-6 — Officer: an @mention brings in the lead representative

- **Given** I type `@` and select the file's lead representative in a note, **When** I save, **Then** the lead representative gets a `note-mention` Notification linking to the note, and I can only mention same-firm users.

Cards: AG-13-22. Rules: BR-15.

#### C7.7 US-7 — Case Manager: reassign overdue work in bulk

- **Given** an officer with 12 overdue tasks is on leave, **When** I multi-select and bulk-reassign to another officer, **Then** all 12 are re-pointed (tenant-validated), each new assignee is notified, the action is audited, and nothing is hard-deleted.

Cards: AG-13-6, AG-13-2. Rules: BR-14.

#### C7.8 US-8 — Anyone: the timeline shows the whole story, in pages

- **Given** an entity with hundreds of mixed events (notes / tasks / calls / docs / timer), **When** I open its timeline, **Then** I see a typed feed, newest first, paginated by `{occurredAt, sourceType, sourceId}`. Two events with the same timestamp never skip or duplicate across pages. The first load does not fetch the full history.
- **Given** I filter to "documents only", **When** applied, **Then** only document-source events show.

Cards: AG-13-30, AG-13-31, AG-13-32. Rules: BR-16.

#### C7.9 US-9 — Owner: the audit log is provably unaltered

As the Owner and licensed user, I want an immutable, tamper-evident audit trail that I can defend to the regulator.

- **Given** any attempt (even one at database level by the application role) to UPDATE or DELETE a `FirmAuditEvent` row, **When** executed, **Then** it is denied. A correction to a record is a new action with its own entry.
- **Given** the periodic integrity verifier runs, **When** a row's `entryHash` / `prevHash` chain is broken, **Then** the platform alarm `audit.chain_integrity_failure` and the Super Admin console banner are raised with the affected row, and the firm Owner is not alerted.

Cards: AG-13-41, AG-13-42. Rules: BR-10, BR-11.

#### C7.10 US-10 — Compliance: an export is itself logged

- **Given** I hold the export permission, **When** I export data, **Then** an audit event records who exported which data, from which entity or list, and when. The exported data is shown in full. There is no masked variant.

Cards: AG-13-43. Rules: BR-12.

#### C7.11 US-11 — Admin and Super Admin read planes

- **Given** I hold `agent/audit:read` (Owner or Admin by default), **When** I open the audit viewer, **Then** I see only my firm's rows.
- **Given** I am a Super Admin with the SA-11 audit read key, **When** I open the platform viewer, **Then** I see cross-tenant rows, and no firm user can reach this.

Cards: AG-13-44. Rules: BR-2.

#### C7.12 US-12 — Billing: a time entry flows to the invoice

- **Given** I log a billable time entry (90 min at a rate) on a case, **When** saved, **Then** `billingAmount` is derived, the entry is stamped with the tenant key (`firm_id`), appears on the case timeline, and is available to AG-6 for invoicing. Edits are audited.

Cards: AG-13-50, AG-13-52. Rules: BR-17.

#### C7.13 US-13 — The Conductor drives, AG-13 records (no duplication)

- **Given** the recipe that creates the "Call now" task for a new lead from a web form (AG-2-56), **When** such a lead is created, **Then** the Conductor calls AG-13's task-create service and a normal Task is produced, the same as one created by a person. **Given** I complete it, **Then** AG-13 emits `task.completed` and the Conductor's sequence advances. Neither side re-implements the other.

Cards: AG-13-60, AG-13-8. Rules: BR-18.

#### C7.14 US-14 — Case Manager: a suspended owner's deadline still reaches someone

- **Given** Client C is suspended and owns a case with a standard deadline in 2 days, **When** the reminder is due, **Then** Client C gets nothing and the holders of `agent/case:assign` are alerted "<file> — <deadline> — no active owner. Reassign?", with no task created and the case still Client C's.
- **Given** Client C is suspended, **When** I assign or reassign a task by hand, **Then** Client C is not offered in the assignee picker (AG-13-2).

Cards: AG-13-66, AG-13-2. Rules: BR-19. Decisions: AG01-30(1), AG01-29(3).

#### C7.15 US-15 — Services, hourly time and home-screen pointers

- **Given** Maple's Service "Work permit extension" links the task template "Extension checklist", **When** Client F opens a case for Client B under that service, **Then** the checklist's tasks are created once, assigned to the case's officer, or created unassigned when the case has no case officer (AG13-D10). **When** Client C edits the template next week, **Then** Client B's tasks do not change. (AG-13-4)
- **Given** a firm-service case for Client B whose Service links a template, **When** the case opens, **Then** the template is applied the same way. (AG-13-4)
- **Given** Client B's case has an hourly rate of CAD 200, **When** Client F adds a time entry, **Then** the rate shows CAD 200 and she can change it on that entry. (AG-13-50)
- **Given** Client B's hourly case has 3 hours unbilled, **When** Client C uses Bill unbilled time, **Then** the draft invoice has one line for the 3 hours and the three entries show as on a draft invoice, and Invoiced once the invoice is issued. **When** he uses it again, **Then** those entries are not billed again. (AG-13-52)
- **Given** a deposit request waits for Client C, **Then** it shows in his Needs you (AG-11-115) and no task appears in My Tasks from AG-13. (AG-13-73)

Cards: AG-13-4, AG-13-50, AG-13-52, AG-13-73.

---

# Part D — Appendix

Nothing in Part D is a build instruction.

Part D keeps the history of AG-13: decisions, the change log, closed questions, withdrawn items, the map from v1.20 to v2.0, and background. Text marked "word for word" is copied from v1.20 unchanged, so it keeps struck text, change markers, SHALL and the v1.20 section numbers (§n). To find a v1.20 section in v2.0, use D5.

| Section | What it holds |
|---|---|
| D1 | Decisions that change this epic |
| D2 | History: document control and change log |
| D3 | Closed questions |
| D4 | Withdrawn items: requirement, rule, permission keys, renamed keys, replaced wording |
| D5 | Where did it go? v1.20 → v2.0 |
| D6 | Deliberately dropped |
| D7 | Open questions still open |
| D8 | Background: the earlier codebase |

## D1 Decisions that change this epic

### D1.1 Decisions that change this epic (14 Oct – 16 Nov) — v1.20 lines 29–91

v1.20 heading: "Decisions that change this epic (14–21 Oct) *(new 18 Oct; AG-02 rows added 21 Oct)*". The first three columns are word for word. Section numbers in columns 2 and 3 are v1.20 numbers. The last column names the v2.0 place: chapters of Part B, C1–C7, and D sections. A requirement ID is unchanged and its card is found through D5.2. "Card rule n" means the rule number in the v1.20 card.

Product-wide rules (apply here as everywhere; home: Agent `00-Overview` → "Product rules every epic follows"): AG16-33, AG16-42, AG16-60, AG16-63, AG16-76, AG16-89.

The "AG16" prefix is historical: these decisions began in the AG-16 review and apply across the product. Full text: `TEMPLATE-MAP-working_2026-10-10.md`.

| Decision | What was decided (one line) | What it changes in this epic | Where in v2.0 (card / chapter / section) |
|---|---|---|---|
| **AG16-6** | Business hours and closed days | Working-day due dates counted back from a government date use the firm's business hours and closed days | AG-13-69 |
| **AG16-7** | A reminder or approval due date on a closed day moves earlier, never later | New: a due date counted in working days back from a government date lands on the last open day on or before; the government date never moves; template due dates in working days raise question 11 | AG-13-69 (new), C1 BR-3, D3 Q11 |
| **AG16-14** | Staff notifications: personal settings only | Each person's own settings decide the channel; no firm-wide notification matrix | AG-13-61, C3, C6 |
| **AG16-21** | Undoing deletes | A deleted note or task shows Undo and sits 30 days in Recently deleted; the deleter, Owner and Admin restore; the activity log is never deletable; question 10 asks which key restores | AG-13-24, AG-13-70 (new), C1 BR-10, C1 BR-14, C2, D3 Q10 |
| **AG16-22** | One escalation rule: push the high-stakes, show the routine | Opt-in overdue-task escalation to managers withdrawn (AG-13-7, BR-20; AG17-D57 superseded); an "Overdue by person" list on the team view shows the rest | AG-13-7 (withdrawn; D4.1), AG-13-68 (new, card), BR-20 (withdrawn; D4.2), Part A (users), Chapter 2, field 12 Edge cases (D5 rows E-769, E-770), D3 Q9 |
| **AG16-24** | Own mailbox and own calendar on every plan | Cited — see change-log row 1.14 (named only as the start of the range "AG16-24 – AG16-53"); the row records that no open question of this document is answered by that range | D2 row 1.14 |
| **AG16-26** | Email filing order | Referenced only (no change here): "Remind me if no reply" counts any inbound email on the same thread as a reply *(changed v1.20 — AG13-D4: except automatic replies)* | AG-13-72 (card rule 3) |
| **AG16-29** | Who's handling a firm-mailbox email (D6, option B) | Threads waiting on us more than 2 working days show on the owner's home screen and on the Owner's "Overdue by person" view, with no extra alerts; a task made from an email is assigned to the email's owner | AG-13-68, AG-13-71, D3 |
| **AG16-33** | Standing rule: AI reads, rules check, a person confirms; core works without AI | Cited in the Decision line of AG-13-71; no separate change stated — Cited, see AG-13-71 | AG-13-71 (card) |
| **AG16-36** | "Make task" and "Remind me if no reply" | New: "Make task" on an email (title pre-filled, assigned to the email's owner, linked to the email) and "Remind me if no reply" | AG-13-71 (new, card), AG-13-72 (new, card), D3 |
| **AG16-40** | The home screen is the one place to start | My Tasks is a section of the home screen (specified in AG-11-115); the full list stays here | AG-13-5 |
| **AG16-42** | "Quiet by default", plus telling the client | "Overdue by person" pushes nothing; "Remind me if no reply" is a home-screen item only, no email or in-app notification | AG-13-68, AG-13-72 (cards: Safety) |
| **AG16-45** | Office time zones and escalation by office | Once a second office exists, the case's office time zone and closed days drive the due-date clocks | AG-13-69, C1 BR-3 |
| **AG16-51** | Three trims to avoid over-building | No escalation by office; "Overdue by person" is a list, not an alert | AG-13-68 (card rule 6), AG-13-72 (card), AG-13-69 |
| **AG16-53** | Video links are per person; no firm video account | Cited — see change-log row 1.14 (named only as the end of the range "AG16-24 – AG16-53"); no AG-13 requirement text names it | D2 row 1.14 |
| **AG16-54** | 25 consistency fixes after the 17 Oct write | #14: "Remind me if no reply" is a home-screen item only, never pushed | AG-13-72 (card), D3 |
| **AG16-55** | Writers' recommended defaults accepted for the detail questions | Questions 15 and 16 closed; questions 13 and 14 stay open with no stated default | D3 Q13–Q16 |
| **AG16-60** | Standing rule: a duplicate beats a miss | "Overdue by person" lists a client message in a personal mailbox rather than risk missing it | AG-13-68 (card rule 10) |
| **AG16-61** | Due date and visibility of the task made from a government letter | "Make task" is due in 2 working days (weekends and the case office's closed days skipped); letter tasks are due 2 working days after filing, never later than the deadline, and show in My Tasks until done (rule lives in AG-10-71 and AG-11-122); question 15 closed | AG-13-5, AG-13-71, D3 Q15 |
| **AG16-63** | Design checks every requirement must pass | Cards changed in v1.15 carry a "Clicks:" line | AG-13-68, AG-13-71, AG-13-72 (cards) |
| **AG16-67** | "No reply" signals kept as layers; "Waiting on us" covers every client conversation | "Overdue by person" covers every filed client conversation (firm mailbox, personal mailbox, WhatsApp) under the record's owner; a personal-mailbox thread shows subject and age; question 16 closed | AG-13-68 (card), D3 Q16 |
| **AG16-75** | "Remind [client] until they confirm" dropped; the officer decides | "Remind me if no reply" reminds the person only and sends nothing to the client | AG-13-72 (card) |
| **AG16-76** | Standing rule: help people, don't replace them | Cards carry a "Person decides:" line; ExpatReady never makes a task by itself | AG-13-68, AG-13-71, AG-13-72 (cards) |
| **AG16-82** | One rule for every broken connection | Cited — see §"Applied from the AG-16 review, second pass" (named only as the end of the range "AG16-54 to AG16-82"); no AG-13 requirement text names it | D1.2 (second-pass table) |
| **AG16-83** | 26 follow-through fixes after the second pass | Item 12: in "Overdue by person" the subject is shown only to users who can see the record; "never logged" means not written to logs, not hidden from screens | AG-13-68 (card) |
| **AG16-88** | Release 1 is English-first; French later | Cited — see change-log row 1.15 (named only as the end of the range "AG16-83 – AG16-88"); no AG-13 requirement text names it | D2 row 1.15 |
| **AG16-89** | Simplified mailbox model: assign and file, the firm manages its own queue | The owner of a "Waiting on us" thread is the thread's assignee (else the record's owner); threads are assigned one at a time in AG-10 ("Assign to…", "Take it") | AG-13-68 (card rule 2, line on bulk reassignment) |
| **AG07-D6** | Staff notifications only when someone is handed work (assigned to me, review requested from me, my review sent back, approval waiting; "approval waiting" removed 22 Nov by AG07-D35) | Pointer only: AG-13 adds no case-event notification; task assigned is the "assigned to me" notification; the rule is AG-7-39 and personal choices are AG-16 | AG-13-61 (pointer), D3 Q17 |
| **AG07-D20(g)** | Notifications kept beyond AG07-D6: @mentions, reminders a person set for themselves, "client messaged me" (AG-10), "a deadline nobody is watching". | `note-mention`, `reminder-fired` and the orphaned-deadline notice (AG-13-66) are kept as written; open question 17 closed. No requirement text changes beyond the AG-13-61 wording. | AG-13-61, D3 Q17 |
| **AG07-D12** | Team roles: Watcher dropped, Paralegal folded into Officer | The persona "Case Officer / Paralegal" becomes "Case Officer"; no Watcher or Paralegal role is referred to in tasks, reminders or notes | Part A (users) |
| **AG07-D26** | Target filing date (renames the target date); "Step done"; reminders follow a changed date | Pointer only: no text in this epic names the target date. Its reminders (2 days before, on the day; "Past target filing date" in Needs you) are specified in AG-11-126 and AG-07; a government step's "Step done" stops its reminders (AG-11-125) | None (pointer; AG-11-126, AG-11-125) |
| **X-3** | Expiry watch (placeholder; rules in AG-11 §3.4a) | The skip rule exempts expiry-watch reminders (they run after the case closes and stop by themselves or with "Stop watching"); Snooze applies to them | Chapter 5 (skip rule, AG-13-14) |
| **AG01-30(1)** | Deadline on a suspended person's case *(the product owner, 18 Oct)* | A standard deadline whose reminder would go to a suspended person alerts the holders of `agent/case:assign` (as AG-13-66 does for a deactivated owner); the suspended person gets nothing; no work moves | AG-13-66, Chapter 3 (Unassigned tasks), field 12 Edge cases (D5.5), C7 US-14 |
| **AG01-29(3)** | Suspended staff get no new work *(the product owner, 18 Oct)* | A suspended person is treated like a deactivated one for new work only: not offered as an assignee, automation tasks for them are created unassigned, no notifications; their open tasks stay with them with a "Suspended" tag beside their name | AG-13-2, AG-13-64, C1 BR-19, Chapter 3 (Unassigned tasks), field 12 Edge cases (D5.5) |
| **AG02-D10(6), AG02-D14(5)** | History stays on the person with a context tag; nothing moves at conversion; who sees a person's items follows AG-7-90 (AG02-P94) | Host `party` plus `contextType` / `contextId`; the conversion re-point via `updateMany` is deleted; person items follow AG-7-90, replacing "follows the prospect" | Chapter 1 (entityType bullet, callout), C3 `Task`, field 12 Edge cases (D5 row E-756), D7.2 item 1, AG-13-67, C1 BR-21, C4, D1.2 SA6-D6(b) row |
| **AG02-D1, AG02-D13(2), AG02-D13(5)** | "New leads" is the Unassigned leads list, oldest first, with Take it, Skip me for now and the weekly count; its home is AG-2-13c (AG02-P30, AG02-P95) | Ownerless tasks with context LEAD are left out of the Unassigned task list and show on the lead's row in Unassigned leads; AG-13 adds no lead list, only the home badge links to it | AG-13-62 |
| **AG02-D10(10)** | A Nurture prospect returns to My Tasks on its date, a reply or updated answers; no automatic stage move (AG02-P31) | My Tasks shows the parked prospect with the cause; the owner moves it to an active stage or leaves it; the rule is AG-2-45 | AG-13-5 |
| **AG02-D0 (S1)** | A lead has no Individual / Corporate type (AG02-P96) | A lead's task shows no type label and is never filtered by the view | AG-13-5, Chapter 2 My Tasks, C3 `Task` |
| **AG02-D7(2), AG02-D9(4)** | Speed-to-lead is the AG-11 recipe that creates the "Call now" task for leads from the doors AG-2-56 names and, for unattended doors, sends the thanks email; it is not the lead reply reminder (a separate optional setting, Off by default) | "Speed-to-lead" wording replaced by the "Call now" task; the auto-created task is an example, not a rule | Part A (purpose), Chapter 2 (Tasks created for people), C7 US-13 |
| **AG-10-89** (CC-1, CC-2, CC-4, CC-5; *the product owner, 24 Oct; knock-on closed 25 Oct*) | Copy on emails at send: every client-facing email of a case goes through AG-10's single send path (AG-10 BR-1) as one email, Cc the case's copy list *(home AG-10)* | A reminder emailed to the client goes through the AG-10 send path and, on a case, is copied; staff reminders and notifications are not client emails and are never copied. *(Narrowed 26 Oct by CC-8: a client reminder is a system email and is never copied; see the CC-8 row.)* | C1 BR-22 (new) · Chapter 5 · AG-13-10 · C3 `Reminder` · C7 US-3 |
| **MS-D16(5), MS-D18(2)** *(25 Oct)* | A Service may link one existing task template (AG-13-4), applied when the case opens; the same for a firm-service case | AG-13-4: the template is applied at case opening for the service's cases; the link lives on the Service (AG-16 Settings → Services; list owned by AG-02), not on the template | AG-13-4 · Chapter 2 Task templates · C7 US-15 |
| **MS-D21(6)** *(25 Oct)* | The time-entry rate pre-fills from the case's hourly rate; hourly cases get "Bill unbilled time" (one line, entries marked Invoiced) | A new entry on an hourly case starts with the case's rate; entries billed this way are marked Invoiced and are not billed again | AG-13-50 · AG-13-52 · Chapter 8 · C7 US-15 |
| **MS-D24** *(25 Oct; item settled under MS-D16(5), MS-D18(2))* | A task template linked to a Service is anchored to the case open date on a firm-service case | AG-13-4 states the anchor; open question Q18 removed | AG-13-4 · D3 |
| **MS-D6, MS-D12, MS-D20(6), MS-D20(8), AG05-D4(2), (6), (8)** *(25 Oct)* | Home-screen items: deposit request in Needs you; close-out; To move only when older than 25 days; decline follow-up for the case lead or file owner; countersign request to the representative only. Homes: AG-06, AG-05; screen AG-11-115 | Pointer only: AG-13 adds no task, reminder or notification for these items | AG-13-73 |
| **CC-8** *(26 Oct; home AG-10-89)* | Only emails a person writes are copied. Every system email, reminders of every kind included, goes to its usual recipient with no Cc (the product owner, 26 Oct). | A reminder emailed to the client goes to the client only, with no Cc, on a case or not. The copy part of the AG-10-89 row above is withdrawn for reminders. *(Replaced 17 Nov by AG13-D7 for the reminder a person writes for a client; see the AG13-D7 row.)* | C1 BR-22 · Chapter 5 · AG-13-10 · C3 `Reminder` · C7 US-3 |
| **AG13-D1** *(14 Nov)* | Task-template due dates count calendar days; a date on a closed day moves to the last open day before it, never before the anchor day; working-day rules elsewhere stay | AG-13-4 and BR-6 state the rule; AG-13-69 and AG-13-71 unchanged; §13 Q11 closed | AG-13-4 · C1 BR-6 · D3 |
| **AG13-D2** *(14 Nov)* | Subtasks never change on their own: reopen leaves them as they were; completing does not tick open optional subtasks; required subtasks still gate completion; who ticked and when is kept | AG-13-3 and AG-13-8 state it; BR-5 pointer | AG-13-3 · AG-13-8 · C1 BR-5 |
| **AG13-D3** *(14 Nov)* | A live start/stop timer and manual time entry, both in Release 1 | AG-13-51 states the timer rules; §13 Q8 closed | AG-13-51 · D3 |
| **AG02-D21** *(14 Nov; home AG-11-115)* | The unassigned badge counts each lead or prospect once, plus unassigned tasks not on a lead; a lead's "Call now" task is not counted again | AG-13-62 badge rule; AG02-P95 closed | AG-13-62 · D3 |
| **AG02-D38** *(the product owner, 30 Nov; home AG-07 / AG-02)* | A signed client with no case gets a My Tasks row "Open a case for <name>" for the file owner; it stays until a case is opened or the owner dismisses it; nothing opens a case by itself. The Clients-list filter and the notice are AG-07's and AG-02's | AG-13-5 rule 12a and its test | AG-13-5 |
| **AG02-D51** *(the product owner, 30 Nov, batch 5; homes AG-02, AG-13)* | Pinned notes strip at the top of the person screen's Overview | AG-13-23 new rule 9 and a test | AG-13-23 |
| **AG02-D57** *(the product owner, 30 Nov, batch 5; homes AG-02, AG-13)* | Overview section "Tasks & reminders" with complete, assignee and overdue, plus a "Coming up" line in the side panel | AG-13-1 new rule 19 and a test | AG-13-1 |
| **AG02-D61** *(the product owner, 30 Nov, batch 5; home AG-13)* | On lead and prospect contexts, hide the note "visible to client" toggle and the reminder recipient "client" | AG-13-21 new rule 12 and a test; AG-13-10 new rule 17 and a test | AG-13-21 · AG-13-10 |
| **AG02-D62** *(the product owner, 30 Nov, batch 5; home AG-13)* | One timeline filter set owned by AG-13: 12 types (Automation is one), the Item tag, and channel, direction, author and date under Filters | AG-13-30 new rule 14 and a test; AG-13-32 rules 1 and 2 reconciled | AG-13-30 · AG-13-32 |
| **AG02-D63** *(the product owner, 30 Nov, batch 5; home AG-13 / AG-02)* | No time entries on the lead and prospect screens; time is logged on cases and on the AG-04 consult record | AG-13-50 new rule 13 and a test; the prospect-time-entry test is marked not made from the sales screens | AG-13-50 |
| **AG02-D67** *(the product owner, 30 Nov, batch 6; home AG-13)* | The timeline Type filter has 13 types: the earlier 12 plus "Changes" (audited field edits such as owner, value and labels) | AG-13-30 rule 14 and the two "12 types" test lines (AG-13-30, AG-13-32) | AG-13-30 · AG-13-32 |
| **AG02-D68** *(the product owner, 30 Nov, batch 6; home AG-13; epics affected AG-04)* | No time entries on leads or prospects at all. Time is logged on cases. The consult's length stays in the booking; a paid consult is billed through AG-04 and AG-06 | AG-13-50: LEAD and PROSPECT tag options removed (rule 12 replaced, rule 13 and the data lines follow), the prospect time-entry test removed. Replaces AG13-D12's time-entry part | AG-13-50 |
| **AG02-D72** *(the product owner, 30 Nov, batch 6; homes AG-07, AG-13)* | "Open a case" applies only to clients who never had a case | AG-13-5 rule 12a and its test; one test added | AG-13-5 |
| **AG02-D79** *(the product owner, 30 Nov, batch 6; homes AG-02, AG-13)* | A lead's task shows its workspace label ("Individual" or "Corporate"), like any other task | AG-13-5 rule 6, the My Tasks entry, the "no type label" notes and one test. Replaces AG02-D0 (S1)'s "a lead's task shows no type label" | AG-13-5 |
| **AG07-D44** *(the product owner, 12 Dec: "A: yes, ticked"; home AG-07 AG-7-35 rule 8a; closes held item T14)* | Changing a case's officer offers to move the old officer's open tasks on that case, ticked by default | AG-13-63 rule 1a covers everyday reassignment too; AG-13-6 rule 6 and AG-13-2 rule 3 point to it (one notice per case) | AG-13-63, AG-13-6, AG-13-2 |
| **AG02-D41** *(the product owner, 30 Nov: "Same composer on both (Recommended)"; home AG-07 client screen timeline)* | The client screen uses the same contact block and the same composer as the prospect screen. AG-02 owns Log a call, AG-10 owns email and WhatsApp, AG-13 owns note, task and reminder. | Pointer only: one sentence in the Chapter 1 attach model, rule 3. Note, task and reminder behave the same before and after signing. | Chapter 1, attach model rule 3 |
| **AG02-D42** *(the product owner, 30 Nov: "Align AG-07 to the newer rules (Recommended)"; home AG-07; AG-13 listed as unchanged)* | One attach rule everywhere: notes, tasks and documents attach to the person with a context tag; a note written on the prospect still shows on the client and the case. AG-07 is rewritten to match AG-13. | Already in the text; citation added 30 Nov. Nothing in AG-13 changes. | Chapter 1, attach model rule 3 (and rule 7) |
| **AG13-D4** *(14 Nov)* | Three detail answers: nothing shows in the portal for a deleted or internal client-visible note; "Make task" assigns the email's owner by default without `agent/task:assign`; "No reply needed" clears the reminder and automatic replies do not count as a reply | AG-13-70 rule 3, AG-13-71 access, AG-13-72; §13 Q12, Q13, Q14 closed | AG-13-70 · AG-13-71 · AG-13-72 · D3 |
| **AG16-104** *(18 Oct)* | Restoring from Recently deleted uses the same key as deleting that kind of record; no new key | §13 Q10 closed; no card text changes | D3 |
| **AG07-D22** *(18 Oct; home AG-07)* | AG-07 v3.0 open questions answered; AG-13 is named only for Q84, "if it uses buckets" (In process, Review, Submitted, After decision, Closed). | Listed under Epics affected; nothing in this epic changes (checked 16 Nov): AG-13 uses no case buckets | — |
| **BUILD-27** *(28 Oct; home AG-11)* | AG-02 and AG-07 raise the events now; the notices switch on when AG-11's Notification Doer is built; AG-11 owns `Notification` and `NotificationPreference` (the product owner, 28 Oct). | AG02-D31 (30 Nov): the Doer is required before Release 1 go-live, so "once built" means before go-live. AG-13-61 now says the task-assigned notice is sent by the Doer once built and until then the task shows in My Tasks *(changed 16 Nov)* | AG-13-61 |
| **X-2** *(18 Oct; home AG-02)* | One person record per real person; items about a lead, prospect or client attach to that person; the retired Contact model is not named. | Already in the text; citation added 16 Nov | Chapter 1 (`entityType = party`, why-this-matters note) · AG-13-67 (visibility follows AG-7-90); no "Contact" record is named |
| **X-1** *(18 Oct; home Agent `00-Overview`)* | Epics are written to be understood | v2.0 is the v1.20 text in the Start here / build cards / rules and tests / appendix layout; no requirement changed | whole file |
| **D8 (E2E audit, 16 Nov)** | Audit entries are written by each service through the chain writer, in the action's own transaction, with a build check on every data-changing route; no interceptor (built stays) | AG-13-40 rules 3 and 9 and its gap line follow the code; D9.1 item 4 narrowed to the before-and-after value | AG-13-40; D9.1 |
| **AG13-D9** *(the product owner, 17 Nov: "A"; home AG-13; end-to-end audit follow-up)* | An audit entry for an edit lists each changed field once with its value before and after; each record's epic names its audited fields; long values cut; never secrets, passport, bank or card numbers, or message content; readable line in the viewer; values stay after an approved erasure for the log's 7 years | Rule 4 rewritten to the AG-07 branch pattern; gap line and field 7 updated; D9.1 item 4 closed | AG-13-40 rule 4, gap line, field 7 · Chapter 7 built note · D9.1 item 4 |
| **R9-pass ruling 3** *(12 Oct; home SA-11-14; SA11-D11; knock-on row SA11-X4; applied v2.1)* | The whole activity log is kept 7 years, one number, for firm entries and ExpatReady staff actions. The firm "keep longer" setting is dropped. Nothing deletes in Release 1. Product wording: "Your activity log is kept for 7 years for security." No code change. | AG-13-45 and BR-13 state the outcome and point to SA-11-14. The per-firm setting, the platform floor and the archive to cold storage are removed (D4.7). | AG-13-45 · C1 BR-13 · C3.8 · C3.10 · C5.2 · C5.3 · C6.4 · Chapter 7 opening · A3 audit diagram · A4 moment 10 · A5 row 7 |
| **Rulings queue of build plan v1.1, item 21** *(14 Nov; "Closed under existing decisions (no new ID)"; applied v2.1)* | "AG-13 §13 Q6: the hash chain and write-once anchor are built (SA-11); the log is kept 7 years (SA-11-14)." | §13 Q6 closed. "Not decided (Q6)" removed from AG-13-42, AG-13-45, the Chapter 7 opening and A5. | D3.7 · AG-13-42 · AG-13-45 · A5 row 7 |
| **AG01-8** *(13 Oct; home AG-01; applied v2.1 on 17 Nov)* | Work handover when someone leaves, one click: one screen at deactivation. Main choice "Hand all open work to ___". Tasks follow their case / lead; personal tasks follow the main choice. Optional, collapsed: "Choose per type" and "Skip for now". | AG-13-63 is rewritten to this rule; it no longer says one new owner for all open tasks with "Reassign now" or "Skip". The screen stays in AG-01. "Personal task" is not defined by AG01-8 (D9 row 74). | AG-13-63 · Chapter 3 opening, Client E paragraph, screens and data flow · A4 moments 11 and 12 · A5 row 3 |
| **AG01-21** *(13 Oct; home AG-01; applied v2.1)* | Handover leftovers stay visible: skipped work goes to the existing Unassigned lists, with no second list; each item is tagged "From <name>" and is filterable in one click. A dashboard card "Needs attention — from <name> (left <date>)" groups the leftovers (knock-on: AG-14). | AG-13-62 and AG-13-63 state the tag and the filter for skipped tasks. The dashboard card is not specified in AG-13. | AG-13-62 · AG-13-63 · Chapter 3 opening · A4 moment 12 |
| **SA05-Q3** *(12 Oct; knock-on row SA5-X42; home of the two templates SA-05, SA-5-103; applied v2.1)* | Client open items are AG-13 tasks on the client or lead with a category: Client request · Complaint · Regulator enquiry · Other. No new list. They show on the client screen (AG-7-84) and in My Tasks. Visibility follows the client (AG-7-90). No Owner-only rule. Copy of my file and Delete my data are the same task plus the built engine action; default due date 30 days. | AG-13-1 states the four categories, the client open item, and the task for a client data request with its 30-day default due date. The engine actions (AG-07), the erase flow (SA-11) and the templates (SA-05) are pointers only. | AG-13-1 · C3.2 · Chapter 2 opening |
| **SA11-X10** *(SA-11 v2.10 knock-on row; home SA-11; applied v2.1)* | "Delete my data" request: after approval it shows "Erasing on <date> — Cancel" for 7 days; an erasure approved after day 23 completes after the 30-day due date; the due date is a reminder. | AG-13-1 states that the due date of the request task is a reminder. The rest is a pointer to SA-11. | AG-13-1 |
| **SA5-X30** *(SA-05 v3.1 knock-on row; O11, O18; partly applied v2.1)* | "Reminder from your consultant" frame (manual sends only); a per-task default owner added to `TaskTemplate`; the Minder never messages clients, its deadline reminders go to staff as fixed-wording notifications. | The default owner is added to AG-13-4 and C3.4. The frame and the Minder line were applied on 17 Nov by AG13-D5 (next row; D9.7 row 65). | AG-13-4 · C3.4 · AG-13-10 · AG-13-11 |
| **AG13-D5** *(the product owner, 17 Nov: "A: a person only"; home AG-13; applies O11, O18, SA5-X30 and AG16-76)* | (1) Only a reminder that a person creates may have the client as a recipient. (2) A reminder created by an automation rule (the Conductor, AG-11) or for a standard deadline (the Minder) goes to staff only, as a notification; it never emails or messages the client. (3) Automatic messages to clients come only from the firm's Automatic messages rows (home AG-12; AG16-76); AG-13 adds no automatic client message. (4) The reminder a person writes for a client is sent in the "Reminder from your consultant" frame; the frame's home is SA-05 (free-text slot; manual sends only, O11). | AG-13-10 states rules 1 and 4 and points to the frame in one line (SA-05 A.10 #1, SA-5-68). AG-13-11 states rules 2 and 3; its old rule 6 and its client-email test are replaced (D4.7). BR-22 says a client reminder email is one a person created. `recipientScope` carries the limit as a note; no new field. D9 row 65 settled. Still open: whether a client reminder a person creates may repeat (D9 row 68). | AG-13-10 · AG-13-11 · AG-13-15 rule 3 · C1 BR-22 · C3.5 · Chapter 5 opening, Client E paragraph and data flow · A1 line 5 · A3 reminder paragraph · A5 row 5 and the two examples · D4.7 · D9.4 · D9.7 |
| **AG13-D6** *(the product owner, 17 Nov: "A: one-off only"; home AG-13)* | A reminder that goes to the client is sent once and does not repeat. To nudge the client again, the person sets another reminder. Repeating reminders are for staff. Repeating messages to clients stay on the Automatic messages page (AG-12). | No recurrence choice for a reminder whose recipient scope is Client or Both; `Once` is the only value | AG-13-10 rule 1 and field 10; AG-13-12 rule 7, fields 10, 11, 13; C3 `Reminder` recurrence; Chapter 5 opening |
| **AG13-D7** *(the product owner, 17 Nov: "A: copied"; home of the copy rule AG-10-89; applies CC-8; builds on AG13-D5 and AG13-D6)* | (1) A reminder that a person writes for a client is an email a person writes. On a case it is copied like any email a staff member writes on that case. (2) When the person writes the reminder on a case, the case's copy list is shown as Cc chips, pre-filled; the person may remove any chip for this reminder. (3) A reminder on a record with no case is not copied. (4) Unchanged: every staff reminder and staff notice (the assigned user's part of a reminder, `note-mention`, `reminder-fired`, the orphaned-deadline notice, "Remind me if no reply", reminders from the Conductor or the Minder) is not a client email and is never copied. | Replaces the rule that the client reminder is "a system email: it goes to the client only, with no Cc and no copy footer, whether or not it belongs to a case". AG-13 points to AG-10-89 and adds no copy rule of its own. BR-22 is reworded (heading, text, example). US-3's copy test is rewritten. AG-13-10 gains a chip-removed test, a no-case test and three edge cases. Not decided: what happens if the case's copy list changes between the writing of the reminder and its send time; AG-13 states none (D9 row 72). D9 row 69 settled. | C1 BR-22 · C3 `Reminder` recipient scope · C7 US-3 · Chapter 5 Client E paragraph, screens and data flow step 6 · AG-13-10 heading, rule 8, fields 7, 10, 11, 12, 13 · AG-13-15 rule 3 · A1 line 5 · D9.4 · D9.7 |
| **AG13-D8** *(the product owner, 17 Nov: "Approve all three"; home AG-13)* | Three detail answers on reminders. (1) A reminder a person writes now and schedules for later is a manual send (O11). (2) The client is not offered as a recipient of an automation reminder; if a call still names the client, the client part is dropped, staff get the reminder, the skip is logged, and the run continues. (3) At the send time the email uses the Cc chips the person left, minus anyone whose copy has ended; nobody is added. | Three new rules, three tests, two edge cases answered | AG-13-10 rules 8a and 8b, fields 7, 11, 12; AG-13-11 rule 6a, fields 11, 12 |
| **AG13-D10** *(the product owner, 17 Nov: "Approve both piles"; home AG-13)* | Nine rulings on tasks. (1) The assignee can always complete and reopen their own task with no extra key; any other person needs `agent/task:edit` to complete, reopen or cancel; cancel needs `agent/task:edit`; reopen stays audited; no new key. (2) `agent/task:bulk` opens the bulk bar for all five bulk actions; each action also needs its own key: reassign `agent/task:assign`; reprioritise, reschedule and complete `agent/task:edit`; delete `agent/task:delete`. (3) The My Tasks page has a reminders lane with the person's own upcoming and overdue reminders, where they snooze or cancel them; the home-screen "My Tasks" section stays as AG-11-115 defines it. (4) `relativeDueDays` is zero or more; a negative value is refused when a template is saved. (5) In a bulk complete, a task with an open required subtask is skipped, the others are completed, and the result says how many were skipped and why. (6) A template applied to a record with no officer creates unassigned tasks; when a person takes the case, its unassigned template tasks are assigned to that person. (7) Completing a case item completes its task; the subtasks stay as they are; the required-subtask gate applies only when a person completes the task itself. (8) The default owner of a template task is a role on the record, resolved to the current holder when the template is applied; an empty role gives an unassigned task; an assignee picked by the person applying the template wins. (9) The task category is one of four fixed values, optional, with no firm values; a "Copy of my file" or "Delete my data" task carries Client request. | New rules, tests and edge cases in the task cards; the reopen is no longer "permissioned" with no key named; the `agent/task:bulk` row names five actions; `TaskTemplate` gains a default-owner role (no code name decided); `Task.category` is one of four values. D9 rows 14, 15, 18, 19, 22, 24, 26, 62 and 63 settled. Still open: D9 rows 73, 75 and 76. | AG-13-1 · AG-13-3 · AG-13-4 · AG-13-5 · AG-13-6 · AG-13-8 · AG-13-62 · AG-13-65 · AG-13-70 field 8 · C1 BR-5 · C2.1 · C3.2 · C3.4 · C4.1 · C4.2 · C7.15 · Chapter 2 and Chapter 3 openings · A4 moment 2 · A5 row 2 |
| **AG13-D11** *(the product owner, 17 Nov: "A: any active staff"; home AG-13)* | At the staff-leaving handover, the people offered as the new owner of tasks are the same people who can be assigned a task on any other day: every active staff member of the firm. A deactivated or suspended person is not offered. No task permission is checked. Cases and leads keep their own permission check (AG1-D6, AG-01). | The "whose role grants the task permission" filter is removed for tasks | AG-13-63 rule 4, fields 8, 11, 13; AG-13-2 rule 9 and field 13; A4 moment 11 |
| **AG13-D12** *(the product owner, 17 Nov: "Approve both piles"; home AG-13)* | Nine rulings on notes, delete and restore, mentions and template roles. (1) Notes, reminders and time entries about a lead or prospect carry the same context tag as tasks (`contextType` LEAD / PROSPECT / CASE, `contextId`); the field names and placement are the F2 attach contract owner's. (2) After a delete, "Undo" shows for 10 seconds, fixed, with no setting; after that the item is restored from Recently deleted for 30 days. (3) A note's author edits it with `agent/note:edit` and deletes it with `agent/note:delete`; for another person's note, only the Owner and Admin may edit or delete; every edit and delete is audited. (4) Pin and unpin need `agent/note:edit`, on any note on a record the person can see, not only their own; no new key. (5) AG-13-25 is a design rule, not build work: one notes service for every host record, no per-host note controller. (6) The @mention picker offers only active staff who can see the record the note is on; deactivated and suspended people are not offered; a mention never grants access to a record. (7) The roles a template task may name as default owner are a fixed list: case officer, case reviewer, lead representative, file owner; firms cannot add roles; when an empty role on the record is filled, the unassigned template tasks that named that role go to its new holder; tasks with no named role go to the case officer (refines AG13-D10(6)). (8) In the handover rule (AG01-8), a task on a case follows the case, a task tagged to a lead or prospect follows that lead or prospect, and every other task is a personal task and follows the main choice. (9) Open → In Progress and In Progress → Open follow the rule for complete: the assignee, or a holder of `agent/task:edit`. | The context tag is on four records, not on tasks only; "a few seconds" becomes 10 seconds and "Undo applies for 30 days" becomes restore; "the author or an admin" becomes the author, or the Owner and Admin for another person's note; pin has a key; AG-13-25 becomes a Pointer card; the mention picker is limited to people who can see the record; the template roles are listed and a filled role takes its waiting tasks; "personal task" is defined; start and unstart have a rule. No new key, no new requirement ID. | (1) C3.1, C3.5, C3.6, C3.7; AG-13-20, AG-13-10, AG-13-50 · (2) AG-13-70; AG-13-24; C2.3; A2 Recently deleted; A4 · (3) AG-13-24; C2.3; C4.1; C4.2 · (4) AG-13-23; C4.1; C4.2 · (5) AG-13-25; Chapter 4 opening; C6.4 · (6) AG-13-22; AG-13-67; AG-13-61; AG-13-64; C4.2; A2 @mention · (7) AG-13-4; AG-13-62; C3.4; Chapter 2 and 3 openings; A4 moment 2; A5 · (8) AG-13-63; Chapter 3 opening; A4 moment 11 · (9) C2.1; AG-13-1; AG-13-8; C4.1; C4.2 |
| **AG13-D13** *(the product owner, 17 Nov: "Approve both piles"; home AG-13)* | Eight rulings on reminders, pinned notes, template owners and note restore. (1) A reminder becomes Failed when its email cannot be delivered after AG-10's retries; the person who set it is told and it shows as Failed in the My Tasks reminders lane; the in-app notice is still delivered; AG-13 does not re-send (applies AG10-D8(1)). (2) A reminder a person sets for a past time is refused with "Pick a future date". (3) A reminder is skipped when its record is deleted, its case is closed (except reminders on recorded dates such as a permit expiry), or its lead or prospect is closed or lost; the words "archived" and "converted" are dropped. (4) A person has one action, Cancel, which ends the whole series; the separate disabled flag on a reminder is removed; "disabling" means switching off an automation rule, which cancels its pending reminders. (5) For the once-a-day limit, the day is counted in the firm time zone, or the case's office time zone once a second office exists (BR-3, AG-11-119). (6) There is no limit on pinned notes; pinned notes show first, newest first. (7) A template task with no named role goes to the record's owner: the case officer on a case, the file owner on a client, the lead owner on a lead or prospect (as AG-10-76 rule 1 defines the record's owner). (8) A person can restore a deleted note only if they could have deleted it: the author, the Owner or an Admin (narrows AG16-104 and AG16-105(1) for notes only, after AG13-D12(3)). Applied in the same pass as already decided, no new ruling: the manual clear of "Remind me if no reply" gets a cleared-by value and an audit entry (AG13-D4); no "business-hours only" reminder exists (AG16-14; AG-10-8); cancel and skip are audited (AG-13-40; SA-11); the "demo environment" transport question is closed (BR-22, SA-08, AG17-D60); BR-15 gains the mention rule of AG13-D12(6). | `Failed` has a move into it; "either rejected or fired immediately, per policy" becomes a refusal; the skip causes are listed and "archived" and "converted" are gone; "cancel or disable" becomes Cancel on the whole series and `Reminder.isDisabled` is withdrawn; the dedup day has a clock; pinned notes have no limit and an order; "the record's officer" becomes the record's owner; a note is restored only by its author, the Owner or an Admin. No new key, no new requirement ID. D9 rows 41 to 49 and 77 to 80 settled. New open rows: 81 to 84. | (1) AG-13-10; AG-13-5; AG-13-11 field 6; C2.2; C3.5; A3; Chapter 5 opening · (2) AG-13-10 · (3) AG-13-14; AG-13-10 field 12; C1 BR-8; C2.2; A2 Skip-if-stale · (4) AG-13-16; AG-13-10 field 6; C2.2; C3.5; A3; Chapter 5 opening; D4.7 · (5) AG-13-15; C1 BR-8 · (6) AG-13-23 · (7) AG-13-4; AG-13-62; C3.4; Chapter 2 opening · (8) AG-13-70; AG-13-24; C4.1; C4.2; A2 Recently deleted · already decided: AG-13-72, C3.5 (manual clear); AG-13-10 rule 10 and field 13, C1 BR-3 (business hours); AG-13-16 and AG-13-14 field 9 (audit); D3.2 (transport); C1 BR-15 |
| **AG13-D14** *(applied on the product owner's standing instruction, 17 Nov night; approved by the product owner on review, 17 Nov; home AG-13)* | Twenty-four rulings that close the last AG-13 gaps. **Audit log:** (1) the platform audit read key and the IP address rules are SA-11's (SA11-D16); AG-13 names no key and decides no IP reveal or masking. (2) The fields of an entry follow SA-11-2; "method and path" are dropped. (3) The firm audit view keeps its filters and the readable change line; the code gap is build work. (4) A broken chain raises the platform alarm and the Super Admin console banner (SA-11-6); the firm Owner is not alerted; no firm badge. (5) The firm audit list is exportable as CSV; the export is logged (`export.egress`); the key is open. (6) An entry is never edited; a correction to a record is a new action that writes its own entry; no annotate feature. (7) "Never deletable" means the audit log. (8) Views are logged only for document access and download and for exports; no general view logging. (9) Built names: `entryHash` / `prevHash`, `export.egress`, `FirmAuditEvent`. (10) The write-once anchor is built (SA-11); only an external timestamp authority is not. (11) AG-13-45 keeps its pointer to SA-11-14. **Timeline and time entries:** (12) presenters are built translation-ready; Release 1 shows English (AG16-88). (13) The portal timeline needs no staff key; the client's access follows CP-01 and AG-15. (14) Amount = minutes ÷ 60 × rate, rounded to the nearest cent; no duration rounding. (15) Hosts are a case, a client or a person; billing states follow AG-6-67; no write-off in AG-13. (16) Until the Notification Doer is built, no notice is sent for the four AG-13 notices (BUILD-27). (17) The timer uses `agent/time-entry:create`; the Conductor's calls and tasks from case items are system actions. **Decisions table and wording:** (18) locked items 1, 2, 3 and 5 are the backend lead's choices under BUILD-38. (19) Jobs table role names. (20) "Client C 5 · Client AY 3". (21) The portal timeline shows the firm's renamed client name (SA1-X8). **Reminders:** (22) AG-13-72 is the home of "Remind me if no reply". (23) "closed or inactive" and "the rule no longer matches" stay for Conductor reminders. (24) A later-set owner gets the unassigned template tasks with no named role. Left open: a failed staff email from a reminder no person set (row 82); the key for the firm-side audit export (row 85). Flag, not changed: AG16-88 and Quebec's Charter of the French Language s.52.1 (a legal check before selling in Quebec). | The audit-log cards, the timeline, time-entry and notification cards, the jobs table and the reminder cards change as listed. No new requirement ID. D9 rows 3 to 12, 50 to 56, 58 to 61, 66, 81, 83 and 84 settled. New open row: 85. | (1) AG-13-40; AG-13-43; AG-13-44; C3.8; C4.1; BR-12 · (2) AG-13-40 · (3) AG-13-44 · (4) AG-13-42; BR-11; C2.4; C7.9; A2 `hash-chain` · (5) AG-13-43 · (6) AG-13-41; BR-10; C2.4; C7.9; A2 `audit-entry` · (7) AG-13-41; AG-13-70; BR-10 · (8) AG-13-40; C3.8; A1 · (9) AG-13-40 to AG-13-43; C3.8; A3 · (10) AG-13-42; D7.3 · (11) AG-13-45 · (12) AG-13-32; C5 · (13) AG-13-33 · (14) AG-13-50; AG-13-52; C3.7 · (15) AG-13-50 to AG-13-52; C2.5; C3.7 · (16) AG-13-61; AG-13-66; AG-13-10 rule 16; C2.2 · (17) AG-13-51; AG-13-60; AG-13-65 · (18) D7.2 · (19) A1 · (20) AG-13-62 · (21) AG-13-33 · (22) AG-13-72 · (23) AG-13-14 · (24) AG-13-4; AG-13-62 |
| **AG13-D15** *(the product owner, 17 Nov: "Approve both"; home AG-13)* | (1) When the email of a reminder that the Conductor or the Minder created cannot be delivered, the staff member it was for is told: it shows as `Failed` in their own reminders lane, and the in-app copy is still delivered; nobody else is told (applies AG10-D8(1): nothing is missed, because the same person got the in-app copy). (2) Holders of `agent/audit:read` (Owner and Admin by default) can export the firm audit list as CSV; there is no separate audit export key; the export is logged (`export.egress`). | Who is told about a Failed automatic reminder; the key for the audit export. No new key, no new requirement ID. D9 rows 82 and 85 settled; no D9 row is open. | AG-13-11 fields 6, 11, 12; AG-13-43 rule 1a, field 8; C4.1; D9 rows 82 and 85 |
| **AG10-D1** *(the product owner, 17 Nov: "c: show on each case"; home AG-10; applied v2.2)* | An email from a known client with no single open case is stored once as General and shown on each of the client's own open cases, marked "General – not filed to a case", with "File to this case"; never on a case where the person is a family member, a worker or a related contact. | The case timeline also reads the client's General messages. | AG-13-30 rule 12 |
| **AG10-D5(3)(4)** *(the product owner, 17 Nov: "a: accept all"; home AG-10; applied v2.2)* | Portal chat follows WhatsApp for "Waiting on us". An automatic reply from the client does not start it; an automatic message from the firm does not clear it; only a person's reply or "No reply needed" clears it. | "Overdue by person" also lists portal-chat conversations. "Remind me if no reply" does not count an automatic reply. | AG-13-68 rules 2 and 4 · AG-13-72 rule 3 |
| **AG10-D18(2)(7)** *(the product owner, 17 Nov: "a: accept all, 20c"; home AG-10; applied v2.2)* | (2) A conversation's owner is the officer of the case the client's last message is tagged to; a General message goes to the file owner; a manual assignment sticks; a waiting client with no owner follows AG-13-68 rule 7. (7) "Remind me if no reply" clears on a reply in the conversation the message went into, on any channel, except an automatic reply. | AG-13-68 rule 3 names the owner of a WhatsApp or portal-chat conversation. AG-13-72 rule 3 counts a reply on any channel; `clearedBy` gains `NO_REPLY_NEEDED` beside `REPLY`. | AG-13-68 rule 3 · AG-13-72 rule 3, field 7 · C3.5 |
| **AG10-D8(1)** *(the product owner, 17 Nov: "a: accept all"; home AG-10; applied v2.1 through AG13-D13(1))* | A bounced or failed email tells one person. The person who sent it is notified and the message shows Bounced or Failed; for an automatic message the record's owner is notified; nobody else. | A reminder whose email cannot be delivered becomes `Failed`, and the person who set it is told. The retries are AG-10's; AG-13 adds none. | AG-13-10 rule 16, fields 6, 9, 11, 12 · C2.2 |
| **AG18-D3, AG18-D6, AG18-D10(d), AG18-D10(j)** *(4 Oct; home AG-18; applied v2.1)* | Imported notes and history appear on the timeline marked "imported" and historical. Tasks the Minder creates for imported dates follow AG-13's normal rules, except that past dates create no reminder by default. | AG-13-30 states the mark on the timeline. AG-13-11 states the past-date exception. Both point to AG-18. | AG-13-30 · AG-13-11 · Chapter 5 and Chapter 6 openings |
| **AG18-D14** *(the product owner, 17 Nov; home AG-18)* | An imported key date already past is saved marked "expired before import" and creates no reminder. A date still ahead follows the normal rules. Replaces "no reminder by default" of AG18-D10(d). | AG-13-11 rule 9 states the exception and points to AG-18. | AG-13-11 |
| **Plan D-24** *(14 Nov; "Applied as already decided, not new decisions"; applied v2.1)* | A bulk delete of tasks goes to Recently deleted like any other delete (BR-14, AG16-21); "soft-archive" in AG-13-6 is a wording fix only. | Wording only: "soft-archive" becomes "delete (to Recently deleted)". No behaviour changes. The field name `archivedAt` is kept. | AG-13-6 · AG-13-70 · C1 BR-14 · C4.1 `agent/task:bulk` · Chapter 2 opening |
| **AG16-105(1)** *(18 Oct; home AG-16; applied v2.1)* | Recently deleted shows each person what they could restore: items whose delete key they hold (AG16-104) from records they are allowed to see (SA6-D1 visibility); Owner and Admin see everything. No new key or setting. | AG-13-70 states it as rule 13, beside AG16-104. | AG-13-70 · Chapter 1 screens |
| **BUILD-30** *(14 Nov; home build plan §3.1)* | Foundation block F3 splits into F3-core and F3-tasks; Tasks starts early behind three gates. Build order only; no requirement changes. | None in the rules. The packages are named in each chapter opening and in A5. | A5 · chapter openings |
| **BUILD-39** *(10–13 Nov; home AG-13)* | Ruling 4: one timeline per record, home AG-13; AG-10's message history is a filtered view of it. No epic keeps its own copy of the timeline. | Already in the text: AG-13-30 rule 7 and the Chapter 6 opening. Citation added in v2.1. | AG-13-30 · AG-13-31 · Chapter 6 opening |
| **BUILD-41** *(10–13 Nov; home AG-13)* | New notes are staff-only by default. Making a note client-visible is a deliberate, audited action. Portal reads return only client-visible notes and timeline items, filtered on the server. Confirms BR-4 as written. | None; BR-4 already says it. §13 locked item 4 is locked (D3.5). | C1 BR-4 · D3.5 |
| **AG09-D2(9), BUILD-39, lead's ruling L6** *(the product owner, 17–18 Nov; home AG-9-75 rule 13; applied v2.3)* | AG-13 reads the document records at read time; AG-09 sends it no event. A moved document shows "A document was moved to another record by Client C" on the source record, without the target name. | AG-13-34 rule 8 lists the `document` source entries and says no event is consumed. | AG-13-34 |
| **AG09-D9(4)** *(the product owner, 17 Nov; home AG-9-25; applied v2.3)* | A note on a document is an AG-13 Note on the `document` host; it is internal unless a person marks it client-visible. | The document is a host with a Notes tab: AG-13-20 rule 12 and a sentence on AG-13-25. | AG-13-20 · AG-13-25 |
| **AG13-D14(8)(9)** *(17 Nov; home AG-9-32; applied v2.3)* | Opening and downloading a document are logged as `document.accessed` and `document.downloaded`; "Access history" on the document reads them. | AG-13-44 rule 10 names the Access history view as the entity audit panel filtered to those two actions. | AG-13-44 |
| **AG12 round 4 (2)** *(the product owner, 17 Nov; home AG-12)* | The Templates screen has no Fee or Expense tab and no task-template tab; a link "To-do list templates are in Tasks" opens the task templates here. AG-12 states no copy rule; "Remind me…" copying stays AG-10-89 rule 4. | AG-13-4 is the target of that link. AG-13-10 keeps the "Remind me…" path unchanged. | AG-13-4 rule 3 · AG-13-10 (no change) |
| **AG18-D20(4)** *(the product owner, 17 Nov; home AG-18 and AG-10-53; citation added 19 Nov)* | An imported email links to one person; From, To and Cc are kept as plain text; it keeps its original date. | Already in the text: AG-13-30 rule 13 shows an imported message at its original date and points to AG-10-53 for its fields; it now cites the decision. | AG-13-30 rule 13 |

### D1.2 Earlier "Applied from" tables — v1.20 lines 94–157

These six tables sat under the module title in v1.20. The first two columns are word for word, struck text kept. The last column is mapped to v2.0 places in the same way as D1.1.

**Applied from SA-06 v3.0 (record visibility, naming and audit, 2026-10-07)** (decisions owned by `SA-06` v3.0):

| ID | Decision | Applied here (v2.0 place) |
|---|---|---|
| **SA6-D1** | Visibility is open by default; a firm makes a role own-only by removing the "see all" keys, which are seeded on all six firm starter roles (Owner, Admin, Case Manager, Case Officer, Billing / Finance, Read-only) | AG-13-67 · C4 |
| **SA6-D6(a)** | Notes, tasks, reminders and time entries attached to a client or case are visible exactly to those who can see that client or case (AG-07 shared-core visibility check, AG-7-88; AG-07 adds `agent/case:view.all` in v2.4) | AG-13-67 · C1 BR-21 · AG-13-30 · AG-13-62 · C4 |
| **SA6-D6(b)** | Notes and tasks on a prospect follow the prospect's visibility (`agent/prospect:view.all` / `agent/prospect:view.own`, AG-2-64) *(replaced 21 Oct — AG02-D14(5): items on a person follow AG-7-90)* | AG-13-67 · C1 BR-21 |
| **SA6-D6(c)** | Tasks not attached to a client or case: `agent/task:view.own` (own; was `agent/task:list`) and `agent/task:view.all` (all firm tasks; was `agent/task-all:list`, seeded on all six starter roles). **Unassigned tasks are visible to holders of `agent/task:view.all` and of `agent/task:assign`** *(closed v1.10)* | AG-13-5 · AG-13-62 · AG-13-67 · C1 BR-21 · C4 |
| **SA6-D10** *(v1.10)* | Naming rule: one kebab-case resource, one action, `view.own` / `view.all` qualifiers; old-to-new map in SA-06 Appendix B. Applied: `agent/task:list` to `agent/task:view.own`; `agent/task-all:list` to `agent/task:view.all`; `agent/audit-log:list` to `agent/audit:read`; code key `agent/note:write` to `agent/note:create` + `agent/note:edit` + `agent/note:delete` | C4 · AG-13-5 · AG-13-44 · AG-13-67 · C1 BR-21 |
| **SA6-D11** *(v1.10)* | The audit log is firm-wide for holders of `agent/audit:read`, seeded on Owner and Admin | Chapter 7 · AG-13-44 · C4 · C7 (audit user stories) |
| **SA6-D10** *(v1.12)* | Closing decisions: `agent/time-and-activity:*` becomes `agent/time-entry:view.own`, `:view.all`, `:create`, `:edit`, `:delete`; `agent/time-and-activity/type:*` becomes `agent/activity-type:manage`; `agent/note:reveal-client` becomes `agent/note:share-with-client`; `agent/note:view.all` is retired (notes follow parent visibility). Time-entry defaults are in §10 | C4 |
| **SA6-D5** *(v1.10)* | Six starter roles: Owner, Admin, Case Manager, Case Officer, Billing / Finance, Read-only; "Manager" (role) is "Case Manager"; "Firm Admin" is "Admin" | Part A (users) · Chapter 7 · C7 US-7 |
| **SA6-D6 (assignee)** *(v1.11)* | A user assigned a task attached to a client or case they cannot open sees the task and its title; the parent shows "restricted"; they can complete it; nothing else of the parent shows | AG-13-67 · AG-13-5 · C1 BR-21 · C4 · field 12 Edge cases (D5.5) |

**Applied from AG-16 review (the product owner, 14 Oct 2026)** (decisions recorded in the Super Admin template map, section "AG-16 review — decisions"):

| ID | Decision | Applied here (v2.0 place) |
|---|---|---|
| **AG16-22** | One escalation rule, owned by AG-16 / AG-11. Overdue tasks are not pushed to others: the assignee is reminded and an "Overdue by person" list on the team view shows the rest. A task linked to a government deadline is covered by the deadline alert. AG-13-7 (opt-in task escalation to the manager) is withdrawn; AG17-D57 is superseded. | AG-13-7 (withdrawn; D4.1) · AG-13-68 · BR-20 (withdrawn; D4.2) · Part A (users) · Chapter 2 · field 12 Edge cases (D5 rows E-769, E-770) · D3 Q9 |
| **AG16-14** | Staff notifications follow personal settings only; no firm matrix. | AG-13-61 · C3 |
| **AG16-21** | Undo + 30-day Recently deleted for notes and tasks; the deleter, Owner and Admin restore; the activity log is never deletable. | AG-13-24 · AG-13-70 · C1 BR-10 · C1 BR-14 · C2 |
| **AG16-7** | A due date counted in working days back from a government date lands on the last open day on or before the computed day; the government date never moves. | AG-13-69 · C1 BR-3 |

**Applied from the AG-16 review, round 2 (the product owner, 15–17 Oct 2026)** (decisions in the Super Admin template map, section "AG-16 review — decisions"):

| ID | Decision | Applied here (v2.0 place) |
|---|---|---|
| **AG16-29** | Waiting on us: threads waiting more than 2 working days show on the owner's home screen and on the Owner's "Overdue by person" view; no extra alerts | AG-13-68 |
| **AG16-36** | "Make task" and "Remind me if no reply" | AG-13-71 · AG-13-72 |
| **AG16-40** | My Tasks is a section of the home screen (specified in AG-11) | AG-13-5 |
| **AG16-45, AG16-51** | Case's office time zone and closed days drive the clocks; no escalation by office | AG-13-69 · C1 BR-3 |

**Applied from the AG-16 review, second pass (the product owner, 17 Oct 2026)** — decisions AG16-54 to AG16-82; AG-13 applies the parts that touch tasks and the team view:

| ID | Decision | Applied here (v2.0 place) |
|---|---|---|
| **AG16-55** | Writers' defaults close detail questions | D3 Q15, Q16 |
| **AG16-61** | Letter task and "Make task" due in 2 working days; letter task visible at once | AG-13-5 · AG-13-71 |
| **AG16-67** | "Waiting on us" covers firm mailbox, personal mailbox and WhatsApp | AG-13-68 |
| **AG16-54 #14, AG16-75, AG16-76** | "Remind me if no reply" is home-screen only; help people, don't replace them | AG-13-72 |

**Applied from AG-17 (Corporate Cases & LMIA, 2026-10-02; table added 2026-10-03)** — decisions owned by AG-17 / the Corporate LMIA decision log:

| ID | Decision | Applied here (v2.0 place) |
|---|---|---|
| **AG17-D6** | "My Tasks" is never filtered by the Individual / Corporate view; each task shows a type label | AG-13-5 |
| **AG17-D10** | Tasks are created from dated case items that have an owner and a due date; completing either completes both | AG-13-65 |
| **AG17-D55 / D70** | Standard deadlines are registered directly with the Minder by any module, always on; the Conductor drives only firm-designed reminders; ~~escalation is opt-in~~ *(escalation part superseded v1.13 — AG16-22)* | Chapter 5 · AG-13-7 (withdrawn; D4.1) · AG-13-65 · BR-20 (withdrawn; D4.2) |
| **AG17-D56** | A standard deadline on a file whose owner is deactivated: unassigned task, plus the firm's users who can reassign cases are notified | Chapter 3 (Unassigned tasks) · AG-13-66 |
| **AG17-D57** | ~~Overdue-task escalation to managers is opt-in per firm, off by default~~ *(superseded v1.13 — AG16-22)* | AG-13-7 (withdrawn; D4.1) · BR-20 (withdrawn; D4.2) |
| **AG17-D61** | The personal work list is named "My Tasks" everywhere | whole file |
| **AG17-D63** | Reminders on recorded dates (e.g. permit expiry) keep working after the case closes | Chapter 5 (skip rule, AG-13-14) |
| **AG17-D81** | When escalation is on there are no further settings: users who can reassign cases are alerted 2 days before a standard deadline and on the day *(the escalation rule now lives in AG-16 / AG-11 — AG16-22)* | D3 Q9 |

**Applied from AG-01 v1.3 (staff leaving, 2026-10-01)** — decisions owned by AG-01 (Firm Setup & Onboarding) v1.3 §0:

| ID | Decision | Applied here (v2.0 place) |
|---|---|---|
| **AG1-D1** | A firm may delete a staff member only once deactivated; history stays, shown "(Inactive) Name", or "(Deleted) Name" once the firm deletes the deactivated user | AG-13-64 · C1 BR-19 |
| **AG1-D4** | No new work to a deactivated person; automation tasks for them are created unassigned | Chapter 3 (Unassigned tasks) · AG-13-1, AG-13-2 changed · AG-13-64 · C1 BR-15 changed · C1 BR-19 · field 12 Edge cases (D5.5) |
| **AG1-D5** | Handover lists open tasks (incl. LMIA checklist work), one new owner | AG-13-63 |
| **AG1-D6** | Handover offers only eligible staff by permission; everyday assignment (AG-13-2) unchanged | AG-13-63 |
| **AG1-D7** | Skipped work goes to the Unassigned list and home-screen badge | Chapter 3 (Unassigned tasks) · AG-13-62 |
| **AG1-D13** | Nothing is deferred: the handover prompt, eligible-owner filter, Unassigned list and badge all ship in the MVP; bulk reassign (AG-13-6, US-7) stays for other cases | AG-13-62, AG-13-63 |

## D2 History

### D2.1 Document control of v1.20 — v1.20 lines 1–2, word for word

**Document control** · Version **1.20** · **2026-11-16** · Status: **Pending rulings applied (the product owner, 14 Nov): AG13-D1 calendar-day template due dates, AG13-D2 subtasks never change on their own, AG13-D3 live timer in Release 1, AG02-D21 badge counts each lead once, AG13-D4 three detail answers; §13 Q8, Q10, Q11, Q12, Q13, Q14 and AG02-P95 closed**; earlier: **CC-8 applied: only emails a person writes are copied; system emails go to their usual recipient with no Cc (the product owner, 26 Oct); a client reminder email is never copied (BR-22)**; earlier: **Knock-ons from the duplicates / copy-on-emails work closed (the product owner, 25 Oct): a reminder emailed to the client goes through AG-10's single send path and, on a case, is copied to the case's copy list; staff reminders and notifications are not client emails (new BR-22)**; earlier: **AG-02 review decisions applied (the product owner, 20 Oct): notes, tasks and reminders about a lead or prospect sit on the person with a context tag and are never re-pointed; Unassigned leads is AG-02's list; Nurture prospects return to My Tasks; a lead's task has no type label; previously: AG-07 review applied (the product owner, 18 Oct: AG07-D6 staff are notified only when handed work — pointer, with the task-assigned wiring named as "assigned to me"; AG07-D12 no Watcher role, Paralegal folded into Case Officer); previously: AG-16 review second pass applied (AG16-55, AG16-61, AG16-67, AG16-76; the product owner, 17 Oct) — Make task due in 2 working days, "Overdue by person" covers personal-mailbox and WhatsApp threads, with build cards; previously: AG-16 review round 2 applied (AG16-29, AG16-36, AG16-40, AG16-45, AG16-51; the product owner, 15–17 Oct) — task from an email, "Remind me if no reply", "Overdue by person" also lists Waiting-on-us threads, with build cards — for the product owner's review; previously: AG-16 review decisions applied (the product owner, 14 Oct: AG16-7, AG16-14, AG16-21, AG16-22); previously: SA-06 v3.0 closing decisions applied (time-entry, activity-type and note-sharing keys; `agent/note:view.all` retired); SA-06 v3.0 review decision applied (SA6-D6): assignee of a task on a restricted client or case sees the task, parent shows "restricted"; Permission keys renamed and visibility decisions closed (SA-06 v3.0: SA6-D6, SA6-D10, SA6-D11): task visibility keys are `agent/task:view.own` and `agent/task:view.all`; the audit log is read with `agent/audit:read` (firm-wide for its holders, Owner and Admin by default); unassigned tasks are visible to holders of `agent/task:view.all` and `agent/task:assign`; previously (v1.9): Visibility applied (SA6-D6(a), (c): notes, tasks, reminders and time entries on a client or case follow that parent's visibility); before that: Updated — masking and reveal removed (AG7-D10, replaces AG7-D7): personal data is never masked; no reveal or unmask permissions; exports audited as ordinary export events; §13 Q7 closed**

Part of: *Agent (RCIC/Lawyer) Console — Functional Requirements* · Split from `FINAL-Agent-FR.md` lines 8421–9051 on 2026-09-16 · Previous version: `_archive/AG-13-tasks-reminders-notes-and-activity-audit_v1.19_2026-10-27.md`

### D2.2 Change log — v1.20 lines 4–27

Rows 1.20 to 1.1 are word for word, newest first. Section numbers (§n), line numbers and names in these rows refer to v1.20 and earlier files. Rows 2.1 and 2.0 are new.

| Version | Date | Change | Decisions |
|---|---|---|---|
| 2.6 | 2026-12-12 | **AG07-D44 applied (the product owner, 12 Dec; held item T14); v2.5 moved to `_archive/`.** AG-13-63 rule 1a: on an everyday change of a case's officer the old officer's open tasks on it move too (AG-7-35 rule 8a); AG-13-6 rule 6 and AG-13-2 rule 3 point to it. | AG07-D44 |
| 2.5 | 2026-11-30 | **Knock-on of AG02-D31 (the product owner, 30 Nov); targeted edit; v2.4 moved to `_archive/`.** AG-13-61 rule 5 (and its Example, Test and the BUILD-27 row): AG-11's Notification Doer is required before Release 1 go-live and lands before or with AG02-ME2; "until it is built" is a build-order state only. **Added / changed / withdrawn requirement IDs:** changed AG-13-61 (wording). Later 30 Nov, in place: AG02-D38 (the product owner, 30 Nov) added AG-13-5 rule 12a and one test: a My Tasks row "Open a case for <name>" for the client's file owner; it stays until a case is opened or the owner dismisses it; nothing is automatic. Changed AG-13-5 (wording). Later 30 Nov, batch 5, in place: AG02-D51 (AG-13-23 rule 9), AG02-D57 (AG-13-1 rule 19), AG02-D61 (AG-13-21 rule 12, AG-13-10 rule 17), AG02-D62 (AG-13-30 rule 14; AG-13-32 rules 1 and 2) and AG02-D63 (AG-13-50 rule 13), each with a test. Changed AG-13-1, AG-13-10, AG-13-21, AG-13-23, AG-13-30, AG-13-32, AG-13-50. Later 30 Nov, batch 6 (the product owner), in place: AG02-D67 (AG-13-30 rule 14 now has 13 timeline types: "Changes", the audited field edits, is added; the "12 types" wording in the AG-13-30 and AG-13-32 tests follows); AG02-D68 (AG-13-50: no LEAD or PROSPECT tag on a time entry; rule 12 replaced and its prospect time-entry test removed; rule 13 follows); AG02-D72 (AG-13-5 rule 12a and its test: the "Open a case" row is only for a client who has never had a case); AG02-D79 (AG-13-5 rule 6, the My Tasks entry and the type-label notes: a lead's task shows its workspace label); AG02-D68 batch 6 knock-on (a time entry and the timer attach to a case only, not to a client or a person with no case: AG-13-50 outcome and rule 3, AG-13-51 where and rules 1 and 2, the time-entry data line, the Timer glossary entry, the Chapter 8 intro and summary, C3.7, D9 row 53, and one new test). **Drift fixes (30 Nov):** pointers and two table rows for AG02-D41 and AG02-D42 (Chapter 1, attach model rule 3); wording only, no requirement ID added or withdrawn. | AG02-D31 · BUILD-27 · AG02-D38 · AG02-D51 · AG02-D57 · AG02-D61 · AG02-D62 · AG02-D63 · AG02-D67 · AG02-D68 · AG02-D72 · AG02-D79 · AG02-D41 · AG02-D42 |
| 2.4 | 2026-11-22 | **Knock-on of AG07-D35 (the product owner, 22 Nov); targeted edit; v2.3 moved to `_archive/`.** AG-13-61 rule 3 and A2 "Notification": three case notifications; "approval waiting" removed. The AG07-D6 row is annotated. **Added / changed / withdrawn requirement IDs:** changed AG-13-61 (wording). | AG07-D35 |
| 2.3 (third pass) | 2026-11-19 | **Decision citation added (AG18-D20(4); the product owner, 17 Nov).** AG-13-30 rule 13 cites it; one row added to D1.1. No rule changed; no requirement ID added or withdrawn. | AG18-D20 |
| 2.3 (second pass) | 2026-11-18 | **AG-12 knock-ons applied (AG12-D31 – AG12-D42; the product owner, 17–18 Nov).** AG-13-4 names itself as the target of the link "To-do list templates are in Tasks" from the Templates area (AG-12 round 4 (2)); AG-13-10 is unchanged (the "Remind me…" path and the copy rule AG-10-89 rule 4). | AG-12 round 4 (2) |
| 2.3 | 2026-11-18 | **AG-09 knock-ons applied (the product owner, 17–18 Nov); targeted edits only.** (1) **AG-13-34 (BUILD-39, lead's ruling L6, AG09-D2(9)):** new rule 8 lists the `document` timeline source entries from AG-9-75 rule 13 and says AG-13 reads document records at read time and consumes no document event. The Decision line, which said None, now names BUILD-39, AG09-D2(9) and AG09-D18(5). (2) **AG-13-20, AG-13-25 (AG09-D9(4)):** the document host has a Notes tab; new AG-13-20 rule 12 and one sentence on AG-13-25 point to AG-9-25. (3) **AG-13-44 (AG13-D14(8)(9)):** new rule 10: the Access history view lists `document.accessed` and `document.downloaded`; AG-9-32 holds the rule. Three rows added to D1.1. No requirement ID, key or field name changed. | AG09-D2(9), AG09-D9(4), AG13-D14(8)(9), BUILD-39 |
| 2.2 | 2026-11-17 | **AG-10 v2.1 knock-ons applied (the product owner, 17 Nov).** (1) **AG-13-72:** a reply clears "Remind me if no reply" on any channel in the conversation the message went into, except an automatic reply; `clearedBy` gains the value `NO_REPLY_NEEDED` beside `REPLY` (rule 3, rule 5, field 7, C3.5, tests). (2) **AG-13-68:** portal chat added; the owner of a WhatsApp or portal-chat conversation; a pointer to the start and clear rule in AG-10-76 (rules 2, 3, 4; one test). (3) **AG-13-30:** the case timeline also shows the client's General messages, marked (new rule 12; new rule 13 points to the open imported-date question, AG-10 Part D7 item 8; two tests). Three rows added to D1.1. No requirement ID, key or field name changed. In place, later 17 Nov (Product Guide session, product owner's instruction to reconcile the AG-10 work): "thread owner" now reads "conversation owner", AG-10-76's term (AG10-D18), in A5 row 9 and AG-13-68 rule 3; no rule changed. | AG10-D1, AG10-D5(3)(4), AG10-D18(2)(7) |
| 2.1 (in place, 17 Nov, thirteenth) | 2026-11-17 | **Wording only (the product owner, 17 Nov: "Yes, remove them").** Four inline change markers removed from AG-13-40 (rules 3, 4 and 9, and the gap line). Their history stays in D1 (D8, AG13-D9) and in this log. No rule changed. | None |
| 2.1 (in place, 17 Nov, twelfth) | 2026-11-17 | **AG13-D15 applied (the product owner, 17 Nov: "Approve both").** (1) A Failed reminder that the Conductor or the Minder created: the staff member it was for is told; nobody else (AG-13-11 fields 6, 11, 12). (2) The firm audit export uses `agent/audit:read`; no separate key (AG-13-43 rule 1a, field 8; C4.1). D9 rows 82 and 85 settled; no D9 row is open. | AG13-D15 |
| 2.1 (in place, 17 Nov, eleventh) | 2026-11-17 | **AG13-D14 reviewed and approved by the product owner.** The 19 rulings that follow another document approved as a group; the five choices approved as recommended: (4) a broken chain alerts the platform only, (6) no annotate, (8) views logged only for document access and exports, (14) exact minutes with the amount rounded to the cent, (22) AG-13-72 is the home of "Remind me if no reply" (AG-10 v2.0 AG-10-79 already agrees). No rule changed. | AG13-D14 |
| 2.1 (in place, 17 Nov, tenth) | 2026-11-17 | **Twenty-four rulings applied (AG13-D14; applied on the product owner's standing instruction; approved by the product owner on review, 17 Nov).** **Cards changed:** AG-13-4, AG-13-10, AG-13-14, AG-13-32, AG-13-33, AG-13-40, AG-13-41, AG-13-42, AG-13-43, AG-13-44, AG-13-45, AG-13-50, AG-13-51, AG-13-52, AG-13-60, AG-13-61, AG-13-62, AG-13-65, AG-13-66, AG-13-70, AG-13-72. **Also changed:** Part A (jobs table, Chapter 7 map and diagram, A2 `audit-entry` and `hash-chain`, the time-entry and audit sentences); C1 BR-10, BR-11, BR-12; C2.2, C2.4, C2.5; C3.7, C3.8; C4.1; C5 point 5; C7.9 (US-9), C7.11 (US-11), C7.15 (US-15); the openings and screens of Chapters 7 and 8; D1.1, D4.7, D7.2, D7.3, D9. **Replaced sentences.** (1) AG-13-44 rule 1: "The cross-tenant plane is for the Super Admin, with `system/audit-log:list`, on the control plane."; C4.1 row `system/audit-log:list`; AG-13-44 gap line: "the catalogue also holds `agent/audit-ip:reveal` (…), while AG-13 names no reveal step". (2) AG-13-40 rule 2: "Each entry holds the actor, the target entity, the timestamp, the IP, the user agent and the HTTP context (method and path)."; field 7: "method (`method?`: text) and path (`path?`: text)". (4) AG-13-42 rule 3: "A broken link is surfaced to the Owner and the Super Admin, with the affected row."; rule 4: "The integrity status is shown as a chain-verified badge with the last-verified timestamp."; test: "it is flagged to the Owner and the Super Admin with the affected row" (US-9). (5) AG-13-43 field 3: "NEW: the same entry for every list export and for the export of the audit log."; field 8: "An export of the audit log also needs `agent/audit:read`." (6) AG-13-41 rule 3: "A correction is a new row: a reversing or annotating entry. It is never an edit."; test (US-9): "Corrections are new rows only."; BR-10: "A correction is a new reversing row." (7) AG-13-41 rule 5, BR-10, AG-13-70 rule 7 and fields 7 and 10: "The activity log is never deletable." (8) AG-13-40 field 2: "including who viewed sensitive data"; field 7: "action (`action`: CREATE / UPDATE / DELETE / VIEW / EXPORT / …)"; Part A jobs table: "including who viewed sensitive data". (9) `rowHash` and "row hash" (AG-13-40, AG-13-42, C3.8, US-9, A2); category `EXPORT` and action `EXPORT` (AG-13-40, AG-13-43, C3.8); `audit_log` (AG-13-41, BR-10, US-9, A3). (10) AG-13-42 rule 6: "The in-database hash chain ships now. An external signed audit store or WORM storage is deferred to Release 2 or later."; field 13: "No external signed audit store and no WORM storage in Release 1 (Release 2 or later)." (12) AG-13-32 rule 6: "The verbs and labels are bilingual." (13) AG-13-33 field 8: "AG-13 states no permission key for the portal read." (14) AG-13-50 field 7: "billing amount (`billingAmount?`: money; derived)". (15) AG-13-50 rule 3: "A time entry attaches to any record through `(entityType, entityId)`."; C2.5: "To Invoiced. To Written-off"; AG-13-52 rule 2: "Deeper billing stays in AG-06: rate cards, invoice roll-up and write-offs."; AG-13-52 rule 5: "mark each entry Invoiced". (16) AG-13-61 rule 5: "The task-assigned event is raised now. The notice is sent by AG-11's Notification Doer once it is built. Until then the task shows in My Tasks (BUILD-27)."; AG-13-10 rule 16 and C2.2: "The in-app notice is still delivered." (17) AG-13-51 field 8: "AG-13 states no separate key for starting or stopping the timer."; AG-13-60 field 8: "AG-13 states no permission key for the Conductor's calls."; AG-13-65 field 8: "AG-13 states no permission key of its own for this card." (19) Part A jobs table: "Intake / Sales Rep"; "Accounts / Billing". (20) AG-13-62 rule 13: "This week: Client C 5 · Client A 3". (24) AG-13-4 rule 17 and AG-13-62 rule 17 had no sentence for a file owner or lead owner set later. **Not changed:** AG-13-11 and AG-13-10 rule 16 for a reminder no person set (row 82, open). | AG13-D14 |
| 2.1 (in place, 17 Nov, ninth) | 2026-11-17 | **Thirteen answers on reminders, pinned notes, template owners and note restore applied (the product owner, 17 Nov: "Approve both piles").** **A. Already decided, written in.** (a) Manual clear of "Remind me if no reply" (D9 row 45; AG13-D4): cleared by gains a value for the manual clear beside `REPLY`, and the audit list gains an entry for it; the backend lead names both; AG-13-72 rule 5, fields 7, 9 and 11, and C3.5; before, field 7: "cleared by (`clearedBy?`: REPLY)"; field 9: "Audit entries "no-reply reminder set" and "cleared by reply"." (b) No "business-hours only" reminder (row 46; AG16-14, AG-10-8, AG13-D8(1)): removed from AG-13-10 rule 10: "A "business-hours only" reminder does not fire at 3am."; BR-3 before: "reminder fire times, recurrence and business-hours checks are computed"; one non-goal added to AG-13-10. (c) Cancel and skip are audited (row 48; AG-13-40, SA-11): AG-13-16 rule 5 and field 9 (before: "AG-13 names no audit entry and no domain event for a cancel. The general audit capture is AG-13-40."); AG-13-14 rule 9 and field 9 (before: "AG-13 names no audit entry and no domain event for a skip."); the backend lead names the entries. (d) Reminder email transport (row 49; BR-22, SA-08, AG17-D60): closed in D3.2; no rule changes. (e) BR-15 (row 79; AG13-D12(6)): one sentence added on the picker, suspended people and access. **B. AG13-D13.** (1) Failed (row 41): AG-13-10 rule 16, fields 6, 7, 9, 10, 11, 12 and 13; AG-13-5 rule 17 and one test; AG-13-11 field 6; C2.2; C3.5; A3; Chapter 5 data flow; before, AG-13-10 field 6: "`Reminder.status` also lists `Failed`, with `failureReason`. AG-13 states no move into Failed." (2) Past time (row 42): AG-13-10 rule 15, fields 10, 11 and 12; before: "Reminder set for a past time → either rejected or fired immediately, per policy. It is never lost silently. AG-13 does not say which of the two applies." (3) Stale (row 43): AG-13-14 rule 4, tests and edge cases; AG-13-10 field 12; BR-8; C2.2; A2 Skip-if-stale; before, AG-13-14 rule 4: "The same check applies to ad-hoc reminders: skip if the host record is archived or converted."; BR-8 before: "it is skipped if the host is closed or archived, or if the rule that created it no longer matches". (4) Cancel (row 44): AG-13-16 renamed from "Cancel or disable a reminder" to "Cancel a reminder"; rules 1, 4 and 5, fields 1, 6, 7, 9, 10, 11, 12 and 13; `Reminder.isDisabled` removed from C3.5 and from field 7 (D4.7); C2.2; A3; Chapter 5 opening and data flow; before, rule 1: "A reminder can be cancelled or disabled. It leaves the queue and is marked terminal."; field 7: "disabled (`isDisabled`: yes/no). AG-13 does not state how this flag differs from the Cancelled status."; field 12: "AG-13 does not state whether a cancel acts on one occurrence or on the whole series of a repeating reminder." (5) The day (row 47): AG-13-15 rule 5, fields 7, 11 and 12; BR-8; before: "AG-13 does not state which clock defines "a day" for this check." (6) Pinned notes (row 77): AG-13-23 rules 2 and 8, fields 11, 12 and 13; before, rule 8: "The limit on the number of pinned notes on a record: AG-13 states none." (7) Template task with no named role (row 78): AG-13-4 rules 3 and 17, two tests, one edge case; AG-13-62 rule 17; C3.4; Chapter 2 opening; before, AG-13-4 rule 3: "Else, when the task definition has no default-owner role, the record's officer. Else, when the record has no officer, nobody"; rule 17: "Template tasks with no named role go to the case officer (AG13-D10, AG13-D12)." (8) Restoring a note (row 80): AG-13-70 rule 3a, rules 3, 4 and 13, fields 1, 8, 11, 12 and 13; AG-13-24 rule 5, fields 8, 11 and 12; C4.1 row `agent/note:delete`; C4.2 item 9; A2 Recently deleted; before, AG-13-70 rule 3 example: "Client C deleted the note → Client I, who holds `agent/note:delete` and can see C-2026-00012, restores it to the case."; C4.1: "Restore a deleted note from Recently deleted, on a record the person can see (AG16-104, AG-13-70)". No requirement ID, BR number or permission key changes; no new key. D9 rows 41 to 49 and 77 to 80 settled; rows 81 to 84 added. Two A2 term blocks changed: `skip-if-stale`, `recently-deleted`. | AG13-D13, AG13-D4, AG16-14, AG10-D8, AG17-D60, AG13-D12 |
| 2.1 (in place, 17 Nov, eighth) | 2026-11-17 | **Sixteen answers on notes, delete and restore, mentions and template roles applied (the product owner, 17 Nov: "Approve both piles").** **A. Already decided, written in.** (a) No prospect host (D9 row 29; AG02-D14(5), BUILD-40): "client, case or prospect" becomes "client, case or person" in AG-13-20 field 8, AG-13-24 rule 6 and field 8, and the C4.1 rows `agent/note:list`, `:create`, `:edit`, `:delete`; before, C4.1: "Only notes whose client, case or prospect the user can see (SA6-D6(a))"; added: an item about a lead or prospect sits on the person and follows the visibility of the lead or prospect it is tagged to. (b) Mention notifications (row 36a; AG16-14, AG16-105(2)): notification group 5 "Mentions", in-app and email, both on by default, each person may switch either off; AG-13-22 rule 2 before: "Mentioning a colleague fires a `note-mention` Notification, in-app and email, that links straight to the note in context. Each person's own settings decide the channel (My account → Notifications); there is no firm notification matrix (AG16-14)."; the same sentence added to AG-13-61 rule 2. (c) Note keys and events (row 37): the five note keys are SA-06's; `note.added` becomes `note.created`, `note.updated`, `note.deleted` in AG-13-20 fields 3 and 9, AG-13-24 field 9, AG-13-70 field 9, AG-13-60 field 3, rule 4 and field 9, and the A5 contract table; before, AG-13-20 field 9: "the one event AG-13 names is `note.added`"; one line kept in C6.5. (d) Citation (row 38): "AG02-D10(6)" becomes "AG02-D10(11), BUILD-40, AG-02 C3.7" in the Chapter 1 opening (three places), the AG-13-1 heading and field 7, and C3.2. (e) Client job (row 39; AG-15-18, CP-01): A1 jobs table before: "I want to see the status notes and tasks my firm shared with me"; "and tasks" removed and the pointer "the client's to-dos are AG-15 work items" added. (f) Default roles (row 40; SA-06 v3.18 lines 1321–1347): copied into the C4.1 column and into field 8 of AG-13-1, -2, -4, -6, -8, -62, -10, -13, -16, -20, -21, -23, -24, -30; before: "Default roles: AG-13 states none."; no difference from SA-06 was found. (g) Restore (row 67; AG16-104, AG16-105(1), AG-16-65): AG-13-70 outcome before: "A person who deletes a note or a task can undo it at once, and the deleter, the Owner and an Admin can restore it for 30 days, back to where it was."; rule 3 before: "The deleter, the Owner and an Admin can restore it, back to where it was (AG16-21)."; field 8 before: "the deleter, the Owner and an Admin restore (AG16-21)"; one test rewritten, two added; A2 Recently deleted before: "The deleter, the Owner and an Admin can restore the item, back to where it was."; C4.2 new item 9. (h) Template assignee order (row 75): AG-13-4 rule 3 confirmed as written; no rule change beyond ruling (7). **B. AG13-D12, nine rulings.** (1) Context tag: `contextType?` and `contextId?` added to C3.5, C3.6, C3.7 and to field 7 of AG-13-10, AG-13-20, AG-13-50, with one rule and one test in each card; C3.1 says the names and placement are the F2 attach contract owner's; AG-13-20 field 7 before: "C3.6 lists no `contextType` or `contextId` on `Note`; C3.1 holds the context tag." (2) Undo: AG-13-70 rule 1 before: "After a delete, "Undo" shows for a few seconds. AG-13 states no number of seconds."; rule 6 before: "The activity log keeps the record, and Undo applies for 30 days (AG16-21, AG13-D4)."; one test added; "a few seconds" also replaced in the Chapter 1 opening, AG-13-24 rule 5, C2.3, the A2 term and A4. (3) Editing or deleting a note: AG-13-24 outcome before: "The author of a note, or an admin, can edit or delete it, and no user can change or delete a note of another firm."; rule 2 before: "A note is edited only by its author or an admin. The same check gates a delete."; field 8 before: "The author or admin check applies on top; AG-13 names no key for it."; C2.3 "who moves it", C4.1, C4.2 new item 7. (4) Pin: AG-13-23 new rules 6 to 8; field 8 before: "AG-13 names no key for pin and unpin."; C4.1 `agent/note:edit`, C4.2 new item 8. (5) AG-13-25 is a Pointer card; its 14 fields are removed; rule 1 before: "The `case/note/app` and `corporate-case/note/app` controllers are unified onto the single polymorphic notes service."; Chapter 4 build order before: "[…] pin (AG-13-23), one notes service (AG-13-25)."; C6.4 row and counts. (6) @mention: AG-13-22 rule 1 before: "Typing `@` in a note offers firm users."; rule 4 before: "A deactivated user is never offered as an @mention, is never mentioned and is not notified (AG-13-64)."; tests, edge cases, non-goals; AG-13-67 rule 11, AG-13-61 rule 7 and field 8, AG-13-64 rule 5, C4.2 new item 10, A2 @mention before: "Typing `@` offers users of the same firm only."; BR-15 is unchanged. (7) Template roles: AG-13-4 rule 3 (one sentence added), rule 17 before: "When a template is applied and the record has no officer, the tasks are created unassigned and show in the Unassigned task list (AG-13-62). When a person takes the case, its unassigned template tasks are assigned to that person (AG13-D10)."; non-goal before: "No list here of the roles a template may name; AG-13 does not list them."; AG-13-62 rule 17 rewritten the same way; C3.4; A4 moment 2 before: "and the unassigned template tasks are assigned to him"; A5 before: "The list of roles a template may name as default owner is not decided (AG-13-4)." (8) Handover terms: AG-13-63 rule 1a before: "Tasks follow their case or lead. A task on a case or a lead goes where that case or lead goes in the handover."; rule 1b before: "Personal tasks follow the main choice. A personal task is a task that is not attached to a case or to a lead's person record. AG-13 does not define it further."; Chapter 3 opening before: "A task follows its case or lead, a personal task follows the main choice, and a skipped task becomes unassigned."; A4 moment 11 before: "Client H's tasks follow their case or lead to Client C, and her personal tasks follow the main choice to Client C." (9) Start and unstart: C2.1 "who or what moves it" before: "A person."; guards before: "Free" and "None ("reopen / unstart")"; AG-13-1 field 6 before: "Open → In Progress: free." and "In Progress → Open: "reopen / unstart". No guard."; AG-13-1 new rule 18, AG-13-8 rule 8, C4.1 `agent/task:edit`, C4.2 item 6. **C. Part D.** AG13-D12 added to D1.1. D9 rows 29, 30, 32 to 40, 67 and 73 to 76 settled (D9.7). Rows 77 to 80 are new and open. A2 terms changed: `mention`, `recently-deleted`. | AG13-D12, AG02-D14(5), BUILD-40, AG16-14, AG16-104, AG16-105, AG-15-18, SA-06 |
| 2.1 (in place, 17 Nov, seventh) | 2026-11-17 | **AG13-D11 applied (the product owner, 17 Nov: "A: any active staff").** At handover every active staff member of the firm is offered as the new owner of tasks; no task permission is checked. AG-13-63 rule 4 (before: "Offered owners are active same-firm staff whose role grants the task permission (AG1-D6). Everyday assignment (AG-13-2) is unchanged by this filter."), field 8, one test, field 13; AG-13-2 rule 9 (before: "Everyday assignment is not limited by the handover's eligible-owner filter. That filter applies only in the staff-leaving handover (AG-13-63, AG1-D6).") and field 13; A4 moment 11. D9 row 16 settled. | AG13-D11 |
| 2.1 (in place, 17 Nov, sixth) | 2026-11-17 | **Eighteen answers on tasks applied (the product owner, 17 Nov: "Approve both piles").** **A. Already decided, written in.** (a) Task moves (D9 row 13): C2.1, AG-13-1 field 6 and the A3 diagram agree; C2.1 guard for In Progress → Open before: "AG-13 states none ('reopen / unstart')". (b) Standalone task (row 17): `entityType?` and `entityId?` are optional in C3.2 and AG-13-1 field 7, with one sentence in rule 2. (c) US-1 (row 20; AG13-D1): the closed-day move is added to US-1 in C7.1, AG-13-4 and AG-13-5. (d) AG1-D13 wording (row 21): no text change. (e) No prospect host (row 23; X-2): AG-13-62 rule 11 before: "An unassigned task attached to nothing, or to a prospect, is visible to holders of […]". (f) Build plan correction 2 (row 25; SA6-D6): no AG-13 text change. (g) AG-13-66 (row 27; AG01-30(1)): "the task can be assigned from the Unassigned list" now sits with the deactivated-owner case; AG-13-66 field 12 before: "The case is later reassigned → the task can be assigned from the Unassigned list."; AG-13-62 field 12 before: "Owner suspended → […] the case stays with them; if the case is later reassigned, the task can be assigned from the Unassigned list." (h) AG-13-68 (row 28; SA6-D6, AG16-83 item 12): field 10 before: "[…] (AG16-67(4)); anyone else sees only the client's name and the record." (i) Handover (row 64; AG01-8): AG-13-63 rewritten; outcome before: "When a manager deactivates a staff member, they see that person's open tasks and move them to one new owner, or skip them, in the same prompt."; rule 1 before: "The AG-01 deactivation prompt must list the person's open tasks, with one new owner and 'Reassign now' or 'Skip'."; "Person decides" before: "the one new owner, and 'Reassign now' or 'Skip'."; Chapter 3 opening before: "the AG-01 deactivation prompt lists the person's open tasks and moves them to one new owner, or skips them."; A4 moment 11 before: "The deactivation screen of AG-01 lists Client H's open tasks, with one new owner and 'Reassign now' or 'Skip'. […] Client F picks Client C and clicks Reassign now." **B. AG13-D10, nine rulings.** (1) Who completes, reopens, cancels: AG-13-8 new rules 7 and 8, AG-13-1 new rule 17, C2.1, C4.1 `agent/task:edit`, C4.2 new item 6; AG-13-8 field 8 before: "AG-13 names no separate key for complete or reopen. C2 says the reopen is 'permissioned' and names no key."; AG-13-8 rule 4 before: "The move Completed → Open is permissioned and clears the completion stamps."; AG-13-1 field 6 before: "Completed → Open: reopen, permissioned and audited (AG-13-8)."; C2.1 before: "A person; the move is permissioned" and guard "Permissioned"; C4.1 before: "Edit a task on an entity". (2) Bulk keys: AG-13-6 rule 5 before: "Bulk delete is checked against its own key. It does not ride on an edit or delete key (C4.2)."; AG-13-6 field 8 and C4.1 before: "Bulk task actions: reassign, reschedule, delete (to Recently deleted)"; C4.2 item 4 before: "Marking a note `client-visible`, export, and bulk delete are checked against their own keys."; AG-13-70 field 8 before: "Bulk task delete (to Recently deleted): `agent/task:bulk`." (3) Reminders lane: AG-13-5 new rule 17, fields 1, 3, 6 to 9, 11, 13; Chapter 2 opening and screens. (4) `relativeDueDays`: AG-13-4 new rule 18, field 2, C3.4; edge case before: "Whether `relativeDueDays` can be negative → not covered by AG-13."; A5 row 2 before: "AG-13-4 does not cover whether `relativeDueDays` can be negative." (5) Bulk complete: AG-13-6 new rule 8, fields 6, 9, 11, 12. (6) No case officer: AG-13-4 new rule 17, AG-13-62 new rule 17 and rule 4; US-15 first line gains "or created unassigned when the case has no case officer"; A4 moment 2 before: "Real tasks are created and assigned to the case's officer, Client C." (7) Two-way completion: AG-13-65 new rules 8 and 9, AG-13-8 rules 3 and 6, AG-13-3 rule 4, BR-5 gains one sentence. (8) Default-owner role: AG-13-4 rule 3 before: "The created tasks are assigned to the record's officer, or to an explicit assignee."; old rule 17 before: "Each task definition in a template has a default owner (SA5-X30). […] SA5-X30 gives no code name and no type for the default owner."; edge case before: "A template item has a default owner and the record has an officer (rule 3) → SA5-X30 does not say which of the two the created task gets."; test before: "Given Client F sets a default owner on the item 'Book biometrics' of a template, when she saves the template, then the item keeps its default owner."; C3.4 before: "default owner (SA5-X30; no code name or type is given)". (9) Categories: AG-13-1 rule 13 before: "A task has four categories: Client request, Complaint, Regulator enquiry and Other (SA05-Q3, SA5-X42(a))."; rule 3 before: "category or type (optional)"; C3.2 and field 7 before: "`category?`: text". **Part D:** D1.1 rows AG13-D10 and AG01-8 added; D9 rows 13 to 15, 17 to 28 and 62 to 64 settled (D9.7); row 16 stays open; new open rows 73 to 76. | AG13-D10, AG01-8, AG13-D1, SA6-D6, X-2 |
| 2.1 (in place, 17 Nov, fifth) | 2026-11-17 | **AG13-D9 applied (the product owner, 17 Nov: "A").** An audit entry for an edit keeps each changed field's value before and after, built the AG-07 way: AG-13-40 rule 4, gap line and field 7; Chapter 7 built note; D9.1 item 4 closed; row added to D1.1. | AG13-D9 |
| 2.1 (in place, 17 Nov, fourth) | 2026-11-17 | **AG13-D8 applied (the product owner, 17 Nov: "Approve all three").** (1) A scheduled reminder a person wrote is a manual send: AG-13-10 new rule 8a. (2) An automation call that names the client: AG-13-11 new rule 6a and one test; field 12 before: "AG-13 does not state whether the call is rejected or only the client part is dropped." (3) Copy list changes before the send: AG-13-10 new rule 8b, two tests, field 7 note; field 12 before: "→ AG-13 states none." D9 rows 70, 71 and 72 settled. | AG13-D8 |
| 2.1 (in place, 17 Nov, third) | 2026-11-17 | **AG13-D7 applied (the product owner, 17 Nov: "A: copied").** A reminder that a person writes for a client is an email a person writes. On a case it is copied like any email a staff member writes on that case (CC-8; home of the copy rule AG-10-89). When the person writes it on a case, the case's copy list is shown as Cc chips, pre-filled, and any chip may be removed for this reminder. A reminder on a record with no case is not copied. Staff reminders and staff notices are unchanged: never copied. Replaced in BR-22: "It is a system email: it goes to the client only, with no Cc and no copy footer, whether or not it belongs to a case (AG-10-89)." Replaced in AG-13-10 rule 8: "It is a system email: it goes to the client only, with no Cc, on a case or not (AG-10-89, CC-8)." and "Client B gets one email with no Cc; Client A gets nothing." Replaced in US-3: "Client B gets one email through the AG-10 send path with no Cc and no copy footer, Client A gets nothing, and the assigned officer gets a separate staff nudge with no Cc. Given the same reminder on a client with no case, Then Client B's email has no Cc." Removed from AG-13-10 non-goals: "No Cc and no copy footer on a reminder email." Replaced in A1 line 5, data flow step 6, the C3 `Reminder` note and AG-13-10 fields 7 and 10: "never copied" for the client email. Changed: BR-22 (heading, text, example), C3 `Reminder` recipient scope, C7 US-3, the Chapter 5 Client E paragraph, screens and data flow step 6, AG-13-10 (heading, rule 8, fields 7, 10, 11, 12, 13), AG-13-15 rule 3, A1 line 5. Row added to D1.1. D9 row 69 settled (D9.7); new open row 72 (the copy list changes before the send time). No requirement ID added or withdrawn. | AG13-D7 |
| 2.1 (in place, 17 Nov, second) | 2026-11-17 | **AG13-D6 applied (the product owner, 17 Nov: "A: one-off only").** A reminder whose recipient scope is Client or Both is sent once; no recurrence choice is shown and `Once` is the only value. Changed: Chapter 5 opening and screens; AG-13-10 rule 1 and "Person decides" (before: "…what the reminder says to the client, and whether it repeats."); AG-13-12 new rule 7, "Person decides" (before: "whether the reminder repeats, how, and the maximum repeat count."), two tests, one non-goal; C3 `Reminder` recurrence note. D9 row 68 settled. | AG13-D6 |
| 2.1 (in place, 17 Nov) | 2026-11-17 | **AG13-D5 applied (the product owner, 17 Nov: "A: a person only").** Only a reminder that a person creates may have the client as a recipient. A reminder that the Conductor creates, or that the Minder creates for a standard deadline, goes to staff only, as a notification, and never emails or messages the client. Automatic client messages come only from the firm's Automatic messages rows (AG-12; AG16-76); AG-13 adds none. The reminder a person writes for a client is sent in the "Reminder from your consultant" frame (home SA-05 A.10 #1, SA-5-68; O11). Changed: AG-13-10 (heading, fields 1, 5, 7, 10, 11, 12, 13), AG-13-11 (heading, fields 1, 5, 7, 10, 11, 12, 13), AG-13-15 rule 3, BR-22, C3.5, the Chapter 5 opening, A1, A3, A5. Row added to D1.1; replaced text in D4.7; D9 row 65 settled (D9.7); new open row 68 (may a client reminder repeat). Recurrence text is unchanged. No requirement ID added or withdrawn. | AG13-D5 |
| 2.1 | 2026-11-17 | **Approved decisions applied (the product owner: "apply as v2.1").** (1) **Audit keep period:** the whole audit log is kept 7 years, with no firm setting, and nothing deletes an entry; home SA-11-14 (AG-13-45, BR-13, C3.8, C3.10, C5.2, C5.3; C6.4 status of AG-13-45 is now Partly built). (2) **§13 Q6 closed** under existing decisions (AG-13-42, AG-13-45; D3.7). (3) **Handover leftovers:** skipped tasks go to the Unassigned task list tagged "From <name>", with a one-click filter (AG-13-62, AG-13-63). (4) **Four task categories:** Client request, Complaint, Regulator enquiry, Other; a client open item is a task on the client or lead (AG-13-1, C3.2). (5) **Client data requests** are tracked as a task due in 30 days by default; engine actions, erase flow and templates are pointers to AG-07, SA-11 and SA-05 (AG-13-1). (6) **Per-task default owner** on a task template (AG-13-4, C3.4); the "Reminder from your consultant" frame and the Minder line of SA5-X30 are not applied (D9.4 item 65). (7) **Imported history:** imported notes and history show on the timeline marked "imported" and historical (AG-13-30); an imported date in the past creates no reminder by default (AG-13-11); home AG-18. (8) **Bulk delete wording:** "soft-archive" becomes "delete (to Recently deleted)"; no behaviour changes (AG-13-6, AG-13-70, BR-14, C4.1). (9) **Recently deleted shows each person what they could restore** (AG-13-70 rule 13). (10) **Decisions table:** 12 rows added to D1.1. Also: D9 rows 1, 2, 31 and 57 settled (D9.7); replaced text kept in D4.7. No requirement ID, BR number or permission key was added or removed. | R9-pass ruling 3 · SA11-D11 · SA11-X4 · rulings queue item 21 (no ID) · AG01-21 · SA05-Q3 · SA5-X42 · SA11-X10 · SA5-X30 · AG18-D3, AG18-D6, AG18-D10(d), (j) · plan D-24 · AG16-105(1) · BUILD-30 · BUILD-39 · BUILD-41 |
| 2.0 | 2026-11-16 | Rewritten in the X-1 format (the AG-07 layout): Part A Start here, Part B nine chapters of build cards, Part C rules and tests, Part D appendix. Every requirement has a 14-field build card. No requirement, rule, value, key or ID changed. In place, later 16 Nov: D8 (E2E audit; the product owner: "A") applied — AG-13-40 rules 3 and 9 and its gap line follow the built writer (service calls, same transaction, build check); D9.1 item 4 narrowed to the before-and-after value; row added to D1.1. | X-1 · D8 |
| 1.20 | 2026-11-16 | **Pending rulings applied (the product owner, 14 Nov).** (1) **Template due dates count calendar days (AG13-D1):** a due date on a closed day moves to the last open day before it, never before the anchor day (AG-13-4, BR-6); AG-13-69 and AG-13-71 stay in working days; §13 Q11 closed. (2) **Subtasks never change on their own (AG13-D2):** reopening or completing a task leaves every subtask as it was (AG-13-3, AG-13-8, BR-5). (3) **Live timer and manual entry both in Release 1 (AG13-D3):** AG-13-51; §13 Q8 closed. (4) **The unassigned badge counts each lead or prospect once (AG02-D21):** AG-13-62; AG02-P95 closed. (5) **Three detail answers (AG13-D4):** a deleted or internal client-visible note shows nothing in the portal (AG-13-70); "Make task" assigns the email's owner by default without `agent/task:assign` (AG-13-71); "No reply needed" clears "Remind me if no reply" and automatic replies do not count as a reply (AG-13-72); §13 Q12, Q13, Q14 closed. (6) §13 Q10 closed by AG16-104: restore uses the delete key. In place, later 16 Nov: decision citations audit — 3 rows added (1 A, 1 B, 1 D); 1 change applied: AG-13-61 (BUILD-27). | AG13-D1, AG13-D2, AG13-D3, AG02-D21, AG13-D4, AG16-104 · AG07-D22 · BUILD-27 · X-2 |
| 1.19 | 2026-10-27 | **CC-8 applied (the product owner, 26 Oct; home AG-10-89): only emails a person writes are copied.** A reminder emailed to the client is a system email. It goes to the client only, with no Cc, on a case or not. Removed from BR-22: "When it belongs to a case [...] it is a client-facing email of that case: one email, Cc the case's active copy list, with the footer" and the "of a case" test for reminders, which existed only to decide the copy. The same change in §3.2 (Which reminder is a client email, Data flow), AG-13-10 (removed "when it belongs to a case, SHALL be copied to the case's copy list"), the `Reminder` note in §7 and the US-3 test (Client A is no longer in Cc). Unchanged: staff reminders and notifications are never copied; the AG-10 send path and consent gate. Row added to "Decisions that change this epic". No requirement ID changed. | CC-8 |
| 1.18 | 2026-10-25 (later: MS-D24 and writer follow-ups) | **MS-D24 and writer follow-ups applied (the product owner, 25 Oct), in place.** (1) **Q18 closed (triage item 4):** a task template linked to a Service is anchored to the case open date on a firm-service case (AG-13-4). §13 Q18 removed. (2) Stale reference: AG-10 now v1.25 (AG-13-68 note). | MS-D24 |
| 1.18 | 2026-10-25 (money slice + AG-05 review) | **Money-slice and AG-05 decisions applied (the product owner, 25 Oct), in place.** (1) **Task templates and Services (MS-D16(5), MS-D18(2)):** a Service may link one task template; it is applied when a case of that service opens, programme case or firm-service case; the link is held by the Service, so AG-13 adds no field (AG-13-4 changed). (2) **Time entries (MS-D21(6)):** the rate pre-fills from the case's hourly rate; on an hourly case "Bill unbilled time" makes one invoice line and marks the entries Invoiced (AG-13-50, AG-13-52 changed). (3) **New AG-13-73:** the home-screen items of the money and signing work are pointers only — deposit request in Needs you (MS-D6), close-out (MS-D12), To move only when older than 25 days (MS-D20(6)), decline follow-up (AG05-D4(8)), countersign only to the representative (AG05-D4(2)); AG-13 adds no task, reminder or notification for them. New US-15, §13 Q18. | MS-D6 · MS-D12 · MS-D16 · MS-D18 · MS-D20 · MS-D21 · AG05-D4 |
| 1.18 | 2026-10-25 | **Knock-ons from the duplicates / copy-on-emails work closed (the product owner, 25 Oct).** (1) **New BR-22:** a reminder whose recipient is the client and whose channel includes Email goes through AG-10's single send path (AG-10 v1.21 BR-1) and its consent gate (AG-10-22); when it belongs to a case it is a client-facing email of that case and is copied to the case's copy list (AG-10-89 rule 1); with no case it is not copied (AG-10-89 rule 2). A reminder or notification to staff (assigned user, @mention, "reminder fired", deadline notices) is not a client email and is never copied. (2) The same stated in §3.2 (How it works, Data flow), AG-13-10 and the `Reminder` entity note in §7. (3) Test added to US-3. Row added to "Decisions that change this epic". No requirement ID changed. 25 Oct mop-up: BR-22 points to AG-10-89 rule 1's one definition of an email "of a case" (adds: a reminder on a document on that case's checklist belongs to the case); the open point on when a reminder email is "of a case" is closed (Resolved (25 Oct)). 25 Oct final pass: §3.2 "of a case" test aligned with AG-10 v1.21 AG-10-89 rule 1 (adds a reminder on a document on the case's checklist and one about a request made from inside the case). 25 Oct final audit: §3.2 pin moved to AG-10 v1.22 (AG-10-89 unchanged). | AG-10-89 (CC-1, CC-2, CC-4, CC-5) · AG-10 BR-1 · AG-10-22 |
| 1.17 | 2026-10-21 | **AG-02 review decisions applied (the product owner, 20 Oct).** (1) AG02-D10(6), AG02-D14(5): items about a lead or prospect attach to the person (`entityType = party`) with a context tag (`contextType` LEAD / PROSPECT / CASE, `contextId`); nothing is re-pointed at Engage, at becoming a client or when a case opens (§3.0, §3.0 callout, §7 `Task`, §9, locked item 1). (2) AG02-D14(5): items on a person follow AG-7-90; the prospect-visibility wording is replaced (AG-13-67, BR-21, §10 `agent/task:view.own`, §10 Enforcement, SA6-D6(b) row). (3) AG02-D1, AG02-D13(2), AG02-D13(5): ownerless tasks with context LEAD stay out of the Unassigned task list; Unassigned leads (oldest first, Take it, Skip me for now, weekly count) is AG-2-13c's list, AG-13 adds none (AG-13-62). (4) AG02-D10(10): a Nurture prospect shows in its owner's My Tasks on its date, a reply or updated answers, with no stage move (AG-13-5). (5) AG02-D0 S1: a lead's task has no Individual / Corporate label (AG-13-5, §3.1 My Tasks, §7 `Task`). (6) AG02-D7(2), AG02-D9(4): "speed-to-lead" wording replaced by the "Call now" task, given as an example (§1 journeys, §3.1, US Conductor scenario). Pending block: AG02-P30, P31, P94, P96 closed; AG02-P95 kept for its open part (badge count). Final hand-over check (21 Oct): speed-to-lead wording aligned with AG-02 (the AG-11 recipe that creates the "Call now" task; not the reply reminder) in the AG02-D7(2) row and §3.1. | AG02-D0 · AG02-D1 · AG02-D7 · AG02-D10 · AG02-D13 · AG02-D14 |
| 1.16 | 2026-10-18 | **AG-07 review (the product owner, 18 Oct), wording and pointers only.** **Notifications (AG07-D6):** a case sends a staff notification only when someone is handed work: assigned to me, review requested from me, my review sent back, approval waiting (Needs you). Everything else shows on the case, its timeline and the queue. AG-13 keeps its task wiring: **task assigned** is the "assigned to me" case; AG-13 adds no case-event notification and no control (AG-13-61 pointer to AG-7-39 and AG-16). **Team roles (AG07-D12):** there is no Watcher role and no Paralegal role on a case team; Paralegal is folded into Case Officer, so the persona "Case Officer / Paralegal" is now "Case Officer" (§2). **Left as written, flagged (AG07-D6):** `note-mention`, `reminder-fired` and the orphaned-deadline notice (AG-13-66) are not on the four-item list; they are a person's own @mention, their own reminder, and a notice to people who can reassign cases; the product owner to confirm (open question 17). **Changed:** AG-13-61, §2 persona. No requirement IDs added or withdrawn. *18 Oct (final): AG07-D17 – D21 applied — AG07-D20(g): open question 17 closed; @mentions, self-set reminders and the "deadline nobody is watching" notice are kept.* *18 Oct (later): AG07-D26 / X-3 applied — expiry-watch reminders (X-3) are added to the skip rule: they keep running after the case closes, stop by themselves or with "Stop watching", and can be snoozed; no text in this epic names the target date, so AG07-D26 is a pointer only.* *18 Oct (later): AG01-29 / AG16-105 and gap-check fixes applied — AG01-29(3): suspended staff are treated like deactivated people for new work (AG-13-2, AG-13-64, BR-19, Unassigned tasks, edge case); open tasks stay with a "Suspended" tag.* *18 Oct (later): AG01-30(1) applied — the AG-13-66 alert also goes out when the file owner is suspended (no task, nothing moves); US-14 added with the suspended-assignee test.* | AG07-D6 · AG07-D12 · AG07-D20(g) · AG07-D26 · X-3 · AG01-30 |
| 1.15 | 2026-10-17 | *Same-day fixes (17 Oct): AG16-83 – AG16-88 — AG-13-68: subject shown only to users who can see the record, "never logged" refers to logs, not screens (item 12).* **AG-16 review, second pass applied (the product owner, 17 Oct): AG16-55, AG16-61, AG16-67, AG16-76 (and AG16-54 #14, AG16-75).** (1) **"Make task" is due in 2 working days** (AG16-61(5)): weekends and the firm's closed days are skipped, on the case's office closed days (AG-13-71 changed; Q15 closed). (2) **"Overdue by person" covers every filed client conversation** — firm mailbox, personal mailbox and WhatsApp — under the record's owner, with subject and age for a personal-mailbox thread (AG16-67; AG-13-68 changed; Q16 closed). (3) **Government-letter tasks:** due 2 working days after the letter is filed, never later than the deadline, shown in My Tasks from creation until done; the rule is AG-10-71 and AG-11-122, one line here (AG16-61; AG-13-5). (4) "Remind me if no reply" is a home-screen item only, never pushed (AG16-54 #14; AG-13-72 wording); it reminds the person and sends nothing to the client (AG16-75, AG16-76). (5) Cards AG-13-68, AG-13-71, AG-13-72 carry "Clicks:" and "Person decides:" lines (AG16-63, AG16-76). **New:** none. **Changed:** AG-13-5, AG-13-68, AG-13-71, AG-13-72, §13. **Closed (AG16-55):** Q16 (with AG16-67); Q15 by AG16-61. **Left open, no stated default:** Q13, Q14. **Withdrawn:** none. *Same-day fixes (18 Oct): AG16-89 — line 467 pointer: threads are assigned one at a time in AG-10 (Assign to…, Take it); AG-13-68 card rule 2: the owner of a Waiting on us thread is the thread owner (the assignee).* *18 Oct: new section 'Decisions that change this epic' (index of AG16 decisions; no requirement changed).* | AG16-54 · AG16-55 · AG16-61 · AG16-63 · AG16-67 · AG16-75 · AG16-76 · AG16-89 |
| 1.14 | 2026-10-17 | **AG-16 review round 2 applied (the product owner, 15–17 Oct).** (1) **Task from an email (AG16-36):** "Make task" on any email — title from the subject, assigned to the email's owner (AG16-29), due in 2 days, linked to the email (new AG-13-71). (2) **"Remind me if no reply" (AG16-36):** 3 days (default), 7 days or a date; if no reply, the home screen shows "No reply from [client] · N days" and clears itself on reply (new AG-13-72). (3) **"Overdue by person" (AG16-29, AG16-22):** also lists Waiting-on-us threads waiting more than 2 working days; still a list, no alert (AG-13-68 changed). (4) **Pointers (one line each, no new control):** the My Tasks section on the home screen is specified in AG-11-115 (AG-13-5); a case's office time zone and closed days drive the clocks once a second office exists, AG-11-119 (AG-13-69, BR-3). **New:** AG-13-71, AG-13-72 with build cards; open questions 13 to 16. **Changed:** AG-13-5, AG-13-68, AG-13-69, BR-3, §7 `Task` and `Reminder`, §12. **Closed:** none (no open question of this document is answered by AG16-24 to AG16-53). **Withdrawn:** none. | AG16-22 · AG16-29 · AG16-36 · AG16-40 · AG16-45 · AG16-51 |
| 1.13 | 2026-10-14 | **AG-16 review decisions applied (the product owner, 14 Oct).** (1) **Overdue-task escalation to a manager is withdrawn (AG16-22):** AG-13-7, BR-20, the opt-in rule builder and the "manager" concept are gone. The assignee is reminded; a new **"Overdue by person"** list on the team view lets the Owner check anytime (new AG-13-68). Push alerts to others are for government deadlines and overdue Needs-you items only (owned by AG-16 / AG-11); a task linked to a government deadline is covered by the deadline alert (one alert, not two). AG17-D57 is superseded. (2) **Notifications follow each person's own settings (AG16-14):** no firm notification matrix; AG-13-61 adjusted. (3) **Deleting notes and tasks (AG16-21):** Undo, then 30 days in Recently deleted; the deleter, Owner and Admin restore; a deleted client-visible note leaves the portal at once; the activity log is never deletable (new AG-13-70). (4) **Due dates counted in working days use the firm's closed days and move earlier, never later (AG16-7);** government dates never move (new AG-13-69). Changed: §2 persona, §3.1 world-class bullet, AG-13-7 (withdrawn), AG-13-24, AG-13-61, BR-3, BR-10, BR-14, BR-20 (withdrawn), §6 Note lifecycle, §7 cross-cutting line, §9 (two escalation edge cases), §12 (two lines), §13 Q9 (superseded). New: AG-13-68, AG-13-69, AG-13-70; open questions 10–12. | AG16-7 · AG16-14 · AG16-21 · AG16-22 |
| 1.12 | 2026-10-07 | SA-06 v3.0 closing decisions (the product owner, 7 Oct; owned by SA-06 v3.0). **Time entries:** `agent/time-and-activity:*` is replaced by five keys, `agent/time-entry:view.own`, `:view.all`, `:create`, `:edit`, `:delete`; defaults: `view.own`, `create` and `edit` on all six starter roles except Read-only, which gets `view.own` only; `view.all` on Owner, Admin, Case Manager and Billing / Finance; `delete` on Owner, Admin and Case Manager. A time entry attached to a client or case still follows that parent's visibility. **Activity types:** `agent/time-and-activity/type:*` is replaced by `agent/activity-type:manage` (Owner and Admin). **Notes:** `agent/note:reveal-client` is renamed `agent/note:share-with-client`; the code `agent/note:view.all` is retired (notes follow their parent's visibility). Changed: §10 (honesty note and key rows) and the notes bullet that names the `client-visible` permission. Requirement IDs unchanged. | SA6-D10 |
| 1.11 | 2026-10-07 | SA-06 v3.0 review decision SA6-D6 (the product owner, 7 Oct; owned by SA-06 v3.0). **Closed the open item in AG-13-67:** a user assigned a task attached to a client or case they cannot open sees the task and its title; the parent shows "restricted"; the assignee can complete the task; nothing else of the parent is shown. Changed: AG-13-67, AG-13-5, BR-21, §10 `agent/task:view.own`, edge cases (one new bullet). Requirement IDs unchanged. | SA6-D6 |
| 1.10 | 2026-10-07 | Permission renames and visibility resolutions from SA-06 v3.0 (the product owner, 7 Oct; SA6-D6, SA6-D10, SA6-D11, Appendix B; decisions owned by SA-06). **Renamed (each "was" is in §10):** `agent/task:list` is now `agent/task:view.own`; `agent/task-all:list` is now `agent/task:view.all` (seeded on all six starter roles); `agent/audit-log:list` is now `agent/audit:read` (merged with AG-16's `agent/settings/audit:list`); the code key `agent/note:write` is replaced by `agent/note:create`, `agent/note:edit` and `agent/note:delete`, which this module already lists. `agent/audit-log:reveal-pii` stays withdrawn. `system/audit-log:list` (Super Admin) is not in Appendix B and is unchanged. Text that named `agent/prospect:view-all` and `agent/case:view-all` now uses the dotted keys (`agent/prospect:view.all`, `agent/case:view.all`). **Resolved (no longer open):** (1) the audit log is firm-wide for holders of `agent/audit:read`, seeded on Owner and Admin (SA6-D11); an audit row about a record the viewer cannot otherwise see stays visible to holders; the v1.9 "flagged" wording and the Applied-from open item are removed; (2) an unassigned task is visible to holders of `agent/task:view.all` and of `agent/task:assign` (AG-13-62, AG-13-67, BR-21), and the "unassigned task attached to nothing" open item is closed; (3) a note or task on a prospect follows the prospect's visibility (SA6-D6). **Names:** "Manager" (role) is now "Case Manager"; "firm admin" is now "Admin" / "holder of `agent/audit:read`" (SA6-D5). Requirement IDs unchanged. One v1.9 item stays open and is not decided by SA-06: what an assignee sees of a task whose parent record they cannot see (AG-13-67). | SA6-D6 · SA6-D10 · SA6-D11 · SA6-D5 |
| 1.9 | 2026-10-07 | Founder decisions on record visibility (7 Oct, the product owner; owned by SA-06 v3.0). **Attached records follow their parent:** a note, task, reminder or time entry attached to a client or case is visible exactly to the users who can see that client or case (AG-07 shared-core visibility check, AG-7-88); one attached to a prospect follows the prospect (AG-2-64). **Tasks not attached to a client or case** keep the existing pair: `agent/task:list` shows the user's own, `agent/task-all:list` shows every firm task, and `agent/task-all:list` is seeded on all six starter roles. "My Tasks" still shows the user's own items. The timeline and Unassigned list apply the same rule. New: AG-13-67, BR-21. Changed: AG-13-5, AG-13-30, AG-13-62, §3.1 (My Tasks and Unassigned paragraphs), §10 (`agent/task:list`, `agent/task-all:list`, `agent/note:list`, `agent/reminder:list`, `agent/timeline:list`, Enforcement). (Audit visibility: closed in v1.10 — SA6-D11.) | SA6-D1, SA6-D6 |
| 1.8 | 2026-10-05 | Knock-on from AG7-D7 (the product owner, 5 Oct, owned by AG-07 v2.3). Restricted fields (passport, financial and others) show **in full on screens** to users who may see the record, and are **masked** in lists, search, exports, notifications/emails, reports and logs; an **unmasked export** needs the platform-wide `agent/pii:export-unmasked` (owned by SA-06's catalogue) and is audited. The audited "PII reveal" event becomes an **"unmasked export"** event. The audit viewer shows masked values; an unmasked audit export needs `agent/pii:export-unmasked`. Changed: §1 text, §3.0 diagram label and design implication, §3.5 text and module-status row, AG-13-43, BR-12, `AuditLog` category and action, US-10, §9 edge case, `agent/audit-log:reveal-pii` **withdrawn** (row kept), §10 enforcement, §11 PII and audit bullets, §12 audit lines, §13 Q7 (**decided**, struck through). Added: row `agent/pii:export-unmasked`. Same day (AG7-D10, the product owner, 5 Oct; replaces AG7-D7): masking and reveal removed. Personal data is never masked on screens, lists, search, exports, reports or the audit viewer; there are no reveal actions. `agent/audit-log:reveal-pii` and `agent/pii:export-unmasked` are marked **withdrawn — AG7-D10** (rows kept). The `UNMASKED_EXPORT` category and `EXPORT_UNMASKED` action are removed from `AuditLog`; exports are audited as ordinary export events. Changed: §1 text, §3.0 diagram label and design implication, §3.5 text and module-status row, AG-13-43, BR-12, `AuditLog` enums, US-10, §9 edge case (withdrawn), §10 enforcement, §11 PII and audit bullets, §12 audit line, §13 Q7. Kept: personal data never in system logs or traces; passport and financial numbers never in email, WhatsApp or notification content; secrets sanitised in audit payloads; internal-note client wall (`note:reveal-client`). | AG7-D7, AG7-D10 |
| 1.7 | 2026-10-03 | Consistency review fixes (3 Oct): §3.2 states that standard deadlines are registered directly with the Minder by any module, always on, with no firm set-up, and the Conductor drives only firm-designed reminders (AG-11-47, AG17-D70); the "skip if the case is closed" rule now excepts reminders on recorded dates such as permit expiry (AG-7-34, AG17-D63); AG-13-65 cites AG17-D55 and AG17-D70 (was AG17-D38); AG-13-66 notifies users holding `agent/case:assign` (was `agent/task:assign`); BR-20 no longer mentions an at-risk mark from overdue tasks; "My-Work" renamed "My Tasks" throughout (AG17-D61); open question 9 closed by AG17-D81 (target = users who can reassign cases; 2 days before and on the day; no further settings); named deferrals and demo wording moved to Release terms (AG17-D60); "Applied from AG-17" table added. | AG17-D55, AG17-D56, AG17-D60, AG17-D61, AG17-D63, AG17-D70, AG17-D81 |
| 1.6 | 2026-10-02 | AG-17 decisions applied: "My Tasks" is never filtered by the Individual / Corporate view and each task shows a type label (individual / corporate); tasks can be created from dated case items (owner + due date + link to the file), including standard deadlines registered with the Minder, and completing in either place completes both; when a standard deadline's owner is deactivated the task is created unassigned and the firm's reassign-capable users are notified; manager escalation of overdue tasks is now opt-in per firm, off by default. Changed: AG-13-5, AG-13-7, AG-13-62. New: AG-13-65, AG-13-66, BR-20. | AG17-D6, AG17-D10, AG17-D56, AG17-D57, AG17-D70 |
| 1.5 | 2026-10-02 | Applied AG17 terminology/consistency changes (safe set): separate corporate prospect / corporate case host types collapsed to prospect / case + client type; personal work list named "My Tasks"; AG-13-63 handover text corrected (only owned, dated LMIA work lives in tasks; checklist items move with the case). | AG17-D4, AG17-D61, AG17-D10 |
| 1.4 | 2026-10-01 | Label tidy: the staff-leaving section heading now cites AG-01 v1.4 (was v1.2). Requirements unchanged. | — |
| 1.3 | 2026-10-01 | Knock-on from AG-01 v1.3 (decisions revised by the product owner, 1 Oct): deleted users shown "(Deleted) Name" on past task assignments (AG-13-64, BR-19, edge case); all staff-leaving deferral markers and interim wording removed from AG-13-62, AG-13-63, §3.1, edge cases and the applied table. | AG1-D1, AG1-D13 |
| 1.2 | 2026-10-01 | Knock-on from AG-01 v1.2 (staff leaving): §3.1 and AG-13-1, AG-13-2 changed (assignee optional); AG-13-62 to AG-13-64 added; BR-15 changed; BR-19 added; entity and edge cases updated | AG1-D1, AG1-D4, AG1-D5, AG1-D6, AG1-D7, AG1-D13 |
| 1.1 | 2026-08-28 | Baseline — complete document v1.1 | — |

## D3 Closed questions

Every question of v1.20 §13 that is closed, superseded or decided, in the v1.20 numbering. Text is word for word (v1.20 lines 901–927): the struck question, the closing decision, and the original text where v1.20 kept it. Questions still open are in D7.

### D3.1 Pending from the AG-02 review — v1.20 lines 901–902

**Pending from the AG-02 review (20 Oct 2026) — settle in this epic's review:**
- ~~**AG02-P95 (open part) — Does the home-screen badge count each ownerless lead once?**~~ **Closed v1.20 — AG02-D21:** yes, once; a lead's "Call now" task is not counted again (AG-13-62). Original text: The decided part is applied (21 Oct): a task with context `LEAD` and no assignee is left out of the Unassigned task list and shows on the lead's row in Unassigned leads (AG-13-62, AG-2-13c). Still open: whether the home-screen badge of unassigned work (AG1-D7, AG-11-115) counts each ownerless lead once (and not its "Call now" task as well). No AG02-D decision says; settle with AG-11-115.

### D3.2 Founder decisions Q7 to Q9 — v1.20 lines 913–915

*v1.20 heading: "Genuinely open (need a founder decision)". Q6 under the same heading was closed on 14 Nov 2026 and sits in D3.7.*

- **Q7.** ~~**PII-reveal granularity.** Is `reveal-pii` a single firm-wide gate, or per-field-class (e.g. reveal contact vs reveal identity-document numbers)? Affects how granular the audit reveal-events are.~~ **Decided (AG7-D10): no masking or reveal; the question no longer applies.**
- **Q8.** ~~**Reminder/Timer live-channel scope for Release 1.**~~ **Closed v1.20 — AG13-D3:** the live start/stop timer and manual entry are both in Release 1 (AG-13-51). Original text: **Reminder/Timer live-channel scope for Release 1.** Email + in-app reminders ship; do we want a live **start/stop Timer** widget in Release 1, or manual-entry only? And which email transport for reminder delivery in the demo environment.
  - *Second half closed in v2.1 (17 Nov 2026), as already decided:* reminder emails go through AG-10's single send path (BR-22), delivered by the provider that SA-08 sets. There is no "demo environment" in Release 1 (AG17-D60). No rule changes.
- **Q9.** ~~**Overdue-escalation policy.**~~ **Superseded v1.13 — AG16-22:** overdue-task escalation is withdrawn; one Escalation switch, owned by AG-16 / AG-11, alerts users who can reassign cases for government deadlines and overdue Needs-you items only. *(Earlier text, kept as history:)* Escalation is **opt-in per firm, off by default** (AG17-D57, AG17-D70) — decided. **Closed by AG17-D81:** once a firm switches escalation on there are no further settings — the target is the firm's users who can reassign cases (`agent/case:assign`), alerted 2 days before a standard deadline and on the day (AG-16-32).

### D3.3 Questions added in v1.13 — v1.20 lines 917–920

**Open questions added in v1.13 (AG-16 review, 14 Oct 2026):**
- **Q10.** ~~**Who restores, and with which key** *(AG16-21)*.~~ **Closed v1.20 — AG16-104:** restoring uses the same key as deleting that kind of record; no new key. Original text: AG16-21 says the deleter, Owner and Admin restore notes and tasks. The note and task delete keys (§10) do not say who may restore someone else's deleted item, and no restore key exists. Not decided: reuse the delete key or add a restore key.
- **Q11.** ~~**Template due dates in working days** *(AG16-7)*.~~ **Closed v1.20 — AG13-D1:** template due dates count calendar days; a closed day moves the date earlier, never before the anchor day (AG-13-4). Original text: Task templates use `relativeDueDays` from an anchor event (AG-13-4). Not decided: whether these count calendar days (as today) or working days; AG-13-69 applies only where a due date is counted in working days back from a government date.
- **Q12.** ~~**Client-visible note: delete versus make internal** *(AG16-21(3))*.~~ **Closed v1.20 — AG13-D4:** the portal shows nothing; the activity log keeps the record; Undo applies for 30 days (AG-13-70). Original text: A deleted client-visible note leaves the portal at once. Not decided: whether the portal shows the client anything (for example "removed"), or nothing.

### D3.4 Questions added in v1.14 and on 18 Oct — v1.20 lines 922–927

**Open questions added in v1.14 (AG-16 review round 2, 17 Oct 2026); status at v1.15: Q13 and Q14 stay open, no writer default stated (AG16-55); Q15 and Q16 closed:**
- **Q13.** ~~**Who may assign a task made from an email** *(AG16-36)*.~~ **Closed v1.20 — AG13-D4:** the default assignment is exempt from `agent/task:assign`; choosing another assignee needs the key (AG-13-71). Original text: The default assignee is the email's owner, who may be someone other than the person clicking. Assigning to another user needs `agent/task:assign` (§10). Not decided: is the default assignment exempt from that key, so a Case Officer without it can still use Make task?
- **Q14.** ~~**Clearing "Remind me if no reply" by hand, and auto-replies** *(AG16-36)*.~~ **Closed v1.20 — AG13-D4:** "No reply needed" clears it in one click; automatic replies (`Auto-Submitted`) do not count as a reply (AG-13-72). Original text: The item clears only on a reply. Not decided: how a person clears it when no reply will come (for example a "Thanks" email), and whether an out-of-office auto-reply counts as a reply. AG-13-72 counts any inbound email on the thread.
- **Q15.** ~~**"Due in 2 days" for Make task**~~ **Closed v1.15 — AG16-61(5):** "Make task" is due in 2 working days on the closed days (AG-13-71). *(AG16-36)*. AG-13-71 counts 2 calendar days. Not decided: working days on the firm's closed days instead?
- **Q16.** ~~**"Waiting on us" threads with no owner and personal-mailbox threads**~~ **Closed v1.15 — AG16-55, AG16-67:** AG-13-68 lists whatever AG-10 marks Waiting on us, ownerless threads under "Unassigned"; AG16-67 extends it to personal-mailbox and WhatsApp threads. *(AG16-29)*. AG16-29 applies to firm-mailbox threads. AG-13-68 lists whatever AG-10 marks Waiting on us, and puts ownerless threads under "Unassigned". Confirm with AG-10.
- **Q17.** ~~**Which AG-13 notifications stay under "notify only when handed work"?** *(new 18 Oct — AG07-D6)* AG07-D6 lists four staff notifications: assigned to me, review requested from me, my review sent back, approval waiting. AG-13-61 also wires `note-mention` (someone @mentions me), `reminder-fired` (my own reminder) and the orphaned-deadline notice to people who can reassign cases (AG-13-66). The map does not say whether these are exceptions. Left as written. Simpler option: keep `reminder-fired` (the person set it) and the orphaned-deadline notice (a deadline would otherwise be missed), and show @mentions in the note and in My Tasks without a push. Owner: the product owner.~~ **Closed 18 Oct — AG07-D20(g):** kept — @mentions (`note-mention`), reminders a person set for themselves (`reminder-fired`), and the notice that "a deadline nobody is watching" (the orphaned-deadline notice, AG-13-66); "client messaged me" is kept in AG-10. Nothing in AG-13 changes.

### D3.5 Locked item 4 — note default visibility

- **Item 4 (v1.20 line 908).** **Note default visibility = `internal-only`.** *Proposed locked:* yes — safer default for a regulated firm; client-visible is the deliberate, audited exception.
  **Locked — BUILD-41 [D-9] (build plan v1.0 decisions, the product owner, 10–13 Nov):** "New notes are staff-only by default (the product owner: "Confirm")". Home: AG-13 (BR-4, §13 item 4). Making a note client-visible is a deliberate, audited action. Portal reads return only client-visible notes and timeline items, filtered on the server. Confirms BR-4 as written. Source: `FINAL-SuperAdmin-FR/TEMPLATE-MAP-working_2026-10-10.md:1415`. v1.20 itself still says "Proposed locked"; BUILD-41 was not in the v1.20 decisions table and was added to D1.1 in v2.1.

### D3.6 Closed before v1.20; the question text is not in v1.20

The change log (D2.2) records these closures. v1.20 does not carry the question text, so only the record is kept here.

| Item | Closed by | Record |
|---|---|---|
| Q18 — the anchor of a task template linked to a Service on a firm-service case (added 25 Oct, row 1.18 "money slice + AG-05 review") | MS-D24 (25 Oct): anchored to the case open date (AG-13-4) | D2.2 row 1.18 "MS-D24 and writer follow-ups": "§13 Q18 removed"; D1.1 row MS-D24 |
| AG02-P30, AG02-P31, AG02-P94, AG02-P96 (pending block from the AG-02 review) | AG02-D1 / AG02-D13 (P30), AG02-D10(10) (P31), AG02-D14(5) (P94), AG02-D0 S1 (P96) | D2.2 row 1.17: "Pending block: AG02-P30, P31, P94, P96 closed"; D1.1 AG-02 rows |
| Open item in AG-13-67: what an assignee sees of a task whose parent record they cannot see | SA6-D6 (7 Oct): the assignee sees the task and its title; the parent shows "restricted" | D2.2 rows 1.10 and 1.11 |
| Audit visibility flagged in v1.9; "unassigned task attached to nothing" | SA6-D11 (audit log firm-wide for holders of `agent/audit:read`); SA6-D6 (unassigned tasks visible to holders of `agent/task:view.all` and `agent/task:assign`) | D2.2 row 1.10 |
| When a reminder email is "of a case" | Resolved 25 Oct (AG-10-89 rule 1); then removed by CC-8 (26 Oct): a client reminder is never copied | D2.2 rows 1.18 and 1.19 |

### D3.7 Q6 — audit tamper-evidence, retention floor, archival target — v1.20 line 912

- **Q6.** **Audit tamper-evidence mechanism & cost.** Hash-chain (lightweight, in-DB) vs signed/append-only external store (stronger, heavier). Demo can ship the hash-chain; production-grade evidentiary standard is a decision. Also: the **retention floor** (how many years) and archival target.
  **Closed 14 Nov 2026 — "Closed under existing decisions (no new ID)", rulings queue of build plan v1.1, item 21:** "AG-13 §13 Q6: the hash chain and write-once anchor are built (SA-11); the log is kept 7 years (SA-11-14)." Source: `FINAL-SuperAdmin-FR/TEMPLATE-MAP-working_2026-10-10.md:1428`. The entry has no BUILD number of its own; it sits in the section "Rulings queue of build plan v1.1 — decisions (the product owner, 14 Nov)" (`MAP:1424`). Applied to AG-13 in v2.1 (AG-13-42, AG-13-45).

The existing decisions behind the closure, as found on 16 Nov 2026:

| Part of Q6 | What was found | Source |
|---|---|---|
| Mechanism: hash chain or external signed store | The hash chain, the verify job and off-site WORM anchoring are built and kept under the 12 Oct "built stays" rule (SA11-D1, R13 code check). R13 as first written parked the hash chain and the sealed off-site copies. No external timestamp until a customer asks (SA-11 §13 Q5). | `MAP:441` (R13); `FINAL-SuperAdmin-FR/SA-11-audit-compliance-and-data-governance_v2.18_2026-11-16.md:85` (SA11-D1), `:470` (SA-11-4), `:881` (Q5); `COVERAGE_v1.4_2026-11-16.md:1239-1240` (AG-13-41, AG-13-42 "Built") |
| Retention floor (how many years) | The whole activity log is kept 7 years, one number, firm entries included. There is no firm setting to shorten or lengthen it (R9-pass ruling 3, SA11-D11, SA-11-14). | `MAP:582` (ruling 3); SA-11 v2.18 `:95` (SA11-D11), `:483` (SA-11-14) |
| Archival target | Nothing in the product deletes an audit entry in Release 1 (R13, ruling 3, SA-11-14). No decision names an archival target for AG-13. | `MAP:441`, `MAP:582`; SA-11 v2.18 `:483` |
| Build plan | "Q6 built plus SA-11-14" | `BUILD-PLAN_v1.2_2026-11-15.md:358` |

SA-11's cross-epic row SA11-X4 (SA-11 v2.18 `:133`) was applied to AG-13 in v2.1: the retention text is "Your activity log is kept for 7 years for security.", with no firm setting. The v1.20 text it replaced is in D4.7.

## D4 Withdrawn items

Everything v1.20 marks withdrawn, superseded, retired or renamed. For each: what it was, the decision that removed it, and what replaced it. IDs stay reserved and are not reused.

### D4.1 Withdrawn requirement AG-13-7 — v1.20 line 461, word for word

- **AG-13-7** *(Withdrawn v1.13 — AG16-22)* ~~**Overdue escalation** rule → Notification to assignee's manager (RNA escalation pattern). **Opt-in per firm and OFF by default**: the firm switches it on once in its settings (AG-16) and can switch it off again. While off, no manager is notified of overdue tasks; the assignee is simply reminded as usual. The platform SHALL NOT escalate on a firm's staff unless the firm has chosen it.~~ **Replaced by:** an overdue task SHALL remind its assignee; no task escalation to a "manager" and no firm rule builder exist. A task linked to a government deadline is covered by the deadline alert (AG-16 / AG-11, AG16-22), so the same overdue task never raises two alerts.

| What it was | Removed by | Replaced by |
|---|---|---|
| Overdue-task escalation to the assignee's manager. v1.6 (AG17-D57, AG17-D70) made it opt-in per firm, off by default. | AG16-22 (the product owner, 14 Oct; v1.13). AG17-D57 is superseded. | An overdue task reminds its assignee. No task escalation to a "manager" and no firm rule builder exist. The "Overdue by person" list on the team view (AG-13-68). A task linked to a government deadline is covered by the deadline alert (AG-16 / AG-11). |

### D4.2 Withdrawn business rule BR-20 — v1.20 line 628, word for word

- **BR-20 (Withdrawn v1.13 — AG16-22).** ~~Escalation is opt-in. Overdue-task escalation to managers (AG-13-7) is off unless the firm switches it on in settings.~~ No overdue-task escalation to a manager exists; an overdue task reminds its assignee only (AG-13-7 replacement, AG-13-68).

| What it was | Removed by | Replaced by |
|---|---|---|
| "Escalation is opt-in" (added v1.6). v1.7 removed its mention of an at-risk mark from overdue tasks. | AG16-22 (v1.13) | No overdue-task escalation to a manager exists; an overdue task reminds its assignee only (AG-13-7 replacement, AG-13-68). |

### D4.3 Withdrawn and retired permission keys — v1.20 lines 807, 810–811

Rows 810 and 811 of the v1.20 permissions table, word for word:

| Permission Key | Status | Description |
|---|---|---|
| `agent/audit-log:reveal-pii` | ~~NEW~~ **withdrawn — AG7-D10** | No reveal step anywhere; personal data is never masked |
| `agent/pii:export-unmasked` | ~~NEW v1.8 (AG7-D7)~~ **withdrawn — AG7-D10** | No masked or unmasked export variants; exports are governed by the existing export permissions and audited |

| Key | What it was | Removed by | Replaced by |
|---|---|---|---|
| `agent/audit-log:reveal-pii` | A proposed new key for an audited "PII reveal" step. Withdrawn in v1.8 (AG7-D7), row kept. | AG7-D7 (5 Oct), then AG7-D10 (5 Oct, replaces AG7-D7) | Nothing. No reveal step anywhere; personal data is never masked. |
| `agent/pii:export-unmasked` | Added v1.8 (AG7-D7): a platform-wide key for an unmasked export, owned by SA-06's catalogue. | AG7-D10 (5 Oct, same day) | Nothing. No masked or unmasked export variants; exports are governed by the existing export permissions and audited. |
| `agent/note:view.all` | A key in the code. | SA6-D10 (v1.12, 7 Oct): retired | Nothing. Notes follow their parent's visibility, with no separate see-all key. |

### D4.4 Renamed permission keys (old → new) — v1.20 lines 793–817 and change-log rows 1.7, 1.10, 1.12

| Old key | New key | Version and decision |
|---|---|---|
| `agent/task:list` | `agent/task:view.own` | v1.10 — SA6-D10 |
| `agent/task-all:list` | `agent/task:view.all` (seeded on all six starter roles) | v1.10 — SA6-D10 |
| `agent/audit-log:list`; also AG-16's `agent/settings/audit:list` | `agent/audit:read` (the two are merged) | v1.10 — SA6-D10 |
| `agent/note:write` (single code key) | `agent/note:create`, `agent/note:edit`, `agent/note:delete` | v1.10 — SA6-D10 |
| `agent/note:reveal-client` | `agent/note:share-with-client` | v1.12 — SA6-D10 |
| `agent/time-and-activity:list` / `:show` | `agent/time-entry:view.own` | v1.12 — SA6-D10 |
| (none; new) | `agent/time-entry:view.all` | v1.12 — SA6-D10 |
| `agent/time-and-activity:create` | `agent/time-entry:create` | v1.12 |
| `agent/time-and-activity:edit` | `agent/time-entry:edit` | v1.12 |
| `agent/time-and-activity:delete` | `agent/time-entry:delete` | v1.12 |
| `agent/time-and-activity/type:list` / `:create` / `:edit` / `:delete` | `agent/activity-type:manage` | v1.12 — SA6-D10 |
| `agent/prospect:view-all`, `agent/case:view-all` (as named in text) | `agent/prospect:view.all`, `agent/case:view.all` | v1.10 (dotted keys) |
| `agent/task:assign` as the key whose holders AG-13-66 notifies | `agent/case:assign` | v1.7 (consistency review, 3 Oct) |

Not renamed: `system/audit-log:list` (Super Admin) is not in SA-06 Appendix B and is unchanged (row 1.10).

The v1.20 "Honesty note" on the old key names (line 793), word for word:

> **Honesty note.** Today the codebase defines: `agent/task:list | create | edit | delete` (the list key is now `agent/task:view.own`), `agent/task-all:list` (now `agent/task:view.all`); `agent/note:list | create | edit | delete` (the code catalogue carries a single `agent/note:write`, replaced by `create`, `edit` and `delete`) (**but** `edit`/`delete` code paths don't firm-scope — a gap, not a permission); `agent/reminder:list | delete` (**no create** — reminders are Conductor-only today); `agent/audit-log:list` (tenant; now `agent/audit:read`) + `system/audit-log:list` (Super Admin); `agent/time-and-activity:list | show | create | edit | delete` + `agent/time-and-activity/type:list | create | edit | delete` (now `agent/time-entry:*` and `agent/activity-type:manage`, v1.12). Keys marked **NEW** below do not exist yet.

### D4.5 Withdrawn notification, persona job, narrative and edge case — overdue escalation and unmasked export

| v1.20 line | What it was (word for word) | Removed by | Replaced by |
|---|---|---|---|
| 279 (§2, Case Manager / Team Lead job) | ~~"If my firm has switched escalation on, I want overdue work to escalate to me automatically."~~ *(withdrawn v1.13 — AG16-22; the Owner checks the "Overdue by person" list on the team view, AG-13-68)* | AG16-22 (v1.13) | The Owner checks the "Overdue by person" list on the team view (AG-13-68). |
| 320 (§3.1, world-class behaviour) | ~~**Overdue escalation (opt-in).** Where the firm has switched it on, a configurable rule escalates overdue/high-priority tasks to the assignee's manager via Notification.~~ *(Withdrawn v1.13 — AG16-22.)* **Overdue tasks remind the assignee; they are not pushed to others.** An **"Overdue by person"** list on the team view lets the Owner check anytime (AG-13-68). Push alerts to others are only for government deadlines and overdue Needs-you items (AG-16 / AG-11). | AG16-22 (v1.13) | The text after the struck sentence on the same line. |
| 876 (§12, NEW list, tasks) | ~~overdue escalation (opt-in, off by default)~~ *(withdrawn v1.13 — AG16-22)* | AG16-22 (v1.13) | None. Full line in D8.2. |
| 882 (§12, NEW list, notification wiring) | **Notification wiring** for task-assigned, note-mention, reminder-fired, ~~overdue-escalation (opt-in)~~ *(withdrawn v1.13 — AG16-22)* (+ per-user preferences, no firm matrix — AG16-14). | AG16-22 (v1.13); AG16-14 for the firm matrix | Notification wiring for task-assigned, note-mention, reminder-fired and orphaned-deadline (AG-13-61); each person's own settings, no firm matrix. Full line in D8.2. |
| 781 (§9 edge case) | **Unmasked export without permission** *(withdrawn v1.8 — AG7-D10)* | AG7-D10 (v1.8) | None. There is no unmasked export. |
| 141 (Applied from AG-17) | AG17-D55 / D70: ~~escalation is opt-in~~ *(escalation part superseded v1.13 — AG16-22)* | AG16-22 | Full row in D1.2. |
| 143 (Applied from AG-17) | AG17-D57: ~~Overdue-task escalation to managers is opt-in per firm, off by default~~ *(superseded v1.13 — AG16-22)* | AG16-22 | Full row in D1.2. |
| 146 (Applied from AG-17) | AG17-D81: when escalation is on there are no further settings *(the escalation rule now lives in AG-16 / AG-11 — AG16-22)* | AG16-22 | One Escalation switch, owned by AG-16 / AG-11 (D3 Q9). Full row in D1.2. |

### D4.6 Replaced rules, data and wording recorded in the change log

The change log (D2.2) is the full record. This table lists each replaced item once.

| What it was | Removed or replaced by | What replaced it | Change-log row |
|---|---|---|---|
| Masking of restricted fields in lists, search, exports, notifications, reports and logs; the audited "PII reveal" event, then the "unmasked export" event; the `UNMASKED_EXPORT` category and `EXPORT_UNMASKED` action on `AuditLog` | AG7-D7 (5 Oct), replaced the same day by AG7-D10 | Personal data is never masked; no reveal actions; exports are audited as ordinary export events (AG-13-43, BR-12, US-10) | 1.8 |
| BR-22 copy part: "When it belongs to a case [...] it is a client-facing email of that case: one email, Cc the case's active copy list, with the footer", and the "of a case" test for reminders; in AG-13-10: "when it belongs to a case, SHALL be copied to the case's copy list" | CC-8 (26 Oct; home AG-10-89) | A reminder emailed to the client is a system email: to the client only, no Cc, on a case or not (BR-22, AG-13-10, US-3) | 1.18, 1.19 |
| Re-pointing of a lead's or prospect's items at conversion (via `updateMany`) | AG02-D10(6), AG02-D14(5) (20 Oct) | Items attach to the person (`entityType = party`) with a context tag (`contextType` LEAD / PROSPECT / CASE, `contextId`); nothing is re-pointed | 1.17 |
| Visibility of a note or task on a prospect "follows the prospect" (SA6-D6(b), AG-2-64) | AG02-D14(5) (20 Oct) | Items on a person follow AG-7-90 (AG-13-67, BR-21) | 1.17 |
| "Speed-to-lead" wording | AG02-D7(2), AG02-D9(4) | The "Call now" task, given as an example | 1.17 |
| Firm notification matrix | AG16-14 (14 Oct) | Each person's own settings decide the channel (AG-13-61) | 1.13 |
| "Make task" due in 2 calendar days | AG16-61(5) (17 Oct) | Due in 2 working days, on the case office's closed days (AG-13-71) | 1.15 |
| "Remind me if no reply": any inbound email on the thread counts as a reply | AG13-D4 (14 Nov) | Automatic replies (`Auto-Submitted`) do not count; "No reply needed" clears it (AG-13-72) | 1.20 |
| Persona "Case Officer / Paralegal"; Watcher role | AG07-D12 (18 Oct) | "Case Officer"; no Watcher or Paralegal role | 1.16 |
| Role name "Manager"; "firm admin" | SA6-D5 (7 Oct) | "Case Manager"; "Admin" / "holder of `agent/audit:read`" | 1.10 |
| "My-Work" | AG17-D61 | "My Tasks" | 1.5, 1.7 |
| Separate corporate prospect / corporate case host types | AG17-D4 | prospect / case + client type | 1.5 |
| AG-13-65 cited AG17-D38 | Consistency review (3 Oct) | AG-13-65 cites AG17-D55 and AG17-D70 | 1.7 |
| Staff-leaving deferral markers and interim wording (AG-13-62, AG-13-63, §3.1, edge cases) | AG1-D13 (1 Oct) | Nothing is deferred | 1.3 |

### D4.7 Replaced in v2.1

Text of v2.0 (the same as v1.20) that v2.1 replaced. It is kept here as history only.

| What it was | Removed or replaced by | What replaced it | Change-log row |
|---|---|---|---|
| AG-13-45 "Retention: keep, then archive, never purge silently": "Audit rows are retained for a configurable minimum. The minimum is policy-driven and is multi-year for a regulated firm. Retention is configurable per tenant, above a floor that the platform enforces. A firm cannot set it below the floor. Expired rows are archived to cold storage. They are never silently purged. Archival preserves the hash chain." Also its tests (a value above the floor is saved; a value below the floor is denied; expired rows are archived to cold storage) and its edge case "Attempt to set retention below the floor → denied" (v1.20 lines 404, 494, 780) | R9-pass ruling 3 (12 Oct), SA11-D11, SA11-X4 | The whole audit log is kept 7 years; no firm setting; nothing deletes an entry; home SA-11-14 (AG-13-45) | 2.1 |
| BR-13 "Audit retention floor": "Retention is configurable per tenant above a minimum that the platform enforces. Expired rows are archived, never silently purged. Archival preserves the chain." (v1.20 line 621) | R9-pass ruling 3, SA11-D11, SA11-X4 | BR-13 "Audit log keep period" | 2.1 |
| AG-13-42 rule "Archival preserves the chain (AG-13-45)"; C3.10 "the audit retention floor and override" in firm configuration; C5.2 "Archival to cold storage keeps the hot table bounded"; C5.3 "There is a retention floor and no silent purge" | R9-pass ruling 3, SA11-D11, SA11-X4 | Removed, or replaced by the 7-year rule (C5.3) | 2.1 |
| AG-13-42 rule "Open (Q6): the tamper-evidence mechanism and its cost [...] the production-grade evidentiary standard is not decided"; "Retention floor: not decided. Archival target: not decided" in AG-13-45 | Rulings queue of build plan v1.1, item 21 (14 Nov) | Q6 closed (D3.7) | 2.1 |
| AG-13-10 rule 8: "This holds for any creator, AG-13-11 included." AG-13-11 rule 6: "A reminder the Conductor creates follows every other card of this chapter: the client-email rule and BR-22 (AG-13-10) [...]". AG-13-11 Safety: "A client email from a Conductor reminder uses AG-10's single send path and consent gate, with no Cc (BR-22, AG-13-10)." AG-13-11 test: "Given that reminder has recipient scope Client and channel Email, when it fires, then Client B gets one email through the AG-10 send path with no Cc." BR-22 opening: "A reminder emailed to the client (recipient scope Client or Both, channel Email or Both) is sent through [...]" | AG13-D5 (17 Nov) | Only a reminder that a person creates may have the client as a recipient; a reminder from the Conductor or the Minder goes to staff only (AG-13-10, AG-13-11, BR-22) | 2.1 (in place, 17 Nov) |
| "Soft-archive" as the name of a bulk task delete: "Bulk task delete is a soft archive with an audit entry" (BR-14, AG-13-6, AG-13-70, the `agent/task:bulk` row) | Plan D-24 (14 Nov), wording only | "A bulk delete of tasks goes to Recently deleted like any other delete" | 2.1 |
| `Reminder.isDisabled`: "Disabled (`isDisabled`: yes/no)" in C3.5 and in AG-13-16 field 7, with "cancel or disable" in AG-13-16, AG-13-10 field 6, C2.2, A3 and the Chapter 5 opening (v1.20 lines 654–658, 676) | AG13-D13(4) (17 Nov) | One action for a person, Cancel, which ends the whole series. The reminder has no disabled flag. "Disabling" means switching off an automation rule in AG-11, which cancels the pending reminders of that rule (AG-13-16) | 2.1 |
| The "business-hours only" reminder: "A "business-hours only" reminder does not fire at 3am." (AG-13-10 rule 10; v1.20 line 342), and "business-hours checks" in BR-3 (v1.20 line 611) | AG16-14 (14 Oct); AG-10-8 (a message a staff member writes is never held); AG13-D8(1) | AG-13 has no business-hours option for reminders (AG-13-10 field 13). BR-3 keeps the time-zone rule | 2.1 |
| "Method and path" on an audit entry: "Each entry holds the actor, the target entity, the timestamp, the IP, the user agent and the HTTP context (method and path)." (AG-13-40 rule 2); "method (`method?`: text) and path (`path?`: text)" (AG-13-40 field 7, C3.8); "the method and path" (AG-13-40 test); "with which HTTP method and path" (A2 `audit-entry`) | AG13-D14(2) (17 Nov; applied on the product owner's standing instruction; approved by the product owner on review, 17 Nov) | The fields of an entry follow SA-11-2; the user agent stays; method and path are withdrawn | 2.1 |
| The firm chain badge and the Owner alert: "A broken link is surfaced to the Owner and the Super Admin, with the affected row." and "The integrity status is shown as a chain-verified badge with the last-verified timestamp." (AG-13-42 rules 3 and 4, fields 1, 8, 9 and 11; C7.9 US-9; A2 `hash-chain`; Chapter 7 screens and opening; A3) | AG13-D14(4) (17 Nov; approved by the product owner on review, 17 Nov) | A broken link raises the platform alarm `audit.chain_integrity_failure` and the Super Admin console banner (SA-11-6). The firm Owner is not alerted and no firm badge is shown | 2.1 |
| General view logging: "including who viewed sensitive data" (AG-13-40 field 2; A1 jobs table); the action `VIEW` (AG-13-40 field 7, C3.8) | AG13-D14(8) (17 Nov; approved by the product owner on review, 17 Nov) | Views are logged only for document access and download and for exports (SA-11, built catalogue). No general view logging | 2.1 |
| The annotating correction: "A correction is a new row: a reversing or annotating entry. It is never an edit." (AG-13-41 rule 3); "A new entry is added that reverses or annotates the first one." (AG-13-41 example); "A correction is a new reversing row." (BR-10) | AG13-D14(6) (17 Nov; approved by the product owner on review, 17 Nov) | An entry is never edited. A correction to a record is a new action that writes its own entry. There is no separate annotate feature | 2.1 |
| The platform audit read key `system/audit-log:list` in AG-13 (AG-13-44 rule 1, field 8, test; C4.1; A3), and the statements that AG-13 decides the IP address (AG-13-44 gap line; `agent/audit-ip:reveal`) | AG13-D14(1) (17 Nov; approved by the product owner on review, 17 Nov) | The platform read key and the IP address rules are SA-11's (SA11-D16). AG-13 names no key and decides no IP reveal or masking | 2.1 |

## D5 Where did it go?

Every part of v1.20 and its place in v2.0. The chapter of each card comes from the v2.0 chapter list. Rows in D5.4 and D5.5 marked "by subject" were placed by the subject of the story or bullet, because v1.20 names no requirement there.

### D5.1 v1.20 sections → v2.0 parts

| v1.20 lines | v1.20 section | v2.0 place |
|---|---|---|
| 1–28 | Document control and change log | D2; a new short control block at the top |
| 29–91 | Decisions that change this epic | D1.1 |
| 92–158 | Module title; six "Applied from" decision tables | D1.2 |
| 159–177 | Module Index | Dropped (D6); replaced by the v2.0 contents |
| 178–251 | Visual overview: A the cross-cutting subsystem, B task lifecycle, C audit model | Part A (overview); B also C2; C also Chapter 7 |
| 252–269 | §1 Purpose and goal | Part A |
| 270–288 | §2 Users and jobs | Part A (users); the withdrawn manager job is in D4.5 |
| 289–292 | §3 Functional design, opening | Part B |
| 293–303 | §3.0 The attach model | Chapter 1 |
| 304–326 | §3.1 Tasks | Chapter 2; Unassigned tasks (line 315) Chapter 3; tasks from dated case items (line 314) Chapter 9; withdrawn escalation bullet (line 320) D4.5 |
| 327–349 | §3.2 Reminders | Chapter 5 |
| 350–373 | §3.3 Notes | Chapter 4 |
| 374–392 | §3.4 Activity / Timeline | Chapter 6 |
| 393–414 | §3.5 Audit log | Chapter 7 |
| 415–424 | §3.6 Timer | Chapter 8 |
| 425–437 | §3.7 Consolidating the four activity modules | D8.1 (full text); the current rule in C6 |
| 438–449 | §3.8 The Conductor interface | Chapter 9 |
| 450–524 | §4 Requirement rows AG-13-1 … AG-13-73 | Build cards in Chapters 1–9 (D5.2); AG-13-7 in D4.1 |
| 525–606 | Build cards AG-13-68, AG-13-71, AG-13-72 | Chapter 9 (AG-13-68, AG-13-71); Chapter 5 (AG-13-72) |
| 607–633 | §5 Business rules BR-1 … BR-22 | C1 (D5.3) |
| 634–668 | §6 States and lifecycle | C2; field 6 of the cards |
| 669–684 | §7 Key entities and fields | C3; field 7 of the cards |
| 685–752 | §8 User stories US-1 … US-15 | C7; field 11 of the cards (D5.4) |
| 753–788 | §9 Edge cases and validations | Field 12 of the cards (D5.5); validation doctrine C5 |
| 789–823 | §10 Permissions | C4; withdrawn, retired and renamed keys D4.3 and D4.4 |
| 824–849 | §11 Scalability, security, performance | C5 |
| 850–898 | §12 What exists today vs NEW vs CHANGED | C6 (what is built today); the v1.20 text in full D8.2 |
| 899–935 | §13 Open questions / founder decisions | D3 (closed), D7 (open) (D5.6) |

### D5.2 Requirement IDs → chapter and card (49 IDs: 48 cards, 1 withdrawn)

| ID | v1.20 subject | v1.20 line | v2.0 place |
|---|---|---|---|
| AG-13-1 | Create a task on any record | 455 | Chapter 2 (Tasks), card AG-13-1 |
| AG-13-2 | Assign or reassign a task | 456 | Chapter 2 (Tasks), card AG-13-2 |
| AG-13-3 | Subtasks / checklist | 457 | Chapter 2 (Tasks), card AG-13-3 |
| AG-13-4 | Task templates | 458 | Chapter 2 (Tasks), card AG-13-4 |
| AG-13-5 | My Tasks | 459 | Chapter 2 (Tasks), card AG-13-5 |
| AG-13-6 | Bulk actions | 460 | Chapter 2 (Tasks), card AG-13-6 |
| AG-13-7 | Overdue escalation | 461 | Withdrawn (AG16-22) — D4.1; no card |
| AG-13-8 | Complete and reopen a task | 462 | Chapter 2 (Tasks), card AG-13-8 |
| AG-13-10 | User-created ad-hoc reminders | 465 | Chapter 5 (Reminders), card AG-13-10 |
| AG-13-11 | Conductor-driven reminders | 466 | Chapter 5 (Reminders), card AG-13-11 |
| AG-13-12 | Recurrence | 467 | Chapter 5 (Reminders), card AG-13-12 |
| AG-13-13 | Snooze | 468 | Chapter 5 (Reminders), card AG-13-13 |
| AG-13-14 | Skip-if-stale | 469 | Chapter 5 (Reminders), card AG-13-14 |
| AG-13-15 | Per-recipient daily delivery dedup | 470 | Chapter 5 (Reminders), card AG-13-15 |
| AG-13-16 | Cancel / disable a reminder | 471 | Chapter 5 (Reminders), card AG-13-16 |
| AG-13-20 | Create a note; rich text | 474 | Chapter 4 (Notes), card AG-13-20 |
| AG-13-21 | Visibility flag: internal-only or client-visible | 475 | Chapter 4 (Notes), card AG-13-21 |
| AG-13-22 | @mention | 476 | Chapter 4 (Notes), card AG-13-22 |
| AG-13-23 | Pin / unpin a note | 477 | Chapter 4 (Notes), card AG-13-23 |
| AG-13-24 | Edit / delete a note, firm-scoped | 478 | Chapter 4 (Notes), card AG-13-24 |
| AG-13-25 | Unify the legacy note controllers | 479 | Chapter 4 (Notes), card AG-13-25 |
| AG-13-30 | Unified per-entity timeline | 482 | Chapter 6 (Timeline), card AG-13-30 |
| AG-13-31 | Composite keyset cursor | 483 | Chapter 6 (Timeline), card AG-13-31 |
| AG-13-32 | Typed filtering | 484 | Chapter 6 (Timeline), card AG-13-32 |
| AG-13-33 | Visibility-aware portal timeline | 485 | Chapter 6 (Timeline), card AG-13-33 |
| AG-13-34 | Config-extensible source registry | 486 | Chapter 6 (Timeline), card AG-13-34 |
| AG-13-40 | Auto-capture | 489 | Chapter 7 (Audit log), card AG-13-40 |
| AG-13-41 | Append-only at the database | 490 | Chapter 7 (Audit log), card AG-13-41 |
| AG-13-42 | Tamper-evident hash chain | 491 | Chapter 7 (Audit log), card AG-13-42 |
| AG-13-43 | Export logged | 492 | Chapter 7 (Audit log), card AG-13-43 |
| AG-13-44 | Two read planes | 493 | Chapter 7 (Audit log), card AG-13-44 |
| AG-13-45 | Retention policy | 494 | Chapter 7 (Audit log), card AG-13-45 (rule replaced in v2.1: kept 7 years, home SA-11-14; D4.7) |
| AG-13-50 | Capture billable / non-billable effort | 497 | Chapter 8 (Time entries and the timer), card AG-13-50 |
| AG-13-51 | Start/stop live timer | 498 | Chapter 8 (Time entries and the timer), card AG-13-51 |
| AG-13-52 | Flow to AG-6 billing | 499 | Chapter 8 (Time entries and the timer), card AG-13-52 |
| AG-13-60 | Conductor interface | 502 | Chapter 9 (Hand-offs with other modules), card AG-13-60 |
| AG-13-61 | Notification wiring | 503 | Chapter 9 (Hand-offs with other modules), card AG-13-61 |
| AG-13-62 | Unassigned task list / filter | 506 | Chapter 3 (Tasks with no owner, and staff who leave), card AG-13-62 |
| AG-13-63 | Task handover | 507 | Chapter 3 (Tasks with no owner, and staff who leave), card AG-13-63 |
| AG-13-64 | Deactivated users | 508 | Chapter 3 (Tasks with no owner, and staff who leave), card AG-13-64 |
| AG-13-65 | Tasks from dated case items | 511 | Chapter 9 (Hand-offs with other modules), card AG-13-65 |
| AG-13-66 | Orphaned standard deadlines | 512 | Chapter 9 (Hand-offs with other modules), card AG-13-66 |
| AG-13-67 | Visibility of tasks, reminders, notes and time entries | 513 | Chapter 1 (Shared rules), card AG-13-67 |
| AG-13-68 | "Overdue by person" | 517; card 529 | Chapter 9 (Hand-offs with other modules), card AG-13-68 |
| AG-13-69 | Due dates in working days | 518 | Chapter 2 (Tasks), card AG-13-69 |
| AG-13-70 | Deleting notes and tasks | 519 | Chapter 1 (Shared rules), card AG-13-70 |
| AG-13-71 | Task from an email | 521; card 556 | Chapter 9 (Hand-offs with other modules), card AG-13-71 |
| AG-13-72 | "Remind me if no reply" | 522; card 581 | Chapter 5 (Reminders), card AG-13-72 |
| AG-13-73 | Money and signing items on the home screen (pointer only) | 523 | Chapter 9 (Hand-offs with other modules), card AG-13-73 |

### D5.3 Business rules → C1

| ID | v1.20 name | v1.20 line | v2.0 place |
|---|---|---|---|
| BR-1 | Polymorphic attach | 609 | C1 BR-1 |
| BR-2 | Tenant isolation — every row, every path | 610 | C1 BR-2 |
| BR-3 | Timezone correctness | 611 | C1 BR-3 |
| BR-4 | Note visibility wall | 612 | C1 BR-4 |
| BR-5 | Task completion gating | 613 | C1 BR-5 |
| BR-6 | Template idempotency | 614 | C1 BR-6 |
| BR-7 | Reminder single-record, dual-creator | 615 | C1 BR-7 |
| BR-8 | Reminder relevance & dedup | 616 | C1 BR-8 |
| BR-9 | Snooze | 617 | C1 BR-9 |
| BR-10 | Audit append-only | 618 | C1 BR-10 |
| BR-11 | Audit integrity | 619 | C1 BR-11 |
| BR-12 | An export is auditable | 620 | C1 BR-12 |
| BR-13 | Audit retention floor | 621 | C1 BR-13, now named "Audit log keep period" (text replaced in v2.1; D4.7) |
| BR-14 | Bulk safety | 622 | C1 BR-14 |
| BR-15 | Mention scope | 623 | C1 BR-15 |
| BR-16 | Timeline is a read projection | 624 | C1 BR-16 |
| BR-17 | Timer is distinct | 625 | C1 BR-17 |
| BR-18 | Conductor boundary | 626 | C1 BR-18 |
| BR-19 | Assignee is optional; never a deactivated or suspended user | 627 | C1 BR-19 |
| BR-20 | Withdrawn v1.13 — AG16-22 (was: escalation is opt-in) | 628 | Withdrawn — D4.2; the current sentence (an overdue task reminds its assignee only) stays under the ID in C1 |
| BR-21 | Attached records follow their parent | 629 | C1 BR-21 |
| BR-22 | A client reminder email goes through AG-10 and is never copied; staff notices are not client emails | 630 | C1 BR-22 |

### D5.4 User stories → C7 and card field 11

| ID | v1.20 title | v1.20 lines | v2.0 place | Tie to the card |
|---|---|---|---|---|
| US-1 | Case officer: a checklist materialises with correct due dates | 689–692 | C7 US-1; field 11 of AG-13-4; also AG-13-5 (visible in My Tasks) | by subject |
| US-2 | Officer: a parent task gates on its required subtasks | 694–696 | C7 US-2; field 11 of AG-13-3, AG-13-8 | by subject |
| US-3 | Rep: an ad-hoc reminder fires at the right local time | 698–702 | C7 US-3; field 11 of AG-13-10; AG-13-12 (the recurring case); C1 BR-22 (the copy test) | change-log rows 1.18 and 1.19 tie the copy test to AG-13-10 and BR-22; the rest by subject |
| US-4 | Officer: snooze a deadline reminder | 704–705 | C7 US-4; field 11 of AG-13-13 | by subject |
| US-5 | Officer: internal note never leaks to the client | 707–710 | C7 US-5; field 11 of AG-13-21; also AG-13-33 (portal timeline) | by subject |
| US-6 | Officer: @mention loops in the RCIC | 712–713 | C7 US-6; field 11 of AG-13-22 | by subject |
| US-7 | Case Manager: reassign overdue work in bulk | 715–716 | C7 US-7; field 11 of AG-13-6 | stated in v1.20 line 157 ("bulk reassign (AG-13-6, US-7)") |
| US-8 | Anyone: the timeline reconstructs the whole story, paginated | 718–720 | C7 US-8; field 11 of AG-13-30, AG-13-31, AG-13-32 | by subject |
| US-9 | Owner: the audit log is provably unaltered | 722–725 | C7 US-9; field 11 of AG-13-41, AG-13-42 | by subject |
| US-10 | Compliance: an export is itself logged | 727–728 | C7 US-10; field 11 of AG-13-43 | change-log row 1.8 changes AG-13-43 and US-10 together |
| US-11 | Admin vs Super Admin read planes | 730–732 | C7 US-11; field 11 of AG-13-44 | by subject |
| US-12 | Billing: a timer entry flows to the invoice | 734–735 | C7 US-12; field 11 of AG-13-50, AG-13-52 | by subject |
| US-13 | Conductor drives, AG-13 records (no duplication) | 737–738 | C7 US-13; field 11 of AG-13-60 | by subject |
| US-14 | Case Manager: a suspended owner's deadline still reaches someone | 740–742 | C7 US-14; field 11 of AG-13-66, AG-13-2, AG-13-64 | v1.20 names AG01-30(1), AG01-29(3) and AG-13-2 (lines 740–742) |
| US-15 | Services, hourly time and home-screen pointers | 744–749 | C7 US-15; field 11 of AG-13-4, AG-13-50, AG-13-52, AG-13-73 | stated in v1.20 line 744 |

### D5.5 Edge cases (§9) → card field 12

One row per bullet of v1.20 lines 755–783, keyed `E-<v1.20 line>`. The card is named from the bullet's own subject or from the requirement the bullet cites.

| Key | Edge case (v1.20 words, short) | v2.0 place |
|---|---|---|
| E-755 | Attach to a non-existent / cross-tenant host | AG-13-1 field 12 (the attach check; the same rule applies to AG-13-10, AG-13-20 and AG-13-50, C1 BR-1 and BR-2) — by subject |
| E-756 | Person engaged, becomes a client, or a case opens | AG-13-67 field 12 (items on a person) — by subject; history of the re-point in D4.6 |
| E-757 | Edit/delete a note/task by id from another firm | AG-13-24 field 12 — by subject (the note IDOR fix) |
| E-758 | Complete a parent task with an open *required* subtask | AG-13-3 field 12; also AG-13-8 — by subject |
| E-759 | Apply a template twice; apply a template referencing an unknown anchor event | AG-13-4 field 12 — by subject |
| E-760 | Reminder set for a past time; reminder on an already-closed/archived host | First half (past time): AG-13-10 field 12. Second half (closed or archived host): AG-13-14 field 12 — by subject |
| E-761 | Recurrence across DST / month-end (e.g. "31st monthly" in a 30-day month) | AG-13-12 field 12 — by subject |
| E-762 | Queue redelivery / duplicate fire | AG-13-15 field 12 — by subject |
| E-763 | Snooze an already-Sent vs Pending reminder | AG-13-13 field 12 — by subject |
| E-764 | @mention a deactivated or cross-tenant user | AG-13-22 field 12; also AG-13-64 (cited) |
| E-765 | Task whose assignee is deactivated | AG-13-64 field 12; also AG-13-63, AG-13-6, AG-13-62 (cited) |
| E-766 | Task whose past assignee has been deleted | AG-13-64 field 12 (cited) |
| E-767 | Automation tries to assign a task to a deactivated or suspended user | AG-13-64 field 12; also AG-13-62 (the Unassigned list) — by subject |
| E-768 | Task assigned to a user who cannot open its client or case | AG-13-67 field 12 (cited) |
| E-769 | Overdue task with no assignee | AG-13-62 field 12 (cited); also AG-13-68 |
| E-770 | Overdue task | AG-13-68 field 12 — by subject (the replacement of AG-13-7) |
| E-771 | Standard deadline fires on a file whose owner is deactivated; owner suspended | AG-13-66 field 12 (cited) |
| E-772 | Task completed in My Tasks that came from a case item, or the item completed on the file | AG-13-65 field 12 (cited) |
| E-773 | Corporate-file task viewed while in the Individual view | AG-13-5 field 12 (cited) |
| E-774 | Client-visible note containing internal-only attachments | AG-13-21 field 12 — by subject |
| E-775 | Rich-text note with malicious HTML/script | AG-13-20 field 12 — by subject |
| E-776 | Bulk action over a mix of own-firm and other-firm ids | AG-13-6 field 12 — by subject |
| E-777 | Timeline equal-timestamp boundary; timeline at scale | AG-13-31 field 12; "Timeline at scale" also AG-13-30 — by subject |
| E-778 | A new Doer adds a source | AG-13-34 field 12 — by subject |
| E-779 | Audit write fails mid-action | AG-13-40 field 12 — by subject |
| E-780 | Attempt to mutate/delete an audit row, or set retention below the floor | AG-13-41 field 12 (mutate or delete); the "retention below the floor" half was in AG-13-45 field 12 until v2.1; it no longer applies, because there is no firm setting (D4.7) — by subject |
| E-781 | Unmasked export without permission | Withdrawn v1.8 — AG7-D10; D4.5 |
| E-782 | Timer entry without `firm_id` (legacy row) | AG-13-50 field 12 — by subject |
| E-783 | Reminder created by Conductor for an entity later deleted | AG-13-14 field 12; also AG-13-11 — by subject |
| E-785 | Validation doctrine (all input validated by schema) | C5 |

### D5.6 §13 items → D3 or D7

| v1.20 line | Item | v2.0 place |
|---|---|---|
| 902 | AG02-P95 (open part), badge count — closed, AG02-D21 | D3.1 |
| 905 | Locked item 1, attach model | D7.2 |
| 906 | Locked item 2, four activity modules | D7.2 |
| 907 | Locked item 3, timeline is read-time aggregation | D7.2 |
| 908 | Locked item 4, note default visibility — locked, BUILD-41 | D3.5 |
| 909 | Locked item 5, one reminder record type, two creators | D7.2 |
| 912 | Q6, audit tamper-evidence, retention floor, archival target — closed under existing decisions (rulings queue item 21, 14 Nov) | D3.7 |
| 913 | Q7, PII-reveal granularity — decided, AG7-D10 | D3.2 |
| 914 | Q8, live timer in Release 1 — closed, AG13-D3 | D3.2 |
| 915 | Q9, overdue-escalation policy — superseded, AG16-22 | D3.2 |
| 918 | Q10, who restores — closed, AG16-104 | D3.3 |
| 919 | Q11, template due dates — closed, AG13-D1 | D3.3 |
| 920 | Q12, deleted client-visible note — closed, AG13-D4 | D3.3 |
| 923 | Q13, who may assign a task made from an email — closed, AG13-D4 | D3.4 |
| 924 | Q14, clearing "Remind me if no reply" — closed, AG13-D4 | D3.4 |
| 925 | Q15, "due in 2 days" — closed, AG16-61(5) | D3.4 |
| 926 | Q16, ownerless and personal-mailbox threads — closed, AG16-55, AG16-67 | D3.4 |
| 927 | Q17, notifications under "notify only when handed work" — closed, AG07-D20(g) | D3.4 |
| (not in v1.20) | Q18, template anchor on a firm-service case — removed, MS-D24 | D3.6 |
| 929–933 | Named deferrals (Release 2 or later) | D7.3 |
| 935 | Domain-correctness items routed to the Immigration-SME | D7.4 |

## D6 Deliberately dropped

Nothing else may be missing. History-only text is not an exclusion: it must be in D.

1. **Module Index** (v1.20 lines 159–177) — navigation only; replaced by the v2.0 contents.
2. **Inline change markers** in live text, such as "*(changed v1.13 — AG16-22)*" and "*(NEW v1.9 — …)*" (117 found by pattern in v1.20) — removed from Parts A–C. The change log (D2.2) and the decisions tables (D1) keep the history. The status tags on requirement rows (*exists*, *NEW*, *changed*) are replaced by the card's Status and by C6.
3. **Duplicate statements** — where the §3 narrative, a §4 requirement row, a §5 rule or a §9 edge case say the same thing, the card says it once.
4. **Requirement keywords** — SHALL → must (30), SHALL NOT → must not (6), MAY → may (3).
5. **Struck text** (22 lines with `~~` marks: 141, 143, 279, 320, 461, 628, 810, 811, 876, 882, 902, 913–915, 918–920, 923–927) — moved to D1.2, D3, D4 and D8.2, not dropped; listed here so that its absence from Parts A–C is not read as a loss.
6. **v1.20 section numbers (§1–§13)** as cross-references in live text — replaced by chapter, card and C-section names (D5.1).

## D7 Open questions still open

From v1.20 §13. Each item was checked against the decision log (`FINAL-SuperAdmin-FR/TEMPLATE-MAP-working_2026-10-10.md`, cited as `MAP:line`) on 16 Nov 2026. An item is listed as locked or closed only where a logged decision says so.

### D7.1 Q6 — closed in v2.1

Q6 (v1.20 line 912) is closed. Its text and the closing record are in D3.7. The number D7.1 is kept so that D7.2 to D7.4 keep their numbers.

### D7.2 "Locked (assumptions to confirm)" items 1, 2, 3 and 5 (v1.20 lines 904–909)

v1.20 marks each item "Proposed locked". Item 4 is locked by BUILD-41 and sits in D3.5. For items 1, 2, 3 and 5 no logged decision locks the item as written. The build plan lists all four as open items for the backend lead, to settle before F2 and F3-core: "AG-13 §13 items 1, 2, 3, 5 (attach pattern, activity modules, read-time timeline, one reminder type); timeline source registry" (`BUILD-PLAN_v1.2_2026-11-15.md:320`, under "9. Open items — settle before the named work starts", Backend lead). BUILD-38 says storage and implementation are the backend lead's call and product behaviour is the product owner's (`MAP:1412`). On 17 Nov 2026 AG13-D14(18) ruled (applied on the product owner's standing instruction; approved by the product owner on review, 17 Nov): items 1, 2, 3 and 5 are the backend lead's implementation choices under BUILD-38; the product behaviour is fixed (one timeline per record, BUILD-39; one reminder type, BUILD-30; items attach to the person, BUILD-40).

**Locked (assumptions to confirm):**
1. **Cross-cutting model = polymorphic `(entityType, entityId)` + `firm_id` on every row.** *Proposed locked:* yes — this is the structural backbone that lets new hosts be added; items about a lead or prospect attach to the person with a context tag and are never re-pointed (AG02-D10(6)). (Migration off the four FK columns is the main lift.)
2. **Four activity modules → keep `audit-log` (hardened) + `time-and-activity` (distinct), delete `activity-log`, supersede `case-activity-logger` with the Timeline.** *Proposed locked:* yes.
3. **Timeline = read-time aggregation** (materialised table deferred until a tenant exceeds the read budget). *Proposed locked:* yes (mirrors AG-2 §7).
5. **Reminders: one record type, two creators (human ad-hoc + Conductor).** *Proposed locked:* yes — the Conductor stays the engine; AG-13 adds the human path on the same rows/queue.

| Item | What the decision log says | Status |
|---|---|---|
| 1. Attach model | The person part is decided: one person record, and items about a lead, prospect or client attach to that person (X-2, `MAP:730`); who sees a person's items follows AG-7-90 (AG02-D14(5), `MAP:1022`; BUILD-40, `MAP:1414`). AG02-D10(6), which v1.20 cites, reads in the log "Documents attach to the person with a context tag (AG-09)" (`MAP:1018`). The `(entityType, entityId)` + `firm_id` model itself: no decision found. BUILD-30 names "the F2 attach contract including the person-level parent" as a contract the contract owner must approve (`MAP:1395`). | Backend lead's implementation choice under BUILD-38, before F2 (AG13-D14(18)). Product behaviour fixed: items about a person attach to the person (BUILD-40). |
| 2. Four activity modules | No decision found that names `audit-log`, `time-and-activity`, `activity-log` or `case-activity-logger`. Related: no epic keeps its own copy of the timeline (BUILD-39, `MAP:1413`). | Backend lead's implementation choice under BUILD-38, before F2 / F3-core (AG13-D14(18)). Product behaviour fixed: no epic keeps its own copy of the timeline (BUILD-39). |
| 3. Timeline = read-time aggregation | One timeline per record, home AG-13 (AG-13-30, AG-13-31); AG-10's message history is a filtered view of it (BUILD-39, Ruling 4 [D-7], `MAP:1413`). BUILD-30 calls it "the one read-time timeline" and says Tasks adds no activity log of its own, citing "AG-13 §13 items 3 and 5" (`MAP:1395`). No decision rules on read-time aggregation against a materialised table. | One timeline: locked (BUILD-39). Read-time aggregation: the backend lead's implementation choice under BUILD-38, before F3-core (AG13-D14(18)). |
| 5. One reminder record type, two creators | BUILD-30 lists "one reminder type" in F3-core and says Tasks adds no reminder field of its own, citing "AG-13 §13 items 3 and 5" (`MAP:1395`). No decision found that locks the item by name. | Backend lead's implementation choice under BUILD-38, before F3-core (AG13-D14(18)). Product behaviour fixed: one reminder type (BUILD-30). |

### D7.3 Named deferrals (v1.20 lines 929–933; one item changed on 17 Nov 2026, AG13-D14(10))

**Named deferrals (explicitly Release 2 or later):**
- **Materialised `ActivityEvent` table** (Release 2, only if read cost grows) — read-time aggregation ships now behind the same cursor contract.
- **External timestamp authority** (not built) — the in-database hash chain and the write-once anchor are built (SA-11). v1.20 and v2.0 read: "External signed audit store / WORM storage (Release 2 or later) — in-DB hash-chain ships now." (AG13-D14(10); applied on the product owner's standing instruction; approved by the product owner on review, 17 Nov.)
- **Cross-entity saved task views / advanced My Tasks analytics** (Release 2) — ranked My Tasks ships now.
- **Live SMS/WhatsApp reminder channels** (Release 2, via Messenger) — email + in-app ship now.

### D7.4 Domain-correctness items (v1.20 line 935, unchanged)

> **Domain-correctness items routed to the Immigration-SME; founder is final authority:** the **content of seeded task templates per country pack** (which tasks, what anchors, what `relativeDueDays` for biometrics/medical/PR-card/document deadlines); the **deadline semantics** a reminder anchors to (what a given date legally *means* and how far ahead to nudge); which note/timeline items are appropriate to expose as **client-visible** by convention; and the **bilingual (FR-CA) phrasing** of task/reminder/note system copy. This BA spec defines structure and behaviour; the immigration *values* are confirmed there.

## D8 Background

Explanatory text of v1.20 that is not a rule and that the chapters do not carry. Both parts are word for word; only the heading line of each is set in bold instead of as a heading. **They describe the earlier codebase**, as audited when this text was written. They are not a statement about `ERv2-sanitized` today: for example, v1.20 line 869 says the hash chain is new, while the coverage sheet lists AG-13-41, AG-13-42 and AG-13-44 as Built (`COVERAGE_v1.4_2026-11-16.md:1239-1242`). C6 is the authority for what is built today.

### D8.1 The four activity modules — v1.20 §3.7, lines 425–436

**3.7 Consolidating the four redundant activity modules — the honest cleanup**

There are **four activity-log-like modules** in the codebase today; this is real, deliberate-to-call-out redundancy, and the rebuild rationalises it into **two clear concerns** (a user-facing *Timeline* and a compliance *Audit Log*) plus the distinct *Timer*:

| Today's module | What it actually is | Verdict |
|---|---|---|
| **`audit-log`** | The compliance log: `@AuditLog` interceptor, before/after diff, secret-sanitising, actor/IP/UA, tenant + admin read. | **KEEP — it is the gold standard.** Harden it (append-only at DB, hash-chain, export logging *(changed v1.8 — AG7-D10)*, retention) → becomes **§3.5 Audit Log**. |
| **`activity-log`** | A **dead no-op** — the service's `log()` body is **entirely commented out**; it writes nothing. There is a controller, a middleware, decorators — all wired to a method that does nothing. | **DELETE.** It is misleading dead code that *looks* like it captures activity but doesn't. Removing it prevents a developer from "using" a logger that silently drops everything. |
| **`case-activity-logger`** | Reads two **legacy** tables (`caseActivityLog` / `corporateCaseActivityLog`) populated by a Prisma middleware watching a **hardcoded** model set — **case-only**, no prospect/client, separate from audit. | **SUPERSEDE.** Its job (a per-entity event feed) is exactly what the **read-time-aggregated §3.4 Timeline** does, for *all* entities, without a parallel write-path. Migrate any still-valuable historical rows in as timeline sources; retire the middleware. |
| **`time-and-activity`** | **Billable time** (effort + money). A genuinely different concern. | **KEEP, distinct** (§3.6 Timer). Fix isolation (`firm_id`) + move to the polymorphic key. |

**Why this matters.** Four overlapping modules mean four code-paths to maintain, ambiguous "where do I log this?" decisions, and a false sense of coverage (the dead `activity-log`). The rebuild's clean mental model: **Timeline = "what happened" (read-time aggregate, user-facing) · Audit = "who did what, provably" (append-only, compliance) · Timer = "effort/money" (distinct).** One of each, not four.

### D8.2 What exists today vs NEW vs CHANGED — v1.20 §12, lines 850–895

**12. Reference Note — what exists today vs NEW vs CHANGED**

> Kept scrupulously honest — no "already enforced" claim that isn't true today.

**EXISTING (current codebase — audited read-only).**
- **Tasks (`task-management`):** create/edit/delete/list, **My-Tasks** (assigned-to-me) and **assigned-by-me** views, per-entity task endpoints, **bulk update/delete**, **template apply** (flat tasks expanded from a **Mongo** template JSON, idempotent per template+entity), entity-officer auto-assign, **`task-assigned` Notification**, a per-task audit-log read. Scoped to `clientId`. *(Solid foundation.)*
- **Reminders (`reminder`):** a **Conductor-owned** execution subsystem — reminders created **only** by the Workflow action executor + date-field planner; **Bull queue** delivery; **recurrence** (Once/Monthly/Yearly/Repeat-after-N-days + max cap); **skip-if-stale** (`shouldSkipReminder`); **per-recipient daily dedup**; channel + recipient-scope resolution (client emails / in-app users / agents); **cancel** (firm-scoped). Only **list + cancel** are user-facing (`CancelReminderDto` confirms: *"SQL Reminder rows are execution records only"*).
- **Notes (`notes` / `unifiedNote`):** per-entity create/edit/delete/list with S3 media; **plain** `note`/`subject`/`date`/`fileUrl`/`mediaId`. *Plus* legacy `case/note/app` + `corporate-case/note/app` controllers (duplication).
- **Audit (`audit-log`):** the **gold standard** — `@AuditLog` decorator + interceptor, **before/after diff** on UPDATE, **secret sanitisation**, actor/IP/UA/method/path, parent-entity scope, `clientId` resolution, **failed-attempt logging**; tenant read (`agent/audit:read`; was `agent/audit-log:list`) + Super Admin cross-tenant read (`system/audit-log:list`, `global:true`).
- **Timer (`time-and-activity`):** billable/non-billable effort with type config, `isBillable`, rate → derived `billingAmount`, per-entity CRUD.

**CORRECTIONS to over-claims (stated honestly).**
- **Notes are NOT rich-text, have NO @mention, NO pin, and — critically — NO internal/client-visibility flag today.** All four are **NEW**. A regulated firm currently has **no wall** between candid internal notes and client-visible ones.
- **Note `updateNote`/`deleteNote` do NOT firm-scope** — they resolve the user then mutate by `noteId` alone: a **tenant-isolation / IDOR bug** to FIX (AG-13-24/BR-2).
- **Reminders are NOT user-creatable today** — only Conductor-created; **ad-hoc user reminders + snooze are NEW.**
- **Reminder recurrence math is NOT timezone-aware** — naive server-clock `setMonth/setDate`; **firm-TZ/DST-safe math is a CHANGE** (drifts today).
- **Tasks have NO first-class subtask/checklist model** — "checklists" are flat sibling tasks from a template; **parent+subtask with progress and required-gating is NEW.**
- **Task `bulkUpdate` hard-`deleteMany`s** — **CHANGE to soft-archive + audit.**
- **There is NO unified activity timeline** — `case-activity-logger` is **case-only** off two **legacy** tables via a hardcoded-model Prisma middleware; **`activity-log` is a dead no-op** (its `log()` is entirely commented out, writes nothing). The unified, all-entity, read-time-aggregated **Timeline is NEW**.
- **Audit is append-only by *convention*, not enforcement** — no DB-level UPDATE/DELETE block and **no tamper-evidence**; **append-only-at-DB + hash-chain + export logging + retention floor are NEW.**
- **Cross-cutting tables use FOUR named FK columns**, not a polymorphic key — **CHANGE to `(entityType, entityId)`.**
- **`time-and-activity` has NO tenant column** — isolates only via the entity FK; **stamping `firm_id` is a CHANGE.**
- **Tenant key is `clientId` with application-discipline filtering** — **`firm_id` + RLS (enabled+forced) is NEW.**

**NEW (requires build).**
- **Polymorphic `(entityType, entityId)`** across all cross-cutting tables, with `firm_id` stamped on every row.
- **Task subtasks/checklist** (parent progress, required-gating); **task templates with subtasks**; **task:assign/bulk(soft-archive)/template** permissions; ~~overdue escalation (opt-in, off by default)~~ *(withdrawn v1.13 — AG16-22)*; **tasks from dated case items with two-way completion** and the **orphaned-deadline notification** (AG-13-65, AG-13-66; the Minder they rely on does not exist today).
- **User-created ad-hoc reminders + snooze**; **timezone/DST-safe** recurrence and fire-times; `reminder:create`/`:snooze` permissions.
- **Notes: rich text + @mention(→Notification) + pin + internal/client-visibility wall**; firm-scoped edit/delete (IDOR fix); unify legacy note controllers; `agent/note:share-with-client` permission *(was `note:reveal-client`, renamed v1.12)*.
- **Unified read-time-aggregated Timeline** (composite cursor, typed filters, per-locale presenters, config-extensible source registry, visibility-aware portal feed); `timeline:list` permission.
- **Audit hardening:** append-only-at-DB, **hash-chain tamper-evidence** + integrity verifier, **export as a logged event**, **retention floor + archival**; `audit-log:reveal-pii` and `agent/pii:export-unmasked` **withdrawn — AG7-D10**.
- **Timer:** `firm_id` tenant column; live start/stop; polymorphic key.
- **Notification wiring** for task-assigned, note-mention, reminder-fired, ~~overdue-escalation (opt-in)~~ *(withdrawn v1.13 — AG16-22)* (+ per-user preferences, no firm matrix — AG16-14).
- *(v1.15, changed)* "Make task" due in 2 working days (AG-13-71); "Overdue by person" covers personal-mailbox and WhatsApp threads (AG-13-68).
- *(v1.14, NEW)* **Task from an email** and **"Remind me if no reply"** (AG-13-71, AG-13-72); "Overdue by person" with Waiting-on-us threads (AG-13-68).
- **Formalised Conductor ↔ AG-13 contract** (Conductor calls task-create/reminder-schedule; AG-13 emits `task.*`/`note.*`/`reminder.*` events).
- **Consolidation:** delete the dead `activity-log`; supersede `case-activity-logger` with the Timeline; keep `audit-log` (hardened) and `time-and-activity` (distinct).

**CHANGED (deliberate corrections, summarised).**
- Tenant key **`clientId` → `firm_id`** + **RLS enabled+forced**, stamped on every cross-cutting row.
- Cross-cutting scoping **four FK columns → polymorphic `(entityType, entityId)`**.
- Reminder recurrence **server-clock → firm-TZ/DST-safe**.
- Task bulk delete **hard-delete → soft-archive + audit**.
- Audit **convention-append-only → DB-enforced append-only + tamper-evident**.
- Note model **plain string → rich text + visibility + mentions + pin**, edit/delete **un-scoped → firm-scoped**.
- Activity **(dead `activity-log` + case-only logger) → one unified read-time Timeline**.

---

## D9 Found during the rewrite (16 Nov 2026) — for the product owner to decide

The v2.0 rewrite changed no requirement. Where v1.20 was unclear, silent or in conflict with itself, the code or the decision log, the cards keep the v1.20 wording and the item is listed here. Nothing in this list is decided. "Simpler option" is the writer's suggestion only.

`v1.20:n` is a line of `_archive/AG-13-tasks-reminders-notes-and-activity-audit_v1.20_2026-11-16.md`. `MAP:n` is a line of `FINAL-SuperAdmin-FR/TEMPLATE-MAP-working_2026-10-10.md`. Code paths are in `ERv2-sanitized` at `dev` `3973bc22d`; the evidence is in C6.

### D9.1 Audit log (Chapter 7)

No open row. Row 85 was settled on 17 Nov 2026 by AG13-D15 (D9.7).

### D9.2 Tasks (Chapters 2, 3 and 9)

No open row. Row 84 was settled on 17 Nov 2026 (D9.7).

### D9.3 Shared rules and notes (Chapters 1 and 4)

No open row. Rows 77, 79 and 80 were settled on 17 Nov 2026 (D9.7).

### D9.4 Reminders (Chapter 5)

No open row. Row 82 was settled on 17 Nov 2026 by AG13-D15 (D9.7).

### D9.5 Timeline, time entries and hand-offs (Chapters 6, 8 and 9)

No open row. Rows 50 to 55 were settled on 17 Nov 2026 (D9.7).

### D9.6 Decisions table, locked items and wording

No open row. Rows 56, 58, 59 and 66 were settled on 17 Nov 2026 (D9.7).

### D9.7 Settled in v2.1

These rows of D9 were settled when the approved decisions were applied in v2.1 (16 Nov 2026). The other rows keep their numbers. Rows 60 to 67 were found while applying v2.1; rows 60, 61, 66 and 67 are open, and rows 62 to 65 were settled on 17 Nov 2026. Rows 68 to 72 were found on 17 Nov 2026 and were settled that day. On 17 Nov 2026 (the product owner: "Approve both piles") rows 13 to 15, 17 to 28 and 62 to 64 were settled; row 16 stays open. Rows 73 to 76 were found while applying those answers. On 17 Nov 2026 (the product owner: "Approve both piles", second set) rows 29, 30, 32 to 40, 67 and 73 to 76 were settled. Rows 77 to 80 were found while applying those answers and are open.

- Row 1, retention conflicts with SA-11: settled by R9-pass ruling 3, SA11-D11 and SA11-X4, applied to AG-13-45 and BR-13 (D1.1, D4.7).
- Row 2, open question 6 is not closed by name: settled by the rulings queue of build plan v1.1, item 21 (`MAP:1428`); Q6 moved to D3.7.
- Row 31, who restores a deleted item: settled by citing AG16-105(1) in AG-13-70 (rule 13). One detail stays open as row 67.
- Row 57, three decisions missing from the decisions table: settled; BUILD-30, BUILD-39 and BUILD-41 are in D1.1.
- Row 65, SA5-X30's reminder frame and Minder line not applied: settled on 17 Nov by AG13-D5, applied to AG-13-10, AG-13-11 and BR-22 (D1.1, D4.7). One point stays open as row 68.
- Row 68, may a client reminder that a person creates repeat: settled by AG13-D6 (17 Nov), one-off only; applied to AG-13-10 and AG-13-12.
- Row 69, is a client reminder copied (Cc): settled by AG13-D7 (17 Nov), copied on a case like any email a staff member writes; applied to BR-22, AG-13-10 and US-3 (D1.1). One point stays open as row 72.
- Row 70, does a scheduled reminder count as a manual send: settled by AG13-D8(1) (17 Nov), yes; AG-13-10 rule 8a.
- Row 71, an automation call that names the client: settled by AG13-D8(2) (17 Nov), drop the client part, deliver to staff, log; AG-13-11 rule 6a.
- Row 72, the copy list changes after the reminder is written: settled by AG13-D8(3) (17 Nov), chips as left minus ended copies; AG-13-10 rule 8b.
- Row 13, two task moves in the diagrams and not in the table (In Progress → Open; Open → Completed): settled as already decided, no new rule; C2.1, AG-13-1 field 6 and the A3 diagram agree, and In Progress → Open has no guard.
- Row 14, no key named for reopen, complete or cancel: settled by AG13-D10(1) (17 Nov); the assignee completes and reopens their own task with no extra key, any other person needs `agent/task:edit`, cancel always needs `agent/task:edit`; AG-13-8, AG-13-1, C2.1, C4. One point stays open as row 76.
- Row 15, `agent/task:bulk` named three actions of five: settled by AG13-D10(2) (17 Nov); the key opens the bulk bar for all five actions and each action also needs its own key; AG-13-6, C4.
- Row 17, a standalone task and its host fields: settled as already decided (AG-13-1 rule 2); `entityType?` and `entityId?` are optional in C3.2 and AG-13-1 field 7.
- Row 18, My Tasks, tasks only or tasks and reminders: settled by AG13-D10(3) (17 Nov); the My Tasks page has a reminders lane; the home-screen section stays as AG-11-115 defines it; AG-13-5.
- Row 19, can `relativeDueDays` be negative: settled by AG13-D10(4) (17 Nov); zero or more, a negative value is refused when the template is saved; AG-13-4 rule 18, C3.4.
- Row 20, US-1 ignored the closed-day move: settled by AG13-D1 (14 Nov); the closed-day move is added to US-1 in C7.1 and in its copies in AG-13-4 and AG-13-5.
- Row 21, AG1-D13 says "ship in the MVP": settled by AG1-D13; its substance is "same release, nothing deferred", and "ship together" in AG-13-63 stands. No text changed.
- Row 22, bulk complete with an open required subtask: settled by AG13-D10(5) (17 Nov); that task is skipped, the others are completed, and the result says how many were skipped and why; AG-13-6 rule 8.
- Row 23, an unassigned task "attached to a prospect": settled by X-2, AG02-D14(5) and BUILD-40; there is no prospect host; "or to a prospect" is removed from AG-13-62 rule 11. Row 29 (the same wording in the note keys) stays open.
- Row 24, template tasks when the case has no case officer: settled by AG13-D10(6) (17 Nov); the tasks are created unassigned and go to the person who takes the case; AG-13-4 rule 17, AG-13-62 rule 17, A4 moment 2.
- Row 25, build plan correction 2 is narrower than AG-13: settled by SA6-D6, which has no "unattached only" limit; AG-13-67 and C4 are right and no AG-13 text changed. The build plan line (`BUILD-PLAN_v1.3_2026-11-16.md` line 261) is the one to correct, by its owner.
- Row 26, two-way completion against BR-5: settled by AG13-D10(7) (17 Nov); a completed case item completes its task, the subtasks stay as they are (AG13-D2), and the gate applies only when a person completes the task itself; AG-13-65 rules 8 and 9, AG-13-8, AG-13-3, BR-5.
- Row 27, the AG-13-66 edge case "if the case is later reassigned": settled by AG01-30(1); the sentence now sits with the deactivated-owner case, in AG-13-66 rule 1 and field 12 and in AG-13-62 field 12.
- Row 28, AG-13-68 and a viewer who cannot see the record: settled by SA6-D6 and AG16-83 item 12; the item is not listed; the line "sees only the client's name and the record" is removed from AG-13-68 field 10.
- Row 62, the default owner of a template task: settled by AG13-D10(8) (17 Nov); it is a role on the record, resolved when the template is applied; AG-13-4 rule 3, C3.4. Two points stay open as rows 73 and 75.
- Row 63, task categories: settled by AG13-D10(9) (17 Nov); four fixed values, optional, no firm values; a data-request task carries Client request; AG-13-1 rules 13 and 15, C3.2.
- Row 64, AG-01's handover row says more than AG-13-63: settled by AG01-8 (13 Oct); AG-13-63 is rewritten to the main choice "Hand all open work to ___", tasks follow their case or lead, personal tasks follow the main choice. One point stays open as row 74. The AG01-21 dashboard card is still not specified in AG-13 (knock-on: AG-14).
- Row 16, who may be offered as the new owner of tasks at handover: settled by AG13-D11 (17 Nov), every active staff member; AG-13-63 rule 4.
- Row 29, is "prospect" a host (a key row said "client, case or prospect"): settled as already decided by AG02-D14(5) and BUILD-40; there is no prospect host; the wording is "client, case or person" in AG-13-20, AG-13-24 and the four note rows of C4.1, and an item about a lead or prospect follows the visibility of the lead or prospect it is tagged to. The code registry row `PROSPECT` is recorded in C6.2.
- Row 30, the context tag was on tasks only: settled by AG13-D12(1) (17 Nov); notes, reminders and time entries carry `contextType` and `contextId`; C3.1, C3.5, C3.6, C3.7, AG-13-20, AG-13-10, AG-13-50.
- Row 32, Undo had no number ("for a few seconds"; "Undo applies for 30 days"): settled by AG13-D12(2) (17 Nov); Undo shows for 10 seconds, fixed, with no setting, and restore applies for 30 days; AG-13-70.
- Row 33, AG-13-24 "author or an admin": settled by AG13-D12(3) (17 Nov); the author with `agent/note:edit` or `agent/note:delete`, and for another person's note the Owner and Admin only; AG-13-24, C4.
- Row 34, pin had no permission key: settled by AG13-D12(4) (17 Nov); pin and unpin need `agent/note:edit`, on any note the person can see; AG-13-23, C4. The limit on pinned notes is open as row 77.
- Row 35, AG-13-25 had nothing to unify: settled by AG13-D12(5) (17 Nov); it is a design rule, not build work; AG-13-25 is a Pointer card.
- Row 36, @mention (two channel wordings; who may be mentioned): settled as already decided by AG16-14 and AG16-105(2) for the channel (group 5 "Mentions", in-app and email on by default), and by AG13-D12(6) (17 Nov) for the picker (only active staff who can see the record; a mention never grants access); AG-13-22, AG-13-61. One point is open as row 79.
- Row 37, note keys and one event differed from the code: settled as already decided; the five note keys are SA-06's and C6 records that the code catalogue is behind; built stays for events, so `note.added` is replaced by `note.created`, `note.updated` and `note.deleted`; C6.5 keeps one line.
- Row 38, the citation AG02-D10(6): settled as already decided; notes, tasks and reminders attaching to the person now cite AG02-D10(11), BUILD-40 and AG-02 C3.7; AG02-D10(6) stays for documents.
- Row 39, client job "tasks my firm shared with me": settled as already decided by AG-15-18 and CP-01; the client sees AG-15 work items, never staff tasks; "and tasks" is removed from the A1 jobs table.
- Row 40, default roles were not stated: settled by copying SA-06's seeding (SA-06 v3.18 lines 1321–1347) into C4.1 and field 8 of the cards; the home of seeding is SA-06.
- Row 67, who may restore, two readings: settled as already decided by AG16-104, AG16-105(1) and AG-16-65; a person restores if they hold the delete key for that kind of record and can see the record; AG-13-70 rule 3. One point is open as row 80.
- Row 73, the roles a template may name as default owner: settled by AG13-D12(7) (17 Nov); a fixed list of four: case officer, case reviewer, lead representative, file owner; AG-13-4 rule 3, C3.4.
- Row 74, what a "personal task" is and what "lead" means: settled by AG13-D12(8) (17 Nov); a task on a case follows the case, a task tagged to a lead or prospect follows it, every other task is a personal task; AG-13-63 rules 1a and 1b.
- Row 75, reading of the template assignee order: settled; AG-13-4 rule 3 is confirmed as written (AG13-D10(8)), and AG13-D12(7) says a filled role takes the unassigned tasks that named it; AG-13-4 rule 17, AG-13-62 rule 17. One point is open as row 78.
- Row 76, no key named for Open → In Progress and In Progress → Open: settled by AG13-D12(9) (17 Nov); the assignee, or a holder of `agent/task:edit`; C2.1, AG-13-1 rule 18 and field 6, AG-13-8.
- Row 41, status `Failed` has no move into it: settled by AG13-D13(1) (17 Nov), applying AG10-D8(1); Pending → Failed when the email cannot be delivered after AG-10's retries; the person who set it is told; AG-13 does not re-send; AG-13-10 rule 16, C2.2. One point is open as row 82.
- Row 42, a reminder set for a past time: settled by AG13-D13(2) (17 Nov); a person's entry is refused with "Pick a future date"; AG-13-10 rule 15.
- Row 43, skip "if archived or converted": settled by AG13-D13(3) (17 Nov); skipped when the record is deleted, the case is closed (except reminders on recorded dates), or the lead or prospect is closed or lost; "archived" and "converted" are dropped; AG-13-14 rule 4, BR-8. One point is open as row 83.
- Row 44, cancel against disable: settled by AG13-D13(4) (17 Nov); one action, Cancel, on the whole series; `Reminder.isDisabled` is withdrawn (D4.7); "disabling" is switching off an automation rule in AG-11; AG-13-16.
- Row 45, AG-13-72 manual clear: settled as already decided by AG13-D4; cleared by gains a value for the manual clear and the audit gains an entry; the backend lead names both; AG-13-72, C3.5.
- Row 46, "business-hours only" reminders: settled as already decided by AG16-14 (no quiet hours for staff notifications) and AG-10-8 with AG13-D8(1) (a reminder a person writes is a manual send and is never held); the sentence is removed (D4.7); AG-13-10 field 13.
- Row 47, which clock defines a day for the daily dedup: settled by AG13-D13(5) (17 Nov); the firm time zone, or the case's office time zone once a second office exists; AG-13-15 rule 5, BR-8.
- Row 48, audit entries for cancel and skip: settled as already decided by AG-13's audit rule (AG-13-40) and SA-11 (a system action has the actor "system"); a cancel is audited and a skip is audited with its reason; the backend lead names the entries; AG-13-16 and AG-13-14, rules and field 9.
- Row 49, old question 8, second half: settled as already decided; reminder emails go through AG-10's single send path (BR-22), delivered by the provider SA-08 sets; there is no "demo environment" in Release 1 (AG17-D60); D3.2.
- Row 77, no limit on pinned notes: settled by AG13-D13(6) (17 Nov); no limit; pinned notes show first, newest first; AG-13-23 rules 2 and 8.
- Row 78, a template task with no named role on a record that is not a case: settled by AG13-D13(7) (17 Nov); the record's owner: the case officer on a case, the file owner on a client, the lead owner on a lead or prospect; with no owner, unassigned; AG-13-4 rule 3, AG-13-62 rule 17, C3.4. One point is open as row 84.
- Row 79, BR-15 and the mention rule: settled as already decided by AG13-D12(6); one sentence added to BR-15.
- Row 80, restoring another person's note: settled by AG13-D13(8) (17 Nov); only a person who could have deleted the note restores it: the author, the Owner or an Admin; other records keep the general test; AG-13-70 rule 3a, AG-13-24 rule 5, C4.1, C4.2.

On 17 Nov 2026 (AG13-D14, applied on the product owner's standing instruction; approved by the product owner on review, 17 Nov) rows 3 to 12, 50 to 56, 58 to 61, 66, 81, 83 and 84 were settled as follows. Row 82 stays open. Row 85 is new and open.

- Row 3, the platform audit read key has two names: settled by AG13-D14(1); AG-13 names no key and points to SA-11 (SA11-D16); AG-13-44 rule 1, field 3, field 8 and tests, C4.1, C7.11 (US-11), A3.
- Row 4, AG-13-40 capture and the fields of an entry: settled by AG13-D14(2) and (3); the fields follow SA-11-2 (the user agent stays; method and path are dropped); AG-13-40 rule 2 and field 7, C3.8. The remaining question of row 4 (the readable before and after) was closed by AG13-D9.
- Row 5, the firm audit view has no filters: settled by AG13-D14(3); the filters (actor, action, date range, search) and the readable change line stay; the code gap is build work; AG-13-44 field 3 and gap line.
- Row 6, a broken chain is only logged: settled by AG13-D14(4); platform alarm `audit.chain_integrity_failure` and Super Admin console banner (SA-11-6); the firm Owner is not alerted and no firm badge is shown; AG-13-42, BR-11, C2.4, C7.9 (US-9), A2 `hash-chain`.
- Row 7, no audit-log export: settled by AG13-D14(5); the firm audit list is exportable as CSV, the export is logged (`export.egress`), the code gap is build work; AG-13-43 rule 1a. The key is open as row 85.
- Row 8, the correction entry: settled by AG13-D14(6); an entry is never edited; a correction to a record is a new action that writes its own entry; no annotate feature; AG-13-41, BR-10, C2.4, C7.9 (US-9), A2 `audit-entry`.
- Row 9, IP address reveal: settled by AG13-D14(1); the IP address rules are SA-11's (SA11-D16); AG-13 decides no IP reveal or masking; AG-13-40, AG-13-43, AG-13-44, BR-12, C3.8, C4.1.
- Row 10, "never deletable": settled by AG13-D14(7); it means the audit log; AG-13-41, AG-13-70, BR-10. The product wording "Your activity log is kept for 7 years for security." (SA11-X4) is quoted unchanged.
- Row 11, which views are logged: settled by AG13-D14(8); views are logged only for document access and download and for exports (SA-11, built catalogue); no general view logging; the job claim "who viewed sensitive data" is removed; AG-13-40, C3.8, A1 jobs table.
- Row 12, three names differ from the code: settled by AG13-D14(9); `entryHash` and `prevHash`, `export.egress`, the built table `FirmAuditEvent`; AG-13-40, AG-13-41, AG-13-42, AG-13-43, C3.8, A2, A3.
- Row 60, write-once storage: settled by AG13-D14(10); the write-once anchor is built (SA-11); only an external timestamp authority is not built; AG-13-42 rule 6 and field 13, D7.3.
- Row 61, the second product sentence in SA-11-14: settled by AG13-D14(11); AG-13-45 keeps its pointer to SA-11-14; what happens to an entry after 7 years is SA-11's open point, said in AG-13-45 field 12.
- Row 50, "bilingual" presenters: settled by AG13-D14(12); presenters are built translation-ready; Release 1 shows English (AG16-88); AG-13-32 rule 6, C5 point 5.
- Row 51, the portal timeline key: settled by AG13-D14(13); no staff key; the client's access follows CP-01 and AG-15; AG-13-33 field 8.
- Row 52, `billingAmount`: settled by AG13-D14(14); minutes ÷ 60 × the rate, rounded to the nearest cent; no duration rounding (AG13-D3(3)); 50 minutes at CAD 200 is CAD 166.67; AG-13-50 rule 2 and field 7, AG-13-52, C3.7.
- Row 53, time entry fields and hosts: settled by AG13-D14(15); hosts are a case only (batch 6 knock-on, AG02-D68; AG13-D14(15) once allowed a client or a person); the billing states follow AG-6-67; no write-off of a time entry in AG-13; the backend lead names the timer start field; AG-13-50, AG-13-51, AG-13-52, C2.5, C3.7, A3.
- Row 54, AG-13-61 before the Notification Doer exists: settled by AG13-D14(16); no notice for task assigned, note mention, reminder fired or the orphaned-deadline notice; the work shows in My Tasks, the reminders lane and Needs you (BUILD-27); AG-13-61 rule 5, AG-13-66 rule 5, AG-13-10 rule 16, C2.2.
- Row 55, no key for the timer or the system calls: settled by AG13-D14(17); the timer uses `agent/time-entry:create`; tasks made from case items and the Conductor's calls are system actions, logged as system (SA-11); AG-13-51 field 8, AG-13-65 field 8, AG-13-60 field 8.
- Row 56, locked items 1, 2, 3 and 5: settled by AG13-D14(18); they are the backend lead's implementation choices under BUILD-38, and the product behaviour is fixed (BUILD-39, BUILD-30, BUILD-40); D7.2.
- Row 58, role names in the jobs table: settled by AG13-D14(19); "Billing / Finance"; "Intake (any role; a firm may add a Sales / Intake role, SA6-D12)"; A1 jobs table.
- Row 59, the re-cast examples and the quoted AG-02 line: settled by AG13-D14(20); the quote reads "This week: Client C 5 · Client AY 3", as in AG-02; AG-13-62 rule 13.
- Row 66, SA1-X8: settled by AG13-D14(21); the portal timeline shows the firm's renamed client name for a government or delivery step (SA1-X8, home SA-01); AG-13-33 rule 7; AG-13-4 is not affected (firm templates only, SA1B-D118).
- Row 81, "Remind me if no reply" specified twice: settled by AG13-D14(22); AG-13-72 is the home (record, states, clearing); AG-10-79 holds the button on the email and points to AG-13-72; AG-13-72 rule 8.
- Row 83, two skip causes: settled by AG13-D14(23); "closed or inactive" and "the rule no longer matches" stay, for reminders the Conductor creates; AG-13-14 rules 2 and 3.
- Row 84, a template task with no named role when the owner arrives later: settled by AG13-D14(24); the new owner (a client's file owner, a lead's or prospect's owner) gets these tasks; AG-13-4 rule 17 and a test, AG-13-62 rule 17 and a test.

Rows 81 and 84 are settled above.

On 17 Nov 2026 (AG13-D15, the product owner: "Approve both") the last two open rows were settled:

- Row 82, a Failed reminder that no person set: settled by AG13-D15(1); the staff member the reminder was for is told (it shows as `Failed` in their own reminders lane; the in-app copy is still delivered); nobody else is told; AG-13-11 fields 6, 11 and 12.
- Row 85, the key for the firm-side audit export: settled by AG13-D15(2); holders of `agent/audit:read` can export; no separate audit export key; AG-13-43 rule 1a and field 8, C4.1.

No D9 row is open.

**Not yet done outside this file (AG13-D14).** The glossary must be re-copied from A2: two A2 term blocks changed on 17 Nov 2026, `audit-entry` and `hash-chain`. AG13-D14 is still to apply in SA-06 (`agent/audit-ip:reveal` is withdrawn at `:1695` but active at `:1503`; the platform audit key, `:1043`–`:1044`), SA-11 (the platform audit key; what happens to an entry after 7 years), AG-10 (AG-10-79 becomes a pointer to AG-13-72), AG-06 (AG-6-67 field 13 "No timer", against AG13-D3) and SA-01 (the SA1-X8 row). Flag, not changed: AG16-88 (English-only Release 1) and Quebec's Charter of the French Language s.52.1; a legal check is worth doing before selling in Quebec.

**Not yet done outside this file (AG13-D13).** Two A2 term blocks were changed again on 17 Nov 2026 and must be re-copied to the glossary: `skip-if-stale` and `recently-deleted`. AG13-D13 is still to apply in AG-16 (AG-16-65: the restore of a note), AG-10 (AG-10-79, D9 row 81) and AG-11 (the line "a client nudge can be held to business hours").

**Not yet done outside this file.** The glossary must be re-copied from A2: two A2 term blocks were changed on 17 Nov 2026, `mention` and `recently-deleted`. AG13-D12 is still to apply in SA-06 (the note and task rows that say "client, case or prospect"), AG-20, AG-01 (the handover wording) and AG-16 (the Undo seconds); the decision log lists the lines. The 34 new key terms of A2 were added to the glossary on 16 Nov 2026 (`99-Phasing-and-Glossary_v1.24_2026-11-16.md`). The coverage file and the build plan still cite v1.20 line numbers. v1.20 was moved to `_archive/` on 16 Nov 2026.
