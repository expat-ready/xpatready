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

## Round 2 (head 7d16858b3f7e2c39479b99468f3b49ba88d8e0ed)

Breaker (Opus), 16 Dec 2026, focus secrets. Same Sample secret and method as round 1. The round-1 stub was extended with
13 new modes (`breaker2/stub.mjs`, `run.sh MODE PORT SECRET [name]`, `kill.sh`). 33 film runs in total, all against
127.0.0.1. Frames were pulled with ffmpeg-1011 at 4 to 10 fps. Staging and outside hosts were never contacted.

### Round-1 findings
- **M1: fixed.** `setup`, `stuck`, `nosignout`, `pageerr`, `echo`, `flip`, `textpw`, `title`, `path`, `codepath`,
  `uperr` and `wserr` each exit 1, and WALK_FILM is empty afterwards (no `.webm`, no `page@…` file). In `setup` the
  context is closed as soon as `[data-step="set-up"]` wins the race. The losing `waitFor` raised no unhandled
  rejection (stderr empty). In the patch, the upload runs only on `success() && inputs.film` with
  `if-no-files-found: error`, so a failed, cancelled or busy-skipped film run uploads nothing. The patch applies cleanly.
- **m1: fixed for both reproductions.** `flip` and `echo` now FAIL with "keeping the password as dots" and no video.
  The check still has limits: see n1.
- **m2: fixed.** Stop lines now use only fixed words from `state()`. `path` prints "pressing Next: timed out (the page
  shows another page)". `codepath`, `uperr` and `wserr` print no page text and no address. A password of `e` is refused
  (under 6 characters). One case remains: see n3.
- **m3: fixed.** A truncated JSON secret, a `totpKey` of `!!!`, a 1-character password and `SMOKE_INSECURE=1` each
  print one fixed FAIL line and return rc=1 before anything is opened.

### New findings
**n1 (Minor): the password check runs at a few moments and reads visible text only, so a passing film can still keep
the password in clear.** Each case below exits 0, prints every line PASS ("the password shows as dots") and keeps
`film-signin.webm`, which the patch would upload:
- `flipnext`: the page sets `type="text"` when Next is pressed and shows the code step 2 s later. The password is in
  clear next to Next in `y-flipnext/g024.png`. The checks run before Next and on the code step, when the field is gone.
- `blink`: the field turns to text 350 ms after the last key and back at 650 ms, between the two checks at about 0 ms
  and 700 ms (`y-blink/g022.png`). The result depends on timing: under the load of 25 parallel runs, the first check
  came late and caught it.
- `homelate`: Home writes the password 1.5 s after `[data-home]` appears. `hidden()` runs once at once. The password
  stays on screen through the 3-second hold (`y-homelate/g038.png`).
- `inval`, `placeholder`, `pseudo`, `spaced`: on the code step, the password is shown as another input's value, as a
  placeholder, through `::after{content:attr()}`, or uppercase with letter spaces (`S A M P L E…`). `getByText` reads
  none of these (`crop-inval.png`, `crop-placeholder.png`, `crop-pseudo.png`, `crop-spaced.png`).
  `aria-label` held, because it is not shown on screen. `split` (password across two elements) was caught.

Each case needs a page that misbehaves. Staging's sign-in does none of this, and the password only reaches the video,
not a log, hence Minor. Fix: check continuously, not at a few moments. Add `ctx.addInitScript` with a
MutationObserver that sets a flag when any `input[type=password]` changes its type, and checked again at the end
before `saveAs`. At each step and once more after the Home hold and after Sign out, compare the password, case-folded
and with whitespace removed, against `body.innerText`, every input's value and placeholder, and the title. Any hit
fails the film, and the film is deleted.

**n2 (Minor): a set-up step that appears briefly or late is filmed and kept.** In `setupblink`, the set-up step with
its key is shown for 40 ms and then the code step. In `setuplate`, the key is added under the code step 300 ms after it
appears and stays there until Home. Both exit 0 and keep the video. The key appears in a kept frame in both runs
(`m2.png`, which tiles frames from `fr-setupblink/`, and `crop-setuplate.png`). The race checks only which selector
appears first. Fix: at every later step and at the end, require `[data-step="set-up"], [data-set-up-key]` to be
absent (and the observer from n1 to have seen none). If one appears, fail the film and delete it.

