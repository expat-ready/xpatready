# Technology gate note: actions/create-github-app-token for the qa PR opener (STANDARDS §1; LAB-QAPR-2, founder A541)

Written by the lab lane (rows QA-PR / LAB-QAPR-2) for the tech lead. Builders never edit `ENVIRONMENT.md` (P-189), so this record waits here, as A9's actionlint note did (`design/a9-gate-actionlint.md`). Once the PR is approved, the tech lead copies it into `ENVIRONMENT.md` or links to it from there.

## Technology gate record: actions/create-github-app-token v3.3.0
Read 1 Dec 2026 from github.com/actions/create-github-app-token. Tag `v3.3.0` is commit `64ab729a6294000f5aa4a4bc0b73d1f32bc45510` ("chore(main): release 3.3.0 (#402)", committed 12 Oct 2026; tag listed by `git ls-remote --tags`). It runs on `node24`. The licence is MIT (the repository's `LICENSE`). `action.yml` at that commit takes `private-key` (required), `app-id` (deprecated there in favour of `client-id`, still accepted), and `permission-<scope>` inputs that narrow the token. Its output is `token`, which is masked in logs and revoked when the job ends unless `skip-token-revoke` is true.

* **Problem.** Cloud qa lanes cannot open their own PRs: their gh writes are refused (QA-PR; founder A536 / P-888: lanes open their own PRs). Two GitHub limits blocked the GITHUB_TOKEN version (#4510):
  * a PR opened with GITHUB_TOKEN starts no workflow run, so it has no checks;
  * opening one needs the repository setting "Allow GitHub Actions to create and approve pull requests", which P3c keeps off.

  An installation token of a GitHub App has neither limit.
* **Options weighed.**
  1. GITHUB_TOKEN plus the repository setting. This needs no new tool, but the setting also lets every workflow's token approve PRs, and the PR still starts no checks.
  2. A personal access token. It is tied to a person and broader than needed (no personal names or accounts in this work).
  3. Minting the App token by hand: sign a JWT with `openssl` and call `POST /app/installations/{id}/access_tokens` from a script. This needs no new action, but it is our own crypto and token-lifecycle code to maintain, and nothing revokes the token at job end.
  4. **actions/create-github-app-token**, GitHub's own action for exactly this. It is small, MIT-licensed, masks and revokes the token, and narrows its scope.

  Chosen: 4. It is maintained by GitHub, is the documented route, and adds no code of ours. The Lead's existing App key path (`product/tools/app-token.sh`, LR-174) mints locally on the Mac; it is not a workflow step.
* **Why v3.3.0, not v3.4.0.** v3.4.0 (`f418cff3…`, 18 Nov 2026) was 13 days old on reading; v3.3.0 has been out 7 weeks. v2.2.2 runs on node20, which GitHub is retiring (the runner already forces node24).
* **Integration and upkeep.**
  * One step in `.github/workflows/qa-pr-opener.yml`, pinned to the full commit SHA with the version as a comment (check-workflow-security.sh S1).
  * Inputs: `app-id: ${{ vars.QA_PR_APP_ID }}`, `private-key: ${{ secrets.QA_PR_APP_PRIVATE_KEY }}`, `permission-pull-requests: write`, `permission-contents: read`.
  * The workflow runs on `workflow_run`, so GitHub uses main's copy of the file: no branch can change the step or what is done with the key.
  * Upgrade by changing the SHA and the comment after reading the release; Dependabot's weekly github-actions update (`.github/dependabot.yml`) proposes new versions.
  * Later: move to `client-id` (needs the App's Client ID, a non-secret variable), because v3 marks `app-id` deprecated.
* **Data and licence.** The token can read contents and write PRs on this repository only (the App's install: Contents read, Pull requests read and write, Metadata read). No personal data. MIT licence; a CI step never shipped in the app, so no licence duty reaches the product (Unconfirmed: no counsel). Cost US$0.
* **Risk and its limit.** A repository secret can be read by any workflow file a writer pushes on any branch, and the cloud lanes can push workflow files. So the key belongs in environment `qa-pr-opener`, whose deployment branches are main only. The job already names `environment: qa-pr-opener`. A `workflow_run` job runs on main, so it keeps working, and branch-pushed workflows cannot read the key. Moving the secret and setting the branch rule are the founder's settings step, a precondition of the merge. `write-token.py` W6 now fails a push- or PR-triggered workflow that names a secret other than GITHUB_TOKEN (`secrets.X`, `secrets['X']`, `toJSON(secrets)`, `secrets: inherit`), and it judges a job that mints an App token with this action as a write job. W6 is a guard on the file a PR shows, not the boundary: a branch's push runs before any check, and other triggers (`create`, `workflow_dispatch`) are not counted. Because the key was a repository secret for a while, rotating it once it is in the environment is recommended.
* **When to reconsider.**
  * If GitHub ships a first-party "token for workflow_run PR creation" that starts checks.
  * If the App is ever widened beyond pull requests and contents.
  * If the action is deprecated: then use option 3 or its replacement.
