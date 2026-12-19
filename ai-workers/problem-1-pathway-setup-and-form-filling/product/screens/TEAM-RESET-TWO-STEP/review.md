# Review: TEAM-RESET-TWO-STEP (R1.5, Release 1 capability: an Owner or Admin resets a colleague's two-step sign-in)

Reviewer: a fresh context, round 1, head `fb8819dd011065774fd34a0fd97cc8a295038332` (branch claude/team-reset-two-step).
Diff read: `git diff origin/main...fb8819dd01` (origin/main c01ce8b87e). Brief: `night/briefs/2026-12-19-17.md` (on lead/2026-12-18-l21b).
PR body (held): `screens/TEAM-RESET-TWO-STEP/pr-body.held.md`. This item has no concept.md, so the brief's Build and Done-when lines are the scope (P-26).

**Summary: 0 Important, 3 Nit, 1 Pre-existing.** Risky PR (sign-in and permissions, REVIEW.md §5): there is no open Important.

## What I ran (isolated copy, port 4741, never :4400; live AI off, US$0)
* `zsh tools/isolated.sh trrev 4741 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local`, then
  `tsx --tsconfig api/tsconfig.json tests/check_team_reset_two_step_browser.ts 4741 xr_studio_trrev`: **7/7 passed** (RT1 to RT5 and two set-up lines).
* My own probe on the same copy (in the scratchpad, not committed): after the check, the reset colleague signed in (step `set-up`) and finished set-up
  with otplib's code (200). Their twoStep then read `{"method":"TOTP"}` and the next sign-in asked for `code`. So finishing set-up clears the reset.
* I stopped the copy (`isolated.sh trrev 4741 stop`). The working tree is clean apart from this file.

## The checks I was asked for
1. **Does the button's rule match the door's?** Yes on every point the door checks. The door is service.ts:287-296; the button rule is contract.ts:64-68.
   - Key `agent/staff:manage`: routes.ts:56, matches contract.ts:65.
   - Owner or Admin only: service.ts:292, matches.
   - Nobody resets their own: service.ts:293, matches.
   - Only an Owner resets an Owner: service.ts:294, matches.
   - Status: the button is stricter. It shows on ACTIVE people only, but the door refuses only DEACTIVATED (service.ts:295), so a SUSPENDED person can be reset at the door yet gets no button. The brief asks for "an active person's panel", so the behaviour is right; only the comment is wrong (Nit 2).
   - The button also sits inside the panel's existing branch that hides Owner targets from non-Owners and handles Deactivated people (person-panel.tsx:103), so the two rules agree.
2. **The words.** They are the PF-117 words from our own staff console (staff-contract.ts:86, 91), with the person's name added, plus "We email them that it was reset."
   - This matches the door, which mails the person (service.ts:304).
   - The confirmation says the person's sessions end, they set up again at their next sign-in, and to check who they are first, as the brief asks.
   - The toast and the step-up text read plainly.
   - The door's refusals show in its own words, through `failed(e)` (person-panel.tsx:24), the same path as the other Access actions.
