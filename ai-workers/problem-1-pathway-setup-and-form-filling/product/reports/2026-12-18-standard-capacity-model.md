# Standard-capacity forecast model (Lead 19, 18 Dec 2026, 15:2x IST; replaces the 24 h-throughput method of the root-cause pack)

The founder's ask (typed to Founder desk 6, 15:5x IST): forecast from standard capacity (OEE, Theory of Constraints), not from a broken day. The plan uses standard times per stage. Losses are tracked apart, as Availability, Performance and Quality, each with a cause and an owner. **The standard times in §2 are a proposal for the founder to approve.** Each one says whether it is measured on healthy runs or proposed.

## 1. Remaining-work inventory now (Film 1 path and Majors first; GitHub and origin/main, 15:2x IST)
| Stage | Items | Count |
|---|---|---|
| To shape or not started (Film 1 shell parts) | UI-10, UI-7, UI-3, UI-A2, UI-8b, UI-5 (waits on #7631) | 6 |
| To start (bug clusters before Film 1 with no lane yet; `reports/2026-12-18-bug-clusters.md` §3) | A (route guard; partly in the retest lane), B, C, D, G, K, L, S, AK (records, the Lead) | 9 (Unconfirmed overlap with HOLD-1) |
| Building (a lane is on it) | UI-4 #7730, UI-1b #7731, UI-9, UI-2 #7677, UI-8 #7679 (own reds), SE2 #7723, BB-B, QA-1420, QA-1421, CORP-GOLDEN (not started) | 9 + 1 |
| In review | #7634 (R2), #7630 (R2), #7680 and #7627 (own reds), #7635 | 5 |
| CI and merge queue (approved) | #7631 #7703 #7682 #7681 #7674 #7678 #7572 #7708 #7714, #7659 and #7700 (checks rerunning) | 11 |
| Founder gate (pipeline files) | #7698, #7690, #7691, #7692, #7696, #7715 (Ready) | 6 |
| Merged, waiting for the qa retest | QA-1340, QA-1341, QA-1363, QA-358, QA-360, QA-407 | 6 rows |
| Proven | Release 1 Works 110/110 (Enforcer C06; the tracker says 109: qa names the row tonight) | - |

## 2. Standard time per stage when healthy (PROPOSED; founder to approve)
| Stage | Standard | Basis |
|---|---|---|
| Shape a row (the Lead) | 0.5 h | proposed |
| Build one row = one PR (small fix or one shell part) | 4 h; a bug cluster or a new screen 6 h | proposed (the speed plan's lane plan) |
| First review (fresh Opus reviewer) | 1.5 h | proposed; a breaker adds 1 h (money, permissions, sign-in) |
| Diff-only re-review | 0.75 h | proposed |
| PR checks (ci + pr-suites) | 45 min | proposed (Unconfirmed until measured on green main) |
| Merge queue: one product batch | 60 min, up to 4 PRs (batch_size 4) | **measured**: median 55 min over the 40 batches that merged in 24 h (p75 61) |
| Merge queue: standard capacity | **4 product PRs per hour** while main is green (2 batches in parallel, the 2nd stacked on the 1st, so about 1 batch of 4 lands per hour) | .mergify.yml (batch_size 4, max_parallel_checks 2) × the measured batch time |
| qa retest after a merge | within 2 h; 0.5 h per row in a round | P-1090 (2 h) |
| Founder click (pipeline merge, Ready) | within 1 h in his day | proposed |
| **One item, start to merged (healthy)** | **about 7.5 h** (4 build + 0.75 checks + 1.5 review + 0.25 fixes + 1 queue) | sum of the above |

## 3. The constraint and the plan (P50)
- **When main is green, the constraint is the build-and-review lanes, not the queue.** About 40 Film 1 path items remain (§1: 6 + 9 + 10 + 5 + 11 = 41, without the founder-gate PRs).
  - The queue at 4 PRs/h clears 41 in about 10 h.
  - The lanes, about 10 building at once at 7.5 h per item, take about 31 h (4 rounds).
- **P50 = 41 items ÷ (10 lanes ÷ 7.5 h) ≈ 31 h from 15:30 IST Fri: about Sat 19, 22:30 IST** for the last Film 1 path merge. The cut-off is Sun 20 14:00 IST, so the margin is about 15 h.
- **When main is red, the queue's capacity is 0**: today 4.5 h lost to main red, and the 18 approved PRs were waiting on it. That is a loss (§4), not part of the plan.
- **Majors:**
  - QA-1340, 1341, 1363 close at the first retest round (standard 2 h after the lane starts): **tonight ~18:00 IST.**
  - QA-1342 (#7630) and QA-1343 (#7627): review + queue + retest ≈ 4.5 h from their green head: **~20:00-22:00 IST tonight.**
  - QA-1420 and QA-1421: 7.5 h + 1 h for the breaker + 2 h for the retest: **~02:00 IST Sat**, likely Sat morning with night pacing.
  - QA-1072 (Film 2, #7659): queue + GJ7 walk: Sat 19 midday.
  - QA-1059 (staging passkey): after Sunday (P-1102).

## 4. Losses, tracked apart at every check (OEE)
| Loss | Measure | Cause and owner | Today (24 h) |
|---|---|---|---|
| Availability | minutes main is red (queue capacity 0) | the PR that turned main red; owner: the Lead (revert-first, #7698) | about 270 min (pf11 17 Dec; launch options 18 Dec) |
| Performance | batch minutes over the 60 min standard; jobs waiting for machines | runner cap (180 jobs), SHARDS; owner: pipeline (the Lead) | not yet measured per batch (next check) |
| Quality | failed batches (and the batches closed behind them); Approve resets (extra review rounds) | the PR's own red, flaky tests, main red; owner: the lane or reviewer | 20 of 71 batches failed (16 main red); 45 extra review rounds |
- **P90 = P50 + a named buffer.** Buffer = today's measured loss rate on the remaining hours: Availability 19% (270 of 1,440 min) plus Quality about 10% (one bounce of about 1 h per 4 items). **About +30%: P90 ≈ Sun 20, 08:00 IST**, still inside the 14:00 cut-off.
- **Forecast vs actual at every check:** one line per check, "P50 now / P50 at the last check / slip in minutes = the Availability, Performance or Quality loss that caused it, with its cause and owner".
