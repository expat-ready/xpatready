# Staging personas: who you can sign in as, and how (17 Dec 2026)

Row STAGING-PERSONAS (evidence lane, founder's ask typed to Founder desk 2, 07:21 IST 17 Dec). Staging: https://app.staging.lab.expatready.com, matching main 509a198a8c. The firms and people are **Sample and fictional**. No password, authenticator key or code is on this page: you read them yourself from AWS (section 3).

`S` = `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio`. Every fact names its file:line on main 509a198a8c or a GitHub Actions run id.

## 1. In one minute

* **You can sign in on staging today as 3 firm staff and 3 of our content staff.** Each needs: the email, the password, then a 6-digit code from an authenticator app on your phone. All three come from one AWS secret per group (section 3).
* **No client can sign in on staging yet**: client sign-in is "not set up on this server yet" on the AWS copy (`S/api/src/platform/client-identity/service.ts:36`; `S/api/src/platform/integrations/adapters.ts:8`). Show clients on the local copy (section 4).
* **The golden family case (Film 1's data) is not on staging.** The smoke firm's case list was empty at the last walk (run 49939590050: "QA-1075: the case list shows no case to open for the smoke staff user's firm"). No workflow loads it: show the story on the local copy (section 5).
* **Sign-up email does not arrive on staging today.** Lane STAGING-SIGNUP-EMAIL (section 6).

## 2. The personas on staging

| # | Persona | Firm | Role | Sign-in email | Where it is kept | Made by |
|---|---|---|---|---|---|---|
| 1 | **Firm Owner** (the "smoke staff user") | `sample-firm` (Sample) | Owner: holds staff management (`agent/staff:manage`) | in the secret only (field `email`) | `xr/staging/SMOKE_STAFF_TOTP`, top-level `email`, `password`, `totpKey` | the founder once, by the first-Owner invitation (`S/deploy/RUNBOOK-deploy.md:49-53`, `:55` "made the way the smoke user was") |
| 2 | **Case officer** (the "leaver") | `sample-firm` (the Owner's own firm) | Case officer | `leaver-r15c4@staging-walk.example.com` | same secret, field `leaver` | run 49103764832 (staging-wall-user, kind leaver, real run, 13 Dec) |
| 3 | **Second-firm Owner** (the "wall" user) | `sample-demo` (Demo firm, Sample) | Owner | `wall-owner@sample-demo.example.com` | same secret, field `wall` | run 49068944051 (staging-wall-user, kind wall, real run, 13 Dec) |
| 4-6 | **Our content staff**: author, reviewer, approver | none (ExpatReady's own staff) | content author / content reviewer / content approver | `content.author.sample@expatready.example.com`, `content.reviewer.sample@…`, `content.approver.sample@…` | `xr/staging/CONTENT_STAFF`, one entry per email | run 49650627276 (staging-content-staff, real run, 15 Dec) |
| — | **Client by link** | — | — | — | — | **not possible on staging today** (section 1) |

Evidence per row:
1. Firm Owner on `sample-firm`: `product/screens/STAGING-SEED-2/review.md:280` ("The smoke user is on `sample-firm`"); holds `agent/staff:manage`: run 49103764832 ("the smoke user signs in, is on its firm with agent/staff:manage"); the secret's shape `{"email","password","totpKey"}`: `S/deploy/RUNBOOK-deploy.md:53`; read by `.github/workflows/staging-walk.yml:190`, `.github/workflows/load-sec3.yml:103`.
2. Case officer: `.github/workflows/staging-wall-user.yml:18-22`; email default `S/tools/staging-wall-user.sh:40`, `:50`; run 49103764832 ("invited as the smoke user and accepted in the task (Case officer, no email)").
3. Wall Owner: `.github/workflows/staging-wall-user.yml:1-6`; firm and email defaults `S/tools/staging-wall-user.sh:28-30`, `:52`; run 49068944051 ("sample-demo's first Owner was invited and accepted").
4-6. Content staff: `.github/workflows/staging-content-staff.yml:1-4`; emails `S/tools/staging-content-staff.sh:38`; secret shape `{"<email>": {password, totpKey}}`: `S/tools/staging-content-staff.sh:6`, `:35`; run 49650627276.

### What each persona sees (main screens)

* **Firm Owner (`sample-firm`)**: firm staff Home (`/home`), the case list (`/cases`, empty today), My account › Profile with its passkeys (`/account`); staff management (it can invite and deactivate staff: the walk deactivates and reactivates the Case officer as this user, run 49939590050). Routes: `S/web/src/modules/platform/routes.tsx:61` (Home), `S/tests/check_r15_staging_walk.ts:138`, `:439`.
* **Case officer (`sample-firm`)**: Home and the firm's case list (empty today; run 49939590050 "no case of theirs to read"). No staff management.
* **Second-firm Owner (`sample-demo`)**: the same staff pages, for its own firm only. Its point is the **wall between firms**: it must never see `sample-firm`'s cases or leads (deploy smoke check 8, `S/deploy/RUNBOOK-deploy.md:55`, `:65`). `sample-demo` has no cases.
* **Content staff**: our Console, title "Sign in to ExpatReady · Console" (`S/web/src/modules/system/contract.ts:41`), at `/system` (`S/web/src/modules/system/routes.tsx:26`); each holds exactly one content role (run 49650627276; `S/tools/staging-content-staff.sh:110`). Staging has no released program content (section 5), so the content pages are near empty.

### How to sign in (firm staff, personas 1-3)

1. Open https://app.staging.lab.expatready.com/account. The card says **"Sign in to your firm"** (`S/tests/check_r15_staging_walk.ts:138-140`; `S/web/src/modules/platform/frame.tsx:57`).
2. Type the **Email** and the **Password** (from the secret, section 3), then **Next**.
3. Type the **6-digit code** your authenticator app shows for that persona (section 3, step 8). You land on **Home** (run 49949185125, the filmed sign-in: "the authenticator code typed: Home").
4. To switch persona: **Sign out** first (run 49949185125: "Sign out: the sign-in card").

Content staff: the same three steps at https://app.staging.lab.expatready.com/system.

### Four cautions (from the workflows)

* **Do not change any of these passwords or remove their authenticator or passkey.** Every deploy's smoke test and the staging walk sign in with exactly these values (`.github/workflows/staging-walk.yml:14-17`, `:38-43`; `S/deploy/RUNBOOK-deploy.md:41`). The Owner keeps 1 passkey; the walk adds one and removes it again (run 49939590050).
* **One person, one session**: signing in as the Owner or the Case officer ends any other session of that person (run 49939590050: "one person holds one session at a time"). A deploy or a staging walk running at that minute can sign you out, and you can make their check fail. Show it when no deploy is running (GitHub › Actions › deploy: nothing yellow).
* **The Case officer is deactivated and reactivated by every staging walk** (`.github/workflows/staging-walk.yml:37-43`); if it says your session ended, sign in again.
* **A code works once**: wait for the next code if a sign-in in the same 30 seconds used it (`S/deploy/RUNBOOK-deploy.md:53`).

## 3. Where the secrets are, and how you read them yourself

| Secret (AWS Secrets Manager, region **ca-central-1**, Canada (Central)) | Holds | Named in |
|---|---|---|
| `xr/staging/SMOKE_STAFF_TOTP` | Owner: `email`, `password`, `totpKey`; `wall`: the same three; `leaver`: the same three | `.github/workflows/staging-walk.yml:15`, `:190`, `:196-197`; `staging-wall-user.yml:2`; `load-sec3.yml:7`, `:103`; `S/deploy/RUNBOOK-deploy.md:51-57` |
| `xr/staging/CONTENT_STAFF` | one entry per content email: `password`, `totpKey` | `.github/workflows/staging-content-staff.yml:4`; `S/tools/staging-content-staff.sh:6`, `:35` |

No other secret is named by these four workflows (staging-reset uses none: `.github/workflows/staging-reset.yml:20`).

**Read a value (AWS console, about 2 minutes):**
1. Sign in to the AWS console with your own account (the staging account).
2. Top right, the region menu: choose **Canada (Central) ca-central-1**.
3. In the top search box type **Secrets Manager** and open it.
4. In **Secrets**, click **xr/staging/SMOKE_STAFF_TOTP** (or **xr/staging/CONTENT_STAFF**).
5. On the **Overview** tab, in **Secret value**, click **Retrieve secret value**.
6. Click **Plaintext** (the nested `wall` and `leaver` entries show fully only there). The Owner's fields are at the top level; the wall user's under `"wall"`; the Case officer's under `"leaver"`.
7. Copy the `email` and `password` you need into the sign-in page. Do not paste them anywhere else (no chat, no document, no git).

**Add a persona's authenticator to your phone (once per persona):**
8. In your authenticator app (Google Authenticator, Microsoft Authenticator, 1Password …) tap **+**, then **Enter a setup key** (not "Scan a QR code").
9. Account name: the persona, e.g. "Staging Owner". Key: that persona's `totpKey` value from step 6. Type: **Time based**. Tap **Add**.
10. The app now shows that persona's 6-digit code, new every 30 seconds. This is the code for sign-in step 3. Close the secret's page in AWS when done.

## 4. The local copy (http://localhost:4400): the role picker

Start: `zsh S/start.sh` → http://localhost:4400 (`S/start.sh:4`, `:21`). Its sign-in page is a role picker: **simulated people, no passwords** (`S/web/src/pages/sign-in.tsx:2`, `:46`); clients usually arrive from their case by the case officer's "Hand to Client A" (`sign-in.tsx:63`). One line per role (`S/web/src/lib/simulated-people.ts:16-25`):

* **Configuration author** (ExpatReady staff): sets up and submits pathways.
* **Content reviewer** (ExpatReady staff): signs the immigration content.
* **Approver** (ExpatReady staff): releases what others prepared.
* **Case officer** (firm): opens cases and prepares forms.
* **Representative** (firm, firm admin): reviews filings before they are filed.
* **Second representative** (firm): reviews filings on the cases they represent.
* **Front office** (firm, accounts): runs leads, bookings and the firm's billing.
* **Solo representative** (solo firm): runs a one-person firm's cases end to end.
* **Client A** (client, principal applicant): answers the questions on their application.
* **Client B** (client, principal applicant): answers the questions on their application.

The golden story (Film 1's family case) is loaded on the local copy by `bash S/tools/demo-golden.sh` (local only: `S/tools/demo-golden.sh:1-12`).

## 5. Is the golden family case on staging? No.

* The last staging walk found **no case** on the Owner's firm: run 49939590050 (17 Dec 00:15 UTC), "WARN walk: QA-1075: the case list shows no case to open for the smoke staff user's firm".
* **No workflow loads it.** `demo-golden.sh` runs on `http://localhost` only (`S/tools/demo-golden.sh:12`, `:21-22`), and the demo routes answer 404 off a local copy (`product/design/sample-estate-2026-12.md:50`). The staging reset loads the Sample firms, their front office, settings and the five provincial streams, and explicitly **no case** (`S/tools/staging-reset.ts:14-26`).
* The staging reset's last runs: 49291479733 (dry run, 14 Dec 12:57 UTC: "Sample firms here: sample-firm, sample-solo", success) and 49305975887 (real run, `dry_run` false, 14 Dec 14:12 UTC: firms, front office and settings done; **all five provincial streams FAILED** with 401 "Simulated people work only on a local copy", exit 1). So staging also holds **no released program**, and the deploy smoke test's one Sample case cannot open (it needs a released combination: `S/deploy/RUNBOOK-deploy.md:41`).
* **The run that would load the reset's data** is staging-reset (Actions › staging-reset › Run workflow, branch main, `dry_run` unticked: `.github/workflows/staging-reset.yml:24-30`); re-running it today fails the same way on the streams until that 401 is fixed. **No run loads the golden family case on staging**: that is a new row for the tech lead (the Sample estate design, `product/design/sample-estate-2026-12.md:58`, names the gap).
* **For today's show:** walk the sign-in, Home, Profile and the firm wall on staging; show the family case story on the local copy.

## 6. Sign-up

**The sign-up email does not arrive on staging today.** Cognito's own email is suppressed on staging (`S/tools/staging-wall-user.sh:30`: "Cognito's own email is suppressed, so no mail goes to it"), and every staging person above was made with no email. Lane **STAGING-SIGNUP-EMAIL** owns the fix (no BACKLOG row or PR by that name at 07:4x IST 17 Dec; branch `claude/runtime-signupmail` exists on origin). Do not demo sign-up on staging until that lane reports it works.
