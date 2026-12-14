# Review: SE-4b, `WALL_KIND=estate` in `tools/staging-wall-user.sh` (round 1)

4 Important, 3 Nit, 1 Pre-existing

Reviewer (Claude), 13 Dec 2026. Commit reviewed: `15b89bd410c513c2655f2f7470781a557d5111af` (`git diff origin/main..15b89bd410`). The branch head `93a70e8c3b` adds only the PR body. Rules: root `REVIEW.md`. This is a **risky PR** (§5: sign-in and secrets), so every Important must be fixed, or resolved with a one-line reason, before Approve. Concept: `screens/SE-4/concept.md` §3 (a), (c), §4, §5 row SE-4b, and `challenge.md` M2, m2 and m5, both at `origin/claude/nice-bell-lu91w6`. Paths are relative to `prototype/studio/`.

Journey score: **not applicable**. This is a staging bash job with no screen and nothing a person walks in a browser. The journey-test skill scores screens, so no score out of 10 is given. The job's runs are the scripted cases in `tests/check_staging_wall_user_job.ts` section 6, plus my probes below.

## What I ran
* The committed test, from a scratch copy of `studio/`: **58/58 pass**, matching the PR.
* **Mutation A:** removed the estate write proof in `get_ready` (`put_checked` at `:246` replaced by `pc=0`). Result: **58/58 still pass** (Important 4).
* **Probe B:** the secret holds `estate.user-R = {email, password}` with no `totpKey`; a real run. Result: user-R's password was set and its authenticator set up, then `FAIL … its authenticator key is lost` (Important 1).
* **Probe C:** a real run where another writer lands just after the first person's merge (the test's own `late: 2`). Result: `estate.user-R` is in the secret, but the job printed `FAIL … key lost … the tech lead resets its two-step` (Important 2).
* **Probe D:** a real run where PutSecretValue is refused. Result: it stops at the write proof, before any task or password. This is correct, but no committed test covers it (Important 4).
* The breaker's report (`qa/reviews/claude-runtime-se4b-estate.break-report.md`) found Probes B and C on its own (its M1 and M2). Below they are one entry each, not repeated.

## Important

**1. A malformed `estate.<actor>` entry leads to a password reset and authenticator set-up, then the key is thrown away, on every run.**
* Bug class: refusal after write.
* Where: `tools/staging-wall-user.sh:258` and `:297`.
* What happens: `:258` filters a partial entry out, so `mine` is empty and the person is treated as "not in the secret". The job then runs the task, AdminSetUserPassword (`:287`) and the authenticator set-up. The merge's `select((.estate[$a]? // null) == null)` (`:297`) then refuses three times, because the entry is there.
* Why it is wrong: concept §3 (c) says "otherwise the person is left for the tech lead". The wall's own rule (`:341-343`, "is not {email, password, totpKey}; nothing was changed") refuses before any write. A rerun repeats the reset and fails at `code:nokey`, so this job can never finish that person.
* Fix: in the loop, before `get_ready`: if `.estate[$a]` exists but is not `{email, password, totpKey}` strings, print a FAIL for that person ending "nothing changed: the tech lead decides" and `continue`. Add a fail case (a partial entry, then a string entry) that asserts no `admin-set-user-password` for that address and no `run-task` with that actor.

