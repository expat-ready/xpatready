# Review: PIPE-247b, a flaky job re-run once, and comment-run.yml restored (branch claude/runtime-pipe247b-rerun)

Round 1, fresh reviewer, head 73689dd490d043b57eb45fed8a581324f45d9ba8 against origin/main. Read per REVIEW.md. This is a risky PR because it changes CI workflows (§5).

**1 Important, 3 Nit, 0 Pre-existing**

## Checks run
| Command | Exit | Result |
|---|---|---|
| `bash product/tools/check-flaky-rerun.sh` | 0 | 35 passed, 0 failed |
| `bash product/tools/check-comment-run.sh` | 0 | 187 passed, 0 failed |
| `bash product/tools/check-write-token.sh` | 0 | 42 passed, 0 failed |
| `bash product/tools/check-workflow-security.sh` | 0 | 24 passed, 0 failed |

actionlint is not installed here, so I did not lint locally. The workflow-lint.yml workflow runs it in CI.

## What holds
* **Security of the workflow_run job.** `flaky-rerun.yml` runs main's copy of the workflow. The top-level token is `permissions: {}`, and the job gets only `actions: write, contents: read`. The one checkout is a sparse copy of main's list and script, with `persist-credentials: false`. Nothing from the PR is checked out or run. Every event field reaches the script through `env:`. No `${{ }}` sits inside `run:`, and the test checks this. The run id and the attempt are checked against `^[0-9]+$`. The branch goes to the script as a quoted argument. The job names reach Python as a JSON file. A broken list exits 2, and with `bash -e` plus `|| exit 1` nothing is then re-run.
* **"Never twice".** The job's `if` and rule 2 both require `run_attempt == 1`. A re-run creates attempt 2, so its own completion event is skipped. A run that a person already re-ran is left alone too. This is proved by the test lines "never twice: attempt 2 … → no" and "step: attempt 2 of it → no re-run call".
* **"Never off the list".** `rerun-failed-jobs` re-runs every failed job plus the jobs that depend on them. The script allows a re-run only when *every* failed, timed-out or cancelled job is on the list for that workflow, so nothing off the list can come back. The summary jobs (`ci`, `pr-suites`) are dependents and are re-run with the others. The `report` lines cover exactly that case. The test proves an off-list failure alone, and one beside a listed failure, both get no re-run.
* **Joining the pages of jobs.** The file is `[`, then page 1, `,`, page 2, `,`, page 3, then `]`. That is valid JSON because each `gh api` answer is one object. `read_jobs` accepts that list of pages. The `/attempts/{n}/jobs` endpoint returns only that attempt's jobs, so `filter=latest` is not needed.
* **GitHub event fields.** The workflow reads `workflow_run.name`, `run_attempt`, `event`, `head_branch`, `conclusion` and `html_url`. All of these are real fields of the workflow_run payload. The names `ci` and `pr-suites` match the `name:` of each workflow, and the job names `ci` and `pr-suites` match the summary jobs.
* **comment-run.yml restored.** Compared with `1c18d1a69f^`, only comments and the `/run full` reply changed: it no longer mentions queue-gate. The script logic is the same. It still works with today's workflows:
  * nightly.yml has inputs `capabilities`, `data` (choice six/checkpoint) and `request`, and run-name `nightly · {request}`.
  * walks.yml has inputs `journeys` and `request`, and run-name `walks · {request}`.
  * ci.yml has workflow_dispatch inputs `pr` and `head`, and run-name `full-run PR #{pr} {head}`.
  * Tools in today's tree (full-run-ask.py, lead-watch.sh, lane-watchdog.py) already refer to comment-run.yml, so restoring it fixes dangling references and conflicts with nothing. ready-opener.yml also listens to `issue_comment`, but its `if` needs a different comment text, so the two never fight over a comment.
  * The `/rerun failed` path picks the newest ci run for the PR's *current* head, so it respects ci.yml's concurrency rule. Finding 1 below is about flaky-rerun.yml, which does not.

## Findings

