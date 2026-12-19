# PR #7889 R1.72 SELF-SERVE-CASE-DOOR: fresh reviewer (REVIEW.md §6), head 8c9e3e2a14788a5a8604b9f2b12a95cdf303e8af

1 Important, 1 Nit, 1 Pre-existing

Scope: the branch's own commits after 2c3bdc5a (`git log --first-parent --no-merges 2c3bdc5a..8c9e3e2a14`):
1a1e22c480 (FO-8 DW3), f544880f6c (csd1_doors SL3b, stray G8, r172 S1), 64e028754f (PR body), c8f48f7b54 (firm-wall steps in
csd1_doors SL3 and csd1u DW3). All four touch only `prototype/studio/tests/*` and the PR body; no app code, no names.
Suites not run (the caller says they passed). Line numbers are at the reviewed head (`git show 8c9e3e2a14:<file>`).

Not reviewed: the working copy holds an **uncommitted** change to `tests/check_csd1u_staff_door.ts` (+20/-2, new steps
"the door's own firm check, called directly"). It is not on the pushed head, so it is outside this verdict. Once pushed,
it would be a diff-only review of that push.

## Important

**I1. The firm-wall steps and their comments say the door's own firm check is proved, but it is not.** Bug class: the test proves less than its name says.

Where:
* `tests/check_csd1_doors.ts:168`: "the line's case reached in the person's firm, then the door's own firm check".
* `tests/check_csd1u_staff_door.ts:155`: "Runtime.reach's firm, staffMaySee, whole(), then the door's own firm check".
* `tests/check_csd1_doors.ts:164`: the 403 step is still named "(the door's firm check)". The 403 is refused by the person gate, before the door's firm check, as the header at `:10` itself now says ("refused before the door").
* The same stale wording is at `check_csd1_doors.ts:154` and `check_csd1u_staff_door.ts:143` ("the door's own firm check" over a step that now expects 403).

What answers the 404 first: the database row rule, not the door. The staff upload route runs behind PF-4's guard with the session's firm (sample-solo). The probe proves this: `uploaderOf` reads walled `platform_staff` rows and passes, so the answer is a 404, not a 403. `runtime_case` (the Prisma `Case` model, `prisma/schema/cases.prisma:150`) and `checklist_line` (`evidence.prisma:50`) carry the row rule `firm_id = platform_session_firm()`, from `prisma/migrations/20261207223000_shared__csw4_case_walls_4` and `20261207181100_shared__csw4_case_walls_3`. So:
* **SL3, the line path:** `CaseChecklists.line()` (`api/src/case-checklist.ts:345-347`) does `db.case.findFirst({ where: { checklistLines: { some: { id } } } })`. Under the row rule that returns nothing, so the answer is 404 "No such checklist line.". This happens before `Runtime.reach` runs, and before `lineFor` reaches its firm compare at `api/src/documents/staff-door.ts:76-77`.
* **DW3, the case path:** `caseUploadTarget` calls `Runtime.reach`. The `db.case.findFirst` at `api/src/runtime.ts:204` returns null under the row rule, and `:207` fails with 404 "No such case.". Neither reach's own firm compares (`:207` firm id, `whole()` `:218`) nor the door's `target` (`staff-door.ts:93-94`) is reached.

This matches the local probes. The steps stay green with the door's firm check off and with reach's firm checks off, because neither is on the path that answers. The step names themselves ("the firm wall") are true of the database wall. The pass steps (`:176` / `:163`) are fair: the HTTP 404 rather than 403 shows the server got past `uploaderOf`. What overclaims is the parenthesised chain of checks, and the "(the door's firm check)" label on the 403 step.

Fix, either of these:
* (a) Reword. Comments `:168` / `:155`: "404 from the database wall (runtime_case / checklist_line row rule) in the line or case lookup; the door's own firm check and reach's firm compares sit behind it and are not proved here". Rename `:164` to "(the person gate: another firm's case user)", and drop "the door's own firm check" from `:154` and csd1u `:143`. Optionally assert the detail (`/No such checklist line/`, `/No such case/`), so the step names the layer that answered.
* (b) Add a direct call of `lineFor` / the door's `target` with a stub that returns another firm's `firmKey`, and expect null. This is what the uncommitted working-copy change appears to draft for csd1u. If it is pushed, csd1_doors SL3's comment still needs (a).

## Nit (at most 3)

**N1. "Proved in staging mode" overstates a browser stand-in.** See `tests/check_r172_self_serve_case_door_browser.ts:1-3` and `:103-113`, and PR body "The filmed click path, proved in staging mode". Bug class: wording claims more. The server is still a local copy. The browser fakes staging's answers: `/api/demo/status` gets 404, and `x-actor`-only calls get 401 via `ctx.route`. That is honest in the in-code comment ("as staging's server refuses it"), but the heading words read as a staging run. Suggest "staging as the browser sees it (demo status 404, simulated-person calls refused)".

The route order is correct: the catch-all `**/api/**` is registered at `:106`, then `**/api/demo/status` at `:113`. Playwright tries the newest route first, so demo/status answers 404 before the catch-all. The catch-all falls back for any call that carries `x-staff-session`. `:184` asserts that no call was refused.

## Pre-existing

**P1. Nothing can fail without the door's own firm check** (`api/src/documents/staff-door.ts:77`, `:94`). Bug class: unreachable defence in depth. Since the CS-W4 row rules (7 Dec) cover `runtime_case` and `checklist_line`, those rules and reach's lookup answer 404 for another firm's case or line before the door compares firms. Any HTTP-level test of it is therefore shadowed, as was the earlier bridged-404 step. The only way to prove it is a direct call with a stubbed lookup. Log it for a later row. It is not this PR's to fix beyond I1's wording.

