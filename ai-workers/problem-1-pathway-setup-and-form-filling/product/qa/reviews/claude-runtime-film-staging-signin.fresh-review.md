# Fresh review: FILM-STAGING-SIGNIN (R1.80), PR #7376, head 06fcc0a27fc59b6b903a93dd16b8ab8825446da0

0 Important, 2 Nit, 0 Pre-existing

Reviewer: a fresh Opus 5.5 context with no earlier round on this PR (root `REVIEW.md` §6). I reviewed the whole head: `git diff origin/main...06fcc0a2`.

This is a risky PR: it touches sign-in and proposes a CI workflow change. It is not a screen, so there is no concept check and no journey score.

What I did:
* I formed my own view from the code first. Only after that did I read the earlier `review.md` and `break-report.md`.
* I changed no code, made no commit and checked out nothing.
* Nothing was sent to staging or to any outside host.
* My temp files are under `/tmp/claude-0/s/307718573773/scratchpad/fresh/`.

## What I ran
* **The row's test,** from `prototype/`: `PLAYWRIGHT_BROWSERS_PATH=…/pw tsx studio/tests/check_film_staging_signin.ts` gave **22 PASS, 0 FAIL, exit 0** (U1, F1-F12, W0-W4).
* **The film mode against two React 19.2.7 stand-ins** (the studio's own `react-dom`):
  * **The breaker's `rstub.mjs`:** exit 0. Every film line is a PASS, and the folder holds one `film-signin.webm` (111 kB).
  * **My own stand-in, `fresh/real/app.jsx`,** built to copy the real tree in `password-sign-in.tsx` and `frame.tsx`:
    * the outer `div[data-password-sign-in][data-step]` and the `<form>` are reused between the password step and the code step;
    * `Field` uses `cloneElement` with `useId`, and the code field has the hint "For <email>";
    * the password field is controlled, so React writes the typed password into its `value` attribute;
    * `readOnly={busy}`, `setPassword("")` after the door answers, a header with "Sign out", a `[data-home]` page with a Sample firm name and a Sample staff name, and Sign out back to the card.
    * Result: exit 0, every line a PASS, one 1440 x 900 video (205 kB).
  * **The same stand-in with the door answering `set-up`:** the outer div's `data-step` attribute changes on the reused node, and `[data-set-up-key]` appears. Result: `FAIL  film: keeping the film to a sign-in (stopped while pressing Next): the page showed an authenticator set-up step or key; the recording was ended at once`, then "the recording was deleted", exit 1, and an empty folder.
* **The patched workflow:**
  * The patch applied cleanly (`git apply`) to a temp copy of `.github/workflows/staging-walk.yml`.
  * `yaml.safe_load` parses it: `workflow_dispatch.inputs.film` is `{type: boolean, default: false}`.
  * `bash -n` passes on the walk step's `run`.

## Checks asked for

**(a) Without `--film`, the walk is as on origin/main.**
* Outside `film()`, the diff only does these things:
  * adds `FILM` and its usage line;
  * adds two film-only early exits (`:73` `SMOKE_INSECURE`, `:98` the secret's shape);
  * makes the screenshots folder only when not filming (`:78`);
  * adds `if (FILM) process.exit(await film())` (`:367`) before the walk's first step.
* With a valid `<url>`, every line runs as before.
* The only change seen without `--film` is that an argument starting with `--` now prints the usage line and exits 2. On main, `new URL("--x")` threw instead. That is an invalid call either way, so it is not a finding.
* The workflow calls the walk unchanged on a `workflow_run`.

**(b) The film works on the real page.**
* The selectors match the source:
  * the heading "Sign in to your firm" (`frame.tsx` `SignInCard`, one `h1`);
  * the labels "Email" and "Password" (`Field` `htmlFor`);
  * the button "Next";
  * `[data-step="code"]` and `[data-code-field]` (`password-sign-in.tsx:147,167`);
  * `[data-home]` (`home-page.tsx:121`);
  * one "Sign out" (`frame.tsx` controls).
* The film does not navigate, and neither do sign-in or sign-out in `session.ts`, so `seen(true)` never reads a context that is being torn down.
* **The watch gives no false FAIL at any step:**
  * On Next, React unmounts the password `Field`: in the form's children, index 1 goes from `Field` to `error ? Notice : null`. The `Field` at index 0 is reused, so the email input becomes the code input, and that input was never `type="password"`.
  * So `xrWasPassword` never fires on the real page.
  * The password field's own `value` attribute is left out of the HTML that `LOOK` reads (`:266-268`), which closes earlier Finding 4.
  * "For <email>", the firm and staff names, and the card after Sign out hold no password.
* **The watch does fail the film when it should.** A set-up step, whether a new node or the attribute changing on the reused div, is caught by the observer's `attributeFilter: ["type","data-step","data-set-up-key"]` and `childList`, and by `LOOK`'s first test. My set-up run above shows it.

**(c) Each "Done when" claim is proved by a test that fails without the change.**

| Claim | Test | What it checks |
|---|---|---|
| The video exists at 1440 x 900 | F2 | reads the WebM track's PixelWidth and PixelHeight |
| No email, password or code reaches stdout | F3 | stdout and stderr, every code of the key for ±2 steps, any 6-digit number, file names |
| The test exits 0 | F1 | the walk exits 0 |

* Without `--film` the walk exits 2 on the usage line, so F1-F6 fail.
* F4a-e prove the order, recording mode, the dots, the code and the 3 s hold.
* F5 proves no passkey step, and F6 proves the first address is `/home?recording=on`.

**(d) The patched workflow.**
* It is valid YAML, and the shell passes `bash -n`.
* The film branch sits after `set +e`, so `rc=${PIPESTATUS[1]}` is the walk's exit code; then `set -e` and `exit "$rc"`. `FILM` is always set (empty on `workflow_run`), so `set -u` cannot trip on it.
* **On a `workflow_run`:**
  * `inputs.film` is empty, so `[ "$FILM" = true ]` is false;
  * `always() && !inputs.film` is true, so the screenshots upload as before;
  * `success() && inputs.film` is false, so there is no film upload.
* **A film run with no video is red on every path:**

  | Path | Result |
  |---|---|
  | A bad secret, `SMOKE_INSECURE=1`, any stop, a crash | walk exit ≠ 0, step red, no upload |
  | The quiet check skips (exit 0) | upload `if-no-files-found: error`, red |
  | Dispatched from a branch other than main | the gate is red |

* There is no new trigger, permission, secret or variable: W4 checks this, and I checked it by eye.

**(e) House rules.**
* No personal names: the test makes a random `film-walk-sample-…@example.com` email.
* No secret values in any file.
* The secret reaches the walk only on stdin.

**(f) Async hygiene.**
* The 150 ms interval is cleared in `finally` on every path. It is started only after the last statement that could throw before `try`.
* `seen()` catches `look()` and `ctx.close()`, and `saw ||= r` means a sighting is never wiped (earlier Nit 5).
* A sighting or a failure always adds to `failed`, so `saveAs` never runs. The original temp video is deleted, and on failure every `.webm` in the folder is removed.
* A set-up sighting closes the context at once, and the main path's next await throws into `catch`. `catch` stays silent when `saw` is set, and `finally` writes the single fixed-words FAIL.
* No rejection is left unhandled. Every printed line goes through `say()`, which withholds the whole line if it contains a value.

## Earlier findings, checked closed

| Finding | Status | How I checked |
|---|---|---|
| Reviewer 1: a film run with no film could end green | Closed | F10, W3, and (d) above |
| Reviewer Nit 2: screenshots upload on a film run | Closed | `!inputs.film` |
| Reviewer Nit 3: "F1-F7" in the PR body | Closed | the body now says F1-F12 |
| Reviewer 4 / breaker r3-1: React's `value` attribute fails every real film | Closed at the root cause | `:266-268`; the stub now writes the attribute (`check_film_staging_signin.ts:78`, checked by F4c); my React stand-in passes |
| Reviewer Nit 5: a later empty look could wipe a sighting | Closed | `:282` |
| Breaker M1: a failed film was kept | Closed | F7, F8, F11; my set-up run |
| Breaker m1-m3 | Closed | F9, F7's exact line, F10 |
| Breaker n1-n3 | Closed | F11, F12 |

The breaker's round-3 "limits against a deliberately hostile page" are noted limits, not findings. The staging page does none of those things.

## Findings

### 1. Nit: `scrub()` is named, but no such function exists (bug class: stale wording)
* **Where:**
  * `prototype/studio/tests/check_r15_staging_walk.ts:46`: "a line scrub() would have to change is withheld whole";
  * `product/qa/reviews/claude-runtime-film-staging-signin.pr-body.md:16`: "Every film line passes through `scrub()` (the email, the password and each code made are replaced)";
  * the same file, `:62`: "`scrub()` stays as a backstop, longest value first".
* **What the code does instead:** the code has `say()` (`:228`), which never replaces a value. It withholds the whole line and fails the film. The code is stricter than the words, so this is not a leak.
* **Fix:** say "`say()` withholds any line holding a value (or its address form) and fails the film" in the header and in both body lines.

### 2. Nit: a film with a refused first code is kept (bug class: unchecked retry path)
* **Where:** `check_r15_staging_walk.ts:317-326`.
* **What happens:** if the first code is refused, the second attempt clears the field and types the next step's code. That can take up to 30 s, with "Not signed in" on screen. If it then reaches Home, the film passes and is kept.
* **Effect:** nothing leaks; the code is spent. But the film no longer goes code → Home without a refusal, which the row's film order expects.
* **Fix (one of these):**
  * print a fixed PASS/INFO line when attempt 2 was used, so whoever reads the run knows the film has a refusal in it;
  * or fail the film on attempt 2, and let the next hand run make a clean one.

## Questions (left-out work, for the tech lead)
* **The row's step 2 is not in this PR.** The workflow input and the `film-signin-<run>` upload exist only as the proposed patch (`claude-runtime-film-staging-signin.workflow.patch`), because P-314's Stop check refused this lane's change to the workflow file. I reviewed the patch as written and found no fault in it. A pipeline PR that applies it needs its own review on its own head, and until it merges nobody can make a film by hand.
* **Still the tech lead's call:**
  * The smoke staff user's email is visible in a public 7-day artifact.
  * The deactivation walk is skipped on a film run.
* **Still owed after the merge and a deploy:** the hand run, to compare its firm name and staff person with the film copy's first screen.

**Verdict: Approve.** No Important finding is open. On this risky PR, every earlier Important is fixed, each with a test that fails without the fix. Both Nits are wording or film-quality issues and do not block. This approval is for 06fcc0a27fc59b6b903a93dd16b8ab8825446da0 only; any push after it needs a diff-only review of that push (§6).

Fresh reviewer: Approve 06fcc0a27fc59b6b903a93dd16b8ab8825446da0
