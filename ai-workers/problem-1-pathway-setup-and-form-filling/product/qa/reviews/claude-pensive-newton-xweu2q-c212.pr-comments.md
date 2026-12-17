# claude/pensive-newton-xweu2q-c212 — PR comments (NIGHTLY-RED-1211, c212 progress)

## Cause (P-502, evidence)
- Merge-queue run 49001203925 (batch for #6682), shard 17: check_forms_c212_progress.ts failed twice on C2.12 D3 pass (API) and D2 fail (API). One progress read: step 2 "done", step 3 "Nothing waits here", To review "Review 84 AI proposals".
- Reproduced on main 9355b9143c (2/2 FAIL; 2/2 PASS earlier on the same commit): a race, not #6682.
- forCombination read drafting_job twice: in queue.items (first Promise.all) and for step 2 (later). The replay finishes inside one read (read 0 18:02:19.828 to 18:02:21.110; job finished 18:02:21.115).

## Fix
- api/src/form-progress.ts: To review read after the jobs read.
- tests/check_forms_c212_progress.ts: the D3 rule checked on every read during the draft (100 ms poll, three reads after step 2 is done).

## Evidence
- Fix: 55/55, 5 runs out of 5. Old app code with the new check: FAIL 5/5 on the every-read check.
- typecheck: PASS no new type errors (15 known, 0 fixed). run-suites --changed --modules --retry: 17 PASS, exit 0.
- module-cards pr: this PR's card line PASS; MODULE.cases.md at 41 lines is a main-side FAIL not touched here.

## Review (P-303)
- Fresh reviewer: Reviewer: Approve a0e08ca3067475857b76fc0ee169bfe312879cd6 (Nits: one-read "running" next to a step-3 item; one extra round trip).
