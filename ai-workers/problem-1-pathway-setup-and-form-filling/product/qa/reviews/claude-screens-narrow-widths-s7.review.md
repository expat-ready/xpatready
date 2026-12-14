# Review round 1: `claude/screens-narrow-widths-s7` (MINOR-BATCH-S7, narrow widths)

Head 1c201a4ebdd7b4156bc81ec688e55fb82a359fd5 (code adb90bb5d) against origin/main 3bc0a01d7. The reviewer did not build this.
Read: `git diff origin/main...adb90bb5d`, `REVIEW.md`, skills screen-review and journey-test, QA-813/282/846/872/1115 on main.

**1 Important, 2 Nit, 2 Pre-existing**

## Runs (own isolated copy `rv7` on :4476, AI_LIVE=off, PLATFORM_IDENTITY=local; a fresh copy per suite; stopped after)
* `node tests/check_s7_preview_forms_row_browser.cjs 4476 xr_studio_rv7`: 4/4, exit 0.
* `npx tsx tests/check_fo7s3r_trust_request_list_browser.ts`: 21/21 · `check_fo7s5_statements_browser.ts`: 31/31 · `check_fo7m_monthly_check_browser.ts`: 18/18 (all three money suites, each on a fresh copy).
* Own walk scripts (scratchpad, not committed) at 375, 400, 1024, 1440 px (plus 639/640 and 700 at the edges): axe-core WCAG 2.2 A/AA serious or critical, keyboard order, sideways scroll, resize with a dialog open.
* Not re-run: the mutation runs on main's code (claimed in the PR body; the new lines read as they would fail there).

## Findings
**I1. Important: crossing 768 px with a dialog open or a refusal shown throws them away** (bug class: state lost on remount).
`web/src/modules/client-money/trust/party.tsx:111` and `:117`: `useWide()` (`:81`) moves `PreparedActions` between the Request
cell and the Actions cell, so a width change across 48rem unmounts one instance and mounts a new one. Its local state
(`editing`, `stopping`, typed `amount`/`tax`/`reason`, `refused`, the `sending` guard) goes with it. Seen on :4476:
* 400 → 1024 with Edit amount… open and "1500.00" typed: `dialogs=0`, typed value gone, focus on `BODY`.
* 1024 → 400 with Don't send… open and a reason typed: the same.
* Send refused at 400 ("Add your trust payment details…"), then 1024: the "Not sent" notice is gone (`before=1 after=0`).
Failure scenario: an Owner on a phone (390 px) opens Edit amount, types a new deposit and turns the phone to landscape
(844 px), or someone at 1440 px zooms to 200 % to read the dialog: the dialog closes without the `guard` question
(`controls.tsx:77`, "asks before discarding"), the amount is lost and focus lands on the page body (WCAG 2.4.3).
Before this PR the one instance never moved, so this is added by the change. The PR's "an open dialog or a refusal is never
split between two" holds for one width only, and no test resizes. Root cause, not symptom, to fix: keep one mounted
instance across widths, e.g. lift the dialog and refusal state (and typed values) into `TrustRequests` keyed by request id,
or render the actions in one place at every width. Prove it with a failing line first: at 400 px open Edit amount, type,
resize to 1024, expect the dialog still open with the typed value and focus inside it; the same for a shown refusal.

**N1. Nit: at 375 px the first statement table still scrolls by 6 px** (bug class: edge width untested).
`tests/check_fo7s5_statements_browser.ts:298` measures 400 px only. At 375 the CAD table's region is 324 px for 330 px of
table; the Balance cell's padding runs 5 px past the edge (the figure itself is readable). EXPERIENCE UXL-10 uses 375.
Fix: add 375 to the same line's widths; if it fails, trim the dense cell padding below `sm`.

**N2. Nit: the 1440 "fail side" in `tests/check_s7_preview_forms_row_browser.cjs:43` proves nothing** (bug class: test proves
nothing). `.some(...)` passes if one row of any length stays on one line, and the PR body says it passed on main too. Fix: assert
`.every` row is one line at 1440 (as measured here: each `rowH` 46, name one line), so "at 1440 px nothing changes" is held.

