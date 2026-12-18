# Estimation standard (ESTIMATE-STD, P-1118; replaces P-1110 (4))

## For the founder, in one page
**Healthy run, the only kind we learn from.** A past PR counts as healthy when all three hold:
- **main was green the whole time:** no red push run of pr-suites on main between its first commit and its merge;
- **the reviewer approved in the first round**, with no re-review;
- **its merge batch passed first time.**

Times from broken days are never used. They show up as losses, beside the plan.

**How a date is made**, every check, by `tools/forecast.py`:
1. **Size every row.**
   - Each row is S, M or L by countable facts: files touched, new schema, new API, new screens, sign-in/permission/money.
   - Each row is also one of five PR types, by its files: product, test, pipeline, records or docs.
   - Each step's time is the **median of healthy past PRs of that size or type**, with the sample size and PR or run numbers.
   - This is reference-class forecasting (Kahneman and Tversky 1979; Flyvbjerg 2006).
2. **Draw the dependencies.**
   - Two rows that touch the same file go one after the other.
   - A row that changes a shared contract goes before the rows that import it.
   - Everything else runs side by side.
   - This is the Critical Path Method (Kelley and Walker 1959).
3. **Fit the work on the real resources** with one proven engine, Google OR-Tools CP-SAT. The resources are:
   - build lanes, reviewer lanes, the qa lane and the Lead;
   - the merge queue's 2 check places, shared by every queue: product batches of 4, pipeline 4, records 6;
   - the cap of 8 approved-but-unmerged PRs;
   - the founder's click hours.

   This is the resource-constrained project scheduling problem, RCPSP (Blazewicz et al. 1983).
4. **One safety margin, at the end.**
   - Each step is planned at its median, with no padding.
   - Each chain gets one project buffer: the square root of the sum of squares of each step's (p90 − median). This is Critical Chain (Goldratt 1997; Leach 2000).
   - **P50 = the engine's finish; P90 = P50 + the buffer.**
   - How much buffer is used, against how much of the chain is done, is the one health signal: green, amber or red.
5. **Two textbook checks on the engine.** Its finish must be at least:
   - (a) the longest dependency path with unlimited people (CPM); and
   - (b) the busiest resource's total work ÷ its capacity.

   If either fails, the check fails and the date is not quoted.

**Today** (forecast:F-20261218T1252Z):
- **Film 1 path, last retest:** P50 Sun 20 Dec 04:52 IST; P90 Sun 20 Dec 15:21 IST; buffer 10.48 h, green.
- **R1 bar:** P50 Tue 22 Dec 22:22 IST; P90 Wed 23 Dec 12:57 IST.
- **The limiting resource is the single qa retest lane.** Both chains end in back-to-back retests.
  - One more qa lane brings Film 1 16.7 h sooner and R1 49.7 h sooner.
  - The retests include bugs whose fix is merged but not yet retested: one retest-only row per bar (`QA-film1`, `QA-r1`, `QA-after`).
  - More build lanes, reviewer lanes or check places change neither date.

The founder's screen is `state/forecast.md`: one table of chains, P50, buffer and zone, then the critical chain, the limiting resource and the levers. No diagram.

## Size classes and standard times (reference classes, healthy PRs merged 4-18 Dec)
The machine copy is `state/standards-measured.json`, written by `tools/standard-times.py` from 1,178 merged PRs. 637 of them carry a reviewer verdict line; 94 healthy product and test PRs give the class medians.

**Size class rule** (script-checked in `standard-times.py --self-test`):
- **L:** a new migration, or 2 or more new screens, or more than 15 files.
- **M:** a breaker (sign-in, password, permission, role, money, pay, trust, session), or a new API or contract file, or 1 new screen, or 6-15 files.
- **S:** anything else.

| Key | Step | Median | p90 | n | Basis and sample |
|---|---|---|---|---|---|
| `build:S` | build, small | 0.16 h | 0.52 h | 26 | measured: #7609 #7577 #7598 … |
| `build:M` | build, medium | 0.35 h | 3.84 h | 40 | measured: #7595 #7593 #7599 … |
| `build:L` | build, large | 3.86 h | 14.74 h | 28 | measured: #7361 #6812 #6158 … |
| `review:S` / `review:M` / `review:L` | first review to Approve | 0.20 / 0.49 / 0.47 h | 1.20 / 1.05 / 1.65 h | 26 / 40 / 28 | measured, same PRs |
| `checks:S` / `checks:M` / `checks:L` | PR checks (longest green ci run on the approved head) | 0.23 / 0.21 / 0.20 h | 0.41 / 0.32 / 0.26 h | 22 / 33 / 25 | measured: runs 50064237902, 50047579084, 49763397178 … |
| `rereview` | diff-only re-review (second-round PRs, main green) | 0.13 h | 1.50 h | 33 | measured: #7608 #7592 #7493 … |
| `batch:product` | one code merge batch (green, main green, 15 min or more) | 0.79 h | 1.13 h | 612 | measured: runs 47415599820 … |
| `founder_click` | approved pipeline PR to merged | 0.44 h | (2 × median) | 1 | measured, n<5: #5900 |
| `shape` | the Lead shapes a row | 0.5 h | 1.0 h | 0 | proposed (no healthy sample): shaping leaves no GitHub trace |
| `retest_row` | qa retest, per bug row | 0.5 h | 1.0 h | 0 | proposed (no healthy sample): retest time is not logged |

