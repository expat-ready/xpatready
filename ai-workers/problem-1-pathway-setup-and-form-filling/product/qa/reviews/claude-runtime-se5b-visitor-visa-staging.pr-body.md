Title: runtime: SE-5b — the staging reset loads the Visitor visa program (releases 1 and 2) as staging's Sample content staff (R1.80)

**Status (19 Dec, after Lead 21's ruling on the Python question).** On a copy that behaves like staging and holds staging's content as it stands (the six and the five provincial streams), step e makes the Visitor visa's releases 1 and 2 as the three Sample content staff. It carries on from the six's draft and leaves the streams and the six's other drafts untouched. A run that stops halfway is finished by the next run. A Sample firm's Owner then opens a Visitor visa case for a family, with its forms and questions. The staging image has no Python. Per Lead 21's ruling, step e now runs there with no Python and no Python call (see "The reading of IRM 0002 on staging"). Waiting for a fresh reviewer and breaker on this head.

**What staging can and cannot do after this PR (Lead 21's ruling, said plainly).** On staging a firm's staff can open a Visitor visa case and answer its questions. **Its forms cannot be filled, and a PDF upload is refused ("This PDF could not be checked just now").** Both need Python, which the staging image does not have: `fill.ts` and `case-checklist.ts`. So on staging, Done when 2 ends at the case and its questions.

**The reading of IRM 0002 on staging (Lead 21's ruling on this PR, narrower option 3).** Step 030 reads IRM 0002's official file, `irm0002e.pdf`. When step e carries on from the six's draft and the library holds that file, this is step e's only Python call. Every other path that would start the reader with none installed is refused before any write (`storedReadingProblem`, see the answers to the fresh review and the breaker). Python is not added to the image: `environTripwire` (`api/src/platform/secret-box/stores.ts`) is not loosened. Instead:
- When step e (`Demo.loadProgramOnly`) runs and no form reader is installed, step 030 takes the reading already committed for that file, `prototype/p1/inventory/irm0002e.inventory.json` (`Sources.readCheckedInventory`). This goes only through the step's own context (`CheckpointContext.storedReading`, set only there).
- It does this only when the SHA-256 of the official file on disk, the committed reading's summary and the attachment are all equal. Otherwise step e stops with a worded line and writes nothing. This is checked in `loadProgramOnly` before any write, and again in the service.
- Where the reader is installed, it runs as always: if it fails, nothing falls back to the stored reading.
- The job row (`mode: STORED`), the attachment's status line and the audit line say: "the reading already checked for this exact file was used; no reader ran here".
- `Sources.read` as a person calls it, every API route and every other load are unchanged.

**What and why.** Staging has five released programs, all provincial streams, all assessment only, so no case can open there (deploy run 50414553425: "5 released combination(s), none ready for cases (0 startable)"). Film 1's scenes 6 to 10 and the load test SEC-3 need one program a case can open on. This adds step e to `tools/staging-reset.ts`, after step d: the Visitor visa program with releases 1 and 2, made by the configured checkpoint's own steps (Visitor visa only).

**How it goes in (and one difference from step d, said plainly).** Step d calls the app's own HTTP endpoints. The configured checkpoint has no endpoint but the demo routes, and those answer 404 off a local copy (`api/src/demo-off.ts`, DEMO-OFF). The brief covers this case: "use the same service in the task and say so in the PR; do not open a demo route". So:
- `api/src/main.ts` gains `appContext()`: the whole service's modules in the task's own process, with no server listening (no port, no route). Its importer sets `STUDIO_APP_CONTEXT=1` first, so `main()` starts no server; `deploy/container-entry.mjs` and `tsx api/src/main.ts` are unchanged.
- The three Sample content staff act as themselves. Each session the job hands over is checked by the app's own sign-in check (`SystemIdentity.authenticate`, then the auto-logout check, as the Studio door `features/studio-staff-door.ts` does). It must be that role's own Sample person (by email). They then act as `contentActorOf(staff)`, the Studio door's own person. Never a simulated person (`x-actor`), never SQL, never a weaker rule; every service checks its duty (`need`) as on a screen.
- `api/src/demo.ts` gains `loadProgramOnly(people, "vv.single")`. It loads one of the six (`loadSix` with `only`: its pathway, program and category; a name already there is used, never made twice), then runs the checkpoint's **program steps** only (`PROGRAM_STEPS`: 030 to 110 and 130). Left out: the steps that open a case (120, 125, 140, 150, 200, 210), the Sample route (115), the new edition after release 2 (170), a demo of the intake's held file (010) and two rows that only say something (020, 075). Program content only: no firm, person, client or case. The Sample family profile `client-a-family` is preview test data the six load always makes (made once; not a case or a client).
- Saved AI answers replay as in the checkpoint; no model call, US$0.
- Already here with two releases: nothing is done. **A run that stops halfway is finished by the next run** (Lead 21's ask 1): here with no release yet (the six's own untouched draft, which staging most likely holds since its streams load under the six's Provincial nominees, or a run of this step that stopped before release 1; Submit withdraws a waiting submission itself), every program step runs again; here with release 1 only (a run that stopped after it), step 130 alone makes release 2. Refused before any write, for a person to look: a release, a submission or a field-map decision on its forms by anyone but the three content staff, a retired program, or a release not live. `--dry-run` says which it is and writes nothing. The refusals (environment, account, role) stay first.
- **Never someone else's undecided work (review I1, break M1).** The checkpoint's steps were written for a demo workspace that holds only the Sample load: 070 and 130 approve every waiting library change, 040 decides every completed field-map draft, 107 accepts every drafted client wording. On staging they would decide work that is not the Visitor visa's. So: (a) a library change waiting for approval that this step's own author did not propose makes step e refuse before any write, in words, and the dry run says so (drafted client wording is not counted: only the Sample seed ever drafts it, `library-client-words-seed.ts`, no route does); (b) `CheckpointContext.only` (set only by this step; the demo's checkpoint is unchanged): step 040 then decides only the Visitor visa's own drafts (its combination's files, read when the step runs), so the six's other drafts stay waiting for a person, and steps 070 and 130 approve only the changes the step's own author proposed (round 2, Nit 2), so a change someone proposes while step e runs stays waiting. `seedReleaseContent` (step 107) drafts the library's Sample client wording and the author accepts it, as the demo does: single-person accept is that library's rule for Sample wording (P-473 (2)); a released stream reads its wording from its own frozen release, which the check proves unchanged.
- A refused session writes one REFUSED line in our staff's audit (`plat_system_audit`), as the Studio door does (SA-7-20; review N4, break m2), and the step prints the sign-in check's own words (code and detail), not "Http Exception" (break m1).

**Plan.** (1) The step and its service, tried on a local copy (done). (2) A check on a copy that behaves like staging (`PLATFORM_ENVIRONMENT=test`, Cognito sessions with a test key set): the step, then `openable` lists the Visitor visa startable; without the step the same line fails; a second run changes nothing. (3) The refusal test and the provincial streams' check. (4) A walk: a firm's signed-in staff member opens a Visitor visa case for a family on screen and sees its forms and questions. (5) Reviewer, CI.

**Done when** (brief `night/briefs/2026-12-19-1.md`, SE-5b):
1. A check starts a copy that behaves like staging (`PLATFORM_ENVIRONMENT=test`), runs the new step, and `GET /api/runtime/openable` then lists Visitor visa with `startable: true`; without the step the same check fails on that line. Test: `tests/check_se5b_staging_visitor_visa.ts` lines 1 and 2.
2. On that copy a firm's signed-in staff member opens a Visitor visa case for a family on screen, and the case shows its forms and its questions. On staging this ends at the case and its questions: forms cannot be filled there and a PDF upload is refused (no Python in the image; Lead 21's ruling). Tests: `tests/check_se5b_staging_visitor_visa.ts` line 8 on the test copy (the Owner's Cognito session, by the screens' own calls), and on screen the walk `tests/walk_se5b_visitor_visa_case.cjs` (on a local copy, see "The walk").
3. A second run changes nothing (`tests/check_se5b_staging_visitor_visa.ts` line 3); `tests/check_staging_reset_refusals.ts` and `tests/qa/check_qa908_demo_streams.ts` still pass.
4. CI green and a fresh reviewer's Approve on the full head; the Lead reads the diff.
Stop after 3 tries on any step, then "Question for the tech lead".

**Lead 21's round 3 (comment 7860501709): a draft with no forms, the narrowed refusal, a dry run that says one thing.** The stored reading is not widened (no (A), no (C)): the real answer for staging is the form reader there (STAGING-READER), and step e must work the day it arrives.
- **A draft that lacks any of its listed sources** (`samples/wave1.json`, `listedSources`, `lackingSources`): this is the state a six loaded without a reader leaves.
  - **With a reader installed**, step e sets the draft up again through the six's own load: `loadSix` with `draft`, the same `setUp` and its intake-and-read, now the one method `takeIn`, shared and not copied. `setUp` reuses the existing combination instead of creating one and takes in only the files the draft lacks; the finder and field-map replays then run for it, under their own run keys. Then the program steps go on.
  - If a file still cannot be attached, step e stops there, in words, and runs no program step.
  - **With no reader installed**, it refuses before any write: "…the Visitor visa's draft lacks N of its listed files…".
  - Matching is by `officialFile` or by the manifest's SHA-256, so a guide the intake stored under another name counts.
  - Taking in the files alone was not enough: at f2f35b1d18 the release then stopped on unmapped forms. That is why the whole of the six's set-up runs for the draft.
- **The failed-reading refusal is narrowed to irm0002e.pdf**, as the breaker advised (r2-m1): no program step reads another form again.
- **The dry run says one thing:** when a real run would refuse, only the refusal line is printed for the Visitor visa. When the draft lacks files and a reader is installed, its line says "a real run takes in the N listed files its draft lacks (…), then carries on from it".
- **Tests (lines S, `SIX_NO_READER=1 bash tests/check_se5b_image_tree.sh`: the six and the streams loaded without Python):**
  - (a) No reader: refused, nothing written, one dry-run line.
  - (b) A reader present for step e: the draft takes in its files, then releases 1 and 2; Visitor visa `startable: true`; the five streams and the other five combinations unchanged; no person added.
  - (c) A second run changes nothing.
  - Each line has its fail: (a) fails with the missing-files check removed (mutation 2180184ae7: the step then refuses for the library reason, so the line fails), and (b) failed at f2f35b1d18 (files taken in, no set-up).
  - Also new: another form's failed reading no longer refuses; irm0002e's failed reading still does (after line 9's stop).
- **Results at 42572eb0d4:**
  - Lines S: **8/8**.
  - Plain image tree (no Python): **35/35**.
  - `SE5B_FROM_NOTHING=1` image tree: **5/5**.
  - With Python: the check **31/31**, from nothing **30/30**.
  - Refusals: **35/35**.
  - All exit 0. b104 on a fresh isolated copy: see below.

**Round 3 review on e5b1d7af40b9ad5e3df8879eba5de0b3c7adc066: fresh reviewer Changes (1 Important), breaker Changes (1 Major, 1 minor), answered once:**
- **Reviewer R3-1 Important** (a failed take-in still ran the replays, using up their run keys, so no retry could finish): fixed in dd51b5afad.
  - When setting a draft up again, `setUp` stops at a lacking file the intake does not attach, before the finder and field-map replays.
  - New S line: a held copy of IMM 5257 (the intake's own rule) stops step e in words, with no run key used and no release. A plain retry then finishes with releases 1 and 2.
  - Mutation 16af7b957c (the stop removed): that line and the retry fail.
- **Breaker r3-M1 Major** (a set-up that stopped between the take-in and the replays left every file attached, so no later run set it up again, and a run with no reader was not refused): fixed in cd90d252d1.
  - Setting a draft up again is marked in the trail by a `started` and a `finished` line (entity `program draft set-up`, `draftSetUp`). A `started` with no `finished` after it is set up again by the next run with a reader, and refused with no reader before any write ("…was being set up again and stopped before it finished…").
  - Each attempt numbers the replays' run keys (`…-draft-taken-in-<n>`), so each one replays afresh.
  - The dry run says one line for each case.
  - New S lines: the field-map replay's launch throws once (as a stopped task would); then with no reader the run is refused with nothing written and one dry-run line; with the reader back, the dry run says it sets the draft up again, and the retry ends with releases 1 and 2.
  - Mutation 062f9f010b (marker removed): 7 passed, 4 failed. The breaker's case gets stuck again: no refusal with no reader, and the retry never releases.
- **Results at cd90d252d1:**
  - Lines S: **11/11**.
  - Plain image tree: **35/35**.
  - From nothing image tree: **5/5**.
  - With Python: **31/31**, from nothing **30/30**.
  - Refusals: **35/35**.
  - `check_b104_checkpoint.ts` on a fresh isolated copy at cd90d252d1: **all passed**.
  - All exit 0.
- **Breaker r3-m1 minor** (a file that cannot be attached stopped only after the finder replay): fixed by the same stop in dd51b5afad. The message names the file once.
- **Reviewer's process point:** comment 7860501709 asks for this diff-only round, but it does not carry the literal `Lead allows round 3:` line (REVIEW.md §6). This is left for the Lead to confirm.

**Diff-only re-check of e5b1d7af40..5a5e411a73 (Lead 21's comment 7860501709): reviewer Approve, breaker Changes (1 Major), answered once:**
- **Reviewer:** R3-1 and r3-M1 closed; nothing new broken (the reviewer's own probe, which got stuck on e5b1d7a, now ends with releases 1 and 2; lines S 11/11, plain tree 35/35).
- **Breaker r4-M1 Major** (the same r3-M1 stop on the other entry path: the load **from nothing** with a reader wrote no markers, so a stop between its take-in and its replays left a draft that the next run carried on from and could never release; with no reader the dry run said "carries on"): fixed in 16a5230b79.
  - The load from nothing now writes the same `started` and `finished` lines (`…from nothing (attempt n)`), so such a stop is set up again by the next run with a reader, and refused before any write with no reader (the existing refusal for an unfinished set-up).
  - New line R (from nothing, with a reader): the field-map replay's launch throws once; the trail ends in `started`, and the dry run says, once, that a real run sets the draft up again. Line 9's first run then sets it up again and goes on to releases 1 and 2.
  - Mutation (the from-nothing `started` line removed): 11 passed, 4 failed (the new line, line 9 stuck at 0 releases, the check not reaching its end).
- **Results at 16a5230b79:**
  - Lines S (`SIX_NO_READER=1`): **11/11**.
  - Plain image tree: **35/35**.
  - From nothing image tree: **5/5**.
  - With Python: **31/31**, from nothing **31/31** (the new line included).
  - Refusals: **35/35**.
  - All exit 0. `check_b104_checkpoint.ts` was not re-run: the change is inside `loadProgramOnly`, which the checkpoint does not call (it passed at cd90d252d1).
- **What held, per the breaker:** markers in another workspace or for another program are ignored; two stops in a row with and without a reader end at a clean run's exact counts; a crash right after `finished` carries on and releases.

**Diff-only re-check of 5a5e411a73..688f234830: reviewer Approve, breaker Approve** (the r4-M1 scenario with and without a reader, a stop before the take-in, and a release-two carry with a planted marker all held; counts equal a clean run's). One breaker minor is left unchanged so the approved head stays as reviewed: after a stop in a load from nothing, the no-reader refusal says the draft "was being set up again". The Lead decides whether it is worth a code round.

**Which staging state the proof covers (Lead 21, comment 7860358509).** Every check above loads "staging's content as it stands" with the six loaded **where a reader is installed**: the library holds the Visitor visa's forms and irm0002e, and the Visitor visa's draft has its forms. Staging's image has never had Python. If the six were loaded on staging without a reader, the state is different. The image-tree check with the six also loaded without Python (fa6f4adbaa, a probe for that run only) shows it:
- the six's load stops at its first program;
- the streams still release;
- the Visitor visa has 0 form lines (only `guide-5256.html` attached);
- the library holds no form edition and not irm0002e.

There step e **refuses before any write**, with nothing written (counts `5/11/0/22/252` before and after): "…no form reader is installed here (the staging image has no Python) and the library does not hold irm0002e.pdf's official file… Nothing was changed." **Only a dry run on staging tells which of the two states staging is in.** Its line `Visitor visa program: a real run refuses it before any write: …` appears only in the second state. On the second state this PR loads nothing; what would make it load there is the open question below.

**Checks and results** (live AI off, US$0; at 08e0ba342d and after):
- **After Lead 21's ruling, at 49797831f4:** `tests/check_se5b_image_tree.sh` (the image's tree, no `.tools`, so no Python while step e runs) gave **32/32, exit 0**. The proofs:
  - (a) Step e passed end to end with no Python. Any Python call there would fail with ENOENT. Step 030's job is `STORED`, and its audit line says "no reader ran here".
  - (c) The committed reading changed to another SHA-256 (in the throwaway tree, put back at once) is refused in words, with nothing written.
  - (d) A person's read of the same file through `POST /api/attachments/:id/read` still runs the reader: here it says "Reading failed" (422) and never takes the stored reading.
  - `tests/check_se5b_staging_visitor_visa.ts` with Python gave **31/31, exit 0**: (b) the real reader reads `irm0002e.pdf`, and its fields and groups equal the committed reading ("existing inventory confirmed identical"); step 030 ran the reader as always (job `LOCAL`, no "no reader ran here" line); (d) a person's read reads.
  - With `SURVEY=1` (a Python stand-in present), the reader counts as installed and runs once, as always: there is no switch to the stored reading when a reader is there.
- At bf376680e6: `tests/check_se5b_staging_visitor_visa.ts` **28/28, exit 0** (adds line 9: a stop in step 095, then in step 130; the third run ends with two releases; a field-map decision or a submission by someone else is refused); the same with `SE5B_FROM_NOTHING=1` **27/27**; `tests/check_staging_reset_refusals.ts` **35/35**; `tests/check_b104_checkpoint.ts` on a fresh isolated copy at a33041faa9 (after 070 and 130 changed) **all passed, exit 0**. Earlier at 08e0ba342d: `tests/check_se5b_staging_visitor_visa.ts`: **24/24, exit 0** (a scratch database migrated with every migration; the whole service in process on `PLATFORM_ENVIRONMENT=test`; Cognito test key sets, no AWS). Lines: (6) setup holds staging's content as it stands: staging's step b (the Sample firms' front office), the six, then the five streams by step d's own loader with the content staff's sessions; (1) before the step openable has no startable Visitor visa and the dry run says "here as a draft with no release and no submission"; (7) a library change waiting for someone else's approval makes step e refuse in words, nothing written, the change still waiting; (4) the approver's session given as the author's (and one REFUSED line in `plat_system_audit`), a firm pool's token as the reviewer's, and no sessions are each refused, nothing written; (2) step e carries on from the six's draft: 2 releases (1 SUPERSEDED, 2 RELEASED), every author, submitter and approver an `ourstaff:` id, openable lists "Visitor visa" `startable: true`, no case, client, party, firm staff or firm added; (6) the five streams' releases and forms unchanged, the six's other 566 field-map drafts still waiting, nothing made twice; (8) the Owner engages a lead, clears the conflict check, converts, opens the Visitor visa case from the client's offer, adds a spouse and a child; the case's forms list IMM 5257, IMM 5257 SCH1, IMM 5476 and more, and the Agent view's questionnaire names the spouse and the child; (3) a second run says "already here with 2 releases; nothing changed", counts unchanged, the dry run says "here with 2 releases".
- The same check with `SE5B_FROM_NOTHING=1` (an empty workspace: `loadSix` with `only`): **23/23, exit 0**.
- `tests/check_staging_reset_refusals.ts`: **35/35, exit 0** (step e after d; its failure named with a to d's lines kept; a stream not loaded stops the run before e; a refusal said in its own words).
- After step 040's change, on fresh isolated copies built from a8249f5dff (started and stopped in the same command): `tests/check_b104_checkpoint.ts` (the demo's own configured checkpoint, `only` unset) **all passed, exit 0** (:4613); `tests/qa/check_qa908_demo_streams.ts --setup` (the five provincial streams) **10/10, exit 0** (:4615).
- `node product/tools/graph.mjs --check` exit 0; `count-any.mjs --against origin/main`: 413, equal to the base.
- Local isolated copy `se5b` (:4611, `PLATFORM_ENVIRONMENT=local`): the same load, release 2 released, openable `startable: true` (the walk's copy).

**The walk (Done when 2), 1440 px, headless Chromium, exit 0** (script committed: `tests/walk_se5b_visitor_visa_case.cjs`; screenshots under `var/walk-se5b`, git-ignored). On the local isolated copy `se5b` (:4611) where `Demo.loadProgramOnly` loaded the Visitor visa as the three seeded Sample content staff (`ourstaff:` people; the same service step e calls). The Sample firm's Owner (a Sample persona) signed in (local stand-in session in the browser's own session store):
1. A Sample lead taken to a client by the front office's own routes (engage, conflict check "no conflict", Convert to client); the lead row and a "Visitor visa (Sample service)" on the program are test setup, as `tests/journeys/j_62.ts` makes them.
2. Clients › the client's page: the card "Open a case?" offers Program "Visitor visa", principal Morgan Sample → **Open the case** → toast "Case C-2026-0000n opened", the case page "Morgan Sample · Visitor visa".
3. People and filings → **Add spouse or partner (travelling)** "Riley Sample" → **Add child (travelling)** "Jamie Sample": 3 filings; the case is "Morgan Sample family · Visitor visa"; `case_participant` roles principal, spouse_or_partner, child (and case).
4. Forms ("Prepare application"): IMM 5257, IMM 5257 SCH1, IMM 5476, IMM 5409, IMM 5645, IMM 5475, IMM 5484, each with its facts to answer and who signs.
5. Agent view (the case's questions): tabs The representative (6 missing), The application (18 missing), Morgan Sample, Riley Sample, Jamie Sample (83 missing each), with sections such as Contact information and Section B: appointment of representative.
No page error. Why the screens on a local copy: a browser sign-in on the `PLATFORM_ENVIRONMENT=test` copy needs a Cognito sign-in page, which only AWS has. On that copy the same journey runs by the screens' own calls with the Owner's Cognito session (check line 8, review I3), and the walk proves it on screen.

Mutation: (a) `loadProgram` returning before `Demo.loadProgramOnly` (step e loads nothing) → `tests/check_se5b_staging_visitor_visa.ts` 9 passed, 4 failed, exit 1 (at b6e8d4d: the two-releases line, the openable `startable: true` line, both line-3 lines). (b) at 08e0ba342d, the undecided-work refusal switched off and step 040's `only` ignored → 21 passed, 3 failed, exit 1: line 7 (step e ran over someone else's waiting library change, "ran"), line 6 (the six's other drafts went from 566 waiting to 0: decided by the Sample author), and line 2 (step e had already run during line 7).

Found on the way (not this PR's to fix, said for the Lead): the dry run's existing line "Sample firms here: …" reads `platform_firm` with no firm scope, so on a walled database it says "none" even when the Sample firms are there (seen on the scratch copy). Step e's own line reads the configuration side and is right.

**Explainer**
What changed: the staging reset can now put the Visitor visa program, with its two releases, on staging, made by the same steps as the demo's configured checkpoint and done by staging's three Sample content staff.
Why: staging has no program a case can open on, so the film's case scenes and the load test cannot run.
What could break: only staging's program content, and only when the founder runs the reset by hand; the step refuses production and refuses a half-made Visitor visa.

Docs read: none (no new library API; `NestFactory.create` and `app.init()` as main.ts and the suites already use them)

Duplicate check: searched open PRs (51) and remote branches for "SE-5", "SE-5b", "staging-reset", "vv.single" and "visitor visa" at the start (origin/main d525553100): none build SE-5b. #7747 (CORP-GOLDEN) touches `api/src/demo.ts` (the reset's employer locations, a line this PR does not touch) and adds checkpoint step 220; it does not touch `tools/staging-reset.ts`. Step 220 is a case step, so it is not in `PROGRAM_STEPS` and stays out of this load.

Not in this PR: 5a, 5c, any workflow file, any deploy, any staging run (the run is by hand, on the founder's word, dry run first).

**Review round 1 (reviewer Changes, breaker Changes, both on b6e8d4d6982656d5e6a9d43fe7d576889f9e47c8), answered once:**
- Reviewer I1 / breaker M1 (step e decides someone else's undecided work): fixed in 08e0ba342d. A waiting library change or a drafted client wording refuses step e before any write (line 7), and step 040 decides only the Visitor visa's own drafts (`CheckpointContext.only`; line 6: the six's other 566 stay waiting). `seedReleaseContent` is explained above.
- Reviewer I2 (never tested on staging's state): fixed in 08e0ba342d. The check loads the six and the five streams first, proves them unchanged and nothing made twice, and found the real path: staging most likely holds the six's untouched Visitor visa draft, which step e now carries on from (refusing it would have stopped staging).
- Reviewer I3 (Done when 2 not proved on that copy; walk not committed): fixed in 08e0ba342d. Line 8 opens the case on the test copy with the Owner's Cognito session; the walk script is committed.
- Reviewer N4 / breaker m2 (no REFUSED audit line): fixed in 08e0ba342d (line 4).
- Breaker m1 ("Http Exception"): fixed in 08e0ba342d (`refusalWords`, refusal test).
- Reviewer N5 (the task's own `realSteps().program` never runs): not changed, with a reason. A second in-process app cannot start in one process ("upload door STAFF is already registered (one registration per door)", `UploadDoors`, a per-process registry), and the check needs its own app to cache the test key sets (no network). `realSteps().program` is three lines (`programApp()`, `loadProgram`, `app.close()`), and the check runs `loadProgram` and `appContext` (what `programApp` calls).
- Breaker m3 (`STUDIO_APP_CONTEXT=1` in a service's environment would keep the server down silently): not changed. Nothing in `deploy/` sets it, and the service's health check would show at once that it is down. Changing `deploy/` is outside this row.
- Breaker m4 (the preview family, 1 Sample profile and 149 Sample facts): not changed. It is the forms' preview data that the six's load always makes (`client-a-family`, used by the form preview and the release checks), configuration-side Sample data, not a firm person, client or case. Made once.
- Reviewer pre-existing 6 (the survey's "Sample firms here" has no firm scope): left for a later row, as said above.

**Review round 2 (reviewer Block on a8249f5dff27218acb713e3dd1f1bd3fe787c4df: round 1's findings all fixed or accepted; one new Important), answered once:**
- Important 1 (a Visitor visa draft a person already worked on was carried on as "the six's untouched draft", then step e wrote and failed): fixed in a33041faa9. A field-map item on its forms decided by anyone but the three content staff makes step e refuse before any write, and the dry run says so with the same test (check line 9: one item decided by someone else → refused in words, counts unchanged, the dry run says "worked on by someone other than the three content staff").
- Nit 2 (070 and 130 read waiting changes again later in the run): fixed in a33041faa9 (run for one program, they approve only the step's own author's changes).

**Lead 21's three asks before review (comment on #7865), answered:**
1. A load that stops halfway is recoverable: a second run finishes the job (b89be9562b). Test: check line 9 makes step 095 fail once (no release left), then step 130 fail once (release 1 out), and the third run ends with releases 1 and 2; a submission by someone else on it is refused for a person to look, nothing written.
2. Beside what staging already has: the check loads the six and the five provincial streams first (step d's own loader), and after step e their releases (version, status and id, hashed) and form lines are unchanged and the Visitor visa releases (line 6, since 08e0ba342d).
3. The files the staging image really holds: done as a tree, not the built image (no Docker here). `tests/check_se5b_image_tree.sh` builds the tree `studio/Dockerfile` copies through `Dockerfile.dockerignore` from the commit (4,508 files, 321 saved AI runs, no parts needed) and runs the check on it, with no `.tools` while step e runs, as in the image. At bf376680e6 it stopped in step 030 (`Reading failed: spawn …/.venv/bin/python ENOENT`). After Lead 21's ruling, at 49797831f4: **32/32, exit 0**, with no Python.

**Fresh whole-head review (fresh reviewer: Changes on df0219702e2858e2a5513df1089a6acf5855300c; Lead 21's ruling met exactly, nothing loosened; one Important), answered once:**
- Important 1 (write before refuse): fixed in fa6df70386. Where no form reader is installed and the Visitor visa is not here, loading it from nothing would put its official forms through the intake, which runs the reader. It would write part of the program and then fail. Step e now refuses this before any write, in words ("…needs the form reader; none is installed here… Nothing was changed."), and the dry run's "not here" line says a real run refuses it. Test: `SE5B_FROM_NOTHING=1 bash tests/check_se5b_image_tree.sh` **5/5, exit 0** (refused, nothing written, the dry run says so). The plain image tree is still 32/32; with Python the check gives 31/31, and with `SE5B_FROM_NOTHING=1` 30/30; the refusal test is 35/35 (all at fa6df70386).
- Nit 1 (the header said a drafted client wording makes step e refuse): fixed in fa6df70386.
- Nit 2 (`loadProgram`'s comment sat above `refusalWords`): fixed in fa6df70386.
- Nit 3 (the attachment SHA-256 check in `readCheckedInventory` comes after step 030's attach): kept. It cannot be reached today, because the attachment is the official file itself, whose SHA-256 the pre-check has already compared. It stays as a second guard in the service, and the step writes nothing past it.

**Breaker on df0219702e2858e2a5513df1089a6acf5855300c (Changes; report `break-report-r3.md`), answered once:**
- M1 (from an empty workspace with no reader, step e writes part of the program, then fails): this is the fresh review's Important 1, fixed in fa6df70386. That refusal now lives in `storedReadingProblem` (8af473a609).
- M2 (if a reading failed before, every later run with no reader starts the reader again and writes part of the program): fixed in 8af473a609. With no reader installed, `Demo.storedReadingProblem` names what would start the reader anyway, and step e refuses before any write, in words. The dry run says the same. The three cases:
  - the Visitor visa is not here (loading it from nothing reads its forms);
  - the library does not hold irm0002e's official file (the intake would read it; this is also m4);
  - one of its files has a reading that failed before (the replayed AI draft would read it again).
  It does not take the stored reading for a failed reading, because the ruling allows no fallback. A person reads the file where a reader is installed, then runs step e again. Tests (no-Python image tree): a failed earlier reading is refused with nothing written, and the dry run says so; a library without the file is refused with nothing written.
- m1 (a committed reading that is not valid JSON gave a bare parser error) and m2 (empty `fields` or `groups` were accepted): fixed in 8af473a609 (`checkedInventoryProblem`).
- m3 (a dangling venv link counts as "no reader"): kept. A reader that cannot start is not installed. The stored reading is still taken only under the checksum check, and the job and audit line say no reader ran.
- m5 (a person's read on staging turns a good attachment to READ_FAILED): kept as the ruling asks; a person's route is unchanged. Step e then refuses it in words (M2) rather than failing halfway.
- Results at 8af473a609: the plain image tree **34/34**; `SE5B_FROM_NOTHING=1` image tree **5/5**; with Python the check **31/31** and `SE5B_FROM_NOTHING=1` **30/30**; refusals **35/35**; all exit 0.

**Round 2 on fa6f4adbaa544dac8300922d4902183611112760: fresh reviewer Approve (0 Important, 2 Nit), breaker Approve (no Major, one minor).** Both re-ran the no-Python image tree on that head (34/34; from nothing, 5/5). The breaker also tested M2 on the real sequence, not just a status set by SQL: a reader that is installed and fails, then a run with no reader, is refused in words, with nothing written, no new read job, the reader not started again and no stored reading taken. Left open for the Lead (code unchanged after both approvals, so they stand on this head):
- Reviewer Nit 1: `storedReadingProblem` sits between `undecidedWork`'s doc comment and that function; a comment move only.
- Reviewer Nit 2 and breaker r2-m1 point in opposite directions on which failed readings to count:
  - The reviewer: also count a file attached and never read, which `runDraftStep` would read. That happens only after a crash between attaching and reading.
  - The breaker: count only IRM 0002's attachment. A failed reading of another Visitor visa form (e.g. after a person clicks Read on staging) blocks step e, although no step reads that form again (the logging reader saw only `read_form.py irm0002e.pdf`).
  - My recommendation: the breaker's narrowing (only irm0002e.pdf, RECOGNISED or READ_FAILED), in a follow-up commit with its own review, if the Lead wants it. Today's rule refuses too much, never too little, and nothing is written.

**Questions** (each with a recommendation):
1. **Staging's library (Lead 21's three steps, comment issuecomment-7860405225): ruled by Lead 21 (comment 7860501709): no (A), no (C); the form reader on staging is STAGING-READER, and this PR's round 3 makes step e work on that state the day it arrives.**
   - Staging got `provincial_nominees` from the six (only `samples/wave1.json` makes it; staging-reset never does). That was most likely a demo-route call before DEMO-OFF (#5518, 7 Dec). The staging image has never had Python.
   - The image-tree check with the six also loaded without Python stops at the six's first program. It leaves the Structure, the six's combinations, a Visitor visa draft with no forms, and a library with no form editions.
   - On that state step e refuses before any write ("the library does not hold irm0002e.pdf's official file"), and the staging dry run would say so.
   - Making it load there needs (A) stored readings for every Visitor visa form plus recognition by exact SHA-256 in place of the intake's identity read, (B) Python in the image (ruled out), or (C) a release import (a new row).
   - Recommendation: one staging dry run to see the real state first; then (A) as a follow-up PR if the Lead agrees its scope. This PR is unchanged.
2. **Which earlier failed readings block step e:** ruled, narrowed to irm0002e.pdf in round 3.
