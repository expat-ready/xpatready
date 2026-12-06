# Review round 1: QA-896 (R1.3 Walls between firms), branch claude/dreamy-bell-xgnc3i

Head reviewed: 6e6763eb1b3cc14323ee15166dda72fcb9a48e4c (`git diff origin/main...6e6763eb1b`; the later 4df9d570b0 adds only the PR body).
Risky PR (permissions, REVIEW.md §5): every Important must be fixed, or resolved with a one-line reason, before Approve.

**1 Important, 3 Nit, 0 Pre-existing**

Fix PR: it fixes the **symptom** for a signed-in browser (the screen line: a staff session now narrows the simulated
person's door). The **root cause** (the case side runs as a simulated person with no identity, Known gap Q2) stays open
and is named as QA-622 in the PR body, question 1. That scoping is stated honestly (see (e)).

## What I ran (isolated copy `rv896` on :4642, PLATFORM_IDENTITY=local, started and stopped by me; live AI off, US$0)
* `tests/check_qa896_staff_session_door.ts` with no server: 11 passed, 0 failed. Against :4642: **20 passed, 0 failed**.
* `tests/check_csnt1d_panel_browser.cjs 4642 xr_studio_rv896`: **exit 1**, 43 PASS, then TimeoutError at line 239 (finding 1).
* `tests/journeys/j_77.ts rv896 4642`: **exit 1**, 61 PASS, then `FAIL J-77: the walk ran to its end`: a timeout waiting for
  `[data-case-decision]` after line 271 (finding 1).
* A browser walk of my own (Playwright, Chromium 1243) at 400, 1024 and 1440 px: see the journey score below.

## Findings

### 1. Important: two existing suites now fail because their expectations describe the bug (stale test expectation; suites not run)
* `tests/check_csnt1d_panel_browser.cjs:239` signs in as sample-solo's Owner, keeps `xr-actor` `user-O` (sample-firm) and
  opens sample-firm's case A. It expects the case page to load and the notes panel to say "This case is not in the firm
  you are signed in to". The door now answers 404 for this request (`case-firm-door.ts:122`), so the page shows "No such
  case", `[data-case-notes]` never appears and the suite stops with a timeout at line 85 (`openPage`).
* `tests/journeys/j_77.ts:270-272`: firm A's session with `xr-actor` `user-S` (firm B) opens firm B's case and waits for
  `[data-case-decision]` and the panel's firm words. The request is now 404, so the journey ends `FAIL … the walk ran to its end`.
* Both lines encode the QA-896 bug itself: another firm's case rendered under a staff session. The new behaviour is the
  intended one, so the tests are wrong, not the code. The PR's checks do not cover this. `run-suites.sh --only …` was
  "running at this push" and the rest was left to the PR's own check. Neither listed suite was in the `--only` set.
* Fix: change both lines to expect the case page's not-found state. That means "This case could not be opened · No such
  case.", nothing of the case shown, and no notes or decision panel. Each line keeps its pass and fail. Then run every
  suite the change selects (`run-suites.sh --changed origin/main..HEAD`, 486; `lib/api.ts` is shared) and put the exit
  code in the PR. Other browser suites that combine one firm's session with another firm's `xr-actor` on `/cases` may
  have the same stale line. I only checked the two that assert the panel's firm words (`git grep "not in the firm you are signed in to" -- tests`).

### 2. Nit: a test label claims an assertion it does not make (test proves less than it says)
`tests/check_qa896_staff_session_door.ts:66-67`: "a case of no firm … no session lookup needed" checks only `status === 0`.
It never checks `asked.length === 0`. Fix: reset `asked` before the call and assert that it stays empty, as line 63 does.

### 3. Nit: a new import cycle `web/src/lib/api.ts` ↔ `web/src/modules/platform/session.ts` (fragile module order)
`lib/api.ts:8` imports `staffToken` from `session.ts`, and `session.ts:8` imports `queryClient` from `@/lib/api`. It is safe
today: each side uses the other's export only inside a function (`api()`, `setStaffToken`), never at module evaluation.
The next top-level use on either side would read an uninitialised binding. Fix: move the storage read (`read`, `staffToken`)
into a small leaf module that both import, or add a one-line comment at `api.ts:8` that names the cycle.

### 4. Nit: the refusal words do not say where to choose the person (wording)
`case-firm-door.ts:123` says "Choose a person of your own firm." I walked `/cases` as sample-solo with the default picker
(Case officer, sample-firm). The page shows only "Not your firm · The simulated person chosen in this browser works for
another firm …", and nothing points to the person picker. Fix: name the control, e.g. "… Choose a person of your own firm
in the person menu at the top." (EXPERIENCE: the next step is obvious.)

## The points the brief asked me to judge
* **(a) Can the header widen access?** No. `staffSessionAgrees` (`case-firm-door.ts:117-124`) only returns or throws. It
  never sets or changes the firm, and it runs after the door has already found `firm` from the person or the case. A
  session that is not valid is treated as no header: every refusal from `authenticate` is a 401 (verify refusals,
  UNKNOWN_STAFF, FIRM_CLOSED, FIRM_LOCKED, STAFF_NOT_ACTIVE, SESSION_REVOKED), and `dbLookups` maps 401 to null (line 132),
  so nothing changes from today. A non-401 error propagates (500). That is narrower, not wider. The header is read only
  on `/api/runtime/*` (line 119), so link routes keep ignoring it. A null or no-firm result returns before the check
  (lines 102-107), as today. A Cognito key outage (KEYS_UNAVAILABLE, a 401) falls back to the pre-PR door: fail-open to
  the old behaviour, never to more.
* **(b) Order.** Unchanged. The door still runs before PF-4's `PlatformGuard` (features in file-name order). That guard
  returns `true` for undeclared non-platform paths after `enterRequest` (`guard.ts:100-103`), and routes that declare
  `PLATFORM_ACCESS` skip the door (`case-firm-door.ts:156`). `FirmWallsInterceptor` reads the tag the door set, and a
  refusal sets no tag. The new check sits before the `already` check (line 109), so a host-tagged request is refused
  either way.
* **(c) `authenticate()` inside the door's `inRequest`.** Safe. `withFirm` (`firm-scope.ts`) opens its own
  `AsyncLocalStorage` store and does not call `enterFirm`, so the request's scope is untouched when it returns.
  `platform_staff_firm` is a definer lookup. Side effects: Cognito's `recordSignIn` (a sign-in date, an
  "another-device" revocation of older sessions, an audit line) can now fire on the first runtime call after a sign-in.
  This is the same call and effect that PF-4's guard has on any platform call, for the same session the browser already
  sends there. Parallel calls are serialised by the row lock (`service.ts:174-196`), and local sessions never write.
  The cost is about four extra queries on every signed-in runtime call. Acceptable for now; not a finding.
