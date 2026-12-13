Title: screens: MINOR-BATCH-S3 — QA-347, QA-354, QA-356, QA-370, QA-372, QA-410 fixed, QA-371 in part; QA-346, QA-358, QA-409, QA-413 left open with reasons

No migration, no schema, no money or permission change, no shared contract file changed. `GET /runtime/cases/:id/stages/next` gains an optional query `?valid_until=` (checked by a local zod schema, once) and three optional fields (`may_apply`, `deadline_from`, `deadline_typed`), typed beside the contract in `api/src/case-stages.ts` (`StartNextMore`). Screens minor batch, asked by the tech lead as MINOR-BATCH-S3.

## Explainer
What changed, in plain words:
1. Review a filing, the representative's checklist (C8.3, QA-347). A ticked item whose own live state says otherwise now says so under the tick: "Ticked, but 0 of 3 required documents were verified when the filing was sent." or "Ticked, but 6 critical warnings are open now." The tick is still the representative's word, and Ready to file still guards the filing. The round history reads "Rounds of this filing: Round 1, approved · Round 2, sent back" instead of "1 approved · 2 approved".
2. Add a form (C7.8, QA-354). The panel's "N of M form fields fill" is now the number a copy of that form writes. It is worked out by the copy's own value step. IMM 0008 on a Visitor visa case now reads "22 of 249" (it said 46), and its copy writes 22.
3. How each form is filed (C11.6, QA-356). A form the case officer added reads "Added by the case officer on 13 Dec 2026, as PDF upload (chosen when it was added). Not part of the combination." instead of "The combination's default."
4. Start next stage (C6.17, QA-370). A "Study permit valid until" date typed in the dialog sets its Deadline line, as the case will show it: "Apply for the work permit by Mon 31 May 2027", with "(weekend)" and "Missed" where they apply. A date the start would refuse says why ("Can't set from the date typed below: … between 1950 and 2100"). The server works the date out (the preview reads `?valid_until=`), never the browser. Before, the line said the date was missing.
5. The current stage's panel (C6.17, QA-371). A key detail that the route marks the same at every stage (the UCI) shows the client's answer now: "12345678 · the client's answer now". Before, it said "Not recorded". The Start next stage dialog is still pre-filled only from the ending stage's own record, never from that answer.
6. Start next stage's forms (C6.17, QA-372). The dialog and the toast count the forms the new stage lists, and name the others apart: "2 forms: IMM 5476, IMM 5710; 3 more if the answers call for them: IMM 5409, IMM 5475, IMM 5707". Before, it said "5 forms" while the new stage listed 2. The preview now carries the firm record's answers for the application ("Uses a representative") to the next application, as the start does.
7. Review and release's change list (C5.1, QA-410). A question placement change is named by its question, or else by its field's meaning ("The other purpose of the visit"). This applies in the list and in its tick's label ("Select …"). It is never named by its key, `case.visit_purpose_other`.

