# qa capability R1.5 — 7 Dec 2026 (Q-5)

Started by Founder desk 3 for Lead 50. Cloud qa lane, Opus 5.5 medium. main **735c64b6d614b5c8f162fcc69e82a5b3609eea2c**. Fresh isolated copies (PLATFORM_IDENTITY=local), live AI off, US$0, no priced button. :4400 not touched.

## Verdict
**Partial, 4 of 5 clauses (c3 "a passkey signs in on the real pool" not). No verdict of Works (P-606): parts missing PF-4bp part 3.**
Not Works also because no walk of R1.5 has run on main's head on GitHub's runners yet (P-339): a lane may not start a workflow (hook P-911); the dispatch is staged for the Lead (below).

## Parts on main
* PF-4bp part 2 (#5587, merged 7 Dec 03:10 UTC): staff pools' Passkey app client in CDK; `PasskeyPort` (LocalPasskeys stand-in, CognitoPasskeys) with one contract. No HTTP door and no screen uses it yet: `grep -ri passkey web/src` finds nothing; no controller route names a passkey.
* PF-4br part 2 (#5530, merged 7 Dec 09:31 UTC): token in memory, refresh cookie, refresh across tabs; Cognito refresh token 10 years.
* Missing: **PF-4bp part 3** (concept `screens/PF-4bp/concept.md` §8: "3 page (button, Profile row, browser suite)") — "Sign in with a passkey" on the sign-in card and My account › Profile › Passkeys › Add a passkey. Not on main, no open PR (open PR list read 7 Dec ~10:0x UTC).

## Runs on 735c64b6d (local, this container; supporting, not P-339 evidence)
| Check | Result |
|---|---|
| `tests/journeys/j_5.ts` (W1-W4, DW1 lock-out at next request, DW2 second step required) on isolated qa5 :4471 | 28/28, twice |
| `tests/qa/check_qa_r1_5_signin_walk.ts` (wrong code, expired code, repeated wrong tries in words) on qa5b :4472 | 24/24, twice |
| `tests/check_pf4br_web_refresh.ts` (PF-4br part 2, web) on fresh qa5b :4472 and fresh qa5c :4473 | 40/40 on each fresh copy |
| `tests/check_pf4bp_passkey_port.ts` (PasskeyPort contract, local stand-in and Cognito on recorded fake; fail: another relying party refused) | 39/39, twice |

Note: `check_pf4br_web_refresh.ts` run a second time on the **same** copy stops at `signInOnCard` waiting for `[data-set-up-key]` (the person already has an authenticator, so the first-time set-up does not appear): a check repeatability limit, not a product fault; its header says a fresh copy. Suggestion below.

## Clauses (qa/clauses.tsv)
1. Sign-in only with the second step — confirmed (6 Dec, 5b02ea8fa); re-run green today (j_5 DW2).
2. Wrong code, expired code, repeated wrong tries refused in words — confirmed (6 Dec); re-run green today (24/24).
3. A passkey signs in on the real pool — **not**: no screen or door offers a passkey (PF-4bp part 3 missing). The port's contract passes on the local stand-in and on the recorded fake Cognito, which is not a walk by screens and not the real pool. The real-pool half waits on a staging deploy with the Passkey client (founder's yes for the staging proof, concept §8) and PF-33.
4. Removed or deactivated member signed out at the next request — confirmed (6 Dec); re-run green today (j_5 W3, DW1).
5. Walked by screens — confirmed (6 Dec); re-run green today (j_5 W1-W4).

The set-password clause the brief mentions (PF-4bs part 4 on the staging Cognito pool) is not a clause of this row; its staging half stays with R1.1's signed-in smoke (PF-8cs).

## Bugs
No new bug. Open, unchanged: QA-623 (Minor), QA-832 (Minor), QA-840 (Minor). **QA-643** (Major, "Cognito pools have no passkey setting"): #5587 adds the staff pools' Passkey client and the CDK check (`deploy/cdk/lib/service-checks.ts` passkeyFindings); left open until a passkey signs in on the deployed pool.

## Could not test
* Any walk on GitHub's runners (P-911: lanes cannot dispatch). Asked of the Lead in the PR comments file.
* Passkeys by screens (not built). The real Cognito pool (no AWS call, US$0).

## Questions for the Lead
1. Please dispatch on `main`: walks.yml `journeys=j_5`, and nightly.yml `capabilities=R1.5 data=six`; their run ids go in the row's evidence (c1, c2, c4, c5 re-confirmed on GitHub's runners). c3 still stays not.
2. PF-4bp part 3 (page) has no lane and no PR: shape it into a builder brief? It is the last part of R1.5 before its real-pool proof.

## Suggestions
* Make `check_pf4br_web_refresh.ts` repeatable on a kept copy (use a fresh email each run, as j_5 does) — *Later*, *Scaffolding*.
* PF-4bp part 3 — *Needed for the proof*, *Capability*.
