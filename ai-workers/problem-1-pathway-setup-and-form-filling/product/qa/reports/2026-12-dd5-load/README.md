# SEC-3: load test on staging at 10× today's firms (Sample load)

Row SEC-3 (DD-5, CR-714; P-999 security and scale proof pack). Budgets from SA-1B-278: **read p95 ≤ 300 ms, write p95 ≤ 600 ms**. Tool gate: `design/tech-gate-k6-2026-12-11.md`.

**Status (14 Dec 14:30 UTC, evidence lane): NOT MEASURED.** No run has reached the load yet. Three runs on `main` stopped in setup because the smoke staff user's Sample firm has **no case** (k6 exit 108; table below). A case opens only on a released combination: deploy-smoke check 6b opens one when staging has one, and today it prints `WARN  seed: staging holds no released combination` (deploy run [49293360081](https://github.com/expat-ready/xpatready/actions/runs/49293360081), 13:07 UTC). The 14 Dec seed attempt is in "Seed attempts" below: the reset released no stream. **Waiting on:** row STAGING-RESET-STREAMS (the provincial-streams lane), then the founder's real reset rerun, then a deploy whose check 6b prints `PASS  seed: one Sample case opened`, then one load-sec3 dispatch (firms_today=1, never alongside zap-baseline). Tech lead's ruling: [#6529 comment 7702061485](https://github.com/expat-ready/xpatready/pull/6529#issuecomment-7702061485).

