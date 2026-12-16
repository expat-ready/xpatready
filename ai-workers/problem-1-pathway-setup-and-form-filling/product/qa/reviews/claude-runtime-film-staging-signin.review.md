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

## Round 2

0 Important, 1 Nit, 0 Pre-existing

# Review, round 2 (diff only): FILM-STAGING-SIGNIN (R1.80), branch `claude/runtime-film-staging-signin` at 7d16858b3f7e2c39479b99468f3b49ba88d8e0ed

Reviewer: Opus 5.5 (P-303), the same reviewer context as round 1, under root `REVIEW.md` §6.2. I read only `git diff d3fa696e093d942f9b71715f720911d0eaa4be9d..7d16858b3f7e2c39479b99468f3b49ba88d8e0ed`, not counting this file and the break report. That diff covers the walk, the test, the PR body and the new proposed workflow patch. It also takes the workflow change back out: `.github/workflows/staging-walk.yml` at the head is byte-for-byte the same as at the merge base 38e482cb. This is still a risky PR (sign-in, and a proposed CI workflow change, §5). Nothing was sent to staging or to any outside host. My temp files are under `/tmp/claude-0/s/307718573773/scratchpad/reviewer2/`.

## What I ran
* `PLAYWRIGHT_BROWSERS_PATH=…/scratchpad/pw tsx studio/tests/check_film_staging_signin.ts` (from `prototype/`): **20 PASS, "every check passed", exit 0**. That is U1, F1-F10 and W0-W4.
* I re-ran round 1's probes (loopback only, no browser opened):
  * `printf '{}' | … --film` now gives `FAIL  film: the secret on stdin is not a JSON object …` and **exit 1**. No value is printed.
  * Without `--film`, `printf '{}' | …` gives the same `WARN  walk: …` line and **exit 0** as on main.
  * Without `--film`, `SMOKE_INSECURE=1` gives the same `SKIP  walk: …` line and **exit 0** as on main.
* I applied the workflow patch to a copy of the workflow in a temp folder. `git apply --check` passes. `yaml.safe_load` parses the result. The steps' `if:` values are `always() && !inputs.film` (screenshots) and `success() && inputs.film` (film).

## Round-1 findings
* **Finding 1 (Important, unmet claim / fail-open): fixed, at the root cause.** Each path is closed:
  * **The secret has the wrong shape.** `check_r15_staging_walk.ts:96`: in film mode, a missing or wrong-shaped secret, or an email or password under 6 characters, is a FAIL with exit 1. This runs before anything is opened.
  * **Staging has a self-signed certificate.** `:70`: `SMOKE_INSECURE=1` in film mode is a FAIL with exit 1.
  * **The quiet check skips the run.** In the patched workflow this is the step's only other `exit 0` (patched workflow line 180). The step goes green, `success()` is true, and the upload step then finds no `$RUNNER_TEMP/film-signin` and fails because of `if-no-files-found: error`. The run is red.
  * **The walk exits 1.** The step fails, `success()` is false, and the upload is skipped. The job is already red.
  * **The film exits 0 without a saved video.** This cannot happen: a missing video is its own FAIL (`:322-326`).
  * **Every path ends red.** So every film run that makes no video is red, the quiet-check skip included.
  * **Tests:** F10 (`check_film_staging_signin.ts:154`) and W3 (`:220`) cover this. F10 would fail on d3fa696e's walk, which gave exit 0 there (my round-1 probe).
  * **A `workflow_run` event is unaffected.** `inputs.film` is null there, so `!inputs.film` is true and the masked-screenshots upload runs as before. `success() && inputs.film` is false, so there is no film upload. `FILM` is empty, so the step takes the old path.
* **Finding 2 (Nit, noisy log): fixed in the patch.** The screenshots step is `if: ${{ always() && !inputs.film }}` (W3).

## The diff's other changes (the breaker's M1 and m1-m3; the breaker rules on them itself, these are my checks on the changed lines)
* **The non-film path is unchanged.** Both new early exits (`:70`, `:96`) are guarded by `FILM`. Every other changed line is inside `film()`.
* **A failed film is never kept (M1).**
  * `:318-326`: the video is saved only when `failed === 0`. `video.delete()` always runs. On failure, every `*.webm` in `OUT` is removed (`OUT` always exists by then; it is made at `:231`).
  * F7, F8 and F9 each check that the folder is empty.
* **The recording ends at the set-up step.**
  * `:275`: the code step and the set-up step are raced. On `set-up` the context is closed at once.
  * The real page puts `data-step={stage.step}` with the value `"set-up"` on one element (`web/src/modules/platform/password-sign-in.tsx:147`, `:28`), so the selector matches the app.
  * The promise that loses the race is still handled through `Promise.race`, so there is no unhandled rejection.
  * After the close, `state()` reads "another page" (every `count()` is caught), and the `finally` sign-out fails quietly. F8 checks the line, that the key never reaches the output, and that the folder is empty.