**2. The estate merge dropped the wall's review R4-I1 guard: a write that landed is reported as a lost key.**
* Bug class: race, wrong outcome.
* Where: `tools/staging-wall-user.sh:295-302`. Compare the wall's `:424`.
* What happens: when `put_checked` answers 3 (a later write landed on top of ours and kept it), tries 2 and 3 refuse to merge because the entry now exists. `:302` then prints "its authenticator key is lost with this run: the tech lead resets its two-step", but the secret holds the correct entry (Probe C).
* Consequences: the fresh sign-in, the terms acceptance and the BR-6 roles check (BR-6: the proof is the person's own sign-in) are skipped. Later reruns only list the pending terms, so nothing accepts them. Following the printed advice destroys a working sign-in.
* Fix: port `:424` into the estate retry. On try 2 and later, `read_secret` and `jq -e --arg a "$actor" --slurpfile w "$TMP/one.json" '.estate[$a] == $w[0]'` means written. Add the estate twin of the wall's `late-merge` case (`late: 2`): exit 0, user-R merged and a fresh sign-in passed.

**3. Exit 4 resets the password even if the person has already signed in. The approved concept's M2 rule is not kept.**
* Bug class: concept rule missing.
* Where: `tools/staging-wall-user.sh:278-279`, then `:285-287`.
* The rule: challenge M2 (taken into concept §3 (c), Lead approval 9f8ebb2a48) says to set a password "on exit 4 when the person is not in the secret and the row's `lastSignInAt` is null. Any other exit-4 case is reported for the tech lead and never overwritten. This closes the risk of resetting the password of someone who has already signed in."
* What happens: the job resets on every exit 4 that is not in the secret. SE-4a (`origin/claude/runtime-se4a-attach`, `tools/staging-member.ts`) answers 4 for any bound row and gives no "never signed in" signal, so the rule is kept nowhere. The breaker's repro is `ONLY=A2`: a person whose entry was lost has their working password replaced, then FAILs at `code:nokey`.
* Fix, either of:
  * (a) SE-4a splits its exit: 4 = bound and never signed in; a new code (for example 6) = bound and signed in. SE-4b then treats the new code as "left for the tech lead, nothing changed" and the test fakes both.
  * (b) The tech lead resolves it with a one-line reason recorded here, for example "Sample staging people only; accepted".

  Because the wall has the same behaviour (Pre-existing 1), (b) is a fair outcome. But the concept states the rule, so it must be decided, not left silent.

**4. The PR's break B1 claim is not proved for `estate`. Mutation A survives.**
* Bug class: test proves nothing.
* The claim: the PR body says "The write proof and the task definition copy happen only before the first person who needs making (break B1)".
* The gap: removing the write proof (`:245-247`) leaves 58/58 passing. No estate case runs with `putFails`. The "third run" case (`tests/check_staging_wall_user_job.ts:428-431`) checks no `run-task`, password or secret write, but not that no `register-task-definition` happened, so the "no task definition copy" half is also unproved.
* The behaviour itself is correct (Probe D).
* Fix:
  * Add an estate case with `putFails: true` and `dry: "0"`: exit 1, the "could not be written before any change" line, no `run-task`, no `admin-set-user-password`.
  * Add `register-task-definition` to the third run's negative regex.

## Nit
1. **The label does not match the workflow's grep.** The job prints `WARN  estate-<actor>:` (`:255` sets `FIELD`), but the proposed workflow greps `^WARN  (wall|leaver|estate):` (`screens/SE-4/staging-wall-user.yml.proposed:103`). So "missing on staging" and pending-terms warnings never become `::warning::` lines. Fix in SE-4c's grep (`estate(-[A-Za-z0-9_-]+)?:`), or note it for the founder's 4c PR. (Breaker m4.)
2. **The write-proof message is misleading on a race.** `:247` says "is the SmokeStaffWrite grant deployed?" for `put_checked` answers 2 and 3 as well. Those mean another write landed (the wall gives a separate message for each, `:361-363`). Fix: split the message by `$pc`, as the wall does.
3. **File values get no shape check.** The actor id and email from `samples/firms.json` are not checked (`:254`). The id goes into `--started-by` (`:210`; ECS allows at most 36 characters from `[A-Za-z0-9_-]`, and `die` there ends the whole run). The email goes raw into `printf` JSON (`:286`, and the sign-in file). Today's values are safe. Fix: check `actor` against `^[A-Za-z0-9_-]{1,17}$` and `email` against the existing `WALL_EMAIL` regex (a FAIL for that person, `continue`), and build the two JSON files with `jq -n`. (Breaker m2, m3.)

## Pre-existing
1. **The wall and the leaver also reset the password on any exit 4** (`:390` and `:381`, then `:402-403`), whether or not the person has signed in before. This is the same class as Important 3. Log it for a later row; do not fix it in this PR.

## Checked and fine
* **The `wall`/`leaver` refactor:**
  * `prepare_task` and `run_task` run in the main shell, never in `$( )`, so `die` still ends the job and their globals (`cluster`, `td`, `pool`, `sg`, `subnets`, `name`, `COPY`, `task`, `status`, `code`, `logs`) are set exactly as before.
  * The "task did not start" wording is the same for both kinds.
  * All 41 earlier cases pass, including race, late, late-read and put refused.
* **The per-person loop:**
  * It reads from fd 3 (`done 3<<<"$people"`), so curl cannot eat the list.
  * A `die` inside it (a task that does not start, or polls that fail) ends the run and keeps the people already merged.
  * `STEP_TAG` gives each person their own code-step file.
* **Refusals before any call:** `WALL_FIRM` or `WALL_EMAIL` with estate exits 2 before any call. The top-level secret shape is checked before any write. A person whose address is the smoke, wall or leaver user is skipped before any task.
* **The nested merge** keeps the smoke fields, `wall`, `leaver` and other people (the mixed run and the breaker's A6).
* **Nothing secret printed:**
  * No password, key, token or email appears in any line. `clean()` covers all three runs.
  * `mask` runs for the new password and key.
  * The rerun-check password is never echoed.
* **The roles mapping** matches the seed's `rolesOf` and `emailOf` (`api/src/platform/seed-sample-firms.ts:44-53`), including its lower-casing.
* **bash 3.2:** no `mapfile`, associative arrays, `${x,,}` or `|&`. The here-string on fd 3, the nested function definitions and `local` are all fine in 3.2.
* **Done when lines:** each is proved by a named case (dry run, refused settings, mixed pass and fail, rerun, third run, refused tasks, smoke address, nothing printed, stack), except the B1 half noted in Important 4.

## Questions (left-out work, P-582)
* `wall` and `leaver` do not check `WALL_EMAIL` against the secret's `estate` emails. A wall or leaver could be made with an estate person's address. This is outside this diff; it needs an X-row if wanted.
* The concept's "a run stopped after the first person, then rerun" is tested as a WARN (missing on staging) followed by a rerun, not as a `die` part-way. Fine for this PR; SE-4d's real run could include one stopped run.
* Two estate dispatches at once rely on SE-4c's workflow concurrency group (the founder's PR). `put_checked` alone is not compare-and-set (its known limit).

Reviewer: Changes 15b89bd410c513c2655f2f7470781a557d5111af

---

# Round 2 (diff only: `git diff 93a70e8c3b..c239dcfac0`)

0 Important new, 0 Nit, 0 Pre-existing. Of round 1: I-1, I-2 and I-4 are fixed; **I-3 is still open** (a question for the tech lead).

Head reviewed: `c239dcfac097c579920b740e78557ab8f5a23e3b`. Per `REVIEW.md` §6, I read only this diff and raise nothing outside it.

## What I ran
* The committed test at `c239dcfac0`, from a scratch copy of `studio/`: **62/62 pass**.
* **Mutation, the I-2 guard removed** (`if false && …` at `staging-wall-user.sh:305`): "SE-4b break M2 pass …" fails, so the new test catches it.
* **Mutation, the address check removed** (`:259`): no committed test fails. That check came from round-1 Nit 3, which is not blocking, so this is not a finding. The actor-id check (`:258`) does have its own test (`estate-actor`).

## Round-1 Important findings
* **I-1, a malformed entry: fixed.** `:261-264` refuses an entry that is there but not three strings `{email, password, totpKey}`. The refusal comes before `get_ready`, before any task, and before any password or secret write. It prints a FAIL with "nothing changed (the tech lead decides)", like the wall's guard. The test `estate-partial` covers a partial object and a string entry. It checks: no task for either person, no password file, both entries kept byte for byte, and user-T still made. An entry of `false` or `null` still counts as absent and is merged over; nothing is lost that way. This fixes the root cause.
* **I-2, a later write counted as lost: fixed.** `:304-306` ports the wall's R4-I1 check (`.estate[$a]? == $w[0]` counts as written on tries 2 and 3). The test `estate-late` checks exit 0, no "key is lost", the fresh sign-in passed, and both the later edit and all three people are kept. My mutation shows the test needs the guard. This fixes the root cause.
* **I-3, exit 4 resets the password: open.** The code is unchanged. The PR body (Questions for the tech lead, item 1) asks the tech lead to accept the gap and gives a reason: staging-only Sample people, the job never touches an entry that is in the secret, and `wall` does the same today. I would accept that reason. But it departs from a rule the Lead approved in the concept (challenge M2, §3 (c)). So under `REVIEW.md` §5 it is resolved only when the tech lead writes it down: either a one-line acceptance, or a new SE-4a row for a separate exit code.
* **I-4, break B1 untested for estate: fixed.** `estate-put-refused` checks a refused write: exit 1, no `run-task`, no `register-task-definition`, no `admin-set-user-password`, and no `estate` in the secret. The third run now also rules out `register-task-definition`.

## Round-1 Nits
* Nit 2 is fixed (`:247`).
* Nit 3 is fixed (`:257-259`); only the actor-id half is tested.
* Nit 1 is left for SE-4c. The PR body names the fix (`^WARN  (wall|leaver|estate)[-:]`).

## Verdict
This is round 2, so the verdict is Approve or Block (`REVIEW.md` §6). I-3 is still open on a risky PR, so it is a **Block**, and the tech lead decides. The only thing needed is the tech lead's written line on I-3: accept the PR body's reason, or ask SE-4a for a new exit code. With that line recorded on this head, nothing else stands in the way of Approve, and the diff needs no new round.

Reviewer: Block c239dcfac097c579920b740e78557ab8f5a23e3b

---

# Round 3 (diff only: `git diff d3d811d327..f11b44749d`)

0 Important, 0 Nit, 0 Pre-existing. I-3 is resolved. Nothing new is raised.

**Head reviewed:** `f11b44749d4008e6bb5480c1bfd8b00693171915`. It came after round 2's Block, at the tech lead's request as relayed by the coordinator ("as Lead 7 asked").

**Round permission (`REVIEW.md` §6):** I found no `Lead allows round 3:` line in this PR's records (`pr-body.md`, `pr-comments.md`). This verdict counts as round 3 only once Lead 7's line is on the PR. Until then it is recorded, not posted.

**After this head:** the branch has since moved to `1c9f4e3bff`. That commit changes one line of `pr-body.md` only (Nit 1, now fixed in SE-4c's proposed file). It touches no code or test, so this verdict covers the code on it.

## What I ran
* The committed test at `f11b44749d`, taken with `git show` into a scratch copy of `studio/`: **63/63 pass**.
* **Mutation:** both guards put back to line-by-line `printf | grep -qE "$RE"`. Only "SE-4b break r2-m1 fail …" fails (62/63), as the PR says.

## The diff
* **The guards (`tools/staging-wall-user.sh:252`, `:260-261`)** now read `[[ $actor =~ $ID_RE ]]` and `[[ $email =~ $ADDR_RE ]]`, with the patterns in variables.
  * The right-hand side is unquoted, so it is a regular expression.
  * Bash's `=~` matches the whole value: `^` and `$` do not stop at a line break.
  * This is the documented bash 3.2-safe form; a literal pattern on the right-hand side behaves differently between 3.1 and 3.2.
  * It fixes the root cause of the breaker's r2-m1: the check now covers the whole value, not each line.
* **The test `estate-newline` (`tests/check_staging_wall_user_job.ts:469-475`)** gives user-R an actor id with a line break, one of whose lines passes the pattern. It gives user-O an address with a line break and a `"`. It asserts a FAIL for each, no task for either, and one task for user-T. The mutation above shows the test needs the fix.
* **I-3 (exit 4 resets the password): resolved.** The PR body's "Known gaps" records Lead 7's acceptance as SE-4-EXIT4: scoped to staging-only Sample people, never a real person, never production, with a follow-up row. That is the one-line reason `REVIEW.md` §5 asks for, and I accept it. The wall and leaver behaviour stays the round-1 Pre-existing entry.
* **The PR body:** the "Done when" line, the result count and the mutation line match what I ran.

## Verdict
Every round-1 Important finding is now fixed (I-1, I-2, I-4) or resolved with a recorded reason (I-3).

Reviewer: Approve f11b44749d4008e6bb5480c1bfd8b00693171915

---

# Round 4 (diff only: `git diff 456744b398..7aada40067`, the founder's P-1022)

0 Important, 0 Nit, 0 Pre-existing.

- **Head reviewed:** `7aada400677cd051a8df3418e2db83b3435ef4da`. This is a push after Approve. Under `REVIEW.md` §6 it gets a diff-only review and needs the tech lead's round line (see "Round permission" at the end).
- **The decision, as relayed by the coordinator:** P-1022 (the founder, 14 Dec: yes). Agents generate and keep every Sample staging password in `xr/staging/SMOKE_STAFF_TOTP`. Nobody types one, and none appears in chat, logs, PR text or files. A job reads the secret only inside itself (P-1003, `DECISIONS.md:245`).

## The diff
- **`deploy/RUNBOOK-deploy.md:60`:** the sentence "To sign in as one of them, read `estate.<actor id>` in the AWS console … add its `totpKey` to an authenticator app" is gone. It now says nobody reads or types these passwords or keys. The job generates each one, keeps it only in the secret and reads it only inside itself. Its rerun check (and SE-4d's proof) is the real sign-in. This matches P-1022 and P-1003.
  - The rest of the paragraph is unchanged: the terms acceptances note and the open-session note (challenge m2 and m5).
- **`tools/staging-wall-user.sh:50`:** a header comment only ("the founder's open session" becomes "any open session"). No code changed.
- **`pr-body.md`:** the summary sentence is updated, and a "P-1022" section is added. Both describe the diff correctly.
- **Tests:** `tests/check_staging_wall_user_job.ts` is not in this diff. The only script change is inside a `#` comment, so the earlier result (63/63 at `f11b44749d`) carries over. I did not rerun it for a comment-only change.

## The whole branch: does anything have a person read or type an estate password? No.
I searched the branch's versions of the script, test, runbook and PR body for "console", "authenticator app", "to sign in as", "read `estate`" and "type".
- **Script:** the only "console" is the ECS console for a long-running task (`:221`), which involves no secret. The only "authenticator app" is the wall/leaver PASS line (`:426`), which says the job itself set it up. The estate path:
  - generates each password (`openssl rand`);
  - masks it and the key in GitHub (`mask`);
  - writes them only to the secret file inputs, which are deleted at once;
  - prints none: the test's `clean()` checks the mixed run's output against every password, key and token, and so did the breaker.
- **Test:** no instruction for a person.
- **Runbook:** the estate paragraph now forbids reading or typing these passwords and keys (above).
- **PR body:** `:73` mentions the removed sentence only to record that it was removed.

## Questions for the tech lead (left-out work, P-582; outside this diff, so not findings)
1. **`DECISIONS.md` has no P-1022 row yet.** The PR body and the runbook cite it. The Lead records the row.
2. **Two older runbook paragraphs predate this PR.** The smoke user (`RUNBOOK-deploy.md:44`) and the wall user (`:50`) still describe a person setting up an authenticator app and keeping the key Cognito shows. If P-1022 ("every Sample staging password") covers those two users, a later row should update these paragraphs or retire them.

## Round permission
This push after Approve is round 4. Under `REVIEW.md` §6 the verdict below counts only with the tech lead's written round line on the PR, or as a fresh reviewer's `Fresh reviewer:` line. Until then it is recorded, not posted.

Reviewer: Approve 7aada400677cd051a8df3418e2db83b3435ef4da

---

# Round 5 (diff only: `git diff f7f20cec46..4fca9fe95e`, Lead 8's answers to round-4 questions 1 and 2)

0 Important, 0 Nit, 0 Pre-existing.

Head reviewed: `4fca9fe95e84f5cf7fa1ecb2815f022d9dee22c7`. The diff touches `deploy/RUNBOOK-deploy.md` §2 and the PR body only. No script or test changes.

Round-4 question 1 (P-1022 had no `DECISIONS.md` row): Lead 8 says it is recorded in #6986. Question 2 (the smoke and wall paragraphs): done in this PR, at Lead 8's request.

## Every fact other steps and tests rely on is kept
| Fact | Where it is now | Who relies on it |
|---|---|---|
| Secret name `xr/staging/SMOKE_STAFF_TOTP`, ca-central-1 | `RUNBOOK-deploy.md:44` | `deploy-smoke.sh`, the job |
| Smoke shape `{"email","password","totpKey"}` | `:44` | `deploy-smoke.sh` check 6 |
| `SmokeStaffRead` (staging deploy role only, after `xr-deploy-access` is redeployed, §1) | `:44`, `:50` | the deploy workflow |
| Wall shape `{… "wall": {"email","password","totpKey"}}` in the same secret | `:50` | `check_sec1_walls_smoke.ts:217` reads it |
| The SKIP until the secret exists | `:48` | `deploy-smoke.sh:198` |
| The S8 exception (PF-8s secrets live check) for the tech lead | `:48` | the S8 check |
| Code once per 30 seconds; `SMOKE_INSECURE=1` caution | `:48` | the smoke test |
| "No hand edits while a dispatch runs" | `:53` (unchanged) | the job's known limit |

- `tests/check_sec1_walls_smoke.ts`, run here at `4fca9fe95e`: **31/31 pass**, including "SEC-1 runbook: … its \"wall\" field".
- The `RUNBOOK-deploy.md §2` pointers in `deploy-smoke.sh:198` ("make the smoke staff user") and `:347` (the `"wall"` field) still land on the right paragraphs. `:198` now leads to "the tech lead names a job", which is correct under P-1022.

## No remaining text has a person type or keep a staging password
I searched the whole runbook for "password", "keep the key", "totpKey", "create-secret", "put-secret-value", "smoke-staff.json", "wall.json", "by hand" and "type".
- Every staging-secret hit now either describes the job doing it, or says the hand steps are retired and are in git history:
  - smoke user: `:45-46`;
  - wall user: `:50-51`;
  - estate: `:57`.
- The remaining "by hand" lines (`:28`, `:67`, `:84`, `:95`, `:96`) are deploys, rollbacks and task-definition cleanup with AWS credentials. None of them involves a staging sign-in password.

## The job guard wording is true to the script
- **The runbook (`:51`) says** the job merges the `"wall"` field "with its own guard (the smoke user's fields kept, never the smoke user's email, a wall already there left as it is; `SmokeStaffWrite`)".
- **The script does all three.** Its merge in `tools/staging-wall-user.sh` (step 5) is `select(has($f) | not) | . + {($f): $w[0]} | select(… (.[$f].email|ascii_downcase) != (.email|ascii_downcase))`:
  - `. + {…}` keeps the other fields;
  - the last `select` refuses the smoke user's email (step 1 also refuses it up front);
  - `select(has($f) | not)`, together with the rerun path that exits before any change, leaves a wall already there as it is.
  - The write goes through `put_checked`, with the R4-I1 "landed and kept" check.
- **The old wording** ("with the guard above") pointed at the removed hand command. Its guard was the same select minus the has-check, so the new wording is accurate and not weaker.

## Round permission
This is a push after Approve: round 5. As in rounds 3 and 4, the verdict counts only with the tech lead's written round line on the PR, or as a fresh reviewer's `Fresh reviewer:` line (`REVIEW.md` §6). Until then it is recorded, not posted.

Reviewer: Approve 4fca9fe95e84f5cf7fa1ecb2815f022d9dee22c7
