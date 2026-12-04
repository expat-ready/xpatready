# Review: R1.75 part p5b (PF-29f, the Deactivate dialog with the task hand-over, BR-13; J-75), round 1

Head `1c54fb53c2f42c0f9e0042a6ac90d080a0422c48` on `claude/bold-lovelace-cdm5l8`. Only p5b's own changes are read:
`git diff claude/elegant-ramanujan-6vxx42-p5...HEAD` (8 files: `tasks/contract.ts`, `tasks/deactivate-dialog.tsx` (new),
`staff/person-panel.tsx`, `check_tk8_deactivate_handover_browser.ts` (new), `journeys/j_75.ts` (new), the PF-21s allow-list
line, `MODULE.rows/PF-29f.md`, `qa/built/R1.75.md`). p4 (#4799) and p5a (#4815) are out of scope.
Not a risky PR (REVIEW.md §5): web only. It calls PF-29e's routes, which are already on `main` and gated by
`agent/staff:manage`, and it changes no keys, schema or CI.
Journey score (the reviewer's, the one score for this check): **9 / 10, pass**. Report: `journey-test-reviewer-2026-12-04-p5b.md`.

**2 Important, 2 Nit, 1 Pre-existing**

## What was run (copy :4820, database xr_studio_rev8, live AI off, PLATFORM_IDENTITY=local; never :4400)
* `check_tk8_deactivate_handover_browser.ts 4820 xr_studio_rev8`: **8/8 passed**.
* `JOURNEY_STRICT=1 j_75.ts rev8 4820`: **12/12 passed** (8.5 s).
* My own Playwright walks as the Owner (user-R):
  * the dialog at 1024 px, at 512 px with 2x scaling (200 % zoom) and at 375 px;
  * keyboard only, from Deactivate to Reassign;
  * 12 open tasks (the first 10, then "and 2 more");
  * a 13th task opened while the dialog was open;
  * the open-tasks read failing (500), then Try again;
  * Cancel and Escape;
  * the Case Manager (user-T) on the same person.
* Screenshots: `/tmp/claude-0/-home-user-xpatready/788de762-115f-5dd5-a0a2-6bc0c7e356b4/scratchpad/shots/` (dialog-1024.png, dialog-200pct.png, dialog-375.png, dialog-error-1440.png).

## What holds
* **Permissions.** The Case Manager does not see Deactivate, because the Team page is refused. GET open-tasks with the Case
  Manager's token answers 403. The server applies the receiver rules: active, this firm, holds `view.own`, never the leaver.
  The picker lists only the server's `receivers`, and TK8-1 shows that a suspended person is not offered.
* **Step-up.** The choice rides in the kept request. TK8-3 refuses the first send with STEP_UP_REQUIRED, then shows the
  3 tasks moved after the user signs in again, with the toast.
* **The refused receiver.** The receiver is said on the picker's field with the cursor there. The deactivation is rolled
  back (TK8-4).
* **The toast uses the server's number.** In my walk 12 tasks were shown, 1 was added meanwhile, and the toast said
  "13 open tasks moved to Second representative (Sample)". 13 moved in the database.
* **Copy.** The words match concept §4 word for word: "<name> has N open tasks.", "Give their open tasks to", "Done and
  cancelled tasks keep <name>'s name.", both buttons, and the toast.
* **No preview, no deactivation.** If the open-tasks read fails, Deactivate stays disabled and the notice reads "Nothing
  was changed". Try again recovers.
* **Mutation strength.** The claim was checked by reading the test, not by running a mutant. If the dialog sends only
  `{reason}`, TK8-1 fails (`after.open` is not the receiver's), TK8-2 fails (`unassigned` is not 2), TK8-4 fails (no field
  refusal, and the status turns DEACTIVATED), and TK8-3 fails too.
* **Accessibility.** Axe finds 0 issues of any impact at 1024 px. TK8-5 finds none serious at 375 and 1440 px.

## Findings
1. **Important: the dialog's buttons are cut off at 375 px and at 200 % zoom** (bug class: footer overflow, WCAG 1.4.10).
   * Where: `web/src/modules/platform/tasks/deactivate-dialog.tsx:60-65`. Three buttons, one of them 35 characters long, sit
     in the shared Dialog footer, which is `flex justify-end gap-2` with no wrap (`components/ui/controls.tsx:98`).
   * At 375 px, Cancel is outside the dialog and cannot be seen. "Deactivate and leave them unassigned" is cut to
     "…l leave them unassigned" (dialog-375.png).
   * At 512 px with 200 % zoom, and at 1024 px, Cancel sits partly outside the dialog's left edge (dialog-200pct.png,
     dialog-1024.png).
   * This breaks UXL-10 and UXL-11 (EXPERIENCE.md, 375 px: "each pane is reachable and readable") and the 200 % zoom bar.
   * TK8-5's "no sideways scroll" passes because the overflow is clipped inside the dialog, so that check proves nothing
     about the footer.
   * Fix: let this footer wrap or stack below `sm`, for example `flex-wrap`, or full-width buttons in a column at 375 px.
   * Test fix: add to TK8-5 at 375 px that each footer button's bounding box lies inside `[role=dialog]`.
2. **Important: no test proves that the toast's number comes from the server** (bug class: test proves nothing).
   * Where: BR-13 says "the toast states the number moved, from the server; tasks opened meanwhile included". The header
     of TK8-1 claims "toast with the server's number" (`tests/check_tk8_deactivate_handover_browser.ts:106`).
   * In TK8-1 and TK8-3 the preview count and the server's `tasksMoved` are always equal (5 and 3). TK8-P1 tests only the
     pure `fillMoved`.
   * A mutant that builds the toast from `d.count` instead (`person-panel.tsx:48`, `deactivate-dialog.tsx:45`) passes all
     8 checks.
   * The code is correct today: my walk got 13 against a preview of 12.
   * Fix: in TK8-1, after the dialog shows "has 5 open tasks", insert a 6th open task for L1. Then expect "6 open tasks
     moved" and 6 tasks on B.
3. **Nit: a refused receiver stays chosen** (bug class: stale controlled value).
   * Where: `deactivate-dialog.tsx:48`. After a `tasks` refusal the list is read again without that person, but `to` still
     holds their id.
   * The picker shows "Choose a colleague…", yet a second Reassign sends the refused id again and gets the same refusal.
   * Fix: `setTo("")` next to `setErr({ to: … })`.
4. **Nit: the toast sends the user to a place without saying how to get there** (bug class: wording).
   * Where: `contract.ts:145`. The "leave them unassigned" toast says "moved to Unassigned tasks".
   * That is the tab's name, which is good, but it could read "…are now in Unassigned tasks." The concept gives no words
     for this case, so the current wording is acceptable.
5. **Pre-existing: focus goes to `<body>` when the dialog closes** (bug class: focus not returned, WCAG 2.4.3).
   * Cancel or Escape on the Deactivate dialog leaves the focus on `<body>`. PF-6's ActDialog (Sign out everywhere) does
     the same, measured in the same walk.
   * Shared `Dialog` already takes `returnFocus` (`controls.tsx:80`), and p5a's AddTaskDialog uses it. Fix, in a later row
     or alongside finding 1: pass `returnFocus={() => document.querySelector("[data-deactivate]")}` in
     `person-panel.tsx:105`, and do the same for ActDialog.

## D1-D20 (one line each)
D1 Requirement fit 4/5, BR-13 met in behaviour (the server's number, step-up, refusal). D2 Data integrity 5, moves happen in the deactivation transaction and a refusal moves none (TK8-4). D3 Reuse 5, PF-6's dialog words and `send` are reused. D4 Rule integrity N/A. D5 Stability and recovery 5, the failed read can be retried and nothing is sent without the preview. D6 Freshness N/A. D7 AI trust N/A. D8 Orientation 4, the title names the person. D9 Flow 5, two clear ways on. D10 Language 5, concept §4 words. D11 Feedback and state 5, loading, error, busy and the toast. D12 Visual quality 3, the clipped footer (1). D13 Accessibility and responsive 3, the clipped footer at 375 px and 200 % zoom (1) and focus returned to body (5). D14 Looks like the team 4. D15 Speed 5, J-75 runs in 8.5 s under the strict run. D16 Testability 3, finding 2 and the TK8-5 clip gap. D17 and D20 simulated only. D18 Provenance 5, the count comes from the server. D19 Closure 5, J-75 ends on R1.76's lead page.

## BIC-01 to BIC-20 (EXPERIENCE.md §6)
N/A: this is a firm-staff administration dialog, not a case-side screen (outside §6's scope). UXL-10 and UXL-11 are
covered under finding 1.

## Graph (P-86)
`graph.mjs`: G1 0, G2 0, G3 331, G4 0, G5 0, G6 27. The graph lists GET `/platform/staff/:id/open-tasks` as
`testedBy: []`, but `check_tk5_task_handover.ts` and TK8 both call it. Its matcher misses the template path. This is a
tool gap and is not counted against this PR.

## What I could not check
* A real screen reader.
* An intended user's own unaided walk (D17 and D20 stay with the founder).
* Mutants were reasoned from the test code, not run: I edit nothing outside the review files.
* An Owner leaver's real step-up. TK8-3 fakes the 401 and then signs in again for real.

## Questions (left-out work, P-582: left-out work is named)
None. BR-13 is fully in p5b, and the concept's "Not built" line (case hand-over, leaver reports) is respected.

Reviewer: Changes 1c54fb53c2f42c0f9e0042a6ac90d080a0422c48

## Round 2 (diff only: `git diff 1c54fb53c 05456fa82`, head `05456fa82c5d81eac3e0e81a13f1d1cf5d84a413`)
**0 Important, 0 Nit, 0 Pre-existing (new).**

The copy at :4820 was restarted on the new head. `check_tk8` passed **9/9**. My own walk shows the toast "13 open tasks
moved" against a preview of 12, axe finds nothing at 1024 px, and there is no sideways scroll at 1024 px or at 200 % zoom.

**Round 1 findings:**
* **I1, fixed (root cause).** The footer now wraps: `controls.tsx:98` adds `flex-wrap`.
  * At 375 px, Cancel and both buttons are whole and readable (`scratchpad/shots2/dialog-375.png`). At 200 % zoom,
    Reassign moves to its own row (`shots2/dialog-200pct.png`).
  * TK8-5 now checks, at 1440, 1024 and 375 px, that each button lies inside the dialog and is not clipped.
* **I2, fixed.** TK8-1 adds a 6th task after the dialog read 5, then expects "6 open tasks moved" and 6 tasks on the
  receiver. A toast built from the preview count would now fail.
* **Nit 3, fixed.** `deactivate-dialog.tsx:51` calls `setTo("")` on a `tasks` refusal. TK8-6 checks `chosen === ""`.

**The breaker's fixes, also in the diff:**
* **M2.** When the re-sent request is refused, the dialog opens again with the reason kept, the refusal on the picker and
  the cursor there (`person-panel.tsx:52-56`, TK8-6). Any other refusal of the re-send shows its words in the notice, and
  the Roles editor's error is not used.
* **M3.** With no open tasks at open, the request still sends `tasks: "unassign"` (`deactivate-dialog.tsx:47`), so a task
  given to the person meanwhile is not left with an inactive owner.
  * The toast says so only when the number is above 0 (`contract.ts:150-154`).
  * TK8-2 checks that the late task has no owner, and the toast.
  * This keeps BR-13's "with none it is today's dialog" on screen and applies its "tasks opened meanwhile included".

**Does the shared footer wrap hurt other dialogs?** No harm found.
* `flex-wrap` only changes anything when the buttons no longer fit on one line. Until now that case clipped them.
* `case-decision.tsx:253` puts one `w-full justify-between` child in the footer, which is still a single item.
* `add-to-structure.tsx:235` already wraps itself.
* `add-lead-panel.tsx:119` has a button that shrinks and wraps its own text. On a narrow screen it now moves to its own
  row before it shrinks, still whole and right-aligned.
* None of the 89 `<Dialog>` uses depend on a single footer row.

Reviewer: Approve 05456fa82c5d81eac3e0e81a13f1d1cf5d84a413

## Round 3 (delta, head 7e2a87604c)
Head `7e2a87604ca7aafd52bfe8c1e5ebc722a2bd9e40`, against the round-2 Approve at `05456fa82`. Diff-only (P-277, P-293): only what changed since 05456fa82.
**0 Important, 0 Nit, 0 Pre-existing (new).**

**1. Merges since 05456fa82 are pure.** On the branch's own line (`git log --first-parent --merges 05456fa82..HEAD`), each merge's
tree equals `git merge-tree --write-tree P1 P2`:
* `988e47d96c` (origin/main), `644ec92179` (origin/main), `b7929b3947` (origin/main), `ceb9288485` (#4815's head
  969cb2833), `604437f4fb` (origin/main, which now holds #4815 merged at 16:14 UTC 4 Dec): **all pure**.
* The non-merge commits since 05456fa82 touch records only: `review-p5b-r1.md` (my round 2), `pr-body-p5b.md` (4 commits),
  and the reviewers' records `review-p4-r7-merge.md`, `review-p5a-r4-merge.md`, `review-p5a-r5-foldout.md`.

**2. p5b's diff against main holds only p5b's code.** `git diff origin/main...HEAD` (main `1f114b3e5`, an ancestor of
HEAD) lists 17 files: the 7 code/test files (`deactivate-dialog.tsx`, `tasks/contract.ts`, `staff/person-panel.tsx`,
`ui/controls.tsx` (1 line, the footer wrap), `check_tk8_deactivate_handover_browser.ts`, `journeys/j_75.ts`,
`MODULE.rows/PF-29f.md`), `qa/built/R1.75.md`, and `screens/tk-tasks/` records. No p5a or other code.
* The p5b patch on those 8 files is byte-identical to round 2's (`git diff <base> 05456fa82` vs
  `git diff origin/main...HEAD`), and `git diff 05456fa82 HEAD` on them is empty: the code is unchanged.
* The records include the p4 and p5a review records (`review-p4-r6-delta`, `-r7-merge`, `review-p5a-r3/-r4/-r5`).
  They are reviewer records for merged PRs, and they land on main with this PR. No finding, only a note.

**3. Checks.** The last merge `604437f4fb` against `ceb9288485` changes 39 files, all outside tasks, staff, controls,
j_75 and walk (files-scan, CDK deploy, their checks, and `pr-body-p5b.md`). The builder's ceb9288485 runs stand.
* My own isolated copy of this head (`isolated.sh rv8 4821`, AI_LIVE=off, PLATFORM_IDENTITY=local):
  `check_tk8_deactivate_handover_browser.ts 4821 xr_studio_rv8` **9/9 passed** (TK8-P1, 1 to 6, no page error). The copy
  was then stopped and removed.

**4. PR body.** `pr-body-p5b.md` is accurate:
* #4799 and #4815 are merged (GitHub: 07:17 and 16:14 UTC on 4 Dec).
* The hand-over line is dropped.
* The check runs (05456fa82 and ceb9288485), the review rounds and the left-out items match the records.
* The body on GitHub (PR #5008, draft, head 7e2a87604c) matches the file except for the closing attribution lines.
  That is not a review finding.

**Journey score:** unchanged at 9/10 (`journey-test-reviewer-2026-12-04-p5b.md`). The screen code has not changed since
it was scored.

Reviewer: Approve 7e2a87604ca7aafd52bfe8c1e5ebc722a2bd9e40
