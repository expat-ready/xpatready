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

## Today: forecast:F-20261218T1025Z (Fri 18 Dec 15:55 IST)
| Chain | P50 | Buffer | P90 | Buffer used |
|---|---|---|---|---|
| Film 1 (last retest) | Sat 19 Dec 23:42 IST | 9.6 h | Sun 20 Dec 09:18 IST | green (0%) |
| R1 bar | Tue 22 Dec 17:42 IST | 14.04 h | Wed 23 Dec 07:45 IST | green (0%) |

Limiting resource on both: the qa retest lane (0.5 h a row, proposed, one lane). Bounds PASS: Film 1 31.78 h ≥ CPM 9.63 h and ≥ qa 31.0 h; R1 97.78 h ≥ CPM 35.73 h and ≥ qa 97.0 h. Lever: +1 qa retest lane brings Film 1 15.5 h and R1 48.5 h sooner; +2 build lanes, +2 reviewer lanes, +1 check place and founder clicks at any hour each bring 0 h. Losses (beside the plan): availability 283 min, performance 161 min, quality 2,025 min (41 Approve resets).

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
* The PR is open with `ESTIMATION.md`, `forecast.py` and its output on today's data: yes (F-20261218T1025Z).
* The check fails on a stale or hand-typed number and passes on fresh output: `forecast.py --self-test` PASS, cases: fresh forecast line PASS; hand-typed date FAIL; forecast.json over 2 h old FAIL; an older forecast id FAIL; a date not in the forecast FAIL; a completion-register ETA not in the forecast FAIL; a past record is not a forecast PASS; a plan row without size, files or depends-on FAIL; a planted engine finish under its bound FAIL.
* Round 1 of review (fresh reviewer, 4 Important, all fixed): a date must match the forecast's own date in month, day, weekday and time, and the date of the bar written before it (wrong time, wrong month, swapped bars and swapped dates in a two-bar line all FAIL); "due", "target", "deadline", "finish", "ships", "ready by" are forecast words, and a line naming Film 1, R1, a release, a milestone or "by" with a later date is a forecast (a decision dated today is a record); a hand-computed case pins both bounds (Film 1 CPM 10.0 h, qa 1.0 h; R1 CPM 10.0 h, qa 4.0 h); `--verify` recomputes both bounds from the committed `plan.json`, so a hand-edited `forecast.json` FAILs; bounds take rows in topological order (a Lead's dependency on a later-ranked row counts; a cycle fails naming its rows); a finish exactly at its bound passes. Each was checked by a mutation in a scratch copy: `/60` to `/600` in either bound, no time, month or per-bar check, rank order instead of topological, no recompute of the CPM bound: each makes the self-test FAIL.
* Round 2 (1 Important, 2 Nits, all fixed): each date is read on its own. A date before the day of the check (IST) is a record. A date written after a decision row that DECISIONS.md holds is the founder's decided target. Only the other dates are forecast dates, so "P-1107 (founder): … Film 1 by Sun 20 / Mon 21 Dec", "CR-735 was due 16 Nov; closed 17 Nov." and a P-row's own "due ~20 Dec" pass; a wrong forecast date beside a decided one, an unknown P-row and today's "P50" still FAIL. Years are read ("12 Mar 2026" is past). `verify()` takes its inputs, so the self-test runs it and catches the recompute call being removed. Swept over every line of main's STATE.md, release plan and reports as if added: 2 of 2,967 fail (an undated target in the release plan, and an old report quoting a forecast without its id), against 35 before.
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