## Checked and fine
* **403 expectations** (csd1_doors `:164`, csd1u DW3 bridged step): `uploaderOf` (`staff-door.ts:47-55`) checks `holdsKey` first. sample-solo's Owner holds `agent/document:create`, so that passes. Next, `staffCaseUser` (`api/src/platform/identity/session/case-person.ts`, B6 line `if (s.actorId && simulatedFirmKey(...) !== s.firm.key) return null`) sees actor id `user-T`, whose firm is sample-firm, not sample-solo. It returns null, and the answer is 403 `NO_CASE_USER` ("...not linked to a case user..."). The regex and status match.
* **422 PROGRAM_REQUIRED** (`check_fo8_prospect_won.ts:268-279`): `api/src/case-clients/prospect-won.ts:265-266` now answers a person's missing program exactly as main answered a company's (`origin/main` same file `:261-262`, `company &&` guard only). The door's other refusals about the offer's state or the body's meaning are 422 as well: `PRINCIPAL_CONTACT_NOT_HERE`, `PRINCIPAL_FROM_CONTACTS`, `PRINCIPAL_NOT_A_CONTACT`, `PROGRAM_NOT_OFFERED`, `PRINCIPAL_NAME_TOO_SHORT`, `PRINCIPAL_NOT_OFFERED`. Malformed bodies still get 400 from `createCase`'s parse. The reasoning in the PR body holds. "Nothing opened" is checked three ways: no case, the client row JSON unchanged before and after, and the offer OPEN with `combinationId` null.
* **Stray G8** (`check_stray_signin_gate_browser.ts:194-207`): the name matches the check (link to Clients, the line, no panel button, navigation to /clients, no refusal, picker or "Acting as"). The leftover `Escape` press after the navigation does no harm.
* **No personal names in the diff**: the sample data is labelled Sample. Nothing changed outside tests and the PR body.

Journey test (`.claude/skills/journey-test/SKILL.md`): not run. This round changes tests only and the caller said not to run suites, so no journey score is given for this check.

Fresh reviewer: Changes 8c9e3e2a14788a5a8604b9f2b12a95cdf303e8af

---

## Round 2 (diff only, REVIEW.md §6): `git diff 8c9e3e2a14 f421e787b4`, head f421e787b43acc4d846ac6e77995ce4a1346378c

0 Important, 0 Nit, 0 Pre-existing (new). P1 from round 1 stays logged for a later row.

One commit, f421e787b4. It touches only `tests/check_csd1_doors.ts`, `tests/check_csd1u_staff_door.ts`, `tests/check_r172_self_serve_case_door_browser.ts` (header line) and the PR body. The working copy is now clean at f421e787b4: the uncommitted draft I noted in round 1 is this commit.

**I1: fixed** (root cause: the words now match what each step proves, and the missing proof was added).

(a) The wording:
* csd1_doors `:154-156` and csd1u `:144-145` now say that since R1.72 the person gate refuses the bridged session, before any case or line is read.
* The 403 step at csd1_doors `:164` is now named "(the person gate)".
* The firm-wall comments (csd1_doors `:167-171`, csd1u `:156-158`) name the CS-W4 row rule on `checklist_line` / `runtime_case` as what answers first, before Runtime.reach and the door's own check. They point to the direct call for the door's check.
* The 404 step names (csd1_doors `:180`, csd1u `:167`) say "the database row rule answers first". This agrees with my round-1 trace (case-checklist.ts:345-347; runtime.ts:204/207).

(b) The direct call at csd1u `:169-185`. The stubs isolate exactly the door's firm compare:
* **What runs for real:** `uploaderOf` uses the real `db` with a real, valid sample-solo staff member (actor_id null). `holdsKey` and `staffCaseUser` pass.
* **What is stubbed:** only `CaseDocuments.caseUploadTarget` and `CaseChecklists.lineUploadTarget` (plus `uploadable`, a no-op that is the same in both arms). They return a target whose `c.firmKey` is the only difference between the fail arm (sample-firm) and the pass arm (sample-solo).
* **What decides:** the door's own code makes the decision in both arms: the `platformFirm.findUnique({ key })` and the compare at staff-door.ts `:76-77` (`lineFor`) and `:93-94` (`target`).
* **Both paths are reached:** the line path needs a UUID-shaped `lineId`, which `"00000000-0000-4000-8000-000000000001"` is. `lineTarget` reads `c.id`, `row.subjectId`, `id` and `member.key`, all present in the stub. The case path needs a UUID `caseId` (the real one), and its mapping reads `c.id`, `who.subjectId` and `documentType`, also present.
* **The assertions are strict:** a thrown error is caught as `{ threw }` and fails the `=== null` check, so a refusal must be the door's null, not an exception. The pass arm checks the returned `caseId` / `lineId`, so a null in both arms cannot pass.
* **Probe evidence agrees:** the builder reports the step fails with staff-door.ts's firm checks off.

That is now a test that would fail without the door's own check, which round 1 found missing.

One small point (not a finding): if the test connection can read only one firm's `platform_firm` row, the sample-firm lookup would give null rather than another id. The refusal would still come from the same compare line, so the proof holds.

**N1: fixed.**
* The r172 header (`:3`) now says the browser is answered as staging answers and the server is still a local copy, and that the demo status and simulated-person refusals happen in the browser.
* The PR body heading says the same.
* The sub-bullet "The browser runs as staging:" sits under that heading, which explains it.

Nothing new in the diff: no app code, no personal names, nothing outside tests and the PR body.

Journey test: not run (test-only diff; caller scope).

Fresh reviewer: Approve f421e787b43acc4d846ac6e77995ce4a1346378c
