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
