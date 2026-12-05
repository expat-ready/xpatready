# CI quick wins: B1, B2, B3 (facts from the worktree)

Read-only. Worktree `.claude/worktrees/pipeline-second-change-5a5a86`, branch `claude/pipeline-migration-shared-slot`, HEAD `35dbe525e1`, merge-base with `origin/main` `6cee989eea`. This branch changes no file under `.github/` and not `.mergify.yml` against `origin/main` (`git diff --stat origin/main HEAD -- .github .mergify.yml` is empty), so every line number below is also main's.

Paths: `W` = `.github/workflows/`, `P` = `ai-workers/problem-1-pathway-setup-and-form-filling/product`, `S` = `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio`.

**Run evidence, how it was read.** `gh run list` was refused by the sandbox (`tls: failed to verify certificate: x509: OSStatus -26276`). The repository is public, so the same read-only GET was made without a token: `GET api.github.com/repos/<org>/<repo>/actions/workflows/<file>/runs?per_page=20`. Sample = the newest 20 runs of each workflow, read 3 Dec 2026 about 04:57 UTC (10:27 IST). Two job lists were also read (one PR run, one batch run). A later, larger read (100 runs, the rulesets API, `event=workflow_dispatch`) was refused by the permission system and not retried, so: **the ruleset on main was not read**; what it requires is known only from comments.

---

## Summary

| Item | State today (from the files) | Smallest change | Size |
|---|---|---|---|
| B1 | All four are report-only by construction; none is in `.mergify.yml`. 0 failures in the last 20 runs of each, which says nothing: they cannot go red on a finding. | `workflow-lint`: delete 1 line. `safety`: delete 6 lines + 1 Mergify clause. `studio-lint`: delete 1 line, add 1. `studio-audit`: delete the file (Dependabot is already configured). | 4 files |
| B2 | The `guards` workflow is already gone (18 files, none named guards). Process rules still inside `ci.yml` job `fast`: one step of about 38 commands, **359 s of a 587 s PR job and 419 s of a 649 s batch job** (measured, 1 run each). | Split that one step in two and put `if: env.ROUTE != 'full'` on the tools' self-tests. One existing script's list needs one entry changed. | 2 files |
| B3 | Already true on a product PR: the suites, packs and protected set run only on the batch. The full run before the label exists only as `workflow_dispatch` started by hand; nothing in the repo starts it. What still runs twice: job `fast` and job `types` (PR and batch), and the affected suites (`pr-suites` on the PR, then the whole set on the batch). | No change needed for "the full run"; optional: delete the dispatch path, or drop `pr-suites` from the queue conditions (a trade, not a free win). | 0 to 2 files |

---

## B1. Four gates that cannot fail

None of the four names appears in `.mergify.yml`: the only `check-success` names there are `Claude Approvals`, `ci`, `pr-rules`, `pr-suites`, `xfa-engine`, `skeleton` (`.mergify.yml:481-484, 490, 511, 514, 518`). Each file's own header says no ruleset names it (`W/safety.yml:2`, `W/studio-lint.yml:4`, `W/studio-audit.yml:5`); the ruleset itself was not read.

All four skip Mergify's batch PRs, so none runs on the code as it lands.

### safety (`W/safety.yml`, 101 lines)

* **Trigger:** `pull_request` on paths `S/prisma/migrations/**`, `S/api/src/**`, `S/tests/lib/routes.ts`, `S/tests/lib/ts-files.ts`, `S/tools/safety/**`, the file itself (lines 11-19). No `types:` list, so GitHub's default (opened, synchronize, reopened): drafts run it too.
* **What it runs.** Job `safety` (lines 25-62): `migration-check.py --self-test` (38); `migration-check.py --base HEAD^1` (42: destructive or non-additive statements, stamp order, a changed old migration); `npm ci --ignore-scripts` (51); `route-sweep.ts --self-test` (54); `route-sweep.ts` (59: every writing route has a guard). Job `walk` (67-101): `cloud-setup.sh` (86), `route-walk.ts --self-test` (89), then a live walk of every route signed out and with a wrong role on an isolated copy (96-101).
* **Why it cannot fail:** `continue-on-error: true` on every step after checkout: lines 37, 40, 47, 50, 53, 56 (job `safety`) and 80, 84, 88, 92 (job `walk`). The scripts do return their exit code (`exit "$rc"`, lines 45, 62, 101), so the step is marked failed inside the log, but the job and the check stay green.
* **Skipped on a batch:** `if: !startsWith(head.ref, 'mergify/')` (lines 26, 68).
* **Last 20 runs** (01:56-04:53 UTC, 3 Dec): 11 success, 7 skipped, 2 cancelled, 0 failure. Total runs ever: 385.

