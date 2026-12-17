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

---

# Round 2 (diff only: `git diff f468f73aae..4582753c58`)

Head `4582753c583f9f9716d826e3aa51f2cd22e29d44`. I read only the round-2 diff (REVIEW.md §6).

**0 Important, 0 Nit, 0 Pre-existing** (all new). Round-1 findings are referred to by number.

## What I ran
* `bash product/tools/check-lane-rest-guard.sh` at the head: `88 passed, 0 failed`, exit 0, in about 8 s.
* My three round-1 survivors, plus six mutations of the new code, run on a scratch copy. Every one is now caught:

| Mutation (scratch copy) | Suite |
|---|---|
| crash wrapper removed | 87 / 1 failed |
| fail-closed `except` narrowed to `OSError` | 86 / 2 failed |
| only `in_progress` counted as open | 87 / 1 failed |
| `normalise()` not called | 84 / 4 failed |
| `f`/`F` dropped from the attached short-flag set | 87 / 1 failed |
| combined-short-flag refusal removed | 87 / 1 failed |
| `READ_BUDGET` back to 20 s | 87 / 1 failed |
| LRG_STATE honoured in hook mode | 84 / 4 failed |
| `input` dropped from the attached long-flag set | 87 / 1 failed |

## Round-1 findings
* **1 (attached field flags): fixed.** All of these now refuse on a non-allowed dispatch path:
  * `-fref=main`, `-Fref=main`, `-f=ref=main`, `-F=ref=main`
  * `--field=`, `--raw-field=`, `--input=`, `--input -`
  * `-XPOST`, `-X=POST`
  * `--hostname=x -fref=main`, `--paginate --field=ref=main`
  * combined forms such as `-ifref=main`
* **2 (hook timeout): guard half fixed.** There is now one 6 s budget for all reads (`lane-rest-guard.py` `READ_BUDGET`, `gh_read(args, deadline)`). The `--hook` test with a gh that sleeps 9 s refuses in under 9 s.
  The settings half (`"onFailure": "block"`) is in Question 1, bundled with the deny narrowing. That ordering is acceptable: the fail-open path only exists once Question 1's settings change lets a dispatch reach the guard, and the same founder change now carries the fix.
* **3 (tests prove nothing): fixed.** The new tests cover:
  * through `--hook`, a fake gh that fails, answers bad JSON, or is slow;
  * the same fakes through `--check`, so the read itself must refuse;
  * a non-UTF-8 body, so the crash wrapper must refuse;
  * queued and waiting runs in the runs fixture.

  The survivors are caught (table above). The gh-fail real-run line also proves LRG_STATE is ignored in the hook, which covers Nit 7: green.json would otherwise allow it.
* **4 (never-together race): resolved with a reason, which I accept.** A guard that reads before the write cannot close GitHub's listing lag. The real fix, one shared concurrency group, is a workflow-file change and goes in the runtime row from Questions 2 and 3. The Lead should open that row (left-out work, REVIEW.md §1).
* **Nit 5:** added to Question 1.
* **Nit 6:** the docstring now documents `-f`.
* **Nit 7:** fixed.
* **Pre-existing 8:** logged with a recommended row.

## Does `normalise()` or the combined-flag refusal open a bypass or break a read?
**No bypass found.** `normalise()` only splits a word the way gh's flag parser splits it: a flag letter in `fFXHqtp` with its value attached, or `--long=value`.
* **When normalise() and gh agree:** the guard now sees the same words gh does. `-XPOST` becoming `-X POST` is a legitimate widening that matches gh. `-Hfref=main` and `-qfref=main` are header or jq values in both gh and the guard (no field, so both treat them as a read). `-q-f` on an allowed dispatch: both treat `-f` as the jq value, and the request is unchanged.
* **When a value happens to look like a flag** (for example `--jq -finputs[dry_run]=true` or `--jq=-fx`): gh sends no field, and the guard refuses. Disagreement only ever goes toward refusing.
* **Combined short flags:** the only boolean short flag gh api has is `-i`, so every combined form needs a word of 3 or more characters after a single `-`, and all of those are refused.

**Reads:** ordinary reads still pass. I checked `--jq .title`, `-q '.[] | .x'`, `-q.title`, `-H 'Accept: …' --paginate` and `--cache 1h`.
The only reads now refused are those where a flag's value starts with `-` and is 3 or more characters long (for example `--jq '-.x'`). Those are refused with a clear message, and they are rare enough that I do not log a finding.