The fallbacks are the founder-approved proposals of 18 Dec (`state/standards.json`). A p90 with n under 2 is 2 × median (Goldratt's 50% rule), and its basis says so.

## PR types: each has its own path, and all of them are on the schedule
| Type (by files, first match) | Files | Checks that run | Queue (priority, batch) | Reviewer | Founder clicks | Median checks / merge |
|---|---|---|---|---|---|---|
| pipeline | `.github/`, `.mergify.yml`, `.claude/`, hooks, `tools/` | ci fast + tools' self-tests, no product suites | pipeline (2nd, 4) | reviewer lane | yes | 0.23 h / 0.44 h (n 17 / 1) |
| product | app code under studio (api, web, engine, contracts, ports, prisma, deploy) | ci + pr-suites; the batch runs every suite | product (1st, 4) | reviewer lane | no | 0.22 h / 1.79 h (n 54 / 9) |
| test | suites and checks only | ci + the suites named | product (1st, 4) | reviewer lane | no | 0.23 h / 0.79 h (n 26 / 10) |
| records | DECISIONS, STATE, RULES, BACKLOG, qa records, design data | notes checks only (check-docs, decision-impact, this check) | records (3rd, 6) | the Lead (P-385) | no | 0.14 h / 0.11 h (n 28 / 71) |
| docs | other .md and reports | notes checks only | records (3rd, 6) | the Lead | no | 0.21 h / 0.08 h (n 3 / 12) |

Non-product PRs share the 2 check places, the reviewer lanes and the founder, so the engine places them too. Hours each type uses are printed each run in `resource_use_h`. Today: pipeline 5.6 h of founder clicks and 5.0 h of reviewer lanes; records 0.3 h of check places. So they cannot delay product silently.

## Contracts: where they live, and whether lanes keep them current
- **Where they live:**
  - `prototype/studio/contracts/` holds 46 zod contracts, changed 113 times on main in 14 days.
  - `prototype/studio/ports/contracts/` holds 54 port contracts, changed 34 times.
  - `prototype/studio/openapi.json` is generated from the zod contracts.
- **Lanes keep the zod contracts current:** 38 of 306 product PRs changed one, in the same PR as its first consumer.
- **openapi.json is not kept current:**
  - It changed only 4 times in those 14 days.
  - `studio/tools/openapi.ts --check` exists, but no CI job runs it.
  - Proposed as a follow-up row; it is not in this PR.
- **In the graph:** a row that changes a contract file is a predecessor of every row whose files import it. The imports are read from the code.

## The engine (STANDARDS §1 gate)
| Option | What it does | Fit here | Cost |
|---|---|---|---|
| **Google OR-Tools CP-SAT (chosen)** | Constraint solver. RCPSP with cumulative resources, precedences and fixed blocks. Returns OPTIMAL or FEASIBLE with a proven bound. | Python, like `forecast.py`; one pip package; nothing to parse | US$0, Apache-2.0 |
| TaskJuggler | Plain-text tasks, dependencies and resources in; CPM plus a resource-levelled schedule out. Proven since 2006. | Needs a Ruby toolchain and a text-to-report round trip. Its levelling is a priority heuristic, not an optimiser, with no bound to compare. | US$0, GPL-2.0 |
| GitHub Issues dependencies / Projects | Store "blocked by" links, and dates typed by hand on a roadmap view. | No durations, no resources, no levelling, so **no critical path can be computed** from them | US$0 |
| ProChain, Exepron, LYNX (commercial CCPM) | Critical Chain with buffer fever charts. | Built for human project teams; a new account and our data leaves the repo. Prices are on request (their pages are not reachable from this container). | paid: not proposed |
| Our data sources (kept) | Mergify queue statistics; GitHub Actions run data; `flow-measure.py`, `measures.py`. ActionableAgile, Swarmia, LinearB and Sleuth measure flow and DORA. | They measure the past; none schedules on resources. They are health signals only. | US$0 for ours; the others paid |

- **Gate record.**
  - **Problem:** dates must come from capacity, not a broken day.
  - **Integration:** `pip install ortools==9.15.6755` in the copy that runs the forecast. CI does the same for the self-test.
  - **Upkeep:** one pinned version, raised with Dependabot's Python updates.
  - **Data:** none leaves the repo.
  - **Licence:** Apache-2.0.
  - **Reconsider when:** the solve needs over 60 s, or one schedule must be shared with people outside the repo.
- **Cross-check:** not a second tool, but the two textbook bounds above. Today:
  - Film 1: engine 34.5 h ≥ CPM 7.53 h and ≥ qa bound 34.5 h.
  - R1: 100.0 h ≥ CPM 33.9 h and ≥ qa bound 100.0 h.

## If the date is too late: capacity levers (recomputed each run by the engine)
| Lever | Film 1 / R1 sooner today | Cost | Quality risk |
|---|---|---|---|
| +1 qa retest lane | **16.7 h / 49.7 h** | one more cloud session (weekly plan), US$0 paid | none: retests are read-only |
| +2 build lanes | 0 / 0 | two sessions, US$0 paid | more PRs waiting for review and the queue (the cap of 8 holds them) |
| +2 reviewer lanes | 0 / 0 | two sessions, US$0 paid | none while each reviewer stays fresh |
| +1 check place (max_parallel_checks 3) | 0 / 0 | needs more runner jobs (3 × 60 + 56 > 180, P-1104); larger runners are paid per minute | a failed batch throws away more stacked work |
| Founder clicks at any hour | 0 / 0 | the founder's nights | none |

## What it cannot know (judgement, said plainly)
- **Build time starts at the first commit.** The reading a lane does before that leaves no trace on GitHub, so `build:*` is low. The fix is a rule that lanes write "Started: <time>" in the PR body; this is asked as a question for the tech lead.
- **Retest time and shaping are proposed, not measured.** Their logs do not exist. They are the binding numbers today.
- **Some inputs are judgement:**
  - cluster splits: 3 rows per PR when there is no shared cause;
  - the size of unshaped rows (planned as M);
  - the fever-chart zone lines (10% / 30% at the start, plus 60 points by the end);
  - the lane counts in `state/resources.json` (asked on PR #7742).
- **A batch can fail and a reviewer can ask for changes.** Those are losses, measured each check, never planned.
- **Founder clicks:** n = 1.
- **The date check reads day-month dates only** ("19 Dec", "Sat 19 Dec 23:42", "2026-12-19"), the house form. A month-first date ("Dec 19", "the 19th") is not read, so it passes unchecked.

## Enforcement
`ci.yml` runs `forecast.py --self-test` and `forecast.py --verify`. The check fails when:
- (1) a plan row past "to shape" lacks size, files or depends_on;
- (2) the engine's finish is under either bound;
- (3) a line added to STATE.md, `design/release-1-plan.md`, the completion register's ETA, or a report states a forecast without `forecast:<id>` of the latest `state/forecast.json`. Each date is read on its own: a date before the day of the check (IST) is a record; a date written after a decision row that DECISIONS.md holds (for example "P-1107 (founder): Film 1 by Mon 21 Dec") is the founder's decided target, not a forecast; any other date is a forecast date when the line has a forecast word (P50, P90, forecast, ETA, expected, lands, due, target, deadline, finish, ships, done by, ready by), or, for a date after today, names Film 1, R1, a release, a milestone or "by";
- (4) a forecast date is not one of that file's own dates: the same month and day, and the same weekday and time when the line gives them; a date written after "Film 1" or "R1" must be that bar's date;
- (5) such a line is added while that file is over 2 h old;
- (6) `forecast.json`'s bounds differ from the bounds recomputed from the committed `state/plan.json` and standards, or its finish is under them (a hand-edited file); CI does not re-run the engine itself (20 s of solving, and the GitHub reads it needs).

The desk and the Lead start lanes only from `lane_starts` in `forecast.json`. Every date is explained by its `critical_chain` steps, each saying what it waited for: its own previous step, a dependency's merge, or the limiting resource.

**Losses (beside the plan, each check):**
- **Availability:** main red, from the first of 2+ failed batches in a row to the next green one.
- **Performance:** steps over their standard.
- **Quality:** isolated failed batches and Approve resets.

Each loss has a cause and an owner. Forecast vs actual: every slip is attributed to the one largest loss (`state/forecast-history.jsonl`).