**P1. Pre-existing: Preview's sub-tab strip scrolls the page sideways at 375 px** (bug class: tab row overflow). `/c/<vv.single>/preview?view=studio`
at 375: page `scrollWidth` 393 in 375, the overflowing element is the "Rules and checks" tab button, before the Forms tab
is opened; not caused by this diff. No BUGS row found. For a later row (UXL-10); it is the same question as QA-1115.

**P2. Pre-existing: Saved checks reads two date formats in one cell at narrow widths** (bug class: mixed date formats).
`monthly-check/page.tsx:143-145`: "30 Nov 2026" then "Saved by …, Dec 14, 2026" (the en-CA format copied from the existing
Saved by column). Same class as the builder's Question 2 (QA-813 date part); belongs in that row.

## Each fixed row, verified
* QA-813 (layout): fixed at 400 (Balance in view in all four tables, date under the entry below 640, header Date hidden, `break-word`). 640 shows four columns again. Root cause. See N1 for 375.
* QA-846: fixed for a static width: one set at 375/400/1024/1440; at 375/400 the buttons are 44 px tall and inside the table; keyboard order is request link › Send › Edit amount… › Don't send…; axe clean on the page and the Edit dialog at 400; Escape returns focus to Edit amount…. First paint is correct (`useState` reads `matchMedia` at once; Tailwind 4's `md` is 48rem, matching the hook). Open: I1.
* QA-872: fixed. Note and Saved by readable at 375/400/700; the 1440 row shows the note once, in its column; axe clean at every width.
* QA-282: fixed. At 1024 the name button is 435 to 616 px wide, at most two lines, no overlap; at 1440 every row is one line (nothing lost); 375/400 no overlap, axe clean, Enter expands a form.

## Left-open rows and QA-1115
* The seven rows' files exist where the body says (`runtime/team.tsx`, `components/frame.tsx`, `runtime/filing-changes.tsx`, `runtime/stages.tsx`, `components/ui/controls.tsx` + `lib/api.ts`, `pages/review-items.tsx`, `pages/library.tsx`). I could not confirm the named open PRs touch them: GitHub reads were not permitted in this session. If they do, skipping them as the Lead asked is a sound reason, not a finding.
* QA-1115 as a question: sound. `pages/combination.tsx:123` wraps on purpose (K13 break M1), and QA-1115 cites EXPERIENCE §2.2 for one scrolling row: two written rules disagree, so the Lead rules; not the builder's to settle. P1 is evidence for the same ruling.

## Journey test (reviewer role; one score for this check)
Journeys: (1) Billing person, Send statement at 375/400, read each Balance; (2) Owner, client's Trust requests with a prepared
deposit request at 375/400/1024/1440: see and reach Send, Edit amount…, Don't send… by mouse and keyboard; (3) error: Send
refused (no trust details) at 400; (4) recovery: resize/rotate with Edit amount or Don't send open; (5) Owner, Saved checks
with a CAD 20.00 difference and note at 375/400/700/1440; (6) author, Visitor visa › Preview › Studio view › Forms and coverage
at 375/400/1024/1440. Data underneath: the refused Send left the request `none:false` (no number, not sent); suites check the rest.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | All six journeys done at every width |
| Next step obvious | 1 | Actions sit under the request on a phone |
| Plain words | 1 | "Note: …", "Saved by …" read plainly |
| Feedback and state | ½ | I1: dialog closes, focus to body |
| Correct data | 1 | Refused Send stored nothing; suites read the DB |
| Error recovery | ½ | I1: the refusal notice vanishes on a width change |
| Accessibility and screen sizes | ½ | axe 0 at 375/400/1024/1440, order right; I1 at zoom/rotate; N1 |
| Speed | ½ | No wait over 1 s seen; LCP/CLS not measured (JOURNEY_STRICT not run) |
| Visual quality | 1 | Screenshots at 375/400/1024/1440 tidy, no overlap |
| Trust and sources | 1 | Sample labels kept; no AI on these screens |

