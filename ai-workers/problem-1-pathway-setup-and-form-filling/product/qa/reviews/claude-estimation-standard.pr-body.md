Title: ESTIMATE-STD: dates from capability and capacity, one engine (OR-Tools CP-SAT) checked by two bounds; replaces P-1110 (4)

**The founder merges this PR** (it changes `.github/workflows/ci.yml`, a pipeline file). His one click: **Merge** on this PR, once `ci` is green and the fresh reviewer's Approve is on the head.

# ESTIMATE-STD: dates from capability and capacity, one engine, checked by two bounds (replaces P-1110 (4))

## What and why
The founder rejected dates forecast from the last 24 h of measured speed: those hours came from a broken pipeline (main red about 4.5 h, 28% of batches failed, 35% of batch machine hours lost; root-cause pack and bug clusters on lead/2026-12-17). This PR plans from what the team can do on a healthy day and what it has, and keeps losses beside the plan, never inside it.

**Healthy** (Lead 19): main green for the whole window (no red push run of `pr-suites` on main), the batch passed first time, first-round Approve.

1. **Task times are measured medians of healthy PRs** by size class (`tools/standard-times.py`, 14 days, 1,178 merged PRs read, 94 healthy product/test PRs), each with n and PR numbers in `state/standards-measured.json`. A time with fewer than 5 samples says "measured, n<5"; none says "proposed (no healthy sample)" and uses the founder's approved standard (18 Dec) from `state/standards.json`.
2. **Size S/M/L by countable facts:** L = a new migration, 2+ new screens or more than 15 files; M = a breaker item, new api/contracts, one new screen or 6-15 files; S otherwise.
3. **PR types by files** (records/decision, docs, settings/pipeline, check/test-only, product), each with its own steps, queue, reviewer and founder click.
4. **Dependencies:** rows that touch the same file, or a contract another row imports, run in rank order; a contract changer comes before its consumers.
5. **One engine, OR-Tools CP-SAT** (resource-constrained scheduling: build, reviewer, Lead and qa lanes; queue batches 4/4/6 with `max_parallel_checks` 2; the cap of 8 approved-unmerged PRs; founder clicks 09-23 IST). No diagram.
6. **Two proven bounds in `forecast.py`:** (a) the CPM longest path with unlimited resources; (b) total work ÷ capacity per resource. The engine's finish must be ≥ both, or the check fails.
7. **Critical Chain:** no padding per task; one buffer per chain (square root of the sum of squares of p90 − median along the chain); buffer use green/amber/red (fever chart).
8. **Enforced:** `forecast.py --verify` in `ci.yml` (jobs `ci` and `fast`) fails a PR whose founder-facing files carry a forecast date not in the latest forecast, without `forecast:<id>`, from an older forecast, or from a `forecast.json` over 2 h old; and fails when a plan row lacks size, files or depends-on, or the engine finishes under a bound.
9. **Lanes start only from `lane_starts`** in `state/forecast.json`; every date is explained by its dependency chain and the limiting resource.

Research, with citations, in `ESTIMATION.md`: reference-class forecasting (Kahneman and Tversky; Flyvbjerg), CPM (Kelley and Walker 1959), resource-constrained scheduling (RCPSP) and CP-SAT, Critical Chain (Goldratt 1997; Leach), Kanban service-level expectation and Little's law (Little 1961; Vacanti), Monte Carlo (and why it is not used: it would resample the bad days), OEE (loss accounting only), DORA (health signals, not a forecast), EVM (the 50/50 rule).

## Today: forecast:F-20261218T1302Z (Fri 18 Dec 18:32 IST; replaces F-20261218T1025Z, which left out the retests of merged fixes)
| Chain | P50 | Buffer | P90 | Buffer used |
|---|---|---|---|---|
| Film 1 (last retest) | Sun 20 Dec 05:02 IST | 10.48 h | Sun 20 Dec 15:31 IST | green (0%) |
| R1 bar | Tue 22 Dec 22:32 IST | 14.58 h | Wed 23 Dec 13:07 IST | green (0%) |