### 1. Important: flaky-rerun can re-run an older head's run, which cancels the PR's newer ci run (bug class: stale run re-entering a concurrency group)
* **Where:** `.github/workflows/flaky-rerun.yml:22-24` (the job's `if`) and lines 54-58 (the decision and the POST). `flaky-rerun.py` `decide()` has no rule about the newest run.
* **Why it matters:** ci.yml (lines 95-96) and pr-suites.yml (lines 43-44) both use `cancel-in-progress: true` for pull_request runs. ci.yml warns about this itself at line 94: "Re-run failed jobs only on a PR's newest run: an older run re-entering the group cancels a newer one, even running."
* **How it goes wrong:** Run A for head H1 fails. Before flaky-rerun calls `rerun-failed-jobs`, the author pushes H2 and run B starts. The automatic re-run of A then joins group `ci-<pr>-full` (or `pr-suites-<pr>`) and cancels B, which is running on the current head. It also spends minutes testing a head that is already stale. The gap is short: the time it takes flaky-rerun to queue and start. But this happens with no person involved, which goes against P-371 and against the workflow's own header line "Nobody cancels a run (P-371)".
* **Today's impact:** none yet, because `.github/flaky-jobs.txt` has no `rerun` line. The bug becomes live with the first line added, and that PR changes only the list, so nobody will look at this workflow again then.
* **The test does not catch it:** check-flaky-rerun.sh never runs the case of a run that is no longer the newest.
* **Fix:** before the POST, re-run only if the run is still the PR's newest. Either compare `workflow_run.head_sha` with the PR's current `head.sha` (`gh api repos/$REPO/pulls/<workflow_run.pull_requests[0].number> --jq .head.sha`; with no PR number, for example a fork, do not re-run), or check that the newest run of the same workflow for that branch and event `pull_request` has this run's id. Add a rule and a test case that fails without it, for example "step: the PR's head moved on → no re-run call".

### 2. Nit: job names are printed unescaped in a job that holds a write token (bug class: unescaped input)
* **Where:** `flaky-rerun.yml:56-57` (`echo "$verdict"` and the step summary).
* **Problem:** The verdict includes the names of failed jobs. Those names come from the PR's *own* ci.yml, and the repository is public, so a fork can write them. A name containing a newline followed by `::` becomes a workflow command in this job's log, and actions/checkout's post step reads saved state.
* **Impact:** low. No later step reads outputs, and the token is never printed.
* **Fix:** in `flaky-rerun.py`, drop control characters and anything outside a safe set from job names before printing, as comment-run.yml does with `tr -cd 'A-Za-z0-9 ().,_\n-'`.

### 3. Nit: jobs past the third page are silently ignored (bug class: silent truncation)
* **Where:** `flaky-rerun.yml:49-53`.
* **Problem:** The step always reads exactly 3 pages of 100 jobs. If a run ever had more than 300 jobs, a failed job off the list on page 4 would go unseen, and the run would be re-run.
* **Impact:** none today. ci has about 33 jobs per run (from the note in .mergify.yml).
* **Fix:** read `total_count` from page 1 and refuse ("no: more jobs than read") when it is above 300. Or use `gh api --paginate --slurp`.

### 4. Nit: the header describes the list's ownership differently from the list itself (wording)
* **Where:** `flaky-rerun.yml:8-9` says no PR can change the list. That is true for the run's own PR. `.github/flaky-jobs.txt` adds that every change to the list is merged by the founder.
* **Fix:** say the same in both places: "the list changes only through a founder-merged PR".

## Questions (left-out work, P-582)
* **The Mergify requeue rule.** The row asks for one "if Mergify supports it", and this diff has none: .mergify.yml is unchanged. The PR should say whether Mergify supports it, with evidence, or the Lead should add an X-row for it.
* **The first `rerun` line.** None exists yet, so the "Done when" holds by the test's own sample list only. The first real line needs its evidence run, as the list's header says.
* **`/rerun failed` covers only ci, not pr-suites.** comment-run.yml re-runs only ci, but the merge also needs pr-suites. This is how the workflow was before 3 Dec, so it is not a finding. It may need a row.
* **Re-runs started by `GITHUB_TOKEN` may not send a new `workflow_run` event.** If so, ready-opener.yml would not react when attempt 2 of ci passes. Its 20-minute schedule sweep covers that case. Worth one sentence in the PR, so nobody counts on the event.

Verdict: Changes 73689dd490d043b57eb45fed8a581324f45d9ba8

## Round 2
Diff only: `git diff 73689dd490d043b57eb45fed8a581324f45d9ba8 03725c17de97ac590fb11a820e6097bb7e937a3e`, per REVIEW.md §6. The branch was moved to claude/runtime-pipe247b-rerun2 while I reviewed (the builder's note). I checked that the PR's six files (flaky-rerun.yml, comment-run.yml, flaky-jobs.txt, flaky-rerun.py, check-flaky-rerun.sh, check-comment-run.sh) are byte-identical between 03725c17de and that branch's head b2dbe25e7c (`git diff --stat` empty). So the checks below, run on that tree, hold for 03725c17de.

**0 Important, 1 Nit, 0 Pre-existing**

### Checks run
| Command | Exit | Result |
|---|---|---|
| `bash product/tools/check-flaky-rerun.sh` | 0 | 40 passed, 0 failed |
| `bash product/tools/check-write-token.sh` | 0 | 42 passed, 0 failed |
| `bash product/tools/check-workflow-security.sh` | 0 | 24 passed, 0 failed |
| `bash product/tools/check-comment-run.sh` | 0 | 187 passed, 0 failed |

### Round-1 findings
* **1 (Important), fixed, root cause.** In `flaky-rerun.yml`, before the POST, the `rerun:*` branch now reads `actions/workflows/$WORKFLOW_ID/runs?event=pull_request&per_page=1&branch=<@uri>`. It re-runs only when the newest run is `"$RUN_ID $HEAD_SHA"`. `WORKFLOW_ID` and `HEAD_SHA` come through `env:` and are checked against `^[0-9]+$` and `^[0-9a-f]{40}$`, so no `${{ }}` sits in `run:`. Checked against the points below.
  * **Ordering.** The list-runs endpoint returns the newest run first, so `per_page=1` gives the newest. Re-running a run makes a new attempt, not a new run, so an earlier re-run does not change which run is newest.
  * **Event filter.** `event=pull_request` is the right filter. A full run started by hand (workflow_dispatch) is in another concurrency group in both ci.yml (`ci-full-<head>`) and pr-suites.yml (`pr-suites-dispatch-<head>`), and neither cancels it. So a newer dispatch run can never be cancelled by this re-run.
  * **Fork PRs with the same branch name.** The `branch` filter matches `head_branch` only, so it can also return a run from another fork with the same branch name. That makes the candidate set larger, and the check needs this exact run id to be the newest of it. So the only possible mistake is a missed re-run (safe), never a re-run of a run that is not the newest.
  * **The PR moves on during the step.** A push that lands between the GET and the POST still gets through. That gap is seconds, against the minutes-long gap in round 1. It is accepted as residual and is not a finding.
  * **jq @uri.** `jq -rn --arg b "$BRANCH" '$b|@uri'` is valid. Run here, it gives `claude%2Fx` for `claude/x`, and `claude%2Fx%20y%26z%231` for `claude/x y&z#1`. The branch is passed as `--arg` data, never as filter code. jq is preinstalled on ubuntu-latest.
  * **Empty answer.** With no runs, `--jq '.workflow_runs[0] | "\(.id) \(.head_sha)"'` prints `null null` (checked with jq). That does not match, so there is no re-run (safe). See Nit 5.
  * **The test.** step.sh is the workflow's own `run:` text, so the real jq @uri expression runs. The stand-in gh's pattern `actions/workflows/7/runs?event=pull_request&per_page=1&branch=claude%2Fx` matches the real call string. The "moved on" case also checks that this GET was made. There are three cases (newer run id, same id with another head, nothing found), and the PR body reports that they fail when the check is removed (37/3).
* **Nit 2 (raw job names), fixed.** `clean()` replaces everything outside `[A-Za-z0-9 ()._,/-]` with `?` and keeps at most 120 characters. It is applied to both the off-list and the rerun verdict. The test feeds a name holding a newline and `::` and gets one line with no `::`.
* **Nit 3 (more than 300 jobs), fixed.** `read_jobs` takes the largest `total_count` of the pages and raises an error (exit 2, no verdict) when it is above the number of jobs read. Tested with total_count 301 and 1 job. A missing `total_count` counts as 0, so the check passes (fails open). Every real API page has the field, so I accept that.
* **Nit 4 (header wording), fixed.** The header now says a PR's change to the list, the script or the job takes effect only once the founder merges it. That matches `.github/flaky-jobs.txt`.

### New finding
#### 5. Nit: the "no newest run found" case uses an answer the real call never gives (bug class: stand-in differs from real)
* **Where:** `check-flaky-rerun.sh`, case `NEWEST=""`.
* **Problem:** The real `gh api … --jq '.workflow_runs[0] | …'` prints `null null` for an empty list, not an empty string. Both values are refused, so the behaviour is right. But the case tests an answer that never happens, and the log line reads `newest run: null null`, not `none`.
* **Fix:** use `NEWEST="null null"` in that case, or use `.workflow_runs[0] // empty | …` in the workflow so that `${newest:-none}` means what it says.

Verdict: Approve 03725c17de97ac590fb11a820e6097bb7e937a3e
