Title: pipeline: staging-walk waits for a quiet staging instead of skipping on any open deploy run (R1.5 c4 block)

**Lead 7's ask (13 Dec):** R1.5 clause 4 (R15-C4, the deactivation walk) has never run on staging. Find the root cause from the logs, and draft the smallest pipeline fix. It touches `.github/workflows/`, so **the founder merges it**.

## Root cause (from the run logs)
`staging-walk.yml` walks only when **no deploy run at all** is open (`select(.status != "completed") | length` must be 0). On 13 Dec every walk from 11:46 to 13:01 UTC skipped:

| Walk run | Why it skipped |
|---|---|
| 49105804139, 49106318507, 49107109726 | "2 deploy run(s) still open: no walk this time" |
| 49111176395 | "3 deploy run(s) still open" |
| 49112335802 | "4 deploy run(s) still open" |
| 49105578624, 49112718080 | The triggering deploy was cancelled as superseded (skipping is correct here) |

The R15-C4 step reached main after the 09:54 UTC walk, so **it has never run**.

A deploy run stays open far longer than the part that matters. The walk shares the smoke staff user with `deploy-smoke.sh` checks 6 and 8, which run only in the **staging** job's last step. A run, however, is open from its push through waits for runners and concurrency slots:
* Run 49106463939 was created at 11:55. Its build job waited until 12:38, and the run closed at 12:57.
* That run blocked the 12:02 walk, although staging was idle from 12:02 to 12:17.

Production's smoke never signs in (`deploy-smoke.sh`: "production has no smoke staff user").

## The fix (one file: `.github/workflows/staging-walk.yml`)
1. **What "busy" means.** A deploy run counts as busy only while its `build` job is in progress, or its `staging` job is queued or running. A job name the file does not know (a renamed job), or any API error, also counts as busy, so the check fails closed.
2. **Why that margin is safe.** A run whose build has not started is no nearer a smoke sign-in than a run not yet created:

   | Run | Build | Staging job start → smoke step |
   |---|---|---|
   | 49106458781 | 1.5 min | 5.1 min |
   | 49110989927 | 2 min | 5.3 min |

   That totals about 7 minutes, against the walks' 4-minute sign-in budget (`BUDGET_MS = 240_000` in both walk scripts).
3. **Wait instead of skip.** The walk checks every 60 s for up to 30 minutes, then walks. The deactivation walk checks again, with `staging-wall-user` runs counted as before, and waits up to 10 more minutes. `timeout-minutes` goes from 30 to 55.
4. **Waiting walks don't pile up.** The `staging-walk` concurrency group is unchanged: a newer walk run waits behind the running one and replaces any older one still pending.

**Evidence: today's 58 walk triggers (12 Dec 06:00 to 13 Dec 13:10 UTC), replayed against the actual deploy job times:**

| Guard | Walks that would run | Still skipped |
|---|---|---|
| Today's rule | 25 | 33 |
| Same rule + 30-min wait | 41 | 13 |
| **New guard + 30-min wait (this PR)** | **49** | **5** |

The longest busy stretch under the new rule was 62 min (12:17 UTC on 13 Dec). The next walk after such a stretch catches the quiet.

## Options weighed (Lead 7's a, b, c)
* **(a) Bounded wait: chosen**, with the narrower "busy" above. The wait alone helps less, as the replay shows: 41 walks instead of 49.
* **(b) R15-C4 inside `deploy.yml`, after the smoke step: not chosen.**
  * The staging job would need `npm ci` and Node on every deploy.
  * A clause FAIL after the image is live would fail the deploy without a rollback path, and hold production.
  * It changes the most sensitive workflow for a report-only proof.
* **(c) A concurrency group shared with deploy's staging job: not chosen.** GitHub's docs ("Control the concurrency of workflows and jobs"): "By default, any existing `pending` job or workflow in the same concurrency group will be canceled and the new queued job or workflow will take its place."
  * So a walk would cancel a waiting staging deploy, or a deploy would cancel the waiting walk. That is the same starvation as today.
  * `queue: max` would avoid the cancelling. But it would also change deploy's latest-wins behaviour (deploy run 49112067285 was superseded by design today), and the docs don't say how a `single` and a `max` job behave in one group.

## Checks run
* `ci-and-lists.mjs` on the new file: "no && list hides a red".
* `bash -n` on the step, and the YAML parses.
* The busy filter on five fixed job lists gave the expected `0 1 1 1 0`:
  1. build queued → 0
  2. build running → 1
  3. staging pending → 1
  4. unknown job name → 1
  5. production only → 0
* `busy` live against the repository at 13:17 UTC: 0, with no deploy run open.
* `busy` with a failing API: 1 (fail closed).

## Not covered
* No staging walk has run with this file yet. The first walk after merge proves it, with `PASS  walk: deactivated` lines for `tests/qa/check_qa1090_staging_deactivation.sh`.
* Two test-file comments still say "while no deploy run is open": `check_r15c4_deactivation_walk.ts:47` and the copy in `screens/R15-C4/staging-walk.yml.proposed`. This PR leaves them alone to stay one file of code. The second is a design record.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
