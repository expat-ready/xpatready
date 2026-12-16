# Break report: FILM-STAGING-SIGNIN (staging walk's film mode), focus secrets

Branch `claude/runtime-film-staging-signin`, head d3fa696e093d942f9b71715f720911d0eaa4be9d. Breaker (Opus), 16 Dec 2026.
Rule tested: no email, password, TOTP key, 6-digit code or session token in stdout, stderr, the step summary, a file
name or the artifact folder, and nothing in the video beyond what someone watching a real sign-in sees (the email,
password dots, the spent code, the email under the code field).

Method: one hostile stub on 127.0.0.1 (`stub.mjs`, 34 lines, a `MODE` switch) and a runner that pipes a made-up
Sample secret (`film.breaker@example.com`, `Sample pass é1`, key `JBSWY3DPEHPK3PXP`) into
`check_r15_staging_walk.ts http://127.0.0.1:<port> --film` with WALK_FILM in the scratchpad. I pulled frames from the
videos with ffmpeg-1011 (`-r 1`) and looked at them. Below, "walk" means
`P/prototype/studio/tests/check_r15_staging_walk.ts`. Staging and outside hosts were never contacted.

## Findings

### M1 (Major): a failed film is still saved and uploaded publicly, including a set-up step that shows an authenticator key
- Stub `MODE=setup`: after Next, the page shows `<div data-step="set-up">` with a key. This is what the real
  `web/src/modules/platform/password-sign-in.tsx` shows at step "set-up" (`[data-set-up-key]`), for example when a
  staging reset leaves the smoke user with no authenticator enrolled.
- Expected: no recording of anything beyond the sign-in. A failed film leaves no video.
- Actual: `FAIL film: pressing Next: timed out`, exit 1, and yet `film-signin.webm` (383 kB) is kept. Frame 30 shows
  the key in clear for about 30 s (`waitFor('[data-step="code"]', 30 s)`). The walk saves the video on every path:
  `saveAs` runs after `finally`, whether the film failed or not. The workflow step
  `if: ${{ always() && inputs.film }}` then uploads it as `film-signin-<run>` to a public repository for 7 days.
  More broadly, any failure screen (server error text, a half-loaded Home) is published the same way, while the log
  says "no film to use".
- Fix: when `failed > 0`, delete the recording (`video.delete()` and any `*.webm` in OUT) and do not `saveAs`. Also
  race the code step against `[data-step="set-up"]` with a short timeout and close the context at once if set-up
  appears. In the workflow, upload only when the step succeeded (`if: ${{ success() && inputs.film }}`), or check
  the walk's exit code.

### m1 (Minor): "the password shows as dots" is checked before typing, not after
- Stub `MODE=flip`: the password input sets `type="text"` on its first `input` event. `MODE=echo` copies the password
  into `[data-sign-in-error]` on the code step.
- Expected: FAIL, and no video kept.
- Actual: exit 0 and every line PASS, including "(the password shows as dots)". Frame f011 of `out-flip` shows the
  password typed in clear. The only guard is `getAttribute("type") !== "password"` before `pressSequentially`, which
  is why `MODE=textpw` (text from the start) holds. Today's staging sign-in has no "Show password" toggle, but
  `callback-page.tsx` already has one, so adding a toggle to sign-in later would leak with a PASS.
- Fix: check `type === "password"` again after typing and right before Next. Check that no visible text node holds
  the password, e.g. `q.getByText(PASSWORD).count() === 0` and `document.title` before Next and on the code step.
  If either fails, FAIL and delete the video (with M1).

### m2 (Minor): `pageState()` sends page-derived text through `scrub()`, and that misses changed forms of a value
`scrub()` only replaces exact substrings. `pageState` prints `URL.pathname` (percent-encoded) and `innerText` (which
applies CSS `text-transform`, then has whitespace collapsed and is cut at 120 characters). Shown on stdout, so in the
job log, the step summary and `walk.txt` (the 6-digit code is not covered by `::add-mask::` at all):
- `MODE=path`: `FAIL film: pressing Next: timed out (the page: at /u/Sample%20pass%20%C3%A91/<hidden>)`. The
  password is percent-encoded. The email was caught only because it had no characters that need encoding.
