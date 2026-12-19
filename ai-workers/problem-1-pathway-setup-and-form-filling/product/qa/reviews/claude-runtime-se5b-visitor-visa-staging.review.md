# Review, round 1: PR #7865, SE-5b (the staging reset loads the Visitor visa program), head b6e8d4d6982656d5e6a9d43fe7d576889f9e47c8

3 Important, 2 Nit, 1 Pre-existing

Reviewer: a fresh Claude reviewer (no earlier round on this PR), following root `REVIEW.md`. I read the brief (`night/briefs/2026-12-19-1.md` on `origin/lead/2026-12-18-l21b`), the PR body and `git diff origin/main...b6e8d4d6 -- ai-workers/`. This is a **risky PR** (REVIEW.md §5): it writes staging's program content and uses our staff's sign-in sessions. So each Important has to be fixed, or resolved with a one-line reason, before Approve.

## What I ran (US$0, live AI off, never :4400)
- `tests/check_staging_reset_refusals.ts`: **33 passed, 0 failed**.
- `tests/check_se5b_staging_visitor_visa.ts`: **13 passed, 0 failed, exit 0** (its own scratch database, `PLATFORM_ENVIRONMENT=test`).
- My own walk on the builder's isolated copy `se5b` (:4611), headless Chromium at 1440 px (see "Journey test" below). The Sample firm's Owner opened case C-2026-00008 "Quinn Sample · Visitor visa" from the client's "Open a case?" card. Its Forms tab lists IMM 5257, IMM 5257 SCH1, IMM 5476 and others, each with "Facts to answer or confirm" and who signs. No page or console error.
- CI on the head: `ci`, `pr-suites` and `gates` were **skipped**, and `reviewer-gate` failed (it waits for this review). Done when 4 is still open.

## Answers to the six questions asked
- **(a) Are the session checks equal to the Studio door's?** On the access decision they are equal or stronger. `SystemIdentity.authenticate` runs on the same token. The token is 8192 characters or fewer, as `contentSessionsOf` enforces. The PF-116 auto-logout check runs with `background=false`: `SYSTEM_SESSION_POLICY` is a Symbol provided by `features/platform-staff-timeout.ts`, so `app.get` resolves it, as the door's `@Optional` injection does. The PR also adds an email match per role. `need()` per duty in `loadProgramOnly` (demo.ts:579) replaces the door's `duties.length` test and is stricter. The one weaker part is the audit of a refusal (Nit 1).
- **(b) Can the main.ts change stop production or open anything?** No. `main()` is skipped only when `STUDIO_APP_CONTEXT === "1"`. Nothing in `deploy/` sets it, so `container-entry.mjs` still runs `main()`. `appContext()` calls `init()` and never `listen()`, so no port or route opens. Step d spawns its loopback child before step e sets the variable, so that child is unaffected.
- **(c) Are the six's load and the configured checkpoint unchanged when `only` is not set, and is `updateMany createdBy` scoped right?** Both are unchanged in effect. Without `only`: `made0` is null, `nodeOf` always calls `createNode`, the `updateMany` filter is `{ workspaceId }` as before, the sample profile is always created, and the audit wording is the same. In `loadConfigured`, `giveSteps` writes rows to `ctx.log`, which is the same array as `log`, and reads `ctx.workspaceId`, the same value. With `only`, the `updateMany` touches only names this run made (`id notIn made0`), so reused names and the five streams' names keep their creator. That is right.
- **(d) Does `PROGRAM_STEPS` leave out every step that writes a case, client or firm person?** Yes. I checked the file list against `features/checkpoint/`: 115, 120, 125, 140, 150, 170, 200 and 210 are left out, and so is 220 from #7747 (not on main yet). The only `prepare` hook is 170's, which is left out, so nothing is lost by `loadProgramOnly` not calling `prepare`. The 17 kept steps write configuration only, and the check's case, client, party, firm-staff and firm counts stay the same. The steps do write well beyond the Visitor visa, though (Important 1).
- **(e) Idempotency and the half-loaded refusal.** These are right on an empty workspace. "Two releases and one released" returns before any write. Any other state with the combination present is refused (409) before any write. A run that failed before the combination was made reuses the names already made. The dry run gives the same three states.
- **(f) Do the tests prove the Done when lines?** Line 1 is proved: the "before the step" line is the same assertion that fails without the step, and the PR also names a mutation. Line 3 ("changes nothing") is proved on an empty workspace only. The tests do not prove the step is safe on staging's real state (Important 2), and Done when 2 is not proved on "that copy" (Important 3).

