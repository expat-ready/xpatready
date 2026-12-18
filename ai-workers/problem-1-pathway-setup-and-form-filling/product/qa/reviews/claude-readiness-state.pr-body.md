Title: screens: R1.82 READINESS-STATE — readiness shows a state and what blocks it, never a percentage

No migration; no shared contract changed (the API's `score` fields stay; only their display goes).

## What and why
Founder's decision P-1095 (2), 18 Dec: "CR-292/CR-1174 the readiness percentage becomes a Not ready / Attention / Ready chip before the final Film 1." The team's rule (READ-FIRST point 2, AG07-D51): "Readiness is a state, never a percentage: Not ready, Attention or Ready, with what is blocking it." Scene 10 of Film 1 showed "Not ready · 77%"; the final take is Mon 21 Dec.

## Plan
1. `web/src/runtime/readiness-figure.tsx`: `FigureRow` (Ready to file) drops the percentage; it shows the state chip, what is blocking it (`blockingOf`: the server's items not done, two named, the rest counted; Ready → "Nothing stands before Ready to file"), and "n of m done". `CaseReadinessPill` names the lowest state, its filing and what blocks it; no figure in its words or title.
2. `web/src/runtime/case-overview.tsx`: the readiness ring (a percentage drawn, and read aloud as "Readiness 77%") is removed; the card shows the chip, the counts and "How this is worked out".
3. `engine/runtime/readiness-figure.ts`: `FIGURE_RULE` explains the states instead of the figure. The state rules do not change.
4. Film check: `tests/demo/scene-screens.ts` `READINESS` now needs "Not ready" with "Blocking: …" and no "%" anywhere in the row; `check_film_scene10.ts` follows; scene 10's words in `product/design/demo-script-2026-12.md`.
5. Tests that expected a figure: `check_c710_figure.ts` (BR-7 rule), `acceptance/C7.10.test.ts`, `acceptance/C7.10-screen.test.ts`, `check_c76_ready_browser.ts`, `check_ir6_case_overview_browser.ts`.
6. New browser test (Done when): `tests/check_r182_readiness_state_browser.ts`.

`tools/demo-smoke.mjs` (a gate file) is not touched: it does not read a percentage.

## Done when
* A browser test on an isolated copy finds no "%" in the readiness chip, the overview or Ready to file at 1440 and 390 px, and shows each of the three states with its reason (planted cases); it fails on origin/main first: `tests/check_r182_readiness_state_browser.ts`.
* `check_c710_figure.ts`, `check_c76_ready_browser.ts` and `check_film_scene10.ts` exit 0.
* Before and after pictures of scene 10 are on the PR.
* Stop after 3 tries on any step.

## Checks
In progress.

Duplicate check: searched BACKLOG rows (R1.82, READINESS-STATE), open PRs (readiness, R1.82, CR-292, AG07-D51, percent), branches (`*readiness*`), main's code; none.

Docs read: none (no new library API).

On the demo: open the family case: the Overview's Readiness card and Ready to file show "Not ready · Blocking: …", never a percentage.

Cost: US$0; live AI off.

Completes: R1.82

Questions for the tech lead: none yet.