- `MODE=codepath`: `at /c/<hidden>/Sample%20pass%20%C3%A91`.
- `MODE=uperr`: `the passkey list error ("SAMPLE PASS É1")`. CSS uppercase defeats the case-sensitive match.
- `MODE=wserr`, password `"Sample  pass\ttab-1"`: `("Sample pass tab-1")`. Collapsed whitespace defeats the match.
- `MODE=wserr`, password `Xq@example.comY` with email `q@example.com`: `("X<hidden>Y")`. The values are scrubbed in
  fixed order (email first), so a password that contains the email leaves its own ends visible.
- Password `e`: every `e` in the fixed text becomes `<hidden>` ("th<hidden> staff sign-in pag<hidden>"), which
  reveals the password by elimination.
All of these need a hostile or changed page, or an odd secret. Staging's own pages do not put these values in the
path or in the passkey list error, hence Minor.
- Fix: in film mode, print no page text at all. Use a fixed vocabulary (step name plus "sign-in card / code step /
  Home / other page", no pathname and no innerText). Keep `scrub()` as a backstop: longest value first, also matching
  `encodeURIComponent(v)`, case-folded and whitespace-collapsed forms, and refuse to run when a value is shorter than 6
  characters.

### m3 (Minor, not a leak): film mode exits 0 without a film when the secret is bad or SMOKE_INSECURE=1
`printf '%s' '{"email":"x@example.com","password":"SecretPw1"' | … --film` prints the fixed WARN line and returns
rc=0. A `totpKey` of `"!!!"` does the same, and `SMOKE_INSECURE=1` gives SKIP with rc=0. This contradicts the header
("A step that does not pass is a FAIL and exit 1 … a film run exists only for its video") and the workflow comment
("A film run fails when the film is not made"): a hand run goes green with no artifact (`if-no-files-found: warn`).
No value is printed (held). Fix: under FILM, exit 1 on both paths.

## What held
- stdout and stderr in all 15 runs: no email, password, key, code or 6-digit number in clear except as in m2.
  stderr was empty in every run.
- Playwright errors: timeouts at Next (`stuck`, `setup`), at the code (`stuck`, `codepath`), at Sign out
  (`nosignout`), and the `textpw` refusal. Each printed only the step, the kind and `pageState`. No call log, stack
  or typed value reached the output. No unhandled rejection: every await after the try is `.catch`ed or `.then(ok, bad)`.
- Page errors that carry the email, password and code (`MODE=pageerr`): only counted ("2 page error(s)"), never their
  text.
- `document.title` set to the password (`MODE=title`): never read.
- Artifact folder: exactly one `film-signin.webm` in every run. The temporary GUID-named video was deleted after
  `saveAs`. No trace or HAR. The file name holds no value.
- Typed codes are added to `typed` before they are typed, so a code echoed into the path showed as `<hidden>`.
- Usage: `--flim` and a missing or extra argument print the usage line and exit 2 before stdin is read. A URL with
  `user:pass@` is not echoed. An invalid URL throws Node's `TypeError: Invalid URL` stack, which holds only the URL
  argument (from `vars.STAGING_URL`, not a secret).
- Workflow: `FILM` comes from `inputs.film` (boolean) through `env:` and is compared as `"$FILM" = true`, so there is
  no shell injection. `--film` is never pasted from an expression. On `workflow_run`, `inputs.film` is empty, so it
  is off. The same `::add-mask::` lines run before the film. `$s` is never echoed and is cleared after the run.
  `tee`/`walk.txt`/`$GITHUB_STEP_SUMMARY` get only the walk's stdout, not stderr. The upload path is only
  `$RUNNER_TEMP/film-signin` (fresh on the runner). Permissions, triggers, gate (main only), quiet check and secret id
  are unchanged.
- Session: after Next, a failure still tries Sign out in `finally` (within the budget), and the context, which holds
  the refresh cookie, is closed. No token is printed or written. The video shows no token.
- Recording mode: `?recording=on` is dropped from the address before the first PASS.

Note, outside the rule: the headless Chromium tried `redirector.gvt1.com` (component updater) on every launch. Our
proxy refused it. No data from the walk is involved.

Scripts and outputs: `/tmp/claude-0/s/307718573773/scratchpad/breaker/` (`stub.mjs`, `run.sh MODE PORT SECRET`,
`out-<mode>/{stdout,stderr,rc,film/}`, frames `fr-flip/`, `fr-setup/`).

Verdict: not ready. One Major (M1: a failed film, including a set-up screen showing a key, is kept and uploaded
publicly) and three Minors (m1 to m3) are open.