**n3 (Minor, odd secret only): a password made of the film's fixed words is revealed by elimination.** `stuck` with
password `reaching` printed `FAIL  film: <hidden> Home after the code: stopped (the page shows the code step)`. Fix:
when `scrub()` changes a line, print a fixed "a line was withheld (it held a secret value)" in its place.

### Notes (not findings)
- If the walk is killed (SIGKILL to its process group during the code step, `kill.sh`), `page@<guid>.webm` (110 kB) is
  left in WALK_FILM. In CI the step then fails or is cancelled, so nothing is uploaded. The local default folder
  `studio/var/` is ignored by git (`.gitignore:32`).
- A file already in WALK_FILM stays next to a good film, and on a failure every `*.webm` in the folder is deleted,
  including ones the walk did not make (`pre-ok`, `pre-stuck`). In CI the folder is new on each run, so neither matters.
- The canvas case was not proven: the stub's canvas drew nothing visible.

### What held
- stdout and stderr in all 33 runs: no email, password, key or code. stderr was empty except for two error cases.
  A bad URL and a WALK_FILM that cannot be created each throw Node's stack, which holds only the URL or the path.
- Every printed film line is fixed words, the origin and the output path. No `warn()` line is reachable under
  `--film` (line 96 covers every case of line 97).
- On success the folder holds only `film-signin.webm`. The GUID-named copy is deleted. The video shows the email, the
  password as dots, the code being typed and the email under the code field. No token is shown or printed.
- Workflow patch: the screenshots step is skipped on film runs, and a busy skip exits 0, which then trips
  `if-no-files-found: error`. Permissions, triggers, gate and masking are unchanged.

Scripts and outputs: `/tmp/claude-0/s/307718573773/scratchpad/breaker2/` (`out-<mode>/`, frames `y-*`, `fr-*`, crops).

