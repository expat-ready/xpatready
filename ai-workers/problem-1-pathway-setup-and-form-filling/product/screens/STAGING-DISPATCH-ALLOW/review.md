# Review: STAGING-DISPATCH-ALLOW (pipeline, round 1)

Branch `claude/runtime-dispatch-allow`, head `f468f73aaeac7b288678685058f275de7c702b7f`, base origin/main `1585f501da`.
Files: `product/tools/lane-rest-guard.py`, `product/tools/check-lane-rest-guard.sh`,
`product/qa/reviews/claude-runtime-dispatch-allow.pr-body.md`. This is tooling only, so there was no browser walk and no D1-D20 screen
dimensions. The journey test does not apply because there is no screen or user journey, so there is no journey score.
This is a risky PR (it touches permissions and the agent-settings hook, REVIEW.md §5). Each Important finding must be fixed, or resolved with a one-line reason, before Approve.

**4 Important, 3 Nit, 1 Pre-existing**

## What I ran
* `bash product/tools/check-lane-rest-guard.sh` at the head: `70 passed, 0 failed`, exit 0.
* Probes on a scratch copy (`--check`, LRG_STATE stand-in). Branch files were not edited.
* 12 mutations of my own on a scratch copy (results below). The `--hook` path was also run against a fake `gh` on PATH, one copy that exits 1 and one that sleeps.
* Read `.github/workflows/{staging-wall-user,load-sec3,zap-baseline}.yml` on origin/main to check Questions 2 and 3 and the Note.

| Mutation (scratch copy) | Suite |
|---|---|
| `--hook` crash wrapper removed (lines 243-246) | **70 passed: survives** |
| fail-closed `except Exception` narrowed to `except OSError` (line 222) | **70 passed: survives** |
| open run = `status == "in_progress"` instead of `!= "completed"` (line 188) | **70 passed: survives** |
| production check on the input key removed | 70 passed (harmless: keys are allow-listed anyway) |
| `head_branch == main`, event filter, title filter, production check, firms_today regex or extra-inputs check removed | each caught (1 fails) |

## Findings

**1. Important: a dispatch of any workflow passes the guard as a "read".** `lane-rest-guard.py:98-99`.
Bug class: incomplete flag parsing (fail open).
The guard decides a command is a write only when it sees an exact token `-f`, `-F`, `--field`, `--raw-field` or `--input`. gh's flag parser also accepts the attached forms `-fref=main`, `-Fref=main`, `--field=ref=main`, `--raw-field=ref=main` and `--input=x`, and gh switches to POST as soon as a field is present. Results:
```
gh api repos/expat-ready/xpatready/actions/workflows/deploy-production.yml/dispatches -fref=main   -> ALLOW
... --field=ref=main / --raw-field=ref=main / -Fref=main / --input=body.json                        -> ALLOW
```
The settings deny list does not catch these either. Lines 42-43 need a literal `-X POST`, and lines 78-81 need `-X` or `--method`.
The two lines are unchanged from the base, but this row's claim depends on them: "any other workflow → refused" (Done when), and the PR body's "The guard refuses everything else". As written, that claim is false. Today the only thing between a lane and `deploy-production.yml` is the permission prompt or classifier.
Fix: count a token as a write when it matches `^(-[fF].|--field=|--raw-field=|--input=)`, or more simply any token starting with `-f`, `-F`, `--field`, `--raw-field` or `--input`. The field loop already refuses the attached forms. Add one refusal line per form for a non-allowed dispatch path. If the Lead prefers to log this as Pre-existing, the PR body must at least stop claiming that every other workflow is refused.

