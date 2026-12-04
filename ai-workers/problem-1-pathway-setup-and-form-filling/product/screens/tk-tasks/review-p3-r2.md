# Review: R1.75 part p3 (PF-29e task hand-over on deactivation + CS-T1 Unassigned cases, Take it, case hand-over), round 2

PR #4745 · head `6b49103e62962a40cd606234f9b45b9618a0211f` · round 1 reviewed `751ef1e826aae7c1646cb47675178d08619e5c98`
(`review-p3-r1.md`, 2 Important). Round 2 is diff only (REVIEW.md, P-277): `git diff 751ef1e82..6b49103e6 -- …/prototype`,
4 files (`case-queue.ts`, `team.ts`, `check_cst1_queue.ts`, `check_csw3_firm_scope.ts`). Risky PR (permissions): each
earlier Important must be fixed or resolved (LR-133); both are fixed.

**0 Important, 1 Nit, 0 Pre-existing**

## What was run
* `check_cst1_queue.ts`: 17 passed, 0 failed. `check_tk5_task_handover.ts`: 12 passed, 0 failed (the TK5-6 audit error in
  the log is that test's own injected failure). PostgreSQL :54329 was up.
* Mutation, I1: `team.ts` put back to `751ef1e82` → 15 passed, 2 failed: the race check (`both: [1,1]`, officers
  `user-R`, `user-T`, 2 lines, the round-1 repro) and the move without a count. Restored.
* Mutation, I2: both `c.firm_id = ${scope.firmId}` filters removed from `case-queue.ts` → 16 passed, 1 failed ("another
  firm": total 5 vs 4, Take it 403 instead of 404). Restored; `git status` clean.
* `check_csw3_firm_scope.ts` not run to the end: its API part needs a running server on :4496 (ECONNREFUSED). The diff
  changes only its comment.

## Earlier Important findings
### r1-1 (Important, race: two hand-overs double-assign a case) — fixed, root cause
`team.ts:131-141`: the cases are still locked first (`order by c.id for update`), then the moved set is the `returning`
of `update case_team_member … where t.ended_at is null and t.user_id = from` — a new statement, so in READ COMMITTED
it sees the first hand-over's committed end and matches nothing. `expected` is now required to move (`team.ts:128`, 422)
and checked against the rows actually ended (`:140`).
* `UPDATE … FROM runtime_case c where c.id = t.case_id`: the join is one row per case, so no officer row is updated
  twice; `c.firm_key = f.key` keeps it to the admin's firm (as the lock); the `ended_at` column is `timestamptz`, so the
  raw `Date` binding is safe; column names match `cases.prisma:193-208`.
* `refused()` 409 after the update throws inside the `$transaction` callback, so the ended rows roll back. Proven: the
  stale-count 409 (`check_cst1_queue.ts:151`) runs before the full move, and that move still ends every row with the
  preview's count; in the race the loser's update matched 0 rows anyway.
* Lock order: case rows (ordered) → officer rows. `endOfficer` takes only the officer row and waits on nothing the hand-over
  holds; Take it and `addOfficer` lock the case first. No new cycle.
* Test: CST1-5 race line (two hand-overs at once → `[1, 409]`, one officer not `user-O`, one line) and the 422 line;
  both fail on the old code (above).

### r1-2 (Important, test proves nothing: firm isolation untested) — fixed
`check_cst1_queue.ts:99-104` seeds an open, officer-less Sample solo firm case and checks it is not listed, the total is
unchanged, Take it → 404 and no officer row is made. Fails with the firm filters removed (above). The CS-W3 (firm walls
census) allow-list comment (`check_csw3_firm_scope.ts:299`) now names it. The `view.own` reader line was optional in
round 1 and is not added; not a finding.

### r1-3 (Nit, Take it without a share lock) — fixed
`case-queue.ts:63-64`: the caller's own `platform_staff` row is read `for share` after the case lock, as in Tasks' Take it.
The aliases `"actorId"`, `"displayName"` are quoted and match the type; `status = 'ACTIVE'` compares the enum correctly; a
deactivation that commits first makes the re-checked row fail the filter → 403. `firmScope(s.firmId).firmId` is just
`s.firmId`; this is how the census reads it, so it is fine.

## New in this diff
### 1. Nit — `team.ts:136-139`: the update is not limited to the cases just locked (bug class: lock and write sets differ)
The `update … from runtime_case` picks cases again with a new snapshot, so a case where `from` became officer between the
lock statement and the update (`addOfficer` committed in that gap) is moved without its case row locked. A count change
answers 409, so this needs an `endOfficer` on a locked case in the same gap to keep the count equal. Even then the move
itself is correct; a concurrent `addOfficer(to)` on that case would end in a P2002 → 500 (rolled back) instead of a 409.
The comment at `:131` ("the cases are locked first") is then not quite true. **Fix:** take the ids from the lock
statement and add `and t.case_id = any(${lockedIds}::uuid[])` to the update (round 1's suggested shape).

## Journey score
Not applicable: API only, no screen (journey j_75 walks in p5). As in round 1, "data underneath" and "break it" were done
instead: the tests read the officer rows and audit lines, and "break it" was the two mutations above.

**Verdict: Approve** — no open Important; r1-1 and r1-2 are fixed, each with a check that fails without the fix.
Nit 1 is optional (it may go in p5).

Reviewer: Approve 6b49103e62962a40cd606234f9b45b9618a0211f
