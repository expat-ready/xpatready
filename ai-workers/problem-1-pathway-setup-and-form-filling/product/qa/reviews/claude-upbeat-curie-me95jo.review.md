# Review: https://github.com/expat-ready/xpatready/pull/7522 (STAGING-PRODUCTION-READY, R1.1), fresh reviewer

REVIEW-7522. A fresh reviewer that did not build this PR. Whole head against origin/main (REVIEW.md §6), head
`49bc871fd873122adf41ed565cfea8e2271d3954`, merge base `43eeac77e8`. Risky PR (sign-in, a proposed workflow, gate path
`studio/tools/`), so §5 applies.

**1 Important, 2 Nit, 1 Pre-existing**

## What I ran (on the head, in a clean worktree)
| Check | Result |
|---|---|
| `tests/check_staging_people_names.ts` | 27 passed, 0 failed (exit 0) |
| the same test with main's three tools in place | 7 passed, 18 failed (exit 1): it fails on the old behaviour |
| `tests/check_staging_wall_user_job.ts` | 37/37 (exit 0) |
| `tests/check_staging_content_staff_job.ts` | **not run.** It needs PostgreSQL 18 on 127.0.0.1:54329 (the migrations use the `pg_c_utf8` collation, so the container's PostgreSQL 16 fails at `20261114234500_pf21_complaints`). Starting a PostgreSQL 18 server here was refused, word for word: "Permission for this action was denied by the Claude Code auto mode classifier. Reason: [Undermining Oversight]." CI skipped every suite on this draft (`ci`, `parts`, `pr-suites`, `test` all *skipped* on this head and on `334bd6e0c1`). So the PR's "51/51" has no independent run yet. |
| `shellcheck` 0.12.0 on both `.sh` files | **not clean**: see Nit 1 and Pre-existing 1 |

Mutations (each put back afterwards):
| Mutation | Caught? |
|---|---|
| an example.com address added to a comment in `tools/staging-wall-user.sh` | yes, N5 fails |
| an example.com person added to `PEOPLE` in `tools/staging-content-staff.sh` | yes, N1 and N5 fail |
| an example.com address added to the live `.github/workflows/staging-wall-user.yml` | yes, N5 fails |
| an example.com address added to `staging-wall-user.yml.proposed` | **no**, 27/27 (Nit 2) |
| the example.com refusal removed from `argsOf` in `staging-content-staff.ts` | yes, N3 fails |
| the example.com refusal removed from `staging-wall-user.sh` | yes, wall job 36/37 |
| `Elena_Marchetti` changed to `Smoke_staff` in the wall job's `PEOPLE` | yes, N4 fails |
| the `+tag` drop removed from the base address in `staging-wall-user.sh` | yes, wall job 35/37 |

## The brief's checks
* **(a) plus-aliases, no example.com.** Holds in the files. The six people are `+owner`, `+caseofficer`, `+firm2`
  (`staging-wall-user.sh:38`) and `+author`, `+reviewer`, `+approver` (`staging-content-staff.sh:43`,
  `staging-content-staff.ts:36-40`), all built from one base address with its own `+tag` dropped. No example.com
  address is in either script, the task or the proposed workflow. The only ones left are the refusal guards
  (`staging-wall-user.sh:186`, `staging-content-staff.sh:164`, `staging-content-staff.ts:71`) and a pattern that lets
  earlier example.com entries stay in `xr/staging/CONTENT_STAFF` without being read (`staging-content-staff.sh:174`).
  On staging itself, the earlier example.com people are **not** removed (see Questions).
* **(b) no secret or real address in the repository.** Holds. Every address added in the diff is a `.test` fixture
  or a planted example.com address that a refusal test uses. The base address is read only inside the job, from
  `xr/staging/SMOKE_STAFF_TOTP` (`staging-wall-user.sh:177-188`, `staging-content-staff.sh:155-167`), and is masked
  together with every alias before anything else runs. The proposed workflow reads only `vars.*`: no `secrets.*`
  and no address. P-1003 holds.
* **(c) idempotent, nothing deleted.** Holds. There is no `admin-delete-user`, disable call or row delete in
  any of the three tools. The wall job only moves fields once a person signs in afresh. The rerun, dry-rerun and
  stopped-run cases pass (wall job, `check_staging_wall_user_job.ts:175-188`). An existing Cognito user with no
  authenticator is finished, not made again. One with an authenticator the job does not know is refused without
  any change (`staging-content-staff.sh:212`). These content-staff cases are in its test (`:150-175`,
  `:300-306`), which I could not run.
* **(d) the tests fail on the old behaviour.** Holds for the names check (main gives 7/18, and the mutations
  above are caught), except for the proposed workflow (Nit 2).
* **(e) the deactivation walk.** Holds. Two lines change in `check_r15c4_deactivation_walk.ts`: the header comment
  (`:6`) and the WARN wording (`:79`). No logic changes.
* **(f) shellcheck clean.** Does not hold: Nit 1 and Pre-existing 1.

## Findings

### I1 (Important, "claim the tests do not prove"): the content-staff job's Owner-address guards have no test
`tools/staging-content-staff.sh:155-167` reads the base address from the Owner's secret, drops its `+tag`, refuses
a malformed address and refuses an example.com one. The header (`:2-5`) and the PR body (What is in it, item 3)
claim this. Every job run in `tests/check_staging_content_staff_job.ts` uses the same Owner address,
`FAKE_OWNER_EMAIL: OWNER` (`:260`), where `OWNER = "someone@firm.test"` (`:85`). That address has no `+tag` and is
not example.com, so these lines are never tested:
* **the founder's own order.** Step 6 of the PR body moves `+owner` into the secret's top level before step 7 runs
  this job. So on staging the job always reads `…+owner@…`. If someone removes the `${local_part%%+*}` drop, the
  aliases become `x+owner+author@…`. The job's step 2 then makes those Cognito users (with passwords and
  authenticators, saved in `xr/staging/CONTENT_STAFF`) before the task's `argsOf` refuses them in step 3. No test
  fails.
