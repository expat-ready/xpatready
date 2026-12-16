Title: clean-up stage 3: retire the scout lane's files and the superseded p3 releases (Track C3)

**Gate file, founder merges:** this PR edits `.claude/skills/qa/SKILL.md` (one sentence that pointed at `scout/FINDINGS.md`). No `.github/`, hook, tool or settings file is touched.

## What and why
Track C3, repository clean-up plan stage 3 (`product/design/repo-cleanup-plan-2026-11-27.md` phase 3; the 17 Nov plan on `claude/repo-cleanup-plan-05e345`; P-674 to P-677). Brief: Lead 47 via Founder desk 3, founder "Go on C2, C3 and D6", 7 Dec. Second track (P-936).

Removed, 53 files (git keeps every byte, P-188; each row is in `docs/PATHS-MOVED.md`):
* `product/scout/` (37: brief, charters, NOW, findings SC-1 to SC-5, 33 reports) and `product/lanes/scout.md`. The lane was retired 29 Oct (P-146; `lanes/scout.md` says so on line 5) and every finding reads "Sent to Lead". All 38 files are byte-identical at tag `history/pre-cleanup-2026-11`.
* `prototype/studio/tests/scout/` (7 hand-run October walks; no suite, workflow or tool runs them). At `7f07ae66f`; the tag holds an older copy of six of them.
* `prototype/p3/releases/c1-v1/` and `c1-v2/` (8), superseded by `c1-v3`. Readers are only of `c1-v3` (`demo.ts`, `checkpoint/_constants.ts`, `engine/import.ts`, `check_engine.ts`, `check_forms_f3a0.ts`, `check_g1_source_register.ts`). `demo.ts preserved()` fingerprints the whole `p3/releases` folder, but it compares before and after a reset in the same run, so fewer files change nothing. `c1-v3/release.json`'s `supersedes` hash names c1-v2, which the tag keeps.

Live pointers updated: `.claude/skills/qa/SKILL.md` (the scout check sentence), `product/inbox/README.md` (same), `.gitignore` (the scout reports line), `studio/eslint-suppressions.json` (the two removed tests' entries), `BACKLOG-requirements.md` B34 (its evidence cell now gives the `git show history/pre-cleanup-2026-11:…` command; check-docs reported it as a missing link).

## Not done, with the reason (never deviate silently)
* **`product/history/lab-2026-12-06/` is kept.** It is the only in-tree `history/` duplicate I found (25 of its 26 files are byte copies of files at tag `history/lab-2026-12`; no other `history/` file duplicates a file elsewhere). It became the lab's home on 6 Dec and `.github/workflows/ci.yml`, `pr-rules.yml`, `.mergify.yml`, `REVIEW.md` and `GLOSSARY.md` point into it. Retiring it means editing those gate files in a founder-merged PR: the Lead's call.
* **p3 "root leftovers":** p3 has no root files on main; only `releases/` is left, so the leftovers are c1-v1 and c1-v2. The prototype root's `trace.csv` (read by `tests/check_trace.py` and two isolation guards) and `p2-results-brief-2026-10-20.md` (evidence cited by `PRODUCT.md`) stay.
* **`.claude/launch.json`:** its one entry serves `ai-workers/`, which still exists, so it is not dead; left.
* `scout` as a lane name in `lane.sh`, `run-suites.sh`, `merge-guard.sh` and `studio/tools/prune-test-dbs.sh` stays: harmless branch-name cases, and those are gate files.

## Done when
`git grep` finds no live reader of a removed path (records keep their old names, P-188); `check-docs.sh` passes (it does locally: "docs OK"); ci, pr-rules and Claude Approvals green; a fresh reviewer's `Reviewer: Approve <head>`.

Proof: `git grep -n -E 'product/scout|scout/FINDINGS|tests/scout|lanes/scout|p3/releases/c1-v[12]'` outside history/, qa/, screens/, reports/, design/, decisions → only `prototype/trace.csv` (an October record).

BULK-DELETE-OK: clean-up stage 3, 53 retired files kept at tag history/pre-cleanup-2026-11 and commit 7f07ae66f (P-188)

## Explainer
What changed: files of the retired outside-in "scout" lane and two old sample releases left the tree. Nothing the app, the tests or the tools read was removed.
Why: the clean-up plan's stage 3, so agents stop reading stale folders before the folder move.
What could break: nothing at run time. A record that names a removed path still resolves with `git show history/pre-cleanup-2026-11:<path>`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovWDwxJtMdx21qQEpF
