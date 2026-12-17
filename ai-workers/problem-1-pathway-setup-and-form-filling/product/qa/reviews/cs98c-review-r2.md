# Review round 2: CS-98c part 1, the LMIA recruitment record (branch `claude/runtime-cs98c-recruitment`)

0 Important, 2 Nit, 0 Pre-existing

* Reviewed head: `5a6a99a2f92e94e680bc41ea7ed28f1385cf0e06`. Round 2 is diff only (REVIEW.md §6, P-277): `git diff c01953c8fbda611cb8e737f7453ea89be7cad442..5a6a99a2f92e94e680bc41ea7ed28f1385cf0e06` (8 files, +159/-38), plus the PR body's "Review round 1" answers. Nothing outside that diff is raised.
* This is a **risky PR** (REVIEW.md §5, a schema migration). All three round-1 Important findings are fixed (below). None stays open.
* Journey test: does not apply. The PR is API only, has no screen, and leaves :4400 unchanged. There is no journey score (as in round 1).

## What I ran

| Check | Result |
|---|---|
| `tsx tests/check_cs98c_recruitment.ts 4699 xr_studio_rt_cs98c` (the isolated copy, never :4400) | **38/38 passed** |
| Scratch probe of the new `clockOf` (pure, no database; min 28, window 90) | A 1 Jan–15 Feb run plus a repost on 1 Mar: on 10 Mar it reads `minimum met`, and submitted on 10 Mar it reads `satisfied` (round 1 read `TOO_SHORT`). On 25 Mar it reads `minimum met`, due 19 Apr. On 20 Apr the open repost (50 days) is still `minimum met`. A met run followed by a repost that ends after 5 days still reads `minimum met`, due 19 Apr. ONE_OF: kind a met (1 Jan–15 Feb) and kind b running reads `minimum met`. A run of 1 Dec–20 Jan submitted 1 Apr has only 20 days inside the window, so it reads `expired`. |

## Round-1 findings

1. **I1 (an earlier qualifying run was dropped): fixed, root cause.** `advertising-clock.ts:72-85` `runsOf` now returns every run, and `runOf` is the last of them. `clockOf` (`:91-117`) gives `SATISFIED` at submission if any run has `min` days inside the window. Before submission it reads the best still-valid met run: an open run first, then the latest submission date. "day X of Y" comes from the current run only while no met run is valid, and `EXPIRED` applies only when a met run exists but none is valid. The window edges are the same as round 1's, and DW1/DW3 still pass. The new tests `review r1 I1` pass and fail: the old code turns the pass red (`TOO_SHORT`).
2. **I2 (ONE_OF merged different kinds into one run): fixed, root cause.** `:94` computes runs per kind (`req.kinds.flatMap(k => runsOf(spans.filter(s => s.kind === k), at))`). A REQUIRED requirement has exactly one kind (`requirementsOf`, `:63`), so its behaviour is unchanged. Tests `review r1 I2` fail (a then b, 15 days each → `day 15 of 28`; the old code read "minimum met") and pass.
3. **I3 (no summary items; recruitment warnings shown under Set-up): fixed.** `summary.ts:90-98` adds the clock item (its words, with `due` = the file's latest submission date), rejection reasons, ads, and a recruitment-warnings item under `ADVERTISING_RECRUITMENT`. Set-up's warnings item now excludes `RECRUITMENT_CODES` (`:87`). The code set moved to `advertising-clock.ts:25`, so `summary.ts` and `recruitment.ts` share one copy.
   **Effect on `computedStep` (`step.ts:20-23`), checked: no new Important.** The step is the furthest step with a *started* item. Each new item is `NOT_STARTED` or `NOT_APPLICABLE` until the file has a channel or a candidate. Every recruitment warning needs one of those: `REQUIRED_CHANNEL_MISSING` is raised only when `f.channels.length` is not zero (`advertising-clock.ts:148`), and the others need a channel or a candidate. A file that has a channel or a candidate already had a started "Advertising channels" or "Candidate log" item, so the stored step moves exactly when it did before. The only change is that the Set-up step can now read Done while recruitment warnings are open, which is what the finding asked for.
4. **Nit (DW7 negative test): the reason holds.** The plane rule in `core.ts` is proved by `check_pf4p_client_identity.ts`, and this test proves the routes sit outside `/api/portal`.
5. **Nit (no index for the FK): fixed.** `@@index([firmId, adLocationId])` is added in `case-corporate.prisma:200`, and `CREATE INDEX "corp_recruitment_channel_firm_id_ad_location_id_idx"` in the same new migration (`migration.sql:11`). The name is Prisma's default, so schema and migration do not drift. Editing the migration in place is safe because it is not yet on main. The index is a plain `CREATE INDEX` on a small table.
6. **Nit (rename skipped the same-name check): fixed.** `recruitment.ts:214-217` runs `sameName` against the file's other entries under the write's row lock and answers 409 `SAME_NAME` with the offer; `differentPerson` goes on. `differentPerson` is removed from the update data and from the audit's `changed` list. The `review r1 nit` test passes, and the old code turns it red (200).

## New findings (inside the diff)

7. **Nit: test proves less than its name**, `tests/check_cs98c_recruitment.ts:206-213`. The summary route runs on the system day (2026-12-14) while the test's channels are dated around 2027-01-20, so the clock item reads "Clock: not started". The test checks only the shape. Untested: the item's `DONE` branch when every requirement is met, and its `due` (the latest submission date). Fix: assert one of them through a pure `itemsOf(facts)` call on facts built with `today` set, as DW-tests already do with `stepOf`.
8. **Nit: empty change audited**, `recruitment.ts:215-219`. A `PATCH …/candidates/:id` whose body is only `{ differentPerson: true }` writes an empty update and an audit line "candidate log entry changed ()". Fix: refuse with 400 or skip the write when `data` has no keys.

## Questions (left-out work, for the Lead's X-rows; P-582)
* No new left-out work. Round 1's list stands: part 2's dated items and reminders, AG17-OFFER, storing the report as a document, the CSV import (X-20), and CS-98d's after-submission MAJOR.

Verdict: Approve 5a6a99a2f92e94e680bc41ea7ed28f1385cf0e06
