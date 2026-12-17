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
* **Never a dead end (review round 1, finding 1; break B1, B7):** on that fallback the set-password link is shown **and emailed** (`platform.signup.set_password`, a platform account email). Signing up again with the same email while the account still waits for a password emails a fresh link instead of "You already have an account". If no link can be made at all, the answer says "sign up again with the same email" and the page shows **Sign up again**, never a bare **Sign in**.
* **An email whose pool user already had its own password (break B2):** that password stays (nothing is overwritten by a public form) and the page says so: "This email already had an ExpatReady sign-in password, so it stays: sign in with that password". A private link (R1.90) that expired between its form and the code is refused before Cognito is asked, so no stray pool user.
* **The verify door's attempt caps hold on Cognito servers too (asked by the tech lead, 10:1x IST):** they live in the door (`signup.ts`), not in the adapter, and run before the provider is asked. The cap is 30 verifies per IP per 10 minutes (`signup.ts:335`, `LIMITS.verifyPerIp`). Five wrong codes end the link (`signup.ts:345`, `:349`, `WRONG_CODES`): the one 404 is answered before `confirm` or any Cognito call. Both are per app copy (Pre-existing 4); the token in the same email is still needed.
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
* `tests/check_pf5cog_signup.ts` on this head: 25 passed, 0 failed, exit 0 (round 1 head c6996686f9: 19; the 6 added cases fail on it by construction: no set-password email, no "sign up again" answer, the stray pool user).
* The same test on origin/main 79ec80a4a0 (worktree, only the test copied in): 1 passed, 3 failed, exit 1 (`notReady` "…(PF-5 part 2: Cognito)", no adapter).
* `npm run typecheck` (api and web): "PASS  no new type errors (15 known, 0 fixed)", exit 0. eslint on the changed files: clean.
* `run-suites.sh --changed origin/main..HEAD` selected every suite (the public sign-up contract is shared), so per the skill only the touched area's suites ran here; the PR's check runs the rest: `check_pf5_signup_billing.ts` 107/0 exit 0, `check_pf5v_signup_mail.ts` 28/0 exit 0 (re-run on this head: the same).
* CI `fast` on 76e00ad156 failed the sender sweep `check_pf19r_every_sender.ts` ("cognito-signup.ts: send call(s) not in the table"; signup.ts "2 mailSend call(s), the table says 1"; runtime-ports.ts:28's unit-test `fakeMail()` default not recognised after the new optional `admin` parameter). Fixed by classifying the new sends in the sweep's table (all through SIGNUP_PORTS.mail = MESSAGES_MAIL, platform account emails) and allowing the optional parameter: 23/0 locally.
* Walk: none here. P-1045 puts any walk on staging only, and this head is not deployed; the founder's staging sign-up after deploy is the walk.

## Review rounds
* Round 1 (reviewer, c6996686f9): Changes. Important 1 (the fallback could lock the Owner out) fixed in this push; Nit 2 (stale read after a refused set) fixed (the account's state is read again); Nit 3 (no test of the new page branch) open: the page branches are thin and their answers are tested at the door; Pre-existing 4 (the 5-wrong-codes limit is per app copy) left for a later row.
* Breaker (c6996686f9): B1 and B7 fixed (as finding 1); B2 fixed (kept password said plainly; expired private link refused before Cognito); B3 (a double submit across two copies can show a dead link though the password is set) reduced by the re-read, not removed; B4 is Pre-existing 4; B5 (a Cognito throttle while setting the password gives the link instead of a retry) and B8 (a malformed stored subject reads as a wrong code) Minor, left; B6 (a disabled pool user is told to "ask the firm", provider.ts's words) Minor, left: provider.ts is PF-4bc's.
* Round 2 (reviewer, diff c6996686f9..dbc8659b7e): **Approve dbc8659b7e**, 0 Important, 3 Nit. The 5 new cases fail on c6996686f9 (20/5) and pass on dbc8659b7e (25/0). Nits left for a later row (no code push after the Approve, so the reviewed head stays the code head): R2-1 the "sign up again" re-issue does not filter on an active staff member or write `set_password_link_sent` (a deactivated person's link is refused when opened: nobody gains access); R2-2 a narrow same-copy double-submit race can show the "kept password" words though the typed one was set; R2-3 with no sealing key, signing up again gives "already have an account" despite the SIGN_UP_AGAIN words (staff sign-in does not work on such a server anyway).
* After dbc8659b7e this branch adds only `qa/reviews/` records (this body, the review, the break report, the comments file): no app code.

## Not verified
* No live Cognito or SES call (lanes never reach AWS; recorded answers only). The founder's staging sign-up after deploy is the proof.
* That staging holds a Stripe key: the door also stays shut on a non-local server without `PLATFORM_STRIPE_SECRET_KEY` (unchanged rule). The CDK lists it as a required staging secret (`service.ts:58`); its value was not read.

## Questions
* **Question for the tech lead:** please post the lines in `qa/reviews/claude-loving-planck-rfjk00.pr-comments.md` (a lane may not, P-911), then ready and label (the identity path: you read the diff first, P-823). The Approve names dbc8659b7e, the last code commit; later commits are records only.
* **Question for the tech lead:** the set-password fallback for the other app copy (above) adds one web file beyond the row's Touches. Keep it? Recommendation: yes (without it, about half of staging sign-ups on two copies could not set the password).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrsDgapeSK6ufmMBBw
