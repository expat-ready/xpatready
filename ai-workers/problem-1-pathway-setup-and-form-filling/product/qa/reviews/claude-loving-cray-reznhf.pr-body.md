**What and why.** R1.62 (client login portal): "A client signs in and sees only their own cases and the progress stream with 'last update'; another client's case by URL refused". This PR is **PF-4ps part (b1), the stream read** (concept `screens/R1.62/concept.md` §6 and §8; Lead 37's go, 6 Dec 10:41 IST). It is the only server change of PF-4ps. Parts (b2) (sign-in shell) and (b3) (Home, Case, J-62) read it next.

First line: no migration, no shared contract changed. Two new code files, one new suite, two module-card row files. `PortalController`, `routes.ts` and `features/front-office-activity.ts` are unchanged (challenge M1).

**What a person can now do.** Nothing on screen yet. A signed-in client's `GET /api/portal/stream` answers `{lastUpdate, updates:[{at, date, text, caseId, caseNumber}]}`: what the firm last told them, and when. It holds the newest 20 updates whose email was SENT or DELIVERED, newest first; FO-14's read is `Engagement.streamFor`.

**Plan (as built).**
* `studio/api/src/platform/client-identity/stream.ts` (new): `PortalStreamController` (`GET /api/portal/stream`, `@PortalClient`) and `ClientStream`.
  * FO-14's `streamFor` is reached through the `PORTAL_STREAM` token only (`PortalStreamSource`), with no import across modules.
  * The answer is built field by field, so `activity` never leaves the server.
  * A case is named (caseId, caseNumber) only when it is one of the client's own cases (`case_client.fo_person_id`, the same rule as `ClientIdentity`'s own cases). Any other case reads as "General": both values null, its number never sent.
  * `date` is `YYYY-MM-DD` in the firm's `platform.time_zone`; `lastUpdate` is `streamFor`'s, one per person (Lead 36's Q2).
  * Query `?caseId=` (zod `strict`, PF-28): one of the client's own cases keeps that case's updates among the client's 20 newest (streamFor's cap; per-case reads are a later row, Q2). Any other value (another client's case, another firm's, a random or a malformed id) is the same 404 as `GET /api/portal/cases/:id`. An unknown field is a 422 naming it.
* `studio/api/src/features/platform-client-portal-stream.ts` (new): registers the controller and `ClientStream`, and binds `{ provide: PORTAL_STREAM, useExisting: Engagement }`.
* `studio/tests/check_pf4ps_portal_stream.ts` (new): ST1-ST8, 31 checks.
* Card rows: `studio/api/src/platform/MODULE.rows/PF-4ps-b1.md` and `studio/api/src/features/MODULE.rows/PF-4ps-b1.md`.

