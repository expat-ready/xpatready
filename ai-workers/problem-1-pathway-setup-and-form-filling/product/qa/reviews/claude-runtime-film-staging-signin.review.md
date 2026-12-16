1 Important, 1 Nit, 0 Pre-existing

# Review, round 1: FILM-STAGING-SIGNIN (R1.80), branch `claude/runtime-film-staging-signin` at d3fa696e093d942f9b71715f720911d0eaa4be9d

Reviewer: Opus 5.5 (P-303), independent of the builder. Followed the root `REVIEW.md`. This is a risky PR (a CI workflow, sign-in, §5), so every Important must be fixed, or closed with a one-line reason, before Approve. It is not a screen, so there is no concept check and no journey score. Read: `git diff origin/main...d3fa696e` (3 code files and the PR body), the real sign-in source (`web/src/modules/platform/password-sign-in.tsx`, `platform/frame.tsx`, `platform/home/home-page.tsx`, `web/src/lib/demo-chrome.ts`), `acceptance/lib/launch-options.cjs` `videoGap()`, `product/tools/run-suites.sh` (SKIP list), and `rules/review-judgement-rules.md`. Nothing was sent to staging or to any outside host.

## What I ran
* `PLAYWRIGHT_BROWSERS_PATH=…/scratchpad/pw tsx studio/tests/check_film_staging_signin.ts` (from `prototype/`): **16 PASS, "every check passed", exit 0** (U1, F1-F7, W1-W4).
* A probe of film mode on paths where no film gets made (loopback only, no browser opened):
  * `printf '{}' | tsx tests/check_r15_staging_walk.ts http://127.0.0.1:9 --film` printed `WARN  walk: the secret on stdin is not a JSON object … (report only …)` and gave **exit 0**.
  * The same with `SMOKE_INSECURE=1` printed `SKIP  walk: … self-signed certificate …` and gave **exit 0**.

## Checks asked for
* **(a) Without `--film`, the walk and the workflow behave as on main.**
  * Walk, every changed line outside `film()`:
    * The usage check also refuses a URL that starts with `--`. On main, `new URL("--x")` threw for such a URL, so it was already refused.
    * `mkdirSync(SHOTS)` is skipped only under `FILM`.
    * Two fs imports were added.
    * `film()` runs only when `FILM` is set (line 300), after the shared preamble (reading the secret, launching the browser), which has not changed.
    * The non-film path is unchanged.
  * Workflow on a `workflow_run` event: `inputs.film` is empty, so `FILM=""`, `[ "" = true ]` is false and the step takes the old path. The new upload's `if: always() && inputs.film` is false. No change to triggers, permissions, the role or the secret read (W1-W4 check this, and I read them by eye).
* **(b) Selectors against the real app.**
  * These match the source:
    * `heading "Sign in to your firm"` (frame.tsx:57)
    * `getByLabel("Email"/"Password", exact)` (a `Field` `label` with `htmlFor`, password-sign-in.tsx:189-190; the password field is `type="password"`)
    * `button "Next"` (:192)
    * `[data-step="code"]` (:147)
    * `[data-code-field]` (:170; Enter submits the form, and the button reads "Verify")
    * `[data-home]` (home-page.tsx:121)
    * the one header `Sign out` (frame.tsx:189)
    * the localStorage key `xr-demo-recording` (demo-chrome.ts:13; the address loses `recording` at once, :26-33)
  * `/home` is the staff Home route. While nobody is signed in, the frame shows the sign-in card in place of the page, so the film starts on the card. After Sign out the card comes back on the same page.
  * The selectors are the ones the existing walk already uses on staging, plus `[data-home]` and `/home`. I expect it to work there. The one remaining check is the post-merge hand run.
* **(c) "Done when" proved by a test that fails without the change.**
  * F2 parses the WebM track for 1440 x 900. F3 checks stdout and stderr for the email, the password, the key, every code and any 6-digit number. F1 checks exit 0.
  * Without the change, `--film` gives the usage message and exit 2, so F1-F7 fail. The PR's mutation run (13/3) shows F3 and F4e also catch planted faults.
  * In CI, a missing recorder is a FAIL, not a SKIP (line 138). `playwright install chromium` in pr-suites also installs ffmpeg.
