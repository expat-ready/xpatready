Title: pipeline: STAGING-FIRM-BY-HAND (B3) step 1 — staging-wall-user kind "film1": the Film 1 firm's Owner login into xr/staging/SMOKE_STAFF_TOTP

**What and why.**
Lane B3 STAGING-FIRM-BY-HAND (PF-123; P-1045, P-1051) stopped because no agent has a staging sign-in for the Film 1 firm, and self-serve sign-up can't be walked by an agent: the confirmation code goes only by SES email (staging is in the SES sandbox, has no inbound mail, and stores only the code's hash). The tech lead (Lead 9, 17 Dec 19:4x IST) chose option (b), and Desk 4 decided the same on the founder's standing approval: a new staging-wall-user kind "film1" that makes only the Film 1 firm's Owner login and merges it as `{"film1": {email, password, totpKey}}` into the existing AWS secret `xr/staging/SMOKE_STAFF_TOTP`. There's one home for staging logins, read through OIDC, and no GitHub secret. After this PR merges and is dispatched, `tests/staging/firm_by_hand.ts` does everything after the Owner's first sign-in through the product's own screens. Staff invites there use the leaver kind's staging-member path.

* `.github/workflows/staging-wall-user.yml`: kind `film1` added, with two inputs, `firm_key` and `owner_email` (Lead 9, 20:1x IST). There is no name input. film1 requires both inputs, neither has a default, and the other kinds refuse them. Neither input is named in any `env:` block or `${{ }}` expression, because GitHub prints a step's `env:` in its log header before the step runs (REVIEW-7614 item 2). The first step reads both from `$GITHUB_EVENT_PATH` with `jq` and masks both (`::add-mask::`). It then checks them, one test per line (P-376 (3)): `firm_key` must match `^[a-z0-9-]{1,40}$` and must not be `sample-demo`, and `owner_email` must be a plain address. Only after that does it write them to `$GITHUB_ENV`, so every later header shows them masked. The guards are the same: `workflow_dispatch` only, main only, staging role by OIDC, `dry_run` default true, no run while a deploy or staging-walk is open, nothing secret printed.
* `studio/tools/staging-wall-user.sh`: `WALL_KIND=film1`. `WALL_FIRM` and `WALL_EMAIL` are required with no default and are never printed: every line says "the Film 1 firm", including the wrong-firm FAIL. `WALL_NAME` is refused, because the walk sets the Owner's name on screen. `sample-demo` is refused, so this kind never reaches first-owner.ts's seedDemoFirm path. The task is `tools/first-owner.ts --accept-in-task` on that firm, with no email sent. Exit 3 (firm not on staging) says this kind adds no firm. Exit 5 counts as a failure for film1. The email must differ from the smoke user, the wall and the leaver. Steps 3-5 are the same as for the wall: password via AdminSetUserPassword, authenticator through our own doors, merge with the existing guards, a fresh sign-in, pending terms accepted.
* `studio/tests/check_staging_wall_user_job.ts`: new section 6 for the script's film1 path, including the dry-run path and that neither value is printed. New section 7 runs the workflow's own guard steps the way GitHub runs them: `bash -e`, the inputs in a fake `$GITHUB_EVENT_PATH`, a fake `$GITHUB_ENV` and a fake `gh`. Valid values pass, are masked first and are kept in `$GITHUB_ENV` only after the checks. Each bad case is refused without printing the value and keeps nothing. A test also checks that no `env:` block and no `${{ }}` expression names the two inputs. The kind-refusal check is updated too. 19 new checks in total (65 in the file).

**Plan.** (1) This PR, which the founder merges (pipeline file). (2) The first dispatch is a dry run: `kind film1`, `firm_key` and `owner_email` as the desk gives them. (3) A real dispatch. (4) Continue B3: the walk runs green twice, then evidence goes in its own PR.

**Checks and results** (each command and its exit code):
* `tsx --tsconfig api/tsconfig.json tests/check_staging_wall_user_job.ts` on this head: exit 0, 65/65 passed.
* The same test with main's `tools/staging-wall-user.sh` and main's workflow: exit 1, 47/65 passed (failing first: the film1 checks fail).
* The same test with the reviewed head fdd0c8c6's workflow: exit 1, 61/65 passed. The new `env:` test and the three event-path guard tests fail there.
* `node product/tools/ci-and-lists.mjs .github/workflows/staging-wall-user.yml` (the `fast` job's hidden-red check): exit 0.
* `bash -n tools/staging-wall-user.sh`: exit 0. `python3 yaml.safe_load` on the workflow: exit 0. actionlint isn't installed in this cloud lane, so it wasn't run.

Mutation: removed the film1 `sample-demo` refusal in the script -> tests/check_staging_wall_user_job.ts fails (exit 1)
Mutation: removed the workflow's `owner_email` mask -> tests/check_staging_wall_user_job.ts fails (exit 1; run on the previous head, 63/64)
Mutation: put the inputs back in the job's `env:` block (the reviewed head fdd0c8c6's workflow) -> tests/check_staging_wall_user_job.ts fails (exit 1, 61/65)