Why: eleven Minor rows in `qa/BUGS.md` assigned to screens (QA-373 is closed by the close-by-evidence sweep A lane's #6898, so it was skipped).

What could break: (a) the C6.17 pack's preview line wants `counts.forms > 0`; it now counts only forms that apply now (the pack passes, see Checks). (b) The add-a-form panel's "fills" number drops for forms with by-hand boxes; C7.8's pack needs only `> 0`. (c) `form-additions.ts` now imports `inventoryOf` from `fill-case.ts`, which already imports `personName` from it: a function-only import cycle, used at call time only.

## What and why
Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md for the eleven IDs and their words ("combination's default", "may apply", "Can't set", "Not recorded", "Rounds of this filing", "visit_purpose_other"); open PRs (#6898 closes QA-373 only and names QA-354, QA-358, QA-370 to QA-372 as still failing; no other open PR names these IDs); main's code at 9675287ce; qa/BUGS.md. None.

Re-check on main 9675287ce first (isolated copy, configured checkpoint):
* QA-354, QA-358, QA-370, QA-371, QA-372 still happen (qa's own checks fail: 0/1, 0/3, 1/2, crash, 1/2).
* QA-413: the page **no longer scrolls sideways** at 400 px (qa's `check_qa412_cofiled_sponsor_name.cjs` line QA-413 passes). The 14 Nov part (People and filings breaks names mid-word, Status cut) lives in `filing-changes.tsx`, which #6833 changes, so the row stays open, in part.
* QA-346, QA-347, QA-356, QA-409, QA-410 have no qa check; read in the code on main: each still happens.

Left open, with the reason in the row:
* QA-346: needs a product reading (Question below), and `readiness.tsx` lines 174–185 are in #6883's hunks.
* QA-358: every file it needs is in an open PR: `engine/runtime/case.ts` (#6805, #6758), `contracts/runtime.ts` and `api/src/runtime.ts` (#6885), `api/src/person-link.ts` (#6891), `web/src/runtime/questionnaire.tsx` (#6885, #6883, #6805, #6758).
* QA-409: `web/src/runtime/questionnaire.tsx` (same PRs).
* QA-413: the rest of the row is in `filing-changes.tsx` (#6833).

Files kept clear of, and why: the ones above. Font sizes are untouched (#6883). Two files this PR edits are also in open PRs, on far-apart lines, so they merge without a conflict:
* `web/src/runtime/item-channels.tsx`: my lines 22–25 and 84–88; #6883 changes 57–58, 72 and 149, font classes only.
* `engine/validate.ts`: my lines 336–367; #6665 changes 18 and 476.
`qa/BUGS.md` is edited by #6898 too. It deletes QA-373's row, next to QA-372's, so whichever merges second may need main merged in.

Plan, as built:
* `engine/validate.ts`: `placed()` names a placement change.
* `api/src/form-additions.ts`: the coverage runs `markNothingRecorded` and `formValues` on the edition in use; each box takes the copy's own result (new state `by_hand`).
* `web/src/runtime/item-channels.tsx`: the added form's words.
* `api/src/case-stages.ts`: the current stage's same-every-stage details read the principal's answer now (the dialog's pre-fill takes only stored values); the preview carries the firm record's application answers, has `forms` (applies now), `may_apply`, `deadline_from`, `deadline_typed` (`?valid_until=`, `checkKeyDetails`, `deadlineOf`, `showDeadline`) and the toast words.
* `web/src/runtime/stages.tsx`: the dialog's forms line and the typed deadline (asks the server).
* `web/src/runtime/review-check-words.ts` (new, pure) and `representative-review.tsx`.

Card rows: `web/src/runtime/MODULE.rows/MINOR-BATCH-S3.md`, `api/src/MODULE.cases.rows/MINOR-BATCH-S3.md` (the new check).

Docs read: none (no new library API).

## Done when
`studio/tests/check_minor_batch_s3.ts` exits 0 on an isolated copy: 21 lines. Thirteen are finding lines: QA-347 ×4 (words and the representative's page), QA-410, QA-354, QA-356 ×2, QA-370 ×2, QA-371 ×3 (with review I-2) and QA-372. Every finding line fails on main's code (below), except the two pure QA-347 word lines, which import the new file; QA-347's two page lines prove its change on main. US$0, live AI off. Stop after 3 tries on the same failing test, then "Question for the tech lead" here.

Mutation: the six code files were checked out from origin/main into the branch, and the copy was rebuilt on main's code. `check_minor_batch_s3.ts`: 10/21, exit 1. The fails, with main's words:
* QA-410 "case.visit_purpose_other"
* QA-354 "46 of 249" against 22 written
* QA-356 "The combination's default."
* QA-370 "Can't set: … missing", and no deadline for the typed dates
* QA-371 I-2 (panel null)
* QA-372: 5 forms said, 2 listed
* QA-371 ×2: UCI "Not recorded"
* QA-347 page: no "Ticked, but"; the history reads "1 sent back · 2 under review"

The 10 passes are the 8 setup lines and the 2 word lines.

## Checks and results
* `tests/check_minor_batch_s3.ts` on head 109414e04 (copy rebuilt): 21/21, exit 0. Round 1's head 5c04b3e0c: 14/14 (reviewer 15/15, breaker 15/15).
* qa's own checks on round 1's head: `check_qa354_coverage_words.ts` 1/1, `check_qa370_start_dialog_deadline.ts` 2/2, `check_qa372_start_forms_count.ts` 2/2. `check_qa371_current_stage_uci_words.ts` crashes on its own locator (`getByRole("dialog")` times out); the product is right, as `check_minor_batch_s3.ts`'s QA-371 lines show, and qa may want to fix its check.
* Acceptance packs on round 1's head: C6.17 47/47, C7.8 20/20.
* `npm run typecheck`: PASS, no new type errors (15 known). `graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413 = base.
* `run-suites.sh --changed origin/main..HEAD` chose 921 suites (every browser suite, through `case-stages.ts`), so the touched screens' suites ran by `--only`. On round 1's head, 8 of 8 passed:
  * check_c617_stages 32/32
  * check_c617_stages_browser 42/42
  * check_c116_channels_browser 55/55
  * check_c116_item_channel_forms 16/16
  * check_c83_review_browser 25/25
  * check_review_item_words 7/7
  * check_ir14_coverage_browser 55/55
  * check_engine 44/44

  The same set plus `check_minor_batch_s3` on 91586e8ca (code as 077946cfc): 9 of 9 PASS, exit 0 (c617_stages 32/32, c617_stages_browser 42/42, c116_channels_browser 55/55, c116_item_channel_forms 16/16, c83_review_browser 25/25, review_item_words 7/7, ir14_coverage_browser 55/55, engine 44/44, minor_batch_s3 22/22). The PR's own check runs the rest.
* Review round 1 (5c04b3e0c): reviewer Changes, breaker Changes. Records: `product/screens/MINOR-BATCH-S3/`.
  * Fixed in 323b60bfc and 109414e04:
    * I-1/F1: QA-372's count, at its root (the firm record's application answers).
    * I-2/F2: the pre-fill takes stored values only.
    * I-3/F3/F4: the typed deadline is the server's `showDeadline(deadlineOf(…))` after `checkKeyDetails`.
    * I-4: QA-347 proved on the page.
    * F5: `by_hand` is the copy's own result: IMM 0008 22 = 22.
    * F6: the added day is read in UTC, as `dayWords` writes it.
    * Nit 2: the weekday is now checked.
  * Not changed:
    * Nit 1 and F5's screen part: the add-a-form panel names no by-hand boxes. `add-form.tsx:135` is next to #6883's hunk at 134, so this waits for #6883. The number is right now.
    * The three Pre-existing items (case page CLS at 400 px, Escape focus in Start next stage, two 403 console lines) are not caused by this diff and are left for their own rows.
* CI on 0c1821c99: `parts (7)` failed on `tests/check_demo_script.ts` (twice): `FAIL  DEMO-SCRIPT mutation: a Partial capability (R1.5) on scene 6 fails the check — it passed`. Same on main 420fc25f3 with none of this branch (main's 140e6f2b4 marked R1.5 Works). Not this PR's: main's fix is #6918, in the merge queue (tech lead's answer on this PR). A test fix pushed here in abd308d5b was reverted at the tech lead's word, so this PR leaves that file as main has it; the red part is re-run once #6918 merges.
* Review round 2 (077946cfc, the diff since 5c04b3e0c): reviewer Approve (journey 9.5/10, the check 22/22 on its copy), breaker Approve (the check 22/22 on its copy). Commits after 077946cfc change only review records and this body.
  * Not changed, two Minor (API only; the dialog never sends such a request):
    * R2-1: `GET …/stages/next?foo=1`, or a `valid_until` longer than 40 characters, gets 400 from any caller before the reach check. With no query, the same caller gets 403 or 404. An unknown case id gets the same 400, so whether a case exists is not revealed.
    * R2-2: an unknown query key is reported as `field: "body"`.
    * Either fix would need a third review round. Proposed as a follow-up row: parse the query after `reach` and name the field `query`.

On the demo: after merge, at :4400, open a study permit case on the route, press "Start next stage", type a "valid until" date: the Deadline follows it, with its weekday. On a Visitor visa case, Prepare application › Add a form › IMM 0008 reads "22 of 249". Cost: US$0, live AI off. Context share: about 70%.

## Questions
Answered by the tech lead (QA-346): yes, as recommended, in the next screens batch after #6883; QA-346 stays open. Question was: BR-5 says "the officer sees the reasons on the filing". Today, Ready to file's filing line says "Sent back · Open the review", and the reasons are one click away. My recommendation: show the first reason on the filing line, with "and N more" and the link. This is a reading of BR-5, so the founder's yes is needed first. The line is also in #6883's hunks of `readiness.tsx`, so it should wait for #6883 to merge.

Question for the tech lead (QA-371, the reader's second point): the last stage's own key details (the work stage's "Work permit valid until") can never be recorded. Key details are refused on a CURRENT stage ("recorded when the next stage starts"), and the last stage has no next stage. My recommendation: let the CURRENT last stage record its own key details through the panel's Edit. This is a rule change to C6.17 BR-6, so it needs a founder decision. QA-371 stays open for that part only.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKov3Z5bHuxjGD1jEjea
