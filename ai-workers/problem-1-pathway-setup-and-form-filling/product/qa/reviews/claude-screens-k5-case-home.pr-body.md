Title: screens: PL-22-K5 — the case page becomes a case home (Details fold-out, people cards)

## Explainer
What changed: the case page now opens on a short case home. At 1440 px the first screen shows the case title with its one status (Open), a "Details" line, the Next step panel (Readiness · Next step · Deadline) and one card per person, with the Client questionnaire card beside them. The case number, the firm's reference, the release, the client line, the case team (with "Case team"), the employer-case line, the household's 485-question line with its "To confirm" links, and the notes line now sit inside Details. Details is closed by default, opens with Tab and Enter (or a click), and stays open for that case once opened.
Why: founder A631 ("for your recommendation, yes"), PL-22a audit K5: today the case page puts 260 words, the IDs and a 6-count line in the first screen, and the next step competes with them (S-D D2 5, D3 3). The ledger's K-16 "record home: summary, status, one next step; details in drawers" (A630).
What could break: (1) a suite or a person that looks for the case number, the client link, the case team or the household counts in the header must open Details first; about 20 browser suites now do (one shared helper, `tests/lib/case-details.cjs`); (2) at 1024 px and up the home has a minimum height so the panels start below the first screen: on a short window there is empty space under the people cards; (3) the old one-line people summary ("Priya Raman, Partner, 2 children") is replaced by the people cards.

## What and why
Row PL-22-K5 (BACKLOG on origin/lead/2026-12-12; Decisions A631, A630, P-473, P-993 (3), P-994). Concept addendum: `product/screens/PL-22-K5/concept.md` (to IR-6's concept; only the header above IR-6's Overview changes).

Duplicate check: searched open PRs and branches for `PL-22-K5`, `K5`, `case home` (GitHub search, 12 Dec ~13:3x UTC: none; the two branches with "k5" in their name are `festive-hopper-shhk5y` (PF-26, 9 days old) and `screens-bk5-signin-start` (BK-5), unrelated), `BACKLOG*.md` (the row itself and PL-22-K4, its sibling after it), `main`'s code (no Details fold-out on the case page); B179 (a style rule) and PL-22 (tokens) do not cover this layout, as the row says. None.

Plan: (1) `case-overview.tsx`: `CaseDetails` (the app's one fold-out, `FoldOut`, BK-2; state per case in localStorage `xr-case-details:<case id>`; its body `hidden` while closed) and `PeopleCards`; `CaseOverview` keeps only IR-6's three cards; (2) `cases.tsx` `CasePage`: the h1 keeps the title, the status pill and the At-risk alarm; everything else of the header moves into Details with its own hooks; the client questionnaire card moves beside the people cards, unchanged; (3) the test; (4) the suites that use the moved items open Details first; (5) the module card row; (6) before/after shots and measurements.

Touch list: `studio/web/src/runtime/case-overview.tsx`, `studio/web/src/runtime/cases.tsx`, new `studio/tests/check_pl22_k5_case_home_browser.ts`, new `studio/tests/lib/case-details.cjs` (+ `.d.cts`), the suites listed under Checks, new `studio/web/src/runtime/MODULE.rows/PL-22-K5.md`, new `product/screens/PL-22-K5/` (concept addendum, shots, measurements).

Docs read: none (no new library API; the native `<details>` through the app's own `FoldOut`, and Playwright calls already used in these suites).

## Done when
`studio/tests/check_pl22_k5_case_home_browser.ts` exits 0 on a fresh isolated copy with the finished story, and the case page (S-D) is re-scored by an independent reader with the PL-22a method:
* words in the first viewport at 1440 px ≤ 120 (before 260);
* the first viewport holds the title, its one status, the Next step panel and the people cards; People and filings is below it;
* Details is closed by default, every field of the old header is inside it once, Tab reaches it, Enter opens it, Space closes it, its state is kept per case;
* axe serious/critical 0 at 1440 and 375; no sideways scroll at 375;
* S-D D2 and D3 ≥ 8 and no S-D dimension that K5 names under 6;
* the golden journeys and the case-page suites still pass.
Stop after 3 tries, then "Question for the tech lead" on the PR.

Mutation: the test was run against a build with one Details field dropped (`data-case-household-line` removed from the 485-question line): it failed 2 lines ("every Details field is on the page, inside Details, once" and "Enter opens Details and every field shows"), 19/21. A Details summary that is not focusable (a mouse-only control) fails "Details is reachable by Tab" (the Tab loop never lands on it).

## Measured (the PL-22a method, `shoot.cjs` from `screens/PL-22a/design/early-look/method.md`, S-D only, the finished story, the case officer)
| S-D | before (origin/main 767d3bee7) | after (this branch) |
|---|---|---|
| words in the first viewport, 1440 | 260 | **111** |
| words in the first viewport, 1024 | 238 | 111 |
| words in the first viewport, 375 | 135 | 80 |
| filled buttons in the first viewport, 1440 | 1 | 1 |
| IDs in the first viewport (case number, reference, CICC number, V-numbers) | 4 kinds | 0 |
| sideways scroll at 375 | no | no |
| axe serious + critical, 1440 / 1024 / 375 | 0 / 0 / 0 | 0 / 0 / 0 |
Shots: `product/screens/PL-22-K5/shots/S-D-{before,after}-{1440,1024,375}.png`; the numbers: `measure-{before,after}-<width>.json` there.

S-D re-score (independent reader): filled in from the reviewer's review below.

## Checks and results
To be filled with exit codes (suites running).

On the demo: after merge, open a case at :4400 (Cases → SAMPLE-VV-FAMILY-1) as the Case officer: the case home, then "Details" to see the IDs, the client, the team and the counts. Cost: US$0, live AI off. Context share: about 45%.

## Questions
Question for the tech lead: the row asks for both "Details closed by default" and "every action reachable in the same number of clicks or fewer". For the controls that moved into Details ("Case team", the client's cases link, the release pill, "Choose employer case…", the "To confirm" tab links, the notes link) both cannot hold: the first time on a case they take one more click (then none: Details stays open for that case). The next step, the hand-off and every panel keep their clicks; the "To confirm" links and the notes link are also reached in one click from the Next step's "Confirm the answers" and the index's Notes. My recommendation: keep closed by default (the founder's main ask, A631), accept the one click for these rarer controls.
Question for the tech lead: V-numbers. The row lists them among the IDs that fold into Details. They are part of each submitted filing's record line in People and filings ("To IRCC on 2026-12-12 · V300000001"), which now starts below the first viewport, so the first viewport carries 0 IDs. I left that line as it is (People and filings is not part of the case home, and the row's files are the Overview and what it renders). My recommendation: keep it; if they should leave that line too, that is a People and filings change for its own row.
