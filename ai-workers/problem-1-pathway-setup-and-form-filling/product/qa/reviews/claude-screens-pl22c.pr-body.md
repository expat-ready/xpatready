Title: screens: R1.80 PL-22c part 1 of 4 — App, shared components and pages take colours and corners from the tokens; the token guard

No migration, no schema, no money or permission change. No shared contract changed. No token added.

## Explainer
What changed: the app's frame (`App.tsx`), the shared components outside `ui/` (`web/src/components/`) and the Studio pages (`web/src/pages/`) now take every colour and rounded corner from the team's token file. The violet "AI" accents were raw colour codes; they now use the AI colour role PL-22b added, at exactly the same values. The amber cost warning used an undefined variable whose fallback colour was always drawn; it now uses the warning colour role. Corners of 6 px (Tailwind's `rounded-md`, not one of the team's 4/8/12 px) become the 8 px token, and the one 28 px corner (the phone frame in the configuration preview) becomes the 12 px token. A new guard, `tests/check_pl22_tokens_guard.ts`, reads every code file in `web/src`: the parts swept so far must hold no raw colour code and no off-token corner, and the parts still to sweep may not get worse.
Why: PL-22 part 3 of 3 (P-993 (3), P-994; EXPERIENCE §1): the look is set in one place. The row's sweep passes 30 files (75 files: 21 hex and 85 radius findings outside `components/ui`), so, as the row says, it is split by area, one PR each: **this PR** App, components, pages (24 files: 21 hex, 25 radii) and the guard; **part 2** `runtime/` (17 files); **part 3** `modules/front-office/` and `modules/front-door/` (20 files); **part 4** `modules/platform/` and `styles/` (13 files), the guard at zero for all of `web/src`, and the after shots at three widths.
What could break: boxes, buttons and chips on the Studio pages have corners 2 px rounder (6 → 8 px); the preview's phone frame is less round (28 → 12 px). The cost warning's amber is the token's warning role (`--color-warn` border, `--color-text-warn` icon) instead of the old `#b45309`. A browser check that finds an element by a radius class could now find a different one: `check_studio_browser.cjs` and `qa/check_qa270_preview_browser.cjs` find form rows by `div.rounded-xl`, and the phone frame is now one, so both are run below.

