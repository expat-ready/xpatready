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

---

# Review round 2: IJ-4 (diff only, P-277)

Head `1303d515f8f3c960b5c3c66c4ad671b8e61a5d79`. I read only `git diff 577b9c39d5..1303d515f8 -- …/prototype/studio`
(8 files: `ai.ts`, `core.ts`, `features/studio-staff-door.ts`, `finder.ts`, `platform/audit/audit-event.ts`, the new
`platform/system-identity/content-staff.ts`, `sources.ts`, `tests/check_ij4_studio_session.ts`). Risky PR (REVIEW.md §5).

**1 Important, 2 Nit, 0 Pre-existing**

## What I checked
* **Test run on my own isolated copy** (port 4596, `xr_studio_rv2_ij4`, `AI_LIVE=off`, local stand-ins):
  * the command in the brief gave **46 passed, 0 failed**;
  * I stopped the copy and put back the run files it rewrote (`p2/runs/stub-pass/*`, `p2/screening/canary-digest.json`,
    `studio/evidence/ai-orchestration/check_ai_orchestration.json`).
* **Round 1 I1 (automatic `system:studio`/`system:rules` line refused in our staff's request): fixed, at the root
  cause.**
  * `audit-event.ts:118-119` maps a `system:*` word to the request's own `ourstaff:` word, only in an OUR_STAFF request
    whose actor is `ourstaff:`.
  * A case line is still refused after the mapping (`:128`, `:133`).
  * New PASS lines prove both: "automatic system:studio or system:rules configuration line is written as that staff
    member" and "an automatic line on a case is still refused".
  * The refusal at `:126` is reworded, as I asked.
* **Breaker M1, finder path: fixed.** Part (e) starts the finder (rules mode) with the author's token. The batch ends
  not FAILED, `started_by = ourstaff:<id>`, and no line names `user-%`.
* **Breaker M1, AI draft path: not fixed for a second staff member.** See finding 5.
* **`starterOf` under the walled role.** The finder run in part (e) reads `plat_system_staff`, its grants and the role
  keys through `Db`, and does not fail. A step outside any request (restart recovery) has no firm in scope either, so
  `platform_session_firm() IS NULL` holds the same way.
* **The relaxed rule (an `ourstaff:` word outside a signed-in request).**
  * A Local request with only `x-actor` has a request scope but no actor and no actorType (`audit/context.ts:35`;
    `hook.ts auditOf` returns undefined), so the rule now accepts an `ourstaff:` word there.
  * Nobody can put that word in such a request:
    * `actorOf` answers only `ACTORS`/`RUNTIME_ACTORS`, or a door-made `signed-in:<uuid>` marker, so `x-actor:
      ourstaff:…` is 401;
    * the only other source is `starterOf` on a stored `startedBy`, which is that starter's own step.
  * A case line or a firm line stays refused (`:128`, `:133`), and so does a FIRM_STAFF or CLIENT request (`:124-126`,
    new PASS line).
  * No new finding. Nit 3 from round 1 (the rule is OUR_STAFF-wide) still describes the scope.
* **`/api/demo` taken off the Studio side (`core.ts` NOT_STUDIO).** This puts the demo back where it was before IJ-4:
  `x-actor` decides on Local, and DEMO-OFF answers 404 off a local copy. It opens nothing new. The PASS line (a support
  token on `GET /demo/status` answers 200, where the door would have given 403 NOT_CONTENT_STAFF) shows the door no
  longer takes the path. With this change, round 1's Nit 2 (the demo writes missing from the sweep) no longer applies.
* **`contentActorById`.** It reads `status` and the grants with `endedAt: null`, and keeps only known roles. A
  non-ACTIVE staff member, or one whose content role ended, gets no roles, so no keys and no duties. An unknown or
  malformed id returns null, and `starterOf` then stops the step in words (403), never falling back to user-A. The
  AI-draft paths re-check the duty (`sources.ts:194` `read`, `:953` `reuseForm`: `need(actor, "author")`). The finder
  run does not (Nit 6).

## Findings

### 5. Important: an AI draft step runs inside the request scope of whoever freed the queue slot, so a second content author's steps are refused (and their automatic lines would name the other author)
* **Bug class:** inherited request context in background work (AsyncLocalStorage leak). The tests do not prove the
  AI-draft half of the M1 fix.
* **Where:**
  * `api/src/ai.ts:440` (`starterOf` in `step`);
  * the queue is `ai.ts:418-427`: `enqueue` → `pump` → `void this.step(id)…finally(() => this.pump())`;
  * the rules that then fire are `api/src/platform/audit/audit-event.ts:129` (line ≠ request actor) and `:118-119`
    (the `system:*` mapping).
* **What happens:**
  * `pump()` starts a step in the async context it is called from. That is the launching request's scope, or, through
    `.finally`, the scope of the step that just ended.
  * `MAX_PARALLEL = 2` (`ai.ts:46`). Content author X launches drafts and two of X's steps are running. Content author Y
    then launches drafts: Y's steps wait in the queue, and start from X's step's `.finally`, inside X's request scope
    (OUR_STAFF, `ourstaff:X`).
  * `starterOf` correctly gives Y. But every line Y's step writes (`ourstaff:Y`, through `read`/`reuseForm`) is refused
    with "the line names ourstaff:Y, but this request is ourstaff:X's", and the step goes FAILED.
  * Any `system:studio`/`system:rules` line in that step would be rewritten to `ourstaff:X` by the new I1 mapping, so Y's
    work would be put on X's name.
  * The same applies on Local to a simulated person's step that queues behind a signed-in author's (OUR_STAFF scope:
    `user-A` refused).
* **Evidence:**
  * A 10-line copy of the `ai.ts` pump pattern with `AsyncLocalStorage` (X enqueues X1 and X2, then Y enqueues Y1 in
    Y's own scope) prints `Y1 ran in ourstaff:X's request`.
  * The adapter's refusal of another staff member's word in an OUR_STAFF scope is the PR's own PASS line ("a line under
    another staff member's word is refused").
  * Part (e) covers only the finder (`void this.execute` runs in the launcher's own scope). No test runs an AI draft step
    as a content author, and none runs two starters.
* **Fix:**
  * Run each queued step outside any request scope, or under a job scope of its own, so `auditContext()` is the
    deferred-step case the new rule was written for. For example, in `pump`:
    `requestScope.exit(() => this.step(id))`, or a SYSTEM job scope.
  * Do the same for `finder.ts` `void this.execute(batchId)`, for symmetry.
  * Add a failing test first: two `ourCtx` scopes enqueue with `STUDIO_HOLD_QUEUE`, or two content-author grants on the
    isolated copy (STUB mode, 3+ steps). The second author's steps must finish, every line must name its own starter, and
    no `system:*` line may be mapped to the other author.
* **Fix type:** the round-2 change fixed the symptom (the wrong person read from `startedBy`). The root cause, that a
  background step inherits a request's audit identity, is still open.

### 6. Nit: `starterOf`'s comment says a deactivated starter's step "is refused by its own duty check", but the finder run has none
* **Bug class:** comment claims an unchecked rule.
* **Where:** `api/src/core.ts:122` and `api/src/platform/system-identity/content-staff.ts:5-6`. `finder.ts:339` takes the
  actor and never calls `need`.
* **What happens:** an author deactivated, or stripped of the content role, mid-run keeps attaching forms under their
  word. The window is seconds, because the run starts at launch.
* **Fix:** add `need(actor, "author")` after `starterOf` at `finder.ts:339`. Add one test line: deactivate the Sample
  author on the copy, and `starterOf` gives `duties: []`.

### 7. Nit: the IJ-3 comment moved onto the wrong import
* **Bug class:** misplaced comment.
* **Where:** `api/src/core.ts:13`. The comment "IJ-3: the one 'off a local copy' check (DEMO-OFF's, the case door's)" now
  sits on the `content-staff.ts` import, not on `offLocal` (`:12`).
* **Fix:** move it back.

## Round 1 findings
* **I1:** fixed in 370ae434b4, at the root cause (see above).
* **Nit 2:** no longer applies, because `/api/demo` is not the Studio side.
* **Nits 3 and 4:** answered in the PR body. No change needed for this verdict.
* **Breaker M1:** finder fixed. AI draft still open (finding 5).
* **Breaker M2:** fixed.
* **Breaker m1:** deferred to IJ-5/IJ-6, as stated.

## Questions (left-out work, for the tech lead)
* None new. Round 1's four questions stand.

## Screen review and journey test
* **Not applicable (no screen), as in round 1.** The row is API only.
* **Journey score: n/a.** No user journey exists in this PR until IJ-6 moves the web to the staff session. The API walk
  stands in for it: the 46 PASS lines.

Round 2 is the last round (REVIEW.md §6). An Important still open after round 2 is a Block, and the tech lead decides:
fix finding 5 and have the diff reviewed under a `Lead allows round 3:` line, or by a fresh reviewer.

Reviewer: Block 1303d515f8f3c960b5c3c66c4ad671b8e61a5d79

---
## Round 3 (fresh reviewer, whole head 82b98835e9)

Fresh reviewer (REVIEW.md §6): I had no earlier round on this PR. I reviewed the whole diff
`git diff origin/main...82b98835e90dbc858388df7a1b44be4c5843fb42` before reading rounds 1 and 2. This is a **risky PR**
(permissions and sign-in, a migration, the shared audit contract), so every Important must be fixed before Approve (LR-133).

**1 Important, 2 Nit, 0 Pre-existing**

### What I checked
* **Acceptance test:** `check_ij4_studio_session.ts` on isolated copy `rv_ij4` :4597, run with `AI_LIVE=off
  PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`. Result: **50 passed, 0 failed**. The copy was stopped afterwards
  and no tracked file changed.
* **Permission bypasses. I found none.**
  * **Firm session:** refused with 403 FIRM_SESSION_REFUSED as `x-staff-session` and as `x-system-session`, and with 403
    as Authorization. The sweep covers all 172 configuration writes.
  * **Support-only session:** 403 NOT_CONTENT_STAFF on every write and on a read. Each refusal writes one REFUSED line.
  * **Made-up, empty or deactivated session:** 401. A deactivated person's session fails PF-4s `authenticate` itself.
  * **`x-actor` beside a session:** the door always overwrites it with its server-made marker (`studio-staff-door.ts:223-224`),
    so the who-am-I and edit probes with `x-actor: user-B` answer as the author.
  * **Guard order:** `ConfigReadGuard` hands over to the door only after the Bearer refusal
    (`core.ts:166-170`). The door is the next global guard. Every `CaseRead` controller is under `api/runtime`
    (CASE_SIDE), so none falls to the door.
  * **Body-supplied actors:** I checked the `actorOf(...)` calls that take one. A marker is a random UUID that lives only
    while its request is open, so it cannot be guessed.
* **Audit identity:**
  * `recordCase` (`audit-event.ts:109-131`) refuses three things: an `ourstaff:` word in a firm's or a client's request,
    another person's word in our staff's request, and an `ourstaff:` line on a case or a firm.
  * It maps `system:*` to the request's own staff member.
  * On the copy, the author's edit and finder lines all read `ourstaff:<id>|OUR_STAFF`.
* **Background steps (last round's fix):**
  * `requestScope.exit` does remove the request's audit identity. A step started from a `.finally` no longer runs as
    another person.
  * It does not touch firm-scope's own AsyncLocalStorage (`firm-scope.ts:74`: route, person). This leaves the simulated
    people's path unchanged: on main the step already inherited that store, and no case route launches the AI queue or the
    finder (callers: `form-library.ts:526`, `main.ts:150`, `demo.ts`, `form-redo.ts`, `start-setup.ts`, checkpoint 030).
  * Firm id: Studio requests have no `req.platform`, so the request scope's `firmId()` was already undefined. Dropping it
    loses nothing.
  * The correlation id **is** lost. See finding 8.
* **Migration** (`20261213200000_…ij4_content_roles`):
  * It only adds rows. It swaps the check constraint for a wider one, and reuses PF-8b F7's RLS-lift shape.
  * The DW4 test proves that a tenth role is refused (`plat_system_role_code_set`).
  * `staff.ts` ROLES `max` follows `SYSTEM_ROLES`.
  * Seeding is Local-only and goes through the existing `seedSampleOnStart` gate. PF-17 DS1 is updated.
* **Done-when:** the test proves each rule with a pass and a fail through the API. The one exception is the AI-draft
  half of breaker M1, which is proved only by an in-process simulation of the pump plus a source regex. See Questions.

### Findings

#### 8. Important: background step lines lose their correlation id (`apartFromRequest` drops the whole request scope)
* **Bug class:** dropped context in background work. The round-3 change fixed the root cause of the identity leak
  (finding 5), but it threw the correlation id away with it.
* **Where:**
  * `api/src/core.ts:122`: `requestScope.exit(fn)`, used at `ai.ts:426` and `finder.ts:291`.
  * Read by `platform/audit/context.ts:27-38`, which returns `undefined` outside a scope. That writes
    `correlation_id = null` at `audit-event.ts:138`.
  * `log.ts:70-73` likewise drops `correlationId` from every log line the step writes.
* **What happens:**
  * Every audit line and log line written by a form finder run or an AI draft step now has no correlation id.
  * On main these lines carried the launching request's id, because the run inherited the scope. That holds for the
    simulated people too.
  * On the copy, the content author's finder run wrote two lines with different results:
    * `started|form finder`: has a correlation id (written in the request);
    * `found|form finder`: `correlation_id IS NULL` (written in the run).
  * This breaks SA-11-2 / AUD-1b ("each line has actor type, tenant id, correlation id") and PF-23's NFR5-14
    (correlationId on every log line) for lines that had one before this PR. A failed finder run can no longer be traced
    back to the request that started it.
* **Fix:**
  * Give the step a scope of its own instead of none, as `observeJob` does (`observability/jobs.ts:20`). For example,
    `apartFromRequest(key, fn) = requestScope.run({ correlationId: "job:" + key, firmId: () => undefined }, fn)`, with
    `key` the drafting-job id in `pump` and the batch id in `launch`.
  * Without an `audit()` the context then has no actor and type SYSTEM, which `recordCase` already accepts for the
    starter's `ourstaff:` word and for a simulated person's word. Finding 5's two-starter test still holds.
  * Add a fail-first line to part (e): the finder's `found` line has a non-null `correlation_id`.
* **Severity:** Important under REVIEW.md §3. It is a written requirement made worse by this change, on a risky PR.

#### 9. Nit: finding 6 is still open on the AI draft path; a deactivated starter's queued draft step still runs
* **Where:** `api/src/ai.ts:440`. `starterOf` gives the starter, but only the `reuse_map` branch (`sources.ts:953`) and the
  read-first branch (`sources.ts:194`) call `need`.
* **What happens:** for a form already READ or DRAFTED, `runDraftStep` runs with no duty check, LIVE (paid) steps included.
  Steps resumed at start-up (`ai.ts:83`) are no exception. The comments at `core.ts:124-127` and `content-staff.ts:5-6`
  still say such a step "is refused".
* **Fix:** `need(actor, "author")` right after `starterOf` at `ai.ts:440`. The catch then marks the step FAILED in words.
  Alternatively, narrow the comments to the finder.

#### 10. Nit: the migration's rollback note leaves out dropping the new constraint
* **Where:** `migration.sql:11`.
* **Fix:** add "drop `plat_system_role_code_set`" before "put back `plat_system_role_code_six`".

### Earlier findings
* **I1 (round 1):** fixed. The automatic-line PASS lines hold on this head.
* **Finding 5 (round 2):** fixed at the root cause for identity. `pump`'s `.finally` now starts the next step outside
  every request scope, and the two-starter test is PASS, with a control that shows the refusal without it. Its side
  effect is finding 8.
* **Finding 6:** fixed for the finder (`finder.ts:340`). Still open for the AI draft (finding 9).
* **Finding 7:** fixed. The `offLocal` import has its IJ-3 comment again (`core.ts:12`).
* **Nits 2-4:** as round 2 recorded them.

### Questions (left-out work, for the tech lead)
* Round 1's four questions stand.
* No through-the-API test runs an AI draft step as a content author, and none runs two content authors queued at once
  (STUB mode on the copy). Finding 5's proof is in-process. This is a candidate X-row, or a line in IJ-6's test.

### Screen review and journey test
* **Not applicable (no screen).** The row is API only, and the web still sends `x-actor` until IJ-6.
* **Journey score: n/a.** I give no score out of 10, because there is no user journey to walk. The API walk above
  (50 PASS lines and the database probe) stands in for it.

Fresh reviewer: Changes 82b98835e90dbc858388df7a1b44be4c5843fb42

---
## Round 4 (fresh reviewer, whole head 8f874d4437)

Fresh reviewer (REVIEW.md §6; the Lead allowed this round on the PR). I had no earlier round on this PR. I reviewed the
whole diff `git diff origin/main...8f874d4437106130d2b0a4493d462e933cf650a1` and formed my view first. I read rounds 1-3
only at the end, to check that their findings are fixed. This is a **risky PR** (permissions and sign-in, a migration,
the shared audit contract), so every Important must be fixed before Approve (LR-133).

**0 Important, 1 Nit, 0 Pre-existing**

### What I checked
* **Acceptance test (the Done when).** I ran `check_ij4_studio_session.ts` on an isolated copy at :4598 (AI_LIVE=off,
  both local sign-in stand-ins): **53 passed, 0 failed**. The sweep covers 172 configuration writes. Only the database
  cluster was started, never the :4400 app. The working tree was clean afterwards.
* **Permission bypasses, all closed.** These came from reading the code and running probes by hand on a second isolated copy:
  * A firm session as `x-staff-session`, as `x-system-session` or as a Bearer token: 403 on every write (sweep).
  * A support-only session gets 403 NOT_CONTENT_STAFF, on writes and on reads. So does a Platform Owner: `GET /api/catalogue` gave 403.
  * A made-up session, an empty one, a deactivated person's, or two `x-system-session` values (Node joins them into one invalid token): 401.
  * A mixed-case path (`PATCH /API/Combinations/<id>`) with Support's token: 403 NOT_CONTENT_STAFF. STUDIO_SIDE, NOT_STUDIO and CASE_SIDE all ignore letter case.
  * An author's session on `/api/runtime/*` is not the door's (401 there). As a Bearer token on a Studio path it is 403.
  * `x-actor` cannot pick the person beside a session. The door overwrites it with a server-made marker (`studio-staff-door.ts:62`). `actorOf` reads that marker from MARKED, and a caller cannot guess it.
  * The door always loads: `features.ts` loads every file in `features/`, with no switch. ConfigReadGuard waves through only requests that the door then checks (`core.ts:185`).
  * Every `@CaseRead()` route is under `/api/runtime`, and `/api/releases` and `/api/activity` are GET-only. So a content staff member cannot reach a case read through the door.
* **Audit identity in a `job:` scope.** I ran a probe in the same process: `apartFromRequest` entered from inside content
  staff member X's OUR_STAFF request, and from a firm request.
  * `auditContext` gives actorType SYSTEM, no actor and no firm there (`context.ts` `inJob`).
  * `recordCase` writes the row's type from the word (`actorTypeOfWord`), never from the context. So `ourstaff:<Y>` → OUR_STAFF, `user-A` → FIRM_STAFF, `system:studio` and `system:rules` → SYSTEM.
  * Each line carries `job:ai-step:<id>` or `job:finder:<batch>`, with firm null. X's identity and the firm request's firm are not inherited.
  * The live test shows the same for a real finder run: no line has a null correlation id, and no line names a simulated person.
* **`need(actor, "author")` after `starterOf`.**
  * `ai.ts:441`: inside the step's try, so a starter who lost the duty ends the step FAILED with the duty message. The batch settles.
  * `finder.ts:340`: refuses too (see Nit 11).
  * Simulated starters still resolve as before (`ACTORS[0]` for an unknown id). The launch already needs `author` (`ai.ts:300`, `finder.ts:260`), so nobody who could start a run before is stopped now.
* **Other background runs.** `people-ai.ts:165`, `draft-qd.ts:271` and `upload-run.ts:73` each run in the scope of the
  request that started them, and that request's person is the starter. They have no shared queue, so they do not have finding 5's bug.
* **Migration.** It is additive:
  * one CHECK swapped for a superset;
  * three role rows and six key rows, in the PF-8b F7 seed shape, with RLS and the trigger put back.
  * The roles are FK RESTRICT from grants. The rollback note now drops `plat_system_role_code_set` first and says that no grant may hold the roles.
  * The keys match the table's `system/…:…` check.

### Findings
#### 11. Nit: a finder run refused by the starter re-check leaves its six steps waiting under a FAILED run
* **Where:** `finder.ts:340` (`need(actor, "author")`), caught at `finder.ts:291`.
* **What happens:** `execute` has already set the batch to RUNNING (`finder.ts:327`). The `.catch` then sets the batch
  to FAILED with the duty message. But the `draftingJob` rows made WAITING at launch (`finder.ts:281`) stay WAITING, still
  saying "Waits for the step before it", under a run that has ended.
* **Bug class:** stale step status.
* **Fix:** check the starter before setting the batch to RUNNING. Or, in the `.catch` at :291, also run
  `draftingJob.updateMany({ where: { batchId, status: "WAITING" }, data: { status: "SKIPPED", ... } })`, as `finish` does.

### Earlier findings
* **I1 (round 1):** fixed. The automatic `system:studio` and `system:rules` lines in our staff's request name that staff member (PASS).
* **Finding 5 (round 2):** fixed at the root cause. Each AI step and each finder run starts in its own scope (`ai.ts:426`, `finder.ts:291`). The two-starter test passes, with a control.
* **Finding 8 (round 3):** fixed. The `job:<key>` correlation id is on every background line, shown in process and through the API.
* **Finding 9 (round 3):** fixed (`ai.ts:441`).
* **Finding 10 (round 3):** fixed (`migration.sql:11-12`).
* **Nits 2, 3, 4, 6, 7:** no change to their standing. Nit 4's `need()` wording is fixed.

### Questions (left-out work, for the tech lead)
* Round 1's four questions and round 3's question stand. Round 3's question: no through-the-API test runs an AI draft step as content staff, and `ai.ts`'s apart start and re-check are proved by a source regex.
* **Our staff's names in Studio words.**
  * The AI work views name a content staff member "A person" (`ai.ts:24` `personName`).
  * Two 409 messages show the raw word "Changed by ourstaff:<uuid>" (`studio.ts:1014`, `document-sets.ts:115`). The `nameOf` helpers in `library-changes.ts`, `review-queue.ts` and others also fall back to "A person".
  * Nobody sees this until IJ-6 sends the session from the web. Is it IJ-5's ("older history keeps its simulated ids readable") or IJ-6's, or a new row?

### Screen review and journey test
* **Not applicable (no screen).** The row is API only, and the web still sends `x-actor` until IJ-6.
* **Journey score: n/a.** I give no score out of 10, because this PR has no user journey. The API walk stands in for it: 53 PASS lines, six probes by hand and the in-process audit probe.

Approve: no Important is open. Nit 11 is safe to leave or to fix in passing.

Fresh reviewer: Approve 8f874d4437106130d2b0a4493d462e933cf650a1

## Round 5 (head aa673403d6, since 8f874d4437)

This is a diff-only review of the pushes after round 4's Approve (REVIEW.md, P-293), from `git diff 8f874d4437 aa673403d6` and
`git log --first-parent 8f874d4437..aa673403d6`. The new commits are two merges of origin/main (4efaa037d9, cc2133709c), the CI fix
778daf4d10 and the records commit aa673403d6. This is a risky PR (permissions, a migration, a shared audit contract), so LR-133 applies.

**0 Important, 2 Nit, 0 Pre-existing**

### What I checked
* **The merges leave the approved work intact.**
  * Of the PR's 22 files, `git diff 8f874d4437 aa673403d6` touches only eight: the PR body, this file, the `MODULE.rows/IJ-4.md`
    fragment, a comment in `keys.ts`, the migration (renamed), and three tests (two path strings and the PF-115 check).
  * `core.ts`, `studio-staff-door.ts`, `audit-event.ts`, `ports/audit.ts`, `content-staff.ts`, `sample-staff.ts`, `staff.ts`,
    `ai.ts`, `finder.ts` and `sources.ts` are byte-identical to the approved head.
  * Main did not touch any of them between the old merge base (e57e8e959a) and the new one (b98370b0e5). So no merge result
    hid a change in them, and none dropped a change from main.
* **Main's new code works with IJ-4.** I read every new or changed API file that main brought in.
  * One new configuration route: `POST /api/library/forms/online-only` (`form-library.ts:574`). It is on STUDIO_SIDE, so the
    door guards it when a session is sent. It takes its person from `actorOf(x-actor)`, which the door replaces with its
    marker, and it checks `need(actor, "author")` (`form-library.ts:421`). Its audit line is `audit.log(..., actor.id, ...)`,
    the same path as the routes approved in round 4.
  * The other new routes are `/api/platform/staff/:id/open-work` and `/api/platform/staff/:id/hand-over` (work handover,
    `@PermissionKeys("agent/staff:manage")`). They are under `/api/platform`, which is in NOT_STUDIO, so they are the platform
    guard's and not the door's.
  * Main's new audit write (`booking.host_handed_over`) uses the firm's `ports.audit.record`, on the front-office side, not a
    configuration line.
  * Main has no new system role list. The new sweep (`check_all_screens_sweep_browser.ts`) signs in with session storage.
    The web still sends `x-staff-session` only on CASE_SIDE (`web/src/lib/api.ts:25`) and never `x-system-session`, so the
    door does not change what the sweep sees until IJ-6.
  * Main's `contracts/ai-work.ts` and `web/src/pages/ai.tsx` change only the cost cell on the screen. They are unrelated to
    `api/src/ai.ts`.
* **Migration rename (778daf4d10).** `git diff -M` reports a 100% rename, so the content is unchanged. The area
  `platform-system` is a real schema file (`prisma/schema/platform-system.prisma`, which holds `plat_system_role`). The stamp
  is kept and is the newest one (after main's 20261213140100). `migration-slots.py check origin/main..aa673403d6`: **PASS**,
  1 new migration. No code or test still names the old folder.
* **The PF-115 test change is honest.**
  * SA-12-27 (SA-12 v2.9 §, functional doc line 457) says only the Platform Owner may change the security settings and
    "Any other staff role can **at most** view them (`system/platform-config:view`)". View is a ceiling, not a duty for every role.
  * The "every staff role holds :view" rule comes from PF-115's own migration
    (`20261203083300_shared__pf115_registry/migration.sql:14-16`, "every staff role (the six of SA7-D8)", Sample). The new check
    keeps exactly that: the six SA7-D8 roles hold `:view` and only the Owner holds `:manage`.
  * It also adds a check that the three content roles hold no `system/platform-config:*` key, which is stricter, not looser.
  * The check no longer counts all roles. The total of nine is still asserted by `check_pf4s_system_signin` DW4
    (`roles.length === 9`) and by `check_ij4_studio_session` (roles line).
  * No requirement gap is hidden. Content staff getting nothing outside the Studio matches the door's own rule (a Platform
    Owner reads nothing in the Studio, and a content author reads nothing in the platform settings).
* **Runs, on a fresh isolated copy at :4599** (AI_LIVE=off, both local sign-in stand-ins; never :4400):
  * `check_ij4_studio_session` **53 passed, 0 failed**, exit 0.
  * `check_pf115_registry` (its own throwaway databases) **26 passed, 0 failed**. The SA-12-27 line passes.
  * After the copy was stopped, the working tree was clean, so nothing needed restoring.

### Findings
#### 12. Nit: Question 3 still names the old migration area
* **Where:** `product/qa/reviews/claude-ij4-studio-signin-7kyrod.pr-body.md:88` ("It is in the `platform-system-identity` slot").
* **What happens:** the migration is now `20261213200000_platform-system__ij4_content_roles`. A Lead reading the question looks
  for a folder that no longer exists.
* **Bug class:** stale record after a rename.
* **Fix:** say "the `platform-system` area (schema file `platform-system.prisma`)".

#### 13. Nit: Question 10 misstates SA-12-27
* **Where:** `pr-body.md:99` ("SA-12-27 gives every staff role `system/platform-config:view`").
* **What happens:** SA-12-27 says other roles may "at most view" the settings. The "every role" grant is PF-115's Sample
  choice for the six SA7-D8 roles. As written, the question suggests the PR breaks a requirement, which it does not.
* **Bug class:** misquoted requirement in a question to the Lead.
* **Fix:** reword the question. SA-12-27 caps the other roles at view. PF-115 (Sample) gave `:view` to SA7-D8's six roles, and
  the content roles get none. Ask the Lead to confirm that content staff should not read the platform settings. Keep the same
  recommendation.

### Earlier findings
* Round 4's Nit 11 is unchanged (no code in this diff touches `finder.ts`). It is still Question 9.
* No earlier Important is open. None of rounds 1-4's fixes is touched by this diff.

### Screen review and journey test
* **Not applicable (no screen).** The diff is merges, a folder rename, a test and records. The web still sends `x-actor` until IJ-6.
* **Journey score: n/a.** The API acceptance run (53/0) stands in for it, as in round 4.

**Verdict: Approve.** No Important is open. Nits 12 and 13 are records only and safe to fix in passing.

Reviewer: Approve aa673403d66f4d0f4a0c399169cafb65dbafbcfe

## Round 6 (head 6dd5615ed2, since 528c5c1905)

This is a diff-only review of `git diff 528c5c1905 6dd5615ed2`, asked for by the tech lead (Lead 8, as relayed by the
coordinator). There are two commits: d15bd7d584 fixes Nit 11 and records the Lead's answers to Questions 9 and 10, and
6dd5615ed2 updates the PR body's checks. Three files changed: `api/src/finder.ts` (+11/-3),
`tests/check_ij4_studio_session.ts` (+9/-1) and the PR body. This is a risky PR (LR-133).

**0 Important, 2 Nit, 0 Pre-existing**

### What I checked
* **The fix is correct (root cause, not symptom).** `stopFinderRun` (`finder.ts:183-188`) replaces the old `.catch`
  (`finder.ts:301`). That `.catch` used to end only the batch.
  * **Only this run's rows.** All three writes are `updateMany` with `id: batchId` (the batch) or `batchId` (the steps), so
    another run's batch or steps cannot match.
  * **Only rows still open.** The batch changes only from QUEUED or RUNNING, as before. Steps change only from RUNNING to
    FAILED, or from WAITING or QUEUED to SKIPPED. A step already ended is never overwritten. That covers COMPLETED,
    NEEDS_PERSON, BLOCKED, FAILED, SKIPPED, and CANCELLED (from a Stop through `step()` at `:310`, or a restart through `:201`).
  * **A concurrent cancel or finish.**
    * A Stop (`:894`) only sets `cancelRequested`. The run itself marks its WAITING steps CANCELLED, and `stopFinderRun` does not touch those.
    * `finish()` turns WAITING into SKIPPED before it ends the batch (`:326-329`). If `finish` or `linkFinderGuides` throws
      after that, the batch update matches nothing and no open step is left to change.
    * The step updates do not depend on the batch update's count. I found no order of events where that leaves a wrong
      status, because an ended batch has no open steps.
  * **A step left RUNNING mid-step.** `step()` catches its own `fn` errors and marks the step FAILED (`:317-320`). So a step
    stays RUNNING only when a database write throws inside `step()` itself. `stopFinderRun` marks it FAILED with the reason, which is right.
  * **The refusal Nit 11 named.** `need(actor, "author")` at `:348` runs before any step starts. So all six steps are WAITING,
    and they become SKIPPED with "Not run: the form finder stopped before this step." The batch is FAILED with "The form
    finder stopped: <reason>".
  * **Non-Error throws.** `e instanceof Error ? e.message : String(e)` is safer than the old `(e as Error).message`, which
    would itself have thrown on a non-Error and left the batch RUNNING.
* **No path that worked before changes.** `execute`, `step`, `finish`, `cancel` and the restart sweep are unchanged. The
  new code runs only in the rejection handler, which before ended the batch alone. The batch update is the same, apart
  from the safer message.
* **The test proves the stated case.** The part 1 test (`check_ij4_studio_session.ts:109-115`) runs `stopFinderRun` on an
  in-memory store: one batch RUNNING, steps 1 RUNNING and 2-6 WAITING. It checks the batch is FAILED with the reason, step 1
  is FAILED, and steps 2-6 are SKIPPED with the words.
  * If either step update were removed, the test would fail: step 1 would stay RUNNING or the others WAITING. That matches
    the PR body's fail-first claim.
  * The source check at `:117` now also pins the `.catch(... stopFinderRun(` wiring, so the helper cannot be bypassed silently.
  * It does not prove that rows of another batch, or steps already ended, are left alone (Nit 14).
* **Run on a fresh isolated copy at :4601** (AI_LIVE=off, both local sign-in stand-ins; never :4400):
  * `check_ij4_studio_session` **54 passed, 0 failed**, exit 0, including the new Nit 11 line.
  * The copy is stopped and the working tree was clean after the run.
* **PR body.** It is accurate on the fix, the 54/0 count and the Lead's answers. Q9 sends names to IJ-5 under a condition,
  and Nit 11 is fixed here. Q10 is "no", so content roles get no platform-settings view, kept as built. That matches what
  the PF-115 check enforces. Round 5's Nits 12 and 13 remain fixed. One stale line is Nit 15.

### Findings
#### 14. Nit: the Nit 11 test does not cover another batch or a step that has already ended
* **Where:** `tests/check_ij4_studio_session.ts:110` (the `rows` fixture).
* **What happens:** every row in the fixture belongs to `b1` and is open. A regression that dropped `batchId` from a
  step `where`, or widened the status filter, would still pass. The code is right today (`finder.ts:185-187`), so this is
  only test coverage.
* **Bug class:** a test that does not pin the scope it claims.
* **Fix:** add a WAITING step with `batchId: "b2"` and a COMPLETED (or CANCELLED) step in `b1`, then assert both are unchanged.

#### 15. Nit: the PR body still says Nit 11 is left for a follow-up
* **Where:** `pr-body.md:83` ("11 (Nit: ...): left for a follow-up; no data or permission effect. Question 9.").
* **What happens:** the next bullet and the answer to Q9 say it is fixed here, so the record contradicts itself.
* **Bug class:** stale record.
* **Fix:** change it to "fixed in d15bd7d584 (`stopFinderRun`)".

### Earlier findings
* **Nit 11 (round 4):** fixed at the root cause (see above).
* **Nits 12 and 13 (round 5):** they stay fixed.
* No earlier Important is open.

### Screen review and journey test
* **Not applicable (no screen).** The diff is a background error path in the API, a test and records.
* **Journey score: n/a.** The API acceptance run (54/0) stands in for it.

**Verdict: Approve.** No Important is open. Nits 14 and 15 are safe to fix in passing.

Reviewer: Approve 6dd5615ed282b789c28857a4171c2fee1bb8513c
