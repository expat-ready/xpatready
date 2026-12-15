Title: screens: MINOR-BATCH-S7 — narrow widths: QA-813 (layout), QA-282, QA-846, QA-872 fixed; QA-1115 a question; QA-505, QA-426, QA-413, QA-373, QA-385, QA-394, QA-137 left open (their files are in open PRs)

Shared contract changed: none. No migration, no schema, no API change, no money or permission change. Screens minor batch, PR 2 of the Desk's bug plan (Desk 5 for the Lead, 14 Dec): narrow-width layouts at 375, 400 and 1024 px.

## Explainer
What changed, in plain words:
1. Send statement at 400 px (QA-813, the layout part): each line's date moves under its entry below 640 px, so the Balance column (what a statement is for) stays in view, and entry words wrap at spaces ("Invoice INV-0001", never "Invo/ice"). The date-format part of QA-813 ("1 Dec 2026" beside "Dec 1, 2026") is not in this PR (the Desk's plan names the layout part).
2. A client's Trust requests (QA-846): Send, Edit amount… and Don't send… now sit under the request at every width, in view, instead of in an Actions column past the table's edge on a phone. The column is gone. One instance at every width, so turning a phone or zooming a window never closes an open dialog or drops a typed amount or a refusal (review round 1, I1).
3. Money › Monthly check, Saved checks, on a phone (QA-872): under the date, the row now says its note ("Note: Bank fee pending") below 768 px and who saved it below 1024 px, where those columns are hidden. A red difference always comes with its reason.
4. A combination's Preview › Forms and coverage at 1024 px (QA-282): the form's name keeps at least 16rem, so the line wraps its pill, reason and bar onto a new line instead of squeezing the name to a word a line. At 1440 px nothing changes.

Why: the Desk's bug plan, PR 2 (QA-813 layout part, QA-505, QA-426, QA-413, QA-385, QA-373, QA-282, QA-137, QA-846, QA-872, QA-1115, QA-394).

What could break: (a) at 1440 px the trust-request actions move from their own column to under the request (tests find them by `data-prepared-actions`: 22/22); (b) the statement table's Date column is hidden below 640 px, its date shown in the Entry cell (`check_fo7s5_statements_browser.ts` reads lines by `data-statement-line`, whole passes); (c) Saved checks' first cell holds more text below 1024 px.

