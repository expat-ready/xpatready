# Estimation standard (ESTIMATE-STD; founder 18 Dec 2026; replaces P-1110 (4) by P-1111)

**The rule.** Every founder-facing date or number comes from `tools/forecast.py`. It uses the standard times below, never the last 24 h of measured speed. A broken day is a **loss**, measured and owned. It is never the plan. The tool writes `state/forecast.json`. Any line that states a forecast quotes `forecast:<id>` and only dates from that file. CI fails a PR that does otherwise, or whose `forecast.json` is over 2 h old (§ Enforcement).

This page builds on the Lead's reports/2026-12-18-standard-capacity-model.md (on lead/2026-12-17): its stages, standard times, constraint and loss split stay. Only the P90 buffer changes: a fixed standard replaces the 24 h loss rate.

## Industry practice, and what we take from it
| Practice (source) | What it says | What fits a Claude-lane factory with a merge queue |
|---|---|---|
| OEE (Nakajima, *Introduction to TPM*, 1988; Productivity Press) | Plan at standard rate. Track the losses apart: Availability × Performance × Quality. World class is about 85% (90 × 95 × 99.9). | Plan on standard times. The three losses are measured every check (e). The 85% OEE is our P90 buffer (f). |
| Theory of Constraints (Goldratt, *The Goal*, 1984; *Critical Chain*, 1997) | The system's output is the constraint's output. Plan to the constraint's standard capacity. Protect the date with one named project buffer, not padding in every step. | The merge queue (4 PRs/h with main green) and the build lanes. The tool names whichever binds. One buffer, at the end (f). |
| Kanban SLE and Little's law (Little, *Operations Research* 9(3), 1961; Kanban Guide, kanban.university; Vacanti, *Actionable Agile Metrics for Predictability*, 2015) | Wait = WIP ÷ throughput. Set a service-level expectation per stage and watch item age. Vacanti: Little's law and throughput forecasts hold only while the system is stable. Non-stationary throughput gives false dates. | A standard per stage (b). The cap of 8 approved-unmerged PRs (approved 18 Dec) keeps WIP stable. We do not forecast from throughput while main was red. |
| Monte Carlo on throughput (Vacanti, *When Will It Be Done?*, 2020; Magennis, Focused Objective) | Sample past daily throughput to get a P50/P85 date. It assumes the future system is like the sampled one. | Rejected for dates: our samples come from a changing, broken pipeline (main red ~4.5 h, 28% failed batches on 18 Dec). Kept only as a cross-check later, once 10 green days exist. |
| DORA four keys plus reliability (Forsgren, Humble, Kim, *Accelerate*, 2018; dora.dev) | Deployment frequency, lead time, change fail rate and recovery time, plus reliability, measure delivery health. They are outcomes, not plans. | `tools/measures.py` already reports them. They are health signals beside the forecast, never its input. |
| Critical path and earned value (PMI, *PMBOK Guide*; the 50/50 rule) | Track the remaining work on the longest chain. Credit a task 50% when started and 100% when done. | The inventory (a) is the remaining work. An item in building counts half its build as done. P50 is the end of the longest of the lane, queue and qa chains. |

Sources are cited from the published books and pages named; this container could not open the vendors' or dora.dev pages (proxy allowlist), so no quote is copied.

## (a) Remaining-work inventory (counted by script, every run)
The stages are: to shape, building, in review, CI/queue, founder gate, merged awaiting qa, and proven.
- **To shape:** bug clusters with open rows and no PR naming them.
- **Building:** draft product PRs.
- **In review:** open product PRs not yet approved.
- **CI/queue:** PRs with `review: approved` or `queued`.
- **Founder gate:** approved pipeline or tooling PRs.
- **Merged awaiting qa:** open QA rows named by a PR merged in the last 3 days.
- **Proven:** Release 1 Works in `qa/CAPABILITIES.md`.

Bugs are counted by root-cause cluster and by R1 bar (reports/2026-12-18-bug-clusters.md (on lead/2026-12-17)). The founder approved the bar on 18 Dec: before Film 1 is 14 clusters / 65 rows; before R1 is 23 / 135; after R1 is 7 / 33. A cluster with one shared cause is 1 PR. Otherwise one PR covers each 3 open rows; that 3 is the Lead's to confirm.

