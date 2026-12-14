# STAGING-RESET-STREAMS — not ready: question for the tech lead (runtime lane, 13 Dec)

**The ask:** `studio/tools/staging-reset.ts` loads the five provincial streams on staging as a real staging staff identity
(the platform operator, credential from the staging secret, in `tools/staging-wall-user.sh`'s pattern), never `x-actor`.
Done when tests cover it and the founder's run prints `provincial streams: 5 loaded`.

**Why it cannot be built on main e57e8e959 without breaking a rule:**
1. **No real identity reaches the Studio's configuration routes on staging.** The stream loader
   (`studio/tools/provincial-streams-load.ts`) calls `/program-nodes`, `/combinations`, `/rule-facts`,
   `/review/proposals/decide`, `/library/changes/:id/approve`, `/eligibility-gates`, `/sources`, `/submit`, `/signoff`,
   `/approve`. Each takes its person only from `actorOf(x-actor)` (`api/src/core.ts:96`), and off a local copy
   `refuseActorHeader` (`core.ts:167`) refuses `x-actor` with 401 (IJ-3). A firm staff bearer (the wall user's kind) is
   refused 403 link-only by `ConfigReadGuard` (`core.ts:140`); a platform operator's (PF-4s, `/api/system`) token is valid
   only on `/api/system/*` (`platform/system-identity/guard.ts`, the SystemPlaneWall). The row that opens the Studio to
   our staff sign-in is **IJ-4** (BACKLOG.md:1022: keys `system/content:author|review|sme|approve`), not built
   (no `system/content:` key in `api/src`).
2. **One identity cannot release a stream.** The loader uses three people (author user-A, reviewer user-C,
   approver user-B). `studio.ts:1089` refuses a sign-off by the submitter ("a different person signs it") and
   `approve` (`studio.ts:1103` ff., `canRelease`) refuses the draft's author as releaser. One platform operator would
   need those four-eyes rules (P-65, P-266) bypassed; that is **IJ-5** (BACKLOG.md:1023) territory and a founder decision.
3. Going around it (a direct database write of releases, or a new staging-only door) would skip the product's own
   checks or add a back door: not done.

**Recommendation:** re-shape the row to wait on IJ-4 and IJ-5, then load as **three** Sample content staff on staging
(content author, reviewer, approver), each signed in through the PF-4s door with password + authenticator from
`xr/staging/SMOKE_STAFF_TOTP` (new keys `content_author`, `content_reviewer`, `content_approver`, made by a job like
`staging-wall-user.sh`), with the loader's `call` taking a bearer per role instead of `x-actor`. Size after IJ-4/IJ-5: M.
Alternative (faster, founder decision): run the streams load as a one-off ECS task through the services directly
(no HTTP), attributing author/reviewer/approver to three seeded Sample system staff ids; it keeps the checks the services
run but not the routes' guards.

Duplicate check: searched BACKLOG*.md, open PRs (STAGING-RESET-STREAMS, IJ-4), main's code; none (L-PIPE11 #6763 merged the
tool this row extends). Tries: 0 (stopped at Pick: not ready).

## Ruling (Lead 7, 13 Dec)
The challenge is upheld. STAGING-RESET-STREAMS is re-shaped to **wait on IJ-4, then IJ-5**, and loads the streams as
**three Sample content staff** (author, reviewer, approver), as recommended. The one-off task that calls the services
directly is **not taken**: it skips the routes' guards. The row's build is a later lane; Lead 7 starts IJ-4.
