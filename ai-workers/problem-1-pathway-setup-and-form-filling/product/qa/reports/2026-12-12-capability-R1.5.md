# qa capability R1.5 on main 9ef2cc8e1: staff sign-in with two-step, passkeys, lock-out on leaving

Asked by: the founder, typed to Lead 3, 12 Dec 07:5x IST: "start lanes: qa for the passkey item (R1.5)". Cloud qa lane, Opus 5.5 medium (P-608). Main **9ef2cc8e1** (origin/main head at the start). The staging evidence is on deployed commit **4562b81c84**. One fresh isolated copy (qa_r15 :4471, `PLATFORM_IDENTITY=local`), live AI off, US$0.

## Verdict: **Partial, 4 of 5 clauses (was 3 of 5).** Not Works.

* **c3 "a passkey signs in on the real pool": now confirmed** on GitHub's runners against staging (Cognito pool, relying party `staging.lab.expatready.com`), server side and in a browser. Details below.
* **c4 "a removed or deactivated member is signed out of every device at the next request": still not.** Lead 98 on #6427 says it counts only when walked on staging. No staging run deactivates anyone: deploy-smoke checks 1–9 and the staging walk never do. QA-622 is still open.
* c1, c2 and c5 stay confirmed. Their local checks pass again on main's head (below).
* **New: QA-1078 (Bug · Major, suspected).** On staging, the session a passkey sign-in gives stops working after a full page load. Both green staging-walk runs say "2 step(s) did not pass": they stop on a 30-second wait in that session. The passkey was removed only by the clean-up, which signs in again with a password. A run is green because the walk is report only.

