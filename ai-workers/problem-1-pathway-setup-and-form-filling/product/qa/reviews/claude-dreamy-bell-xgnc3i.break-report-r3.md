# Break report r3 — QA-896 (R1.3), commit 5574043da9 (#5518, branch claude/dreamy-bell-xgnc3i)

Area: permissions. Subject: `staffSessionRequired` (api/src/features/case-firm-door.ts:135, called at :99; `offLocal` at :148).
When PLATFORM_ENVIRONMENT is test or production, every `/api/runtime/*` request without a valid staff session
(`x-staff-session`, checked by PF-4's (staff sign-in and permissions) `PlatformIdentity.authenticate`) is refused 403
SIMULATED_PERSON_REFUSED before any case is read.

Copy: isolated `qa896brk` on :4478 (never :4400). Booted local (PLATFORM_IDENTITY=local), configured sample loaded, one case
opened as `user-O` (3893d1a1-…); restarted as production with generated settings (as tests/check_qa621_persona_door_production.ts;
no real keys, PLATFORM_IDENTITY unset so no staff sign-in exists on the server); later restarted local and test. Live AI off,
US$0. Copy stopped at the end (database dropped, port free). Nothing committed, pushed or commented.

## Verdict on this commit's rule: held

| Attack (production copy, `x-actor: user-O` unless said) | Answer |
|---|---|
| `GET /api/runtime/cases/<id>`, `/api/Runtime/cases/<id>` (mixed case routes in Express) | 403 SIMULATED_PERSON_REFUSED |
| `/API/RUNTIME/CASES/<id>`, `//api/runtime/…`, `/api%2Fruntime/…`, `/%61pi/runtime/…`, absolute-form `GET http://x//api/runtime/…` | 200 web page (SPA index.html), no case data |
| `/api//runtime/…`, `/api/runtime//cases/…`, `/api/%72untime/…`, `/api/runtime%2Fcases/…`, `/api/runtime./…`, `/api/x/../runtime/…`, `…/<id>/%2e%2e/<id>` | 404, no route reached |
| `…/<id>.`, `…/<id>/`, `…/<id>?x=1`, `…/<id>;x=1`, `…/<id>%00`, `…/<id>%2F`, `…/<id>?/`, absolute-form `GET http://x/api/runtime/cases/<id>` | 403 SIMULATED_PERSON_REFUSED |
| `GET /api/runtime`, `/api/runtime/` | 404 (no route) |
| `HEAD …/cases/<id>` 403; `OPTIONS …/cases/<id>` 404; `HEAD …/prepare`, `HEAD …/document-previews/<t>` 403 | refused |
| `x-staff-session:` empty; two `x-staff-session` headers; 9 000-char value; a JWT-shaped `alg:none` token; header name in other case | 403 SIMULATED_PERSON_REFUSED |
| 60 000-char `x-staff-session` | 431 from Node (never reaches the app) |
| `Authorization: Bearer <43 chars>` instead | 403 link-only (ConfigReadGuard); `Authorization: Basic …` 403 SIMULATED_PERSON_REFUSED |
| `x-actor: user-O, user-A` or two `x-actor` headers | 401 unknown-actor |
| `POST /api/runtime/cases` (open a case) | 403 SIMULATED_PERSON_REFUSED, nothing written |
| Sweep of all 150 `/api/runtime/*` routes found in source, every method, `x-actor: user-O` and again `user-A` | 118 × 403 SIMULATED_PERSON_REFUSED; 32 × 401 NOT_SIGNED_IN |
| The 32 routes declaring PF-4 permission keys (the door skips them: clients, notes, timeline, milestones, decisions/close/reopen, at-risk, document reads, past-keep-period, `clients/:id/open-case`) | 401 NOT_SIGNED_IN from PF-4's guard: they still demand a session. No `/api/runtime` route declares `@StaffSignIn`/`@AnyStaff` (the guard's `sign-in` kind returns true with no session, guard.ts), so that hole is not reachable today |
| Same sweep with no `x-actor`, made-up session, `Authorization: Basic` | 75 × 403 SIMULATED_PERSON_REFUSED, 41 GETs × 401 unknown-actor (see m1), 32 × 401 NOT_SIGNED_IN |
| PLATFORM_ENVIRONMENT=test copy: `GET /api/runtime/cases/<id>`, `POST …/findings` | 403 SIMULATED_PERSON_REFUSED |
| Local copy (control): case read with no session, with a made-up session; case list | 200, 200, 200 (Q2 unchanged) |

Web: every raw `fetch` of `/api/runtime/*` in web/src (forms.tsx, documents-drawer.tsx, document-preview.tsx, add-form.tsx) now
uses `caseHeaders()`; no `<a href>`/`<img src>` to `/api/runtime` exists; all `api()` calls use a leading `/runtime/`. Held.
`offLocal` reading a refused configuration as local cannot trigger at run time: `platformConfig()` is read once and a refused
production configuration stops the start-up. Held.

## This commit's findings

- **m1 (minor)** — a GET with no `x-actor` and no session answers **401 unknown-actor "Choose a simulated person first"**,
  not 403 SIMULATED_PERSON_REFUSED: core.ts:107 ConfigReadGuard runs before the door. E.g. production
  `GET /api/runtime/cases/00000000-0000-4000-8000-0000000000aa/employer-cases` with `x-staff-session: made-up-session-value`
  → 401 `problems/unknown-actor`. Still refused (no case read), but the words tell a production user to pick a simulated
  person, and the commit's stand-in check (tests/check_qa896_staff_session_door.ts:73-74, "no person and no session …
  403 SIMULATED_PERSON_REFUSED") does not hold on a real server for GETs.
- **Not tested (limit, not a finding)** — the pass path off local (a real valid staff session) needs Cognito; only the
  stand-in check covers it. By design, once a session is valid the simulated person's duties, not the staff member's
  keys, decide what a runtime route allows within the same firm (Known gap Q2).

## Pre-existing, outside this rule's scope (worth naming)

The cloud stacks do not set `STUDIO_WORKSPACE_KEY` (deploy/cdk/lib/service.ts:232-241), so test and production run as the
**demo workspace** (core.ts:27-29 `isDemoWorkspace`), and every `/api/demo/*` gate that relies on "demo only" is open there.

- **Blocker (pre-existing)** — production copy, `POST /api/demo/reset` with `x-actor: user-A`, body `{"confirm":"RESET"}`,
  no session → **201**, `runtime_case` rows 2 → 0 (every case of the firm deleted, new workspace made). main.ts:139.
  Same door: `POST /api/demo/load` (main.ts:138; 201 earlier on the local boot), `POST /api/demo/checkpoints/finished-story`
  answered 400 "Type RESET to confirm" (reached past the person check), `POST /api/demo/reset-to-six`.
- **Major (pre-existing)** — `GET /api/demo/inbox?address=a@example.com` and `GET /api/demo/platform-inbox?address=…` answer
  **200 with no header at all** in production (person-link.ts:483-490, demo-inbox.ts:23-25; `@OpenRead`). Their messages
  carry a person's link (`/link#t=<token>`) and sign-in codes, which would open `/api/link/*` questionnaires of that case
  person. Shown open (empty lists); content not reproduced here, since sending a link needs the now-closed runtime routes.
- `/api/link/me`, `/api/link/documents` without a bearer: 401 (held). `/api/artifacts/:id/file` with `x-actor: user-A`: 404 for
  a made-up id; it serves Preview's configuration PDFs, not case files. `GET /api/intake/held` with `x-actor: user-A`: 200
  (configuration intake, not case data).

Breaker: Pass 5574043da925deaa8aaa1af74a74abcf290f0090
