tools: lane.sh drops five subcommands no caller uses (LAB-AUT-6 L2)

**LAB-AUT-6, lane L2, branch 1 of 3 (draft).** `lane.sh` loses `sync`, `status`, `table`, `state` and `branch` and their helpers `table_` and `field`: 70 lines deleted, 0 lines added. `whoami`, `bind`, `setup`, `leads` and `inbox` stay. Live AI is off. Cost: US$0.

## Explainer
What changed: five `lane.sh` subcommands that no script, hook, skill, workflow or git hook calls are removed.
Why: ADR-1 (LAB-AUT-6) moves builders to GitHub Actions and deletes the desktop-lane plumbing they replace, each piece only with caller evidence.
What could break: a person typing `lane.sh status`, `table`, `state`, `sync` or `branch` by hand now gets the usage text (exit 2). Nothing in the repository calls them.

## Caller evidence
`git grep -E 'lane\.sh"? *(sync|status|table|state|branch)'` on origin/main 3eeac1f22, excluding `history/` and `archive/`:
* `sync`, `branch`: no hit outside lane.sh. Its own `lane_branch` function stays, because `bind` uses it.
* `status`: only `decisions/github-canonical-2026-10-24.md` and `design/cutover-runbook-2026-10-30.md` (dated notes).
* `table`: only `decisions/P-62-P-69-23-oct.md` and `design/private-split-plan-2026-11-27.md`.
* `state`: only `design/private-split-plan-2026-11-27.md`. No file in the repository holds the `<!-- lanes:start -->` marker it rewrites, because STATE.md moved to the private repository.

## Done when; stop after 3 tries on any step
* `bash -n lane.sh` passes, `lane.sh whoami` still answers, and the usage text lists only the kept subcommands.
* The guard tests that use lane.sh pass on `git archive` of the head, as they do on main.

## Checks and results (git archive of the head, fresh git repo)
* main 3eeac1f22 → head 951e5a081: `check-lane-read.sh` 11/0, `check-lane-rest-guard.sh` 38/0, `check-lead-sync.sh` 90/0 (re-run alone with a 900 s limit: the first run hit the 300 s limit while it shared the machine with the Enforcer self-test), `test-enf-803.sh` 29/0, `check-approvals-policy.sh` exit 0. The same suites on main: 11/0, 38/0, 90/0.
* `bash lane.sh whoami` → `unbound` here; `bash lane.sh bogus` prints the 7-line usage.

## Plan
1. Caller grep (done). 2. Cut (done). 3. Tests on git archive (done). 4. Hold as a draft until L1's first good Actions run.

## Caller evidence for the other ADR-1 pieces (no branch: each still has live callers)
Grep of origin/main 3eeac1f22 over hooks (`.claude/settings.json`), skills, `.github/workflows`, `product/tools`, `.githooks`:
* `lane-preflight.sh`: the PreToolUse hook on every `start_session` (`.claude/settings.json:217`). It checks every brief (brief-check, lab-cap, focus-check, touch-overlap, switch gate), for qa, lab and desk starts as well as builders. Keep while any session starts from the Mac.
* `lane-death.sh`: the StopFailure hook for every session (`.claude/settings.json:331`), and `lead-watch.sh:429` reads it. qa, the Lead and the desk still die on the Mac. Keep.
* `copy-gate.sh`: callers are `lead-watch.sh:64` (the Lead's own copy) and `session-start.sh:59` (lead and unbound copies only). It is the Lead's stale-copy gate (LR-166), not builder plumbing. Keep. Question for the tech lead: ADR-1 should drop it from its list.
* `lane.sh` as a whole: `whoami` is called by `/next` (also inside claude-builder.yml), `/qa`, `/lead`, `verify`, and by founder-click-guard, lead-check-guard, lead-sync-gate, merge-guard, main-copy-suite-guard, context-line, run-suites, lead-watch(-lite), stop-check and session-start. `bind` and `setup` are called by `/next` and `/qa`, and `setup` by the three `.githooks` messages. `leads` and `inbox` are called by `/lead`. Only the five subcommands in branch 1 are dead.

These are drafts (ADR-1): merge only after L1's first good claude-builder.yml run. CI is red while GitHub billing is locked; that is not a failure of this change.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
