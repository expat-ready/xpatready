# qa capability R1.1 + first sign-in for R1.20, R1.90, R1.117 — 10 Dec 2026 (cloud qa lane, for Lead 96)

Asked by Lead 96 (10:3x IST) after PF-4bs3b #6242 deployed: re-walk R1.1 on staging and on main; re-prove first sign-in for R1.20, R1.90, R1.117 as far as each goes without `SMOKE_STAFF_TOTP`. Main tested: **ad6138348** (origin/main head). Staging: deploy run [48468279125](https://github.com/expat-ready/xpatready/actions/runs/48468279125) on **1fb7ca287c** (contains #6242). Opus 5.5 medium; live AI off; no AWS call; US$0.

## Verdicts
| Row | Verdict | Why |
|---|---|---|
| R1.1 | **Partial** (no verdict, P-606) | clauses 1, 2 confirmed; clause 3 not: signed-in smoke SKIP (secret absent), production never deployed, PF-PRD1 unmerged |
| R1.20 | Works (kept); staging first sign-in **Partial**, waits on the secret | j_20 66/66 twice on main |
| R1.90 | Works (kept); staging first sign-in **Partial**, waits on the secret | j_90 34/34 twice on main |
| R1.117 | Works (kept); staging first sign-in **Partial**, waits on the secret | j_117 15/15 twice on main; PF-117 checks green |

## Staging (read from GitHub's runner; qa cannot reach the host)
Run 48468279125 (workflow_dispatch, 10 Dec 03:57Z, main 1fb7ca287c): gate, build, staging **success**; production **skipped** (as in every deploy run so far).
* Build: `studio/Dockerfile` (PF-7) pushed to ECR, AWS_REGION ca-central-1; staging moved sha256:ba6d0bd2… → **sha256:b12ce276…** (213 s). Clause 1 re-confirmed at 1fb7ca287c.
* Smoke against https://app.staging.lab.expatready.com: 7 PASS (HTTPS, 301, ready 200, environment test, stand-in 403 and 401, first page 200); `SKIP firm address` (no domain, R1.24); **`SKIP signed-in: the secret xr/staging/SMOKE_STAFF_TOTP does not exist (make the smoke staff user: RUNBOOK-deploy.md §2)`**. The SKIP reason changed since 9 Dec: the grant question is gone, only the secret is missing.
* **The desk's walk** (set-password link → password → authenticator → Finish set-up → /home as Smoke staff, Sample immigration firm) is relayed by Lead 96 only; it is not committed (no screenshot, no log in the repository), so qa cannot cite it as evidence (P-557, P-339). It is consistent with the main checks below.
* **Not tested by qa:** any staging walk. The container's proxy refuses the host (`connect_rejected, HTTP 403 … this session's network settings don't allow this host`). A permission widening, so the founder's call.

## Main ad6138348, isolated copies (own database and port), each run twice
| Check | Result |
|---|---|
| `check_pf4bs3b_set_password_page.ts` (browser: link → set password → authenticator → /home; rule refused beside the field; used link; code never kept) | 26/26, 26/26 |
| `check_pf4bs_callback.ts` | 35/35, 35/35 |
| `check_pf4bs_sign_in.ts` | 96/96, 96/96 |
| `check_pf4bs_signin_page_browser.ts` (isolated copy :4471) | 32/32, 32/32 |
| `check_pf117_invites.ts` | 38/38, 38/38 |
| `check_pf117_deactivate_handover.ts` | 34/34, 34/34 |
| walk j_20 (walk.mjs, recorded) | 66 PASS 0 FAIL, twice |
| walk j_90 | 34 PASS 0 FAIL, twice |
| walk j_117 | 15 PASS 0 FAIL, twice |
The fake Cognito (recorded fixtures) stands in for the pool on main; the real pool is only on staging.

## R1.1 still needs
1. **PF-PRD1** unmerged: `deploy/cdk/lib/service.ts` on ad6138348 still throws `xr:serviceTasks=… is for staging only: production always runs 2 tasks`.
2. Founder: paste `xr/staging/SMOKE_STAFF_TOTP`, then the SmokeStaffRead redeploy; one staging deploy then scores clause 3's staging half.
3. Founder: the production deploy (P-938).

## Bugs
None. 0 Blocker · 0 Critical · 0 Major · 0 Minor. No failing step in 3 tries (none failed once).

## Questions for the Lead
1. Commit the desk's staging walk (screenshots of the four screens and /home, with the time and run id) so qa can cite it, or accept the smoke's signed-in step as the only staging evidence?
2. Clause 3 (repeated from 9 Dec): staging signed-in PASS alone, or also a production smoke?

## Suggestions
* *Needed for the proof · Scaffolding:* allow this cloud lane to reach `app.staging.lab.expatready.com` (read-only walks), or run staging walks from the Mac qa copy.
