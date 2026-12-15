# qa findings closed on 15 Dec 2026 by MINOR-SWEEP-E1 (moved word for word from `qa/BUGS.md`, AGENTS.md rule 8)

Sweep E1 (records and checks only, from the tech lead): the open Minor rows QA-76..QA-292 that open PRs #6885, #6897, #6898 and #6938 do not close, re-checked on main 72ddc35cc by each row's own check or walk, run twice on isolated copies (AI_LIVE off, US$0). Report: `qa/reports/2026-12-15-capability-minor-sweep-e1.md`.

## QA-104 — closed 15 Dec 2026, sweep E1

Proof: Fixed by MINOR-BATCH-F1 (on main): `api/src/form-lines.ts:13-24` `firstChannel()`: a new line's channel follows what the Form library records IRCC accepts. Run on main 72ddc35cc: `tests/check_forms_minor_f1.ts` (pure) 17/17 twice, exit 0; its five "C1.7 QA-104" lines PASS both times (Online-only record attaches Online; PDF stays when IRCC also accepts PDF; no record stays PDF; paper stays paper; another account's record never applies).

Row as it stood:

| QA-104 | Bug · Minor | C1.7 · P-61, P-62 §3 | a9fe60c0 (live find) | IMM 1294 attached by the finder defaults to "PDF upload" though the library records IRCC accepts it Online only → "Blocks release … Choose a way IRCC accepts"; the default should follow the library … | forms | Fix in review: MINOR-BATCH-F1, branch claude/laughing-hamilton-66cede (a new line's channel follows the library's record; check_forms_minor_f1.ts); qa retest after merge |

## QA-106 — closed 15 Dec 2026, sweep E1

Proof: Fixed by MINOR-BATCH-F1 (on main): `web/src/pages/ai.tsx:37` shows `batchCostWords(...)`, the run card's words. Run on main 72ddc35cc: `tests/check_forms_minor_f1.ts` 17/17 twice, exit 0; its seven "C11.8 QA-106" lines PASS both times ("at most US$5.58 · US$0.27 spent"; never the bare "US$0.27 / US$5.58"; the page source uses these words).

Row as it stood:

| QA-106 | UX · Minor | C11.8 · P-110, P-123 cost line | a9fe60c0 | AI work list shows a finder run's cost bare: "US$0.27 / US$5.58"; its run card and run page say "about US$0.31 · at most US$5.58 · US$0.27 spent" … | forms | Fix in review: MINOR-BATCH-F1, branch claude/laughing-hamilton-66cede (Cost column in the run card's words; check_forms_minor_f1.ts); qa retest after merge |

## QA-109 — closed 15 Dec 2026, sweep E1

Proof: Fixed by MINOR-BATCH-F1 (on main): `api/src/form-uses.ts:51-62` `formCan()`: Delete says "Remove it there first, then retire it", never "retire it instead" while Retire is refused. Run on main 72ddc35cc: `tests/check_forms_minor_f1.ts` 17/17 twice, exit 0; its five "C3.7 QA-109" lines PASS both times.

Row as it stood:

| QA-109 | UX · Minor | C3.7 · P-52 | a9fe60c0 | Shared library › Forms: IMM 1294 (used by Study permit's draft) offers Delete greyed with "retire it instead", but its row has no Retire: a dead end … | forms | Fix in review: MINOR-BATCH-F1, branch claude/laughing-hamilton-66cede (Delete says remove it there first, then retire it; check_forms_minor_f1.ts); qa retest after merge |

## QA-112 — closed 15 Dec 2026, sweep E1

Proof: Fixed on main: `web/src/pages/workspace/sources.tsx:212` "The case has no documents of its own: the client or the case officer answers it." (said once), and no fallback line when no document can supply it (`:227`). Run on main 72ddc35cc, each on a fresh isolated copy: `tests/check_who_fills_browser.cjs` 27/27 twice, exit 0, its "C4.10 QA-112" pass and fail lines PASS both times.

Row as it stood:

| QA-112 | UX · Minor | C4.10 · PRODUCT §4 | 5f6c8deb (after-merge) | Questionnaires drawer on a case fact the case officer enters (IRCC application file number): "No document on The case (asked once)'s checklist supplies it." then "No document supplies it." (said twice; the case has no checklist), and "✓ Fallback question reachable … the client is asked if the document is missing" though no document supplies it … | runtime | Open |

## QA-114 — closed 15 Dec 2026, sweep E1

Proof: Fixed on main: `api/src/fact-sources.ts:67` keeps the released value until the release; `web/src/pages/workspace/sources.tsx:103-104` marks the approved one "From the next release: filled by …". Run on main 72ddc35cc, each on a fresh isolated copy: `tests/check_who_fills.ts` 28/28 twice and `tests/check_who_fills_browser.cjs` 27/27 twice, exit 0, the "C4.9 QA-114" lines PASS every time.

Row as it stood:

| QA-114 | UX · Minor | C4.9 · P-97 | 5f6c8deb (after-merge) | After approval, before any release, the drawer says "In the shared library: filled by the client." next to "Approved: the client fills it … from the next release"; the row says "Client" with no draft mark. Expected: the released value until the release, the approved one marked as coming … | runtime | Open |

## QA-115 — closed 15 Dec 2026, sweep E1

Proof: Answered and fixed on main (the Lead, 30 Oct: the sample shows LMIA lines only): `api/src/demo.ts:300-308` drops document lines that cannot apply, the "not configured yet" words are gone, `samples/programs.json:214` says what the sample shows. Run on main 72ddc35cc, each on a fresh isolated copy: `tests/check_s7_load.ts` 23/23 twice, exit 0, its "C4.5 QA-115" lines PASS both times.

Row as it stood:

| QA-115 | Ambiguity · Minor | C4.5 · AGENTS rule 4 (Sample) | 5f6c8deb (after-merge) | With an LMIA (sample): the header says "Documents specific to an LMIA are not configured yet" while the Documents tab lists "Copy of LMIA …" and "Job offer letter (only when the job requires an LMIA)", plus LMIA-exempt lines ("Employment contract (LMIA-exempt job)", R204(c) nomination) and a New Delhi visa-office list. Which is the sample meant to show? … | runtime (sample loader, S7) | Open |

## QA-116 — closed 15 Dec 2026, sweep E1

Proof: Fixed on main: `tests/check_w115_slice3_browser.cjs:111-120` waits for the state each step reads ("QA-116: … never a fixed pause"). Run on main 72ddc35cc, each on a fresh isolated copy: `check_w115_slice3_browser.cjs` 35/35 twice, exit 0; the step the row names, "Undo pass: the line is back and nothing is listed as removed", PASS both times.

Row as it stood:

| QA-116 | Bug · Minor | C4.5 · P-85 | 5f6c8deb (full suites) | `check_w115_slice3_browser.cjs` failed once in the full run (34/35, "Undo pass: the line is back and nothing is listed as removed — 0 Removed in this draft"), then 35/35 three times alone: the Undo-bar timing seen in QA-96 … | runtime | Open |

## QA-117 — closed 15 Dec 2026, sweep E1

Proof: Fixed on main: `engine/runtime/questionnaires.ts:90` does not list a section that asks another person, so no "0 questions for Spouse or partner" section. Run on main 72ddc35cc: `tests/check_qa117_person_sections.ts` 3/3 twice, exit 0, its three "C4.10 QA-117" lines PASS both times.

Row as it stood:

| QA-117 | UX · Minor | C4.10 · P-174 | 52117004 (note), 5f6c8deb | Questionnaires › Spouse or partner lists "Application details · 0 questions for Spouse or partner" and "Representative and authorizations · 0 questions …": empty sections shown for a person at 1440 and 1024 … | runtime | Open |

## QA-124 — closed 15 Dec 2026, sweep E1

Proof: Fixed on main: the toast is built from `api/src/fact-sources.ts:201` "Prospect questionnaire (PQR) on|off" and `pages/workspace/questionnaires.tsx:495` "for N question(s)". Walked headless twice on main 72ddc35cc (two fresh isolated copies, Visitor visa set up by `tests/runtime/setup_visitor_visa.ts`): `tests/qa/check_qa_am_1101b_walk.cjs`, step "QA-124 C4.2 bulk" PASS both times; the toast reads "Prospect questionnaire (PQR) on for 1 question" (no doubled word; screenshot `qa/reports/2026-12-15-capability-minor-sweep-e1/qa124-bulk-toast-1440.png`, local only). The step's word was updated from "Pre-qualification" to the control's current name in this PR. The walk's 5 other FAILs are QA-76 and QA-123 (closed by open PRs #6898 and #6885), not this row.

Row as it stood:

| QA-124 | UX · Minor | C4.2 · PRODUCT §4 | 751cbc42 (after-merge) | Bulk toast: "Pre-qualification on on 1 question" … | runtime | Open |

## QA-177 — closed 15 Dec 2026, sweep E1

Proof: Fixed by MINOR-BATCH-S2 (on main): `web/src/components/source-quote.ts:6` `itemQuoteFor` prefills the item's quote only when `statesValue` says it states the number, else empty with the hint. Run on main 72ddc35cc: `tests/check_minor_batch_s2.ts` 21/21 twice on one isolated copy (the check resets it first), exit 0, its "QA-177" lines PASS.

Row as it stood:

| QA-177 | UX · Minor | C5.4 · P-240, P-279 | 8893b4a2 (after-merge) | The Source panel prefills the source words with the item's own quote, which for some numbers does not contain the number ("Passport issue date: before 2019-06-07"), so Save is refused with "These words do not state 2019-06-07" and the author must type the words. The hint says so. Expected: prefill only words that state the number, or leave the field empty with the hint | screens (G1 follow-ups) | Fixed (MINOR-BATCH-S2, branch claude/elegant-fermat-izzody: the Source panel fills in the item's own quote only when it states the number (engine `statesValue`, the server's own test); otherwise the words start empty with "Copy the words from the page that state 18."; check `tests/check_minor_batch_s2.ts` 21/21 on the branch; on main e57e8e959 every fix line fails); qa retest |

## QA-178 — closed 15 Dec 2026, sweep E1

Proof: Not reproduced, closed on its proof (no code): `tests/check_minor_batch_s2.ts` line "QA-178 (proof)": after Approve and release on Review and release the header reads the new release and "draft matches the release" without a reload. Run on main 72ddc35cc: 21/21 twice on one isolated copy (the check resets it first), exit 0, the QA-178 line PASS.

Row as it stood:

| QA-178 | Bug · Minor (timing, not reproduced) | C5.4, C11.10 · EXPERIENCE (one clear state) | 8893b4a2 (after-merge) | Right after Approve and release, the combination header still read "In Release 1 · 17 draft changes" and "Forms 2 to do"; after a reload it was right (Release 2, "draft matches the release"). Expected: the header updates when the release lands | screens | Not reproduced, provisional close, no code (MINOR-BATCH-S2, branch claude/elegant-fermat-izzody, 13 Dec): on main e57e8e959, Approve and release on the Visitor visa Review and release tab turns the header to "In Release 8 · draft matches the release" without a reload; proof line "QA-178 (proof)" in `tests/check_minor_batch_s2.ts`, PASS on main and the branch. qa confirms |

## QA-179 — closed 15 Dec 2026, sweep E1

Proof: Fixed by MINOR-BATCH-S2 (on main): `web/src/pages/programs.tsx:310` "Needs you 5 combinations", `web/src/pages/to-review.tsx:71` "Needs you · n items". Run on main 72ddc35cc: `tests/check_minor_batch_s2.ts` 21/21 twice on one isolated copy (the check resets it first), exit 0, its "QA-179" lines PASS.

Row as it stood:

| QA-179 | UX · Minor | C11.10 · P-273, P-287 (Needs you must match for every role) | dfa0daf4 (after-merge) | Programs' "Needs you" counts combinations (5), and To review's "Needs you" counts rows (16 for the author, 17 for the approver and expert): the same label carries two different numbers. The 2 held files (no combination) count on To review only. The combinations flagged now agree for every role. Expected: one number per label, or each label names its unit ("5 combinations need you" / "17 items need you"), with held files shown on both or named apart | screens (UX-A) | Fixed (MINOR-BATCH-S2, branch claude/elegant-fermat-izzody: each label names its unit: Programs "Needs you 5 combinations", To review "Needs you · 10 items" (every view's count says items); check `tests/check_minor_batch_s2.ts` 21/21 on the branch; on main e57e8e959 every fix line fails); qa retest |

## QA-186 — closed 15 Dec 2026, sweep E1

Proof: Fixed by MINOR-BATCH-S2 (on main): `web/src/pages/release.tsx:48-51` counts only the combinations' own draft changes. Run on main 72ddc35cc: `tests/check_minor_batch_s2.ts` 21/21 twice on one isolated copy (the check resets it first), exit 0, its "QA-186" lines PASS (including break N2, library changes only).

Row as it stood:

| QA-186 | Bug · Minor (seen by a qa helper, screenshot) | C5.x Review and release · EXPERIENCE | 762dbae6 (explore) | Review and release (/release) says "177 draft changes across 2 combinations and 86 library changes": 177 = 91 + 86, so the library changes are counted twice; the bar above says correctly "91 changes across 2 combinations · 86 in the shared library". Evidence `qa/reports/2026-11-03-explore/x-release-177-wording.png`. Expected: "91 … and 86 library changes" | screens | Fixed (MINOR-BATCH-S2, branch claude/elegant-fermat-izzody: Review and release counts the combinations' own draft changes, "3 draft changes across 1 combination and 73 library changes", not the server's total 76 that already adds the library's; check `tests/check_minor_batch_s2.ts` 21/21 on the branch; on main e57e8e959 every fix line fails); qa retest |

## QA-204 — closed 15 Dec 2026, sweep E1

Proof: No longer happens, closed on its proof (no code): Reset to the six now matches "about half a minute". Run on main 72ddc35cc: `tests/check_minor_batch_s2.ts` 21/21 twice on one isolated copy (the check resets it first), exit 0, the "QA-204 (proof)" line (under 45 s) PASS.

Row as it stood:

| QA-204 | UX · Minor | C11.7 · STANDARDS §9 (timings), EXPERIENCE (honest words) | main eaa7d6f4f (after-merge 4 Nov) | Demo › Reset to the six says "This takes about half a minute", but on a fresh isolated copy it took 177.1 s (the done dialog's own figure) with the dialog locked and only "Drafting field maps · step n of 16" in the header. Expected: the dialog states the real time (about 3 minutes) or shows the step count inside the dialog. Evidence `qa/reports/2026-11-04-after-merge/reset-six-done-1440.png` | screens | No longer happens, provisional close, no code (MINOR-BATCH-S2, branch claude/elegant-fermat-izzody, 13 Dec): Reset to the six took 17.0 s and 19.6 s on fresh isolated copies of main e57e8e959 and the branch (the dialog says about half a minute); proof line "QA-204 (proof)" (under 45 s) in `tests/check_minor_batch_s2.ts`. qa confirms |

## QA-274 — closed 15 Dec 2026, sweep E1

Proof: Decided (P-1025) and built: `engine/programs.ts:95-97` adds "· N more may be asked once an answer decides" to "No questions yet" when a role's questions all sit behind a condition. Run on main 72ddc35cc: `tests/check_qa274_conditional_count.ts` (pure) 4/4 twice, exit 0, every QA-274 line PASS.

Row as it stood:

| QA-274 | Ambiguity · Minor (B78's reviewer, m17; not run by qa) | C10.1, C11.12 · BR-8 | #1062's head 5fd461ac9 (builder) | A person whose only questions all sit behind a condition reads "No questions yet", though a case could ask them once a deciding answer is given. Should a conditional question count? Steps: on a draft where a role's forms read facts, set a SHOW condition on every one of those placements, release, read the row. No row on today's checkpoint shows it | forms | Open |