### studio-lint (`W/studio-lint.yml`, 66 lines)

* **Trigger:** `pull_request` on `S/**` and the file itself (11-15).
* **What it runs:** `npm ci --ignore-scripts` (37), then `npx eslint . --pass-on-unpruned-suppressions --format json` (47) and a Python summary of findings beyond `S/eslint-suppressions.json` (48-66).
* **Why it cannot fail, twice over:** (1) `continue-on-error: true` on lines 32, 36, 39. (2) The exit code is swallowed: `rc=0; npx eslint … || rc=$?` (47) and `rc` is only printed, never returned; the step's last command is the Python block, which ends 0 (and `sys.exit(0)` when eslint wrote no report, line 54). A failed `npm ci` is turned into `exit 0` with a warning (42). So removing `continue-on-error` alone would still leave it green.
* **Skipped on a batch:** line 22.
* **Last 20 runs** (03:03-04:53 UTC, 3 Dec): 11 success, 7 skipped, 2 cancelled, 0 failure. Total: 560.

### studio-audit (`W/studio-audit.yml`, 50 lines)

* **Trigger:** `pull_request` on `S/package.json`, `S/package-lock.json`, `S/.npmrc`, the file, `P/tools/npm-audit-report.py` (7-14).
* **What it runs:** `npm ci --ignore-scripts` (37); `npm audit --package-lock-only --json` for the PR's lockfile and the base's (49); `npm-audit-report.py` writes the two counts to the summary (50).
* **Why it cannot fail:** `continue-on-error: true` on 32, 36, 39; and `|| true` after every command that could fail: lines 46, 47, 49, 50. The header gives the reason: "Main has findings, so nothing here fails a PR" (line 4).
* **Skipped on a batch:** line 21.
* **Last 20 runs** (29 Nov 13:20 - 3 Dec 03:03 UTC): 18 success, 2 skipped, 0 failure. Total: 120.
* **Overlap:** `.github/dependabot.yml` already asks GitHub for security updates plus one grouped weekly update for the same lockfile (lines 1-2, 8-12). `W/deploy-synth.yml:55` runs a blocking-style `npm audit --omit=dev --audit-level=high`, but only for the CDK package.

### workflow-lint (`W/workflow-lint.yml`, 37 lines)

* **Trigger:** `pull_request` on `.github/workflows/**` and `.github/actionlint.yaml` (6-8).
* **What it runs:** downloads actionlint 1.7.9, checks its sha256, runs `actionlint -no-color -shellcheck=` (28-37).
* **Why it cannot fail:** one line, `continue-on-error: true` (24). The script returns the real code (`exit "$rc"`, 37).
* **Skipped on a batch:** line 16.
* **Its own promise:** "A later PR may make it blocking after 10 clean runs" (line 4).
* **Last 20 runs** (2 Dec 05:07 - 3 Dec 03:03 UTC): 19 success, 1 skipped, 0 failure. Total: 152. **A green run is not a clean run:** the conclusion is green with findings too, so "10 clean runs" can only be read from the job summaries, not from the conclusions.

### Smallest change for each (built-in features only)