**2. Important: a slow GitHub read lets the command through (hook timeout).** `.claude/settings.json:154-157` (hook `timeout: 10`, no `onFailure`) together with `lane-rest-guard.py:167` (`timeout=20` per read; up to 3 reads, lines 179-181).
Bug class: fail-open on timeout.
Path C makes up to three network reads, each allowed 20 s. Claude Code kills the hook at 10 s. A hook that times out is a non-blocking error, so the tool call goes ahead with no verdict. The guard's own fail-closed `except` (line 222) can never fire first.
Reproduced with a fake `gh` that sleeps: the hook was still running at 12 s and printed nothing (rc 124 from my outer `timeout 12`). The PR body claims "a read that fails refuses (fail closed)", and that is false on this path.
There is no live exposure today, because deny lines 42-43 still refuse every dispatch. It becomes live as soon as Question 1 is acted on.
Fix:
* Give all reads one shared deadline well under the hook timeout, for example 2.5 s per read and 7 s in total, with expiry raising into the existing deny.
* Add `"onFailure": "block"` to this hook entry, as `merge-guard.sh` already has. That is a settings change, so it is the founder's merge in the same step as Question 1.
* Add a test with a slow fake `gh` on PATH.

**3. Important: the tests do not prove the fail-closed claims.** `check-lane-rest-guard.sh:93-95` and the PR body's "Checks" and "Mutation" lines.
Bug class: test proves nothing.
* The crash wrapper (`lane-rest-guard.py:243-246`, new in this PR) can be deleted and the suite still passes, 70 of 70. The hook test at line 93 points LRG_STATE at a directory. That raises inside `staging_state()` and is caught by line 222, so it never reaches the wrapper.
  A real crash path does exist: a comment whose `-F body=@file` is not valid UTF-8 raises `UnicodeDecodeError` (`body_text`, which catches only `OSError`). With the wrapper the hook denies. Without it, the hook exits 1 with a traceback and prints no deny, so the command runs.
  The PR body's claim "The hook also refuses a gh api write if the guard itself crashes" is therefore untested.
* The live read path (`gh_read`, the non-LRG_STATE branch of `staging_state`) is never run. Narrowing line 222 to `except OSError` survives, because the real failures (`RuntimeError` from `gh_read`, `subprocess.TimeoutExpired`, `KeyError` or `ValueError` from bad JSON) are not exercised. The PR's mutation line ("fail-closed read replaced by a narrower except -> 1 check fails") holds only for the narrowing the builder chose.
* "either is refused while the other has a run not completed": the runs fixture has only an `in_progress` run. Counting only `in_progress` (so a `queued`, `waiting` or `pending` run is missed) survives.

Fix: add `--hook` lines that
* send a non-UTF-8 body file and expect deny;
* unset LRG_STATE, put a fake `gh` on PATH that exits 1, and expect deny;
* use the same fake `gh` printing invalid JSON, and expect deny;
* use a slow fake `gh` (see 2).

Also add a `queued` run to `runs.json` and expect `[2, ["s1"]]`.

**4. Important: race in "load-sec3 and ZAP never run together" (read, then act).** `lane-rest-guard.py:221-227`.
Bug class: stale read / race (REVIEW.md §1).
The guard reads the runs list, and then the dispatch happens. A dispatched run takes a few seconds to appear in that list. So `load-sec3` dispatched and `zap-baseline` dispatched straight after can both pass, and nothing else keeps them apart. The PR's own Note confirms this: the concurrency groups differ (`staging-security-scans` in load-sec3.yml:28, `staging-scan` in zap-baseline.yml:26).
The same window lets a real run start on a SHA that moved between the read and the dispatch, because the dispatch can only name `ref=main`, never a SHA.
Fix: the runtime row from Questions 2 and 3 puts both workflows in one concurrency group. GitHub then enforces the rule for founder clicks too. Name the window in the guard's docstring until that lands. Alternatively, resolve this finding with a one-line reason the Lead accepts.

