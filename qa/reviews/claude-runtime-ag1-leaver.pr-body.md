## Explainer
What changed: when a person leaves, the Deactivate dialog shows all of their open work in one screen (tasks, leads and prospects, case team slots, future bookings and the booking types they host) and hands it all to one colleague, pre-selected, or skips it to the Unassigned lists. The person is locked out whatever happens to the work, and they are never given work again.
Why: BACKLOG row AG1-LEAVER (R1.75, extends PF-29e's tasks hand-over; AG-1-47, AG-1-48, AG-1-49, AG-1-50, AG-4-53, AG-4-54, AG-4-55; decisions P-967, P-971 (1)).
What could break: the deactivate request (a new optional `work` field; `tasks` still works as before, the two are refused together); the Unassigned leads, tasks and cases lists gain an optional `handedFrom`; a booking handed to a new host is a reschedule (status RESCHEDULED, as the database requires for a host change) and its usual emails go out after the commit.

## What and why
Built to the row word for word: one request, `work: { to: <staff id> } | "skip"`, applied inside PF-6's deactivation transaction by one small port per module (`ports/work-handover.ts`); the list offers only active staff whose permission keys cover every kind of the leaver's open work (by key, never by role name); the suggestion is the colleague on most of the leaver's open cases, else the Owner.

## Plan
1. `ports/work-handover.ts`: the port (open, apply, keys; the case side's sharedCases), its registry and fake.
2. One handler per module: tasks (`platform/tasks/handover.ts`, PF-29e's move), leads and prospects with the rotations (`front-office/sales/work-handover.ts`), the case team (`team-handover.ts`, beside the engine's team rules), bookings and types (`front-office/booking/work-handover.ts`, with FO-3's own check in `BookingService.handOverHost`).
3. `platform/identity/work-handover.ts`: the read (`GET /api/platform/staff/:id/open-work`), `applyWork` under a savepoint (a module's refusal or failure moves nothing and the lock-out stands), and `POST …/:id/hand-over` for a deactivated person's work later.
4. "From <name>" on the Unassigned leads, tasks and cases lists, from the hand-over's own audit line (no migration).
5. The dialog: "Hand all open work to ___" with the suggestion, the list per kind, "Skip: leave it all unassigned".

## Done when (this row); stop after 3 tries on any one failing check
Done when: `tests/check_ag1_leaver_handover.ts` and `tests/check_ag1_leaver_dialog_browser.ts` pass on a fresh isolated copy, each business rule with a pass and a fail.

Mutation: platform/identity/work-handover.ts applyWork without the savepoint rollback -> L7 pass "a module failing → the person is deactivated" fails (exit 1)

## Checks
In progress.

## Questions
None yet.

Duplicate check: searched open PRs and remote branches (only #6721, qa's after-merge record of #6643 and #6662), BACKLOG.md (the row; AG11-DEACT's amendment), main's code at 894427dfc (`grep -rni "Needs a new host\|Only host\|work-handover" api/src web/src`: none); none.
Docs read: none (no new library API: Prisma interactive transactions and `$executeRawUnsafe` as across `api/src`; PostgreSQL SAVEPOINT).
Cost: US$0 (no model call; live AI off).
