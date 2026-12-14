Title: runtime: IJ-4 — the Studio's API on our staff sign-in (migration; shared contract: core.ts actor, AuditPort CaseActor)

**Migration** (`20261214130000_platform-system__ij4_content_roles`: three content roles and four keys) and **a changed shared contract** (`core.ts` `Actor` gains `ContentStaffActor`; `ports/audit.ts` `CaseActor` takes `ourstaff:<id>` on configuration lines). Permissions path. Runtime lane. Live AI off, US$0.

**IJ-4** (BACKLOG, front door rows; P-841 ruling 4: "the Studio moves to real sign-in now, everywhere, before Release 1"; `design/front-door-concept-2026-11-25.md` §5).

Item: none (no Release 1 row: `task-spec.py IJ-4` answers "no Release 1 row IJ-4"; TRK-8D-30)

## What and why
Until now every Studio (configuration) route took its person from the `x-actor` header, a simulated person. This PR lets one of **our own staff** (PF-4s's sign-in) be that person, and never a firm's staff member:

* **Three content roles, four keys** (migration). `Content author` holds `system/content:author` and `system/content:review`; `Content reviewer` holds `review` and `sme`; `Content approver` holds `review` and `approve`. This mirrors the three simulated configuration people they replace (`core.ts` ACTORS: author [author, review], content reviewer [review, sme], approver [review, approve]). Sample: SA-07 Appendix A names no such key. No other role gets them, so a Platform Owner or Support member has no access to the Studio.
* **Three Sample content staff, seeded on Local only** (`sample-staff.ts`, by PF-17 part 4's same guarded seed: Local and the local stand-in only, idempotent, no secret).
* **The Studio door** (`features/studio-staff-door.ts`, new). A configuration request (`core.ts` `STUDIO_SIDE`: every `/api` path that is neither the case side nor another guard's) carrying `x-system-session` runs as that staff member. PF-4s's own `SystemIdentity.authenticate` checks the session: two-step done, active, not ended. PF-116's idle and max-age check runs next when the server has it. The person's Studio duties are their `system/content:*` keys and nothing else. As in IJ-1's case door, the door puts a one-request marker in place of `x-actor`, so every route's `actorOf(<header>)` / `readerOf(<header>)` gives that staff member. That covers `main.ts`'s configuration routes and the rest unchanged, whatever `x-actor` named.
  * No content key (Support, Billing, Owner) → **403 NOT_CONTENT_STAFF** on every configuration route, reads included, with one REFUSED line in `plat_system_audit` (SA-7-20).
  * A **firm** staff session → **403 FIRM_SESSION_REFUSED**, as `x-staff-session` or as `x-system-session`. As Authorization it stays the existing 403 link-only.
  * A session that is not valid (made up, empty, deactivated) → 401, never the simulated person.
  * Why a header and not Authorization: a bearer token of our staff is walled to `/api/system` (PF-4s `SystemPlaneWall`, SA-7-1), and a bearer on Studio paths is a link's. This keeps both rules unchanged. IJ-1 made the same choice for `x-staff-session`.
* **`core.ts`**: `ConfigReadGuard` and `refuseActorHeader` hand these requests to the door (`studioSessionRequest`). `need()` names a signed-in person without "(simulated)".
* **Audit (AUD-3a kept)**: a Studio change by our staff is written as `ourstaff:<id>`, `OUR_STAFF` (the door sets `req.systemStaff`, so PF-23's scope carries it). `recordCase` now accepts that word **only** in that staff member's own request and **only** on a configuration line: a case entity, a case id or a firm on it is refused. The `ourstaff:` word outside our staff's request is refused, as before. The database trigger already maps `ourstaff:` (20261123030000).
* **Background steps** (breaker M1): the form finder's and the AI draft's steps read their starter with `core.ts` `starterOf` (`system-identity/content-staff.ts` `contentActorById`: the staff member as they are now, so one deactivated meanwhile holds no duty), never `user-A` in their place. A configuration line under the starter's `ourstaff:` word may be written outside any signed-in request (such a step), and stays refused in a firm's or a client's request. An automatic `system:` line written inside our staff's request names that staff member (review I1).
* **`/api/demo` is not the Studio door's** (breaker M2): Local-only developer tooling (404 off Local, DEMO-OFF) whose story writes each step as its own simulated person; it keeps `x-actor`.
* Unchanged: with no session header, Local keeps the simulated people (IJ-3 already refuses `x-actor` off Local). IJ-6 retires the picker. IJ-5 does second-person rules on staff ids.

Not done here, by the row: the web still sends `x-actor` (IJ-6 sends `x-system-session`), and the console's invite form still lists the six roles (`web/src/modules/system/staff-contract.ts`). The API accepts the new three (`staff.ts` `ROLES` max is now the role count).

Duplicate check: searched `BACKLOG*.md` and `history/BACKLOG-done-*.md` (IJ-4 only in its own row; IJ-5, IJ-6 wait on it), open PRs (titles: only #6881, a records PR that names IJ-4 as a dependency), `main`'s log (no IJ-4 commit) and code (`content:author`, `x-system-session`: none), `qa/BUGS.md` (no IJ-4); none.

## Done when
Done when: `tests/check_ij4_studio_session.ts` passes (a content author's token edits a combination as that staff member; a firm Owner's token is refused (403) on every configuration write; a support-only token is refused on author steps) and the reviewer approves. Stop after 3 tries (1 used).

`tests/check_ij4_studio_session.ts` on a fresh isolated copy (`isolated.sh rt_ij4 4593 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`): **54 passed, 0 failed, exit 0** at d15bd7d584 (53 after round 3's fixes) (50 at d34f653fc3, 46 at a2ab4897b5, 37 at round 1's 577b9c39d5). Part 2 sweeps the 172 configuration writes the code declares:
* `PASS  IJ-4 pass (a): the content author's token edits the combination (200)` / `… written as that staff member (ourstaff:<id>, OUR_STAFF), with their name`
* `PASS  IJ-4 fail (b): a firm Owner's token as x-staff-session is 403 FIRM_SESSION_REFUSED on every configuration write (172)`, and the same as `x-system-session` and as Authorization; nothing written
* `PASS  IJ-4 fail (c): a support-only token is 403 NOT_CONTENT_STAFF on every configuration write (the author steps)`, and on a read; one REFUSED line per refusal
* `PASS  IJ-4 pass (e, breaker M1): the content author starts the form finder (rules, no AI) as themselves` and its run is not stopped by the audit trail; no line of it names a simulated person (the breaker's run on 577b9c39d5 ended `FAILED … audit line refused`)
* `PASS  IJ-4 pass (audit, review I1): in our staff's request an automatic system:studio or system:rules configuration line is written as that staff member` (2 FAIL before the fix, then PASS)
* fail cases: the reviewer's and approver's tokens cannot edit (403); a made-up, empty or deactivated session is 401; the audit refusals (our staff's word outside their request, another staff member's word, a case line)

Mutation: in `features/studio-staff-door.ts` drop the `if (!actor.duties.length)` refusal → Support's writes answer the routes' own 403 without `NOT_CONTENT_STAFF` and its read answers 200, so part (c) fails; drop the `req.headers["x-actor"] = marker` line → the author's edit answers as `user-B` / 401 and part (a) fails. (Results in Checks.)

Explainer: not applicable (no screen change; API only, the web is IJ-6).

## Checks
* `run-suites.sh --changed origin/main..HEAD` selects ALL (`core.ts` is shared), so per `/next` §4 I ran the touched code's suites by their usage lines (`--only`) at 577b9c39d5: 15 of 16 PASS (`check_ij4_studio_session` 37/37, `check_pf4s_system_signin` 104/104, `check_pf17_demo_signin` 16/16, `check_ij1_session_actor` 45/45, `check_aud1b_adapter` 44/44, `check_aud1m_case_writes` 17/17, `check_aud3_access` 68/68, `check_aud3c_platform_line` 16/16, `check_case_feed` 42/42, `check_features_registry` 27/27, `check_pf117_invites` 38/38, `check_pf17_console` 50/50, `check_qa621_persona_door_production` 20/20, `check_csw3_firm_scope` 166/166, `check_s5_slice1` 61/61). **`check_ij3_no_actor_header` FAIL**: its setup's `POST /api/demo/load` (configured sample) passes its 120 s limit in this container (server log: 499 after 119 997 ms, no error). **The same suite on an untouched `origin/main` copy fails the same way**, so this is the container's speed, not this PR; the PR's GitHub check runs it on CI's runners.
* At d15bd7d584 (nit 11) on fresh copies: `check_ij4_studio_session` 54/0, `check_ai_orchestration` 22/22, `check_ai_launch_paths` 44/44, `check_pf4s_system_signin` 104/104, `check_pf17_demo_signin` 16/0, `check_pf115_registry` 26/0, exit 0; typecheck no new errors.
* CI on 4efaa037d9 (merge of main) was red; each cause read from its job log and fixed in 778daf4d10 (main merged again first):
  * `pr-rules`, `fast` (migration slots): the migration's area must be its schema file → renamed `20261213200000_platform-system__ij4_content_roles` (`prisma/schema/platform-system.prisma`), stamp kept; `migration-slots.py check origin/main..HEAD` PASS.
  * `parts (22)` `check_pf115_registry`: it asserted every staff role holds `system/platform-config:view` and that there are 6 roles; the IJ-4 content roles hold only `system/content:*`. The check now names SA7-D8's six roles and checks the content roles hold no `system/platform-config:*` key. Question 10.
  * `parts (22)` `check_demo_script` and `parts (12)` `check_pf21b_human_review`: broken on main itself (R1.5 now Works; "the newest migration"), fixed on main by 53dbfcec80 and 72c14c9e7f, now merged in.
  * At 778daf4d10 on fresh copies: `check_ij4_studio_session` 53/0, `check_pf4s_system_signin` 104/104, `check_pf17_demo_signin` 16/0, `check_pf115_registry` 26/0, `check_pf21b_human_review` 22/0, `check_demo_script` 7/0, exit 0.
* After round 3's fixes, at 7b66e93bc1, `--only`: 8 of 9 PASS (`check_pf23_observability` 101/101 added); `check_ij4_studio_session` failed one line of its own new check (its query named the bare staff id instead of the `ourstaff:` word), fixed in the next commit and then 53/53 PASS, exit 0.
* At d34f653fc3 (round 2's fixes), `--only`: 8 of 8 PASS (`check_ij4_studio_session` 50/50, `check_pf4s_system_signin` 104/104, `check_ij1_session_actor` 45, `check_aud1b_adapter` 44, `check_aud3_access` 68, `check_ai_orchestration` 22/22, `check_ai_launch_paths` 44/44, `check_features_registry` 27), exit 0. At 1303d515f8: 10 of 10 PASS (the same plus `check_aud1m_case_writes` 17, `check_aud3c_platform_line` 16).
* `node tools/typecheck.mjs`: PASS, no new type errors (api 15 known, web 0).
* `node product/tools/graph.mjs --check` exit 0; `count-any.mjs --against origin/main`: 413 → 413; `tsc --noEmit -p api` clean.
* `module-cards.py tree` FAILs only on pre-existing files this PR does not touch (`MODULE.cases.md` 41 lines, two web rows); fragments added: `MODULE.core.rows/IJ-4.md`, `features/MODULE.rows/IJ-4.md`, `platform/MODULE.rows/IJ-4.md`.
* Walk: no screen changes (API only); IJ-6 brings the page.

On the demo: nothing visible yet. On Local, the three Sample content staff sign in at `POST /api/system/session/local` and can call the Studio's API with `x-system-session`; the pages keep "Acting as" until IJ-6.

Docs read: none (no new library API; NestJS guards as already used in `case-firm-door.ts`).

## Review
* Round 1 at 577b9c39d5 (fresh `screen-reviewer`, `qa/reviews/claude-ij4-studio-signin-7kyrod.review.md`): **Changes**, 1 Important, 3 Nit.
  * I1 (an approval returned by its in-transaction re-check rolled back in our staff's request: its automatic `system:studio` line was refused): fixed in 370ae434b4, fail test first.
  * N2 (the sweep left out `/api/demo`): resolved by breaker M2's fix: `/api/demo` is not the Studio side any more; part (e) checks it on its own.
  * N3 (the audit rule's comment said more than its code): comment reworded in 370ae434b4 and a2ab4897b5.
  * N4 (`readerOf`'s words say "(simulated)"): left; no content staff member reaches it.
* Breaker round 1 at 577b9c39d5 (`qa/reviews/claude-ij4-studio-signin-7kyrod.break-report.md`): **Changes**, 2 Major, 1 Minor; the door itself held (path tricks, header mixes, roles mid-session, 272 routes each matched its simulated twin, 30+30 concurrent edits).
  * M1 (the form finder fails for content staff; background steps fell back to `user-A`): fixed in a2ab4897b5 (`starterOf`), test part (e).
  * M2 (Demo › Load the finished story breaks for content staff): fixed in a2ab4897b5 (`/api/demo` off the Studio door), test part (e).
  * m1 (name helpers in ~20 Studio files read only the simulated people, so our staff show as "A person" or `ourstaff:<uuid>` in "by" fields): not fixed here; that is display, IJ-5's and IJ-6's ("older history keeps its simulated ids readable"). Question 5.
* Round 2 at 1303d515f8 (`screen-reviewer`, diff since 577b9c39d5): **Block**, 1 Important, 2 Nit.
  * 5 (an AI draft step started from the `.finally` of the step before it ran inside that step's request scope, so a second content author's steps were refused): fixed in 85728f2827. `core.ts` `apartFromRequest` starts the AI queue's steps and the form finder's run outside any request scope; fail test first (two starters, then PASS).
  * 6 (the finder run never re-checked its starter's duty): fixed in 85728f2827 (`need(actor, "author")` after `starterOf`), test in d34f653fc3.
  * 7 (the IJ-3 comment sat on the wrong import): fixed in 85728f2827.
* Round 3 at 82b98835e9 (fresh `screen-reviewer`, whole head, REVIEW.md §6): **Changes**, 1 Important, 2 Nit; no permission bypass found (firm, support-only, made-up, deactivated sessions; `x-actor` beside a session); audit identity and the migration correct.
  * 8 (round 2's fix left a background step's lines with no correlation id): fixed in 7b66e93bc1. `apartFromRequest` now runs the step in a scope of its own (`job:ai-step:<id>`, `job:finder:<batch>`; no firm, no actor), as `observeJob` does. Fail test first; part (e) checks the finder's lines on the copy.
  * 9 (the AI draft step did not re-check its starter's duty): fixed in 7b66e93bc1 (`need(actor, "author")`), with a source check.
  * 10 (the rollback note): fixed in 7b66e93bc1 (drop `plat_system_role_code_set` first).
  * The reviewer's question (no API test runs an AI draft step as a content author, or two at once; finding 5 is proved in-process only) is Question 7.
* Round 4 at 8f874d4437 (allowed by the Lead's line on the PR, `Lead allows round 4:`; fresh `screen-reviewer`, whole head): **Approve**, 0 Important, 1 Nit. Acceptance test 53/0 on a fresh copy; no permission bypass; in a background step's own `job:` scope each line keeps its word's actor type and a correlation id; migration additive with a full rollback note.
  * 11 (Nit: when the finder's author check refuses a run, the run is FAILED but its six steps stay WAITING): fixed in d15bd7d584 (`stopFinderRun`), as the tech lead asked (Question 9).
* Round 5 at aa673403d6 (`screen-reviewer`, asked by the tech lead; diff since 8f874d4437: two merges of main, the migration rename, the PF-115 check): **Approve**, 0 Important, 2 Nit. The PR's ten code files are byte-identical to 8f874d4437; main's new Studio route (`POST /api/library/forms/online-only`) is guarded by the door and checks the author duty; the PF-115 change is honest (SA-12-27 caps other roles at view). `check_ij4_studio_session` 53/0, `check_pf115_registry` 26/0 on a fresh copy.
  * 12 and 13 (Nit: Question 3 named the old slot; Question 10 misread SA-12-27): fixed in this records commit.
* Nit 11 (round 4; the tech lead asked for it here): a finder run that stops (an error, or its starter's author duty refused) is FAILED with the reason, its running step FAILED and its waiting steps SKIPPED ("Not run: the form finder stopped before this step."), never left WAITING: `finder.ts` `stopFinderRun`. Fail test first (FAIL with the step updates disabled, then PASS).
* Round 6 at 6dd5615ed2 (`screen-reviewer`, since 528c5c1905; asked by the tech lead): **Approve**, 0 Important, 2 Nit. `stopFinderRun` touches only this run's open rows, never a step already ended or another run's; `check_ij4_studio_session` 54/0 on a fresh copy.
  * 14 (Nit: the test's rows were all one batch and all open): fixed in the next commit; the test adds an ended step and another batch's steps and checks they stay unchanged (a mutation dropping the batch filter now FAILs).
  * 15 (Nit: the Nit 11 line still said "left for a follow-up"): fixed in the same commit.
* `Reviewer:` lines for the PR comments (a cloud lane cannot write to the PR: `gh api` comment and body edits were refused here): `Reviewer: Changes 577b9c39d5c9c71b35fceaa44aa5c7e6a98222b5`, `Reviewer: Block 1303d515f8f3c960b5c3c66c4ad671b8e61a5d79`, `Fresh reviewer: Changes 82b98835e90dbc858388df7a1b44be4c5843fb42`, `Fresh reviewer: Approve 8f874d4437106130d2b0a4493d462e933cf650a1` (round 4), `Reviewer: Approve aa673403d66f4d0f4a0c399169cafb65dbafbcfe` (round 5), `Reviewer: Approve 528c5c1905d9dbe4d59f639475ffdc1ebaa2358e` (records only since), `Reviewer: Approve 6dd5615ed282b789c28857a4171c2fee1bb8513c` (round 6).

## Questions
1. Question for the tech lead: the row's `waits on` says "the challenge" (Lead 9, P-841: one fresh challenge for IJ-4..6 and FD-11 before they are built). I found no challenge file for IJ-4 on main; the brief told me to build it. Recommendation: the breaker run on this PR (permissions) stands in for it, unless you want a separate challenge first.
2. Question for the tech lead: which role holds `system/content:sme` is not in the row (four keys, three roles). I followed the simulated people's duties (reviewer = review + SME). Recommendation: keep; IJ-5's second-person rules read the same duties.
3. Question for the tech lead: the row's touch list has no migration, but the roles table allows only SA7-D8's six (check constraint), so a migration is needed. It is in the `platform-system` slot (`prisma/schema/platform-system.prisma`). Please read it (Lead-read path).

4. Question for the tech lead (review): `/api/releases` and `/api/activity` are case-side paths, so content staff cannot use them with their session; after IJ-6 drops `x-actor` they would get 401 there. Recommendation: IJ-6 (it moves the Studio pages onto the session).
5. Question for the tech lead (review, breaker m1): the console's invite and role form (`web/src/modules/system/staff-contract.ts`) lists the six roles only, and the Studio's name helpers show our staff as "A person". Recommendation: the form to IJ-6 or a small screens row; the names to IJ-5.
6. Question for the tech lead: with IJ-6, `/api/demo` needs a person when no `x-actor` is sent. Recommendation: keep it Local-only on `x-actor` (developer tooling), named in IJ-6.
7. Question for the tech lead (fresh reviewer, round 3): no API test runs an AI draft step as a content author, or two content authors queued at once; finding 5 is proved in-process (two starters) and by the source check. Recommendation: one line in IJ-6's test, or an X-row.
8. Question for the tech lead: all three review rounds are used (round 3 was a fresh reviewer's, Changes, every finding fixed in 7b66e93bc1 with fail tests). Allow a fourth round, a fresh reviewer's whole-head review of the new head? Recommendation: yes, one round; the fixes are small (a scope's correlation id, one duty check, a comment). Answered: allowed (round 4 approved 8f874d4437).

Context share: about 60%. Cost: US$0.

9. Question for the tech lead (fresh reviewer, round 4): our staff's names in the Studio's words: the AI work views say "A person" (`ai.ts:24`), two 409 messages say "Changed by ourstaff:<uuid>" (`studio.ts:1014`, `document-sets.ts:115`), other `nameOf` helpers fall back to "A person"; and Nit 11 (a refused finder run's steps stay WAITING). Recommendation: the names to IJ-5 (with Question 5), Nit 11 a small runtime row. **Answered (Lead 8):** the names go to IJ-5 as recommended, on condition that a staff name shows only to staff of the same firm and never reaches a log or the client side; otherwise the role shows. Nit 11 is fixed here (below).
10. Question for the tech lead (CI, PF-115): SA-12-27 lets only the Platform Owner change the platform settings and caps other roles at `system/platform-config:view`; PF-115's own Sample grant gave `:view` to SA7-D8's six roles. The three IJ-4 content roles do not get it (they hold only the Studio's `system/content:*` keys), and `check_pf115_registry` now names the six SA7-D8 roles. Recommendation: keep it so (content staff configure the Studio, not the platform); if they should see those settings, one migration line adds `:view` to the three. **Answered (Lead 8):** no; content roles do not view platform settings (least privilege). Kept as built.