Title: runtime: STAGING-SIGNUP-EMAIL (R1.1) — why the staging sign-up email never arrives, the founder's Owner sign-in for today, and the row that fixes it

No migration. No changed shared contract. No app code, CDK or workflow file changed: this PR holds findings and steps only. US$0.

## For the founder (three lines)
1. **Today:** sign in as the Sample Owner of the Demo firm (Sample). The steps are under "Stopgap today" below. The workflow run is yours or the tech lead's: my run was refused (quoted below).
2. **Why no email:** on staging, sign-up is switched off in the code before any email is written. The Cognito version of sign-up was never built (PF-5 part 2). This is not Cognito's email limit, and it is not SES. No AWS click fixes it.
3. **The fix** is one new runtime row (shaped below) for the tech lead. Once that row opens sign-up, staging's SES sandbox is the next block: you would verify your own address in SES (free, 2 minutes, steps below) or ask AWS for production access.

## Explainer
**What the founder saw:** on https://app.staging.lab.expatready.com, signing up a firm as Owner never brings a verification email.

**Cause (from the code on main 509a198a8c; the live answer was not read, see Limits):**
* Staging's app runs Cognito sign-in. `deploy/cdk/lib/service.ts:316`: `PLATFORM_IDENTITY: "cognito",`
* The sign-up ports shut the door whenever identity is not the local stand-in. `api/src/platform/firms/runtime-ports.ts:27`: `const notReady = identity.identity !== "local" ? "the identity provider's sign-up is not set up on this server (PF-5 part 2: Cognito)"`. The only adapter there is `identity: new LocalSignUp(...)` (line 30). No Cognito `SignUpIdentity` exists: `grep -rn "implements SignUpIdentity"` finds only `LocalSignUp` (`firms/signup-identity.ts:27`).
* The door's first line refuses before it reads, stores or sends anything. `api/src/platform/firms/signup.ts:172`: `this.ready();`. Line 167: `throw problem(503, "SIGNUP_NOT_SET_UP", "Sign-up is not open here", "Sign-up is not set up on this server yet.", ...)`. The invited sign-up (R1.90) calls the same `ready()` (lines 282, 297, 318).
* So no verification email is ever queued on staging, whatever SES or Cognito would do.

**The four candidates in the brief, each checked:**
* (a) Cognito email deliberately suppressed: **true, but not the cause.** `tools/staging-wall-user.sh:30`: "Cognito's own email is suppressed, so no mail goes to it". `identity/session/provider.ts:239`: `MessageAction: "SUPPRESS"`. `deploy/cdk/lib/service.ts:254`: `selfSignUpEnabled: false`. Sign-up's code was never meant to be Cognito's email. It is our own platform account email, `platform.signup.verification` (`firms/signup-identity.ts:46`), and that path is shut first.
* (b) SES sandbox or an unverified identity: **not reached today; it is the next block.** The From is verified: a domain stack verifies its own domain (`service.ts:382-392`, `ses.EmailIdentity` on the zone, `grantSendEmail`), and the SES adapter sends From `PLATFORM_SES_SENDER` (`messages/channels/email/ses.ts:51`). The recipient is the problem. `deploy/cdk/README.md:88`: "While the SES account is in the sandbox, SES also takes only verified recipients". `MVP-CHECKLIST.md:251` (C21): "SES production access ... Not started". `BACKLOG.md:1709` (SA8-MAIL-PROD): "SES production access itself is a founder step". Once sign-up opens, an unverified address would fail as `messages: SES did not take <id> (MessageRejected 400)` (`ses.ts:62`; the error name is expected, not read).
* (c) Cognito's default sender hit its daily limit: **ruled out.** Cognito sends nothing here: no self sign-up (`service.ts:254`), every user is created with SUPPRESS (`provider.ts:239`), and "AdminCreateUser mail is never sent" (`identity/session/email-sender.ts:3-4`).
* (d) A CloudWatch or Cognito log line: **not read.** No lane path reads AWS. No workflow or tool in the repository reads SES or CloudWatch (`grep -rln "sesv2\|aws ses\|filter-log-events\|start-query" .github/workflows studio/tools`: none). This cloud lane's network also refuses the staging host (proxy: "app.staging.lab.expatready.com:443 — connect_rejected, HTTP 403"). A door that answers 503 writes no log line of its own. The read-only checks are founder clicks under "Check the cause yourself".

## Stopgap today: an Owner sign-in (Sample firm)
The account is the **wall user**: `wall-owner@sample-demo.example.com`, the first Owner of firm `sample-demo`, "Demo firm (Sample)". The workflow `staging-wall-user` makes it, with no email (`.github/workflows/staging-wall-user.yml`). It is a Sample address with no inbox.

**My dispatch was refused (P-892; quoted, not routed around).** The lane hook answered: "Rule P-911 (lane REST): a `gh api` write must be one plain command ... lanes may only open their own draft PR ... or comment ...; everything else (labels, ready, merge, gate lines) goes in the comments file for the Lead". The run is the tech lead's or the founder's.

**Run workflow** (GitHub → Actions → staging-wall-user → Run workflow):
1. Branch `main`, kind `wall`, `dry_run` **ticked**. This run writes nothing. It says whether the wall Owner already signs in.
2. If step 1 says it already signs in, skip this. Otherwise run again with `dry_run` **unticked**. The run is idempotent: it changes nothing for a user that already signs in. A staging reset ran on 14 Dec 12:57 UTC, after the wall's last real run on 13 Dec 04:54 UTC, so this real run may be needed.
* The job refuses to start while a `deploy` or `staging-walk` run is queued or running. Start it again when they finish.
* Deploy-smoke check 8 signs in as this user. Do not deploy during the demo: one person, one session.