| Workflow | Change | Lines | Risk |
|---|---|---|---|
| workflow-lint → blocking | Delete `continue-on-error: true`. No Mergify clause is useful: a PR that touches `.github/**` never gets a green `Claude Approvals` (`.claude/approvals.yml:155-163`, `claude: blocks` with no override), so it joins no queue and the founder merges it by hand. The red check is then what the founder sees before merging. | `W/workflow-lint.yml:24` (and the words in 1-4, 23) | If main's workflows have findings today, every workflow PR goes red until they are fixed. Not known from the conclusions; read one job summary first. A download or checksum failure also goes red (today a summary line, line 30). |
| safety → blocking | Delete `continue-on-error` on the four check steps of job `safety`: lines 37, 40, 53, 56 (keep 47 and 50 or delete them too: a failed set-up then fails the job, which is the honest result). Add to the product and pipeline queues an `or:` clause shaped like the existing xfa-engine one: `check-success = safety` or `-files ~=` the workflow's own paths. Leave job `walk` report-only at first (it needs a database and an app start; 30-minute timeout). | `W/safety.yml:37,40,53,56`; `.mergify.yml` after 512 and after 541 (model: 510-512) | (1) Unknown whether `route-sweep.ts` and `migration-check.py` are clean on main today; if not, every PR touching `S/api/src/**` stops. (2) The regex in `.mergify.yml` must mirror `safety.yml`'s `paths`, by hand (same upkeep as `skeleton`, `.mergify.yml:516`). (3) The workflow has no `types:` list and no draft filter, so the check exists on drafts too; harmless. (4) The check is on the PR head only, never on the batch. |
| safety → deleted | Delete the file. | `W/safety.yml` | Loses the only automated read of destructive migrations and unguarded routes; these are the two product safety checks with no other home in `ci.yml`. Not recommended by the facts above. |
| studio-lint → blocking | Delete line 39 and add `exit "$rc"` as the last line of the same `run:` block (after the heredoc's closing `PY`, line 66). Then add an `or:` clause to the product queue as above. | `W/studio-lint.yml:39, 66`; `.mergify.yml` after 512 | Fires on every PR under `S/**` (the widest path of the four). The header says it shows only findings a PR adds beyond the suppression baseline (lines 2-3), so main should be clean by construction, but that is not verified here. About 2 minutes a run (line 5). Line 42 still turns a failed `npm ci` into green; change `exit 0` to `exit 1` there for a true gate. |
| studio-lint → deleted | Delete the file. `P/tools/edit-lint.sh` still lints each edited file at edit time, but without the React Compiler rules (lines 7-9). | `W/studio-lint.yml` | Lint then depends on the hook running in every lane. |
| studio-audit → deleted | Delete the file; Dependabot security updates stay (`.github/dependabot.yml`). | `W/studio-audit.yml`; `P/tools/npm-audit-report.py` becomes unused (and any line of `ci.yml`'s tools list that tests it: none found) | Loses the head-against-base count on the PR that changes the lockfile. Dependabot reports after the merge, not before. |
| studio-audit → blocking | Not possible with a flag: `npm-audit-report.py` has no failing mode (it only exits 2 on bad input, line 60), and a plain `npm audit --audit-level=high` would be red on every PR because main has findings (line 4). | n/a | n/a |

All four files are under `.github/**`, so each of these PRs is merged by the founder by hand (`.claude/approvals.yml:155-163`).

---

## B2. Guards and process rules on product PRs and batches

**The `guards` workflow is already gone.** There are 18 workflow files and none is `guards.yml`; `ci.yml:294` and `.mergify.yml:465-466` say it was removed at the switch of 3 Dec 2026, with the product brake, queue-fresh, completes-ready and the label scripts. `ci.yml:29-33` lists what left `ci.yml` itself: "the tooling route's own lint-and-test step and the self-tests of the removed gate tools".

**What still runs on a product PR** (change kind `code`, route `full`):

1. `W/pr-rules.yml`, job `pr-rules` (28-79), every PR except Mergify's own (line 32): `pr-rules-read.sh` (47), `records-only.sh is-records` (55), `item-proof.mjs detect` (59, skipped on a records-only PR), `item-proof.mjs claim` (64, a warning), `names-check.sh` (69), `records-keep-facts.py` (75), `deps-line-check.sh` (79). Timeout 3 minutes. This is the slimmed set; required by every queue.
2. `W/ci.yml`, job `fast` (264-450). Steps, with the measured seconds of PR run 47035588945 (a runtime PR, 3 Dec 04:29 UTC) and of batch run 47032299389 (3 Dec 04:03 UTC):

| Step (`ci.yml` lines) | Scripts | Kind | PR | Batch |
|---|---|---|---|---|
| push guard (289-292) | `push-guard.sh` | repository rule (excluded paths, PDFs, secrets, names) | 1 s | 1 s |
| Mergify scopes (293-296) | `check-mergify-scopes.sh` | pipeline config | 11 s | 16 s |
| migration slots (297-301) | `migration-slots.py check [--batch]` | product (migration naming) | 0 s | 0 s |
| route has a screen (302-306) | `route-has-screen.mjs` (+ self-test) | product | 2 s | 2 s |
| set-up (312-314) | `cloud-setup.sh` | set-up | 79 s | 47 s |
| test databases (315-317) | `check-test-dbs.sh` | pipeline hygiene | 48 s | 44 s |
| static sweeps (336-344) | `static-sweeps.mjs` | product; in a batch it repeats what the parts run (line 341) | 16 s | 22 s |
| own-migration guard (345-352) | `own-migration-guard.py` | report-only (`continue-on-error`, 351) | 2 s | 2 s |
| flaky guard (353-363) | `flaky-guard.sh` | report-only (359); reads the PR body | 3 s | 2 s |
| **records rules (364-371)** | `check-docs.sh`, `decision-impact.sh` | **process rules; PR only** (`if: env.QUEUE != 'true'`, 368) | 5 s | skipped |
| **the tools' list (372-412)** | about 38 commands, below | **mixed: about 12 product checks, about 26 tool self-tests** | **359 s** | **419 s** |
| port contracts (413-421) | `check-port-contracts.mjs` | product | 1 s | 2 s |
| gate B (425-444) | `gate-b.mjs --no-packs` on a PR; with packs on a batch | reads "Claims Works" in the PR title and body | 0 s | 0 s |
| whole job | | | **587 s** | **649 s** |

   On the PR, job `fast` is the critical path: job `types` took 183 s, job `kind` 31 s. On the batch it is not (parts 1,299-1,680 s, protected set 920-1,531 s).

3. Inside the tools' list (`ci.yml:375-412`), by what each line judges:
   * **Product code or product records** (should stay on product PRs): `clauses.py check` (375), `graph.mjs --check` (378), `fetch_official_sources.py` (379), `count-any.mjs` (380), `utc-day-check.py <base>` (382), `suite-exit.mjs` (391), `live-ai-off.sh` (396), `engine-hardcode.sh` (407), `check-gate-b.mjs` (411), `check-works-set.mjs` (412).
   * **The tools' own self-tests** (their input is the tools and workflow files, not the product change): `check-queue-run-scope.sh` (376), `check-skeleton-scope.sh` (377), `utc-day-check.py --self-test` (381), `check-select-suites.sh` (383), `check-select-graph.sh` (384), `test-spd-2.sh` (385), `check-workflow-security.sh` (386), `check-new-machine.sh` (387), `ci-and-lists.mjs` and its self-test (388-389), `suite-exit.mjs --self-test` (390), `static-sweeps.mjs --self-test` (392), `check-flaky.sh` (393), `check-approvals-policy.sh` (394), `check-write-token.sh` (395), `check-live-ai-off.sh` (398), `check-names-check.sh` (399), `check-deps-line.sh` (400), `check-records-keep-facts.sh` (401), `check-pr-rules-closed.sh` (402), `check-push-guard-fixtures.sh` (403), `check-push-guard-images.sh` (404), `test-enf-803.sh` (405), `records-only.sh --self-test` (406), `change-route.sh --self-test` (408), `flaky-guard.sh --self-test` (409), `pr-base.sh --self-test` (410).
   * Which of these lines take the 359 s is not in the API (step level only); the step's log has per-line times.

**On a merge-queue batch:** the same job `fast`, minus the records rules step (368), plus Chromium (422-424), gate B with packs (444) and the log scan (445-450). So every tool self-test above also runs on every batch. Job `ci` on a docs-route batch likewise skips `check-docs.sh` and `decision-impact.sh` (741, 744) but keeps the push guard (720) and `check-mergify-scopes.sh` (737).

**Smallest change (no new script):** in `ci.yml`, cut the step at 372-412 into two steps. Step A keeps the product lines. Step B holds the tool self-tests with `if: env.ROUTE != 'full'` (`ROUTE` is already in the job's env, line 277; `fast` does not run on route `docs`, line 269, so this means "route tooling only"). The records rules step (364-371) can take the same condition to come off product PRs.

* **Files and lines:** `W/ci.yml:364-412` (a move of existing lines plus two `if:` lines; update the header at 29-33 and 72-75). `P/tools/check-queue-run-scope.sh`: its list `CODE` requires "tools' own checks" (`check-write-token\.sh`) to run in a batch of code (lines 23-24 of the embedded Python); that one entry must go or the check fails. `check-queue-run-scope.sh` also asserts the records rules run on a pull request; if 364-371 is moved off product PRs, that assertion changes too.
* **Expected effect, from one run each:** up to about 6 minutes off a product PR's `ci` (587 s now) if the self-tests are most of the 359 s; machine minutes only on a batch.
* **Risks:** (1) A PR that changes a tool together with product code is route `full` (`ci.yml:72-75`; `change-route.sh`), so the changed tool's self-test would no longer run on it, nor on its batch. The product queue accepts such mixed PRs (`.mergify.yml:507`). A pipeline-only PR keeps every self-test. (2) Some self-tests read product files (for example `check-select-suites.sh`, `check-select-graph.sh`, `test-spd-2.sh` read the suite list and migrations), so a product change could break them unseen until the next tooling PR; the nightly does not run this list. (3) `ci.yml` is under `.github/**`: the founder merges it by hand.

---

## B3. The full run before the label

**When the full suite runs today:**

* **On a ready product PR: no suite in `ci.yml`.** `kind` sets `suites=$queue` (`ci.yml:181`), `queue` is true only for a head `mergify/*` opened by `mergify[bot]` (177), and the parts exist only when `kind = code` and `suites = true` (182). Job `shard` runs only when the list is not empty (454); `packs` needs `dpacks`, which is computed only when `suites == 'true'` (216, 550); `regression-plan` needs `suites == 'true'` (627). The measured PR run shows `packs`, `regression-plan`, `regression` skipped. What a ready PR runs: `kind` (115), `fast` (269), `types` (591), `ci` (689).
* **On a draft PR:** job `guard` only (100); `ci` is skipped (689).
* **On the batch branch `mergify/merge-queue/*`:** everything: `fast`, `types`, `shard` × 24 by default (178), `packs`, `regression-plan`, `regression`, `ci`, and `retry-comment` (815).
* **By hand:** `workflow_dispatch` with a PR number and head (82-85) sets `suites=true` (181) and runs what a batch runs on that one PR ("CI-PRE", header 63-68). The header says the comment trigger went with the switch (65). No file under `P/tools`, `.github`, `.claude/skills`, `.claude/hooks` or `.githooks` starts `ci.yml` or `pr-suites.yml` by dispatch (searched for `workflow run ci.yml`, `/dispatches`, `full-run PR`; no hit outside `ci.yml`). The newest 20 `ci` runs are all `pull_request` events (14 success, 3 cancelled, 3 in progress). Whether any dispatch run has happened since the switch was not read (the filtered API call was refused).

**Concurrency:** `ci.yml:95` group `ci-<PR number or full-<head>>-<full|draft>`; `cancel-in-progress` true only for a `pull_request` event whose head is not `mergify/` (96): a newer push cancels the PR's older run; a batch and a hand-started full run are never cancelled. `pr-suites.yml:41-42`: group `pr-suites-<PR number or dispatch-<head>>`, same cancel rule.

**`pr-suites.yml`:** triggers `pull_request` (opened, synchronize, reopened, ready_for_review) and `workflow_dispatch` (31-37). Jobs `plan` (46) and `pr-suites` (179) run only when the PR is not a draft and the head is not `mergify/`; `parts` (93) runs the suites the change can affect (`run-suites.sh --changed … --modules`, line 134), at most 12 parts (header 19). It never runs on a batch. Newest 20 runs: 7 success, 7 skipped, 4 cancelled, 2 in progress.

**`.mergify.yml` requires:**

| Queue | `queue_conditions` (checks) | `merge_conditions` (on the batch) |
|---|---|---|
| verdicts (473-491) | `Claude Approvals`, `ci`, `pr-rules`, `pr-suites` (481-484) | `ci` (490) |
| product (492-520) | the same four (501-504); `xfa-engine` or no engine file (510-512) | `ci` (514); `skeleton` or no image path (517-519) |
| pipeline (524-544) | the same four (532-535); `xfa-engine` guard (539-541) | `ci` (543) |
| records (545-561) | the same four (553-556) | `ci` (560) |

Also `-draft`, `base = main`, `head-repo-full-name` (478-480). `max_parallel_checks: 12`, `mode: parallel` (12, 20); batch size 2 (474, 493, 546) and 4 for pipeline (525).

**So what is still run twice for one product change:**

1. Job `fast` and job `types`: once on the PR head, once on the batch (587 s + 183 s on the PR; 649 s + 137 s on the batch, one run each). This is by design: `ci` is both the queue condition and the merge condition.
2. The affected suites: `pr-suites` on the PR, then again inside the batch's full set.
3. The static sweeps: line 341 says so itself (about 20 s).

The "full CI ran twice" of the checklist (the full set on the PR and again in the batch) is **not what the files do now** on the automatic path.

**Smallest changes:**

| Option | Change | Lines | Risk |
|---|---|---|---|
| a. Nothing | The automatic full run before the label is already gone. | none | none |
| b. Remove the hand-started full run | Delete the `workflow_dispatch` trigger and its branches. | `W/ci.yml:80, 82-85, 148-159, 174, 181, 219-225, 310, 437-443, 483, 574, 581, 609, 675, 725` and the header 63-68; `pr-suites.yml` has its own dispatch (34-37, 61-71) | Loses the only way to run the whole set on one PR before it queues (useful for a PR that keeps bouncing batches). Many lines for no machine time saved unless someone uses it. |
| c. Stop the affected suites running twice | Remove `check-success = pr-suites` from the four queues, and/or the `pull_request` trigger of `pr-suites.yml`. | `.mergify.yml:484, 504, 535, 556` (+ words at 457-459); `W/pr-suites.yml:32-33` | This reverses P-822 (`pr-suites.yml:1-6`): a broken suite would again show only in the batch and bounce the other PR in it (batch size 2). A trade of PR machine time against batch failures; not a free win. Needs the batch failure rate of today's pipeline before deciding. |
| d. Take the fast checks off the batch | Not possible with built-ins alone: the batch's `ci` verdict reads `needs.fast.result` (`ci.yml:753-757`). | n/a | n/a |

---

## All 18 workflows

Last-run evidence = the newest 20 runs, read 3 Dec 2026 about 04:57 UTC; times UTC. "Required" = named in `.mergify.yml`, or said by a comment to be in the ruleset.

| # | File | Trigger | What it does | Newest 20 runs | Required by |
|---|---|---|---|---|---|
| 1 | `ci.yml` (843 lines) | `pull_request` (opened, synchronize, reopened, ready_for_review); `workflow_dispatch` (pr, head) | The merge gate: guard on drafts; kind, fast, types on a ready PR; plus 24 parts, packs, protected set on a batch | 14 success, 3 cancelled, 3 running; 04:10-04:54; 14,580 runs in all | Every queue, queue and merge conditions (`.mergify.yml:482, 490, 502, 514, 533, 543, 554, 560`); the ruleset on main "asks for a PR and a green ci" (`.mergify.yml:464`, comment) |
| 2 | `pr-suites.yml` (193) | same `pull_request` types; `workflow_dispatch` | The suites a PR's change can affect, on the PR head only | 7 success, 7 skipped, 4 cancelled, 2 running; 5,528 in all | Every queue's `queue_conditions` (484, 504, 535, 556) |
| 3 | `pr-rules.yml` (79) | `pull_request` (+ `edited`) | Three protections on the PR's title, body and files, plus the "Completes:" line | 7 success, 13 skipped (batch PRs); 12,845 in all | Every queue's `queue_conditions` (483, 503, 534, 555) |
| 4 | `safety.yml` (101) | `pull_request`, paths (migrations, `api/src`, safety tools) | Migration check, route sweep, live route walk; report-only | 11 success, 7 skipped, 2 cancelled; 385 in all | Nothing |
| 5 | `studio-lint.yml` (66) | `pull_request`, paths `S/**` | eslint, new findings only; report-only | 11 success, 7 skipped, 2 cancelled; 560 in all | Nothing |
| 6 | `studio-audit.yml` (50) | `pull_request`, paths (studio package files) | `npm audit`, head against base; report-only | 18 success, 2 skipped; since 29 Nov; 120 in all | Nothing |
| 7 | `workflow-lint.yml` (37) | `pull_request`, paths `.github/workflows/**` | actionlint 1.7.9; report-only | 19 success, 1 skipped; since 2 Dec; 152 in all | Nothing |
| 8 | `skeleton.yml` (149) | `pull_request` on image paths (ready PRs and batches); `workflow_dispatch` | Builds the container image, starts it with PostgreSQL, smoke test, seeded fail | 16 success, 1 failure, 1 cancelled, 2 skipped; 5,057 in all | Product queue `merge_conditions`, guarded by path (`.mergify.yml:517-519`). Its own header still says report-only (`skeleton.yml:14-16`): stale |
| 9 | `xfa-engine.yml` (51) | `pull_request` on `packages/xfa-engine/**` and 3 files; nightly cron 20:41 UTC; `workflow_dispatch` | Builds the XFA engine and runs its unit tests | 15 success (PR), 4 success (schedule), 1 skipped; since 28 Nov; 83 in all | Product and pipeline `queue_conditions`, guarded by path (510-512, 539-541) |
| 10 | `deploy.yml` (328) | `workflow_dispatch` only | Build image, deploy staging, smoke, then production after approval | **0 runs ever** (`total_count: 0`) | Nothing |
| 11 | `deploy-synth.yml` (59) | `pull_request` on the CDK paths; every `push` to main | `npm audit` (high), CDK synth, assertion tests; no AWS | 19 success (push), 1 success (PR); 935 in all | Nothing (header 4-6: report-only). A red push run turns the board's "main CI" red (11-13) |
| 12 | `demo-update.yml` (55) | `push` to main; `workflow_dispatch` | Moves the demo on the founder's Mac to the new main, health and smoke walk; self-hosted runner `xr-mac-light` (16) | 16 success, 4 cancelled (group `demo-update`, cancel-in-progress); 2,158 in all | Nothing |
| 13 | `item-proof.yml` (262) | `push` to main; `workflow_dispatch` (pr) | At a merge whose PR says "Completes: R1.n": runs the item's pack and journey, posts the verdict | 20 success; 1,066 in all | Nothing (`pr-rules.yml:57-59` checks the line can be read) |
| 14 | `nightly.yml` (258) | cron 20:23 UTC; `workflow_dispatch` (capabilities, data, request) | Every suite on main in 24 parts, the Works packs, a restore drill; or a re-test of named capabilities | schedule: 6 success, 5 failure; dispatch: 4 success, 4 failure, 1 cancelled; 22 Nov - 2 Dec; 321 in all | Nothing |
| 15 | `walks.yml` (217) | `workflow_dispatch`; `pull_request` on studio and contract paths; `push` to main | Recorded journey walks (gate A): the journeys a PR touches, or the merged PR's named ones | PR: 8 success, 1 failure, 4 skipped; push: 7 success; 4,427 in all | Nothing (header: "no gate reads this workflow's result") |
| 16 | `walk-report.yml` (62) | `workflow_run` of `walks`, completed | Comments each journey's PASS or FAIL on the merged PR | 7 success, 13 skipped (walks runs not from a push to main); 2,010 in all | Nothing |
| 17 | `qa-pr-trigger.yml` (40) | `push` to `claude/**` on qa, state and test paths; `pull_request` on the opener's own files | A no-op run whose completion starts the opener; a test job on PRs | 19 success (push), 1 success (PR); 286 in all | Nothing |
| 18 | `qa-pr-opener.yml` (53) | `workflow_run` of `qa-pr-trigger`, completed, branches `claude/**` | Opens the PR for a qa branch with the opener App's token (environment `qa-pr-opener`) | 20 success; 279 in all | Nothing |

Not workflows but part of the gate: the check `Claude Approvals` (posted by the app from `.claude/approvals.yml`; required by every queue, `.mergify.yml:481, 501, 532, 553`) and Dependabot (`.github/dependabot.yml`).

---

## Open points (not answerable from the repo in this pass)

1. The ruleset on main: which checks it requires. Only comments were read (`.mergify.yml:464`).
2. Whether `route-sweep.ts`, `migration-check.py`, eslint and actionlint are clean on main today; the conclusions cannot show it. One job summary of each would.
3. Which lines of `ci.yml:375-412` take the 359 s.
4. Whether any `workflow_dispatch` run of `ci.yml` has happened since the switch.
5. Timings are one PR run and one batch run of 3 Dec; not an average.
