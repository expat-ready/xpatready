# CP9-2 fresh reviewer: whole-head review (REVIEW.md §6, after two rounds)

Branch `claude/runtime-cp9-2`, head `1cdc576d24ba9f3248b01a2950f4eebd0c64ad31`. Read in full: `git diff origin/main...1cdc576d24 -- …/prototype/studio`
(new `staff/company-seats.ts`, `features/platform-company-seats.ts`, `MODULE.rows/CP9-2.md`, `tests/check_cp9_2_company_seats.ts`;
changed `staff/service.ts`, `tests/check_pf4pw_portal_access.ts`), against BACKLOG CP9-2's Done when, concept CP-9 BR-7, BR-9, BR-10,
BR-11, §7 Q2, and CP9-1's seat table, indexes and triggers (`20261208160000_…cp91_seats/migration.sql`). Earlier rounds read as
context only; I had no part in them. Risky PR (REVIEW.md §5: permissions and sign-in).

**1 Important, 2 Nit, 0 Pre-existing**

## Runs (on the head, one at a time, postgres :54329)
* `check_cp9_2_company_seats.ts`: 53 passed, 0 failed, exit 0.
* `check_pf4pw_portal_access.ts`: 74 passed, 0 failed, exit 0.
* `check_pf4p_client_identity.ts`: 67 passed, 0 failed, exit 0.
* No whole-project `tsc` (killed for memory, as asked). Journey test: not applicable, no screen in this row (staff panel CP9-5,
  portal pages CP9-4); the API was walked by the suite's HTTP calls, so no journey score for this check.

## Done when, clause by clause
| Clause | Pass test | Fail test | Verdict |
|---|---|---|---|
| invite the primary contact → PENDING_ACTIVATION | :166-172 | :173-176 (again → 409, no primary → 409 `NO_PRIMARY_CONTACT`) | Met |
| additional seat, extra off → 403 naming the extra; on → invited | :195-196 | :191-193 (`EXTRA_OFF`, `extra: portal.corporate_seats_extra`, nothing sent) | Met |
| a contact of a company with no LMIA file → 422 | :166 (a company with a file) | :183-187 (`NO_LMIA_FILE`, primary and additional) | Met |
| revoke the company → every seat REVOKED, a live session refused at once | :251-254 (4 REVOKED; 401 `SESSION_ENDED`) | :249-250 (Case Officer 403) | Met |
| a revoked seat's read → 403 `SEAT_REVOKED` | :257-259 (`seatAccess`, seat-only and dual) | :228, :233 (`SEAT_SUSPENDED`) | Met, as a direct call (no employer read until CP9-3) |
| revoke ends sessions only of accounts with no other live access; own cases stay (Q2) | :254 | :255-256, :280-281 | Met (see N2 on the test's strength) |
| an individual principal's invite still passes (PF-4p unchanged) | :318-319; PF-4p 67/0 | :179-180 (`NOT_PRINCIPAL` on the person route) | Met; PF-4pw's only change is DW11's caller list gaining the staff seat route |

## Checked and sound
* **Firm walls:** every Prisma read and bulk write goes through `firmScope`; every raw query filters `firm_id`; the two
  `update where { id }` follow PF-4pw's own pattern after a firm-scoped read under lock. Another firm's company, seat or a seat
  under the wrong company → the one 404 (test :240-245).
* **Lock order:** the person's advisory lock comes first in every writer, then the company's: `send` (person, account row,
  then `seatCheck` → `lockCompany`), `seat`'s direct path (:187-190), `moveSeat` (:225-228, unlocked read, person, company,
  then the row), `revokeCompany` (:138-142, sorted person locks, company, then rows; a seat appearing mid-revoke → 409
  `SEATS_CHANGED`), and PF-4pw's `move` to REVOKED (person lock held while it revokes the account's seats). No cycle found.
* **Q2 session rule:** `endIfNoOtherAccess` (:241-252) counts principal cases and other live seats before ending sessions and
  voiding links; the dual person keeps the session.
* **Person route:** still principal-only; the only widening is a live seat counting for Resend (service.ts:179-180), which
  matters only to a PENDING_ACTIVATION account, as the PR says.
