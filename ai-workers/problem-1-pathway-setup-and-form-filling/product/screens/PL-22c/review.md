# PL-22c part 3 of 4 (front-office/ and front-door/ sweep): review, round 1

0 Important, 2 Nit, 1 Pre-existing

Branch `claude/screens-pl22c3`, reviewed head `193eb3761fa545ec1af13f1ee2a4a78cf1fca779` (diff `beb6ba6537..193eb3761f`, one commit,
21 files). Isolated copy `rvpl22c3` on :4478 (fresh database for each suite), AI_LIVE=off, US$0. Part 2's review is in git history
(Approve `1e9cf37adc…`, round 2 `6bb599fe6a`).

## Verdict: Ship (Approve)
The sweep does what it says. In 17 front-office files and `front-door/coverage-page.tsx`, every `rounded-md` (6 px) is now
`rounded-lg` (8 px, the 4/8/12 token rule), and that includes `file:rounded-md`. Outside `embed/form-embed.js`, grep finds no
`rounded-md`, `rounded-sm`, `rounded-[` or raw hex left in either folder (the `rounded-xl` left in place is 12 px, on the scale).
The two checkbox fallbacks `#0b5fa5` are gone. `--color-primary` is defined in both themes (`styles/tokens.css:132`, `:175`), so
the fallback never applied and nothing on screen changes. The hex count drops by the two removed fallbacks, from 46 to 44.
Every file in the diff belongs to the row (judgement rule 12).

**The embed (question for the tech lead, not a finding).** Leaving `form-embed.js` on its own LEFT line is right. The script is
served as it is (`api/src/front-office/sales/embed.ts:13-15`, read once, no build) into a shadow root on the firm's own site. It
already lets the firm set its colours through `--expatready-accent` and `--expatready-focus` (`form-embed.js:50,53`), with a
fallback of `#1d4ed8`. Our `--erv2-primary-600` is `#0862c5`. Filling in token values when the API serves the file would change the
colour a firm's site shows today and would move the firm's theming contract. Neither is safe to do inside a corner-and-colour sweep.
I found no in-scope way to take the colours from the token file that leaves firms' sites looking exactly the same. Its 4 counted
radii (12, 8, 8, 8 px) are already on the 4/8/12 scale, so only its colours are open.

## Checks run (mine)
* `check_pl22_tokens_guard.ts` 20/0 · `count-hex.mjs` 44 ≤ 44 · `type-scale.mjs` PASS.
* The new mutation cases would fail without this change. With `modules/front-office/` still on LEFT, the three planted files
  would fall in a left area instead of being swept, and the test expects `swept` to hold 3. The embed's ceiling is matched by
  file, so `embed/zz-planted.js` beside it still counts as swept.
* Browser suites, each on a fresh copy on :4478: fo4 sales 47/47 · fo3w booking 67/67 (it needs `--tsconfig api/tsconfig.json`
  to load the decorators; without that flag it stops before running) · fo9s duplicates 32/32 · fo13s conflict 41/41 ·
  fo15s assessment 56/56 · pf11s export 32/32 · fo5s retainer screens 66/66 · fo6cs client signing 86/86 · ir14 coverage 55/55.
  These include axe WCAG 2.2 A/AA and no sideways scroll at 375/1024/1440 px.
* Looked at the shots from those runs: leads list 1440, duplicate hint in Add a lead at 375, prospect with conflict check and
  assessment at 1440, booking details at 375, client signing frame at 1440. Corners are even, and nothing is clipped or overlaps.
  The suites take 375 px, not 390 px, which is the narrower case.

## D1–D20 (this diff only: corners and two colour fallbacks)
D1 fit: met, the row's claim holds · D2 data: N/A, no API or schema change · D3 reuse: met, the tokens are used · D4 rules: N/A ·
D5 stability: suites green · D6 governance: guard ceiling kept · D7 AI: N/A · D8 orientation: unchanged · D9 flow: unchanged ·
D10 words: unchanged · D11 state: unchanged · D12 visual: met, 8 px everywhere swept · D13 a11y: axe 0 on the suites' states ·
D14 team look: met, 4/8/12 rule · D15 speed: not measured · D16 testability: new mutation cases fail without the change ·
D17, D20: simulated only · D18 provenance: Sample banner unchanged · D19 closure: N/A.

## BIC-01–BIC-20 (EXPERIENCE §6)
N/A for this diff. These are front-office and public screens, not case-side ones, and the change touches only corners and two
fallback colours. No BIC check's evidence can change.

## Findings
1. **Nit: one colour fallback is left (inconsistent cleanup).** `web/src/modules/front-office/sales/source-filter.tsx:60` still
   reads `accent-[var(--color-primary,currentColor)]`. It is harmless because the variable is always defined, but the PR's rule
   ("the var is always defined", so drop the fallback) applies here too. Fix: `accent-[var(--color-primary)]`.
2. **Nit: the embed's LEFT comment leaves out that its radii already conform (comment incomplete).**
   `tests/check_pl22_tokens_guard.ts:24-28`: `radius: 4` reads as four off-scale corners, but they are 12/8/8/8 px. Add "its
   corners are already on the 4/8/12 scale; only the colours are the question", so the tech lead answers the narrower question.
3. **Pre-existing: in dark theme, checked boxes take a 22 % tint (non-text contrast).** `web/src/styles/tokens.css:175` sets
   `--color-primary: #0694ff38`, and `accent-[var(--color-primary)]` is used for checkboxes and radios across the app (sign page,
   firm sign, booking, signup, settings, banner). My test render on `#14202c` shows the box only faintly against the page.
   Whether it meets WCAG 1.4.11's 3:1 for the box edge has not been measured. The fallback this PR removed never applied, so the
   diff did not cause this. Fix in a later row: give accent its own role, for example `--color-ring`, which is primary-400 in dark.

## Questions (left-out work, P-582)
* `form-embed.js` colours: our tokens or its own neutral look on a firm's site. The tech lead decides (see above). Today it keeps a
  ceiling of hex 14 and radius 4.
* Part 4 still holds `modules/platform/` (hex 9, radius 14) and `styles/` (hex 21, radius 1) on LEFT.

