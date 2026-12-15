# qa after-merge 15 Dec — #6885 MINOR-BATCH-S1 retest (QA-118, 123, 136, 140, 141, 147, 158)

Brief: the tech lead (Lead 3), 15 Dec: retest the seven rows #6885 fixed, in a fresh isolated copy, close each on evidence here. US$0, no paid calls, live AI off.
Tested commit: main **3896d0d92** (contains #6885's merge 528b6008e; `git diff 528b6008e..3896d0d92` touches no file under studio `api/`, `web/` or `engine/`). Cloud qa, headless only (no display, so no headed walk); :4400 is not running here, so no read-only demo walk.
Screenshots named below are in the qa copy only (the repository ignores `product/qa/**/*.png`); each is replayed by `tests/qa/qa_mb1_retest.ts`.
Copies: fresh isolated copies on :4471-:4474 (`tools/isolated.sh … start`, stopped in the same command), configured checkpoint loaded by the check's own `/demo/load`.

## Verdict
**PASS: all seven fixed on main. Closed: QA-118, QA-123, QA-136, QA-140, QA-141, QA-147, QA-158 (all Minor). New bugs: 0 Blocker · 0 Critical · 0 Major · 0 Minor.**

| Row | Verdict | Evidence |
|---|---|---|
| QA-118 C1.8 Enter in Copies | **Closed** | builder line 19/19; qa: "3x"+Enter keeps the drawer open, nothing stored, message on the field "Copies is a whole number from 1 to 9"; Enter twice saves 2 once (one new version, not two); the save is in `audit_event`; Enter in the Sources panel over the drawer saves nothing (builder I-1). `qa118-wrong-input@1024.png` |
| QA-123 C4.2 focus after close | **Closed** | Escape and Cancel (builder) and **Save** (qa, the third close path in the row) return focus to the row's "Details of: …" button; the line drawer's Enter-save returns it to "Change <code>". `qa123-after-save@1024.png` |
| QA-136 C3.2 Reject words | **Closed** | notice "Rejected 1 proposal · Nothing was added to the library. Undo …", never "second person"; qa: Undo puts the proposal back (11 → 11 listed) and `library_change` is unchanged. `qa136-reject@1024.png` |
| QA-140 C6.1 one release, one number | **Closed** | Open a case lists every release as "Release N" (Express Entry 4, Outside Canada 6, Spouse 5, Visitor visa 7, LMIA …) at 400/1024/1440; API label = studio pack number; the opened case reads the same "Release 7" as Open a case showed |
| QA-141 C5.1 Approve explained before refusal | **Closed** | Review and release shows "Release waits: it uses "Provincial nomination certificate", a new document type that is waiting for a second person on To review." and Approve is off, at 400/1024/1440; the API refusal keeps the same words; a returned item is named "returned to the author" (builder I-2); axe clean. `qa141-review@1024.png` |
| QA-147 C1.5 "only if if" | **Closed** | API: "if using …" and "When the client appoints …" read "only if using …" / "only if the client appoints …"; qa, in the browser: a capitalised "If using an authorized representative" in the Remove from other combinations dialog reads "only if using an authorized representative"; axe clean. `qa147-remove-dialog@1024.png` |
| QA-158 C5.6 Demo release mark | **Closed** | the mark shows in the Open a case dialog at 400/1024/1440 (`[data-open-case-demo]`, visible), in the API list and on the case page's Details beside the release; axe clean. `qa158-open-case@400.png`, `@1024` |

## Runs
* Builder's check `tests/check_minor_batch_s1.ts`: **19/19 in 11 of 12 runs**, each on a fresh copy; **1 run 18/19** (copy qa_mb1b, first start). The failing line was not captured (my command kept only the summary) and 11 later runs did not repeat it. Reported as a flake, not a bug (Question 1).
* qa's own check `tests/qa/qa_mb1_retest.ts` (new, committed here; runs after the builder's check on the same copy): **25/25 in 7 of 7 runs** of its final form (one copy ×1, three copies ×2). Two earlier versions failed on qa's own probe (no field found, then a tick already set by the previous run); fixed in the probe, not the app.
* GitHub, main's push runs: on 528b6008e (the #6885 merge) main-smoke run 49459621729 was red in 3 jobs outside this batch: parts (19) `check_d1_reset_to_six` (a `case_client` row left after the reset race; load 500 on "Work permits") and parts (7) `check_all_screens_sweep_browser` (no Sample row for `/front-office/bookings/:id`), and pr-suites. main-smoke run 49470041766 on **3896d0d92 is green**, so neither repeated on the commit tested. No row filed (Question 2).

## Records
* `qa/BUGS.md`: the seven rows deleted. Their full text, as closed, is below. `qa/BUGS-CLOSED.md` and `history/` are not touched in this PR (the brief: closed rows go in this file).
* `qa/CAPABILITIES.md`, `qa/clauses.tsv`: unchanged (Minor UX rows; no capability verdict moved).

