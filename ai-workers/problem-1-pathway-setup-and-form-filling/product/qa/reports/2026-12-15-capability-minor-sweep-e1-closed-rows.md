# qa findings closed on 15 Dec 2026 by MINOR-SWEEP-E1 (moved word for word from `qa/BUGS.md`, AGENTS.md rule 8; this file is the record of the rows closed here: the tech lead, 15 Dec, closed rows go in the lane's own file under qa/reports, not into BUGS-CLOSED.md)

Sweep E1 (records and checks only, from the tech lead): the open Minor rows QA-76..QA-292 that open PRs #6885, #6897, #6898 and #6938 do not close, re-checked on main 72ddc35cc by each row's own check or walk, run twice on isolated copies (AI_LIVE off, US$0). Report: `qa/reports/2026-12-15-capability-minor-sweep-e1.md`.

After the merge of main (15 Dec): QA-274 was closed on main first (qa after-merge 14 Dec, 47317b9936) and QA-177, QA-178, QA-179, QA-186, QA-204 by sweep B2 (9ad870b566); this sweep's proofs agree and are in `qa/reports/2026-12-15-capability-minor-sweep-e1.md`. Closed here: 9.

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