## Could not check
The graph (`graph.mjs` rewrites the tracked `qa/GRAPH.md`, and the working tree is shared, so I did not run it). I could not do
a keyboard-only walk or a walk at 200 % zoom by hand (the suites' keyboard checks stand in), a real screen reader, dark-theme axe,
or an intended user's walk (D17 and D20 stay with the founder).

Reviewer: Approve 193eb3761fa545ec1af13f1ee2a4a78cf1fca779

## Round 2

0 Important, 1 Nit, 0 Pre-existing

Diff only: `git diff 193eb3761f..31e267da2f` (P-277, P-293). Same working tree at head `31e267da2fd71d3cdfce34099da0753be8021716`,
nothing edited but this file, AI_LIVE=off, US$0, no server needed (no :4400).

**Round 1 findings.**
* Nit 1 (`sales/source-filter.tsx` fallback): fixed, `source-filter.tsx:60` now reads `accent-[var(--color-primary)]`. No
  `var(--color-…,` fallback is left in `front-office/` or `front-door/` outside the embed. `--color-primary` is set in both
  themes, so the checkbox looks the same as before. The round 1 journey score (9.5/10) stands: nothing on screen changed, so I
  ran no new journey.
* Nit 2 (the embed line's comment): fixed, `check_pl22_tokens_guard.ts:27-29`. The comment says the corners are 12/8/8/8 px and
  already on the scale, that only the colours are open, and that the firm can already set two of them. I checked this against
  `form-embed.js:46,49,50,53,54`.
* Breaker m1 (look-alike files): fixed at `check_pl22_tokens_guard.ts:36`. The new fail case at `:90-92` would fail under the old
  prefix match, because both look-alikes would then be charged to the embed and `swept` would hold 0, not 2.

**Checks run (mine).** `check_pl22_tokens_guard.ts` 21/0 · `check_pl22b_components.ts` 20/0 · `count-hex.mjs` 44 ≤ 44 ·
`tsc -p web --noEmit` exit 0.

**Attempts to break the exact match.**
* Windows separators: `read()` (`:54`) joins on "/", so `embed\form-embed.js` becomes the key. Holds.
* A folder written as a key without "/" (say `"modules/platform"`): no file equals the key, so every file under the folder lands
  in `swept`, and the stale check fires too. Section 1 fails loudly. It cannot pass in silence. Holds.
* Other letter case, `.bak`/`.json`, a folder named `form-embed.js/`: each is swept or never read. Holds.
* Fall and stale with a file key: if the embed is deleted, `fell` says "it reads 0: delete its LEFT line" and the stale check
  names it, so the two messages now agree. If only one of the two counts drops, the message still says "lower LEFT to {…}". Holds.
* Rise with a file key: see Nit 1 below.

**Findings.**
1. **Nit**, `tests/check_pl22_tokens_guard.ts:76-80` (introduced by the `areaOf` change at `:36`). Bug class: the guard's own
   self-test breaks for one kind of key, a false fail. The generic rise cases pick `oneArea` as the first key, in the order
   `readdirSync` returns, that holds a finding. They then plant a new file at `${oneArea}zz-planted.tsx`. That only works for a
   "/" key. For the file key, the planted path is `…/form-embed.jszz-planted.tsx`. Exact match no longer charges it to the
   embed, so `rose` stays empty and both rise cases FAIL. Today `oneArea` is `styles/`, so nothing fails yet. Part 4 hits it
   when the embed is the only line left, which is option (a). I reproduced this on a scratch copy with only the embed line in
   `LEFT`: the two rise cases fail with `[]`, and the fall case still passes. It fails loudly and lets nothing through, so this
   is not Important. Fix: when `oneArea` does not end in "/", plant by adding a line to that file's own text (as `embedUp` does
   at `:88`), not by adding a sibling file. Or pick `oneArea` among "/" keys first. Part 4 can take it.

**PR body** (`product/qa/reviews/claude-screens-pl22c3.pr-body.md`). Its claims about these fixes match the diff and my runs: the
guard is 21/0, the "delete its LEFT line" message, the look-alike fail case, the source-filter change and count-hex at 44. The
breaker round is reported as `break-report.md` gives it (m1 fixed, m2 carried to PL-11b).

Reviewer: Approve 31e267da2fd71d3cdfce34099da0753be8021716

## Part 4, round 1

0 Important, 1 Nit, 1 Pre-existing

Full review of head `09b2bd7ff2fc42b5a4f220dcb2a296737f42217a` against base `ea3ec0153b`. I read main's files with `git show`, and
nothing in the shared tree was edited. Isolated copy `rv22c4` on :4447, AI_LIVE=off, US$0, stopped afterwards. Not a risky PR: no
money, permissions, schema or CI change.

**Checks I ran.** `check_pl22_tokens_guard.ts` 23/0 · `check_w1_level_tokens.ts` 31/0 · `check_pl10_tokens.ts` 76/0 ·
`check_pl22b_components.ts` 20/0 · `tokens.mjs --check` PASS · `count-hex.mjs` 14 ≤ 14 · `type-scale.mjs` PASS · `tsc -p web` exit 0 ·
`graph.mjs` exit 0. Browser suites on fresh copies: `check_w1_visual_system.cjs` 24/24 · `check_w1_structure_browser.cjs` 154/154 ·
`check_qa1313…` 21/21 · `check_pf13_branding_browser.ts` 41/41. Journey: `journey-test-reviewer-2026-12-16-part4.md`.

**Judgements asked for.**
1. **levels.css into the token file: right.** Since PL-10 the token file is the one colour source, and `tokens.css` is generated from
   it, never edited by hand. PL-22b moved the AI violet the same way. The PR names the supersession of the design note's B3 line
   (`design/production-look-patterns-2026-12.md` §6) instead of making it silently. Question for the Lead: record it in the
   ledger (`screens/PL-22a/ui-decision-ledger.md` PC-09 still reads "current").
2. **`client-*` tokens: right shape.** They alias `email.color.*` and carry no dark value, so the previews stay light in both themes,
   as `bg-white` and the raw hex did on main. In dark, all three previews and the image boxes compute to white with `#1f2933` text,
   and axe finds 0 contrast issues. `client-mark` is raw, with a stated reason.
3. **Tailwind emission.** In `web/src` there is no other theme colour named at run time: the only template-built `var(--…)` names are
   `--color-primary` and layout variables, and no `var(--lv…)` or `var(--pw-accent…)` reader is left. Computed colours against
   main's `levels.css` in light and dark: all 4 level colours, `lv1-t`, `lv1-b` and the 4 accents (iron `#8a99a8` in dark) match.
   The stripes draw. The only differences are Nit 1.
4. **`colourProblem(typed, neutral)`: fine.** All 4 callers (`branding-page.tsx:93,94,105,133`) pass `d.neutral.colour`. The tests
   pass the server's `NEUTRAL_COLOUR`, and `check_pf13_branding_browser.ts:103` pins the words. The words on screen are unchanged
   (J1).
5. **Guard cases: sound.** The part-4 planted file each fails as a swept finding (`check_pl22_tokens_guard.ts:90-91`), and the
   `LEFT`-is-only-the-embed case (`:92`) would fail if an area line came back. Round 2 Nit 1 from part 3 (rise cases with a file key)
   holds through `grow` (`:77`): the rise cases now run against the embed and pass.

**Findings.**
1. **Nit**, `web/src/styles/tokens.css:170-174` (from `tokens.tokens.json` `color.lv2-t`, `lv3-t`, `lv2-b`, `lv3-b`). Bug class:
   theme variable dropped when unused. No page uses these four, so in the light theme they do not exist at run time
   (`var(--color-lv2-t)` computes to the inherited colour), while the dark block (`:233-237`) does define them. On main, `--lv2-t`
   and the others were always on `:root`, so the PR body's "as before" is not quite right. Nothing on screen changes today, but a
   later inline `style` reading one of them would draw in dark and silently fail in light: the same trap as the stripe. Fix: drop
   the four until a page needs them, or name them once in a source; and correct the PR body's line.
2. **Pre-existing**, `web/src/modules/platform/branding/branding-page.tsx:189`. Bug class: focus lost on save. The
   `<fieldset disabled={busy}>` disables the focused field during a save, so a keyboard user ends on `<body>` (WCAG 2.4.3). The
   line is not in this diff. Log it for PL-11b (accessibility fixes).

**PR body.** Its checks match my runs, with two small differences: qa1313 reads 21/21 here, not 22/22, and Nit 1's "as before".

**Questions (left-out work).** Record B3's supersession in the PL-22a ledger, as in judgement 1.

**Journey score: 9.5 / 10** (pass). Not checked: a real screen reader, and an intended user's walk (D17 and D20 stay with the
founder).

