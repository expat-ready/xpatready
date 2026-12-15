# qa capability MINOR-SWEEP-E2 (close by evidence) — 15 Dec 2026 (records and checks only, no app code)

**Asked by:** the tech lead, through the Founder desk. **Main:** 0772450056 (checks run there); merged with main 8c5272cbe5 before the push (its app changes, document validity and stay validity, touch none of the files cited below). **Where:** cloud qa copy, isolated copies only (:4473 configured checkpoint, :4474 PLATFORM_IDENTITY=local, :4475 and :4476 fresh), AI_LIVE=off, US$0. Shared demo (:4400) not touched.

## Verdict
**77 rows checked; 9 closed with proof (6 by this PR; QA-304, QA-332, QA-376 closed on main by other rounds meanwhile), 68 left open**; their notes and class tags are in this report and the PR body (the tech lead, Lead 3, on #7194: `qa/BUGS.md` loses only the closed rows; no open row is edited). Below the tech lead's 25 for a batch: most rows in this range still happen on main, so this is one PR.
Class tags on the open rows (notes only; nothing moved on them): REAL 47 · COSMETIC-OFF-JOURNEY 19 · DUP 2 · GONE 0.

## Scope
Open rows of `qa/BUGS.md` on main typed Minor, numbered QA-298 to QA-521: 96. Skipped 19 that the open PRs edit or close: #6897 (QA-321, QA-335), #6898 (QA-302, QA-373, QA-390, QA-430, QA-441, QA-506, QA-507, QA-514), #6938 (QA-348, QA-350, QA-362, QA-379, QA-404, QA-405, QA-406, QA-442, QA-516); #6885 edits none in this range. Left: 77, all checked.

## Method
Per row: its replayable check (qa's `tests/qa/`, or the builder batch's check that names it), run twice on an isolated copy; else main's code read at the lines the row names, and `git log f383b08e10..origin/main` for merged PRs naming it (sweeps C and D read many of these rows on 14 Dec on f383b08e1; where the cited files changed since only in type sizes (#6883), the row's sweep finding stands and the note says so). Closed only on a check passing twice (or a check plus the merged fix); a row with several parts stays open unless every part is proven.

