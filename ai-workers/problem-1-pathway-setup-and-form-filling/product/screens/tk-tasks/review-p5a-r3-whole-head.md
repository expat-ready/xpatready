# Review: PF-29f (tasks screens) part p5a, the Tasks panel on records, Add a task, Edit… (fresh reviewer, whole head)

PR #4815 · head `f913eacecb9b21b447636325c34a8c10cb8c5b95` · p5a's own change `git diff 5f1bb05e0...f913eacec` (studio code only; records skipped, REVIEW.md §2) · concept `concept.md` r2.1 (BR-9 the Tasks panel on a record, BR-8 actions follow keys (Edit…), BR-3 Restricted parents stay nameless), `shape-r175.md` p5 · app: isolated copy on :4812 (`xr_studio_p5chk`). Fresh reviewer context (REVIEW.md §6); earlier review and break reports not read. **Risky** (REVIEW.md §5): a new permission-gated read route.

**0 Important, 2 Nit, 1 Pre-existing**

## Verdict: Ship (Approve)
No open Important. The route's gate is right and proved; every BR-9 element is present and behaves as written on the running copy.

## What I checked (code)
* `GET /api/platform/tasks/on` (`api/src/platform/tasks/routes.ts:24`, `queries.ts:174-208`): `agent/task:view.own` on the route; the record must come back from `hosts.see` for this reader, else `notInFirm` 404 (`queries.ts:182`), so a hidden or other-firm record is never confirmed; each row then passes `tasks.views` → `canRead` (assignee or maker always; others need the host seen and `view.all`), so a prospect listing every task on its person leaks no other record's task (a task on a lead I cannot see shows only as Restricted, and only to its assignee or maker, BR-3). `OnQuery` is strict (extra parameter 422), refuses `firm`, needs context type and id together. A lead reads only its own context; a person's lineage (`mergedLineage`) is firm-scoped. The scan is batched (201 rows, at most 2,010) with `more` said, never silent; queries are per batch, not per row.
* Front-office host (`front-office/tasks-host.ts:51-68`): a person with no context, a CASE context, or a lead of another person gives nothing → 404 (checked on :4812 below). Case hosts: `caseScope` + `agent/case:show`.
* `prospects.ts:235` `contactPersonId`: subject or primary contact; additive, the read was already gated.
* Web: `tasks-panel.tsx` (loading skeleton, 404 "You cannot see this record's tasks", error + Try again, empty, folded "Done and cancelled (n)", `more` line, zone named, focus after Done/Add/Edit); `add-task-dialog.tsx` (field errors with focus, server field errors mapped, idempotency key per dialog, `sending` ref against a second send, Edit sends only what changed with the version read, 409 → Reload reads the task again without re-sending); `task-panel.tsx:60` Edit… only for `:edit` on an open task that is not Restricted (`actionsFor().cancel`).
* Tests: `check_tk7_record_tasks_browser.ts` names a pass and a fail per Done-when line; the caller's mutation (visibility check removed → TK7-5 and TK7-1 fail, 8/10) shows the gate's test fails without the rule. `check_tk6` TK6-11's change (`On = Cases` counts only this check's firm task) keeps its fail case. Graph (P-86, the map of screens, routes and tests): `graph.mjs` exit 0; it lists `GET /platform/tasks/on` under G3 "no test reaches", a false negative (tk7 calls it through `api(…, "/platform/tasks/on?…")`, TK7-5), not a finding.

