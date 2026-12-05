# Step 4 inventory: process hooks, permissions, skills, start read, tool closure

Read-only inventory of the worktree `(the Mac copy)/.claude/worktrees/pipeline-second-change-5a5a86`, branch `claude/pipeline-migration-shared-slot` at `35dbe525e1`, taken 3 Dec 2026. Nothing was edited, committed or run as a suite. `P` = `ai-workers/problem-1-pathway-setup-and-form-filling/product`, `S` = `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio`.

Settings files found: `.claude/settings.json` (310 lines, 10,851 bytes, tracked) and `.claude/settings.local.json` (17 lines, 578 bytes, **not tracked**: ignored by the user's global `~/.config/git/ignore` line 1; it exists only in this copy). `P/design/.claude/` holds no settings file. There is no `.claude/hooks/` folder: every hook script lives in `P/tools/` (one in `ai-workers/tools/`).

---

## 1. HOOKS

`.claude/settings.json` lines 99-304. **23 hook entries, 18 distinct scripts** (merge-guard.sh is registered 3 times; queued-push-guard.sh, outside-write-guard.py and lead-check-guard.sh twice each). `settings.local.json` has no hooks.

Totals by entry: **PROCESS 16 · KEEP 5 (data-loss 2, secrets/read-only 2, lint 1) · UNSURE 2.**
Totals by script: PROCESS 12 (3 of them mixed, see 1.2) · KEEP 4 · UNSURE 2.

### 1.1 Every entry

| # | Event | Matcher / `if` | settings.json line | Script | Lines | What it does | Class |
|---|---|---|---|---|---|---|---|
| 1 | SessionStart | (none) | 105 | `P/tools/session-start.sh` | 67 | Names the copy (lead / builder / unbound), syncs the Lead copy to main, pulls, prints account-switch checklist, start-read pointer and GitHub budget line | **PROCESS (mixed, 1.2)** |
| 2 | PreToolUse | Bash, `if Bash(gh pr merge*)` | 119 | `P/tools/merge-guard.sh` | 18 | Only the Lead's copy may run `gh pr merge/close/review` (P-87, P-163, P-293) | PROCESS |
| 3 | PreToolUse | Bash, `if Bash(gh pr close*)` | 126 | same | 18 | same | PROCESS |
| 4 | PreToolUse | Bash | 132 | `P/tools/shell-trap-guard.py` | 62 | Refuses `pkill -f` (kills its own shell) and unbraced `$VAR:refs/...` (zsh mangles the refspec; a wrong commit went out, B83) | **KEEP-data-loss** |
| 5 | PreToolUse | Bash, `if Bash(gh pr review*)` | 138 | `merge-guard.sh` | 18 | as 2 | PROCESS |
| 6 | PreToolUse | Bash | 144 | `P/tools/main-copy-suite-guard.py` | 124 | In the Lead's copy refuses running `check-*.sh` / `run-suites.sh` (7 Nov: a suite removed 3,511 files there). Depends on `lane.sh whoami` | **KEEP-data-loss** |
| 7 | PreToolUse | Bash | 149 | `P/tools/queued-push-guard.sh` | 69 | Refuses a `git push` to a PR labelled `queued` (B193) | PROCESS (old gate; dead, see 1.3) |
| 8 | PreToolUse | Bash | 154 | `P/tools/outside-write-guard.py` | 192 | Refuses `git push` to a repository outside our organisation, GitHub MCP writes outside it, and MCP mail send/reply/forward (AGENTS rule 1) | **KEEP-secrets** (read-only boundary) |
| 9 | PreToolUse | `^mcp__github__(push_files\|create_or_update_file\|delete_file\|update_pull_request_branch)$` | 164 | `queued-push-guard.sh` | 69 | as 7, for GitHub MCP writes | PROCESS (old gate; dead) |
| 10 | PreToolUse | `^mcp__` | 174 | `outside-write-guard.py` | 192 | as 8, for MCP tools | **KEEP-secrets** |
| 11 | PreToolUse | `(^\|__)(start_session\|create_session)$` | 184 | `P/tools/lane-preflight.sh --hook` | 58 | Vets a lane brief (model/effort, Done when, Duplicate check, Item, focus list, Touches overlap), lab cap and 12-PR cap, account-switch gate; for a local start also disk/load/test-copy room | **PROCESS (mixed, 1.2)** |
| 12 | PreToolUse | `^(Agent\|Task)$` | 195 | `P/tools/agent-model-guard.sh --hook` | 35 | One-model rule P-788: denies a subagent launch on another model/effort without "P-788 exception:" | PROCESS |
| 13 | PreToolUse | `^AskUserQuestion$` | 206 | `P/tools/away-guard.sh --hook` | 15 | While the away flag file exists, denies AskUserQuestion (P-388) | PROCESS |
| 14 | PreToolUse | `CronCreate` | 216 | `P/tools/lead-check-guard.sh` | 125 | The Lead's recurring prompt must be exactly "run lead-watch; read STATE Start here" (lines 113-125) | PROCESS |
| 15 | PreToolUse | `(^\|__)(start_session\|create_session)$` | 227 | `P/tools/start-cap-guard.py` | 78 | At most 5 session starts per typed turn (lane cap) | PROCESS |
| 16 | PreToolUse | `^(Edit\|Write\|MultiEdit)$` | 237 | `P/tools/ist-time-guard.py` | 223 | Refuses an edit of `product/STATE.md` or `DECISIONS.md` that adds a time ahead of now in IST (P-302) | **UNSURE**: a records-wording rule, not lane process and not code lint; touches only the two Lead records |
| 17 | PostToolUse | `^(Edit\|Write\|MultiEdit)$` | 249 | `P/tools/edit-lint.sh --hook` | 33 | eslint on the edited studio source file (LR-181); exit 2 shows new findings | **KEEP-lint** |
| 18 | Stop | (none) | 261 | `P/tools/stop-check.sh` | 156 | Nine checks before a turn ends | **PROCESS (mixed, 1.2)** |
| 19 | Stop | (none) | 266 | `lead-check-guard.sh` | 125 | A Lead check turn cannot end without a finished lead-watch run, a fresh app view, and a PushNotification when the app view is unreadable (lines 22-112: LR-167, B197, LR-154) | PROCESS |
| 20 | Stop | (none) | 271 | `P/tools/context-line.sh` | 34 | Warns (never blocks) when context passes the lane's hand-over line: Lead 320k, qa 300k, builder 400k | PROCESS |
| 21 | UserPromptSubmit | (none) | 282 | `ai-workers/tools/prompt-log.sh` | 9 | Appends each founder prompt to a dated JSONL under `~/.claude/projects/-Users-...-Xpatready/prompt-log/` (path hard-coded, line 6). Never blocks | **UNSURE**: an audit log, not a gate; none of the three KEEP kinds; raw prompts are kept outside the repo on purpose |
| 22 | UserPromptSubmit | (none) | 287 | `P/tools/lead-sync-gate.sh` | 25 | Blocks every prompt in a Lead copy while `.git/lead-sync-refused` exists (E1); "unstick" lifts it | PROCESS |
| 23 | StopFailure | (none) | 298 | `P/tools/lane-death.sh` | 51 | On an API-error stop writes a line to `~/.claude/xr-lane-deaths.tsv` and posts a "Lane stopped" PR comment (LR-147) | PROCESS |

### 1.2 Mixed scripts, by line range

**`P/tools/stop-check.sh` (156 lines)**

| Lines | Part | Class |
|---|---|---|
| 1-17 | header, lane lookup (`lane.sh whoami`) | shared |
| 18-30 | (1) builder/qa copy changed the Lead's files: P-314, P-521, P-387 | PROCESS |
| 31-71 | (2) `check-docs.sh` on rules files, scoped by P-756 | PROCESS (docs/records lint; CI runs `check-docs.sh` itself, ci.yml lines 185, 364, 370) |
| 72-79 | (3) explicit-`any` count may only fall (`S/tools/count-any.mjs`, STANDARDS §7) | **KEEP-lint** |
| 80-83 | (4) `founder-click-guard.sh`: no asking the founder to click (ENF-763, LR-176) | PROCESS |
| 84-90 | (8) `founder-link-check.py`: full PR links in Lead messages (P-478) | PROCESS |
| 91-105 | (6) `question-gate.py` and (6b) `lane-wait-guard.py`: waiting questions and lanes | PROCESS |
| 106-132 | (7) this session's scratch folders hold at most 3 GB (LR-155; a full disk stopped every session on 19 Nov) | **KEEP-data-loss** (disk) |
| 133-134 | (5) `resource-claim-guard.sh`: no blaming machines without a number (ENF-771) | PROCESS |
| 135-142 | notes only: uncommitted changes, unpushed commits (P-557) | **KEEP-data-loss** (a note, never a block) |
| 143-152 | `stop-turn-filter.py`: founder-typed turns held only for wording (A572) | PROCESS |
| 153-156 | output | shared |

**`P/tools/session-start.sh` (67 lines)**

| Lines | Part | Class |
|---|---|---|
| 9 | `git config core.hooksPath .githooks` when unset: switches on the pre-push guard (secrets, names, excluded paths, bulk delete) | **KEEP-secrets / data-loss** |
| 14-22 | Lead copy: `lead-sync.sh start`, refuse the session when it fails (E1) | PROCESS |
| 23-35 | pull at start for other copies (P-82) | UNSURE (convenience; not a guard) |
| 36-54 | lead age, copy age, copy gate (LR-156, A368, LR-166) | PROCESS |
| 55 | `switch.sh detect`: account-switch checklist (OS-86 / LR-143) | PROCESS |
| 56-63 | start-read pointer (P-545) and `current_lead` line | PROCESS |
| 64-67 | GitHub budget line (LR-174), output | PROCESS |

If line 9 goes with the script, only `lane.sh setup` (run by `/next` and `/qa`) still sets `core.hooksPath`; a Lead copy or an unbound copy would not get the pre-push guard switched on by anything.

**`P/tools/lane-preflight.sh` (58 lines)**

| Lines | Part | Class |
|---|---|---|
| 19-22 | `brief-check.sh --brief` (P-611, P-608) | PROCESS |
| 23-27 | `lab-cap.py`: 2-lane lab cap, 12-PR cap (P-863, E6) | PROCESS |
| 28-30 | `focus-check.py` (ENF-733) | PROCESS |
| 31-33 | `touch-overlap.py` (E10) | PROCESS |
| 34-38 | `switch.sh gate` (OS-86) | PROCESS |
| 39-45 | hook plumbing; local start runs the room check below | shared |
| 47-58 | disk at least 7 GB, load at most 16, under 4 test copies | UNSURE (machine room, not a lane rule; only reached for a local start) |

### 1.3 Facts that bear on the classification

* `queued-push-guard.sh` reads the label `queued`. Nothing in `.github/` or `.mergify.yml` sets or reads that label today (grep: 0 hits; `.mergify.yml` line 463: "No label queues a PR any more"). The guard can never refuse.
* `merge-guard.sh` on `gh pr merge` is shadowed: `permissions.deny` line 81 `Bash(gh pr merge *)` refuses the command in every copy, and a deny beats the allow in `settings.local.json` line 9. The guard still matters for `gh pr close` and `gh pr review`, which only `settings.local.json` lines 6 and 10 allow.
* `agent-model-guard.sh` header (line 5) says its non-hook mode is run by `model-rule-check.py` and `pr-rules.yml`. `P/tools/model-rule-check.py` does not exist and `pr-rules.yml` does not call it. `settings.json` lines 2-3 (`"model": "opus"`, `"effortLevel": "medium"`) are the P-788 setting itself.
* **Every test the hook scripts name is missing.** 18 names checked, 0 exist: `check-merge-guard.sh`, `check-shell-trap-guard.sh`, `check-main-copy-suite-guard.sh`, `check-queued-push-guard.sh`, `check-outside-write-guard.sh`, `check-lane-preflight.sh`, `check-g4-rules.sh`, `check-model-rule.sh`, `check-lead-cron.sh`, `check-app-view.sh`, `check-start-cap-guard.sh`, `check-ist-time-guard.sh`, `check-edit-lint.sh`, `check-lead-sync.sh`, `check-lane-death.sh`, `check-session-start-size.sh`, `check-pr-body-check.sh`, `check-guards.sh`. The four KEEP hooks therefore have no test in the tree. `P/tools/` holds 25 `check-*.sh` files, none for a hook.
* KEEP hook `main-copy-suite-guard.py` matches `check-*.sh` and `run-suites.sh` and needs `lane.sh whoami` to answer `lead`: it keeps the lane concept alive in `lane.sh`.
* Not Claude hooks but related: `.githooks/pre-push` (27 lines) runs `push-guard.sh`, `bulk-delete-guard.sh` and `pr-open-guard.sh`; `pre-commit` (7) and `commit-msg` (6) run `bulk-delete-guard.sh`. `pr-open-guard.sh` (34 lines; refuses a push to a branch whose PR is merged or closed, P-611 G-4 (1)) is a data-loss guard by its own header ("the work is lost") with a process escape (`XR_ALLOW_CLOSED_PR_PUSH=1` "on the Lead's word").

---

## 2. PERMISSIONS (`.claude/settings.json` lines 4-98)

**deny: 83 lines (6-88) · allow: 6 lines (91-96).** No `ask` list.

| Group | Lines | Count |
|---|---|---|
| Force push, remote branch delete (`git push --force/-f/-d/--delete/:ref`, also `git -C`) | 6-21 | 16 |
| `gh issue create/edit/comment/close` | 22-25 | 4 |
| `gh repo create/edit/delete/rename/archive` | 26-30 | 5 |
| `gh release create/delete` | 31-32 | 2 |
| `gh secret*`, `gh variable set*` | 33-34 | 2 |
| `gh api` writes (POST/PUT/PATCH/DELETE, `--method`, graphql mutation) | 35-39, 58-62 | 10 |
| Drive MCP writes: server `550bd2b4-...` (40-44), wildcard `mcp__*__` (71-75), server `d0aed261-...` (76-80) | 40-44, 71-80 | 15 |
| Actions: run cancel, workflow disable, secrets, permissions, variables | 45-53 | 9 |
| Branch protection, rulesets, `git/refs` writes | 54-57 | 4 |
| `--no-verify`, `core.hooksPath` changes | 63-70 | 8 |
| `gh pr merge`, `gh pr ready --undo` / with URL, `gh run rerun` with URL, `gh --repo` / `-R`, `gh pr edit --base` / `-B` | 81-88 | 8 |
| **Total** | | **83** |

Allow (6): line 91 `gh pr edit * --add-label "review: approved"`, 92 `gh pr edit * --remove-label "review: approved"`, 93 `gh pr ready *`, 94 `gh run rerun * --failed`, 95 `gh pr create --draft*`, 96 `git push origin HEAD:refs/heads/claude/*`.

**Lines tied to the old gate or to missing files**

| File:line | Line | Why |
|---|---|---|
| settings.json:91 | allow add-label `review: approved` | the label queues nothing since 3 Dec (`.mergify.yml` 463) |
| settings.json:92 | allow remove-label `review: approved` | same |
| settings.local.json:5 | allow `bash .../tools/pr-gate.sh:*` | **`P/tools/pr-gate.sh` does not exist** |
| settings.local.json:4 | allow `bash .../tools/lead-pr.sh:*` | exists (96 lines); its `approve-records` mode posts "Reviewer: Approve <head>" and adds `review: approved` (header lines 4-5) and calls `review-rounds.py` (line 80) |
| settings.local.json:8 | allow add-label `review: approved` | old gate label |
| settings.local.json:9 | allow `gh pr merge *` | never effective: settings.json:81 denies it |

Nothing in either file names queue-gate, label-guard, lead-read, enforcer or a records label.

Redundant, not old-gate: deny 40-44 and 76-80 (two Drive server ids) are covered by the wildcard at 71-75. Server id `550bd2b4-...` is not among this session's connected servers (the connected Drive server is `d0aed261-...`); whether it still exists elsewhere was not checked.

---

## 3. SKILLS and AGENTS

### 3.1 What `pr-rules` still reads today (`.github/workflows/pr-rules.yml`, 79 lines)

| Step (line) | Reads | Blocks? |
|---|---|---|
| 57-59 `item-proof.mjs detect` | body line `Completes: R1.x` | fails on an unreadable line; skipped on records-only PRs |
| 60-64 `item-proof.mjs claim --title` | body line `Completes:` when the title names an R1 row | warning only (A274) |
| 67-69 `names-check.sh` | title and body: no personal name | yes |
| 73-75 `records-keep-facts.py` | diff: a removed STATE/RULES row is moved word for word | yes |
| 77-79 `deps-line-check.sh` | body line `STANDARDS §1:` when a package.json gains a package | yes |

So the body lines still read are **`Completes:`** and **`STANDARDS §1:`**. Not read any more: `Mutation:`, `Explainer:`, `Done when`, `Duplicate check:`, `Size exception:`, `Docs read:`, `Verify:`, `Reviewer:` lines, and every label. (`.github/pull_request_template.md` lines 8, 11, 12 still describe `Size exception:` and the `size: exception` label.)

Gate today (`.mergify.yml` lines 472-560): four queues (verdicts, product, pipeline, records), each on `check-success` = Claude Approvals, ci, pr-rules, pr-suites.

### 3.2 Sizes and old-gate references

| File | Bytes | Lines | Old-gate references (line: what) |
|---|---|---|---|
| `.claude/skills/cto-review/SKILL.md` | 7,503 | 50 | none |
| `.claude/skills/desk/SKILL.md` | 4,063 | 36 | 8: "CI and the Enforcer gate and alarm" · 14: "stop-hooks, Enforcer, queue-gate" · 30: "the Enforcer and lead-watch read that file" |
| `.claude/skills/enforcer/SKILL.md` | 7,301 | 51 | the whole skill is the Enforcer (name line 2, description line 3, title line 6; `enforcer.sh` lines 16, 19, 25, 29, 51; stamp branch `refs/heads/enforcer/stamp` line 50; "after-merge qa round" line 30) |
| `.claude/skills/enforcer/enforcer.sh` | 54,753 | 574 | label / Reviewer-line logic at lines 358, 361, 364-366, 386, 390, 488, 492 |
| `.claude/skills/grilling/SKILL.md` | 2,998 | 33 | none ("label" at 19, 23 means an option label) |
| `.claude/skills/immigration-structure/SKILL.md` | 1,646 | 15 | none |
| `.claude/skills/journey-test/SKILL.md` | 3,674 | 31 | none (3: "Used by the reviewer agent at CHECK") |
| `.claude/skills/lead-watch/SKILL.md` | 10,233 | 72 | 37: `tools/lead-pr.sh reopen` · 38: merge "carry the reviewer's or the Lead's Approve ... after the Lead's read (P-423)" · 39: "Labels, Ready for review ... a label needs the exact head's reviewer Approve" · 41: cloud starts carry "Model and effort, a Duplicate check and a Done when" |
| `.claude/skills/lead-watch/lanes.md` | 3,615 | 40 | 20: section "The enforcer" · 21: `lead-check-guard.sh` |
| `.claude/skills/lead/SKILL.md` | 10,236 | 61 | 29: "the label `review: approved` after the reviewer approves the current commit queues a PR in Mergify ... remove the label if wrong. Records-only PRs: label them `review: approved`; they go through Mergify's `records` queue" · 52: "diff-only re-review; label after Approve (P-277)" · 20, 25, 52: brief "Done when" · 36: `lead-check-guard.sh` · 50: `lane-preflight.sh` |
| `.claude/skills/next/SKILL.md` | 10,039 | 48 | 3 (description): "labels the pull request so Mergify merges it" · 15: `Duplicate check:` in the PR body · 20: `Done when`, `brief-check.sh` · 27: `pr-body-check.py ... --label "size: exception"`, "it runs pr-rules.yml's own body steps here: Done when, Mutation, Explainer, Completes, size, names" (only Completes and names remain in pr-rules) · 39: review rounds, round 2 · 42: "Before the label"; `Reviewer: <Approve\|Changes\|Block> <full head SHA>`; "check `review-rounds` counts them"; `Lead allows round 3:`; `Fresh reviewer:`; "the label guard's line"; "pr-rules warns a ready PR with no Approve line, LR-047"; `gh pr edit <n> --add-label "review: approved"`; "Any later push needs a new review and the label again" · 43: "after the label", "keeping every labelled PR subscribed", "ends at its label" · 46: "after each step, label, blocker" |
| `.claude/skills/qa/SKILL.md` | 10,231 | 55 | 48: "after each step, label, blocker" · 49: "label it `review: approved` (records only; it merges by itself on green CI)" |
| `.claude/skills/screen-build/SKILL.md` | 4,030 | 22 | none (21: "Done when (checklist)" is the skill's own) |
| `.claude/skills/screen-concept/SKILL.md` | 6,476 | 41 | none |
| `.claude/skills/screen-review/SKILL.md` | 3,178 | 22 | 14: "the builder posts it on the PR after every round (P-293)" |
| `.claude/skills/steward/SKILL.md` | 3,691 | 55 | 11, 28: `product/tools/lead-read-paths.txt` · 19-20: "Never write a comment line that starts with `Reviewer:` (the review-rounds check counts those lines as review rounds) and never post `review: approved`" · 27: "`P/tools/` (guards, queue gate, label guard, the quarantine list)" |
| `.claude/skills/strategy-desk/SKILL.md` | 5,511 | 31 | 12: "Model: Opus 5.5, effort medium (P-788 ...)" · 13: `brief-check.sh` |
| `.claude/skills/verify/SKILL.md` | 4,030 | 53 | 9: "Nothing here labels or blocks" · 17, 19, 46, 52: the `Verify:` PR line (not read by pr-rules) |
| `.claude/skills/verify/lanes.txt` | 303 | 3 | none |
| `.claude/agents/screen-breaker.md` | 1,803 | 13 | none |
| `.claude/agents/screen-reviewer.md` | 2,402 | 13 | 9: "the builder labels the PR `review: approved` only on Approve" · 12: "never a third round without the tech lead's `Lead allows round 3:` line"; `Fresh reviewer: <verdict> <sha>` |

Total: 16 skills, 19 files, 153,209 bytes (98,456 without `enforcer.sh`); 2 agents, 4,205 bytes. Front-matter descriptions (listed in every session): 7,070 bytes for 16 skills and 2 agents.

No skill or agent contains the literal "Lead read the diff"; the Lead's read appears as "after the Lead's read (P-423)" in lead-watch 38-39. Outside `.claude/`, old-gate terms sit at `REVIEW.md` 48, 51; `P/WAY-OF-WORKING.md` 25, 27, 50, 87; `P/RULES.md` 14, 92, 93, 115, 140, 157, 158, 162; `P/STATE.md` 10, 13, 42.

### 3.3 Tool scripts each skill names, and whether they exist

Every file a skill names by a script-like name was looked up in `git ls-files`.

| Skill | Named tools (skill line) | Exists |
|---|---|---|
| cto-review | `P/tools/measures.py` (11, 25, 35), `flow-measure.py` (25), `factory-board.sh` (25), `.github/workflows/demo-update.yml` (11) | all yes |
| desk | none by file name (14 names "queue-gate" as a mechanism: no such file) | n/a |
| enforcer | `enforcer.sh` (own folder), `after-read-owed.sh` (40), `app-view-json.py` (32), `cockpit-data.py` (46), `lead-age.sh` (51), `lead-sync-gate.sh` (29), `outside-deps-watch.py` (45), `qa-due.sh` (30), `queue-blocked.py` (36), `queue-red.py` (31), `sle-watch.py` (31, 37, 38) | all yes · **`lead-gap.yml` (51): no such workflow** |
| enforcer.sh itself calls | `after-read-owed.sh`, `app-view-json.py`, `app-view.js`, `cockpit-data.py`, `disk.sh`, `gh.sh`, `lead-sync.sh`, `lead-watch.sh`, `outside-deps-watch.py`, `qa-due.sh`, `queue-blocked.py`, `queue-red.py`, `sle-watch.py` | all yes |
| journey-test | `S/acceptance/lib/browser.ts` (17) | yes |
| lead-watch | `lead-watch.sh` (11, 16, 27), `flow-measure.py` (22, 27), `founder-report.py` (13), `gh.sh` (22), `lead-pr.sh` (37), `waves.py` (22, 32, 45); lanes.md: `check-lane-read.sh` (27), `lane-death.sh` (37), `lead-check-guard.sh` (21), `nudge-lane.sh` (30) | all yes |
| lead | `lane.sh` (11-13), `lead-age.sh` (11), `check-docs.sh` (61), `current-lead.sh` (55), `decision-impact.sh` (61), `flow-measure.py` (40), `flow-watch.sh` (43), `lane-preflight.sh` (50), `lead-check-guard.sh` (36), `nightly.yml` (13) | all yes |
| next | `lane.sh` (11), `task-spec.py` (16), `trace-requirements.py` (16), `brief-check.sh` (20), `pr-body-check.py` (27, 41), `module-cards.py` (28), `run-suites.sh` (32), `graph.mjs` (33), `S/tools/count-any.mjs` (34), `S/tools/isolated.sh` (42), `flow-watch.sh` (43), `current-lead.sh` (46), `pr-rules.yml` (27) | all yes |
| qa | `lane.sh` (11, 13, 14), `qa-due.sh` (19), `S/tools/isolated.sh` (26), `trace-requirements.py` (29), `decision-impact.sh` (30), `run-suites.sh` (33), `graph.mjs` (34), `S/tools/works-set.mjs` (40), `clauses.py` + `P/qa/clauses.tsv` (41), `current-lead.sh` (48), `walks.yml` (55) | all yes |
| screen-build | `module-cards.py` (17) | yes |
| screen-concept | `ai-workers/tools/freshness.sh` (29) | yes |
| screen-review | `graph.mjs` (18) | yes |
| steward | `lead-read-paths.txt` (11, 28), `cloud-setup.sh` (38), `run-suites.sh` (43) | all yes |
| strategy-desk | `brief-check.sh` (13), `current-lead.sh` (13) | yes |
| verify | `lane.sh` (14), `S/tools/verify-plan.sh` (16), `S/acceptance/lib/browser.ts` (32), own `lanes.txt` (3, 15) | all yes |
| agents (both) | none | n/a |

`pr-body-check.py` (199 lines) runs the body steps of `pr-rules.yml` as written, so it now checks only what 3.1 lists; the description of it at next line 27 is out of date, and the test its header names (`check-pr-body-check.sh`) is missing.

---

## 4. START READ

Sizes in bytes; tokens = bytes / 4.

### 4.1 Loaded by itself in every session

| Item | Bytes | Tokens | Note |
|---|---|---|---|
| root `CLAUDE.md` | 1,914 | 479 | imports `@AGENTS.md` (line 5), the only import |
| root `AGENTS.md` | 3,287 | 822 | |
| `ai-workers/problem-1-.../CLAUDE.md` | 448 | 112 | nested: loads when a file under that folder is read (almost every session) |
| skill and agent descriptions | 7,070 | 1,768 | front-matter `description:` of 16 skills and 2 agents; an estimate of the listing |
| SessionStart hook output | at most ~1,536 | ~384 | by design (session-start.sh lines 56-59, LR-052); **not measured**: running it fetches and writes git config. Holds: copy line, GitHub budget line, start-read pointer, `current_lead` line (cut to 240 chars), optional age / gate / switch lines |
| **Subtotal, repository** | **~14,255** | **~3.6k** | |
| `.claude/rules/**` | 0 at start | 0 | all 17 files carry `paths:` front matter, so all are path-scoped; none loads always. Total 80,423 bytes (2 conventions, 15 module cards; 681 to 15,073 bytes each; largest `api-front-office.md` 15,073, `api-platform.md` 15,066, `api-cases.md` 10,138) |
| Mac only, outside the repo: `~/.claude/CLAUDE.md` + auto-memory `MEMORY.md` | 707 + 18,059 | 4.7k | cloud sessions do not have these |

### 4.2 What the skills tell a session to read first

| File | Bytes | Tokens |
|---|---|---|
| `P/RULES.md` | 25,433 | 6,358 |
| `P/STATE.md` | 11,034 | 2,759 |
| `P/WAY-OF-WORKING.md` | 31,255 | 7,814 |
| `P/BACKLOG.md` whole | 698,290 (1,251 lines) | 174,573 |
| `P/BACKLOG.md` § Owners · Now · Next only | ~29,200 | 7.3k (start-read.py) |
| `P/DECISIONS.md` rows newer than RULES "as of" | ~1,200 | 0.3k (whole file 112,450) |
| `P/EXPERIENCE.md` | 20,332 | 5,083 |
| `P/STANDARDS.md` | 6,726 | 1,682 |
| `P/CURRENT-LEAD.md` | 491 | 123 |
| `P/LEAD-START.md` | 1,899 | 475 |
| `REVIEW.md` (reviewer agent) | 6,069 | 1,517 |
| `P/qa/BUGS.md` whole | 237,590 | 59,398 |
| skill `lead` / `next` / `qa` / `lead-watch` / `journey-test` / `screen-build` | 10,236 / 10,039 / 10,231 / 10,233 / 3,674 / 4,030 | 2,559 / 2,510 / 2,558 / 2,558 / 919 / 1,008 |

Sources: AGENTS rule 9 and the hook's pointer ("product/RULES.md and product/STATE.md, then your own backlog row"); lead skill lines 8, 13, 14; next skill line 8 ("WAY-OF-WORKING.md — read it first") and 14; qa skill line 8 (WAY-OF-WORKING, EXPERIENCE, STANDARDS, journey-test) and line 14 (open `qa/BUGS.md` rows).

### 4.3 Totals

| Role | What is counted | Bytes | Tokens |
|---|---|---|---|
| **Lead** | the 9 rows of `P/LEAD-START.md`, summed by `start-read.py` (run read-only): CLAUDE 0.5k, AGENTS 0.8k, lead skill 2.6k, STATE 2.8k, RULES 6.4k, DECISIONS new rows 0.3k, WAY-OF-WORKING 7.8k, BACKLOG three sections 7.3k, lead-watch skill 2.6k | ~123,650 | **30,914** |
| | plus nested CLAUDE.md, descriptions, hook output | ~132,700 | **~33.2k** |
| | plus the Mac's user CLAUDE.md and MEMORY.md | ~151,500 | **~37.9k** |
| **Builder (`/next`)** | 4.1 subtotal + next skill + WAY-OF-WORKING + RULES + STATE | 92,016 | **~23.0k** |
| | plus BACKLOG Owners/Now/Next | ~121,200 | **~30.3k** |
| **qa lane** | 4.1 subtotal + qa skill + WAY-OF-WORKING + EXPERIENCE + STANDARDS + journey-test + RULES + STATE | 122,940 | **~30.7k** |

Not in the totals: the builder's own row (`task-spec.py` output, variable), `screen-build` for screens (1.0k), path-scoped module cards on first touch of a module (0.2k to 3.8k each), qa's open `BUGS.md` rows (the file is 59k tokens whole), `lead-watch/lanes.md` (0.9k).

Checks in the tree: `start-read.py` warns over 40,000 tokens and fails over 70,000 (LEAD-START.md); it is run by `check-docs.sh`, which CI runs. `context-line.sh` line 7 still says the Lead's start read is "~120k" tokens; the measured figure is 30.9k.

---

## 5. DEPENDENCY CLOSURE

### 5.1 Method

* **Nodes (213 names, 236 tracked files, 34,383 lines):** every tracked file under `P/tools/` (the folder `reviewer-test-runs/` counts as one name, 24 files), `ai-workers/tools/freshness.sh` and `prompt-log.sh`, and `.claude/skills/enforcer/enforcer.sh`.
* **Referrers searched** for each node's base name (whole-name match; Python `import` of the stem too): `.github/**`, `.githooks/**`, `.mergify.yml`, `.claude/**`, every `package.json`, `packages/**`, studio code under `S/` (not `.md`, not `evidence/`), root `AGENTS.md` / `CLAUDE.md` / `REVIEW.md`, and the nodes themselves.
* **Comments do not count** as references: `#` lines and trailing ` # ...` in shell, Python and YAML; `//` and `*` lines in JS/TS; Python docstrings. Data files that are nodes (`.md`, `.txt`, `.tsv`, `.json`) give no outgoing references. Skill `.md` files and `settings.json` are read whole.
* **Message-only mentions between tools do not count** (a name inside `echo`, `print(`, `help=`, `fix=`, `ACT` text with no interpreter in front): 10 edges dropped. The two whose source is a kept tool were read by eye: `flow-measure.py:568` (argparse help text naming `lead-watch.sh`) and `trace-requirements.py:148` (message naming `sync-requirements.sh`, kept anyway).
* **Seeds (removable referrers):** the 14 PROCESS and UNSURE hook scripts as registered in `settings.json`, and the skills `lead-watch`, `enforcer`, `desk`.
* **Kept roots:** a workflow, `.github` other, `.mergify.yml`, `.githooks`, a KEEP hook (`edit-lint.sh`, `shell-trap-guard.py`, `main-copy-suite-guard.py`, `outside-write-guard.py`), studio code, another `.claude` file (other skills, module cards, `approvals.yml`), a root instruction file, and a mention in skill `lead` / `next` / `qa` **unless the tool is itself a PROCESS hook script** (lead skill lines 36 and 50 name `lead-check-guard.sh` and `lane-preflight.sh`; those mentions go with the hooks).
* **Rule:** a node is removable when every referrer is a seed or is itself removable (fixpoint). A node with no referrer at all is listed apart as an orphan and treated as kept, so nothing it calls is removed on its account.

### 5.2 Result

**Removable: 85 files, 16,688 lines** (49% of the 34,383 lines). Kept: 128 names, 17,695 lines.

Two files are 40% of it: `cockpit-data.py` (5,063) and `cockpit-reconcile.py` (1,636).

If `stop-check.sh` and `session-start.sh` stay (their KEEP parts, 1.2) and nothing else changes: 70 files, 14,944 lines, because everything those two call stays with them. Cutting their PROCESS parts first brings the figure back toward 85.

| File (`P/tools/` unless said) | Lines | Referrers (all removable) |
|---|---|---|
| `act-age.py` | 84 | lead-watch.sh |
| `after-read-owed.sh` | 48 | skill enforcer; enforcer.sh |
| `agent-model-guard.sh` | 35 | PROCESS hook |
| `app-view-check.sh` | 47 | lead-check-guard.sh; lead-watch.sh |
| `away-guard.sh` | 15 | PROCESS hook |
| `backup-refresh.sh` | 39 | lead-watch.sh |
| `branch-sweep.sh` | 29 | lead-watch.sh |
| `burn-watch.py` | 158 | lead-watch.sh |
| `capacity-watch.py` | 183 | lead-watch.sh |
| `check-lane-read.sh` | 49 | skill lead-watch |
| `cockpit-data.py` | 5,063 | skill enforcer; enforcer.sh; lead-watch.sh |
| `cockpit-reconcile.py` | 1,636 | cockpit-data.py |
| `context-line.sh` | 34 | PROCESS hook |
| `copy-gate.sh` | 38 | lead-watch.sh; session-start.sh |
| `cycle-timeline.py` | 269 | founder-report.py; lead-watch.sh |
| `disk.sh` | 33 | cockpit-data.py; enforcer.sh |
| `.claude/skills/enforcer/enforcer.sh` | 574 | skill enforcer |
| `flow-buffer.py` | 131 | lead-watch.sh |
| `flow-constraint.py` | 355 | lead-watch.sh |
| `focus-check.py` | 120 | lane-preflight.sh |
| `focus-truth.py` | 97 | lead-watch.sh |
| `founder-click-guard.sh` | 144 | lead-watch.sh; stop-check.sh |
| `founder-link-check.py` | 21 | stop-check.sh |
| `founder-report.py` | 443 | skill lead-watch |
| `founder-wait.py` | 91 | lead-watch.sh |
| `fresh-lib.sh` | 22 | lead-watch.sh |
| `full-run-ask.py` | 146 | lead-watch.sh |
| `gh_graphql.py` | 100 | proof-read-watch.py; sle-watch.py |
| `github-budget.tsv` | 6 | github-meter.sh; lead-watch-lite.sh; lead-watch.sh |
| `github-meter.sh` | 90 | lead-watch-lite.sh; lead-watch.sh |
| `human-sample.py` | 278 | lead-watch.sh |
| `ist-time-guard.py` | 223 | hook (UNSURE, 1.1 row 16) |
| `known-failures.py` | 217 | lead-watch.sh |
| `known-failures.tsv` | 17 | lead-watch.sh |
| `lab-cap.py` | 182 | lane-preflight.sh; lead-watch.sh |
| `lab-progress.py` | 155 | lead-watch-lite.sh |
| `lane-cleanup.py` | 103 | lead-watch.sh |
| `lane-death.sh` | 51 | PROCESS hook; skill lead-watch; lead-watch.sh |
| `lane-preflight.sh` | 58 | PROCESS hook; skill lead L50 |
| `lane-start-watch.py` | 147 | lead-watch.sh |
| `lane-wait-guard.py` | 122 | stop-check.sh |
| `lead-check-guard.sh` | 125 | PROCESS hook; skill lead-watch; skill lead L36; check-lane-read.sh |
| `lead-pr.sh` | 96 | skill lead-watch; lead-sync.sh |
| `lead-queue.sh` | 35 | lead-watch.sh |
| `lead-stamp.sh` | 40 | lead-watch-lite.sh; lead-watch.sh |
| `lead-sync-gate.sh` | 25 | PROCESS hook; skill enforcer |
| `lead-sync.sh` | 247 | enforcer.sh; lead-sync-gate.sh; lead-watch.sh; session-start.sh |
| `lead-upkeep.py` | 118 | lead-watch.sh |
| `lead-watch-lite.sh` | 93 | lead-watch.sh |
| `lead-watch-pre.sh` | 36 | lead-watch.sh |
| `lead-watch.sh` | 536 | skill lead-watch; enforcer.sh; founder-report.py; human-sample.py; lead-check-guard.sh; lead-upkeep.py |
| `library-freshness.py` | 116 | cockpit-data.py; lead-watch.sh |
| `local-lanes.sh` | 80 | lead-watch.sh |
| `night-checklist.py` | 100 | lead-watch.sh |
| `nightly-watch.py` | 107 | lead-watch.sh |
| `nudge-lane.sh` | 27 | skill lead-watch; lead-watch.sh |
| `outside-deps-watch.py` | 136 | skill enforcer; enforcer.sh; lead-watch.sh |
| `owed-watch.py` | 126 | lead-watch.sh |
| `plan-fresh.py` | 32 | founder-report.py; lead-watch.sh |
| `private-sync.sh` | 104 | lead-upkeep.py |
| `product-brake.py` | 149 | lead-watch.sh |
| `progress.sh` | 26 | cockpit-data.py |
| `proof-number.py` | 71 | lead-watch.sh |
| `proof-read-watch.py` | 227 | lead-watch.sh |
| `question-gate.py` | 73 | stop-check.sh |
| `queue-batches.py` | 70 | lead-watch.sh |
| `queue-blocked.py` | 288 | skill enforcer; enforcer.sh; lead-watch.sh |
| `queue-depth.py` | 145 | lead-watch.sh |
| `queue-red.py` | 58 | skill enforcer; enforcer.sh; lead-watch.sh |
| `queued-push-guard.sh` | 69 | PROCESS hook |
| `register-rows.py` | 114 | lead-watch.sh |
| `resource-claim-guard.sh` | 44 | stop-check.sh |
| `retry-watch.py` | 174 | lead-watch.sh |
| `runs-waiting.py` | 141 | lead-watch.sh; resource-claim-guard.sh |
| `same-cause.py` | 211 | lead-watch.sh |
| `session-start.sh` | 67 | PROCESS hook |
| `sle-watch.py` | 263 | skill enforcer; enforcer.sh; lead-watch.sh; question-gate.py |
| `start-cap-guard.py` | 78 | PROCESS hook |
| `startup-failures.py` | 62 | lead-watch.sh |
| `step-age.py` | 92 | lead-watch.sh |
| `stop-check.sh` | 156 | PROCESS hook |
| `stop-turn-filter.py` | 123 | stop-check.sh |
| `switch.sh` | 109 | lane-preflight.sh; lead-watch.sh; session-start.sh |
| `tools-on-main.sh` | 19 | lead-watch.sh |
| `usage-log.sh` | 27 | burn-watch.py; cockpit-data.py |
| **Total: 85 files** | **16,688** | |

**Removable in practice but held by a path list in a kept CI test** (2 files, 27 lines; not in the 85):
* `merge-guard.sh` (18): named only as a sample path in `change-route.sh` lines 57, 65, 76 and `check-select-suites.sh` lines 40, 140 (both run by ci.yml). Those fixtures need another path.
* `ai-workers/tools/prompt-log.sh` (9): listed at `check-approvals-policy.sh` line 45 among paths the approvals policy must cover.

**Cautions inside the 85** (read before deleting; each is removable by the rule, each does something other than lane process):
* `cockpit-data.py` + `cockpit-reconcile.py` (6,699 lines) write the founder's cockpit data under `P/cockpit/`; their only caller is `lead-watch.sh` line 443 (and `enforcer.sh` line 234). The two workflow mentions (`deploy-synth.yml` 12, `walks.yml` 27) are comments.
* `private-sync.sh` (private records to the founder's private repository, P-678) and `backup-refresh.sh` are reached only through `lead-watch.sh`. AGENTS rule 10 relies on that sync existing somewhere.
* `lead-sync.sh` (247) is what keeps the Mac's Lead copy on main (E1).
* `switch.sh` (109) is the account-switch procedure; `P/rules/account-switch.md` and `P/RESUME-ON-NEW-ACCOUNT.md` name it.
* `usage-log.sh` appends to `P/cockpit/usage-log.tsv`.

### 5.3 Kept, and why (128 names, 17,695 lines)

| Kept because the first referrer is | Count | Lines |
|---|---|---|
| a workflow in `.github/workflows` (ci.yml alone names 52 tools) | 55 | 7,603 |
| only another kept tool calls it | 39 | 4,372 |
| another `.claude` file: skills cto-review, strategy-desk, screen-build, screen-concept, steward; module cards | 8 | 1,454 |
| orphan: no referrer found (undetermined) | 8 | 1,132 |
| only a mention in skill lead / next / qa | 6 | 1,194 |
| a KEEP hook in settings.json | 4 | 411 |
| root AGENTS.md / REVIEW.md | 4 | 588 |
| `.githooks` | 3 | 330 |
| studio code | 1 | 611 |

* **Kept only by a lead / next / qa mention (6; they go if the skill line goes):** `flow-watch.sh` 145 (lead 43, next 43), `lead-age.sh` 99 (lead 11; also called by `lane.sh`), `pr-body-check.py` 199 (next 27, 41), `qa-due.sh` 56 (qa 19; also enforcer), `task-spec.py` 97 (next 16), `trace-requirements.py` 598 (next 16, qa 29).
* **Kept by another skill (8):** `brief-check.sh` 94 (strategy-desk 13; next 20), `current-lead.sh` 44 (strategy-desk; lead 55, next 46, qa 48), `factory-board.sh` 37, `flow-measure.py` 701, `measures.py` 261 (all cto-review), `freshness.sh` 57 (screen-concept), `lead-read-paths.txt` 58 (steward 11, 28), `module-cards.py` 202 (screen-build, module cards, `.mergify.yml`).
* **Kept by root files (4):** `review-rounds.py` 169 (REVIEW.md 51; its other caller `lead-pr.sh` is removable: **an old-gate script kept only by a REVIEW.md mention**), `reviewer-eval.py` 150 and `reviewer-test-runs.md` 96 (REVIEW.md 64-65), `sync-requirements.sh` 173 (AGENTS.md rule 3).
* **`.githooks` (3):** `bulk-delete-guard.sh` 92, `lane.sh` 204, `pr-open-guard.sh` 34. **KEEP hooks (4):** `edit-lint.sh` 33, `main-copy-suite-guard.py` 124, `outside-write-guard.py` 192, `shell-trap-guard.py` 62.
* **Orphans (8, 1,132 lines; no referrer in scope, so this method cannot decide):** `app-view-save.sh` 22, `check-engine-hardcode.sh` 45, `check-migration-additive.sh` 101, `check-module-cards.sh` 98 (three tests no workflow runs), `handover.sh` 72, `lane-watchdog.py` 171, `reviewer-test-runs/` 558 (24 files), `routine-check.py` 65. Held only through an orphan: `takeover.sh`, `items.py`, `lane-branches.sh`, `tools-fresh.py`, `copy-age.sh` (via handover.sh / takeover.sh); `merge-wake.py`, `lane-watchdog-routine.md` (via lane-watchdog.py); `app-view-json.py`, `app-view.js` (via app-view-save.sh); `migration-additive.py`. `handover.sh`, `takeover.sh`, `lane-watchdog.py`, `routine-check.py` and the app-view files are lane and Lead process by their names and headers; if confirmed they add about 1,200 lines to the removable list.
* **Old-gate leftovers that stay kept by a test fixture:** `waves.py` 317, `brief-fresh.py` 107, `touch-overlap.py` 117, `source-check.py` 102 are reached from `brief-check.sh` and `test-enf-803.sh` (ci.yml).

### 5.4 What breaks in CI if the 85 are deleted and nothing else changes

* `check-docs.sh` (ci.yml 185, 364, 370) fails a RULES register row whose "Enforced by" names a file that is gone (lines 122-136, E7). `P/RULES.md` names 13 of the removable files (24 mentions), among them `cockpit-data.py`, `lead-watch.sh`, `lane-preflight.sh`, `stop-check.sh`, `agent-model-guard.sh`, `flow-constraint.py`.
* `check-docs.sh` also sums `P/LEAD-START.md`; row 9 is `.claude/skills/lead-watch/SKILL.md`, and a row naming a missing file fails (start-read.py).
* `check-approvals-policy.sh` line 45 lists `ai-workers/tools/prompt-log.sh`.
* Docs that name removable files (not checked by CI, apart from link checks): `P/rules/tech-lead.md` 14 names / 28 mentions, `rules/github-limits.md` 6 / 12, `rules/account-switch.md` 3 / 12, `rules/goal-and-order.md` 5 / 8, `rules/tokens-money-account.md` 4 / 7, `rules/retired-2026-11-29.md` 4 / 7, `WAY-OF-WORKING.md` 6 / 6, `RESUME-ON-NEW-ACCOUNT.md` 3 / 4, `STATE.md` 3 / 4, `rules/enforced-by-2026-11-25.md` 3 / 4.

### 5.5 Limits of the method

* Name matching only. A call built at run time (`"$T/check-$x.sh"`, a glob, a list file read in a loop) is not seen; a name that appears as a fixture path or inside an unrecognised message string counts as a call (this keeps files, never removes them: `merge-guard.sh`, `prompt-log.sh`, `waves.py`).
* Callers outside the repository are not seen: the Mac scheduled task `enforcer-30min`, cron prompts ("run lead-watch; read STATE Start here", "run lead-watch gap"), cloud routines (`lane-watchdog.py`), a person in a terminal (`handover.sh`, `sync-requirements.sh`, `lead-sync.sh start`).
* `P/*.md` and `P/rules/*.md` are not referrers (only the three root instruction files are). 5.4 lists where they name removable files.
* Studio tools under `S/tools/` (48 files) are referrers, not nodes: none was judged for removal.
* Comment stripping is line-based: a trailing `# ...` is cut at the first space-hash-space, and Python docstrings are found by a leading triple quote. A reference inside a multi-line shell string that starts with `#` would be missed.
* Tests were not run and nothing was deleted to confirm; "removable" means "no kept referrer found", not "proved safe".

---

## 6. Root CLAUDE.md line 10

> * **Roles (P-188, P-189):** the founder talks to the tech lead (`/lead`, main copy on the Mac). Builders run **`/next screens`**, **`/next forms`**, **`/next runtime`**, **`/next evidence`** in their own copies; qa runs **`/qa <mode>`**. One small item = one PR; it merges by itself when `ci`, `pr-rules` and the Claude Approvals check are green (risky paths need Claude Code Review to pass; a change to pipeline, policy or agent-settings files is merged by the founder), and the demo updates itself.

It names three checks (`ci`, `pr-rules`, Claude Approvals) and omits **`pr-suites`**. `.mergify.yml` requires four on every queue: lines 481-484 (verdicts), 501-504 (product), 532-535 (pipeline), 553-556 (records), and its comment at 457 says "four checks are green". The same omission is in `.claude/approvals.yml` line 21 ("together with a green `ci` and `pr-rules`").
