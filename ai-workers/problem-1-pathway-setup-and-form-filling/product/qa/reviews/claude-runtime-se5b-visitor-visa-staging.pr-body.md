Title: runtime: SE-5b — the staging reset loads the Visitor visa program (releases 1 and 2) as staging's Sample content staff (R1.80)

**Status (19 Dec 07:2x IST): what loads and what does not.** Loads, on a copy that behaves like staging (`PLATFORM_ENVIRONMENT=test`, our staff's and the firms' sign-in on Cognito with a test key set): step e makes the Visitor visa (`vv.single`) with release 1 (superseded) and release 2 (released) in about 17 seconds, made by the three Sample content staff (their `ourstaff:` ids on both releases), and a Sample firm staff member's `GET /api/runtime/openable` then lists "Visitor visa" with `startable: true`; before the step it does not. A second run changes nothing. Nothing is missing for the configured set-up so far. Still to do: the case opened on screen (Done when 2), the suites, the reviewer.

**What and why.** Staging has five released programs, all provincial streams, all assessment only, so no case can open there (deploy run 50414553425: "5 released combination(s), none ready for cases (0 startable)"). Film 1's scenes 6 to 10 and the load test SEC-3 need one program a case can open on. This adds step e to `tools/staging-reset.ts`, after step d: the Visitor visa program with releases 1 and 2, made by the configured checkpoint's own steps (Visitor visa only).

**How it goes in (and one difference from step d, said plainly).** Step d calls the app's own HTTP endpoints. The configured checkpoint has no endpoint but the demo routes, and those answer 404 off a local copy (`api/src/demo-off.ts`, DEMO-OFF). The brief covers this case: "use the same service in the task and say so in the PR; do not open a demo route". So:
- `api/src/main.ts` gains `appContext()`: the whole service's modules in the task's own process, with no server listening (no port, no route). Its importer sets `STUDIO_APP_CONTEXT=1` first, so `main()` starts no server; `deploy/container-entry.mjs` and `tsx api/src/main.ts` are unchanged.
- The three Sample content staff act as themselves. Each session the job hands over is checked by the app's own sign-in check (`SystemIdentity.authenticate`, then the auto-logout check, as the Studio door `features/studio-staff-door.ts` does). It must be that role's own Sample person (by email). They then act as `contentActorOf(staff)`, the Studio door's own person. Never a simulated person (`x-actor`), never SQL, never a weaker rule; every service checks its duty (`need`) as on a screen.
- `api/src/demo.ts` gains `loadProgramOnly(people, "vv.single")`. It loads one of the six (`loadSix` with `only`: its pathway, program and category; a name already there is used, never made twice), then runs the checkpoint's **program steps** only (`PROGRAM_STEPS`: 030 to 110 and 130). Left out: the steps that open a case (120, 125, 140, 150, 200, 210), the Sample route (115), the new edition after release 2 (170), a demo of the intake's held file (010) and two rows that only say something (020, 075). Program content only: no firm, person, client or case. The Sample family profile `client-a-family` is preview test data the six load always makes (made once; not a case or a client).
- Saved AI answers replay as in the checkpoint; no model call, US$0.
- Already here with two releases: nothing is done. Here in any other state (a draft, one release, part of a load): refused before any write, for a person to look. `--dry-run` says which of the three it is and writes nothing. The refusals (environment, account, role) stay first.

**Plan.** (1) The step and its service, tried on a local copy (done). (2) A check on a copy that behaves like staging (`PLATFORM_ENVIRONMENT=test`, Cognito sessions with a test key set): the step, then `openable` lists the Visitor visa startable; without the step the same line fails; a second run changes nothing. (3) The refusal test and the provincial streams' check. (4) A walk: a firm's signed-in staff member opens a Visitor visa case for a family on screen and sees its forms and questions. (5) Reviewer, CI.

**Done when** (brief `night/briefs/2026-12-19-1.md`, SE-5b):
1. A check starts a copy that behaves like staging (`PLATFORM_ENVIRONMENT=test`), runs the new step, and `GET /api/runtime/openable` then lists Visitor visa with `startable: true`; without the step the same check fails on that line. Test: `tests/check_se5b_staging_visitor_visa.ts` lines 1 and 2.
2. On that copy a firm's signed-in staff member opens a Visitor visa case for a family on screen, and the case shows its forms and its questions. Test: the walk below (one difference said plainly: the walk runs on a local copy, see "The walk").
3. A second run changes nothing (`tests/check_se5b_staging_visitor_visa.ts` line 3); `tests/check_staging_reset_refusals.ts` and `tests/qa/check_qa908_demo_streams.ts` still pass.
4. CI green and a fresh reviewer's Approve on the full head; the Lead reads the diff.
Stop after 3 tries on any step, then "Question for the tech lead".

