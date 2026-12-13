Title: screens: PL-22-K5 — the case page becomes a case home (Details fold-out, people cards)

## Explainer
What changed: the case page now opens on a short case home. At 1440 px the first screen shows the case title with its one status (Open), a "Details" line, the Next step panel (Readiness · Next step · Deadline) and one card per person, with the Client questionnaire card beside them. The case number, the firm's reference, the release, the client line, the case team (with "Case team"), the employer-case line, the household's 485-question line with its "To confirm" links, and the notes line now sit inside Details. Details is closed by default, opens with Tab and Enter (or a click), and stays open for that case once opened.
Why: founder A631 ("for your recommendation, yes"), PL-22a audit K5: today the case page puts 260 words, the IDs and a 6-count line in the first screen, and the next step competes with them (S-D D2 5, D3 3). The ledger's K-16 "record home: summary, status, one next step; details in drawers" (A630).
What could break: (1) a suite or a person that looks for the case number, the client link, the case team or the household counts in the header must open Details first; about 20 browser suites now do (one shared helper, `tests/lib/case-details.cjs`); (2) at 1024 px and up the home has a minimum height so the panels start below the first screen: on a short window there is empty space under the people cards; (3) the old one-line people summary ("Priya Raman, Partner, 2 children") is replaced by the people cards.

## What and why
Row PL-22-K5 (BACKLOG on origin/lead/2026-12-12; Decisions A631, A630, P-473, P-993 (3), P-994). Concept addendum: `product/screens/PL-22-K5/concept.md` (to IR-6's concept; only the header above IR-6's Overview changes).
Trade-off (tech lead accepted, Lead 16): with Details closed by default, the controls moved into it take one extra click the first time on each case, then none. The page also keeps a minimum height, at a known D1 cost of about 330 px of empty space at 1440×900, which K2/K1 give back.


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

S-D re-score by the independent reader (screen-reviewer, `screens/PL-22-K5/review.md`, the PL-22a method: measure first, then score; journey score 8/10 in `journey-test-reviewer-2026-12-12.md`):
| Dim (weight) | Before | After | Evidence |
|---|---|---|---|
| D1 Polish (2) | 5 | 6 | One focal point, uniform cards; capped at 6 by BIC-19 (11/13 px, K2); empty space under the cards |
| D2 Next step (3) | 5 | **8** | One filled button in view ("Prepare the forms"); header controls no longer compete |
| D3 Cognitive load (3) | 3 | **6** (8 uncapped) | 111 words at 1440 (was 260), no IDs or CICC number in view, counts labelled; rubric §5 caps at 6 while BIC-19 fails |
| D4 Forms (3) | 5 | 5 | Carried (K7) |
| D5 Errors (2) | 6 | 6 | Carried |
| D6 Feedback (1.5) | 5 | 5 | Carried |
| D7 Help (1.5) | 6 | 6 | Carried; the summary names what is inside |
| D8 Consistency (1.5) | 4 | 6 | One card style, the app's one fold-out; 5 button heights remain (K2) |
| D9 Navigation (2) | 6 | 6 | Crumbs unchanged (K1) |
| D10 Accessibility (1.5) | 7 | 7 | axe 0/0 at 1440 (open and closed) and 375; Tab, Enter, Space with a visible focus ring |
| D11 Responsive (1) | 5 | 6 | 375, 1024 and 200 % clean; 320 px overflow is pre-existing (index links, filings table) |
| D12 Speed (1) | 4 | 4 | Carried |
| D13 Empty/loading (1) | 6 | 6 | Carried; a people empty state added |
| D14 Trust (2) | 6 | 6 | Carried |
| **Weighted** | **5.1** | **6.0** (6.3 with D3 uncapped) | |
Done when status: D2 ≥ 8 met; words ≤ 120 met (111); axe 0/0 met; no sideways scroll at 375 met; the Details test met (mutation above); no dimension K5 names under 6 met; **D3 ≥ 8 depends on a ruling** (see Questions).

