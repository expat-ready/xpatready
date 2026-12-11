# SEC-3: load test on staging at 10× today's firms (Sample load)

Row SEC-3 (DD-5, CR-714; P-999 security and scale proof pack). Budgets from SA-1B-278: **read p95 ≤ 300 ms, write p95 ≤ 600 ms**. Tool gate: `design/tech-gate-k6-2026-12-11.md`.

**Status (11 Dec, evidence lane): not run yet.** The run needs the workflow `.github/workflows/load-sec3.yml`, which is a pipeline file the founder merges (P-1002 (2)), then one manual start from `main` (Actions → load-sec3 → Run workflow; staging's AWS role trusts `main` only). Its report replaces this status: `sec3-report.md` (the p95 table below, filled) and the run's link.

## What the run does
* **Target:** staging only (`app.staging.lab.expatready.com` or staging's `xr-staging-app-…` load balancer). The script refuses any other host before a request, and stops if `/api/health/ready` does not name staging's environment `test`.
* **Who:** the staging smoke staff user (RUNBOOK-deploy §"smoke staff user"; Sample firm), signed in once with password and authenticator code; the session is shared by every virtual user and signed out at the end.
* **Load (Sample):** today's staging firms (workflow input, default 1) × 10; per firm SA-1B-278's gate profile, 20 staff with 20% active = 4 virtual staff, so 40 virtual staff for 10 firms; 5-minute ramp, 20-minute steady (SA-1B-278), think time 1–3 s (Sample). No source states expected launch load, so "10×" is the founder's ask (P-999 (3)), not a requirement figure.
* **Routes:** case list, case page (Agent view), form-fill read (PQR view), save answer (one save in five iterations, on a staff-entered DECLARED answer only, its own value back with the id it read: the value and channel stay the same but the actor becomes the smoke user, and **each save adds a new answer version and one audit line** on the Sample firm, about 1,500 in a full run; VERIFIED, client-given, background, copied and declaration answers are never written). Client link is **not run** (row SEC-3-LINK, proposed to the tech lead on #6467).
* **Stops:** at the first 5xx storm: more than 5 % of requests 5xx or unanswered (judged after 1 minute; k6 `abortOnFail`), or 10 in a row for one virtual user (at once). Redirects are not followed, so a password or session never goes to another host. A budget miss never retries: it gets a row.

## Limits stated plainly
1. One firm's data is read by all virtual users (one smoke user; there are no other Sample firms or staff users on staging: L-PIPE11 not built, SEC-1 needs the second user). Row-level security per firm is the same code path for each firm, but cross-firm cache or index effects are not shown.
2. Staging is smaller than production (one 1 vCPU / 2 GB task, RDS t4g.medium: `deploy/cdk/lib/service.ts`, `estate.ts`, all Sample sizes), so a miss on staging is a finding for staging's size, not a proof that production would miss.
3. The save route adds answer versions and audit lines on the Sample firm (above); the smoke user's firm is also the deploy smoke test's.
4. p95 is of 2xx answers only; every other answer (a 409 conflict, a 403 refusal, a 5xx) is counted under "Not 2xx", and a route with requests but no 2xx answer is reported as a miss.
5. Client link is not loaded (SEC-3-LINK).

## Checked before the run (no staging needed)
* `tsx studio/tests/check_sec3_load.ts`: 40 checks without k6 on PATH, 42 with it (the two k6 refusal probes run only where k6 is installed); every one PASS on the PR's head (host guard incl. production refused, readiness guard, RFC 6238 vectors, Sample load, write picker incl. the answers it must never write, report table incl. the storm stop and a route with no 2xx answer, the refusal never echoing the address given, the token left out of the uploaded summary, k6 refusal of a non-staging URL).
* Dry run of the whole script with k6 v1.7.1 against a local HTTPS stand-in of staging's routes (scratch only, not committed): sign-in with a real TOTP code, 333 list / 666 questionnaire / 85 save requests, sign-out, report written, exit 0; the same stand-in naming `production` → stopped in setup (exit 108); answering 503 → stopped at the 5xx threshold after 62 s (exit 99); every answer 503 from 40 s in → stopped 13 s later by the 10-in-a-row rule (exit 108), report "STOPPED".

## Results
| Route | Kind | Budget p95 | p95 | Requests | Verdict |
|---|---|---|---|---|---|
| Case list | read | 300 ms | not run yet | | |
| Case page | read | 300 ms | not run yet | | |
| Form-fill read | read | 300 ms | not run yet | | |
| Save answer | write | 600 ms | not run yet | | |
| Client link | read | 300 ms | not run (SEC-3-LINK, proposed) | | |
