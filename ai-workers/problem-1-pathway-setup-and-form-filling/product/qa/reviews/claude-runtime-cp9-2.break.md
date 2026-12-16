# CP9-2 break round 1: company contacts as portal users (runtime, identity)

Target: `claude/runtime-cp9-2` at **313c6712ea** (`staff/company-seats.ts`, the seat hook in `staff/service.ts`).
Spec: BACKLOG CP9-2; concept `screens/CP-9-employer-portal` BR-7, BR-9, BR-10, BR-11, §7 Q2; CP9-1's migration `20261208160000_…cp91_seats`.
Harness: a copy of `tests/check_cp9_2_company_seats.ts` (scratch database on :54329, small Nest app, the real MessagePort) with probes
added, run as `studio/tests/tmp_break_cp92_*.ts` (deleted afterwards; scratch databases dropped). The builder's suite is 43/0 at 313c6712ea.
While this round ran, the builder pushed 23a4fdb48f (review round 1). Findings 1 and 2 are fixed there. I re-ran the race probe
against that code and it held (below). Findings 3 to 8 still apply to the code in 23a4fdb48f (its diff does not touch them).

Severity counts: 0 Blocker, 4 Major, 4 Minor.

## Findings

1. **Major: the Case Officer key bypass (fixed in 23a4fdb48f).** Did: Owner `POST /api/platform/clients/<PD>/portal/invite`, then `…/revoke`.
   PD is an individual principal and the PRIMARY contact of a company with an LMIA file. Then, as a Case Officer (`agent/portal:invite` only):
   `POST …/companies/<C2>/portal/seats/primary`. Expected: 403, because re-inviting a revoked account is `agent/portal:manage` (AG-15-8,
   BR-9). The person route answers 403 MISSING_PERMISSION for the same officer. Actual: 200 `sent:true`. The account went
   REVOKED → PENDING_ACTIVATION with a live link, and the plan extra was not needed. `company-seats.ts:172-173` (313c6712ea).
2. **Major: concurrent seat moves deadlock against the company revoke, giving 500s and seats left live (fixed in 23a4fdb48f).** Did: 8 seats
   ACTIVE, then at the same moment `POST …/portal/revoke` and `seats/:id/suspend` or `…/revoke` on each seat, for 15 rounds. Actual: 24 of 135
   answers were 500 (`pg_stat_database.deadlocks` = 24). The company revoke itself answered 500 in 6 of 15 rounds and left 4-5 seats live,
   with no sessions ended. Cause: `moveSeat` locks the seat row (`seatOf … for update`, line 214) before the person lock (line 215).
   `revokeCompany` takes person, then company, then the seat rows (`liveSeats … for update`). The same probe on 23a4fdb48f: 0 deadlocks;
   116 answers 200 and 19 answers 409 (the retry code).
3. **Major: a seat-only contact whose link expired, bounced or was voided can never get a new one.** Did: seat a contact with no other
   access (PENDING_ACTIVATION), then `POST /api/platform/clients/<PS>/portal/resend`. Expected: a fresh link, since BR-9 says "Invite/Resend
   need `:invite`" and the company routes have no resend. Actual: 409 `NOT_PRINCIPAL` ("Only the principal applicant…"), because `send` keeps the
   principal rule for a resend (`service.ts:111-112,178-180`). Then revoke both companies: the links are voided and the account stays
   PENDING_ACTIVATION. Re-seat the contact: 200 `sent:false`, 0 live links, and resend is still 409 NOT_PRINCIPAL. The person cannot activate
   at all. The only way out is the undocumented person-route revoke, then a seat revoke, then a re-seat (`company-seats.ts:171-175`).
4. **Major: revoking a person does not end their seats, so a later re-seat elsewhere silently brings an old seat back.** Did: PT
   holds an ACTIVE PRIMARY seat at C4. Owner `POST /api/platform/clients/<PT>/portal/revoke` → the account is REVOKED, but the C4 seat stays
   `PRIMARY:ACTIVE`. Then seat PT at C2 (`seats`, extra on): the account is re-invited, and once active, `seatAccess(PT, C4)` returns the
   ACTIVE seat. Nobody granted C4 again. A staff revoke of the person reads like "all access ends" (AG-15-6), yet C4's seat survives it. The
   panel also shows a live seat on a REVOKED account. `service.ts:139-143` does not touch `platform_client_seat`, and `company-seats.ts:172`
   reinvites without looking at the account's other seats. On 23a4fdb48f this needs the `:manage` key, but it still happens.
