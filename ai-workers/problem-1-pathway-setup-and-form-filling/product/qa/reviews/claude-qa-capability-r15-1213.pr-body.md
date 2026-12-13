Title: qa: capability R1.5 — Partial 4 of 5; c4 only missing (staging deactivation walk R15-C4, new QA-1090 Major; IJ-3 #6564 for local)

Records only, plus one qa check. Tested on main c3c1ea62d, with staging serving 96c929c9be. Every local run was on a fresh isolated copy, never :4400. Live AI was off, US$0.

## Verdict: R1.5 Partial, 4 of 5 clauses
| # | Clause | Result | Proving run, command, exit |
|---|---|---|---|
| 1 | Sign-in only with the second step | confirmed | deploy [49063482581](https://github.com/expat-ready/xpatready/actions/runs/49063482581) job 150920912198, check 6 PASS (staging); `walk.mjs j_5` 41/0 exit 0, twice |
| 2 | Wrong, expired and repeated codes refused in words | confirmed | j_5 W5 (above); `check_pf4bs_signin_page_browser.ts` 32/32 exit 0; `qa/check_qa_r1_5_signin_walk.ts` 24/24 exit 0 |
| 3 | A passkey signs in on the real pool | confirmed | the same deploy job, check 9: 5/5 PASS; staging-walk [49064158368](https://github.com/expat-ready/xpatready/actions/runs/49064158368): passkey sign-in and the reload step PASS; `check_qa1078_staging_passkey_session.sh 49064158368` 3 PASS exit 0 |
| 4 | A deactivated member is signed out at the next request | **not** | `qa/check_qa1090_staging_deactivation.sh` exit 1 (no staging run deactivates anyone); local `qa/check_qa_6409_ij1_after_merge.ts` 28/3 exit 1 (QA-622 (d)) |
| 5 | Walked by screens | confirmed | j_5 W1-W5, twice |

**Missing:** c4 only.
* On staging it is closed by **R15-C4**, which is **QA-1090** (new, Gap · Major). Lead 4 on #6509 named this row, but it was never written. The wall user from run [49068944051](https://github.com/expat-ready/xpatready/actions/runs/49068944051), which is green, cannot serve: it is sample-demo's only Owner (`service.ts:391`), and it belongs to a different firm from the smoke user's.
* On local copies it is closed by **IJ-3 #6564** (QA-622; queued).

QA-1078's fix is confirmed on staging (3 PASS). Its row is left for #6751, so the two PRs do not conflict.

## Changed files
* `product/qa/CAPABILITIES.md`: the R1.5 row, status unchanged.
* `product/qa/clauses.tsv`: R1.5's five clauses are re-dated. c4 stays `not`.
* `product/qa/BUGS.md`: new QA-1090, added at the end of the table.
* `product/qa/reports/2026-12-13-capability-R1.5.md`: the report.
* `studio/tests/qa/check_qa1090_staging_deactivation.sh`: reads the newest green staging-walk and deploy logs (read only). It fails today.

## Question for the tech lead
1. **R15-C4: not tested, needs staging.** Step for the staging walk, word for word:
   * (a) seed a non-Owner member of the smoke user's own firm (field `leaver` in `xr/staging/SMOKE_STAFF_TOTP`, in `tools/staging-wall-user.sh`'s pattern), and sign them in (password and code) in a second browser context;
   * (b) as the smoke user, Team › the leaver › Deactivate with a reason (`POST /api/platform/staff/:id/deactivate` 200);
   * (c) the leaver's next click shows the sign-in card, their kept token answers 401 on `GET /api/platform/me`, and their case read is refused (403 SIMULATED_PERSON_REFUSED, or 401 SESSION_ENDED after IJ-3);
   * (d) Reactivate, then re-seed them. Print each step as `PASS  walk: deactivated: …`.

   After that, the desk runs staging-walk on main. Who shapes R15-C4?
2. Does the smoke user hold `agent/staff:manage` on its firm? Step (b) needs it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotXaW5NCCBc5Aj3TQ9
