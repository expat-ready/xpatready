Title: forms: MINOR-BATCH-C1 — bulk Minor lane C (forms and packs): 10 Minor rows of qa/BUGS.md fixed, each with its own check

Touches: prototype/studio/web/src/pages/job.tsx prototype/studio/web/src/pages/preview.tsx prototype/studio/web/src/runtime/checklist.tsx prototype/studio/engine/runtime/case.ts prototype/studio/engine/pqr-picks.ts prototype/studio/api/src/review-proposals.ts prototype/studio/web/src/pages/library-item-actions.tsx prototype/studio/api/src/library-items.ts prototype/studio/api/src/who-fills.ts prototype/studio/api/src/document-supplies.ts prototype/studio/contracts/lifecycle.ts, and new files: prototype/studio/engine/runtime/province-names.ts prototype/studio/web/src/pages/job-words.ts prototype/studio/web/src/lib/one-press.ts prototype/studio/web/src/lib/sentence.ts, checks under prototype/studio/tests/ (one existing: check_qa196_check_landers.ts gains one step)

Bulk Minor lane C (the founder's ask of 16 Dec: bulk PRs so the open-bug count moves; the Lead's brief, item none). No migration, no schema, no money or permission change. `contracts/lifecycle.ts` gains two exports (additive). Builders never edit `qa/BUGS.md` (P-314): qa closes the rows on its retest.

Branch note: this lane's first push (the PR body alone, on `claude/festive-tesla-ax2eko`) was opened and merged as a records-only PR, [#7416](https://github.com/expat-ready/xpatready/pull/7416), so the push guard (P-611) refuses that branch; the code moved to this new branch from main cd6477f66c, the same commits cherry-picked, nothing lost.

## Explainer
What changed: ten small things a person meets in the forms set-up and on the client's questionnaire now read or behave right:
1. Client questionnaire (C6.2): "Province or territory, if in Canada" offers Alberta … Yukon, not AB … YT. The stored answer keeps the form's own code (QA-1143).
2. Client questionnaire (C4.4): a period that ends before it starts (a residence status from 2015 to 2001) is flagged on its end date, in the question and the section's summary, as the visit's dates already were. The visit keeps its own check only, never two notes (QA-1142).
3. To review › Proposals (C4.7): a Prospect questionnaire pick that both AI readings make is no longer "Ready" when one reading lists the pick's own sentence as unresolved; it is "Check", with that reading's note (QA-238).
4. To review › Proposals (C3.4): a form check that reads form fields not mapped to shared fields yet is no longer "Ready to accept" (Accept was refused); it sits in Check with "Waits for the field map…" (QA-217).
5. Document supplies (C4.5): the refusal for a merged fact names the field it went into by its name, not its key (QA-259).
6. Release (C4.9): an approved "who fills" change on a new field that was withdrawn ends Withdrawn at the release, with a note, instead of Released with nothing released (QA-264).
7. Shared library › Fields (C11.9): once a new field is approved, its row says "New: approved, released with the next release" and offers no Withdraw (QA-220).
8. AI field-map page (C3.2): the recommendation button reads "Create "Country or territory the person applies from" as a new definition", not the key, and wraps at 400 px (QA-190).
9. Preview › filled PDF (C3): a double click on "Download the checked PDF" sends one request (QA-281).
10. Documents › History (C6.4): "Reason: …" ends with one full stop when the officer's reason already has one (QA-254).

Why: 228 Minor rows had no lane; these are the forms ones that still happen on main, fit one review, and no open PR's files touch.

What could break: (a) QA-1142 pairs date fields by the library's key names (`_from`/`_to`, `_from_date`/`_to_date`, `_start_date`/`_end_date`), both date-typed; a release with its own check on the end keeps only that check. A pair that is not really a period would now be flagged when its end is earlier; none found: the Visitor visa copy's library has 12 such pairs, each a real period (the stay, statuses, residences, education, employment, positions, service, memberships, travel). The answer is still saved: only words are added. (b) QA-217 moves such items from Ready to Check in the chosen group only; the other groups' counts in the group list are read without the field map, as before. (c) QA-220: an approved change no longer offers Withdraw; the API never accepted that withdrawal (library-changes.ts takes only waiting or returned ones). (d) QA-1143 renames a list only when every label is one of the 13 abbreviations and there are at least 10.

## What and why
Duplicate check: no open PR is a bulk Minor lane for this area (the Lead's brief, origin/main 4cb1d34531 read at 17:09 IST); open PRs' files read by REST (566 files of the open PRs), `touch-overlap.py` (with `TOUCH_PRS`, as GraphQL is refused here) on the Touches line: exit 0.

Step 1, the map (origin/main 4cb1d34531):
* Kept (still happens; each check's lines fail on main's code): QA-1143, QA-1142, QA-238, QA-217, QA-259, QA-264, QA-220, QA-190, QA-281, QA-254 (its History-dialog half; the line-reason half is already fixed on main by `inReason` in `engine/runtime/case-checklist.ts`).
* Skipped, for qa:
  * QA-224: no longer happens in the code: the channel save's `refresh` invalidates `["combination", id]`, which holds the Forms tab's workspace query (its Filing line), and `["combination-summary", id]` (its count). Not walked here: qa's retest closes or re-opens it.
  * QA-272: its `01..09` part is fixed on main (`engine/options.ts` QA-272 ranges); its other words were not mapped here.
  * QA-287: the wrong caption is IRCC's own form reading (the inventory's caption of TaiwanPIN and IsraelPassportIndicator); the right words need the form's printed page cited (P-170): not guessed.
  * QA-253, QA-82, QA-405, QA-425: content (question words, the near-twin document types), not code (P-225).
  * QA-130: the guided path's step has no address of the Draft dialog on the Forms tab; a design choice, not a Minor fix.
  * QA-516, QA-442, QA-404, QA-350, QA-348, QA-379, QA-267, QA-268, QA-269, QA-203, QA-202, QA-138, QA-335: their fixes (MINOR-BATCH-F2, F3) are on main; qa's retest closes them.
  * QA-258, QA-260: builder's reports from B83, not re-run by qa; not reproduced cheaply here.
  * QA-1313, QA-447, QA-432, QA-443, QA-444, QA-419, QA-406, QA-382, QA-266, QA-321, QA-187, QA-230, QA-175, QA-257: several screens or lanes each, or larger than a Minor batch item.
* Parts left open inside kept rows (qa decides the row): QA-1142's "not in the future for a start that has happened" (a planned start can be in the future; not decided here); QA-217's second point (a form field whose only printed caption is "*").

Plan, as built: one commit per row (see the commits), each with its check.

Docs read: none (no new library API).

## Done when
Each row's check exits 0 on the branch and fails on main's code:
* QA-1143, QA-1142, QA-238: `tests/check_minor_batch_c1.ts` (12 lines; `--only QA-<n>` runs one row), on an isolated copy with Visitor visa configured.
* QA-217: `tests/check_qa196_check_landers.ts`, its QA-217 step.
* QA-259: `tests/check_qa259_supplies_merged_words.ts`. QA-264: `tests/check_qa264_fills_field_gone.ts`. QA-220: `tests/check_qa220_approved_row.ts`. QA-190: `tests/check_qa190_job_words.ts`. QA-281: `tests/check_qa281_one_press.ts`. QA-254: `tests/check_qa254_one_stop.ts`.
`run-suites.sh --only` for the touched areas exits 0; the reviewer agent's round says Approve on the head. US$0, live AI off. Stop after 3 tries on any one bug, then drop it and say why here.

Mutation: each fix's own source file put back to main's (git stash of that file, the copy restarted) makes its check's lines fail: QA-1143 (labels AB, BC, MB …), QA-238 (confidence ready), QA-1142 (no note on the end), QA-217 (band ready; 24/25), QA-259 (words "(person.given_names)"), QA-264 (RELEASED in the pack), QA-220 (row action WITHDRAW); the three web rows' checks also fail on main's page files (QA-190 rec.text with the key and a no-wrap button; QA-281 a state guard; QA-254 a fixed closing stop).

