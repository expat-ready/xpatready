Title: runtime: SE-3 (R1.80, R1.82) — the golden copy has four Visitor visa (IMM 5257) cases at four stages

No migration. No shared contract changed (`api/src/finished-story.ts` gains options; the family case's run is unchanged when they are left out).

**What and why.** Founder A629 ("one form, four cases … giving a feel that it's an actual product in production"), design page `design/sample-estate-2026-12.md` §2b, BACKLOG row SE-3. Before: the finished story opened two Visitor visa cases (`SAMPLE-VV-FAMILY-1` submitted, `SAMPLE-VV-THIN-1` new). Now the golden reset also opens, through the product's own routes as the people who act:
* `SAMPLE-VV-DOCS-1`, a couple (Rafael and Ana Ferreira, Sample): every fact answered and confirmed (the client for their own, the case officer confirming each section), the checklist half received (both passport pages and one other document, synthetic specimens), 3 lines still Requested, one of them due on the firm's today.
* `SAMPLE-VV-READY-1`, one applicant (Sofia Lindqvist, Sample), `user-T` as representative of record (BR-20): facts confirmed, the Online IMM 5257 answer sheet entered and its PDFs filled, IMM 5476 signed and scanned, every document received but the fee receipt (nothing is paid before filing; its warning passed with a reason), the representative's review recorded, **Ready to file, not submitted**.

**Plan (built).**
1. `api/src/finished-story.ts`: `StoryOptions` gains `only` (run some stages: the family story's own stages reused, never copied), `facts` (each person's own facts by their name on the case: names, date of birth, sex) and `documents` (receive a share of the open lines, passport pages first and the fee receipt last; some lines due on the firm's today). `openMoreCase` opens one case (`POST /runtime/cases`, `POST /runtime/cases/:id/people`) and runs `MORE_STAGES` on it. Left out, every option keeps the family case's run as before.
2. New step `features/checkpoint/210-more-cases.ts` (finished story only, after 200): opens the two cases; its log lines and `story.cases.docs` / `.ready` on the Demo status.
3. `samples/finished-story.json` `more_cases`: the two cases' Sample data (realistic names, none on `samples/demo-residue-names.json`; no new immigration value: forms, checklist and fees are the release's own).
4. New `tests/check_se3_four_cases.ts`; module row page `api/src/MODULE.demo.rows/SE-3.md` (P-712).
5. Knock-ons found by the suites that load the story (outside the row's touch list, named here): `tests/check_c102_finished_story_refusals.ts` and `acceptance/C10.2.test.ts` counted exactly two Visitor visa cases after the story (now four, the family case still the one of four people); `tests/check_ir2b_realistic_names_browser.ts` waited at most 7 minutes for the story (now 15, demo-golden.sh's own loop). No other change to them.

**Done when** (row SE-3), each by `tests/check_se3_four_cases.ts` unless named:
* after `tools/demo-golden.sh` on a fresh isolated copy, 4 cases on the Visitor visa, read through the case API, in 4 distinct stages: new; collecting with >= 2 Requested lines; Ready to file and not submitted; submitted with a fee receipt → "4 cases … 4 distinct stages" (and unit pass/fail twins of the stage reader);
* a second `demo-golden.sh` gives the same 4, no fifth → "the second run gives the same 4 cases";
* `demo-golden.sh` still finishes inside its 15-minute loop and its golden check passes; no residue name on any case → the first two live lines;
* `tests/check_pl2_golden.ts` and `tests/check_ir2d_finished_documents.ts` pass unchanged (run below).
* Not built as worded: "1 overdue" and "one client reminder sent" (see Questions 1).

Mutation: drop `features/checkpoint/210-more-cases.ts` → the "4 cases in 4 stages" line fails (run below).
Stop after 3 tries, then "Question for the tech lead".

**Checks and results** (fresh isolated copies, never :4400; `run-suites.sh --only` unless named; the plain `--changed` pick is all 1,129 suites, a shared file, so the suites that load the finished story ran):
* `check_se3_four_cases.ts` 12/12 (exit 0; first golden 241 s, second idempotent) and again through the runner, 12/12.
* Mutation, `210-more-cases.ts` removed: `check_se3_four_cases.ts` exit 1 ("4 cases … 4 distinct stages" FAIL: only THIN-1 new and FAMILY-1 submitted).
* `check_pl2_golden.ts` 41/41; `check_ir2d_finished_documents.ts` 10/10 (by its usage line); `demo-golden.sh` alone PASS (exit 0, 4 min 17 s).
* `check_c102_finished_story_refusals.ts` 20/20 (failed 19/20 before the count fix: "two Visitor visa cases"); `check_ir2b_realistic_names_browser.ts` 34/34 (failed before the wait fix: the story still running at 7 minutes with three copies on this machine); `check_csw3_firm_scope.ts` 166/166; `check_csw4_walls.ts` 65/65; `check_ij2_firm_from_platform.ts` 32/32; `check_m4_demo_smoke.ts` 13/13; `check_bk4a.ts` 22/22; `check_c102_copy_values.ts` 19/19; `check_c102_paper_readback.ts` 8/8; `check_ir2d_finished_story_browser.ts` 11/11; `check_pl17_grouping_browser.ts` 22/22; `check_pl18_home_today_browser.ts` 19/19; `check_qa1077_demo_reset_signup.ts` 22/22.
* `acceptance/C10.2.test.ts` (its usage line): 15 pass, 0 fail, 2 PENDING as on main (the Paper IMM 5257 waits for its Adobe Validate, a person's step).
* qa's `check_qa_demo_seed_1080_1082.ts`: all pass but QA-1080 (b) (a saved AI review that replays), which waits on one recorded live review, as `check_pl2_golden.ts`'s own note says: not this change.
* Walk at 1440 px on a golden copy (exit 0, 0 page errors): Cases lists READY-1, DOCS-1, THIN-1, FAMILY-1; DOCS-1 reads "Readiness: Not ready · 33%", its Documents half received with Requested lines and due dates; READY-1 reads "Readiness: Ready · 100%", "Next step: Ready to file, then Record the submission".
* `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` exit 0 (413, unchanged); `module-cards.py` exit 0; `npm run typecheck` (typecheck.mjs) exit 0, "no new type errors (15 known, 0 fixed)".
* **After merging origin/main a7d022a62f (SE-1, #7249, merged meanwhile into `finished-story.ts`; the one conflict was two new type blocks side by side, both kept):** `check_se3_four_cases.ts` 12/12, `check_se1_specimens.ts` 42/42, `check_ir2d_finished_documents.ts` 10/10, `check_pl2_golden.ts` 41/41, `check_c102_finished_story_refusals.ts` 20/20 (exit 0 each, fresh copies).

**On the demo:** after Demo › golden reset (`tools/demo-golden.sh`), Cases lists four Visitor visa cases: open `SAMPLE-VV-DOCS-1` › Documents (half received, Requested lines with their due dates) and `SAMPLE-VV-READY-1` › Ready to file (its filing Ready to file, reviewed by the second representative).

**Cost:** US$0 (no model call). Context share: about 45%.

**Review rounds.**
* Round 1, fresh whole-head review of `2cd068673d`: **Changes** (1 Important, 2 Nits; notes `qa/reviews/claude-keen-pasteur-4ekasg.review.md`).
  * I1 (READY-1 received the fee payment receipt line, a Transaction Approved page with the family's receipt number, on a case not submitted): fixed, a partial run leaves the fee receipt line Requested (`finished-story.ts` documents stage, `leave`); fail test: the unit twin "a case Ready to file with its fee receipt line received is not ready" and the live line "the Ready to file case's fee receipt line is there and not received" (on `2cd068673d` READY-1's line was received, so the four-stage line would read it as "other"). `check_se3_four_cases.ts` 16/16, `check_se1_specimens.ts` 42/42.
  * N1 (test header claimed a reviewer check; no fail twin for new or ready): header now says what is checked; fail twins added for "new" and "ready" (two).
  * N2 (DOCS-1's principal read like the second representative's name; the family name was already a front-office family): renamed Rafael and Ana Ferreira (no other use in `samples/`, none on the residue list).

**Questions for the tech lead.**
1. **"One overdue" and "one client reminder sent" cannot come from the product's own routes today.** The request door refuses a past due date (`api/src/case-checklist.ts:173-176`, `dueOf`: "The due date … has passed: choose today or a later date"), and the client's reminder is AG11-DOCCHASE's job, sent `firstDays` (Sample 5) after a request (`api/src/documents/chase.ts` header). Faking either would be a direct write the row forbids (and PL-18's precedent, `api/src/demo-bookings.ts:7-8`, leaves such lines honestly empty). Built instead: one Requested line due on the firm's today (the earliest the door takes), so it reads overdue from the next day; the chase is queued by the request. **Recommendation:** accept this; if the founder wants "overdue" on the reset day, a later row adds a demo clock offset for the checklist (a new door, out of this row's scope).
2. SE-1 merged while this was built (#7249): the new cases' received files go through the same `specimen()`, so they now show SE-1's titled, watermarked pages with no change here.
3. Both new cases use Client B (`user-Q`) as their client login, as the thin case does: `core.ts` has only two client personas and the row does not touch it. Each case still gets its own client record, named after its principal.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, qa/BUGS.md, open PRs (GitHub search "SE-1", "SE-3", "specimen": SE-4a/b/c, SE-2 only), remote branches and main's code for `SAMPLE-VV-DOCS`, `SAMPLE-VV-READY`, `more_cases`, `210-more`; none.

Docs read: none (no new library API).
