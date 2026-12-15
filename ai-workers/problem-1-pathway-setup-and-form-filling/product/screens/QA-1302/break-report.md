# QA-1302 break report: firm frame on the case area (roles and audit)

Breaker, fresh context. PR #7272, branch `claude/screens-firm-frame`, head `785ab9a2d429d26510e0fbb7b8af2d349ce5157e`.
Isolated copy `brk1302` on :4446 (`PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local PLATFORM_SAMPLE_SEED=on`), golden
story loaded (`tools/demo-golden.sh 4446`: PASS). The family case was `SAMPLE-VV-FAMILY-1`. Playwright, Chromium, headless. US$0: no model call
and no priced button. The copy was stopped afterwards. The scripts are in the session scratchpad (`breaker/*.cjs`).
People: the Sample firm's Owner Elena Marchetti (user-R), Daniel Osei (user-T, Case manager), Jordan Reyes (user-O, Case
officer) and the solo firm's Hannah Lindqvist (user-S). Two invited staff accepted through the invitation link, so they
have no simulated actor id: "Invited Manager" (CASE_MANAGER) and "Invited Readonly" (READ_ONLY). Billing and finance could not be
invited: the Team (Sample) plan's 5-seat limit answered 409.

## Breaks

### B1: Blocker. An invited staff member (no simulated actor id) cannot open Cases or Clients at all
- What I did: signed in as Invited Manager (Case manager) and, separately, as Invited Readonly. Then I opened `/cases`, `/cases/<family>`,
  `/review`, `/eligibility`, `/questionnaire`, `/representative-review` and `/clients`, both by address and by clicking Home › Cases.
- Expected: the firm's frame with the case list and the case page, as for Elena. `GET /api/platform/me` gives
  `actorId` = their staff id, and the server accepts their case reads: `GET /runtime/cases/<family>/questionnaire?mode=agent`
  with their `x-staff-session` answers 200.
- Actual: every case or client address redirects to `/sign-in?unknown=1`, the simulated "Who are you today?" picker, with
  the session still live (back on `/home` the header still shows Invited Manager). Screenshot: `shots/M-cases-click.png`.
- Cause: `PlatformFrame` calls `actAsSession(token, <staff uuid>)`. Then `personChosen()` turns true
  (`web/src/lib/api.ts:49`, `chosen || !!live()`), and `useActorId()` gives the uuid, which no simulated person has. The `KnownPerson` guard
  around `/cases/*` and `/clients/*` (`web/src/App.tsx:74`, `personChosen() && !personOf(id)`) then navigates to the
  unknown-person sign-in. Before this PR, a browser with no chosen person was `personChosen() === false` and the case area
  set the Case officer, so these people could work cases.
- Second layer, read in the code and hidden by B1: even past the guard, the case pages decide "staff" from the simulated list.
  `CasePage`'s `if (!isOfficer(actor))` (`web/src/runtime/cases.tsx:451`, `isFirmStaff`) would show "This page is for the
  case officer · As a client, open your Client questionnaire". So would `review.tsx:27` (`STAFF` = user-O/R/T/S) and
  `eligibility.tsx:41,109,151` (`STAFF.has(actor)`). The questionnaire's officer hand-off, `cases.tsx:618`, also checks
  `isFirmStaff(actor)`. Every staff member a real firm invites has `actorId = staff id`, so outside the Sample seed nobody can work a case.
- Neither the PR's own check nor its suites signs in an invited person, so all of them pass.

### m1: Minor. Sign out (or an expired token) on a case page drops into the simulated Case officer, showing the same case
- What I did: as Elena on `/cases/<family>`, pressed Sign out. Separately, I set the session's `expiresAt` in the past and reloaded.
- Expected (local copy): the person's name leaves the header (it does). The case is no longer shown as theirs.
- Actual: the same tab re-renders the simulated case area. `xr-actor` is written as `user-O`, the picker shows, and the
  full case stays on screen as "Case officer (simulated)". Back gives `/home` with its sign-in card, and reload keeps it.
  This is the intended local-copy fallback (BK-4a, QA-35), and off a local copy IJ-3 refuses case routes without a session.
  Still, after Sign out the person silently becomes the simulated Case officer on the same case (`cases.tsx` `SimulatedCaseArea`, line 110).
  Screenshots: `shots/B-signout.png`, `shots/D-expired.png`.

### m2: Minor. At 390 px the signed-in person's name is cut to one letter
- At 390 px on the case page the header reads "Sample im… · E · Sign out": Elena's name shows as "E"
  (`modules/platform/frame.tsx:172`, `max-w-[30%] truncate`). FF1 reads `innerText`, so it passes. Nothing overflows
  (scrollWidth 390), and at 1024 px the whole header shows. I did not compare it with main. Screenshot: `shots/W390-case.png`.

## What held
- Seeded roles: Elena (Owner), Daniel (Case manager) and Jordan (Case officer) each get the firm's frame (firm name, their name,
  Sign out, Work and Settings menu, no picker) on `/cases`, `/cases/<family>`, `/review`, `/eligibility`,
  `/representative-review` and `/clients`. `/questionnaire` says "As the case officer, review … on the case page". `xr-actor` is never written.
  Every `/runtime` call carries their own id (user-R, user-T, user-O).