**Done when** (each line has a named test, a pass and a fail; R1.62):
* R1.62: the stream read returns only the signed-in client's own items. Tested by `check_pf4ps_portal_stream` ST1 pass (Client A's own updates, newest first) and ST1 fail (Client B's update never appears for Client A, nor firm A's for firm B's client).
* R1.62: "last update". A delivered update moves it (ST2 pass). A queued one, a refused (NOT_SENT, suppressed) one, a sign-in and an activity event do not (ST2 fail).
* R1.62: the firm-zone date. An update at 23:30 Toronto time reads 2026-03-10 (ST3 pass), never the UTC day 2026-03-11 (ST3 fail). The firm's own zone setting is read (ST3 pass, Asia/Kolkata).
* R1.62: `activity` is absent, though `streamFor` holds it (ST4 fail), and each item has exactly at, date, text, caseId, caseNumber (ST4 pass).
* R1.62: another client's case number is never named: caseNumber and caseId null, its number and id in no answer (ST5 fail). The client's own case is named (ST5 pass).
* R1.62: another client's case is refused. `?caseId=` with Client B's case, another firm's, a random UUID `abc` or a 600-character value → the same 404 as `/api/portal/cases/:id` (ST6 fail). The client's own case filters (ST6 pass).
* R1.62: a suspended client → 401 `CLIENT_PAUSED` "Your access to the portal is paused. Contact your firm."; a revoked client → 401 `CLIENT_REVOKED` "This portal account is closed. Contact your firm." (ST7 fail; concept BR-6). An active client reads (ST7 pass). No token, a staff token and a signed-out session → 401 (ST7 fail).
* R1.62: the route is zod-parsed (PF-28). An unknown query field → 422 naming it, and a repeated `caseId` → 422 (ST6 fail). The PF-28 code sweep's own follower (`tests/lib/routes.ts` `follows`) finds the query's zod parse (ST8 pass).
* Under 800 changed lines. Reviewer Approve on the exact head; breaker run (permissions).
* Stop after 3 tries on any failing step and ask the tech lead.

Mutation: an update's caseId kept for any case (`caseId: id`) -> tests/check_pf4ps_portal_stream.ts fails (exit 1; ST5 fail red: Client B's case id in Client A's answer)
Mutation: the own-case check on ?caseId= removed -> tests/check_pf4ps_portal_stream.ts fails (exit 1; ST6 fail red: another client's, another firm's and a random case answer 200)

**Checks (this copy, 6 Dec).** `check_pf4ps_portal_stream` 31/31, exit 0. `graph.mjs --check` exit 0. `count-any`: 413, the same as the base. `eslint` is clean on the three files. `run-suites.sh --changed origin/main..HEAD`: RESULT_PENDING.

**Push guard (Lead 37, 6 Dec).** The first push was refused: a local commit held a fixed test-only signing string in the suite. The suite now holds no key at all; it makes a random one each run (`randomBytes(32)`). With the founder's yes, the two unpushed local commits were folded into one commit on 0a84675873 before the first push. Nothing on GitHub was rewritten. `git log -p origin/main..HEAD | grep -c "pf4ps-shared-local-secret"` → 0: no commit on the branch holds the string.

**Duplicate check:** searched BACKLOG*.md and history (PF-4ps, PF-4p, FO-14: no stream route), open PRs (6 Dec; #3771 is the old concept, records only; part (c) has no PR touching these files), main's code at 0a84675873 (`api/portal/stream`, `client-identity/stream.ts`, `platform-client-portal-stream.ts`: none) and qa/BUGS.md (portal stream: none); none.

**Docs read:** none (no new library API; Nest's `@Query`, zod `strict` and Prisma `$queryRaw` follow the code already here, as in `client-identity/service.ts` and `platform/http/input.ts`).

**Card:** `api/src/platform/MODULE.rows/PF-4ps-b1.md` (entry point, test) and `api/src/features/MODULE.rows/PF-4ps-b1.md` (the feature file, test).

**On the demo:** no screen yet. On :4400 with `PLATFORM_IDENTITY=local`, take a client token from `POST /api/portal/session/local` and call `GET /api/portal/stream`. A "Tell the client" (`POST /api/front-office/people/:id/updates`) shows there once its email is sent.

**Cost:** US$0; live AI off.

**Review round 1 (b3da7062, body e730b0bb): reviewer Approve** (`screens/R1.62/review-b1-round1.md`: 0 Important, 3 Nit).
* Nit 1 (the case filter applies after streamFor's 20-update cap): said in the code comment and the plan line above. Moving the filter into FO-14's query is for the per-case row (question 1).
* Nit 2 (an id over 100 characters answered 422, not the one 404): fixed. The cap is dropped, and ST6 adds a 600-character id that gets the same 404.
* Nit 3 (the cross-firm check passed with firm B empty): fixed. Firm B's Owner sends Client C a real update; ST1 pass and fail read both ways.

**Questions for the tech lead** (recommendation first):
1. **`?caseId=` on the stream.** Concept §4 has the Case page filter the stream by `caseId`, without saying where. Your Done when asks that "another client's case is refused" on this read, so the filter is server-side here and answers the case page's one 404. `lastUpdate` stays per person (Q2). Recommend: keep it, so (b3)'s Case page makes one read. The other choice is to drop the query and filter in the browser.
2. **The PF-28 running sweep does not cover `/api/portal`.** `check_pf28_inputs.ts` probes `/api/(platform|front-office|system|public|hooks)` only (its `DOORS`), and so does no other sweep. This PR proves the parse with the sweep's own code follower inside its own suite (ST8), because the sweeps are outside this part's touch list. Recommend: a small follow-up row adds `portal` to `DOORS`, with a portal client token for the probes.

Not built (said, per concept §6b): per-case "last update" (Q2); the staff "Tell the client" box; the screens ((b2), (b3)).
