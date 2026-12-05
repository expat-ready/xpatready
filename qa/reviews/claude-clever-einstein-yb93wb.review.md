# Review record: claude/clever-einstein-yb93wb (QA-flaky r1d, tests only)

Round 1, full review of fc3b21016afca97c843041983db9306172152005 (`git diff origin/main..fc3b21016 -- ai-workers`: only
`prototype/studio/tests/runtime/check_runtime_r1d.ts`, +14/-2, plus this folder's PR body). The later head 0e0e901074
adds only `qa/reviews/claude-clever-einstein-yb93wb.pr-body.md`; the studio folder is identical at both SHAs.

**0 Important, 1 Nit, 1 Pre-existing**

## What I checked, and how

* **Diagnosis: sound; this fixes the root cause.** `api/src/fill-case.ts:351-367`: the per-case cap counts copies that are
  QUEUED or RUNNING, inside a `$transaction` after `SELECT … FROM runtime_case … FOR UPDATE`. No isolation level is set
  there and none of the migrations or tools set `default_transaction_isolation`, so the transaction runs READ COMMITTED. Each count is a
  new statement after the lock is taken, so it sees the copy the previous press committed. The audit line (`:372`)
  and `enqueue` (`:373`) run after the commit, and `drain` runs one job at a time (`:382-388`). So once copy 1 is queued it
  can be GENERATED before press 6 counts. Then only 4 are active and a sixth 202 is correct. The flake is in the test's timing, not
  in the cap. Fixing the test, not the app, is right.
* **Deadlock or blocking before the count: none found.** In `generate()`, nothing before the count or inside
  the transaction writes `audit_event`. It reads case, coverage, idempotency, `newestPin` and the count. It inserts into
  `answer_snapshot` and `form_instance`, and no migration adds a trigger that writes `audit_event`. The 429 is an `HttpException`
  thrown inside the transaction. `ProblemErrors` (`api/src/main.ts:255`) writes no audit line. The only request-wide
  audit interceptor, `SystemAccessLines` (`features/audit-access.ts`), is for our own staff's calls only and runs after the handler. A
  blocked press has already committed and released the case-row lock, so press 6's `FOR UPDATE` is never blocked
  by it. Connections: the pool is `pg`'s default (max 10, `walledPool`, `platform/firm-scope.ts:635`). At most 5 are
  held by blocked audit inserts. `writeAuditWithAlarm` has no timer and the app sets no `lock_timeout` on this path, so a held insert
  waits rather than failing into a 500. If someone later moves the audit line into the transaction or before the enqueue, the
  hold stops working, and the guard line then fails loudly (`counted` times out or `stillHeld` is false). It does not pass silently.
* **Holder release:** on the normal path `held.stdin.end("commit;\n")` (`check_runtime_r1d.ts:401`) runs before
  `await pressing`, which is the right order. If the test process exits or is killed, psql reads EOF, exits, and the
  database rolls back and drops the lock. The gap is a thrown error between spawn and commit (N1).
* **The wait is a bounded wait that fails loudly, not a retry.** `until` (`tests/runtime/api.ts:24`) polls every 400 ms and returns false
  after 30 s. The press is never sent again. False makes the guard line FAIL, and the cap line still runs on the result.
* **Does it still prove the cap and the lock?** The cap: yes. With the hold, the six presses see 0..5 active copies one after another, and the
  sixth is 429 (my run below). The lock: I did not repeat the author's mutation, because I write only this file. I take
  `[202×6]` as the author's evidence. By reasoning it holds when the six transactions overlap. See P1 for when they do not.
* **Comments:** accurate. "No copy can finish until all six have counted" (`:394`) understates it a little, because no copy
  can even start. The guard line's own wording ("no copy started") is the exact one.
* **Ran it myself** on an isolated copy, :4441 (`isolated.sh rv_r1d 4441 start --ttl 30` + trap stop, `setup_visitor_visa.ts`
  15/15, then `tsx --tsconfig api/tsconfig.json tests/runtime/check_runtime_r1d.ts 4441 xr_studio_rv_r1d`): **98/98 passed**,
  exit 0. Guard `{"holding":true,"counted":true,"stillHeld":true}`, burst `[202,202,202,202,202,429]`. I ran it once; I did not
  repeat the author's 20 runs or the 0.5 s stagger reproduction.
* **Judgement rules (REVIEW.md §9):** 92 (no hit-and-trial) is met. The PR has evidence, a root cause and a reproduction. No other rule
  applies to a test-only diff.
* **Journey test:** not applicable. This is not a screen, and nothing a person sees changed.

## Findings

**N1 Nit: the holding session is not released on an error path, and its lock wait has no limit.** (`check_runtime_r1d.ts:395-401`, bug class
"resource leak on error path".) If `sql()` throws inside `until`, for example because psql failed, `main()` rejects before
`held.stdin.end`. The psql child's open pipes then keep Node alive. The run hangs with `audit_event` held, and the
burst's requests stay blocked until the CI job times out or the copy's TTL ends. Also, `holding` has no time limit if
`lock table` itself waits. And if psql has already exited (`holding` false), `stdin.end` on the closed pipe raises an unhandled
EPIPE that crashes the run before the guard line prints. All of these fail loudly and are unlikely, so this is a Nit. Fix: put
`until`/`stillHeld` in `try { … } finally { held.stdin.end("commit;\n") }`, add `held.stdin.on("error", () => {})`, and
start psql with `-c "set lock_timeout='10s'"` or race `holding` against a timer.

**P1 Pre-existing: the case-row lock is proven only when the six transactions overlap.** (`check_runtime_r1d.ts:397-406`
with `fill-case.ts:353`, bug class "test proves nothing under some timing".) On a runner where the six presses reach the
count one after another anyway, a build without `FOR UPDATE` still gives `[202×5, 429]` and passes. Before this PR the same
build would have failed `[202×6]`, but for the wrong reason, the copies finishing. The PR does not make the lock coverage
worse. It removes a false failure. For a later row: also hold `form_instance` (e.g. `lock table form_instance in share
mode`) while the presses arrive. Without the case lock, all six would then count 0 before any insert and the check would fail every time. With
the lock, the presses line up behind the first one.

## Questions (left-out work, P-582)
* P1 above, if the Lead wants proof of the lock that does not depend on timing.

**Verdict: Approve** (no open Important; N1 is optional.)

Reviewer: Approve fc3b21016afca97c843041983db9306172152005

## Round 2 (diff only: `git diff fc3b21016..a7fa429d0`, P-277)

0 Important, 0 Nit, 0 Pre-existing (new). Only `check_runtime_r1d.ts:391-406` changed in code. I did not run an isolated copy, because the author is using ports 4432-4437. I ran a type check of this one file only.

**N1 (round 1): fixed.** Each part:
* **Always released.** `until` and `stillHeld` now sit in `try { … } finally { held.stdin.end("commit;\n") }` (`:402-406`). If `sql()` throws, the commit still goes out, `audit_event` is released, and the run fails loudly instead of hanging.
* **No EPIPE crash.** `held.stdin.on("error", () => undefined)` (`:398`) is attached before the first write. When psql has already exited, the `end` in `finally` can no longer crash the run before the guard line prints.
* **Lock wait limited.** `set lock_timeout = '10s'` runs before `begin` (`:399`). In autocommit a plain `SET` is session-level, so it still applies to the `lock table` inside the transaction. psql reads a pipe with `ON_ERROR_STOP=1`, so if the lock waits too long it exits (status 3). The `exit` handler then resolves `holding` to false, and the guard line FAILs with `holding:false`. That is a loud failure, not a silent pass.
* **`pressing` default.** `Promise.resolve([])` is never awaited on a throw. If the `try` throws, the exception passes through `finally` and `main()` rejects before `await pressing` (`:407`). The default exists only so TypeScript sees the variable as definitely assigned, and it cannot hide an empty burst. `Promise.all` is synchronous, so in practice `pressing` is always assigned before anything in the `try` can throw.
* **Typing.** The annotation `{ status: number; body: { id?: string; detail?: string } }[]` takes `call`'s `Res` (`body: any`, `api.ts:7`) without complaint. `tsc --noEmit` on this file alone, with `api/tsconfig.json` settings, gives no error on any changed line. Its only errors are at `:225` and `:227` (Buffer typing). Those lines are identical at `fc3b21016` and are outside this diff, so I do not raise them (P-277).
* **Comment** `:394` now says "no copy can start". That matches round 1's remark and the guard line's wording.

Nothing new broke. Behaviour on the normal path is unchanged: the same burst, the same counts, and the commit still comes after `stillHeld`. P1 stays as it was, left for the Lead.

**Verdict: Approve** (no open Important.)

Reviewer: Approve a7fa429d04dcb798b57dc5e59beceab402df699a
