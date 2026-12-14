Title: tooling: SE-4b — staging-wall-user.sh WALL_KIND=estate: a sign-in for each seeded Sample firm staff member, merged per person (R1.80, R1.5)

**What and why.** This is backlog row SE-4, part b. The concept is `product/screens/SE-4/concept.md` (#6901), approved by the Lead at 9f8ebb2a48. It gives staging's Sample estate real sign-ins. The existing job, `tools/staging-wall-user.sh`, gets a third kind, `estate`. There is no second job, no new grant and no new task family.

For each user of `sample-firm` in `samples/firms.json` (the seed's own file, read with `jq`), the job does this:
1. **Rerun check:** if the secret's `"estate".<actor id>` signs in, and GET `me` names `sample-firm` and exactly the file's roles, nothing changes.
2. **Attach task:** otherwise it runs one task, `tools/staging-member.ts --attach-in-task --actor <id>` (SE-4a). The exit codes are 0 bound, 2 refused, 3 missing on staging, 4 bound earlier.
3. **Steps 3 to 5 for that person:** the job sets the password (AdminSetUserPassword) and sets up the authenticator through our own doors. It merges `"estate": {"<actor id>": {...}}` at once, as a nested merge that keeps every other field and person. Then it signs in fresh and checks the person's roles (BR-6).

The run treats outcomes per person:
* A person missing on staging is a WARN.
* A refusal or a roles mismatch is a FAIL for that person. The job goes on to the next person and ends with exit 1.
* A run that stops keeps the people already done, and a rerun finishes the rest.
* The write proof and the task definition copy happen only before the first person who needs making (break B1). So a rerun where everyone already signs in writes nothing and starts no task.
* Each person keeps their own authenticator-code step file, because Cognito takes a code only once per user.

`WALL_FIRM` and `WALL_EMAIL` are refused with `estate`. A file person whose address is the secret's smoke, wall or leaver user is never made. The task's two shared steps (the stack lookup and the task run) are now the functions `prepare_task` and `run_task`, which all three kinds use. `wall` and `leaver` are unchanged, and their 41 cases still pass. The runbook gets one paragraph covering the Sample terms acceptances, that a rerun ends an open session, and that nobody reads or types these passwords (P-1022).

**Plan.** Done in this order: read the concept (§3 a and c, §5), move the shared task steps into functions, write the estate block, write the tests (a multi-person fake door; the fake `aws` keeps exit codes and passwords per actor), run them, run a mutation, then the reviewer and the breaker.

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (SE-4, estate, staging sign-in), the open PRs (including SE-4a on branch claude/runtime-se4a-attach), main's tools/ and qa/BUGS.md. Found SE-4's concept (#6901) and SE-4a, the task this job runs. Otherwise none.
Waits on: SE-4a (the `--attach-in-task` it calls) merged, then deployed to staging before SE-4d's real run. This PR's test fakes the task, so it does not build on SE-4a's code. SE-4c (the workflow's `estate` kind) is the founder's.

**Done when**
* `tests/check_staging_wall_user_job.ts` section 6 runs with the fake `aws` and the fake doors:
  * **Dry run:** exit 0, one DRY RUN line per person with its roles, and one attach task per person with `--dry-run`, its actor and the stack's pool. Nothing is written, and there is one task definition copy (pass).
  * **`WALL_FIRM` or `WALL_EMAIL` with `estate`:** exit 2 before any call (fail).
  * **A mixed real run:** user-R is made. user-O is a WARN (task exit 3) with nothing written. user-T is merged but is a FAIL on its roles (BR-6). Exit 1. The merge keeps the smoke fields, the wall and the other person, and the terms are accepted (pass and fail).
  * **A rerun:** finishes the rest. Only user-O's task runs, and the earlier entries are unchanged (pass).
  * **A third run:** changes nothing. No task, no password and no secret write (BR-4, pass).
  * **Refused tasks:** each is a FAIL, and no person is written (fail).
  * **A file person who is the smoke user:** never made (fail).
  * **A partial or malformed `"estate".<actor>` entry:** a FAIL for that person with nothing changed (no task, no password set, the entry kept); the others go on (break M1, fail).
  * **Another write lands just after a person's merge and keeps it:** counted as written; the fresh sign-in and the roles check still run; exit 0 (break M2, pass).
  * **The secret write is refused:** the estate run stops before any task, task definition copy or password (review I-4, fail).
  * **An actor id longer than 17 characters:** a FAIL for that person only, no task for it (break m2, fail).
  * **An actor id or address holding a line break:** a FAIL for that person, no task for it (break r2-m1, fail).
  * **No secrets printed:** no password, key or token in the output.
  * **Stack:** every CloudFormation call names `xr-staging`.
* Result: 63/63 pass, including every `wall` and `leaver` case.

Stop after 3 tries on the same test, then ask the tech lead.

Mutation: drop the roles comparison after the fresh sign-in (`[ "$have" = "$want" ]`) → "SE-4b pass and fail in one run … user-T … FAIL on its roles (BR-6)" fails (57/58).
Mutations after round 1, each caught by its own test only (61/62): the malformed-entry refusal removed (break M1); the "landed and kept" check in the merge loop removed (break M2); the actor id check loosened (break m2). After round 2: the whole-value checks put back to line-by-line `grep` → the line-break test fails (62/63).
Explainer: none (a staging job; nothing a person sees in the app)

**Checks.**
* `run-suites.sh --changed origin/main..HEAD` exits 1, from one suite I did not change: `check_launch_options.ts` S4 (pre-existing on main). It names two qa scripts already on main, `tests/qa/check_qa_client_link_explore_1213.ts` and `tests/qa/qa_cl_stale.ts`, which write their own /opt/pw-browsers rule. Nothing in this diff mentions it.
* Every other selected suite passes, including `check_staging_wall_user_job.ts` 58/58 (62/62 after round 1, 63/63 after the r2-m1 fix), `check_staging_wall_owner.ts` 23/23 and `check_sec1_walls_smoke.ts` 31/31.
* `graph.mjs --check` exit 0. `count-any --against origin/main`: 413, the same as the base.
**On the demo:** nothing. This is a staging job.
**Cost:** US$0. Live AI off. On staging: one Fargate task per person of a few minutes (Sample sizes), plus GitHub minutes.
**Breaker:** yes (sign-in, secrets). Its report is `qa/reviews/claude-runtime-se4b-estate.break-report.md`.
**Size:** about 310 lines, under the concept's 700-line split rule (Lead condition 2), so there is no 4b-1 and 4b-2.
Docs read: none (no new library API: bash, jq and the aws CLI calls the job already makes)

**Review round 1 (15b89bd410): reviewer Changes (4 Important, 3 Nit), breaker Changes (2 Major, 4 Minor).**
* Review I-1 = break M1 (a malformed entry reset a password and lost its key): fixed. The entry is a FAIL "nothing changed" before any task, as the wall's own guard does. Test added.
* Review I-2 = break M2 (the merge retry lost the wall's R4-I1 guard): fixed. On tries 2 and 3, `.estate[$a] == this run's entry` counts as written. Test added (the wall's `late-merge`, for estate).
* Review I-3 = break m1 (exit 4 always resets the password): **not fixed, a question for the tech lead (below).**
* Review I-4 (break B1 untested for estate): fixed. A refused-write case was added, and the third run now also checks there is no `register-task-definition`.
* Nit 3 = break m2 and m3: fixed. The actor id must be 1-17 letters, digits, `-` or `_` (the task's started-by is 36 at most), and the address must be a plain one. Each is a per-person FAIL, never the job's end.
* Nit 2: the write-proof message now names both causes (another write landed, or the grant is missing).
* Nit 1 = break m4: the proposed SE-4c workflow greps `^WARN  (wall|leaver|estate):`, but this job prints `WARN  estate-<actor>:`. That grep is in `staging-wall-user.yml.proposed` (SE-4c, the founder's): since fixed in the proposed file on #6901 (d21366047a): a separate line matches `^WARN  estate-[A-Za-z0-9_-]+:` and warns with the count. The Lead's SE-4c PR copies it (a runtime copy does not change workflow files, P-314). Not changed here.
* Pre-existing (review): `wall` and `leaver` also reset the password on any exit 4. Not changed.

**Review round 2 (c239dcfac0): reviewer Block, only for I-3 (the question below; it accepts the reason given); breaker Approve.**
* Breaker r2-m1 (Minor): fixed on this branch, as the tech lead asked. The id and address guards now use `[[ $value =~ $RE ]]`, which matches the whole value, in place of line-by-line `grep`. A test with a line break in both an actor id and an address was added.

**P-1022 (the founder, 14 Dec: yes), checked on this branch.** Agents generate and keep every Sample staging password in `xr/staging/SMOKE_STAFF_TOTP`. Nobody types one, and none appears in chat, logs, PR text or files (P-1003).
* The job already matches: it generates each password, masks it, writes it only to the secret, and prints none (the "No secrets printed" case).
* The runbook paragraph did not match. It told a person to read `estate.<actor id>` in the AWS console and add the key to an app. That sentence now says nobody reads or types them: the job's rerun check is the real sign-in.
* The script's header comment no longer says "the founder's open session".
* **The smoke and wall user paragraphs (`RUNBOOK-deploy.md` §2, formerly :44 and :50), at Lead 8's request on this PR (not a new row):** both described a person setting a password and keeping the authenticator key by hand.
  * Those hand steps (`smoke-staff.json`, `create-secret`, `wall.json`, the CloudShell merge) are retired and are in git history.
  * The smoke user's paragraph now cites P-1022 (#6986): a remake goes through a job the tech lead names, never by hand.
  * The wall user's paragraph points to its job. The job paragraph's "with the guard above" (which was in the removed hand command) now names the job's own guard.
  * Every fact other steps rely on is kept: the secret, its fields, `SmokeStaffRead`, the SKIP and the S8 exception.
  * `check_sec1_walls_smoke.ts` (which reads the runbook's `"wall"` shape) passes 31/31.

**Known gaps**
* **SE-4-EXIT4:** exit 4 (bound earlier, not in the secret) resets that person's password, though concept §3 (c) allows that only for someone who never signed in. SE-4a's exit 4 cannot tell. The tech lead (Lead 7) accepted this as a recorded gap, scoped to staging-only Sample people: never a real person, never production. The follow-up row is SE-4-EXIT4. `wall` and `leaver` do the same today (pre-existing).

**Questions for the tech lead:** none open. Answered (Lead 7): 1. Exit 4 (bound earlier, not in the secret) resets the password. Concept §3 (c), from challenge M2, allows that only if the person never signed in. SE-4a's exit 4 cannot tell, so I can't keep that rule here. Recommendation: accept it for the Sample estate (staging-only Sample people; the job never touches an entry that is in the secret, and `wall` does the same today), and record it as a gap. Otherwise SE-4a would need another exit code, which is a new SE-4a PR. **Answer:** accepted as the recorded gap SE-4-EXIT4 (above).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKox9xLowtcvVSQHmVKp
