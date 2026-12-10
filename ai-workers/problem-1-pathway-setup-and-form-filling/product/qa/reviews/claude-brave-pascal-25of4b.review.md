Verdict: Changes f26f4a046eb0f515686a377628ad36e1da84c547

# Review: LAB-CLEAN stage A, PR #6398: the lab inventory (records only)

Branch `claude/brave-pascal-25of4b`, head `f26f4a046eb0f515686a377628ad36e1da84c547`, base `origin/main` be461fc184. Round 1: a full review of the one new file, `product/design/lab-inventory-2026-12-11.md` (`P` = `ai-workers/problem-1-pathway-setup-and-form-filling/product`), done under root `REVIEW.md` and adapted to a records change. This is not a screen, so no journey test was run and there is no journey score. Not a risky PR (REVIEW §5): it touches no money, permissions, schema, CI or merge rules.

**4 Important, 3 Nit, 1 Pre-existing**

## What I checked and found true (commands run by the reviewer)

* **The path list is complete.** `git ls-files` of `P/tools`, `.github/workflows` and `.githooks` gives 296 paths. The "Every path" table lists the same 296, each exactly once (diffed). Between the commit the inventory was read on (4ab32055b0) and the base (be461fc184), nothing changed in `P/tools`, `.github`, `.githooks` or `.claude`.
* **None of the 6 deletions has a live caller.** I ran `git grep` for each name across the whole tree, minus history and design. The only hits are comments, docstrings, usage lines, the six files themselves, and `handover.sh:32` / `takeover.sh:32` calling `lane-branches.sh`. Nothing imports `lane-watchdog.py` (merge-wake.py:205 is a comment). No glob or `"$T/$x"` call can reach them: the workflow and hook loops run named `check-*` files or other tools, and none of the six is a `check-*` file. `.claude/approvals.yml` and `.mergify.yml` name none of them.
* **Deleting the six keeps check-docs green.** I removed them in a scratch worktree and ran `bash P/tools/check-docs.sh`: `docs OK`, exit 0. The ci steps run only named tools, and none of the six is among them.
* **The GitHub evidence reproduces.** Commit search for `"handover.sh, P-611"` gives 0; `"Hand-over:"` gives 588; `takeover.sh` gives 0. PR comment search for `"Lane watchdog (throughput change 4)"` gives 0, and for the watchdog's footer `"Posted once per head by the 30-minute cloud routine"` also 0. The 8 commits that match an unquoted `routine-check` are fuzzy word matches (approvals.yml, check-guards.sh, settings.json), and none of them names the file. I could not read the account's scheduled-task list from here, so that one claim stays the author's.
* **Workflow last runs match the Actions API** for the 6 I checked: walks-boldsign, lead-gap-test, migration-stamp-recheck, deploy, workflow-lint and claude-builder all match on count, time, event and conclusion.
* **The 50 rows match.** The table has exactly the 50 `Lab clean-up (build pipeline)` rows of `moscow.csv`, each once, with the same CR id to row id mapping.
* **ENF-943 is done.** 73773fee3d is on main (compare: `ahead`). `check-lead-blockers.sh` has a pass and a fail case for the session-title check, and running it here gives `16 passed, 0 failed`.
* **PIPE-247e is done.** #6122 merged 9 Dec (e7e59ed7e5) and #6112 closed unmerged.
* **Most keep citations are real.** I sampled 26 cited caller lines and then looked at all 216 cited rows. Every keep I followed up has a real caller, so I found no keep that should be a delete. Six self-tests are run by no workflow; the doc says so, and I confirmed it.
* `bash P/tools/check-docs.sh` on the head: exit 0. I found no personal names in the file.

## Findings

### Important

