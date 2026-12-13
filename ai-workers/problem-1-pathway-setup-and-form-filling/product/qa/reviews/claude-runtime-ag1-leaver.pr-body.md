Title: runtime: R1.75 AG1-LEAVER — a leaver's open work handed over in one screen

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
5. The dialog: "Hand all open work to ___" with the suggestion and why, the list per kind with its notes, "Hand over and deactivate" or "Deactivate and leave them unassigned"; the toast says what moved, what still needs a person, or that nothing moved.

## Done when (this row); stop after 3 tries on any one failing check
Done when: `tests/check_ag1_leaver_handover.ts` and `tests/check_ag1_leaver_dialog_browser.ts` pass on a fresh isolated copy, each business rule with a pass and a fail.

Mutation: platform/identity/work-handover.ts applyWork without the savepoint rollback -> L7 fail "a refusal anywhere moves nothing" fails (18 PASS, 1 FAIL, exit 1)
Mutation: web deactivate-dialog.tsx without the suggestion's pre-selection -> AG1D-1 and AG1D-2 fail (3/5, exit 1)

## Checks
* `tests/check_ag1_leaver_handover.ts`: 30 PASS, 0 FAIL (exit 0). Fail-first with main's app code under the first 19 checks: 10 PASS, 9 FAIL (L5 "no slots" already held on main: FO-3a1d's slots read only active hosts); the 5 checks added for review round 1 each fail on d13f5fc's code by construction (an emptied rotation, a lead and case named in the read, FO-3's own label as the reason, a stale tag, a 500), and the 3 added for round 2 on d7c7618's (a rotation given to someone who cannot work leads, a tag lost on a priority edit, an extra field accepted). The fresh review's bulk check was run fail-first (29 PASS, 1 FAIL without the fix); its calendar check fails on da35fc9's code by construction (that code read the calendar with the cache).
* `tests/check_ag1_leaver_dialog_browser.ts` (isolated copy :4436, keyboard only, axe at 1440, 1024, 375 px): 6 PASS, 0 FAIL (exit 0). Fail-first with main's web: 2 PASS, 3 FAIL (AG1D-5, added in round 1, needs the panel's new hand-over).
* `tests/check_tk8_deactivate_handover_browser.ts` (PF-29f's dialog, new words): 9 PASS, 0 FAIL (exit 0).
* `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 at base, 413 now (exit 0). Web `tsc --noEmit`: exit 0.
* `module-cards.py pr`: refused on `api/src/MODULE.cases.md: 41 lines, over 40`, which is the same 41 lines on main (1ddfa8c570); this PR does not change that card (its row items are in `api/src/MODULE.cases.rows/AG1-LEAVER.md`).
* Related suites on this branch (scratch databases, exit 0 each): TK5 hand-over 12/0, AG11-DEACT 13/0, CS-T1 queue 18/0, TK3 queues 32/0, FO-2 leads and prospects 119/0 (TK5, TK3 and FO-2 again after round 2: same counts), FO-3 booking 133/0, FO-3sr routes 29/0 (PASS/FAIL); after the fresh review: FO-3 booking 133/0, FO-3sr 29/0, FO-3s4 calendar sync 70/0, TK3 32/0, AG11 13/0.
* `run-suites.sh --changed origin/main..HEAD` selected every suite (a shared file is touched), so the suites of the touched files were run by their usage lines above; the PR's check runs the rest.

## Review round 1 (d13f5fc27577c5e87b67a98d47e70b71c13bcf25): reviewer Changes (3 Important), breaker Changes (2 Major); answered in the next commit
Reports: `product/screens/AG1-LEAVER/review.md`, `break-report.md`, `journey-test-reviewer-2026-12-13.md`.
* Reviewer I1 (L7 "moves nothing" failed once in 18 runs): not a product cause. The failing run coincided with my own mutation run of this check in the same working tree (the savepoint rollback removed for about 2 minutes); that mutation gives exactly this result (the officer slot moved, the answer "Nothing was moved"; 18 PASS, 1 FAIL). The file was restored and the check passes 24/24.
* Reviewer I2 (privacy): fixed. Open-work counts leads, prospects and cases and names none (the reader may not see every one); a booking that stays reads neutral words ("they have another booking then", "outside their hours", "their calendar is busy then"), never FO-3's label, which can name another booking's client. Test: L1 privacy.
* Reviewer I3 and breaker F2 (no recovery on screen; what still needs a person only in a toast): fixed. A deactivated person's panel lists what is still with them ("Still with <name>": bookings no one was free for, types they host alone, a lead representative slot, a rotation, or all of it after a failed hand-over) with "Hand over their work", the same dialog (no reason, no lock-out words) on `POST …/hand-over`. Test: AG1D-5.
* Breaker F1 (a rotation of the leaver alone opened to the whole firm): fixed. Never emptied: handed to a person, they take the leaver's place; skipped, the inactive leaver stays (it places no one: Unassigned, as before) and the answer names it "No one left in it: choose its people". Test: L6 (break F1).
* Breaker F4 (later hand-over 500 on a module failure): fixed, it answers "Nothing was moved" like the deactivation. Test: L7 (break F4).
* Breaker F5 (a "From" tag lasting after a manual assign and put-back): fixed, the tag lasts only while the hand-over is the record's latest audit line. Test: L4 (break F5).
* Breaker F8 (zod's "Invalid input"): fixed, plain words.
* Reviewer nit 5 (double colon): fixed, "<type> (Only host: choose new host)". Nit 6: the browser check runs on :4436 (runtime range).
* Reviewer nit 4 and breaker F7 (times): the dialog's times say UTC; the "why" no longer carries a time, so one line no longer shows two zones. Not changed further.
* Breaker F6 (a booking moves only if the receiver already hosts its type): kept, the database refuses a host who does not host the type; the booking is named "Needs a new host" and stays, never cancelled. Question 2 below.
* Breaker F3 (a refused receiver refuses the request, so the person stays active): kept on purpose: the dialog then puts the refusal on the picker (TK8-4, TK8-6); module failures never block. Question 1 below.
* Breaker F9: `tasksMoved` stays the tasks field's (0 when `work` is sent; the toast reads `work`); 700 items in one request took 11.2 s and succeeded (no limit change). The case's own words for a missing lead representative are the case screen's (not changed here).
* Reviewer Pre-existing 7 (focus after Escape): not changed by this PR (the dialog shell is PF-29f's).

## Review round 2 (d7c7618114f580ec70a3b41e34ce4691a1dab076): reviewer Approve (2 Nits), breaker Approve with Minors; answered in the next commit
* Reviewer nit 8 / breaker R2-1 (a rotation of the leaver alone given to someone who cannot work leads): fixed, the new owner takes the place only if they pass the rule's own check (`assignment/place.ts` `eligible`); else it stays as when skipped and is named "<name> cannot work leads, so no one is left in it: choose its people". Test: L6 (break R2-1).
* Breaker R2-2 (the F5 fix dropped the tag on any edit): fixed, the tag ends only at a later owner change (tasks: assign, take; leads: taken or assigned). Test: L4 (break R2-2).
* Breaker R2-3 (the later hand-over took extra fields): fixed, strict body, 422 on the field. Test: L7 (break R2-3).
* Reviewer nit 9 (deactivation words in the later hand-over): fixed, "Nothing is left with <name>." with Close, and "Nothing was changed. Try again." on a read error.
* `break-report.md` is 147 lines (rounds 1 and 2 together); kept whole (records keep their facts, P-188).

## Fresh review (whole head da35fc99798058359903874235f5aea0882168ef, REVIEW.md §6): Changes (2 Important, 2 Nits); answered in the next commit
Report: `product/screens/AG1-LEAVER/review-fresh.md`.
* Fresh I1 (the new host's calendar was read inside the deactivation's transaction, from the cache): fixed. The port has an optional `prepare` step, run before the transaction (deactivate and the later hand-over): the booking module reads the new host's busy blocks fresh (no cache) over the leaver's future bookings with their gaps, in spans of at most 60 days, and `handOverHost` takes that read and makes no outside call; a booking outside what was read is not moved ("their calendar could not be read: try again"). Test: L9 (a calendar block keeps one booking, the free one moves; every read fresh).
* Fresh I2 (a bulk reassign kept the "From" tag): fixed, `plat.task.bulk.reassign` ends it as assign and take do. Test: L4 (fresh-review I2), run fail-first.
* Fresh nit 4: the panel points a type they hosted alone to Settings → Booking types.
* Fresh nit 3 (the answer names case numbers for "Needs a lead representative"): kept, as the reviewer notes every role that manages staff sees all cases; the person needs to know which cases.
* The reviewer's suggestion of firm-wall checks for the two new routes: noted for the tech lead (the walls are PF-12's, proved by `check_pf12_walls.ts`; a per-route check could be a qa row).

Fresh reviewer re-review (diff da35fc9..d21bd0f): Approve d21bd0f019fe6ce9c7f7242d6d8153df857af1fe (journey 9/10); both Important fixed, nit 4 fixed, nit 3's reason accepted. The commits after it add only the review records and this body (moved to product/qa/reviews/, where the PR opener reads it).

## CI fix after ready (beb7ef2, check `fast`, run 49076180569)
The static sweeps read each audit write's entity, before and after only as literals; `front-office/sales/work-handover.ts` passed them through a helper. `check_case_feed.ts` failed in CI on beb7ef2 ("entity is dynamic and not known to this check"), and `check_aud_values.ts` locally once that was fixed ("no before"). Each lead and prospect audit line is now written with its literal entity, before and after; same lines, same words. After: `node product/tools/static-sweeps.mjs --base <merge base>` exit 0 (21 sweeps); `tests/check_case_feed.ts` 42/42; `tests/check_ag1_leaver_handover.ts` 30 PASS, 0 FAIL; API tsc 0 errors.

**Second CI fix (3a9a241, check `fast`, run 49077499895):** the port guard (`studio/tools/check-port-contracts.mjs`, PF-0c, P-606 (8)) failed: "WorkHandoverPort … has a real adapter … and no contract". New `ports/contracts/work-handover-port.contract.ts`, six behaviours from the port file's own sentences (a handler names its kind and keys; `open` counts the leaver's work, 0 for a person with none; to a person nothing is unassigned and what moved left the leaver; on skip nothing goes to anyone; writes only through the caller's transaction, so a rollback moves nothing; `prepare` never throws). Run in `tests/check_ag1_leaver_handover.ts` by `fakeWorkHandover` (now per leaver, moving only when its transaction commits: `pendingTransaction`), by `salesWorkHandover`, `taskWorkHandover`, `caseTeamWorkHandover` and `bookingWorkHandover` by name, and by every handler the registry holds (`workHandovers`). After: the check 94 PASS, 0 FAIL (exit 0; each adapter 6 of 6); `check-port-contracts.mjs` exit 0; the fast job's other steps run here exit 0 (static sweeps, plain words, Mergify scopes, route-has-screen, utc-day, count-any, graph, suite-exit, engine-hardcode, check-docs, decision-impact, ci-and-lists); `typecheck.mjs` no new type errors.
Mutation: the fake moving at once (outside its transaction) → its rollback case fails; `taskWorkHandover` answering moved work as unassigned → its "to a person" and rollback cases fail, by name and through the registry (86 PASS, 8 FAIL, exit 1); both restored.

**Third CI fix (f2620bc, pr-suites part 16, run 49079802266):** `check_csw3_firm_scope.ts` failed twice: "CS-W3 census pass: every case-side file that queries a case table is on ALLOW, PROVEN or SETS_FIRM" (this PR's new `api/src/team-handover.ts` queries `case_team_member`, on no list). It is on PROVEN with its reason (request routes only; every case read names the signed-in firm; the rows it changes come from that read); the census reads 72 files, 60 PROVEN. New `check_ag1_leaver_handover.ts` L10: another firm's case holding the leaver's case-side id is neither counted nor touched, their own firm's case moves (`caseWith` takes a firm). After, on an isolated copy (`isolated.sh rt_csw3 4496`): CS-W3 165/165 (exit 0); AG1-LEAVER 95 PASS, 0 FAIL (exit 0).
Mutation: `team-handover.ts`'s firm filter removed → L10 still passes (95/0): the database's firm walls also hide the other firm's case from a request in firm scope, so L10 proves the outcome (the wall holds), not that one filter.

**Fourth CI fix (f2620bc, pr-suites part 1, run 49079802266):** `check_pf6_staff_browser.ts` failed twice at BR-6 (the firm's only Owner deactivating themself): `locator.click: Timeout 30000ms exceeded … waiting for locator('[data-act-confirm]')`. This row's dialog shows the plain Deactivate button only for a person with no open work; with work, the plain deactivation is "Deactivate and leave them unassigned" (`data-handover-unassign`). The test's `act` now presses whichever the dialog shows; the check itself is unchanged (the server's SA-6-44 words, the Owner stays active). Searching every test that opens this dialog also found J-75 W8 reading the old words ("has 3 open tasks", "3 open tasks moved to"); the dialog counts all open work, "open items". After, each on its own isolated copy: PF-6 93/93 (exit 0; failed the same way here before the change), J-75 12/12 (exit 0), J-5 41/41 (exit 0, unchanged).

## Questions
Question for the tech lead 1: breaker F3: a refused receiver (e.g. suspended at that moment) refuses the whole deactivation (422 on the picker, person still active), so the person picks again; "never blocking the lock-out" is kept for module failures. Recommendation: keep (the choice is shown back at once).
Question for the tech lead 2: breaker F6: a booking moves only if the receiver already hosts its type (the database rule). Recommendation: keep; adding hosts to types is a booking-settings choice, not the hand-over's.
Question for the tech lead 3 (reviewer): on skip, the lead representative goes to the firm's default lead representative (AG1-LICENCE) rather than staying empty, and a moved booking is a reschedule, so the client gets the "rescheduled" email for a host change. Recommendation: keep both (the row's default-representative clause; the database's rule for a host change).
Question for the tech lead 4: "From <name>" reads the record's latest audit line by entity key; audit_event has no index on entity_key (no migration in this row). Fine at about 100 firms; a later index row if lists slow.
Question for the tech lead 5: no "Completes:" line: R1.75 has other rows (PF-29e, AG11-DEACT merged); whether this PR is R1.75's last is yours to say. Recommendation: add "Completes: R1.75" here if no other R1.75 row is open.

Duplicate check: searched open PRs and remote branches (only #6721, qa's after-merge record of #6643 and #6662), BACKLOG.md (the row; AG11-DEACT's amendment), main's code at 894427dfc (`grep -rni "Needs a new host\|Only host\|work-handover" api/src web/src`: none); none.
Docs read: none (no new library API: Prisma interactive transactions and `$executeRawUnsafe` as across `api/src`; PostgreSQL SAVEPOINT).
Cost: US$0 (no model call; live AI off).
