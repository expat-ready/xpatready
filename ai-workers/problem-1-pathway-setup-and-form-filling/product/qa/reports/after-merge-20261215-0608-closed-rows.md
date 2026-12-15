# qa findings closed on 15 Dec 2026 by qa after-merge 20261215-0608 (moved word for word from `qa/BUGS.md`, AGENTS.md rule 8; kept under qa/reports so the qa PR opener can open the records PR: the tech lead may move it to history/)

Fixed by #6885 (screens MINOR-BATCH-S1, merge 528b6008e). Retested on main e295204b5, each on a fresh isolated copy (AI_LIVE off, US$0), twice: `tsx studio/tests/check_minor_batch_s1.ts` 19/19 ×2 (every line below names its row), plus qa's own `tests/qa/check_qa_am_1215_enter_edges.ts` 16/16 ×2 for QA-118's edges (out-of-range and non-digit Copies + Enter keep the drawer and show the error on Copies, nothing saved; three Enters at once save one version; Enter in a select saves nothing; 1440 and 400 px). Report: `qa/reports/after-merge-20261215-0608.md`. QA-142 was closed by #6885 itself (BUGS-CLOSED.md).

## QA-118 — closed 15 Dec 2026, after-merge 20261215-0608

| QA-118 | UX · Minor | C1.8 and every drawer · STANDARDS (keyboard) | 52768cd2 (after-merge) | Line drawer › Copies: typing 3 and pressing Enter does nothing; a keyboard person must Tab to Save to draft. No drawer or dialog in the app is a `<form>`, so Enter never saves anywhere. | screens | Fixed (MINOR-BATCH-S1, branch claude/screens-minor-batch-s1: Enter in a one-line field of the line drawer saves to the draft (Panel onEnter); other drawers opt in later; check `tests/check_minor_batch_s1.ts` 19/19, fails on main e57e8e959); qa retest |

## QA-123 — closed 15 Dec 2026, after-merge 20261215-0608

| QA-123 | UX · Minor | C4.2, C4.10 · WCAG 2.4.3 | 751cbc42 (after-merge) | Closing a Questionnaires details drawer (Save, Escape, Cancel) drops focus to the page body … | screens | Fixed (MINOR-BATCH-S1, branch claude/screens-minor-batch-s1: the shared Panel and Dialog return focus to the element that opened them when focus was lost on close; the Questionnaires drawer finds its row's Details button; check `tests/check_minor_batch_s1.ts` 19/19, fails on main e57e8e959); qa retest |

## QA-136 — closed 15 Dec 2026, after-merge 20261215-0608

| QA-136 | UX · Minor | C3.2 · PRODUCT §4 | 25cefb67 (re-score) | After Reject on To review › Proposals the notice says "Decided 1 proposal · New library items wait for a second person on To review." — words for an accept, not a rejection. … | screens | Fixed (MINOR-BATCH-S1, branch claude/screens-minor-batch-s1: Reject says "Rejected 1 proposal · Nothing was added to the library"; check `tests/check_minor_batch_s1.ts` 19/19, fails on main e57e8e959); qa retest |

## QA-140 — closed 15 Dec 2026, after-merge 20261215-0608

| QA-140 | Conflict · Minor | C5.1, C6.1 · P-decisions on release numbers | 25cefb67 (vv baseline) | The studio says "Released as Release 2" / "In Release 2" (the workspace pack number). Open a case and the case say "release 1" (`config_release.version` = 1). One release, two numbers. … | screens | Fixed (MINOR-BATCH-S1, branch claude/screens-minor-batch-s1: Open a case says "Release N" (releaseLabel, the studio's and the case page's words); check `tests/check_minor_batch_s1.ts` 19/19, fails on main e57e8e959); qa retest |

## QA-141 — closed 15 Dec 2026, after-merge 20261215-0608

| QA-141 | UX · Minor | C5.1, C5.3 · PRODUCT §4 | 25cefb67 (vv baseline) | Review and release says "0 errors", then Approve is refused because a new document type is still waiting on To review. The approver learns this only from the refusal. … | screens | Fixed (MINOR-BATCH-S1, branch claude/screens-minor-batch-s1: Review and release says the release waits for a second person on To review and Approve is off; check `tests/check_minor_batch_s1.ts` 19/19, fails on main e57e8e959); qa retest |

## QA-147 — closed 15 Dec 2026, after-merge 20261215-0608

| QA-147 | UX · Minor | C1.5 · PRODUCT §4 | 4ffb5e80 · a41b7118 (after-merge 11) | The Copy/Remove dialog reads a line's condition as "only if if using an authorized representative…": `api/src/lines-bulk.ts:107` puts "only if" before a condition that already starts with "if" (IRCC's words). … | screens | Fixed (MINOR-BATCH-S1, branch claude/screens-minor-batch-s1: onlyIfWords drops a leading "if", "only if" or "when"; check `tests/check_minor_batch_s1.ts` 19/19, fails on main e57e8e959); qa retest |

## QA-158 — closed 15 Dec 2026, after-merge 20261215-0608

| QA-158 | UX · Minor | C5.6 · P-240 (G3 review m2) | 12647032 | A case pinned to a Demo release shows its release ("With an LMIA · release 2" on New case and the case page) with no "Demo release" mark; the mark is on Releases, the release page and the combination header only. Expected: the mark wherever a release is shown. (No check yet: the case pages' release label has no data attribute; follow-up to G3's browser check) | screens | Fixed (MINOR-BATCH-S1, branch claude/screens-minor-batch-s1: "Demo release" mark in Open a case (list and dialog) and beside the case page's release; check `tests/check_minor_batch_s1.ts` 19/19, fails on main e57e8e959); qa retest |
