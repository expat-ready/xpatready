# Review round 1: claude/wonderful-cray-sgx7l9 (CS-W3 part 4, export and Studio; R1.3 walls between firms)

1 Important, 3 Nit, 0 Pre-existing

Reviewed commit a7e69f6115 against origin/main 80e9147a9e. The branch head 6938f4830d only changes the PR body. This PR is risky because it touches the walls between firms.

What I ran: a fresh isolated copy on port 4497 (PLATFORM_IDENTITY=local, PLATFORM_SYSTEM_IDENTITY=local), then `check_csw3_firm_scope.ts 4497 xr_studio_rv_csw3`. Result: **113/113 passed, exit 0**. This includes journeyW1 and the DW7 reset, which run after the new walls fixture, so the 14 extra forced tables do not break the later sections. I did not re-run the mutation. The PR body reports 111/113 with the `withFirm` removed from `studio.ts`, and the code is consistent with that result.

What I checked by reading the callers of each moved file:
* **case-export/exporter**: correct. The only caller is the registration in features/case-export.ts. The build job runs inside `withFirm(j.firmId!, …)` (platform/person-export/service.ts:331).
* **case-reports**: correct. MetricRegistry.query is called only from platform/reports/routes.ts:82 and :108. There is no job or timer.
* **routes-data**: correct. `writeOpeningStages` runs in the case-opening transaction. `readSpec`, `routesOf` and `loadSampleRoutes` read no case table.
* **case-count**: correct. Its callers are runtime.ts:364 (behind the /api/runtime door), PlanBookings and PlanChanges (staff routes, plus the daily job inside `withFirm`), and SystemFirms (platform/system-console/firms.ts:216, on FIRM_READ). The console proof is described honestly and is enough. It runs on the bypass, so the firm_key filter is the only boundary, and the pass line `sA.used === nA` (with nB > 0) would fail if that filter were dropped.
* **studio `withFirm`**: correct for every caller of `Studio.activity` (main.ts:103):
  * people with the review duty pass `null`, so no case is read, as before;
  * a key with no platform firm gives the zero uuid, which passes the UUID check in `firmScope` and reads no case;
  * otherwise the firm comes from the person's own firm on the server, not from anything the client sends.
  * studio.ts has no other case-table read (census regex and raw SQL checked).

## Important

**I1. `sample-validated` on PROVEN: the claim is false for one caller. The finished story reads the validated copies with no firm set.** Bug class: missing firm scope (claim not proven).
* `features/checkpoint/200-finished-story.ts:16` calls `storyValidatedFile(ctx.db, fam.caseId!, person)` directly, inside the process.
* That reaches `copiesWithHash` (sample-validated.ts:79-85), which reads case_participant, runtime_case and form_instance.
* The step runs from `Demo.runStory` (`void this.runStory(...)`, demo.ts:118), started by a demo route. As sample-case.ts:58 says, a demo route carries no firm. Nothing in demo.ts:473 (`for (const s of this.steps) await s.run(ctx)`), `finishFamilyCase` or the step itself calls `withFirm`.
* The PROVEN line (tests/check_csw3_firm_scope.ts:785) and the PR body both say the finished story "runs as the Sample firm". It does not.
* Effect: once CS-W4 forces the walls, `copiesWithHash` returns `[]`. The finished story's paper stage (DEMO.md row 14) then silently stops reading back the validated copy, and nothing reports an error.
* Why the suite misses it: the new pass line (around line 632) wraps `copiesWithHash` in a `withFirm` the test supplies itself. It proves the reads are walled, but not that the real callers set a firm.
* Fix (either one):
  * resolve the Sample firm in 200-finished-story.ts (`firmIdOfActor(db, user-O)`, as sample-case.ts:61 does) and call `storyValidatedFile` inside `withFirm`; or
  * have `storyValidatedFile` set its case's firm itself (move the file to SETS_FIRM); or
  * keep `sample-validated` on ALLOW until one of these is done.