## (b) Standard time per stage when healthy — **APPROVED by the founder 18 Dec 2026, 16:1x IST** (Desk 6)
The machine copy is `state/standards.json`. `forecast.py --self-test` fails if this table and that file differ.
| Key | Stage | Standard | Basis |
|---|---|---|---|
| `shape` | Shape a row (the Lead) | 0.5 h | Lead's proposal, approved |
| `build_row` | Build one row = one PR | 4 h | Lead's proposal (speed plan lanes), approved |
| `build_cluster` | Build a bug cluster or a new screen | 6 h | Lead's proposal, approved |
| `first_review` | First review (fresh reviewer) | 1.5 h | approved |
| `breaker_review` | Added for money, permissions, sign-in | 1 h | approved |
| `rereview` | Diff-only re-review | 0.75 h | approved |
| `pr_checks` | PR checks (ci + pr-suites) | 0.75 h | approved (45 min). Measured healthy code-PR ci median 31.6 min (runs 49278912917, 49223761562, 49116998212; 13-14 Dec) |
| `fixes` | Fixes after review | 0.25 h | capacity page sum |
| `batch` | One product merge batch (up to 4 PRs) | 1 h | approved. Measured median 55 min over 40 merged batches; healthy 15 Dec: 66 green of 74, median 50.4 min (runs 49455307498, 49636984266, 49643800099) |
| `retest_window` | qa retest after a merge | 2 h | P-1090, approved |
| `retest_row` | qa time per row in a round | 0.5 h | approved |
| `founder_click` | Founder click (pipeline merge) | 1 h | approved |
| `item_total` | One item, start to merged | 7.5 h | sum: 4 + 0.75 + 1.5 + 0.25 + 1 |

## (c) The constraint and its standard capacity
- **Merge queue:** 4 product PRs per hour with main green. That is `.mergify.yml` product batch_size 4 with max_parallel_checks 2; the second batch is stacked on the first, so about one batch of 4 lands an hour. The runner cap is 180 jobs (P-1106). When main is red the queue's capacity is 0, which is an Availability loss.
- **Build lanes:** 10 lanes (the capacity page §3) ÷ 7.5 h = 1.33 items an hour.

The tool names whichever binds for each bar.

## (d) Plan date (P50)
For each bar, the work adds up: in flight, then before Film 1, before R1, after R1.

P50 = now + max(lane hours ÷ lanes, merges ÷ 4 per hour [+1 h founder click when a gate PR is in it], qa rows × 0.5 h) + one batch (1 h) + the retest window (2 h).

Lane hours per item:
- To shape: 0.5 + 6 + 0.75 + review.
- Building: 2 + 0.75 + review.
- In review: review alone.

Review = 1.5 + 0.25, plus 1 h for a breaker.

## (e) Losses, measured each run since the previous run
| Loss | Measure | Cause and owner |
|---|---|---|
| Availability | Main red: the minutes from the first of 2+ failed batches in a row to the next green batch. | The PR that turned main red. Owner: the Lead (stop the line: revert after 30 min red, approved 18 Dec). |
| Performance | Minutes over standard: green batches over 60 min, and code-PR checks over 45 min. | Runner cap, shards. Owner: pipeline (the Lead). |
| Quality | Each isolated failed batch costs 60 min. Each Approve reset costs 45 min: an Approve on a new head after an earlier Approve. Re-opened rows are also counted. | The PR's own red or a flaky test (owner: its lane), or a reset (owner: the reviewer). |

## (f) Dates
- **P50** is the plan date from (d).
- **P90** = now + (P50 − now) ÷ 0.85.
  - **The buffer:** "OEE world-class standard, 85%", about +17.6% of the remaining plan.
  - **Why this buffer:** it is a fixed industry standard, so a bad day cannot widen it in silence. When measured losses pass 15% of a window, (g) shows the slip and names the loss that ate the buffer.

## (g) Forecast vs actual
Every run appends one line to `state/forecast-history.jsonl`. The line holds the Film 1 P50 before and now, and the slip in minutes. The slip is attributed to the one largest loss in between, with its cause and owner, or to "scope added" when the inventory grew.

## Enforcement
- `ci.yml` runs `forecast.py --self-test` on every PR and batch, and `forecast.py --verify` on every PR.
- On each added line in the founder-facing files (STATE.md, `design/release-1-plan.md`, `design/completion-register.csv` ETA, `reports/*.md`), `--verify` fails:
  - a forecast with no `forecast:<id>`;
  - an id that is not the latest;
  - a date that is not in `forecast.json`;
  - a `forecast.json` over 2 h older than the commit.
- To pass, run `python3 -I product/tools/forecast.py`, commit `state/forecast.json`, and quote the line it prints.
- STATE.md is moving to the private repository; its copy of this check is a follow-up there.
