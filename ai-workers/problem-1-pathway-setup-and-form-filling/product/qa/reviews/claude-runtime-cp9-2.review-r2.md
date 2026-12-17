# Review round 2: CP9-2 company contacts as portal users (runtime, API only)

Branch `claude/runtime-cp9-2`, head `0a5863ffa6ddaeca9a9be95530c0d5fd6e5d3c3b`. Round 1 reviewed `313c6712ea` (Changes:
I1, I2, I3; N1, N2, N3). Rules: root `REVIEW.md` §6.2. This round reads only the diff
`git diff 313c6712ea..0a5863ffa6 -- …/prototype/studio` (commits 23a4fdb48f, review round 1, and 0a62156f82, break round 1).
The product/ files in that range (PR body, review and break reports) were read for context only. Risky PR (§5: permissions
and sign-in): every Important must be fixed, or resolved with a reason I accept.

**0 Important, 3 Nit, 0 Pre-existing**

Journey test (`journey-test` skill): not applicable, as in round 1. The row has no screen (CP9-4 and CP9-5 build them), so there is no journey and no score.

## What I ran (postgres :54329)
* `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_cp9_2_company_seats.ts`: **53 passed, 0 failed**, exit 0.
* `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf4pw_portal_access.ts`: **74 passed, 0 failed**, exit 0.

## Round 1 findings: status
| # | Finding | Status | Where |
|---|---|---|---|
| I1 | PF-4pw DW11 list red | **Fixed** (root cause). DW11's list gains `company-seats.ts`, and the suite is green (74/0). The feature file's comment no longer names `ClientPortalAccess`. That is accurate, because the file registers `CompanySeats` and never calls the invite service. | `tests/check_pf4pw_portal_access.ts:304`, `features/platform-company-seats.ts:2` |
| I2 | Case Officer re-invites a REVOKED account through the seat routes | **Fixed** (root cause). A REVOKED account without `agent/portal:manage` → 403, before any send. The pre-lock read is safe: `send` re-checks the status under the person lock against the fixed kind, so an account revoked meanwhile is refused there. Fail and pass tests: 403 with no outbox row and the account still REVOKED; Owner → PENDING_ACTIVATION with one live seat. | `company-seats.ts:177-178`; tests `check_cp9_2_company_seats.ts:284-290` |
| I3 | `moveSeat` locks the seat row before the person lock | **Fixed** (root cause). The first `seatOf` has no `FOR UPDATE`. Then come the person lock, the company lock and the locked re-read, which is `revokeCompany`'s order. The break report's 15-round race probe on 23a4fdb48f: 0 deadlocks. | `company-seats.ts:225-228, 260-269` |
| N1 | `revokeCompany` touches an unlocked person's seat | Fixed: 409 `SEATS_CHANGED` when a seat's person is not in the locked set. | `company-seats.ts:144` |
| N2 | Single-seat revoke untested | Fixed: a seat-only person → 401 `SESSION_ENDED`; a dual person keeps the session, and the seat rule gives `SEAT_REVOKED`. | tests `:270-281` |
| N3 | Test name says 6, asserts 5 | Fixed: the name now says 8, and so does the assertion. | tests `:321-323` |

Break round 1 fixes checked for new holes:
* **(3) A live seat counts for the person route** (`service.ts:180-181`). I checked whether this widens the person route:
  * *Invite* still needs no account or a NOT_INVITED one. A seat is only ever made on an account that is already PENDING_ACTIVATION, ACTIVE or SUSPENDED (`send` sets PENDING before `seat.make`, and `seat()` makes it directly only under ACTIVE or SUSPENDED). So a person who could be invited never has a seat, and the person route's invite stays principal-only.
  * *Re-invite* needs a REVOKED account and `:manage`. With fix (4), a REVOKED account has no live seats. I found no other place that sets a client account to REVOKED (grep of `api/src`).
  * *Resend* for a PENDING contact with a live seat is the intended change.
  * Tests: `:300-306` prove it both ways (NOT_PRINCIPAL with no seat; 200 with one, the earlier link void).
* **Re-seating a PENDING contact** (`company-seats.ts:181-183`) now goes through `inviteSeat("resend")`, so the seat hook and the company lock run under the person lock. If the message gate refuses (for example, a bounced address), no seat is made and staff see `sent: false` with the reason. That is consistent with the invite path: no seat without a working link.
* **(4) The person route's revoke also revokes seats** (`service.ts:244`). Lock order: every seat writer takes that person's advisory lock first:
  * `move` (`:235`);
  * `send` (`:176`);
  * `seat()` direct (`company-seats.ts:187`);
  * `moveSeat` (`:226`);
  * `revokeCompany` (`:140`, sorted, with the `SEATS_CHANGED` guard).

  So any account-row and seat-row locks for one person are serialized under that lock. `move` never takes a company lock, so there is no inversion. Test `:291-293` would fail without the fix: the seat was ACTIVE after the Owner's re-seat.
* **(6) `USE_PRIMARY`** is checked under the company lock in `seatCheck` (`company-seats.ts:204`). Test `:296-298`.
* **(8) `seatAccess`** gives the one 404 on a malformed company or account id (`company-seats.ts:62`). Test `:309-310` treats a Prisma error as a failure (500 ≠ 404).

## Findings

**N4. Nit: when a person is revoked, their seat revocations are not in the audit line** (bug class: incomplete audit detail).
`staff/service.ts:244-246`: the `updateMany` ends the account's live seats, but the `platform.client.revoked` line records only the
account status. A seat's own history therefore shows `seat_granted` and no event at all for its revoke, and the suite's count
(`seat_revoked === 2`, tests `:322`) confirms that no seat line is written. Fix: keep the `updateMany` count and add
`seatsEnded: String(count)` to the line's detail. Use a seat-ids list if the panel (CP9-5) needs to show it.

**N5. Nit: a test name claims more than its assertion checks** (bug class: test proves nothing).
`tests/check_cp9_2_company_seats.ts:326`: "refused actions (403, 409) wrote no line" asserts `invitation_not_sent === 0`.
A 403 or 409 `problem()` rolls the transaction back, so it could never write that line. Only MessagePort's gate refusal
writes it. The real proof that refused actions wrote nothing is the exact counts at `:322`. Fix: rename it to what it checks
("no invitation was refused by the message gate"), or drop the clause and rely on `:322`.

**N6. Nit: the I2 refusal uses its own error code, and its test does not check the code** (bug class: inconsistent error code).
`company-seats.ts:178` answers 403 `FORBIDDEN`. The platform guard and every other key refusal answer 403 `MISSING_PERMISSION`
(`identity/guard.ts:112`), as the person route's own re-invite does for the same Case Officer. The fail test
(`tests :287`) checks `status === 403` only, so it would also pass on a 403 `EXTRA_OFF`. Fix: use `MISSING_PERMISSION`, the house code
(keep `missing: MANAGE_KEY`), and assert `coReinvite.body.code` in the test.

## Questions (left-out work, P-582)
None new. Round 1's Q1 (scope "Only these files", CP9-2s), Q2 (BR-7 sign-in refusal in CP9-4) and Q3 (the merge row
revokes the merged-away company's seats) stand, together with break findings 5 and 7, which the PR leaves to CP9-4 and to Resend now working.

Verdict: Approve. All three round 1 Importants are fixed at the root cause (risky PR, §5 met). The three Nits do not block.

Reviewer: Approve 0a5863ffa6ddaeca9a9be95530c0d5fd6e5d3c3b
