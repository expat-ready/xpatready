Title: screens: PL-10 — one design-token file (DTCG 2025.10) builds the web app's tokens.css and the email layout's colours and sizes

Row PL-10 (CR-354, P-944), item R1.80 (the compressed-plan anchor; head of the UI chain PL-10 → PL-22a/b/c → PL-11b). No migration; no shared contract changed (`api/src/studio.ts`, `contracts/` untouched).

## Explainer
What changed: the web app's colour tokens and the email layout's colours, sizes and spacing now come from one token file, `studio/web/src/styles/tokens.tokens.json`, in the Design Tokens Format Module 2025.10 shape (colour as `{ colorSpace: "srgb", components, hex }`, dimension as `{ value, unit }`, `fontFamily`, `shadow`, aliases `{group.token}`). It holds colour (the team's palette, ramps and semantic tokens, values unchanged), a type scale of 5 sizes, spacing, radius and shadow. A small script of our own, `studio/tools/tokens.mjs` (no package, STANDARDS §1), writes `tokens.css` and `api/src/platform/messages/layout/email-tokens.ts` from it; `--check` fails when either differs from what the file builds (a hand edit). `studio/tools/count-hex.mjs` counts raw hex colours in `web/src` (76 today, recorded in `tools/hex-baseline.json`) and fails if the count rises.
Why: P-944 / production-look research G6: one token source for web, email and PDF, so a brand change is made once.
What could break: nothing visible: every old custom property keeps its value in `:root`, `@theme` and the dark sheet (83 compared, 0 differ); the new scale, spacing and radius are named `--er-*` so no Tailwind utility changes; the email HTML is byte-identical. The Inter `@font-face` rules moved unchanged from `tokens.css` to `fonts.css` (they are not tokens), imported right after it in `index.css`.

## Plan
1. Token file `web/src/styles/tokens.tokens.json`: groups `erv2` (palette and ramps → `:root`), `color`, `shadow`, `font` (→ `@theme`), `scale` (font-size, space, radius → `:root` as `--er-*`), `email` (→ `email-tokens.ts` only). A colour's dark value is `$extensions["com.expatready.modes"].dark`. (done)
2. `tools/tokens.mjs`: build + `--check`; refuses a colour whose components and hex disagree and an alias to no token. (done)
3. `email-layout.ts` reads `EMAIL_TOKENS` (no raw hex or px left in its code). (done)
4. `tools/count-hex.mjs` + `tools/hex-baseline.json` (TypeScript parser, so comments such as "#2624" are not counted; the generated `tokens.css` is skipped). (done)
5. `tests/check_pl10_tokens.ts`; module-card row files `api/src/platform/MODULE.rows/PL-10.md`, `web/src/MODULE.rows/PL-10.md`; `qa/built/PL-10.md`. (done)

## Done when; stop after 3 tries, then "Question for the tech lead" on this PR
* The script regenerates `tokens.css` byte for byte from the file, and the check fails on a hand edit: `tests/check_pl10_tokens.ts` "PL-10 1" (`tokens.mjs --check` exit 0; a one-character hand edit no longer matches). **PASS**
* The email layout reads its colours and sizes from the file (test): "PL-10 3" (no raw hex, px or number in `email-layout.ts`; it imports `EMAIL_TOKENS`; a rendered email shows every email token; a colour changed in the file reaches the email tokens). **PASS**
* A count of raw hex values in `web/src` is recorded and a check fails if it rises: "PL-10 4" (`count-hex.mjs` exit 0 at 76; one more fails). **PASS**
* The existing token contrast checks still pass: `check_w1_level_tokens.ts`, `check_pf13_branding.ts`, and "PL-10 5" (every `--color-text*` on every `--color-surface*`, light and dark, ≥ 4.5:1, read from the token file). **PASS**
* Screenshots of 3 demo screens before and after show no colour change: Content (`/content`), the case list (`/cases`) and a case page, at 375, 1024 and 1440 px on an isolated copy. 8 of 9 are pixel-identical; `cases-375` differs only in data (between the two runs the case was prepared, so its applications cell reads "4" instead of "None yet"). The computed colour, background, border, font-size and font-family of every element are identical on all 9 (`var/pl10/{before,after}/*.styles.txt`, git-ignored, on this copy). **PASS**
* The golden journeys' walks touching changed screens still pass: `check_pl2_golden.ts` 21/0 and `check_gj_packs.ts` 35/0 (exit 0); every screen's computed styles are unchanged (above), so no walk sees a difference. **PASS**

Mutation: run by hand on `tests/check_pl10_tokens.ts`, each edit reverted after: (1) one hex digit hand-edited in `tokens.css` → "PL-10 1" FAIL; (2) `"#52606d"` put back in `email-layout.ts` → "PL-10 3" FAIL; (3) `hex-baseline.json` one lower (75) → "PL-10 4" FAIL; (4) a dark colour changed in the token file without regenerating → "PL-10 1" FAIL (and with its hex alone changed, the build refuses the colour, exit 1).

## Checks and results
* `tsx studio/tests/check_pl10_tokens.ts`: 57/57, exit 0.
* Suites of the touched files, by their usage lines (`run-suites.sh --only …`), 17 suites, exit 0: check_pl10_tokens 57/57 · check_pf13_branding 30/30 · check_pf13b_images 33/33 · check_pf19r_every_sender 23/23 · check_pfle_libraries 21/21 · check_as2c_client_copy 39/39 · check_w1_level_tokens 31/31 · check_bk2_fold_outs 16/16 · check_ir12_claims 9/9 · check_engine 44/44 · check_gj_packs 35/0 · check_screen01_api 135/0 · check_w1_structure 81/81 · check_w1_start_setup 26/26 · check_dv_backbone_browser 8/0 · check_focus_ring_browser 31/0 · **check_pl2_golden 21/0 (the golden demo copy's walk)**.
* After the review fixes (d9e522f: test and `index.css`), at the final head: check_pl10_tokens 57/57, check_w1_level_tokens 31/31, check_dv_backbone_browser 8/0, check_focus_ring_browser 31/0, exit 0.
* `run-suites.sh --changed origin/main..HEAD` picks 895 suites (the email layout is imported by most API suites, and any `studio/tools/` file reaches the suites that name the folder): the suites of the touched files were run by their usage lines (above); the PR's GitHub check runs the rest.
* Email HTML before and after (two sample emails: with logo, footer and text; and HTML body, not replyable): byte-identical (`cmp` exit 0).
* `node product/tools/graph.mjs --check` exit 0; `node studio/tools/count-any.mjs --against origin/main` 413 = 413, exit 0; eslint on the changed files exit 0.
* `module-cards.py pr`: both touched modules have a row file; the one FAIL left is main's own `api/src/MODULE.cases.md` at 41 lines (41 on origin/main too; not this PR's file).
* Docs read: DTCG Design Tokens Format Module 2025.10 token shapes from `@terrazzo/token-types@2.11.0` `dist/index.d.ts` (npm; the spec site www.designtokens.org is not reachable from this session); no new library API in the app (react-email, TypeScript parser already used the same way in `count-any.mjs`).
* Duplicate check: read origin/main 880cefae76 (12 Dec 17:22 IST); searched open PRs and branches for PL-10 (only records PR #6623, the night list naming this row), `git log --grep PL-10` (only the shaping commit d252636bf7), `BACKLOG*.md`, `qa/BUGS.md`; none.
* Walk at 1440 px: Content → case list → case page (the shots above), nothing stops a person; no screen changed.

## Review
* Round 1 (screen-reviewer, whole diff at 50b76d9afa): Approve, 0 Important, 3 Nit. Nit 1 (two fail cases could not fail): the hand-edit and rise cases now run `tokens.mjs --check` and `count-hex.mjs` on temp copies (`TOKENS_ROOT`, `HEX_ROOT`) and assert exit 1. Nit 2: `@source not "./tokens.tokens.json";` in `index.css` (Tailwind had emitted a stray `--color-primary-contrast:#fff` theme variable from the file's descriptions). Nit 3: these results. Fixed in d9e522f829.
* Round 2 (diff since 50b76d9afa): Approve d9e522f829, 0 findings; built CSS differs from round 1 only by dropping that variable. Records: `screens/PL-10/review.md`, `journey-test-reviewer-2026-12-12.md` (journey score 9.5/10).
* Commits after d9e522f829 are records only (the two review files and this body).

## Before and after
Screenshots at 375/1024/1440 of Content, the case list and a case page, before (origin/main) and after (this head): `studio/var/pl10/before/` and `after/` on this copy (git-ignored). Identical apart from the data cell named above.

## On the demo
Nothing to see: after the merge every screen and email at :4400 looks exactly as before. To try: change a colour in `web/src/styles/tokens.tokens.json`, run `node studio/tools/tokens.mjs`, and `tokens.css` and `email-tokens.ts` follow; edit `tokens.css` by hand and `node studio/tools/tokens.mjs --check` fails.

## Cost and context
US$0 (live AI off). Context share: one lane session.

## Questions for the tech lead (each with my recommendation)
1. PDFs: the row's title says web, email and PDF, but its touch list names only the token file, script, `tokens.css`, `email-layout.ts` and the hex check, so PDFs do not read the file yet. Recommend a follow-up row (the PDF builders read `email-tokens.ts`-style generated values).
2. The email layout's greys (`#1f2933`, `#52606d`, `#f4f5f7`, `#e4e7eb`) are its own, not the brand palette; they are kept unchanged in the file's `email` group, as the row says. Recommend leaving them until a design row aligns email with the brand neutrals.
3. CI wiring (the reviewer's point): on a PR, `count-hex.mjs` and `tokens.mjs --check` run only inside `check_pl10_tokens.ts`, which a new hex on a page does not select; the merge-queue full run catches it. Recommend adding both commands to `ci.yml`'s fast step next to `count-any.mjs` (a founder-merged file, so its own row).
4. Touch beyond the list: `fonts.css` (the `@font-face` rules, moved unchanged) and one import line in `index.css`, because a generated `tokens.css` holds only tokens. Recommend accepting.

Duplicate check: searched open PRs and branches naming PL-10, git log, BACKLOG*.md, qa/BUGS.md; none.
Card unchanged: the row's items are in the two card row files (P-712).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPUirVKFedj6aebjXT
