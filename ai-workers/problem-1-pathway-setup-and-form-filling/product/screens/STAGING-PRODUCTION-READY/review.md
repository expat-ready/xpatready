# Review: STAGING-PRODUCTION-READY (PR #7522, branch claude/upbeat-curie-me95jo), round 1

**0 Important, 2 Nit, 0 Pre-existing**

Reviewed head `20aac0bd1835de76c9dc34cebb9dc6ad3fd4ad17` against origin/main (`git diff origin/main...HEAD`). This is a fresh
reviewer context that did not build it. The builder pushed three commits while this review ran: `5384a42d4b` (workflow
back to main's version, kind-`people` version proposed), `6b27d6b7c0` (the break pass's fixes B1, B2, S1–S3) and `20aac0bd18` (PR body only).
I started on `ff2904118f`. The one Important I found there (below) is fixed in `6b27d6b7c0`, so this review covers the current head.
This is staging tooling, not a screen. The screen-review parts that need a UI (D1–D20, the BIC table, the graph, 1024 px and 200 % zoom)
do not apply. Risky PR (sign-in, a secret write, a proposed CI workflow): REVIEW.md §5 applies. No Important is open.

## What was checked
* `tools/staging-wall-user.sh`: promote-only. It runs no task, sets no admin password and accepts no terms. A field is replaced only after a fresh
  sign-in through our own two sign-in steps (password, then code) and GET /api/platform/me, which must show the alias, the Film 1 name, the firm relation
  and agent/staff:manage, plus GET me/terms with nothing pending.
* jq paths: the top level (`""` → `.`) and the nested fields (`.leaver`, `.wall`, `.people.<suffix>`) are right in `creds`, `signs_in`,
  the done-already test, `had` and the end count. The top-level promotion now merges only `{email, password, totpKey}`
  (B1). Extra keys on a staged entry cannot overwrite `leaver` or `wall`.
* Secret write: `write_secret` now selects only while `people.<suffix>` still equals the checked entry, using `--slurpfile`, which keeps it off argv
  (B2). The field is read back after the write.
* **Round-1 Important, fixed in 6b27d6b7c0 (root cause, not symptom).** At `ff2904118f`, `write_secret` used the staged entry from a
  fresh read, `$o.people[$s]`. If `put_checked` returned 3 after its own write had landed (for example the confirm read
  `get-secret-value --query VersionId` failed once, `staging-wall-user.sh:139-140`), the retry read the promoted secret. It then wrote
  `"leaver": null` and printed PASS. I reproduced this with the test's fake `aws`, failing the second put's confirm read once. Result: exit 0, every line PASS,
  `"leaver":null`, and the Case officer's password and authenticator key gone from the secret. Bug class: stale read (A622), data loss on retry.
  At head the same reproduction gives exit 1, `leaver` holds Jordan Reyes, `people.firm2` stays staged, and the rerun exits 0
  with all three in place. No data is lost.
* Only some people staged: the Owner must come first (exit 1 if it is not staged). Each other person not staged gets a WARN and keeps its field. The end
  line now says "N of 3 fields hold their Film 1 person" (S3), so a partial run no longer claims to be done.
* The old smoke user, leaver and wall leave the secret (test 2 checks this for all three passwords). Each gets a WARN naming STAGING-DISABLE-GRANT.
* Printing: no line holds an address, password, key, code or token. Tests 1, 2 and 5 S1 cover this with an address regex. A newline or any other
  character in the top-level email is refused before `::add-mask::` (S1). Only whole addresses are masked, never a short part.
  `aws.err` is reduced to the exception name. Bearer, password and code go through files (`-H @file`, `--data-binary @file`).
* Consistency with readers of the same secret: `deploy-smoke.sh` (lines 205-214) reads the top level and `.wall`, which keep the same keys.
  `check_r15c4_deactivation_walk.ts` reads `.leaver` and refuses a leaver that is the smoke user or not a Case officer only (line 144).
  `staging-walk.yml` and `load-sec3.yml` read the top level. An extra `people` key does not break any of these jq or JSON reads.
* `staging-content-staff.sh`/`.ts`: aliases are taken from the Owner's address with any `+tag` dropped. example.com is refused in the job (sh line 162)
  and in the task (`argsOf`). Two base addresses are refused. Task lines name only `+suffix (role word)`. The domain is added to
  `staff.approved_email_domains` under the registry lock, as on main. The job uses the same deploy role, which holds SmokeStaffRead
  (`deploy-access.ts:100`).
* AGENTS.md rule 4 (Sample labels) and rule 5 (no personal names): tests use only `someone@firm.test` (reserved TLD). The PR body and code hold no real address.
  The Film 1 names come from `samples/firms.json` (fictional, used through D3).
* The workflow: at head, `.github/workflows/staging-wall-user.yml` is main's version (P-314: pipeline files belong to the founder). The kind-`people` file is
  proposed in `screens/STAGING-PRODUCTION-READY/staging-wall-user.yml.proposed`, and the PR body's step 2 places it before any run. If it
  is skipped, kind `wall`/`leaver` reaches the script, which exits 2 before any AWS call. That fails safe.