* Fail test: in `exportAndStudio`, call the checkpoint step's path the way it runs (no scope on the walled pool, as the demo job does), or `storyValidatedFile` through the fixed wrapper, and assert that the family case's copy is found. This fails today.
* Reason this blocks: PROVEN is the census's certificate that a file is safe under forced walls. A wrong entry hides a defect from CS-W4.

## Nit

**N1. The plan row can be left active on the scratch copy.** Bug class: test cleanup not guaranteed. tests/check_csw3_firm_scope.ts:594 inserts an active Sample plan, and only a later plain statement deactivates it. If any await in between throws, the plan stays offered on the copy for the rest of the run. Fix: put the deactivation in a `try/finally`.

**N2. The PROVEN definition does not cover a bypass caller.** Bug class: definition drift. The `case-count` entry (line 783) honestly names the console's FIRM_READ bypass, but PROVEN is defined as "firm-scoped request or job only". Fix: one clause in the section's header comment (line 16-17) saying that a declared bypass use that filters by the firm's key also counts as PROVEN.

**N3. The case-count pass lines imitate the callers.** Bug class: weak proof. The case-count and plan-change pass lines (around lines 585-600) build `PgCaseCount` and `PlanBookings` in the test process inside the test's own `withFirm`. They do not go through POST /runtime/cases or the plan-change routes. I checked the real callers by reading, and they are scoped, so this blocks nothing. A route-level line (one plan-change preview as firm A's owner) would make the claim self-proving.

## Questions (left-out work, P-582)
* `health`, `where-used` and `form-library` stay on ALLOW, as Lead 34 ruled (b and c). They need their own PRs.
* If I1 is fixed by keeping `sample-validated` on ALLOW, the census counts become 20/43/6, and an X-row is needed for the finished story's firm.

Verdict: Changes a7e69f6115

# Review round 2 (diff only: a7e69f6115..0919faeaf0)

0 Important, 0 Nit, 0 Pre-existing

What I ran: a fresh isolated copy on port 4497 at 0919faeaf0, then `check_csw3_firm_scope.ts 4497 xr_studio_rv_csw3`. Result: **115/115 passed, exit 0**. This includes the two new lines for the finished story's validated file and the census line (ALLOW 19, PROVEN 43, SETS_FIRM 7).

* **I1: fixed, at the root cause.**
  * `sample-validated.ts:164-169`: `storyValidatedFile` now finds the case's firm with `case_lookup.case_firm_of_case` and reads `copiesWithHash` inside `withFirm`. That helper is the narrow lookup that already works as xr_app with no firm (the background section checks it), and the case id comes from the checkpoint on the server, never from a client.
  * The census moves `sample-validated` to SETS_FIRM, and the census SETS_FIRM line checks that the file names `withFirm`.
  * The new pass line (`check_csw3_firm_scope.ts:640-648`) calls the function as the checkpoint does: walled pool, `currentFirm()` undefined. It can fail without the fix: `matchStoryValidated` returns "has no copy" only when the copy list is empty (that is its first branch), and the line asserts that those words are absent. That fits the builder's mutation result (113/115).
  * The fail line (a case that does not exist gives "has no copy") checks the case where no firm is found.
* **N1: fixed** (`check_csw3_firm_scope.ts:596-603`): the plan is now deactivated in a `finally`.
* **N2: fixed** (`check_csw3_firm_scope.ts:781-782`): the PROVEN definition now names the case of a declared bypass use that reads one firm.
* **N3:** not changed. That is acceptable: it was a Nit, and the real callers were confirmed by reading in round 1.

## Questions (left-out work, P-582)
* The breaker's note (outside this diff, so it is not a finding in round 2): on the console's declared bypass use FIRM_READ, case-count's only boundary is `firm_key` (`case-count.ts:25`). It holds only while firm keys stay unique and never change. I agree with naming it as a follow-up row for the tech lead, as the builder plans: either a test or constraint that firm keys are unique and never change, or binding the count by firm id once CS-W1 makes that possible.

Verdict: Approve 0919faeaf0