## Closed (9)
| # | Proof |
|---|---|
| QA-304 | No longer happens (MINOR-BATCH-S2's provisional close confirmed by qa). On main 0772450056, the case check's link to an answer not yet confirmed opens the Agent view with focus on that answer. `tests/check_minor_batch_s2.ts` on a fresh isolated copy on the configured checkpoint (:4473): 21/21 twice, exit 0; the line "QA-304 (proof) the link to an answer not yet confirmed puts focus on that answer in the Agent view" PASS both times (focus `DIV#a-<person>-person-passport_number`). |
| QA-331 | Fixed by #7015 QA332-NO-MINOR-PROVIDER (merged 14 Dec 15:23Z). On main 0772450056 the shared line reads its rule from the API's own fields (`web/src/runtime/providers-words.ts`, rendered by `runtime/checklist.tsx:285`): "The principal applicant, as no one else can provide it", or with nobody named "Nobody on the case can provide it yet (nobody under 18 provides a document): the case officer chooses who provides it"; the fixed words "The person the item is for" are gone. `tests/check_c614_providers.ts` 33/33 twice, exit 0; lines "QA-332 fail (review I-1)" and "QA-332 pass (review I-1)" assert the line's words. Not re-walked on screen. |
| QA-332 | Answered by the founder (P-1025: when nobody else can provide, the principal applicant provides; nobody under 18 is ever named) and built by #7015 QA332-NO-MINOR-PROVIDER (merged 14 Dec 15:23Z; `engine/runtime/case-checklist.ts` `providersFor`). `tests/check_c614_providers.ts` 33/33 twice on main 0772450056, exit 0: "QA-332 pass" (principal of unknown age named, never the spouse of 17), "QA-332 fail" (a principal of 17 is not named either), and the dialog, library help and API words agree. |
| QA-354 | Fixed by MINOR-BATCH-S3 (#6921). On main 0772450056 the panel counts what the copy writes: qa's `tests/qa/check_qa354_coverage_words.ts` twice on the configured checkpoint (:4473), exit 0 (IMM 0008: the panel says 22 of 249 fill from the case; its copy writes 22); `tests/check_minor_batch_s3.ts` 21/21 twice, exit 0. |
| QA-370 | Fixed by MINOR-BATCH-S3 (#6921). On main 0772450056, qa's `tests/qa/check_qa370_start_dialog_deadline.ts` twice on the configured checkpoint (:4473), exit 0: with "valid until" 2027-05-31 typed in Start next stage, the dialog's Deadline line names that date ("Apply for the work permit by …"), not "Can't set … missing"; `tests/check_minor_batch_s3.ts` 21/21 twice. |
| QA-372 | Fixed by MINOR-BATCH-S3 (#6921). On main 0772450056, qa's `tests/qa/check_qa372_start_forms_count.ts` twice on the configured checkpoint (:4473), exit 0: the preview's forms (IMM 5476, IMM 5710) are the forms the new stage's Prepare lists; `tests/check_minor_batch_s3.ts` 21/21 twice. |
| QA-376 | No longer happens. On main 0772450056, qa's `tests/qa/check_qa376_withdrawn_tooltip_keyboard.cjs` on a fresh isolated copy (:4475, the builder's walk data from `setup_c83_walk.ts`): 2/2 twice, exit 0; every one of the 40 keyboard Tabs per run (80 in all) onto the "Approval withdrawn" chip opened its tooltip (before: 1 miss in 12 tries, 2 of 3 walk runs). The shared tooltip was reworked by PL-22-K4 (12-13 Dec, `web/src/components/status.tsx`). |
| QA-410 | Fixed by MINOR-BATCH-S3 (#6921). On main 0772450056, `tests/check_minor_batch_s3.ts` 21/21 twice on the configured checkpoint (:4473), exit 0; line "QA-410 C5.1: a changed question placement is named in words, never by its key" PASS both times (reads "The other purpose of the visit", "What else is the visit for?"). |
| QA-504 | Fixed by MINOR-BATCH-S6 (#7003, merged after sweep D; `api/src/platform/identity/guard.ts`). On main 0772450056, `tests/check_s6_refusal_states_browser.ts` on a fresh isolated copy (:4474, PLATFORM_IDENTITY=local, AI_LIVE=off): 18/18 twice, exit 0; "S6 B QA-504 pass": GET /api/platform/staff as a Case Officer is 403 with "You need the \"Staff: manage\" permission. Ask your firm's Owner or Admin.", no raw key (the key stays in `missing`), and /platform/team shows the same words in the browser. |

## Closed rows, word for word (moved here, not to `BUGS-CLOSED.md`; the tech lead, Lead 3, on #7194)
Six are deleted from `qa/BUGS.md` by this PR: QA-331, QA-354, QA-370, QA-372, QA-410, QA-504. QA-304, QA-332 and QA-376 were already closed on main by other qa rounds (sweep B2 and the QA-332 PR) before this PR merged; this sweep's second, independent proof of each is kept below.

| # | Type · Severity | Capability | Found | Closed on | How it was retested |
|---|---|---|---|---|---|
| QA-304 | UX · Minor (qa gate A of C6.9's page, 7 Nov; the tech lead ruled it a Minor, 23:55 IST) | C6.9 · P-393, WCAG 2.4.3 (focus order) | main 8395c0ce1 | 15 Dec, qa close-by-evidence sweep E2 (MINOR-SWEEP-E2), main 0772450056 | No longer happens (MINOR-BATCH-S2's provisional close confirmed by qa). On main 0772450056, the case check's link to an answer not yet confirmed opens the Agent view with focus on that answer. `tests/check_minor_batch_s2.ts` on a fresh isolated copy on the configured checkpoint (:4473): 21/21 twice, exit 0; the line "QA-304 (proof) the link to an answer not yet confirmed puts focus on that answer in the Agent view" PASS both times (focus `DIV#a-<person>-person-passport_number`). |
| QA-331 | UX · Minor (qa lane, C6.14 capability round on main cfaa199f4, 9 Nov; fresh reader on Opus) | C6.14 · concept B136 BR-4, BR-5 ("the line says why") | main cfaa199f4 | 15 Dec, qa close-by-evidence sweep E2 (MINOR-SWEEP-E2), main 0772450056 | Fixed by #7015 QA332-NO-MINOR-PROVIDER (merged 14 Dec 15:23Z). On main 0772450056 the shared line reads its rule from the API's own fields (`web/src/runtime/providers-words.ts`, rendered by `runtime/checklist.tsx:285`): "The principal applicant, as no one else can provide it", or with nobody named "Nobody on the case can provide it yet (nobody under 18 provides a document): the case officer chooses who provides it"; the fixed words "The person the item is for" are gone. `tests/check_c614_providers.ts` 33/33 twice, exit 0; lines "QA-332 fail (review I-1)" and "QA-332 pass (review I-1)" assert the line's words. Not re-walked on screen. |
| QA-332 | Ambiguity · Minor (qa lane, C6.14 capability round on main cfaa199f4, 9 Nov; fresh reader on Opus) | C6.14 · F18, SA-1B-151 r3, BR-4 | main cfaa199f4 | 15 Dec, qa close-by-evidence sweep E2 (MINOR-SWEEP-E2), main 0772450056 | Answered by the founder (P-1025: when nobody else can provide, the principal applicant provides; nobody under 18 is ever named) and built by #7015 QA332-NO-MINOR-PROVIDER (merged 14 Dec 15:23Z; `engine/runtime/case-checklist.ts` `providersFor`). `tests/check_c614_providers.ts` 33/33 twice on main 0772450056, exit 0: "QA-332 pass" (principal of unknown age named, never the spouse of 17), "QA-332 fail" (a principal of 17 is not named either), and the dialog, library help and API words agree. |
| QA-354 | UX · Minor (qa lane, C7.8 capability, main 8d00b2a65, 9 Nov; fresh reader on Opus) | C7.8 · EXPERIENCE (plain, true words) | main 8d00b2a65 | 15 Dec, qa close-by-evidence sweep E2 (MINOR-SWEEP-E2), main 0772450056 | Fixed by MINOR-BATCH-S3 (#6921). On main 0772450056 the panel counts what the copy writes: qa's `tests/qa/check_qa354_coverage_words.ts` twice on the configured checkpoint (:4473), exit 0 (IMM 0008: the panel says 22 of 249 fill from the case; its copy writes 22); `tests/check_minor_batch_s3.ts` 21/21 twice, exit 0. |
| QA-370 | UX · Minor (qa lane, C6.17 capability, main df52c9fc6, 9 Nov; fresh reader on Opus) | C6.17 · B139 concept BR-4 (the dialog shows the deadline before the click), BR-8; P-412 F13 (b) | main df52c9fc6 | 15 Dec, qa close-by-evidence sweep E2 (MINOR-SWEEP-E2), main 0772450056 | Fixed by MINOR-BATCH-S3 (#6921). On main 0772450056, qa's `tests/qa/check_qa370_start_dialog_deadline.ts` twice on the configured checkpoint (:4473), exit 0: with "valid until" 2027-05-31 typed in Start next stage, the dialog's Deadline line names that date ("Apply for the work permit by …"), not "Can't set … missing"; `tests/check_minor_batch_s3.ts` 21/21 twice. |
| QA-372 | UX · Minor (found by the fresh Opus reader of qa's C6.17 verdict; confirmed by qa's check, main df52c9fc6, 9 Nov) | C6.17 · B139 concept BR-4 (the dialog says what comes along); EXPERIENCE (true words) | main df52c9fc6 | 15 Dec, qa close-by-evidence sweep E2 (MINOR-SWEEP-E2), main 0772450056 | Fixed by MINOR-BATCH-S3 (#6921). On main 0772450056, qa's `tests/qa/check_qa372_start_forms_count.ts` twice on the configured checkpoint (:4473), exit 0: the preview's forms (IMM 5476, IMM 5710) are the forms the new stage's Prepare lists; `tests/check_minor_batch_s3.ts` 21/21 twice. |
| QA-376 | Bug · Minor (qa lane, C8.3 capability after #1440, main 7e32ee210, 9 Nov; fresh reader on Opus) | C8.3 · concept `screens/B144/concept.md` review m5 / BIC-14 (the chip's tooltip opens on keyboard focus); WCAG 2.1.1, 1.4.13 | main 7e32ee210 | 15 Dec, qa close-by-evidence sweep E2 (MINOR-SWEEP-E2), main 0772450056 | No longer happens. On main 0772450056, qa's `tests/qa/check_qa376_withdrawn_tooltip_keyboard.cjs` on a fresh isolated copy (:4475, the builder's walk data from `setup_c83_walk.ts`): 2/2 twice, exit 0; every one of the 40 keyboard Tabs per run (80 in all) onto the "Approval withdrawn" chip opened its tooltip (before: 1 miss in 12 tries, 2 of 3 walk runs). The shared tooltip was reworked by PL-22-K4 (12-13 Dec, `web/src/components/status.tsx`). |
| QA-410 | UX · Minor (qa walk 0; main 68a7b59d1) | C5.1 · EXPERIENCE (plain words) | main 68a7b59d1 | 15 Dec, qa close-by-evidence sweep E2 (MINOR-SWEEP-E2), main 0772450056 | Fixed by MINOR-BATCH-S3 (#6921). On main 0772450056, `tests/check_minor_batch_s3.ts` 21/21 twice on the configured checkpoint (:4473), exit 0; line "QA-410 C5.1: a changed question placement is named in words, never by its key" PASS both times (reads "The other purpose of the visit", "What else is the visit for?"). |
| QA-504 | UX · Minor (qa after-merge, 17 Nov) | R1.6 (wrong role by URL, refused on screen and API) · EXPERIENCE (plain words) | main 499bf07ef | 15 Dec, qa close-by-evidence sweep E2 (MINOR-SWEEP-E2), main 0772450056 | Fixed by MINOR-BATCH-S6 (#7003, merged after sweep D; `api/src/platform/identity/guard.ts`). On main 0772450056, `tests/check_s6_refusal_states_browser.ts` on a fresh isolated copy (:4474, PLATFORM_IDENTITY=local, AI_LIVE=off): 18/18 twice, exit 0; "S6 B QA-504 pass": GET /api/platform/staff as a Case Officer is 403 with "You need the \"Staff: manage\" permission. Ask your firm's Owner or Admin.", no raw key (the key stays in `missing`), and /platform/team shows the same words in the browser. |

## Left open (68)
| # | Class | Note |
|---|---|---|
| QA-298 | COSMETIC-OFF-JOURNEY | still in code: `engine/runtime/case.ts:528` adds "No fixed list for this answer yet" to every code or country line with no list |
| QA-310 | REAL | unchanged since sweep D (`runtime/cases.tsx` changed only in the picker's prop) |
| QA-311 | REAL | still in code: `engine/runtime/readiness.ts:207`'s fallback words use `dayOf` (UTC, YYYY-MM-DD) |
| QA-313 | COSMETIC-OFF-JOURNEY | unchanged since sweep D |
| QA-319 | COSMETIC-OFF-JOURNEY | unchanged since sweep D |
| QA-320 | REAL | unchanged since sweep D (`runtime/forms.tsx` changed only in type sizes) |
| QA-324 | REAL | still two names: "APR Portal" (`runtime/submission.tsx`, `api/src/case-prepare.ts`) and "the IRCC account" (`answer-sheet`, `forms.tsx`) |
| QA-326 | COSMETIC-OFF-JOURNEY | still: `acceptance/lib/setup_vv_m3.ts:160` calls PUT /library/fees, which no route serves |
| QA-330 | DUP QA-311 | same date words (`readiness.ts:207`, "changed on 2026-…" and "Make a new copy") |
| QA-333 | REAL | still: `engine/runtime/case-checklist.ts:149-152` works ages on the application date, else today; the header still says "answer … first" |
| QA-334 | COSMETIC-OFF-JOURNEY | still: `pages/providers-panel.tsx:73` and `:79` both show the reason error; typing (:70) does not clear it |
| QA-346 | REAL | unchanged since sweep D (`runtime/readiness.tsx` changed only in type sizes) |
| QA-351 | REAL | unchanged since sweep D (`engine/runtime/employer.ts`, `runtime/employer.tsx` not changed) |
| QA-353 | REAL | still: `api/src/case-documents.ts:527` "upload it on the person's checklist line" |
| QA-357 | REAL | still fails: `check_qa357_qa358_c616_words.cjs` 2 runs on the checkpoint, exit 1 ("Sample Child 19 is answering on their own link" with no link sent; again after a take back) |
| QA-358 | REAL | still fails: same check, 2 runs ("Answered by the principal … it fills Sample Partner's forms now" on the adult's own link) |
| QA-360 | REAL | unchanged since sweep D (`engine/runtime/privacy.ts` not changed) |
| QA-365 | REAL | still happens: `contracts/findings.ts:46` takes 3 characters with no letter or digit ("..."); readiness still asks 5 with words |
| QA-368 | REAL | unchanged since sweep D (`engine/runtime/privacy.ts` not changed) |
| QA-369 | REAL | unchanged: a question for the founder |
| QA-371 | REAL | in part: the client's UCI now shows on the current stage (qa's check, its locator fixed this round, PASS 3 of 3); left open: the last stage's own "Work permit valid until" still cannot be recorded (`api/src/case-stages.ts:336` refuses key details on a CURRENT stage) |
| QA-374 | REAL | still fails: `check_qa374_open_case_deadline.ts` 2 runs, exit 1 (Open a case shows no deadline for the date typed) |
| QA-377 | REAL | still fails: `check_qa377_review_facts_repeated.cjs` 2 runs on a fresh copy, 1/2 (IMM 5257 lists 76 rows for 48 facts) |
| QA-378 | REAL | still fails: `check_qa378_file_withdrawal_words.ts` 2 runs, exit 1 (stamp line "Stamped with the validated copy read back") |
| QA-380 | REAL | still: `samples/document-supplies-read.json:14` puts relationship.union_start_date on the holder only |
| QA-381 | REAL | unchanged: the founder's call (P-133 vs P-134) |
| QA-382 | REAL | still fails: `check_qa382_on_file_after_own_upload.ts` 2 runs, exit 1 (still "On file from Study permit … check it" after the own upload) |
| QA-385 | COSMETIC-OFF-JOURNEY | not walked this round |
| QA-386 | REAL | still happens: `runtime/sign-steps.tsx:332` always writes "… It is not recorded in the product yet." on the Mailed step |
| QA-387 | REAL | not walked this round |
| QA-388 | REAL | not walked this round |
| QA-389 | REAL | not walked this round (the "add them, or say none apply" words are no longer in the code; needs a walk) |
| QA-393 | COSMETIC-OFF-JOURNEY | in part still: `runtime/review.tsx:61` and `answer-sheet.tsx:63` still say "This page is for the case officer"; (a), (b) not walked |
| QA-394 | COSMETIC-OFF-JOURNEY | not run this round |
| QA-407 | REAL | not walked this round |
| QA-408 | REAL | not walked this round |
| QA-409 | REAL | not walked this round |
| QA-411 | COSMETIC-OFF-JOURNEY | still happens: `runtime/cases.tsx:594` tells every staff member "As the case officer, review and change answers" |
| QA-412 | REAL | still fails: `check_qa412_cofiled_sponsor_name.cjs` 2 runs, exit 1 (Record the submission: "A person (Not started)"; Prepare: "Add a form to this's filing") |
| QA-413 | COSMETIC-OFF-JOURNEY | in part: the 400 px sideways scroll is gone (same check, QA-413 line PASS twice); the names broken mid-word and the cut Status (14 Nov part) not walked |
| QA-419 | REAL | not walked this round (a list of 7) |
| QA-420 | REAL | unchanged: MINOR-BATCH-R3 (#7016) kept it open; not re-run |
| QA-422 | COSMETIC-OFF-JOURNEY | still happens: `pages/review.tsx:144-147` still shows Submit, Return and Approve to every person, disabled |
| QA-425 | REAL | unchanged since sweep C's narrowing (the near-twin types are still separate rows) |
| QA-426 | COSMETIC-OFF-JOURNEY | not walked at 375 px; the person picker lost its `area` prop (cases.tsx) only |
| QA-428 | REAL | still happens in code: `engine/runtime/case-checklist.ts:181` "Age: answer … first" on the application date, which the Visitor visa release does not place |
| QA-429 | REAL | still happens: `runtime/submission.tsx:200` starts every UCI box empty (`useState({})`), not from the confirmed answer |
| QA-431 | REAL | not walked this round |
| QA-432 | REAL | still in the data: `samples/who-fills.json` still asks "Write appoint or cancel" as free text |
| QA-433 | COSMETIC-OFF-JOURNEY | still happens: `runtime/filing-changes.tsx:74` offers an Add button for every `can_add` role whatever its `max` and `has` |
| QA-434 | COSMETIC-OFF-JOURNEY | still happens: `runtime/employer.tsx:40-47` draws the block and its "Not offered" reason |
| QA-435 | REAL | in part: the P-codes are gone from the missing-facts words (`engine/runtime/readiness.ts:195`); the other screens in the row not re-walked |
| QA-436 | REAL | still happens: `runtime/representative-review.tsx` changed since only in type sizes (#6883) |
| QA-437 | DUP QA-123 | the shared dialog's focus return is QA-123's fix in open #6885 |
| QA-438 | REAL | unchanged: Question for the tech lead in MINOR-BATCH-S4 still unanswered |
| QA-440 | REAL | not walked this round |
| QA-443 | REAL | not walked this round |
| QA-444 | REAL | not walked this round |
| QA-447 | REAL | in part: W5 fixed (`check_qa447_self_review_record.cjs` 10/10 twice: "Self-reviewed" with the licence number and a time); W1-W4 not walked, so the row stays |
| QA-451 | COSMETIC-OFF-JOURNEY | records only: PF-1's row is now in `history/BACKLOG-done-2026-11-28.md` and was never amended; still a wording for the tech lead |
| QA-475 | REAL | still happens: `api/src/front-office/booking/service.ts:713` `safe(...)` still logs "failed after commit" and re-queues nothing |
| QA-480 | COSMETIC-OFF-JOURNEY | records only: PF-6b's row moved to `history/BACKLOG-done-2026-11-28.md` with the old words; the accepted wording (#1929) is not on main |
| QA-500 | COSMETIC-OFF-JOURNEY | records only: `qa/CAPABILITIES.md` R1.4 still reads "used only by named platform jobs" |
| QA-505 | COSMETIC-OFF-JOURNEY | not walked; `runtime/team.tsx` changed since only in type sizes (#6883) |
| QA-509 | REAL | still happens: `runtime/cases.tsx:595` offers the hand-off to the client on every case, submitted or not |
| QA-512 | REAL | not re-run; sweep C's code read (14 Dec) stands: no live route declares a licence-class key |
| QA-513 | COSMETIC-OFF-JOURNEY | records only: no answer recorded since sweep C; `check_r16_deny_sweep.ts` still run by nothing |
| QA-521 | REAL | still happens: `api/src/platform/files/file-type.ts:135-136` takes JPEG/PNG on the first bytes; the image check (:158-166) reads only the header dimensions |

## Checks changed (qa's own)
* `tests/qa/check_qa371_current_stage_uci_words.ts`: opens the current stage by its chip (`aria-current="step"`; the old `/Current/` name match found another button and timed out) and waits for the panel's content, not its loading skeleton. PASS 3 of 3 on main (the UCI part is fixed); QA-371 stays open for its other part.

## What I could not test
* Rows with no check whose screens need a walk (marked "not walked this round"): QA-387, 388, 389, 407, 408, 409, 419, 431, 440, 443, 444, 385, 394, 426, 505. A walk by screens per row is the next step.
* `tests/check_minor_batch_s2.ts` resets the copy and leaves it empty at its end, so checks run after it on the same copy need the checkpoint loaded again (it cost one re-run of QA-357/358, QA-412 here). A note for whoever runs it, not a finding.

## Questions for the tech lead
* QA-451, QA-480: the PF-1 and PF-6b rows are now in `history/BACKLOG-done-2026-11-28.md` with the old wording. Amend them there, or close both as overtaken (the rows are Done)?
* QA-371: the last stage's own "Work permit valid until" cannot be recorded (`api/src/case-stages.ts:336`). Still the open Question from MINOR-BATCH-S3.

## Suggestions
* Later · Scaffolding: `check_minor_batch_s2.ts` could reload the checkpoint at its end, so a copy stays usable for the next check.