## Verdict
Every round-1 Important is fixed, or resolved with a reason I accept (REVIEW.md §5, risky PR). Nothing new was found in the round-2 diff.
Approve covers the guard and its test only. Lanes still cannot dispatch until the founder's settings change in Question 1 lands, and that change must include `"onFailure": "block"`.

Reviewer: Approve 4582753c583f9f9716d826e3aa51f2cd22e29d44

# Fresh reviewer (whole head 8e3d8cf750785d578169be08c967de843148a433)

Fresh reviewer context with no earlier round on this PR (REVIEW.md §6, "Rounds and when to stop"). I read the whole diff `git diff origin/main...8e3d8cf750` and the PR body. Since round 2 (4582753c58) the guard and its test changed only in commit 8e3d8cf750: the new `gh_api_words()` and the combined-flag line that calls it. C (the dispatch path) is byte-for-byte what round 2 approved.

**1 Important, 1 Nit, 1 Pre-existing**

## What I ran
* `bash product/tools/check-lane-rest-guard.sh` at the head: `93 passed, 0 failed`, exit 0.
* Mutations on a scratch copy (the real files were not edited):

| Mutation (scratch copy) | Suite |
|---|---|
| combined-flag check back over every word (`toks[2:]`) | 91 / 2 failed |
| only a `gh api` at the start of the command checked | 92 / 1 failed |
| combined-flag refusal removed | 89 / 4 failed |

* I also ran my own checks on C at the head, and each was refused:
  * `inputs[dry_run]` given twice, and `inputs[DRY_RUN]=false` added;
  * `--hostname`, `-i`, `?x=1` on the path, and `../workflows/deploy.yml`;
  * `-F inputs[dry_run]=@x`;
  * an allowed dispatch with `| head -3` after it.
* C still allows only the three staging workflows (exact file names), `ref=main`, with `dry_run` given and `true` first. A real run needs a green dry run on main's SHA, and no input may name production. The new commit did not touch any of this.
* Journey test: not applicable. This is tooling with no screen and no app, so there is no journey score.

## Findings