1. **The PR 2 plan misses live text that names the six, and one statement is wrong.** Bug class: stale reference / unrecorded rule change. Lines 29 and 398 say the only live mentions are `CURRENT-LEAD.md:5` and an `enforcer.sh:53` comment, that "no gate-file PR is needed", and that `rules/goal-and-order.md` P-532 names a stale `check-handover.sh`. The tree says otherwise:
   * `P/rules/goal-and-order.md:169,227`: P-532's enforced-by cell is `script: handover.sh (part)`. It names `handover.sh` itself, not `check-handover.sh`.
   * `P/rules/tech-lead.md:93`: P-611b ("no hand-over with an un-acked item") is enforced by `items.py, lead-queue.sh, handover.sh`. `handover.sh:31` is the only caller of `items.py blocking`. After the deletion, that half of P-611b has no script at all. P-611 (founder: "each Lead rule has a script … where possible") makes this a rule change, not a tidy-up.
   * `.claude/skills/next/SKILL.md:43` tells lanes that "a push, bot comment or lane-watchdog comment" wakes them. This is a `.claude/` file, so the claim that no gate file is involved is false for the watchdog.
   * `P/DECISIONS.md:122` P-877 records "The lane watchdog (`tools/lane-watchdog.py`, a 30-min cloud routine)" as part of throughput change 4. Deleting the tool instead of creating its routine replaces a recorded decision. That needs a decision row (AGENTS.md rule 2; "never deviate silently").

   Fix: list each of these in "What goes with them", with its line and replacement text: the P-532 and P-611b cells become prose (or name the check that replaces them), and the next-skill sentence is edited in the next founder-merged gate PR. Correct the `goal-and-order.md` sentence. Add a Question asking the tech lead for the decision row that supersedes P-877's watchdog clause. The six delete verdicts themselves stand.

2. **About 20 keep rows cite a comment, docstring, message or test string as the caller.** Bug class: evidence does not prove the claim. Method step 2 (line 15) says a name in a comment, docstring or message does not count. Examples, each with the real caller I found:
   * `question-gate.py` (l.249) and `gh_graphql.py` cite `check-ready-opener.sh:164`, a string in a test fixture. Real: `stop-check.sh:95` and `proof-read-watch.py:62`.
   * `lead-watch.sh` (l.207) cites `enforcer.sh:686,687`, report text. Real: `.claude/skills/lead-watch/SKILL.md:11`.
   * `change-kind.sh` (l.84) cites `ci.yml:168`, a step `name:`. Real: `ci.yml:171`.
   * `library-freshness.py` cites `cockpit-data.py:43`, a docstring. Real: `:45`.
   * `write-token.py` cites a comment at `codeql.yml:44`. Real: `check-comment-run.sh:76` and `check-write-token.sh` (ci.yml:406).
   * `typecheck-known.txt` cites a step name at `ci.yml:629`. Real: `typecheck.mjs:24`.
   * `suite-times.tsv` cites a comment at `ci.yml:179`. Real: `run-suites.sh:253`.
   * `route-has-screen-allow.txt` cites a sample JSON cite. Real: `route-has-screen.mjs:24`.
   * `select-suites.mjs` cites a comment at `check-gate-b.mjs:282`. Real: `change-kind.sh:24`.
   * `runs-waiting.py` cites a comment at `cockpit-data.py:1343`. Real: `lead-watch.sh:120`.
   * `step-age.py` cites a comment at `flow-measure.py:491`. Real: `lead-watch.sh:365`.
   * `lead-stamp.sh` cites a test string at `lead-gap.py:286`. Real: `lead-watch.sh:540`.
   * `lane-start-watch.py` cites `app-view.js:57`. Real: `lead-watch.sh:495`.
   * `private-sync.sh` cites messages at `lead-upkeep.py:81,91,100`. Real: `lead-upkeep.py:108`.
   * `ready-opener.sh` cites a `paths:` filter at `qa-pr-trigger.yml:22,24`. Real: `ready-opener.yml:65,70`.
   * The 24 `reviewer-test-runs/` files (l.266 on) cite `REVIEW.md:65`, which names only `reviewer-test-runs.md`. Real: that file's "Answers:" lines 24, 43 and 87.
   * `backup-refresh.sh` and `app-view.js` are named only in ACT and Enforcer messages that tell the Lead to run them by hand. Say that as their reason.

   No verdict changes. The fix is to regenerate the "who calls it" cell with the comment, docstring and string filter actually applied, citing the first real call line. Stage B will delete on this column, so it has to be right.