Limiting resource on both: the qa retest lane (0.5 h a row, proposed, one lane). Bounds PASS: Film 1 34.5 h ≥ CPM 7.53 h and ≥ qa 34.5 h; R1 100.0 h ≥ CPM 33.9 h and ≥ qa 100.0 h. Lever: +1 qa retest lane brings Film 1 16.7 h and R1 49.7 h sooner; +2 build lanes, +2 reviewer lanes, +1 check place and founder clicks at any hour each bring 0 h. Losses over the 24 h before 18:22 IST (measured by F-20261218T1252Z, the clean-baseline run; beside the plan): availability 173 min, performance 170 min, quality 1,830 min (2 isolated failed batches; 38 Approve resets).

## Engine gate
STANDARDS §1: the gap is a scheduler that computes a resource-constrained critical path with proof against bounds; GitHub Issues/Projects stores fields and draws a roadmap but has no dependency maths or resource limits, so it cannot compute one. Options: TaskJuggler (free, GPL; good CPM and resource levelling, but a Ruby tool with its own language and a heuristic levelling that gives no optimality status), OR-Tools CP-SAT (free, Apache-2.0, Python wheel, exact cumulative constraints, returns OPTIMAL/FEASIBLE), paid Critical Chain tools (ProChain, Exepron, LYNX: refused at US$0). Chosen: OR-Tools CP-SAT, `ortools==9.15.6755` pinned in `product/tools/forecast-requirements.txt`, installed only in CI and by whoever runs `forecast.py`; US$0; no network at run time beyond GitHub reads.