## What and why
* `web/src/App.tsx`, `components/{status,run-card,next-step,ai-launch}.tsx`, `pages/{ai,job,combination,preview}.tsx`: `bg-[#7c3aed]` → `bg-ai`, `text-[#7c3aed]` → `text-ai`, `border-[#7c3aed]` → `border-ai`, `text-[#6d28d9] dark:text-[#c4b5fd]` → `text-text-ai` (the role is `#6d28d9` in light and `#c4b5fd` in dark, so the `dark:` half is the role's own).
* `components/cost-warning.tsx`: `border-[color:var(--warn,#b45309)]` → `border-warn`, `text-[color:var(--warn,#b45309)]` → `text-text-warn`. `--warn` is defined nowhere in `web/src`, so the fallback was always drawn.
* 15 files in `App.tsx`, `components/` and `pages/` (25 uses): `rounded-md` (and its side forms) → `rounded-lg` (8 px, the Lead's rule for PL-22b, 14 Dec); `pages/workspace/preview.tsx` `rounded-[1.75rem]` → `rounded-xl` (12 px, the nearest token).
* `tests/check_pl22_tokens_guard.ts` (new): the guard (below). `tests/lib/token-scan.ts` (new): PL-22b's scan moved out of `check_pl22b_components.ts` unchanged, so both checks read every form the same way; `check_pl22b_components.ts` imports it, and its baseline line reads "at most 72" (it asserted exactly 72, which any later sweep would break).
* `tools/hex-baseline.json`: 72 → 51 (count-hex's own count; lowered, never raised).
* `web/src/MODULE.rows/PL-22c.md`: the card fragment.
* `screens/PL-22c/design/shots/`: the before shots of PL-21's five screens (S-A Immigration programs, S-B Program structure, S-C Cases, S-D the family case, S-E the client questionnaire; `screens/PL-22a/audit.md`) at 375, 1024 and 1440, taken on main f3a322b56 (PL-22b merged), with `axe-before.json`; and the same five after this part (`S-?-part1.png`, `axe-part1.json`). Axe reads each page whole; the PNG is its first 2700 px in 256 colours (fast octree, which keeps the UI's colours exactly enough: median cut had turned the readiness ring's orange brown), under the push guard's 300 KB.

Root cause (P-502): the pages were written before the token file had an AI role and before anything checked radius; `count-hex.mjs` only ratchets hex and nothing stopped Tailwind's 6 px `rounded-md`.

How the guard works: it walks every `.ts/.tsx/.js/.jsx/.mjs/.css` file in `web/src` except the generated `styles/tokens.css`, with the shared scan (string literals, JSX text, style keys and CSS declarations; comments are not code). A file in an area listed in `LEFT` (runtime, front-office, front-door, platform, styles, with the counts each held on main after PL-22b) may not raise its area's count; any file outside those areas must read 0. An area that reaches 0 must lose its `LEFT` line, so it can never rise again. Part 4 leaves `LEFT` empty: then the guard is zero-baseline for all of `web/src`, as the row asks, and `hex-baseline.json` goes to 0.

## Done when
Row: "The guard exits 0 with 0 raw hex and 0 off-token radius in `web/src` outside the token files (FAILS on main 9675287ce: 76 hex, 85 off-token radii); a mutation line shows a planted `#123456` and a planted `rounded-md` in a page each fail it; before/after shots of the 5 PL-21 screens at 375, 1024 and 1440 in the PR (PL-22's Done when; #6883 has 1440 only), and no sideways scroll at 375 on them; axe 0 serious/critical and contrast 0 at all three widths on those screens; `type-scale.mjs` still exits 0; the golden journeys and the screens' existing browser checks pass (snapshot changes named in the PR). Stop after 3 tries."
This part's share: the guard exists and passes with 0 in App, components and pages; it fails on main; the mutation lines; the before shots; and every check below.
* `npx tsx tests/check_pl22_tokens_guard.ts`: **11 passed, 0 failed, exit 0**. Left to sweep: runtime 5 hex / 18 radius; front-office 16 / 26; front-door 0 / 1; platform 9 / 14; styles 21 / 1.
* The same guard with `web/src` as on main f3a322b56 (git stash): **10 passed, 1 failed, exit 1**: 21 hex and the radius findings in App, components and pages are named.
* Before shots, main f3a322b56 on an isolated copy (`isolated.sh pl22cmain 4461`, `demo-golden.sh 4461`), light theme, all 15: **serious 0, critical 0, contrast 0, no sideways scroll** (`screens/PL-22c/design/shots/axe-before.json`).
Stop after 3 tries: 1 try used.

Mutation: the guard plants `text-[#123456]` and `rounded-md` in a page (`pages/x.tsx`), one each in `App.tsx` and a shared component, and one more `rounded-md` in `runtime/` (an area still to sweep); each fails it. The generated `tokens.css` and a comment naming a colour or a radius are not counted.

## Checks
* `check_pl22_tokens_guard.ts` 11/0; `check_pl22b_components.ts` 20/0; `check_pl10_tokens.ts` 76/0; `check_w1_level_tokens.ts` 31/0; all exit 0.
* `type-scale.mjs`: PASS. `count-hex.mjs`: PASS, 51 (at most 51). `tokens.mjs --check`: PASS.
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.
* Browser suites that reach the changed files (`run-suites.sh --only`, each on its own isolated copy, live AI off): **10/10 PASS, exit 0**: `check_bk3_frame_browser.cjs` 431/431, `check_c46_preview_channels_browser.cjs` 25/25, `check_cost_warning_browser.cjs` 33/0, `check_forms_qa75_job_page_browser.cjs` 21/0, `check_forms_s4_run_browser.cjs` 22/0, `check_preview_sets_browser.cjs` 24/0, `check_s5_slice1_browser.cjs` 52/52, `check_w1_start_setup_browser.cjs` 43/0, plus the guard 11/0 and `check_pl22b_components.ts` 20/0. The module map picks 314 suites for `components/`; the PR's check runs them.
* `tests/qa/check_qa270_preview_browser.cjs` (it finds form rows by `div.rounded-xl`, and the preview's phone frame is now one): its row lines pass (the author fills IMM 1295 and reads it back, 2.5 s, no sideways scroll at 1440). It then stops at its axe step with `Please use browser.newContext()` from `@axe-core/playwright`: the suite opens its page without a context, a harness fault unrelated to a class change (not in CI; pre-existing). `check_studio_browser.cjs` (also `div.rounded-xl`) resets the :4400 demo, so it runs in CI only (`--demo`).
* Part-1 shots (this branch, isolated copy :4462, same story): all 15 **serious 0, critical 0, contrast 0, no sideways scroll** (`axe-part1.json`). Pixel differences from before sit only on the changed corners: the header's Demo menu and Simulated badge, S-A's and S-B's buttons and tabs, corners further down S-D (the case page) and the header's right-hand controls on S-C and S-E; S-B, S-C and S-E at 375 are identical.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (PL-22c, check_pl22_tokens_guard, radius, rounded-md, hex), open PRs (titles: PL-22, radius, hex, token), main's code (`pl22c`, `tokens_guard` in tests and tools) and qa/BUGS.md (QA-1110, QA-1111, QA-1123). none. Waits-on rows are merged: PL-22b (#7184), ADOPT-19 (#6812), PL-9 part 1 (#6469).

Task spec: `task-spec.py PL-22c` answers "no Source: line yet (unmapped)". Built from the BACKLOG row (2101) and the shaped list (`design/shaped-ui-security-2026-12-11.md` §PL-22).

Docs read: none (no new library API; Tailwind 4.3.1's radius scale was read for PL-22b, `node_modules/tailwindcss/theme.css` lines 397–404 and 508).

Card: `web/src/MODULE.rows/PL-22c.md`.

## Review findings, each answered once
* Reviewer round 1 on c7bcb91ea3c8dddcafe8c1a82601d7414a313ee7: **Approve**, 0 Important, 3 Nit, 1 Pre-existing, journey score 9/10 (`screens/PL-22c/review.md`, `journey-test-reviewer-2026-12-15.md`). It re-ran the guard (11/0; 10/1 on main's web/src in a worktree), read the computed AI colours in both themes (unchanged), ran `check_cost_warning_browser.cjs` 33/0, and found no test depending on the removed classes (the `div.rounded-xl` lookups are on the preview's forms view, not the phone frame).
  * Nit 1 (the cost warning does not "read as before"): fixed in this push; "On the demo" names the new colours.
  * Nit 2 (the guard's card is the shell's, so a PR touching only `components/`, `pages/` or `runtime/` would not run it): fixed in this push; `MODULE.rows/PL-22c.md` with the guard's Tests line on those three cards (`module-suites.py` now picks it for a `runtime/` or `pages/` file). `modules/` and `styles/` are the shell card's paths already.
  * Nit 3 (`LEFT` never tightens): fixed in this push; an area that falls below its `LEFT` numbers fails until they are lowered, with a fail case (one `rounded-md` removed from one `runtime/` file). Guard 13/0.
  * Pre-existing: `App.tsx:111` asks `/api/demo/status` as the current person, which answers 403 for the Case officer and the client, so the case screens log a console error (a strict journey run would fail on it). Not in `qa/BUGS.md`; see Questions.

## Questions
* Question for the tech lead (pre-existing, reviewer): `App.tsx:111` fetches `/api/demo/status` as user-O and user-P and gets 403, a console error on the case screens. I recommend a qa bug and a small fix (ask it as the demo, or skip it for actors without the right).
* Question for the tech lead (split): the row's sweep is 75 files, over its 30-file line, so I split it by area into 4 PRs as the row says (above). Parts 2–4 follow this one in order, one PR each. Tell me if you want another cut.
* Question for the tech lead (open from #7184, not answered there): should PL-22c's guard also cover non-hex colours (Tailwind's palette such as `bg-black/40`, `rgb()`), the round-2 fixture list (`--er-radius-*` redefined, `-webkit-border-radius`, `solid#hex`, `setProperty`), and require Tailwind's `--radius-sm/lg/xl` to read `var(--er-radius-*)`? The row names raw hex and off-token radius only, so this PR does only those. I recommend the `--radius-*` link in part 4 (one `@theme` block in `index.css`, no visual change) and the rest as its own small row, since non-hex colours touch many more files.
* Question for the tech lead (part 3): `modules/front-office/embed/form-embed.js` (14 hex, 4 radii) is the enquiry form drawn on a firm's own website in a shadow root, plain JavaScript served as is with no build. It cannot read our CSS variables. I recommend that the API fill its colours from `tokens.tokens.json` when serving it (`api/src/front-office/sales/embed.ts`), so the file holds role names, not hex. The alternative is to name it a token file in the guard with a one-line reason.
* Question for the tech lead (part 4): `styles/levels.css` (21 hex) is the W1 level colours sheet (founder 27 Oct, VS-1..VS-9). I recommend moving its values into `tokens.tokens.json` as a level ramp and generating them (`check_w1_level_tokens.ts` keeps proving their contrast), rather than naming `levels.css` a token file.
* Note for the tech lead: this PR changes `studio/tools/hex-baseline.json` (a gate path for the ready opener, rule 3), as PL-22b did.

On the demo: after merge, at :4400, open the Studio's pages. Boxes and buttons have slightly rounder corners (8 px); the violet AI marks read exactly as before. The cost warning changes a little: its border is the warning orange (#ff8500 at 40%) and its icon the warning text colour (#663200 in light, #ffb454 in dark), the roles the Withdraw action uses, where both were the one amber #b45309 before.
Cost: US$0, live AI off.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKJbto1fgRGarDq5X8V