## Findings
1. **Nit** (concept state missing) `web/src/modules/platform/tasks/tasks-panel.tsx:83-84`: a person with no task actions (Read-only) sees the list with no Add and no Done but not the muted "You can view these tasks" that BR-8 and the concept's States list name. Fix: when `!mayAdd && openTasks.every((t) => actionsFor(keys, staffId, t).none)`, show the muted line under the heading, as `tasks-page.tsx` does.
2. **Nit** (ambiguous wording) `tasks-panel.tsx:82`: the success Notice is titled "Done" ("Done · Task added.") directly above rows whose action button is also "Done" (screenshot `j1-after-1440.png`). Fix: title "Saved" (or no title, the words alone).
3. **Pre-existing** (date shown without year) `web/src/modules/platform/tasks/contract.ts:78` (p4's `dueWords`): the row never shows the year. With p5a's typed dates (UXL-13, screen law: dates typed or picked), "22 Nov" typed on 3 Dec saves 22 Nov 2027 (the dialog reads back "Mon, 22 Nov 2027", correct) but the panel and My Tasks then show "22 Nov, 09:30", which reads as a date already past yet is not marked Overdue. p4's code, not caused by this diff; for a later row: add the year when it is not the current one.

## Journey score (journey-test, reviewer role): **9/10, pass** (no 0)
Report: `journey-test-reviewer-2026-12-03-p5a-r3.md`. Low: plain words ½ (finding 2), feedback ½ (finding 3).

## Quality dimensions D1-D20 (QUALITY.md)
D1 requirement fit 9: BR-9 all elements; deviations said in the PR (record zone = my office zone; Edit… does not reassign) · D2 data integrity 9: one row on a double click; DB exact (host, LEAD context, 09:30 America/Toronto, HIGH, Call); version kept · D3 reuse 9: p4's TaskPanel, OnCell, `actionsFor`, messages' lineage · D4 rule integrity 9: BR-3/BR-8 on server and screen · D5 stability 9: 409 → Reload keeps both changes · D6 governance N/A · D7 AI trust N/A (no model) · D8 orientation 9: panel heading with open count, "On <lead>" for another context · D9 flow 9: open first by due, folded closed · D10 language 8: finding 2 · D11 feedback 8: read-back of the day, zone named; finding 3 · D12 visual 9: team tokens, outline Add, one filled button in the dialog · D13 accessibility 9: axe 0 serious at 400, 1024, 1440 and 1024 at 200 % (512 css px, scale 2), no sideways scroll, keyboard Add with focus back on the new task · D14 team look 9 · D15 speed 9: panel 670 ms, save 275 ms · D16 testability 9: tk7 10/10, mutation proved · D17 simulated only · D18 provenance 9: each task names its record and zone · D19 closure 8: Deactivate hand-over (BR-13), j_75 left to p5b · D20 simulated only.

## Scorecard (EXPERIENCE §6, the BIC checks)
| Check | Result | Evidence |
|---|---|---|
| BIC-01-09, 12, 15-17 | N/A | no facts, AI values, applications, filing or review returns (concept §4c) |
| BIC-10 task list | Met | rows with due windows, Overdue in words and red |
| BIC-11 one primary | Met | panel: outline "Add a task"; dialog: one filled "Add task" (`j6-dialog-512x2.png`) |
| BIC-13 errors in place | Partly | on the field with focus ("A date such as 22 Nov or 2026-11-22", "Give the day this time is on"); no top summary, not asked for a 7-field dialog by concept §4c |
| BIC-14 help in place | Partly | Restricted tooltip (p4 OnCell); priority and status are words, no tooltip |
| BIC-18 states | Met | empty, skeleton, 404 notice, error + Try again, no-session inline sign-in |
| BIC-19 load | Met | one heading, one count line, folded closed list |
| BIC-20 accessible | Met | keyboard path, 1024 px, 200 %, axe 0 serious; screen reader not tried |

## Questions (left-out work, P-582)
1. p5b: the Deactivate dialog with the hand-over (BR-13), journey j_75, `Completes: R1.75`: not here, named in the PR; needs its row.
2. No task host gives an office zone (`zone: null`), so BR-9's "record's office zone" is my office zone: a register row for the host zone (PF-29b `registerHost`).
3. The PR's question 1 (BR-9 vs BR-3 for a prospect owner who cannot see the lead): the code follows BR-3; the tech lead decides.
4. Finding 3 as a follow-up row.

## Could not check
A real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); a visible (headed) browser: the cloud session is headless, so the walk was scripted Playwright with screenshots; LCP/CLS not measured. The working tree holds uncommitted p5b files (`deactivate-dialog.tsx`, `person-panel.tsx`, `contract.ts` additions): not reviewed, not part of this head.

Reviewer: Approve f913eacecb9b21b447636325c34a8c10cb8c5b95
