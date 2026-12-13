Title: runtime: IJ-4 — the Studio's API on our staff sign-in (migration; shared contract: core.ts actor, AuditPort CaseActor)

**Migration** (`20261213200000_platform-system-identity__ij4_content_roles`: three content roles and four keys) and **a changed shared contract** (`core.ts` `Actor` gains `ContentStaffActor`; `ports/audit.ts` `CaseActor` takes `ourstaff:<id>` on configuration lines). Permissions path. Runtime lane. Live AI off, US$0.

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
* Unchanged: with no session header, Local keeps the simulated people (IJ-3 already refuses `x-actor` off Local). IJ-6 retires the picker. IJ-5 does second-person rules on staff ids.

Not done here, by the row: the web still sends `x-actor` (IJ-6 sends `x-system-session`), and the console's invite form still lists the six roles (`web/src/modules/system/staff-contract.ts`). The API accepts the new three (`staff.ts` `ROLES` max is now the role count).

Duplicate check: searched `BACKLOG*.md` and `history/BACKLOG-done-*.md` (IJ-4 only in its own row; IJ-5, IJ-6 wait on it), open PRs (titles: only #6881, a records PR that names IJ-4 as a dependency), `main`'s log (no IJ-4 commit) and code (`content:author`, `x-system-session`: none), `qa/BUGS.md` (no IJ-4); none.

## Done when
Done when: `tests/check_ij4_studio_session.ts` passes (a content author's token edits a combination as that staff member; a firm Owner's token is refused (403) on every configuration write; a support-only token is refused on author steps) and the reviewer approves. Stop after 3 tries (1 used).

`tests/check_ij4_studio_session.ts` on a fresh isolated copy (`isolated.sh rt_ij4 4593 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`): **37 passed, 0 failed, exit 0**. Part 2 sweeps the 172 configuration writes the code declares:
* `PASS  IJ-4 pass (a): the content author's token edits the combination (200)` / `… written as that staff member (ourstaff:<id>, OUR_STAFF), with their name`
* `PASS  IJ-4 fail (b): a firm Owner's token as x-staff-session is 403 FIRM_SESSION_REFUSED on every configuration write (172)`, and the same as `x-system-session` and as Authorization; nothing written
* `PASS  IJ-4 fail (c): a support-only token is 403 NOT_CONTENT_STAFF on every configuration write (the author steps)`, and on a read; one REFUSED line per refusal
* fail cases: the reviewer's and approver's tokens cannot edit (403); a made-up, empty or deactivated session is 401; the audit refusals (our staff's word outside their request, another staff member's word, a case line)

Mutation: in `features/studio-staff-door.ts` drop the `if (!actor.duties.length)` refusal → Support's writes answer the routes' own 403 without `NOT_CONTENT_STAFF` and its read answers 200, so part (c) fails; drop the `req.headers["x-actor"] = marker` line → the author's edit answers as `user-B` / 401 and part (a) fails. (Results in Checks.)

Explainer: not applicable (no screen change; API only, the web is IJ-6).

## Checks
* `run-suites.sh --changed origin/main..HEAD` selects ALL (`core.ts` is shared), so per `/next` §4 I ran the touched code's suites by their usage lines (`--only`). Results below.
* `node product/tools/graph.mjs --check` exit 0; `count-any.mjs --against origin/main`: 413 → 413; `tsc --noEmit -p api` clean.
* `module-cards.py tree` FAILs only on pre-existing files this PR does not touch (`MODULE.cases.md` 41 lines, two web rows); fragments added: `MODULE.core.rows/IJ-4.md`, `features/MODULE.rows/IJ-4.md`, `platform/MODULE.rows/IJ-4.md`.
* Walk: no screen changes (API only); IJ-6 brings the page.

On the demo: nothing visible yet. On Local, the three Sample content staff sign in at `POST /api/system/session/local` and can call the Studio's API with `x-system-session`; the pages keep "Acting as" until IJ-6.

Docs read: none (no new library API; NestJS guards as already used in `case-firm-door.ts`).

## Questions
1. Question for the tech lead: the row's `waits on` says "the challenge" (Lead 9, P-841: one fresh challenge for IJ-4..6 and FD-11 before they are built). I found no challenge file for IJ-4 on main; the brief told me to build it. Recommendation: the breaker run on this PR (permissions) stands in for it, unless you want a separate challenge first.
2. Question for the tech lead: which role holds `system/content:sme` is not in the row (four keys, three roles). I followed the simulated people's duties (reviewer = review + SME). Recommendation: keep; IJ-5's second-person rules read the same duties.
3. Question for the tech lead: the row's touch list has no migration, but the roles table allows only SA7-D8's six (check constraint), so a migration is needed. It is in the `platform-system-identity` slot. Please read it (Lead-read path).

Context share: about 45%. Cost: US$0.
