# PF-117 part 1 (R1.117, our own staff administration: invites): review round 3

Branch `claude/screens-pf117-invites` at `b22cd1ccb3dd36020b4fa8a063e33511cdf1aad9`. The tech lead allowed round 3 on
PR #4951. Round 2 reviewed `03124c74f65a1ed9808284525bfb8548af22e394`. Root `REVIEW.md` governs: I read only
`git diff 03124c74..HEAD`, which covers the trigger `plat_system_staff_invite_kept` in
`prisma/migrations/20261204123000_shared__pf117_staff_invites/migration.sql`, `tests/check_pf117_invites.ts`, and the PR
body and comments records. **Risky PR** (a migration, staff permissions, a door that needs no session).

**1 Important, 2 Nit, 0 Pre-existing**

The trigger fix is correct, and the live app shows it. The new pass case does not prove it, though: the suite's clock
never moves between the accepts, so the case also passes on round 2's broken trigger.

## What I ran
* `tsx --tsconfig api/tsconfig.json tests/check_pf117_invites.ts` on the head: **38 passed, 0 failed** (exit 0). The
  local cluster on :54329 was stopped, so I started it for the run and stopped it again afterwards.
* **Mutation (a scratch copy of the studio; the worktree was not touched):** I put round 2's trigger clause back
  (`OLD.password_set_at IS NOT NULL AND NEW.password_set_at IS DISTINCT FROM OLD.password_set_at`). The result was still
  **38 passed, 0 failed**, and "PF-117 pass (review r2 I1)" passed.
* **The same mutation plus one line, `clock.t += 1000;`, before `t2`:** **37 passed, 1 failed**. The pass case fails with
  `[200,500,[500,500],500,null]`, which is round 2's bug. With the head's trigger and that same line, the result is
  **38 passed, 0 failed**. So the one-line change makes the case prove the fix.
* **Live, on an isolated copy** (`tools/isolated.sh rev3_pf117 4496 … PLATFORM_SYSTEM_IDENTITY=local`, stopped
  afterwards with its database and files removed; port 4400 was not used; US$0). Signed in as the Sample Platform Owner,
  I invited twice.r3@expatready.com (201), and the link arrived in the demo inbox. On `/api/system/invites/accept`:
  * a password, then a second password: 200 `second-step`, then 200 `second-step`;
  * two passwords at the same moment: both 200 `second-step`;
  * a password with `secondStep:true`: 200 `done`;
  * one more password after that: 410 INVITE_USED, in words;
  * moving `password_set_at` on the used invite directly in SQL: refused by `plat_system_staff_invite_kept`.

## Round-2 findings: what was asked and what I found
| Round 2 | Fixed? | Evidence |
|---|---|---|
| **I1** (a second password on an open link was a 500) | **Code fixed at the root. The test does not prove it: see I1 below** | `migration.sql:86-88`: `password_set_at` is never cleared, and it may change only while `used_at`, `voided_at` and `cancelled_at` are all null. That keeps the round-1 n2 answer. The m5 promise still holds, because a used, replaced or cancelled link can never move its password time. Accepts are serialised by `pg_advisory_xact_lock` and `FOR UPDATE` (`invites.ts:170-171`), so two submits at once are safe. The live run above shows every case working. |
| **N1** (the race check did not show the wait on the lock) | Fixed, with a weakness (N1 below) | `check_pf117_invites.ts:323` now waits for an advisory lock in `pg_locks` that is not granted. |
| I4 (reason accepted in round 2) | Stays Question 3 | Not in this diff. |

## New findings (all in the diff)

**I1. Important: the "review r2 I1" pass case passes on the bug it is meant to catch. Bug class: a test that proves nothing (fixed clock).**
`tests/check_pf117_invites.ts:332-337`. The suite runs on a fake clock (`:75`), and nothing moves `clock.t` between `t1`,
`t2`, the two parallel calls and `done2`. Every accept therefore writes the same `passwordSetAt: now`
(`invites.ts:183`). The trigger's `IS DISTINCT FROM` comparison is then false, and round 2's trigger lets the write
through. The mutation run above shows this: round 2's trigger gives 38 passed, 0 failed. The PR answer says this case is
the failing-first proof for I1 (REVIEW.md §7), and on a risky PR that claim must be proved.
**Fix:** add `clock.t += 1000;` before `t2` (and, if you like, before `done2`). I checked that this fails on round 2's
trigger and passes on the head. Then record the mutation line in the PR body:
"round 2's trigger clause restored -> check_pf117_invites fails 'review r2 I1' (37/1)".

**N1. Nit: the lock-wait reading can see someone else's lock. Bug class: a test reading shared state.**
`tests/check_pf117_invites.ts:323` counts every advisory lock in the cluster that is not granted. The :54329 cluster is
shared with the other worktrees (`wt-pf118`, `wt-pf119`), so another suite waiting on its own advisory lock would set
`waited` here. Fix: add `and database = (select oid from pg_database where datname = current_database()) and objid = hashtext('plat_system_staff_access')::oid`
(or compare the lock's pid with the accept's backend). The 410 at the end is still the real proof, so this is a Nit.

**N2. Nit: the "never cleared" fail case does not test clearing on its own. Bug class: a test that proves less than it says.**
`tests/check_pf117_invites.ts:340-342` clears `password_set_at` only on the used invite. There, `migration.sql:87-88`
(no move once used) refuses the change anyway. If `migration.sql:86` (never cleared) were deleted, the case would still
pass. Fix: run the clear on an open invite that has its password set (for example, before `done2`). This is a Nit
because clearing it on an open link only sends the person back to the password step; it does not reopen a closed link.

## Journey test (reviewer role, API only; part 1 has no screen)
Journeys 1 to 4 are carried from round 2, because this diff does not touch them. I ran journey 5 again live (above).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1 to 3 end in `done` (round 2). Journey 5 ends in `done` |
| Next step obvious | ½ | `look` and `accept` give `next`; there is no page until part 3 |
| Plain words | 1 | 410 INVITE_USED is in words ("Sign in instead, or ask a Platform Owner for help") |
| Feedback and state | 1 | Journey 5: every repeated or parallel submit is 200 `second-step`; no 500 |
| Correct data | 1 | One invite row. Its password time moves on while the link is open and is fixed once the link is used, as the database enforces |
| Error recovery | ½ | Reactivating a Sample staff member still needs one settings change first (I4, accepted, Question 3) |
| Accessibility and screen sizes | N/A | No screen in part 1 |
| Speed | 1 | Accept takes 0.36 to 0.46 s (scrypt). A refusal takes 10 ms |
| Visual quality | N/A | No screen in part 1 |
| Trust and sources | 1 | Sample labels are kept |

**7 of 8 scorable, about 9/10, no 0: pass at the bar.** This is the one journey score for this check. Not tested: a real
screen, SES, Cognito, or a screen reader.

## Questions for the tech lead (carried, not new scope)
* PR Question 3 (I4): add `expatready.example.com` to the demo's approved domains, or wait for part 2.
* Round 1's two open questions still stand: how long the rendered invite email is kept, and the Cognito invite X-row.

**Verdict: Changes** (in the screen skill's terms, Block until I1 is fixed). One open Important (I1, the test). It has a one-line fix, and the code it covers is correct. This is
a risky PR, so I1 must be fixed (or resolved with a one-line reason I accept) before Approve.

Reviewer: Changes b22cd1ccb3dd36020b4fa8a063e33511cdf1aad9
