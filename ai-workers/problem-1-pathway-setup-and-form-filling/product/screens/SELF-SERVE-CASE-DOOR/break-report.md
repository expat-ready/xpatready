# SELF-SERVE-CASE-DOOR (R1.72): break report, permissions

Tested by the breaker on 19 Dec 2026. Branch `claude/self-serve-case-door-1797656049`, head 4b6b3e780b (PR #7889). The
branch then moved to c7ccb5d387, which changes only the check file. Isolated copy `br_r172` on :4632 (`AI_LIVE=off
PLATFORM_IDENTITY=local`), now stopped. No model calls, US$0. Scripts are in the scratchpad, not committed.
Setup: one firm signed up through PF-5's public sign-up. Its Owner invited a Case Manager (CM), a Case Officer (CO) and a
third person X, whose roles were changed with `PATCH /api/platform/staff/:id/roles` while X's token stayed the same.
Clients were won from leads added by hand (engage, conflict check, convert). The Visitor visa was released with
`tests/runtime/setup_visitor_visa.ts`. "Another firm" means sample-firm's user-R or user-O.
Upload door = tus `POST /api/platform/files/uploads` with `door STAFF` and `lineId` (a checklist line of the case).

## Findings

**F1 Minor (new in this diff): Sample person user-F (Admin + Billing) can now open cases and upload; on origin/main they could not.**
Steps: sign in with `POST /api/platform/session/local {firmKey:"sample-firm", actorId:"user-F", secondStep:true}`.
Then `POST /api/runtime/clients/<won sample-firm client>/cases {combinationId:<VV>, clientActor:"user-Q", idempotencyKey}`
answers 201, and the upload door answers 201 then PATCH 204 (`case_document.uploaded_by = user-F`).
On origin/main the door used `actorOf("user-F")`, whose simulated duties are `front_office, billing`. createCase's
`need(actor,"case")` (runtime.ts:344) and the upload door's B6 check (staff-door.ts:52) refused that person.
Now `staffCaseUser` takes duties from live grants, and ADMIN holds `agent/case:create`, `agent/case:edit` and
`agent/document:create` in `platform_role_permission`. This matches PF-3's catalogue and the brief ("roles from live
grants"), so it is probably intended. But it breaks "Sample people open and upload as before" for this one person, and
the PR does not mention it. user-O and user-R behave as before (see Held).

**F2 Nit (new in this diff, cannot be reached through the API): a staff row whose `actor_id` names another firm's Sample person writes that person's id into this firm's records.**
Steps, by SQL only: `update platform_staff set actor_id=null where actor_id='user-S'`, then
`update platform_staff set actor_id='user-S' where id=<firm A CM>`. With CM's token, New case answers 201: the case is
in firm A, and its `case.opened` audit line names `staff:<CM id>`, but `runtime_case.created_by = 'user-S'`.
A staff upload on a firm A case stores `uploaded_by = 'user-S'`.
Source: case-person.ts:60 accepts any actor id that `simulatedFirmKey` knows, whatever its firm; staffActorOf then uses
it as the person's id. Firm walls held: the firm, the reach and the audit line are all the session's.
On origin/main the same row was refused, because createCase found sample-solo ≠ the session's firm (runtime.ts:362).
No API writes `platform_staff.actor_id` (only the seed and demo-reset do), and the column is unique, so this needs a
database edit. The comment at case-person.ts:58-59 accepts it on purpose. It is listed for the record only.

No Blocker or Major found.

## Attempts that held (expected = actual)

| Attempt | Answer |
|---|---|
| READ_ONLY at the offer door, New case and LMIA | 403 MISSING_PERMISSION "Case: create" |
| READ_ONLY at the upload door | 403 "Your role cannot add documents to cases" (the key is now checked first, staff-door.ts:50) |
| X changed to SALES_INTAKE, then BILLING_FINANCE, with the same token: all four doors | 403 each time. Grants are read live; a role ended after sign-in counts at once |
| X changed back to READ_ONLY: replay of CM's idempotency key; upload | 403 / 403 |
| X deactivated (`POST /platform/staff/:id/deactivate`), old token: New case and upload | 401 STAFF_NOT_ACTIVE |
| CO suspended (SQL), old token: New case and upload | 401 STAFF_NOT_ACTIVE |
| Firm set to SECURITY_LOCK: New case and upload | 401 FIRM_LOCKED |
| Firm set to PAYMENT_HOLD: New case | 402 PAYMENT_HOLD |
| Staff `actor_id = 'user-Q'` (a client login): New case; upload | 409 NO_CASE_USER / 403 NO_CASE_USER (B6 kept) |
| Staff `actor_id = 'user-A'` (not a Sample staff person): New case | 409 NO_CASE_USER |
| Another firm's Owner with firm A's ids: offer door, New case, offer read | 404 "No such client" |
| Another firm's Owner: upload to a firm A checklist line | 404 "No such checklist line" |
| Another firm's Owner: LMIA door with a full valid body | 404 "No such client in your firm" |
| Another firm's Owner: replay of firm A's idempotency key | 404 (nothing returned) |
| CO replays CM's idempotency key (same firm) | 201 `created:false`, the same case. CO can already read it (GET 200); the replay goes through `this.get(actor)` and its scope |
| Person offer with no program | 422 PROGRAM_REQUIRED; nothing opened |
| Person offer with the employer's "High-wage position", lower case and UPPER case | 409 CLIENT_KIND_MISMATCH; nothing opened |
| CM: LMIA door on a person client | 409 CLIENT_KIND_MISMATCH |
| Person offer with an unreleased program (Super visa) | 409 "has no released version yet" |
| Person offer with the Visitor visa retired | 409 "was retired by a release". While retired it is also missing from the offer's `programs` |
| Person offer with an unknown uuid; a non-uuid; `""`; `null` | 404 No such combination / 400 / 400 / 400 |
| `GET /clients/:id/offer` for a person with no program | 200, `programs` (2 startable, non-Corporate). Another firm: 404 |
| Invited CM, CO and Admin (no actor id): offer door, New case, upload with tus PATCH | 201, PATCH 204; the audit line names `staff:<id>`; `uploaded_by` = the staff id |
| Sample people: user-O at the offer door; user-R at New case; each one's upload | 201 each; the audit line names `staff:<id>`; `uploaded_by` is `user-O` / `user-R` (their simulated ids, as before) |
| Staff ids in other letter cases | Cannot be reached: the staff id comes from the session. `staffCaseUser`, `caseIdOfStaff` and the representative lookup lower-case it |
| createCase's SIMULATED_PERSON_REFUSED | Unchanged: the diff does not touch runtime.ts:343 |

## Not tested

- The representative named on a retainer (`offerOf`'s `REPRESENTATIVE_ID` → `caseIdOfStaff`): no retainer was set up.
  Code read: the lookup stays in the firm (prospect-won.ts:205) and the id is lower-cased. clients.ts:160 reads a
  36-character id only through `firmId: ctx.firmId`.
- An LMIA file opened by an invited person: no Corporate program is released on a fresh copy. The key, the firm wall
  and the client kind were checked (see above).
- A Case Officer without `agent/case:edit`: no starter role holds `agent/case:create` without `agent/case:edit`, and
  roles cannot be customised, so this cannot be reached.

Verdict: Pass
