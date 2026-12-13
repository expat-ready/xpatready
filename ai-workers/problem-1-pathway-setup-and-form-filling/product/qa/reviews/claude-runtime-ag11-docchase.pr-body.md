**No migration.** **Shared contracts changed (additive only):** `ports/events/cases.ts` gains `document.received` and its payload; `ports/notifications.ts` gains the kind `documents-chased` (added last, NEEDS_YOU; its label in `web/src/modules/platform/notifications/contract.ts`). `api/src/case-checklist.ts` `storeOnLine` writes the new event (one guarded `moduleEvent.create`). A new firm setting key `case.document_chase` (registered in code; its definition row is written at start-up, no schema change). A new system writer of `plat_task` (`api/src/platform/tasks/system.ts`, beside the tasks service).

Capabilities: C6.4

## Explainer
What changed: two fixed automatic messages to the client about documents, on PF-20's automatic-message registry, so they show on the Automatic messages page (My account › Automatic messages) under "Case" with Send automatically / Off, on from the start:
* **Document received** — when the client uploads a file on a line staff asked for (Requested, or Rejected and asked again) through their own link or the checklist upload, the client gets one acknowledgement naming that line ("Received: Passport"), and the case's officer (else the file owner, else nobody: Unassigned) gets one task "Review Passport" (AG-11-96). A staff upload sends nothing and makes no task. The task is made even when the message is switched Off: it is the officer's work, not a message.
* **Missing documents** — each AG9-REQUEST request (`document.requested`) starts a chase for that person and request: the first reminder 5 days after the request, then every 7 days, at most 4 (Sample). Each reminder re-reads the lines just before it goes and lists only those still Requested or Rejected, by name, with their due dates; a line that arrived drops off; when nothing is missing the chase stops. A line asked again later belongs to the newer request's chase (never listed twice). The file owner is told each time a reminder goes ("A client was reminded about missing documents").
* **The firm's cadence** (AG-11-76): a firm setting `case.document_chase` `{ firstDays, everyDays, reminders }`, within 1-30 days and 1-10 reminders, refused in words outside them; changed through the platform's settings routes with `agent/template:configure` (as the going-cold number is). A change applies to requests made after it: a request keeps the cadence in force when it was made, even if the chase is armed later.
Why: BACKLOG row AG11-DOCCHASE (AG-11-15, AG-11-22, AG-11-76, AG-11-96; P-960 (2) "AG-11-22 (document received, missing-document chase) stays Must as fixed messages"), the missing part of GJ12 "Document rejected and asked again" (AG9-REQUEST merged in #6571).
What could break: the Automatic messages page lists two more rows (module "case"); the PF-20s browser suite's setup line now checks only the front office's follow-ups are off (the case rows start on). The upload path writes one more event row for a client's file on an asked line. Nothing else reads the new event.

How it runs: `api/src/documents/chase.ts` `DocumentChase`, started by `api/src/features/case-document-chase.ts` once MessagePort is bound: an outbox sweep every minute (Sample) reads `document.requested` and `document.received` in order; each chase is a keyed job on PF-14's runner (`docchase:<person>:<request ms>:<n>`, a key never queues twice) carrying its request and cadence, and queues the next when it is done. Every step is idempotent (job keys, the message's idempotency key, the task's `source_key` per firm), so a restart that reads the outbox again sends nothing twice; an acknowledgement is not sent for a file received more than 48 hours (Sample) before the sweep reads it. Each job and receipt reads its case in its own firm: another firm's case is nothing. Messages go through MessagePort (consent gate, outbox, class SERVICE) to the person's own link address, as AG9-REQUEST's request email. Wording **Sample** (the registry's step text; a firm's edited wording on its copy of the row is used). A Not started record is skipped at the send by AG18-QUIET's check in MessagePort (not on main yet; per the row, its test case is added by AG18-QUIET, which lands later).

## Plan
1. Event, upload hook, chase module, registry rows, cadence setting, system task, feature (done). 2. `tests/check_ag11_docchase.ts` (done). 3. Card rows, touched suites, the reviewer. 4. Label.

## Done when; stop after 3 tries, then "Question for the tech lead"
The row's own Done when, word for word: `tests/check_ag11_docchase.ts`, fixed clock, each with a pass and a fail: a request on day 0 for 3 documents → a chase on day 5 listing 3; one uploaded on day 8 → the day-12 chase lists 2; all received → no further chase; 4 chases then none; a firm cadence of 3 days and 2 reminders applies to a request made after the change only; a client upload against a request sends one acknowledgement and makes one review task, an upload by staff sends none; the row switched Off sends nothing; another firm's case → nothing. Stop after 3 tries.

Each line maps to the suite's checks: "AG11-DOCCHASE C1 pass/fail" (day 5 lists 3; nothing before day 5), "C2 pass/fail" (day 12 lists 2; the received one not listed), "C3 pass" (all received → none, nothing queued), "C4 pass/fail" (days 5, 12, 19, 26; no fifth), "C5 pass/fail" (3 and 6 for a request after the change; 5, 12, 19, 26 for requests before it, armed before or after; 0 days and 11 reminders refused in words), "A1 pass/fail" (one acknowledgement naming the line, one task for the officer, told; staff upload and a never-asked line: no event, no message, no task), "O1 pass/fail" (Off: nothing sent; the task still made), "F1 pass/fail" (another firm's id: nothing; its own firm: sent; firm B's request chased in firm B only).

MUTATION_PLACEHOLDER

## Checks and results
CHECKS_PLACEHOLDER

Duplicate check: searched BACKLOG.md (the row; its dup line: none), `history/BACKLOG-done-*.md`, open PRs and branches (`git ls-remote` and the search API for "AG11-DOCCHASE": none; only #6571 and #6420, AG9-REQUEST and AG9-REJECT, merged), `qa/BUGS.md`, and `git grep -i "missing documents\|document received\|docchase"` over `api/src` on origin/main 1ddfa8c570: none; none. Related, not duplicates: CP1-REMIND (the client portal's reminders list only what is still open; a send-path change for the portal's own reminders) and AG12-AUTOPAGE (the page's wording, preview and this row's cadence control).
Docs read: none (no new library API: zod `strictObject`, `int`, `min`/`max` messages and NestJS `@Optional() @Inject` as already used in this code; Prisma `$queryRaw` as in the engine).
Cards: `api/src/MODULE.cases.rows/AG11-DOCCHASE.md`, `api/src/platform/MODULE.rows/AG11-DOCCHASE.md`, `api/src/features/MODULE.rows/AG11-DOCCHASE.md`.
No `qa/built/` file and no `Completes:` line: R1.63 has other open rows (AG9-REUSE, AG15-WORK, AG15-BEHALF).

On the demo: :4400 › My account › Automatic messages: the "Case" group has **Document received** and **Missing documents**, each with Send automatically / Off. A client's upload on a requested line (their own link) puts "We received your document … Received: <line>" in the Demo inbox and a "Review <line>" task on the officer's Tasks; the first reminder comes 5 days after a request (not visible in a demo session without moving the clock).
Cost: US$0 (live AI off, no model call). Context share: about 55%.

## Deviations, said
* **Path:** the row names `api/src/case-delivery/documents/chase.ts`; `case-delivery/` belongs to no module card (module-cards' tree check: every source file in one module), so the file is `api/src/documents/chase.ts`, beside the upload doors, on the cases card.
* **One more event:** the row's touch list has no event; the acknowledgement needs to know a client's upload happened, so `storeOnLine` (the one code every upload door runs) writes `document.received` in the upload's transaction. Considered: hooking each door; rejected (three places, and the checklist route would be missed).
* **The task writer:** the row says "one task create call". `Tasks.create` needs a signed-in staff member (permissions, `createdBy: staff:`), which a system event has not; `platform/tasks/system.ts` `systemTask` writes the task as `system:document-chase`, once per `source_key`, Unassigned when the assignee is not active (as AG11-DEACT's `automation: true`), with the same audit line and notice.
* **Cadence storage, no migration:** the firm setting store (PF-3 `registerSetting`), not columns on the recipe; the registry's step shows the default first wait (5 days) on the page's timing line. The Timings page can still edit that step's wait, which the chase does not read: see question 2.
* **Lines listed by name** (alphabetical), so the order is the same each time.

## Questions for the tech lead
1. **On by default:** both rows start on (the row's "Must as fixed messages"; AG-2-31 rule 1's "only new-lead is on" is the front office's). Recommended: keep on; say if they should start off like the front office's follow-ups.
2. **Timings page vs the cadence:** Advanced › Timings lets a firm edit the Missing-documents step's wait, which the chase ignores (it reads `case.document_chase`). Recommended: AG12-AUTOPAGE (which owns this row's cadence control) hides Timings for this row and edits the setting; until then the step's wait shows the default.
3. **Wording (Sample):** both messages' words are ours. Recommended: keep until the team's copy for AG-11-22 is read (AG12-STARTER).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKoxC46btqV9J8ZeD25y
