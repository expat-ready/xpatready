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

## Round 2

Verdict round 2: Block bfcf38346a081c2ca2b52a45d5e3a1a3bb2286dd

This round covers only the diff: `git diff f26f4a046e..HEAD` (c224e4255d, bfcf38346a). I read only the lines needed to check each answer. Inventory = `P/design/lab-inventory-2026-12-11.md` at bfcf38346a. Not a risky PR (REVIEW §5).

**2 Important (both still open from round 1: #1, #2), 0 Nit, 0 Pre-existing new**

### Each round-1 finding

* **#1, live text naming the six: partly fixed, still open (Important).** All four lines I named are now in the table at l.31, each with its change and owner. The two `.claude/` lines (`next/SKILL.md:43`, `enforcer.sh:53`) go in a separate gate PR that the founder merges, and l.409-410 keep them out of PR 2. The wrong `check-handover.sh` sentence is gone. But a `git grep` of the six names over the live tree, minus `history/`, dated `design/`, `qa/reviews/` and `reports/`, finds live text the table leaves out:
  * `P/library/agent-failure-modes.md:253`: F16 (hand-over loss) says its coverage is "part: handover.sh". This file is the "living master". It makes the same enforcement claim as P-532's cell.
  * `P/state/items.schema.json:5`: the description says "tools/handover.sh (row G-2) refuses while any item is open".
  * `P/tools/items.py:13`: the `blocking` usage line says "(handover.sh, row G-2, refuses on them)".
  * These kept tools have comments that become false: `current-lead.sh:17`, `copy-age.sh:5` ("takeover.sh refuses on 1") and `merge-wake.py:205` ("lane-watchdog.py imports clean() and lane()").

  So the claim "Six live texts name them; the inventory lists each" (PR body; l.31's scope leaves out `P/library/`, `P/state/` and tool code) is false, and "the four `P/` text changes" (l.409) is short. Bug class: stale reference. Fix: add these rows with their change (F16's cell becomes prose or names P-611b's answer; the schema and usage text drop the handover clause; the comments are edited in PR 2), and widen l.31's scope sentence to cover them.

* **#2, real callers: fixed for every example I named, still open (Important).** I checked the cited line of all 253 rows that cite a caller (a script prints each cited `file:line`; I read the ones that were not plain invocations). All 17 round-1 examples now cite a real call, import, file read or skill line. `backup-refresh.sh` and `disk.sh` say their reason is "by hand". The 24 `reviewer-test-runs/` files cite `reviewer-test-runs.md:24,43,87`. These rows still fail method step 2 (l.15):
  * `check-migration-additive.sh` (l.116) cites `.claude/rules/conventions/schema.md:13` as "tells the reader to run it". That line only names the check. The script tests planted SQL fixtures (its header, l.2-6), not a lane's migration. No workflow runs it. Then `migration-additive.py` (l.229) is "keep: its caller is live" only through that test. Its docstring names `queue-gate.sh destructive()` as its user, and `queue-gate.sh` is no longer in the tree (`git ls-files | grep -c queue-gate` = 0). So P-823's additive-migration scanner runs nowhere. The column hides exactly what stage B needs to see.
  * `check-engine-hardcode.sh` (l.103, cites `engine.md:10` "catches some of it") and `check-lane-read.sh` (l.109, cites `lanes.md:27` "Test: `check-lane-read.sh`") are self-tests that no workflow runs. `ci.yml:421` runs `engine-hardcode.sh` itself, not its test. They belong with the seven at l.412.
  * `lead-pr.sh` (l.211) says `lead-sync.sh:439` "calls it". That line is a WARN message string. The real caller is `.claude/skills/lead-watch/SKILL.md:37` (`tools/lead-pr.sh reopen <n>`).
  * `lead-sync.sh` (l.216) says `enforcer.sh:85` "calls it". That line is a `fix=` message. The real caller is `P/tools/session-start.sh:21`, run by the `.claude/settings.json` SessionStart hook.

  Bug class: evidence does not prove the claim. Fix: mark the three tests "real caller: none (no workflow runs it)" (ten, not seven). Change `migration-additive.py`'s row to say only its own test reaches it, now that `queue-gate.sh` is gone, and add a Question for the tech lead: does P-823 get a wired check, or is it recorded as unenforced? Correct the two cites. Update the counts at l.9 and l.412 and in the PR body: 250 with a real caller, 10 self-tests. No verdict changes to delete. Each row stays keep until the tech lead answers.

* **#3, A164: fixed.** It is kept (l.405). The reason is true: `design/full-power-plan-2026-11-17.md` is still there, and `fddd2d8263` changed one line of it (`git show --stat`). The Done when matches CR-808.
* **#4, merge-into rows: fixed.**
  * A606-2 carries "linked from AGENTS.md" and notes that it is a gate-file change.
  * A606-1 carries "and its owner".
  * A607 and A610 carry "step B merged".
  * A604's Done when matches CR-787 word for word.
  * P-975 is kept because of its second deliverable, which matches CR-807.
  * LAB-AUT-7 is the row (l.5, l.381; the PR body's "Row:" line), and its Done when matches CR-768 and BACKLOG.
* **#5, counts: fixed.** `git ls-files`: `P/tools` 266 (24 under `reviewer-test-runs/`), workflows 27, hooks 3, total 296, and the table has 296 rows. Of the 266: 253 cite a caller, 7 say "none (no workflow runs it)" and 6 are deletions, which adds up. The 253 and 7 change with #2's fix.
* **#6, PIPE-247e proof: fixed.** l.362 cites the `lead-gap-test.yml` run of 9 Dec 15:53 UTC (success), which I confirmed in round 1.
* **#7, line 205: fixed** (l.27).
* **#8, pre-existing: recorded** at l.413, not changed. That is right.

### Checks run by the reviewer
* `bash P/tools/check-docs.sh` on bfcf38346a: "docs OK", exit 0.
* No personal names in the diff. I scanned the added lines for capitalised name pairs and found only role words.
* This is not a screen, so there was no journey test and there is no journey score.

### To fix (Block; the tech lead decides)
1. #1: add the `agent-failure-modes.md:253`, `items.schema.json:5` and `items.py:13` rows and the three tool comments to the live-text table and PR 2's list.
2. #2: correct the five rows above, update the counts, and add the P-823 Question.

Reviewer round 2: Block bfcf38346a081c2ca2b52a45d5e3a1a3bb2286dd

## Round 3

Verdict round 3: Block 6d264261e682722d0b870d658ba3d3d2811169ee

This round is allowed by the tech lead ("Lead allows round 3: diff only since bfcf38346a, on 103ab6e785"). It covers only `git diff bfcf38346a..6d264261e6`: 103ab6e785, plus 6d264261e6, which adds the two findings the tech lead asked for in the same comment. Inventory = `P/design/lab-inventory-2026-12-11.md` at 6d264261e6. This is not a risky PR (REVIEW §5): it is records only. The `reviewer-gate.yml` retirement and the Enforcer change it proposes each go in their own founder-merged PR.

**1 Important, 3 Nit, 0 Pre-existing**

### Round 2's open findings
* **#1, live texts naming the six: fixed.** I ran `git grep` for the six file names over the whole tree at 6d264261e6 and left out `history/`, `qa/reviews/`, `reports/`, `reviewer-test-runs/`, `archive/`, the dated `design/` files and the six files themselves. Every remaining hit is now in the table at l.35-46, with a change and an owner:
  * `CURRENT-LEAD.md:5`, `goal-and-order.md:169,227`, `tech-lead.md:93` and `DECISIONS.md:122`;
  * `agent-failure-modes.md:253`, `items.schema.json:5`, `items.py:13`, `current-lead.sh:17`, `copy-age.sh:5` and `merge-wake.py:205`;
  * `next/SKILL.md:43` and `enforcer.sh:53`.

  The only other hit is BACKLOG row G-2, a record the inventory exempts. A wider search (`lane-watchdog`, `routine-check`, `lane-branches`, `takeover`, without the file extensions) found nothing new: the other hits use "takeover" as an ordinary word, in app code and security reviews. That makes 12 live texts, as the PR body says.

  PR 2's scope is right. It has 10 text lines in 9 files: `CURRENT-LEAD.md`, `goal-and-order.md` (2 lines), `tech-lead.md`, `agent-failure-modes.md`, `items.schema.json`, `items.py`, `current-lead.sh`, `copy-age.sh` and `merge-wake.py`. With the 6 deletions that is 15 paths. The two `.claude/` lines go in a separate gate PR, and `DECISIONS.md` gets a new row from the tech lead. Neither is in PR 2.
* **#2, the real-caller column: fixed.**
  * `check-engine-hardcode.sh` (l.109), `check-lane-read.sh` (l.115) and `check-migration-additive.sh` (l.122) now say "real caller: none (no workflow runs it)". I re-read `engine.md:10`, `lanes.md:27` and `schema.md:13`: each only describes the check. Nothing under `.github`, `.githooks` or `.claude` runs any of the three.
  * `migration-additive.py` (l.235) now says only its own test reaches it. `git ls-files | grep -c queue-gate` gives 0, and outside records the only reference is `check-migration-additive.sh:10`. Question 6 is added.
  * `lead-pr.sh` (l.217) now cites `.claude/skills/lead-watch/SKILL.md:37` (`tools/lead-pr.sh reopen <n>`), which is right.
  * `lead-sync.sh` (l.222) now cites `session-start.sh:21` (`bash "$PH/tools/lead-sync.sh" start`), run by the SessionStart hook at `.claude/settings.json:122-127`. That is also right.
  * The counts add up. The table has 266 `P/tools/` rows (276 matches, less the 6 deletion rows at l.24-29 and the 4 tool rows in the live-text table), which matches `git ls-files P/tools | wc -l` = 266. Of these, 10 say "real caller: none (no workflow runs it)", 1 says "only its own test" and 6 are deletions, leaving 249 with a caller. 249 + 1 + 10 + 6 = 266. The numbers at l.9 and l.426 and in the PR body match.
  * Only those 6 rows changed in this diff, so I spot-checked 10 rows the diff did not touch, chosen at random from the rows that cite a caller: `flow-buffer.py` (lead-watch.sh:242), `engine-hardcode.sh` (ci.yml:421), `founder-link-check.py` (stop-check.sh:87), `check-typecheck.sh` (ci.yml:628), `check-workflow-security.sh` (ci.yml:390), `proof-read-watch.py` (lead-watch.sh:122), `check-write-token.sh` (ci.yml:406), `cycle-timeline.py` (lead-watch.sh:134), `flaky-ledger.tsv` (cockpit-data.py:382) and `check-push-guard-fixtures.sh` (ci.yml:417). Each cited line is a real call or file read.

### New in this diff

1. **Important: the case for retiring `reviewer-gate.yml` gives the symptom but leaves out the root cause** (`P/design/lab-inventory-2026-12-11.md:359`; PR body, "Added at the tech lead's request", first bullet). Bug class: evidence without a root cause (rule 92 in REVIEW §9: no hit-and-trial, evidence and root cause).
   * **The counts are right.** I counted the runs again through the Actions API (`event=workflow_run`, pages 1-5). Up to 23:46:42 UTC on 10 Dec there were 440 runs: 400 failure, 31 cancelled, 9 skipped, 0 success. There are 443 runs now, still with no success. Across all events, `status=success` gives `total_count` 0. All 100 `pull_request_target` runs on the first page ended in `startup_failure`.
   * **The failing step is right.** On run 48675604191, job `judge` fails at `actions/create-github-app-token@64ab729a…`, and "Post the reviewer-gate check" is skipped. Three more failures I sampled (48676193171, 48484250273, 48344071800) fail at the same step.
   * **What the row leaves out is the cause.** The job log of run 48675604191 says: "Failed to create token for "expat-ready/xpatready" (attempt 1): The permissions requested are not granted to this installation." The workflow asks for `permission-checks: write`. Its own header (`reviewer-gate.yml:10`) says "Founder step first (A607): the App needs Checks: Read and write". So the gate has never worked because the App was never given the Checks permission. That is a one-step founder setting, and it is an alternative to retiring the gate.
   * "It does no useful work" is true, but the founder's decision to retire should be made knowing this. It also bears on the A607 → LAB-AUT-1 merge-into at l.407, whose carried clause is "step B merged".
   * **Fix:** add the log line and the cause to the evidence cell, and give the alternative in one clause: grant the App Checks: Read and write, then the gate posts its check. Keep the verdict as the desk's and founder's decision.
2. **Nit: the Enforcer proposal needs two more steps to be measurable** (`lab-inventory-2026-12-11.md:360`). Bug class: unmeasurable proof step. The claims are right:
   * `enforcer.sh:589-590` clone and fetch with `--depth 500 --single-branch -b main`;
   * `:637` needs `rev-list --count HEAD` ≥ 50;
   * `:709` takes `rev-list -1 --before` the day's start;
   * `:711` runs `git show "$c0:…/qa/CAPABILITIES.md"`.

   So a depth-1 clone would break C03 and C06, as the row says. `--filter=blob:none` works together with `--depth`, and github.com serves partial clones. The repository is public, so the later blob fetches at `:590` (`checkout`), `:608` and `:711`, which run without the `-c "$AUTH"` header, still work. The row is properly hedged ("Unconfirmed until measured"). Two steps are missing:
   * The clone already exists, so `:589` never runs again, and a fetch never makes an existing clone smaller. The "before and after" measure needs the clone folder deleted once first (`:591`'s own message already says "Lead: delete $CLONE").
   * Time one Enforcer run before and after as well as the folder size, because each blob is now fetched only when a check needs it.
3. **Nit: "15 paths, the most one PR may hold" gives no source** (`lab-inventory-2026-12-11.md:423`). Bug class: uncited limit. I found no 15-path cap in `WAY-OF-WORKING.md`, `rules/`, `REVIEW.md`, `.claude/` or `.github/workflows/`. If the cap comes from the lane's brief, say so. Otherwise drop the clause.
4. **Nit: there is now a seventh "delete" verdict outside the count** (`lab-inventory-2026-12-11.md:9` "Keep 290, delete 6", against l.359 "delete (retire)" for `reviewer-gate.yml`, which is still **keep** at l.77). Bug class: inconsistent count. l.359 explains this, but the one-paragraph result at l.9 does not mention it. Add "(plus `reviewer-gate.yml` to retire in its own gate PR, at the tech lead's request)" to l.9 and to the PR body's Result line.

### Checks run by the reviewer
* `bash P/tools/check-docs.sh` on 6d264261e6: "docs OK", exit 0.
* No personal names in the added lines. I scanned them for capitalised word pairs and found only "The Done" and "The Enforcer". The text uses role names only ("the founder", "the desk", "Lead 98").
* GitHub was read with `gh api` GET calls only.
* This is not a screen, so there was no journey test and there is no journey score.

### To fix (Block: one Important is still open after the allowed third round, so the tech lead decides)
1. Finding 1: add the App-permission root cause to l.359 and the PR body, and name the founder setting as the alternative to retiring.
2. Nits 2-4 are optional.

Reviewer round 3: Block 6d264261e682722d0b870d658ba3d3d2811169ee

## Fresh reviewer

Fresh reviewer: Approve 80631fedc95e4b14d7c1414d356da866c0a6b27f

A fresh reviewer context (REVIEW.md §6), chosen by the tech lead after the round limit. I reviewed the whole head `80631fedc9` against base `be461fc184`, and formed this verdict before reading the earlier rounds above. Records only, no risky path (REVIEW §5). There is no screen, so there is no journey score.

**0 Important, 3 Nit, 0 Pre-existing**

### What I checked myself, and found true
* **(d) Every path, once.** `git ls-tree -r --name-only be461fc184 -- P/tools .github/workflows .githooks` gives 296 paths (the same at 4ab32055b0). The "Every path" table has 296 rows, with no duplicates, and `diff` against the tree is empty. Verdicts: 289 keep, 1 keep (decision owed), 6 delete. Caller classes: 249 real callers (2 of them message-only, as stated), 10 unrun self-tests, 1 test-only (`migration-additive.py`) and 6 with no caller. 249 + 10 + 1 + 6 = 266. With 27 workflows and 3 hooks that makes 296, and keep 290.
* **(a) The six deletions.** A `git grep` of every stem (`handover.sh`, `takeover`, `lane-branches`/`lane_branches`, `lane-watchdog`/`lane_watchdog`, `routine-check`/`routine_check`) over the whole tree finds no call from any workflow, hook, `.claude/` file or kept tool. `lane-branches.sh` is called only at `handover.sh:32` and `takeover.sh:32`. `items.py blocking` is called only at `handover.sh:31`.
  * **Names built at run time:** I searched for globs and `$var.sh` constructions in `.github`, `.githooks`, `.claude` and `P/tools`. The only dynamic run is `lead-sync.sh:241`, which runs a `gen` tool resolved from a file's `<!-- name gen -->` marker. None of the six has such a marker. The `claude-builder.yml:85-86` `tools/*` lines are permission allow-lists, not calls.
  * **Outside evidence (GET only):** commit search `"handover.sh, P-611"` gives 0 and `"Hand-over:"` gives 588. `takeover.sh` gives 0. `"routine-check.py"` gives 2 commits, both its build (#4227). The PR-comment search `"Lane watchdog (throughput change 4)"` gives 0. I cannot read the scheduled-task list from here, so that one claim is the lane's.
  * **check-docs after the deletion:** in a scratch worktree with the six removed (`git rm`), `check-docs.sh` exits 0 ("docs OK").
* **(b) The live-text table is complete.** I listed every non-record file that names any of the six. All 12 rows are there, at the stated lines (`enforcer.sh:53`, `next/SKILL.md:43`, `CURRENT-LEAD.md:5`, `goal-and-order.md:169,227`, `tech-lead.md:93`, `DECISIONS.md:122`, `agent-failure-modes.md:253`, `items.schema.json:5`, `items.py:13`, `current-lead.sh:17`, `copy-age.sh:5`, `merge-wake.py:205`). The remaining hits are false positives ("takeover" as an ordinary word in `goal-and-order.md:175`, `DECISIONS.md:127`, `focus-list.md:31`, `pay.ts:140`, `check_pf27_lock.ts`, the requirements copy), dated records, or BACKLOG G-2 (exempted). PR 2's sums hold: 10 text changes in 9 files, plus 6 deletions, makes 15.
* **(c) Keep rows cite real calls.** I checked 24 random tool rows plus every "reads or imports" and hook row, about 55 in all. Each cited line is a real invocation, import, `open`/`read` or hook command (for example `ci.yml:257` `node "$P/tools/ci-memory.mjs"`, `pre-push:9` `bash …/bulk-delete-guard.sh`, `settings.json:172` and `proof-read-watch.py:142` `open(… "lead-read-paths.txt")`). None is a comment, message or fixture. The 10 "no workflow runs it" rows are true: every other mention is a comment or a description line.
* **(e) The 50 rows.** The 50 CR ids match exactly the moscow.csv rows on track "Lab clean-up (build pipeline)", and each name matches the register.
  * **ENF-943 done:** 73773fee3d is on main. `check-lead-blockers.sh` has both of its Done-when cases (a matching id gives exit 0, another id gives exit 1), and it runs 16 passed, 0 failed.
  * **PIPE-247e done:** #6122 merged (e7e59ed7e5, on main), and #6112 was closed unmerged.
  * **Merge-into clauses:** each matches the register's Done when (CR-787 "PIPE-READER-ID done or dropped with reason"; CR-789 "… and its owner"; CR-790 "… linked from AGENTS.md"; CR-791 and CR-794 "LAB-AUT-1 step B … merged"). Each target's own Done when lacks the clause that is carried (CR-770, CR-771, CR-762).
  * **PR states:** #5889 open; #6012, #6145, #6140, #6153, #6136, #6113 merged; #6144 merged and then reverted by #6156; #4684 merged on 3 Dec.
* **(f) The two findings.**
  * **reviewer-gate:** workflow 447137255 has 0 successes across all events. There are 453 `workflow_run` runs now (411 failure, 30 cancelled, 10 skipped; 440 at the time the lane read it). All 452 `pull_request_target` runs ended in `startup_failure`. Run 48675604191 (23:46 UTC, 10 Dec) fails at `actions/create-github-app-token`, and its log says `##[error]The permissions requested are not granted to this installation.` `reviewer-gate.yml:10` names the founder's "Checks: Read and write" step.
  * **Enforcer clone:** `enforcer.sh:589-590` already uses `--depth 500 --single-branch -b main`. `:637`, `:709` and `:711` need history, as stated. This copy's `size-pack` is 3.65 GiB. The repository is public, so the lazy blob fetches that `--filter=blob:none` would cause need no auth header.
* **(g)** `check-docs.sh` exits 0 on the head ("docs OK"). I found no personal name in the diff: a scan for `@handles` and capitalised name pairs found only role words.

### Nit
1. **The text contradicts the tech lead's posted answers** (`lab-inventory-2026-12-11.md:37`, `:423`, `:426`, `:370`; PR body Questions 3 and 6). Bug class: stale open question.
   * `:37` and `:423` still offer P-611b "or a replacement check" and wait for "the answer on P-611b". The answer is prose.
   * `:426` lists P-823 under "Not decided here". It is decided: unenforced until stage B, after 22 Dec.
   * `:370` dates stage B "(19 Dec)", but stage B is paused until 22 Dec.
   * Fix: write each answer in, and drop or close Questions 3 and 6 in the PR body.
2. **`routine-check.py`'s reason misdescribes the tool** (`:9`, `:28`, `:314`). Bug class: wrong delete reason.
   * The inventory groups it with the lane watchdog. Its own docstring (`routine-check.py:2-4`) says it is LR-104's (Lab register row) checker for every recurring routine (turn cap, run log, never reading lead31). It names the hourly lab lane starter and the records batch, not only the watchdog. The archived register row (`history/lab-2026-12-06/lab-register-2026-11-27.md:222`) records LR-104 as Built by it.
   * The delete still holds: nothing calls it, no record carries its `ACT   routine` output, and no living rule names routine turn caps.
   * Also, "commit search shows only its own build" cannot show non-use of a tool that writes nothing.
   * Fix: say it is LR-104's never-wired routine checker, and that LR-104's routine half becomes prose with it, in the same form the P-611b line uses.
3. **The PIPE-247e proof run belongs to another PR** (`:378`). Bug class: proof misaligned with its row. The `lead-gap-test.yml` run of 9 Dec 15:53 UTC is on dependabot's PR #4693 (branch `dependabot/github_actions/actions-24cb151c58`). The run on this row's own work is 9 Dec 00:05 UTC on `lead/pipe-247e-apply` (success). Fix: cite that one, or both.

### Questions (left-out work, REVIEW §1)
* The scheduled-task list ("no such routine", `:27`) cannot be read from a cloud lane. The tech lead may want to confirm it on the Mac before PR 2 merges.

## Fresh reviewer, round 2

This round reads only `git diff 80631fedc9..bde42e5767` (REVIEW.md §6).

**0 Important, 0 Nit, 0 Pre-existing new**

* **Nit 1 (stale open question): fixed.**
  * P-611b's half is prose at `:37`. `:423` records the answers on P-877 and P-611b.
  * `:426` now reads "Answered by the tech lead (11 Dec)": the ten self-tests are a stage B row after 22 Dec, and P-823 is recorded as unenforced until DD-6 after 22 Dec.
  * The P-823 row at `:235` matches, and `:370` reads "paused until after 22 Dec". No "19 Dec" is left in the file.
  * PR body Questions 3, 5 and 6 carry the answers.
* **Nit 2 (wrong delete reason): fixed.** `:28` and `:314` call `routine-check.py` LR-104's never-wired routine checker (docstring lines 2-4). They say no record holds its output, that commit search cannot prove a read-only tool never ran, and that LR-104's routine half becomes prose. The PR body now separates it from the watchdog. (`:9` was not changed: it never named `routine-check.py`.)
* **Nit 3 (proof misaligned with its row): fixed.** Run 48192875328 is `lead-gap-test.yml`, pull_request, success, created 9 Dec 00:05:58 UTC, on `lead/pipe-247e-apply` (Actions API, GET).
* **No new problem in the diff.**
  * The pr-comments line is the exact verdict line.
  * The committed "## Fresh reviewer" section is my round-1 text, with no change.
  * `check-docs.sh` exits 0 ("docs OK").
  * No person is named.

Fresh reviewer: Approve bde42e5767ce613922b8a4d439606f2bc0bfd310
