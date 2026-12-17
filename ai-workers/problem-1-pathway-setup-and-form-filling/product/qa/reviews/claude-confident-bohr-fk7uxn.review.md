# Review round 1: claude/confident-bohr-fk7uxn at ac0c6c8d2b

Row R1.80 RECORDER-ON-STAGING (Film 1's recorder on staging). This is test tooling plus a workflow. There is no screen, so screen-review does not apply. Journey test: **not applicable, no score**. The recorder refuses every local address, including the builder's ports, and staging needs the job's secret and main's AWS role, so there is no journey a reviewer can walk. Diff reviewed: `git diff origin/main...ac0c6c8d2b` (4 files). This PR is **risky** under REVIEW.md §5 because it touches a CI workflow and sign-in. Every Important must be fixed, or resolved with a one-line reason, before Approve.

**2 Important, 3 Nit, 0 Pre-existing**

## Evidence I ran
* `cd …/studio && ./node_modules/.bin/tsx --tsconfig api/tsconfig.json tests/check_capture_staging.ts`: **exit 0**. Every line PASSed (43 checks plus the summary line).
* The workflow change in the commit is line-for-line the same as the untracked `qa/reviews/claude-confident-bohr-fk7uxn.workflow.patch` (I compared the +/- lines).
* I read what the web app actually sends on the pages the scenes open: `web/src/lib/api.ts`, `web/src/modules/platform/frame.tsx`, `web/src/lib/demo-chrome.ts`. I also read what staging refuses: `api/src/core.ts:218-224` refuseActorHeader. For comparison I read film mode's protections in `tests/check_r15_staging_walk.ts:219-300`.

## Findings

1. **Important. On staging, the guard fails nearly every scene because of the app's own probe (bug class: guard over-blocks; a claim the tests do not prove).**
   * **What happens.** On every page load, the staff sign-in card and the firm frame ask `GET /api/demo/status` with `x-actor`. This is the DEMO-MENU probe: `web/src/lib/api.ts:120` (useDemoOn), called from `web/src/modules/platform/frame.tsx:41` (SignInCard, through useDemoChrome) and `:109`. Off a local copy, staging answers 404, and the app reads that as "not local".
   * **Why the scenes fail.** `capture-staging.ts:56` (LOCAL_ONLY matches `/api/demo`) and `:69` (push to `faults`) turn that probe into a fault. Then `:276-277` makes the scene FAIL. Every scene that calls `go()` to a staff page reloads the app and fires the probe again: scenes 2, 3, 4, 6, 8 and 11. So the dry recording, Done-when line 2, would read "blocked: a local-only route (/api/demo/status)". It would not read "PASS or the exact missing data".
   * **Why the check misses it.** `check_capture_staging.ts:64-93` runs the guard against a scratch page that makes six requests chosen by hand, not against the app, so it passes.
   * **Fix.** In `requestFault`, separate the app's probe (a GET to exactly `/api/demo/status`) from a call the recorder makes:
     * Still abort it, so it never leaves the browser. The app treats a failed probe like a 404 (`api.ts:120` `() => false`), so the screen stays the same.
     * Do not push it to `faults`. Note it in `capture.json` as "the app's local-copy probe, stopped".
   * **Test.** Add a 2c line in which the scratch page fetches `/api/demo/status` with `x-actor`. The server must never see it and `faults` must stay unchanged. Better still, add one line that loads the built SignInCard (`web/dist`) behind the guard and expects no fault.
   * **My reading of "never sends x-actor".** Letting through only `x-actor` paired with `x-staff-session` on a case call matches staging's own rule (`core.ts:219-221`, IJ-3/IJ-1, the case door). It is product behaviour, not the recorder acting as a simulated person. So it is a correct reading of the brief. The recorder itself sets no header (checks 2a, `:38`, `:46`).

2. **Important. A failed run uploads a video with less protection than film mode (bug class: secret reaches a public artifact).**
   * **Background.** The repository is public (workflow header "Cost … public repository"). For 7 days, any signed-in GitHub user can download the `film-scenes-<run>` artifact. The step uploads it "whatever the verdict" (`staging-walk.yml`, new step, `if: always() && inputs.scenes`). Film mode uploads only after a green step. Film mode also watches the page for the whole film with an init script (MutationObserver) plus a check every 150 ms (`check_r15_staging_walk.ts:242-283`). It catches a set-up step or key that shows even for a moment, a password field that stops being one, and the password anywhere else in the page. On any failure it deletes the recording.
   * **What the recorder lacks.** It has none of those watches. It looks for the set-up step once, in a 30-second race after Next (`capture-staging.ts:151`):
     * If the race ends `"none"` (a slow page, or a set-up step that shows after 30 s), `:153` throws an ordinary error.
     * The loop goes on (`:265-282`).
     * `:274` screenshots whatever is on screen at that moment.
     * `:286-291` deletes the video only for `setUpShown || withheld`.
     * There is no watch for the password in clear after `:148`'s one-time type check.
   * **Crash or cancel.** Playwright writes the raw `<hash>.webm` into `OUT` while it records (`:115` `recordVideo: { dir: OUT }`). An exception thrown out of `run()`, or a job cancel or timeout, leaves that file and the PNGs in `OUT`, and `always()` uploads them.
   * **Fix.**
     * Port film mode's in-page watch: the init script and the `LOOK` check (set-up and password). Any sighting deletes the recording and screenshots, as `setUpShown` does now.
     * If scene 2 fails for any reason, stop the run and delete the video and screenshots. Nothing after a failed sign-in is film.
     * Record into a temporary folder outside `FILM_OUT`, and move files into `FILM_OUT` only at the end of a run that the watch kept clean. Or gate the upload on a marker file that the recorder writes last.
   * **Test.** Add a check line using a scratch page that shows `[data-step="set-up"]` 31 s after Next, or flips a password field to text. The run must end with no `.webm` or `.png` in `FILM_OUT`.

## Nits (at most 3)
* N1 (bug class: filter bypassed). `capture-staging.ts:292` writes `capture.json` (scene notes, error first lines, `blocked` paths) without the `typed` check that `say()` (`:102`) applies to stdout. The artifact is public, and GitHub's `add-mask` covers only the log. Pass the serialized JSON through the same `typed.some(...)` test, and on a hit treat it as `withheld`.
* N2 (bug class: incomplete deny list). `refusedTarget` (`:42-53`) accepts a public host name that resolves to loopback or a private address (for example `localtest.me`, `127.0.0.1.nip.io`). The target is the repository variable, so the risk is low. A `dns.lookup` of the host checked with the same address rules would close the gap.
* N3 (bug class: artifact on film). `:274` screenshots with `mask` every scene. Playwright draws the masks into the page while it takes the screenshot, so they show in the video. Film mode avoids screenshots for this reason (`check_r15_staging_walk.ts:41-42`). That is fine for a dry run, but the real recording should screenshot from a second page, or not at all.

## Questions (left-out work, for the Lead)
* **Which version is reviewed.** The commit at ac0c6c8d2b edits `.github/workflows/staging-walk.yml` directly. The uncommitted PR body in the working tree instead proposes it as `qa/reviews/…workflow.patch`, because a runtime lane may not edit `.github/` (P-314, builders' file limits). The content is identical, so this verdict covers both forms. Push the head you mean to merge. A push after this review is round 2, diff only.
* **The secret's top-level person.** When the secret has no `film` object, the recorder falls back to its top-level person (`:95-96`), which is the smoke staff user that deploy-smoke checks 6 and 8 share. Scene 2 then fails on the firm check, but only after a real sign-in that falls outside film mode's 240-second budget logic. PR Question 2 decides the person. Until then, consider refusing to run without `film`.
* PR Questions 1 (the film mailbox), 3 (dispatch after the merge) and 4 (each run uses up a prospect) are the Lead's to answer. Scenes 5 and 7 do FAIL with "missing: the film mailbox …" before any send (`:129`, `:220`), as the brief asks.

## What held
* The workflow passes inputs through `env` only (no `${{ }}` in shell), so there is no injection.
* film plus scenes is refused, and a self-signed staging is refused.
* On `workflow_run`, `inputs.scenes` is empty, so neither the scenes branch nor the upload runs.
* The `film` fields are masked.
* The secret reaches the recorder only on stdin and is cleared afterwards.
* Running as a program against localhost or loopback exits 2 before it reads stdin.
* The app registers no service worker and opens no WebSocket or EventSource (grep of `web/src`). So `ctx.route` sees every request the page makes.
* Nothing is created by database or seed. Scenes 3 and 4 act through the page, as a person on film does, and the sign-up page is shown but not submitted.

Reviewer: Changes ac0c6c8d2b5603d20c3b5db55c5b37e01a52edb8

# Review round 2: claude/confident-bohr-fk7uxn at 7d26c8cd78

Diff only (REVIEW.md §6, P-277): `git diff ac0c6c8d2b..7d26c8cd78` (5 files: the recorder, its check, the PR body, the workflow patch file, and the workflow returned to main's). I raised nothing outside this diff. Journey test: still **not applicable, no score**, for the reason given in round 1. The PR is still risky (CI workflow, sign-in), so §5 applies.

**0 Important, 3 Nit, 0 Pre-existing**

## Evidence I ran
* `cd …/studio && ./node_modules/.bin/tsx --tsconfig api/tsconfig.json tests/check_capture_staging.ts`: **exit 0**, 58 check lines plus the summary, all PASS. The new lines cover the probe, DNS, watch and settle. This container has no ffmpeg, so the "not kept" lines ran with the stand-in .webm, and the line says so.
* Workflow form: `git diff origin/main..7d26c8cd78 -- .github` is empty. `qa/reviews/…workflow.patch` applied to main's `staging-walk.yml` gives exactly the workflow I reviewed in round 1 at ac0c6c8d2b. So round 1's workflow review stands for the patch (P-314). The upload path is `${{ runner.temp }}/film-scenes` (patch :93). The recorder's private folder is `os.tmpdir()`, which is outside that path.

## Round-1 findings
* **I1 (the guard failed scenes on the app's probe): fixed, root cause.** `capture-staging.ts:89` `isProbe` matches exactly GET `/api/demo/status`. `guard` (:94) aborts the probe before `requestFault`, so the probe never reaches the server and is never pushed to `faults`. It is counted in `capture.json` as `probes`. The check proves this in a real Chromium: the probe was sent with `x-actor`, returned status 0, the server never saw it, and faults stayed at 4 (check :111). A POST to that path or another `/api/demo/*` path is still a fault (check :69). I accept the one-line exemption of `isProbe` from the source scan (see Nit 3).
* **I2 (a failed run uploaded a video with weaker protection): fixed, root cause.**
  * `WATCH_INIT` and `LOOK` (:102-121) are film mode's code, word for word (`check_r15_staging_walk.ts:242-277`). The init script is added before the page opens (:176). It is looked at every 150 ms for the whole film (:181-182), after each scene (:334) and once more at the end (:348). A hit closes the context at once.
  * A failed scene 2 stops the run (:346).
  * Video and PNGs are recorded into `mkdtempSync(os.tmpdir())` (:170). They go to `OUT` only when `keep` (:355: no hit, no withheld line, no failed sign-in, and `video.webm` saved). `settle` copies only `video.webm` and `NN-scene.png` (:126), so Playwright's raw `<hash>.webm` never reaches `OUT`. `video.delete()` runs whatever the outcome (:353).
  * A crash or a cancelled job leaves files only in the private folder, which the upload does not include. `capture.json` is not written then, and nothing else is in `OUT`.
* **The watch closing the context mid-scene (checked as asked).** The step then throws "target closed", which its own try catches. The next line, `if (saw || …) break` (:334), stops before the screenshot or `missingScreen` touches the closed page. Sign-out is skipped when `saw` is set. `saveAs` is skipped, `keep` is false, and the private folder is removed. A look still in flight after `watching = false` can only set `saw`, which makes `keep` false. That is the safe direction.
* **N1: fixed.** The serialized `capture.json` passes the `typed` test (:363), in its raw, URI-encoded and JSON-escaped forms. On a hit, only the verdict is written.
* **N2: fixed.** `refusedResolved` (:68-77) runs before stdin is read and applies the same address rules to every resolved address. A name that does not resolve is refused. The check uses a stand-in lookup with no network. A resolve-then-connect race (DNS rebinding) remains, which I accept for a repository-variable target.
* **N3: fixed.** The screenshots have no masks (:337). The unmasked PNG shows the same frame as the video, and the video shows the email by design (FILM-STAGING-SIGNIN).
* **The fallback person (round-1 Question): answered with a reason I accept.** A failed scene 2 now stops the run and keeps nothing. The final choice is the Lead's PR Question 2.

## Nits (at most 3)
1. **The watch treats a blind look as clean, unlike film mode** (bug class: fail-open check). `capture-staging.ts:123` maps an evaluate failure to `"blind"`, and `:181` ignores it, at the per-scene look (:334) and at the final look (:348) too. Film mode's step look counts blind as a failure (`check_r15_staging_walk.ts:283-284`, "a blind watch proves nothing"). The risk is small. The interval and the in-page `xrFilmSaw` flag cover the film, and a look fails only for a moment, during a navigation. **Fix:** give `seen` a `must` argument as film mode does, use it at :334 and :348, and treat `"blind"` there as a hit, which sets `keep` to false.
2. **The "not kept" check lines pass by construction** (bug class: test proves less than it claims). `check_capture_staging.ts:130` calls `settle(tmp, out, false)` directly, and `settle` with `keep=false` never copies anything. So "leaves no .webm or .png in the output folder" (:138) would hold whatever the watch saw. With no ffmpeg, "it had recorded" is also only the stand-in file the test itself wrote. The watch lines (:137) and the settle lines are real. What no line drives is `run()`'s `keep` expression (:355): delete `!saw` there and every line still passes. **Fix:** export the `keep` decision as a pure function, for example `keepRun({ saw, withheld, signInFailed, hasVideo })`, and add one line per reason that it returns false.
3. **The source scan exempts a whole line by prefix** (bug class: weakened check). `check_capture_staging.ts:42` drops any line starting `export const isProbe = ` from every forbidden-pattern test, not only from the local-route one. Today that line holds only the probe test, so nothing is hidden. **Fix:** exempt only the `/api/demo/status` literal, by removing that literal from the line before the scan, not the line itself.

## What held (in this diff)
* No new header, request or local route in the recorder, and the source scan still passes.
* The watch code is film mode's, word for word.
* Nothing recorded can reach `OUT` before a clean end.
* The `.webm` stand-in exists only in the check, and the line names it. The recorder still refuses to run without ffmpeg (`videoGap`, exit 2), so it never writes a stand-in.
* The test password `Scratch-Pw-9417` is labelled as not a real value.

## Questions (left-out work, for the Lead)
* The round-1 PR Questions 1-4 (the film mailbox, the Owner's sign-in, dispatch after merge, one prospect per run) are still the Lead's. Done-when line 2 (the dry run on staging) can only be proved after the merge, by the run id posted on the PR.

Reviewer: Approve 7d26c8cd78a9ab30f87b341972e64aa6bc7a720f

# Review round 3 (whole head d74c3b8e595a3ff69f45f6a61a9c563b48c67f48)

The whole diff this time: `git diff origin/main...d74c3b8e59` (10 files: the recorder, its check, scene-screens.ts, capture-demo.ts, check_demo_script.ts, the 12 Dec rehearsal check, the demo script, and the PR body, review and workflow patch files). Journey test: still **not applicable, no score**. The PR is still risky (sign-in, CI workflow), so §5 applies.

**1 Important, 3 Nit, 0 Pre-existing**

## Evidence I ran
* `cd …/studio && ./node_modules/.bin/tsx --tsconfig api/tsconfig.json tests/check_capture_staging.ts`: **exit 0**, every line PASS.
* `tests/check_demo_script.ts`: **exit 0**, 7 passed, 0 failed.
* `git apply --check qa/reviews/claude-confident-bohr-fk7uxn.workflow.patch` against origin/main's `.github/workflows/staging-walk.yml`: **applies cleanly**. It masks the top-level, `leaver`, `film` and `rehearsal` fields, refuses film with scenes, refuses rehearsal without scenes, and uploads only when `inputs.scenes` is set.
* A scratch Playwright run (deleted afterwards) with the recorder's own `guard` + `rehearsalGuard`: a local page that answers 302 to `https://accounts.google.com/o/oauth2/auth`. **The page opened Google's sign-in, and `faults` stayed `[]`.** See Important 1.

## Findings
1. **Important. The rehearsal's Google stop misses a redirect hop (bug class: guard bypass; a check that claims more than it proves).**
   * **Where.** `capture-staging.ts:174-177` (`rehearsalGuard`, `ctx.route(GOOGLE_SIGN_IN, …)`). Playwright calls a route handler only for the first URL of a redirect chain. A hop that a 30x sends to accounts.google.com never reaches the handler, and I reproduced this above.
   * **Scenario.** A rehearsal with `--person`, scene 3.2 (`:406`): `goto("https://calendar.google.com/calendar/r")`. With no Google session, Google answers 302 to accounts.google.com. The sign-in page opens, no fault is counted, and the scene can PASS. In the same way, any staging or third-party URL that redirects to Google's sign-in goes through. Hard rule 4 says "any request to accounts.google.com is stopped and counted". The check (`check_capture_staging.ts:148-156`) tests only a direct `goto`. In the headless job, no rehearsal step reaches Google today, so this is a guarantee gap and not a live connect.
   * **Fix.** Also watch `ctx.on("request")`, which fires for each redirect hop (`request.redirectedFrom()`), or `framenavigated`. When the host is `accounts.google.com`, push the fault and close the context. Decide whether rehearsal and `--person` together are allowed at all, since 3.2 then visits Google on purpose. Add a check line for the 302 case.

## Nits (at most 3)
1. **In the job, scenes 2.2 and 2.3 press Connect before they fail "missing: a person"** (bug class: side effect before a guard). `:357` and `:376-379` click Connect first, and only then does `forPerson` (`:277`) throw. A non-rehearsal job run on Maple & Harbour therefore starts a real OAuth start on staging (the POST to connect, a state cookie, then accounts.google.com). The kept video and the public artifact show Google's sign-in, and the firm Desk keeps unconnected gets a Connect pressed. Nothing gets connected. **Fix:** check `PERSON` (that is, call `missing(...)`) before the click.
2. **The Maple & Harbour refusal normalises spacing but does not remove it** (`:170`). `"Maple&Harbour"` and `"Maple  &Harbour"` are not refused. The impact is low: scene 2's exact firm check then fails, and nothing is kept. Still, "any spacing" is not met. **Fix:** compare after removing `\s` entirely, and add a check line.
3. **The keep decision is made before capture.json's secret test** (`:551-562`). If the report holds a typed value, capture.json is replaced, but the video and screenshots have already gone to `OUT`. Also, `typed` (`:223`) omits the `totpKey` text. **Fix:** compute the report and its test before `keepRun`, and feed `!clean` into the decision.

## What held
* No header is set and no local-only route is called. The probe is aborted, not counted. The target and DNS refusals happen before stdin is read. The rehearsal refusal comes first of all (`:197-199`). Rehearsal picks the `rehearsal` person, else the top-level one, never `film` (`:217`). Route order is correct: `rehearsalGuard` is registered last, so it is asked first.
* Person mode reads no secret. `nextKey` pauses stdin after each press, and an early press only re-checks `done()`. One small point: a stray buffered Enter can resume scene 3.2 at once, because its `done()` is true straight after the `goto`.
* Rehearsal's 2.2 and 2.3 branches return before any click. Nothing is seeded, and a missing item is a `missing:` FAIL. I found no personal names, no real firm names and no immigration values.

Reviewer: Changes d74c3b8e595a3ff69f45f6a61a9c563b48c67f48

# Review round 4 (head 250b60821bc975486f4e92c93d6bba9f164c53e6)

Diff only: `git diff d74c3b8e59..250b60821b` (the recorder, its check, the PR body and this file). Journey test: still **not applicable, no score**.

**0 Important, 1 Nit, 0 Pre-existing**

## Evidence I ran
* `check_capture_staging.ts`: **exit 0**, every line PASS. New lines cover:
  * the redirect fault and the stop (faults 1, stopped 1);
  * rehearsal with `--person` refused (exit 2);
  * "Maple&Harbour" refused;
  * no click before `needPerson`;
  * the secret test placed before the keep decision.
* `check_demo_script.ts`: 7 passed, 0 failed.
* The workflow patch still passes `git apply --check` on main.

## Round-3 findings
* **I1: fixed.**
  * `rehearsalGuard` (`capture-staging.ts:179-183`) adds a `ctx.on("request")` listener. It fires on each redirect hop (`redirectedFrom()`) to accounts.google.com, so a direct request is not counted twice: the route aborts that one.
  * The stop callback (`:255`) sets `saw = "google"` synchronously and closes the context. The scene's throw then meets `if (saw …) break`. `saveAs` is skipped, and `keepRun` says "google", so nothing is kept and the exit is 1.
  * The check proves this with a real 302. Google's host is mapped to 127.0.0.1:9, so nothing leaves the machine.
  * Rehearsal with `--person` is refused before stdin and before the address (`:206-207`). That removes scene 3.2's path to calendar.google.com.
* **Nit 1: fixed.** `needPerson` (`:285`) comes before the Calendar Connect (`:367`) and the Gmail provider click (`:390`). The one click before it is "Connect your email" (`:387`), which only opens the provider list and does not leave staging.
* **Nit 2: fixed.** The firm name is compared with all spaces removed (`:171`).
* **Nit 3: fixed.**
  * `holdsSecret(reportOf([]))` (`:567-569`) runs before `keepRun`. A hit increments `withheld`, so nothing is kept.
  * The kept file names are fixed, so the second `reportOf(kept)` adds no value worth testing.
  * `totpKey`'s text is now in `typed` (`:231`).
  * A false positive (for example, an id that happens to contain a used 6-digit code) only discards the run, which is the safe direction.

## Nits
1. **A redirect hop is counted and ends the recording, but it is not stopped** (`:182`). The listener is passive, so the one GET to accounts.google.com has left the browser by the time the context closes. That request carries no credential or code, and no Connect exists on that path. I accept this. The doc comment at `:174-176` already says "looked at", not "stopped". No action needed.

Reviewer: Approve 250b60821bc975486f4e92c93d6bba9f164c53e6
