Title: screens: R1.82 READINESS-STATE — readiness shows a state and what blocks it, never a percentage

No migration; no shared contract changed (the API's `score` fields stay; only their display goes).

## What and why
Founder's decision P-1095 (2), 18 Dec: "CR-292/CR-1174 the readiness percentage becomes a Not ready / Attention / Ready chip before the final Film 1." The team's rule (READ-FIRST point 2, AG07-D51): "Readiness is a state, never a percentage: Not ready, Attention or Ready, with what is blocking it." Scene 10 of Film 1 showed "Not ready · 77%"; the final take is Mon 21 Dec.

## Plan
1. `web/src/runtime/readiness-figure.tsx`: `FigureRow` (Ready to file) drops the percentage; it shows the state chip, what is blocking it (`blockingOf`: for Not ready the items the server marks `blocking`, for Attention the items not done; two named, the rest counted; Ready → "Nothing stands before Ready to file"), and "n of m done". `CaseReadinessPill` names the lowest state, its filing and what blocks it; no figure in its words or title.
2. `web/src/runtime/case-overview.tsx`: the readiness ring (a percentage drawn, and read aloud as "Readiness 77%") is removed; the card shows the chip, the counts and "How this is worked out".
3. `engine/runtime/readiness-figure.ts`: `FIGURE_RULE` explains the states instead of the figure. Each item gets an added `blocking` flag (a block, a CRITICAL warning or a CRITICAL finding stands on it: the same test as the state). The state rules do not change; every existing API field stays.
4. Film check: `tests/demo/scene-screens.ts` `READINESS` now needs "Not ready" with "Blocking: …" and no "%" anywhere in the row; `check_film_scene10.ts` follows; scene 10's words in `product/design/demo-script-2026-12.md`.
5. Tests that expected a figure: `check_c710_figure.ts` (BR-7 rule), `acceptance/C7.10.test.ts`, `acceptance/C7.10-screen.test.ts`, `check_c76_ready_browser.ts`, `check_ir6_case_overview_browser.ts`.
6. New browser test (Done when): `tests/check_r182_readiness_state_browser.ts`.

`tools/demo-smoke.mjs` (a gate file) is not touched: it does not read a percentage.

## Done when
* A browser test on an isolated copy finds no "%" in the readiness chip, the overview or Ready to file at 1440 and 390 px, and shows each of the three states with its reason (planted cases); it fails on origin/main first: `tests/check_r182_readiness_state_browser.ts`.
* `check_c710_figure.ts`, `check_c76_ready_browser.ts` and `check_film_scene10.ts` exit 0.
* Before and after pictures of scene 10 are on the PR.
* Stop after 3 tries on any step.

## Checks (this cloud copy, 18 Dec; each on a fresh isolated copy, never :4400; live AI off)
* `tests/check_r182_readiness_state_browser.ts` (new, the Done when): **19/19, exit 0** on this branch; on origin/main 05a5c7bc1's screens **7/19, exit 1** (every S1 and S2 line fails: "Readiness: Not ready · 25% (lowest: …)", the ring's "25%", the row's "Readiness 25%").
* `check_c710_figure.ts` 37/37, exit 0 · `check_c76_ready_browser.ts` 53/53, exit 0 · `check_film_scene10.ts` all PASS (S1 to S5), exit 0, on the golden copy.
* `acceptance/C7.10-screen.test.ts` 8/8, exit 0 · `acceptance/C7.10.test.ts` 18/18, exit 0 · `check_ir6_case_overview_browser.ts` 46/46, exit 0.
* `npm run typecheck`: web 0 errors; api 15 known, 0 new. eslint on the changed files: clean. `graph.mjs --check` exit 0; `count-any` 413 = base.
* Mutation: the new test run against main's three screen files (the percentage back) exits 1, 12 lines failing; restored, 19/19.
* `module-cards.py pr` prints a FAIL for `api/src/MODULE.cases.md` (41 lines, over 40): pre-existing on main, a card this PR does not touch.

## After round 1's head (7b8ca53f): PL-22-K5's word budget
`check_pl22_k5_case_home_browser.ts` counted 122 words in the first screen at 1440 px (limit 120; it counts "·" as a word). The Overview's chip now reads "Not ready (<filing>)" with "Blocking: …" on its own line: the card's heading already says "Readiness", and the "·" is gone. On a fresh copy: pl22_k5 26/26, ir6 46/46, r182 19/19 (`run-suites.sh --only`), `acceptance/C7.10-screen.test.ts` 8/8; all exit 0.

## Review round 1 (Changes on 7b8ca53f), each finding answered
* **I1, "Blocking" named items that were not blocking: fixed in 8be1be09.** The engine marks each item `blocking` when a block, a CRITICAL warning or a CRITICAL finding stands on it (an added field). For Not ready, `blockingOf` names only those. The rule text says so. New checks:
  * `check_c710_figure.ts`: 4 cases (review only; Attention has none; a block marks its form; a CRITICAL finding) and a property ("Not ready exactly when some item is blocking; every blocking item is not done", 600 random filings). 42/42.
  * `check_r182_readiness_state_browser.ts`: a planted step where only the review holds the filing must read "Blocking: The representative's review", with nothing else named, at 1440 and 390 px. 24/24.
  * **Mutation:** with `blockingOf` back to "the first items not done", those two lines fail (the row named "IMM 5257 …; IMM 5476 …"). Restored: 24/24.
* **I2, the 1440 pictures did not show the row: fixed in 8be1be09.** Retaken with a check that the row is inside the window before each shot. Before (main's screens): "Not ready 77% 7 of 9 done". After: "Not ready · Blocking: IMM 5257 for <the principal>; The representative's review · 7 of 9 done".
* **Nit, the Overview check could pass empty: fixed.** S1 now needs the Overview card's text. The chip's filing name must be non-empty and shown in brackets.

After the round-1 fixes, on fresh copies (`run-suites.sh --only`): r182 24/24, c710 42/42, c76 53/53, film scene 10 all PASS, ir6 46/46, pl22_k5 26/26; typecheck no new errors.

## Before and after (scene 10, golden copy, recording on)
`product/screens/READINESS-STATE/design/built/`: `scene10-before-readiness-1440.png` and `-390.png` (main: "Not ready · 77% · 7 of 9 done"), `scene10-before-overview-*.png` (main's ring), `scene10-after-readiness-1440.png` and `-390.png` ("Not ready · Blocking: IMM 5257 for <the principal>; The representative's review · 7 of 9 done"), `scene10-after-overview-1440.png` and `-390.png` (the Overview's chip, no ring).

## Mutation
`tests/check_r182_readiness_state_browser.ts` on main's `readiness-figure.tsx`, `case-overview.tsx` and engine `readiness-figure.ts` (the percentage shown): exit 1, 7/19.

## Explainer
Readiness used to say "Not ready · 77%". A percentage hid what to do next, and the team's rule says readiness is a state. Now every place shows Not ready, Attention or Ready, and names the items standing before Ready to file. The count "7 of 9 done" stays. The server still works out the same state from the same lines.

Duplicate check: searched BACKLOG rows (R1.82, READINESS-STATE), open PRs (readiness, R1.82, CR-292, AG07-D51, percent), branches (`*readiness*`), main's code; none.

Docs read: none (no new library API).

On the demo: open the family case: the Overview's Readiness card and Ready to file show "Not ready · Blocking: …", never a percentage.

Cost: US$0; live AI off.

Completes: R1.82

Questions for the tech lead: none open. My question 1 ("Blocking" by list order) was answered by review round 1: fixed, below.

Left out, for a later row (the reviewer's note): `api/src/demo-golden-check.ts:115` still speaks of `score_filing` as a filing "the case header names"; the chip names only `state_filing`. Harmless while the golden copy has one open filing.