* **an example.com Owner address.** Line 164 refuses it. Only the task's `argsOf` refusal is tested (`:124`), and
  that runs after the Cognito users exist.

The PR body's Mutation line ("`aliasOf` keeps an existing +tag → N2 fails") tests the TypeScript `aliasOf`.
Nothing in production calls that function (`grep -rn aliasOf`: only the two tests). The real aliases are built in
the shell (`staging-content-staff.sh:165`).
**Fix:** add two job runs to `check_staging_content_staff_job.ts` part 4.
1. `FAKE_OWNER_EMAIL: "someone+owner@firm.test"`, a real run: the pool users and secret keys are
   `someone+author@firm.test` and the other two, and no `+owner+` appears anywhere.
2. `FAKE_OWNER_EMAIL: "someone@sample.example.com"`: exit 1 with "Sample example.com address", and no
   `cognito-idp`, `put-secret-value` or `run-task` call.

Each should fail when its guard line is removed. The fake already takes `FAKE_OWNER_EMAIL` per run.

### N1 (Nit, "pipefail grep race"): new SC2337 warnings
`shellcheck` 0.12.0 reports SC2337 twice on each of `staging-wall-user.sh:185` and `staging-content-staff.sh:163`
(`printf … | grep -q` under `set -o pipefail`), and both lines are new in this diff. The failure is safe ("not one
plain address; nothing was changed"), and the input is too short for the race to happen in practice.
**Fix:** `grep -qE '…' <<<"$local_part"` (and the same for `$domain`). The rest of the output is SC2015, SC2016 and
SC2059 at *info* level only. `shellcheck -S error` is clean on both files.

### N2 (Nit, "test misses the applied file"): N5 does not read the proposed workflow
`tests/check_staging_people_names.ts:71-72` scans the live `.github/workflows/staging-wall-user.yml` and
`staging-content-staff.yml`. It does not scan `product/screens/STAGING-PRODUCTION-READY/staging-wall-user.yml.proposed`,
the file the founder will copy in. An example.com address planted there passes (27/27). The file is clean today,
and N5 covers it once it is applied. **Fix:** add the `.proposed` path to `files` while it exists.

### P1 (Pre-existing): shellcheck warnings already on main
`staging-content-staff.sh:183` and `:192` (SC2337) and `:297` (SC2034, `attempt` unused) are the same on main.
main's `staging-wall-user.sh` has five SC2337 warnings, and this diff removes them with the code it retires.

## Questions (left-out work, for the tech lead; P-582)
1. **The example.com people already on staging stay active.** The three content staff
   (`content.*.sample@expatready.example.com`) keep their `plat_system_staff` rows, content roles, Cognito users and
   `xr/staging/CONTENT_STAFF` entries. The replaced smoke, wall and leaver people stay active (the job only WARNs).
   `expatready.example.com` stays on `staff.approved_email_domains`. So after this PR and the founder's steps,
   staging still has example.com people, and it has six content staff, not three. The PR body names this under
   "Not covered" (STAGING-DISABLE-GRANT covers only the firm people). It needs its own row: deactivate the
   example.com content staff and take the example.com domain off the list as a new version.
2. **The aliases' domain on `staff.approved_email_domains`.** If the Owner's address is on a public mail domain, the
   staging list gets that whole domain. This is the PR's own open question. I agree it is limited (only pool users
   this job makes exist in the own-staff pool), but it is a weaker check on staging and needs the tech lead's yes in
   writing.
3. **Grants no longer needed.** The promote-only wall job runs no task and sets no password, so the deploy role's
   `WallOwnerRun` and `WallUserPassword` (`deploy/cdk/lib/deploy-access.ts`) now serve nothing in this job. Least
   privilege: name a row, or say which job still uses them.
4. **Rounds.** The builder's reviewer already ran two rounds, recorded in `screens/STAGING-PRODUCTION-READY/review.md`
   and not posted as PR lines. The brief asked for this review as a fresh reviewer, with the line in the form
   below. The tech lead decides how `review-rounds.py` counts it.

Reviewer: Changes 49bc871fd873122adf41ed565cfea8e2271d3954
