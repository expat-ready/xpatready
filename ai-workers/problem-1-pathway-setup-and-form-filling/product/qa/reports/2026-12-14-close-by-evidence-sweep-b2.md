# qa explore — close-by-evidence sweep B2 (R1.80), 14 Dec 2026

**Run:** qa lane, cloud session, main **71280c0cf** (origin/main, unchanged through the run). Records only, no app code. Live AI off, US$0. Like sweep A (#6898, still open).
**Scope:** the open rows QA-100 to QA-499 in `qa/BUGS.md` (196) less every ID an open PR's title or body names (99 open PRs read with `gh api`, 14 Dec 09:37Z, re-read before the move: none of the scope newly named): **83 rows**.
**Verdict:** **13 closed with proof** (15 proven; QA-347 and QA-356 were closed on main meanwhile by sweep D), **2 narrowed** (a part proven fixed, the rest open), **20 still failing with today's repro**, **46 not re-walked** (no check of their own; a walk by screens is owed). No new finding.

**Records rule (tech lead, Lead 3, 15 Dec):** in `qa/BUGS.md` this PR only deletes the 13 rows it closes (moved word for word to `BUGS-CLOSED.md` and the history file); it edits no row that stays open. The still-open notes and class tags are below ("Rows left open"), not in the rows.

**Merge with main (15 Dec, at the tech lead's ask):** main had taken sweep D (main f383b08e10), which closed QA-347 and QA-356 and added its own lines to rows in this range. Main's rows and lines are kept; this PR adds only its own: 13 closes (QA-347 and QA-356 dropped here, already closed on main; S3's 22/22 run agrees) and its 14 Dec line on the other 68 rows, after sweep D's.

## Checks run (each on its own fresh isolated copy unless pure; `isolated.sh … start --ttl 60 AI_LIVE=off`, stopped in the same command)
| Check | Result | Rows |
|---|---|---|
| `tests/check_minor_batch_s2.ts` (copy b2s :4471) | 21/21, exit 0 | QA-177, QA-178, QA-179, QA-186, QA-204, QA-304 closed; QA-310 seen again ("In Release 8") |
| `tests/check_minor_batch_s3.ts` (copy b2s3 :4475; the first try on b2s exited 1 only because s2 had left the six loaded, configured load 409) | 22/22, exit 0 | QA-347, QA-356 proven (closed on main by sweep D meanwhile) |
| `tests/qa/check_qa376_withdrawn_tooltip_keyboard.cjs` (:4474) | 2/2, exit 0 (40 of 40 tries) | QA-376 closed |
| `tests/qa/check_qa447_self_review_record.cjs` (:4472) | all passed, exit 0 | QA-447 W5 (narrowed) |
| `tests/runtime/check_pl17_grouping.ts` (pure) | 32/32, exit 0 | QA-388 |
| `tests/check_pl17_grouping_browser.ts` (:4477, finished story) | 22/0, exit 0 | QA-388 closed |
| `tests/runtime/check_case_engine.ts` (pure) | 86/86, exit 0 | QA-272 (narrowed) |
| `tests/check_c101_row_ten.ts` (pure) | 6/0, exit 0 | context for QA-222 |
| **new** `tests/qa/check_sweep_b2_probes.ts` (runs :4473, :4476, :4478) | 4/8, 8/12, 10/14, each exit 1 on the still-failing rows' lines | closed QA-290, QA-222, QA-216, QA-205; still fail QA-155, QA-188 (a) and (b), QA-273 |

## Closed (13): QA-177, QA-178, QA-179, QA-186, QA-204, QA-205, QA-216, QA-222, QA-290, QA-304, QA-376, QA-388, QA-451
Each row's proof (sha, check, exit code) is in its `BUGS-CLOSED.md` line; the rows word for word in `history/qa-bugs-closed-2026-12-14-evidence-sweep-b2.md`. QA-451 is closed on records: PF-1 is done and its row left BACKLOG; its review records the tech lead's choice (load-time stop, red in CI).

## Narrowed (2): QA-272, QA-447
QA-447: W5 fixed (its check passes); W1-W4 not re-walked. QA-272: the client's `01..09` hint fixed (engine check); row 10's hedged reason still in `api/src/checkpoint-words.ts:47`; focus point not re-walked.

## Still failing, with today's repro (20): QA-155, QA-160, QA-188, QA-238, QA-258, QA-261, QA-273, QA-287, QA-288, QA-298, QA-310, QA-313, QA-320, QA-326, QA-386, QA-387, QA-411, QA-428, QA-475, QA-480
Probe repros: QA-155 (404 "No such checklist line." on a waiting line the officer sees), QA-188 (client 200 on /releases with 7 releases; 32 of 200 configuration lines in the officer's /activity), QA-273 (5 library lines reach the solo firm's representative). The others are code reads on 71280c0cf, file and line in each row. QA-326 was already re-dated today by QA-REREAD-LEFTOVERS (44/46, exit 1).

## Not re-walked (46): QA-130, QA-175, QA-185, QA-217, QA-220, QA-223, QA-224, QA-230, QA-232, QA-236, QA-243, QA-248, QA-253, QA-257, QA-259, QA-260, QA-264, QA-266, QA-279, QA-280, QA-281, QA-284, QA-292, QA-319, QA-331, QA-333, QA-334, QA-346, QA-351, QA-353, QA-360, QA-368, QA-369, QA-380, QA-381, QA-389, QA-407, QA-408, QA-409, QA-419, QA-429, QA-431, QA-432, QA-440, QA-443, QA-444
None has a check of its own, and no merged change names it (`git grep -w QA-n` over api, engine, web, contracts and tests: none, except QA-440, named only as allowed to stay in `check_qa439_question_order_api.ts`). Most are words or focus met on a walk by screens. Each is listed with its note in "Rows left open" below. This is **not** today's repro: the "Done when" asks for one, and these 46 rows do not have it (see Questions).

## What I could not test
Walks by screens of the 46 rows above (no time-boxed check exists for them; each needs its own walk). No headed walk was run (cloud, headless only).

## Questions for the Lead
1. The 46 not re-walked rows: recommendation: a sweep B3 that writes probes for the API-shaped ones (QA-175, QA-220, QA-236, QA-257, QA-258, QA-259, QA-264, QA-280, QA-281) and one browser walk per screen for the words rows, grouped by screen.
2. QA-480 stays an Ambiguity: the done PF-6b row still says no starter role holds a money key, while the seed gives drafts by `agent/invoice:create` (SA-06 v3.15 §10b). Recommendation: record that SA-06 applies (P-70) and close it.

## Suggestions
* *Later · Scaffolding:* fold `check_sweep_b2_probes.ts`'s still-failing lines into the owning lanes' rows when they fix QA-155, QA-188 and QA-273 (each line fails today and passes when fixed).

## Rows left open, with today's class and note (not written into `qa/BUGS.md`)

| # | Class | Note (main 71280c0cf, 14 Dec) |
|---|---|---|
| QA-130 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-130` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-155 | still fails (repro) | probe `tests/qa/check_sweep_b2_probes.ts` on an isolated copy (configured checkpoint), exit 1: on a new Visitor visa case the officer's waiting line "Adoption or guardianship papers" answers 404 "No such checklist line." to POST …/request |
| QA-160 | still fails (repro) | code read: `web/src/pages/workspace/questionnaires.tsx:466` still writes "No question written yet (the field's name is shown)" on every unwritten row; no per-section line |
| QA-175 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-175` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-185 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-185` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-188 | still fails (repro) | probe `check_sweep_b2_probes.ts`, exit 1: (a) Client A GET /releases answers 200 with 7 releases; (b) the case officer's GET /activity holds 32 of 200 configuration lines (configured checkpoint, configuration, form line, form, library section, proposals, masters draft, option map); `api/src/case-feed.ts:73` keeps configuration lines for firm staff |
| QA-217 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-217` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-220 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-220` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-223 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-223` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-224 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-224` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-230 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-230` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-232 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-232` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-236 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-236` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-238 | still fails (repro) | code read: `engine/pqr-picks.ts:99-101` sets a pick's confidence from the two rounds' agreement and wording only; `unresolved` is read only at :108 for the list, never against a pick's own quote |
| QA-243 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-243` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-248 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-248` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-253 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-253` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-257 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-257` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-258 | still fails (repro) | code read: `api/src/forms.ts:442,456` still says "was retired" for any field whose newest row is RETIRED or merged; whether a withdrawn field reaches it needs the builder's run |
| QA-259 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-259` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-260 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-260` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-261 | still fails (repro) | code read: `web/src/pages/workspace/finder.tsx:204` writes "AI found n forms for this combination" whenever a run exists, whatever its status |
| QA-264 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-264` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-266 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-266` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-272 | narrowed | narrowed: the client's `01..09` hint no longer happens: `npx tsx studio/tests/runtime/check_case_engine.ts` on main 71280c0cf: 86/86, exit 0 (its QA-272 lines: a bare range is never offered as a choice; the form's nine words are offered). Still fails: row 10's hedged reason, `api/src/checkpoint-words.ts:47` still says "the form finder has no saved answer for its canada.ca page, or none was confirmed" (code read). The focus point after naming a section not re-walked. |
| QA-273 | still fails (repro) | probe `check_sweep_b2_probes.ts`, exit 1: the solo firm's representative (user-S) reads 5 library lines of 200 in GET /activity (library section, library field, library placement_fills); `api/src/case-feed.ts:73` passes every configuration line to any firm's staff, so a returned change's note reaches them |
| QA-279 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-279` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-280 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-280` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-281 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-281` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-284 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-284` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-287 | still fails (repro) | code read: the reading's captions are unchanged (`p1/inventory/imm5257e.inventory.json`: TaiwanPIN and IsraelPassportIndicator both captioned "Question 1d. Have you taken a test form a designated testing agency…"); whether Prepare application still lists them (they are now asked only for the answer the form's script names, `api/src/own-question.ts:201`) needs a walk |
| QA-288 | still fails (repro) | code read: `web/src/runtime/forms.tsx:294` still names each Download button `Download the copy of <time>`, with no form or person |
| QA-292 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-292` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-298 | still fails (repro) | code read: `engine/runtime/case.ts:518` adds "No fixed list for this answer yet: check it before confirming the section." to every code, country or multi-choice question with no list, answerable or not |
| QA-310 | still fails (repro) | seen again in qa's own run of `tests/check_minor_batch_s2.ts` today (exit 0): Visitor visa's header reads "In Release 8" after its next release (the pack number); `web/src/pages/combination.tsx:95` and `api/src/studio.ts:1142` still print the pack number |
| QA-313 | still fails (repro) | code read: `web/src/runtime/filing-changes.tsx:95-96` shows "Own application" and a reason only for a removal; an add-back's reason is not on the row |
| QA-319 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-319` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-320 | still fails (repro) | code read: `web/src/runtime/forms.tsx:205` still offers "Generate a copy", then a separate Download (two presses, neither "Download PDF copy") |
| QA-326 | still fails (repro) | already re-dated today by qa capability QA-REREAD-LEFTOVERS (main b98370b0e: 44/46, exit 1, the note above); not re-run here |
| QA-331 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-331` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-333 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-333` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-334 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-334` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-346 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-346` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-351 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-351` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-353 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-353` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-360 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-360` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-368 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-368` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-369 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-369` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-380 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-380` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-381 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-381` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-386 | still fails (repro) | code read: `engine/runtime/prepare.ts:86` gives the "mail" step `done: null` always, and `web/src/runtime/sign-steps.tsx:332` adds "It is not recorded in the product yet.", recorded submission or not |
| QA-387 | still fails (repro) | code read: `web/src/runtime/questionnaire.tsx:607` still refuses an emptied answer ("An answer can be changed but not cleared here."); the stored wrong value part needs a walk |
| QA-389 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-389` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-407 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-407` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-408 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-408` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-409 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-409` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-411 | still fails (repro) | code read: `web/src/runtime/cases.tsx:592-594` shows every non-client (the Representative too) "As the case officer, review and change answers on the case page" |
| QA-419 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-419` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-428 | still fails (repro) | code read: `engine/runtime/case-checklist.ts:180` still writes "Age: answer <the date's question> first." when the date the age is counted on is not answered; whether the Visitor visa release places that question needs a walk |
| QA-429 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-429` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-431 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-431` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-432 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-432` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-440 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-440` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-443 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-443` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-444 | not re-walked | not re-walked today: no check of its own and no merged change names it (`git grep QA-444` in api, engine, web, contracts and tests: none); a walk by screens is owed |
| QA-447 | narrowed | W5 no longer happens: `node tests/qa/check_qa447_self_review_record.cjs 4472` (its own check) on a fresh isolated copy of main 71280c0cf: all passed, exit 0 (the record reads "Self-reviewed by <the Representative> (licence R000000), <time>" with a separate Case officer on the team, and in contrast B). W1 to W4 not re-walked today (no check of their own); the row stays open for them. |
| QA-475 | still fails (repro) | code read: `api/src/front-office/booking/service.ts:713` `safe()` still catches a failed `jobs.schedule`/`enqueue`/`cancel` after commit and only warns |
| QA-480 | still fails (repro) | records read: the done PF-6b row still says "No starter-role bundle hands out a money key" (`grep -c` on `history/BACKLOG-done-2026-11-28.md`: 1), while `api/src/client-money/invoices/routes.ts:3-4` gives drafts by `agent/invoice:create` (SA-06 v3.15 §10b); the question stays for the tech lead |
