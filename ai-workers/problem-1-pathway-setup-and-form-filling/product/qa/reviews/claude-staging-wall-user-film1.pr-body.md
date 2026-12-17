Title: pipeline: STAGING-FIRM-BY-HAND (B3) step 1 — staging-wall-user kind "film1": the Film 1 firm's Owner login into xr/staging/SMOKE_STAFF_TOTP

**What and why.**
Lane B3 STAGING-FIRM-BY-HAND (PF-123; P-1045, P-1051) stopped because no agent has a staging sign-in for the Film 1 firm, and self-serve sign-up can't be walked by an agent: the confirmation code goes only by SES email (staging is in the SES sandbox, has no inbound mail, and stores only the code's hash). The tech lead (Lead 9, 17 Dec 19:4x IST) chose option (b): a new staging-wall-user kind "film1" that makes only the Film 1 firm's Owner login and merges it as `{"film1": {email, password, totpKey}}` into the existing AWS secret `xr/staging/SMOKE_STAFF_TOTP`. There's one home for staging logins, read through OIDC, and no GitHub secret. After this PR merges and is dispatched, `tests/staging/firm_by_hand.ts` does everything after the Owner's first sign-in through the product's own screens. Staff invites there use the leaver kind's staging-member path.

* `.github/workflows/staging-wall-user.yml`: kind `film1` added. It has new optional inputs `firm`, `email` and `name`. film1 requires `firm` and `email`, and the other kinds refuse all three. They reach the script through `env`, never inline in `run`. The guards are the same: `workflow_dispatch` only, main only, staging role by OIDC, `dry_run` default true, no run while a deploy or staging-walk is open, nothing secret printed.
* `studio/tools/staging-wall-user.sh`: `WALL_KIND=film1`. `WALL_FIRM` and `WALL_EMAIL` are required with no Sample default, and `WALL_NAME` is optional and checked as a plain name. `sample-demo` is refused, so this kind never reaches first-owner.ts's seedDemoFirm path. The task is `tools/first-owner.ts --accept-in-task` on that firm, with no email sent. Exit 3 (firm not on staging) says this kind adds no firm. Exit 5 counts as a failure for film1. The email must differ from the smoke user, the wall and the leaver. Steps 3-5 are the same as for the wall: password via AdminSetUserPassword, authenticator through our own doors, merge with the existing guards, a fresh sign-in, pending terms accepted.
* `studio/tests/check_staging_wall_user_job.ts`: new section 6 (14 checks) for film1, and the kind-refusal check updated.

**Plan.** (1) This PR, which the founder merges (pipeline file). (2) The first dispatch is a dry run: `kind film1`, `firm <key>`, `email <address>`. (3) A real dispatch. (4) Continue B3: the walk runs green twice, then evidence goes in its own PR.

**Checks and results** (each command and its exit code):
* `tsx --tsconfig api/tsconfig.json tests/check_staging_wall_user_job.ts` on this head: exit 0, 60/60 passed.
* The same test with main's `tools/staging-wall-user.sh`: exit 1, 46/60 passed (failing first: the film1 checks fail).
* `bash -n tools/staging-wall-user.sh`: exit 0. `python3 yaml.safe_load` on the workflow: exit 0. actionlint isn't installed in this cloud lane, so it wasn't run.

Mutation: removed the film1 `sample-demo` refusal -> tests/check_staging_wall_user_job.ts fails (exit 1, 59/60)

**Before and after:** nothing visible (a pipeline job).

**On the demo:** nothing.

**Cost:** US$0 (GitHub minutes on a public repository, plus one Fargate task of a few minutes per dispatch).

**Risk:** low to medium. The job writes a new field into the staging secret. The merge guard keeps the smoke user's fields, the wall and the leaver, and the section 6 tests prove that. The real risk is aiming film1 at the wrong firm: the first dispatch is a dry run, and first-owner.ts refuses any firm whose staff have already signed in.

**How to revert:** revert this PR. If a real run already wrote `film1`, the tech lead removes that field from the secret by hand (the job never overwrites it).

**Explainer**
What changed: the staging-wall-user job can now make one more staging login, the Film 1 firm's Owner, and store it beside the existing ones in the same AWS secret.
Why: the B3 walk sets up the Film 1 firm through the product's screens and needs an agent sign-in for it. Sign-up email can't reach an agent.
What could break: only that secret's new field. The other logins are kept, and the job prints no password, key, code or token.

**Questions** (each with your recommendation):
1. **Question for the tech lead: this is a pipeline file.** `.github/workflows/staging-wall-user.yml` changes, so the founder merges it (workflow files are founder-merged). Recommendation: the founder merges after a fresh reviewer's verdict line. The first dispatch is a dry run.
2. **Question for the tech lead: which firm is the Film 1 firm, and how does it reach staging?** `first-owner.ts --accept-in-task` makes an Owner only for a firm that **already exists** on staging and that **no staff member has signed in to yet** (`firstOwnerRefusal`, `signed_in`). It can't create a firm, and this kind refuses seeding. The desk's hand-walked Maple & Harbour firm has an Owner who has signed in, so it would be refused with exit 2. Recommendation: name a firm key that's on staging with no signed-in staff, and the Owner email to use. If no such firm exists, the tech lead decides how one reaches staging without seeding (for example, the founder's own sign-up whose Owner never signs in). The dry run answers exit 3 or 2 before anything is written.
3. **Question for the tech lead:** like the wall, the real run accepts the Owner's pending terms through our own `me/terms` routes. Recommendation: keep that, so the walk's first sign-in isn't stopped by the terms gate. If the film should show the terms page, say so and the walk will leave the terms to the screens.

**Done when:** merged by the founder; a dry-run dispatch of kind film1 answers `PASS  film1: DRY RUN: <firm> is on staging`; a real dispatch answers `PASS  film1: the "film1" field was written`. Stop after 3 tries a step: 1 used (sign-up path, stopped earlier; this is the chosen way round).

Duplicate check: searched BACKLOG.md, open PRs on the branch names `staging-wall-user*`, and `git grep film1` on main: none.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJotiu3D9iyByeSRNvx
