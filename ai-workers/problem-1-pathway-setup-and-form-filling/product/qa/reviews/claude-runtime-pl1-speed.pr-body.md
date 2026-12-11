Title: runtime qa proof: PL-1 R1.80 — the case page loads under 2 s on main (verdict line only, no app code)

Capabilities: R1.80 (case side; PL-1, CR-346)

## Explainer
What changed: one line in `product/qa/CAPABILITIES.md` (PL-1 verdict: Works, with the timings). No app code, no test change.
Why: PL-1 asks for a qa proof that what #5893 merged keeps the case page fast: Overview usable within 1.0 s, every call done within 2.0 s, on main, with the finished demo story.
What could break: nothing; records only.

## Done when; stop after 3 tries, then "Question for the tech lead"
- `tests/check_pl1_case_page_speed_browser.ts` exits 0 on main: **yes**, 3 runs out of 3 (below).
- A PL-1 verdict line in `product/qa/CAPABILITIES.md`: **added** (Works, after the R1.80 row).
- On a miss, a fix row naming the slow call: **not needed**. The slowest single load was 2039 ms for all calls (run 1, first load after the reset); its run's median was 1734 ms.

## Checks and results (isolated copy rt_pl1, port 4436, never :4400; live AI off; US$0)
Each run of the check loads the case page 3 times after the finished story and takes the median.
| Run | main sha | Load | Overview median | All calls median | Result |
|---|---|---|---|---|---|
| 1 (fresh copy, reset + finished story) | d76bbd76e2 | 1.5 on 4 cores | 779 ms | 1734 ms | 13/13, exit 0 |
| 2 (fresh copy, reset + finished story) | 80a7e32b64 | 1.2 on 4 cores | 771 ms | 1703 ms | 13/13, exit 0 |
| 3 (same copy, story already loaded, so no reset step) | 80a7e32b64 | 1.6 on 4 cores | 742 ms | 1674 ms | 12/12, exit 0 |
Median of the three runs: Overview 771 ms (budget 1000), all calls 1703 ms (budget 2000).
PL1-D1 (no lower section reads before the Overview answers, 12 sections), D2 (/prepare read once), D3 (each section shows its skeleton while the Overview reads; none left once loaded; Forms, Notes and the Agent view drawn), D4 (`#forms` loads with the Overview and lands on Forms), B2 (no page error): pass in all three runs.
Run id: local runs 2026-12-11 around 05:50–06:10 UTC in this cloud session. The check does not judge budgets on GitHub-hosted runners (`tests/speed_budget.cjs`: "not judged" there), so there is no Actions run id. Main moved from d76bbd76e2 to 80a7e32b64 during the work; runs 2 and 3 are on the newer one.
"No skeleton left after 2 s" in a person-like walk: the check's D3 lines assert it in a real Chromium on every load. I did no separate manual walk.

Duplicate check: `git log --grep PL-1` on origin/main 80a7e32b64 lists #5893's commits only; no open PR or bug for PL-1; no PL-1 line in CAPABILITIES before this.
Docs read: none.
Cards: unchanged: no app code.
Cost: US$0 (live AI off, no model call).

## Deviations, said
- Builders do not edit `qa/CAPABILITIES.md` (way of working; qa sets status). The tech lead asked this runtime lane for this PL-1 line in the row (11 Dec, 11:4x IST), so I added it. If qa must own it, take the line as the lane's proposal.
- Branch `claude/runtime-pl1-speed` (the tech lead's name), not this session's default branch.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJo6Cvqfkb6PQqzHYDv