5. **Minor: a revoked seat-only person can sign in again.** Did: revoke the company, then `POST /api/portal/session/local` with the
   contact's email → 200 and a token. BR-7 asks for 403 `SEAT_REVOKED` at sign-in. Not counted as a Major because the builder raised it
   (PR Question 2: CP9-4, `sign-in.ts` is outside this row's touch list). The session sees no employer data today; it lands on an empty Home.
6. **Minor: the PRIMARY contact can be given an ADDITIONAL seat, which then blocks "Invite the primary contact".** Did: extra on,
   `POST …/C3/portal/seats {contactId: <the PRIMARY contact>}` → 200 ADDITIONAL. Then `seats/primary` → 409 `SEAT_EXISTS` "This
   contact already has a seat". So the company has no PRIMARY seat and the primary invite cannot be done without a revoke first (BR-10 "Primary
   first"). `add` does not refuse role PRIMARY (`company-seats.ts:100`).
7. **Minor: the wrong next step under concurrent primary invites.** Did: 4 concurrent `seats/primary` for a contact with no account →
   one 200 and three 409 `PORTAL_STATE` "…use Resend for a fresh link". Resend is NOT_PRINCIPAL for this person (finding 3). The data held: one
   seat and one invitation. `service.ts:103, 286`.
8. **Minor: `seatAccess` throws a Prisma error on a malformed company id.** Did: `seatAccess(db, FA, account, "nope")` → it throws
   `Invalid db.platClientSeat.findFirst()`, which becomes a 500 if CP9-3 passes a raw path param. Every route here checks the id first
   (`idOk`). `seatAccess` is an exported rule and does not (`company-seats.ts:61-64`).

## What held
* Cross-firm: firm B's contact id on firm A's company → 404 "No such contact.". The suite's cross-firm, random and malformed company or seat ids
  → 404, and a seat id under another company → 404.
* A contact whose link ended (`valid_to` set) → 404, no account made. The CP9-1 trigger backs this.
* An email held by another account (`ind@example.test`, held by an individual principal) → 409 `EMAIL_TAKEN`, no account, no seat.
* Concurrency: 6 concurrent grants of one contact → one 200 and five 409 `SEAT_EXISTS`, one seat. 4 concurrent primary invites → one seat and
  one invitation. Grants racing two company revokes (6 rounds, 9 requests each): no 500, no deadlock. Each grant is serialized before or after
  the revoke under the company lock, so no seat survived a revoke it preceded.
* Dual person (individual client + seat): the session is kept after the company revoke, and the seat read is 403 `SEAT_REVOKED` (the suite and
  my C2 revoke). A seat-only session → 401 `SESSION_ENDED`. A seat-only person still seated at a second company keeps their session.
* The person-route invite of a non-principal is still 409 `NOT_PRINCIPAL` (no widening outside the hook).
* Keys: Read only → 403 on all 6 routes. Case Officer → 403 on unsuspend, seat revoke and company revoke. No token → 401. With the extra off,
  an additional seat and a restore → 403 `EXTRA_OFF` naming the extra.
* Input: a 301-character reason → 422. A French/CJK/Arabic reason → 200. A bidi override in the reason → 422. An array body → 422.
  Uppercase company and contact ids are accepted and resolve to the same rows (the answer echoes the uppercase `companyId`, harmless).
  A JSON `null` body → 400 from the framework's parser (not this row).
* Company names with markup go into `SEAT_REVOKED` as plain JSON text (escaping is the screen's job). No error answer leaked another firm's data.

## Not checked
The screens (CP9-4/5), scope LISTED (PR Question 1, no table), merge re-seating (PR Question 3; my merged-company seed hit
`fo_dup_company_tombstone`, so the route's `mergedIntoId: null` check and CP9-1's trigger were read, not run).
