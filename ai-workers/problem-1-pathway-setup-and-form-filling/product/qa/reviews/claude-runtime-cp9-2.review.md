# Review round 1: CP9-2 company contacts as portal users (runtime, API only)

Branch `claude/runtime-cp9-2`, reviewed commit `313c6712ea1c84c7a416a27dffc2d2cd89cc332e` (code identical at the branch head
`d04fdb3cb7`, which adds only the PR body). Rules: root `REVIEW.md`. Risky PR (§5: permissions and sign-in), so every
Important must be fixed, or resolved with a one-line reason I accept, before Approve.

**3 Important, 3 Nit, 0 Pre-existing**

Journey test (`journey-test` skill): not applicable. The row has no screen (the staff panel is CP9-5, the portal pages are CP9-4), so there is no journey to walk and no score. I tested the API through the suite's HTTP calls instead.

## What I ran
* `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_cp9_2_company_seats.ts`: **43 passed, 0 failed**, exit 0.
* `studio/tests/check_pf4p_client_identity.ts`: **67 passed, 0 failed**, exit 0.
* `studio/tests/check_pf4pw_portal_access.ts`: **73 passed, 1 failed**, exit 1 (I1). This contradicts the PR body's line "`check_pf4p_client_identity.ts` and `check_pf4pw_portal_access.ts` unchanged and green".

## Done when, clause by clause
| Clause (BACKLOG CP9-2, word for word) | Pass test | Fail test | Verdict |
|---|---|---|---|
| error codes as the concept names them (a revoked seat's read → 403 `SEAT_REVOKED`) | test :258 (seatAccess, seat-only and dual) | :228 (`SEAT_SUSPENDED`), :233 | Met (as a direct `seatAccess` call; no employer read exists until CP9-3) |
| revoke ends sessions only of accounts with no other live access, the person's own cases stay (Q2) | :254 (seat-only → 401 `SESSION_ENDED`) | :255 (dual keeps session, `/api/portal/cases` 200) | Met for the company revoke. Single-seat revoke is not tested (N2) |
| invite the primary contact → PENDING_ACTIVATION | :167, :171 | :174 (again → 409), :176 (`NO_PRIMARY_CONTACT`) | Met |
| an additional seat with the extra off → 403 naming the extra, with it on → invited | :196 | :192 | Met |
| a contact of a company with no LMIA file → 422 | (S1 :167 is the file case) | :184, :187 | Met |
| revoke the company → every seat REVOKED and a live session refused at once | :252, :254 | :250 (Case Officer 403) | Met |
| an individual principal's invite still passes (PF-4p suite unchanged) | :272 | :180 (`NOT_PRINCIPAL` on the person route) | **Not met**: the PF-4pw suite is red (I1) |

Other checks the lead asked for:
* **Firm walls:** every raw query filters `firm_id` (company-seats.ts:136, 197, 231-233, 235, 244-246, 250-252, 264); Prisma reads use `firmScope`. The id-only updates (:144, :220, :238) run inside `withFirm`, as PF-4pw's `move` does. Cross-firm and wrong-company ids → 404 (test :242, :245). OK.
* **Person-route invite still principal-only:** service.ts:84 skips the principal count only when a `SeatHook` is passed, and only `inviteSeat` passes one. Test :180 and the caller scan :283 confirm this. OK.
* **Audit lines without emails:** the `Reason` refine at :50 keeps addresses out, the detail fields carry ids only, and test :280 checks this. OK.
* **Lock ordering vs PF-4pw's send:** the invite path is correct (person lock at service.ts:81, then `lockCompany` in `seatCheck` :188). `moveSeat` inverts the order (I3), and `revokeCompany` has a gap (N1).

## Findings

**I1. Important: the PF-4pw suite is red after this change** (bug class: existing suite broken, claim the tests do not prove).
`studio/tests/check_pf4pw_portal_access.ts:304` (DW11) lists every file that names `ClientPortalAccess`. The new
`api/src/features/platform-company-seats.ts` and `api/src/platform/client-identity/staff/company-seats.ts` now match it,
so the check fails: `FAIL PF-4pw DW11 fail: no job, import, automation or event handler calls the invite service … ["api/src/features/platform-client-portal-access.ts","api/src/features/platform-company-seats.ts","api/src/platform/client-identity/staff/company-seats.ts",…]`.
Done when's "PF-4p suite unchanged" is therefore not met, and the PR's Checks line is wrong. Fix: add the two staff-route
files to DW11's list (the check's intent still holds: no job, import or automation calls the service), rerun the suite,
and correct the PR's Checks line. If the builder wants to leave the PF-4pw file untouched, say so in the PR.