First status (12 Dec 03:10 UTC): the script merged on 11 Dec (#6467) and the workflow on 12 Dec at 02:07 UTC (#6468, merge commit `9ef2cc8e10`). It was started twice on `main` six minutes later. Both runs signed in on staging and stopped in setup, before any load (below).

## Runs
| Run | Started (UTC) | Commit | Staging digest | What happened |
|---|---|---|---|---|
| [48917824945](https://github.com/expat-ready/xpatready/actions/runs/48917824945) | 12 Dec 02:13 | `9ef2cc8e10` | `sha256:b2891afd…` | Readiness passed (environment `test`), sign-in passed (password and authenticator code); the case list answered 200 with **0 cases**, so the script stopped by design (k6 exit 108, "the Sample firm needs at least one case"). No load request was made. |
| [48917925791](https://github.com/expat-ready/xpatready/actions/runs/48917925791) | 12 Dec 02:14 | `9ef2cc8e10` | (same step passed) | The same stop, at the same point (exit 108). |
| [49073606147](https://github.com/expat-ready/xpatready/actions/runs/49073606147) | 13 Dec 05:50 | `fd0a6e0bd` | — | The same stop (exit 108, 0 cases): "the smoke user's case list answered 200 with 0 cases" (BACKLOG SEC-3-SEED). |

Both are one finding, not two tries of a flaky step: the case list is empty, so a third start would stop the same way. Nothing was retried after them (the command's rule: a miss or stop is a finding, never a retry loop).

**Findings from these runs:**
1. **No Sample case for the smoke user on staging** (blocks every route). Staging's deploy smoke test signs in as this user and needs no case; staging-walk's "case opened from the list" step (QA-1075) runs in report-only mode (WALK_GATE "warn"), so an empty list does not turn it red. Opening one on a test copy is `POST /api/runtime/cases` (`prototype/studio/api/src/MODULE.cases.rows/QA-621.md`: the production-only refusal does not apply on staging; PF-15c's plan limit does: `prototype/studio/api/src/MODULE.cases.rows/PF-15c.md`). Who opens it, and with which Sample combination, is the tech lead's call: row **SEC-3-SEED** [proposed to the tech lead on #6467](https://github.com/expat-ready/xpatready/pull/6467#issuecomment-7643238221). This lane has no staging credentials and does not write to staging outside the load.
2. **The workflow's k6 step lost its own result handling** (pipeline). GitHub runs a `run:` step with `bash -e`, so k6's non-zero exit ended the step at once: the lines after it (the exit-code meaning, the report in the step summary, the VOID check, and "exit 99 is a finding, not a failure") never ran. With a real budget miss (exit 99) the job would have gone red with no summary. Fixed in a separate pipeline PR for the founder (`code=0; k6 … || code=$?`), with review nit 3 (k6 starts without the AWS keys and the GitHub token).
3. **The report said "Misses: none" with every route at 0 requests** (script). Fixed on this branch: a route with no request is `NOT MEASURED` (p95 shown as —, never k6's 0 ms), and the report ends with one result line (`NOT MEASURED` / `MISS (…)` / `every measured route within budget`) that also says when setup did not finish. This closes review nit 1 (a run with no resaveable answer showed the save route as "no requests", not as a miss or a gap). The review of #6529 found two more false passes, fixed on this branch: a run stopped at the 5xx storm now ends `Result: STOPPED at the 5xx storm` even when the routes it measured were under budget; and a route whose every answer was not 2xx (k6 still reports its 2xx-only p95 as 0 ms and passed that threshold) is now `MISS: no request answered 2xx`, with a k6 threshold `http_req_failed{route:…} rate<1` so k6 exits 99 for it too.
4. Review nit 2: the k6 thresholds were `p(95)<300` / `<600` where SA-1B-278 says ≤; they are now `p(95)<=300` / `<=600`.

## Seed attempts (14 Dec; SEC-3-SEED option A)
| Step | Run / who | Result |
|---|---|---|
| Grants `ResetRun` and `ResetLogRead` deployed (stack `xr-deploy-access`) | Founder desk, 17:12 IST, CloudShell | cdk diff +62 / −0, Staging/DefaultPolicy only; `UPDATE_COMPLETE` ([#6529 comment](https://github.com/expat-ready/xpatready/pull/6529#issuecomment-7697622176)) |
| staging-reset, dry run | [49291479733](https://github.com/expat-ready/xpatready/actions/runs/49291479733), the founder, 12:57 UTC | Success. Refusals passed (environment `test`, staging account, staging task role). Sample firms: sample-firm, sample-solo. All 5 provincial streams not released. Nothing was written. |
| staging-reset, real run | [49305975887](https://github.com/expat-ready/xpatready/actions/runs/49305975887), the founder, 14:12 UTC | **Exit 1.** Steps a–c fine (front office of 2 Sample firms re-seeded; 0 firms, staff, grants or settings changed). Step d: all 5 streams `FAIL … 401 "Simulated people work only on a local copy"`, so no combination was released. Cause: `prototype/studio/tools/provincial-streams-load.ts:39` acts through `x-actor` (`user-A`/`-B`/`-C`), which staging refuses by design (`prototype/studio/api/src/core.ts:170`). Fix row: STAGING-RESET-STREAMS (provincial-streams lane). |

## What the run does
* **Target:** staging only (`app.staging.lab.expatready.com` or staging's `xr-staging-app-…` load balancer). The script refuses any other host before a request, and stops if `/api/health/ready` does not name staging's environment `test`.
* **Who:** the staging smoke staff user (RUNBOOK-deploy §"smoke staff user"; Sample firm), signed in once with password and authenticator code; the session is shared by every virtual user and signed out at the end.
* **Load (Sample):** today's staging firms (workflow input, default 1) × 10; per firm SA-1B-278's gate profile, 20 staff with 20% active = 4 virtual staff, so 40 virtual staff for 10 firms; 5-minute ramp, 20-minute steady (SA-1B-278), think time 1–3 s (Sample). No source states expected launch load, so "10×" is the founder's ask (P-999 (3)), not a requirement figure.
* **Routes:** case list, case page (Agent view), form-fill read (PQR view), save answer (one save in five iterations, on a staff-entered DECLARED answer only, its own value back with the id it read: the value and channel stay the same but the actor becomes the smoke user, and **each save adds a new answer version and one audit line** on the Sample firm, about 1,500 in a full run; VERIFIED, client-given, background, copied and declaration answers are never written). Client link is **not run** (row SEC-3-LINK, [accepted by the tech lead on #6467](https://github.com/expat-ready/xpatready/pull/6467#issuecomment-7621665496)).
* **Stops:** at the first 5xx storm: more than 5 % of requests 5xx or unanswered (judged after 1 minute; k6 `abortOnFail`), or 10 in a row for one virtual user (at once). Redirects are not followed, so a password or session never goes to another host. A budget miss never retries: it gets a row.

## Limits stated plainly
1. One firm's data is read by all virtual users (one smoke user; there are no other Sample firms or staff users on staging: L-PIPE11 not built, SEC-1 needs the second user). Row-level security per firm is the same code path for each firm, but cross-firm cache or index effects are not shown.
2. Staging is smaller than production (one 1 vCPU / 2 GB task, RDS t4g.medium: `deploy/cdk/lib/service.ts`, `estate.ts`, all Sample sizes), so a miss on staging is a finding for staging's size, not a proof that production would miss.
3. The save route adds answer versions and audit lines on the Sample firm (above); the smoke user's firm is also the deploy smoke test's.
4. p95 is of 2xx answers only; every other answer (a 409 conflict, a 403 refusal, a 5xx) is counted under "Not 2xx", and a route with requests but no 2xx answer is reported as a miss.
5. Client link is not loaded (SEC-3-LINK).

## Checked before the run (no staging needed)
* `tsx studio/tests/check_sec3_load.ts`: 45 checks without k6 on PATH, 47 with it (12 Dec; 40 and 42 on 11 Dec) (the two k6 refusal probes run only where k6 is installed); every one PASS on the PR's head (host guard incl. production refused, readiness guard, RFC 6238 vectors, Sample load, write picker incl. the answers it must never write, report table incl. the storm stop and a route with no 2xx answer, the refusal never echoing the address given, the token left out of the uploaded summary, k6 refusal of a non-staging URL).
* Dry run of the whole script with k6 v1.7.1 against a local HTTPS stand-in of staging's routes (scratch only, not committed): sign-in with a real TOTP code, 333 list / 666 questionnaire / 85 save requests, sign-out, report written, exit 0; the same stand-in naming `production` → stopped in setup (exit 108); answering 503 → stopped at the 5xx threshold after 62 s (exit 99); every answer 503 from 40 s in → stopped 13 s later by the 10-in-a-row rule (exit 108), report "STOPPED". On 12 Dec, after the fixes above: the stand-in with an empty case list → stopped in setup (exit 108), every route `NOT MEASURED`, result line "setup did not finish"; the normal stand-in for 5 s + 15 s → exit 0, every `p(95)<=…` threshold evaluated and passed, result "every measured route within budget"; the stand-in answering 409 to every save → exit 99 (`http_req_failed{route:save_answer}` crossed), save route "MISS: no request answered 2xx", result "MISS (save_answer)".

## Results
| Route | Kind | Budget p95 | p95 | Requests | Verdict |
|---|---|---|---|---|---|
| Case list | read | 300 ms | not measured (runs above: 0 cases) | 0 | NOT MEASURED |
| Case page | read | 300 ms | not measured | 0 | NOT MEASURED |
| Form-fill read | read | 300 ms | not measured | 0 | NOT MEASURED |
| Save answer | write | 600 ms | not measured | 0 | NOT MEASURED |
| Client link | read | 300 ms | not run (SEC-3-LINK, [accepted by the tech lead on #6467](https://github.com/expat-ready/xpatready/pull/6467#issuecomment-7621665496)) | — | not run |
