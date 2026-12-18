# Google OAuth verification pack for staff sign-in (CR-735), 18 Dec 2026

**Status:** prepared by the evidence lane, 18 Dec 2026 (brief GOOGLE-VERIFY-PREP, Lead 14). Read-only on Google: nothing was signed in to, created or submitted. US$0. Live AI off.
**Why:** the team's 15 Dec set says Google verification takes "at least 10 weeks before launch" (BP v1.8, risks; `evidence/requirements-diff-2026-12-18.md` §7.6 on https://github.com/expat-ready/xpatready/pull/7669). Social sign-in (P-1067, P-1075; PRs https://github.com/expat-ready/xpatready/pull/7585, https://github.com/expat-ready/xpatready/pull/7588, https://github.com/expat-ready/xpatready/pull/7591) uses Google through Cognito's built-in federation. P-1092: check the team's claim against Google's own pages.
**Relation to earlier packs:** `design/casa-ms-prep-2026-12-08.md` (https://github.com/expat-ready/xpatready/pull/5914) covers the Gmail and Calendar scopes (CASA) and Microsoft; `design/domain-check-2026-12-08.md` (https://github.com/expat-ready/xpatready/pull/5913) covers the domain. This pack covers **sign-in**, and §7 supplies Google quotes that #5914 could not get (its open point O-1).
**How sources were read:** `support.google.com` and `developers.google.com` were refused from the cloud copy twice (curl and a web-fetch agent, 18 Dec); the hosts were then allowed in this cloud environment (third try) and every Google quote below was read on **18 Dec 2026** from the page cited. AWS quote from `docs.aws.amazon.com`, same day.

## 0. The answer in five lines

1. **Sign-in asks only `openid email profile`, which are non-sensitive.** So sign-in needs **no OAuth app verification, only brand verification**, and only if we want our name and logo on Google's screen. Google states brand verification takes "a few minutes" (automated) or "2-3 business days" (manual).
2. **The "at least 10 weeks" does not hold for sign-in.** It is not on any Google page read. Google says sensitive scopes take "up to 10 days" and restricted scopes "several weeks", plus a yearly security assessment. Ten weeks is a fair planning buffer for **Gmail** (`gmail.readonly` is restricted), not for sign-in.
3. **Verification is per Google Cloud project, over every scope that project declares.** The runbook (#7585) puts the sign-in client in "the staging project", the same project as the Calendar and Gmail test clients. If production does the same, sign-in waits for Gmail's restricted review. **Recommendation:** a separate production project for sign-in, holding only the three sign-in scopes.
4. **Blocker found:** Google asks us to verify every domain in the client's redirect URIs. Our redirect is on `amazoncognito.com` (Cognito's prefix domain, #7585), which we cannot verify. Production needs a **Cognito custom domain** on expatready.com (for example `auth.expatready.com`).
5. **Fallback:** a sign-in-only project published without a name or logo needs no verification, and Google's 100-user cap applies only to apps asking for sensitive or restricted scopes. The 100-user pilot (team AG-10-67) applies to the **Gmail/Calendar** project while that review runs.

## 1. What our sign-in asks Google for (from the code)

| Where | What it says |
|---|---|
| #7588 `api/src/platform/identity/session/social.ts` (PR body, branch `claude/social-sign-in-api`) | "`/oauth2/authorize` with `identity_provider` (Cognito's page skipped), PKCE S256, `state`, `nonce`, scopes `openid email profile`" |
| #7585 `deploy/cdk` (PR body and `deploy/cdk/README.md`, branch `claude/social-sign-in-cdk`) | "the Google provider (scopes `openid email profile`, email, email_verified and names mapped)"; the Social client "scopes openid, email, profile" |
| #7585 `deploy/RUNBOOK-secrets.md` | Google client in "Google Cloud console › the staging project › Clients › Create client › Web application, authorized redirect URI exactly `https://expatready-staging-staff.auth.ca-central-1.amazoncognito.com/oauth2/idpresponse`; Data Access scopes openid, `.../auth/userinfo.email`, `.../auth/userinfo.profile` only (non-sensitive)" |
| #7591 `web/src/modules/platform/social-sign-in.tsx` | A link to our own server's start door (`/api/platform/session/social/start?provider=google`); the browser asks Google for nothing directly, so no JavaScript origin. |

The same Google project also holds (on `main`): `calendar.freebusy`, `calendar.calendarlist.readonly`, `calendar.events` (`api/src/front-office/calendar/google.adapter.ts:27-35`) and `gmail.readonly`, `gmail.send` (`ports/mailbox.ts:130`). The accounts register row 5 names that project "Google Cloud · staging project · OAuth test app (Calendar, Gmail scopes)", on the founder's personal Google account, "move to Expat Ready's own Google org before production (A93)" (`design/accounts-register.md:11`).

## 2. Which verification, and how long Google says

| # | Fact | Google's words (read 18 Dec 2026) | Source |
|---|---|---|---|
| V1 | Non-sensitive only → no app verification; brand verification only for name and logo | "If your app utilizes only non-sensitive scopes, it is not mandatory for your app to complete the app verification process. However, if you want your app to display an app name and logo on the OAuth consent screen, you will need to complete a lighter-weight verification process known as "brand-verification"." | https://support.google.com/cloud/answer/13463073 |
| V2 | Sign-in scopes are the non-sensitive ones | "An initial set of scopes that are necessary for Google Sign-In are pre-filled in the Non-sensitive scopes section." | https://developers.google.com/identity/protocols/oauth2/production-readiness/brand-verification |
| V3 | When brand verification is needed | "Your app requires verification if it meets all the following criteria: In the Google API Console, your app's configuration is set for a user type of External and a published status of Published. … You want your app to display a logo or display name on the OAuth consent screen." | same brand-verification page |
| V4 | Brand verification time | "The automated brand verification process typically takes a few minutes after you click the Verify Branding button. In some cases, where a result cannot be automatically determined, your app may undergo a manual review process that usually takes 2-3 business days." | same brand-verification page |
| V5 | A verified result expires if not published | "Compliant verification results are valid for 7 days. If you don't publish within that timeframe, the status will change to Need to re-verify and you will have to run the brand verification again." | same brand-verification page |
| V6 | Sensitive-scope time (for comparison) | "The sensitive scope verification process can take up to 10 days to complete." | https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification |
| V7 | Restricted-scope time (Gmail) | "the system must undergo an annual security assessment from an independent, third-party assessor that is approved by Google. For this reason, the restricted scopes verification process can potentially take several weeks to complete. Note that all apps must complete the brand verification step first, which typically takes 2-3 business days" | https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification |
| V8 | Verification is per project, over the scopes it declares | "a project can contain one or more OAuth clients, configure APIs for use by those clients, and configure an OAuth consent screen" and "If any of your OAuth clients aren't ready for production, we suggest that you delete them from the project that's requesting verification." Also: "Your app's verification requirements are guided by the scopes you added in this step." | brand-verification page; https://support.google.com/cloud/answer/13461325 |
| V9 | Separate test and production projects | "we recommend that you have different projects for testing and production environments." and "It is a recommended best practice to have separate cloud projects for development/testing and production/publishing." | brand-verification page; https://support.google.com/cloud/answer/13461325 |
| V10 | Gmail scope classes (for the separate Gmail project) | Under "Sensitive scopes": "`https://www.googleapis.com/auth/gmail.send` Send email on your behalf." Under "Restricted scopes": "`https://www.googleapis.com/auth/gmail.readonly` View your email messages and settings." | https://developers.google.com/workspace/gmail/api/auth/scopes |

**Verdict on the team's claim (P-1092):** "at least 10 weeks" is **not stated by Google** on any page read. For sign-in alone Google states minutes, or 2-3 business days. For the Gmail project Google states "several weeks" plus a yearly assessment, and its Security Checkup note adds: "Depending on the sensitivity of the data being requested, verification might require several months for the app to complete" (https://support.google.com/cloud/answer/7454865). So the 20 Dec submission date stays right for **Gmail/CASA** (`design/casa-ms-prep-2026-12-08.md`), but it is not a deadline for **sign-in**.

## 3. What Google asks for, and where we stand

| Item | Google's requirement (quote, read 18 Dec 2026) | Ours today | Missing → owner |
|---|---|---|---|
| App name | Branding page: "App name: This is the name of the app that would appear on the user's consent screen." (13461325) | "Expat Ready" (product name, `CLAUDE.md`) | — |
| Logo | "This is the logo of the app you want to display on the user consent screen" (13461325). File rules: **not stated on the pages read**; the console shows them at upload. | SVG only: `prototype/studio/web/public/brand/expat-ready-notagline.svg` | A PNG export → screens lane (or skip the logo at first: the name alone still means brand verification, V3) |
| Home page | "The homepage must be hosted on a verified domain you own"; "must describe your app's functionality to its users. Your homepage can not be only a login page"; "You must add the link of your privacy policy to your homepage" (https://support.google.com/cloud/answer/13464321) | **Missing.** No public page on expatready.com; no row (`design/domain-check-2026-12-08.md` §2) | A public home page on expatready.com → a screens lane, by ~20 Dec (§8 answer 3); DNS/hosting step → the founder |
| Privacy policy | "hosted within the same domain as your application's home page"; "must disclose the manner in which your application accesses, uses, stores, or shares Google user data" (brand-verification page) | **Missing on the domain.** In-app `/legal/privacy` exists (`web/src/modules/platform/legal/legal-text.ts`), Sample wording, no Google section | Text: §4 below (Unconfirmed: no counsel) → the screens lane builds the page, Sample and labelled (§8 answer 3); publishing → the founder's decision |
| Terms URL | "App ToS: Link to the app's Terms of Service." (13461325); "optional terms of service" (brand-verification page) | In-app `/legal/terms` exists, not live on the domain | Same as privacy policy |
| Authorised domains | "The Authorized domains section … needs to contain the top private domains that are used in the URIs of the App domain section … also needs to include the redirect URIs or JavaScript origins authorized in your "Web application" OAuth application types." (brand-verification page) | expatready.com decided (P-607). **Redirect today is `*.amazoncognito.com`**, which we cannot verify | **Cognito custom domain** `auth.expatready.com` for production → row GOOGLE-SIGNIN-DOMAIN, shaped by the Lead (§8 answer 2; #7585 forbids `CustomDomainConfig` today, `deploy/cdk/lib/service-checks.ts:992`); ACM certificate and DNS record → the founder |
| Domain ownership | "Verify ownership of your project's authorized domains within the Google Search Console. Use a Google Account that's associated with your API Console project as an Owner or an Editor." (brand-verification page) | **Unknown**: no record of Search Console verification | The founder (sign-in, DNS TXT at Cloudflare) |
| Support email | "User support email: This should be the email address where the user can reach out for support." (13461325) | **Not on record.** Only a Sample address in code (`support@expatready.example.com`) | A role address on expatready.com (a Google Group such as `support@`) → the founder. Whether the console lists groups: **not stated on the pages read**; check in the console |
| Developer contact | "Contact information that Google can use to contact you … It is critical to always have this information up-to-date" (13461325) | Not set | The same role address → the founder |
| Demo video | Asked "for sensitive scopes" ("providing detailed justification and a video demonstration for sensitive scopes", sensitive-scope page) | **Not needed for sign-in** (non-sensitive only). Needed for the Gmail/Calendar project (shot list in #5914 §3) | — |
| Scope justifications | "Prepare a detailed justification for each requested sensitive scope" (sensitive-scope page) | **Not needed for sign-in.** Short lines drafted in §4 in case the form asks | — |
| Production project under our organisation | "Internal … The project must be owned by the organization" (brand-verification page; applies to internal apps, ours is External); A93 asks the move | Staging project on the founder's personal account | A new production project under expatready.com's Workspace → the founder |

## 4. Text the founder pastes

**App name:** `Expat Ready`
**Application home page:** `https://expatready.com` (once live)
**Privacy policy link:** `https://expatready.com/privacy` (once live)
**Terms of service link:** `https://expatready.com/terms` (once live)
**Authorised domain:** `expatready.com`
**User support email and developer contact:** the role address chosen (not stated yet)
**Scopes (Data Access):** `openid`, `https://www.googleapis.com/auth/userinfo.email`, `https://www.googleapis.com/auth/userinfo.profile`, nothing else.
**Authorised redirect URI (Clients):** `https://auth.expatready.com/oauth2/idpresponse` (the Cognito custom domain; the path `/oauth2/idpresponse` is the one in the #7585 runbook).

**Scope lines, if the form asks (not required for non-sensitive scopes):**
- `openid`: "Signs an invited member of an immigration firm's staff in to Expat Ready with their Google account, instead of a password."
- `userinfo.email`: "Matches the Google account to the staff invitation by its email address; we refuse any account whose address was not invited."
- `userinfo.profile`: "Shows the staff member's name on their Expat Ready account. Nothing else is read."

**Privacy policy points for the sign-in section** (every point **Unconfirmed: no counsel**; a lawyer or the founder's explicit decision before publishing):
1. When a staff member chooses "Continue with Google", we receive from Google their account identifier, email address, whether Google has verified that address, and their name. *Unconfirmed: no counsel.*
2. We use it only to sign that person in and to show their name in the product. We do not read Gmail, Drive or Calendar through sign-in. *Unconfirmed: no counsel.*
3. We store the Google account identifier linked to their staff account, and their email and name. Our sign-in service (Amazon Cognito, in Canada, ca-central-1) holds them. *Unconfirmed: no counsel.*
4. We do not sell this data, use it for advertising, or share it, except with the service providers that run the product or where the law requires. *Unconfirmed: no counsel.*
5. Unlinking: a staff member can remove Google sign-in from their own security settings, as long as they keep a password and an authenticator, so no one is locked out. They can also remove access in their Google Account. (Lead 15, 18 Dec: the unlink control is built after Sunday 20 Dec; until it ships, this point stays out of the published text.) *Unconfirmed: no counsel.*
6. Limited Use statement (wording to match the policy page; required where the policy applies): "Expat Ready's use and transfer to any other app of information received from Google APIs will adhere to the Google API Services User Data Policy, including the Limited Use requirements." The policy itself (https://developers.google.com/terms/api-services-user-data-policy, read 18 Dec 2026) says: "Limited Use: Your use of data obtained via the product's specified scopes must comply with the below requirements." *Unconfirmed: no counsel.*

## 5. The founder's click steps (sign-in project), one per line

"**His**" = needs his sign-in, 2-step code, terms or a DNS change; the desk reads each line aloud and waits. Pages are the Google Auth Platform pages named on the brand-verification page (Branding, Audience, Clients, Data Access, Verification Center). Start only when §3's home page, privacy policy, terms and `auth.expatready.com` are live.

1. **His:** open https://search.google.com/search-console signed in with Expat Ready's Workspace admin account; enter the 2-step code.
2. Press **Add property**, choose **Domain**, type `expatready.com`, press **Continue**.
3. Copy the TXT value Search Console shows.
4. **His (DNS):** in Cloudflare, open expatready.com › DNS › Records › **Add record**: Type `TXT`, Name `@`, Content = the copied value; press **Save**.
5. Back in Search Console press **Verify**; wait for "Ownership verified" (DNS can take a while; retry later if not).
6. **His:** open https://console.cloud.google.com/projectcreate; Project name `Expat Ready Sign-in`; Organization `expatready.com`; press **Create**.
7. Open https://console.cloud.google.com/auth/overview with the new project selected; press **Get started**.
8. App name `Expat Ready`; User support email: the role address; press **Next**.
9. Audience: choose **External**; press **Next**.
10. Contact information: the role address; press **Next**.
11. **His (terms):** tick the agreement to the Google API Services User Data Policy; press **Continue**, then **Create**.
12. Open **Branding**: Application home page `https://expatready.com`; privacy `https://expatready.com/privacy`; terms `https://expatready.com/terms`.
13. Under Authorised domains press **Add domain**, type `expatready.com`.
14. Developer contact: the role address; press **Save** (saved as Draft Branding).
15. Open **Data Access**, press **Add or remove scopes**; tick `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile` only; press **Update**, then **Save**.
16. Open **Clients**, press **Create client**; Application type **Web application**; Name `Cognito production`.
17. Under Authorised redirect URIs press **Add URI**, type `https://auth.expatready.com/oauth2/idpresponse`; press **Create**.
18. **His:** copy the client secret straight into AWS Secrets Manager as `xr/production/PLATFORM_GOOGLE_SIGNIN_CLIENT_SECRET` (plain text, as the #7585 runbook says for staging); copy the client ID to the desk.
19. Open **Audience**, press **Publish app**, then **Confirm**.
20. Open **Branding**, press **Verify Branding**; wait a few minutes.
21. If the status is **Ready to publish**, press **Publish branding** (within 7 days, V5). If issues are listed, read them to the desk: fix them, or press the button to request manual review (2-3 business days, V4).
22. The desk records the date, the project ID and the status in the private records (P-557).

**22 steps, 5 marked his** (1, 4, 6, 11, 18); the rest run under his signed-in session, the desk guiding. The Gmail/Calendar project's submission is a separate sitting (`design/casa-ms-prep-2026-12-08.md` §5 B1-B9).

## 6. Fallback if verification runs late

| Case | Google's words (read 18 Dec 2026) | Effect for us |
|---|---|---|
| Sign-in project, branding not verified | V3: verification is required only if we "want [our] app to display a logo or display name on the OAuth consent screen". An unverified app is defined as one "that requests a sensitive or restricted OAuth scope" (https://support.google.com/cloud/answer/7454865). | Publish without name and logo: sign-in works for any firm, with no user cap. What Google's screen shows instead of our name: **not stated on the pages read**. |
| Gmail/Calendar project, review pending | "100 new users in total, after the app presents the unverified app screen" (quota table); "the unverified app screen will be displayed before the consent screen, and your app will be limited to 100 new users until it is verified." (https://support.google.com/cloud/answer/7454865) | The team's pilot allowance (AG-10-67): at most 100 staff connect Gmail or Calendar, each sees the warning first. Whether the count can be reset: **not stated on the page read** (#5914 recorded "cannot be reset" from the brief; not found on 7454865 today). |
| Testing status (either project) | "Your app is still subject to a tester warning screen, as shown in figure 2, a user cap is in effect, and the refresh token lifetime is limited." (brand-verification page) | Only for named test users; not a pilot route for firms. |

## 7. Quotes that close #5914's open point O-1 (Gmail/Calendar project)

| #5914 [brief] item | Google's words, read 18 Dec 2026 | Source |
|---|---|---|
| gmail.readonly Restricted, gmail.send Sensitive | V10 above | Gmail scopes page |
| CASA, yearly | "To standardize our security assessment we use the App Defense Alliance and the cloud application security assessment framework (CASA)." "must be reverified for compliance and complete a security assessment at least every 12 months after your assessor's Letter of Assessment (LOA) approval date." | restricted-scope-verification page |
| Video rules | "Upload the video to YouTube Studio and set its Visibility as Unlisted." "Show the OAuth grant process that users will experience, in English." "Show that the browser address bar of the OAuth consent screen correctly includes your app's OAuth client ID." "demonstrate the functionality that's enabled by each sensitive scope that you request." | sensitive-scope-verification page |
| Calendar scope classes (O-2) | The Calendar scopes page lists meanings but **no classes** (https://developers.google.com/workspace/calendar/api/auth). The sensitive-scope page gives "reading events stored in Google Calendar" as an example of a sensitive scope. | still open |

## 8. Questions for the tech lead, and Lead 15's answers

Answers from Lead 15, relayed by Founder desk 6 at 08:4x IST on 18 Dec 2026.

1. **Should sign-in get its own production Google project, or share one project with Gmail and Calendar (and then wait for CASA)?**
   **Answer: YES, a separate production project.** It is industry practice, and verification is per project (V8). The staging project stays a test project. The founder creates the production project (free; it is an account step, so it is his). The exact fields he fills are §4 and §5 steps 6-21.
2. **Who shapes the CDK row for the Cognito custom domain `auth.expatready.com`? It reverses #7585's "prefix domain only" check.**
   **Answer: the Lead shapes row GOOGLE-SIGNIN-DOMAIN.**
3. **Who builds the public home page on expatready.com with privacy and terms, and does the founder publish the Sample legal text (no counsel)?**
   **Answer: a screens lane** builds a public home page and a privacy policy page on the verified domain, within the ~20 Dec date. The text stays Sample, and is labelled so, until the founder decides to publish. Legal wording is marked "Unconfirmed: no counsel". Publishing a privacy policy is the founder's decision.
4. **Can a staff member unlink Google sign-in (privacy point 5)?**
   **Answer: yes, from their own security settings,** but only while they keep a password and an authenticator, so no one is locked out. Built after Sunday (20 Dec). Privacy point 5 in §4 is updated to match.
