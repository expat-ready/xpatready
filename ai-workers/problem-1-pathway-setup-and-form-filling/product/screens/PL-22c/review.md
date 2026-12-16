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
