# Review: R1.75 part p5a (PF-29f, the Tasks panel on records, Add a task, Edit…), round 1

Head `f7d3cbf3b` on `claude/elegant-ramanujan-6vxx42-p5`, stacked on p4 (PR #4799, head `94afa879a`). This review reads only
`git diff 94afa879a f7d3cbf3b` (17 files). It is a risky PR (REVIEW.md §5, LR-133 risky pull requests): it adds a new
permission-gated read, GET /api/platform/tasks/on, and the prospect answer gains a new field. Each Important finding must be
fixed, or resolved with a one-line reason, before Approve.
Scope: concept r2.1 BR-9 (the Tasks panel and Add a task), BR-8's Edit…, BR-3 on the panel, and UXL-13 (typed dates). Out of
scope: BR-13 (Deactivate), j_75 and `Completes: R1.75`.
Journey score (the reviewer's, the one score for this check): **8.5 / 10, pass**. Report: `journey-test-reviewer-2026-12-03-p5a.md`.

**2 Important, 3 Nit, 2 Pre-existing**

## What was run
* My own copy: `isolated.sh tk7r 4806 start --ttl 90 AI_LIVE=off PLATFORM_IDENTITY=local`, never :4400 or 4805. I stopped it after.
* `check_tk7_record_tasks_browser.ts 4806 xr_studio_tk7r`: **8/8 passed**. `check_tk6_tasks_browser.ts` on the same copy: **19/19 passed**.
* My own Playwright walks as user-O:
  * the lead page at 1024 px and at 512 px (200 % zoom);
  * keyboard only to Add a task;
  * messy dates typed into the date field;
  * axe tags A/AA (WCAG 2.2);
  * Edit… from /tasks.
* API checks: an Edit that changes nothing, and a person merge done the way the merge service does it (by SQL, on my copy only).

## Verdict: Ship after fixes
The route's gate is sound. The record must be visible to the reader through `hosts.see`, otherwise it answers 404 (TK7-5
checks this). Each row then passes `Tasks.views`/`canRead` against its own host and context. A lead-time task on the prospect
page shows as Restricted, or not at all, when the reader cannot see its lead. `firmScope` is on both reads. The route needs
`view.own`.
`contactPersonId` is safe: `primaryContactPersonId` is non-null in the schema (`front-office-sales.prisma:389`), so the web's
`z.string().optional()` never sees a null.

## Important
1. **A person merge empties the lead's and the prospect's Tasks panel.** File: `api/src/platform/tasks/queries.ts:181`
   (`base`: `hostId: q.id`). Bug class: "merged record lookup".
   * What happens: a duplicate merge (FO-9) moves `fo_lead.person_id` to the survivor (`merge/columns.ts:13`), but it does
     not move `plat_task.host_id`. The pages then ask for the survivor's id, and the exact-id filter drops every task made
     before the merge.
   * Proof on my copy: GET on for lead L-00002 returned 1 item before the merge and **0 items after**. Over the same time,
     GET /tasks/1262463a… still read the task, linked to that lead (`retired: true`).
   * The fo_person host already follows merge chains (`front-office/tasks-host.ts:41-50`). Messages solve the same problem
     with `mergedLineage` (`messages/staff-routes.ts:34`).
   * Fix: filter on `hostId in mergedLineage(survivor)`. For a lead, the context id alone is enough. Add a tk7 case that
     merges two people and still lists the task.
2. **The due date has no picker.** File: `web/src/modules/platform/tasks/add-task-dialog.tsx:181`, a text `Input` only.
   Bug class: "concept element missing".
   * Concept §4d UXL-13 (forms accept messy input) asks for typed "22 Nov", typed "2026-11-22" **and the picker**.
   * The p4 bulk "Due date…" on `/tasks` has the picker (`type="date"`, `tasks-page.tsx`).
   * Fix: keep the typed field and add a calendar button, or a native date input, that writes an ISO date into it.
   * If the tech lead deferred the picker, one line saying so resolves this.

## Nit
1. **An Edit that changes nothing still writes a change.** File: `add-task-dialog.tsx:160` sends every field. Bug class:
   "no-op write".
   * Proof: "Save changes" with nothing edited moved the version from 4 to 5. It writes a "Task changed" audit line and
     shows the toast "Task changed."
   * Fix: send only the fields that differ, and when none differ say COPY.nothingChanged without sending.
2. **Dates with dashes are refused.** File: `contract.ts` `parseDay`. Bug class: "input format gap".
   * "22/11/2030" and "22.11.2030" are accepted. "22-11-2030" and "2030/11/22" are refused, although UXL-13 names dashes.
   * Fix: accept `-` and `/` in both day-month-year and year-month-day order.
3. **`more` and the open count come before the reader's filter.** File: `queries.ts:184-187`. Bug class: "cap before filter".
   * The cap of 200 is applied to the raw rows, and `views()` drops unreadable rows afterwards.
   * So "Showing the first 200 tasks" can sit over fewer rows, and it can reveal that tasks the reader cannot see exist.
   * Fix: compute `more` and the count from the filtered list.

## Pre-existing (later rows; not for this PR)
1. **No task host gives an office zone.** `case-tasks-host.ts:70,91` and `front-office/tasks-host.ts:53,57` return
   `zone: null`. BR-9's "the record's office zone" therefore falls back to the reader's own zone. The zone is named, so
   nothing is hidden. Bug class: "missing source field".
2. **Due dates show no year.** p4's `dueWords` (`contract.ts:78`) prints no year. Typing "22 nov" on 3 Dec 2026 saves 22 Nov
   2027, and the panel shows "22 Nov, 23:59". Separately, the server's `edit` (`service.ts:289`) writes unchanged values,
   which is the root cause behind Nit 1. Bug class: "ambiguous date display".

## D1–D20 (this diff)
D1 Requirement fit 4: BR-9 panel on lead, prospect, client and case; Add a task; Edit… (I1 and I2 apart). · D2 Data integrity 3: I1. Add is idempotent (one key per open dialog).
D3 Reuse and normalisation 5: reuses TaskPanel, `views`/`canRead`, `staffApi`, `SignInCard`. · D4 Rule integrity 5: per-row read rule reused. · D5 Stability and recovery 4: retry on error; 409 reload from p4.
D6 Freshness and governance: N/A. · D7 AI trust: N/A. · D8 Orientation 5: lead-time rows say "On <lead>". · D9 Flow of information 5: Add a task pre-fills the record.
D10 Language and guidance 5: empty state teaches; hints "Such as 22 Nov". · D11 Feedback and state 4: Nit 1. · D12 Visual quality 5: screenshots at 1024 px and 200 %.
D13 Accessibility and responsive 5: axe 0 serious; keyboard path; no sideways scroll at 512 px. · D14 Looks like the team's product 5: controls kit. · D15 Speed 5: panel drawn in about 0.5 s.
D16 Testability 4: tk7 has a pass and a fail per rule, but nothing on merges, and no test of Edit… from /tasks (I walked it: version 3→4, focus back on the row).
D17 First-use intuitiveness and D20 User pain solved: simulated only. · D18 Information provenance 4: zone named (Pre-existing 1). · D19 End-to-end capability closure 4: closes with p5b (j_75).

## BIC scorecard (concept §4c; BIC-01-09, 12 and 15-17 are N/A there)
| Check | Score | Evidence |
|---|---|---|
| BIC-10 | Met | Open tasks in due order; overdue in words and red (`tasks-panel.tsx:30`) |
| BIC-11 | Met | "Add task" is the only filled button; rows are outline (dialog screenshot, 1024 px) |
| BIC-13 | Met | "A date such as 22 Nov or 2026-11-22" under the field, focus there (screenshot) |
| BIC-14 | Partly | A Restricted row on the panel drops its On cell; "Restricted" and its tooltip only appear in the side panel |
| BIC-18 | Met | Skeleton, empty, 404 words, load-failed with Try again, no-session sign-in |
| BIC-19 | Met | One "Tasks · 4 open" heading per panel |
| BIC-20 | Met | Keyboard to Add a task, focus on the title; 1024 px and 200 %; axe 0 |

## Graph (P-86 graph check)
`graph.mjs` lists GET /platform/tasks/on as "no test, no page". That is a false gap: tk7 TK7-5 calls it, and `tasks-panel.tsx:18`
builds the path with a template string, which the static matcher cannot follow. Every element serves BR-9 or BR-8. No
scaffolding is involved (P-33 capability or scaffolding).

## Questions (left-out work, P-582)
* The Deactivate hand-over (BR-13), j_75 and `Completes: R1.75` are p5b, as stated.
* The record's office zone needs a host field (Pre-existing 1); the Lead adds that row.

## Could not check
A real screen reader. An intended user's unaided walk (D17 and D20 stay with the founder). A real duplicate review merge
through the screen: I simulated it in SQL, with the same row moves the merge service makes.

Reviewer: Changes f7d3cbf3b