## Files
* `product/ESTIMATION.md`: one plain page for the founder, the class table, PR types, contracts, the engine gate, the lever table, what it cannot know.
* `product/tools/forecast.py`, `product/tools/standard-times.py`, `product/tools/forecast-requirements.txt`.
* `product/state/`: `standards.json` (approved standards, the fallback), `standards-measured.json`, `resources.json`, `plan.json`, `forecast.json`, `forecast.md`, `forecast-history.jsonl`, `forecast-baseline.json`.
* `.github/workflows/ci.yml`: the check (jobs `ci` and `fast`).
* `product/DECISIONS.md`: new row **P-1118**, "replaces P-1110 (4)"; P-1110 stays word for word. P-1106 to P-1117 came in with merges of main (P-1111 there is the founder's standard times, so this row is P-1118); P-1110 (4) stays word for word.
* `product/RULES.md`: line 1 and a row point at P-1118; main's line 1 before it is kept word for word in `product/history/RULES-asof-chain-2026-12-18-estimate-std.md`.

## Done when; stop after 3 tries on any step
* The PR is open with `ESTIMATION.md`, `forecast.py` and its output on today's data: yes (F-20261218T1302Z).
* The check fails on a stale or hand-typed number and passes on fresh output: `forecast.py --self-test` PASS, cases: fresh forecast line PASS; hand-typed date FAIL; forecast.json over 2 h old FAIL; an older forecast id FAIL; a date not in the forecast FAIL; a completion-register ETA not in the forecast FAIL; a past record is not a forecast PASS; a plan row without size, files or depends-on FAIL; a planted engine finish under its bound FAIL.
* Round 1 of review (fresh reviewer, 4 Important, all fixed): a date must match the forecast's own date in month, day, weekday and time, and the date of the bar written before it (wrong time, wrong month, swapped bars and swapped dates in a two-bar line all FAIL); "due", "target", "deadline", "finish", "ships", "ready by" are forecast words, and a line naming Film 1, R1, a release, a milestone or "by" with a later date is a forecast (a decision dated today is a record); a hand-computed case pins both bounds (Film 1 CPM 10.0 h, qa 1.0 h; R1 CPM 10.0 h, qa 4.0 h); `--verify` recomputes both bounds from the committed `plan.json`, so a hand-edited `forecast.json` FAILs; bounds take rows in topological order (a Lead's dependency on a later-ranked row counts; a cycle fails naming its rows); a finish exactly at its bound passes. Each was checked by a mutation in a scratch copy: `/60` to `/600` in either bound, no time, month or per-bar check, rank order instead of topological, no recompute of the CPM bound: each makes the self-test FAIL.
* Round 2 (1 Important, 2 Nits, all fixed): each date is read on its own. A date before the day of the check (IST) is a record. A date written after a decision row that DECISIONS.md holds is the founder's decided target. Only the other dates are forecast dates, so "P-1107 (founder): … Film 1 by Sun 20 / Mon 21 Dec", "CR-735 was due 16 Nov; closed 17 Nov." and a P-row's own "due ~20 Dec" pass; a wrong forecast date beside a decided one, an unknown P-row and today's "P50" still FAIL. Years are read ("12 Mar 2026" is past). `verify()` takes its inputs, so the self-test runs it and catches the recompute call being removed. Swept over every line of main's STATE.md, release plan and reports as if added: 2 of 2,967 fail (an undated target in the release plan, and an old report quoting a forecast without its id), against 35 before.
* Lead 21's read (fixed): bugs whose fix is merged but not yet retested now get one retest-only row per bar (`QA-film1`, `QA-r1`, `QA-after`; stage `merged`, only the retest task, 0.5 h a row). A new check makes every open bug of a cluster sit in exactly one plan row: it is listed in `plan.json` and `--verify` FAILs on it. Its first live run found 6 bugs counted twice (two open PRs naming the same bug, or a qa retest PR naming the bugs it closes), so a bug now stays with one PR: product PRs before a qa PR, the PR closest to merge first. A missing or empty clusters file stops the forecast with an error. Self-tests cover each of these, and each fix was mutation-checked. The forecast was rerun from a clean baseline (F-20261218T1302Z): Film 1 P50 moves about 5 h later and R1 about 4.7 h later, while the earlier F-20261218T1025Z dates stay unquoted.
* Fresh review of the Lead 21 commit (2 Important, 2 Nit; all fixed). The test now has a merged PR fixing three bugs across both bars, and asserts `QA-film1` [1, 2] with a 2 × 0.5 h retest and `QA-r1` [5]. Coverage is recomputed by `--verify` from plan.json itself: `plan_doc` (used by `main()` and the self-test) stores the clustered open bugs, and a plan.json without that list FAILs. An end-to-end test checks that the written plan.json passes, and that a bug in two rows or a dropped retest row FAILs, naming the bugs. A merged row holds nothing up in the CPM bound, as in the engine, and retest-only rows are not counted as test PRs. Mutations checked: one retest a row, R1's awaiting bugs dropped, plan.json without the list, `verify()` skipping coverage, `compute` dropping coverage, the old bound rule, and the old type count each FAIL the self-test (81 PASS). `main()` writing plan.json some other way is caught by `--verify` on the committed file. Left for the Lead (pre-existing): a bug counts as awaiting retest when any merged PR mentions it, even one that only lists it as left for others (#7494: QA-1345, QA-509).
* `standard-times.py --self-test` PASS; `check-docs.sh` docs OK; `decision-impact.sh` exit 0; `forecast.py --verify --base origin/main` PASS.
* The DECISIONS row is in: P-1118.
* `ci` green and a fresh reviewer's Approve on the head.

## Questions (also as "Question for the tech lead" comments)
1. Resources in `state/resources.json`: build lanes 10, reviewer lanes 4 (assumed), qa lanes 1, founder hours 09-23 IST (assumed), 3 rows a PR for multi-PR clusters.
2. Build time is measured from a PR's first commit, so reading before it leaves no trace: a "Started: <time>" line in PR bodies would close it.
3. qa retest 0.5 h a row and shape 0.5 h have no healthy sample yet (proposed); qa is the limiting resource, so its measured time moves both dates most.

## Left out (named for the Lead, P-582)
* `openapi.json` is generated from the contracts but its `--check` is not in CI (4 updates against 113 contract changes in 14 days): a follow-up row.
* The Enforcer's 15-min checklist does not run `forecast.py --verify` yet; CI covers every PR.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJr1NJLoHhTLUaunTx6
