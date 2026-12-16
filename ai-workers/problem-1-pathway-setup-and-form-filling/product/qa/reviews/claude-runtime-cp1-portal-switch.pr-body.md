Title: runtime: CP1-PORTAL-SWITCH (R1.62, GJ10) — migration: the file's portal switch, its firm default and the read port

migration: one additive, nullable column `platform_client_case_visibility.portal_on` (`20261213010000_platform-client-identity__cp1_portal_switch`). Lead read the diff needed (money, migration and permission paths).

**What and why.** CP1-PORTAL-TODO stopped on two questions (#6627); the tech lead's answer to Q2 (Lead 12, 17:5x IST, [comment](https://github.com/expat-ready/xpatready/pull/6627#issuecomment-7651572101)) made the file's portal switch its own row first. CP-1-30 and CP-1-35 (CP-01 v0.16:506, :511) show a client's to-dos only when the file's portal switch is on; AG15-D9 (CP-01 v0.16:88; SA-06 v3.20:138, :1401) makes it one of three switches per case with one firm default, edited under `agent/portal:configure-visibility` (the default under `agent/portal:configure-policy`). Main had only `employer_items_on` (CP9-1), read by no code.

**What changed.**
* Migration (additive): `ALTER TABLE "platform_client_case_visibility" ADD COLUMN "portal_on" BOOLEAN;` nullable: null or no row means the case follows the firm's default. CP9-1's wall, firm-first gate and case trigger already cover the row. Rollback in the folder.
* Firm default: the registered firm setting `portal.portal_on_default` (PF-3's settings home: schema, default, one audit line per change), change permission `agent/portal:configure-policy`, **Sample default off** (CP9-1's "no row reads as every switch off"; no requirement names the value). It is the default **for new cases** (SA-06 v3.20:1400 "the firm's default for the portal switch on new cases"; AG15-D9 "New cases: …"): a change first saves the old value on every case that followed it (one line `platform.portal.default_kept_on_cases` with the count), then the setting changes; one change per firm at a time (a transaction lock).
* `api/src/platform/client-identity/portal-switch.ts` (new): `GET|PUT /api/platform/cases/:caseId/portal-switch` `{ on }` (configure-visibility) answering `{ caseId, portalOn, setOnCase, firmDefault }`; `GET|PUT /api/platform/portal/default` `{ on }` (configure-policy). The platform guard answers 403 without the key; another firm's case, an unknown or a malformed id is the one 404; a wrong body is 422 naming the field. Each change writes one audit line (`platform.portal.switched_on|off` on `platform_client_case_visibility`, the case id, before and after) in the same transaction; the case's row is made first if missing (`on conflict do nothing`) and then locked, so concurrent requests answer 200 one after the other; setting the value it already has writes nothing.
* The read port: `portalOn(db, firmId, caseId)` and the injectable `PortalSwitch.isOn(firmId, caseId)` (feature `platform-client-portal-switch.ts`), for CP1-PORTAL-TODO and later portal rows.
* The client's own case read `GET /api/portal/cases/:id` gains `portalOn` (additive field; the web's zod parse ignores it today). The cases list is unchanged: a case still shows with the switch off (CP-1-35 hides its to-dos, not the case).
* Module card row `api/src/platform/MODULE.rows/CP1-PORTAL-SWITCH.md`.

