Title: pipeline: merge-queue speed — 48 parts and 2 batches at once, the Lead's records in their own scope, skip_intermediate_results

Gate files (`.mergify.yml`, `.github/workflows/ci.yml`, `product/tools/`): **the founder merges it.** Founder, typed to Founder desk 1, 16 Dec: "fix the lab now for speed and quality"; "A plus B together as one change". P-1011 (3) carried from closed #7009. Brief by the tech lead (Lead 2). Live AI off, US$0, no run cancelled.

Touches: `.mergify.yml`; `.github/workflows/ci.yml`; `.github/workflows/nightly.yml` (one comment); `product/tools/flaky.mjs`; `product/tools/check-flaky.sh`; this file. The last three tool and workflow files were outside the brief's list; the tech lead ruled on the PR (16 Dec 13:5x IST) to keep them here.

## Read this first: one step for the founder, and three things the measurements changed
**Step for the founder, in the same sitting as the merge: set the repository variable `SHARDS` to 48, or delete it** (GitHub, Settings, Secrets and variables, Actions, Variables). The records say it was set to 24 on 21 Nov (`product/history/STATE-2026-11-21-1650-lead15s3-lead15-since-early.md`: "16:1x SHARDS=24"), and no later record says it was deleted; I could not read it (the Actions variables API is closed to this session). The variable overrides the default, and 24 is a valid value, so **if it stays at 24 this PR halves the batches at once and the parts stay at 24: slower, not faster.**

1. **The slowest part will probably miss the 22-minute target at first (about 26 to 29 min); the average meets it (about 21 to 22 min).** The brief's formula (46,835 s ÷ N + 250 s) understates the work: on run 49727011101 the 24 suite steps took 56,887 s, 1.25 times the table, and the set-up was 120 s a part, not 250. Getting every part under 22 min needs about 57 to 60 parts, and that many only fits under the 180-job cap with one batch at a time.
2. **The whole batch check will not go under about 35 minutes with this change alone.** Job `kind` takes 4 min before any part starts (its quarantine step runs 192 s against a 3-minute limit, see "Found on the way"), and the slowest `regression` job took 25.8 and 30.1 min on the two runs. Splitting `regression` is outside this brief's files.
3. **A records scope cannot hold `qa/` or `screens/` records.** 162 of 171 code PRs merged since 13 Dec carry a `qa/` record (their PR-body and review files), so a scope over all records would put nearly every code batch in one lane. The scope here names only the records that records PRs alone change. It covers 52 of the last 101 records-only PRs; the other 49 (mostly `qa/`-only) stay as they are today.

Three files are outside the brief's "Touches" list: `product/tools/flaky.mjs` and `product/tools/check-flaky.sh`, changed because the change is wrong without them (see "What changed", 4), and one comment in `.github/workflows/nightly.yml`. Question for the tech lead below.