Reviewer: Approve 09b2bd7ff2fc42b5a4f220dcb2a296737f42217a

## Part 4, round 2

1 Important, 0 Nit, 0 Pre-existing

Diff-only review (P-277): `git diff 09b2bd7ff2...dee92a232fb51cc0a680ce787f7af3e16f2377b6`, read on a detached scratch worktree; the
shared tree was not checked out or edited beyond this section and the journey report. AI_LIVE=off, US$0, no app started. Not a risky
PR (tests and one CSS line).

**Checks I ran at the head.** `check_pl22_tokens_guard.ts` 27/0 (509 files read; `swept`, `rose`, `fell`, `strayed` all empty, so no
existing `web/src` file is flagged by the wider reader) · `check_pl22b_components.ts` 20/0 (same shared scan) · `check_pl10_tokens.ts`
76/0 · `check_w1_level_tokens.ts` 31/0 · `count-hex.mjs` 14 ≤ 14 · `tsc -p web --noEmit` exit 0. These match the PR body.

**Earlier findings.**
* Round 1 Nit 1 (four level tints and borders dark-only): **fixed**. `vite build` of base and head into scratch outDirs: the head's CSS
  differs only by the four light values and their four utilities; in Chromium an inline `var(--color-lv2-t)` now draws `#ebf3f4` in
  light (base: inherited colour). Journey: `journey-test-reviewer-2026-12-16-part4-r2.md`.
