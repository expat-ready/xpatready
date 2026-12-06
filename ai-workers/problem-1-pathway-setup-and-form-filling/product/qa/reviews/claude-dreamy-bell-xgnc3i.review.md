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

---

# Review round 2: diff only (P-277), `git diff 6e6763eb1b..59aa186fe5`

Head reviewed: 59aa186fe514ea4a9011bf1c03922095857e6c2e. Files read: `case-firm-door.ts`, `check_csnt1d_panel_browser.cjs`,
`check_qa896_staff_session_door.ts`, `journeys/j_77.ts`, `web/src/lib/api.ts`, `web/src/runtime/cases.tsx`, the PR body.

**0 Important, 1 Nit, 0 Pre-existing**

Fix PR (round-1 finding 1 is a stale test expectation): the **root cause** is fixed. Both suites now state the intended
behaviour, not the bug.

## What I ran (isolated copy `rv896b` on :4652, PLATFORM_IDENTITY=local, started and stopped by me; live AI off, US$0)
* `tests/check_qa896_staff_session_door.ts 4652 xr_studio_rv896b`: **21 passed, 0 failed, exit 0** (includes the new breaker-m1 line).
* `tests/check_csnt1d_panel_browser.cjs 4652 xr_studio_rv896b`: **55 passed, 0 failed, exit 0**. Both "DP9 fail … sees "No such case."" lines pass (1440 and 375).
* `tests/journeys/j_77.ts rv896b 4652`: **73/75, exit 1**. DW3 (screen) passes. The 2 failures are W7, and the cause is not in this diff:
  the W7 fixture (`j_77.ts:288-292`, lines this PR does not change) looks up `combination_key = 'sp.outside'`, and a fresh copy
  has no such row (it has `sp.student`, …). The `case_stage` insert hits a not-null on `combination_id`. The multi-statement `sql()`
  runs as one transaction, so it rolls back as a whole, **including the new `filing_record … firm_id` row**. `m3.ts:21` swallows the
  error. I replayed the fixture by hand in a rolled-back transaction to confirm this. So the `firm_id` fix may be right, but on my copy
  W7 cannot show it. The builder reports 76/76, so their copy probably had `sp.outside` published. Not a finding (outside the diff,
  round 2); it is a note for the tech lead below.
* Browser walk of my own (Chromium, B's local session in sessionStorage, A's person in the picker) at 400 and 1440 px: `/cases/<A>`
  shows "This case could not be opened · No such case." with no A reference and no sideways scroll, settled in 0.3-0.6 s. `/cases`
  shows "Not your firm" with the server's words (breaker m3 fixed).

## Round-1 findings
1. **Important 1 (stale suite lines): fixed.** csnt1d DP9 (`check_csnt1d_panel_browser.cjs:238-242`) and J-77 DW3 (`j_77.ts:271-275`)
   now expect "No such case." with no notes panel, no decision panel and no act. Each one still fails if the case renders. Run
   above. The builder left the full `run-suites.sh --changed` (486) to the PR's own check when the PR is marked ready. That check
   gates the merge, so it resolves the "suites not run" half.
2. Nit 2: fixed (`check_qa896_staff_session_door.ts:61-63`: `asked` is reset and asserted empty).
3. Nit 3: fixed (`web/src/lib/api.ts:7-9`: the comment names the cycle and its rule).
4. Nit 4: fixed, with one residue (Nit R2-1 below).

## Breaker minors addressed in this diff
* **m1 (existence oracle): fixed.** `case-firm-door.ts:124` throws the route's own `HttpException("No such case.", 404)`. The new API
  line compares A's real case with a made-up id under a simulated client plus B's session: same status, same body (passes here).
  This is narrower than before: no other refusal path changed, and the 403 branch is unchanged apart from its words.
* **m3 (list words): fixed.** `cases.tsx:180-181` checks `SIMULATED_PERSON_OTHER_FIRM` before the generic 403 and shows the server's
  `detail` (through `ApiError.message`). Other 403s keep their old words.
* m2 and m4 are listed in the PR as known limits for QA-622. Agreed: both are Q2 or by design, and closing them here would be new scope.

## New findings (diff only)

### R2-1. Nit: the new words name a label that is hidden below 1024 px (wording, EXPERIENCE: next step obvious)
`case-firm-door.ts:125` says "Choose a person of your own firm in “Acting as” at the top of the page." The "Acting as" text is
`hidden … lg:inline` (`web/src/components/frame.tsx:185`). At 400 px it is not shown (measured: not visible). The control there
is a bare select whose accessible name is "Simulated person". Fix: name something visible at every width, e.g. "… in the person
menu at the top of the page", or show the label at all widths. Desktop staff see it, so this is not a blocker.

## Journey test (reviewer role, round 2; the one score for this check)
Main fail path, list refusal and data underneath re-walked as above. Changes from round 1: the list refusal now says what to do
(+½ next step, +½ error recovery), the API no longer tells apart a real case from a made-up one, and the page settles in under 1 s here.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | B cannot see A's case; the list is refused under A's person |
| Next step obvious | 1 | the list names where to choose a person (at 1024 px and wider; R2-1 below that) |
| Plain words | ½ | "simulated person chosen in this browser" is still Studio jargon (demo chrome, Q2) |
| Feedback and state | 1 | a clear error box on both refusals |
| Correct data | 1 | no A reference on the page; 404 identical to a made-up id |
| Error recovery | 1 | the refusal points to the picker |
| Accessibility and sizes | 1 | no sideways scroll at 400 or 1440; no new controls |
| Speed | 1 | 0.3-0.6 s to the refusal on the copy |
| Visual quality | 1 | the existing error and notice boxes |
| Trust and sources | 1 | no AI or immigration values touched |

**Journey score: 9.5/10, pass (no 0).**

## For the tech lead
* J-77 W7 fails on a fresh copy of this head (73/75) because its fixture names the combination `sp.outside`, which a fresh copy does
  not have. The rollback also hides whether the new `firm_id` line works. The PR's ready check runs J-77. If it goes red on W7, the
  fix is in the fixture (look up the Study permit combination the copy actually has, or publish it first), not in the door. The
  builder's "76/76" should say which copy it ran on.

## Verdict (round 2)
Approve. No open Important. Round-1 Important 1 is fixed at its root, and the risky-PR rule (LR-133) is met. R2-1 is a Nit and can
follow in any later PR.

Reviewer: Approve 59aa186fe514ea4a9011bf1c03922095857e6c2e
