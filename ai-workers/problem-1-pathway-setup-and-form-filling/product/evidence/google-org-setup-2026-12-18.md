# Expat Ready's own Google Cloud organisation (GOOGLE-ORG-SETUP), 18 Dec 2026

**Status:** prepared by the evidence lane, 18 Dec 2026 (brief GOOGLE-ORG-SETUP, Lead 15, 09:2x IST; P-1105, the founder chose "Pause; set up expatready.com first"). Read-only: no DNS, Google account, Workspace or Cloud setting was changed or signed in to. US$0. Live AI off.
**Why:** production Google sign-in (CR-735, ~20 Dec) and the Gmail/Calendar security review need a Google Cloud project that belongs to Expat Ready. Today the product domain is a **secondary domain inside the other company's Google account**; project creation offers that company's organisation or "No organisation".
**Context:** the verification pack `evidence/google-verification-pack-2026-12-18.md` (https://github.com/expat-ready/xpatready/pull/7684) §5 (click steps; step 6 picks "Organization `expatready.com`") and §8 (Lead 15: a separate production project for sign-in). Search Console already verifies expatready.com by DNS TXT (brief).
**Backlog row:** the brief names `product/BACKLOG.md` › GOOGLE-ORG-SETUP as the spec; that row is **not on `main`** at bb135fc0 (grep, 18 Dec) and no open PR carries it, so the brief is the spec used here.
**How sources were read:** Google's Workspace and Cloud help pages now redirect from `support.google.com/a` and `cloud.google.com` to `knowledge.workspace.google.com` and `docs.cloud.google.com`, which this cloud environment refused (try 1). The founder allowed those hosts plus `workspace.google.com` on the environment's approval card (try 2), and every page below was then read on **18 Dec 2026** with curl. The Workspace pricing page fills its prices by script from a host still refused (`www.gstatic.com`), so prices are quoted from Google's billing help pages instead. URLs are given as read (after redirects).

## 0. The answer in six lines

1. **Google documents two ways to get an organisation for a domain:** sign up for **Google Workspace** or **Cloud Identity** with that domain; the organisation is created automatically, and "an organization resource is associated with exactly one domain" (O1). A domain can be in only one Google account: "it can't be used with any other Google Account" (D7), and sign-up gives "This domain is already in use" until it is removed from the other account (D5). A third kind, the **standalone organisation**, has no domain and is only for new Google Cloud customers (O4): it does not fit.
2. **Cloud Identity Free costs US$0 but hosts no mailbox** ("identity management without Workspace Gmail inbox hosting", C1). So if the founder's mailbox on the product domain is to stay on Google, the new account must be **Google Workspace**: Business Starter is **US$8.40 per user per month** (Flexible) or **US$7** (annual commitment) (P1, P2).
3. **The organisation can be created today without touching the domain or the mail.** Google's own "separate an account into two" route starts the new Workspace account on a **placeholder subdomain** (its example `temp.example.com`) while the real domain still sits in the old account (S1), then switches the primary domain later; on that switch "there's no impact to your projects or resources. The Google Cloud organization resource display name might take several days to update" (D8). So the production sign-in project can be created in **our** organisation before ~20 Dec, and the mail move can follow at a quiet time.
4. **Moving the domain out stops mail and sign-in at that domain until it is added to the new account:** "your users can't use Gmail, Drive, and other services until you add and verify the domain in your new Google Workspace account", with a wait of "up to 24 hours" (S4) and "you might not be able to use your secondary or alias domain for up to 48 hours" (S2); 7 days if the old account was bought from a reseller (D5). **No Google-documented zero-downtime path fits us:** the one that avoids it (Domain Transfer Divestiture) is a Google Professional Services offer whose destination needs "a minimum of 5 users" (V1, V2).
5. **The MX record does not change:** every Workspace account uses the same value, `smtp.google.com` (M1); older `aspmx` values "are still supported" (M1). What changes is which Google account answers for the domain.
6. **Recommendation:** a new **Google Workspace Business Starter** account for Expat Ready (about **US$8.40 a month**: one mailbox, the admin on a free Cloud Identity licence), created today on `temp.expatready.com`; production sign-in project in it today; mail moved in one **weekend window of up to 48 hours** of no mail at `@expatready.com` (§5).

## 1. Ways to get a Google Cloud organisation, and the one-domain rule

| # | Fact | Google's words (read 18 Dec 2026) | Source |
|---|---|---|---|
| O1 | Organisation comes with Workspace or Cloud Identity, one domain each | "An organization resource is available for Google Workspace and Cloud Identity customers" … "Once you have created your Google Workspace or Cloud Identity account and associated it with a domain, your organization resource will be automatically created for you." "Each Google Workspace or Cloud Identity account is associated with exactly one organization resource. An organization resource is associated with exactly one domain, which is set when the organization resource is created." | https://docs.cloud.google.com/resource-manager/docs/creating-managing-organization |
| O2 | When it appears | "If you are an existing Google Cloud user, the organization resource will be created for you when you create a new project or billing account (if one doesn't already exist). Any projects you created previously will be listed under "No organization", and this is normal." | same page |
| O3 | Super admin warning | "we recommend against using Google Workspace or Cloud Identity super administrator accounts for day-to-day management of your organization resource." "all users in your domain are automatically granted Project Creator … and Billing Account Creator … IAM roles at the organization resource level." | same page |
| O4 | Standalone organisation (no domain) | "Standalone organizations let you create and manage the root node of your Google Cloud resource hierarchy without Cloud Identity or a custom DNS domain." "Don't use a domain name. Domain names are reserved for Cloud Identity and Google Workspace organizations only." "Standalone organizations are available for all new Free Trial Google Cloud customers … Standalone organizations aren't available for existing Google Cloud accounts." | https://docs.cloud.google.com/resource-manager/docs/standalone-organization-overview |
| C1 | Cloud Identity Free: what it needs, no mailbox | "Cloud Identity Free: You need your company's domain name and the administrator username and password to your domain registrar to get started." "Cloud Identity Free and Premium provide identity management without Workspace Gmail inbox hosting. To receive system notifications (such as Google Cloud project migration invitations), the customer's domain must have an active external email service or mail forwarding configured for their administrator email address." | https://docs.cloud.google.com/identity/docs/how-to/set-up-cloud-identity-admin |
| C2 | Cloud Identity Free inside a Workspace account | "If you're a Google Workspace customer … Go to Billing > Buy or upgrade … In Categories, click Cloud Identity. In Cloud Identity Free, click Get Started." | same page |
| C3 | Cloud Identity Free licences | "By default, the free edition of Cloud Identity provides 50 user licenses. If you need additional free licenses, you can request them at no cost" | https://cloud.google.com/identity/pricing |
| C4 | Free licence is automatic | "The free edition of Cloud Identity uses site-based licensing … When you add a new user, they automatically get a free Cloud Identity license. They also get any licenses you assign for a different service, such as Google Workspace" | https://docs.cloud.google.com/identity/docs/how-to/how-licensing-works-for-cloud-identity |
| D5 | "Domain already in use" causes | "You recently removed this domain from another managed Google account. It can take 24 hours (or 7 days if you purchased your account from a reseller) before you can use the domain with a new account." … "You're using the domain with another managed Google account that you own. If so, remove the domain from the other account." | https://knowledge.workspace.google.com/admin/support/troubleshooting/cant-sign-up-my-domain-for-a-google-service?hl=en (same causes on the Cloud Identity page, C1) |
| D6 | No merge or move button between accounts | "Can we merge domains at multiple Google Accounts into one account? Not currently. Instead … remove the domains from your other accounts and add them to this one account." | https://knowledge.workspace.google.com/admin/domains/faq-for-multiple-domains?hl=en |
| D7 | One domain, one account | (adding a domain) "You must own the domain name, and it can't be used with any other Google Account." | https://knowledge.workspace.google.com/admin/domains/change-your-primary-domain-for-google-workspace?hl=en |
| D8 | Primary domain switch and Cloud | "If you have a Google Cloud account, there's no impact to your projects or resources. The Google Cloud organization resource display name might take several days to update." Cannot switch if, among others: "You purchased your domain when you signed up for Google Workspace." "You're still in your free trial period and signed up with the wrong domain." "Your domain is unverified." | same page |
| V1 | Domain Transfer Divestiture (moves a secondary domain with its users and mail) | "transfer secondary domains from one of your organization's Google Workspace accounts to another" … "Data associated with the domain is moved, not copied" … "Minimal downtime" … "There's no turning back" | https://knowledge.workspace.google.com/admin/migrate/what-is-domain-transfer-divestiture?hl=en |
| V2 | Who can use it | "offered directly from Google Cloud Professional Services. Contact your Google sales representative or Google Cloud Consulting to determine if you qualify." Destination "Must have a minimum of 5 users on a supported Google Workspace primary license." | https://knowledge.workspace.google.com/admin/migrate/domain-transfer-divestiture-system-requirements?hl=en |

**How a secondary domain is removed** (Google's steps, https://knowledge.workspace.google.com/admin/domains/remove-a-domain-from-your-managed-google-account?hl=en, read 18 Dec 2026):

| # | Step, in Google's words |
|---|---|
| R1 | "Your users will stop receiving email and other Google services at the domain." "If you remove a domain, any sites built in that domain are permanently deleted." |
| R2 | "Delete any groups associated with this domain." "Remove any email aliases associated with this domain." "Rename any users that are associated with the domain that you're removing." |
| R3 | "In the Google Admin console, go to Menu › Account › Domains › Manage domains" … "Find the domain that you're removing and click Remove. Click Remove Domain to confirm." "If removing a domain requires multi-party approval, wait for approval" |
| R4 | "Usually, you can reuse a domain's name in your current managed Google Account within 30 minutes of removing it" … "To use the domain name with a new managed Google Account, you might need to wait up to 48 hours." |

**Which routes fit us**

| Route | Organisation on expatready.com | Mailbox on the domain | Cost a month (Google's figures) | Fit |
|---|---|---|---|---|
| A. New Google Workspace account, placeholder subdomain first (S1) | yes (O1, D8) | yes, Gmail | US$8.40 per mailbox user (P1); admin on Cloud Identity Free US$0 (C2, C4) | **Recommended** |
| B. New Cloud Identity Free account on expatready.com | yes (O1) | **no** Gmail (C1); mail would need another provider | US$0 (C3) | Only if the founder gives up a Google mailbox on the domain |
| C. Standalone organisation | no domain (O4) | n/a | not stated by Google | No: domain names are reserved, and not for existing Cloud accounts (O4) |
| D. Domain Transfer Divestiture | yes | yes, moved (V1) | Professional Services price: not stated by Google; destination needs 5+ licensed users (V2) | No: sales-led, sized for larger firms |
| E. Stay in the other company's account and organisation | that company's | yes | n/a | Ruled out by the founder (P-1105) |

## 2. What moving the domain out does, step by step

Step order is Google's "Separate a Google Workspace account into two accounts" (https://knowledge.workspace.google.com/admin/domains/separate-a-google-workspace-account-into-two-accounts?hl=en, read 18 Dec 2026), cited S1-S6:

- S1 "Sign up for a new Google Workspace account with a domain or subdomain that you own, such as temp.example.com. The domain acts as a placeholder until you switch domains." … "Verify your placeholder domain temp.example.com and set up email. Then start a paid Google Workspace subscription."
- S2 "Perform this procedure when an extended amount of downtime won't disrupt your business or organization. You might not be able to use your secondary or alias domain for up to 48 hours." "Ensure you can update your domain's MX and TXT records"
- S3 "Copy users' email to their new Google Workspace account." "Important: Do not delete or rename any users in your current Google Workspace account." (during copying)
- S4 "After you remove the domain, your users can't use Gmail, Drive, and other services until you add and verify the domain in your new Google Workspace account. Also, you might need to wait up to 24 hours before you can add the domain to your new Google Workspace account." "You might choose the weekend or a less busy time"
- S5 "Switch users to temporarily use the primary domain in your current Google Workspace account." "Remove the secondary domain … from the user's alternate address (email alias)."
- S6 "In your new account, add example.com as a secondary domain. You might get the message, "This domain name has already been used as an alias or domain"" … "Activate Gmail for example.com" … "Switch your primary domain from temp.example.com to example.com. Note: Don't delete the temp.example.com domain." … "Update each user's address to use example.com"

| What | What happens | Google's words (read 18 Dec 2026) | Source |
|---|---|---|---|
| **The founder's mailbox on the product domain** | Stays in the other company's account, renamed to that company's domain (S5); its mail is copied to the new account with Google's data migration service, which the **other company's super admin must authorise**; a later "delta" import picks up late mail. | Rename: "Sign in to their account with the new address (the old email address won't work)" "Continue to access emails, files, and data associated with the old address". Copy: "enter the email address of a super administrator on the source account" … "The request expires in 24 hours." … "the super admin of the source account must open the authorization link … and click Authorize". "To import data that has been added to the source account since the primary import, start a delta import." | https://knowledge.workspace.google.com/admin/users/overview-changing-a-directory-users-name-or-email-address?hl=en ; https://knowledge.workspace.google.com/admin/migrate/import-email-from-a-workspace-account?hl=en |
| **Google MX records** | No change: the value is the same for every Workspace account. Mail stops being accepted for the domain between "Remove" (R3) and "Activate Gmail" in the new account (S6). Whether senders' mail is bounced or retried in that gap: **not stated by Google**. | "The Google Workspace MX record value is smtp.google.com." "If you started using Google Workspace before 2023, your domain might have different MX record values that start with "aspmx". If your email is working, no changes are required." For a subdomain: "enter the subdomain value in this field". | https://knowledge.workspace.google.com/admin/domains/set-up-mx-records-for-google-workspace?hl=en |
| **Existing sign-ins** | The old Google account (renamed, in the other company's account) no longer signs in as `@expatready.com`; the new `@expatready.com` user is a **different Google account**. Apps that keyed data on the address can lose it. Third-party sites where the founder used "Sign in with Google" as the `@expatready.com` address: what they do is **not stated by Google**. | "the old email address won't work" (rename page, above). "If an app saves data based on the domain name or the user's email address, the data is lost after the email address change." | https://knowledge.workspace.google.com/admin/users/impact-on-google-apps-when-changing-a-users-email-address?hl=en |
| **Search Console ownership** | Unaffected by the account move: ownership is held by the Google account that verified, through its DNS token, and stays while the TXT record stays. The new account's admin becomes a second verified owner with its own TXT token; the old owner can be unverified later by removing its token. | "Verified owner: Someone who verified ownership of the property using a token … To add or remove a verified owner, you must add or remove a token on the site." "If you are taking over a site from another owner, after you verify ownership you can unverify previous owners by removing their verification token". "To stay verified, don't remove the DNS record from your provider, even after verification succeeds." | https://support.google.com/webmasters/answer/7687615?hl=en ; https://support.google.com/webmasters/answer/9008080?hl=en |
| **Brand verification needs** | An owner of the domain in Search Console must be Owner or Editor on the sign-in project; an organisation is not one of the listed needs. | "Verify the ownership of your authorized domains using the Google Search Console. A Google Account with owner permissions for a domain must be associated with the API Console project that uses that authorized domain." "Use a Google Account that's associated with your API Console project as an Owner or an Editor." | https://developers.google.com/identity/protocols/oauth2/production-readiness/brand-verification |
| **OAuth clients** | Live in projects, not in the domain. A project keeps its ID, direct roles and billing when it moves organisation; inherited roles and policies change. A "No organization" project can be moved into our organisation (self-service), but not back. A project created in the **other company's** organisation can only leave with both organisations' policies set (their admin's step). Effect on OAuth clients and the consent configuration in a moved project: **not stated by Google** beyond "Project ID and number: Stays the same … API keys, service names, and hardcoded IDs remain unchanged." | "If you need to move a project back to No organization after it is associated with an organization resource, you must contact Cloud Customer Care." "A project migration is not a data transfer." | https://docs.cloud.google.com/resource-manager/docs/project-migration |
| **Staging Gmail/Calendar connection** | The staging project is on the founder's personal Google account (`design/accounts-register.md` row 5), so the project and its clients are not touched by the domain move. A staging connection made **as the `@expatready.com` user** stops working for that address (sign-in changes, above); reconnect as the new account's user and update the test-user list (Audience › Test users). Whether existing refresh tokens survive a rename: **not stated by Google**. | "If you selected External for user type, add test users: Click Audience. Under Test users, click Add users." | https://developers.google.com/workspace/guides/configure-oauth-consent |
| **"Internal" apps** (for later, not sign-in) | Only an organisation's own members; firms' staff are outside it, so production sign-in stays **External**. | "Projects associated with a Google Cloud Organization can configure Internal users to limit authorization requests to members of the organization." "Internal Use apps: The app is only used by people in your Google Workspace or Cloud Identity organization." | https://support.google.com/cloud/answer/15549945?hl=en ; https://support.google.com/cloud/answer/13464323?hl=en |

**Note on "the organisation choice is permanent" (brief):** partly so. Google documents moving a project between organisations and from "No organization" into one (above); what cannot be self-served is going back to "No organization". The real lock-in is creating the production project in the **other company's** organisation, because leaving it needs that organisation's admin.

## 3. Cost, order and email downtime

**Cost a month (Google's standard US-dollar rates, read 18 Dec 2026):**

| Item | Flexible | Annual | Source |
|---|---|---|---|
| Business Starter, per user | US$8.40 | US$7 | P1 "With the Flexible Plan, you're billed monthly for the number of user accounts you have that month … $8.40 USD per user for Business Starter" (https://knowledge.workspace.google.com/admin/billing/flexible-plan?hl=en); P2 "Business Starter: $7 USD per user" (Annual/Fixed-Term) (https://knowledge.workspace.google.com/admin/billing/understand-google-workspace-bills-and-charges?hl=en) |
| Cloud Identity Free admin user | US$0 | US$0 | C3, C4 |
| Organisation, projects | US$0 | US$0 | not priced on any page read; Cloud usage is billed separately as today |
| Trial | "Try Google Workspace for 14 days" (https://workspace.google.com/pricing, rendered text); S1 asks for a paid subscription before the domain switch | | |

**Our case:** one mailbox (the founder) on Business Starter Flexible = **US$8.40 a month**; US$16.80 if the admin is also a Workspace user. Taxes and Canadian-dollar pricing: **not stated by Google** on the pages read.

**Order:** Phase 1 (today, no downtime): new account on `temp.expatready.com`, admin, organisation, production sign-in project, Search Console second owner. Phase 2 (prepare, no downtime): founder's user created, mail copied. Phase 3 (the window, the downtime): remove from the other account, add to ours, activate Gmail, switch primary, rename, delta copy. Steps in §5.

**Expected email downtime:** from "Remove Domain" (R3) to "Activate Gmail" (S6). Google's figures: often within 30 minutes for the same account (R4), but for a **new** account "up to 48 hours" (R4, S2), "up to 24 hours" (S4, D5), "7 days if you purchased your account from a reseller" (D5). Best case for a new account: **not stated by Google**. Plan for **48 hours**.

**How to avoid or shrink it:** no Google-documented zero-downtime route fits (V1, V2). What Google's pages do give: choose "the weekend or a less busy time" (S4); copy mail first and run a delta import afterwards (migration page, above); keep the `temp` domain (S6). From our side (not Google's): before the window, list every outside account whose sign-in or recovery email is the founder's `@expatready.com` address (the accounts register says AWS root, Stripe, BoldSign, Cloudflare, GoDaddy sign in with the "company email") and do no sign-in, reset or code-by-email on them during the window.

## 4. What stays with the other company

| Stays there | Why (Google's words) |
|---|---|
| Its account, its primary domain, its organisation and every project created in it | Only the removed domain leaves (R3); a project in their organisation leaves only by migration with their policies (project-migration page) |
| The founder's old user, renamed to that company's domain, with all its mail, Drive and data | "Continue to access emails, files, and data associated with the old address" (rename page); copying is a copy, not a move (migration page) |
| Its licence for that user, until that company deletes the user | not stated by Google beyond "billed monthly for the number of user accounts" (P1) |
| Any Search Console owner token held by that user | token-based ownership (Search Console owners page); we remove it only if we choose to |
| Nothing of Google Sites on the product domain survives | "any sites built in that domain are permanently deleted" (R1) |
| Groups and aliases on the product domain are deleted there | R2 |
| What their super admin must do: authorise the mail copy, and click Remove | migration page; R3 (and multi-party approval if their account uses it) |

## 5. Recommendation and the founder's steps

**Recommendation: route A.** A new Google Workspace Business Starter account for Expat Ready, started today on the placeholder `temp.expatready.com`; the admin on a free Cloud Identity licence; the production sign-in project created in **this** organisation today (so CR-735 does not wait for the mail move); the mail move in one weekend window. **Cost: about US$8.40 a month** (one mailbox, Flexible, no commitment). **Downtime: up to 48 hours of no mail at `@expatready.com`, in a window the founder picks; none before that.**

The desk drives the browser under the founder's session. **[P]** = he types a password, a code or card details. **[X]** = done in the other company's Admin console (its super admin). Everything else the desk clicks.

**Phase 1: today, no downtime (about 1 hour)**
Steps 1-4 name the sign-up screens as the desk expects to find them; the sign-up form's own field names were **not read today** (the form is not a help page), so the desk reads each screen aloud before filling it.
1. Desk opens https://workspace.google.com/pricing, picks **Business Starter › Get started**.
2. Business name `Expat Ready`; number of employees `Just you`; region `Canada`; contact email: an address that is **not** on expatready.com (Cloud Identity asks for a recovery address different from the admin, C1).
3. "Does your business have a domain?" › **Yes, I have one I can use** › type `temp.expatready.com`.
4. Admin username `admin` (so `admin@temp.expatready.com`) **[P]** password.
5. Desk opens Cloudflare › expatready.com › DNS › Records › **Add record**: Type `TXT`, Name `temp`, Content = the value Google shows; **Save**. Then **Add record**: Type `MX`, Name `temp`, Mail server `smtp.google.com`, Priority `1`; **Save** (M1; does not touch `@expatready.com` mail).
6. Back in Google press **Verify** (repeat later if DNS is slow).
7. Admin console › Billing › **Buy or upgrade** › Cloud Identity › **Cloud Identity Free › Get started** (C2).
8. Admin console › Billing: set Business Starter to **Flexible Plan**, add payment **[P]** card details (S1 asks for paid before the switch).
9. Admin console › Directory › Users › **Add new user**: the founder's daily user `<first-name>@temp.expatready.com` (renamed to `@expatready.com` in step 22) **[P]** password; assign the **Business Starter** licence; leave `admin@` on Cloud Identity Free only (O3: no day-to-day use of the super admin).
10. Open https://console.cloud.google.com signed in as `admin@`; accept terms. Create the production sign-in project: verification pack §5 steps 6-21, Organization = **temp.expatready.com** (display name changes to expatready.com after step 21, D8).
11. In IAM for the organisation, give the founder's daily user **Organization Administrator** (O3) and **Owner** on the project.
12. Search Console: signed in as the founder's daily user, **Add property › Domain › `expatready.com`** › copy TXT; desk adds it in Cloudflare as a **new** TXT record on `@` (keep the existing one); **Verify**. The domain now has two verified owners; brand verification can run (brand-verification page).
13. Desk records the organisation ID, project ID and the date in the private records; Lead adds an accounts-register row (A94).

**Phase 2: prepare, no downtime (any day before the window)**
14. **[X]** Their super admin lists users, groups and aliases on expatready.com (remove page R2).
15. Founder lists outside accounts that use the `@expatready.com` address for sign-in or recovery (§3).
16. New account › Admin console › Data › Data import & export › **Data migration (New)** › Google Workspace emails: source super admin = their super admin; **[X]** they open the email and **Authorize** within 24 hours; map the old address to the `temp` user; start. Optional: Google Takeout of the old mailbox as a backup (S1 page, step 1: "use the data export tool").

**Phase 3: the window (pick a Friday evening IST; up to 48 hours)**
17. **[X]** Delete groups on expatready.com; remove expatready.com aliases; rename the founder's old user to their own domain, then remove the leftover `@expatready.com` alias (R2, S5).
18. **[X]** Account › Domains › Manage domains › expatready.com › **Remove › Remove Domain** (R3). Mail to `@expatready.com` now stops.
19. New account › Account › Domains › Manage domains › **Add a domain** `expatready.com`, "Secondary domain" › **Add domain & start verification** (D7 page). If "already been used", retry hourly (S6, up to 24-48 h). Verify with the TXT value shown (desk adds it in Cloudflare).
20. **Activate Gmail** for expatready.com (M1 step 2). MX stays `smtp.google.com` (or the legacy `aspmx` set). Mail flows again.
21. Account › Domains › Manage domains › **Change primary domain** › Continue › pick expatready.com › **Change Primary Domain** (D8 page: "Changes can take up to 48 hours but typically happen more quickly"). Keep `temp.expatready.com` (S6).
22. Rename the founder's user to `@expatready.com`; rename `admin@` likewise ("When you update your own admin account, you'll be signed out. You then sign in with your new username.", D8 page). **[P]** sign in again with the new address.
23. Run the **delta import** (migration page). Reconnect the staging Gmail/Calendar test as the new user and update Audience › Test users.
24. Optional, later: if the old owner's Search Console token should go, remove that TXT record (only that one; "don't remove the DNS record" for ours).

**24 steps; [P] at 4, 8, 9, 22; [X] at 14, 16, 17, 18.** Phase 1 has no [X] and no downtime.

## 6. Open points (not settled here)

1. **Reseller?** If the other company bought its Google account through a reseller, the wait is up to 7 days (D5). Founder to say.
2. **Security baseline policies** on a new organisation (O1's "Google Cloud security baseline") may block adding users from outside our domain to projects; which constraints apply: not read today.
3. **Records mismatch for the Lead:** `design/accounts-register.md` row 8 records the company mailbox as "Expat Ready's own" Workspace (29 Nov); the brief says the domain is a secondary domain in the other company's account. The register needs the Lead's correction (not changed here: records-only, one file).
4. `product/BACKLOG.md` has no GOOGLE-ORG-SETUP row on `main` (see header).

## 7. Follow-up (Founder desk 6, 10:4x IST): create the project in the other company's organisation now, move it later?

All quotes read 18 Dec 2026.

| # | Question | Google's words | Source |
|---|---|---|---|
| F1 | (a) Can it move? | "You can migrate a Google Cloud project between organization resources, or move a standalone project … into an organization resource." | https://docs.cloud.google.com/resource-manager/docs/perform-migration |
| F2 | (a) Roles | Project IAM Admin on the project, Project Mover on its parent, Project Creator on the destination organisation; "These roles must be granted to the same user account in both the source and destination organizations." | same page |
| F3 | (a) Organisation policies | "By default, project migration is restricted. You must explicitly allow the export and import by setting organization policies at the root of both organizations … you must have the roles/orgPolicy.policyAdmin role on the parent and the destination organization." Source: `constraints/resourcemanager.allowedExportDestinations`; destination: `constraints/resourcemanager.allowedImportSources`. "If these policies are not enforced, the migration command returns a FAILED_PRECONDITION error." | same page |
| F4 | (a) Undo | "migrations between organizations don't automatically roll back … you must manually perform a rollback." Back to "No organization" needs Cloud Customer Care (§2). | same page; https://docs.cloud.google.com/resource-manager/docs/project-migration |
| F5 | (a) What changes | Project ID and number, direct IAM roles and billing stay; "Roles granted at the source organization or folder level are lost"; "Source constraints are replaced by destination constraints." | https://docs.cloud.google.com/resource-manager/docs/project-migration |
| F6 | (a) Billing | "Moving a project from one organization resource to another doesn't impact billing. Charges continue against the old billing account." | https://docs.cloud.google.com/resource-manager/docs/create-migration-plan |
| F7 | (b) OAuth after the move | Only one case is covered: "If your project uses an Internal OAuth consent screen, only destination organization resource members can authorize requests after migration. This change can take up to 24 hours". Whether an **External** consent screen, its **brand verification status** and its **OAuth clients** survive the move unchanged, or verification must be redone: **not stated by Google**. Project ID and number stay (F5), so the client IDs' project is unchanged. | https://docs.cloud.google.com/resource-manager/docs/handle-special-cases |
| F8 | (c) Who controls it meanwhile | "Organization administrators control all resources centrally. They can view and manage all project resources in your company." "You can also grant roles at the organization level, which all project and folder resources under the organization resource inherit." Also every domain user gets Project Creator and Billing Account Creator on the organisation by default (O3). | https://docs.cloud.google.com/resource-manager/docs/cloud-platform-resource-hierarchy |
| F9 | (a) The console's "can't be changed later" | Wording of that console note: **not on the pages read**, so its exact meaning is not stated by Google. Read with F1-F4, it means the project settings page cannot change the parent; the change is a migration (F1-F3). | — |

**Effort and risk compared with route A Phase 1:**

| | Other company's organisation now, move later | Route A Phase 1 now |
|---|---|---|
| Cost | US$0 now | US$8.40 a month (P1) |
| Mail impact | none now | none |
| Later effort | Both organisations: one account with roles in both (F2), policy admins set export and import (F3), the other company's admin clicks; re-check inherited roles and policies (F5); move billing separately (F6) | none: the project is already ours |
| Risks | Their admins can view and manage it until moved (F8); brand verification after the move is not stated by Google (F7); the move needs their cooperation at a time we do not control; the later route A still needs its own Workspace account anyway | the 48-hour mail window, later and at a time we choose (§3) |

**Recommendation: do not create it in the other company's organisation.** Route A Phase 1 costs US$8.40 a month, has no mail impact, and makes the move unnecessary. If the founder cannot spend before investor approval, the lower-risk interim is a project under **"No organization"** from the founder's own account: it moves into our organisation later with our permissions only ("To move a standalone project, you only need the required IAM permissions on the project and destination organization resource, along with the necessary organization policies on the destination", F1 page). Brand verification after that move is also not stated by Google.

## For the tech lead (one screen for the founder)

- **What we need:** our own Google account so Google Cloud projects belong to Expat Ready, not to the other company.
- **The only fitting route:** a new **Google Workspace Business Starter** account. **US$8.40 a month** (one mailbox, monthly, no commitment). Cloud Identity Free is US$0 but has **no Gmail**, so it fits only if he gives up a Google mailbox on expatready.com.
- **Today, no risk, about an hour:** start the new account on `temp.expatready.com`; our organisation exists at once; create the production sign-in project in it (keeps ~20 Dec); add ourselves as a second Search Console owner. He types a password, the card and one sign-in. Nothing changes for his current mail.
- **Later, one weekend:** the other company's admin removes expatready.com; we add it, turn on Gmail and rename. **No mail at `@expatready.com` for up to 48 hours** (Google's figure; 7 days if their account came through a reseller). MX records do not change. His old mail is copied across first, the rest after.
- **The other company keeps:** its account and organisation, his old user (renamed to their domain) with all its data, and its licence until they delete it. Their admin must click two things: "Authorize" (mail copy) and "Remove domain".
- **Avoid:** creating the production project in the other company's organisation; getting it out later needs their admin.
- **Decisions for the founder:** (1) route A now, yes or no; (2) which weekend for the window; (3) was the other company's Google account bought through a reseller?

Sources: every Google quote above was read on 18 Dec 2026 from the URL beside it. Anything marked "not stated by Google" was looked for on those pages and not found.