* **The password stays dots (m1).** `:251` `hidden()` uses `getByText`, which matches substrings, ignores case and normalises whitespace, and also checks the title. The type and `hidden()` are checked after typing, again before Next, at the code step and at Home. F9 checks this, and also that the password was never submitted.
* **Stop lines use fixed words (m2).**
  * `:245` `state()` returns one of five fixed phrases.
  * Inside `film()`, nothing calls `pageState`, `innerText` or the page address any more. The remaining calls are in the walk's own path, which this diff does not touch.
  * `scrub()` (`:224`) works longest value first and includes each value's encoded form. It is now only a backstop.
* **The test's own isolation.** `walk()` now drops an inherited `WALK_FILM`, `WALK_SHOTS` and `SMOKE_INSECURE` before it applies a case's own environment. Correct.
* **W0 reads the workflow correctly.** It reads the workflow itself once the workflow has the input, and the patch applied in a temp folder otherwise. If the patch does not apply, W0 fails and W1-W4 then fail on the unpatched file, so drift from main cannot pass unseen.

## Findings (new, on changed lines)

### 3. Nit: the PR body still says the test skips "F1-F7" (bug class: stale wording)
* **Where:** `product/qa/reviews/claude-runtime-film-staging-signin.pr-body.md:43`, "prints SKIP for F1-F7". The test now says F1-F9 (`check_film_staging_signin.ts:158-159`).
* **Fix:** change "F1-F7" to "F1-F9".

## Questions (left-out work, for the tech lead)
* **The row's step 2 is not in this PR.** The workflow input and the `film-signin-<run>` upload exist only as the proposed patch, because P-314's Stop check refused the lane's change to the workflow file (the refusal is quoted word for word in the PR body). The row's "left for the founder's merge (pipeline path)" therefore needs a separate pipeline PR made from the patch.
  * I reviewed the patch's text and approve it as written. A pipeline PR that applies it unchanged carries the same text. That PR still needs its own review on its own head under §6.
  * Until it merges, nobody can make a film by hand.
* **Still open from round 1:** the email is visible in a public artifact (the tech lead's or the founder's call), and the hand run owed after the merge and a deploy.

**Verdict: Approve.** Round 1's Important finding is fixed with a test that fails without the fix. No Important finding is open, and Nit 3 does not block. The PR may be labelled `review: approved` for 7d16858b3f7e2c39479b99468f3b49ba88d8e0ed only; any push after this needs a diff-only review of that push (§6). The breaker's own verdict on M1 and m1-m3 is separate from this one.

Reviewer: Approve 7d16858b3f7e2c39479b99468f3b49ba88d8e0ed

## Round 2, the push after it (diff only, head c08ced239e06daf3856abf6f041485668392f6aa)

1 Important, 1 Nit, 0 Pre-existing

Reviewer: Opus 5.5 (P-303), the same reviewer context, under root `REVIEW.md` §6 (a push after an Approve is a diff-only review and counts as a round). I read only `git diff 7d16858b3f7e2c39479b99468f3b49ba88d8e0ed..c08ced239e06daf3856abf6f041485668392f6aa`, not counting this file and the break report. To answer "could the watch give a false FAIL on the real page", I also read the real sign-in source it runs against (`web/src/modules/platform/password-sign-in.tsx`, `web/src/components/ui/controls.tsx` `Input`) and the installed `react-dom` 19.2.7. This is still a risky PR (sign-in). Nothing was sent to staging or to any outside host. I changed no code, made no commit and checked out nothing. My temp files are under `/tmp/claude-0/s/307718573773/scratchpad/reviewer3/`.

## What I ran
* `tsx studio/tests/check_film_staging_signin.ts` at the head, from `prototype/`: **22 PASS, 0 FAIL, exit 0** (F1-F12, U1, W0-W4).
* A probe against the real kind of field. I bundled a React 19.2.7 controlled `<input type="password" value={pw} onChange=…>`, which is exactly what `password-sign-in.tsx:190` renders through `Input` (`controls.tsx:42` spreads every prop onto `<input>`). I opened it in Chrome through Playwright, typed a password with `pressSequentially`, and ran the head's own `LOOK` text, cut from the file at c08ced23:
  * before typing: `""`;
  * after typing: `"password"`.
  * `getAttribute("value")` returns the typed password, and `document.documentElement.outerHTML` contains it.