## Evidence scored (read by qa through the GitHub API)
| Evidence | Result |
|---|---|
| #6442 (deploy-smoke check 8 in its title; **check 9** in `tools/deploy-smoke.sh` on main, after SEC-1's walls took 8) | merged 11 Dec 17:09Z (6ce4e1d4) |
| #6448 (staging-walk workflow) | merged 11 Dec 14:07Z (4f14d12e) |
| deploy [48863236016](https://github.com/expat-ready/xpatready/actions/runs/48863236016), main 4562b81c84, 01:25 IST; staging job 150261026404 success, production skipped (P-988) | **Check 9 ran and was not skipped.** Its 5 lines all PASS: password and code sign-in ("the account has 1 passkey(s) before this run"); "added a passkey (ES256, attestation none, user verified) for relying party staging.lab.expatready.com from origin https://app.staging.lab.expatready.com: POST /api/platform/me/passkeys answered 201"; signed out 200; "signed in with that passkey through our passkey door (POST /api/platform/session/passkey 200) and GET /api/platform/me answers 200 (Home)"; removed (204), "1 passkey(s), as it started". The run ends "deploy-smoke: every check passed". Other lines: SKIP firm address (R1.24), SKIP walls (SEC-1, no second user), WARN case-read (check 7, see Questions). |
| staging-walk [48864694868](https://github.com/expat-ready/xpatready/actions/runs/48864694868) (01:33 IST, on 4562b81c84, job 150264742207) | Steps 1–4 PASS: signed in on our page; "My account › Profile › Add a passkey: "Passkey added.", one on the virtual authenticator, 2 in the list"; signed out; "email, then Sign in with a passkey: signed in, My account shows the account (no password, no code)". Then 2 WARNs: "QA-1075: the case list shows no case to open"; "**stopped: locator.waitFor: Timeout 30000ms exceeded**". Clean-up PASS "removed the passkey … after a new password sign-in". No page error. Summary: "2 step(s) did not pass (report only)". |
| staging-walk [48855456941](https://github.com/expat-ready/xpatready/actions/runs/48855456941) (00:41 IST, on d69a4e5ae6, job 150231948164) | Same lines, same 2 WARNs, same stop. |

c3 is confirmed on both: a passkey made on staging's Cognito pool signs in. The server half went through our own routes and the browser half through our own page, with a virtual authenticator. Neither used a password or a code.

## QA-1078: what the walk shows
`tests/check_r15_staging_walk.ts` steps 5–6, after the passkey sign-in:
* Step 5 does `p.goto('/cases')`, a full page load. The WARN "no case to open" fits two causes: the firm has no case (check 7's password session also opened none), or the session was lost.
* Step 6, `removeOurs` → `openProfile`, does `p.goto('/account')`, then waits 30 s for the passkey list (line 123). The stop comes 30.09 s after step 5's WARN, which fits that wait. The list never appeared.
* The finally block runs the same `removeOurs` in a fresh context after a **password** sign-in, and it works ("Passkey removed.").

So the same page load works in a password session but not in a passkey session. The code agrees: `api/src/platform/identity/session/cognito-passkey.ts:37` says the passkey refresh (REFRESH_TOKEN_AUTH on the Passkey client, with SECRET_HASH) is "NOT verified: which username a refresh's SECRET_HASH takes … for the staging proof to confirm". `passkey-door.ts:23-25` still says "on Cognito not yet … a reload, a new tab or the hour's end asks the person to sign in again". Lines 34-35 say part 4 added it.

Not proven: qa could not read the walk's screenshots. The artifact `staging-walk-48864694868` is served from a storage host this container's proxy refuses. The Lead or a lane with that host can read `case-list.png` and the shot at the stop. Replayable check: `studio/tests/qa/check_qa1078_staging_passkey_session.sh` (reads the newest green staging-walk run on main). Today it fails on both runs and it passes when step 6 removes the passkey in the walk's own session.

## Like a person, on an isolated copy (local stand-in), main 9ef2cc8e1
Identity code changed since qa's last local walk (c9d33d85): PF-4bp-stg2 (#6393: passkey sign-in fix, refresh takes the token's username, TOTP preference) and IJ-1 (#6409). The R1.5 checks were rerun:
| Check | Result |
|---|---|
| `check_pf4bp_passkey_page_browser` (add, sign in with a passkey, a removed or foreign passkey refused, step-up, refresh cookie, axe 1440/375) | 42/42 |
| `check_pf4bp_passkey_list_browser` | 22/22 |
| `check_pf4bs_signin_page_browser` (email, password, code door; wrong and expired codes in words) | 32/32 |
| `check_pf4bp_su_step_up_browser` (password then code in the dialog; wrong password and wrong code refused in words) | 14/14 |
| qa `tests/qa/check_qa_r1_5_passkey_profile.ts` at 400, 1024, 1440 px (keyboard, double click, reload, cross-person 404, no-session 401) | 13/13 ×3 widths, twice |
| qa `tests/qa/check_qa_r1_5_signin_walk.ts` | 24/24 twice |

No page error in any check. Headed walk: not repeated this round. The capability's own screens and checks pass as on 9 Dec, and the question was the staging proof.

## Could not test
* Staging directly: this container's proxy refuses `app.staging.lab.expatready.com`, and qa holds no staging credential. Everything on staging above is read from GitHub logs.
* The walk's screenshots (proxy refuses the artifact storage host).
* The shared demo :4400 (no demo in a cloud container); QA-13 read-only walk not done.
* c4 on staging: no run deactivates a staff member there (smoke uses one shared staff user).
* Suites, graph, c8 coverage: not rerun (records PR, no app code from qa).

## Bugs
New: **QA-1078** (Bug · Major, suspected; runtime). Narrowed: **QA-1059**. Its core claim (no passkey sign-in on the real pool) is met by run 48863236016 and walk 48864694868. What is left is its list's decoy on Cognito (shape and timing R4-1/R3-2, decoy count 4+), which no staging run probes. Unchanged: QA-622 (c4). Total: 0 Blocker · 0 Critical · 1 new Major.

## Questions for the Lead
1. **c4:** it can be confirmed only on staging. Should a deploy-smoke check (or the staging walk) deactivate a second smoke staff member and check that their live token answers 401 at the next request, then reactivate them? This needs a second user in `xr/staging/SMOKE_STAFF_TOTP`, like SEC-1's "wall" field.
2. **QA-1078:** please read the walk's screenshots for runs 48864694868 or 48855456941. A page showing the sign-in card at `/account` confirms it.
3. **The staging walk reports "green" while 2 steps did not pass.** Should a passkey-session stop fail the run (its "never fails the run yet")? Today the run's colour hides QA-1078.
4. **QA-1075 reopen rule:** it is reopened by "a red deploy-smoke check 7". Check 7 is report only and WARNs on every run ("fresh page load … 403 SIMULATED_PERSON_REFUSED"), as its design sends no header. Does that WARN count? qa has not reopened it.

## From the Lead (Lead 4 on #6509, 12 Dec 08:1x IST)
1. c4: yes. The staging walk will deactivate a second staff member, expect 401 at the next request, then reactivate them. The user comes from STAGING-SEED part 2, with follow-up row R15-C4.
2. QA-1078: the Lead's sandbox refuses the artifact host too. The proof will be a "reloaded: still signed in" step after the passkey sign-in. That step and the fix (`cognito-passkey.ts:37`) go to one runtime lane.
3. Walk colour: yes. A stop in the passkey session will fail the run, in the same lane.
4. QA-1075: check 7's WARN is by design and does not reopen it; only a FAIL line does. STAGING-SEED part 1 seeds one Sample case on the smoke firm.

## Suggestions
* Add a reload step to the staging walk right after the passkey sign-in: "reloaded: still signed in" (*Needed for the proof*, *Capability*). This makes QA-1078 a direct check.
* Give the smoke staff user's firm one Sample case, so check 7 and walk step 5 can test QA-1075 on staging (*Needed for the proof*, *Scaffolding*).
