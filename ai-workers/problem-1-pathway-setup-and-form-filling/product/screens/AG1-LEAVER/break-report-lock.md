# AG1-LEAVER-LOCK break report (PR #6796, commit 271a47a420)

Scope: permissions only. `POST /api/platform/staff/:id/hand-over` (later hand-over of a deactivated person's open work, AG1-LEAVER = R1.75 leaver hand-over)
now calls `lockFirmAsActor` (`studio/api/src/platform/identity/actor-lock.ts:13-20`) first in its transaction
(`studio/api/src/platform/identity/work-handover.ts:160`); PF-6 (staff management) `inFirm` (`service.ts:285-290`) calls the same function.
Diff read: `git diff 8d6d107bcb..271a47a420`.

**Verdict: Approve.** No refused sender got a hand-over or any write through. Two Minor findings; neither blocks.

## How it was attacked
- A scratch harness built on `studio/tests/check_ag1_leaver_handover.ts` (same app wiring, PF-3 Sample firms, fake clock, mail, jobs and a
  stand-in calendar; scratch database `xr_studio_ag1l_<pid>` on 127.0.0.1:54329, dropped at the end; no :4400, no live AI, US$0).
  The harness was run from a temporary file under `studio/tests/` and then deleted; a copy is in the session scratchpad. No source was edited.
- "Mid-request" changes: a fake hand-over module registered after the real ones. Its `prepare` runs inside `prepareWork`, which is after
  the guard has read the sender and before the transaction. A second spy module counts `prepare`, `apply` and after-commit calls.
- Real races: one request is held inside the transaction by a slow module `apply`, while a second request goes through the real API.
- Baseline at 271a47a: `check_ag1_leaver_handover.ts` 97 PASS / 0 FAIL (L11 included).

## Results (17 attacks: 17 held)
| # | Attempt | Expected | Actual |
|---|---|---|---|
| B1 | Admin sender's status set to DEACTIVATED mid-request | 401 SESSION_REVOKED, nothing moved | held: 401, lead unchanged, no module `apply`, no after-commit work |
| B2 | Sender SUSPENDED mid-request | 401 | held: 401 SESSION_REVOKED, nothing moved |
| B3 | Signed out everywhere mid-request (revocation row dated now) | 401 | held: 401 SESSION_REVOKED |
| B4 | Admin demoted to Case officer mid-request (grant ended, new grant) | 409 ROLES_CHANGED | held: 409, nothing moved |
| B5 | Every role removed mid-request | 409 | held: 409 |
| B6 | A role added mid-request (Billing and finance) | 409 (conservative) | held: 409 |
| B7 | Owner demotes the Admin through `PATCH /staff/:id/roles` mid-request | 409 | held: 409, nothing moved |
| B8 | Owner deactivates the sender through `POST /staff/:id/deactivate` mid-request | 401 | held: 401 |
| B9 | PF-27 (firm security lock) mid-request: firm status SECURITY_LOCK plus everyone's revocation | 401 | held: 401 |
| B10 | Control: active Admin, roles unchanged, new session | 200, lead moves | held: 200, moved, after-commit work ran once |
| B11 | Another firm's Admin (firm `sample-solo`) hands over a `sample-firm` leaver, also naming themselves as the receiver | 404, nothing moved | held: 404 both times |
| B12 | Case officer (no `agent/staff:manage`) | 403 | held: 403 MISSING_PERMISSION |
| B13 | inFirm caller: deactivate-with-work, sender deactivated mid-request | 401, leaver still ACTIVE | held |
| B14 | Real race, hand-over first: the hand-over holds the firm lock while the Owner deactivates the sender | serialized, no deadlock | held: hand-over 200, then deactivation 200 |
| B15 | Sender already deactivated before the request | guard 401 | held |
| B16 | Real booking module: the leaver has a future booking and the sender is refused under the lock | 401, booking keeps its host | held (see m1 for the calendar read) |
| B17 | Real race, deactivation first: the sender's own deactivation holds the firm lock; their hand-over passes the guard and then waits | 401 after the wait | held: 401 SESSION_REVOKED, lead unchanged |

## inFirm's other callers
- The extraction is a byte-for-byte move. The lock statement, the sender and revocation reads, both refusals and their wording are the
  same as at 8d6d107 (`service.ts` diff at lines 283-290). `inFirm` still calls it first in the transaction.
- Existing checks re-run at 271a47a. In each run only the Postgres path was changed, from `/opt/homebrew/...` to `/usr/local/bin`:
  - `check_pf117_deactivate_handover.ts`: 34/0.
  - `check_pf27_lock.ts`: 28/0.
  - `check_pf4_identity.ts`: part A, 112 PASS. This includes review m3 ROLES_CHANGED (line 429) and SESSION_REVOKED in flight (line 388).
    The 1 FAIL is part B, which needs an isolated copy on :4541 that was not started. It is not related to this change.

## Findings
**m1 (Minor): `prepareWork` still runs outside calls for a sender who is then refused.**
`work-handover.ts:158` runs every module's `prepare` before `lockFirmAsActor`.
- What `prepare` does: for bookings it calls `BookingService.handOverBusy`, which makes a fresh calendar read of the receiver
  (`connections.ts:87`). If the provider call fails, it also writes the receiver's connection health (`setHealth`, `connections.ts:131, 150`).
- Reproduction (B16): the sender is deactivated mid-request. The answer is 401 and nothing moves, but the calendar stand-in recorded 1
  fresh read for the refused request. The spy module's `prepare` also ran once in each of B1-B9.
- Impact: none of this reaches the sender and no work moves. The `prepared` map is discarded when the transaction throws.
  `afterWork` (line 167) is never reached, because `done` is only set by a committed transaction (B1-B9: `apply` 0, after 0).
- Severity: Minor. The window is only between the guard and the lock. The design is unchanged from 8d6d107 (fresh-review I1), and PF-6
  deactivate has the same order (`service.ts:382-383`).
- Suggestion: record it, or skip `prepare` when the guard read is older than X. No action is needed for this PR.

**m2 (Minor): the PR's own check covers only one of the refusals.**
- L11 (`tests/check_ag1_leaver_handover.ts:337-353`) tests only "deactivated mid-request".
- Nothing tests ROLES_CHANGED, suspension or a session revocation on the hand-over path, and nothing tests a real race. B3-B7 and B17
  show these work today, but a later edit could drop them silently.
- L11 also accepts `[401, 403]` even though the code is pinned to SESSION_REVOKED. That is a harmless looseness.

## What held (summary)
- Deactivated, suspended, signed out everywhere and security-locked senders are refused 401 under the firm's lock. This works both when
  the change is made directly in the database mid-request and when it comes through the real API in a race.
- A demoted Admin, a removed role or an added role gets 409 ROLES_CHANGED.
- Another firm's actor gets 404, and a sender without `agent/staff:manage` gets 403.
- In every refusal nothing was moved: no module `apply` ran, no after-commit work ran, and the leaver's lead and booking stayed theirs.
- The hand-over and a deactivation of its sender take the same firm lock in either order: no deadlock, and the later one sees the earlier one.
- inFirm's other callers behave as before.
- An active Admin with unchanged roles is not falsely refused (B10). Duplicate live grants, which could cause a false ROLES_CHANGED,
  cannot exist: `platform_role_grant_one_live` is a unique index.
