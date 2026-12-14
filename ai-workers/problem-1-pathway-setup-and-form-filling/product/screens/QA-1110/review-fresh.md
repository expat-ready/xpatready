# QA-1110 / QA-1123: fresh reviewer (REVIEW.md §6), PR #6883 at 92cb46b051de4fb673d547519c53e42b2aa50ab6

**0 Important, 2 Nit, 1 Pre-existing**

This review covers the whole head, `git diff origin/main...HEAD` (105 files). I formed this view without reading the earlier rounds in `review.md`.
Ask: put every type size on the team scale of 12/14/16/18/24 px (EXPERIENCE §1 [M] "type scale"; BIC-19 "at most three
type sizes per panel, all from the team scale"; P-1012 (1)). A check must fail on any off-scale size. The PR may touch only type sizes and must not overlap #6833.

## What I checked
* **(a) Only type sizes change in web/src.** I paired the 362 removed lines with the 362 added lines after normalising every
  `text-[10|11|12|13px]` and `text-xs|sm|base|lg|xl|2xl` class. Every pair is identical except the 5 lines of
  `modules/front-office/embed/form-embed.js`, and those change only `font-size` values (1.25→1.125rem, .9/.85→.875rem,
  .8→.75rem). There are 53 `text-xl` changes. 50 are h1s and 2 are stat values (`components/ui/controls.tsx:185`, `message-many-results-page.tsx`), all to `text-2xl`. One h2 (`front-door-page.tsx` `#door-try`) goes to `text-lg`. Nothing else changes.
* **(b) No overlap with #6833** (open, head 68c9a98434). The two PRs share `runtime/checklist.tsx` and `runtime/release-update.tsx`.
  The hunks are apart: checklist has ours at 96–291 and #6833's at 11 and 309–320; release-update has #6833's at 52–59 and ours from 69.
  `git merge-tree --write-tree HEAD <#6833 head>` merges clean (e99f8559). `type-scale.mjs` passes on that merged
  tree and on the merge with origin/main e57e8e959a (tree 0abac6c6).
* **(c) Soundness, tried both ways.** I ran a 30-case probe against `offScale()`:
  * Caught: `fontSize: "13PX"`, `13 as const` (unreadable), `Object.assign(el.style,{fontSize})`, a conditional fontSize, an off-scale size inside `@media`, `font-size: var(--x)`, `text-[1.0625rem]`, `text-[length:var(--er-font-size-sm)]` and `1em`.
  * No false fails on colours (`text-[hsl(var(--a))]`, `color-mix(...)`, `text-white/80`, `text-[#fff]/80`), on `text-ellipsis|wrap|balance|left|nowrap|pretty`, on a regex literal, or on `scale-90`.
  * A dynamic `` `text-${s}` `` passes silently. Tailwind can draw that only if the full class appears literally somewhere it scans, and the check would catch that literal, so this is not a real gap.
  * One harmless false fail: a URL string `"/docs/text-xl"`.
  * Real misses, none present in web/src today: see Nit 1.
* **(d) Exit codes,** run from `prototype/studio`: `node tools/type-scale.mjs` gave **exit 0** (PASS, 12/14/16/18/24). `npx tsx tests/check_pl10_tokens.ts` gave **exit 0, 70 passed, 0 failed**, including the copy-based fail case (exit 1 on `text-[13px]`, naming file and line). The check runs in CI as part of the full suite set in every merge-queue batch.
* **(e) Layout.** I used the builder's screenshots (case, terms at 1440) plus my own isolated copy `fr_type` on :4492 (configured sample, AI_LIVE=off; stopped). I checked at 1440 and 375 px: the case page as Case officer (user-O), /content (user-A), /trust (signed out) and /platform/terms (Owner user-R, staff session).
  * No sideways scroll on any page.
  * No clipped text: I looked for elements with overflow not visible whose scroll size exceeds their client size, excluding ellipsis.
  * No page errors.
  * Computed sizes are only 12/14/16/18/24 (the case page draws 12 ×749, 14 ×2023, 16 ×18, 18 ×12, 24 ×1).
  * The 24 px h1 wraps cleanly at 375 (`case-375-top.png`).
  * The combination overview's 24 px stat values do not overflow at 375/1024/1440. The value "0 rules · 0 checks" wraps to two lines at 375 and 1024, as it already must at 20 px in a 132–145 px cell.
  * /content's truncated combination labels use designed `text-overflow: ellipsis`.
  * **Not rendered:** the embed widget page. Its sheet changes size by at most ±1.6 px per rule and keeps rem units, and the builder's fo4b embed suite ran 45/45. Layout risk is low, but I did not see it.

## Findings
1. **Nit (check misses a code form; bug class "pattern gap").** `tools/type-scale.mjs:84-90` and the CSS regexes at `:62-63`.
   * Not found: `el.style["fontSize"] = "13px"` (element access, not property access); `font-size="11"` in an SVG or HTML markup string; an upper-case CSS property (`FONT-SIZE: 13px`); and `"text-xl,text-sm"` (`,` is missing from NAMED's lookahead at `:30`).
   * No instance exists today.
   * Fix: handle `ElementAccessExpression` alongside `PropertyAccessExpression`; add `font-size\s*=\s*["']?` to the CSS scan; add the `i` flag; add `,` to the lookahead. Add one fail case each in §6.
2. **Nit (claim wording).** The PR body (`qa/reviews/claude-youthful-cerf-79e23g.pr-body.md`, "What and why" third bullet) says the check reads "literals and JSX text". The tool header (`type-scale.mjs:8`) and the test (`check_pl10_tokens.ts` "a sentence naming text-xl") say JSX text is deliberately **not** read.
   * Fix: "string and template literals (not JSX text)".
3. **Pre-existing (off-scale size from an element default; check reads classes only).** `web/src/modules/front-door/front-door-page.tsx:39`: a bare `<sup>` footnote marker gets Tailwind preflight's `font-size: 75%`, which draws 10.5 px inside `text-sm`.
   * A code-only check cannot see element defaults. It is the only bare `<small>/<sub>/<sup>` in web/src.
   * Log for a later row: give it `text-xs`, or have the check flag bare `small`/`sub`/`sup`.

## Questions (left-out work, P-582)
* The embed widget at 375 px was not walked by a reviewer. The builder's 375 px re-shoots are also not in the PR; the PR body itself says so.

## Journey test (reviewer role; the one score for this check)
The caller allowed one file, so the journey report is here instead of a separate `journey-test-*.md`.

Journeys run:
* (1) Case officer opens a family case and reads the overview at 1440 and 375.
* (2) Configuration author opens /content and a combination's overview (stat cards) at 375/1024/1440.
* (3) A signed-out visitor reads /trust.
* (4) The Owner reviews /platform/terms with a staff session.

All loaded with no page errors, no sideways scroll and no clipped text.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | all four pages render their content |
| Next step obvious | 1 | unchanged; "Hand to Client A", "Continue as Case officer" visible |
| Plain words | 1 | no wording changed |
| Feedback and state | 1 | status chips still legible at 12 px, nowrap, no overflow |
| Correct data | 1 | no data path touched (diff is classes only) |
| Error recovery | ½ | not exercised: unchanged by this diff |
| Accessibility and screen sizes | 1 | 375/1024/1440 no sideways scroll; smallest text now 12 px (was 10–11) |
| Speed | ½ | not timed against §9 budgets |
| Visual quality | 1 | one scale; headings 24, h2 18; screenshots clean |
| Trust and sources | 1 | Sample banner and "Wording Sample. Unconfirmed: no counsel." intact |

**Score 9/10, pass** (no 0). Not tested: a real screen reader, 200 % zoom, the embed widget rendered, and an intended user's unaided walk (D17/D20 stay with the founder).

Fresh reviewer: Approve 92cb46b051de4fb673d547519c53e42b2aa50ab6

## Round after fresh Approve (CI fix)
**0 Important, 2 Nit, 1 Pre-existing**

Diff only (REVIEW.md §6, a push after Approve): `git diff 9cb58cb983..9213717c9a` (3 lines in 2 files). The later commit ce8c5ef67e changes only records (`qa/reviews/…pr-body.md`, `…pr-comments.md`), which I did not review.

### What I checked
* **(1) Minimal, and within the scope rule.** The change adds two utilities and changes no size. `web/src/pages/library.tsx:39-40` adds `[overflow-wrap:anywhere]` to both `SourceNote` branches. `web/src/pages/library-forms.tsx:176` adds `className="whitespace-normal"` to the row status Pill. `Pill` (`components/ui/controls.tsx:167`) merges with `cn()`, so `whitespace-normal` replaces the base `whitespace-nowrap`. Neither file is in #6833 (that PR touches `runtime/checklist.tsx` and `runtime/release-update.tsx`).
* **(2) The three suites,** each on a fresh isolated copy `rv3` on :4496 (Postgres started with `cloud-setup.sh`; port 4400 not used):
  * `check_c119_library_items_browser.cjs` gave **exit 0, 30 passed, 0 failed** ("Fields has no sideways scroll" at 1024).
  * `check_s6_library_pages_browser.cjs` gave **exit 0, 37 PASS, 0 FAIL**.
  * `check_forms_s4_library_browser.cjs` gave **exit 0, 114 passed, 0 failed** ("at 1024 px with every sample row, the table fits … 750,750").
* **(3) Readability.** I loaded the sample (`/demo/load`) as user-A, with Playwright `launchOptions({headless:true})`, on /library/fields and /library/forms at 1024 and 1440. I compared the head with the same page after a style override that undoes the diff.
  * Both tables are 750/750 at 1024 and 1166/1166 at 1440, with no page sideways scroll.
  * Nothing clips. The only elements whose content is wider than their box are `sr-only`.
  * The status Pill stays 12 px. "No file yet" is drawn on two lines (52×38 px) and is legible.
  * The source-note prose wraps at words, with one mid-word break in the sample at 1024 ("…e/State/Terr|itory", a slash-joined token).
  * The cost is width, in Nit 4 and Nit 5.
* **(4) Other overflow at 1024 with longer data.** Each page has one table.
  * Fields: a long PDF id in the source note no longer widens the table (I injected `form1[0].Page1[0]…Province_State_Territory[0]`: still 750). An unbroken token in the Field or Asked-in cell would still widen it (injected: 1144). Real labels are human words, so I raise no finding.
  * Forms: real data overflows. See Pre-existing 6.

### Findings (numbered on from the fresh review)
4. **Nit (min-content collapse; bug class "wrap rule widens the blast").** At `web/src/pages/library.tsx:39-40`, `overflow-wrap:anywhere` also drops the note's min-content width. The auto table layout then takes width from Meaning on every row.
   * At 1024 with the sample, the Meaning column goes from 189 to 141 px, and Forms and Asked in widen.
   * The "Has held government position" row grows from about 310 to 470 px tall, with roughly 20 characters per line of Meaning prose.
   * No standard sets a line length, the prose still wraps at words and nothing clips, so this is a Nit.
   * Fix: give the Meaning cell a floor (for example `min-w-44`), or apply `anywhere` only to the quoted field id.
5. **Nit (rule applied at every width).** At `web/src/pages/library-forms.tsx:176`, `whitespace-normal` also applies at 1440, where there is room. The Status column goes from 96 to 76 px, and "No file yet" splits over two lines.
   * Fix: `whitespace-normal xl:whitespace-nowrap`.
6. **Pre-existing (nowrap chip in a narrow column; bug class "test data narrower than real data").** This is on the same `library-forms.tsx:176` line. The sibling lifecycle Pills ("Retire returned", "Deletion waiting", "… approved") keep `whitespace-nowrap`, and that row's Withdraw action is wider.
   * Real case on the copy: retire of Guide 5256 asked by user-A (201) gives a Forms table of 783 px in the 750 box at 1024. After user-B returns it (201), the table is **791 px**: Status 124 px, Actions 209 px, and the ⋯ is pushed out of view.
   * With 11 px chips and nowrap restored, it is still 772. It predates this PR. The PR's 11→12 px step adds about 19 px.
   * This round's fix addresses the symptom the CI data hit, not the root cause (nowrap chips in a narrow column).
   * Log for a later row: `whitespace-normal` on the lifecycle Pills too, plus a 1024 px check with one returned-lifecycle row in `check_forms_s4_library_browser.cjs`.

### Journey test (reviewer role; diff-scoped)
Journey run: Configuration author (user-A) opens Shared library › Fields and › Forms at 1024 and 1440, reads a long-source field row and a no-file form row, then a form with a returned retire request.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | both lists render all rows (164 fields, 22 forms) |
| Next step obvious | 1 | Edit / Retire / Withdraw visible on the rows walked |
| Plain words | 1 | no wording changed |
| Feedback and state | 1 | status pill legible at 12 px on two lines |
| Correct data | 1 | classes only; no data path touched |
| Error recovery | ½ | the returned request offers Withdraw; Send again not walked |
| Accessibility and screen sizes | ½ | sample fits at 1024/1440; a returned-lifecycle row scrolls sideways at 1024 (item 6) |
| Speed | ½ | not timed against §9 budgets |
| Visual quality | ½ | narrower Meaning column at 1024, split pill at 1440 (items 4, 5) |
| Trust and sources | 1 | source line never blank; "No source recorded" kept |

**Score 8/10, pass** (no 0). Not tested: a screen reader, 200 % zoom, 375 px.

Verdict: no open Important. Items 4 and 5 are optional, and item 6 goes to a later row.

Reviewer: Approve ce8c5ef67e18560cbf0a235cbb132a85fdc43f13
