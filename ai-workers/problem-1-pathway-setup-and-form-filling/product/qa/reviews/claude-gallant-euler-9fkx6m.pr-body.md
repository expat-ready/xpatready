Title: screens: WORDING-SCREENS — plain words on staff screens: QA-169, QA-870, QA-890, QA-809 fixed, QA-1116 and QA-393 in part; QA-504 dropped (fixed on main)

No migration; no shared contract changed (copy and one pure helper per class; `api/src/studio.ts` untouched).

## Explainer
What changed: places where a staff member (or a visitor) read a key, a code or an untrue sentence now read plain words.
* **Permission refusals (QA-504): dropped from this PR, fixed on main.** Main's MINOR-BATCH-S6 (34dc62f94d, 14 Dec) gives the platform guard's 403 in words through `missingPermission` in `api/src/platform/identity/keys.ts` ("You need the \"Staff: manage\" permission. Ask your firm's Owner or Admin."), the case QA-504 logged (a Case officer opening /platform/team). Merging main conflicted in `guard.ts`; it keeps main's version, and this PR's own helper (`permission-words.ts`), its eleven other refusal sites and its QA-504 test edits are taken out, so there is one sentence and one helper for a missing permission. The other refusal sites still print a key on main: named in Questions for the next row.
* **Change-set check (QA-169):** R4 said "no.such is not in the shared library."; it now says "That field is not in the shared library: choose one that is." (or "That section …"; the words main's own library refusals use, and "shared library" once).
* **Activity log (QA-870):** "Firm sample-firm: setting case.at_risk_marks changed" with "case.at_risk_marks: false → true" now reads "Setting changed: At-risk marks" with "At-risk marks: Off → On". Any dotted setting key reads as its words ("firm.time_zone" → "Time zone"); a setting switch reads On or Off (any other field keeps true/false). The raw key stays under Advanced and in the CSV's stored sentence.
* **Usage table and CSV (QA-890):** features were code cells (`staff_invite`, `case_open`, `document_upload`); they now read "Invite a staff member", "Open a case", "Upload a document" (`api/src/platform/analytics/feature-names.ts`, read by the page and the CSV).
* **Demo › Load the finished story (QA-1116, in part):** each step's title, result and "Still waits" line are shown without codes in brackets ("(C9.5)", "(C6.1–C6.3, C6.18)", "(QA-285)", "(P-46, P-171)", "(BR-11)"); a bracket of words, an edition ("IMM 5257 (09-2023)") or any other code ("(T4)") is kept: only our own code families are taken out. `withoutCodes` in `web/src/runtime/plain-words.ts`.
* **Booking page (QA-809):** "We have sent the details to <email>." claimed a send a later job may refuse; it now reads "We will email the details to <email>. If nothing arrives, check the address."
* **Review page refusal (QA-393 (c), in part):** a client opening a case's Review page read "This page is for the case officer"; it now reads "This page is for the firm's staff" (the representative of record works the case too).

Why: EXPERIENCE §5 and STANDARDS (plain words, no keys or decision numbers on the main path); the brief's WORDING-SCREENS batch.
What could break: a test or script that matched the old words. The suites that did are updated here: `check_aud4_firm_log.ts`, `check_ir9_plain_words.ts`, `check_pf118_business_browser.ts` (the Usage CSV line), `check_fo3w_booking_browser.ts`, `check_c75_review_page_browser.cjs`, `journeys/j_118.ts` (the Usage CSV line).

## What and why
The tech lead's brief WORDING-SCREENS (no BACKLOG row: `task-spec.py WORDING-SCREENS` finds none; the brief is the spec): about 30 plain-wording fixes on staff screens from `qa/BUGS.md`, naming QA-1120, QA-504, QA-410, QA-171, QA-172, QA-169, QA-139, QA-249, QA-870, QA-890, QA-1116, QA-1143; skip QA-1112 (#6880) and every file of an open PR. Copy only.

**Scope said, not silent: 6 named rows fixed or in part, not about 30 (QA-504 was a 7th until main fixed it, 14 Dec).** The duplicate check found five of the twelve named rows already in open PRs, one not on main and one whose only code path is in an open PR's files; the remaining open UX rows in the screens area mostly touch files that open PRs hold (cases.tsx, case-decision.tsx, answer-sheet.tsx, representative-review.tsx, App.tsx, finished-story.ts, engine/runtime/case.ts) or are layout or behaviour, not copy. Rather than pad the batch with rows in those files, this PR stops at what is free and copy-only; a second batch can take the rest once those PRs merge (Questions).

| Row | Outcome |
|---|---|
| QA-504 | Dropped: fixed on main by MINOR-BATCH-S6 (34dc62f94d, `identity/keys.ts` `missingPermission`); this PR keeps main's words |
| QA-169 | Fixed (the change-set check) |
| QA-870 | Fixed (the Activity log's setting lines) |
| QA-890 | Fixed (Usage table and CSV) |
| QA-809 | Fixed (booking page) |
| QA-1116 | In part: the codes in brackets are gone; "moved the case from Release 1 to Release 7, the Visitor visa's release 2" (two release names) is built in `api/src/finished-story.ts`, which open PR #6765 holds: left open |
| QA-393 | In part: (c) on the Review page; (c) on the case page and answer sheet, (a) and (b) are in `cases.tsx`, `answer-sheet.tsx`, `representative-review.tsx`, held by #6883, #6885, #6921: left open |
| QA-1120 | Skipped: open PR #6833 (PL22-K5-PLAIN) fixes it |
| QA-410 | Skipped: open PR #6921 (MINOR-BATCH-S3) fixes it |
| QA-139, QA-171 | Skipped: open PR #6906 (MINOR-BATCH-R2) fixes them |
| QA-172 | Skipped: open PR #6909 (MINOR-BATCH-S2) closes it with proof |
| QA-1143 | Skipped: the options' labels are made in `engine/runtime/case.ts` `optionsOf`, held by #6938 (MINOR-BATCH-F3, which fixes QA-442, the same family) and #6805 |
| QA-249 | Not reproduced on main 3bc0a01d7: no "(values: …)" label text is left in `api/`, `engine/`, `web/src` or `samples/`; for qa to re-check on a walk |
| QA-1112 | Skipped per the brief (#6880) |
| QA-523 | Skipped: `case-decision.tsx` is in #6883 |

Touch: the files in the diff only; none is in an open PR's file list (checked against all open PRs' files at 3bc0a01d7, 14 Dec). Merged with main 27c9d4dad0 (15 Dec): one conflict, `api/src/platform/identity/guard.ts`, resolved to main's version.

## Plan
1. One helper per class, so the words are made in one place: `feature-names.ts` (QA-890), `withoutCodes` (QA-1116); the Activity log's `render.ts` reads setting keys and switch values as words (QA-870).
2. Replace each old sentence at its source (the change-set R4 line, the booking line, the Review refusal).
3. `tests/check_wording_screens.ts`: a pass and a fail line per class; the old-word assertions in the five suites and one journey above move to the new words.

## Done when; stop after 3 tries on any one failing check
Done when: `tsx studio/tests/check_wording_screens.ts` exits 0 (15 lines: a pass and a fail per class, plus the review's), the updated suites pass, and the PR's checks are green.
* QA-504: none here (fixed on main; main's own suites, `check_s6_refusal_states_browser.ts`, prove it).
* QA-169: **QA-169 pass/fail**. QA-870: **QA-870 pass/fail**. QA-890: **QA-890 pass/fail**. QA-1116: **QA-1116 pass/fail**. QA-809: **QA-809 pass/fail**. QA-393 (c): **QA-393 (c) pass/fail**.

Mutation: (round 0 head) revert render.ts, engine/change-set.ts, type-page.tsx, review.tsx, business-page.tsx, analytics/routes.ts and demo-finished-story.tsx to main (git stash) -> check_wording_screens.ts 5 passed, 10 failed (exit 1): QA-169, QA-870, QA-809, QA-393 (c) pass and fail lines, QA-890 fail, QA-1116 fail
Mutation: main itself (no plain-words.ts withoutCodes, no feature-names.ts) -> check_wording_screens.ts cannot load (exit 1). QA-504's mutation line is gone with QA-504 (fixed on main).

## Review findings, each answered once
* Reviewer round 1 on f81b5326585ad1790c88d254b6dd6652b6ee6475: Block. I1 (the API did not compile: banner/service.ts's import inside a multi-line import): fixed in 807ba8dc9 (found by the isolated copy failing to start; `npm run typecheck` then: no new type errors). I2 (multi-word verbs read badly: "share with client note"): fixed in c4ef42743, word tables for every verb and area; fail test "QA-504 pass (review r1 I2)" reads all 152 key literals of `api/src`. I3 (reports still printed keys): fixed in c4ef42743, plus the booking feed and consult (the review's Pre-existing 1); booking/service.ts left (open PR #6796), named in "QA-504 fail". I4 (the stage titles kept their codes): fixed, the title goes through `withoutCodes`; test "QA-1116 pass (review r1 I4)" reads the real titles from `finished-story.ts`. Nit 1 (On/Off on any audit line): fixed, setting keys only; test "QA-870 fail (review r1 Nit 1)". Nit 2 (strips "(T4)"): fixed, our own code families only; tested in "QA-1116 fail".

* Reviewer round 2 on 17bfac6f46aa7564c6f1a92e5e0bffcfbf9ae773 (diff since f81b532): Block. I1–I4, Nit 1 and Nit 2 confirmed fixed; journey walk 8/10 on an isolated copy (Team refusal, Activity log, finished story, Usage). I5 (new: `check_wording_screens.ts:29` typed `never[]`, 4 TS2322, `typecheck.mjs` exit 1): fixed, `?? ([] as string[])`; `npm run typecheck`: no new type errors (15 known), exit 0. Its two notes for a later row: a "Still waits" line keeps "(P-349 row 12b's method, …)" (words inside a bracket, in `finished-story.ts`, held by #6765) and "refund billing payments" reads stiffly (kept: no screen shows it today; a word table entry when a screen does). Round 3 is a fresh reviewer's whole-head review (REVIEW.md §6).
* Fresh reviewer round 1 on f54c0e5fb8fef943fef65fa5755f0204ec1ae322 (whole head): Approve, 0 Important; journey 9/10. Nit 1 (R4 no longer names which item) and Nit 2 (`check_r16_walk.ts:69`, outside CI) and Pre-existing 1 (`change-set.ts:174/253/264` raw keys) go to WORDING-SCREENS-2 (row below). After it, only records changed (the review file, this body: the next row's text); Lead 8 asked for a fresh reviewer's diff-only review from f54c0e5 to re-stage the Approve on the head.
* Fresh reviewer (diff-only, re-stage) on 36c046db46d3964d759c6b5d1b435ea67c13769a: Changes. Important 1 (the row left out the rest of QA-393 (c), still on main and owned by no row): fixed, added to the row with a note that the Lead named (a, b). Nit 1 (QA-393 (a)'s words come from `api/src/review-runs.ts:42`): fixed, in Touches. Nit 2 (#6833 holds none of the row's files): kept, as the Lead named it, with the reason in the row (the case page's words, QA-1120). Records only again; a diff-only review re-stages the Approve.

## Checks
* `tsx studio/tests/check_wording_screens.ts`: 20 passed, 0 failed (exit 0).
* `tsx studio/tests/check_ir9_plain_words.ts`: 21 passed, 0 failed (exit 0).
* `run-suites.sh --changed origin/main..HEAD` chose 951 suites (the shared guard): per `/next` §4 only the touched files' suites ran here, with `--only`; the PR's check runs the rest.
* Round 0 (807ba8dc9): check_ag11_docchase 32/32, check_aud4_firm_log 33/33, check_pf115_registry 26/26, check_fo3w_booking_browser 67/67, check_c75_review_page_browser 37/37 (exit 0 each); check_pf118_business_browser failed B4 on the old "permission" word: fixed in c4ef42743.
* Round 1 (after the review's fixes): check_wording_screens 20/20, check_pf118_business_browser 20/20, check_fo3a2_feed 26/26, check_fo3a2_consult_record 39/39, check_pf116_staff_timeout 34/34, check_pf115_registry 26/26, check_pfr1_reports 72/72, check_pf4s_system_signin 104/104, check_fo7r3_exports 49/49, check_aud4_firm_log 33/33, check_ir9_plain_words 21/21, check_ag11_docchase 32/32 (exit 0 each; pf115, pfr1 and pf4s after their old key-word assertions moved to the new words).
* `npm run typecheck` after round 2's fix: no new type errors (15 known, 0 fixed), exit 0 (the earlier run at 807ba8dc9 came before the test's typed line).
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base. eslint on every changed file: exit 0.

## On the demo
At :4400 after merge: as an Owner turn At-risk marks off on My account › Advanced, then open the Activity log; Console › Analytics › Usage; Demo › Load the finished story; a public booking page's confirmation; as Client A, a case's Review page.

## Next row (Lead 8, 14 Dec: "Yes to a WORDING-SCREENS-2 row"; the text for the tech lead's BACKLOG, Next, screens)
| Row | What | Touches | Waits on | Done when; stop after 3 tries |
|---|---|---|---|---|
| WORDING-SCREENS-2 | Plain words on staff screens, part 2 (copy only): **QA-393 (a)** an unknown representative-review round says the review was not found, not "No such case."; **QA-393 (c, the rest)** the case page and the answer sheet, opened by Client A, read "This page is for the firm's staff" (added to the Lead's list by the re-stage review's Important 1: (c) is still on main at `cases.tsx:428` and `answer-sheet.tsx:63` and no other row or PR owns it; the Lead may drop it); **QA-393 (b)** the five error and permission pages (unknown round, case not found, the case page as Client A, a Studio page as the case officer, an unknown Studio address) carry a heading (h1); **QA-523** the Decision and closing panel's refusal names only the roles that may do that act (not Admin for Reopen), and a withdrawn case reads Withdrawn (or the line is hidden when its read is unavailable); **QA-1116** the finished story names a release one way (not "Release 7, the Visitor visa's release 2") and keeps no code in a words bracket ("(P-349 row 12b's method, …)"); **QA-1143** province and territory choices read as names (Alberta … Yukon), not AB … YT, unless #6938 has already fixed it (then closed with proof) | `api/src/review-runs.ts` (the "No such case." words), `web/src/runtime/representative-review.tsx`, `cases.tsx`, `answer-sheet.tsx`, `case-decision.tsx`, `api/src/finished-story.ts`, `engine/runtime/case.ts` (`optionsOf`), their suites | #6765, #6833, #6883, #6885, #6921, #6938 merged, as the Lead named them: five hold these files; #6833 holds none of them but changes the same case page's words (QA-1120), so the row reads the case page once it is in; start after the last of them | `tsx studio/tests/check_wording_screens.ts` gains a pass and a fail line per row (main fails each), the touched suites read the new words, and `tests/qa/check_qa_client_link_explore_1213.ts` step QA-1143 passes; plus this PR's two review Nits for later: the change-set R4 line names which item (`engine/change-set.ts:257`, with `:174`, `:253`, `:264`'s raw keys, Pre-existing) and `tests/qa/check_r16_walk.ts:69` reads "does not let you". Stop after 3 tries |

## Questions
* Answered (Lead 8, 14 Dec): yes to WORDING-SCREENS-2 (row above). Was: the brief asked for about 30 fixes; 7 rows are here and 8 named rows are skipped as duplicates of open PRs (table above). Recommendation: a WORDING-SCREENS-2 row once #6765, #6833, #6883, #6885, #6921 and #6938 merge, taking QA-393 (a, b, the rest of c), QA-523, QA-1116's release names and QA-1143 if #6938 leaves it.
* For the tech lead: QA-504 is fixed on main for the platform guard only (MINOR-BATCH-S6). These refusals on main still print a key: `case-notes/service.ts:309`, `front-office/booking/settings/timings.ts:152`, `…/settings/types.ts:213`, `front-office/booking/consult/service.ts:57`, `front-office/booking/feed.ts:51`, `front-office/booking/service.ts:122`, `platform/banner/service.ts:81, :169`, `platform/messages/platform-templates/service.ts:227`, `…/test-send.ts:68`, `platform/platform-settings/service.ts:100, :172`, `platform/system-identity/guard.ts:154`, `platform/reports/routes.ts:52, :63, :105` (and the Reports page's heading "Your roles include no report permission", `web/src/modules/platform/reports/reports-page.tsx:173`). Recommendation: add them to WORDING-SCREENS-2, each through main's `missingWords` (identity/keys.ts), so one sentence names a missing permission; a `system/` key needs main's helper to name the Platform Owner, not the firm's Owner or Admin (a change to main's helper, for that row).

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (no WORDING-SCREENS row), open PRs at 14 Dec (titles and file lists: #6833 QA-1120, #6921 QA-410, #6906 QA-139/QA-171, #6909 QA-172, #6880 QA-1112, #6938 QA-442 family of QA-1143), main's code at 3bc0a01d7 and qa/BUGS.md; found those, skipped; none for the 7 rows here. Re-checked at main 27c9d4dad0 (15 Dec): QA-504 fixed on main (MINOR-BATCH-S6), dropped here; QA-169, QA-870, QA-890, QA-1116, QA-809 and QA-393 (c) on the Review page still read the old words on main.
Docs read: none (no new library API).
Cost: US$0 (no model call; live AI off). Context share: about 45% of this session.
