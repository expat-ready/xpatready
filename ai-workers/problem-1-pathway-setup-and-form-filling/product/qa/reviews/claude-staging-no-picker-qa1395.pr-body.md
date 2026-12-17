Title: runtime: R1.80 STAGING-NO-PICKER — off a local copy /sign-in is the firm's sign-in, never the person picker (QA-1395, P-1045, PF-123)

App code changed (one web page: `/sign-in`); no migration, no schema, no API, no money or permission change (the server still refuses the picker's sign-in off a local copy, as before). Live AI off, US$0.

## For the founder (three lines)
1. On staging, the sign-in page is now the firm's own sign-in (Email, Password), the same card a signed-out visitor to Home sees; "Who are you today?" and the simulated people are gone there (QA-1395, P-1045 "No role picker").
2. Signed in on staging, opening the sign-in page takes you to your Home.
3. The Local copy is unchanged: its sign-in page is still the person picker for the local demo.

## Explainer
What changed:
* `web/src/pages/sign-in.tsx`: `SignInPage` asks `useLocalCopy()` (`lib/api.ts`, GET /api/demo/status: the switch #7491's sign-in gate uses) which copy it is on. Until it answers, the loading line (so staging never shows the picker for a moment). A Local copy: the picker as before (BK-4a's page, renamed `PersonPicker`, not one line of it changed). Anything else (a 404, a server error, an answer that is not our API's JSON, a failed request: the gate's safe side): `PlatformFrame` (place line "My account › Sign in", as the gate's "My account › Cases") with no page of its own, so a signed-out visitor gets the firm's sign-in card at /sign-in, and a signed-in firm member is sent on to /home (`<Navigate to="/home" replace />`). The staff frame's code loads on first use (ADOPT-04), as in `sign-in-gate.tsx`.
* No other "pretend-person" route exists in the web app: the picker's cards (`[data-sign-in-as]`) and the stored person are only on that page; the server's `/api/platform/session/local` already refuses anywhere but `PLATFORM_IDENTITY=local`. Every /sign-in address form (`/sign-in/`, `/Sign-in`, `/sign-in?as=user-O`) now answers the firm's sign-in off a local copy (S1).
Why: QA-1395 (Gap · Major, film path; qa after-merge 17 Dec, #7620): staging's `/sign-in` was the simulated role picker. P-1045 rules it out on staging; only a Local copy keeps the simulated-person frame (STRAY-SIGNIN-GATE's recorded decision). Brief: Lead 11, STAGING-NO-PICKER; backlog PF-123.
What could break:
* A film or tour that opened `/sign-in` on staging expecting the picker: Film 1 is shot on staging with real sign-in (P-1045), so nothing should; that is the point of the row.
* A local walk: unchanged (L1, and the Local picker suites below are green).
* #7630 (STRAY-PICKER-SESSION) changes what a pick does on a Local copy (`simulated-people.ts`, `frame.tsx`, `sign-in-gate.tsx`); this PR touches none of those files and leaves `choose()` as it is, so the two merge in either order with no conflict.

## What and why
* `prototype/studio/web/src/pages/sign-in.tsx`: as above.
* `prototype/studio/tests/check_staging_no_picker_browser.ts` (new): its own isolated copy (PLATFORM_IDENTITY=local); "run as staging" is the browser seeing /api/demo/status answer 404, as `check_stray_signin_gate_browser.ts`.
  * S1 staging, signed out, at **1440 and 390 px**: `/sign-in`, `/sign-in/`, `/Sign-in`, `/sign-in?as=user-O` each show the firm's sign-in card (Email, Password) at that address; no picker text ("Who are you today", "Simulated people", "Pick a role", "More people", "Sign in as"), no person card, no header picker, no Local stand-in, nothing stored as `xr-actor`.
  * S2 staging: signed in on the /sign-in card (the Owner, password and authenticator set-up) lands on /home in the firm's frame, and /sign-in typed again goes to /home.
  * S3 qa's own check, brought in from #7620's branch (one lint line changed, below) (`tests/qa/check_qa1395_staging_no_role_picker.cjs`), run against this copy through a small proxy that answers /api/demo/status 404 as staging's server does: exit 0, 6 passed (R1 to R3 at 1440 and 390).
  * L1 the Local copy: /sign-in is still "Who are you today?" with the four person cards and "More people" at 1440 and 390, and choosing the Configuration author still starts the walk.
* `prototype/studio/tests/qa/check_qa1395_staging_no_role_picker.cjs`: qa's file from `claude/qa-after-merge-20261217-2100` with one line changed for the repo's eslint (gates at 2de4e698: `@typescript-eslint/no-unused-expressions` on line 12, `good ? pass++ : fail++;` is now `if (good) pass++; else fail++;`; same behaviour, no suppression). #7620 adds the same path, so whichever merges second takes this line (a one-line add/add conflict, or qa drops the file from #7620). It is not on the card's Tests line: run with no argument it reads live staging, which only passes after deploy.
* `prototype/studio/web/src/pages/MODULE.rows/STAGING-NO-PICKER.md`: the row file (entry point and test).

## Done when
* A test on a copy run as staging finds no picker text or control on /sign-in at 1440 and 390 px, and the picker's route answers the firm sign-in: `check_staging_no_picker_browser.ts` **17/17, exit 0** (S1 8 lines, S2 3, S3 1, L1 3, setup 2).
* qa's check from #7620 passes: S3, **6 passed, 0 failed**.
* The Local copy's picker tests still pass (each on its own isolated copy, this branch):
  * `check_bk4a_browser.cjs` **48/48** (BK-4a's sign-in page, the picker in both areas, axe, 1440 and 375 px)
  * `check_bk4a.ts` **22/22**
  * `check_bk5_start_browser.cjs` **46/46** (the author's start from the picker)
  * `check_se2_front_office_person.ts` **27/27**
  * `check_stray_signin_gate_browser.ts` **99/99** (local and staging)
  * `check_adopt03_error_boundary_browser.ts` **88/88**
  * `check_ir1_recording_browser.ts` **34/34**
  * `check_f10_film_words_browser.cjs` **24/24** (run with `PW_CHROMIUM=/opt/google/chrome/chrome`: a cloud image's Playwright has no browser of its own release; the check's own launch line)
* Proof (after deploy, not this PR): a signed-out staging walk shows /sign-in without the picker (the ~03:00 retest or the next staging-walk run: `node studio/tests/qa/check_qa1395_staging_no_role_picker.cjs`); then QA-1395 closes. Not run from this session: staging's host is not reachable from a cloud lane.

## Mutation
With `web/src/pages/sign-in.tsx` put back as on main (the fix reverted, same test): **all 8 S1 lines FAIL** (the picker at /sign-in on staging, both widths) and S2 stops (no Email field on the page): 2/11. With the change: 17/17.

## Checks
* `tsc -p web/tsconfig.json --noEmit`: 0 errors.
* `eslint` on the changed page, the new test and qa's check: exit 0; `npm run lint` (the whole studio): exit 0. (At 2de4e698 I had linted only my own two files and missed qa's line 12; gates caught it.)
* Stop after 3 tries: the test step used 3 (run 1, 14/17: my test counted the folded "More people" cards (10, 4 shown) and qa's check had no browser in this image; run 2, 16/17: qa's check ran with `spawnSync`, which blocked the proxy in the same process; run 3, 17/17 with an async spawn). The app change needed no second try.

## Queue failure at 8ce22915 (product-alone, 17 Dec 23:02 UTC), root cause (P-502)
* What failed: shard (5) of the queue run (https://github.com/expat-ready/xpatready/actions/runs/50168861325/job/154712260447), one suite, twice (B122 retry): `check_pl15_one_name.ts`, line "PL-15 fail: a sign-in tab named \"Sign in · Expat Ready\" fails the same rule" (5 pass, 1 fail).
* Root cause, in this PR's code: PL-15 reads `pages/sign-in.tsx` as text. Its fail side replaces the first `document.title = "Sign in · ExpatReady"` with a wrong name and expects the right line to be gone. My first commit added that line to the new `SignInPage` and left the original in the picker (`PersonPicker`), so the file held it twice: the mutation replaced one and the other still matched, so the fail side could not fail. The app was right (the tab was named on both copies); the check's mutation was blinded by the duplicate.
* Why the PR's checks missed it: PL-15 is not on this card's Tests line or chosen by pr-suites for `pages/`; it runs in the queue's full shards. I ran the suites that walk the sign-in page, not the ones that read its source.
* Fix: one title line, in `SignInPage` (it wraps both the Local picker and the firm sign-in, so both still name the tab "Sign in · ExpatReady"); the picker's copy removed. No test changed.
* Proof on the new head: `check_pl15_one_name.ts` **6 pass, 0 fail**; the other two suites that read `pages/sign-in.tsx` as text, `check_bk4a.ts` **22/22** and `check_bk4b_handoffs.ts` **15/15**; `check_staging_no_picker_browser.ts` **17/17** (qa's check 6/6); typecheck and eslint clean.

Duplicate check: open PRs read over REST (the session has no GraphQL) for QA-1395, "picker", "sign-in" and "role": none removes the picker on staging. #7630 STRAY-PICKER-SESSION changes what a pick does on a Local copy; #7604 SIGNIN-LANDING changes where the staff sign-in lands; neither touches `pages/sign-in.tsx`. Branches `claude/screens-bk4a-picker` (BK-4a's, older) and `claude/signin-landing` (#7604) are not this. Branched from origin/main 5cf88b49; main since (ecf84702e2) touches none of these files.

Cost: US$0.

## Report to the current Lead
Lead id (current-lead.sh --id): local_632f4ebb-d015-41be-90f4-7c05a3f1e128. A cloud lane cannot reach a Mac session, so this is the report: STAGING-NO-PICKER done on `claude/staging-no-picker-qa1395`, 17/17 plus qa's check 6/6 run as staging, Local picker suites green (listed above). Waiting for: a fresh reviewer session's "Reviewer: Approve <sha>", the merge, the deploy, then the staging walk (~03:00 retest) to close QA-1395.

## Review findings, each answered once
REVIEW
