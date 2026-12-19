Title: screens: R1.5 TEAM-RESET-TWO-STEP — an Owner or Admin resets a colleague's two-step sign-in from the Team page

<!-- HELD (brief product/night/briefs/2026-12-19-17.md): this body stays here, outside product/qa/reviews/, so the opener App
     opens no PR until the Lead's release message after Monday 21 Dec's film take. On release it is copied to
     product/qa/reviews/claude-team-reset-two-step.pr-body.md (with this comment removed) and pushed. -->

**What and why.**
A colleague who lost their phone cannot sign in. Their own Owner or Admin can now reset that person's two-step sign-in from the Team page: "Reset two-step" on an active person's panel. The door already existed (`POST /api/platform/staff/:id/reset-two-step`, PF-4b). This adds the button, the confirmation and the step-up. The button is shown only when the door would allow it: an Owner or Admin with `agent/staff:manage`, never on their own panel, an Owner's panel only to an Owner, and an active person only.

The confirmation says: their sessions end at once; they set up a new second step at their next sign-in; we email them; and confirm you checked who they are another way first. You cannot confirm without ticking "I checked who they are another way (a call or a video meeting)." It uses the same "Confirm it's you" step-up as the other Team changes (step-up.tsx), and the door's refusals show in its own words.

The local sign-in stand-in now asks for set-up after a reset, as Cognito does. Before, it went on asking for a code (pipe9's KNOWN line). `LocalSignIn` reads `LocalIdentityAdmin.isReset`, and finishing set-up clears it.

**Plan.** The brief's three Touches: `person-panel.tsx`, `staff/contract.ts` (`canResetTwoStep`, `RESET_TWO_STEP` words), and the tests. Also needed: the stand-in fix in `sign-in.ts`, `provider.ts` and `platform-staff-read.ts`, so the browser check can prove "the next sign-in asks to set up two-step again" on a local copy. No migration. No permission of the app's role changed. No new door.

**Checks and results** (each command and its exit code):
* `zsh tools/isolated.sh trst 4733 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx tests/check_team_reset_two_step_browser.ts 4733 xr_studio_trst`: 10/10, exit 0.
* Fixed 19 Dec, found by the local `fast` steps: the check's last line was `process.exit(summary() ? 0 : 1)`, and `summary()` counts failures, so it exited 1 on 10/10 and would have exited 0 on a failure. It is now `summary() ? 1 : 0`. RT1's fixed 400 ms pause (the flaky guard) is now a wait for the on-screen refusal, which is shown in the same handler that would send. `COPY_PREFIX=resetfix bash product/tools/run-suites.sh --only "check_team_reset_two_step_browser.ts check_pipe9_two_step.ts"`: PASS 10/10 and PASS 16/16, exit 0.
  * RT1: the Owner opens an active colleague and clicks "Reset two-step"; the dialog's words are checked; fail case: confirming without the tick says "Tick that you checked who they are first." and sends nothing.
  * RT2: the first send is refused for an old sign-in, and "Confirm it's you" names the reset. After Sign in again: the toast shows; the colleague's token is refused (401); one `platform.staff.two_step_reset` line; one transactional mail. Fail case: before Sign in again, nothing changed.
  * RT3: the colleague set up two-step first, with otplib's code from the key shown. After the reset, their next sign-in on the sign-in page shows the key and "Finish set-up". Before the reset it asked for a code only.
  * RT3b (break m1): a code-step sign-in begun before the reset cannot finish after it: 401 `ATTEMPT_EXPIRED`, no token.
  * RT3c (review Nit 1): finishing set-up again clears the reset, and the sign-in after it asks for a code only.
  * RT4: a Case Officer has no button (Team is refused to them), and the door answers 403. An Admin has no button on an Owner's panel (403 at the door) or on their own panel, and has it on a Case Officer's.
  * RT5: axe-core WCAG 2.2 A/AA finds no serious or critical violation with the dialog open at 1440 and 375. No page error.
  * RT6 (break m3): three clicks fired in one instant send one reset: one request, one audit line.
* With the button removed (`false && canResetTwoStep`), the same check gives 2/3, exit 1: it stops at `[data-reset-two-step]`.
* `tsx tests/check_pipe9_two_step.ts 4615 xr_studio_pipe9_two_step`: 16/16, exit 0. Its KNOWN line now reads "after the reset, the next sign-in asks for set-up, and the old authenticator still finishes that set-up on the local stand-in, which shows the same key again (Cognito issues a new one)".
* `tsx tests/check_pf4b_session_reads.ts 4542` (PLATFORM_SAMPLE_SEED=on): 57 passed, exit 0.
* In-process: pf4br_refresh 76, pf4bp_passkey_manage 42, pf19r_senders 27, pf4bc_cognito_admin 58, pf4bs_sign_in 107, pf4bs_2s_account_two_step 7, pf4bs_callback 35, qa1420_change_password 38. All exit 0, 0 failed.
* `npm run -s typecheck`: PASS, no new type errors (15 known).
* `tsx tests/probe_pf4bs_rst_fake.ts` (prints only; see the Question).

Mutation: the reset button removed from the person panel -> tests/check_team_reset_two_step_browser.ts fails (exit 1)
Mutation: LocalSignIn ignores the reset (`wasReset` not read) -> tests/check_team_reset_two_step_browser.ts RT3 fails (exit 1)
Mutation: the code step's reset check removed (sign-in.ts) and the one-send guard removed (person-panel.tsx `sending`) -> tests/check_team_reset_two_step_browser.ts RT3b and RT6 fail, 8/10 (exit 1)

**Before and after:** before, the panel's Access section had Sign out everywhere and Deactivate; now it also has "Reset two-step" with a confirmation dialog. Screenshots: run the check with `HEADED=1`.

**On the demo:** Team (as the Sample Owner) → open Case officer (Sample) → Reset two-step → tick → Reset.

**Cost:** US$0. No model call; live AI off.

**Risk:** low to medium. The door is unchanged and already tested (pf4b, pipe9). The button follows the door's rules, and the door re-checks them. The stand-in change affects only local copies.

**How to revert:** revert this PR.

**Explainer**
What changed: Owners and Admins get a "Reset two-step" button on a colleague's Team panel; the local sign-in stand-in now asks for set-up again after a reset.
Why: a person who lost their phone is locked out; R1.5 has their own Owner or Admin reset it, after checking who is asking.
What could break: a reset on the live Cognito pool may still read "On" (Question 1); nothing else changes who may do what.

**Questions** (each with your recommendation):
1. **For the tech lead (BACKLOG PF-4bs-rst, still open):** does a reset on the live pool clear the verified authenticator? After `AdminSetUserMFAPreference {SoftwareTokenMfaSettings: {Enabled: false}}`, the real pool may still list `SOFTWARE_TOKEN` in `ConfiguredUserAuthFactors`. Then `twoStep` (which also counts `ConfiguredUserAuthFactors`) would read "TOTP", and /account and the panel would say two-step is on after a reset.
   * What the fake pool shows (`tests/probe_pf4bs_rst_fake.ts`): for a person verified at a first sign-in (`enrolAtSignIn`, the state a real staff member is in) and for one activated by a preference call, `twoStep` is TOTP before the reset and null after it. The reset sent `{"SoftwareTokenMfaSettings":{"Enabled":false,"PreferredMfa":false}}`.
   * That null comes only from the fake's own rule (fake-cognito.ts: `Enabled: false` sets `totp = false`, which drops `SOFTWARE_TOKEN`). It is not a captured pool answer, so the fake proves nothing about the live pool.
   * Recommendation: leave this PR's button as is (the door and its reset are unchanged), keep PF-4bs-rst open, and prove it on staging with one walk (reset a Sample account, then read AdminGetUserAuthFactors) before R1.5 is called done. I changed no permission of the app's role.
2. **A suspended person (break m2):** the door allows resetting a Suspended person; it refuses only a deactivated one (service.ts:295). The button, by the brief's "an active person's panel", shows for active people only. Recommendation: keep the button for active people only and leave the door as it is (an Admin may still reset a suspended person through the door, which does no harm: their sessions end and they must set up again). Tell me if the door should refuse Suspended too.
3. **The key the stand-in shows after a reset** is the same as before, because it is derived from the staff id. Cognito issues a new one. Recommendation: leave it; it is local only.

**Review rounds.**
* Round 1 on `fb8819dd011065774fd34a0fd97cc8a295038332`:
  * Fresh reviewer: Approve, with 3 Nits and 1 pre-existing item (`review.md`).
  * Breaker (permissions): Pass, with 3 minor findings (`break-report.md`). Every role, owner, own, cross-firm, stale step-up and button-versus-door case held.
* Fixed in the next commit:
  * Nit 1: RT3c added.
  * Nit 2 and m2: the comment reworded; Question 2 added.
  * Nit 3: pipe9's KNOWN wording corrected.
  * m1: the stand-in's code step refuses an attempt begun before a reset; RT3b added.
  * m3: a one-send guard in the dialog; RT6 added.
  * Also: ticking the box clears the "Tick that you checked…" error.
* Round 2 on `c8b5aa891869ddbc8026078be5dd8ab3f5258fe2`, diff only:
  * Fresh reviewer: `Reviewer: Approve c8b5aa891869ddbc8026078be5dd8ab3f5258fe2`, with 1 optional Nit: no test asserts that ticking clears the tick-first error.
  * Breaker: `Breaker: Pass c8b5aa891869ddbc8026078be5dd8ab3f5258fe2`. Both fixes hold, every round-1 permission result holds, and the dialog's one-send guard never gets stuck (after a failure, a 409, a cancel or a step-up).
* Not fixed, local stand-in only, logged for a later row:
  * Break m4: once the person finishes set-up again, a code-step attempt begun before the reset works again within its 15 minutes. The stand-in checks "reset now", not "reset after the attempt began", as the passkey door does. It needs the password and the authenticator, which the stand-in's same key already lets through (Question 3).
  * A sign-in through a set-password link clears a reset with no set-up (service.ts:202, pre-existing).
  * The local test door `/session/local` lets a reset person in.

**Done when:** a browser check resets a colleague by clicks and the next sign-in asks to set up two-step again (RT1 to RT3); a Case Officer sees no button and the door refuses them (RT4); the check fails with the button removed; axe passes (RT5); a fresh reviewer and a breaker (permissions) pass; the Lead reads the whole diff.

Duplicate check: no open PR touches person-panel.tsx or staff/contract.ts. #7588 (social sign-in api) touches `sign-in.ts` and `platform-staff-read.ts`, in other lines (imports, `KeptSession`, the social providers); no clash with `signInFrom`'s arguments or `LocalSignIn`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiReYkvzRvXJM2YhcYc