3. **A164 is dropped on a false fact.** Bug class: wrong data. Line 391 says "That plan went to history with the lab (P-928, fddd2d8263)". In fact `P/design/full-power-plan-2026-11-17.md` is still in `design/`, and fddd2d8263 changed one line of it (a link). It moved other files, not the plan. The register's Done when for CR-808 is "every item shows Done, Superseded or Dropped with a reason (P-928 approval cited for lab items)". "Its still-live items are rows above or the 3 Dec checklist" is not shown for any of the 53. Fix: either keep A164 (the Lead marks the 53 items), or drop it with a true reason and the mapping of the 53 items to rows or the checklist.

4. **The merge-into targets are not justified by the register's own Done when text.** Bug class: dropped requirement / misquote.
   * A606-2 (l.380) quotes its Done when as "FOUNDER-VIEW.md on main". The register says "FOUNDER-VIEW.md on main, **linked from AGENTS.md**", and FOUNDER-VIEW's (CR-771) Done when has no such link.
   * P-975 (l.390) quotes "FOUNDER-DEPS list on main". The register adds "**the rule PR merged and not reverted**" (after #6144 was reverted by #6156), and FOUNDER-DEPS (CR-770) does not carry that clause.
   * LAB-AUT-7 (l.363) merges into "LAB-CLEAN", but `git grep LAB-CLEAN` finds it only in this file. It is not a row in BACKLOG, the register or moscow.csv. LAB-AUT-7 (`BACKLOG.md:1718`, Done when "a list of every deleted tool with the grep that shows no caller; CI green") is the shaped row for exactly this work.

   Fix: carry the missing clauses into the target rows' Done when (or keep A606-2 and P-975), and make LAB-AUT-7 the row this inventory and PR 2 close (keep, in flight). Fix the PR body's "Row: LAB-CLEAN" line to match.

### Nit

5. **The result paragraph's counts are wrong** (l.7). Bug class: wrong count. `git ls-files P/tools` gives 266 (242 plus the 24 `reviewer-test-runs/` files), not 243, and 243 + 27 + 3 = 273, not 296. "Of the tools, 284 are reached" includes the 30 workflows and hooks: the tools reached are 254. Fix: "266 under `P/tools/`" and "254 tools (plus 27 workflows and 3 hooks)".
6. **PIPE-247e cites the wrong proof** (l.352). Bug class: proof misaligned with Done when. The Done when is "the alarm fires on a test gap with no Mac". The row cites lead-gap.yml's scheduled runs, but the test-gap proof is `lead-gap-test.yml` (`--test-gap` dry run; last run 9 Dec 15:53 UTC, success). Cite that run.
7. **Wrong line number for the merge-wake.py comment** (l.25, l.192). Bug class: off-by-two. It says line 203; the comment is at `merge-wake.py:205`.

### Pre-existing

8. **Rule cells and tool headers already name tests that are gone.** Bug class: stale enforcer cell. `P/rules/tech-lead.md:93` (P-611b) names `check-handover.sh`; `handover.sh:11` and `takeover.sh:5` name `check-handover.sh`; `lane-watchdog.py:24` names `check-lane-watchdog.sh`. Neither test exists. check-docs' E7 check reads only `RULES.md`, so nothing catches cells in `rules/*.md`. Log it for a later row.

## Questions (left-out work, REVIEW §1)

* The six self-tests no workflow runs: `check-lead-blockers.sh` (ENF-943's Done-when test), `check-full-suites-when.sh`, `check-known-failures-quarantine.sh`, `check-lane-rest-guard.sh`, `check-plain-words-merged.sh` and `check-pr-migration-stamp.sh`. The doc names wiring them as a stage B gate question; the Lead should add the row.
* Once `handover.sh` goes, `items.py blocking` has no caller (see finding 1). Should P-611b get a replacement check, or become prose?

Reviewer: Changes f26f4a046eb0f515686a377628ad36e1da84c547