* **(d) The import cycle.** Harmless at load; Nit 3.
* **(e) Scoping.** The PR body says plainly that the screen line is fixed and the no-session API line stays red until
  QA-622 (question 1). It reports the walk at 31/33 with both remaining failures named. The `fetch` calls that bypass
  `api()` are named under question 2. Honest. The BUGS.md status change is left to the tech lead, as it should be.
* **(f) Test quality.** Each rule has a pass and a fail, both at the door (stand-in lookups) and through the real API with
  real local sessions. The made-up session line exercises the real 401-to-null mapping. The mutation claim holds: with
  the comparison always passing, the four door fail lines would fail. The gaps are Nit 2 and the suites in finding 1.

## Journey test (reviewer role, the one score for this check)
Journeys walked on :4642 in Chromium as a browser user would, with the staff session and person stored as the app stores them:
1. **Main (fail path):** sample-solo signed in, picker on Case officer, types `/cases/<sample-firm case>` at 400, 1024 and
   1440 px. Result: "This case could not be opened · No such case." The case's reference does not appear, there is no
   sideways scroll, axe reports 0 WCAG 2.2 A/AA violations at 1440, and the page settles in about 5 s.
2. **Alternate:** the same person picks Solo representative and opens `/cases`. Their firm's cases list (Q896-B and others), 200.
3. **Wrong person on the list:** `/cases` with the picker on Case officer gives "Not your firm …" (403 SIMULATED_PERSON_OTHER_FIRM). Words: Nit 4.
4. **Data underneath:** through the API, B's session with A's person gets 404 on A's case and 403 on the list, A's session
   reads A's case with 200, and a made-up session falls back to today's behaviour (the suite's part 2, 20/20).
5. **Not walked:** the no-sign-in path stays as before (Q2, by design); no screen reader was used.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | B cannot see A's case; B's own cases open with B's person |
| Next step obvious | ½ | the list refusal does not say where the person picker is (Nit 4) |
| Plain words | ½ | "simulated person chosen in this browser" is Studio jargon |
| Feedback and state | 1 | a clear error box on both refusals |
| Correct data | 1 | no A reference in the page; API 404 or 403 as specified |
| Error recovery | ½ | recovery works (pick your firm's person), but the way back is not pointed to |
| Accessibility and sizes | 1 | axe clean; no sideways scroll at 400, 1024 and 1440 |
| Speed | ½ | not measured against budgets; each signed-in runtime call adds an identity lookup |
| Visual quality | 1 | the existing error box, unchanged |
| Trust and sources | 1 | no AI or immigration values touched |

**Journey score: 8/10, pass (no 0).** Raise it with Nit 4's wording.

## Questions for the tech lead (left-out work, P-582)
* QA-896's no-session API line and the runtime file links outside `api()` belong to QA-622 (PR questions 1 and 2). I
  agree with both recommendations; the row needs an X-row or register line if QA-622 does not already cover them.

## Verdict
Changes: finding 1 must be fixed (update the two stale suite lines, then show the selected suites' exit code) before Approve.

Reviewer: Changes 6e6763eb1b3cc14323ee15166dda72fcb9a48e4c