3. **Reuse of "Confirm it's you" (step-up).** `run` passes `a.need` into `send` (person-panel.tsx:63).
   - `send` keeps it in the waiting change (step-up.tsx:26), and `takeWaiting` sends it again after Sign in again.
   - On screen: "Confirm it's you: sign in again to reset a person's two-step sign-in." (seen in RT2's output).
   - No new step-up code was added.
4. **The local sign-in stand-in.**
   - The stand-in keeps two sets. LocalSignIn's in-memory `enrolled` set records who finished set-up. `LocalIdentityAdmin.reset` holds the reset flag.
   - sign-in.ts:104 asks for a code only if the person is enrolled and not reset.
   - sign-in.ts:117 clears the reset when set-up finishes, by calling `admin.enrolled` (provider.ts:116).
   - The same `IDENTITY_ADMIN_PORT` instance is injected into `signInFrom` and the service (platform-staff-read.ts:54-55), so the reset the door writes is the reset the stand-in reads.
   - On Cognito nothing changes: `CognitoSignIn` is untouched.
   - The callback hand-off (service.ts:202) still clears the reset: see Pre-existing 1.
5. **Does the test prove what it claims?** Mostly, yes.
   - RT1: the dialog's words come from the same `RESET_TWO_STEP` constants the screen uses.
   - RT1: a confirm without the tick sends no request and writes no audit line.
   - RT2: the step-up refusal is stubbed once, as check_pf117 does; the door's own fresh-sign-in rule is covered by pipe9 T4.
   - RT2, after Sign in again: the colleague's token gets 401, there is exactly 1 audit line and exactly 1 mail.
   - RT3: a real browser sign-in shows the key and Finish set-up, where before the reset it asked for a code.
   - RT4: covers the Case Officer, an Admin on an Owner, an Admin on their own panel and an Admin on a Case Officer, with door 403s.
   - RT5: axe at 1440 and 375.
   - "Fails with the button removed": RT1's click on `[data-reset-two-step]` times out, the error is caught, and the run fails. That holds by reading the code; I did not rebuild a mutated bundle.
   - The PR's claim "finishing set-up clears it" has no test: see Nit 1. I proved it by hand only.

## Findings
**Nit 1 (minor), a claim with no test.** `api/src/platform/identity/session/sign-in.ts:117` (`setUpAgain`) is claimed in the PR body and in `api/src/platform/MODULE.rows/TEAM-RESET-TWO-STEP.md:1`, but no check asserts it.
- If line 117 is removed, every check still passes, while a reset person would be asked to set up at every sign-in and read "Two-step: Off" for ever.
- Fix: extend RT3 (tests/check_team_reset_two_step_browser.ts:130-139) to finish set-up with otplib's code, then assert the panel or `GET /platform/staff/:id` reads TOTP and the next sign-in asks for `code`.

**Nit 2 (minor), the comment says more than the door does.** `web/src/modules/platform/staff/contract.ts:62` and the PR body's "What and why" say "an active person only" is one of the door's own rules. The door refuses only DEACTIVATED (service.ts:295), so it does allow a SUSPENDED person.
- Fix: say "the door's rules, and an active person only (the brief)".
- Name a Suspended person's reset under Questions as left out, or allow `status !== "DEACTIVATED"`; the tech lead chooses (P-582).

**Nit 3 (minor), the check prints something untrue.** `tests/check_pipe9_two_step.ts:128-129`: the KNOWN line now prints "the old authenticator no longer signs in" because the step is `set-up`.
- On the stand-in the key shown is the same one (PR Question 2), so the old authenticator entry still finishes set-up. The PR body quotes this line as a result.
- Fix: for the set-up case, print "asks for set-up (the same key on the stand-in)".

**Pre-existing 1, the stand-in and Cognito differ (local only).** `api/src/platform/identity/session/service.ts:202`: a local sign-in through a set-password link calls `admin.enrolled`, which clears a reset without any set-up.
- If the person had finished set-up before, LocalSignIn's own `enrolled` set still has them, so their next password sign-in asks for a code again.
- On Cognito the callback only sets a password (service.ts:199), so the reset stays.
- Not caused by this diff, but the diff now makes it visible. Log it for a later row; do not fix it here.

## Question for the tech lead (carried, not a finding)
PF-4bs-rst is still open: on the live pool, after a reset, `ConfiguredUserAuthFactors` may still list SOFTWARE_TOKEN, so the panel would read "On".
- `tests/probe_pf4bs_rst_fake.ts` shows only what the fake does, and the PR says so honestly.
- I agree with the recommendation: prove it with one staging walk before R1.5 is called Proven.

## Journey score (reviewer role, journey-test skill): 8/10, pass (no 0)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | RT1-RT3: an Owner resets by clicks, and the colleague's next sign-in asks for set-up |
| Next step obvious | 1 | The button sits with the other Access actions; the dialog says what happens next |
| Plain words | 1 | PF-117 words; the step-up names the action |
| Feedback and state | 1 | The toast; the panel refreshes; the Two-step pill reads Off (twoStep null) |
| Correct data | 1 | 1 audit line, 1 mail, token 401; my probe: TOTP after set-up |
| Error recovery | ½ | Tick-first and step-up are proven; the door's 409s (notice not sent, daily limit) are not walked on screen; the tick error stays shown after ticking until Confirm |
| Accessibility and sizes | ½ | axe passes at 1440 and 375; 1024 px, 200 % zoom and keyboard-only not walked |
| Speed | ½ | Not measured against STANDARDS §9; the check was not run with JOURNEY_STRICT=1 |
| Visual quality | ½ | No screenshot reviewed (headless run) |
| Trust and sources | 1 | Sample people only; no AI involved; the reset is audited |

Journeys covered (scripted plus the probe): the Owner's main path, the tick-first error, step-up recovery, a wrong role (Case Officer, Admin on an Owner), the person's own panel, and the step across the screen boundary (the colleague's next sign-in).

## What I could not check
- A visible-browser walk by a person, keyboard-only, 1024 px and 200 % zoom.
- The D1-D20 scores and the BIC table: this item is not a case-side screen and has no concept.md.
- The graph tool (graph.mjs) was not run.
- The live Cognito pool (PF-4bs-rst).
- A screen reader.
- The caller limited me to this file, so I wrote no separate journey-test report; the score is above.

Reviewer: Approve fb8819dd011065774fd34a0fd97cc8a295038332
