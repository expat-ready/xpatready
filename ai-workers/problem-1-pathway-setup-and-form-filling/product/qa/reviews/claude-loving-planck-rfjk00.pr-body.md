Title: runtime: PF-5cog (R1.1) — firm sign-up works on staging: Cognito self-serve sign-up behind SignUpIdentity

## For the founder: one step, yours, US$0 (staging is in the SES sandbox)
Before you sign up on staging, verify the address you will sign up with, so SES may send to it:
1. AWS console, region **Canada (Central) ca-central-1** → **Amazon SES** → **Identities** → **Create identity**.
2. Identity type **Email address**. Type your address exactly as you will type it on sign-up. Click **Create identity**.
3. Open the email "Amazon Web Services – Email Address Verification Request in region Canada (Central)" and click its link within 24 hours.
4. **Identities** shows your address as **Verified**. Cost: US$0.

After this PR is merged and deployed: open https://app.staging.lab.expatready.com/sign-up, sign up with that address. "Check your email" appears and the email "Your ExpatReady verification code" arrives. Its code opens your firm; then **Sign in** with your firm key, email and the password you chose, and set up the authenticator app when asked. Tell the desk the email arrived (the row's last Done-when line).
Your password needs an upper-case letter, a lower-case letter and a digit, 12 characters or more (staging's Cognito rule); the form says so if not.

## Explainer
**Before:** on staging (Cognito sign-in), the sign-up door answered 503 "Sign-up is not set up on this server yet." before any email (`runtime-ports.ts:27` on main; cause found by STAGING-SIGNUP-EMAIL, https://github.com/expat-ready/xpatready/pull/7501).
**Now:** a Cognito sign-up adapter, `CognitoSignUp`, sits behind the same `SignUpIdentity` as the local stand-in, and the ports open the door on cognito.
* **Sign up:** no Cognito user yet. Our own verification email goes through MessagesMail (`platform.signup.verification`, a platform account email, as the local stand-in sends it; SES on staging). The pending row's `identity_subject` keeps the code's salted SHA-256 hash and its 24-hour end, so any app copy (staging runs 2 by default) or one restarted since checks the code. The code itself is never stored.
* **Confirm:** the code is checked (constant time). Only after the door's own checks (account, country, plan) pass: AdminCreateUser (MessageAction SUPPRESS, email verified) through PF-4bc's `CognitoIdentityAdmin`, then AdminSetUserPassword (Permanent) with the chosen password. The Owner's staff row gets the pool user's `sub`, so our sign-in finds them. A repeat or a double submit reuses the user (UsernameExistsException → AdminGetUser): no second pool user, one firm.
* **The password (P-566):** it goes to Cognito only. Between sign-up and code it waits in that app copy's memory (never a table, a log line, an audit line or an answer), dropped once set or after 24 hours.
* **Not silent (disagreement with the row, with evidence):** the row has confirm set the password, but staging may run two app copies (`deploy/cdk/lib/service.ts:418`, default 2), and the password may not be written to a table. So a code confirmed on the other copy, or after a restart, cannot set it. Then the firm and pool user are still made, and the verify answer carries PF-4bs's sealed set-password link (`/sign-in/callback#code=…`, 60 minutes, the invited-staff path); the verify page shows **Choose your password** instead of **Sign in**. That is one small change in `web/src/modules/platform/signup/verify-page.tsx`, outside the row's Touches. The alternative (seal the password into the pending row) breaks P-566's "never in a table". Recommendation: keep this; the Lead may rule otherwise on the diff.
* **The pool's password rule** (`PASSWORD_RULE_WORDS`, PF-4bs) is answered on the sign-up form (422 on `password`) before any email, so the person never reaches a confirm that Cognito would refuse. This applies on Cognito servers only; local keeps its 12-character rule.
* The invited sign-up (R1.90) goes through the same adapter and the same `ready()`.

## Plan (as built)
1. `api/src/platform/firms/cognito-signup.ts` (new): `CognitoSignUp` register / confirm / provision / handOff / passwordProblem.
2. `firms/signup-identity.ts`: three optional steps on `SignUpIdentity` (`passwordProblem`, `provision`, `handOff`); the local stand-in is unchanged.
3. `firms/signup.ts`: the password rule on both doors; `provision` after the checks, before the firm's transaction; the Owner's subject from it; `setPasswordUrl` when needed.
4. `firms/runtime-ports.ts`: cognito → `CognitoSignUp` over `CognitoIdentityAdmin` (secret box from the config); no pool → shut with its reason.
5. `tests/check_pf5cog_signup.ts` (new); `MODULE.rows/PF-5cog.md`.

Done when: `tests/check_pf5cog_signup.ts` (recorded Cognito answers) fails on main and exits 0 on this head: a sign-up queues one platform email; the right code creates exactly one pool user and the firm with its Owner; a wrong or expired code creates none; a repeat creates no second user. After merge and deploy: a sign-up on staging sends the verification email to an SES-verified address (the founder confirms receipt), and the staging walk shows "Check your email". Stop after 3 tries a step.
Mutation: the door's code check flipped (`confirm` returning true for any 6 digits) fails "(3) a wrong code"; `provision` removed fails "(2)" (staff subject is not the pool user's sub); AdminCreateUser before the "used" check fails "(4)". Checked by reading the assertions against each line; not run as a mutation tool.
Duplicate check: searched `BACKLOG*.md` (and `history/BACKLOG-done-*.md`), open PRs, `qa/BUGS.md` and main's code for PF-5cog, "CognitoSignUp", "implements SignUpIdentity" and SIGNUP_NOT_SET_UP on origin/main 79ec80a4a0; none (SIGNUP-SOON, https://github.com/expat-ready/xpatready/pull/7523, stays as the fallback message only).
Docs read: none (no new library API: AdminCreateUser, AdminGetUser and AdminSetUserPassword are called through PF-4bc's existing `CognitoIdentityAdmin`, @aws-sdk/client-cognito-identity-provider 3.1161.0, unchanged).
Size: M (4 app files, 1 web file, 1 new test).

## Checks
* `tests/check_pf5cog_signup.ts` on this head: 19 passed, 0 failed, exit 0.
* The same test on origin/main 79ec80a4a0 (worktree, only the test copied in): 1 passed, 3 failed, exit 1 (`notReady` "…(PF-5 part 2: Cognito)", no adapter).
* `tsc --noEmit -p api`: exit 0. eslint on the changed files: clean.
* Suites and walk: below (filled as they run).

## Not verified
* No live Cognito or SES call (lanes never reach AWS; recorded answers only). The founder's staging sign-up after deploy is the proof.
* That staging holds a Stripe key: the door also stays shut on a non-local server without `PLATFORM_STRIPE_SECRET_KEY` (unchanged rule). The CDK lists it as a required staging secret (`service.ts:58`); its value was not read.

## Questions
* **Question for the tech lead:** the set-password fallback for the other app copy (above) adds one web file beyond the row's Touches. Keep it? Recommendation: yes (without it, about half of staging sign-ups on two copies could not set the password).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrsDgapeSK6ufmMBBw
