<!-- PR title (first line below this comment) and body of #4510 (lab rows QA-PR P-880 and LAB-QAPR-2; founder A512, A536 / P-888, A541).
     Paste from "**What and why.**" down as the body; it replaces the GITHUB_TOKEN version. -->
lab: QA-PR — qa lanes' PRs opened by the qa PR opener App (workflow_run, main's copy)

**What and why.** Cloud qa lanes finish verdicts, but their gh writes (open PR, comment, label) are refused, so proofs sat on branches. R1.55 waited until the Lead opened #4423 by hand. The founder's rule (A536 / P-888) is that lanes open their own PRs. This PR opens the PR itself, after a push to `claude/**`, when all of these hold:
* the newest commit subject starts `qa:` and has a summary after it;
* every file the branch changes against main (three-dot diff, renames split into delete + add) is a regular file under `product/qa/`, `product/state/` or `prototype/studio/tests/` (no symlinks or submodules);
* the branch has no open PR, no PR someone closed without merging, and no merged PR of this very commit;
* the branch still points at that commit when the PR is opened, so app code pushed later under another subject cannot ride in.

Title = that subject, cut to 256 characters. Body = `product/qa/pr-body/<branch-slug>.md` at the commit (slug: branch minus `claude/`, `/` as `-`) if it is text and under 60 KB. Otherwise it is built from the branch's commit messages plus their `Done when:` and `Duplicate check:` lines. The messages sit in a text block and those two lines' text in inline code, so an @-mention notifies no one and a "closes #n" closes nothing. It never labels and never approves (P-277).

**LAB-QAPR-2 (founder A541): the token is the "expat-ready qa PR opener" App's.** The first version used GITHUB_TOKEN. That had two problems: its PRs start no checks, and opening one needs the setting "Allow GitHub Actions to create and approve pull requests", which P3c keeps off. An App installation token has neither problem.

**Plan.**
* **`qa-pr-trigger.yml`** (new) is the push workflow on `claude/**`, with the qa paths as a first filter.
  * Its job is a no-op with no token scope and no secret: a push workflow runs the branch's own copy, so it must hold nothing.
  * Its `test` job runs `check-qa-pr-opener.sh` on a PR that changes the opener's files.
