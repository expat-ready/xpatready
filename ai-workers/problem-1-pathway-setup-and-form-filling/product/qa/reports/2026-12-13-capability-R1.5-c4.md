# qa capability R1.5, clause c4 — 13 Dec 2026, ~19:1x IST

Cloud qa (for Lead 7; the brief: prove c4 from today's staging-wall-user leaver run and a staging walk, verify logs and data underneath, close #6761 as superseded). Main 263067049c. US$0 here (GitHub API reads, local suites); no AWS access, no workflow dispatched.

## Verdict: Works (5 of 5 clauses; was Partial 4 of 5)

c4 "a removed or deactivated member is signed out of every device at the next request" is confirmed on staging, on GitHub's runners, at the next request after the deactivation.

## Evidence (read from the job logs by qa, not from the run summaries)

| Step | Run | Commit (main) | Time (IST) | What the log says |
|---|---|---|---|---|
| Leaver made | staging-wall-user kind=leaver [49103764832](https://github.com/expat-ready/xpatready/actions/runs/49103764832), job 151047581206 | 1968c10c1b | 16:57:20–16:59:33 | PASS ×5: invited and accepted as Case officer of the smoke firm; password set on the staff pool; authenticator set through our own doors; `leaver` field written to xr/staging/SMOKE_STAFF_TOTP; a fresh sign-in passed, no terms pending, Home 200 |
| Staging serving | deploy [49112388775](https://github.com/expat-ready/xpatready/actions/runs/49112388775), staging job 151077795678 | 2552cbc2dc | finished 18:46:09 | deploy-smoke: every check passed (signed-in, walls 9/9, sign-out then 401, passkey) |
| c4 walked | staging-walk [49113530564](https://github.com/expat-ready/xpatready/actions/runs/49113530564), walk job 151079138817 (workflow_run, workflow file at 263067049c) | staging on 2552cbc2dc | 18:50:39–18:53:06; R15-C4 lines 18:52:31–18:53:01 | 7 PASS, 0 FAIL, 0 WARN (below) |

The R15-C4 lines, verbatim:

```text
PASS  walk: deactivated: before: the leaver's one live session (one person holds one session at a time) reads GET /api/platform/me 200 and their case list 200 (no case of theirs to read; the list is the case read)
PASS  walk: deactivated: the manager deactivated the leaver: POST /api/platform/staff/<id>/deactivate 200, status DEACTIVATED
PASS  walk: deactivated: the leaver's kept token answers 401 on GET /api/platform/me at the next request (STAFF_NOT_ACTIVE)
PASS  walk: deactivated: the leaver's case list (GET /api/runtime/cases) with the kept session is refused at the next request: 401 SESSION_ENDED (401 or 403)
PASS  walk: deactivated: reactivated: POST /api/platform/staff/<id>/reactivate 200, status ACTIVE
PASS  walk: deactivated: after reactivation the kept token still answers 401 (SESSION_REVOKED: the deactivation ended that session for good)
PASS  walk: deactivated: after reactivation a fresh sign-in reads GET /api/platform/me 200 (the next run starts the same way)
R15-C4 deactivation walk against https://app.staging.lab.expatready.com: 7 PASS, 0 FAIL, 0 WARN
```

## Checked underneath

* **The run named in the brief did not walk.** staging-walk 49105804139 (82d7daec10, 17:18–17:19 IST) is green but logged `##[notice]2 deploy run(s) still open: no walk this time` and uploaded nothing. So did 49105578624, 49106318507, 49107109726, 49111176395, 49112335802, 49112718080 and 49113303568 (deploys open or cancelled). 49113530564 is the first walk after the leaver was made; it is the one cited (Lead 7's ruling, 17:5x IST).
* **Same leaver:** no staging-wall-user run after 49103764832, so the walk's leaver is the one that run made.
* **Nothing moved under the walk:** the walk ran 18:50–18:53 IST; the last deploy before it (49112388775) ended 18:46; no deploy started between 18:27 and 18:53 IST, and the walk itself re-checks that no deploy or wall-user run is open before it signs in.
* **Code on staging (2552cbc2dc):** `identity/service.ts:185` (a staff member not ACTIVE → 401 STAFF_NOT_ACTIVE on every guarded request), `:190` (a session at or before the revoke time → 401 SESSION_REVOKED), `features/case-firm-door.ts:155` (ended staff session on the case doors → 401 SESSION_ENDED), `identity/session/sign-in.ts:251` (a deactivated person with the right password → 401 STAFF_NOT_ACTIVE). Identity code is unchanged from 2552cbc2dc to main 263067049c.
* **Sign-in refused** (in the brief; not a step of the staging walk, which reactivates before signing in again): proven by suites on main 263067049c, here, twice each: `check_pf4bs_sign_in.ts` 104/104 ("PF-4bs DW4 fail: a deactivated person with the right password → 401 STAFF_NOT_ACTIVE, with one refusal line", on the Cognito adapter over the recorded fake too), `check_pf117_deactivate_handover.ts` 34/34 ("after it, a sign-in is refused (401 STAFF_NOT_ACTIVE; the same person signed in just before)").
* **"Every device":** one person holds one session at a time (a newer sign-in ends the older one), so the kept token is the leaver's only live session; the walk's header says so (break M6). Not a second device tried on staging.
* **Replayable check** `studio/tests/qa/check_qa1090_staging_deactivation.sh` (from #6761, committed here): `49113530564 49112388775` → 3 PASS, exit 0; control on the skipped run `49105804139 49106463939` → 2 FAIL (no deactivation line).

## Not tested

* The walk's screenshot artifact (staging-walk-49113530564, 501 KB): its storage host is outside this session's network; the R15-C4 step is API-only and its lines are in the job log.
* A second real device on staging (rests on the one-session rule above).

## Bugs

None new. QA-1090 (Gap, Major; #6761's row, not on main's open list) is met by this run: R15-C4 is built and passes on staging.

## Questions for the Lead

None.

## Suggestions

* *Later · Scaffolding:* staging-walk is green when it skips; a skip with the leaver present could end `neutral` or carry "skipped" in its run name, so a green walk is never read as a walk.
