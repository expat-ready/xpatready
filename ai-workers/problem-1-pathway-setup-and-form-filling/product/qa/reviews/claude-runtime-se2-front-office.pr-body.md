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
* **S5 words (new, breaker r2 m2):** the case door tells the simulated front office to sign in as staff; no refusal calls them a configuration person. Failed first: the breaker's round-2 run read "works on configuration, not on cases".
* **`tests/check_se2_picker_session_browser.ts` (new, review r2 I1 / breaker r2 M1), 1440 px:** P1 Sign in › Front office lands on the staff Home with a staff session; P2 the header picker to Client A leaves no staff session and the case list answers as Client A; P3 the same from the Sign in cards; P4 a session made on the staff sign-in card is kept. **Failed first** on c30fc2a9: P2 and P3 FAIL (`{"actor":"user-P","status":200,"staff":true}`), 4/4 after.
* **Picker check P5–P7 (new, review r3 I1 and Nit 2, breaker r3 M1):** P5 a hand-off button ("Hand to Client A") on a case the front office opened sends no staff session for Client A; P6 another tab choosing Client A, then a reload, sends none; P7 Front office then at once Client A keeps none. **Failed first** on d48d729d's web (P5 leaked staff calls as user-P; P6 `{"actor":"user-P","staff":true}`; P7 200 with a staff session on /home), 7/7 on 0825c4004e. The fix is in `staffToken()` (`session.ts`): a picker-made session is only ever sent for the person it was made for, whatever route changes the person.
* Breaker run (permissions): round 2, below.

Mutation: `billing` mapped to OWNER in `rolesOf` → 7 lines fail (S1 ×3, S4 ×3, S5 Owner wall); restored. Mutation: the migration's `'user-F'` taken out → S7 fails (run); S6 ×2 failed the same way on 38a2e92e, which had no migration (the fail-first run).

## Checks and results
On 4903560553, isolated copies (never :4400), `AI_LIVE=off` (US$0):
* `check_se2_front_office_person.ts`: **27 passed, 0 failed**; `check_se2_picker_session_browser.ts`: **4/4**.
* Suites freeing the seat (`freeSampleSeat`, which now throws if the seat is still held): pf5 34/0, pf19r 27/0, pf4bs 35/0, pf4b 57/0, pf4 121/121, pf3 75/0, pf16 47/0; bk4a 22/22; c611 (the persona line passes; its IMM 5475 line fails on main too).
* Census of every suite that invites into the Sample firm: 32 top-level suites via `run-suites.sh --only` all PASS; journeys j_20 66/66, j_48 41/41, j_5 41/41; j_6 58/63 after the fix (W5 failed on the plan limit before `freeSampleSeat`; its 5 P1-A4 lines fail only because it spawns `tsx` without `--tsconfig`, esbuild refusing `core.ts`'s decorators: run as its usage line does, `check_pf6b_permission_rules.ts` gives 42/0); qa478 7/7, qa_ij1 31/31, qa_ij2 18/0, qa_r147 9/9, qa_r15 13/13, qai_a 24/24, qa477 5/5, qagate 20/0; `qa/check_r16_walk.ts` fails at W2 (no money or licence `group` in Compare roles: written ahead of screens, no such group in `web/src` on main; SE-2 touches no Team screen).
* **After merging main (214 commits, 14 Dec), on the merge:** no migration on main redefines `aud_event_actor_type` (SE-2's stays the newest); `check_se2_front_office_person` 27/0, picker 4/4, bk4a 22/22; the suites main added or changed that invite into the Sample firm or count its staff: pf18s 28/28, pf5t 35/35 (a first run timed out on Terms' Show more button, not stable; passed on the re-run), pf6_staff 93/93, pf6a 52/52, j_20 66/66, qa_gj13 10/10; the all-screens sweep signs in fixed people (user-R, user-O), so user-F does not change it.
* **Round 3 (d48d729d, diff-only, Lead 9):** review Changes (I1 the picker's session still leaked through the hand-off buttons, "Continue as" and another tab; Nit 2 the sign-in race), breaker Changes (the same M1; the roles seed, escalation, Owner-only, seats, other firm, sign-off and audit all held; m1 IJ-1's deliberate session kept whoever the person is, existing rule, for the Lead; m2/m3 `engine/runtime/team.ts` refusal words, existing). Fixed on 0825c4004e: picker check 7/7, pf6a 52/52, bk4a 22/22, pf31 multitab 76/76, qa_ij1 31/31.
* **Round 4, the last (13a06051ef, diff-only d48d729d..13a06051, Answers Lead for Lead 9):** review **Approve** (the leak fixed at the root: every send of the staff session goes through `staffToken()`; import cycle safe; no update during render; picker check 7/7), breaker **Approve** (about 300 /api requests on every route that changes the person, none for anyone but user-F carried the staff session; no React warning in a development build). Left for the tech lead, not changed after the last round: review Nit (`pickerNow()` prefers a stale stored marker when sessionStorage writes are refused, session.ts:306-309) and breaker Minor (Front office → Client A → Front office with the first sign-in answered last keeps a token the second sign-in revoked: "Signed in elsewhere", no data shown; a per-call sequence number would fix it).
* Typecheck: api and web, no new errors; `graph.mjs --check` exit 0; count-any 413 = base 413; `pr-body-check.py` OK.
* Breaker round 2 (c30fc2a9): B1 fixed (every write in the attack set audited as user-F, 0 unaudited, 0 5xx); M1 fixed here; m1 (as Admin the simulated person can run a hand-over, audited) kept by the ruling and named in the persona comment; m2 fixed. Review round 2 (c30fc2a9): Block on I1 (fixed here) and the seat nit (fixed).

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
