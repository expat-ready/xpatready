# qa capability retest W3-1: Major bugs QA-1077, QA-1078, QA-1059, QA-1074 (13 Dec 2026)

**Run:** `/qa capability retest`, started by Founder desk 2 for the founder's "Major bugs to 0" (13 Dec). Branch `claude/qa-retest-major-1213`.
**Commit:** tested on main 1ddfa8c570. Main's head at write-up is 728e4decd6. The 6 commits between them change no file under `studio/api`, `studio/web`, `studio/tests` or `studio/prisma` (`git diff --stat`), so every result here holds for head.
**Copies:** fresh isolated copies on :4470-:4474 plus walk.mjs's own `j42` :4442. Each was started and stopped in the same command, with live AI off, US$0. :4400 was never touched.
**Duplicate check:** no open PR and no branch names QA-1077, QA-1078, QA-1059 or QA-1074.

## Verdict
3 of the 4 Majors are fixed and closed. QA-1059 stays open: its last part needs staging, which this container cannot reach. One new Minor (QA-1086) is split from a side note in QA-1077.
**Major bugs closed: 3. Open from this set: 1 (QA-1059, needs staging). New: QA-1086 (Bug · Minor).**

| Bug | Verdict | Proving run (exit code) |
|---|---|---|
| QA-1074 booking manage page: times under the sticky bar | **Closed** | `walk.mjs j_42` ×2, both started after 23:17 Toronto time (the hour the nightly went red): 33/0 exit 0, and 33/0 exit 0. `check_fo3w_manage_browser.ts` 52/52 exit 0 |
| QA-1077 a sign-up firm's case stops the demo reset | **Closed** | qa replay p5 18/0 exit 0; `check_qa1077_demo_reset_signup.ts` demo 22/22 exit 0; `check_qa1077_reset_off_demo.ts` 6/6 exit 0 |
| QA-1078 passkey session lost on a page load (staging) | **Closed** | staging-walk [49064158368](https://github.com/expat-ready/xpatready/actions/runs/49064158368) on main 96c929c9be; `check_qa1078_staging_passkey_session.sh` 3 PASS exit 0 |
| QA-1059 passkey on the real pool: the decoy on Cognito | **Open: not retested, needs staging** | core still met on staging walk 49064158368, step 4 PASS; decoy probe: no run makes it |

## QA-1074 (fix #6568, merged as 5cb52af492; #6574 closed unmerged)
* Walk 1 started at 23:17:50 Toronto time and ran 749 s: 33 PASS, 0 FAIL, exit 0. Output: "PASS  J-42 W2 choose a new time: axe finds no WCAG A/AA violation — []". The bug's evidence was 32/1 `target-size: 1` at this hour.
* Walk 2 started about 23:31 Toronto time: 33 PASS, 0 FAIL, exit 0, W2 axe "[]" again.
* The step shot `010-…-axe…-p3.png` shows "Choose a new time": the times sit in a bordered box that scrolls on its own, and "Move to this time" / "Back" sit under the box. No time is under the bar.
* `check_fo3w_manage_browser.ts 4473 xr_studio_qa_fo3wm` gave 52/52, exit 0. It includes the 360 px geometry check over eight scrolls ("no time sits under the Move bar") and axe target-size at each scroll.
* **Not done:** BACKLOG row QA1074-SLOTS also asks that j_42 take its day from a fixed clock. j_42 still runs on the real clock (its header says "The real clock, no seam"). It now passes at the hour that used to fail, so the bug is closed; whether the fixed-clock half stays a row is the Lead's call (question 2).

## QA-1077 (fix #6521, merged as 78ad53a446)
* **First run:** the old p5 gave 17/1, exit 1. Demo › Reset answered 201 with `signup_firms_cleared` [{cases: 2}], and the firm's cases left were 0. The one FAIL was "the firm left: 1": Lead 3's Done-when on #6501 asked for the firm to be removed.
* **Lead 4's ruling:** on #6521 (12 Dec 03:02Z) Lead 4 agreed to clear the cases and keep the platform firm. The database refuses deleting a firm that has insert-only terms acceptances and audit rows, and the ruling says it supersedes Lead 3. qa's p5 is updated to that ruling: it now expects the cases gone and the firm kept (`tests/qa/check_qa_6464_ij2_after_merge.ts`, this PR).
* **Rerun, three fresh copies in parallel (PLATFORM_IDENTITY=local, AI_LIVE=off):**
  * p5 on qa_1077a :4470: 18/0, exit 0.
  * `check_qa1077_demo_reset_signup.ts … demo` on qa_1077d :4471: 22/22, exit 0. All three resets clear the cases, another non-Sample firm still gets 409, and each sign-up firm's audit chain stays whole.
  * `check_qa1077_reset_off_demo.ts` on qa_1077r :4472: 6/6, exit 0. Off the demo, all three resets refuse 409 and the case stays.
* **Side note in the row:** "csw3 DW7 fails after ij2 on one copy". It still fails. On qa_dw7 :4474 (PLATFORM_SYSTEM_IDENTITY=local), `check_ij2_firm_from_platform.ts` gave 32/32 exit 0. `check_csw3_firm_scope.ts` on the same copy then gave 164/165, exit 1: "FAIL  CS-W3 DW7 fail: the count reads past the walls only as a count: the lookup is the one definer function, and xr_app alone sees no fixture case". This is test order, not product behaviour. It is now **QA-1086 (Bug · Minor)**.

## QA-1078 (fix #6520, merged as 070c4e03d7)
* `bash studio/tests/qa/check_qa1078_staging_passkey_session.sh` picked the newest green staging-walk on main, run 49064158368 (job 150922758003, main 96c929c9be, which contains 070c4e03d7). It gave 3 PASS, exit 0: a passkey signs in on staging (step 4); the walk did not stop; the passkey-signed-in session removed its passkey after a page load.
* The walk's own lines include "PASS  walk: reloaded: still signed in after a full page load of the passkey session (refresh answered: 200)". This is the reload step Lead 4 asked for on #6509.
* Local suites: `check_qa1078_passkey_refresh.ts` 2/2, `check_qa1078_join_kept.ts` 10/10 and `check_pf4bp_passkey_manage.ts` 42/42, each exit 0.
* The same walk has a report-only WARN that is not this bug: "QA-1075: the case list shows no case to open for the smoke staff user's firm".

## QA-1059 (still open: not retested, needs staging)
* #6552 (PF-4bp-lim: a Cognito sign-in made around our sign-in page is refused on its first API call) is a different clause and probes no decoy.
* The core is still met: staging walk 49064158368 logs "PASS  walk: email, then Sign in with a passkey: signed in, My account shows the account (no password, no code)".
* The open part is the decoy on the real pool: shape, refusal timing, and decoy count 4 or more. No run probes it. `tools/deploy-smoke.sh` check 9 (`tools/passkey-smoke.mjs`) and `check_r15_staging_walk.ts` call `POST /api/platform/session/passkey/start` only for the smoke user, who has a passkey.
* **Exact step needed on staging:** POST `session/passkey/start` with the smoke user's email and with 4 or more unknown Sample emails. Compare the option keys, `timeout` (the fake's 180000), `rpId`, `userVerification` and `allowCredentials` shape, and each answer time.
* Locally the decoy holds: `check_qa1060_passkey_decoy_shape.ts` 15/15 and `check_pf4bp_passkey_manage.ts` 42/42, each exit 0. This container cannot reach staging.

## Not tested
* QA-1059's decoy on Cognito (needs staging, above).
* A headed walk: there is no display in the cloud container. The recorded j_42 walk (156 step shots, 8 traces) stands in for it.
* 400, 1024 and 1440 px for QA-1074: j_42 runs at 1440 and the fo3w check at 360. That is the bug's own scope, and no width was added.

## Questions for the Lead
1. QA-1059: should the decoy probe on Cognito become a runtime row (a deploy-smoke check that calls `session/passkey/start` for 4 or more unknown emails and compares the answers with the real one)? Can QA-1059 drop to Minor until then? Its user-facing clause has been met since 12 Dec, and what is left is an account-enumeration hardening check.
2. QA1074-SLOTS: the bug is closed on main (#6568). The row's other half ("j_42 takes its day from the walk's fixed clock") is not done. Should the row be retired, or kept for that half only?

## Suggestions
* QA-1086: let DW7 count only its own fixture firm, or run on its own copy. *Later* · *Scaffolding*.