## What and why
Duplicate check: searched `BACKLOG*.md` (MINOR-BATCH-S5 and FIRM-ZONE rows: none of the twelve), `history/BACKLOG-done-*.md`, the bodies and titles of all 69 open PRs (QA-813, QA-282, QA-846, QA-872, QA-1115, QA-394, QA-385, QA-137: none; QA-505, QA-426, QA-413, QA-373 are named only as left open in #6932, #6921 and #6909, or by their files), main's code at 3bc0a01d7 and `qa/BUGS.md`. None.

Re-check on main 3bc0a01d7 first: the four fixed rows still happen (each new line fails on main, below). QA-1115 measured on main: at 1024 px the seven tabs need 859 px in a 752 px row; at 1280 and 1440 px one row.

Left open, with the reason (files in open PRs, skipped as the Lead asked):
* QA-505: `web/src/runtime/team.tsx` is in #6906 and #6883.
* QA-426: `web/src/components/frame.tsx` is in #6896 and #6883.
* QA-413: `web/src/runtime/filing-changes.tsx` is in #6833.
* QA-373: `web/src/runtime/stages.tsx` is in #6921.
* QA-385: the toasts are drawn in `web/src/components/ui/controls.tsx` (#6883, #6885) and raised through `web/src/lib/api.ts` (#6906).
* QA-394: `web/src/pages/review-items.tsx` is in #6897.
* QA-137: `web/src/pages/library.tsx` is in #6883 and #6938.
* QA-1115: Question 1 (a ruling, not a file): `web/src/pages/combination.tsx:123` wraps the tabs on purpose (K13 break M1: "the tabs wrap instead of scrolling, so no tab or badge is ever cut off at any width or zoom"), and QA-1115 asks for one scrolling row.

Plan, as built:
* `web/src/modules/client-money/statements/send-statement.tsx`: Date column `hidden sm:table-cell`; the date under the entry below 640 px (`data-statement-line-date`); Entry `[overflow-wrap:break-word]` in place of `anywhere`.
* `web/src/modules/client-money/trust/party.tsx`: the Actions column removed; the one `PreparedActions` under the request at every width (`data-request-actions`).
* `web/src/modules/client-money/monthly-check/page.tsx`: under the date, "Note: …" (`md:hidden`, `data-monthly-note-narrow`) and "Saved by …" (`lg:hidden`, `data-monthly-saved-by-narrow`).
* `web/src/pages/preview.tsx`: the name button `flex-[1_1_16rem]` (`data-form-name-button`).

Card rows: `web/src/pages/MODULE.rows/MINOR-BATCH-S7.md`, `web/src/MODULE.rows/MINOR-BATCH-S7.md`. `module-cards.py pr` still names `api/src/MODULE.cases.md` at 41 lines: not touched here, the same on main, trimmed by #6958.

Docs read: none (no new library API).

## Done when
* `studio/tests/check_s7_preview_forms_row_browser.cjs` exits 0 (QA-282, with its fail side at 1440 px).
* `check_fo7s5_statements_browser.ts` (line "FO-7s5 QA-813"), `check_fo7s3r_trust_request_list_browser.ts` (lines "FO-7s3r QA-846", "QA-846 breaker m3" and "QA-846 review I1"), `check_fo7m_monthly_check_browser.ts` (lines "FO-7m QA-872" pass and fail side, "breaker m4", "breaker m5", "fresh review F1"), and fo7s5's "QA-813 breaker M2" exit 0, each on a fresh isolated copy.
* The reviewer approves the head.

US$0, live AI off. Stop after 3 tries on the same failing test, then "Question for the tech lead" here.

Mutation: each new line was run on main's code. The three money suites with main's `send-statement.tsx`, `trust/party.tsx` and `monthly-check/page.tsx` checked back in (each suite on its own fresh copy): fo7m 17/18, fo7s3r 20/21, fo7s5 30/31, exit 1 each, and the one failing line in each is this PR's: "FO-7m QA-872 pass" (the row reads only "30 Nov 2026 CAD 189.50 CAD 20.00"), "FO-7s3r QA-846 pass" (Edit amount… and Don't send… outside the table's box), "FO-7s5 QA-813 pass" (Balance "CAD 2,655.50" outside the box, Entry `overflow-wrap: anywhere`). `check_s7_preview_forms_row_browser.cjs` on a copy of main: 2 of its 3 lines failed (the name button 220 px at 1024; one name on 4 lines); its 1440 fail side passed.

## Review rounds
Round 1, head 1c201a4ebdd7b4156bc81ec688e55fb82a359fd5: reviewer **Changes** (1 Important, 2 Nit, 2 Pre-existing; journey 8/10). Report: `qa/reviews/claude-screens-narrow-widths-s7.review.md`.
* I1 (Important): round 1's `useWide` hook mounted a different `PreparedActions` when the width crossed 768 px, so an open Edit amount dialog closed, a typed amount and a "Not sent" refusal were lost, and focus fell to the body. Fixed in round 2 at the root: no hook; one instance under the request at every width, so nothing remounts. New line "FO-7s3r QA-846 review I1" (400 → 1024 → 400 px with Edit amount open and 1500.00 typed).
* N1 (Nit): at 375 px the first statement table still scrolls 6 px inside itself (cell padding; Balance readable). Not fixed: the padding is `Table`'s, in `components/ui/controls.tsx` (#6883, #6885). Listed for the next batch.
* N2 (Nit): the 1440 px fail side used `.some`. Fixed: every line keeps its pill on the name's row and every name on one line.
* P1 (Pre-existing): the Preview's sub-tabs scroll the page sideways at 375 px; no BUGS row. Same question as QA-1115 (Question 1).
* P2 (Pre-existing): a narrow Saved checks row reads "30 Nov 2026" then "Saved by …, Dec 14, 2026": with QA-813's date part (Question 2).

Round 2, head db7810e0a247c5fcacca1473a6192a7e88bfe1ba: reviewer **Approve** (I1 fixed at the root; N2 fixed; N1, P1, P2 answered; journey 9.5/10).

Breaker, round 1 head 1c201a4eb: **Changes**. Report: `qa/reviews/claude-screens-narrow-widths-s7.break.md`. Answers, fixed in round 3:
* 1 (Major): the same as review I1, fixed in round 2.
* 2 (Major): a long unbroken payment reference widened Entry and pushed Balance and Amount out at 400 and 1024 px. Fixed: Entry's words wrap only at spaces, and the reference alone sits in its own span with `overflow-wrap: anywhere`, so it breaks instead of widening the column. New line "FO-7s5 QA-813 breaker M2" (a CAD 0.01 deposit with a 100-character reference, the API's limit; every Balance inside at 400 and 1024 px).
* 3 (Minor): from 768 to about 900 px the actions sat past the table's edge. Already gone in round 2 (actions under the request at every width); proved by the new line "FO-7s3r QA-846 breaker m3" at 768, 820 and 900 px.
* 4 (Minor): an unbroken note or saver name pushed Difference off at phone width. Fixed: the narrow note and saved-by lines break anywhere. New line "FO-7m QA-872 breaker m4" (a 200-character unbroken note, saved through the API since the table is insert-only; Difference inside at 400 px).
* 5 (Minor): "30 Nov 2026" and "Dec 14, 2026" in one cell. Fixed: the saved-by date uses the row's day format ("14 Dec 2026"). New line "FO-7m QA-872 breaker m5". This also settles review P2.

Fresh reviewer (whole head, REVIEW.md §6, no Lead reachable), head d2cc5be550081d32f1b8d8beff98505c4f1b09ce: **Changes** (1 Important; journey 9/10). Its section is in `.review.md`.
* F1 (Important): round 3's saved-by date used `toLocaleDateString("en-GB")`, which current ICU writes "30 Sept 2026" in September, so the "one day format" claim was false every September and the m5 line would fail then. Fixed in round 4: the narrow line uses the row's own `day()` on the local calendar day. New line "FO-7m QA-872 fresh review F1" (the history answer's savedAt set to 30 Sep; expects ", 30 Sep 2026"). Mutation: with round 3's `page.tsx`, fo7m 21/22, exit 1, the F1 line fails with "30 Sept 2026"; with the fix 22/22. The wide Saved by column at 1024 px and up (unchanged code) still reads "Sep 30, 2026": that stays with Question 2.

Mutation for round 3 (fresh copies, round 2's files checked back in): fo7s5 31/33 (with round 2's `send-statement.tsx`: "breaker M2" fails, Balance outside at 400 px; the QA-813 pass line fails too, on the same long-reference lines); fo7m 19/21 (with round 2's `monthly-check/page.tsx`: "breaker m4" fails, Difference right edge 504 px in a 384 px box; "breaker m5" fails, "Dec 14, 2026"); fo7s3r 21/23 with round 1's `party.tsx` ("breaker m3" fails at 768 and 820 px, beside "review I1").

Mutation for round 2: `check_fo7s3r_trust_request_list_browser.ts` on round 1's `party.tsx` (fresh copy): 21/22, exit 1; the failing line is "review I1" (`kept1024: false, kept400: false`).

## Merge of main (15 Dec, main 27c9d4dad)
Resumed: `origin/main` merged in (1066 commits since 3bc0a01d7), merge commit 575b0135d.
* One conflict, `send-statement.tsx`: main's QA881-FIRM-DAY-MONEY (819c9fe2a) prints each statement line's firm day (`day(l.day)`, `data-statement-day`) in place of `at(l.at)`. Kept main's behaviour: the Date cell keeps `day(l.day)` and `data-statement-day`, and this PR's narrow date under the entry (`data-statement-line-date`) prints the same `day(l.day)`. This PR's layout (Date column `hidden sm:table-cell`, the reference in its own span) is unchanged.
* `check_fo7m_monthly_check_browser.ts`: after the merge the suite stopped at the "breaker m4" reload with `page.evaluate: AbortError` (19/20, twice, each on a fresh copy): its `settled()` waited on every animation's `finished`, which rejects when an animation is cancelled mid-reload. `settled()` now treats a cancelled animation as ended (as `qa/check_qa_am_1101c_runtime_walk.cjs` does). Test only; no app change.
* Rows already fixed on main: none. `monthly-check/page.tsx`, `trust/party.tsx` and `preview.tsx` are unchanged on main since 3bc0a01d7, and main's `send-statement.tsx` still has the Date column at 400 px and Entry `overflow-wrap: anywhere`; QA-813, QA-282, QA-846, QA-872 and QA-1115 are still Open in `qa/BUGS.md`. Nothing dropped. The seven left-open rows are still Open on main too.
* After the merge, each on its own fresh isolated copy of the branch: `check_fo7s5_statements_browser.ts` 33/33 · `check_fo7s3r_trust_request_list_browser.ts` 23/23 · `check_fo7m_monthly_check_browser.ts` 22/22 (with the `settled()` fix) · `check_s7_preview_forms_row_browser.cjs` 4/4: exit 0 each. `typecheck.mjs`: no new type errors (15 known), exit 0. `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 = base. `run-suites.sh --changed` chose every browser suite (399, "no route found" for the money pages), so only the touched files' own suites ran here; the PR's own check runs the rest.

## CI on 7f04e6748a (15 Dec), fixed
The full check (run 49520924198) failed in parts 19 and 6, so pr-suites failed with them; reviewer-gate failed on the Lead's read.
* Part 19, a code cause, fixed: `check_s7_preview_forms_row_browser.cjs` ran with no port ("usage: <port, never 4400> <db>", exit 2, twice). Its usage line was split over two comment lines with `\`, and `run-suites.sh` reads the first line naming `studio/tests/<file>`: it found only the `node …` half, so no isolated copy was started. Now one line. Proof: `run-suites.sh --only "check_s7_preview_forms_row_browser.cjs"` (CI's own path) PASS, 4/4, exit 0; on 7f04e6748a the same path failed in CI (the fail side).
* Part 6, no code cause: the part hit its 50-minute limit with all 45 suites it ran PASS (its slowest are `check_pl2_golden.ts` 465 s, `check_m4_demo_smoke.ts` 283 s; none of this PR's). The PR selects every browser suite (399, "no route found" for the money pages), so each part is heavy. This push re-runs it; the four suites of this PR passed in the other parts (fo7m 22/22, fo7s5 33/33, fo7s3r 23/23).
* reviewer-gate: "touches a Lead-read path (monthly-check/page.tsx, send-statement.tsx, trust/party.tsx) and has no 'Lead read the diff: <head>'" (P-823). The Lead's read is the tech lead's line; this lane does not post it.

## Checks and results
* `check_s7_preview_forms_row_browser.cjs`: 4/4 (setup and 3 lines), exit 0.
* Round 3: `check_fo7m_monthly_check_browser.ts` 22/22 (round 4) · `check_fo7s3r_trust_request_list_browser.ts` 23/23 · `check_fo7s5_statements_browser.ts` 33/33 (round 2: 18/18, 22/22, 31/31): exit 0, each on its own fresh isolated copy of the branch.
* `typecheck.mjs` (api and web): no new type errors (15 known), exit 0. `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 = base.
* Every touched file is a web page or its suite, so the suites above are the touched files' own; the PR's own check runs the rest, and `/run full` is owed once per head (staged for the Lead).

## On the demo
At :4400: Money › a client with trust lines › Send statement, at 400 px (Balance in view). A client with a prepared deposit request at 400 px (Send, Edit amount…, Don't send… under it). Money › Monthly check, save a check with a difference and a note, at 400 px. Immigration programs › Visitor visa › Preview › Studio view › Forms and coverage at 1024 px.

## Questions
1. Question for the tech lead (QA-1115): one row of tabs at 1024 px (EXPERIENCE §2.2) needs either a scrolling tab row, reversing K13 break M1's "wrap, so no tab is ever cut off", or shorter tab names ("Smart questionnaire (SQR)" alone is 200 px; the row is 107 px too wide). My recommendation: shorter names below 1280 px ("Questionnaire", "Release"), keeping the wrap as the fallback, as a row with the founder's word on the names.
2. Question for the tech lead (QA-813's date part): the trust ledger (`trust/party.tsx`, en-CA "Dec 1, 2026") and the statement panel ("1 Dec 2026") still read dates two ways. My recommendation: the next screens batch moves the ledger to the panel's day format, with FIRM-ZONE's hook.

Cost: US$0. Context share: about 75%.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotdoHyEq2ubyVohXqH