**I2. Important: a Case Officer can re-invite a revoked client through the seat routes** (bug class: missing auth check, permission bypass).
`company-seats.ts:172-173`: if the contact's account is `REVOKED`, `seat()` calls `inviteSeat(ctx, …, "reinvite", hook)`.
Both seat routes require only `agent/portal:invite` (:286, :289). PF-4pw's own re-invite requires `agent/portal:manage`
(`staff/routes.ts:25`, AG-15-8), and PF-3's seed grants Case Officer the invite key but not the manage key
(`prisma/migrations/20261114015002_pf3_platform_tables/migration.sql:887-898`). The account returns to
PENDING_ACTIVATION (service.ts:116). Once activated, it opens the person's own cases again as well, which undoes a revoke
that a manager made. No test covers the `"reinvite"` branch. Fix: when the existing status is `REVOKED`, require
`MANAGE_KEY` in `ctx.keys` (else 403, nothing sent) before calling `inviteSeat`. Add a pass and a fail test: a Case
Officer seating a revoked contact → 403, no outbox row; the Owner → PENDING_ACTIVATION with a seat.

**I3. Important: lock-order inversion between a seat move and a company revoke** (bug class: deadlock, lock order).
`company-seats.ts:214`: `moveSeat`'s first `seatOf` reads the seat `FOR UPDATE of s` (:252), so it takes the seat's row
lock *before* the person lock (:215) and the company lock (:216). `revokeCompany` takes the person locks (:138), then the
company lock (:139), then the same seat rows `FOR UPDATE` (:246). Staff A pauses or revokes seat S while staff B revokes
the company. A holds S's row lock and waits for person P. B holds P and the company lock and waits for S. Postgres
aborts one with a deadlock (40P01), and that staff member gets a 500. This contradicts the PR body's "Locks: PF-4pw's
per-person lock first, then one per company, in every writer (no lock-order inversion)". Fix: do the first read at :214
without `FOR UPDATE` (it only learns the person), then take the person lock and the company lock, then the existing
locked re-read at :217.

**N1. Nit: `revokeCompany` can touch an account whose person lock it does not hold** (bug class: lock gap).
`company-seats.ts:136-140`: the people are read before any lock. If a seat is granted after that read but before
`lockCompany`, the re-read at :140 includes that seat. `endIfNoOtherAccess` then locks the account `FOR UPDATE` (:235)
without the person's advisory lock. This can deadlock with a concurrent `seat()` for that person, which holds the
account row (:178) and waits for the company lock. The window is narrow. Fix: after `lockCompany`, if `liveSeats` names
a person not in `people`, answer 409 "Try again", or restart the transaction.

**N2. Nit: revoking a single seat has no pass test** (bug class: untested path).
`company-seats.ts:121-125, :221`: the single-seat revoke and its Q2 session rule ("Revoking one seat follows the same
rule", :15) are never exercised. Test :280 even asserts `seat_revoked` lines = 0. Fix: revoke one seat-only seat (→
401 `SESSION_ENDED`) and one dual seat (session kept).

**N3. Nit: test name and assertion disagree.** `tests/check_cp9_2_company_seats.ts:275` says "6 seats granted" but
asserts 5 and lists five. Fix: "5 seats granted".

## Questions (left-out work, P-582)
* Builder's Q1 (scope "Only these files" needs a table; every seat is ALL_ROSTER, no scope route): I agree it is left out. The row's "scope" is therefore not met. It needs a row (CP9-2s as proposed) before CP9-3 reads scope.
* Builder's Q2 (BR-7 sign-in refused with 403 `SEAT_REVOKED` for a seat-only account whose seats are all revoked): the concept places E3 in CP9-4, so moving it there is consistent. Until then the account can sign in to an empty Home, and the Lead should record that.
* Builder's Q3 (merge does not re-seat; the merge row revokes the merged-away company's seats): this leaves live seats on a merged-away company that these routes cannot revoke (`company()` 404s at :258). The merge row must own that.
* The choice that pausing and revoking a seat need no extra: I accept it (taking access away never waits on a plan).

Verdict: Block. Fix I1, I2, I3 (risky PR: each fixed, or resolved with a one-line reason).

Reviewer: Changes 313c6712ea1c84c7a416a27dffc2d2cd89cc332e
