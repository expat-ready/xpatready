# Review: copy batch C-1 "Shell and menu words" (PR #7616, R1.80 UI-SHELL-POLISH), round 1

Fresh, independent reviewer; did not build it. Head `e33cba20e5232e9a8127f90c1c4852a6ddbc1784`, `git diff origin/main...HEAD`
(merge base `3da16001`). Sources: `copy-audit.md` §3a rows 1-32, §4, §5 row C-1; `concept.md`; root `REVIEW.md`; the PR body
(tech lead's answers 1-4 taken as settled: row 10 to C-3, held files and unlisted files to C-1b, prospect number to C-5).
Live AI off, US$0, :4400 never used.

**2 Important, 3 Nit, 0 Pre-existing**

## What was checked
* **Words vs the audit:** all 15 built rows (1, 5, 6, 8, 9, 18, 19, 25-32) read exactly the audit's proposed words, row 31's
  closing full stop included. Row 12 correctly unchanged. Nothing but strings, comments, one test-hook attribute and tests changed.
* **Row 6:** the path left the visible `<code>` and sits on `data-raise-page={page}` on the line. The ticket still sends it
  (`help-button.tsx:28`, `form.set("page", page)`, unchanged). The two readers (`check_pf18s_help_browser.ts:84, 90`,
  `journeys/j_93.ts:181`) now read the attribute; `j_93` still compares it with the stored `platform_support_ticket.page`.
  No other reader of `data-raise-page` / `data-raise-page-line` in `tests/` or `web/src`.
* **New test:** `npx tsx tests/check_copy_c1_shell_words.ts` on head: 17/17, exit 0. Against main's 8 web files (copied
  into a scratch tree outside the repository): 0/17, exit 1. Every changed string has a line that fails on main.
* **Done when grep** on the 8 changed web files: only `error-page.tsx:19`, `not-found-page.tsx:2` and `not-found-page.tsx:24`
  ("Go to your home"), the three the PR body keeps under answer 2. Matches the body.
* **Old-word grep over `tests/` and `web/src`:** the remaining hits are in held or unlisted files (named for C-1b), comments,
  or by-`href`/`data-` locators that do not depend on the words. Two consequences of the new words are not covered: I1, I2.
* **Browser suites:** not run (need an isolated copy with PostgreSQL on a builder port; not attempted in this review).
  Journey score: out of scope for a words-only PR; the app was not run, so no score.

## Important
**I1. Tests outside the updated eight break: the outside not-found page now says "Page not found" twice.**
`web/src/components/not-found-page.tsx:33` (row 25) puts "Page not found" in the where-line as a visible `<span>`
(`components/frame.tsx:82`), beside the `<h1>` "Page not found". The PR saw this and rescoped `check_ir12_front_door_browser.ts:183`
to `[data-not-found]`, but three suites that count the words on the same page (`/new`, `/extension` are neither Content nor
staff addresses, so `App.tsx:89` renders `NotFoundPage`) were not updated and will now count 2:
`tests/check_screen01_browser.cjs:362` and `tests/check_w1_start_setup_browser.cjs:191` (`getByText("Page not found").count() === 1`;
both in the full suite set, neither quarantined in `product/tools/run-suites.sh:146`) and `tests/qa/check_qa_am_1027.cjs:205`.
The body's Risk line ("the grep over `tests/` found only the eight") only searched for old words, not new duplicates.
Bug class: test not updated / count drift. Fix: scope each count to the notice (`[data-not-found] h1` or
`getByRole("heading", { name: "Page not found" })`), as done in `check_ir12`, and add them to the body's list.

**I2. Three "no error on the page" guards go hollow: they look for "Something went wrong", which rows 26-27 remove.**
The route boundary and the tab error page were the source of that text on a failed page; they now say "This page could not be
shown" / "This page did not load". These guards then pass even when the page fails:
`tests/journeys/j_97.ts:127`, `tests/check_pl11_a11y.ts:140`, `tests/qa/check_qa_r152_walk.ts:109` (a file this PR already edits).
Bug class: weakened check (test proves nothing). Fix: test the markers instead of the words, e.g.
`[data-route-error], [data-error-page]` count is 0 (or match "This page did not load"), in all three.

