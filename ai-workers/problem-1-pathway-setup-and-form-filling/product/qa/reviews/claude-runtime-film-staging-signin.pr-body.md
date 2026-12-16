Title: runtime: R1.80 FILM-STAGING-SIGNIN — the staging walk can film a real staff sign-in (--film; the workflow input film as a proposed patch)

No migration, no schema, no money or permission change. No shared contract changed. No app code changed. **No workflow file is changed by this PR** (this lane's Stop check refuses it, P-314, below): the workflow change is carried as a proposed patch, `product/qa/reviews/claude-runtime-film-staging-signin.workflow.patch`, for the tech lead's or the founder's own PR.

## For the founder (three lines)
1. The staging walk can now film the sign-in (`--film`), tested against a stand-in page. The button for it (Actions → staging-walk → Run workflow → tick "film" → artifact `film-signin-<run>`, 7 days) is NOT in this PR: a builder lane may not change a workflow file, so that 31-line change waits as a ready patch for the tech lead or you to put in (one command, below). Until then nothing about the walk changes.
2. The video shows what a person watching a real sign-in sees: the smoke staff user's email, the password as dots, the 6-digit code (spent when used), then Home for 3 seconds and Sign out. The log, the summary and the file name hold none of them. This repository is public, so anyone signed in to GitHub can download that artifact for its 7 days: the email on it is as public as the film will be.
3. After this PR and the workflow patch are both on main and deployed, one hand run is still owed: its video must show the same firm name and staff person as the film copy's first screen; if not, the lane says what differs and stops.

## Explainer
What changed: `check_r15_staging_walk.ts` takes `--film` after the URL. With it the walk does none of its usual steps: it records one Playwright video, 1440 x 900, of `/home?recording=on` (IR-1's recording mode) → the sign-in card → the email typed → the password typed (dots) → Next → the authenticator code typed → Home, held 3 seconds → Sign out. The proposed patch gives `staging-walk.yml` a `workflow_dispatch` input `film` (boolean, default false) that passes `--film` and uploads the video as `film-signin-<run>` for 7 days.
Why: decision P-1039 (the founder, 16 Dec): Film 1 opens on a real staff sign-in on staging. Row FILM-STAGING-SIGNIN (Lead 2, 16 Dec), item R1.80.
What could break: nothing on a run without the input: the walk's own path is untouched (the new code runs only under `--film`; the usage line gains `[--film]`; the screenshots folder is made only when not filming). A film run signs in once as the smoke staff user, under the same gate (main only), quiet check and 4-minute budget as the walk, so it cannot meet a deploy's smoke test.

## What and why
* `prototype/studio/tests/check_r15_staging_walk.ts`: `--film` (the header's "Film mode"); a `film()` function, called before the walk's own steps. No passkey, no decoy probe, no case, no screenshot (a screenshot's masks would be drawn into the video). Every film line passes through `scrub()` (the email, the password and each code made are replaced), and a stop prints the step's name and the page's known state, never an error's own words (Playwright's call log can quote typed text). Before the recording starts it waits (up to about 40 s) for the start of a 30-second code step, so the code is typed without a pause on screen. A step that does not pass is a FAIL and exit 1 whatever `WALK_GATE` says: a film run exists only for its video.
* `product/qa/reviews/claude-runtime-film-staging-signin.workflow.patch` (proposed, not applied; apply on a branch from main with `git apply ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reviews/claude-runtime-film-staging-signin.workflow.patch`): the input `film`; `FILM: ${{ inputs.film }}` in the walk step's environment (never pasted into the script); under it the step runs the film mode alone and writes its lines to the summary; one more upload step, `if: success() && inputs.film`, `if-no-files-found: error` (a failed film is never uploaded; a film run that made no video is red); the masked-screenshots upload only when not filming. Triggers, permissions, the role and the secret read are unchanged. The test's W0-W4 apply the patch to the workflow in a temporary folder and check the result, so a main that drifts from the patch fails here; once the workflow has the input they read the workflow itself.
* A failed film is deleted, never kept; the recording ends at once if the page asks to set up an authenticator (it would show the key); the password must stay dots (a password field before and after typing, no visible text or title holding it); a stop prints fixed words only (the step and one of a few known states), never page text or the address; a secret of the wrong shape, a password or email under 6 characters, or `SMOKE_INSECURE=1` is a FAIL and exit 1 in film mode.
* `prototype/studio/tests/check_film_staging_signin.ts` (new; the row's "Done when" test): runs the film mode against a stubbed sign-in page served from the test on 127.0.0.1 with a Sample secret made in the test.

The Stop check's refusal, word for word (try 1 of 3 at this step; the lane did what it says):
> Rule P-314: this copy may not stop yet (stop-check.sh, the Stop checks of P-314, P-521 and P-387 and the parts below):
> - Rule P-314: this runtime copy changed the tech lead's files (rules, skills, settings, decisions, backlog; P-521, P-387). Fix: undo them (git checkout origin/main -- <file>) and propose the change in your PR or to the tech lead:
> .github/workflows/staging-walk.yml
> Fix: do the fix each line above names, then stop.

Deviations, said here rather than silently (for the tech lead):
* The row's step 2 and touch list ask this lane for the workflow file; the lane's Stop check refuses it, so the change is proposed as a patch and this PR is no longer a pipeline-path PR.
* The row's touch list names the walk and the workflow only; its "Done when" asks for a test, so one new test file is added.
* On a film run the deactivation walk (R15-C4) does not run either: a film run is for the video, and that walk deactivates and reactivates a staff member. Without the input it runs as before.
* A film run fails (exit 1) when the film is not made; the walk itself stays report only.

## Done when
A test runs the walk's film mode against a stubbed sign-in page and checks that the video file exists at 1440 x 900 and that no email, password or code reaches stdout, and it exits 0: `check_film_staging_signin.ts`, **22 passed, 0 failed, exit 0** in this cloud copy (with a local stand-in for Playwright's ffmpeg, below; CI has the real one).
* F1 exit 0, every film line a PASS · F2 one video `film-signin.webm`, alone in its folder, track 1440 x 900 · F3 nothing printed and no file name holds the email, the password, the key, a code or any 6-digit number · F4a-e the order, recording mode on, the values as given in a password field, the code of the current step, Home held at least 3 s · F5 no passkey press, no passkey or `/api/` call · F6 the first address is `/home?recording=on` · F7 a page stuck at the code step: exit 1, a FAIL naming the step and a known state, still no value, the failed film deleted · F8 a page that asks to set up an authenticator: exit 1, the recording ended and deleted, the key never printed · F9 a password field that turns to text while typed: exit 1 before Next, no film · F10 a wrong-shaped or cut secret, a short password, `SMOKE_INSECURE=1`: FAIL, exit 1 · F11 the film is watched for its whole length: a set-up key shown for 40 ms, the password written late on Home in spaced capitals, the field turned to text at Next, the password as a placeholder: each exit 1, no film kept · F12 a password made of the film's own words: the line is withheld whole, exit 1 · U1 a wrong option: usage, exit 2 · W0-W4 the proposed patch applies and gives the workflow's shape (input, `--film` only under it, the artifact, its 7 days, uploaded only after a green step, triggers, permissions and secret read as before).
CI `ci` and `pr-suites` green on the head; "Reviewer: Approve <head sha>" and the breaker's report with no open finding. Not met as the row words it: "the PR left for the founder's merge (pipeline path)" — the workflow part is a proposed patch (P-314, above).
Stop after 3 tries: 1 try used on the build; 1 on the refused workflow step.

## Mutation
Two faults planted in the walk together, then taken out: the Home pause cut from 3 s to 0.3 s, and one film line printing the email without `scrub()`. `check_film_staging_signin.ts`: **13 passed, 3 failed, exit 1** (of the 16 checks at d3fa696e): F3 ("the email, the email's name part"), F4e ("327 ms"), F7 (the email printed). The round-1 fixes each have their own failing-then-passing case: F7's "film deleted" half, F8, F9 and F10 are new and fail on d3fa696e's walk (a kept video, exit 0 on a bad secret, a PASS with the password in clear: the breaker's and reviewer's own runs).

## Checks
* `check_film_staging_signin.ts` 22/0, exit 0. This cloud image has no Playwright ffmpeg for 1.64 (`videoGap()`: ffmpeg-1013 missing; the download host is not allowed here), so the run used a stand-in outside the repository (the image's older ffmpeg, VP8). On a machine with no recorder the test prints SKIP for F1-F12; in CI (`CI` set) a missing recorder is a FAIL, never a silent pass.
* `eslint` on both test files: 0 problems. At d3fa696e: `run-suites.sh --changed origin/main..HEAD` **exit 0** (8 suites PASS, 0 FAIL), `graph.mjs --check` exit 0, `count-any.mjs --against origin/main` 413, the same as the base.
* Not walked on staging from this lane (the walk runs on main only, with the staging role): the selectors are the walk's own, plus `[data-home]` (`web/src/modules/platform/home/home-page.tsx`) and the address `/home`, read in the source.

Duplicate check: read origin/main e80d1fad9924359710bce52f800541d79a4e63a8 at 12:51 IST 16 Dec (the desk's brief): no open PR or lane adds video to the staging walk. Searched again at 38e482cbeb: `git grep -n "film" .github/workflows/staging-walk.yml` and `git grep -n "recordVideo" prototype/studio/tests/check_r15_staging_walk.ts` on origin/main find nothing; `BACKLOG.md` has FILM-PIN (the film script's pin to main), not this; none.

Task spec: `task-spec.py FILM-STAGING-SIGNIN` finds no row in `BACKLOG.md` yet (the tech lead shaped it on 16 Dec; the brief came through the Founder desk), so this PR is built from that brief, word for word in "Done when" above.

Docs read: none (no new library API; `recordVideo`, `video.saveAs` and `pressSequentially` are already used in `tests/demo/capture-demo.ts` and `tests/journeys/`).

Cost: US$0 (GitHub minutes on a public repository; one secret read and one Cognito sign-in per film run). Context share: about 30%.

* CI `fast` was red on 8b0cc060: `check-gate-b.mjs` 233 passed, 3 failed (236/0 on main). Cause: the test spelled the patch's path folder by folder ("product", "qa", "reviews") and also lists folders, so `select-suites.mjs` read it as a reader of every file under `tests/qa/`; `change-kind.sh` then called the old records PR #1459 "code" and gate B's three replays of it failed. Fix: the test finds the patch by its file name (`git ls-files`). After it: `check-gate-b.mjs` 236/0, `change-kind.sh` says records for #1459 again, the film test 22/0, `typecheck.mjs` PASS, eslint clean; the selector still picks this test for its own files.

Flaky-reason: the waits the flaky guard lists are the subject of the film, not retries of a flaky step: the walk waits for the start of a 30-second code step and holds Home for the 3 s the row asks for; the test's stub pages show a set-up key or a password after a set delay to prove the film's watch catches them, and one timer stops a walk that hangs.

## Review findings, each answered once
* Reviewer round 1 on d3fa696e093d942f9b71715f720911d0eaa4be9d: **Changes**, 1 Important, 1 Nit (`qa/reviews/claude-runtime-film-staging-signin.review.md`).
  * Finding 1, Important (a film run with no film could end green: a bad secret and `SMOKE_INSECURE=1` exit 0, `if-no-files-found: warn`): fixed in this push: both exit 1 in film mode (F10), the upload is `if-no-files-found: error` (W3).
  * Nit 2 (the masked-screenshots upload warns on every film run): fixed in the patch: `if: always() && !inputs.film` (W3).
* Breaker round 1 on d3fa696e: **not ready**, 1 Major, 3 Minor (`qa/reviews/claude-runtime-film-staging-signin.break-report.md`). In 15 runs against hostile pages no value reached stdout or stderr except through m2.
  * M1 (a failed film was still saved and would be uploaded; an authenticator set-up step would show its key for 30 s): fixed in this push: a failed film is deleted and never saved, the recording ends at once at the set-up step, the upload runs only after a green step (F7, F8, W3).
  * m1 (the password field was checked before typing only): fixed: checked after typing and again before Next, and no visible text or title may hold the password, also at the code step and at Home (F9).
  * m2 (`pageState()` printed page text and the address, which `scrub()` can miss in changed forms): fixed: film lines use fixed words only (the step and one of five known states); `scrub()` stays as a backstop, longest value first, with each value's address form; a value under 6 characters is refused (F7's exact line, F10).
  * m3 (exit 0 without a film on a bad secret or `SMOKE_INSECURE=1`): fixed, as reviewer finding 1 (F10).

* Reviewer round 2 on 7d16858b3f7e2c39479b99468f3b49ba88d8e0ed: **Approve**, 0 Important, 1 Nit. Finding 1 fixed at the root cause (every film run with no video is red, the quiet-check skip included); the patched workflow is valid YAML and leaves a `workflow_run` event as it was; without `--film` the walk is as on main; the test 20/20.
  * Nit 3 (the body said the test skips "F1-F7"): fixed in the next push.
* Breaker round 2 on 7d16858b: M1 and m1 to m3 **fixed**; 3 new Minor, no Blocker or Major (33 film runs against hostile pages; no value in stdout or stderr in any).
  * n1 (the password check ran at a few moments and read visible text only: a field turned to text at Next or for 300 ms, the password written late on Home, or shown as a value, a placeholder, through a pseudo-element or in spaced capitals, passed): fixed in the next push: the film is watched from its first frame to its last (an observer in the page from before its first script, and a look every 150 ms and at each step: a password field that stops being one; the password, case-folded and without spaces, in the page's whole HTML, its text, any other field's value or the title). A step's look that cannot read the page fails the film. F11, F9.
  * n2 (a set-up step shown for 40 ms, or a key added late, was filmed and kept): fixed: the same watch remembers `[data-step="set-up"]` and `[data-set-up-key]` at any moment and ends the recording. F11, F8.
  * n3 (a password made of the film's fixed words was shown by elimination): fixed: a line that holds a value is withheld whole and fails the film. F12.
  * The breaker's notes, left as they are: a walk killed mid-film leaves Playwright's temporary video in the folder (in CI the step has then failed, so nothing is uploaded; locally the folder is git-ignored); on a failure every `.webm` in the film folder is deleted (in CI the folder is new on each run).

* Reviewer, the push after round 2, on c08ced239e06daf3856abf6f041485668392f6aa: **Block**, 1 Important, 1 Nit. Breaker's re-check on the same head: n1, n2 and n3 **fixed**; one new finding, r3-1, the same cause.
  * Finding 4, Important, and r3-1 (the new watch read the page's whole HTML, and the real page's React password field writes what is typed into its own `value` attribute, so every film on staging would have failed, safely, with no video; the test's stand-in page was plain HTML and did not show it): fixed in the next push at the root cause: the look leaves out a password field's own `value` attribute (every other attribute and every other field still count), and the test's stand-in password field now writes its `value` attribute as React does, so F1 to F4 fail without the fix (F4c checks the attribute holds the password). Also run once against the breaker's stand-in built with the app's own React 19.2.7: exit 0, one video.
  * Nit 5 (two looks at once could let a later empty answer wipe an earlier sighting): fixed (`saw ||= r`).
  * The breaker's noted limits against a page built to defeat the watch (not open findings, by its own verdict; the password would show only in the video, never in a log): a page that overrides the browser's own string functions, zero-width characters, a closed shadow root, a frame, a canvas, a navigation 100 ms after a flip, text shown for under 150 ms. Staging's sign-in does none of these. Left as they are; hardening (an isolated world, the flag kept outside the page) can be a later row if the tech lead wants it.
* Rounds: two reviewer rounds are used, so the head after this push is reviewed whole by a fresh reviewer (REVIEW.md §6), posted as `Fresh reviewer:`.

## On the demo
Nothing on :4400. After the merge: Actions → staging-walk → Run workflow (main) → tick film → download `film-signin-<run>`.

## Questions
* Question for the tech lead: the film shows the smoke staff user's email in clear (typed, and again under the code field), in an artifact any signed-in GitHub user can download for 7 days. Recommendation: accept, since the film itself will show it; if not, the film should use a staff user made for filming.
* Question for the tech lead: the deactivation walk is skipped on a film run (above). Recommendation: keep it skipped.
* Question for the tech lead: the workflow change cannot come from this lane (P-314, above). Recommendation: the tech lead opens the pipeline PR from the patch (one `git apply`), for the founder's merge; this PR can merge first or with it (the test passes in both orders).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoMRxhsgNKULyysgER
