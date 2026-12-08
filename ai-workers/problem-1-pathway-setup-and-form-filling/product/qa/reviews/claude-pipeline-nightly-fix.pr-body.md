Title: pipeline: nightly — root causes of the red nights since 6 Dec; plan names an R1 row's journey instead of failing bare

Gate file (`.github/workflows/nightly.yml`): a **draft**; the founder merges it (P-188). Live AI off, US$0, no run cancelled (P-371).

## Explainer
What changed: the nightly's `plan` step, when "Run workflow" names an R1 row (e.g. `R1.5`), now fails with the command that re-tests it (`gh workflow run walks.yml -f journeys=j_5`) as a `::error` annotation and in the run summary, instead of a bare "not a capability id". C ids, the full set and every other job are unchanged.
Why: the NIGHTLY-FIX brief (Lead 63, 8 Dec): no green full nightly on main since at least 6 Dec. This PR names each failure's root cause; only one of them lives in `nightly.yml` or `tools/`.
What could break: nothing on the schedule or a full "Run workflow" (the plan step's path for an empty or C-id input is byte-for-byte the same output; dry check below).

## Root causes, each with its log line
| Run · job | Log line | Root cause | Owner |
|---|---|---|---|
| 47824721531 (7 Dec 12:53 UTC, workflow_dispatch) · `plan`, step "full set, or the named capabilities' packs?" | `CAPS: R1.5` … `not a capability id: "R1.5" (want e.g. C11.10)` / `##[error]Process completed with exit code 1.` | The dispatch named an R1 row. Packs are keyed `C<n.n>` (`gate-b.mjs` `PACK`, `works-set.mjs --run`); an R1 row has no pack, its re-test is its journey. The step worked as written; its message did not say what to run instead. Same mistake on 21 Nov (44912302675, R1.4; `qa/reports/2026-11-21-r14-pf12b3.md`) and acknowledged on 7 Dec in `qa/reports/2026-12-07-capability-R1.5-gh-walk.md` ("qa's ask was wrong"). | **ours, fixed here** |
| 47732223162 (7 Dec) · `suites (23)` | `FAIL  PA6 pass: after a save, focus is back in the note box and a polite line says so` (check_fo4p2b_prospect_activity_browser.ts, 29/30) | Product test timing; already fixed on main by 8491502b "screens: retry fix check_fo4p2b PA6 — the note box gets focus at once after a save", 7 Dec 03:13 UTC, after this run's head e7b743b48. | screens, done |
| 47732223162 · `walks batch 1` | `##[error]FAIL  j_10: FAIL (exit 1, 17 PASS, 4 FAIL, 0 HELD)` — W2 platform "881 probes, 84 not as ruled on 21 routes", W2 front-office "POST /api/front-office/me/calendar/connect/:provider missing → 404", W2 money 7, W3 | R1.10's probe walk: product rows QA-861, QA-862 (Fixed), QA-863 (test's own path values), QA-882, QA-883, QA-884. | **row for the tech lead** (below) |
| 47732223162 · `walks batch 1` | `##[error]FAIL j_15: no journey (P-405)` | R1.15 marked Works with no `j_15.ts` at the run's head; `tests/journeys/j_15.ts` landed 7 Dec 03:10 UTC (253b8c18), after the run. | done |
| 47732223162 · `walks batch 3` | `##[error]FAIL  j_70: FAIL (exit 1, 21 PASS, 8 FAIL, 0 HELD)` — `CS-D7 W2 pass: the passport line's menu offers "Document flags…" … crashed: locator.click: Timeout 30000ms exceeded.` then 7 lines that follow from "no flags dialog" | R1.70: the Documents panel's second action fails (QA-866, cause not proven, runtime lane). | **row for the tech lead** |
| 47732223162 · `walks batch 3` | `##[error]FAIL  j_77: FAIL (exit 1, 75 PASS, 1 FAIL, 0 HELD)` — `J-77 W7 pass: with an earlier-stage filing never submitted, Close is not offered; the panel counts 1 of 2 decided …` got "0 of 2 decided" | R1.77: QA-917 (in the test; Fixed, qa retest on the next nightly) and QA-921 (j_77 W3, Open, screens). | **row for the tech lead** |
| 47732223162 · `walks-report` | `##[error]red 2 nights running: R1.10 (qa: a qa/BUGS.md row each)` | Follows from j_10 red on 6 and 7 Dec; the job works as designed. | follows j_10 |
| 47594909044 (6 Dec) · `suites (4)` | `FAIL  QA-860 T4 (R1.102 BR-1 fail side): "/" typed in another text field stays in that field — {"value":"","inBox":true}` | QA-876 ("fault, not flake"), Fixed by the screens lane 6 Dec; part 4 green on 7 Dec. | screens, done |
| 47594909044 · `walks batch 1` / `walks batch 4` | `FAIL j_10 …`; `##[error]FAIL  j_111: FAIL (exit 1, 16 PASS, 1 FAIL)`, `##[error]FAIL  j_119: FAIL (exit 1, 25 PASS, 1 FAIL)` | j_10 as above; j_111 and j_119 walked green on 7 Dec (batch 4 green). | done / j_10 row |