Duplicate check: searched BACKLOG.md (CP1-PORTAL-SWITCH, its only row, on lead/2026-12-12; CP9-1's `employer_items_on` named there), open PRs and branches (GitHub search "CP1-PORTAL-SWITCH", "portal_on": none), main's code (`portal_on`, `configure-visibility`, `configure-policy`: no reader or route; keys seeded by PF-3 only), qa/BUGS.md; none.

Done when: `tests/check_cp1_portal_switch.ts`, each with a pass and a fail: a staff member holding configure-visibility turns it on and the client's portal read sees it (pass); without the key → 403 (fail); another firm's case → 404; the firm default applies to a new case; each change writes one audit line; the migration stamp is later than every migration on main (P-600); breaker run (permissions). Stop after 3 tries (1 used: the first run failed on the test's own Sample staff ids, not the code).

## Checks and results
* Round 1 head 7ab87d7: `tests/check_cp1_portal_switch.ts` on a fresh isolated copy built from the branch (`isolated.sh runtime_cp1sw 4431 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local`, stopped by trap): exit 0, 28 passed. It fails on main (no migration folder, no route).
* Round 2 head (after the fixes): `tests/check_cp1_portal_switch.ts` exit 0, **32 passed, 0 failed** (new: an existing case keeps its value when the default changes, the kept-cases line, two default changes at once write one change, five first writes at once all 200 with one row and one line, a cross-firm read with opposite values). Mutation shown: with the default's lock removed the race case fails (3 lines, not 2). `check_aud_values` exit 0, `check_case_feed` exit 0, `npm run typecheck` exit 0 (15 known, 0 new).
* Same isolated copy: `tests/check_cp9_1_seat_schema.ts 4431 xr_studio_runtime_cp1sw` exit 0 (53 passed); `tests/check_cp1_stillneeded.ts 4431 xr_studio_runtime_cp1sw` exit 0 (39/39).
* Scratch-database suites of the touched files: `check_pf4p_client_identity` exit 0, `check_aud_values` exit 0, `check_case_feed` exit 0, `check_pf12_walls` exit 0, `check_pf3_platform_schema` exit 0, `check_pf4ps_portal_stream` exit 0.
* `run-suites.sh --changed origin/main..HEAD` selects every suite (a migration is shared); per `/next` §4 the touched files' suites were run above and the PR's GitHub check runs the rest.
* `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 = 413.
* `module-cards.py tree` and `pr` exit 1 on two cards this PR does not touch, both as on main: `web/src/runtime/MODULE.rows/IR-6.md` (names `styles/index.css`) and `api/src/MODULE.cases.md` (41 lines). Pre-existing.
* Walk: no screen in this row (API, migration and read port only); nothing to walk at 1440.

Mutation: the switch's rule is guarded by fail cases (403 without the key, one 404, 422, no line on a no-change); dropping `@PermissionKeys` or the firm filter turns SW1/SW2 red.
Explainer: not applicable (no screen).

## Review round 1 (head 7ab87d7) and answers
Reviewer: Changes (1 Important, 2 Nit; `screens/CP1-PORTAL-SWITCH/review.md`). Breaker: Changes (1 Major, 2 Minor; `screens/CP1-PORTAL-SWITCH/break-report.md`); no permission or cross-firm leak found.
* Reviewer Important 1 (the default changed existing cases; SA-06 v3.20:1400 says new cases): fixed, option (b): the default's change saves the old value on every case still following it, in the same transaction, one line with the count; SW3 now has the fail case (existing A2 stays off) and the pass (new A3 on).
* Reviewer Nit 2 / breaker F2 (first concurrent writes got 409): fixed: insert `on conflict do nothing`, then lock; test: five at once, all 200, one row, one line.
* Reviewer Nit 3 (the cross-firm port case could not see a leak): fixed: firm B sets C1 off, firm A's default is on.
* Breaker F1 Major (two default clicks at once wrote a "saved unchanged" line): fixed: `pg_advisory_xact_lock` per firm before the read; fail test, and the mutation without the lock fails it.
* Breaker F3 Minor (rollback leaves the stored default): the rollback note now says so; harmless (nothing reads it once the code is rolled back).

## CI fix after round 2 (head 5370582, part 12)
`pr-suites` part 12 failed `check_pf28_inputs.ts`: its sweep probes `PUT …/portal-switch` with an id no case has, and the route looked the case up (404) before reading the body, where PF-28 wants 422. Fixed: a malformed id is still the one 404 before the body; then the body (422); then the case (404). New fail case in `check_cp1_portal_switch.ts` (wrong body on an unknown id → 422; on a malformed id → 404): 33 passed. `check_pf28_inputs.ts` on a fresh isolated copy (`isolated.sh runtime_pf28sw 4433 … PLATFORM_IDENTITY=local`): exit 0, 52/52. `npm run typecheck`: no new errors. Part 9 (`check_csv1_inputs.ts`, main's `case-links.ts`) is main's: fix lane CSV1-RQ07-ZOD.

Part 22 (`check_case_rq04_client_kind.ts`, head 5370582) is main's: RQ-04's check demands its migration be the newest of all, and main's own RQ-07 migration `20261212160000_shared__rq07_case_links` is later. This PR's own SW6 had the same flaw, so it now checks a fixed stamp (later than main's newest at build, 20261212160000) instead of "the newest of all": 34 passed.

## Not built (said here)
* A staff screen for the toggle and the default (the row says runtime; the routes are ready for a screens row).
* The messaging and firm-produced-documents switches (later rows, as the row says).
* Hiding anything from the client on the switch: CP1-PORTAL-TODO reads the port.

## Questions
1. **Sample default off.** No requirement gives the firm default's starting value; off keeps today's behaviour. Recommended: keep off; a founder value can change the setting's default later.

On the demo: nothing visible (API only). The demo copy is untouched.
Cost: US$0, no live AI. Context share: about 45 %.
Docs read: none (no new library API: NestJS, Prisma and zod calls as the module's neighbours use them).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSFvWBiamddeWY1vuu