**Score 8/10, pass (no 0).** Raise it: fix I1 (feedback, recovery, accessibility), then N1.
Not tested: a real screen reader; an intended user's unaided walk (D17/D20 stay with the founder); real device rotation (simulated by viewport resize).

## Verdict
Changes: fix I1 with a failing resize test first. Not a Block: the approach to the four rows is right and the suites are green.

Important findings:
* I1 `web/src/modules/client-money/trust/party.tsx:111,117` (hook at `:81`): an Owner on a phone opens Edit amount, types, rotates to landscape: the dialog closes unasked, the amount is lost and focus goes to the page body.

Reviewer: Changes 1c201a4ebdd7b4156bc81ec688e55fb82a359fd5

# Round 2 (diff only, `git diff 1c201a4eb..db7810e0a`, P-277)

Head db7810e0a247c5fcacca1473a6192a7e88bfe1ba. **0 Important, 0 Nit, 0 Pre-existing (new)**. Fresh copies `rv7` on :4476 (build checked as round 2's; stopped after).
* `check_fo7s3r_trust_request_list_browser.ts`: 22/22, including the new line "FO-7s3r QA-846 review I1" (`kept1024: true, kept400: true`).
* `check_s7_preview_forms_row_browser.cjs` (own fresh copy): 4/4; the 1440 line now uses `.every` with one line per name.

**I1: fixed at the root.** `party.tsx` drops `useWide` and the Actions column; one `PreparedActions` sits under the request at
every width (`data-request-actions`), so a width change remounts nothing. My round-1 walk re-run on round 2:
* 400 → 1024 px with Edit amount… open and 1500.00 typed: dialog open, value kept, focus in the input.
* 1024 → 400 px with Don't send… open and a reason typed: the same.
* Send refused at 400 px, then 1024 px: the "Not sent" notice stays (`before=1 after=1`); the request stays unsent with no number.
* One set at 375/400/1024/1440; keyboard order request link › Send › Edit amount… › Don't send…; axe 0 serious or critical at all four widths and in the Edit dialog at 400.
* 1440 without the Actions column reads well: Request, Status, Amount, Estimated tax, Total due and Paid all show, with the three buttons under the request (screenshot `trust-1440.png`, scratchpad). At 1024 Don't send… wraps to a second line under Send, which is tidy.
The new test line covers the Edit dialog; the refusal and Don't send cases are covered by the same structural change (walked above).

**N2: fixed** (`check_s7_preview_forms_row_browser.cjs:43`). **N1: answered**: the padding is `Table`'s in `components/ui/controls.tsx`, which open PRs hold. That's an acceptable reason for a Nit.
**P1, P2: answered**, each tied to the PR's Questions 1 and 2 for the tech lead. Fine.
The round-2 diff also commits the round-1 report unchanged. An untracked `claude-screens-narrow-widths-s7.break.md` in the worktree is not part of this head and was not reviewed.
Journey score after round 2: feedback and state, error recovery, and accessibility and screen sizes go from ½ to 1. Speed stays ½ (not measured), so the score is **9.5/10**.

Reviewer: Approve db7810e0a247c5fcacca1473a6192a7e88bfe1ba

# Fresh reviewer (whole head)

Head d2cc5be550081d32f1b8d8beff98505c4f1b09ce, whole diff `git diff origin/main...HEAD` (REVIEW.md §6: a fresh reviewer after the round limit, no earlier round on this PR). **1 Important, 0 Nit, 0 Pre-existing (new)**.
Fresh isolated copies `rv8a`–`rv8d` on :4495–:4498 (AI_LIVE=off, PLATFORM_IDENTITY=local; all stopped after; never :4400), one suite per copy:
* `check_fo7s5_statements_browser.ts` 33/33 · `check_fo7s3r_trust_request_list_browser.ts` 23/23 · `check_fo7m_monthly_check_browser.ts` 21/21 · `check_s7_preview_forms_row_browser.cjs` 4/4: exit 0 each.
* My own walk: Send statement at 375/400/640/1024/1440 px (Balance in view at 400 and up, Date column folded below 640, page never scrolls sideways; 375 px is round 1's N1, 5–6 px, not raised again). Monthly check › Saved checks at 375 and 1024 px (note and saved-by under the date, Difference in view with the 200-character note).

What holds: the trust-request actions are one instance under the request (round 1 I1 fixed at the root); the reference alone breaks anywhere and Entry's words wrap at spaces (breaker M2); the narrow note and saved-by break inside their cell (breaker m4); the preview name button keeps 16rem (QA-282). Each new test line fails on the code it replaces (PR body's mutation runs; the logic of each line matches).

## Important
**F1. Breaker m5's "one day format" is false in September, and its test fails every September** (bug class: locale date format, calendar-dependent test). `web/src/modules/client-money/monthly-check/page.tsx:145` formats the saved-by day with `toLocaleDateString("en-GB", { month: "short" })`, while the row's date uses `day()` (`invoices/contract.ts:67`, fixed "Sep"). Current ICU (Node 78.3 and Playwright's Chromium) writes en-GB September as "Sept": with a September saved-at the narrow row reads "30 Nov 2026 … Saved by Elena Marchetti, 30 Sept 2026" (walk on rv8c, response's `savedAt` set to 2026-09-30). The suite saves with today's date, so `tests/check_fo7m_monthly_check_browser.ts:198` (`/[A-Z][a-z]{2} \d{4}$/`) fails on any run in September: a gate suite that breaks on its own one month a year. Root cause, not symptom: two formatters for one day format. Fix: use the page's own `day()` on the local calendar day, e.g. `day(new Date(c.savedAt).toLocaleDateString("en-CA"))` (en-CA gives YYYY-MM-DD), and make the test line check a September saved-at (route the history response, or compare with `day()`'s output) so it fails on today's line.

Already raised, not repeated: N1 (375 px statement 6 px), P2 and Question 2 (the wide Saved by column, `page.tsx:150`, still reads "Sep 30, 2026" in en-CA while the narrow line now reads "30 Sep 2026": the same value two ways by width; it belongs to the date-part row).

## Journey score (reviewer, this head): 9/10, pass
Task completed 1 · next step obvious 1 · plain words 1 · feedback and state 1 · correct data 1 (suites read the database) · error recovery 1 · accessibility and screen sizes 1 (suites' axe lines 0 serious/critical at their widths; no page sideways scroll at any width tried) · speed ½ (no wait over 1 s seen; LCP/CLS not measured) · visual quality ½ (F1: two spellings of one month on one row in September; at 375 px "Saved by …" takes four to five lines in a 100 px cell, readable) · trust and sources 1 (Sample banner kept; no AI here).
Not tested: a real screen reader, real device rotation (viewport resize only), an intended user's unaided walk (D17/D20 with the founder).

Fresh reviewer: Changes d2cc5be550081d32f1b8d8beff98505c4f1b09ce

# Fresh reviewer, round 2 (diff only, `git diff d2cc5be550..804298ebab`)

Head 804298ebab7adc88137374d11ae303a68113aa25. **0 Important, 0 Nit, 0 Pre-existing (new)**.
* **F1: fixed at the root.** `monthly-check/page.tsx:145` now formats with the page's own `day()` on the browser's local calendar day (`toLocaleDateString("en-CA")` gives YYYY-MM-DD), so the row's date and the saved-by date come from one formatter.
* New line "FO-7m QA-872 fresh review F1" routes the history answer to a 30 Sep 12:00Z saved-at and expects ", 30 Sep 2026". The builder's mutation run (21/22 on d2cc5be550's `page.tsx`, only this line failing with "Sept") matches what I saw in round 1.
* `check_fo7m_monthly_check_browser.ts` on fresh copy `rv8e` :4499 (stopped after): 22/22, exit 0. F1 line: "Saved by Elena Marchetti, 30 Sep 2026".
* The rest of the diff is the PR body's answer and my round-1 section, committed unchanged.
Journey score: visual quality goes from ½ to 1 (one month spelling). **9.5/10.**

Fresh reviewer: Approve 804298ebab7adc88137374d11ae303a68113aa25