* **Account revoke:** re-seating a REVOKED account needs `agent/portal:manage` (company-seats.ts:177-178, test :286-291).
* **Audit:** one line per action, ids and counts only; reasons refuse email addresses; test :327 sweeps `@`.
* **Error codes:** `NO_LMIA_FILE` 422, `EXTRA_OFF` 403, `NO_PRIMARY_CONTACT`, `SEAT_EXISTS`, `USE_PRIMARY`, `SEAT_STATE`,
  `PORTAL_STATE` 409, `MISSING_PERMISSION` 403 (the guard's code), `SEAT_REVOKED` / `SEAT_SUSPENDED` 403 as BR-7 names them.

## Findings

**I1 (Important; missing auth check): a Case Officer undoes a manager's seat or company revoke by granting a new seat.**
`company-seats.ts:176-193` and `:197-211`. The rule at :176 ("agent/portal:invite alone never undoes a revoke") is applied
only when the *account* is REVOKED. A seat or company revoke (`agent/portal:manage`) leaves seat-only accounts ACTIVE (Q2), so
afterwards a Case Officer holding only `agent/portal:invite` can call `POST seats/primary` (or `POST seats` with the extra on).
That goes through the direct path (:186-192): no email, and a new ACTIVE seat at once. The person signs in again and has the
company's access back, though only a manager could revoke it. It is also the wrong way round compared with the pause: restoring
a *paused* seat needs `:manage` (BR-9 "restore … need `:manage`"; :116-119 sits behind MANAGE_KEY), while undoing a *revoke*
needs only `:invite`. The suite does not test this: the re-seat after the company revoke (test :266) and the re-seat of Hr
(:278) are both run as the Owner. Fix (failing test first): in `seatCheck`, when this person has a REVOKED seat at this
company and `ctx.keys` lacks MANAGE_KEY, answer 403 `MISSING_PERMISSION` (`missing: agent/portal:manage`) and seat nothing.
`seatCheck` runs under the person and company locks, so the read is not stale. Pass `ctx.keys` into the hook, and add a
test: a Case Officer re-seating the primary contact after the company revoke → 403, nothing seated, while the Owner → 200
(the test already has this at :266).
Resolution path, if the Lead reads BR-9/BR-10 otherwise: a one-line Lead ruling that after a revoke, granting a seat again is
an ordinary Invite (`:invite`). BR-10 brings back "Invite the primary contact" after a Revoke, but it does not say which key
re-grants it. I accept either the fix or that ruling. Without one of them this stays open on a risky PR.

**N1 (Nit; misleading message): a malformed seat id answers "No such company."** `company-seats.ts:110, :117, :124` call
`idOk(seatId)`, and `idOk` (:294) always says `notInFirm("company")`. Fix: `idOk(id, what)`, so it says "No such seat."

**N2 (Nit; test proves less than it says): "their own case" is proved by a 200 alone.** `check_cp9_2_company_seats.ts:256`
(and :281) checks that `/api/portal/cases` returns 200. An empty list would also pass. Fix: also check that Hr's case is in the
answer.

## Questions (left-out work, P-582)
1. **Sign-in refusal after a revoke (BR-7 "a later sign-in is refused … 403 `SEAT_REVOKED`").** The builder's Q2 places it in
   CP9-4, but CP9-4's touch list is web-only (`employer-*.tsx`, `routes.tsx`, `home-page.tsx`, `states.tsx`), and the refusal
   belongs in `client-identity/sign-in.ts`. No row owns it now. Recommend: the Lead adds it to CP9-3 (which already calls
   `seatAccess`) or opens an X-row. Until then a seat-only account whose seats are all revoked can sign in to an empty Home. No
   data leaks: no employer read exists yet, and the account has no case of its own.
2. Scope "Only these files" (the builder's Q1: no table yet, CP9-2s) and the merge re-seat rule (builder's Q3): agreed, both
   need the Lead's row.
3. Per-seat "End sessions" (BR-10 "Suspend, End sessions and Revoke like any seat"): today this is the person route's
   `sessions/end` (per account). Recommend CP9-5 uses that action, so no new route is needed.

Fresh reviewer: Changes 1cdc576d24ba9f3248b01a2950f4eebd0c64ad31

---

# Round 2 (diff only): `git diff 1cdc576d24..5fe19a21552054dc97f3a84e8e7db294db950de2 -- …/prototype/studio`

**0 Important, 0 Nit, 0 Pre-existing**

I read only the diff (`company-seats.ts`, `check_cp9_2_company_seats.ts`). Run on `5fe19a2155`: `check_cp9_2_company_seats.ts`
**55 passed, 0 failed**, exit 0.

| Earlier finding | Answer in the diff | Status |
|---|---|---|
| I1 (Important; missing auth check): a Case Officer undoes a seat or company revoke | `seatCheck` now takes `ctx`. Without `agent/portal:manage`, a person with a REVOKED seat at this company → 403 `MISSING_PERMISSION` (`missing: agent/portal:manage`) (company-seats.ts:212-218). It runs inside the writing transaction under the person and company locks, so the read is not stale. Both paths share it: the invitation hook (before `messages.send`, so nothing is sent) and the direct seat path. Fail test :267-269 (Case Officer `seats/primary` after the company revoke → 403, nothing ACTIVE); pass test :272-274 (Owner re-seats). The fail test would fail on 1cdc576d24, which answered 200. | **Fixed, root cause** (the rule sits in the one shared check, so `POST seats` is covered too) |
| N1 (Nit): a malformed seat id says "No such company." | `idOk(id, what)`; the seat routes pass `"seat"` (:110, :117, :124, :302); test :270-271 | Fixed |
| N2 (Nit): "their own case" proved by a 200 alone | Both Q2 checks now need Hr's case number `C-2026-00003` in `/api/portal/cases` (:257, :287) | Fixed |

Nothing new in the diff. Questions 1-3 from round 1 still need the Lead's rows; they do not block.

Fresh reviewer: Approve 5fe19a21552054dc97f3a84e8e7db294db950de2
