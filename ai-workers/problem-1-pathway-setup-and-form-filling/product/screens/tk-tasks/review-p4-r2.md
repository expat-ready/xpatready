# Review: R1.75 part p4 (PF-29f, the Tasks screens), round 2

Head `073acf221f2cdd1de3fb970ea045aab537fa98c1` on `claude/elegant-ramanujan-6vxx42`. Round 2 is diff only (REVIEW.md §6,
P-277): `git diff 26adfafcb 073acf221` (10 files; code in `queries.ts`, `service.ts`, `contract.ts`, `task-panel.tsx`,
`tasks-page.tsx`, `check_tk6_tasks_browser.ts`). The later head `5ba967019` changes only the PR body (records). The PR is risky
(a permission-gated route, REVIEW.md §5, LR-133 risky pull requests), so each round-1 Important must be fixed or resolved
with a one-line reason. Journey score (the reviewer's, the one score for this check): **9.5 / 10, pass**. Report:
`journey-test-reviewer-2026-12-03-r2.md`.

**0 Important, 1 Nit, 0 Pre-existing**

## What was run
* `check_tk6_tasks_browser.ts 4801 xr_studio_tk6`: **17/17 passed**. That was on the given copy. The second run passed;
  the first stopped at TK6-4 with "Sign in again" (401 signed-in-elsewhere), because another agent was signing in as
  user-R on the same copy. That copy then went down when the machine restarted. I restarted the database and started a
  fresh copy with `isolated.sh tk6 4801 start --ttl 90 AI_LIVE=off PLATFORM_IDENTITY=local` (never :4400). It runs the
  same code, because the working tree is at 5ba967019, which changes only records.
* My own Playwright walks, run as the second Case Manager (user-T) so they did not clash with the other user-R sessions:
  1440 px, 512 px (200 % zoom) and 375 px. Every result was checked against the API.

## Round-1 Important findings: each checked
1. **I1, stale selection: fixed, at the root cause on the screen.**
   * Ticks are now kept as id→version (`tasks-page.tsx:170`).
   * Every filter change clears them (`:153`).
   * The bar counts and sends only the ticked rows still listed.
   * Before any bulk call, `check()` (`:178`, called at `:78`) reads the list again.
   * Walked:
     * Tick a row, then Take it on that row: the bar goes away.
     * Tick a Low task, then filter to Urgent: no bar. Tick one Urgent task: "1 selected".
     * A ticked task that someone else took is caught: "1 ticked task has changed since you ticked it…". Nothing is sent,
       and the database keeps the taker (TK6-11).
   * One gap is left, and it is not in this diff. The bulk route takes no version per id (`bulk.ts`, PF-29c), so a change
     made between `check()` and the POST can still be overwritten. The window is now one round trip. It is listed under
     Questions, not raised as a finding.
2. **I2, the phone layout: fixed.**
   * Below 640 px the On, Due and Priority columns fold under the title (`WIDE`, `:21`, and `headClass`).
   * At 375 px the table is 341 px wide inside a 341 px area. Take it ends at x = 346 and is 44 px tall.
   * At 512 px the table is 478 px inside 478, so nothing scrolls sideways.
   * The TK6-10 check now asserts this at 375, 1024 and 1440. Screenshot: `unassigned-375.png`.
   * Assigned to is left out at phone width. That is declared in the PR and accepted, since the panel shows it.
3. **I3, the server's field error was lost: fixed.**
   * The reason is now a one-line `Input` with `maxLength={500}` and the hint "One line, up to 500 characters."
     (`task-panel.tsx:84`).
   * Walked:
     * Typing 600 characters keeps 500.
     * Enter sends the cancel ("Task cancelled.").
     * A 422 naming `reason` is shown on the field, with no top notice (TK6-7, using a stand-in 422).
4. **I4, "Created by" was missing: fixed.**
   * The panel reads "Created · by Second representative (Sample), 3 Dec 2026" (`task-panel.tsx:67`, `panel-1440.png`).
   * The maker's name is read in the same single read as the assignees (`service.ts` `views()`, `queries.ts` unassigned).
   * Names come from `people()`, which is limited to the firm (`firmScope`), so no name crosses firms.
   * A maker other than staff gets no name.
5. **I5, the On filter was missing: fixed.**
   * The On select offers Anything · Leads and prospects · Clients · Cases · Firm (`:24`). Its values are a subset of the
     server's `HOST_TYPES`.
   * The query sends it as `hostType` only when the value is one of these.
   * TK6-11 checks it: On = Firm lists the firm task, and On = Cases with "Assigned by me" lists none.

Round-1 Nits 6-8 were checked:
* Nit 6: Done is outline when Take it shows (`panel-1440.png`).
* Nit 7: every tab now counts its whole list, and the line under the table gives the number that match.
* Nit 8: the PR body declares this deviation.

The break-report items in the diff also hold:
* M2: focus goes to the same row or the row in its place after Take it (keyboard) and after Done in the panel. It was
  never on BODY in my walks.
* m1: a 409 shows "Reload", which closes the panel; focus goes to the h1.
* m2: unknown address values are ignored. There is no "Could not load".
* m5: the badge reads "3 unassigned tasks", a Firm On is plain text, and record links are router Links.

## Findings (new, inside the diff only)
1. **Nit: "N tasks match these filters" shows when no filter is applied** (bug class: raw address read).
   * Where: `tasks-page.tsx:169` reads `filtered` from the raw address values. `useQueue` ignores unknown values (m2), but
     this line does not.
   * Steps: open `/tasks?priority=FOO`. Priority shows "Any", yet the line reads "2 tasks match these filters."
   * Fix: decide `filtered` from the values `useQueue` actually sends (PRIORITIES, STATUS_CHOICES, ON_CHOICES, due, who).

## Questions (left-out work, P-582, for the Lead's X-rows)
* Bulk actions send no version per id. PF-29c's `POST /platform/tasks/bulk` takes ids only, so the screen's `check()`
  narrows break M1 to one round trip but cannot close it. The fix is versions per id on the bulk route (a server row).
* These are carried from round 1, unchanged: the Unassigned cases Stage and Type columns and Assign… (deviation b), the
  BR-2 fixed-clock browser line, and the BIC-14 tooltips on priority and type.

## Not checked
* A real screen reader.
* An intended user's unaided walk (D17 and D20 stay with the founder).
* LCP and CLS numbers (`JOURNEY_STRICT=1` was not run).

Reviewer: Approve 073acf221f2cdd1de3fb970ea045aab537fa98c1
Verdict: Approve 073acf221
