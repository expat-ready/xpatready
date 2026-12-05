# Review: R1.75 part p5a (PF-29f, the Tasks panel on records), round 2

Head `01c834035` on `claude/elegant-ramanujan-6vxx42-p5`. Round 2 reads only the diff since round 1 (REVIEW.md §6, P-277):
`git diff f7d3cbf3b 01c834035`.
* `5cac4324a` answers my round-1 findings.
* `4e191faba` is records only.
* `01c834035` answers the breaker's round 1 (`break-report-p5a-r1.md`).

The code changes are in `queries.ts`, `add-task-dialog.tsx`, `contract.ts`, `tasks-panel.tsx` and `check_tk7_record_tasks_browser.ts`.
This is a risky PR (LR-133 risky pull requests: a permission-gated read), so each round-1 Important must be fixed or resolved.

**0 Important, 1 Nit, 0 Pre-existing**

## What was run
* My own copy: `isolated.sh tk7r 4806 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local`, never :4400 or 4805. I stopped it after.
* `check_tk7_record_tasks_browser.ts 4806 xr_studio_tk7r`: **9/9 passed**, TK7-7 included.
* `check_tk6_tasks_browser.ts` on the same copy: **19/19 passed**.

## Round-1 findings, each checked
1. **I1, a person merge emptied the panel: fixed, at the root cause.**
   * `queries.ts:184` now reads a person's tasks on `hostId in mergedLineage(...)`. This is the same lineage the messages panel
     uses (QA-808).
   * A lead still filters on its own context.
   * Visibility is unchanged. The record gate still runs first. Every row still passes `views`/`canRead` on its own host,
     and that host follows the merge chain. `firmScope` is still on the read.
   * TK7-2 now merges a person the way the merge service does and checks that the lead still lists its task. That check
     would fail on the old `hostId: q.id` filter.
2. **I2, no date picker: fixed.**
   * `add-task-dialog.tsx:98-101` adds a native `type="date"` input with an accessible name ("Pick the due date from a
     calendar"). The input is limited to 2000-2100, and a pick fills the typed field and clears its error.
   * The typed field stays the place where the date is read.
   * TK7-4 picks 1 Dec 2030 and checks the typed value and the hint. TK7-6's accessibility scan of the dialog (axe, now
     with the picker) found 0 serious issues.
3. **Nit 1, an Edit that changed nothing still wrote a change: fixed.** Only the changed fields are sent. With nothing
   changed, no request goes out and the dialog closes. TK7-4 checks there were 0 PATCH requests and the version stayed at 2.
4. **Nit 2, dates with dashes were refused: fixed.** "22-11-2026" and "2026/11/22" are now read. "22 Mayonnaise" is
   refused (TK7-P1).
5. **Nit 3, the cap came before the reader's filter: fixed in part.**
   * `more` and the cap now count only readable rows, so the panel no longer hints at tasks the reader cannot see.
   * One edge is left; see the Nit below.

The breaker's items in this diff:
* M2: Reload after a 409, with the base version renewed.
* M3: focus goes to the heading when the task folds away (`checkVisibility`).
* m3: a Restricted row says "On Restricted", with p4's tooltip.
* m4: `parseTime` reads "9:30" and "0930", and month names must be real.
* m5: a `sending` ref stops a second Enter.

Each one reads correctly, and TK7-7 and TK7-P1 cover M2, M3 and m4. Nothing in them raises a new Important.

## Nit
1. **The raw read still stops at 201 open rows.** File: `queries.ts:190-192`. Bug class: "cap before filter". This is the
   rest of round-1 Nit 3.
   * The open read takes 201 raw rows, and `views()` then filters them.
   * Example: a record with 250 open tasks, of which the reader may read only 150 among the first 201. Readable rows 202-250
     are never fetched, and `more` is false, so nothing says the list is cut.
   * Today this needs more than 200 open tasks on one record.
   * Fix: read in batches until 201 readable rows are found or the rows run out, as `unassigned` does at `queries.ts:125`.

## Questions (left-out work, P-582)
* For the Lead: the breaker's m6 (BR-9's "every task on its person" against BR-3 on the prospect page), as noted.
* p5b still carries the Deactivate hand-over (BR-13), j_75 and `Completes: R1.75`.

## Could not check
* The calendar input in Safari and Firefox (I used only Chromium).
* A real screen reader.
* A merge through the duplicate review screen: TK7-2 sets the same rows by SQL.

Reviewer: Approve 01c834035