## Scope
* **Nothing outside `film()` changes behaviour.** In `check_r15_staging_walk.ts`, the hunks outside `film()` are the header comment only (`:43-49`). The walk without `--film` is the same as at 7d16858b, which round 2 already checked against origin/main.
* **Nit 3 (the PR body said "F1-F7"): fixed.** `pr-body.md:43` now says "SKIP for F1-F12".

## Findings (new, on changed lines)

### 4. Important: the watch fails every film on the real staging sign-in page (bug class: false positive; the test stub is not faithful to the real page; root cause)
* **Where:** `check_r15_staging_walk.ts:271`, which folds `document.documentElement.outerHTML` and fails the film if the password is anywhere in it. This check runs at `:299`, right after typing, through `seen(true)`, and on every 150 ms tick.
* **Why it fails:** the real password field is a React controlled input (`password-sign-in.tsx:190`, `value={password}`). On every update, React DOM 19 copies the value into the `value` attribute: `updateInput` → `setDefaultValue` → `node.defaultValue = value` (`react-dom-client.production.js:1129-1133, 1190-1194`). So once the password is typed, the DOM holds `<input type="password" value="<the password>">`. That serialised attribute is not shown on screen: the browser still draws dots. But `LOOK` returns `"password"`, so the film stops at "typing the password" with "the page showed the password in clear, or a password field stopped being one". This happens on every staging run, so no film can ever be made, which defeats the row (FILM-STAGING-SIGNIN).
* **Why the tests stay green:** the stub (`check_film_staging_signin.ts:74`) uses a plain `<input id="pw" type="password">`. Typing into it never writes the attribute, so F1-F4 pass against a page that does not behave like the real one.
* **Fix:**
  * In `LOOK`, leave out the `value` attribute of fields that are `type="password"`. One way: serialise a clone with `input[type=password]`'s `value` attribute removed, or walk the attributes and skip `value` on password inputs. Keep every other attribute, and keep the `value` attribute of any non-password field.
  * Add a stub mode whose password field mirrors its value into the attribute, as React does (`oninput = (x) => x.target.setAttribute("value", x.target.value)`), and make F1 (or a new case) run against it and require exit 0 and a kept film. That case fails without the fix.
  * F11's placeholder case should still fail after the fix: the placeholder is on the code field, not on a password field.

### 5. Nit: two overlapping looks can wipe a sighting (bug class: race, last write wins)
* **Where:** `check_r15_staging_walk.ts:280`, `saw = await look()...`. The 150 ms tick and a step's `seen(true)` can both be waiting on `look()` at once. If the one started earlier returns a sighting and the later one returns `""`, the `""` overwrites it.
* **Effect:** text that showed only for a moment (not the remembered `xrFilmSaw` cases) could then be missed, if no later look sees it.
* **Fix:** `const r = await look()...; saw ||= r;`. A sighting is then never cleared.

## Other checks asked for (no finding)
* **Set-up selectors on a normal code step:** the real page renders `data-step={stage.step}` (`password-sign-in.tsx:147`), which is "code" on a normal sign-in, and `[data-set-up-key]` only when `setUp` (`:156`). `[data-set-up]` (`:150`) is not one of the selectors. So there is no false set-up sighting.
* **A password field that changes type:** the real field never changes `type`. On Next, React unmounts it (the code branch returns early), so it drops out of `querySelectorAll("input")` and is not flagged.
* **Timer and async hygiene:**
  * The interval is created after `newContext` and cleared in `finally` on every path.
  * `seen()` catches `look()`'s rejection after the context closes, and `ctx.close()` is `.catch`ed, so there is no unhandled rejection.
  * The film is saved only when `!failed`, and a sighting always adds a fail in `finally` (`:346`), so a film is never saved after a recorded sighting. Finding 5 is the only gap.
  * The last look in `finally` has no timeout of its own if the page hangs. It is bounded by the walk's own job timeout, so this is not a finding.
* **F11 and F12 prove what they claim** against the stub:
  * F11: each mode needs exit 1, the expected words, no film kept and no value or key printed. The 40 ms set-up blink can only be caught by the observer, so F11 does test it.
  * F12: the password "reaching" lands in the stuck-step line, and F12 checks that the line is withheld whole with no `<hidden>`.
  * Neither case covers Finding 4.

**Verdict: Block** (REVIEW.md §6: an open Important after round 2 is a Block; the tech lead decides). Fix list: Finding 4 (do not count the password field's own `value` attribute, plus a React-like stub case that has to pass). Finding 5 is optional. The PR must not be labelled `review: approved` for c08ced239e06daf3856abf6f041485668392f6aa. A round 3 needs the tech lead's `Lead allows round 3:` line, or a fresh reviewer under §6.

Reviewer: Block c08ced239e06daf3856abf6f041485668392f6aa