**Checks and results so far** (live AI off, US$0):
- `tests/check_se5b_staging_visitor_visa.ts`: 13/13, exit 0 (a scratch database migrated with every migration; the whole service in process on `PLATFORM_ENVIRONMENT=test`; Cognito test key sets, no AWS). Lines: (1) before the step openable has no startable Visitor visa and the dry run says "not here"; (4) the approver's session given as the author's, a firm pool's token as the reviewer's, and no sessions are each refused in words, nothing written; (2) step e: 2 releases (1 SUPERSEDED, 2 RELEASED), every author, submitter and approver an `ourstaff:` id, openable lists "Visitor visa" `startable: true`, no case, client, party, firm staff or firm added; (3) a second run says "already here with 2 releases; nothing changed" and the release, combination, form-line, name and audit counts are unchanged, the dry run says "here with 2 releases".
- `tests/check_staging_reset_refusals.ts`: 33/33, exit 0 (new: step e runs after d; its failure is named with a to d's lines kept; a stream not loaded stops the run before e).
- Local isolated copy `se5b` (:4611, `PLATFORM_ENVIRONMENT=local`): the same load, release 2 released, openable `startable: true`.

**The walk (Done when 2), 1440 px, headless Chromium, exit 0.** On the local isolated copy `se5b` (:4611) where `Demo.loadProgramOnly` loaded the Visitor visa as the three seeded Sample content staff (`ourstaff:` people; the same service step e calls). The Sample firm's Owner (a Sample persona) signed in (local stand-in session in the browser's own session store):
1. A Sample lead taken to a client by the front office's own routes (engage, conflict check "no conflict", Convert to client); the lead row and a "Visitor visa (Sample service)" on the program are test setup, as `tests/journeys/j_62.ts` makes them.
2. Clients › the client's page: the card "Open a case?" offers Program "Visitor visa", principal Morgan Sample → **Open the case** → toast "Case C-2026-0000n opened", the case page "Morgan Sample · Visitor visa".
3. People and filings → **Add spouse or partner (travelling)** "Riley Sample" → **Add child (travelling)** "Jamie Sample": 3 filings; the case is "Morgan Sample family · Visitor visa"; `case_participant` roles principal, spouse_or_partner, child (and case).
4. Forms ("Prepare application"): IMM 5257, IMM 5257 SCH1, IMM 5476, IMM 5409, IMM 5645, IMM 5475, IMM 5484, each with its facts to answer and who signs.
5. Agent view (the case's questions): tabs The representative (6 missing), The application (18 missing), Morgan Sample, Riley Sample, Jamie Sample (83 missing each), with sections such as Contact information and Section B: appointment of representative.
No page error. Why a local copy and not the `PLATFORM_ENVIRONMENT=test` copy: a browser sign-in on that copy needs a Cognito sign-in page, which only AWS has; the test copy proves the same release is startable through the firm's own Cognito session (`openable`, Done when 1), and the walk proves the case opens on screen with its forms and questions.

Mutation: `loadProgram` returning before `Demo.loadProgramOnly` (step e loads nothing) → `tests/check_se5b_staging_visitor_visa.ts` 9 passed, 4 failed, exit 1 (the two-releases line, the openable `startable: true` line, both line-3 lines).

Found on the way (not this PR's to fix, said for the Lead): the dry run's existing line "Sample firms here: …" reads `platform_firm` with no firm scope, so on a walled database it says "none" even when the Sample firms are there (seen on the scratch copy). Step e's own line reads the configuration side and is right.

**Explainer**
What changed: the staging reset can now put the Visitor visa program, with its two releases, on staging, made by the same steps as the demo's configured checkpoint and done by staging's three Sample content staff.
Why: staging has no program a case can open on, so the film's case scenes and the load test cannot run.
What could break: only staging's program content, and only when the founder runs the reset by hand; the step refuses production and refuses a half-made Visitor visa.

Docs read: none (no new library API; `NestFactory.create` and `app.init()` as main.ts and the suites already use them)

Duplicate check: searched open PRs (51) and remote branches for "SE-5", "SE-5b", "staging-reset", "vv.single" and "visitor visa" at the start (origin/main d525553100): none build SE-5b. #7747 (CORP-GOLDEN) touches `api/src/demo.ts` (the reset's employer locations, a line this PR does not touch) and adds checkpoint step 220; it does not touch `tools/staging-reset.ts`. Step 220 is a case step, so it is not in `PROGRAM_STEPS` and stays out of this load.

Not in this PR: 5a, 5c, any workflow file, any deploy, any staging run (the run is by hand, on the founder's word, dry run first).

**Questions** (each with a recommendation): none yet.