## What changed
1. **Parts: 24 → 48** (`ci.yml`, job `kind`): the regex `^([1-9]|1[0-9]|2[0-4])$` becomes `^([1-9]|[1-3][0-9]|4[0-8])$`, and both fallbacks become 48. The PR changes the default itself; the repository variable `SHARDS`, if set, still overrides it (the step above). Three comments in `ci.yml` that say "24 parts" now say 48.
2. **Batches at once: 4 → 2** (`.mergify.yml`, `merge_queue.max_parallel_checks`).
3. **Scope `records`** (`.mergify.yml`, `scopes.source.files`): `product/*.md` and `product/rules/**`. Mergify's documented setting, no script.
4. **`flaky.mjs` reads parts 1 to 48** (it read 1 to 24: the constant `PARTS` and three copies of the same regex). Without this, a suite that passes only on retry in parts 25 to 48 would never be quarantined. `check-flaky.sh` deals the real suite set into 48 parts as well as 1, 2 and 24, and its wording follows.
   **It also downloads the retry records 8 at a time** (reviewer round 1, finding 2). One at a time, the step "flaky suites to quarantine" in job `kind` ran 192 s against its 3-minute limit on run 49727011101 (05:31:19 to 05:34:31 UTC), so it looks as if no batch got a quarantine list, and 48 parts would have made it longer. The listing is unchanged (one call a part, 0.6 s each measured here: about 30 s for 48); the downloads (23 records for one part's name today, so about 550 in all) now go 40 to one `curl --parallel --parallel-max 8`, the token on stdin as before. New test in `check-flaky.sh`: a made-up API with 48 parts and 46 records; 48 list calls, 46 downloads, each once and with the token; the suite retried in two runs is listed, the one retried in a single run is not. Not measured: the step's time on GitHub (the first code batch after the merge shows it; I could not read the step's log, the log API is closed to this session).
5. **`skip_intermediate_results: true`** under `merge_queue`: the comment and the line are #7009's (branch `lead/mergify-window-1214`, commit 740ea20a), word for word, plus one line saying #7009 closed unmerged.
6. **`nightly.yml`: one comment.** It said the nightly follows `ci.yml`'s default of 24; it now says the nightly stays at 24 on purpose (once a night; its floor is the longest suite, about 20 min). No behaviour changes.
7. **Three self-tests join the tools' list in job `fast`** (the tech lead, Lead 2, relayed by the Founder desk, from #7358's question 3): `bash product/tools/switch.sh --self-test`, `python3 -I product/tools/start-cap-guard.py --self-test`, `python3 -I product/tools/lab-cap.py --self-test` (`-I` as the list's other Python lines).
   **Order: #7358 merges first.** On main today none of the three has a `--self-test`; #7358 adds all three. `switch.sh` prints its usage and exits 2, so until #7358 is on main this PR's `ci` is red at that line. `start-cap-guard.py` ignores the argument and exits 0 without testing anything, and `lab-cap.py` reads the open PRs from GitHub instead (reviewer round 3). On #7358's head 4621a5fd, in a scratch copy: 24 passed, 13 passed and 22 passed, 0 failed, exit 0 each.

## Measurements (GitHub API, 16 Dec 2026)
| What | Value | Source |
|---|---|---|
| Jobs in a code batch's `ci` run | 38 listed, 2 skipped (`guard`, `packs`): 36 = 24 parts + 12 others | runs 49727011101 and 49727896530, `actions/runs/<id>/jobs` |
| Machine wait a job | 4 s at most | same two runs, `started_at` − `created_at` |
| Part time, 24 parts | 32.8 to 49.6 min (mean 41.6) and 32.2 to 53.5 min (mean 40.5) | same two runs |
| Set-up a part | 120 s median (100 to 159) | run 49727011101, step times |
| Suite steps, all 24 parts | 56,887 s (table: 46,835 s, of which 1,230 s is quarantined in batches) | run 49727011101; `product/tools/suite-times.tsv` |
| Other jobs in the batch | `kind` 4.1 min, `fast` 16.2, `types` 3.5, `gates` 3.0, `regression` ×5: 14.4 to 25.8 min (30.1 on the second run) | same two runs |
| Linux jobs running at once outside the batch check, peak | **56** (median 10, 9 in 10 samples at 20 or under) | the 1,000 newest workflow runs, 06:10 to 07:15 UTC; jobs read for 322 runs, the eight one-job workflows counted by run times |
| Green code batches, 14 to 16 Dec | 141; median 58.0 min, 1 in 10 over 134.6 min, longest 157.4 | `ci` runs by Mergify's app since 13 Dec 18:30 UTC, 25 min or longer |
| Batch checks running at once | 4 or more in 55% of minutes; 5 or more in 28% | same runs, 10 min or longer |
| Job cap | 180 Linux jobs | the brief; the `.mergify.yml` comment of 8 Dec ("GitHub shows 180/180 Linux jobs in use"). `product/rules/github-limits.md` does not state it. |

The 1,000-run window is 65 minutes of one morning: it is the peak I could measure, not the day's.

## Arithmetic
- Cap: (parts + 12) × batches at once + 56 ≤ 180.
- **Today:** (24 + 12) × 4 = 144; 144 + 56 = **200, over the cap**. This fits what the batches show: 4 s of machine wait on a quiet run, but 1 green batch in 10 takes over 134 min.
- **This PR:** (48 + 12) × 2 = 120; 120 + 56 = **176**.
- Expected part time at 48, by the brief's formula: 46,835 ÷ 48 + 250 = **1,226 s = 20.4 min**.
- Expected part time at 48, from the measured run: 56,887 ÷ 48 + 120 = **1,305 s = 21.8 min** on average. The deal is even by the table (950 to 951 s a part), but on the two runs the slowest part ran 1.2 to 1.3 times the average, so expect the slowest near **26 to 29 min**.
- Other choices under the same cap: 3 at once allows 29 parts (about 41 min for the slowest part); 2 at once allows up to 50; 1 at once allows up to 112, and 60 would give about 18 min average, 21 for the slowest.
- **Not in the 176** (reviewer round 1, finding 4): a records or pipeline batch takes one of the 2 places while it runs (a few minutes, 2 to 5 jobs), so 3.4 code batches an hour below is the most, not the expected number; a full run by hand (CI-PRE) asks for 60 jobs now, 36 before; the nightly (24 parts, 20:23 UTC) was outside the measured hour.

**What it should give:** a code batch in about 35 min (4 min `kind` + up to 30 min `regression`; parts about 22 to 29 min) against a median 58 today, and no more waits for machines. Two batches at once at 35 min is about 3.4 code batches an hour; the last 2.5 days ran 2.3 green code batches an hour (141 in 60.6 h).

**What it costs:** half the batches at once. If the queue is deep and machines are free, 2 holds it back where 4 would not.

## Mergify's documentation (read 16 Dec 2026)
- https://docs.mergify.com/merge-queue/scopes/ — "Pull requests carrying no scope are batched only with each other." and "Outside barriers, a batch that shares no scope with the batches ahead of it is tested and merged on its own." and "It is tested on top of the last batch ahead of it in each of its scopes, from any queue rule, and merges only after them."
- Same page, the setting used: "files: map scope names to the file patterns that define them. Each entry accepts include and optional exclude lists of glob patterns."
- https://docs.mergify.com/merge-queue/parallel-scopes/ — "Independently of the mode, partition_rules are no longer part of the configuration: use scopes instead." (https://docs.mergify.com/merge-queue/partitions/ answers 404.)
- https://docs.mergify.com/configuration/file-format/ — `skip_intermediate_results`, boolean, default false: "Allow PRs to merge even if their own speculative check fails, as long as later downstream checks including them pass and test every scope they touch between them, and schedule conditions are valid." The parallel-scopes page: "It works in serial and parallel modes".

**Why records met code:** draft #7340 (batch of the `records` queue, run 49727011101) says "Queued ahead of this batch: #7276" and `scopes: []`. Records #7339 had no scope, code #7276 had none, so #7339 was tested on top of #7276 and its `ci` run saw code: 24 parts, 54 min.

**What the scope does:** a PR that changes a file directly in `product/` or under `product/rules/` carries `records`. Its batch shares no scope with code batches, so it is tested on main alone, `kind` says records, and no part runs. Seven days to 16 Dec, from main's merge commits: 52 of 101 records-only PRs change such a file; 1 of 212 code PRs does (#6628).

## Tests (in this clone, on the change; every one also exit 0 on main beb6ba65 before it)
| Test | Exit | Last line |
|---|---|---|
| `product/tools/check-mergify-scopes.sh` | 0 | PASS queue rules (check-queue-rules.py, B119, OS-50): 187 passed, 0 failed |
| `product/screens/B119/check-queue-rules.py` | 0 | 187 passed, 0 failed |
| `product/tools/check-flaky.sh` | 0 | 92 passed, 0 failed (90 before: the 48-part deal and the download test are new). The download test proves every record arrives once with the token and parts 25 to 48 are read; it does not prove the downloads overlap. |
| `node product/tools/flaky.mjs --self-test` | 0 | 14 passed, 0 failed |
| `product/tools/check-queue-run-scope.sh` | 0 | PASS records rules skipped in merge-queue runs |
| `product/tools/check-full-suites-when.sh` | 0 | 24 passed, 0 failed |
| `product/tools/check-select-suites.sh` | 0 | 106 passed, 0 failed |
| `product/tools/check-write-token.sh` | 0 | 44 passed, 0 failed |
| `product/tools/check-workflow-security.sh` | 0 | 24 passed, 0 failed |
| `product/tools/check-quality-gates.sh` | 0 | 15 passed, 0 failed |
| `product/tools/check-comment-run.sh` | 0 | 187 passed, 0 failed |
| `product/tools/check-ready-opener.sh` | 0 | 116 passed, 0 failed |
| `product/tools/check-approvals-policy.sh` | 0 | PASS |
| `product/tools/check-deploy-trigger.sh` | 0 | 39 passed, 0 failed |
| `product/tools/check-deps-line.sh` | 0 | 27 passed, 0 failed |
| `product/tools/check-live-ai-off.sh` | 0 | 30 passed, 0 failed |
| `product/tools/check-plain-words-merged.sh` | 0 | 11 passed, 0 failed |
| `product/tools/check-pr-migration-stamp.sh` | 0 | 11 passed, 0 failed |
| `product/tools/check-risk-suites.sh` | 0 | 12 passed, 0 failed |
| `product/tools/check-stamp-recheck.sh` | 0 | 23 passed, 0 failed |

These are every `check-*.sh` under `product/tools/` that reads `ci.yml` or `.mergify.yml`, plus the queue-rules test. `check-mergify-scopes.sh` and `check-queue-rules.py` needed no change. The brief names `product/tools/check-queue-rules.py`; the file is `product/screens/B119/check-queue-rules.py`.

Not tested here: Mergify's own reading of the new scope and of `skip_intermediate_results` (its config check on the PR is the judge), and a real 48-part batch (the first code batch after the merge).

## After the merge
- **Repository variable `SHARDS`: set it to 48, or delete it** (the step at the top). The first code batch's `kind` summary says "on 48 parts" when it is right.
- Done-when checks, to be read from the API and posted on the PR: the next two code batches show every part 22 min or less (see "Read this first", 1), and a records-only PR that changes a file directly in `product/` merges with 0 part jobs.

## Undo
Revert this PR. By hand: `max_parallel_checks: 4`; in `ci.yml` job `kind`, `2[0-4]` in the regex and 24 for both fallbacks; delete the `records` scope; delete `skip_intermediate_results`. `flaky.mjs` can stay at 48 (it only reads more part names).

## Found on the way, not changed here
- **`product/design/engineering-approved-setup.json` (manifest 1.12.0) expects `max_parallel_checks: 12`**; the file has had 4 since 8 Dec. `conformance-check.py` reports it and is not enforced.
- `product/tools/queue-depth.py` describes a rule around 12 batches at once.

## Questions for the tech lead
1. `flaky.mjs`, `check-flaky.sh` and the `nightly.yml` comment are outside the brief's list. Keep them in this PR (my choice), or split them out and merge them first?
2. 2 batches at once with 48 parts, or 1 with 60 (every part under 22 min, but one batch at a time)? I chose 2 with 48.
3. Should the next item split `regression` and move the quarantine step off the parts' path, so the batch itself goes under 30 min? (The quarantine step's download is fixed here; its limit and its place before the parts are not.)
4. Records PRs that change only `qa/` files stay scope-less. The only documented way I found to separate them is for CI to upload a scope (`scopes.source.manual`), which makes the queue wait for an upload on every PR. Worth a row, or leave it?

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrEVbH9qu115LLQB7W