* **(d) YAML and shell.**
  * The YAML is valid. The film branch sits after `set +e`.
  * `rc=${PIPESTATUS[1]}` reads the walk's exit code, not tee's.
  * `set -e`, then `s=""` clears the secret, the summary is written, and the step ends with `exit "$rc"`. This matches the walk's own path.
  * `FILM` comes in through `env:`, so the input's value is never pasted into the script.
* **(e) House rules.** No personal names (the test's secret is a random Sample at example.com). No secret values in the diff. The new test file is outside the touch list, but the PR says so, and the "Done when" needs it (rule 12, "every file in the diff belongs to the row": accepted).

## Findings

### 1. Important: a film run that makes no film still ends green (bug class: unmet claim / fail-open)
* **Where:**
  * `prototype/studio/tests/check_r15_staging_walk.ts:91` (a bad or missing secret makes `process.exit(WALK_GATE === "fail" ? 1 : 0)`, which is exit 0 today)
  * `:66` (`SMOKE_INSECURE=1` gives SKIP and exit 0)
  * `.github/workflows/staging-walk.yml:173-177` (the quiet check skips with `exit 0`)
  * `:239` (the film upload uses `if-no-files-found: warn`)
* **The claim:**
  * Workflow header, `staging-walk.yml:50`: "A film run fails when the film is not made".
  * Walk header, `check_r15_staging_walk.ts:46`: "A step that does not pass is a FAIL and exit 1, whatever WALK_GATE says".
  * PR body line 23: "A film run fails (exit 1) when the film is not made".
* **What happens:** in the three cases above, the run is green, there is no `film-signin-<run>` artifact, and the log has only a warning. The founder starts this run by hand to get the video, so a green run with nothing to download is the failure this claim is meant to prevent. My probe above shows exit 0 for the first two cases. No test covers them; F7 covers only a stop inside `film()`.
* **Fix (root cause):**
  * In film mode, the secret-shape stop and the `SMOKE_INSECURE` stop exit 1, for example `process.exit(FILM || WALK_GATE === "fail" ? 1 : 0)`.
  * Set the film upload step to `if-no-files-found: error`. That covers the quiet-check skip and any other path that leaves no video.
  * Add a test case, for example "F8 `--film` with the secret `{}` gives exit 1 and a FAIL or WARN line with no value", and a W3 check for `if-no-files-found: error`.
  * Or, if the tech lead prefers, correct the three claims instead. A code fix is better.

### 2. Nit: the masked-screenshots upload runs on every film run and warns that it found no files (bug class: noisy log)
* **Where:** `.github/workflows/staging-walk.yml:224-231`, `if: always()`.
* **What happens:** on a film run, `staging-walk/` is never created, so every film run carries a "No files were found" annotation next to the real one.
* **Fix:** `if: ${{ always() && !inputs.film }}`. On `workflow_run`, `inputs.film` is null, so this stays true and the walk's own path keeps its upload.

## Questions (left-out work and decisions, for the tech lead)
* The PR already asks this: the artifact shows the smoke staff user's email, the staff name and the firm name, on a public repository, to any signed-in GitHub user, for 7 days. The password shows as dots, and the code is spent long before anyone can download it. This is within the breaker's bar ("beyond what a viewer of a real sign-in sees"). Whether that bar is acceptable on a public repository is the tech lead's or founder's call, not a finding. I second the PR's fallback: if it is not acceptable, use a staff user made for filming.
* The deactivation walk (R15-C4) is skipped on a film run. That is reasonable and the PR discloses it.
* The hand run after the merge (same firm and staff person as the film copy's first screen) is still owed. This review does not cover it.

**Verdict: Changes** (under REVIEW.md §4: one open Important with a clear fix; this is not an Approve, so the PR is not labelled `review: approved`). Fix list: Finding 1 (film mode exits 1 when no film is made, the film upload uses `if-no-files-found: error`, and a test case for it). Round 2 will be a diff-only review of `git diff d3fa696e093d942f9b71715f720911d0eaa4be9d..HEAD`.

Reviewer: Changes d3fa696e093d942f9b71715f720911d0eaa4be9d