## Checks and results
Each suite by its usage line on its own fresh isolated copy (`run-suites.sh --only …`, Playwright Chromium):
* `check_pl22_k5_case_home_browser.ts`: **26/26, exit 0** (on f1e32e5c3d; with a second case opened and the in-app per-case lines).
* First run on a6d825f785 (24 suites, exit 1): 21 PASS; 3 FAIL, all the same test cause (the suites read the moved text with `innerText`, which is empty while Details is closed): IR-6, FO-98c, PF-18h. Fixed (textContent, or Details opened first) and re-run: `check_ir6_case_overview_browser.ts` 46/46, `check_fo98c_company_case_browser.ts` 38/38 (on a2c947dc0f), `check_pf18h_home_browser.ts` 25/25 (on f1e32e5c3d), each exit 0.
* PASS on the first run: a24_2 39/39, a24_3 41/41, bk2_fold_outs 16/16, bk2_fold_outs_browser 51/51, bk3_client 75/75, bk3_links 56/56, bk4a 48/48, bk4c 16/16, bk4c_browser 46/46, c13_employer_link 29/29, c613_filing_changes 14/14 (quarantined), c69_page 55/55, pl11_a11y 250/250, qa417_counts 56/56, qa427_client_card 17/17, qa445_every_part 24/24, qa446_confirm_counts 45/45, qa77_names 18/18, s5_slice2 63/63, w1_before_forms 23/23.
* Runtime suites by their usage lines (own copies): c611_team 22/22, c115_employer 9/9, c611_ja2 19/19, each exit 0. `c611_imm5476` 5/6: its one FAIL is a strict-mode clash on the Agent view's "Client A" tabs (4 tabs match `/^Client A/`) after the Details step passed; this diff does not touch the Agent view. Pre-existing as far as I can tell, not in run-suites (manual demo steps in its usage line).
* After the fresh reviewer's F1 (two suites read the release or reference from the h1): `check_c95_release_update_browser.ts` **36/36, exit 0**; the R1 group on one copy as run-suites runs it (setup_visitor_visa, then r1c, r1d, r1a --reset): R1d 98/98, R1a 100/100, R1c 142/143 on 08faba91c8, its one FAIL the speed budget "first view of the case page best of 3: 1133 ms" (budget 1 s, load 3.2 on 4 cores; the timed step waits for the Agent view's "Application details" heading, which K5 does not touch). Quiet re-run of R1c alone (load 1.5): 142/143, the same budget line at 1046 ms (agent 1046/1131/1151, part 359, tab 113). Two more runs on fresh copies: 1048 ms (load 1.9) and 1075 ms (load 1.4). Comparison with origin/main 767d3bee7 on the same data (both servers on the one seeded database after R1c, origin/main's API and web from a worktree of 767d3bee7, the R1c step itself: `goto /cases/<id>` until "Application details" shows, as the case officer at 1440, warm-up then 8 alternating runs): **this branch best 580 / median 701 ms, origin/main best 640 / median 733 ms**. The case page is not slower with K5; the miss comes only inside the full R1c run (its browser holds several contexts by then), so I read it as the suite's measure on this 4-core machine, not this diff. Not changed here; no budget weakened.
* CI on e58ea5882c, `parts (7)`: `check_csk1s_clients_browser.ts` waited for the client line ("Client: …") as visible after "Open the case"; that line is in Details since K5 (my miss in the sweep). Fixed: it opens Details first (3 places); the same wait in `journeys/j_72.ts` and `check_fo8f3_offer_principal_browser.ts` too. Each by its usage line on a fresh copy: csk1s 33/33, fo8f3 19/19, j_72 31/31, exit 0. `parts (6)` (CS-V1 on main's case-links route) and `parts (8)` (RQ-04 migration check) are main's, fixed by #6682.
* Merge queue (draft #6702, `shard (6)`): `check_m4_demo_smoke.ts` failed: `tools/demo-smoke.mjs` found the case page by an h1 holding the case reference, which K5 moved into Details. Fixed: the walk finds the case home (`[data-case-home]` with the h1) whose text holds the reference (Details text counts while folded), so it still checks it is the story's case. By its usage line on a fresh copy: 13/13, exit 0.
* Merge queue (batches #6702, #6703, #6748; Lead 3 on the PR): `C6.5-screen.test.ts` C6.5-24 counted 0 "Fill this from documents" buttons on the checkpoint. The button is unchanged (K5 does not touch the Agent view): in this PR's solo batch #6733 the same pack read 0 on its first run and 33/33 on the retry, same code, so the count ran before the Agent view had drawn under CI load. Fixed: C6.5-24 waits up to 20 s for the first button before counting (a missing button still fails). Before the fix, 33/33 locally on the branch, on the branch merged with main, on the configured checkpoint and with the browser held to one core (no local repro). After the fix: the branch merged with main, configured checkpoint (Demo reset, then load), 33/33, exit 0.
* Not re-run here: `journeys/j_74.ts`, `journeys/j_98.ts`, `qa/check_qa905_*`, `qa/check_qa446_confirm_rule.cjs` (one-line reads switched to textContent or Details opened; the PR's GitHub check runs the journeys).
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 = base, exit 0. `pr-body-check.py`: exit 0.
* `run-suites.sh --changed origin/main..HEAD` picks a large browser set (a web file the shell imports); per `/next` §4 I ran the suites of the files I touched (above); the PR's check runs the rest.
* Walk at 1440 like a person (the case officer, the family case): title, status, Next step, people cards, the hand-off; Details by mouse and by keyboard; Case team dialog from inside Details; reload keeps it open. The reviewer walked 1440, 1024, 200 %, 375 and 320.

## Review
Round 1 (screen-reviewer on 7fa10e08a8): Changes, 1 Important, 3 Nit, 2 Pre-existing. I1 (Details state followed the previous case inside the app: no `key`) fixed in 5c831837e2 with 4 fail-guard lines (in-app moves between two cases, both already loaded); Nit 2 (summary spacing) fixed; Nit 3 (removed words) named in concept.md; Nit 4 (`peopleLine` unused by the page) kept for its IR-6 unit lines. Pre-existing: 320 px overflow from the index links and the filings table (K1/K7); BIC-19 type sizes 11/13 px (K2).
Round 2 (same reviewer, diff since 7fa10e08a8): Approve 5c831837e2670cb72c07ea2bd79c13a0dfe91735. Commits after it touch tests only (textContent reads, a second case in the K5 suite) and the records.
Fresh reviewer (whole head 60be249e94, REVIEW.md §6, journey score 8/10 pass): Changes, 1 Important, 1 Nit. F1 (C9.5 and R1c read the release and reference from the h1) fixed in 08faba91c8; F2 (drop `hidden` so find-in-page opens Details) not taken: without it Chromium lays out the closed content and the PL-22a measure counts its 79 words as visible; the trade is named here (find-in-page does not open Details). Follow-up, diff since 60be249e94: Approve 08faba91c8b8c81979c8a63601c8f201f7e45e09. Commits after it: its own review notes and this body.

On the demo: after merge, open a case at :4400 (Cases → SAMPLE-VV-FAMILY-1) as the Case officer: the case home, then "Details" to see the IDs, the client, the team and the counts. Cost: US$0, live AI off. Context share: about 45%.

## Questions (answered by the tech lead, Lead 16, 21:2x IST, comment 7654734812: all four recommendations accepted)
* Clicks: Details stays closed by default (A631, the founder's main ask). The moved controls ("Case team", the client's cases link, the release pill, "Choose employer case…", the "To confirm" links, the notes link) take one extra click the first time on a case, then none (Details stays open for that case). Accepted. The next step, the hand-off and every panel keep their clicks.
* V-numbers: the People and filings record line stays as it is (outside the case home); moving it would be its own People and filings row.
* Minimum height: kept. Known D1 cost: about 330 px of empty space at 1440×900; K2/K1 give the space back.
* D3: the BIC-19 cap belongs to K2 and the token row, so K5's D3 counts as 8 on the row's own measures; qa re-checks D3 once K2 merges.