**5. Nit: Question 1 is incomplete.** PR body, Question 1.
Bug class: incomplete recommendation.
`settings.json:42` `Bash(gh api -X POST repos/*/dispatches*)` also matches `repos/expat-ready/xpatready/actions/workflows/x.yml/dispatches`, because `*` spans `/`. Narrowing line 43 alone would still refuse.
There is also no allow entry for path C, so a lane would still get a prompt, which a cloud lane cannot answer. The recommended settings change should cover lines 42 and 43 and add the allow line(s) next to lines 117-118.
The rest of Question 1 is right: a deny rule refuses before the guard's silent pass matters, so C is closed today, and closed is the safe direction.

**6. Nit: the documented command uses `-F` (typed fields).** `lane-rest-guard.py:11` and DFIX at line 161.
Bug class: wrong wire type.
`-F 'inputs[dry_run]=true'` sends a JSON boolean, and `-F inputs[firms_today]=1` sends a number. The workflow-dispatch API has historically rejected non-string input values with a 422. That fails closed, but it would make the first dry run fail for no reason.
Document `-f` (raw string), which the guard already accepts, or check the first real dry run.

**7. Nit: the LRG_STATE test hook is honoured in `--hook` mode.** `lane-rest-guard.py:175-178`.
Bug class: test seam in a production path.
Anyone who can set LRG_STATE in Claude Code's own environment can forge the green-dry-run proof. That is not an escalation today: the only way to set it is through settings files, and with that access the hook could be removed anyway.
Honour LRG_STATE only under `--check`, for example by passing the state file as an argument. It is cleaner.

**8. Pre-existing: commands that do not start with `gh api` are not checked.** `lane-rest-guard.py:92` and `240-241`.
Bug class: prefix-only matching.
`env gh api …`, `LRG_STATE=x gh api …` and `command gh api …` return `None` at line 92 (all checked as ALLOW). Whether the hook's `if: Bash(gh api*)` even fires for them is up to Claude Code. Separately, `--hook` returns 0 with no deny on stdin that is not JSON.
Not caused by this diff. It goes in a later guard-hardening row.

## What holds
These hold, checked by probe:
* The workflow allow-list is by exact file name. Case changes, numeric IDs, `%2F..%2F` and `?x=1` are all refused.
* `ref` must be exactly `main`. `refs/heads/main`, a missing ref and a duplicate ref are all refused.
* Input keys and values are tightly allow-listed. `-F x=@file` cannot fake `true`.
* A duplicate field and `--` are both refused.
* Compound commands are refused.
* The runs filter needs `workflow_dispatch`, `completed`, `success`, `head_branch main` and the title together.

No input path I tried reaches a production target through the allowed three workflows. Their only inputs are `dry_run` (boolean) and `firms_today` (1-999), and each workflow reads `vars.STAGING_URL` itself. The production risk is finding 1: other workflow files reached through the read/write misclassification.

## Questions in the PR body
* **Question 1 (settings deny):** correct as far as it goes, and fail-closed is right. It is incomplete (see Nit 5), and it must land together with the hook `onFailure` fix from finding 2.
* **Question 2 (no dry_run input on load-sec3 and zap):** correct. `load-sec3.yml:21-26` has only `firms_today`, and `zap-baseline.yml:24` has a bare `workflow_dispatch:`. GitHub will refuse the extra input. Allowing the dry run in the guard while GitHub refuses it is safe, and closed is the right direction.
* **Question 3 (no run-name):** correct. None of the three files sets `run-name`, so `display_title` is the workflow name and no real run can pass. Fail-closed is right.
  When the run-name is added, its format must keep the guard's regex anchored to the input. `"<name> dry run: ${{ inputs.dry_run }}"` does, because the value is only ever true or false.
  It is worth putting the same concurrency group (finding 4) in that runtime row.

Left out, named for the Lead (REVIEW.md §1):
* the settings narrowing (Question 1);
* the `onFailure` hook setting;
* the `dry_run` input and run-name for load-sec3 and zap (Questions 2 and 3);
* the shared concurrency group;
* the guard-hardening row for finding 8.

Reviewer: Changes f468f73aaeac7b288678685058f275de7c702b7f