* **`qa-pr-opener.yml`** runs on `workflow_run` of qa-pr-trigger (completed, `claude/**`).
  * GitHub runs **main's copy** of this file, so no branch can change the job, its script or what it does with the key.
  * Main's `write-token.py` refused #4510's push-triggered write job (W0, W1, W3: "a write token in a workflow the PR or branch controls"). This shape passes it: 39 workflows, 0 findings.
  * The job runs only when the trigger ran for a `push`, succeeded, and came from this repository.
  * It names **`environment: qa-pr-opener`**, the key's main-only home (see the precondition below).
  * Its concurrency key includes the run's event and repository, so a pull_request or fork run never displaces a push's run.
  * It checks out main with `fetch-depth: 0` and `filter: blob:none` (every branch's commits and trees fetched as data, blobs on demand) and no stored credentials, with a 10-minute timeout.
  * `actions/create-github-app-token@64ab729a…` (v3.3.0) mints the token: `app-id: ${{ vars.QA_PR_APP_ID }}`, `private-key: ${{ secrets.QA_PR_APP_PRIVATE_KEY }}`, `permission-pull-requests: write`, `permission-contents: read`. GitHub masks it, and the action revokes it at job end.
  * The script gets it as `GH_TOKEN` through `env:`. GITHUB_TOKEN is `contents: read` only. The key appears once in the workflows and never in a script. Nothing prints it.
* **`product/tools/qa-pr-opener.sh`** holds the rules, reads the branch only through git at the pushed commit, and names the App when GitHub refuses it.
* **STANDARDS §1 record:** `product/design/tech-gate-create-github-app-token-2026-12-01.md` (options, why v3.3.0, upkeep, licence, the secret's reach). Builders never edit `ENVIRONMENT.md` (P-189), so the Lead copies or links it.
* **#4510's guards failure:** the missing `guards-map.tsv` lines, `check-live-ai-off.sh` for `qa-pr-opener.yml` and `qa-pr-trigger.yml`. The test's map now matches its strace (`guards-select.py --map`).
* **`write-token.py`** (two new rules, each with fail and pass fixtures in `check-write-token.sh`):
  * **W6** fails a push- or PR-triggered workflow that names a secret other than GITHUB_TOKEN, in any of these forms: `secrets.X`, `secrets['X']`, `toJSON(secrets)`, `secrets: inherit`. Other triggers (`create`, `workflow_dispatch`) are not counted; the environment is the boundary.
  * A job that mints an App token with `actions/create-github-app-token` now counts as a write job, so T1–T3 and W1–W5 judge it. Before, a read-only GITHUB_TOKEN hid it. Other minting actions are not recognised.

**Checks and results** (each command and its exit code):
* `actionlint` (v1.7.7) on both workflows: exit 0.
* `python3 product/tools/write-token.py`: 39 workflows, 0 findings, exit 0. #4510's head failed it, which is what turned its `fast` job red.
* `bash product/tools/check-qa-pr-opener.sh`: 41 passed, 0 failed, exit 0.
  * **The workflows' shape.**
    * The trigger has no write scope, names no secret or variable, and is triggered by push to `claude/**`.
    * The opener runs only on `workflow_run` of that trigger, has top permissions `{}` and job `contents: read`, and its `if` checks push, success and same repository.
    * Its checkout has no ref, **`fetch-depth: 0`** and `persist-credentials: false`; the job names `environment: qa-pr-opener`, and its concurrency key includes the event and repository.
    * The App step is SHA-pinned with exactly the four inputs above. The key appears once, and no `set -x`.
  * **Both workflows on a simulated push.** The test applies the trigger's filters and job, then the opener's `workflow_run` filter and `if`, main's checkout and a stood-in App token, then runs its own `run:` line in a throwaway git copy against a stand-in `gh`:
    * a qa push to a claude/ branch with no PR **opens the PR**, with the body taken from the branch's file at the pushed commit, read through main's checkout;
    * app code only, a push to main, a branch deletion, a pull_request run and a run from another repository open none;
    * a branch that rewrites the script still runs main's copy, which refuses it.
  * **The rules (from round 1–3 of #4510):**
    * no PR for: a non-qa subject, a bare `qa:`, app code anywhere, a rename out of app code, a symlink, a workflow or tool file, an existing open PR, or a PR closed without merging;
    * an earlier merged PR does not block;
    * the body: the file is used; binary or over-60 KB falls back; the title is cut to 256; mentions are contained;
    * a vanished commit exits 0;
    * the branch moved on (app code pushed after the qa commit) opens none;
    * the tip cannot be read (an API error, not a 404) fails red instead of skipping silently; a 404 (branch gone) skips;
    * a merged PR of this very commit (a squash, then a re-run) is not reopened;
    * **a refused App fails red, naming the App, its secret and variable, and never prints the token.**
* **Fail-first** (each restored afterwards; 41/41):
  * `fetch-depth: 0` removed: 1 FAIL;
  * a push trigger added to the opener: 1 FAIL;
  * the same-repository check dropped: FAIL;
  * an extra App scope (`permission-workflows: write`): 1 FAIL;
  * the branch-tip check off, the squash rule off, the body read from `HEAD` instead of the pushed commit, or a tip API error treated as "gone": 1 FAIL each;
  * `write-token.py`'s W6 off: its fixture fails; W6 narrowed back to `secrets.X`: the 4 other forms fail; App-token jobs not counted as write jobs: both App fixtures fail.
  * The earlier rule mutations from #4510 still apply.
* `bash product/tools/check-workflow-security.sh`: 24 passed (both actions SHA-pinned with their versions).
* `bash product/tools/check-live-ai-off.sh`: 30 passed.
* `bash product/tools/check-write-token.sh`: 37 passed, 1 failed (10 new cases, all pass). The one failure is local only: "the two merged PRs are in this clone's history" needs a full clone. #4510's head fails that same line plus the write-token one.
* `shellcheck`: info notes only (SC1091, SC2094, SC2016, all intended).

**Before and after:** nothing visible

**On the demo:** nothing

**Cost:** US$0, live AI off

**Precondition of the merge (founder, settings; confirm before labelling).**
1. Environment **`qa-pr-opener`** exists, with deployment branches set to **main only**.
2. `QA_PR_APP_PRIVATE_KEY` is stored **only** in that environment; the repository-level copy is deleted. Otherwise branch workflows still read it.
3. Recommended: rotate the App's key when storing it there, since it was a repository secret for a while.

Why: Without this, any workflow a writer (or a cloud lane) pushes on any branch can read the key and publish it, for example base64-encoded, which masking misses (breaker M1). With a leaked key, someone can open PRs for app code and edit or close PRs; merging still needs a member's Approve (label-guard). The job already names the environment, and a `workflow_run` job runs on main, so it passes the branch rule. Until the key is moved, the job still reads the repository secret.

**Risk:** medium (pipeline; a workflow with an App key).
1. **The key's reach.** Covered by the precondition. W6 also stops a branch-run workflow file that names the key from passing `write-token.py`. That is a guard, not the boundary: a lane's own PR fails it, but its push alone already ran.
2. **The first real proof is on main.** `workflow_run` uses main's file, so nothing opens a PR until this merges. The first qa push after the merge is the live proof; until then the proof is the simulation above. If the App's id, key or install is wrong, that run is red with a message naming them, and the Lead opens the PR by hand as before.
3. **Run cost and gaps.** Two short runs per qualifying push: a no-op of a few seconds, then the opener, which times out at 10 minutes.
   * Nobody cancels a run (P-371); GitHub replaces a waiting run with a newer push's run.
   * A push that changes no qa file (a message-only amend, an empty commit) starts no run.
   * A merge of main as the newest commit gets no PR (the skill line covers it).

**How to revert:** revert this PR

**Explainer**
What changed: when a qa lane pushes, main's workflow opens its PR with a dedicated GitHub App's token.
Why: qa verdicts sat on branches until the Lead opened PRs by hand (P-888), and GITHUB_TOKEN's PRs start no checks.
What could break: a wrong App id, key or install gives a red run and no PR. Until the key moves into the main-only environment, any pushed workflow could read it.

**Questions** (each with my recommendation):
1. **Line for `.claude/skills/qa/SKILL.md` (Lead).** It is not added: the skill is at its 10 KB limit (`check-docs.sh`). Recommendation: trim an older line and add this one under §5's "Commit your report…" line:
   `**gh write refused (QA-PR):** make your newest commit a qa: one (not a merge) touching only qa/, state/ or studio/tests/ and push: the qa PR opener App opens the PR (body: qa/pr-body/<branch minus claude/, / as ->.md, else your commit bodies' Done when: and Duplicate check: lines) and its checks start; the Lead labels.`
2. **The key's environment (founder).** This is the precondition above. If the environment does not exist when the job first runs, GitHub creates it unprotected. Recommendation: create it with the main-only branch rule and move the key before labelling.
3. **`client-id` later.** v3 marks `app-id` deprecated in favour of `client-id` (still accepted). Recommendation: when convenient, add the App's Client ID as variable `QA_PR_APP_CLIENT_ID` and switch the input.
4. **This body file** is the first example of the `qa/pr-body/` convention. Keep it, or delete it before merge.

**Done when:** actionlint clean; `write-token.py` 0 findings, with W6 and App-token jobs covered by fixtures; the job names `environment: qa-pr-opener`; `check-qa-pr-opener.sh` shows that the two workflows, on a simulated push, open a PR for a qa commit on a claude/ branch with no PR, and open none for a non-qa commit, app-code paths, an existing PR, a fork's run or a branch rewriting the script, and asserts `fetch-depth: 0` and the App step's exact inputs; the guards-map line added; the STANDARDS §1 record written; PR green; a fresh reviewer and breaker Approve the head with "Reviewer: Approve <full sha>" (the App asks for pull-requests: write and contents: read only; GITHUB_TOKEN contents: read only); labelled.

Duplicate check: no other workflow opens PRs or uses an App token (`grep -rln 'create-github-app-token\|POST.*pulls' .github/workflows`: only qa-pr-opener.yml). `search/issues "qa-pr-opener"`: #4510 only (plus closed PRs that match on words, none about opening PRs).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MXNda5bpBhazFG1TvhfVQC
