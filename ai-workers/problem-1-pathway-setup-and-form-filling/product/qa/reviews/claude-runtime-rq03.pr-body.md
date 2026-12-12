Title: runtime: R1.3 RQ-03 — New case for an existing client from the client page (contract change: contracts/runtime.ts NewCaseForClient, NewCaseOptionsView)

Contract change: `contracts/runtime.ts` gains `NewCaseForClient` (the body of `POST /api/runtime/clients/:id/cases`: `NewCase` without `clientId`, the principal optional, plus FO-98c's `principalContactId`; strict) and `NewCaseOptionsView` (the answer of `GET /api/runtime/clients/:id/new-case`). Nothing existing changes shape. `check_contract_seams.ts`: 131 passed, 0 failed.

## Explainer
What changed: a client's page has a **New case** button beside "Cases" once no "Open a case?" offer is waiting. It opens a small panel: choose the program, the principal applicant is the client (a company chooses one of its contacts, as the offer card does), and **Open the case** opens it and moves to the case. Before this, a client's second case could not be opened in production at all: the simulated person's door is closed there (QA-621) and the won prospect's offer works once.
Why: RQ-03 (R1.3, GJ14's first part: a renewal or extension for an existing client; AG-7-78 r3 "New case opens the case wizard with this client already chosen. It needs `agent/case:create`"; AG-7-1 r1(b), r10).
What could break: nothing that exists changes behaviour. The same opening (`Runtime.createCase`) runs, with its plan limit, case number, release pin and create-request key. The conflict check is kept: the client's person (or company) must have a recorded check that clears it and is unchanged (Lead 6 on #6546, Question 2: the latest unchanged check suffices; a changed name, email or phone asks for a new one, as `STALE` does). Unconfirmed: no counsel.

## What and why
BACKLOG row RQ-03 (S7 batch 1), built to `design/rq-rows-shape-2026-11-24.md` §3 "RQ-03". The brief: Lead 11's dispatch, origin/main 880cefae76 read at 17:22 IST.
* `api/src/case-clients/open-for-client.ts` (new): the door. Firm checks as `openCaseFromOffer` (another firm's client 404). An open offer gets 409 `OFFER_OPEN`, pointing to open-case, as `createCase` already says. FO-13c's gate by party is checked before the opening and again inside its transaction, under the party's lock. The principal is the client's own name (typed only when that name is outside a principal's 2 to 120 characters), or for a company one of its live contacts, never a Corporate program (FO-98c BR-1, BR-3). In the opening's transaction it writes `case.opened` with `prospect_id: null` and one front-office audit line naming the conflict check relied on.
* `api/src/runtime.ts`: one method, `openCaseForClient`, beside `openCaseFromOffer`; it passes `staff:<id>`, the production guard's way through. Also one controller line, `@Post("clients/:id/cases") @PermissionKeys("agent/case:create")`.
* `api/src/front-office/compliance/conflict/gate.ts` (front-office module; **for the tech lead of the front office, one line**): `clearanceOfParty(db, firmId, party)` is exported, and `clearance` now calls it with the prospect's party. Its behaviour is unchanged (`check_fo13c_conflict.ts` below).
* `api/src/clients.ts` and `api/src/features/clients.ts` (outside the row's touch list, named here): `GET clients/:id/new-case` (staff, `agent/case:create`) gives the panel the programs a case may open on. These are the offer's `programsForCompany` list: startable, and never a Corporate pathway's, since a person client is refused one by RQ-04 and a company's opens from the LMIA file (FO-98c). It also gives the principal it pre-fills. The existing program list (`GET /runtime/openable`) is the simulated person's route, which production refuses.
* `web/src/runtime/clients.tsx`: the New case button and `NewCasePanel`. It has one create-request key per panel, so a double click opens one case. Its checks use the card's own rules, and a refusal is shown in the server's words as an alert that takes the focus.
* `tests/check_csw3_firm_scope.ts` (census): `case-clients/open-for-client` is on PROVEN with its reason; the counts are now 70 files and 58 PROVEN.
* `tests/check_qa621_persona_door_production.ts` (outside the touch list, named here): its sweep pinned `openCaseFromOffer` as the only `staff:<id>` caller of `createCase`. It now names the second door, and requires that door to call FO-13c's gate twice.
* `api/src/MODULE.cases.rows/RQ-03.md`: the card's row lines.
* `qa/built/RQ-03.md`.
Not built here (the row's scope): the case wizard itself is not reused. AG-7-78 r3's "opens the case wizard with this client already chosen" is the panel, because the wizard (`web/src/runtime/cases.tsx` Open a case) runs as the simulated person, which production refuses. The duplicate-case warning is RQ-06 and the case link is RQ-07.
Duplicate check: searched `RQ-03`, `clients/:id/cases`, `open-for-client` in BACKLOG*.md (the row and its DRAFT line only), history/BACKLOG-done-*.md (none), qa/BUGS.md (none), open PRs and remote branches naming RQ-03 (none; one list read 12 Dec 17:3x IST), `git log origin/main --grep RQ-03` (records only: b3438186f9, ca57f07987, e9b4c2bebf), main's code (no `open-for-client.ts`, no such route); none. RQ-04 (#6563, same function in `runtime.ts`) is in the merge queue; its 4 lines are in `createCase`, far from this PR's lines.
Docs read: none (no new library API).
Card unchanged: api-front-office (one export added; no entry point, invariant, table or test of the card changes); api-features and web-runtime (a route and a panel of the cases card's clients area, listed in `api/src/MODULE.cases.rows/RQ-03.md`).

## Plan
1. `gate.ts`: `clearanceOfParty`, and `clearance` through it.
2. The door, `open-for-client.ts`, the runtime method and route, and the contract body.
3. The options read and its contract; the client page's panel.
4. The test (API, browser, production), the census, the QA-621 sweep and the card's row.

## Done when; stop after 3 tries on any one failing check
Done when: `tests/check_case_rq03_second_case.ts` passes on a fresh isolated copy (exit 0), and `check_contract_seams.ts` passes for the changed contract.
* **A1** in a configuration where the opening's production guard applies, a staff member opens a second case from the client page. It is 201, with the same client, a new case number, `case.opened` with prospect_id null and the audit line naming the check. While the offer is open it is 409 `OFFER_OPEN`.
* **A2** a client whose party has no conflict check → 409 `CONFLICT_CHECK_REQUIRED` and no case row. An email changed since the check → 409 `CONFLICT_CHECK_STALE`; the email put back → 201.
* **A3** another firm's client → 404, no case row.
* **A4** the plan limit holds (409 `PLAN_LIMIT_REACHED`, nothing written).
* **A5** a double click with one key makes one case, also when the two arrive at once.
* **B1** keyboard only (Tab, Enter, arrow keys); an empty Open is refused on the panel with nothing sent; axe-core clean at 375, 1024 and 1440 px.
* **P1** production: the copy restarted with `PLATFORM_ENVIRONMENT=production`. A local stand-in session is no staff session there (401, nothing written). The door passes `staff:<id>` to `createCase` (a sweep). A signed-in opening in production needs a real Cognito pool, which no copy has. So, as QA-621 proves open-case, the signed-in opening is A1 on the local copy, and the guard's condition (`by` starts with `staff:`) is proved by the sweep.
* The CS-W3 census check passes with the new file listed.

Mutation: drop the clearance call (both `clearanceOfParty` calls in open-for-client.ts replaced by a stub) -> the A2 CONFLICT_CHECK_REQUIRED line fails (24/32, exit 1)

## Checks
* `tsx studio/tests/check_case_rq03_second_case.ts 4693 xr_studio_rt_rq03` on a fresh isolated copy: 32/32 passed (exit 0), first try.
* The mutation above: 24/32 (exit 1). The file was put back.
* `check_contract_seams.ts`: 131 passed, 0 failed (exit 0).
* `run-suites.sh --changed origin/main..HEAD` picks every suite (a shared contract changed). Per the skill, the touched files' suites ran by their usage lines, each on its own fresh isolated copy, through `run-suites.sh --only`: SUITES_RESULT.
* `typecheck.mjs`: no new type errors (api 15 known, web 0). `graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.
* Walk at 1440 px: the test's B1 is the walk, from the client page through New case to the opened case. Screenshots: `product/screens/RQ-03/screenshots/` (git-ignored, on this copy).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSAPPB9n1tyctGdSZS