## Findings

**1. Important. `tools/staging-reset.ts` step e runs the checkpoint's workspace-wide decisions on staging's populated workspace.** Bug class: unscoped workspace query, missing precondition.
- Why it matters: every demo load refuses a workspace that already has names (`api/src/demo.ts:211`, "Reset the demo first"), so the checkpoint's steps were written for an empty workspace. `loadProgramOnly` (demo.ts:577-601) drops that guard and runs them where staging already holds the five provincial streams, plus anything staff have left there. Several steps then decide work that is not the Visitor visa's:
  - `features/checkpoint/070-library-approvals.ts:8-11` approves **every** library change in the workspace that is waiting for a second person.
  - `130-release-two.ts:57-61` does the same twice.
  - `040-field-map-review.ts:88-114` accepts and applies the waiting items of **every** completed field-map draft in the workspace.
  - `107-client-words.ts:13-17` accepts every drafted client wording in the workspace.
  - `seedReleaseContent(this.db, workspaceId)` (demo.ts:481, inside `loadSix`, which `only` still runs) re-drafts client wording on every program's section questions for those field keys. That includes the five streams' questions, which step 107 then accepts as the Sample author.
- Each of these is the approver or author acting on items they never looked at, recorded as "Approved by the sample loader". Step d does the opposite: `tools/provincial-streams-load.ts:69` approves only the keys it proposed. This breaks the brief's "never a weaker rule" (the second-person review, BR-7) and goes beyond "the Visitor visa only".
- Fix: before any write, `loadProgramOnly` refuses with words and a 409 if the workspace holds any waiting library change, any waiting field-map proposal item, or any drafted client wording. A person then decides those first. Alternatively, record their ids first and leave them out, but that means editing the shared steps; #7747 also edits `features/checkpoint/`, so the refusal is the smaller change. The PR should also say that `seedReleaseContent` drafts wording on other programs' questions, or the step should be limited to the Visitor visa's questions.

**2. Important. `tests/check_se5b_staging_visitor_visa.ts:81` tests step e on an empty workspace, never on staging's state.** Bug class: test fixture is not the target state.
- Why it matters: the scratch database has the Sample firms and the three content staff but none of step d's five streams. Staging will always have them, because step e runs only after d loads all five (staging-reset.ts:272). Nothing checks that step e leaves the five streams' releases, draft content, library changes and client wording as they were. Nothing checks that names shared with the streams are reused rather than duplicated. And Finding 1 is invisible to this fixture.
- Fix: before line 1, load the five streams in the check through step d's own path (as `tests/qa/check_qa908_demo_streams.ts` does), and add one library change that is waiting for a second person. Then assert:
  - with Finding 1's guard, step e refuses and nothing is written;
  - once the change is decided, step e loads, and the five streams' release rows, their combinations' draft rows and the decided change are byte-for-byte unchanged;
  - `program_def` has no duplicate keys.

**3. Important. Done when 2 is claimed but not proved "on that copy", and its walk is not in the repository.** Bug class: claim the tests do not prove; evidence not committed (P-557, "always committed, always resumable").
- Why it matters: the brief says "On that copy a firm's signed-in staff member opens a Visitor visa case". The PR's walk ran on a `PLATFORM_ENVIRONMENT=local` copy, where `Demo.loadProgramOnly` was called with locally seeded staff, not step e with Cognito sessions. Its script and screenshots are not committed (the PR body names no file).
- My walk confirms the behaviour on that local copy. But the test copy already has the firm Owner's Cognito session (check line 98) and answers HTTP on 127.0.0.1, so the case can be opened there without a sign-in page.
- Fix:
  - In `check_se5b`, after step e, open a Visitor visa case with the Owner's `x-staff-session` through the same routes the walk uses (lead engaged, conflict check, convert, then the client's open-case route).
  - Add two family members, and assert that the case's forms (IMM 5257 and the others) and its questions are listed.
  - Commit the walk as a script under `tests/` with its screenshots, keeping the stated reason for running the on-screen part locally.

