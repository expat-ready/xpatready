Title: runtime: R1.80 RECORDER-ON-STAGING — Film 1's recorder films staging as a real signed-in Owner (staging-walk "scenes" film mode)

**Draft, workflow change: the founder applies and merges it.** A runtime lane may not edit `.github/` (P-314), so the staging-walk change is proposed as `product/qa/reviews/claude-confident-bohr-fk7uxn.workflow.patch` (as FILM-STAGING-SIGNIN did on #7376): apply it with `git apply product/qa/reviews/claude-confident-bohr-fk7uxn.workflow.patch` from the repository root (or the Lead commits it, as 8875a48d31 did), then merge. Dispatch steps after the merge: Actions → staging-walk → Run workflow (branch main) → tick **scenes** (leave film unticked; prospect and case empty, or the names Maple & Harbour uses) → Run; the artifact is film-scenes-<run>. The lane dispatches the dry run itself if GitHub lets a cloud lane (Question 3).

## What and why
Film 1 is recorded against staging (P-1045 "one version"; Lead 8's ruling of FILM-1-READY line 18; started by P-1057; founder's go 09:18 IST 17 Dec). Today's recorder, `studio/tests/demo/capture-demo.ts`, is local-only by design: it refuses any address but an isolated localhost port (line 35), signs in through `/api/platform/session/local` (line 93), sends the `x-actor` header (line 69, which staging refuses: `core.ts` refuseActorHeader) and reads the client's sign link from the local mail inbox (line 171). This PR adds a second recorder, `studio/tests/demo/capture-staging.ts`, that films staging as a real signed-in person, and a "scenes" film mode in the staging-walk job (the FILM-STAGING-SIGNIN pattern, https://github.com/expat-ready/xpatready/pull/7376). `capture-demo.ts` stays for local proofs.

## Plan
1. `studio/tests/demo/capture-staging.ts` (new): HTTPS staging only (refuses localhost, loopback, private addresses, plain HTTP); every request the browser makes passes a guard that aborts and fails the film on an `x-actor` header or a local-only route (`/session/local`, `/api/demo/`, `/fake-`), and the recorder itself makes no API call; scene 2 is the real staff sign-in (email, password as dots, authenticator code, as FILM-STAGING-SIGNIN), read from the secret on stdin inside the job (P-1003); scenes 1-12 from the demo script's table, each checked by `scene-screens.ts` (unchanged); data is found on screen (the prospect and the case by name, workflow inputs, else the first on the list), never seeded: a scene whose data is not there is FAIL with the exact missing data; the client's link (scenes 5, 7) through the film mailbox (Question 1), until then FAIL "missing: …".
2. `.github/workflows/staging-walk.yml`, proposed as the patch above (file name in this PR: `product/qa/reviews/claude-confident-bohr-fk7uxn.workflow.patch`): a new boolean input `scenes` (beside FILM-STAGING-SIGNIN's `film`, whose shape `check_film_staging_signin.ts` W1-W4 pins, so it is unchanged; both ticked is refused), and string inputs `prospect`, `case` (through the environment, never pasted into the script). `scenes` runs capture-staging.ts with the same gate (main only), quiet check, role and secret read; the secret's `film` fields are masked too; artifact `film-scenes-<run>` (video, one screenshot per scene, capture.json) 7 days, uploaded whatever the verdict (the dry run's point); no narration. Refused on a self-signed staging.
3. `studio/tests/check_capture_staging.ts` (new, the Done-when test): exits 0 only when the recorder refuses localhost and plain HTTP (child process, exit 2), sends no `x-actor` and calls no local-only route (source scan, and the guard proven in a real Chromium against a scratch server), and its scenes match the script's.
4. Kokoro (af_heart) and ffmpeg: unchanged; the narration is not in this repository (no file on main names Kokoro or RECORDER-SYSTEM-FFMPEG), so this PR touches neither.

## Checks and results (head ac0c6c8d2b)
* `tests/check_capture_staging.ts`: **exit 0**, 50 lines PASS: refuses 14 addresses (localhost, `https://localhost`, `127.0.0.1`, `[::1]`, private ranges, 169.254.169.254, `*.localhost`, a bare host, plain-HTTP staging…) and, run as a program on `http://localhost:4400`, `https://127.0.0.1:4486` and `https://localhost`, exits 2 "refused" before reading the secret; its source has no header, no `fetch`, no request API, no `xr-actor`, no local route or tool; in a real Chromium against a scratch server the guard stopped POST `/api/platform/session/local`, `/api/demo/platform-inbox`, a fake vendor page and an `x-actor` call with no session (the server never saw them) and let the session-paired case call and a plain page through; scenes 1-12 match the script.
* `tests/check_film_staging_signin.ts` (FILM-STAGING-SIGNIN's workflow checks W0-W4): PASS on the workflow with the patch applied; the patch applies cleanly to main (`git apply --check`).
* `tsc --strict` on both new files: no error. `graph.mjs --check`: exit 0. `count-any.mjs`: 413 = 413.
* `run-suites.sh --changed origin/main..HEAD` chose almost every suite, each "uses tests/demo/capture-staging.ts" (through cp1-family.ts, ir7-signing.ts…), which no file imports but the new check: a false match in the selector, so per /next §4 I ran only the touched files' suites (the two above) and stopped it; the PR's GitHub check runs the rest.
* Not run here: the recorder against staging (only the job can: the secret and main's role). That is the dry run after the merge.

## On the demo
Nothing on the app changes (no app code). The film is watched in the job's artifact, not at :4400 (P-1045: films are staging's).

## A finding for the tech lead (not changed here)
The web app's case calls send `x-actor` beside the staff session even when signed in on staging (`web/src/lib/api.ts` `caseHeaders` and `api()`: the "current person" is the session's id there, IJ-1/QA-1302); staging accepts that pair. The recorder's guard lets only that pair through and blocks `x-actor` without a session; if a staging screen sends the bare header, its scene FAILs naming the path, which is a product row, not a recorder one.

## Questions for the tech lead
1. **The film mailbox (asked before building it, per the brief; agents never read the founder's inbox).** Staging's people are plus-aliases of the founder's address (https://github.com/expat-ready/xpatready/pull/7522), so the client's sign link and code would land in the founder's inbox. The job needs a mailbox of its own. Options:
   (a) **Recommended: an SES receipt rule on a staging receiving subdomain → a private S3 bucket in the staging account** (objects expire after 1 day; address `film-client@<subdomain>`); the staging-walk role gets read on that bucket only; the job reads the newest mail for the address, takes the link and the 6-digit code, prints neither (masked). The subdomain verified as an SES identity also lets sandbox SES send to it. Cost about US$0. Needs: a CDK change and one MX record on the subdomain (founder merge and deploy; Unconfirmed until read in AWS's docs: SES receiving in ca-central-1, else the receipt rule lives in a receiving region and writes to the same bucket).
   (b) A dedicated mailbox at a mail provider, read by IMAP with an app password stored as a field of `xr/staging/SMOKE_STAFF_TOTP`: needs a founder account sign-up and a new library through STANDARDS §1.
   (c) No mailbox: an in-task read of staging's outbox row for the client's address (as staging-wall-user's in-task tools). Fastest (merge only), but it is not "through a mailbox" as the brief asks.
   Until answered, scenes 5 and 7 read FAIL "missing: the film mailbox (Question 1)"; everything else is built and testable.
2. **The Owner's sign-in.** The walk's role reads only `xr/staging/SMOKE_STAFF_TOTP` (deploy-access.ts SmokeStaffRead). Maple & Harbour's Owner (P-1050, P-1051, the desk's hand walk) set up their authenticator by hand, so no job holds their password or authenticator key. Recommendation: the recorder takes `film` ({email, password, totpKey}) from that secret, else the top level, and fails scene 2 when Home's firm is not "Maple & Harbour" (exact words). The `film` field is written by a staging-wall-user kind (a later PR, founder merge) that sets a fresh password and authenticator for that Owner through our own doors, as the existing kinds do; the desk then re-enrols its authenticator. Or the founder pastes it in Secrets Manager (a founder click). Which?
3. **The dry run needs the merge first.** staging-walk runs from main only (its gate refuses another ref; the AWS role trusts main's subject only), so the dry run's run id can come only after the founder merges this PR; I post it here as a comment. Dispatching from a cloud lane may be refused by the lane hook (P-911 allows only a PR or a comment): if so, I quote it word for word and the dispatch is one line for the Lead.
4. **Each run uses up a prospect.** Scenes 3, 4 and 7 do what the firm does (save a conflict check, send a retainer, send a link). The dry run and the real recording therefore need two prospects in Maple & Harbour's data (inputs `prospect` name both); a prospect whose retainer is already sent is listed, not reset.

Duplicate check: searched BACKLOG.md (no R1.80 RECORDER-ON-STAGING row on main: it is in Lead 8's records batch 5), open and closed PRs (RECORDER-ON-STAGING, capture-staging, Maple Harbour: only #7522, staging's people, related not a duplicate), main's `tests/demo/` and workflows; none.

## Done when
* `studio/tests/check_capture_staging.ts` exits 0: the recorder refuses localhost (and plain HTTP), never sends `x-actor`, never calls `/session/local`; it fails on main (the file does not exist there).
* The dry recording of scenes 1-12 on staging is a job artifact (run id here), every scene PASS or the exact missing data.
Stop after 3 tries a step; a refused step is quoted to the tech lead word for word (P-892).

## Mutation
* The guard's x-actor rule removed (`requestFault`'s `h["x-actor"]` line deleted): the check fails 6 lines, exit 1 ("blocks /api/programs with X-Actor", "the server saw x-actor only on the session-paired case call", "the guard remembered 4 faults (3)"…). Restored.
* The HTTPS rule disabled in `refusedTarget`: the check fails "refuses http://staging.lab.expatready.com (null)", exit 1. Restored.

## Cost and context
US$0 (GitHub minutes on a public repository; one secret read and a few sign-in calls per run). Live AI: staging's own setting, untouched. Context about 45%.

Docs read: playwright@1.64.1 BrowserContext.route, Route.abort error codes ("blockedbyclient"), Route.continue (the package's own node_modules/playwright-core/types/types.d.ts; no Context7 in a cloud lane)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpeMjCve2CuSohyo1t
