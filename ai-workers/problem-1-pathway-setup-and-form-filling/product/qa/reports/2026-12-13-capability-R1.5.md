# qa capability R1.5: staff sign-in, two-step, passkeys, lock-out on leaving (13 Dec 2026)

**Run:** `/qa capability R1.5`, started by Founder desk 2 on Lead 2's word. Branch `claude/qa-capability-r15-1213`. Cloud qa, Opus 5.5 medium, live AI off, US$0.
**Commit:** main c3c1ea62d. Staging serves 96c929c9be (deploy 49063482581, 03:49Z). Since then main changed nothing that staging has to redeploy for R1.5.
**Copies:** fresh isolated copies on :4470-:4474 (PLATFORM_IDENTITY=local) plus walk.mjs's own copy for j_5. Each was started and stopped in the same command. :4400 was never touched.
**Duplicate check:** there is no open PR or branch for qa capability R1.5. `claude/qa-r15` is #2762, closed 21 Nov.

## Verdict
**Partial, 4 of 5 clauses (unchanged).** c1, c2, c3 and c5 are confirmed. **c4 is still not confirmed**, and it is the only clause missing:
* **On staging:** no run deactivates a staff member. Lead 4 on #6509 ruled that the staging walk does this (row R15-C4). That row was never written, and the wall user from STAGING-SEED part 2 cannot do the job (see QA-1090, new). **Closes it:** R15-C4, a step in the staging walk, then a green staging-walk run on main.
* **On local copies:** QA-622 still reproduces. **Closes it:** IJ-3, PR #6564 (approved, in the merge queue, not merged at write-up).

Bugs: **0 Blocker · 0 Critical · 1 Major (QA-1090, new Gap) · 0 Minor.** QA-1078 is fixed on staging. The retest lane closes it in #6751; this run confirms that independently (below).

