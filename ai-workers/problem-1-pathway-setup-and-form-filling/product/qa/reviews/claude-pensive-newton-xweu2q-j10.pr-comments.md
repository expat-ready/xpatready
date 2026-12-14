# claude/pensive-newton-xweu2q-j10 — PR comments (NIGHTLY-RED-1211, j_10)

## Cause (P-502, evidence)
- Nightly 49088756853 (schedule, 13 Dec, main 1624c66b80): every suites job green; walks batch 1 red on j_10 W5: `POST /api/runtime/cases/:id/links` → 422 and `POST /api/runtime/cases/:id/checklist/other` → 400 for the malformed id `not-a-uuid` with body `{}`; j_10 expects 404.
- Which side is right (the tech lead's ask on #6845): the routes. The case-side contract (j_10's header, after the #2619 ruling) is: a malformed id is 404; bad input is 400 on the case side; 422 is only for the platform and front-office doors (`FIELD_ERROR_STATUS`, `platform/http/input.ts`). Both routes are new since the last green j_10 (3ed931e1b), and both read the body before they found the case.
- Fail step on today's main 47917b7735: j_10 20/21, the same FAIL.

## Fix
- case-links.ts: a non-uuid case id is 404 before the body is read; bad input is 400 INVALID_BODY (it was 422).
- case-checklist.ts addOther: reach the case (officer) before parsing the body.

## Evidence
- j_10 on the fix: 21/21.
- check_case_rq07_case_links.ts 27/27, check_ag9_request.ts 24/24, check_csv1_inputs.ts 100/100; typecheck PASS (15 known, 0 fixed).
- run-suites --changed --modules (142 suites): 140 PASS; the first run stopped at the 1 h background limit and was resumed with --skip-green for the 39 that had passed. check_screen01_api.ts is quarantined (P-205). check_tk4_task_hosts.ts FAILs only on TK7's `localtime` zone probe (22023 for 23514). It fails the same way on main 12556dac26 on this machine, and the nightly's suites were green: this machine's Postgres time-zone data, not this PR.
- Mutants: the uuid check removed → rq07 FAIL; addOther back to parse-before-reach → ag9 FAIL on the new RQ4 check.

## Review (P-303)
- Fresh reviewer, round 1: Changes requested (Minor: no PR-suite guard on addOther's order; Nit: pin the 404 words). Both taken in 4fa2a680.
- Diff-only re-review: Reviewer: Approve 4fa2a680c944c9c186c1ad33ff57e27dfd10ac19.

## Follow-ups
- case-checklist.ts request()/requestAll() still parse the body before reaching the line or case (no walk probes them yet).

## For the Lead
- Ready (the Founder desk) and the queue once green; I push nothing after this head.
