Title: pipeline: STAGING-DISPATCH-ALLOW — the lane REST guard allows three staging proof dispatches, dry run first

**Pipeline file: this PR stays a draft and the founder merges it (P-964).** Row STAGING-DISPATCH-ALLOW (tooling, no Release 1 item). Pipeline file (`tools/lane-rest-guard.py`, the PreToolUse hook in `.claude/settings.json`): **the founder merges**. Claude Approvals blocks it by design.

## Explainer
What changed: the P-911 lane REST guard now allows a third write, C: a `workflow_dispatch` of exactly `staging-wall-user.yml`, `load-sec3.yml` or `zap-baseline.yml`, from `ref=main`, with `inputs[dry_run]` given. `load-sec3.yml` may also take `inputs[firms_today]` (1-999). The guard refuses everything else:
* any other workflow (by exact file name; numeric IDs and other cases refused) or another ref;
* any other input, or a value naming production;
* a real run (`dry_run=false`) without a green dry run of the same workflow on main's current SHA;
* `load-sec3` while `zap-baseline` has a run open, or the other way round (Lead 11 ruling).
The guard reads GitHub for C only (main's SHA, each workflow's last 50 runs), with 6 s for all reads together so it answers inside the hook's 10 s timeout. A read that fails, answers bad JSON or is slow refuses (fail closed). The hook also refuses a `gh api` write if the guard itself crashes, since a crash exit would otherwise let the command run. Flags in the attached forms gh also accepts (`-fref=main`, `-XPOST`, `--field=k=v`, `--input=x`) are now read as the plain ones, and combined short flags (`-if…`) are refused in any segment that runs `gh api` (other commands' flags in a read, such as `| head -30` or `; grep -rn x`, are not gh's and are not refused; fixed 17 Dec, see Continuation). Until this change those forms let any `gh api` write through as a "read" (review Important 1; the plain-form rules on main had the same gap). The test stand-in `LRG_STATE` works only under `--check`, never in the hook.
Why: staging proofs (wall user, SEC-3 load, ZAP) wait on the founder's click (row STAGING-DISPATCH-ALLOW, records PR #6628, Lead 11 hand-over, P-911).
What could break: nothing on production. No production workflow or stack is named or touched, and the guard only narrows what the settings allow. **On its own this PR does not yet let a lane dispatch.** See Questions 1-3: the settings deny list, the two workflows with no `dry_run` input, and the runs list that cannot tell a dry run from a real one. Each gap fails closed (refused), never open.

