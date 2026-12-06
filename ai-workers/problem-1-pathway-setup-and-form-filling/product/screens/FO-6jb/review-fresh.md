# Fresh review: FO-6jb (R1.54, e-signature with evidence: j_54's two rails and walks-boldsign.yml) at 01b0d036

**0 Important, 3 Nit, 0 Pre-existing** (new here; round 1's P1 still stands as logged).
* Fresh reviewer under REVIEW.md §6: a context with no earlier round on PR #5316. It reviewed the whole head, `git diff origin/main...01b0d03696b869250637c76461a1a1c1c77c4fa6`, on branch claude/clever-mayer-d4akf1. It formed its view before reading the earlier review files.
* Risky PR (REVIEW.md §5: a workflow that holds a secret). There is no open Important to resolve.
* Live AI off, US$0, no BoldSign call (no key here). The BoldSign rail was judged by reading.

## Done when, checked
| Brief line | Result | Evidence |
|---|---|---|
| j_54 passes on the stand-in twice on fresh copies | **Met** | Run 1: `isolated.sh fresh_j54 4476`, 21/21 PASS, 1 HELD (W6 card button, P-916's narrowed Done when), exit 0. Run 2: `fresh_j54b 4477`, a new database (`isolated.sh:75` drops and creates it), the same result, exit 0. Every line says `[rail: stand-in page]`, and the last line says `J-54 ran on the stand-in page (rail)`. The PR's CI check `walk j_54` passed at this SHA. |
| j_54 uses the BoldSign sandbox when PLATFORM_BOLDSIGN_API_KEY is present, and says which rail it ran on | **Read, not run** | `j_54.ts:62-68`: the rail comes from the environment and every step is tagged with it; a key without the webhook secret stops in words (exit 2). The copy gets both settings through `walk.mjs:35,45` and `isolated.sh:90` (env inherited), and `choose.ts` binds BoldSign. W1 asks for provider BOLDSIGN plus a real document id. The relay events match `adapters/boldsign.ts verifyWebhook`: `t=…,s0=HMAC("<t>.<body>")`, actor = `<signerId>@signers.invalid`, which matches `signerDetails[].signerEmail`, and `j54-<uuid>` fits `DOC_ID`. The webhook path `/api/hooks/signing/boldsign` exists (`hooks.ts:43`). The PR states this rail is unproven until the first dispatch. |
| Workflow: workflow_dispatch, environment boldsign-test, main only, key as a secret, never printed | **Met** | Compared line by line with `walks-stripe.yml` (j_91): same pinned action SHAs, `persist-credentials: false`, no cache, read-only token. `walks-boldsign.yml:31,34` gives main only plus the environment. `:53-56`: the key is in the walk step's `env:` only. `:58-63`: its whole shape is checked against PF-24's loader regex (`settings.ts:53`) before any call. `:65`: a per-run `whsec_` secret, masked. It also meets `settings.ts:190`'s rule that the webhook secret differs from the key. write-token.py W6 does not apply: dispatch-only is not a trigger a PR or branch controls (`write-token.py:110-114`). |
| Secret-workflow checklist: no GITHUB_ENV, paths, clean-up | **Met** | `check-walks-boldsign.sh`: 28 passed, 0 failed. Dispatch only, so there is no push `paths:` list to keep, and the script checks that every named file exists. The log, upload and summary steps all run `if: always()`. j_54 revokes open envelopes in `finally` and on SIGTERM/SIGINT (`j_54.ts:143-161`). |
| Relay on Lead 32's three conditions, within the hourly budget | **Met** | `check_boldsign_relay.ts`: 16/16. Files come only through the app's adapter, and the relay makes or carries none. It carries only the signer and envelope states BoldSign reports, each once, and sends a refused delivery again. Reads are capped at 20, and the clean-up is exempt. Every call has a 30 s limit and `redirect: "error"`, so the key header never follows a redirect. |

## What else I checked (no finding)
* **Nothing in the upload holds the key.**
  * `record.ts:75` logs method, URL and status only, and the key travels in a header.
  * The relay's `log` gets statuses only.
  * The app's `api.log` prints settings as `Secret` (`[secret NAME]`).
  * The browser never holds the key.
* **A sign link is printed.** W3's detail prints `brief(fl)`, the first 160 characters of the firm's embedded sign link, into a public repository's log. It is a Sample sandbox document, the link lasts 10 minutes (`boldsign.ts:29`), and the firm signer uses it at once. I accept it as is; Question 2 names it.
* **The clean-up query** covers every status that is not final (`front-office-signing.prisma:34-42`). `revokeIfOpen` asks BoldSign again and never revokes an envelope that ended.
* **record.ts and the signal handler work together.** j_54 removes record.ts's SIGTERM listener only on the BoldSign rail. It calls the patched `process.exit` after the clean-up, so the recording is still saved, and the patched fetch still settles because `exiting` is null until then.
* **The W6 split and the HELD line follow the tech lead's ruling.** walk.mjs counts the line as HELD (`walk.mjs:74,78`), never as PASS.
* **REVIEW.md §9 judgement rules:** no names, Sample values only, US$0, every file belongs to the row.

## Findings
**N1. Nit: the header says a cancelled run cleans up, but it cannot.** Bug class: comment overclaims behaviour.
* `walks-boldsign.yml:18` and the comment above `j_54.ts:156` both name "a cancelled run".
* When a run is cancelled, Actions sends SIGINT and then SIGTERM to the step's entry process (bash) only. About 10 s later it kills the whole process tree. The tsx child never gets the signal, and 10 s is less than the 60 s clean-up bound.
* Only walk.mjs's 40-minute TERM (`walk.mjs:52`) reaches j_54's handler. Leftover envelopes only expire in the sandbox (US$0), and j_54's own comment already says a hard kill skips the clean-up.
* Fix: say "walk.mjs's 40-minute limit; a cancelled run or a hard kill skips it".
* It is the same wording as the model's j_91 line, so this is not a blocker.

**N2. Nit: on a signal, the time budget leaves out saving the recording.** Bug class: timeout budget arithmetic.
* `j_54.ts:143-144` says the clean-up takes at most 60 s, "inside walk.mjs's 120 s between its TERM and KILL".
* After the clean-up, record.ts's `finish()` can take up to 90 s (`record.ts:109`). So the worst case is 150 s against a KILL at 120 s (`walk.mjs:52`), and in that case the recording is lost.
* Normally the trace saves in seconds.
* Fix: bound the clean-up at about 25 s (two 30 s relay calls race against it anyway), or correct the comment.

**N3. Nit: the concurrency group does not protect the hourly limit.** Bug class: comment contradicts behaviour.
* `walks-boldsign.yml:7-9,27` say "one run waits for the other", as if that kept the sandbox under its limit of about 50 calls an hour.
* The group only puts runs in order. A second dispatch starts as soon as the first ends. Two walks (about 22 app calls, plus up to 20 relay reads, plus the clean-up) inside one hour can draw 429s, and the walk fails for a reason it does not name.
* Fix: one header line saying "dispatch at most once an hour". Optionally, print `relay.calls` on j_54's last line.

The PR body's stale counts ("14/14" relay checks; 16 at this head) are round 2's N4 (records that do not match the code) and are not raised again. Round 1's P1 (W2 and W7 open the door by API) stays Pre-existing as logged.

## Questions (left-out work, P-582)
1. **The founder's settings step comes first:** create the environment `boldsign-test` (deployment branches: main only) and add `PLATFORM_BOLDSIGN_API_KEY` before the first dispatch. Being dispatch-only, the merge itself starts no run. That environment is the boundary write-token.py names, and this review cannot verify it.
2. **Sign links in public logs:** should the BoldSign rail mask the link in `brief(fl)`? That would make the log safe to share even though the document is Sample.
3. **W1 now passes on the stand-in on main's walks.yml** (it was an honest FAIL). R1.54's "signing in the vendor's sandbox" still needs one green walks-boldsign dispatch before qa moves the capability.
4. **FO-6jb has no BACKLOG row** (the builder's Question 1).

## Journey score (reviewer role; the one score for this check)
**8/10, pass (no 0).** Scored on the stand-in walk I ran twice. There is no screen change in this diff, and the BoldSign rail is not scored (not run).
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | 21/21 twice on fresh copies |
| Next step obvious | 1 | every step reached by the walk's screen and door path; no wrong turn |
| Plain words | 1 | each line names its rail and part; HELD gives its reason |
| Feedback and state | 1 | rail named at start, on every step and at the end |
| Correct data | 1 | sha256 of the signed file and the evidence file read back from the database and the downloads |
| Error recovery | ½ | the signal path and the vendor-page fallbacks were read, not exercised |
| Accessibility and screen sizes | ½ | no axe or width run (no screen in the diff) |
| Speed | 1 | no step hit a timeout; relay reads bounded |
| Visual quality | ½ | not assessed (no screen change) |
| Trust and sources | ½ | Sample throughout and "not proven" stated plainly, but the vendor rail's honesty depends on its first dispatch |

## Could not check
* The BoldSign rail end to end, including `signBoldSignPage`'s clicks on BoldSign's real page (no key; no vendor calls allowed).
* The repository's environment settings for boldsign-test.
* actionlint locally (the PR's `actionlint` check passed at this SHA).

## Compared with the earlier rounds (read after forming this view)
* Round 1's I1 (vendor polling cap) and I2 (signal clean-up) are fixed in this head, and I reached the same view independently.
* My N1-N3 are new causes: the cancel path, the recording's share of the TERM-to-KILL gap, and the gap between runs.
* Copilot's last fix (a time limit on each relay call; a click counts only when it went through) is covered by `check_boldsign_relay.ts` cases 8 and 9 and by `tryClick` (`j_54.ts:212-215`).

Fresh reviewer: Approve 01b0d03696b869250637c76461a1a1c1c77c4fa6

## Re-review (3dc1d17d..150526ae, Lead 36's ask)
Diff only: `git diff 3dc1d17d854a0486325d910c2b71bbed32033309 150526ae524800d340771e22ed31249f8e42c0ad` (3 files: `boldsign-relay.ts` +7, `j_54.ts` +4/-3, `check_boldsign_relay.ts` +11). Checked against Lead 36's ruling: "Print only the host (and the step name). Add one fail line to the relay or walk check that refuses a log line holding `sign` + a token-like query string." This is the fresh reviewer's round 2 (REVIEW.md §6).

**1 Important, 1 Nit, 0 Pre-existing.**

What holds:
* `check_boldsign_relay.ts` ran **20/20**. The 4 new checks (lines 86-95) pass. The source-shape check (line 95) needs the `ok` wrapper to read `hideLinks(JSON.stringify(detail))` and needs exactly one `record(` in j_54, so taking hideLinks out of the wrapper fails it. I confirmed that by reading the check's regex; I did not run the builder's mutation.
* j_54 on the stand-in, on my own copy (rr_j54, :4478): **21/21**, exit 0, run once. Its log has 2 URLs, `http://localhost:4478/…` (W3) and `https://expatready.local/…` (W8's problem-type URL), and 0 lines that `holdsSigningLink` flags.
* **JSON safety** (scratch script, 5 cases): the hidden detail parsed as JSON every time. The URL match stops at `"`, `'` and `\`, and the replacement `origin/…` has no quote or backslash, so escaped quotes and backslashes stay intact. An uppercase scheme or host (`HTTPS://App-CA.BoldSign.com/…`) is matched (`/gi`) and comes out lower-case. A URL inside a JSON string that is stringified again (W3's `brief` body) is cut at its `\"`.
* **The relay's log lines** (`boldsign-relay.ts:51,61,73,98`) print only the call name, a status or a timeout. The URL they call (`api-ca…/properties?documentId=`) is never printed, and the key stays in a header. These lines also print safely:
  * the clean-up line (`j_54.ts:152`), which prints only the outcome words;
  * the STOP lines (65, 141);
  * the HELD line (345);
  * the SIGTERM line (161);
  * walk.mjs's own `say` lines.
* **Failure strings:** `finish` returns only `u.host` (246, 252). `signBoldSignPage` returns click names, the page title and the relay's count (238), or the relay's error message (219), which has no URL in it. `pageerror` texts go into the last step's detail. All of these reach the log through the wrapper.
* **The fail case means something:** `holdsSigningLink` flags BoldSign's link shape, the stand-in's `/sign-fake/<uuid>` and W3's doubly escaped body, and it stops flagging once they are hidden. Its limits: it tests fixtures and the wrapper's source, not the walk's real output, and it is blind to the case in N1. Lead 36 asked for "one fail line to the relay or walk check", and this meets that.

**I1. Important: a failed navigation still prints the whole signing link.** Bug class: unredacted error path. The fix treats the symptom (each step's detail), not the root cause (every way out to the log).
* `j_54.ts:249`: `await pg.goto(u.toString(), { timeout: 60_000 })` on BoldSign's link has no catch, and neither does 253 on the stand-in. The main `try` (`j_54.ts:273` … `finally`) has no catch either. So a goto timeout or network error ends the run through `record.ts:123`, which prints `record: the journey crashed:` and the error. walk.mjs copies stderr into the public log and walk.log (`walk.mjs:54`).
* Playwright puts the full URL in that error. I reproduced it with a route that never answers: `page.goto: Timeout 1500ms exceeded. Call log: - navigating to "https://app-ca.boldsign.com/document/sign/?documentId=X&s=TOKEN0123456789abcdef", waiting until "load"`.
* This path is likely on the first dispatch: `signBoldSignPage` was written without a live page, and BoldSign's page is a single-page app that may never reach "load" in 60 s. The check cannot see it, because line 95 proves only that the step details are covered.
* Mitigation: `finally` runs `cleanUp()` before the error is printed, so the envelope is normally revoked first. If BoldSign does not answer the revoke (`"unknown"`), the link stays live for the rest of its 10 minutes.
* Fix, one line at each goto: `.catch((e) => { throw new Error(hideLinks(String((e as Error).message))); })`, or return `` `could not open the signing page (${u.host})` `` as `how`. Add a check line that `hideLinks` is applied around `goto` in j_54. This PR is risky (it touches the CI workflow `walks-boldsign.yml`, REVIEW.md §5), so I1 must be fixed, or resolved with a one-line reason the Lead accepts (for example "revoked before printed").

**N1. Nit: a link written with JSON escapes keeps its token.** Bug class: incomplete pattern.
* `boldsign-relay.ts:34` (`hideLinks`) and `:37` (`holdsSigningLink`) both end a URL at `\`. If a body is serialised with `&` for `&` or `\/` for `/` (System.Text.Json's default for `&`, for example), the text after the cut stays visible. `"https://app-ca.boldsign.com/…\\u0026s=TOKEN…"` is one example, `https:\\/\\/…/sign?s=TOKEN…` (not matched at all) is another, and `holdsSigningLink` returns false on both.
* j_54 cannot reach this today: every detail is a body from the copy, written by Node's JSON.stringify, which escapes neither character.
* Fix (optional): hide everything after the URL's origin up to the next whitespace or unescaped quote, or add the `&` case to the fixtures.

**The uploaded recording (a note, not a finding; Lead 36 asked):**
* `trace-*.zip` does hold the full BoldSign link (the navigation, the network log and DOM snapshots of the signing context).
* `requests.jsonl` and `steps.jsonl` (`record.ts:73-76`) list only the journey's own `fetch` calls. Those are the copy's URLs, including the public-door token of a copy that is deleted at the end, and the relay's `api-ca` reads with a documentId and no key. The signing link sits only in response bodies, which are not recorded.
* The video and step screenshots show page content with no address bar.
* Whether this matters: the recording is uploaded after the walk ends. By then each envelope is completed (its link only shows "already signed") or revoked by the clean-up, and the link expires 10 minutes after it was issued anyway, on one Sample sandbox document. The remaining exposure is small: a revoke that failed, plus a reader who downloads the artifact within those minutes. The Lead may decide that is acceptable. If not, a later row should cover the trace (for example, no trace on the BoldSign rail's signer contexts).

**Questions (left-out work, P-582):**
1. Should walk.mjs scan its own output with `holdsSigningLink` before it uploads anything? That would turn this check from fixtures plus source shape into a guard on the real log. It is a later row, not this PR.
2. Should the trace be kept or dropped on the BoldSign rail (see the note above)?

**Earlier rounds:** round 1's I1 and I2 and my N1-N3 are untouched by this diff. My earlier Question 2 ("mask the link in `brief(fl)`") is answered by this diff, except for I1.

**Journey score:** 8/10, the same as above. The stand-in rail ran 21/21 on rr_j54 and this diff changes only the log's wording. The BoldSign rail is not scored (no key).

Verdict after round 2 (REVIEW.md §6: an open Important is a Block, and the tech lead decides): I1 is open. The fix is one line at each goto, or the Lead accepts the revoke-first reason.

Reviewer: Block 150526ae524800d340771e22ed31249f8e42c0ad

## Re-review 2 (150526ae..294b80ac)
Diff only: `git diff 150526ae524800d340771e22ed31249f8e42c0ad 294b80acabaea99d60ee94a65aece77191282f8d`. The code changes are in `j_54.ts` (+10/-2), `boldsign-relay.ts` (+6/-2) and `check_boldsign_relay.ts` (+7). The review-fresh.md change in the diff is the section above.

**Round count (REVIEW.md §6):** this is the fresh reviewer's third round (Approve at 01b0d036, Block at 150526ae, now this one). I found no `Lead allows round 3:` line under `product/screens/FO-6jb/` at 294b80ac. I could not read the PR's comments, because `gh` was refused. The verdict below counts only with the Lead's line, or as the Lead decides.

**0 Important, 1 Nit, 0 Pre-existing.**

* **I1 is fixed at the cause.**
  * j_54's main `try` now has a `catch` (`j_54.ts:386-389`). It sends any thrown error, as name and message (no stack), through `ok()` and so through `hideLinks`. record.ts's crash line never sees the raw text.
  * BoldSign's `goto` (`j_54.ts:251-252`) answers `BoldSign's page did not load (<host>): <error name>` instead of throwing.
  * The stand-in's `goto` (line 255) still throws, but the new catch now handles it.
  * `finally` still runs `cleanUp()`. The exit code stays non-zero, because the FAIL step makes `summary()` return 1.
  * Check lines 94-95 and 101 cover the fix. Line 101 is a source-shape check, so it proves the code is written that way, not that it ran.
* **N1 is fixed for one escape level only (see N2).** `unescapeLinks` reads `\/` and `&` in a link escaped once (check line 97).
* **Runs at 294b80ac:**
  * `check_boldsign_relay.ts`: 24/24.
  * j_54 on the stand-in, fresh copy rr_j54 at :4478, run once: 21/21, exit 0, and `holdsSigningLink` flags 0 lines in the log. The copy is stopped.

**N2. Nit: a link escaped twice still keeps its token, and the detail stops being JSON.** Bug class: escape-unaware rewrite.
* `boldsign-relay.ts:33` rewrites `&` inside JSON text without checking whether its backslash is itself escaped.
* Take a detail whose body is the raw text of a .NET-style answer, `{"url":"https://app-ca.boldsign.com/document/sign?documentId=a&s=TOKEN…"}`. In JSON it reads `\\u0026`, and the rewrite turns that into `\&`. Run with a scratch copy of this head's file, the result was:
  * the URL is cut at the `\`, so `&s=TOKEN0123456789abcdef` is still in the line;
  * `JSON.parse` fails with "Bad escaped character in JSON at position 63". Any literal `&` text in a detail fails the same way.
* In j_54 that failure lands in the new catch, so the walk would stop with a misleading "the walk stopped on an error" FAIL. Nothing raw is printed, though, because the SyntaxError message holds no snippet.
* Not reachable today: every body in j_54 comes from the copy, written by Node's JSON.stringify, which escapes neither character.
* Fix (optional): hide links per string value instead of on JSON text, for example `JSON.parse(JSON.stringify(detail), (_k, v) => typeof v === "string" ? hideLinks(v) : v)`, or only unescape a backslash that is not itself escaped.

**Questions:** both of my Questions above (walk.mjs scanning its own output before upload; the trace on the BoldSign rail) go to the Lead as a later row, as the builder says.

**Journey score:** 8/10, unchanged (stand-in rail 21/21; the BoldSign rail is not scored).

Reviewer: Approve 294b80acabaea99d60ee94a65aece77191282f8d
