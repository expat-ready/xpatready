Title: pipeline: PIPE-247b — flaky-list jobs re-run once on GitHub; comment-run.yml restored; Mergify requeue: question

**PIPE-247b (tooling: CI, Mergify; P-973 (b)). These are pipeline paths, so the founder merges this PR, ahead of the queue (P-214).** Live AI is off. Cost: US$0 beyond the re-run's own CI minutes.

## Explainer
What changed: when a pull request's `ci` or `pr-suites` run fails on its first try, and every job that failed is on a named list (`.github/flaky-jobs.txt`), GitHub now re-runs those failed jobs once by itself. A second failure is never re-run. A run with any failed job that is not on the list is never re-run. Also, builders can again start runs with a PR comment (`/run nightly …`, `/run full`, `/run walks …`, `/rerun failed`), because `comment-run.yml`, deleted on 3 Dec, is back.
Why: cloud lanes cannot re-run a job themselves (GitHub answers 403). Until now, a failure with no code cause waited for the Lead or the founder, often overnight.
What could break: a job someone lists by mistake gets one extra try. Nothing else changes, because the list has no re-run lines yet (see Questions). `comment-run.yml` is the 3 Dec file, unchanged except for comments and one reply line.

## What and why
* `.github/workflows/flaky-rerun.yml` (new) runs on `workflow_run` of `ci` and `pr-suites` (completed), so GitHub always runs main's copy. Its job starts only for a failed run that is on its first attempt, came from a pull request, and is not on a `mergify/**` batch branch. The token holds `actions: write` and `contents: read`, nothing else. The one checkout takes main's list and script only, with no PR code and no credentials kept. The step reads the attempt's jobs (up to 3 pages), asks the script for a verdict, writes the verdict to the run summary, and calls `rerun-failed-jobs` only on `rerun:`.
* `product/tools/flaky-rerun.py` (new) holds the rules: the run ended `failure`; it is attempt 1; its event is `pull_request`; it is not a batch; every failed job (failure, timed_out or cancelled) matches a `rerun` or `report` line for that workflow; and at least one matches a `rerun` line. A broken list line exits 2 and gives no verdict.
* `.github/flaky-jobs.txt` (new): `report` lines for the two summary jobs (`ci` and `pr-suites`). Each fails whenever a job it needs fails, and GitHub re-runs it with them. There are no `rerun` lines yet (Questions 1).
* `.github/workflows/comment-run.yml` and `product/tools/check-comment-run.sh` are restored from `1c18d1a69f^`. That is the commit before 3 Dec's switch deleted them. Today's `nightly.yml` (inputs capabilities, data, request), `walks.yml` (journeys, request) and `ci.yml` (`workflow_dispatch` pr and head, run-name `full-run PR #n head`) still match what it calls. Changes: header comments say where it came from and where its test runs. The two mentions of `queue-gate.sh` (gone since 3 Dec) are reworded. The `/run full` reply no longer says "`review: approved` needs it green … the queue gate posts the result". The test checks the reply names no queue gate.
* `.github/workflows/ci.yml`, job fast, the tools' own checks: adds `check-comment-run.sh` and `check-flaky-rerun.sh`.
* Not built: the Mergify requeue rule (Questions 2).

## Done when; stop after 3 tries on any step
* "a job on the list that fails is re-run once by the workflow, never twice and never off the list": `bash product/tools/check-flaky-rerun.sh` gives **35 passed, 0 failed, exit 0** (on 73689dd490). It covers the workflow's shape, the script's rules, and the workflow's own step run as written with a stand-in `gh`. A listed failure makes exactly one `rerun-failed-jobs` call. Attempt 2 makes none. An off-list failure makes none.
* comment-run restored: `bash product/tools/check-comment-run.sh` gives **187 passed, 0 failed, exit 0**.
* "the requeue rule is shown in a test PR or written off with Mergify's doc quote": not done. Mergify's docs cannot be reached from this session (Questions 2).
* Also run: `check-write-token.sh` 42/0; `check-workflow-security.sh` 24/0.

Mutation: the script's attempt rule removed: "never twice" and "step: attempt 2" fail, 33 passed, 2 failed. The off-list rule removed: 5 fail, 30 passed. `run_attempt == 1` removed from the job's `if:`: the shape check fails, 34 passed, 1 failed.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs, main's `.github/` and tools, and qa/BUGS.md for "flaky-rerun", "rerun-failed-jobs" and "comment-run". The only hit was comment-run.yml, which 1c18d1a69f deleted on 3 Dec (git log), and this row restores it. Nothing else re-runs jobs on GitHub's side: ci's `retry-comment` only posts a comment.
Docs read: none (no new library API). The GitHub Actions fields used (`workflow_run.run_attempt`, `/attempts/{n}/jobs`, `rerun-failed-jobs`) are the ones the deleted comment-run.yml and ready-opener.yml already use. Mergify's docs (docs.mergify.com) cannot be reached from this cloud session.

## Questions for the tech lead
1. **Which jobs go on the list?** I added no `rerun` line, because I found no evidence for one. In the 30 newest failed ci runs, the failed jobs were `ci` (the summary), `gates` (migration check), `fast` (migration slots, personal data in logs), shard parts 2, 7, 8, 19, 21 and 24, and the notes check. I read the failed steps' names, not every log. None of the names points to a lost runner or a network fetch. The shards already retry a red suite once inside the run. Recommendation: add a line only with a run link whose log shows no code cause, in a founder-merged PR. The first candidate is `rerun	ci	shard (*)` for a runner loss, but only once one is seen.
2. **Mergify requeue rule:** I cannot cite Mergify's docs here (docs.mergify.com does not resolve from this session; I tried 5 pages). The row says to cite them, so I built no rule from memory. Recommendation: the Lead, or a session with that host allowed, reads the Mergify docs pages on requeue and the merge-queue lifecycle. If the docs show a config-level automatic requeue, add it in its own pipeline PR. If they do not, write the row off with the quote. The `@mergifyio requeue` comment (used since 21 Nov) stays the manual path.
3. **Merge-queue batches** are excluded on purpose. Mergify splits a failed batch at once, so a re-run would test a batch that no longer exists. Recommendation: keep them excluded until question 2 is answered.
4. **The lane's Stop check refused this copy's stop (P-314).** The refusal, quoted from stop-check.sh: "Rule P-314: this runtime copy changed the tech lead's files (rules, skills, settings, decisions, backlog; P-521, P-387). Fix: undo them (git checkout origin/main -- <file>) and propose the change in your PR or to the tech lead". It listed all seven files of this PR. P-973 (b) ordered exactly these files as a pipeline PR for the founder to merge, and stop-check.sh has no exception for such a row. I did not undo the work and did not go around the check: the change is proposed here, in this PR. Recommendation: the Lead tells pipeline rows started by the founder's order to run in a copy bound to the Lead's tooling, or adds a named exception to stop-check.sh in its own founder-merged PR.

## Review
A fresh reviewer's file is `product/qa/reviews/claude-runtime-pipe247b-rerun.review.md`. The staged line is in `claude-runtime-pipe247b-rerun.pr-comments.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoepyMgMD1cZQ6LJgc