- Solo firm (Hannah): the firm's frame, her own (empty) case and client lists. The other firm's family case answers "No such case"
  on the case page, `/review`, `/eligibility` and `/representative-review`: no leak.
- A simulated person stored before signing in (user-P client, user-Q client, user-A Studio): the case page is the staff
  view in the firm's frame, and the stored person is left untouched. Case calls go as user-R. (`/content` still shows the stored
  simulated person with its picker, which is outside this row.)
- Two tabs, one browser: Elena in tab 1 and Daniel signed in later in tab 2. Each tab keeps its own person through reload.
  Tab 1's writes went `x-actor user-R` with Elena's session, and tab 2's went user-T.
- Audit: "Generate a new copy" and "Add note" as Elena and as Daniel. `GET /api/platform/audit` (Owner's bearer, today to
  tomorrow) names "Elena Marchetti" and "Daniel Osei" on each line ("asked for a new copy", "generated", "Note added").
  `audit_event` holds `actor` user-R and user-T (FIRM_STAFF) for the forms lines and `staff:<uuid>` for the notes. No line
  names the Case officer or user-O. No case write went with user-O or a default.
- Keyboard at 390 and 1024 px: Tab reaches the firm home link, Find, Notifications, Help and Sign out in the header, then the menu
  (Home … Clients, Cases, Settings …), then the case. At 1024 px nothing in the header overflows.

## Re-test at af5c3a7
Scope: `git diff 785ab9a2d4..af5c3a7647`. Copy `brk1302b` on :4446, golden PASS, then stopped. Scripts in the scratchpad's `breaker2/`. No simulated id: Invited
Manager (CASE_MANAGER) and Invited Readonly (READ_ONLY), both invited, and Jordan Reyes (CASE_OFFICER) with `actor_id` cleared. Billing could not be invited (409).

- B1: fixed. All three people get the firm's frame with no picker and `xr-actor` never written on `/cases`, `/cases/<family>`, `/review`,
  `/eligibility`, `/questionnaire` ("As the case officer, review … on the case page"), `/representative-review`, a `/sheet/<item>` page (IMM 5257)
  and `/clients`. Every `/runtime` call goes `x-actor` = their staff id with `x-staff-session`. The case page's hand-off shows its words with
  `data-handoff-words-only` and no button.
- Audit held: Generate a new copy and Add note as Invited Manager and as Jordan (no id). `/platform/audit` names "Invited Manager" and "Jordan
  Reyes", and `audit_event.actor` is `staff:<their uuid>` (FIRM_STAFF). The case check run names Invited Manager. No line names user-O.
  Read only: Generate answers 403, the notes box is replaced by "Your role can read notes but not add them", and nothing is written.
- Abuse held (isSessionPerson is true only for a live holder whose token is this tab's `staffToken()`):
  - Not signed in, with `xr-actor` set by hand to the manager's uuid, with or without a forged token: `/sign-in?unknown=1`, no `/runtime` call.
  - A simulated client stored (user-P) with no session: client notices ("This page is for the case officer"). Stored user-P, then signed in as
    the manager: staff view, calls go as the manager.
  - Two tabs (Manager, Readonly), each reloaded: each keeps its own person and headers.
  - Sign out on `/review`, then Back, Forward and reload; also an expired token: no staff uuid is used again, and calls go `user-O`, no session (m1).

### n1: Minor. The case check page names the invited person "Someone else", even on their own run
Their own `/eligibility` reads "Run by Someone else · 15 Dec 2026, 14:55" (the audit names them). `NAMES` knows only the simulated ids
(`web/src/runtime/eligibility.tsx:40,44`, used at :257, :293, :365). The diff widened `STAFF` (:43), not `nameOf`. Screenshot: `breaker2/shots/RO-elig-run.png`.

### n2: Minor, not from this diff. Read only is offered "Generate a new copy", and the refusal calls them simulated
As Invited Readonly, the button is enabled. It answers 403 with the toast "Invited Readonly (simulated) works on configuration, not on cases."
(`api/src/runtime.ts:164`, unchanged, and `forms.tsx:211` is not gated by role). Readonly is also offered "Run again", "Override result…" and
"Mark reviewed…" on `/eligibility`. Not pressed. Screenshot: `breaker2/shots/RO-generate-page.png`.

### n3: Minor, not from this diff. A stored person unknown to this workspace bounces a signed-in staff member to the picker
With `xr-actor` = `user-Z` (or any staff uuid), signing in as Elena or the manager and opening `/cases/<family>` goes to `/sign-in?unknown=1`.
`KnownPerson` (`web/src/App.tsx:75`) runs before `PlatformFrame` acts, so isSessionPerson is still false there. Seeded staff hit it too, and
the check comes before this PR (read in code, not run on main). The app never writes a uuid to `xr-actor`. It fails closed.

Verdict at af5c3a7: B1 fixed, no new Blocker or Major. Approve.
