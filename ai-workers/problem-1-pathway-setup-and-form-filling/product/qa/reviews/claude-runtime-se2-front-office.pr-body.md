Title: migration: runtime: SE-2 — the Sample firm's front office and accounts person, Admin + Billing and finance (R1.80)

Migration: `20261213180000_audit__se2_front_office_actor` (one `CREATE OR REPLACE FUNCTION aud_event_actor_type`, `user-F` added; Lead 7's ruling 2 on #6896). Shared contract: `ports/audit.ts` `CaseActor` gains `user-F`. Item: R1.80 (Should). Row: SE-2 (BACKLOG, "Ready rows, shaped SHAPE-SE").

## What and why
The Sample firm gets its front office and accounts person (founder A629: "users with different of admin"; `design/sample-estate-2026-12.md` §2a): **one Sample staff member, `user-F` (a realistic Sample name by IR-2b's rule), with exactly ADMIN and BILLING_FINANCE**, seeded like the other staff, and on the Mac persona switch.

* `samples/firms.json`: one person on `sample-firm`, duties `front_office` and `billing` (they only choose roles, see the file note), no licence, `front.office@sample-firm.example.com`.
* `api/src/platform/seed-sample-firms.ts`: `rolesOf` maps `front_office` → ADMIN and `billing` → BILLING_FINANCE; the seed stays idempotent (it adds only a missing person).
* `api/src/core.ts` `RUNTIME_ACTORS` and its mirror `web/src/lib/simulated-people.ts` (BK-4a's rule): one simulated person, `user-F`.
* **Round 2, after Lead 7's rulings on #6896:**
  1. **Role.** One person, Admin + Billing and finance (the tech lead took the recommendation; the founder's Question 2 stays open). The Admin role carries `agent/case:edit`, `case:assign`, `case:submit` and `staff:manage`, so **signed in, the person may work cases and run the case team**, as the role table says; they may never sign off or be representative of record (no licence, no sign-off keys).
  2. **Audit (breaker B1).** A signed-in case write by `user-F` was saved with no audit line and answered 500: the audit's actor words are closed lists. The migration adds `user-F` to `aud_event_actor_type`; `CaseActor` (`ports/audit.ts`) and `actorTypeOfWord` (`api/src/platform/audit/context.ts`) gain the same word; `tests/journeys/j_8.ts`'s copy of `CaseActor`'s pattern follows.
  3. **Seats (reviewer I1).** With 4 of 5 seats used, the suites that invite into the Sample firm free one seat at their own setup through `tests/lib/sample-seat.ts` `freeSampleSeat` (the front office person deactivated: no seat, no live Admin).
  4. **Picker (reviewer I3).** Choosing "Front office" on the Sign in page or the header's person picker signs them in through PF-4's local stand-in (`signInSimulatedStaff`, `web/src/modules/platform/session.ts`) and opens the staff Home (`homeOf` → `/home`); before, it opened `/cases`, which refuses them (403). Off a local copy the stand-in is refused and the Home shows the sign-in card.

## Done when → the test that proves it
`tests/check_se2_front_office_person.ts` (scratch database, every migration, for S1-S3, S7, S8; a fresh isolated copy with the Visitor visa released for S4-S6):
* S1: the seed adds the person once with exactly ADMIN and BILLING_FINANCE, no licence (pass); a second run adds nothing (pass); with the person gone, a run adds exactly them (fail side); `rolesOf` never gives Owner, Case manager or Case officer for these duties.
* S2: `sample-firm` uses 4 of its 5 seats by the app's own count (`seatsUsed`, `seatLimitOf`); the solo firm unchanged.
* S3: the Owner's, second representative's and Case Officer's roles unchanged; a case opened with no officer named still gets `user-O`; the person cannot be representative of record.
* S4: their `me` lists ADMIN and BILLING_FINANCE with the front-office (prospect, booking) and billing (invoice, payment, billing report) keys; no sign-off key, no represent duty, no Owner-only key.
* S5: as the simulated person the case door answers 403; signed in, the invoices and subscription invoices answer 200; the Owner-only card payment account 403 (the Owner 200).
* **S6 (new, B1 and I2):** signed in, the person opens a case (201: the Admin role works cases) and the opening is audited as `user-F` (FIRM_STAFF); no case they made lacks its audit line. **Failed first** on 38a2e92e: 500, the case saved, 0 audit lines.
* **S7 (new, B1):** every simulated person is taken by `CaseActor`, `actorTypeOfWord` and the database trigger with one type; an unknown id (`user-Z`) by none. **Failed first**: `user-F` port false, code SEED, db null.
* **S8 (new, I3):** the front office person's first page is the staff Home with a staff sign-in on `sample-firm`; every other person starts where they did. **Failed first** (no such function).
* `tests/runtime/check_c611_team.ts`: the persona agrees with the file.
* Breaker run (permissions): round 2, below.

Mutation: `billing` mapped to OWNER in `rolesOf` → 7 lines fail (S1 ×3, S4 ×3, S5 Owner wall); restored. Mutation: the migration's `'user-F'` taken out → S7 fails (run); S6 ×2 failed the same way on 38a2e92e, which had no migration (the fail-first run).

## Checks and results
RESULTS

## Duplicate check
Duplicate check: searched `BACKLOG*.md`, `history/BACKLOG-done-*.md`, `qa/BUGS.md`, the open PRs (list read 13 Dec 17:1x UTC) and main's code for `SE-2`, `front_office`, `BILLING_FINANCE` seed, `walk-personas`, `user-F`; found FD-2 (BACKLOG, front door: "+ Front office as Admin and Accounts as Billing and finance", not built), as the row says. This PR takes only FD-2's `firms.json` part, as one person (the row's split, P-526); FD-2 keeps its walk sign-in routes. Otherwise none. SE-1's files (`finished-story.ts`, `samples/finished-story.json`) untouched. #6888 (IJ-4) also edits `api/src/core.ts` (its actor), not `RUNTIME_ACTORS`'s rows.

Docs read: none (no new library API).

## On the demo
After merge, at :4400: Sign in › More people › "Front office" (or the header's person picker) opens the staff Home signed in as the front office person; Leads, Bookings, Plan and billing and Cases open from the menu; Team shows 4 of 5 seats. The seed adds the person on the next start-up; the migration runs with it.

## Cost
US$0 (no model call).

## Questions
1. Founder's Question 2 (one person or two): **the tech lead took the recommendation** (Lead 7 on #6896, P-1013): one person; the founder's answer can change it later (one `firms.json` line and the plan size).
2. Lead 7's rulings 2-4 (migration, seats, picker) are built as ruled; no open question from this lane.

Stop after 3 tries, then "Question for the tech lead". Round 1 stopped for rulings, not on a failed try.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotoXC9aM3HbBMgXfd2