**Verdict: open findings remain: three Minors (n1, n2, n3); no Blocker or Major. Round 1's M1 and m1 to m3 are fixed.**
n1 and n2 need a page that misbehaves (staging's does not), and n3 needs a password made of the film's fixed words.

## Round 3 re-check (head c08ced239e06daf3856abf6f041485668392f6aa)

Breaker (Opus), 16 Dec 2026, focus secrets. Same Sample secret (`film.breaker@example.com`, `Sample pass é1`, key
`JBSWY3DPEHPK3PXP`), 37 film runs against 127.0.0.1 only. Stubs and runners were copied to
`/tmp/claude-0/s/307718573773/scratchpad/breaker3/`: `stub.mjs` with 9 new modes, plus `rstub.mjs`, a sign-in page built
with the app's own React 19.2.7. Frames were pulled with ffmpeg-1011 at 1 and 25 fps. Command, from `P/prototype/studio`:
`bash breaker3/run.sh MODE PORT '<json>' [name]`, which pipes the secret into `check_r15_staging_walk.ts http://127.0.0.1:PORT --film`.

### Round-2 findings
- **n1: fixed.** `flipnext`, `blink`, `homelate`, `inval`, `placeholder`, `pseudo` and `spaced` each exit 1 with
  "the page showed the password in clear, or a password field stopped being one". WALK_FILM is empty afterwards and
  stderr is empty. `blink` is now caught by the observer, not by timing. A 60 ms flip (`flipshort`) was caught 3 of 3 times.
- **n2: fixed.** `setupblink` (40 ms) and `setuplate` (300 ms late) exit 1 with "an authenticator set-up step or key;
  the recording was ended at once". No video is kept and the key is never printed.
- **n3: fixed.** `stuck` with password `reaching` prints "FAIL film: a line was withheld (it held a secret value)" and
  exits 1 with no video. The word `reaching` and `<hidden>` appear nowhere in stdout.

### Round 1 and the good path still hold
`ok`: exit 0, exactly `film-signin.webm`, every line fixed words, stderr empty. `setup`, `stuck`, `flip`, `echo` and
`path` each exit 1 with no file in WALK_FILM. Across all 37 runs, stdout and stderr hold no email, password, key or code.
The only 6-digit numbers are the scratchpad path's digits in the output path.

### New findings
**r3-1 (Blocker for the film's purpose, not a leak): the watch fails every film on a React sign-in page, which
includes staging's.** The look tests `document.documentElement.outerHTML` for the password (walk, `LOOK`). React
19.2.7 copies a controlled input's value into its `value` attribute. Staging's field is controlled:
`web/src/modules/platform/password-sign-in.tsx:190` (`<Input type="password" value={password} …>`), and
`components/ui/controls.tsx:43` is a plain `<input>`. So while the password is typed, the outerHTML holds
`<input type="password" value="<the password>">`.
- `attr.mjs` against `rstub.mjs`: after typing, `getAttribute("value")` equals the typed value, and outerHTML contains it.
- `rstub.mjs` run (`out-react`): exit 1, "FAIL film: keeping the film to a sign-in (stopped while typing the password):
  the page showed the password in clear, or a password field stopped being one", and no video.
- This fails closed: nothing leaks. But the film cannot be made against staging, so the hand run after deploy will
  fail. CI's F1 to F12 stay green because the stub is plain DOM, which never sets the attribute.
- Fix: leave a password field's own value out of the look. For example, run the outerHTML test on a clone with
  `value` removed from every `input[type=password]`, or test each element's attributes and skip `value` on password
  fields. Add a stub case whose password field syncs `value` on input, the way React does, and require that it PASSES.

**Limits of the watch against a deliberately hostile page (noted limits, not open findings).** Each run below exits 0,
keeps `film-signin.webm`, prints nothing secret, and the password is visible only in the video. Each case needs a
page built to defeat the watch, and staging's sign-in does none of these things, so each is at most Minor:
- `proto` (`String.prototype.includes` overridden in the page): the look runs in the page's main world, so it is blind
  for the whole film. The password is shown on the code step (`crops.png`, row 1).
- `zw` (zero-width spaces between letters, which `\s` does not remove), `shadow` (a closed shadow root),
  `iframe` (text written into a same-origin `about:blank` frame) and `canvas` (`fillText`): neither outerHTML nor
  innerText holds the password (`crops.png`, rows 2 to 5).
- `navflip`: at Next, the page turns the field to text and then makes a real navigation 100 ms later. The observer's
  flag dies with the old document, and the interval's look that fails mid-navigation counts as "" (only a step's look
  counts as blind). The password is in clear for frames 452 to 460, about 0.35 s (`grid-navflip.png`).
- `override` (`window.xrFilmSaw` defined with a setter that does nothing, plus a 60 ms flip): passed 1 of 3
  (`grid-override2.png`, frame 458). Without the override, the observer caught it 3 of 3.
- `textblink` (the password as a text node for 80 ms; the observer watches only `type` and set-up selectors): passed
  2 of 3 (`tb-textblink1.png`, frames 452 to 454).
- Hardening, if wanted: run the look in an isolated world (CDP `Page.createIsolatedWorld`), keep the observer's flag
  on the Node side (`exposeBinding`) so a navigation or a page override cannot erase it, and treat a failed interval
  look during a step as blind. Canvas, iframe and zero-width text stay beyond any DOM text check.

### What held
- The observer cannot be removed by the page: it is created in an init script before any page script runs, and its
  instance is unreachable. `flipshort` (60 ms) and `blink` were caught every time.
- The look reaches the page through `q.evaluate` with an expression string, so a page that blocks `eval` cannot stop it.
- A withheld line prints only the fixed sentence and fails the film. It is checked against both the raw value and the
  `encodeURIComponent` form.
- Every failure leaves WALK_FILM empty and exits 1. In the set-up cases, the context is closed at once.

Scripts, outputs and frames: `/tmp/claude-0/s/307718573773/scratchpad/breaker3/` (`out-<mode>/`, `fr-<mode>/`,
`crops.png`, `grid-*.png`, `tb-*.png`, `react/`).

**Verdict: n1, n2 and n3 are fixed. One open finding: r3-1, a Blocker for making the film, not a leak (the watch
fails closed on staging's React sign-in, so no film can be recorded). The hostile-page cases above are noted limits
of a test tool, not open findings.**

## Round 4 final re-check (head 06fcc0a27fc59b6b903a93dd16b8ab8825446da0)

Breaker (Opus), 16 Dec 2026, focus secrets. Same Sample secret (`film.breaker@example.com`, `Sample pass é1`, key
`JBSWY3DPEHPK3PXP`). 20 film runs, all against 127.0.0.1. Stubs were copied to
`/tmp/claude-0/s/307718573773/scratchpad/breaker4/`, and `stub.mjs` has 6 new modes. Command, from `P/prototype/studio`:
`bash breaker4/run.sh MODE PORT '<json>' [name]` (`STUB=rstub.mjs` for the React page), which pipes the secret into
`check_r15_staging_walk.ts http://127.0.0.1:PORT --film`. Frames were pulled at 2 fps with Playwright's ffmpeg.

### r3-1: fixed
- `rstub.mjs` (React 19.2.7, a controlled `type="password"` field, the same pattern as staging's
  `password-sign-in.tsx:190`): exit 0. All six PASS lines print, then "one video, 1440 x 900: film-signin.webm (101 kB)".
  WALK_FILM holds exactly `film-signin.webm`, and stderr is empty.
- Frames (`breaker4/grid-react.png`): the sign-in card, then the email typed, then the password as dots while typed and
  after, then the code step "For film.breaker@example.com", then the code typed. The password is never shown in clear.
- `reactok` (plain DOM that copies the value into the `value` attribute on each input, the way React does): exit 0, one video.

### The fix opened no hole: every earlier reproduction still fails closed
`flipnext`, `blink`, `homelate`, `inval`, `placeholder`, `pseudo`, `spaced` (password in clear), `setupblink`,
`setuplate`, `setup` (set-up step or key), `flip`, `echo` (password in clear) and `stuck` (Home not reached): each
exits 1 with its fixed FAIL line and "the recording was deleted". WALK_FILM is empty afterwards and stderr is empty (13 runs).

### Attacks on the exclusion itself (React-style value attribute kept in sync in each)
- **`styled`: the field stays `type="password"` and an author style sets `-webkit-text-security:none !important`.**
  Exit 0 and the video is kept, but the frames show only dots (`breaker4/crop-attack.png`, top row). Chromium masks
  a password field regardless of author CSS, so nothing leaks. Not realistic, and not a finding.
- **`attrpseudo`: a second `input type="password"` whose `value` attribute mirrors the password, with
  `::before`/`::after { content: attr(value) }` and `appearance:none`.** Exit 0 and the video is kept. The frames show
  that second box with dots only, and no pseudo-element text is drawn, because Chromium draws no pseudo-elements on an
  `<input>` (`crop-attack.png`, bottom row). CSS `attr()` reads only the element's own attribute, and any other element
  or attribute that holds the value still counts in the look. Not a hole, and not a finding.
- **`flipattr`: the value attribute holds the password, and at Next the field turns to `type="text"` for 300 ms.** Exit
  1: "the page showed the password in clear, or a password field stopped being one". No video. The observer
  caught the flip. Held.
- **`swap` / `swaplong`: the password field is replaced by a new `type="text"` input holding the password (value and
  attribute) for 80 ms or 400 ms, then put back.** Both exit 1 with the same FAIL line and no video. Held, including
  the 80 ms case, which is shorter than the 150 ms watch interval.
- By reading: `saw ||= r` means a later empty interval look can no longer overwrite a sighting from an earlier look
  that overlapped it. The exclusion matches only `input[type="password"]` in the clone, so it can only narrow the
  look by that one attribute. A field that the selector misses keeps its value attribute in the look, and the film
  fails closed (a false fail, never a leak).

### New findings
None. The hostile-page limits noted in round 3 (`proto`, `zw`, `shadow`, `iframe`, `canvas`, `navflip`, `override`,
`textblink`) are unchanged by this diff. They remain noted limits of a test tool, not open findings: each needs a page
built to defeat the watch, staging's sign-in has none of them, and they reach only the video.

### What held
- stdout and stderr in all 20 runs: no email, password, key or code. The only 6-digit numbers are the scratchpad path's
  digits. stderr was empty in every run.
- Every failure exits 1 with WALK_FILM empty. Every success leaves exactly `film-signin.webm`.
- The checkout is unchanged apart from this section (`git status` clean before the append, HEAD at 06fcc0a2).

Scripts, outputs and frames: `/tmp/claude-0/s/307718573773/scratchpad/breaker4/` (`out-<mode>/`, `fr-<mode>/`,
`grid-react.png`, `grid-attack.png`, `crop-attack.png`).

Verdict: no open finding