**Important 1. The read fix lets a hidden write through again** (bug class: under-matched shell parsing, a regression of round-1 Important 1). `lane-rest-guard.py:117-120` (`gh_api_words`, the `seg[i] == "gh" and seg[i + 1] == "api"` test at :118) and `:135`.
The line at `:135` is now the only check that catches a write hidden in a combined short flag (`-iXPUT`, `-ifref=main`). The `write` test at `:137` does not see such a word as a write.
But `gh_api_words()` checks a segment only when it holds the two bare words `gh` and `api`, so these commands, all refused at 1b21fbe5ae, are now allowed (`--check`, scratch copy):
* ``gh api …/pulls/1 | cat `gh api -iXPUT …/pulls/1/merge` `` (backticks: the word is `` `gh ``)
* `gh api …/pulls/1 | /usr/bin/gh api -iXPUT …/pulls/1/merge` (a path to gh), and the same after `xargs`
* `gh api …/pulls/1 ; G=gh; $G api -iXPUT …/pulls/1/merge` (gh held in a variable)
* `gh api …/pulls/1 | head -30 && "$(which gh)" api -iXPUT …/pulls/1/merge`
* ``gh api …/pulls/1 | cat `/usr/bin/gh api …/actions/workflows/deploy-production.yml/dispatches -ifref=main` `` (dispatches the production workflow)
* the same with a newline in place of `&&`

The settings deny list does not stop these. Its rules match the plain `-X PUT` / `-X P*` spellings, not `-iXPUT` behind a path or a substitution, and the hook runs because the command starts with `gh api`.
So a merge (PUT), a label, a PATCH or any workflow dispatch can again pass as a "read". The PR body's line "a second `gh api` riding along is still checked" holds only for the bare spelling.

Fix (root cause):
1. When the command holds a backtick, `$`, a backslash or a newline, keep the old behaviour: check every word.
2. Otherwise, treat a segment as gh's when any word in it has the basename `gh` (`os.path.basename(w) == "gh"`), and check the words after that.

I tried this on a scratch copy. It refuses all six commands above, still allows `gh api … --jq .title | head -30` and `gh api … | jq -r .title | sort -u | head -5`, and keeps the suite at 93 / 0.
Add the six commands above as DENY lines, plus one mutation line.

**Nit 2** (bug class: doc does not match code). `lane-rest-guard.py:105`, the docstring of `gh_api_words()`, says segments are split at newlines. `shlex` treats a newline as whitespace, so a newline never splits a segment: it only joins two lines into one segment, which refuses more, not less. Either drop "and newlines" from the docstring, or handle `\n` as Important 1's fix does.

**Pre-existing 3** (bug class: nested shell not parsed). `gh api …/pulls/1 | sh -c 'gh api -iXPUT …/pulls/1/merge'` is allowed both at 1b21fbe5ae and at the head, because the quoted string is one word. Nothing in this diff caused it, and Important 1's fix does not need to cover it.
It belongs in the tooling row that pre-existing 8 recommends (match `gh api` anywhere). That row should also refuse `sh -c` / `bash -c` / `eval` holding `gh`.

Round-1 and round-2 findings: none reopened. C is unchanged since round 2's Approve.

## Verdict
This is a risky PR (permissions and merge rules, REVIEW.md §5, "Risky pull requests"). Important 1 is open, and it has a clear, tested fix, so the verdict is Changes, not Block.
Approve once Important 1 is fixed and its DENY lines are in `check-lane-rest-guard.sh`.

Fresh reviewer: Changes 8e3d8cf750785d578169be08c967de843148a433

# Fresh reviewer, round 2 (diff since 8e3d8cf750)

Head `6e4816b71231841f628270ff61ebbff34a4588c3`. I read only `git diff 8e3d8cf750 6e4816b712` (REVIEW.md §6, "Rounds and when to stop").

**1 Important (Important 1 not fully fixed: the symptom is fixed, the root cause is not), 0 new Nit, 0 new Pre-existing.**

## What I ran
* `check-lane-rest-guard.sh` at 6e4816b712, run on a scratch copy: `101 passed, 0 failed`.
* My six round-1 commands now refuse. Nit 2 is fixed. Pre-existing 3 is recorded in the PR body.

## Important 1, still open
Two holes remain, both in lines this diff adds. Each was refused at 1b21fbe5ae and is allowed at 6e4816b712 (`--check`, scratch copy):

**a) Quoting the flag.** `lane-rest-guard.py`, the new fallback `return shlex.split(cmd, posix=False)` (the "backtick, `$`, backslash or newline" branch). `posix=False` keeps the quote marks, so `'-iXPUT'` stays a word that starts with `'`, not `-`. The combined-flag test misses it, and the `write` test never sees `-iXPUT` as a write. Allowed:
* ``gh api …/pulls/1 | cat `gh api '-iXPUT' …/pulls/1/merge` ``
* `gh api …/pulls/1 | cat $(gh api "-iXPUT" …/pulls/1/merge)`
* `gh api …/pulls/1 | head -3 && $(which gh) api '-ifref=main' …/actions/workflows/deploy-production.yml/dispatches`

This came from my own round-1 suggestion, which had the same flaw.

**b) gh under another name.** The new rule `os.path.basename(x) == "gh"` matches gh by its name, and a name can be changed. Allowed:
* `gh api …/pulls/1; ln -sf /usr/bin/gh ./g; ./g api -iXPUT …/pulls/1/merge`
* `gh api …/pulls/1; cp /usr/bin/gh /tmp/x; /tmp/x api -iXPUT …`
* `… && gh.exe api -iXPUT …`

**Fix (root cause: skip only segments known to be harmless, never guess which segments are gh's).** I tried both changes on a scratch copy:
1. In the backtick, `$`, backslash or newline branch, return `normalise(shlex.split(cmd))`, and fall back to `posix=False` only on a `ValueError`.
2. In the segment loop, skip a segment only when its first word is in a fixed set of read filters (for example `head tail grep jq sort uniq wc cut tr cat column`). Check every other segment from its second word on.

The suite stays at 101 / 0. All six commands above refuse. These reads stay allowed:
* `--jq .title | head -n 30`
* `| jq -r .title | sort -u | head -5`
* `--jq .title; grep -rn x .github && tail -20 y`
* `-q.title | jq '$x'`, which the head now refuses and this fix allows again.

Add the six commands as DENY lines, and add a mutation line for each change.

## Verdict
This is the second round of the fresh-reviewer count, so the verdict is Approve or Block (REVIEW.md §6). Important 1 is still open on a risky PR (permissions and merge rules), so the tech lead decides: a `Lead allows round 3:` line for a diff-only check of the fix above, or another reviewer.

Fresh reviewer: Block 6e4816b71231841f628270ff61ebbff34a4588c3
