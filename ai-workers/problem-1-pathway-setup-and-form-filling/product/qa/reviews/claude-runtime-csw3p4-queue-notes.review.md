# Review round 1: PR #5097 (claude/runtime-csw3p4-queue-notes) at 16b8aab0b3f275040848ee983c54afc57a3c58dc

2 Important, 2 Nit, 0 Pre-existing

Scope: Release 1 capability R1.3 (firm walls on the case side), CS-W3 part 4 (case-side firm scope proof, part 4), first
area, as the tech lead ruled on #5094 (Lead 26). The PR changes tests only: `tests/check_csw3_firm_scope.ts` (+72/-4) and a new
scratch-only fixture `tests/fixtures/csw3/csw3-part4-walls.sql` (+14). No app file changes. The caller asked for a code and
evidence review, so there is no screen walk and no journey score (no screen changes).
Risky under REVIEW.md §5? No: no schema or migration (the fixture runs only on an isolated copy), no CI or merge rule, no
money. It is a test of the permission walls, so the Important findings below are about whether the tests prove what they claim.

## What holds (checked)
* **No start-up, timer or queue entry.** In the four files I found no `onModuleInit`, `setInterval`, `setImmediate`,
  `nextTick`, emitter or job registration. Their callers are only request handlers: `features/case-notes.ts`,
  `features/case-client-timeline.ts`, `features/case-tasks.ts` (controllers and providers), `case-notes/routes.ts`, and
  `runtime.ts:441` (the client's case read calls `clientNotesOf`). The `.then`/`.catch` calls in `service.ts:138-139` and
  `person-timeline.ts:67,80` are awaited inside the request. The census's `NO_ENTRY` check still runs on PROVEN, so a future
  entry would fail.
* **The firm is set on every query, not only in transactions.** `platform/firm-scope.ts:53,591` sets `app.firm_id` on
  each pooled connection from the request's AsyncLocalStorage scope before every query. So `$queryRaw` outside
  `$transaction` (for example `case-queue.ts:33`) also runs with the firm. A file running with no firm would read nothing
  from `runtime_case`, which the spike already walls. The note add (201 under the WITH CHECK clause), the note in the case
  timeline and Take it creating one officer row would then all fail. Those pass probes do catch a file that runs unscoped.
* **The fixture's policy has the same shape as the spike's and PF-12's (platform firm walls).** It uses
  `firm_id = csw3_spike_firm()` in USING and WITH CHECK, with ENABLE and FORCE. The spike-only fallback (`csw3.firm`) is
  unset in this run: the setup probe shows `xr_app` reads 0 rows from all four tables with no firm set. `firm_id` is
  NOT NULL and tied to the case's firm on `case_team_member` (migration `20261202030000`: CHECK, composite key, fill trigger)
  and on `case_note`, so the walls cannot hide an officer row and make an assigned case look unassigned.
* **The census counts are right.** The new ALLOW list has 29 entries (counted from the template literal). Four were
  removed (case-queue, case-notes/service, timeline, person-timeline) and the same four added to PROVEN (33 to 37).
  29 + 37 + 3 = 69 matches the census total.
* **Robustness.** The idempotency key `csw3p4-<k1 id>` is new every run, because k1 is opened fresh per run. The owner's
  direct `delete from case_team_member` depends on `xr_studio` bypassing FORCE RLS. That holds: the setup probe's owner
  count is > 0, and if the delete removed nothing the queue pass would fail because `idsA.includes(qk.id)` would be false.
  The part 4 walls stay on for `background`, `journeyW1` and `reset`, so those later sections now run with the extra walls
  too, which makes the test stronger.
* **Evidence.** `csw3-1.log` and `csw3-2.log`: 83/83 PASS each, with part 4 on lines 63-70. The old suites stay green on a
  tests-only diff: notes 56/56, timeline 36/36, queue 17/17, person timeline 33/33 (`ptl-*.log`) twice each. The
  `check_csnt1t_person_timeline-*.log` runs crashed on a wrong database name ("xr_studio_csnt1t does not exist"). The
  `ptl-*.log` reruns replace them, so they count as no evidence, not as failures.

## Findings

1. **Important: test proves nothing (queue columns, and the `case_milestone` wall is never read).**
   `tests/check_csw3_firm_scope.ts:352-353` (the queue pass, "with its client and deadline columns") checks
   `typeof item.client === "string"`. But `case-queue.ts:42` maps `client: r.client ?? ""`, so the check passes even when
   the `case_client` join returns no row. The deadline is not checked at all. This PR walls `case_milestone` for this file,
   and no probe in the section reads a milestone (case-notes reads none), so the claim "PROVEN with the walls on" has no
   evidence for that table.
   Fix: for the queued case, assert `item.client` equals the display name read as owner (`select cl.display_name from
   case_client cl join runtime_case c on c.client_id = cl.id where c.id = '<qk>'`). Insert one open government
   `case_milestone` row for `qk` as owner (or use a case that has one) and assert `item.deadline` equals its `due_on`.
   Alternatively, drop "and deadline" from the claim and take `case_milestone` out of the fixture until an area reads it.

2. **Important: test proves nothing (the person timeline's case part).**
   `tests/check_csw3_firm_scope.ts:340-341` (timelines pass) accepts any non-empty `ptl.body.lines`. The client note added a
   few lines earlier (`cAdd`, on `cl1`) is enough to make it non-empty. `person-timeline.ts:67` turns each case's 404 from
   `CaseTimeline.pageAfter` into `page: null` and carries on. So if every case timeline read nothing under the walls, this
   probe would still pass. It does not prove the person-timeline path through the case timeline ran with the firm. The
   claim says "show the note just added" but only checks that for `tl`.
   Fix: assert that `ptl.body.lines` contains the case note `key` with `caseId === c.k1.id`, and also the client note's id
   (`cAdd.body.note.id`).

3. **Nit: claim not exercised (the client's notes read).** `case-notes/service.ts:92` `clientNotesOf`, called from
   `runtime.ts:441`, is the one other path into this file, and no probe reads it with `case_note` walled. It is safe by
   argument: the firm is set on each query, and DW3 shows the client's case read works under the `runtime_case` wall. One
   probe would make it proven: a CLIENT_VISIBLE note on k1, read by `user-P` via `GET /runtime/cases/<k1>` (`notes` holds it).

4. **Nit: wording.** `tests/check_csw3_firm_scope.ts:542`: the census label still says "(parts 2 and 3)" but now asserts
   part 4's numbers. Make it "(parts 2 to 4)".

## Questions (left-out work, P-582: name what the PR leaves out)
* The rest of ALLOW (29 files) moves area by area in later part 4 PRs, as ruled on #5094. Nothing more is needed from this PR.

Reviewer: Changes 16b8aab0b3f275040848ee983c54afc57a3c58dc

## Round 2 (last allowed, P-916): diff only, `git diff 16b8aab0b3..a70f804542`

**0 Important, 0 Nit, 0 Pre-existing.** Tests only, no screen walk (as asked). Head a70f80454209da9779193a561ffe864d63059038.

Scope read: `tests/check_csw3_firm_scope.ts` (+29/-6), the new `.pr-comments.md` (round 1 gate line) and this file. Nothing
outside that diff is raised.

Earlier findings:
1. **I1 (queue client and deadline): fixed, root cause.** `tests/check_csw3_firm_scope.ts:362-370` writes a `case_milestone`
   row (due `current_date + 30`) as the owner for `qk`, reads the expected client name and date as the owner, and the pass
   now needs `item.client === wantClient` (with `wantClient` non-empty, so the `?? ""` fallback in `case-queue.ts:43` can no
   longer pass it) and `item.deadline === wantDue`. `case-queue.ts:38` reads `min(due_on)` of the case's uncancelled
   milestones, so this row is what the queue reads: the walled `case_milestone` read is now proven.
2. **I2 (person timeline): fixed, root cause.** `:348-354` needs a line with `refId === key` and `caseId === c.k1.id` (it
   can only come through the case timeline part) and a line with `refId === cAdd's note id` and `caseId === null`. A non-empty
   list from the client note alone no longer passes.
3. **N1 (clientNotesOf): fixed.** `:338-343` adds a CLIENT_VISIBLE note and `user-P`'s `GET /runtime/cases/<k1>` must list
   it and must not list the internal note `key`. The negative is not vacuous: the positive match on the same `id` field
   shows the ids share one shape.
4. **N2 (census label): fixed.** `:559` now says "(parts 2 to 4)".

Evidence: the builder's two logs (`r2-csw3-1.log`, `r2-csw3-2.log`) each show 84/84 with the four lines above passing. I
ran it again myself on a fresh isolated copy (`isolated.sh rt_csw3r 4497`, never :4400), `tsx --tsconfig api/tsconfig.json
tests/check_csw3_firm_scope.ts 4497 xr_studio_rt_csw3r`: 84/84 passed, 0 FAIL. The copy was stopped and removed afterwards.

Reviewer: Approve a70f80454209da9779193a561ffe864d63059038