**4. Nit. `tools/staging-reset.ts:231` and `:233`: a refused session writes no REFUSED line.** Bug class: missing audit on refusal. The Studio door passes a `line` callback to `authenticate` and `sessions.check`, so a refused staff session writes one REFUSED line in `plat_system_audit` (SA-7-20). Here the callbacks are omitted (`policy.check(..., async () => undefined)`), so a wrong or stale token handed to the task leaves no trace. Fix: pass `(code) => identity.audit({ staff, method: "TASK", route: "staging-reset step e", target: {}, outcome: "REFUSED", code, reason: null, device: null })`, as the door does.

**5. Nit. `tests/check_se5b_staging_visitor_visa.ts:121`: the task's real step e path never runs in a test.** Bug class: untested wiring. The check calls `reset.loadProgram(app, ...)` with its own app. The task's own path, `realSteps().program` (`programApp()`: setting `STUDIO_APP_CONTEXT`, importing main.ts, `app.close()`), runs only in the no-sessions refusal, which throws before `programApp()`. The header comment for step e also does not say what step d's comment says: while the in-process app is up, it also works staging's job worker and pollers (review N1 on step d). Fix: drive line 2 through `steps.program()` (realSteps), and add that sentence to the header comment for e.

**6. Pre-existing. `tools/staging-reset.ts` survey: "Sample firms here" reads `platform_firm` with no firm scope.** Bug class: walled read outside a scope. On a database with firm walls it says "none" even when the Sample firms are there (the builder reported it in the PR body). This is for a later row, not this PR.

## Questions (left-out work, REVIEW.md §1)
- The brief's dry run must "say whether the program is there". It does, but only after the founder's separate yes; the staging run itself stays by hand (not in this PR, as briefed).
- The job worker and pollers that the in-process app runs during step e (Nit 5) are the same exposure accepted for step d. The Lead may want a register row for both.

## Journey test (reviewer role; the one journey score for this check)
I ran the walk on the builder's copy :4611 (local sign-in stand-in), headless, because no visible browser is available in this cloud session. Only the main path was walked.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Owner: client page, "Open a case?", **Open the case**, then case C-2026-00008 OPEN, h1 "Quinn Sample · Visitor visa". |
| Next step obvious | 1 | The offer card names the program, principal and representative, with one button. |
| Plain words | 1 | "Facts to answer or confirm (78)", "Who signs: Quinn Sample". |
| Feedback and state | 1 | Toast "Case C-2026-00008 opened". Readiness says "Not ready" and names what blocks it. |
| Correct data | 1 | `runtime_case` has one row on the Visitor visa combination, status OPEN. |
| Error recovery | ½ | Refusals are covered by the check (wrong session, no session, half-loaded). Not walked on screen. |
| Accessibility and screen sizes | ½ | 1440 px only. No axe run, no 400 or 1024 px, no keyboard pass. |
| Speed | 1 | Client page about 1.0 s, case opened about 2.0 s. |
| Visual quality | 1 | Forms tab is clean (screenshot in the reviewer's scratch folder). |
| Trust and sources | 1 | IRCC form numbers and the signing method are shown. The service is labelled "(Sample service)". |

**Score: 9 out of 10, no 0.** This is a pass for the on-screen part, on a local copy. Not tested: the `PLATFORM_ENVIRONMENT=test` copy in a browser (it needs a Cognito sign-in page), adding family members on screen, a real screen reader, and an intended user's unaided walk (these stay with the founder).

## Verdict
Changes: fix Important 1 (refuse before any write while the workspace holds undecided items the steps would decide), Important 2 (test step e after the five streams, assert they are unchanged), and Important 3 (open the case on the test copy in the check, and commit the walk). Then ask for round 2, which will be diff only.

Verdict: Changes b6e8d4d6982656d5e6a9d43fe7d576889f9e47c8