## Nit
* **N1.** Menu and page now disagree (C7, one name): menu "Unmatched emails" vs the page's title `mailbox/contract.ts:66`
  ("Unmatched"); menu "My licence" vs the crumb `account/licence-page.tsx:50` ("Licence"). Outside the audit's C-1 rows; name
  them under C-1b in the body. Bug class: name drift.
* **N2.** `tests/check_pf18s_help_browser.ts:91` ("the query and fragment never reach the panel") reads `panelText`, which no
  longer holds the path at all, so it passes whatever the attribute holds; line 90's exact `=== "/account/licence"` carries the
  rule. Make line 91 read the attribute too. Bug class: test proves nothing.
* **N3.** Stale descriptions of the old words: `journeys/j_102.ts:19` ("Matched: File number"), `journeys/j_98.ts:89`
  ("…company or file"), `journeys/j_93.ts:200, 223` ("Help & support"). Comment/label text only. (`check_bk384_names_browser.ts:170`
  "Staff home" is in a held file; leave for C-1b.)

## Questions for the tech lead
* Row 25 reverses BK-3's earlier choice (main's comment: the line names the place "without repeating the notice's 'Page not
  found'"; `check_bk3_frame_browser.cjs:97` still states that rule for Content and case not-found pages, which keep "No such
  page" from `where.ts` until C-1b). Confirm the outside page may now say it twice, and that C-1b aligns `where.ts` and BK-3's rule.

Reviewer: Changes e33cba20e5232e9a8127f90c1c4852a6ddbc1784
Verdict: Block

## Round 2 (diff only: `git diff e33cba20..01a3132a`, head `01a3132ae28240d96e4275a14e1af2146c3a66fb`)

**0 Important, 1 Nit, 0 Pre-existing**

* `npx tsx tests/check_copy_c1_shell_words.ts` on 01a3132a: 17/17 passed. No web file changed in this diff; only tests and the PR body.
* **I1 fixed.** `check_screen01_browser.cjs:362`, `check_w1_start_setup_browser.cjs:191` and `qa/check_qa_am_1027.cjs:205`
  now count `getByRole("heading", { name: "Page not found" })`. The where-line crumb is a `<span>`, not a heading, so the count
  stays 1 on head and still fails when the page is missing.
* **I2 fixed.** `journeys/j_97.ts:127`, `check_pl11_a11y.ts:140` and `qa/check_qa_r152_walk.ts:109` check that
  `[data-route-error], [data-error-page]` are absent. Both markers reach the DOM: `route-boundary.tsx:72` passes
  `data-route-error` to `ErrorState`, which spreads `...props` onto its `<div>` (`ui/error-state.tsx:21-33`); `error-page.tsx:14`
  sets `data-error-page` on its `<main>`.
* **N1 noted** in the body under C-1b (`mailbox/contract.ts:66`, `account/licence-page.tsx:50-51`), and the BK-3 question is there too.
* **N2 fixed.** `check_pf18s_help_browser.ts:91` now also tests the `data-raise-page` value, so it can fail.
* **N3 fixed.** `j_102.ts:19`, `j_98.ts:89` and `j_93.ts:200, 223` name the new words.

### Nit
* **R2-N1.** The three I2 guards replaced the words check with the markers, not added the markers to it.
  `web/src` still has 23 "Something went wrong" strings (in-page notices that C-3 removes later), which `j_97.ts:127`,
  `check_pl11_a11y.ts:140` and `check_qa_r152_walk.ts:109` used to catch and now do not. Bug class: narrowed check.
  Fix, optional: `markers === 0 && !/Something went wrong/.test(text)` until C-3 lands.

Reviewer: Approve 01a3132ae28240d96e4275a14e1af2146c3a66fb
Verdict: Approve