## Clauses: proving run, command, exit code
| # | Clause | Result | Proof |
|---|---|---|---|
| 1 | Sign-in only with the second step | confirmed | **Staging:** deploy [49063482581](https://github.com/expat-ready/xpatready/actions/runs/49063482581) job 150920912198, check 6: "PASS signed-in: the smoke staff user signed in through our own sign-in page (password, then authenticator code) and GET /api/platform/me answers 200". The job succeeded. **Local:** `node studio/tests/journeys/walk.mjs j_5` gave 41 PASS, 0 FAIL, exit 0, twice. That includes DW2: without a second step the door answers 401 TWO_STEP_REQUIRED. |
| 2 | A wrong code, an expired code and repeated wrong tries are refused in words | confirmed | **Local:** j_5 W5 inside the 41/0 above, twice, exit 0. `tsx studio/tests/check_pf4bs_signin_page_browser.ts 4471 xr_studio_qa_r15b` gave 32/32, exit 0. `tsx studio/tests/qa/check_qa_r1_5_signin_walk.ts 4472 xr_studio_qa_r15c` gave 24/24, exit 0. The GitHub proof is still j_5 run 48155112596. The wrong-code steps are not on staging: the smoke user's code is right by design. |
| 3 | A passkey signs in on the real pool | confirmed | **Staging (Cognito):** the same deploy job, check 9: all 5 lines PASS (added for RP staging.lab.expatready.com 201, signed out, "signed in with that passkey through our passkey door (POST …/session/passkey 200) and GET /api/platform/me answers 200", removed 204). Staging-walk [49064158368](https://github.com/expat-ready/xpatready/actions/runs/49064158368) job 150922758003 (success): "PASS walk: email, then Sign in with a passkey: signed in" and "PASS walk: reloaded: still signed in after a full page load of the passkey session (refresh answered: 200)". `bash studio/tests/qa/check_qa1078_staging_passkey_session.sh 49064158368` gave 3 PASS, exit 0. **Local:** passkey page 42/42, passkey list 22/22, and qa passkey profile 13/13 at 400, 1024 and 1440 px, each exit 0. |
| 4 | A removed or deactivated member is signed out of every device at the next request | **not** | **Staging:** `bash studio/tests/qa/check_qa1090_staging_deactivation.sh` exit 1: "FAIL QA-1090: no staging run deactivates a staff member…". What staging does show is only related context: check 6 "signed out … the same token then answers 401", and check 7 "as a fresh page load … 403 SIMULATED_PERSON_REFUSED". **Local:** `tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa_6409_ij1_after_merge.ts 4473 xr_studio_qa_r15d` gave 28 PASS, 3 FAIL, exit 1. The 3 FAILs are QA-622 (d), as on 11 Dec: after deactivation, case reads with x-actor user-O answer 200 (with no reload, after a reload, and with the old session). Its "d fail (off local, by the door) … 403 SIMULATED_PERSON_REFUSED" passes. |
| 5 | Walked by screens once a sign-in screen exists | confirmed | j_5 by screens (W1-W5), twice, as above. The staging walk drives the real sign-in card and Profile in Chromium (49064158368). |

## The wall user and R1.5
The founder's message said R1.5's staging proof was waiting on the wall user. That holds for one part. Lead 4 (#6509) said c4's second staff member would "come from STAGING-SEED part 2", and the wall-user job is that part. Run [49068944051](https://github.com/expat-ready/xpatready/actions/runs/49068944051) on main c3c1ea62 is green (job 150937759722, 5 PASS: invited, password set, authenticator set up through our doors, secret field written, fresh sign-in with /me 200).

That user cannot serve c4:
* It is **sample-demo's first and only Owner**. `service.ts:391` refuses to deactivate the only active Owner.
* It belongs to a **different firm** from the smoke user, so the smoke user cannot deactivate it either.
* It is **check 8's sign-in for SEC-1**. Deactivation is a new hire on reactivation (PF-117), so deactivating it would break that check.

No staging deploy has run since the wall-user job, so deploy-smoke check 8 (the walls) has not used it yet. That is SEC-1 / R1.4 business, not R1.5's.

## What main already does (by reading; walked locally only through the door function)
* Deactivation writes a `platform_session_revocation` row with reason "deactivated" (`service.ts:398`). The token then answers 401 on `/api/platform/*` at the next request (j_5 DW1, local, PASS).
* Off Local, every `/api/runtime/*` route needs a live staff session, otherwise 403 SIMULATED_PERSON_REFUSED (`features/case-firm-door.ts:175`). Live on staging: check 7.

So c4 is expected to pass on staging once the walk step exists. That is a prediction, not a result, and the clause stays **not** until a run shows it.

## QA-1078 (independent confirmation of the retest lane's close, #6751)
The fix #6520 is in 96c929c9be. Walk 49064158368 logs the reload step PASS and "removed the passkey this walk added (Profile › Remove …)". The check above gives 3 PASS, exit 0. These records leave QA-1078's row to #6751 so the two PRs do not conflict.

## Bugs
* **QA-1090 (new, Gap · Major, runtime):** no staging run deactivates a staff member, and the R15-C4 row was never written. Check: `tests/qa/check_qa1090_staging_deactivation.sh`, which fails today. Details are in `qa/BUGS.md`.
* QA-622 (open, Major): reproduces on local copies. Fix: IJ-3 #6564.
* QA-1059 (open): the decoy on Cognito is not probed by any run. This report leaves it to #6751's question 1.

## Not tested
* **c4 on staging: not tested, needs staging.** This container cannot reach staging (the proxy refuses the host), and it holds no staging credential. The step is written word for word under Questions for the tech lead.
* A headed walk: the cloud container has no display. j_5's recorded step shots stand in for it.
* Coverage (c8) and graph: not rerun. Identity code changed since 12 Dec only in `licensed.ts`, `service.ts` (licence), `refresh.ts` and `cognito-passkey.ts` (QA-1078's fix), and the suites above cover those paths.

## Questions for the tech lead
1. **R15-C4 (needs a row, then a staging run): not tested, needs staging.** Exact step: in `tools/staging-wall-user.sh`'s pattern, seed a third staging user, a non-Owner member of the **smoke user's own firm** (secret field `xr/staging/SMOKE_STAFF_TOTP` › `leaver`). In `tests/check_r15_staging_walk.ts`, after the passkey steps:
   * (a) sign the leaver in (password, code) in a second browser context and keep it open;
   * (b) as the smoke user, Team › the leaver › Deactivate with a reason (`POST /api/platform/staff/:id/deactivate` 200);
   * (c) the leaver's next click shows the sign-in card, their kept token answers 401 on `GET /api/platform/me`, and a case read with their `x-staff-session` is refused (403 SIMULATED_PERSON_REFUSED, or 401 SESSION_ENDED after IJ-3);
   * (d) Reactivate, then re-seed their password and authenticator so the next run starts the same way.

   Print each as a `PASS  walk: deactivated: …` line (`check_qa1090_staging_deactivation.sh` reads "deactivat" and "401"). Then the desk runs staging-walk on main. Who shapes R15-C4, and may QA-1090 hold R1.5 at Partial until that run is green?
2. Does the smoke user hold `agent/staff:manage` on its firm? Step (b) needs it. Its role is not in the repository.

## Suggestions
* R15-C4 as above. *Needed for the proof* · *Capability*.
* Once IJ-3 merges, rerun `check_qa_6409_ij1_after_merge.ts`. Its (d) should turn green, which closes QA-622 on local copies. *Needed for the proof* · *Capability*.