* Breaker m1 (.pcss, JSON, SVG not read): **fixed**. `.pcss/.postcss` take the CSS path, `.scss/.sass/.less` the `//`-comment path,
  any other text is scanned whole (`tests/lib/token-scan.ts:70-72`); probes: an `.html` with `color:#123456;border-radius:6px` and
  `rounded-md`, an `.svg`, a `.less` and an indented `.sass` are each found. Today the only such file in `web/src` is
  `tokens.tokens.json`, correctly skipped (`check_pl22_tokens_guard.ts:19`), so the count stays 509.
* Breaker m2 (`%23` hex): **fixed** (`token-scan.ts:43,101`), found in a `.tsx` string and in a `.css` data URI.
* Breaker m3 (embed values changed behind the count): **partly fixed**; see Important 1.
* `Dirent.parentPath` (`check_pl22_tokens_guard.ts:60`): safe. CI's setup-node reads `.nvmrc` = 24.21.0; `parentPath` is stable
  since Node 20.12/21.4. Local Node 22.23 gives the same 509 files.
* `keep` normalisation: `#FFF` for `#fff` is accepted (same colour, fine); `border-radius:12px !important` and `#ffff` are refused
  as strays (strict, fine).

**Findings.**
1. **Important**, `tests/check_pl22_tokens_guard.ts:32-33,53` (and the test name at `:104`, PR body "so a value cannot change behind
   the same count"). Bug class: a claim the tests do not prove (set compared where a multiset is needed). `keep` is checked as a
   set of allowed values, not a tally, so a value can still change behind the same count when the new value is another one on the
   list. Probes on the real file, each passing with `rose`, `strayed` and `fell` all empty: the card's `border-radius:12px` changed to
   `border-radius:8px`, and the error red `#b42318` changed to the accent `#1d4ed8`. That is exactly "a corner cannot change behind
   the same count", which the comment, the check name and the PR body state. Impact is small (values stay in the reviewed palette and
   on the 4/8/12 scale), but the stated guarantee is false. Fix, either: (a) make `keep` a tally and compare it exactly, e.g.
   `{ "#fff": 3, "#b42318": 3, "#1d4ed8": 2, "#d5dae1": 2, "#4a5563": 2, "#1c2430": 1, "#8a94a3": 1, "border-radius:12px": 1,
   "border-radius:8px": 3 }` (it sums to the 14 and 4 already recorded), with a planted 12→8 swap as the fail case; or (b) narrow
   the comment, the check name and the PR body to "holds only values from its recorded set", with a one-line reason the tech lead
   accepts (in-set swaps allowed). Symptom-level, not root cause: the root cause is comparing values without their counts.

Not raised (exotic, none in `web/src`): double-encoded `%2523…` and the HTML entity `&#35;…` are not counted; a URL fragment
written `%23abc` would count as a colour; SVG `rx` attributes are not read as corners.

**PR body.** Numbers match my runs (27/0, 20/0, 76/0, 31/0, 14, 7 colours with 12 px and 8 px corners in `keep`). One claim is
wrong: "so a value cannot change behind the same count" (Important 1).

**Journey score: 9.5 / 10** (pass), `journey-test-reviewer-2026-12-16-part4-r2.md`.

**Verdict: Block** (round 2; the tech lead decides). To fix: Important 1, by (a) or (b).

Reviewer: Request changes dee92a232fb51cc0a680ce787f7af3e16f2377b6
