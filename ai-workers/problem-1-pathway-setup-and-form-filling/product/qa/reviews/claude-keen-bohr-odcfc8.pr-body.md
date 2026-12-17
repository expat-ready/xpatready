Title: qa: capability MINOR-SWEEP-E1 — QA-76..QA-292: 9 Minor rows closed with proof (each check run twice); open rows noted in the report

Records and one check line only (no app code). Lane: qa, cloud copy, isolated copies only, AI_LIVE off, US$0. Asked by the tech lead through the Founder desk, 15 Dec; batch rule from Lead 3: a records PR as soon as rows are proven, tags on open rows are notes only.

**Merged with main 714c202ef before the PR:** the 17 studio files that changed (SA1B-VALIDITY) include none that a closed row's proof reads; `engine/snapshot.ts` and `engine/validate.ts` moved a few lines (QA-257 and QA-213 notes cite 72ddc35cc).

**Asked by:** the tech lead, through the Founder desk, 15 Dec. **Main:** 72ddc35cc (rows code-read on 07724500; `git diff --stat 07724500 72ddc35cc` over `prototype/studio` is empty). **Where:** cloud qa copy, isolated copies only (:4471-:4474, each started and stopped in the same command), AI_LIVE off, US$0. Never :4400.

## Verdict
Open Minor rows QA-76..QA-292 on main: 96. Skipped 28 that open PRs close (#6885, #6897, #6898, #6938: 76, 78, 80, 118, 123, 136, 138, 139, 140, 141, 142, 147, 150, 151, 158, 172, 173, 189, 190, 202, 203, 240, 249, 267, 268, 269, 289, 291). **68 checked: 15 closed with proof** (each row's own check or walk, run twice), **53 left open**, each with a one-line note in its row and a class tag below (tags are notes only; nothing moved on them: {'REAL': 32, 'COSMETIC-OFF-JOURNEY': 20, 'DUP': 1}). Fewer than 25 closed: this range holds no more rows that are fixed on main.

**Merged with main 15 Dec (the tech lead: keep main's rows, delete only the rows closed here; closed rows go in the lane's own file under qa/reports, not into `qa/BUGS-CLOSED.md`):** QA-274 had been closed on main first (qa after-merge 14 Dec, 47317b9936) and QA-177, QA-178, QA-179, QA-186, QA-204 by sweep B2 (9ad870b566), so this PR closes **9**: QA-104, 106, 109, 112, 114, 115, 116, 117, 124. The notes this sweep first wrote into open rows were dropped with main's copy of `qa/BUGS.md`; they stand, with their class tags, in this report and the PR body only.

## Closed here (9)
QA-104, QA-106, QA-109, QA-112, QA-114, QA-115, QA-116, QA-117, QA-124. Proved too, closed on main first: QA-177, QA-178, QA-179, QA-186, QA-204 (sweep B2), QA-274 (after-merge 14 Dec). Proof per row, rows moved word for word: `qa/reports/2026-12-15-capability-minor-sweep-e1-closed-rows.md`.

## Checks run (main 72ddc35cc, each twice)
| Check | Rows | Result |
|---|---|---|
| `tests/check_forms_minor_f1.ts` (pure) | QA-104, 106, 109 | 17/17, 17/17 |
| `tests/check_qa274_conditional_count.ts` (pure) | QA-274 | 4/4, 4/4 |
| `tests/check_minor_batch_s2.ts` (copy qa_e1) | QA-177, 178, 179, 186, 204 | 21/21, 21/21 (Reset to the six 19.3 s, 18.1 s) |
| `tests/check_qa117_person_sections.ts` (qa_e1) | QA-117 | 3/3, 3/3 |
| `tests/check_who_fills.ts` (fresh copy each) | QA-114 | 28/28, 28/28 |
| `tests/check_who_fills_browser.cjs` (fresh copy each) | QA-112, 114 | 27/27, 27/27 |
| `tests/check_s7_load.ts` (fresh copy each) | QA-115 | 23/23, 23/23 |
| `tests/check_w115_slice3_browser.cjs` (fresh copy each) | QA-116 | 35/35, 35/35 (the "Undo pass" line PASS both times) |
| `tests/qa/check_qa_am_1101b_walk.cjs` (two fresh copies each) | QA-124 | QA-124 step PASS twice (toast "Prospect questionnaire (PQR) on for 1 question"); 39/44: the 5 FAILs are QA-76 and QA-123, closed by #6898 and #6885 |
| `tests/qa/check_qa277_withdraw_reason_feed.ts` (fresh copy each) | QA-277 | 9/11, 9/11: still happens |
| `tests/check_minor_batch_r2_browser.ts` (qa_e1) | QA-171 | the 3 QA-171 lines PASS; the check stopped at the checkpoint menu (the copy already held data): the raw-key part is fixed, the count part waits on the tech lead |

Check changed: `tests/qa/check_qa_am_1101b_walk.cjs` step "QA-124" now accepts the control's current name ("Prospect questionnaire (PQR)") beside "Pre-qualification"; the no-doubled-word test is unchanged.

## Left open (53), with class tags
* QA-82 · **REAL** — not code: the author part is fixed (#469; `check_c41_questionnaire_roles.ts` QA-82 lines); the rest is content, questions to write (P-225).
* QA-91 · **REAL** — fix in code (`api/src/people-ai.ts:68`: Who can be › AI now is a background run with the run card, progress and Stop), not proved: both QA-91 checks need STUDIO_AI_LIVE=approved with the fake launcher, and this sweep ran AI_LIVE=off. Question for the tech lead: may qa run them with the fake launcher (US$0)?
* QA-108 · **COSMETIC-OFF-JOURNEY** — narrowed: Load sample no longer shows the counts (`web/src/App.tsx:357-366`); "form-native form field checks stay with the field map" is still written by `engine/import.ts:125` into the release-load audit line and loader log (`api/src/demo.ts:275`, `:308`).
* QA-130 · **REAL** — still failing: `engine/form-progress.ts:83` links "Draft with AI or add from the library" to the plain Forms tab; `pages/workspace/forms.tsx` never reads ?form=.
* QA-131 · **COSMETIC-OFF-JOURNEY** — narrowed: a body that is not valid JSON now reads "The request body is not valid JSON" (`api/src/main.ts:212`); a non-JSON content type still reaches `problemFromZod` (`api/src/lines-bulk.ts:75-76`) and reads "Invalid input: expected object, received undefined".
* QA-137 · **COSMETIC-OFF-JOURNEY** — no fix in code: the Name row in `web/src/pages/library.tsx:154` is still a flex row with no `min-w-0`; not re-walked at 390 px in this sweep.
* QA-155 · **COSMETIC-OFF-JOURNEY** — still happens: `api/src/case-checklist.ts:338-363` answers 404 "No such checklist line." (no stored row) or 409 "the answers no longer call for it" for a waiting line; neither names the answer to give first.
* QA-160 · **COSMETIC-OFF-JOURNEY** — still happens: `pages/workspace/questionnaires.tsx:466` prints "No question written yet (the field's name is shown)" on every unwritten row; no per-section line.
* QA-168 · **REAL** — not code: a question for the immigration expert (none booked, P-541); the line stays, labelled Sample.
* QA-169 · **COSMETIC-OFF-JOURNEY** — still happens: `engine/change-set.ts:257` writes `${it.key} is not in the shared library.` (the raw key).
* QA-171 · **REAL** — the raw-key part is fixed (`api/src/fill-case.ts:94` `plainWhy`; `check_minor_batch_r2_browser.ts` QA-171 lines, RESULT_171); the count part waits on the tech lead's answer (13 Dec question above).
* QA-175 · **REAL** — still happens by code: `api/src/ai.ts:394` plans a replay with `draftAgain: true`, which skips the waiting-for-review check (`ai.ts:145`); the only clean-up (`api/src/sources.ts:685`) removes that job's own proposals. Not walked in this sweep.
* QA-181 · **COSMETIC-OFF-JOURNEY** — seen again 15 Dec (this sweep, main 72ddc35cc): `lane.sh bind qa` checked out `claude/qa-golden-journeys-gj3-rewalk` (another qa session's live branch) and `lane.sh setup` built `web/dist` from it; `isolated.sh`'s web-fresh guard rebuilt the bundle ("web bundle does not match … rebuilding"), so copies were right. `product/tools/check-lane-bind.sh`, named by `tools/web-fresh.sh:11`, is still not in the tree.
* QA-185 · **REAL** — not code: which counts must be one number is a product choice (question above stands).
* QA-187 · **REAL** — unchanged: `contracts/programs.ts:100-102` `problemFromZod` names no field in `detail`; "does not hold the … duty" still in `api/src/core.ts:222` and four other files. Waits for its own API-WORDS row.
* QA-188 · **REAL** — still happens by code: `api/src/main.ts:100` `@CaseRead() @Get("releases")` has no duty check; `api/src/case-feed.ts:73` keeps configuration lines for case staff. P-304 not built.
* QA-205 · **COSMETIC-OFF-JOURNEY** — still happens: both labels for imm5475e.pdf are in samples ("IMM 5475 (12-2022)" `samples/section-names.json:111`, `application-kinds.json:22`; "(05-2021)" `samples/form-field-gates.json:91`, `checkpoint-stage-one.json:37`).
* QA-213 · **COSMETIC-OFF-JOURNEY** — still happens by code: `engine/validate.ts:504` `isDemoSnapshot` is true for any illustrative check whatever `source_basis` says; `api/src/studio.ts:1238` still labels it Source-backed.
* QA-216 · **REAL** — still happens by code: saved finder answers exist for Visitor visa only (`prototype/p2/runs`); `api/src/finder.ts:87` and `pages/workspace/finder.tsx:204` ("AI found ${attached} forms") unchanged.
* QA-217 · **REAL** — still happens by code: `api/src/proposals.ts:745-770` `bulkWhy` does not test unmapped form fields; the refusal comes only at Accept (`:534-535`).
* QA-220 · **REAL** — still happens by code: `api/src/library-items.ts:20` counts APPROVED as open (`row_action` WITHDRAW at `:248`); `pages/library-item-actions.tsx:116` says "waiting for a second person" for any ADD.
* QA-222 · **COSMETIC-OFF-JOURNEY** — still happens by code: `api/src/demo.ts:490` cuts each problem at 400 characters; `api/src/checkpoint-words.ts:51` joins them with no "and n more".
* QA-223 · **COSMETIC-OFF-JOURNEY** — still happens by code: the note is the batch message (`api/src/draft-qd.ts:357`), shown by the run card (`components/run-card.tsx:82`) and again by `components/qd-draft.tsx:90`.
* QA-224 · **REAL** — no code change since it was logged, and the code does not explain it (`components/channels.tsx:13` invalidates the workspace query); not re-walked in this sweep.
* QA-230 · **REAL** — still happens: the field-map page (`web/src/pages/job.tsx:166-200`) shows no checker round or agreement; the Low reason is only in a button title (`:117`).
* QA-232 · **REAL** — still happens: `api/src/document-supplies.ts:88` prefills "IMM 5484, page " with no edition or page.
* QA-236 · **REAL** — unchanged: no code joins `person.uci` and `person.uci_number`; the tech lead assigns.
* QA-238 · **REAL** — still happens: `engine/pqr-picks.ts:103` rates a pick from agreement only; `unresolved` (`:108`) never lowers it (B87 not built).
* QA-241 · **REAL** — not code: the founder's decision under P-296 (1).
* QA-243 · **COSMETIC-OFF-JOURNEY** — still happens: the Agent view joins `p.country` raw (`web/src/runtime/questionnaire.tsx:123`); the drawer capitalises it (`runtime/employer.tsx:30`).
* QA-248 · **REAL** — still happens: `web/src/runtime/cases.tsx:566-582` AddPersonDialog asks only a name.
* QA-253 · **REAL** — still happens: `api/src/features/placement/20-condition-facts.ts:18` places the 3 fields with no question text, so the field's meaning is asked.
* QA-254 · **COSMETIC-OFF-JOURNEY** — narrowed: the conditional line's reason is fixed (`engine/runtime/case-checklist.ts:335` strips the end stop); the History dialog still adds a full stop after a reason that ends in one (`web/src/runtime/checklist.tsx:356`).
* QA-257 · **REAL** — still happens by code: `engine/snapshot.ts:270-293` does not count a document type's supplied facts as used, so the field is not published.
* QA-258 · **COSMETIC-OFF-JOURNEY** — still happens: `api/src/forms.ts:442` and `:456` say "retired" for a withdrawn field.
* QA-259 · **COSMETIC-OFF-JOURNEY** — still happens: `api/src/document-supplies.ts:54` names the merged-into key.
* QA-260 · **COSMETIC-OFF-JOURNEY** — no fix found in code; not re-walked in this sweep.
* QA-261 · **DUP QA-216** — still happens: `pages/workspace/finder.tsx:204` reads "AI found ${attached} form…" for any run, a failed one included.
* QA-264 · **COSMETIC-OFF-JOURNEY** — still happens by code: the withdraw of a new field (`api/src/library-changes.ts:356-372`) leaves its who-fills change APPROVED and `api/src/who-fills.ts:114-116` marks it RELEASED.
* QA-265 · **REAL** — not code: for the immigration expert, through the tech lead; filing stays blocked meanwhile.
* QA-266 · **REAL** — still happens in part: "Ask it again" (`pages/review-items.tsx:166`) and "Holds a different condition" (`components/form-field-conditions.tsx:22`) unchanged; the other words not re-walked.
* QA-272 · **REAL** — narrowed: the `01..09` hint is fixed (`spellOutCodeRange`, `tests/runtime/check_case_engine.ts` QA-272 lines); row 10's hedged reason and the focus after naming a section on To review not re-walked.
* QA-273 · **REAL** — still happens by code: `api/src/screen02.ts:145` writes the return note into the audit line, and `api/src/case-feed.ts` `isConfigEntity` lets every firm read `library …` lines.
* QA-277 · **REAL** — still happens, proved twice on main 72ddc35cc (fresh isolated copies): `tests/qa/check_qa277_withdraw_reason_feed.ts` 9/11, exit 1, both times; FAIL "lifecycle.ts's typed withdrawal reason is absent from another firm's activity feed" and the document-supplies.ts line, `{status:200, exposed:true}` (`api/src/lifecycle.ts:563`, `api/src/document-supplies.ts:190`).
* QA-279 · **REAL** — still happens in part: "Sign {n}" (`pages/review.tsx:125`) beside the signed count (`:100`); the other three parts not re-walked.
* QA-280 · **COSMETIC-OFF-JOURNEY** — still happens by code: Close calls `onOpenChange(false)` directly (`web/src/App.tsx:384`), so the dialog's own `setResult(null)` (`:383`) never runs.
* QA-281 · **COSMETIC-OFF-JOURNEY** — still happens by code: the guard is React state (`pages/preview.tsx:153`), no ref.
* QA-282 · **REAL** — no fix found in code; not re-walked at 1024 px; the raw 401 JSON on a bare file address is the API's answer.
* QA-284 · **REAL** — still happens: `web/src/runtime/filing-changes.tsx:74` offers Add for every `can_add` role, ignoring `max` and `has`.
* QA-287 · **REAL** — narrowed: since QA-165 the two fields are mandatory only for a Taiwan or Israel passport (`samples/form-script-requirements.json:7-8`); there `engine/runtime/mandatory.ts:27` still falls back to the reading's wrong caption.
* QA-288 · **REAL** — still happens: `web/src/runtime/forms.tsx:294` aria-label "Download the copy of <time>", no form or person.
* QA-290 · **COSMETIC-OFF-JOURNEY** — narrowed: the e-mails are fixed (`samples/firms.json` `…@sample-firm.example.com`); `office.country` is still "canada" (`firms.json:9`, `:20`) and `engine/runtime/team.ts:150` passes it raw to `person.mailing_address_country`.
* QA-292 · **REAL** — still happens: the reason dialog's `save()` (`web/src/runtime/checklist.tsx:410-418`) sets the error but moves no focus.

## What I could not test
QA-91's two checks need STUDIO_AI_LIVE=approved with the fake launcher; this sweep ran AI_LIVE off. Rows marked "not re-walked" (QA-137, 224, 260, 266, 272, 279, 282) were judged by reading main's code, not walked.

## Questions for the tech lead
1. QA-91: the fix is in code; may qa run its two checks with STUDIO_AI_LIVE=approved and the fake launcher (US$0), or close it on a walk?
2. QA-181 seen again today: `lane.sh bind qa` in a fresh cloud copy checked out `claude/qa-golden-journeys-gj3-rewalk` (another qa session's live branch). Copies were right because of the web-fresh guard.

## Suggestions
* QA-261 and QA-216 share one cause (`pages/workspace/finder.tsx:204` reads "AI found N forms" for any run): one forms row fixes both. *Later*, *Capability*.

## Files
* `qa/BUGS.md`: the 9 rows closed here removed, nothing else (after the merge of main).
* `qa/reports/2026-12-15-capability-minor-sweep-e1-closed-rows.md`: the 9 rows word for word, with proof.
* `qa/reports/2026-12-15-capability-minor-sweep-e1.md`: the report.
* `prototype/studio/tests/qa/check_qa_am_1101b_walk.cjs`: the QA-124 step reads the control's current name.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKHpZ1r1TRERNr4adzk
