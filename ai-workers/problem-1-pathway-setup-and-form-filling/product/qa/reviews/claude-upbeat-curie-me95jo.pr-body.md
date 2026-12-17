Title: runtime: R1.1 STAGING-PRODUCTION-READY — staging's people become Film 1's people on plus-aliases of the Owner's address (D1, D3; promote-only after P-1051)

**Draft, gate files (`prototype/studio/tools/`): the founder merges it.** The workflow change is **proposed, not in this diff** (a runtime lane may not change `.github/`, P-314): the tech lead applies `product/screens/STAGING-PRODUCTION-READY/staging-wall-user.yml.proposed` as `.github/workflows/staging-wall-user.yml` (kind `people` only) in this PR or just after it. Until then main's workflow offers only `wall` and `leaver`, which the new script refuses (exit 2, nothing changed): do not run it before the tech lead's file is in.

## For the founder: your steps, in this order
1. **SES, once (while staging's SES is in the sandbox):** AWS console, region Canada (Central) ca-central-1 → Amazon SES → Identities → Create identity → Email address → your work address → Create → click the link in the mail you get (as in https://github.com/expat-ready/xpatready/pull/7501's body). Without it the invitation mails to your `+alias` addresses do not arrive.
2. Merge this PR (with the tech lead's workflow file), then wait for the staging deploy to finish (Actions → deploy, green).
3. **Your hand walk (P-1051), through our own screens on staging, "like a human":** as the Owner, invite each person on a plus-alias of your address in the staging Owner's secret, with the Film 1 name; open each invitation, set the password and the authenticator, accept the terms:
   * `+owner`: Elena Marchetti, the Owner of Film 1's firm;
   * `+caseofficer`: Jordan Reyes, Case officer, on the same firm;
   * `+firm2`: Hannah Lindqvist, the Owner of a second firm.
   Then, in Secrets Manager (`xr/staging/SMOKE_STAFF_TOTP` → Retrieve → Edit → Plaintext), add beside what is there `"people": {"owner": {"email", "password", "totpKey"}, "caseofficer": {…}, "firm2": {…}}` (totpKey: the key the authenticator set-up shows). Agents never type these.
4. Actions → staging-wall-user → Run workflow → kind `people`, dry run ticked → green: one PASS line per person ("signs in afresh … the right firm").
5. The same, dry run unticked → green: the walks' fields now hold your three people.
6. Actions → staging-content-staff → Run workflow → dry run ticked → green; then unticked → green (it makes `+author`, `+reviewer`, `+approver` itself, as on main today).
7. Nothing else: the next staging-walk run uses the new people (the lane posts its run id, Home showing Elena Marchetti).

## Explainer
What changes: the people you and the walks sign in as on staging are Film 1's (names from `samples/firms.json`), on plus-aliases of the address already in the staging Owner's secret, not "Smoke staff", "Sample Leaver" or a "Demo firm (Sample)" Owner.

| Staging person | Name | Made by | Email | Secret field (same keys as today) |
|---|---|---|---|---|
| Owner | Elena Marchetti (user-R) | your hand walk | `+owner` | `xr/staging/SMOKE_STAFF_TOTP` top level |
| Case officer (the walk's leaver) | Jordan Reyes (user-O) | your hand walk | `+caseofficer` | same secret, `leaver` |
| Second-firm Owner (the wall) | Hannah Lindqvist (user-S) | your hand walk | `+firm2` | same secret, `wall` |
| Content author / reviewer / approver | "Configuration author", "Content reviewer", "Approver" (role words, Lead 8) | the staging-content-staff job | `+author`, `+reviewer`, `+approver` | `xr/staging/CONTENT_STAFF` |

The base address is read inside each run from the Owner's secret (any `+tag` dropped), masked at once with every alias; no line names an address (the jobs and the content-staff task say `+author`, `+owner` …).
Why: P-1045 (staging looks like the real product), the founder's D1 "My address + role (Recommended)" and D3 "Film 1's fictional names (Recommended)" (17 Dec), P-1051 (people made through the product's own screens), the tech lead's cut-down plan (Lead 8 on this PR).
What could break: every deploy smoke and staging walk signs in with this secret. The job replaces a field only after the staged person signs in afresh through our own doors (password, then a code) and GET me names the alias, the Film 1 name, the right firm (the Owner's for the Case officer, another one for the second firm), the Owner's `agent/staff:manage`, and no pending terms. A person who fails stays staged; the field keeps its working person.

## What is in it
1. `tools/staging-member.ts`: back to main's (no attach `--email`, no retire task).
2. `tools/staging-wall-user.sh` (and the proposed workflow, `product/screens/STAGING-PRODUCTION-READY/staging-wall-user.yml.proposed`): kind `people` only (`wall`, `leaver` retired): promote-only, no task, no admin password, no attach, no terms accepted. The people replaced leave the secret and stay active: deactivating them waits for **STAGING-DISABLE-GRANT** (a WARN on the run page says so).
3. `tools/staging-content-staff.sh`/`.ts`: the three content staff on `+author`, `+reviewer`, `+approver` of the Owner's address, named by role word; the approved staff domain gains the aliases' domain (a runtime setting version, written by the task as on main); the task's arguments refuse any other address, an example.com one, or aliases of two addresses, in words without the address.
4. Tests: `check_staging_people_names.ts` (new, Done when), `check_staging_wall_user_job.ts` (rewritten), `check_staging_content_staff_job.ts` and its fake `aws` (the Owner's secret, aliases), `check_r15c4_deactivation_walk.ts` (its WARN words only).
5. Not here (Lead 8): recording mode on staging is **STAGING-RECORDING-CONFIG** (`PLATFORM_RECORDING=on`, named by `/api/health/ready`, the fictional-people line from `main.tsx`); the firm's name, address, set-up checklist and the other seeded staff are **STAGING-FIRM-DEMO-DATA**.

## Question for the tech lead
1. **The aliases' domain on `staff.approved_email_domains` (staging).** The content-staff task adds the domain of your address so the guard takes the three sessions (as it added `expatready.example.com` before). If that domain is a public mail domain, the list then names it on staging; only users this job makes exist in the own-staff pool, so no one else can sign in. Recommendation: keep it (staging only); say so if you want it refused for public mail domains.

Duplicate check: BACKLOG.md and history/BACKLOG-done-*.md (STAGING-PRODUCTION-READY, STAGING-OWNER-NAME, plus-alias), open PRs, main's tools/ and qa/BUGS.md. Found: STAGING-OWNER-NAME (absorbed: the Film 1 Owner signs in herself, so no rename is carried); SE-4b (https://github.com/expat-ready/xpatready/pull/6939, closed: not reused after P-1051, nothing of its task path is carried).

## Done when
* `tests/check_staging_people_names.ts` fails on main (7 passed, 18 failed, exit 1) and exits 0 on this head (27 passed).
* `tests/check_staging_wall_user_job.ts` and `tests/check_staging_content_staff_job.ts` pass (fake `aws`, fake doors).
* After the founder's steps: one staging-walk run id whose Home shows Elena Marchetti.
Stop after 3 tries a step; a refused step is quoted to the tech lead word for word (P-892).

## Mutation
* `staging-wall-user.sh`: skip the check of a staged person (`check ".people.$SFX"` → `true`) → `check_staging_wall_user_job.ts` fails 15 cases.
* `staging-content-staff.ts`: `aliasOf` keeps an existing `+tag` → `check_staging_people_names.ts` N2 fails.

Docs read: none (no new library API)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoPMJKfnx9QS2u6kgH
