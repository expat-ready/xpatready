Title: runtime: R1.98 CP9-2 — company contacts as portal users (primary seat, additional seats behind the plan extra, company revoke)

No migration: writes CP9-1's `platform_client_seat` only. No shared contract changed. Shared file touched: `api/src/platform/client-identity/staff/service.ts` (PF-4pw's invite path): one eligibility rule (an optional seat hook; a live company seat counts as a principal's case, so Resend works for a seated contact), and a person's revoke also revokes their company seats (break 4). The person route's invite still refuses a contact with no case and no seat.

## Explainer
What changed: staff can now give an employer's people a login to the client portal. On a company client that has an LMIA file, staff invite the company's primary contact (they get an email link, as an individual client does). If the firm's owner has switched on the plan extra "Additional company seats", staff can also seat the company's other contacts. Staff can pause, restore and revoke a seat, or revoke the whole company at once: every seat ends; people whose only access was that company are signed out at once, while someone who is also the firm's individual client keeps their session and their own case.
Why: BACKLOG CP9-2 (GJ7 Employer and LMIA, R1.98): AG-15-10 (primary contact as a portal user), AG-15-12 (additional seats, a plan extra, SA3-D20), AG-15-13 (revoking the company ends every seat); concept `screens/CP-9-employer-portal` BR-7, BR-10, BR-11 and §7 Q2 (Lead 68).
What could break: nothing that runs today. The person route (`/api/platform/clients/:personId/portal/invite`) still invites principals only; nothing seats anyone by itself; there is no screen yet (CP9-5).

## What and why
* `api/src/platform/client-identity/staff/company-seats.ts` (new): `CompanySeats` and its controller under `/api/platform/client-identity/companies/:companyId/portal` (the concept §6 prefix):
  * `POST seats/primary` (`agent/portal:invite`): the company's live PRIMARY contact (`fo_company_contact` role PRIMARY) gets the PRIMARY seat. No primary contact → 409 `NO_PRIMARY_CONTACT` ("Mark a primary contact on the prospect page first", BR-10); a live PRIMARY seat already → 409 `SEAT_EXISTS`.
  * `POST seats { contactId }` (`agent/portal:invite`): an ADDITIONAL seat for another live contact, only with the extra on: else 403 `EXTRA_OFF` with `extra: "portal.corporate_seats_extra"` and the concept's words "Additional seats are a plan extra. Your firm's owner switches it on in Settings." (BR-11).
  * Both: the company must be the client of an LMIA file (a firm case whose `case_client.fo_company_id` is the company; until CS-98b any case of that company client, as the row says) → else 422 `NO_LMIA_FILE`. A contact with no account (or a revoked one) is invited through PF-4pw's path (`ClientPortalAccess.inviteSeat`: MessagePort, TRANSACTIONAL, PENDING_ACTIVATION), the seat written in the same transaction, after an accepted send only; a contact who already holds an account (invited, active, paused: e.g. also an individual client) is seated without a new email.
  * `POST seats/:seatId/suspend { reason }`, `…/unsuspend`, `…/revoke` (`agent/portal:manage`). Paused: the session is kept (BR-7 `SEAT_SUSPENDED`). Restoring an ADDITIONAL seat needs the extra.
  * `POST revoke { reason? }` (`agent/portal:manage`): every live seat REVOKED (AG-15-13); sessions end, and live invitation links void, only for accounts with no other live access (not a case's principal client, no other live seat: Q2); one audit line on the company with the counts.
  * `seatAccess(db, firmId, accountId, companyId)`: the read rule CP9-3's employer reads call: a revoked seat → 403 `SEAT_REVOKED` "Your access to <company>'s files has ended."; paused → 403 `SEAT_SUSPENDED`.
  * The plan extra: setting `portal.corporate_seats_extra` (registry line, boolean, off by default; change key `agent/subscription:upgrade`, which only the Owner role holds in PF-3's seed: "the firm's owner switches it on").
  * Locks: PF-4pw's per-person lock first, then one per company, in every writer (no lock-order inversion with the invite path).
  * One audit line per action (`platform.client.seat_granted`, `seat_suspended`, `seat_unsuspended`, `seat_revoked`, `company_access_revoked`), no email on any.
* `staff/service.ts`: `SeatHook` and `inviteSeat(ctx, personId, "invite" | "resend" | "reinvite", seat)`; in `send`, with a hook the hook's company check replaces the principal rule, and the hook writes the seat once the account exists; without one, a live seat on the account counts as a principal's case (break 3). `move` to REVOKED also revokes the account's live seats (break 4).
* Re-seating: a contact whose account is invited and not active gets a fresh link through Resend's path (break 3); a REVOKED account is re-invited only with `agent/portal:manage` (review I2, break 1); the PRIMARY contact never takes an ADDITIONAL seat, 409 `USE_PRIMARY` (break 6).
* `features/platform-company-seats.ts`: registers the controller and service (PF-4pw's feature file is unchanged, so its provider count holds).
* `MODULE.rows/CP9-2.md`: the card's entry points, table and test.

## Plan
1. Seat hook in PF-4pw's invite path (the one eligibility rule). 2. `company-seats.ts`: company rule, extra, primary and additional seats, seat moves, company revoke with Q2's session rule, `seatAccess`. 3. `tests/check_cp9_2_company_seats.ts`, each rule pass and fail. 4. PF-4p, PF-4pw, CP9-1 suites unchanged.

## Done when; stop after 3 tries
Done when (BACKLOG CP9-2, word for word): Per CP9-C BR-7 (M4) (Lead 68, 8 Dec 17:0x IST, on CP9-C §7 Q5): error codes as the concept names them (a revoked seat's read → 403 `SEAT_REVOKED`); revoke ends sessions only of accounts with no other live access, the person's own cases stay (CP9-C §7 Q2). `tests/check_cp9_2_company_seats.ts`: invite the primary contact → PENDING_ACTIVATION; an additional seat with the extra off → 403 naming the extra, with it on → invited; a contact of a company with no LMIA file → 422; revoke the company → every seat REVOKED and a live session refused at once; an individual principal's invite still passes (PF-4p suite unchanged)
Stop after 3 tries on the same failing test, then "Question for the tech lead".
* invite the primary contact → PENDING_ACTIVATION: **S1 pass** (account PENDING_ACTIVATION, one PRIMARY seat, link works); **S1 fail** again → 409, no primary contact → 409.
* additional seat, extra off → 403 naming the extra; on → invited: **S2 fail** 403 `EXTRA_OFF`, `extra: portal.corporate_seats_extra`, nothing sent; **S2 pass** invited, ADDITIONAL seat.
* no LMIA file → 422: **S3 fail** primary and additional, 422 `NO_LMIA_FILE`, nothing sent.
* revoke the company → every seat REVOKED, a live session refused at once: **S4 pass** 4 seats REVOKED; the seat-only sessions → 401 `SESSION_ENDED`; **S4 fail (Q2)** the person who is also an individual client keeps the session and `/api/portal/cases` 200; a revoked seat's read → 403 `SEAT_REVOKED`.
* an individual principal's invite still passes: **S6 pass** on the person route; `check_pf4p_client_identity.ts` and `check_pf4pw_portal_access.ts` unchanged and green (below).

## Checks
* `tsx … tests/check_cp9_2_company_seats.ts`: **55 passed, 0 failed** (exit 0), on the head.
* Pack on a fresh isolated copy (`isolated.sh runtime_cp91 4691 start --ttl 60` … stop in one command): `check_cp9_1_seat_schema.ts 4691 xr_studio_runtime_cp91` 53/0 (Parts A and B) and `check_cp9_2_company_seats.ts` 53/0, exit 0.
* Type check: the whole-project `tsc --noEmit` is killed for memory in this container (exit 137); `tsc --noEmit` on the changed API files and their imports: exit 0 (it caught three literal-widening errors in `firmScope` filters, fixed after round 2).
* PF-4p unchanged: `check_pf4p_client_identity.ts` **67 passed, 0 failed**; `check_pf4pw_portal_access.ts` **74 passed, 0 failed** (its DW11 list of the invite service's callers gains `company-seats.ts`, a staff route: review I1).
* `check_pf12_walls.ts` 111/0, `check_csw4_walls.ts` 65/0, `check_features_registry.ts` 27/0 (the suites `--changed` named as risk for these files); `check_cp9_1_seat_schema.ts` Part A 47/47 (Part B needs the isolated copy: the pack step).
* `run-suites.sh --changed origin/main..HEAD` chose 259 suites (a file named `service.ts` matches every suite naming one) and hit its 590 s limit before a result (exit 124); per `/next` §4 only the touched files' suites ran here (above); the PR's GitHub check runs the rest.
* `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 at base, 413 now.
* Walk at 1440 px: no screen in this row (staff panel CP9-5, portal pages CP9-4); API-only, walked by the suite's HTTP calls.

Duplicate check: searched `BACKLOG.md` and `history/BACKLOG-done-*.md` (CP9-2 only as this row; CP1-EMPLOYER "Dropped as covered" by CP9-2..6), open PRs naming CP9-2 (#6716 is CP1-PORTAL-TODO's records PR, it names CP9-2 only as a related row), remote branches (none), `git log origin/main --grep CP9-2` (only SHAPE-GJ7's records commit), `qa/BUGS.md` (none), `main`'s code (`staff/service.ts` invites principals only; nothing writes `platform_client_seat`); none.
Docs read: none (no new library API: NestJS decorators, Prisma client and zod as already used in `staff/service.ts` and `portal-switch.ts`).
Card: `api/src/platform/MODULE.rows/CP9-2.md` (entry points, table, test).
Mutation: not run (no mutation suite named for this area).

On the demo: nothing to click yet (no screen until CP9-5). Through the API at :4400 as Owner: `POST /api/platform/client-identity/companies/<company id>/portal/seats/primary` on a company client with a case.
Cost: US$0 (no model call, live AI off).
Context share: about a third of one session.

## Review and break
* Round 1 (fresh Opus reviewer) on 313c6712ea: **Changes**: I1 PF-4pw DW11 red, I2 re-seating a revoked account with `agent/portal:invite` only, I3 seat-move lock order; N1-N3. Fixed in 23a4fdb48f (I1-I3, N1 409 `SEATS_CHANGED` when a seat appears mid-revoke, N2 single-seat revoke tests, N3 wording).
* Break round 1 (`qa/reviews/claude-runtime-cp9-2.break.md`) on 313c6712ea: 0 Blocker, 4 Major, 4 Minor. 1 and 2 = I2 and I3 (the breaker re-ran its deadlock probe on 23a4fdb48f: 0 deadlocks); 3, 4, 6, 7, 8 fixed in 0a62156f82 with a fail test each (7's "use Resend" is now true: 3); 5 (a revoked seat-only person signs in again) is Question 2 below.
* Round 1's `Reviewer: Changes 313c6712ea…` PR comment: the lane's comment post was refused in this session (quoted here, not routed around, P-892).

* Round 2 (diff since 313c6712ea) on 0a5863ffa6: **Approve**, 0 Important, Nits N4 (a person revoke's line names the seats it ended), N5 (a test clause proving nothing), N6 (403 code `MISSING_PERMISSION` as the guard's). After it, a file-only type check found three TS2322 errors (string literals in `firmScope` filters need `as const`): fixed together with N4-N6 in the next commit, so round 3 is a fresh reviewer's whole-head review (REVIEW.md §6).

* Fresh reviewer, whole head 1cdc576d24 (`review-fresh.md`): **Changes**: I1 a Case Officer (invite only) could give back a seat a manager revoked (re-seat after a seat or company revoke, at once, no email); N1 a malformed seat id said "No such company."; N2 "own case stays" proved by a 200 only. Fixed in the next commit: a person with a REVOKED seat at this company is re-seated only with `agent/portal:manage` (403 `MISSING_PERMISSION`, fail test: a Case Officer after the company revoke; pass: the Owner); "No such seat."; the dual person's `/api/portal/cases` answer holds their own case number. CP9-2 55/0; file type check exit 0. Fresh reviewer's round 2 (diff 1cdc576d24..5fe19a2155): **Approve 5fe19a21552054dc97f3a84e8e7db294db950de2**, 0 Important, 0 Nit (`review-fresh.md`). The commit after it adds only this record and the review file (no code).
* Fresh reviewer's notes for the Lead, alongside Questions 1-3: BR-7's sign-in refusal may fit CP9-3 better than CP9-4 (CP9-4's touch list is web-only); BR-10's per-seat "End sessions" can use PF-4pw's per-person `sessions/end` in CP9-5.

## Questions
Question for the tech lead 1 (scope "Only these files", AG-15-12): CP9-1 made `platform_client_seat.scope` (ALL_ROSTER, LISTED) but no table holds a LISTED seat's files, so "scope" cannot be built without a migration, which this row rules out. Recommend: a small row CP9-2s (runtime, migration: one table `platform_client_seat_file (seat, case)` with CP9-1's wall and trigger, plus `PUT seats/:seatId/scope`), before CP9-3 reads scope. Built here: every seat is ALL_ROSTER; no scope route.
Question for the tech lead 2 (BR-7, sign-in after a revoke): a seat-only account whose seats are all revoked keeps its ACTIVE account (Q2: never revoked as a person), so it can sign in again and would land on an empty Home; BR-7 wants 403 `SEAT_REVOKED` at sign-in. That is `client-identity/sign-in.ts`, not in this row's touch list. Recommend: CP9-4 adds it with its Home routing (it already touches `home-page.tsx` and the seat codes in `states.tsx`), using `seatAccess`.
Question for the tech lead 3 (merge, `front-office/duplicates/merge/columns.ts:45` "whether a merge re-seats: CP9-2's question"): a seat's company never changes (CP9-1's trigger), and these routes refuse a merged-away company (404). Recommend: a merge does not re-seat; the merge row revokes the merged-away company's live seats in its transaction (same session rule) and staff seat contacts again at the survivor.
Not silent, a choice: the row says additional seats are "grant, suspend, revoke, scope, only while the extra is on"; built: granting and restoring need the extra, but pausing and revoking a seat do not (taking access away never waits on a plan). Recommend keeping it; say so if the row means otherwise.
The switch's own route (the owner turns the extra on in Settings) is the plan-extras row (DEV-HANDOVER: "Ask the product owner before building the plan-extras row"); the test writes the setting directly.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotvF1uLwMvD52WwmDm
