# qa capability R1.5 on main c084c48b8 — staff sign-in with two-step, passkeys, lock-out on leaving

Asked by: the founder's typed "go", 9 Dec 21:3x IST (one qa lane per built row waiting only on qa: R1.3, R1.5, R1.52, R1.1; P-880). Cloud qa lane, Opus 5.5 medium. Main **c084c48b8** (origin/main head at the start). Fresh isolated copies (:4471–4474, `PLATFORM_IDENTITY=local`), live AI off, US$0. Reports to the current Lead (Lead 88 by `current-lead.sh` at 21:33 IST; the message that started this lane named Lead 87).

## Verdict: **Partial, 4 of 5 clauses — unchanged.** Not Works.

c1, c2, c4, c5 hold on main's head, headed and headless, twice. **c3 ("a passkey signs in on the real pool") is still not confirmed**: no passkey sign-in on the Cognito pool has been made or recorded since `2026-12-09-capability-R1.5-c3-staging.md`; the one step left is the founder's own device step on staging (QA-1059). This cloud lane cannot reach staging at all (see "Could not test").

## What changed since the last walk (61972a74c → c084c48b8)
`git diff --stat` on `prototype/studio`: no change to `api/src/platform/identity/` (sign-in door, passkey door, sessions, refresh). Touched nearby: `web/src/modules/platform/staff/invite-panel.tsx` (3 lines), `licences-page.tsx` (5), `deploy/cdk/lib/service.ts` (+27, the SES sender, #5684), CDK tests (`passkey-client.test.ts`, `sign-in-task.test.ts`, 2 lines each). So this round re-proves the merged behaviour on the newer head; it cannot move c3.

## Like a person (headed, then headless)
| Walk / check | Copy | Result |
|---|---|---|
| j_5 **headed** (visible Chromium under xvfb, slowed): Owner signs in → invite a Case Officer → invitee accepts from the demo inbox → second device ends the first ("Signed in elsewhere") → Sign out everywhere → deactivate (next click = sign-in card; sign-in refused in words) → reactivate with the same role → ends at R1.6's first step (Person panel roles); W5: set-up with key as text, 5 wrong codes (each refused in words, 5th back to password step), 4-minute-old code refused, current code signs in; 6 wrong passwords one neutral answer, right password while slowed same words, another address still reaches the code step | qa_r15d :4474 | **41/41** |
| j_5 headless, twice | qa_r15a :4471 | **41/41, 41/41** |
| `check_pf4bp_passkey_page_browser` (Profile › Passkeys add/remove, sign-in card's "Sign in with a passkey", removed one refused) | qa_r15b :4472 | 42/42 twice |
| `check_pf4bp_passkey_list_browser` | qa_r15b | 22/22 twice |
| `check_pf4bs_signin_page_browser` (email, password, code door) | qa_r15b | 32/32 twice |
| qa's `tests/qa/check_qa_r1_5_signin_walk.ts` | qa_r15b | 24/24 twice |
| qa's `tests/qa/check_qa_r1_5_passkey_profile.ts` at 400, 1024, 1440 px (keyboard, double click, reload, cross-person 404, no-session 401) | qa_r15b | 13/13 ×3 widths, twice |
| `check_pf4b_session_reads` (sample seed on) | qa_r15c :4473 | 57/57 twice (the `audit_write_failed` log lines are the check's own forced failure, line 116) |

Axe: every j_5 decision point (sign-in card, Signed in elsewhere, Person panel, refused sign-in, wrong code, repeated wrong passwords) — no WCAG A/AA violation. No page error in the browser.

## Underneath
* j_5 DW1: the deactivated person's unexpired token 200 → 401 `STAFF_NOT_ACTIVE` at the next request; one audit line in its transaction (ACTIVE → DEACTIVATED, by the Owner); a revocation row ends every session; after reactivation the old token stays dead.
* j_5 DW2: the sign-in door without the second step answers 401 `TWO_STEP_REQUIRED`, text `"true"` 422 naming `secondStep`, no token; the control gives a working token.
* W5: refused codes leave `platform.staff.sign_in_refused` audit lines.
* **QA-1060 still present by reading** (`api/src/platform/identity/session/passkey-door.ts:134`): the decoy's shape is `this.shape` (learned from the last real start, in memory per task) or a default that carries `rpId` only if the port has one; `cognito-passkey.ts` has no `rpId` field, so on a fresh Cognito task the decoy still lacks `rpId` and uses `timeout: 300000`. No fix merged; row stays open, still "suspected" until one real start's keys are read.
* Suites: R1.5's own checks above only; the full `run-suites.sh` not rerun (no identity code changed). Coverage (c8): not run this round (identity code unchanged since the 6 Dec figures). Graph: not run (records-only PR).
* GitHub: the walks run on main's head ([48342214503](https://github.com/expat-ready/xpatready/actions/runs/48342214503)) planned **no** journey (push to main skips the walk jobs), so the GitHub proof of c1, c2, c4, c5 remains j_5 41/41 on run [48155112596](https://github.com/expat-ready/xpatready/actions/runs/48155112596) (main 116570148). A cloud lane does not dispatch walks (P-911).

## Could not test
* **Staging** (`app.staging.lab.expatready.com`): this container's network refuses it — `curl: (56) CONNECT tunnel failed, response 403` at the agent proxy. No staging read this round.
* **Shared demo :4400**: not running in a cloud container (no answer on :4400); QA-13's read-only walk not done.
* **c3 itself**: a passkey sign-in is the person's own device and account; qa never signs in as a staff member on staging.

## Bugs
No new finding. Open and unchanged: **QA-1059** (Gap · Major, c3 not proven on the real pool), **QA-1060** (Bug · Major suspected, decoy shape), Minors QA-623, QA-832, QA-840 (not re-scored here). 0 Blocker · 0 Critical · 0 new.

## Questions for the Lead
1. The founder's 5-minute device step on staging (Profile › Passkeys › Add, sign out, **Sign in with a passkey**; steps in `2026-12-09-capability-R1.5-c3-staging.md`) is still the only thing between R1.5 and Works. Book it through the desk, with a Mac qa lane (which can reach staging) reading the audit lines `platform.staff.passkey_added` / `passkey_sign_in` and one real start's option keys for QA-1060? Recommendation: yes, one sitting.
2. Dispatch `walks.yml -f journeys="j_5"` on c084c48b8 so the clause evidence is on main's head on GitHub? Recommendation: only together with the c3 sitting (nothing in identity changed; the 116570148 run still stands).

## Suggestions
* Let the cloud qa environment reach `app.staging.lab.expatready.com` read-only (an allowed host), so cloud lanes can do the staging reads — *Needed for the proof*, *Scaffolding*; founder's call (a network widening).
* Carried: `/api/health` should report the image's commit (staging says `sha: "unknown"`) — *Needed for the proof*, *Scaffolding*.
