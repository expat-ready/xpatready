# Technology gate note: OWASP ZAP baseline scan of staging (STANDARDS §1; SEC-2, DD-1, CR-741, P-999)

Written by the evidence lane (row SEC-2) for the tech lead. Builders never edit `ENVIRONMENT.md` (P-189), so this record waits here, as earlier gate notes did (`design/tech-gate-create-github-app-token-2026-12-01.md`). Once the PR is approved, the tech lead copies it into `ENVIRONMENT.md` or links to it from there.

## Technology gate record: zaproxy/action-baseline v0.15.0 with ZAP 2.17.1
Read 11 Dec 2026 (IST) from github.com/zaproxy/action-baseline and ghcr.io/zaproxy/zaproxy.

* **What is pinned.**
  * Action: tag `v0.15.0` is commit `de8ad967d3548d44ef623df22cf95c3b0baf8b25` ("Merge pull request #143 from thc202/release-v0.15.0", 24 Oct 2025), the newest tag listed by `git ls-remote --tags` on reading. It runs on `node24`. Licence: Apache-2.0 (the repository's `LICENSE`).
  * Image: `ghcr.io/zaproxy/zaproxy@sha256:d0fa70b1d435b883ed66ab97f8b50a5406dc75e9fbaeef80a8884293c8f9437c`, the image index that both the tag `2.17.1` and the moving tag `stable` named on reading (registry `HEAD` of each manifest). ZAP is Apache-2.0.
* **Problem.** The P-999 security pack needs dynamic-scan evidence of staging (data-room row DD-1, change request CR-741). We have static checks only (CodeQL, npm audit, the SBOM and licence scan); nothing looks at what staging serves over HTTPS: headers, cookies, caching, information leaks.
* **Options weighed.**
  1. ZAP installed on the Mac and run by hand. The row rules this out (no Mac install), and the run would not be reproducible or visible to anyone else.
  2. `docker run` of the ZAP image in a workflow step, with our own report handling. No third-party action, but our own glue to upload and summarise the reports.
  3. **zaproxy/action-baseline**, the ZAP project's own action for exactly this, named by the row. It runs the same container and uploads the reports.
  4. A hosted scanner (paid, or an account to hold). Rejected: US$0 rule, and a new account holding the staging address.

  Chosen: 3. It is maintained by the ZAP project, is small (one Node file over `@zaproxy/actions-common-scans`), and the row names it.
* **What it does with the repository.** Read in `index.js` and `dist/index.js` at the pinned commit: with `allow_issue_writing: false`, `processReport` returns after `uploadArtifacts`, so the action never calls the GitHub API (no issue search, no issue, no comment). It pulls `docker_name`, runs `zap-baseline.py -t <target> -J report_json.json -w report_md.md -r report_html.html <cmd_options>` with the workspace mounted, and uploads the three files as the artifact named by `artifact_name`. `fail_action: false` keeps the job green whatever ZAP finds; a ZAP error (exit 3) still fails it.
* **Integration and upkeep.**
  * One workflow, `.github/workflows/zap-baseline.yml`: started by hand on main only (gate job), no deploy open, one at a time (concurrency group `staging-scan`). Job permissions: `actions: read` (to see an open deploy run) and nothing else. No secret, no AWS role.
  * Target: the repository variable `STAGING_URL` (deploy.yml's). The scan is unauthenticated: it sees what a stranger sees. An authenticated scan (ZAP's auth header variables) is a later row if the tech lead wants one; it would need a staging user secret.
  * `cmd_options: -j` adds the AJAX spider, because the app is a React single-page app the classic spider barely enters.
  * Upgrade: change the SHA, the digest and their comments after reading the release; Dependabot's github-actions update proposes the action, not the image digest (that one is by hand).
* **Data and licence.** The reports hold staging URLs, response headers and short evidence snippets; staging holds Sample data only, and the scan does not sign in, so no client data reaches them. The artifact lives on this public repository's run (default retention). The filed summary carries alert names, risks and URL paths, never a response body. Apache-2.0; a CI tool never shipped in the app, so no licence duty reaches the product (Unconfirmed: no counsel). Cost US$0.
* **Risk and its limit.** A baseline scan is passive, but its spiders do send a few thousand GETs; it waits while a deploy is open so it never meets the deploy smoke test. Staging only: the workflow has no production target. `target` and `cmd_options` are pasted into a command line by the action; both come from this file and a repository variable, never from an event payload.
* **When to reconsider.** If staging gets a WAF that blocks the scanner; if the tech lead wants an active or authenticated scan (ZAP full scan or API scan, a new gate note); if the action is deprecated (then option 2).