Nothing in `nightly.yml` or `product/tools/` caused a suite or walk failure: every one is a product or test row above, none fixed blind.

## Rows for the tech lead (not fixed here)
* **R1.10 · j_10** red two nights (6, 7 Dec): QA-863 (j_10's own Sample path values, `:switchName` etc.; test-only), QA-882/883/884 (field naming and key-before-body on our console's doors). Until these land, every nightly's `walks-report` stays red on R1.10, so "a green full nightly" depends on them.
* **R1.70 · j_70** QA-866 (second upload / flags dialog on the Documents panel, Major, runtime to confirm the cause).
* **R1.77 · j_77** QA-921 (Open, screens).

## Why no 8 Dec scheduled run exists (yet): GitHub's, not ours
Evidence, GitHub API, 8 Dec 05:02 UTC:
* `GET actions/workflows/nightly.yml` → `"state":"active"` (not disabled; the repository is busy, so the 60-day inactivity rule does not apply). The cron `23 20 * * *` is unchanged on main since b39997ba (5 Dec); it is the repository's only `schedule:` workflow, and main's copy passes actionlint (below), so GitHub can read it.
* Scheduled runs' `created_at` against their 20:23 UTC tick: 25 Nov 03:35 (+7.2 h), 26 Nov 02:54, 27 Nov 02:57, 28 Nov 02:48, 29 Nov 01:25, 30 Nov 02:02, **1 Dec 09:26 (+13 h), 2 Dec 16:16 (+20 h)**, 3 Dec 20:36, 5 Dec 02:31, 6 Dec 01:47, 7 Dec 01:56. GitHub has created this schedule's runs 5 to 20 hours late for weeks, and one tick (2 or 3 Dec) got no run at all.
* At 05:02 UTC on 8 Dec the 7 Dec 20:23 UTC tick was 8.6 h old, inside that measured lateness. GitHub's documented rule: "The `schedule` event can be delayed during periods of high loads of GitHub Actions workflow runs. High load times include the start of every hour. If the load is sufficiently high enough, some queued jobs may be dropped." (docs.github.com, "Events that trigger workflows" › schedule). Our cron already avoids the top of the hour (D5).
* `nightly-watch.py` raises its ACT only after 30 h with no scheduled start (`MISSED_H = 30`), which fits this lateness; it would fire at 7 Dec 01:56 + 30 h = 8 Dec 07:56 UTC (13:26 IST) if nothing arrives.
Nothing for us to fix in the workflow. If the founder wants a night not to depend on GitHub's queue, the lever is outside this PR: the Lead starts it by hand (`gh workflow run nightly.yml` on main) when `nightly-watch.py` raises its 30 h ACT. A second cron line would make two scheduled runs a night and break `walk-plan.mjs previous-night` (newest scheduled run, 12-36 h old), so I did not add one.

## Proof: dry check (the dispatch was refused to this lane)
`gh api -X POST …/actions/workflows/nightly.yml/dispatches` was refused by the lane hook (P-911: a lane's REST writes are its own draft PR and comments only). So the plan step's script, extracted from this branch's `nightly.yml` with a YAML parser, was run in bash with `GITHUB_OUTPUT`/`GITHUB_STEP_SUMMARY` files:
| `capabilities` | exit | `caps` output | summary |
|---|---|---|---|
| (empty) | 0 | `[]` | **Full nightly set** on 24 parts … (unchanged) |
| `C11.10 C5.4` | 0 | `["C11.10","C5.4"]` | **Re-test** of C11.10 C5.4 (unchanged) |
| `R1.5` | 1 | — | `::error title=nightly plan::R1.5 is a Release 1 row: its re-test is its journey, not a pack. Run: gh workflow run walks.yml -f journeys=j_5 …` |
| `C11.10,R1.4` | 1 | — | the same for R1.4 → `j_4` |
| `foo` | 1 | — | `not a capability id: "foo" (want e.g. C11.10)` (unchanged) |
Also: actionlint (the version and checksum `workflow-lint.yml` pins) clean on `nightly.yml`; `tests/check_pf8r_nightly_job.ts` 6/6. For a live proof, the Lead or founder may run:
`gh workflow run nightly.yml --ref claude/pipeline-nightly-fix -f capabilities=C11.10` (plan passes, one pack) and `… -f capabilities=R1.5` (plan fails with the new line).

## Done when
Each failure's root cause named with its log line (above) · the fix in (`nightly.yml` plan step) · the plan step shown passing (dry check above; dispatch refused by P-911) · the reviewer's Approve names the current head.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKov5NiDYdHEp1diJqnL
