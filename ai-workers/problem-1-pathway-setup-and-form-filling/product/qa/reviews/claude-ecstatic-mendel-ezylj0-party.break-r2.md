# Break report r2: CS-W4 part party (R1.3 Walls between firms; QA-925), head 24bc371812

What changed since r1 (`git diff 7bb8036422 24bc371812`): the demo reset's wipe now deletes the demo workspace's parties
with no firm in their own transaction, on the bypass use `asBypass("platform.demo.reset")`, writing one trail line with no
firm (`touchPlatform`, step `demo.reset.no-firm-people`). This runs after `wipeCaseSide` and before the workspace
transaction (`api/src/demo.ts:577-585`). The guard comment in migration.sql was reworded, and tests were added
(check_csw3_firm_scope DW7, check_csw4_walls census assertion).
Copy `brp2` on :4442 (`xr_studio_brp2`), AI_LIVE=off, PLATFORM_IDENTITY=local. No paid call. The copy is stopped and its
database dropped. No role was created. m1 (the "People on cases" count) is accepted as it is, as the coordinator decided.

## r1 M1 re-run: fixed
- **Left person with an answer, then reset:** a census "cases of 2 firms: left" person (a party with no firm, its profile,
  two subjects with no firm, a participant on each firm's case, one `client_canonical_answer`), then `POST /api/demo/reset`
  → **201** (r1: 500). Afterwards: 0 parties with no firm, 0 orphan parties or subjects, 0 cases, 0 combinations, and
  1 new trail line.
- **Same person, then `POST /api/demo/reset-to-six`** → **201**. Everything with no firm is gone, and 1 trail line.
- **After `tests/check_csw2_cases_3b.ts 4442 xr_studio_brp2`** (27/27; the census holds 4 "one firm" links and 1 party with
  no firm), the reset → **201**, with nothing with no firm left and 1 trail line (r1: 500).
- **Trail line:** written in the platform audit workspace. `firm_id` NULL, actor `system:platform.demo.reset`, action
  `platform.bypass`, entity_key `platform.demo.reset`, detail `{step: "demo.reset.no-firm-people", key: <demo workspace id>,
  method: "POST", correlationId}`. The summary names the step. It contains no person's name.
- **The branch's own DW7** (`check_csw3_firm_scope.ts`, fresh copy): 165/165 pass, including the new CS-W4 part party DW7.

## Attacks on the new step
- **Twice in a row:** a second reset straight after a clean one → 201, with one more trail line and nothing deleted. Held.
- **Rows that have a firm:** a party of a third firm (`sample-demo`) in the demo workspace, with no case, is not deleted by
  the step (the filter is `firmId: null`). Held. (The reset then leaves it as an orphan of the deleted workspace. That
  behaviour is older than this change: it comes from wipeCaseSide's per-Sample-firm scope.)
- **Rows outside the demo workspace:** a party with no firm in another workspace survives the reset. Held for party rows.
- **m1 (Minor): the cascade crosses workspaces and firms.** The `deleteMany` runs as xr_staff_bypass (BYPASSRLS), so its
  ON DELETE CASCADE follows the party's subjects wherever they are. I planted, as the owner with the replica role, a party
  with no firm in the demo workspace whose `answer_subject` (no firm) sits in another workspace, plus that subject's
  `case_participant` (firm = the Sample firm) on a case of that other workspace.
  - **What happened:** the reset's bypass step cascaded into that firm's participant row. It was stopped only because my
    planted case then had no principal (the deferred `case_one_principal` check, replayed by hand as xr_staff_bypass with
    `SET CONSTRAINTS ALL IMMEDIATE`). With that case removed, the reset deleted the subject in the other workspace.
  - **Why it matters:** the comment "only rows with no firm, so never a firm's row" (demo.ts:581) and MODULE.demo.md hold
    for `party` but not for what cascades from it.
  - **Severity:** the app never writes a subject in a different workspace from its party, so this needs hand-made data.
    Minor.
- **m2 (Minor): a failure of the step leaves the demo half-wiped.** The step runs after `wipeCaseSide` has committed the
  deletion of the Sample firms' cases (demo.ts:576 then 582). In the run above, the step failed (500, DriverAdapterError
  in the step's transaction). The Sample cases were already gone, while the configuration (6 combinations), the people with
  no firm and the workspace stayed. Each retry → 500 again, until the owner removed the planted rows.
  - **Severity:** the same ordering existed before (the old line sat in the later transaction), and I found no shape the
    app writes itself that makes the step fail. Minor. Running the step before `wipeCaseSide`, or checking first, would
    close it.
- **Firm-scoped request:** the step's `touchPlatform` refuses when the request or job acts for a firm
  (firm-scope.ts:364, BypassNotRecorded). On the demo routes no firm is set: a reset sent with a Sample firm staff session
  (`x-staff-session`, from `/api/platform/session/local`) → 201, and the request log names no firmId. A bearer token on
  `/api/demo/reset` → 403, before anything runs. So the refusal is not reachable from the demo routes I could call.
  `POST /api/demo/finished-story` (a background job that calls the same wipe) answered 404 on this copy (not registered),
  so the story path was not exercised.
- **Bypass rules:** the step's `asBypass` sits on the existing `platform.demo.reset` entry, whose routes are
  `POST /api/demo/*` (plus `outside: true`). It is not nested inside another bypass use: it runs after
  `seedSampleFirmsAsDemo`'s own use has ended. Reset to the six (which holds the claim and calls `wipe`) works.

## Still holding from r1 (not re-run unless named)
The cross-firm DB attempts as xr_app (read, update, move, delete, insert, upsert, MERGE, child rows), the FK and cascade
behaviour, the census functions not being executable by xr_app, the API's 404s across firms, and rollback.sql: unchanged
by this diff (the migration's SQL is unchanged; only its comment changed).

Verdict: Approve
(No Major or Blocker. m1 and m2 are Minor: the bypass delete's cascade reaches rows in other workspaces, including a
firm's, only with hand-made data; and a failing step, which I could cause only with hand-made data, leaves the
demo half-wiped, an ordering older than this change.)
