Title: runtime: R1.1 STAGING-PRODUCTION-READY — staging's six people become Film 1's people, each on a plus-alias of the Owner's address (D1, D3); recording mode on staging (D2)

**Draft, gate files (`.github/`, `prototype/studio/tools/`, `deploy/`): the founder merges it.** In progress: the plan is below; the founder's steps are final only when the PR is ready.

## For the founder: your steps, in this order (filled in as parts land; do nothing yet)
1. **SES, once (needed while staging's SES is in the sandbox):** AWS console, region Canada (Central) ca-central-1 → Amazon SES → Identities → Create identity → Email address → your work address → Create → click the link in the mail you get. Steps as in https://github.com/expat-ready/xpatready/pull/7501's body. Until then mail to your +alias addresses does not arrive (sign-in here needs no mail: the jobs set the password and authenticator themselves).
2. Merge this PR (after it is ready), then wait for the staging deploy to finish (Actions → deploy, green).
3. Actions → staging-wall-user → Run workflow → kind `people`, dry run ticked → green, read the DRY RUN lines.
4. The same, dry run unticked → green.
5. Actions → staging-content-staff → Run workflow → dry run ticked → green; then unticked → green.
6. Nothing else: the next staging-walk run uses the new people (the lane posts its run id, Home showing the Film 1 Owner's name).

## Explainer
What changes: on staging, the people you sign in as are Film 1's own people from the Film 1 copy (`samples/firms.json`, the golden seed's firm file), not "Smoke staff", "Sample Leaver" or a "Demo firm (Sample)" Owner:

| Staging person | Film 1 person (file) | Firm | Email | Secret field (same keys as today) |
|---|---|---|---|---|
| Owner | Elena Marchetti (user-R) | sample-firm | `<your address>+owner` | `xr/staging/SMOKE_STAFF_TOTP` top level |
| Case officer | Jordan Reyes (user-O) | sample-firm | `+caseofficer` | same secret, `leaver` |
| Second-firm Owner (the wall) | Hannah Lindqvist (user-S) | sample-solo | `+firm2` | same secret, `wall` |
| Content author / reviewer / approver | the Film 1 copy's names for these roles (see Question 1) | — | `+author`, `+reviewer`, `+approver` | `xr/staging/CONTENT_STAFF` |

The base address is read inside the workflow run from the Owner's secret (any `+tag` dropped); it is never in git, a PR or a log (masked).
Why: P-1045 (staging looks like the real product) and the founder's D1-D3 (17 Dec, desk question widget: D1 "My address + role (Recommended)", D2 "Hide on staging (Recommended)", D3 "Film 1's fictional names (Recommended)").
What could break: every deploy smoke and staging walk signs in with the secret. Each field is replaced only after the new person signs in through our own doors (password, then authenticator code) with the right firm and roles; the old person is deactivated only after that. A run that stops leaves the old field and person working.

## Plan
1. `tests/check_staging_people_names.ts` (new, the Done-when test): fails on main, exits 0 here.
2. `tools/staging-member.ts --attach-in-task` (SE-4a, on main) takes `--email <plus-alias>`: the seeded Film 1 row gets a staff-pool sign-in on that address (the row's email moves from its example.com address to the alias, one audit line with before and after).
3. `tools/staging-wall-user.sh` kind `people`, built on SE-4b's shared task steps (https://github.com/expat-ready/xpatready/pull/6939, closed by Lead 8 as overtaken; its tests and review findings reused): for owner, caseofficer, firm2 in turn: attach → password → authenticator → fresh sign-in, GET me names the firm and exactly the file's roles → the field replaced (the old person's values kept under `retired` until it is deactivated) → the old person deactivated through our own staff route as the new Owner.
4. `tools/staging-content-staff.sh`/`.ts`: the three content staff on `+author`, `+reviewer`, `+approver` with the Film 1 copy's names; the approved staff domain gains the base address's domain (a runtime setting version, not git).
5. D2: recording mode on by staging's configuration (see Question 3).
6. The staging firm's address, the Home set-up checklist and the Team list (desk 3's walk): see Question 2.

## Questions for the tech lead (also posted as PR comments)
1. **Content staff names.** The Film 1 copy names these three only by role ("Configuration author", "Content reviewer", "Approver", `web/src/lib/simulated-people.ts`); no personal name exists for them. Recommendation: use exactly those words as their display names (never invented); a personal name only if the founder gives one.
2. **The firm's address, checklist and Team list.** Film 1's firm in the Film 1 copy is `sample-firm`, "Sample immigration firm", at "200-100 Example Street, Toronto" (`samples/firms.json`): the film copy holds no other fictional address, so the desk's "Film 1's fictional firm address" does not exist to copy. Its firm data is seeded by `tools/staging-reset.ts` (STAGING-GOLDEN-CASE's file, not mine). Recommendation: the founder names a fictional firm name and address (one grilling question), and STAGING-GOLDEN-CASE, which owns the reset and the seed, carries the address, the set-up checklist and Daniel Osei / Maya Okafor (the other two seeded staff of sample-firm, example.com addresses in Team); this PR keeps to the six people.
3. **Recording mode by configuration.** Today it is only a browser switch (`web/src/lib/demo-chrome.ts`, localStorage); one image serves staging and production, so a build setting cannot differ. Recommendation: a plain setting `PLATFORM_RECORDING=on` in staging's task environment (`deploy/cdk/lib/service.ts`, staging only), named by `/api/health/ready` beside `environment`; the web's switch starts from it; the "firm and people are fictional" line in a component mounted from `main.tsx` (not `App.tsx`, NAV-HOME-FIX's). This needs app code and a CDK deploy (a founder step), so I propose it as its own PR after this one. Yes or no?

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (STAGING-PRODUCTION-READY, STAGING-OWNER-NAME, estate, plus-alias), open PRs, main's tools/ and qa/BUGS.md. Found: STAGING-OWNER-NAME (commit 87168a22f7 on branch claude/runtime-staging-owner-name, no PR; absorbed: with the Film 1 Owner signing in herself no rename is needed, so it is not carried); SE-4b (#6939, closed, reused as above).

## Done when
* `tests/check_staging_people_names.ts` fails on main and exits 0 on this head: each staging person's name is the Film 1 copy's for that role; each email is a plus-alias with the role suffix; no example.com address, "Smoke staff", "Sample Leaver" or "Demo firm (Sample)" in the staging user scripts.
* `tests/check_staging_wall_user_job.ts` and `tests/check_staging_content_staff_job.ts` pass with the new kinds (fake `aws`, fake doors).
* After the founder's dispatches: one staging-walk run id whose Home shows Elena Marchetti.
Stop after 3 tries a step; a refused step is quoted to the tech lead word for word (P-892).

## Mutation
To come with the build.

Docs read: none (no new library API)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoPMJKfnx9QS2u6kgH
