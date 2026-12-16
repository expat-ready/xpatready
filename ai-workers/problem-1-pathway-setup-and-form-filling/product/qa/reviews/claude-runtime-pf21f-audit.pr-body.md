Title: runtime: PF-21f — the PF-21 events check closes its own complaint, so it no longer breaks once the real time passes its fake clock

No migration. No shared contract changed. One test file only: `prototype/studio/tests/check_pf21_complaints.ts` (no app code).

## Explainer
What changed: `check_pf21_complaints.ts` has a line, "PF-21 fail (events): a change rolled back by a failing audit writes no event (record and close)". It has been red on main and in every merge batch since about 10 Dec 15:00 UTC, answering `r2: "Http Exception"` (merge batch ci 48579149428, shard 6; it also dropped #6349, #6351 and #6361).
Root cause (P-502): a date bomb in the test. There was no shared-database interference and nothing wrong in the audit path. To get "a complaint to close", the line took `list(owner, "open").items[0]`, the newest open complaint by `received_at`. Two rows earlier in the file (`otherPerson(u(600)…)` and `otherPerson(u(601)…)`) are written by raw SQL with `received_at = now()`, the database's real time. The service runs on a fake clock that by this point reads 2026-12-10T15:00:00Z (30 Nov plus 10 days). Those rows were always the newest open complaints (clock3's own latest record is 5 Dec 15:00Z). Before that moment their real receipt time was still earlier than the fake close time, so the close was allowed and the line passed. From 10 Dec 15:00Z on, their receipt is later than the fake close time. `close()` then refuses with 422 `COMPLAINT_FIELDS` ("the close comes after the complaint was received…") before the audit is ever asked. Captured locally: `open3 = …0601, received 2026-12-10T19:36:55Z`, r2 = 422 complaint-fields, 3 of 3 runs.
Fix: the line records its own complaint on the fake clock (`svc3.record(owner, {...base, receivedAt: clock3.now()})`) and closes that one. The event count is taken after that record. Nothing is retried or waited for (LR-151).
Why: the row PF-21f (BACKLOG line 1939): "Root cause named; the check passes 20× in a row on an isolated copy and in the shard; no retry added".
What could break: nothing in the app. The check now holds one more open complaint in firm A, and no later line counts firm A's open complaints (108/108 pass).

## Plan
1. Reproduce and name the cause (done). 2. Close a complaint the step records itself (done, 275efa7266). 3. Run 20× in a row, the mutation, the touched suites, and a fresh reviewer on the exact head.

## Done when; stop after 3 tries on any failing step, then "Question for the tech lead"
* Root cause named: above (the test's own `now()` rows against its fake clock).
* The check passes 20× in a row: `tests/check_pf21_complaints.ts`, 20/20 exit 0 (561 s) on this runner's isolated scratch databases. The check creates and drops its own `xr_studio_pf21_*_<pid>` databases, so the demo database is not used. In the shard: the PR's own check when it is marked ready.
* No retry added: the diff adds no retry, wait or catch.

Mutation: the failing audit no longer fails `complaint.close` (`failOn` keeps only `complaint.record`) → "PF-21 fail (events): a change rolled back by a failing audit writes no event (record and close)" FAIL with `r2: "ok"`; 105 passed, 3 failed, exit 1. The same sed also hit line 270's matching `failOn`, which turned two more lines red. Restored after.

## Checks and results
* `check_pf21_complaints.ts`: exit 0, 108 passed, 0 failed (before the fix, on this runner: exit 1, 107/1, the same line as CI).
* `run-suites.sh --changed origin/main..HEAD`: exit 0.
* `graph.mjs --check`: exit 0 · `count-any.mjs --against origin/main`: 413 = 413, no rise · `pr-body-check.py`: exit 0.

Duplicate check: searched BACKLOG.md (PF-21f line 1939; an older, unrelated row shares the id at line 306), history/BACKLOG-done-*.md, qa/BUGS.md, open PRs (none touching check_pf21_complaints.ts or naming PF-21f), main's code; none.
Docs read: none (no new library API).

On the demo: nothing visible; the change is to a test.
Cost: US$0 (no model call, no paid call). Context share: about 35%.

## Review round 1 (a fresh reviewer on 92b54f7f4bbe10401115ff1504fb11e9d0e930b1): Approve, 0 Important, 1 Nit, 1 Pre-existing
* The reviewer checked the root cause against the code (`otherPerson` at :54, rows at :238/:251, clock3 :281 +5d +5d, list order `complaints.ts:331`, the 422 at `complaints.ts:438-439` before the audit) and ran the suite after the bomb time: 108/0, exit 0. No other fake clock in the file can still pass the real time.
* Nit 1 (the Explainer said the rows became the newest only at 10 Dec 15:00Z; they always were): fixed, the sentence is reworded.
* Pre-existing 2: the line's "writes no event" would hold even if the event write sat outside the transaction, because in `record()` and `close()` the event is written after the audit call (`complaints.ts:297-298`, `361-363`). Lines 272-275 prove the complaint and its history roll back, but no line proves the event write rolls back. A row for the Lead (Questions 3).

## Questions for the tech lead
1. **Two rows share the id PF-21f** (BACKLOG lines 306 and 1939), and `task-spec.py PF-21f` prints the older erasure-requests row. Recommended: rename the new one (for example PF-21g).
2. The `otherPerson` helper still stamps `now()`. No other line depends on it today; recommended: leave it, since this change removes the only dependency.
3. **The event's own rollback is not proven** (review round 1, Pre-existing 2). Recommended: a small follow-up row in which a failing outbox write (not the audit) after the audit has passed leaves no complaint and no event.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
