Title: qa: MINOR-SWEEP-E2 — close by evidence, QA-298..QA-521: 9 closed, 68 left open

Records and qa checks only: `product/qa/BUGS.md` (6 closed rows deleted, nothing else), `product/qa/reports/2026-12-15-close-by-evidence-e2.md`, this body, and one qa check (`tests/qa/check_qa371_current_stage_uci_words.ts`). No app code. Live AI off, US$0, isolated copies only (never :4400).

## Explainer
What changed: 9 Minor findings are proven fixed on main; their rows, word for word with the proof, are in the report (not `BUGS-CLOSED.md`, Lead 3 on #7194); 6 are deleted from `BUGS.md` here, and QA-304, QA-332, QA-376 were closed on main by other rounds meanwhile; the other 68 in the range stay open, unedited in `BUGS.md`; what main shows today for each, with its class tag, is in this body and the report (Lead 3 on #7194: BUGS.md loses only the closed rows).
Why: the tech lead's MINOR-SWEEP-E2: close by evidence the open Minor rows QA-298 to QA-521 that the open PRs #6885, #6897, #6898, #6938 do not already close.
What could break: nothing in the app. A row closed here wrongly would hide a real fault; each closed row names the check that passed twice on main.

## Scope
96 open Minor rows in the range; 19 skipped (edited or closed by #6897, #6898, #6938; #6885 edits none here); 77 checked. Main 0772450056 (checks ran there), merged with 8c5272cbe5 (no cited file changed). Fewer than 25 closed, so one PR (the tech lead's batch rule).

## Closed (9), rows and proof in the report
* QA-304 — No longer happens (MINOR-BATCH-S2's provisional close confirmed by qa)
* QA-331 — Fixed by #7015 QA332-NO-MINOR-PROVIDER (merged 14 Dec 15:23Z)
* QA-332 — Answered by the founder (P-1025: when nobody else can provide, the principal applicant provides; nobody under 18 is ever named) and built by #7015 QA332-NO-MINOR-PROVIDER (merged 14 Dec 15:23Z; `engine/runtime/case-checklist.ts` `providersFor`)
* QA-354 — Fixed by MINOR-BATCH-S3 (#6921)
* QA-370 — Fixed by MINOR-BATCH-S3 (#6921)
* QA-372 — Fixed by MINOR-BATCH-S3 (#6921)
* QA-376 — No longer happens
* QA-410 — Fixed by MINOR-BATCH-S3 (#6921)
* QA-504 — Fixed by MINOR-BATCH-S6 (#7003, merged after sweep D; `api/src/platform/identity/guard.ts`)

## Checked and left open (68), with class tag (notes only: nothing moved on them)
* QA-298 · **COSMETIC-OFF-JOURNEY** — still in code: `engine/runtime/case.ts:528` adds "No fixed list for this answer yet" to every code or country line with no list
* QA-310 · **REAL** — unchanged since sweep D (`runtime/cases.tsx` changed only in the picker's prop)
* QA-311 · **REAL** — still in code: `engine/runtime/readiness.ts:207`'s fallback words use `dayOf` (UTC, YYYY-MM-DD)
* QA-313 · **COSMETIC-OFF-JOURNEY** — unchanged since sweep D
* QA-319 · **COSMETIC-OFF-JOURNEY** — unchanged since sweep D
* QA-320 · **REAL** — unchanged since sweep D (`runtime/forms.tsx` changed only in type sizes)
* QA-324 · **REAL** — still two names: "APR Portal" (`runtime/submission.tsx`, `api/src/case-prepare.ts`) and "the IRCC account" (`answer-sheet`, `forms.tsx`)
* QA-326 · **COSMETIC-OFF-JOURNEY** — still: `acceptance/lib/setup_vv_m3.ts:160` calls PUT /library/fees, which no route serves
* QA-330 · **DUP QA-311** — same date words (`readiness.ts:207`, "changed on 2026-…" and "Make a new copy")
* QA-333 · **REAL** — still: `engine/runtime/case-checklist.ts:149-152` works ages on the application date, else today; the header still says "answer … first"
* QA-334 · **COSMETIC-OFF-JOURNEY** — still: `pages/providers-panel.tsx:73` and `:79` both show the reason error; typing (:70) does not clear it
* QA-346 · **REAL** — unchanged since sweep D (`runtime/readiness.tsx` changed only in type sizes)
* QA-351 · **REAL** — unchanged since sweep D (`engine/runtime/employer.ts`, `runtime/employer.tsx` not changed)
* QA-353 · **REAL** — still: `api/src/case-documents.ts:527` "upload it on the person's checklist line"
* QA-357 · **REAL** — still fails: `check_qa357_qa358_c616_words.cjs` 2 runs on the checkpoint, exit 1 ("Sample Child 19 is answering on their own link" with no link sent; again after a take back)
* QA-358 · **REAL** — still fails: same check, 2 runs ("Answered by the principal … it fills Sample Partner's forms now" on the adult's own link)
* QA-360 · **REAL** — unchanged since sweep D (`engine/runtime/privacy.ts` not changed)
* QA-365 · **REAL** — still happens: `contracts/findings.ts:46` takes 3 characters with no letter or digit ("..."); readiness still asks 5 with words
* QA-368 · **REAL** — unchanged since sweep D (`engine/runtime/privacy.ts` not changed)
* QA-369 · **REAL** — unchanged: a question for the founder
* QA-371 · **REAL** — in part: the client's UCI now shows on the current stage (qa's check, its locator fixed this round, PASS 3 of 3); left open: the last stage's own "Work permit valid until" still cannot be recorded (`api/src/case-stages.ts:336` refuses key details on a CURRENT stage)
* QA-374 · **REAL** — still fails: `check_qa374_open_case_deadline.ts` 2 runs, exit 1 (Open a case shows no deadline for the date typed)
* QA-377 · **REAL** — still fails: `check_qa377_review_facts_repeated.cjs` 2 runs on a fresh copy, 1/2 (IMM 5257 lists 76 rows for 48 facts)
* QA-378 · **REAL** — still fails: `check_qa378_file_withdrawal_words.ts` 2 runs, exit 1 (stamp line "Stamped with the validated copy read back")
* QA-380 · **REAL** — still: `samples/document-supplies-read.json:14` puts relationship.union_start_date on the holder only
* QA-381 · **REAL** — unchanged: the founder's call (P-133 vs P-134)
* QA-382 · **REAL** — still fails: `check_qa382_on_file_after_own_upload.ts` 2 runs, exit 1 (still "On file from Study permit … check it" after the own upload)
* QA-385 · **COSMETIC-OFF-JOURNEY** — not walked this round
* QA-386 · **REAL** — still happens: `runtime/sign-steps.tsx:332` always writes "… It is not recorded in the product yet." on the Mailed step
* QA-387 · **REAL** — not walked this round
* QA-388 · **REAL** — not walked this round
* QA-389 · **REAL** — not walked this round (the "add them, or say none apply" words are no longer in the code; needs a walk)
* QA-393 · **COSMETIC-OFF-JOURNEY** — in part still: `runtime/review.tsx:61` and `answer-sheet.tsx:63` still say "This page is for the case officer"; (a), (b) not walked
* QA-394 · **COSMETIC-OFF-JOURNEY** — not run this round
* QA-407 · **REAL** — not walked this round
* QA-408 · **REAL** — not walked this round
* QA-409 · **REAL** — not walked this round
* QA-411 · **COSMETIC-OFF-JOURNEY** — still happens: `runtime/cases.tsx:594` tells every staff member "As the case officer, review and change answers"
* QA-412 · **REAL** — still fails: `check_qa412_cofiled_sponsor_name.cjs` 2 runs, exit 1 (Record the submission: "A person (Not started)"; Prepare: "Add a form to this's filing")
* QA-413 · **COSMETIC-OFF-JOURNEY** — in part: the 400 px sideways scroll is gone (same check, QA-413 line PASS twice); the names broken mid-word and the cut Status (14 Nov part) not walked
* QA-419 · **REAL** — not walked this round (a list of 7)
* QA-420 · **REAL** — unchanged: MINOR-BATCH-R3 (#7016) kept it open; not re-run
* QA-422 · **COSMETIC-OFF-JOURNEY** — still happens: `pages/review.tsx:144-147` still shows Submit, Return and Approve to every person, disabled
* QA-425 · **REAL** — unchanged since sweep C's narrowing (the near-twin types are still separate rows)
* QA-426 · **COSMETIC-OFF-JOURNEY** — not walked at 375 px; the person picker lost its `area` prop (cases.tsx) only
* QA-428 · **REAL** — still happens in code: `engine/runtime/case-checklist.ts:181` "Age: answer … first" on the application date, which the Visitor visa release does not place
* QA-429 · **REAL** — still happens: `runtime/submission.tsx:200` starts every UCI box empty (`useState({})`), not from the confirmed answer
* QA-431 · **REAL** — not walked this round
* QA-432 · **REAL** — still in the data: `samples/who-fills.json` still asks "Write appoint or cancel" as free text
* QA-433 · **COSMETIC-OFF-JOURNEY** — still happens: `runtime/filing-changes.tsx:74` offers an Add button for every `can_add` role whatever its `max` and `has`
* QA-434 · **COSMETIC-OFF-JOURNEY** — still happens: `runtime/employer.tsx:40-47` draws the block and its "Not offered" reason
* QA-435 · **REAL** — in part: the P-codes are gone from the missing-facts words (`engine/runtime/readiness.ts:195`); the other screens in the row not re-walked
* QA-436 · **REAL** — still happens: `runtime/representative-review.tsx` changed since only in type sizes (#6883)
* QA-437 · **DUP QA-123** — the shared dialog's focus return is QA-123's fix in open #6885
* QA-438 · **REAL** — unchanged: Question for the tech lead in MINOR-BATCH-S4 still unanswered
* QA-440 · **REAL** — not walked this round
* QA-443 · **REAL** — not walked this round
* QA-444 · **REAL** — not walked this round
* QA-447 · **REAL** — in part: W5 fixed (`check_qa447_self_review_record.cjs` 10/10 twice: "Self-reviewed" with the licence number and a time); W1-W4 not walked, so the row stays
* QA-451 · **COSMETIC-OFF-JOURNEY** — records only: PF-1's row is now in `history/BACKLOG-done-2026-11-28.md` and was never amended; still a wording for the tech lead
* QA-475 · **REAL** — still happens: `api/src/front-office/booking/service.ts:713` `safe(...)` still logs "failed after commit" and re-queues nothing
* QA-480 · **COSMETIC-OFF-JOURNEY** — records only: PF-6b's row moved to `history/BACKLOG-done-2026-11-28.md` with the old words; the accepted wording (#1929) is not on main
* QA-500 · **COSMETIC-OFF-JOURNEY** — records only: `qa/CAPABILITIES.md` R1.4 still reads "used only by named platform jobs"
* QA-505 · **COSMETIC-OFF-JOURNEY** — not walked; `runtime/team.tsx` changed since only in type sizes (#6883)
* QA-509 · **REAL** — still happens: `runtime/cases.tsx:595` offers the hand-off to the client on every case, submitted or not
* QA-512 · **REAL** — not re-run; sweep C's code read (14 Dec) stands: no live route declares a licence-class key
* QA-513 · **COSMETIC-OFF-JOURNEY** — records only: no answer recorded since sweep C; `check_r16_deny_sweep.ts` still run by nothing
* QA-521 · **REAL** — still happens: `api/src/platform/files/file-type.ts:135-136` takes JPEG/PNG on the first bytes; the image check (:158-166) reads only the header dimensions

## Checks
* Run twice each on isolated copies of main 0772450056: `check_qa354`, `check_qa370`, `check_qa372` (pass); `check_minor_batch_s3.ts` 21/21, `check_minor_batch_s2.ts` 21/21, `check_s6_refusal_states_browser.ts` 18/18, `check_c614_providers.ts` 33/33, `check_qa376` 2/2 (80 keyboard tries), `check_qa447` 10/10 (W5 only); still failing: `check_qa374`, `check_qa378`, `check_qa382`, `check_qa377`, `check_qa357_qa358`, `check_qa412` (QA-413 line passes).
* `check_qa371`: locator fixed (opens the current stage by its chip, waits for the panel's content); PASS 3 of 3.

## Questions for the tech lead
* QA-451, QA-480: PF-1 and PF-6b are in `history/BACKLOG-done-2026-11-28.md` with the old words: amend there, or close both as overtaken?
* QA-371: the last stage's "Work permit valid until" can never be recorded (`api/src/case-stages.ts:336`): still MINOR-BATCH-S3's open question.

Report: `product/qa/reports/2026-12-15-close-by-evidence-e2.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKJM3ZycfkWA42Jomvi
