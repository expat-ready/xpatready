Verdict: Approve 70d0981fade01827e6506705d0ae41d769c85422

# PL-1 review (case page under 2 s; R1.80 = demo cut, CR-346), fresh reviewer, 11 Dec, round 1

0 Important, 2 Nit, 0 Pre-existing

Scope: `git diff origin/main...HEAD --stat` (base 80a7e32b64) = 2 files, 39 insertions, records only:
`product/qa/CAPABILITIES.md` (+1 line, 214, after the R1.80 row) and `product/qa/reviews/claude-runtime-pl1-speed.pr-body.md` (new). No app code, no test change.

## My own run (isolated copy rv_pl1, port 4472, never :4400; Postgres 127.0.0.1:54329 up)
- HEAD 70d0981fad (app code identical to main 80a7e32b64). Fresh copy: reset + finished story ran in the check (PL1-B0, B1 pass).
- `check_pl1_case_page_speed_browser.ts 4472`: **exit 0, 13 passed, 0 failed**, load 1.7 on 4 cores.
- PL1-S1 Overview median **731 ms** (loads 714 / 756 / 731; budget 1000).
- PL1-S2 all calls median **1650 ms** (loads 1611 / 1669 / 1650; budget 2000).
- PL1-D1 (no section read before the Overview's reads, 12 sections), D2 (one /prepare read), D3 (skeletons while reading, none left once loaded), D4 (#forms lands on Forms), B2 (no page error): all pass.
- Person-like walk (my own Playwright script, 1440 px, Case officer, finished-story family case opened by address): 2 s after open, 0 "Loading" skeletons; after scrolling to the bottom, 0; two reloads, 0 each at 2 s; no page error. Screenshot at 2 s shows header, Readiness 77 %, Next step, Deadline and People and filings drawn. (The home page had no link to the case, so I opened it by address, not by click.)
My numbers agree with the builder's (Overview 742–779 ms, all calls 1674–1734 ms); nothing was taken on trust.

## Agreement check
PR body table and the CAPABILITIES line give the same three runs, shas, loads, medians (771 / 1703 ms), slowest single load 2039 ms and the D1–D4 results; both match the row's Done when (check on main, isolated copy, finished story, median of 3, S1 ≤ 1.0 s, S2 ≤ 2.0 s, D1–D4, verdict in CAPABILITIES; no miss, so no fix row). No personal names in the diff (the app's Sample names appear only in my screenshot, not in any file). No requirement wording copied: ids (R1.80, CR-346, PL1-*) and our own words only (P-1000).

## Findings
1. **Nit** — `product/qa/CAPABILITIES.md:214`, incomplete evidence: the Done when's "person-like walk of the finished-story case shows no skeleton left after 2 s" is not stated in the line, and the PR body says no separate walk was done (it leans on D3). Fix: add "walk: no skeleton at 2 s (reviewer's walk, 11 Dec)" to the line on the next touch; my walk above closes the gap, so it does not block.
2. **Nit** — `product/qa/CAPABILITIES.md:214`, process: builders do not set qa status (way of working); the PR body says the tech lead asked for this line and offers it as a proposal if qa must own it. Fix: none needed if the tech lead's ask stands; qa may re-stamp it after its next after-merge run.

Journey score: not given; this is a records-only qa proof with no screen change, so the full journey-test score does not apply. The speed criterion holds on my run.
