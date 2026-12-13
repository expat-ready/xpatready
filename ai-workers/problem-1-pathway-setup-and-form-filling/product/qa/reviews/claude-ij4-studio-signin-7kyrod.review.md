# Review round 1: IJ-4, the Studio's API on our staff sign-in

Branch `claude/ij4-studio-signin-7kyrod`, head `577b9c39d5c9c71b35fceaa44aa5c7e6a98222b5`, base `origin/main` e57e8e959.
Reviewer: Claude (round 1, the full review). This is a **risky PR** (REVIEW.md §5: permissions and sign-in, a migration, a
shared audit contract), so every Important must be fixed, or resolved with a one-line reason, before Approve (LR-133).

**1 Important, 3 Nit, 0 Pre-existing**

## What I checked
* I read the diff myself: `core.ts`, `features/studio-staff-door.ts`, `platform/audit/audit-event.ts`, `ports/audit.ts`,
  `system-identity/{keys,sample-staff,staff}.ts`, the migration, and the three tests.
* I ran the acceptance test on my own isolated copy (port 4596, `xr_studio_rv_ij4`, local stand-ins): **37 passed,
  0 failed**. Part 2 swept 172 configuration writes. All three Done-when lines are proved by named PASS lines:
  * (a) the author's token edits as `ourstaff:<id>`/OUR_STAFF, whatever `x-actor` says;
  * (b) a firm Owner's token is 403 on every write, sent as `x-staff-session`, as `x-system-session` and as Authorization;
  * (c) a support-only token is 403 NOT_CONTENT_STAFF on every write and on a read.
* Probes by hand on the same copy:
  * a firm Owner's `x-staff-session` on `/api/demo/{reset,load,reset-to-six}` is 403;
  * both headers together are 403 FIRM_SESSION_REFUSED;
  * the content author ran Demo › Reset to the six and the reviewed-release load (200), so the bulk Studio writes accept
    the `ourstaff:` word;
  * submit and approve with the author's and approver's tokens reach the routes' own rules (400 and 409 on the
    combination's content, not on the person).
* Guard order: features load sorted by file name. PlatformGuard, SystemGuard, ClientGuard and CaseFirmDoor all run
  before `studio-staff-door.ts`, and none of them claims a STUDIO_SIDE path. ConfigReadGuard skips these requests only
  when the door is certain to run next: the door either throws or replaces `x-actor`. No STUDIO_SIDE route carries
  `@CaseRead` (I checked every controller), so the early return skips no case rule.
* Migration: it swaps the check constraint `_six` for `_set`, then adds the seed in PF-8b F7's shape with the walls put
  back. It holds no data risk, and its rollback is written. The DW4 test is updated to nine roles and the Sample
  Appendix-A rows.
* The web console's staff list parses role codes as free strings (`staff-contract.ts` StaffRow), so the seeded content
  staff do not break the console page.

## Findings

### 1. Important: two automatic Studio audit lines are refused in a content staff member's request, and the approval rolls back unapplied
* **Bug class:** fail-closed audit refusal breaks a fallback path (regression).
* **Where:**
  * the rule is `api/src/platform/audit/audit-event.ts:116-118`;
  * the lines it now refuses are written at `api/src/library-items.ts:174` (`applyItem`) and `api/src/lifecycle.ts:576`
    (`applyFormLifecycle`), each through `Audit.log(ws, "system", "returned", …)`, which writes the word `system:studio`
    (`core.ts:232`).
* **What happens:**
  * The door makes every Studio request OUR_STAFF (`req.systemStaff`). The adapter refuses any word that is not
    `ourstaff:` in such a request, with the message "our staff write no case-side line", even though this line is a
    configuration line.
  * Both lines are written inside the approval's transaction, when the re-check at the click finds the change no longer
    applies: a field or document type got a use since, or a combination lists the form again. `lifecycle.ts:596`
    (publishLifecycle at a release) takes the same path.
  * For a simulated approver, the change goes to RETURNED with a History line. For the Sample content approver's token,
    the AuditRefused rolls the transaction back and the request fails. The change stays APPROVED, never applied and never
    returned, and no line is written.
