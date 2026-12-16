Shared contracts: none changed. No migration.

## Explainer
What changed: two small fixes to Home's "Get your firm ready" checklist (IR-4), left open as Minors when it merged (#5618, CR-814). (1) "Set your hours" no longer ticks itself when a person adds an empty second set of hours after opening Availability once. (2) After "Try again" fails, a later reload in the background no longer pulls keyboard focus to the checklist's heading while the person is typing elsewhere.
Why: row IR-4 (follow-up, BACKLOG line ~1193), under R1.80 "Demo cut"; demo-critical (P-936, P-990). Found by the IR-4 breaker in round 2 (`screens/IR-4/break-report.md` › R2-m1, R2-m2).
What could break: (1) A set now counts for the hours step only when it has a window and was saved through Availability's own routes: the step reads that set's "set added" or "changed" audit line, never the version number. Hours written straight into the database (no route, so no line) no longer tick; the routes are the only writer in the app (the FO-1b copy and the first read make the untouched default, which never counted). (2) Focus still moves to the heading when Try again itself succeeds (FR4 unchanged and green).

## What and why
* **R2-m1** `api/src/platform/home/firm-ready.ts`: was `windows > 0 && (version > 1 || sets.length > 1)`, so once any second set existed, the untouched first-read "Normal hours" (5 windows from the firm's hours) counted. Round 1 tried `version > 1 || !isDefault`; review F-1 showed that Make default on an empty set demotes Normal hours and bumps its version, so it still ticked. Now: a set with a window counts only if an `availability.set_created` or `availability.changed` audit line names it (`detail.setId`, entity `fo_availability`, the person as `entityKey`, firm-scoped). The first read and a demotion write no line for that set. Home already reads audit lines the same way (`billing-emails.ts`).
* **R2-m2** `web/src/modules/platform/home/firm-ready.tsx`: the Try again flag was cleared only on success, so after a failed retry any later success (a window-focus reload) focused the heading. Now the flag ends when that reload ends, success or failure; focus moves only on a successful Try again.

## Plan
1. Add the API case and the browser focus case to `tests/check_ir4_firm_ready_browser.ts`; run on main: both fail (done). 2. Fix both lines (done). 3. Whole IR-4 check on a fresh isolated copy; mutation (done). 4. Reviewer on the exact head; label.

## Done when (stop after 3 tries, then "Question for the tech lead")
The row's Done when, word for word: an API case: the Case Officer opens Availability (first read makes the version-1 set) and adds an empty second set → the hours step stays not done; after a window is added to the second set → done; a browser case: Try again fails twice, then a background reload succeeds → focus stays in the search box; both fail on today's main and pass after, the whole IR-4 check green on a fresh isolated copy; mutation: restore `sets.length > 1` → the API case fails.
* API cases: `IR-4 R2-m1 hours: …` and `IR-4 F-1 hours: …` (Make default on the empty set; an empty set added as the default) in `tests/check_ir4_firm_ready_browser.ts` (FR5 block, second new firm, a new Case Officer; GET then POST `/api/front-office/me/availability-sets`, then PATCH a window). FR5's existing hours case now saves through the routes (first read, PATCH an empty week, PATCH one window) instead of writing rows straight into the database.
* Browser case: `IR-4 R2-m2 focus: …` (FR4 block; Try again pressed twice while the read answers 500, each press waited until its read and its one retry are refused; the person types "Sam" in the find box; the read recovers and a visibilitychange reload runs).

Mutation: firm-ready.ts hours read restored to main's `(x.version > 1 || sets.length > 1)` -> "IR-4 R2-m1 hours" (`emptySecond: true`) and "IR-4 F-1 hours" fail, 23/25, exit 2
Mutation: firm-ready.ts hours read set to round 1's `(x.version > 1 || !x.isDefault)` -> "IR-4 F-1 hours" fails (`emptyDefault: true, createdDefault: true`), 24/25, exit 1
(Each on a fresh isolated copy screens_ir4m :4763, then reverted.)

## Checks
* On main's code (145bf8b43a, test only added), isolated copy screens_ir4 :4761: `tsx tests/check_ir4_firm_ready_browser.ts 4761 xr_studio_screens_ir4` → 22/24, exit 2; FAIL R2-m1 (`emptySecond: true`), FAIL R2-m2 (focus on `H2#firm-ready-h`).
* Round 1 head (c0efe49567), fresh isolated copy screens_ir4b :4762: 24/24, exit 0.
* After review F-1 (audit-line rule), fresh isolated copy screens_ir4c :4764, started and stopped in the same command: 25/25, exit 0 (the whole IR-4 check: FR1-FR5, R2-m1, F-1, R2-m2, axe at 1440 and 375, no sideways scroll, no page error).
* Mutation above: exit 1.
* `run-suites.sh --changed origin/main..HEAD` selects every suite (no suite maps to `/api/platform/me/firm-ready`); per `/next` §4 only the touched files' suite (the IR-4 check above) was run here; the PR's own check runs the rest.
* `node product/tools/graph.mjs --check` exit 0; `count-any.mjs --against origin/main` exit 0 (413, unchanged).

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs, `git log origin/main -- …/firm-ready.*` since #5618, qa/BUGS.md; none (the row's own).
Docs read: none (no new library API)
Card unchanged: no entry point, table, invariant or test file added (the existing IR-4 check gained two cases).

On the demo: http://localhost:4400/home as a new firm's Case Officer: open My account › Availability once, add a set "Spare" with no hours, back on Home "Set your hours" is still open; add a window to Spare and it ticks.
Cost: US$0, live AI off, no model call. Context share: about 25%.

## Reviews
* Round 1 at 143e5ccc27: Changes, 1 Important. F-1 (Make default on an empty set ticked the step) is fixed in this push, with a failing test (it fails on round 1's rule, see Mutation). The R2-m2 fix and the tests were held. Review: `product/screens/IR-4/review.md` › Follow-up round 1.

## Questions
None.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRjoGo477b9wT78A3W