## Not tested
* Headed walk (no display in the cloud copy) and the shared demo read-only walk (:4400 not running here).
* QA-158 "no false mark": every release on the configured checkpoint is a Demo release (5 of 5), so a non-demo release could not be shown unmarked.
* 200% zoom and keyboard-only beyond the Enter and focus paths above.

## Questions for the Lead
1. The builder's check failed one line in 1 of 12 fresh-copy runs (not captured). Keep watching it in pr-suites, or should qa run it 20× with full output to name the line?
2. main-smoke on 528b6008e was red in `check_d1_reset_to_six` (case_client left after the race) and the screens sweep (no front-office booking Sample row), green on the next main. Should qa file them as flakes, or are they known to the runtime/front-office lanes?
3. QA-437 (open) says the shared dialog's return-focus fix would also cover the Open a case and Add child/spouse dialogs. #6885 changed the shared Panel and Dialog. Should qa retest QA-437 in the next round?

## Suggestions
* Retest QA-437 against #6885's shared Dialog fix — *Later* · *Capability*.
* Add a non-demo release to the configured checkpoint so "a real release is never marked Demo" can be tested — *Later* · *Scaffolding*.

## Closed rows (as they stood in qa/BUGS.md on 3896d0d92)
| QA-158 | UX · Minor | C5.6 · P-240 (G3 review m2) | 12647032 | A case pinned to a Demo release shows its release ("With an LMIA · release 2" on New case and the case page) with no "Demo release" mark; the mark is on Releases, the release page and the combination header only. Expected: the mark wherever a release is shown. (No check yet: the case pages' release label has no data attribute; follow-up to G3's browser check) | screens | Fixed (MINOR-BATCH-S1, branch claude/screens-minor-batch-s1: "Demo release" mark in Open a case (list and dialog) and beside the case page's release; check `tests/check_minor_batch_s1.ts` 19/19, fails on main e57e8e959); qa retest |
| QA-147 | UX · Minor | C1.5 · PRODUCT §4 | 4ffb5e80 · a41b7118 (after-merge 11) | The Copy/Remove dialog reads a line's condition as "only if if using an authorized representative…": `api/src/lines-bulk.ts:107` puts "only if" before a condition that already starts with "if" (IRCC's words). … | screens | Fixed (MINOR-BATCH-S1, branch claude/screens-minor-batch-s1: onlyIfWords drops a leading "if", "only if" or "when"; check `tests/check_minor_batch_s1.ts` 19/19, fails on main e57e8e959); qa retest |
| QA-141 | UX · Minor | C5.1, C5.3 · PRODUCT §4 | 25cefb67 (vv baseline) | Review and release says "0 errors", then Approve is refused because a new document type is still waiting on To review. The approver learns this only from the refusal. … | screens | Fixed (MINOR-BATCH-S1, branch claude/screens-minor-batch-s1: Review and release says the release waits for a second person on To review and Approve is off; check `tests/check_minor_batch_s1.ts` 19/19, fails on main e57e8e959); qa retest |
| QA-140 | Conflict · Minor | C5.1, C6.1 · P-decisions on release numbers | 25cefb67 (vv baseline) | The studio says "Released as Release 2" / "In Release 2" (the workspace pack number). Open a case and the case say "release 1" (`config_release.version` = 1). One release, two numbers. … | screens | Fixed (MINOR-BATCH-S1, branch claude/screens-minor-batch-s1: Open a case says "Release N" (releaseLabel, the studio's and the case page's words); check `tests/check_minor_batch_s1.ts` 19/19, fails on main e57e8e959); qa retest |
| QA-136 | UX · Minor | C3.2 · PRODUCT §4 | 25cefb67 (re-score) | After Reject on To review › Proposals the notice says "Decided 1 proposal · New library items wait for a second person on To review." — words for an accept, not a rejection. … | screens | Fixed (MINOR-BATCH-S1, branch claude/screens-minor-batch-s1: Reject says "Rejected 1 proposal · Nothing was added to the library"; check `tests/check_minor_batch_s1.ts` 19/19, fails on main e57e8e959); qa retest |
| QA-123 | UX · Minor | C4.2, C4.10 · WCAG 2.4.3 | 751cbc42 (after-merge) | Closing a Questionnaires details drawer (Save, Escape, Cancel) drops focus to the page body … | screens | Fixed (MINOR-BATCH-S1, branch claude/screens-minor-batch-s1: the shared Panel and Dialog return focus to the element that opened them when focus was lost on close; the Questionnaires drawer finds its row's Details button; check `tests/check_minor_batch_s1.ts` 19/19, fails on main e57e8e959); qa retest |
| QA-118 | UX · Minor | C1.8 and every drawer · STANDARDS (keyboard) | 52768cd2 (after-merge) | Line drawer › Copies: typing 3 and pressing Enter does nothing; a keyboard person must Tab to Save to draft. No drawer or dialog in the app is a `<form>`, so Enter never saves anywhere. | screens | Fixed (MINOR-BATCH-S1, branch claude/screens-minor-batch-s1: Enter in a one-line field of the line drawer saves to the draft (Panel onEnter); other drawers opt in later; check `tests/check_minor_batch_s1.ts` 19/19, fails on main e57e8e959); qa retest |
