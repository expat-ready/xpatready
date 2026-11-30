# Founder unblocks, 30 Nov 2026 (A501): the steps only the founder can do

Written 30 Nov ~12:xx IST for the tech lead (read-only research; origin/main `3782a45cc8`, PR heads #3636 `2538d2c6a9`, #3659 `006d45bc07`). The Lead hands these to the founder **one step at a time**. "Lead to confirm" marks anything the repository does not settle.

## Read this first: most of the accounts already exist

The 25 Nov sitting (`design/accounts-sitting-2026-11-25.md`, P-821, P-824) already opened every account. What is left is mostly **typed approvals, a few copy-and-paste steps, and sign-ins at proof time**, not sign-ups:

| Account | Already done (where it is recorded) |
|---|---|
| AWS staging account, ca-central-1 | Running since 21-22 Nov; stack `xr-staging` on the domain `staging.lab.expatready.com` (NS records in Cloudflare, 22 Nov); three Cognito pools made by CDK; secrets under `xr/staging/<NAME>`; deploys so far by hand from CloudShell (`reports/aws-staging-proof-2026-11-22.md` on branch `aws/2026-11-22-staging-proof`, Steps 2-20) |
| Stripe test mode | Sandbox "New business" (Connect on, platform model); test secret key in `xr/staging/PLATFORM_STRIPE_SECRET_KEY` (checked `livemode=False`, 25 Nov); GitHub Actions repo secret **`STRIPE_TEST_SECRET_KEY`** set 25 Nov 11:02 IST (comment on #3636) |
| BoldSign sandbox | Canada region (`app-ca.boldsign.com`), key "expatready-staging" in `xr/staging/PLATFORM_BOLDSIGN_API_KEY` (200 on a free read, 25 Nov) |
| Google OAuth test app | Project `expatready-staging`, audience External, status **Testing**, the founder as test user, Calendar and Gmail APIs on, Web client `expatready-staging-web`; client secret in `xr/staging/PLATFORM_GOOGLE_CLIENT_SECRET` (token swap with a fake code gave `invalid_grant`, 25 Nov) |

**Rules that apply to every step below** (P-824, P-580, AGENTS rule 1, RUNBOOK-secrets §6): the session does every click in the built-in browser; the founder only types passwords and one-time codes, accepts terms, approves charges, and copies a key on one page and pastes it on another. Test or sandbox mode only. **No key is ever pasted into chat, a commit, a PR, a file in the repository or a log.** A typed yes for an AWS permission change must be typed **in the session that makes the change**: on 22 Nov a session refused `iam create-role` because the approval was relayed from another session (staging proof report, Step 2).

## The order

By rows opened, most first (as asked): **1 AWS (7 rows) → 2 Google (3) → 3 Stripe (2) → 4 BoldSign (1)**.

Lead to confirm: if the aim is Works soonest, BoldSign may go first. R1.54 is at 19/21 (j_54), its founder step is one typed sentence (B1), and its code row FO-6v is held only by that sentence. Stripe comes next, because its keys are already in place.

---

## 1. AWS (rows R1.1, R1.5, R1.15, R1.22, R1.66, R1.97, R1.105)

### What the code and plans expect
* **R1.1, deploy from CI (PF-8c):** a GitHub Actions `deploy.yml` signs in to AWS by **OpenID Connect**: a role trusted only for this repository's `main` and tags, with no long-lived key in GitHub. It builds the image, pushes it to ECR by digest, runs the migration task, deploys staging, runs the smoke test, then deploys production after a manual approval (GitHub environment protection). The role is code in `deploy/cdk/**` (BACKLOG PF-8c; handover contract H-3: "F creates the AWS role"). **Not on main yet**: no `deploy.yml`, no role, no PR. The smoke test's signed-in step needs R1.5 (proof report, Step 19).
* **R1.5, real Cognito pool (PF-4bs, J-5):** the pools exist. The app side is not merged: #3815 (PF-4bs part 2a) is a draft. Proof needs: an invitation email reaching an address (SES is in its sandbox, so the address must be verified), a password, an authenticator code (wrong, expired and repeated wrong codes refused), and a passkey on the real pool (CAPABILITIES R1.5; proof report Step 18).
* **R1.15, managed store:** done on AWS except two things: a code row that stores a firm key sealed, and the missing-secret start-up quote from AWS. Neither needs a new account; both are reads in CloudShell (CAPABILITIES R1.15).
* **R1.22 and R1.105, firm close:** firm closure archives first. `CLOSURE_ARCHIVE` is unset until AUD-2's S3 write-once archive exists (`features/platform-firm-closure.ts:3`). PF-11 is draft #3411. R1.22 also needs a failed Stripe test payment (item 3).
* **R1.97, Object Lock (AUD-2c):** a bucket with Object Lock in **compliance mode**. Staging retention is **1 day**, production 7 years (Lead 61's ruling, brief `design/briefs/AUD-2c.md`). Part 2 is a one-off proof stack with a 1-day lock, deployed by hand from the founder's account, never by CI. **No code on main yet.**
* **R1.66, virus scan (PF-F3, B195, P-624):** GuardDuty Malware Protection for S3 in ca-central-1, behind `ScanPort`. On 25 Nov the founder chose "Defer to PF-F3" because it is priced: about US$9-18 a month at 50-100 firms (P-624), with a 30-day free trial. PF-F3 is not built.

### What only the founder can do (5 steps; A1-A3 today, A4 when PF-8c opens, A5 when R1.5's code is on staging)
1. **A1. Sign in (only if asked).** The session opens https://ca-central-1.console.aws.amazon.com/ in the built-in browser. Sign in as the IAM Identity Center admin user: type the password and the authenticator code.
2. **A2. Type the pre-approvals, in that same AWS session, one line each** (the session shows the cost of each first; wording is the Lead's):
   * a. "Yes: run staging tasks for the R1 proofs, up to US$__ this week." Lead to confirm the cap; the 24 Nov run used a US$2 cap. Idle staging costs about US$0.18 an hour; two tasks add about US$0.11 an hour (proof report).
   * b. "Yes: create the GitHub OpenID Connect provider and the deploy role from PF-8c's CDK code, trusted only for expat-ready/xpatready `main` and tags." This is done once from CloudShell after PF-8c's PR merges, because the role cannot deploy itself.
   * c. "Yes: deploy the 1-day Object Lock compliance test bucket (AUD-2c part 2) and its test object." This cannot be undone for 1 day and costs cents.
   * d. GuardDuty: "Yes: turn on GuardDuty Malware Protection for S3 on the staging documents bucket only (30-day free trial, then about US$9-18 a month at 50-100 firms)." Or "Keep deferred to PF-F3". This changes his 25 Nov answer, so it is his decision.
3. **A3. Verify one email address in SES.** The session asks SES (ca-central-1) to verify the founder's own address. He opens the email from AWS and clicks the link. This lets staging send him the R1.5 invitation while SES is in its sandbox.
4. **A4. Name who approves production deploys.** PF-8c's open decision: the founder or the named on-call person (P-551). This is one answer. The session then sets the GitHub `production` environment's required reviewer (P-752).
5. **A5. At the R1.5 proof (later; the Lead says when):** open the invitation email, set a password, scan the QR code with the authenticator app on his phone, type a code, then type one wrong code when the session asks. Then register a passkey (Touch ID or phone) when the passkey part exists. No session may type these.

### Where secrets go
None. The OpenID Connect role needs no key. Its ARN is a **GitHub repository variable**, not a secret (25 Nov sitting). Lead to confirm the variable name: PF-8c is not written, so no name exists in code.

### How the Lead verifies (CloudShell, ca-central-1; outputs committed with sha256 to an `aws/` branch, P-557)
* OpenID Connect: `aws iam list-open-id-connect-providers` shows `token.actions.githubusercontent.com`; `aws iam get-role --role-name <role>` shows audience `sts.amazonaws.com` and subjects only for `repo:expat-ready/xpatready:ref:refs/heads/main` and tags. Then the first `deploy.yml` run from main deploys staging and passes `tools/deploy-smoke.sh`; a run from a branch is refused. **Lead to confirm:** a job that names a GitHub environment presents the subject `repo:expat-ready/xpatready:environment:<name>`, not the branch. So if the production job uses environment protection, the trust policy must allow that subject.
* SES: `aws ses get-identity-verification-attributes --identities <address>` shows `Success`.
* Object Lock: `aws s3api get-object-lock-configuration` shows `COMPLIANCE`, 1 day; `prove-object-lock.sh` prints both refusals (AUD-2c part 2).
* GuardDuty, if he says yes: an EICAR test object on the bucket gets a scan result in ca-central-1, and the monthly cost line is noted (B195).

### Rows it opens
R1.1 (with PF-8c and R1.5), R1.5 (with PF-4bs and J-5), R1.15 (with the sealed-key code row; CloudShell reads only), R1.97 (with AUD-2c part 1), R1.22 and R1.105 (with AUD-2, PF-11 and Stripe), R1.66 (only if A2.d is yes, plus PF-F3). Every AWS row still needs its code merged first. The founder's steps remove the account wait only.

---

## 2. Google OAuth test app (rows R1.43, R1.52 mailbox half, R1.112 Meet)

### What the code expects
* **Settings (PR #3659, draft, R1.43 part 0):** `PLATFORM_GOOGLE_CLIENT_ID` (plain, public) and `PLATFORM_GOOGLE_CLIENT_SECRET` (secret). The loader takes **both or neither**; with both unset, Google connections are off on that server. On staging, CDK sets the id from `GOOGLE_CLIENT_ID` in `deploy/cdk/lib/service.ts` and imports the secret **by name**, `xr/staging/PLATFORM_GOOGLE_CLIENT_SECRET` (`STAGE_SECRETS`). That secret must be encrypted with `alias/xr-staging-data` and hold the plain text Google shows, not Key/value JSON (`deploy/RUNBOOK-secrets.md` on #3659). Production has no Google client yet.
* **Redirect URI recorded so far:** `http://localhost:4400/api/front-office/me/calendar/callback` (25 Nov sitting). Staging's and the mailbox's (PF-19mc) callbacks are still to add. **Lead to confirm** the staging host and the final paths: FO-3s2 and PF-19mc are not built. The sitting's smoke test used `https://www.staging.lab.expatready.com`.
* **Scopes (least, from the rows):**
  * calendar (FO-3s2): free/busy read, calendar list read, event write;
  * mailbox (PF-19mc): read and send, no delete;
  * Meet: through the calendar event's conference data (FO-3s2), so no separate scope.

  The Data access page lists none yet. **Lead to confirm** the exact Google scope strings at Google's page. `calendar.events` is named in `design/outside-dependencies.md` row 3. The Gmail scopes are restricted: Google's verification plus a yearly security assessment are needed before real firms, not for Testing mode.
* **Test users:** Testing mode lets only listed test users consent; the founder's address is listed. Add any other Google account a walk uses. **Lead to confirm** which.

### What only the founder can do (4 steps)
1. **G1. Sign in (only if asked)** to https://console.cloud.google.com/auth/overview, project `expatready-staging`: his Google password and 2-step code.
2. **G2. One typed yes:** "Yes: add the redirect URIs, the scopes on the Data access page, and these test users." This is a settings change, so it needs his yes. The session does the clicks at https://console.cloud.google.com/auth/clients and https://console.cloud.google.com/auth/audience.
3. **G3. On the Mac (for the local sandbox proof FO-3s2 asks for):** paste the client secret into the Mac's secret prompt (see "Mac secrets" below). The session opens the page that holds it. **Lead to confirm** the source: the Secrets Manager value, or a new secret added in Google's console. If Google no longer shows an existing secret, a new one must be added, stored in `xr/staging/` as a new version, and the old one disabled, as `RUNBOOK-secrets.md` describes.
4. **G4. At the proof (later):** on the copy's "Connect Google calendar", sign in with the test Google account and press **Allow** on Google's consent page, then disconnect when the session asks. Only he may grant access to his account.

### How the Lead verifies
* The token swap with a fake code still answers `invalid_grant` (as on 25 Nov).
* The client's page lists exactly the agreed redirect URIs; Data access lists exactly the agreed scopes.
* `aws secretsmanager describe-secret --secret-id xr/staging/PLATFORM_GOOGLE_CLIENT_SECRET --query KmsKeyId` matches the target of `alias/xr-staging-data`.
* After FO-3s2: a busy event blocks a slot on the copy (R1.43 Done when).

### Rows it opens
R1.43 (FO-3s1-3s5, #3659), R1.52 mailbox half (PF-19mc and the rest; WhatsApp is separate), R1.112 Meet links (FO-3v later parts). None can finish before its code merges.

---

## 3. Stripe test mode (rows R1.91, R1.57; also helps R1.22, R1.61)

### What the code expects
* **App setting:** `PLATFORM_STRIPE_SECRET_KEY`, matching `sk_|rk_` + `test_|live_` + key. **A live key is refused** unless `PLATFORM_ENVIRONMENT=production` (`api/src/platform/config/settings.ts:47,152`).
* **Set-up script and relay (#3636, draft, R1.91 part 1):** they read **`STRIPE_TEST_SECRET_KEY`** first, then `PLATFORM_STRIPE_SECRET_KEY`. They accept **only `sk_test_…` or `rk_test_…`**, refuse `sk_live_`/`rk_live_` before any call, and refuse `PLATFORM_ENVIRONMENT=production` (`stripe-setup.ts` `keyProblem`). The script also prints two dashboard-only checklist lines: Smart Retries (up to 2 weeks), and the Canadian tax registrations under Dashboard › Tax.
* **Publishable key (`pk_test_…`):** **not read anywhere** in the app or #3636; payment and card pages are Stripe's hosted pages. Not needed.
* **Webhook secret:** **not needed for the walks.** The relay (`tests/journeys/stripe-relay.ts`) lists Stripe's own test events and signs each with a random `whsec_` made per run, so no endpoint is registered in Stripe (Lead 4's ruling on #3636). `PLATFORM_STRIPE_WEBHOOK_SECRET` and `PLATFORM_STRIPE_CONNECT_WEBHOOK_SECRET` (the latter has no `xr/staging/` secret in CDK yet) matter only when hosted staging takes real webhooks. Then the session makes the endpoint and the founder pastes its `whsec_` into Secrets Manager. Not today.
* **GitHub Actions:** one repo secret, `STRIPE_TEST_SECRET_KEY`, shared by R1.91 and R1.57, read only as `${{ secrets.STRIPE_TEST_SECRET_KEY }}` (Lead 4 and Lead 5 on #3636). **Set 25 Nov.** Still open from 25 Nov: check that it comes from the **"New business"** sandbox (the one in `xr/staging/`), not the first, unused sandbox (sitting, "Note after close").
* **R1.57 (j_57, #3692; FO-7c):** the test key plus **`J57_STRIPE_ACCOUNT`**, the firm's test connected account id (`acct_…`, not a secret), onboarded once in the sandbox by the session (P-824). The Lead plan calls this "Stripe test keys into the Mac environment" (STATE, `design/throughput-panel-2026-11-30.md` change 6).

### What only the founder can do (2 steps, plus 1 only if needed)
1. **S1. Sign in (only if asked)** to https://dashboard.stripe.com in the built-in browser: password and 2-step code. The session switches to the "New business" sandbox and opens Developers › API keys (https://dashboard.stripe.com/test/apikeys).
2. **S2. On the Mac:** reveal the **Secret key** (`sk_test_…`) and paste it into the Mac's secret prompt (see "Mac secrets" below). Never a `sk_live_` key.
3. **S3. Only if the Lead's check fails:** paste the same `sk_test_` key into GitHub › Settings › Secrets and variables › Actions › `STRIPE_TEST_SECRET_KEY` › Update. The session opens https://github.com/expat-ready/xpatready/settings/secrets/actions.

### How the Lead verifies
* The R1.91 live line (`check_pf16_stripe_setup.ts` with the secret, in its Actions job) runs twice, and the second run makes nothing.
* The account the key belongs to (`GET /v1/account` id, not secret) is the "New business" sandbox recorded in the 25 Nov sitting. **Lead to confirm** how to print that id in the job without the key.
* On the Mac, `stripe-setup.ts --dry-run` says "test-mode key from …", and j_57 W1 reads the account as ACTIVE from Stripe.

### Rows it opens
R1.91 (parts 1-4), R1.57 (FO-7c part 2, FO-7s2, j_57), and the Stripe half of R1.22 and R1.61.

---

## 4. BoldSign sandbox (row R1.54; also R1.55, R1.61)

### What the code expects
* **Setting:** `PLATFORM_BOLDSIGN_API_KEY` (secret, 16-512 characters of letters, digits, `+/=_-`; `settings.ts:51`). Staging reads it from `xr/staging/PLATFORM_BOLDSIGN_API_KEY`, which already holds the sandbox key.
* **Adapter (FO-6v, not built):** `api/src/front-office/signing/adapters/<vendor>.ts`, by `fetch` on `https://api-ca.boldsign.com`, behind `SigningPort`, where the provider name `BOLDSIGN` already exists (`signing/port.ts`). It checks **P-561's four conditions first and stops if any fails**:
  * a Canada-region account;
  * vendor emails off on every request;
  * no vendor AI and no vendor ID check;
  * no vendor integrations.

  Signer addresses given to the vendor are made up (`<signerId>@signers.invalid`) and every email is ours. **Plus one Mac check:** the conditions shown true on a real sandbox request, and three answers recorded: does the vendor's view show its own consent, how long its embedded link lives against our 30-minute session, and how Decline appears. "The sandbox key reaches the adapter only through PF-24's `Secret` from the local env file" (BACKLOG FO-6v, rev 16.18).
* **FO-6v is held:** "P-561 stands until the founder confirms or amends it after FO-5r". FO-5r is done; the founder's confirmation is the one thing missing.
* **Account settings for the four conditions:** the repository records only the reasons (`design/tech-gate-boldsign-residency-2026-11-14.md` on branch `lead-b-front-office`). The vendor's emails, AI processing and ID verification run in the US even for Canadian accounts; integrations' data too. It does **not** record which BoldSign menus to switch. **Lead to confirm** in `app-ca.boldsign.com`:
  * the account's email notification settings;
  * that identity verification is not on;
  * that AI features are not on;
  * that Settings › Integrations is empty.

  Emails are also switched off on every API request by the adapter.

### What only the founder can do (3 steps)
1. **B1. Type the P-561 decision:** "I confirm P-561: BoldSign on the four conditions" (or amend it). This lifts FO-6v's hold.
2. **B2. Sign in (only if asked)** to https://app-ca.boldsign.com and type "yes" to any setting change the session shows him (turning off vendor emails, ID verification or AI, or removing an integration). The session reads each setting first; anything priced stops.
3. **B3. On the Mac:** paste the sandbox API key into the Mac's secret prompt (see "Mac secrets" below). The session opens API › API Key ("expatready-staging"). **Lead to confirm** whether BoldSign shows an existing key again; if not, the value is copied from `xr/staging/PLATFORM_BOLDSIGN_API_KEY` in Secrets Manager.

### How the Lead verifies
* The free read `GET https://api-ca.boldsign.com/v1/document/list` answers 200 with the key on the Mac, as CloudShell did on 25 Nov. Sandbox limit: 50 requests an hour.
* FO-6v's Mac check records the four conditions and the three answers in its PR.
* j_54 W1 passes on main.

### Rows it opens
R1.54 (W1; W6 also needs FO-5s), R1.55 (withdraw cancels the vendor envelope, QA-770), R1.61 (with Stripe).

---

## Mac secrets: where the pasted keys go (Lead to confirm, one choice for all three)

* **Settled by the repository:**
  * on the Mac and in lane copies, a setting "is set in the shell that starts the copy; it never goes into a file in the repository" (`deploy/RUNBOOK-secrets.md` §6);
  * the root `.gitignore` ignores `.env` and `.env.*`;
  * the accounts register and FO-6v speak of "the git-ignored env file", but **no code loads an env file** (`start.sh` and `isolated.sh` only export defaults);
  * the push guard refuses secret-shaped lines.
* **Not settled:** the exact place on the Mac. Two options for the Lead, both outside the repository:
  * (a) **macOS Keychain.** The founder pastes into a hidden Terminal prompt (`security add-generic-password -s <name> -a "$USER" -w`). The shell that starts a copy reads it with `security find-generic-password -s <name> -w`. No file at all.
  * (b) A git-ignored env file outside the working copies (for example under the home folder, mode 600), sourced by the shell that starts the copy.

  Whichever is chosen goes in `product/ENVIRONMENT.md` (names only).
* **The AWS CLI is not installed on the Mac** (`which aws`: not found; no `~/.aws`), so the Mac cannot read Secrets Manager directly today; AWS work runs in CloudShell. If the Lead wants Mac-side reads instead of pastes, that is an install proposal for the founder (AWS CLI v2, official package from AWS), per the founder's missing-tools rule.

---

## Other things in the repository waiting on the founder for Release 1

| Item | Where | What he does |
|---|---|---|
| "AWS domain" (STATE, throughput panel change 6) | STATE line 5 and 11 | **Lead to confirm what is meant.** Staging already runs on `staging.lab.expatready.com` (22 Nov), and R1.24 is Works. The open domain work found is the later production move of `expatready.com` to Route 53 (`screens/PF-8b/dns-move.md`: copy every record, then NS at the registrar or Cloudflare) |
| SES production access | `design/outside-dependencies.md` row 5 | File the request in the SES console when the Lead says (needed before the first real outgoing client mail; the staging domain now exists) |
| Google app verification | outside-dependencies row 3, P-628 | File when the consent screen and privacy page are ready; plan 4-6 weeks; decision date 31 Dec (Cronofy fallback) |
| Production deploy approver | BACKLOG PF-8c | Name who presses it (A4 above) |
| R1.98 Question 1 | `qa/reports/2026-11-20-capability-R1.98.md` | LMIA is in R1.98 (P-607 (5)), but its Done when hands LMIA to "own capability rows" that do not exist: rule which |
| Provincial streams | BACKLOG AS-2d1, AS-2d2 (Questions 2, 3; P-607 (9)) | Confirm the streams the Lead proposes |
| WhatsApp lasting token | sitting 25 Nov; FO-11 | Paste the system-user token into a new `xr/staging/PLATFORM_WHATSAPP_TOKEN` when FO-11 is built; business verification before real sending (R1.52 WhatsApp half) |
| Old secrets to delete | sitting 25 Nov, close | Confirm permanent deletion of `expatready/staging/PLATFORM_BOLDSIGN_API_KEY` and Google's disabled secret (deletion cannot be undone) |
| Account safety gaps | `design/accounts-register.md` | Confirm 2-step on Stripe, Cloudflare and GoDaddy, the registrar lock and auto-renew, GitHub recovery codes; AWS billing currency to CAD (needs his card's security code) |
| BoldSign live plan price | outside-dependencies row 2 | Before launch: price the Enterprise API plan (Signority fallback) |
| Named people for on-call, support, breach | P-551, handover H-7 | Before the first customer |

## Count of founder steps

AWS 5 (A1-A3 today, A4 at PF-8c, A5 at R1.5's proof) · Google 4 (G1-G3 today, G4 at the proof) · Stripe 2, plus 1 only if the check fails · BoldSign 3. Sign-ins happen only if the built-in browser's session has expired.
