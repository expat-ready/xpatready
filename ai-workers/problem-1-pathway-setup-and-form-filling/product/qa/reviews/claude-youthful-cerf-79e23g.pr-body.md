**QA-1110 and QA-1123 (screens lane; one Major counted once app-wide under P-1012 (1) and its extension): every type size in the app is on the team scale, and a check fails on any size off it.** No migration, no shared contract, no schema, no money or permission change. Touches only type sizes in `web/src` (Tailwind classes, and the embed widget's own sheet), plus the new check and its test.

## Explainer
What changed: every text in the web app now draws at one of the team scale's five sizes (12, 14, 16, 18, 24 px; `web/src/styles/tokens.tokens.json` scale.font-size). Status chips were 11 px and are now 12 px (`text-xs`). Secondary lines were 13 px and are now 14 px (`text-sm`): the case page's overview and readiness lines, Programs' "✓ Live · Next release…", the questionnaire's "Part n of N" and "✓ Saved", and 987 texts on the case page. Page headings were 20 px and are now 24 px (`text-2xl`, the size 117 other h1s already use): Terms, Profile, the sign page and 47 others. Stat-tile values are also 24 px. The embeddable sign-up form's own sheet (`form-embed.js`) is moved onto the scale too. A new check, `tools/type-scale.mjs`, reads the scale from the token file and fails on any size off it. It runs in the existing `check_pl10_tokens.ts`.
Why: EXPERIENCE §1 [M] ("type scale … keep one look") and §6 BIC-19 ("at most three type sizes per panel, all from the team scale"). qa's QA-1110 (lane 1) and QA-1123 (lane 2) found 11, 13 and 20 px on every scored screen. Under P-1012 they count once, app-wide, so PL-20, PL-16b, PL-1, PL-5, PL-14 and PL-10 count once this merges.
What could break: line wraps. 13 → 14 px makes secondary lines about 8 % wider, and 20 → 24 px headings are taller. At 1440 px the six screens qa named keep their layout (screenshots below). The 375 px layouts were not re-shot here; the reviewer walks them.

## What and why
* 85 files in `web/src`: `text-[10px]`, `text-[11px]` and `text-[12px]` → `text-xs` (12 px; `text-[12px]` was already 12 px and was a one-off value). `text-[13px]` → `text-sm` (14). `text-xl` (20 px) → `text-2xl` (24) on 50 h1s and 2 stat values, and → `text-lg` (18) on the one h2 (`front-door-page.tsx:47`). 13 rounds up, not down: body text is 14 px, so these lines merge into body size rather than becoming 12 px fine print. That also gives fewer sizes per panel (BIC-19).
* `modules/front-office/embed/form-embed.js` (the widget firms paste on their site, a shadow-DOM sheet in a string; found by the check after round 2): h2 1.25rem → 1.125rem (18 px, the h2 rule above), .9rem and .85rem → .875rem (14), .8rem → .75rem (12). The units stay rem.
* `tools/type-scale.mjs` (new; `type-scale.d.mts` gives its types): it reads code only (string and template literals through the TypeScript parser, never JSX text a person reads; CSS without comments), as `count-hex.mjs` does. It fails, naming file and line, on any of these:
  * A Tailwind size off the scale (`text-xl`, `text-3xl`…), with any variant or `!`.
  * Any arbitrary `text-[…]`/`text-(…)` that is not a colour (px, rem, vw, pt, %, `calc()`, `clamp()`, keywords, `length:`).
  * CSS `font-size`, `font:` shorthand or `@apply` off the scale, in a sheet or in a code string.
  * A sheet that defines a `--text-*` size, or `--er-font-size-*` outside the generated `tokens.css`.
  * In code: a `fontSize` off the scale (object key, quoted or computed key, shorthand, default, JSX attribute, `style.fontSize =`, `setProperty`) or a `font` shorthand off it.

  A size it cannot read (a variable) fails too. Scale tokens, `inherit` and `!important` on a scale size pass. It has no baseline: zero is the only pass.
* `tests/check_pl10_tokens.ts` §6: the check passes on `web/src`. The scale it reads is the token file's. Fail cases cover 11, 13 and 12 px written as one-offs, a rem one-off, `text-xl`, an inline `fontSize: 13`, and a CSS `font-size: 13px`. On-scale classes, colour one-offs and comments are not counted. On a copy, the check passes with `text-sm` and exits 1 with `text-[13px]`, naming file and line.
* `product/screens/QA-1110/`: before and after screenshots at 1440 px, plus `type-sizes.md` with the computed sizes per page. The screenshots are force-added, as `screens/PL-22a/design/early-look/` was.

## Plan
1. Duplicate check (below). 2. Sweep the classes. 3. Write the check with fail cases. 4. Fail on main, then a mutation test. 5. Take screenshots and measure computed sizes on main and on the branch. 6. Run the scored screens' own suites on fresh copies. 7. Reviewer; no breaker (no money, permission or schema change).

## Done when; stop after 3 tries
From the ask: a check fails on any off-scale size and passes here; the screenshots are in the PR; the reviewer approves. Stop after 3 tries.
* `node studio/tools/type-scale.mjs`: **exit 0** on this branch. On main (e57e8e959a) it gives **FAIL, 362 type sizes off the scale** (231 × 13 px, 43 × 11 px, 33 × 12 px one-offs, 2 × 10 px, 53 × `text-xl`).
* `check_pl10_tokens.ts`: **70 passed, 0 failed, exit 0** (57 before, plus 13 QA-1110 lines, each form the two review rounds raised has a fail case).
* Screenshots: below. Reviewer: round 1 Changes, round 2 Block (all findings fixed), then the fresh reviewer's whole-head review: **Approve 92cb46b051**.

Mutation 2: the JSX-attribute rule removed from `type-scale.mjs` → "QA-1110 6 fail case: a font size in code is found as a JSX attribute…" FAILS (67/1); restored.
Mutation: one `text-sm` in `components/ui/controls.tsx` put back to `text-[13px]` → "QA-1110 6: type-scale.mjs passes…" FAILS ("web/src/components/ui/controls.tsx:43 text-[13px] (a one-off size, 13 px)"), exit 1; restored.

## Screenshots (1440 px, 2x; isolated copy, configured checkpoint; main = the same copy with main's `web/src`)
Computed sizes of visible text, from `product/screens/QA-1110/type-sizes.md`:

| Page | main: off the scale | this branch |
|---|---|---|
| /trust | 11 px ×11 | 12, 14, 18, 24 only |
| /platform/terms (Owner) | 11 px ×1, 20 px h1 | 12, 14, 16, 24 only |
| /account (Owner) | 11 px ×1, 20 px h1 | 12, 14, 16, 24 only |
| /content | 11 px ×5, 13 px ×21 | 12, 14, 16, 24 only |
| /programs | 20 px h1 | 12, 14, 24 only |
| /cases/<SAMPLE-VV-FAMILY-1> (Case officer) | 11 px ×256, 13 px ×1809 | 12, 14, 16, 18, 24 only |

Before / after files: `product/screens/QA-1110/shots/{trust,terms,account,content,programs,case}-{before,after}-1440.png`.

| main (before) | this branch (after) |
|---|---|
| ![case before](https://raw.githubusercontent.com/expat-ready/xpatready/92cb46b051de4fb673d547519c53e42b2aa50ab6/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/QA-1110/shots/case-before-1440.png) | ![case after](https://raw.githubusercontent.com/expat-ready/xpatready/92cb46b051de4fb673d547519c53e42b2aa50ab6/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/QA-1110/shots/case-after-1440.png) |
| ![content before](https://raw.githubusercontent.com/expat-ready/xpatready/92cb46b051de4fb673d547519c53e42b2aa50ab6/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/QA-1110/shots/content-before-1440.png) | ![content after](https://raw.githubusercontent.com/expat-ready/xpatready/92cb46b051de4fb673d547519c53e42b2aa50ab6/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/QA-1110/shots/content-after-1440.png) |
| ![terms before](https://raw.githubusercontent.com/expat-ready/xpatready/92cb46b051de4fb673d547519c53e42b2aa50ab6/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/QA-1110/shots/terms-before-1440.png) | ![terms after](https://raw.githubusercontent.com/expat-ready/xpatready/92cb46b051de4fb673d547519c53e42b2aa50ab6/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/QA-1110/shots/terms-after-1440.png) |
| ![trust before](https://raw.githubusercontent.com/expat-ready/xpatready/92cb46b051de4fb673d547519c53e42b2aa50ab6/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/QA-1110/shots/trust-before-1440.png) | ![trust after](https://raw.githubusercontent.com/expat-ready/xpatready/92cb46b051de4fb673d547519c53e42b2aa50ab6/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/QA-1110/shots/trust-after-1440.png) |


## Checks and results
* `run-suites.sh --changed origin/main..HEAD`: selects ALL (375 units; `components/ui/controls.tsx` is shared). Per the skill I ran the scored screens' own suites, each on a fresh isolated copy: `check_pl20_same_tab_browser` 48/48 exit 0 · `check_pl5_trust_extras` 29/0 exit 0 · `check_pl14_proof_numbers_browser` 31/31 exit 0 · `check_pl13_pay_sign_mobile_browser` 50/50 exit 0 · `check_fo4b_embed_browser` (the embed widget) 45/45 exit 0 · `check_pl1_case_page_speed_browser` 13/0 exit 0 at load 1.2. Its time budget (STANDARDS §9: "judged on a quiet machine") missed by 0.1-0.2 s twice at load 1.8-2.2 while a reviewer copy ran. Main failed the same budget at load 1.8 (2306 ms, 12/1), so the misses are from load, not from this change; its judged-everywhere lines passed every time.
* **Full CI run on 9cb58cb983 (after ready):** three red parts, two of them from this PR.
  * Part 6 `check_c119_library_items_browser` and part 3 `check_s6_library_pages_browser`: the Fields table at 1024 px was 770 px in a 750 px box.
  * Part 3 `check_forms_s4_library_browser`: the Forms table was 753 px in a 750 px box.
  * Cause: with chips and source notes at 12 px (was 11), each table's column minimums added up past its box. On the base they fit (Fields 744 of 750).
  * Fixed in 9213717c9a without touching a size. The source note under a field may break inside a long PDF field id (`[overflow-wrap:anywhere]` on that note only). The prose still wraps at words; putting the rule on the whole cell was tried and rejected because the Meaning column dropped to 102 px with mid-word breaks. The Forms row status pill may wrap between words (`whitespace-normal` on that pill only).
  * On fresh copies: c119 30/0, s6 37 PASS · 0 FAIL, forms_s4 114/0, all exit 0.
* Part 22 `check_demo_script.ts` ("a Partial capability (R1.5) on scene 6 fails the check — it passed") is not this PR's: it fails the same way on origin/main 9f1516ae90 (6 passed, 1 failed). R1.5 became Works on main (#6852), and nothing in this diff touches the demo script or capability records.
* `graph.mjs --check` exit 0; `count-any --against origin/main` 413 = 413; `tsc --noEmit` (web) exit 0; no existing test pins 11, 13 or 20 px, `text-[1Npx]` or `text-xl` (searched `tests/`, `acceptance/`).
* Reviews: round 1 on 10286132ef **Changes**: the sweep was clean, with 2 Important findings on the check (Tailwind 4 arbitrary forms; JSX/style/font/@apply/@theme forms) and 2 Nits. All fixed in b0cc8eb4f4. Round 2 on b0cc8eb4f4 **Block**: 1 Important (a new `--text-*` size or a redefined `--er-font-size-*` passed) and 2 Nits, all fixed in 92cb46b051. The string-CSS fix found `form-embed.js`. Reviewer journey score 8.5/10. **Fresh reviewer (whole head 92cb46b051, REVIEW.md §6): Approve**, 0 Important, 2 Nit, 1 Pre-existing, journey score 9/10. Its check also passes on trial merges with #6833 and with main (`screens/QA-1110/review-fresh.md`). After 92cb46b051 only records files changed (this body, the review files, the comments file).

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (no fix row for QA-1110/QA-1123; P-1012 assigns it to the PL-22b/c sweep, which has no row or open PR), open PRs (#6833 PL22-K5-PLAIN touches `runtime/checklist.tsx` and `runtime/release-update.tsx` too. Its hunks are at checklist 309-320 and release-update 52-60, and mine are at checklist 291 and release-update 69 and later, so no line overlaps and none of its changed lines carries a type size. No other open PR changes type sizes), qa/BUGS.md (QA-1110 and QA-1123 only; same bug, counted once), main's code (362 off-scale sizes); none.
Docs read: none (no new library API; Tailwind 4's default named sizes as the existing classes use them, TypeScript's parser as `count-hex.mjs` uses it)
Card unchanged: no module card line touched.

On the demo: open any case (Cases › SAMPLE-VV-FAMILY-1), Content, Terms or /trust: chips read 12 px, secondary lines 14 px, page titles 24 px.
Cost: US$0 (live AI off, no paid call).

## Questions for the tech lead
0. The fresh reviewer's 2 Nits and 1 Pre-existing are left for a follow-up row, not this PR, because code changed now would need another review.
   * Nit 1: the check misses `style["fontSize"] =`, `font-size="11"` inside a markup string, upper-case `FONT-SIZE` and a comma-joined class list. None is in web/src today.
   * Pre-existing: a bare `<sup>` at `front-door-page.tsx:39` draws at 10.5 px (75 % from Tailwind's base styles), which a code-only check cannot see.
   * Recommendation: one small screens row for both.
   * Nit 2 (this body's wording) is fixed here.
1. Rounding 13 px to 14 (not 12) is my call: it keeps those lines readable and lowers the sizes per panel. Recommendation: keep 14. If the founder wants 12 for dense tables, the check stays the same and only the classes change.
2. QA-1110 and QA-1123 can close at merge, with qa's re-score of the six rows P-1012 names. Recommendation: one qa re-score pass on those rows.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotrjfmg1X8U5nPnGvh
