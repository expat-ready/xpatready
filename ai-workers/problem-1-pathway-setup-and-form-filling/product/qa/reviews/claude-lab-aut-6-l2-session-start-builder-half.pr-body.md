tools: session-start.sh drops the desktop builder copy line (LAB-AUT-6 L2)

**LAB-AUT-6, lane L2, branch 2 of 3 (draft).** This is the builder half of the SessionStart hook: the screens, forms, evidence and runtime "builder's copy" line, and the "/next <area> binds it" hint, are removed. The qa line stays. An unbound copy now reads "Not a Lead or qa copy: builders run in GitHub Actions (claude-builder.yml)". Live AI is off. Cost: US$0.

## Explainer
What changed: a session that starts in a desktop builder copy no longer gets builder instructions, because builders no longer run on the desktop.
Why: ADR-1 (LAB-AUT-6). In claude-builder.yml (#6140) this hook exits on its first line (`XR_BUILDER_RUNNER=1`), so the builder line is shown only to desktop builder copies, which ADR-1 retires.
What could break: someone who still starts a desktop builder copy sees the unbound line instead of "/next <lane>". `/next` itself is unchanged and still binds.

## Caller evidence
* The text of the head line: `git grep "builder's copy"` finds only `session-start.sh:54` and an unrelated test label in `check-lane-read.sh:43` (a guard verdict, not this line).
* The stale-copy checks that ADR-1 names stay on purpose: `copy-age.sh` serves qa copies, and `copy-gate.sh` serves the Lead's and unbound copies (`session-start.sh:59`). The copy binding (`lane.sh whoami`) is used by every role.
* The hook stays under 1,536 bytes (LR-052): 716 bytes measured on this copy.

## Done when; stop after 3 tries on any step
* `bash -n` passes, the hook prints the new line in an unbound copy, and `check-lead-sync.sh` (the session-start test) passes on `git archive` of the head, as on main.

## Checks and results (git archive of the head, fresh git repo)
* main 3eeac1f22 → head 2123c5b86: `check-lead-sync.sh` 90 passed, 0 failed (main: 90/0); `check-lane-read.sh` 11/0.
* The hook output in an unbound copy is 716 bytes (cap 1,536).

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