**Read the sign-in yourself.** The values stay in Secrets Manager: never paste them into chat, git or a PR.
1. Sign in to the AWS console. At the top right, choose the region **Canada (Central) ca-central-1**.
2. In the search bar, type **Secrets Manager** and open it.
3. Click the secret **xr/staging/SMOKE_STAFF_TOTP**.
4. On the Overview tab, in the "Secret value" box, click **Retrieve secret value**, then the **Plaintext** tab.
5. Use only the **"wall"** object: `wall.email`, `wall.password` and `wall.totpKey`. The top-level email and password belong to the smoke user: leave them alone.
6. On your phone, open the authenticator app (Google Authenticator, Microsoft Authenticator or 1Password) → **+ / Add account** → **Enter a setup key** (not Scan QR code). Account name: `XR staging Owner`. Key: `wall.totpKey`, exactly. Type: **Time based**. Tap **Add**.
7. Open https://app.staging.lab.expatready.com → **Sign in** → enter `wall.email` and `wall.password` → enter the 6-digit code from the phone. If a terms page appears, accept it.
8. Close the secret view.
Cost: US$0. A few Secrets Manager reads cost a fraction of a cent, and GitHub minutes are free on this public repository.

## Check the cause yourself (read-only, optional)
1. Open https://app.staging.lab.expatready.com/sign-up, fill it in with your address and press Sign up. Expected (cause above): no "Check your email" page, but the line "Sign-up is not set up on this server yet." If you saw "Check your email" instead, tell the Lead: that would be a different cause, and this PR's reading would be wrong.
2. Optional, AWS console, ca-central-1 → **Amazon SES** → **Account dashboard**. A banner reading "Your Amazon SES account is in the sandbox" confirms (b), the next block.

## The fix (a new row for the tech lead; not built here)
**Proposed row PF-5cog** (runtime; identity path: the Lead reads first, P-823; breaker: yes; R1.1): Cognito self-serve sign-up behind `SignUpIdentity`.
* `register` makes no Cognito user yet. It sends our own verification email through MessagesMail (`platform.signup.verification`, as `LocalSignUp` does) and keeps a hash of the code on the pending row, not in memory: one app copy restarts and would lose it.
* `confirm` checks the code. Then `AdminCreateUser` (SUPPRESS, email verified) and `AdminSetUserPassword` (Permanent), so the Owner signs in through our door and enrols the authenticator app as invited staff do.
* `runtime-ports.ts` then opens the door on cognito.
* **Done when:** `tests/check_pf5cog_signup.ts` on recorded Cognito answers. It must fail on main, where the ports answer `notReady` on cognito, and exit 0 after. It covers: a sign-up queues one platform email; the right code creates exactly one pool user and the firm with its Owner; a wrong or expired code creates none; a repeat creates no second user. Plus one staging walk once deployed: the founder's own verified address gets the email, and the Owner signs in. Stop after 3 tries.
* **Founder step that row needs (US$0 now):** while SES is in the sandbox, verify the address you will sign up with:
  1. AWS console, **ca-central-1** → **Amazon SES** → **Identities** → **Create identity**.
  2. Identity type **Email address**. Type your address exactly as you will type it on sign-up. Click **Create identity**.
  3. Open the email "Amazon Web Services – Email Address Verification Request in region Canada (Central)" and click its link within 24 hours.
  4. **Identities** shows your address as **Verified**. Cost: US$0.
  - Lasting option: **Account dashboard** → **Request production access** → Mail type **Transactional** → Website URL `https://app.staging.lab.expatready.com` → a one-paragraph use case (account verification and invitation emails to firm staff and their clients) → Submit. AWS's review is free and answers by email; the time is not known. Sending is billed per email after that. The price was not read for this PR: read the SES pricing page before you submit.
* **How to check it worked (after PF-5cog is deployed):** sign up on staging with your verified address. "Check your email" appears, and the email arrives within a minute. Its code opens your firm, and you sign in as its Owner with your password and authenticator code. In CloudWatch, log group `/xr/staging/app`, a search for "SES did not take" finds nothing at that time.

## Checks
* `git grep` on origin/main 509a198a8c for the lines quoted above: each found as quoted.
* Live probe `POST https://app.staging.lab.expatready.com/api/public/signup {}`: not run. This cloud lane's network refuses the host (quoted in (d)).
* No code changed, so no suite ran. `run-suites.sh --changed` selects nothing for a records-only body file.

Done when: the cause is named with its evidence lines (above), the stopgap steps are sent (this body; the Lead's local session is not reachable from this cloud lane), and the fix is a shaped row with a failing-first test for the tech lead (above). Stop after 3 tries.
Mutation: none (no code).
Duplicate check: searched `BACKLOG*.md` (also `history/BACKLOG-done-*.md`), open PRs, `qa/BUGS.md` and main's code for STAGING-SIGNUP-EMAIL, "Cognito sign-up", "PF-5 part 2" and SIGNUP_NOT_SET_UP. No row builds the Cognito sign-up adapter; PF-4pcog is clients' tokens, and SA8-MAIL-PROD is production email. None.
Docs read: none (no new library API).
Size: S (one records file).

## Questions
* **Question for the tech lead:** shape PF-5cog as above and give it to the runtime lane next? Recommendation: yes. It is the only way the founder's own Owner sign-up works on staging. Until it is deployed, the wall Owner above is the demo account.
* **Question for the tech lead:** please run staging-wall-user (main, kind wall, dry_run true, then false if needed), or ask the founder to. My dispatch was refused under P-911.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpEWH3BDV26tLAE7LK
