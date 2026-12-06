# Break report: claude/wonderful-cray-sgx7l9 at a7e69f6115 (CS-W3 part 4, export and Studio)

Scope: the six claims in the PR (person export, the dashboard's case figures, the active-case count, opening stages, the
Sample case's validated copies, the activity feed), with the case-side walls on. Breaker: Claude (qa), 6 Dec 2026.
Isolated copy `bk_csw3` on :4498 (`PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`), live AI off, US$0. The copy is stopped and its database removed.

## Setup
- Ran `tests/check_csw3_firm_scope.ts 4498 xr_studio_bk_csw3`: **113/113 passed**. That run applied all three wall fixtures (spike, part 4, part 4 export).
- After the suite's demo reset, released Visitor visa again (`tests/runtime/setup_visitor_visa.ts`). Then, **with the walls still on**, opened cases through the API:
  - Firm A (`sample-firm`): A1, A2, and X2 (client user-Q).
  - Firm B (`sample-solo`): B1 to B4.
- Added one front-office person in each firm (PA, PB), each linked to its own firm's case client, as the suite does.
- Added review findings: 2 in firm A, 3 in firm B.
- Staff tokens: user-R and user-O for A, user-S for B, user-T for A. System token: ops.sample.

## What I tried, and what held
1. **Person export** (`/api/front-office/people/:personId/exports`, `:id`, `:id/download`):
   - Each firm's export reaches READY. A's package holds A1 only and B's holds B1 only (checked by grep on case id and reference).
   - **Cross-linked person:** I pointed firm B's case client at firm A's person PA in the database, then exported PA as firm A. The package still holds A1 only, with no B id, reference or name. Two things keep B out: the walls on `case_client`, and the exporter's explicit `firmId`.
   - A posting, listing, reading or downloading B's person or B's export is the same 404 ("No such … in your firm") whichever person id is in the path.
   - An uppercased id, the nil uuid, a non-uuid and an injected string each get 404.
   - Wrong callers are refused:
     - user-O: 403 MISSING_PERMISSION.
     - System token: 403 SYSTEM_SESSION_ELSEWHERE.
     - x-actor only: 401.
   - user-T (A, representative) may export, which is by design.
2. **Dashboard figures** (`POST /api/platform/reports/query`, `reports.cases.*`):
   - Open cases by stage: A 1 → 3, B 1 → 4 as cases opened.
   - Open findings: A 2, B 3.
   - user-O's own scope shows its own cases.
   - The `staffId` filter set to the other firm's staff gives empty rows and 0, exactly what a random uuid gives, so the filter does not reveal which ids exist.
   - An extra `firmId` field is refused (422, strict body).
   - **Planted bad row:** a finding with `firm_id` = B on A's case. A still counts 2 and B still counts 3.
   - The CSV export (`POST /api/platform/reports/export`) gives the same per-firm figures, and with B's staff as the filter it has "nothing to export".
   - A bearer token with a conflicting `x-actor` changes nothing.
3. **Active-case count:**
   - Case opening: I set A's plan (team) to 2 active individual cases while B had 4 open. A's second case opened (201); A's third was refused 409 PLAN_LIMIT_REACHED with used 2, never 6. With B's plan set to 4, B's fifth was refused with used 4.
   - System console `GET /api/system/firms/:id`:
     - A shows 1 and B shows 1 (the right figures at that point).
     - An uppercased id gives the same figure.
     - sample-demo shows 0.
     - The nil uuid, a non-uuid and an injected id get 404.
     - Firm staff tokens get 403 FIRM_SESSION_REFUSED.
   - The firms list shows per-firm figures, never the sum.
   - Plan change preview and booking: not reachable through the API on this copy (503 BILLING_NOT_SET_UP; no Stripe, nothing spent). The body is strict (`plan`, `period`) and the firm comes from the session. The suite covers it in-process (PASS).
4. **Opening stages:**
   - Every case opened with the walls on got its CURRENT stage in its own firm (`case_stage.firm_id` = the case's).
   - Case stages, as other callers:
     - The other firm's officer: 404.
     - user-R and user-T: 200.
     - user-A, user-P and user-Q: 403.
   - Opening a case in A with B's `clientId`: 404 "No such client."
5. **Sample case's validated copies:** no API route takes a caller's case id. The callers pass the Sample case's id from the code (sample-case, fill-case, the checkpoint). The suite's in-process pass and fail tests hold (PASS).
6. **Activity feed** (`GET /api/activity`):
   - Personas:
     - user-A, user-B and user-C (review duty) get 200 and see all lines, as claimed.
     - user-O, user-R, user-T and "officer" see A's case lines only.
     - user-S and "solo" see B's case lines only.
     - user-P and user-Q get 403.
     - No x-actor and "nobody" get 401.
     - A link-session bearer gets 403.
   - B's references, names, client ids, person ids and firm id never appear in A's feed, and A's never appear in B's.
   - Twenty pairs of concurrent user-O and user-S requests showed 0 cross-firm lines: the AsyncLocalStorage scope does not bleed.
   - **Can `withFirm` throw for a persona whose firm is missing?** No. A persona with no firm gets `firmKey` "none". An unregistered key gets `firmIdByKey` → null, which becomes the nil uuid (`studio.ts:1265`). That passes `firmScope`'s uuid check, so the feed reads no case and shows configuration lines only. `case_firm_id_of_key(...)::text` can only return a uuid or null.
7. **Session edge values** (`firmKey` uppercased, padded, `%`, injected, sample-demo, empty): 401 UNKNOWN_STAFF, or 422 when empty. Nothing was minted for the wrong firm.

## What broke
Nothing. I found no Blocker, Major or Minor finding against this commit.

## Residual risks (not graded, no repro)
- `PgCaseCount` filters on `runtime_case.firm_key` only (`api/src/case-count.ts:25`). On the console's FIRM_READ bypass no wall applies, so that figure stays one firm's only because:
  - `platform_firm.key` is unique (`platform_firm_key_key`);
  - no route changes a firm's key;
  - a case's `firm_key` and `firm_id` are set together.
  
  Adding `c.firm_id = <firm id>` would make the bypass read safe in depth. The count also spans workspaces, but that is not a cross-firm problem.
- **Uncommitted working-tree changes, not mine and not in a7e69f6115.** While I tested, another session changed:
  - `api/src/sample-validated.ts`: `storyValidatedFile` looks up the case's own firm with `case_firm_of_case`. In the snapshot `git diff` showed, `withFirm` was imported but the read did not use it.
  - `tests/check_csw3_firm_scope.ts`: a new `try/finally` and an I1 test.
  
  It also added `qa/reviews/claude-wonderful-cray-sgx7l9.review.md`. When that change lands, check two things: that it runs `copiesWithHash` inside `withFirm(row.firm, …)`, and that `storyValidatedFile` takes a case id only from the code, never from a request, since it adopts whatever firm the case belongs to.

Verdict: Approve a7e69f6115
