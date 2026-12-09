skills: desk writes sessions-live.json in its own notes folder; Enforcer reads the newest (C16/C21)

**LAB-AUT-6, lane L2, branch 3 of 3 (draft): the Enforcer's C16 and C21 reds.** The desk skill now writes `sessions-live.json` into its own notes folder (`side-session-notes/<its local_ id>/`). `enforcer.sh` by default reads the newest of the root file and every `local_*/sessions-live.json`. Live AI is off. Cost: US$0.

## Explainer
What changed: the file the Enforcer counts building lanes from (C16) and reads cloud push health from (C21) moves to a folder the desk can write.
Why: a desk sandbox may write only under `side-session-notes/<its own local_ id>/`, so writes to the folder root are denied. The root file was last written 8 Dec 22:24 IST (read 9 Dec 12:49 IST), while desk copies in `local_15d92134…/` and `local_9cbfb16b…/` were written at 06:49 IST. So C16 and C21 went red on age, not on lanes.
What could break: a stray `sessions-live.json` in another session's folder could be read if it is the newest. Only the desk writes this file name (desk skill), and the newest one is the freshest data anyway. `--sessions-live FILE` still overrides the default.

## Caller evidence
`git grep sessions-live` finds the writer, `.claude/skills/desk/SKILL.md:36`, and the reader, `.claude/skills/enforcer/enforcer.sh` (default path at line 33, C16 and C21 tests). lead-watch reads no such file in code.

## Done when; stop after 3 tries on any step
* `enforcer.sh --self-test` passes on `git archive` of the head (C16 and C21 use fake files, so the default path does not change them).
* On this Mac the new default resolves to the newest desk copy.

## Checks and results
* `enforcer.sh --self-test` on `git archive` of 38d001bc2: exit 0, 128 ok, 0 fail (main 3eeac1f22: exit 0).
* The default on this Mac resolves to `side-session-notes/local_15d92134…/sessions-live.json`, written at 06:49 IST. The root file's last write was 22:24 IST on 8 Dec.
* This is a gate path (`.claude/skills/`), so the founder merges it.

## Plan
1. Evidence (done). 2. Change (done). 3. Self-test on git archive (done). 4. Draft. This piece does not depend on ADR-1 and could merge on its own once the tech lead agrees.

## Caller evidence for the other ADR-1 pieces (no branch: each still has live callers)
Grep of origin/main 3eeac1f22 over hooks (`.claude/settings.json`), skills, `.github/workflows`, `product/tools`, `.githooks`:
* `lane-preflight.sh`: the PreToolUse hook on every `start_session` (`.claude/settings.json:217`). It checks every brief (brief-check, lab-cap, focus-check, touch-overlap, switch gate), for qa, lab and desk starts as well as builders. Keep while any session starts from the Mac.
* `lane-death.sh`: the StopFailure hook for every session (`.claude/settings.json:331`), and `lead-watch.sh:429` reads it. qa, the Lead and the desk still die on the Mac. Keep.
* `copy-gate.sh`: callers are `lead-watch.sh:64` (the Lead's own copy) and `session-start.sh:59` (lead and unbound copies only). It is the Lead's stale-copy gate (LR-166), not builder plumbing. Keep. Question for the tech lead: ADR-1 should drop it from its list.
* `lane.sh` as a whole: `whoami` is called by `/next` (also inside claude-builder.yml), `/qa`, `/lead`, `verify`, and by founder-click-guard, lead-check-guard, lead-sync-gate, merge-guard, main-copy-suite-guard, context-line, run-suites, lead-watch(-lite), stop-check and session-start. `bind` and `setup` are called by `/next` and `/qa`, and `setup` by the three `.githooks` messages. `leads` and `inbox` are called by `/lead`. Only the five subcommands in branch 1 are dead.

These are drafts (ADR-1): merge only after L1's first good claude-builder.yml run. CI is red while GitHub billing is locked; that is not a failure of this change.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
