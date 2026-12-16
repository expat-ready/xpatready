# qa capability R1.1 — Works on staging (10 Dec 2026, cloud qa lane, for Lead 97)

Asked by Lead 97 (11:5x IST, 10 Dec), answering the two questions in `qa/reports/2026-12-10-capability-R1.1-first-sign-in.md`: (1) cite the staging deploy run; the desk's 10:3x first sign-in walk may be cited as relayed; (2) staging is enough for Works, **P-988** (founder, 10 Dec, "Staging now": R1.1 is proven on staging; PF-PRD1 and production after his cost decision). Opus 5.5 medium; no AWS call; US$0.

## Verdict: **Works** (on staging, P-988)
| Clause (`qa/clauses.tsv`) | Status | Evidence |
|---|---|---|
| 1 The app runs in ca-central-1 from PF-7's image | confirmed | run [48483814552](https://github.com/expat-ready/xpatready/actions/runs/48483814552) (deploy, workflow_dispatch, main **a3ab8d05c0**, 10 Dec 06:00Z): build job 148937864649 builds `studio/Dockerfile` with AWS_REGION ca-central-1; staging job 148938715741: "xr-staging runs sha256:8902837a68f6eed2c3882c326de747e3e6f380ec0cca32600078c0229df31a03 (took 213s)" |
| 2 Database, files and logs in Canada, read from the cloud account | confirmed (unchanged) | `qa/reports/2026-12-06-capability-R1.1-clause-c.md` (PF-8e's committed reads, sha256 4/4 OK) |
| 3 The smoke passes against the cloud address | **confirmed** | same staging job 148938715741, read by qa through the GitHub API (lines quoted below) |

Smoke lines, word for word from job 148938715741 (06:07:41Z to 06:07:45Z):
```
PASS  https: https://app.staging.lab.expatready.com is HTTPS
PASS  https: plain HTTP answers 301 to https://app.staging.lab.expatready.com:443/
PASS  ready: GET /api/health/ready 200
PASS  environment: test
PASS  stand-in: POST /api/platform/session/local issued no token (answered 403)
PASS  stand-in: GET /api/platform/me with a stand-in-shaped token answers 401
PASS  first page: GET / 200 with the web app's root, over HTTPS
SKIP  firm address: SMOKE_FIRM_URL not set (no-domain staging has no firm addresses, R1.24)
PASS  signed-in: the smoke staff user signed in through our own sign-in page (password, then authenticator code) and GET /api/platform/me answers 200 (Home)
PASS  signed-in: signed out: POST /api/platform/session/sign-out 200, and the same token then answers 401
deploy-smoke: every check passed against https://app.staging.lab.expatready.com (environment test)
```
The one SKIP (firm address) is R1.24's, not R1.1's: no-domain staging has no firm addresses.

**Relayed, not walked by qa:** the desk's first sign-in walk on staging, 10 Dec 10:3x IST (set-password link → password → authenticator → Finish set-up → /home as Smoke staff, Sample immigration firm), as Lead 96 relayed it. qa still cannot reach the staging host from this container (proxy 403).

## Outside this verdict (P-988)
PF-PRD1 (production's first create) and a production deploy wait on the founder's cost decision; every deploy run so far skipped production. They do not hold R1.1's Works.

## Bugs
None. 0 Blocker · 0 Critical · 0 Major · 0 Minor.
