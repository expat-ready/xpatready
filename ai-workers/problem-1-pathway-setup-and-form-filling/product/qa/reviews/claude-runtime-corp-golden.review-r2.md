# CORP-GOLDEN review, round 2 (diff 5e4b0b90..dc2003aa, fresh reviewer; round 1 is in screens/CORP-GOLDEN/review.md)

## Round 2 (dc2003aad4c85f6eed95c9dc6b095b81e190e0e9)

0 Important, 3 Nit. Diff-only: `git diff 5e4b0b90..dc2003aa` (PR body, `api/src/demo-golden-check.ts`, `tests/check_corp_golden.ts`).

### What I ran
* Not run: the isolated copy (:4431, `xr_studio_rt_corpg`) was not up in this session (nothing listening on :4431, and
  Postgres on 127.0.0.1:54329 refused connections). This round is a reading of the diff against the schema
  (`prisma/migrations/20261209160000_shared__cs98a_lmia_file/migration.sql`) and the loader. The PR body reports 16/16.
* Read the tech lead's answer on the PR (18 Dec, after this commit): (b), accept the moved client codes while only this
  PR is merged, on condition that FILM-2-FIRM merges before Film 1's final take.

### Round 1 items, checked
* **Important 1, resolved by (b).** The PR body now states the renumbering plainly ("Film 1's SE-3 clients move from
  CL-00003/CL-00004 (fresh copy, as on main) to CL-00004/CL-00005"), says why (FO-8's catch-up at the start of every
  load after the first), and says Film 1's cases and references do not change. The "Film 1 unchanged" evidence line is
  now "Film 1's cases unchanged". The test's line is now "(Film 1 cases) ... (only this: Film 1's client codes are not
  checked here, see the PR body)", which is what it checks. The tech lead accepted (b) on the PR.
* **Question 2, fixed and correct.** `employerOf` now passes only when the sorted worker references equal the story's
  own sorted references (`g.workers.map((w) => w.reference).sort()`). `workerCases` is built as
  `refs.map((c) => c.reference ?? c.caseNumber).sort()`, the same default string sort, so the two lists compare in the
  same order. The set of ids is de-duplicated before the lookup, so a duplicate cannot pad the count. A worker case with
  no reference falls back to its case number, which cannot equal a `SAMPLE-` reference, so it fails, as it should.
  `expected` (count) is unchanged in the output; that is fine.
* **Nit 3, fixed.** The first mutation is now in `try/finally`. The `finally` puts back exactly what the `try` changed:
  the position back to CASE_LINKED with W2, and one WORKER_PERMIT link FILE -> W2 with `firm_id` and
  `created_by = 'demo:corp-golden'`, the loader's own values (`api/src/demo-employer-story.ts:168`). The link comes back
  as a new row (new `id`, `created_at`), as in round 1; nothing reads those.
* **New mutation (Question 2), sound.** It moves the FILE -> W2 link and position 2 onto another case. The golden check
  then sees {SAMPLE-WP-1, other} (2 cases, so the old count-only check would have passed), and the new check fails. The
  assertion also requires `workerCases.length === 2`, so it proves that the fix, not a missing link, made it fail. The
  `finally` reverses both updates exactly (`to_case_id` OTHER -> W2 for that link, `linked_case_id` -> W2). Each `sql()`
  call is one `psql -c` string, so its statements run in one implicit transaction: if the `try` update fails, nothing
  changed, and the `finally` matches no link row and sets the position to the value it already has. No state is left behind.
  The "put back again" pass then confirms 2 of 2 with the golden check passing.

### Findings
#### 1. Nit: OTHER is not limited to the employer's firm (bug class: test picks data by accident)
`tests/check_corp_golden.ts` picks `OTHER` as `select id from runtime_case where id not in (...) order by reference limit 1`,
with no firm or workspace filter. The comment says "a Film 1 case", but nothing makes it one. `corp_case_link` and
`corp_position` have composite foreign keys `(to_case_id, firm_id)` / `(linked_case_id, firm_id)` to `runtime_case`, so a
case from another firm makes the update fail. The test then stops with an error (a false failure, not a false pass, and
no state left behind). Add `and firm_id = '${FIRM}'` (and, to match the comment, `and reference like 'SAMPLE-VV-%'`).

#### 2. Nit: the PR body still asks the question the tech lead has answered
The body says "The tech lead is asked below whether to accept that" and keeps the open Question. The answer came after
this commit. Record it in the body: (b) accepted, with the condition that FILM-2-FIRM merges before Film 1's final take
(cut-off Sun 20 Dec, 14:00 IST), or a note on this PR by Sat 20:00 IST if it will not.

#### 3. Nit: the first `finally` can hide the real error
If the `try`'s delete/update fails (and so rolls back), the `finally` inserts a link that is still there and the unique
key `(from_case_id, to_case_id, kind)` throws, so the first error is replaced. State is still intact. `on conflict do
nothing` on the insert would keep the first error. Optional.

Reviewer: Approve dc2003aad4c85f6eed95c9dc6b095b81e190e0e9