* **Evidence:**
  * Under an OUR_STAFF request scope, `AuditEventAdapter.record(tx, { actor: "system:studio", entity: "form", … })`
    answers `REFUSED: audit line refused: this request is our staff's (OUR_STAFF); our staff write no case-side line`
    (my run of a 6-line script against the adapter at this head).
  * The PR's own test asserts this same branch for `user-A` (check_ij4_studio_session.ts, "a simulated person's word is
    refused"), but no test covers an automatic line inside a content staff member's write.
* **Fix:**
  * In an OUR_STAFF request, write these automatic lines under the request's own word. One way: `Audit.log` maps
    `system`/`rules` to `auditContext().actor` when that is `ourstaff:…`, as `firm-scope.ts` touchFirm/touchPlatform
    already do with `ours ?? system:<use>`. The other way: the two call sites pass the approver's id.
  * Add a failing test first: under an OUR_STAFF scope, `new Audit(tx).log(ws, "system", "returned", "form", …)` is
    written (or mapped), and a case entity is still refused.
  * Also reword the refusal at line 118. A configuration line is not a "case-side line", so name the actual rule (only
    the request's own `ourstaff:` word).
* **Fix type:** this fixes the root cause (the rule), not one call site.

### 2. Nit: the sweep leaves out the demo's writes, so "every configuration write" is broader than what the test proves
* **Bug class:** test coverage gap.
* **Where:** `tests/check_ij4_studio_session.ts:91`, which skips `/api/demo/*`.
* **Why it matters:** the door does cover these routes. I checked `reset`, `load` and `reset-to-six` by hand: each is 403
  with a firm session. But they are author-duty configuration writes, and the test never sends one of the refused tokens
  to them.
* **Fix:** sweep them for parts (b) and (c) only. A refused call changes nothing, so the reason for skipping them does
  not apply to refusals.

### 3. Nit: the `ourstaff:` configuration line is allowed in any OUR_STAFF request, not only the Studio door's, and "case" is a denylist
* **Bug class:** rule broader than its stated scope.
* **Where:** `api/src/platform/audit/audit-event.ts:115-119`.
* **What the code does:** the comment says the line is written "only in their own request". The code only checks that
  the request is OUR_STAFF and that the word matches the request's actor, so a `/api/system/*` console request may now
  write a workspace configuration line where AUD-3a refused it before. A case-side entity name missing from
  `CASE_ENTITIES` would also pass.
* **Why it is a Nit:** nothing on main does either today.
* **Fix:** let the door mark the request (for example a Studio flag in the request scope) and have the adapter require
  it, or say plainly in the comment that the rule is OUR_STAFF-wide.

### 4. Nit: `need()` and `readerOf()` still call a signed-in content staff member "simulated" in one message
* **Bug class:** wrong wording.
* **Where:** `core.ts` `readerOf`, which says `${a.name} (simulated) works on cases`.
* **Why it does not happen today:** a ContentStaffActor always has `area: "studio"`, so this message never reaches one.
  `need()` was fixed. Leave `readerOf` unless it is touched again.
* **Fix:** none needed now.

## Questions (left-out work, for the tech lead: X-row or register row)
1. **The two case reads the Studio also uses: `/api/releases` and `/api/activity`.** These are CASE_SIDE, so the door
   does not take them. With only `x-system-session` and no `x-actor` (IJ-6's web), a content staff member gets 401 on the
   activity feed and on a combination's release list. Is that IJ-6's job, or a follow-up row for the door?
2. **The console's invite and role-change form lists only the six roles** (`web/src/modules/system/staff-contract.ts`
   ROLES). An Owner who changes a content author's roles there drops the content role without seeing it. The PR body
   names this; it needs a row before off-Local use.
3. **The fresh challenge required before IJ-4..6** (Lead 9, P-841) has no file. This is the builder's question 1 and needs
   the Lead's answer. The breaker run on this PR is not a substitute I can accept on the Lead's behalf.
4. **`system/content:sme` on the content reviewer** follows the simulated people's duties. I agree with it, but it is a
   product mapping with no source (Sample). The builder's question 2 is for the Lead.

## Screen review and journey test
* **Not applicable (no screen).** The row is API only, and the web still sends `x-actor` until IJ-6, so there is no page
  to review and no journey to walk.
* **Journey score: n/a.** I give no score out of 10 because there is no user journey in this PR. My API walk stands in
  for it: the 37 PASS lines above, plus the hand probes listed under "What I checked".

Reviewer: Changes 577b9c39d5c9c71b35fceaa44aa5c7e6a98222b5