**Before and after:** nothing visible (a pipeline job).

**On the demo:** nothing.

**Cost:** US$0 (GitHub minutes on a public repository, plus one Fargate task of a few minutes per dispatch).

**Risk:** low to medium. The job writes a new field into the staging secret. The merge guard keeps the smoke user's fields, the wall and the leaver, and the section 6 tests prove that. The real risk is aiming film1 at the wrong firm: the first dispatch is a dry run, and first-owner.ts refuses any firm whose staff have already signed in.

**How to revert:** revert this PR. If a real run already wrote `film1`, the tech lead removes that field from the secret by hand (the job never overwrites it).

**Explainer**
What changed: the staging-wall-user job can now make one more staging login, the Film 1 firm's Owner, for a firm and email the desk gives at dispatch. It stores the login beside the existing ones in the same AWS secret.
Why: the B3 walk sets up the Film 1 firm through the product's screens and needs an agent sign-in for it. Sign-up email can't reach an agent.
What could break: only that secret's new field. The other logins are kept, and the job prints no password, key, code or token.

**Questions** (each with your recommendation):
1. **Question for the tech lead: this is a pipeline file, so it is the founder's merge.** `.github/workflows/staging-wall-user.yml` changes, and workflow files are merged by the founder. Recommendation: the founder merges after a fresh reviewer (not the builder) posts the verdict line. **The first dispatch after merge is a dry run** (`dry_run` stays ticked).
2. **Question for the tech lead: the two values are the desk's to give at dispatch.** `firm_key` (the Film 1 firm's key on staging) and `owner_email` (its Owner's email) are dispatch inputs, not values in this PR, and no lane chooses them. Checking the firm's name against the company register (P-1019) is the desk's step before dispatch and is out of this job's scope. The dry run then checks two things before anything is written. First, the firm must exist on staging: if it doesn't, the run answers exit 3, because film1 never adds a firm. Second, no staff member of that firm may have signed in yet: if one has, the run answers exit 2, because first-owner.ts refuses such firms. The desk's hand-walked Maple & Harbour firm fails the second check, because its Owner has signed in. Recommendation: the desk gives a firm whose row is on staging and whose staff have never signed in.
3. **Question for the tech lead:** like the wall, the real run accepts the Owner's pending terms through our own `me/terms` routes. Recommendation: keep that, so the walk's first sign-in isn't stopped by the terms gate. If the film should show the terms page, say so and the walk will do that step on screen.

**Done when:** merged by the founder; a dry-run dispatch of kind film1 answers `PASS  film1: DRY RUN: <firm> is on staging`; a real dispatch answers `PASS  film1: the "film1" field was written`. Stop after 3 tries a step: 1 used (sign-up path, stopped earlier; this is the chosen way round). firm_key and owner_email go into the GitHub log only masked (`***`). Unmasked, they reach the Fargate task's command and its CloudWatch log (/xr/staging/app), and never a file in this repository.

**Review round 1 (REVIEW-7614, Changes on fdd0c8c6b4; Lead 10's decision, issuecomment-7813361838):**
1. CI `fast` hidden red at `staging-wall-user.yml:94`: fixed. Each test is now on its own line. `node product/tools/ci-and-lists.mjs .github/workflows/staging-wall-user.yml` exits 0.
2. Inputs printed in the `env:` log header: fixed as Lead 10 decided. They are in no `env:` block, read from `$GITHUB_EVENT_PATH`, masked, checked and then written to `$GITHUB_ENV`, with a test that no `env:` block names them.
3. P-1019: out of this job's scope (Lead 10). This kind never creates or names a firm. The desk checks the Film 1 firm's name against the company register before any dispatch, and the result is recorded where the firm is set up on staging (row STAGING-FIRM-BY-HAND, P-1019). The two code comments now say exactly that, and this workflow has no guard for it.
4. PR body: corrected (input names, no name input, section 7, the real counts).

Duplicate check: searched BACKLOG.md, open PRs on the branch names `staging-wall-user*`, and `git grep film1` on main: none.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJotiu3D9iyByeSRNvx