## What and why
Done when (the row): check-lane-rest-guard.sh: each of the three dispatched with dry_run on main → allowed (pass); any other workflow, another ref, a production input, a real run without a green dry run on that SHA, or load-sec3 while ZAP runs → refused (fail, one line each); a mutation line in the PR. Stop after 2 tries.
Item: none (tooling).
Duplicate check: searched open PRs (titles and branch names), remote branches and `BACKLOG*.md` on origin/main for STAGING-DISPATCH-ALLOW / staging dispatch; none (the row itself only, merged with #6628 at 1585f501da). Built on origin/main 1585f501da.

## Plan
1. `lane-rest-guard.py`: path C `repos/expat-ready/xpatready/actions/workflows/<file>/dispatches`, with a three-file allow-list and the inputs each one accepts.
2. Field rules: `ref=main`, `inputs[...]` only, the production word refused, `dry_run` true or false required, `firms_today` a whole number.
3. Live state through `staging_state()`, which reads GitHub or `LRG_STATE=<json>` in tests. `runs_summary()` gives the open runs and the green dry run SHAs (workflow_dispatch, main, success, title "dry run: true").
4. The never-together check, then the real-run proof.
5. `check-lane-rest-guard.sh`: one line per case, plus `--runs` for the runs filter.

Docs read: none (no new library API). The dispatch shape and the runs fields are the ones the repository's workflows already use (`zap-baseline.yml` reads `actions/workflows/deploy.yml/runs`). docs.github.com is not reachable from this session.

## Checks
* `bash product/tools/check-lane-rest-guard.sh`: 109 passed, 0 failed (exit 0) on 17 Dec after merging main 5aebbcb22b, the read fix and its two fresh-review fixes; 88 passed, 0 failed at the round-1 fix (70 of 70 at f468f73aae); the 38 earlier lines unchanged.
  * pass: staging-wall-user.yml dry run on main → allowed
  * pass: load-sec3.yml dry run on main with firms_today=1 → allowed
  * pass: zap-baseline.yml dry run on main → allowed
  * pass: real run of staging-wall-user.yml and of zap-baseline.yml after a green dry run on main's SHA → allowed
  * pass: staging-wall-user.yml dry run while load-sec3 runs → allowed (only load-sec3/ZAP are exclusive)
  * fail: another workflow (deploy.yml, deploy-production.yml, a numeric ID, Staging-Wall-User.yml) → refused
  * fail: another ref (release) or no ref → refused
  * fail: a production input (environment=production; target=https://app.expatready.com; firms_today=prod; dry_run=prod-true refused with "names production") → refused
  * fail: no dry_run, or dry_run=maybe → refused
  * fail: a real run with the dry run green only on another SHA (staging-wall-user) or none at all (load-sec3) → refused
  * fail: load-sec3 while zap-baseline has a run open → refused ("never run together"); zap-baseline while load-sec3 runs → refused
  * fail: an extra field (sha=), ref given twice, a compound command riding along, another repository, a non-dispatch path (/disable) → refused
  * fail: GitHub state unreadable (LRG_STATE missing) → refused (fail closed)
  * fail, through `--hook` with a fake `gh` on PATH: gh exits 1, gh answers bad JSON, gh sleeps 9 s → refused, each within 9 s (the hook's limit is 10 s); a real run with gh failing → refused
  * fail, `--check` with no LRG_STATE and the failing or bad-JSON fake gh → refused by the read itself, not only by the crash wrapper
  * fail, through `--hook`: a comment body that is not UTF-8 (the guard raises) → refused by the crash wrapper; pass: a normal comment with gh failing → allowed (comments read nothing)
  * fail, attached flag forms: `-fref=main` on deploy-production.yml, `-Fref=main`, `--field=ref=main`, `--raw-field=ref=main` on deploy.yml, `--input=x.json` on labels, `-XPOST` and `--method=POST` on merge, `-ifref=main`, `-fref=release` on staging-wall-user → refused; pass: `-fref=main '-finputs[dry_run]=true'` on staging-wall-user → allowed; `--jq=.title` read → allowed
  * runs filter: of 9 runs only the completed, successful, main, workflow_dispatch one titled "dry run: true" counts; in_progress, queued and waiting runs all count as open (3)
* `run-suites.sh --changed origin/main..HEAD`: exit 0 (the suites it chose all PASS, one quarantined by P-205). `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 at base 413, no rise.
* Not run: there is no app code and no screen, so no isolated app copy and no 1440 px walk.

Mutation: never-together check removed -> 3 checks fail (exit 1)
Mutation: ref check removed -> 2 checks fail (exit 1)
Mutation: green-dry-run check removed -> 2 checks fail (exit 1)
Mutation: production check removed -> 1 check fails (exit 1)
Mutation: workflow allow-list removed -> 5 checks fail (exit 1)
Mutation: runs filter's success condition removed -> 1 check fails (exit 1)
Mutation: read failure narrowed to OSError -> 2 checks fail (exit 1) (reviewer's survivor at f468f73aae)
Mutation: crash wrapper removed -> 1 check fails (exit 1) (reviewer's survivor at f468f73aae)
Mutation: only in_progress counted as open -> 1 check fails (exit 1) (reviewer's survivor at f468f73aae)
Mutation: attached flag normalising removed -> 4 checks fail (exit 1)
Mutation: combined short flag refusal removed -> 1 check fails (exit 1)
Mutation: read budget back to 20 s -> 1 check fails (exit 1)
Mutation: LRG_STATE read in hook mode -> 4 checks fail (exit 1)
Mutation: combined-flag check back over every word of the command -> 2 checks fail (exit 1) (17 Dec read fix)
Mutation: hidden-gh fallback (backtick, $, backslash, newline: every word) removed -> 3 checks fail (exit 1) (fresh review Important 1)
Mutation: hidden-gh branch split with quotes kept (posix=False) -> 4 checks fail (exit 1) (fresh review round 2)
Mutation: segments checked only when gh is named (basename gh) instead of all but read filters -> 5 checks fail (exit 1) (fresh review round 2)
Mutation: read filters' segments checked too -> 2 checks fail (exit 1) (17 Dec read fix)
Each run on a scratch copy, caught; the file in the PR is the unmutated one.

## Review findings, each answered once
Round 1, reviewer on f468f73aaeac7b288678685058f275de7c702b7f: Changes, 4 Important, 3 Nit, 1 Pre-existing (review: product/screens/STAGING-DISPATCH-ALLOW/review.md).
* **Important 1** (attached flags such as `-fref=main` dispatch any workflow, production included, as a "read"): fixed. `normalise()` splits attached short and long forms, combined short flags are refused, and there are 11 new test lines plus 2 mutation lines.
* **Important 2** (the hook's 10 s timeout fires before the guard's 20 s reads, and a killed hook does not block): fixed in the guard, with one 6 s budget for all reads and a slow fake `gh` test. The settings half (`"onFailure": "block"` on this hook, as merge-guard.sh has) is a settings file, so it is added to Question 1 below. It matters only once Question 1's settings change lets a dispatch reach the guard.
* **Important 3** (the crash-wrapper, read-failure and queued-run claims had no test): fixed. There are `--hook` tests with a fake `gh` that fails, answers bad JSON or is slow, a non-UTF-8 body for the crash wrapper, `--check` read-failure lines, and queued and waiting runs in the runs fixture. The reviewer's three survivors are now caught (mutation lines above).
* **Important 4** (two back-to-back dispatches of load-sec3 and ZAP can both pass, since a new run takes seconds to appear in the runs list; main's SHA can move between the check and the dispatch): resolved with a reason, no code change. A guard that reads GitHub before the write cannot close a race with GitHub's own listing lag. The only real fix is the workflows sharing one concurrency group, which is a change to the workflow files and goes in the runtime row recommended in Questions 2-3. Meanwhile the window is a few seconds, needs two dispatches from lanes inside it, and each workflow already refuses to start while a deploy is open. The moved-SHA case still runs a real run on main, which is the only ref staging's role trusts.
* Nit 5 (deny line 42 `repos/*/dispatches*` also matches, and no allow entry exists, so a cloud lane would get a prompt it cannot answer): added to Question 1.
* Nit 6 (documented `-F` sends typed values): the documented command now uses `-f`. The guard accepts both.
* Nit 7 (LRG_STATE honoured in hook mode): fixed, it is read only under `--check` (mutation line above).
* Round 2, reviewer on 4582753c583f9f9716d826e3aa51f2cd22e29d44 (diff since f468f73aae): **Approve**, 0 Important, 0 new Nit. 88 of 88, and all 9 of its own mutations caught (the 3 round-1 survivors and 6 on the new code). It found no bypass through `normalise()` or the combined-flag refusal: where gh and the guard read a word differently, the guard refuses. Ordinary reads (`--jq`, `-q.title`, `-H … --paginate`, `--cache`) still pass; only a read whose flag value starts with `-` and is 3 or more characters (for example `--jq '-.x'`) is refused, with a clear message. The commits after 4582753c58 change only this PR body, the review record and the comments file, no code or test.
* Pre-existing, not in this row: `… | sh -c 'gh api -iXPUT …'`, `bash -c`, `eval` (fresh review Pre-existing 3), and `env gh api …` / `VAR=x gh api …` skip the guard's `^gh api` match, and stdin that is not JSON passes the hook. Recommendation: a tooling row that makes the hook match `gh api` anywhere in the command and refuse unparsable stdin for writes.
* P-314 stop check: it flags this runtime lane for changing `tools/lane-rest-guard.py` and its test, which are Lead-owned tools files. They are changed because the row on main names this file ("founder merge") and the Lead's brief says "Pipeline file: the founder merges it", so I did not revert them. Said here so the deviation is not silent.

## Continuation (17 Dec, runtime lane, Lead 8's brief after the founder's 09:18 IST go)
* Merged origin/main 5aebbcb22b into the branch: no conflict.
* Found on the merged head: the combined-short-flag refusal (round 1 fix) ran over every word of the command, so ordinary lane reads with a pipe or a second command (`gh api … | head -30`, `gh api …; grep -rn …`) were refused. It refused this lane's own read. Fixed: `gh_api_words()` checks only the words after `gh api` in each shell segment that runs it, so a second `gh api` riding along (also through `xargs`) is still checked; an unparsable command checks every word (fail closed). No change to what C allows.
* Fresh reviewer on 8e3d8cf750 (whole head, REVIEW.md §6): **Changes**, Important 1: the read fix matched only the bare words `gh api`, so a write hidden in a combined flag behind backticks, `/usr/bin/gh`, `$G`, `$(which gh)` or a newline passed as a read (all refused at 1b21fbe5ae). Fixed: a command holding a backtick, `$`, a backslash or a newline has every word checked, as before; otherwise a segment is gh's from any word whose basename is `gh`. The reviewer's six commands are DENY lines, plus 2 mutation lines above. Nit 2 (docstring said newline splits a segment): fixed. Pre-existing 3 (`| sh -c 'gh api -iXPUT …'` passes before and after, one quoted word): added to the recommended tooling row below with `env gh`, alongside `bash -c` and `eval`.
* Fresh reviewer round 2 on 6e4816b712 (diff since 8e3d8cf750): **Block**, Important 1 still open by two routes: a quoted flag (`'-iXPUT'`, kept quoted by the `posix=False` split) and gh under another name (`./g` link, a copy, `gh.exe`). Fixed by its root-cause recommendation: the hidden-gh branch splits as the shell does and normalises; and no segment is trusted by gh's name: every segment is checked except one whose first word is a plain read filter (head, tail, grep, jq, sort, uniq, wc, cut, tr, cat, column). Its six commands are DENY lines, two reads ALLOW lines, 3 mutation lines above. 109/0.
* Lane reads now pass when written plainly (`gh api … --jq .x | head -30`); a read with `$`, a backtick or a backslash in it is checked word by word as on 1b21fbe5ae.
* Not changed (outside this PR's files): Questions 1-3 below. The settings narrowing stays the founder's; the `dry_run` input and `run-name` stay the runtime row Lead 16 agreed to shape. Until both land, no lane can dispatch (fails safe).
* Review: the read fix is a new commit after round 2's Approve at 4582753c58, so it needs a new reviewer round on the new head; Question for the tech lead 4 below.

## Questions
Question for the tech lead 1 (settings): `.claude/settings.json` line 43 denies `Bash(gh api -X POST repos/*/actions/*)`, and line 42 denies `Bash(gh api -X POST repos/*/dispatches*)`, which also matches the path. In Claude Code a deny rule wins before any hook runs. So C stays refused for every session until those two lines narrow and an allow entry exists for the three dispatch paths (otherwise a cloud lane gets a prompt it cannot answer), with the guard deciding the rest. The same change should add `"onFailure": "block"` to the lane-rest-guard hook (as merge-guard.sh has), so a killed or crashed hook refuses instead of letting the command run. That is an agent-settings file and a permission widening (P-387, P-892): the founder's merge. Recommendation: the founder adds that narrowing to this PR at the 07:50 IST merge, or a one-line settings row right after it. I did not touch it.
Question for the tech lead 2 (inputs): `load-sec3.yml` (inputs: `firms_today` only) and `zap-baseline.yml` (no inputs) have no `dry_run` input on main, so GitHub answers 422 "Unexpected inputs" to the dispatch the row asks for. Recommendation: a runtime row adds a `dry_run` input (default true) to both, where a dry run checks staging is set and no deploy is open and writes no load or scan. Until then the guard's dry-run dispatch of those two is allowed but GitHub refuses it.
Question for the tech lead 3 (proof of a green dry run): the runs list does not carry a run's inputs, and none of the three workflows sets `run-name`, so a dry run and a real run look the same. The guard therefore counts a dry run only when its title says "dry run: true", so real runs stay refused (fail closed) until each workflow sets e.g. `run-name: "<name> dry run: ${{ inputs.dry_run }}"`. Recommendation: the same runtime row as Question 2.
Question for the tech lead 4 (review): the 17 Dec read fix is code after round 2's Approve. The fresh reviewer gave Changes on 8e3d8cf750 and Block on 6e4816b712 (Important 1, both fixed above by its own recommended root-cause fix). That was its second round, so REVIEW.md §6 puts the next step with you. Recommendation: `Lead allows round 3:` for a diff-only check of the newest commit (since 6e4816b712), then the founder merges. The lane posts no gate line (P-911).
Note: `load-sec3.yml` is in concurrency group `staging-security-scans`, `zap-baseline.yml` in `staging-scan`. The groups differ, so GitHub itself does not keep them apart; this guard now does for lane dispatches only. A founder click is not covered.

Cost: US$0 (no paid call; a dispatch would use GitHub minutes, public repository).
On the demo: nothing (no app change; the demo copy untouched).
Context share: about 25% of this session.