## Tests run (at head unless noted; from `prototype/studio`)
| Test | Result |
|---|---|
| `tests/check_staging_wall_user_job.ts` | 36/36 (29/29 at ff2904118f) |
| `tests/check_staging_people_names.ts` | 27 passed, 0 failed |
| `tests/check_staging_content_staff_job.ts` (Postgres :54329) | 51/51. My first run failed 1 case with a bash "syntax error" because the builder's commit rewrote `staging-content-staff.sh` while it ran (bash reads scripts as it goes). The rerun on the new file passed. |
| My reproduction (confirm read fails once after the 2nd put) | ff2904118f: `leaver:null`, exit 0. Head: field kept, exit 1, rerun completes. |

I did not re-run "fails on main" for `check_staging_people_names.ts`: on main, `CONTENT_STAFF` has no `suffix` and the script has no `PEOPLE`
line, so N1 and N4 fail by construction.

## Findings
1. **Nit** `tools/staging-wall-user.sh:238`, false failure message. If the write landed but `put_checked` returned 3 (a failed confirm
   read), the retries refuse because the entry is gone, and the job prints "the person there stays in place", although the field was replaced.
   The replaced person's STAGING-DISABLE-GRANT WARN is also skipped. Fix: before `die`, read the secret again. If the field already holds the checked
   entry, print PASS and the WARN, then continue.
2. **Nit** `tools/staging-wall-user.sh:203`, check weaker than the consumer. The Case officer is checked only for being on the Owner's firm. If the founder gives
   Jordan Reyes an Owner or Admin role by mistake, the job promotes him, and the walk then refuses him as the leaver
   (`check_r15c4_deactivation_walk.ts:144`, report-only WARN), so the deactivation step stops being proved. Fix: in the `caseofficer` branch,
   also require `mgr = 0`, or better, GET me's `roles` equal to the Case officer role alone.

## Questions (left-out work, REVIEW.md §1)
* The old Sample smoke user, leaver and wall user stay active on staging. STAGING-DISABLE-GRANT is named for them. The three example.com content staff
  (pool users, `plat_system_staff` rows with content roles, `xr/staging/CONTENT_STAFF` entries) also stay active, and no named row covers
  them. The Lead may want them added to STAGING-DISABLE-GRANT.
* The PR body's question on adding a public mail domain to `staff.approved_email_domains` on staging is for the tech lead. This review takes no position.

## Journey score (journey-test, reviewer role; the one score for this check)
Journeys, simulated with the tests' fake sign-in and fake `aws`. A real staging run and the founder's hand walk cannot be run by an agent (P-1051).
The journeys: (1) the founder's dry run, then the real run, then a rerun; (2) only the Owner staged; (3) a wrong person, wrong firm or pending terms;
(4) a re-staged or removed entry during the check; (5) a transient AWS failure after the write.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Test 2: the three fields are promoted; the rerun writes nothing |
| Next step obvious | 1 | Each FAIL says "run again" or "the tech lead decides"; each WARN names the hand walk or STAGING-DISABLE-GRANT |
| Plain words | ½ | Mostly plain; "our doors", "a code of a later step" and `+suffix` need the runbook |
| Feedback and state | 1 | The S3 end line counts the fields; the workflow raises WARN lines to `::warning::` |
| Correct data | 1 | Tests 2–5; my reproduction keeps every field at head |
| Error recovery | ½ | A transient failure recovers on rerun, but with a false message first (Nit 1) |
| Accessibility and screen sizes | N/A | No UI |
| Speed | 1 | About one 30-second code step per sign-in, six sign-ins at most |
| Visual quality | N/A | No UI |
| Trust and sources | 1 | Names cited from `samples/firms.json`; addresses masked; nothing printed |

**7 of 8 applicable = 8.8/10, no 0: Pass.** Not tested: a real Secrets Manager, a real staging app, the founder's own walk (D17/D20 stay with the founder).

**Verdict: Approve.** No open Important. The round-1 Important was fixed in 6b27d6b7c0 and I verified the fix by reproduction. The two Nits are optional.

## Round 2: diff only, `git diff 20aac0bd18..334bd6e0c1` (a push after Approve, REVIEW.md §6)
**0 Important, 0 Nit, 0 Pre-existing.** No new finding. Both round-1 Nits are fixed:
* **Nit 1, fixed** (`tools/staging-wall-user.sh:239-242`). When `write_secret` fails, the job now reads the secret again. If the field
  already holds the checked entry, it prints an INFO line and goes on to the read-back, the PASS and the STAGING-DISABLE-GRANT WARN.
  My reproduction at 334bd6e0c1 (the confirm read after the second put fails once) exits 0 with an INFO line for the unconfirmed write. `leaver` holds Jordan Reyes, all three
  fields are promoted, and a rerun only checks them.
* **Nit 2, fixed** (`tools/staging-wall-user.sh:203-205`). A Case officer holding agent/staff:manage is refused. New test case "5 review nit 2"
  checks it.
* `tests/check_staging_wall_user_job.ts`: 37/37 at 334bd6e0c1.

Reviewer: Approve 334bd6e0c1c364462a76048376ddbb2983cbb8b9