## Checks and results
* Each row's check: PASS on the branch, FAIL on main's file (above).
* `npm run typecheck`: no new type error (web 0; api 16 known).
* `graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413 = base.
* `run-suites.sh --changed` selects ALL (engine and contract files), so the touched areas' suites ran by `--only`, all PASS: b83 183/183, c119 70/70, c65 45/45, c47 60/60, qa162 39/39, ir2a 40/40, minor_batch_s3 22/22, pl16 60/60, qa190, qa196 25/25, qa220, qa254, qa259, qa264, qa281, qa403 37/37, s6_p149 95, sh2 24/24, who_fills 28, c45 browser 29/29 (on d6531ae); check_minor_batch_c1.ts first failed there (exit 2: its usage line held several commands, so the runner gave it no copy), fixed in e8aca85 and e2a3007 (one runner-form usage line; the check sets up Visitor visa itself; setup_vv_m3.ts's by-design exit 1 does not gate it): `run-suites.sh --only check_minor_batch_c1.ts` exit 0, 12/12 on e2a300767b.
* Review round 1 (screen-reviewer, head 7f532b44006d64cfb0b2a1068239dced3a6cd3f7): **Approve**, 0 Important, journey 9/10 (questionnaire fixes walked at 400, 1024 and 1440 px on the isolated copy: province names, Yukon saved as the form's code; an education entry 2015-01 to 2010-06 flagged on its end row; no axe violation, no sideways scroll). Records: `product/screens/MINOR-BATCH-C1/review.md`, `journey-test-reviewer-2026-12-16.md`.
  * Nits, answered once, not pushed (a push reruns the round): N1 the period check stands aside when any release check names the end field, not only an end-after-start one (today only the visit has one); N2 the QA-217 step reads the counts without asserting them; N3 the greyed action's reason says "nothing to withdraw". Carried into the next forms batch.
  * Pre-existing: `GET /api/demo/status` answers 403 for the client on every questionnaire part (a console error); not this diff.
  * The reviewer's questions, for qa and the tech lead: QA-264's root half (end the change when its field is withdrawn, as `dropFactFromChanges` does for supplies; today it reads APPROVED until the release); QA-238 picks saved before this change keep their old Ready.
* Review round 2 (same reviewer, diff 7f532b4..5d03c0d): **Approve**, 0 Important, 1 Nit (silent catch on setup_vv_m3.ts), fixed in 39a4335 (it prints a NOTE line; `run-suites.sh --only check_minor_batch_c1.ts` exit 0, 12/12, NOTE in its log). The reviewer read the fix diff and found nothing more, but a round-3 verdict needs the Lead's line, so:
* Fresh reviewer (REVIEW.md §6, whole head `cd6477f66c..39a4335`, did not read the earlier report): **Approve 39a43357690b256fe62f698dfa1d55fad4ea854b**, 0 Important, 2 Nit, 1 Pre-existing. Nit 1, `periodStartOf` steps aside when any release check names the end field, not only an end-after-start one: kept, on purpose conservative (a configured check wins); all 12 library date pairs are real periods. Nit 2, QA-217's Ready→Check applies to the opened group only, so other groups' counts in the group list still count those items Ready until opened: left for qa's retest (a fix needs another round). Pre-existing: QA-264 ends the change at release, not at withdrawal (root half, already named above). Verdict lines staged in the pr-comments file (P-911 hook refused the lane posting them).
## Full CI on ce19d8a (after Ready): three parts red, two of them this PR's
* parts (20), `check_screen02_slice2_browser.cjs`: "1024 px: proposals-accept-needs-reason has no sideways scroll". QA-190's named recommendation is longer than the key, and the Accept button's `shrink-0` kept it on one line (up to 912 px wide). Fixed in 8ac62aab6f (`max-w-full shrink`, so it wraps); the suite fails before and passes after (local runs on ce19d8a and 8ac62aa).
* parts (16), `check_forms_c34_ai.ts`: its step expected **Ready** for an IMM 5257 form check on a fresh copy with no field map applied, which is the very state QA-217 corrects. The step now expects the Check band with "Waits for the field map" while a form field it reads is unmapped, and Ready otherwise (1e24568600; 87/87).
* parts (17), `check_c16_portal_browser.cjs`: `POST /api/demo/reset-to-six` exceeded the check's 30 s fetch limit. Not this PR's: on the same isolated copy, reset-to-six takes 25 to 33 s with this branch and 25.6 to 26.6 s with main's (cd6477f66c) api, engine, contracts and web files, so it sits at the limit either way.
