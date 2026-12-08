# Google OAuth verification (CASA) and Microsoft publisher verification: preparation pack

**Status:** prepared by a records lane on 8 Dec 2026, for the founder's sitting. Records only: nothing was signed in to, submitted or created.
**Why:** the founder, ~07:4x IST 8 Dec, word for word: "Yes, start today (Recommended)". Requirements SA-8-68, SA-8-70; AG-10 "Go-live items". Google's review of restricted Gmail scopes is estimated by Google at "6 weeks" and "not guaranteed" (the Lead's brief, read 8 Dec). We aim to submit by about **20 Dec 2026** for the **28 Feb 2027** launch (P-958).
**Rules followed:** immigration values are not involved. Every external fact carries its URL, a short quote and the date read (P-170). Every legal sentence is marked **Unconfirmed: no counsel**. Anything not on an official page is written **Not stated officially**. Sample data is labelled **Sample**.

## How the sources were read (important)

From this cloud copy, `developers.google.com`, `support.google.com`, `learn.microsoft.com` and `appdefensealliance.org` do not answer (DNS refused by the network allowlist; tried with `curl` and with a web-fetch agent, 8 Dec 2026). So:

| Source kind | What this pack uses | Status |
|---|---|---|
| **Microsoft** pages | The same pages from Microsoft's own documentation sources on GitHub: `MicrosoftDocs/entra-docs` and `microsoftgraph/microsoft-graph-docs-contrib` (raw.githubusercontent.com), read 8 Dec 2026. Each cite gives the learn.microsoft.com page, then the GitHub source file it is built from, and that file's `ms.date`. | **Quoted** |
| **Google** scope descriptions and which scope each API call accepts | Google's official API Discovery documents: `https://www.googleapis.com/discovery/v1/apis/gmail/v1/rest` (revision 20261201) and `https://www.googleapis.com/discovery/v1/apis/calendar/v3/rest` (revision 20261202), read 8 Dec 2026. | **Quoted** |
| **Google** policy and help pages (scope classes, the 100-user cap, the verification requirements, the restricted-scope page, the User Data Policy) and the App Defense Alliance site | Not reachable from here. The facts are carried from the Lead's brief ("Facts already checked on official pages (read 8 Dec 2026)") and marked **[brief]**. | **Quote still needed:** re-open on the Mac and paste a short quote in each **[brief]** row (open point O-1). |

---

## 1. Scope table

### 1a. What the code asks for (exact strings, with file paths)

All paths are under `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/`.

| # | Provider | Exact scope string in the code | File (line) | Backlog row |
|---|---|---|---|---|
| G1 | Google (Gmail) | `https://www.googleapis.com/auth/gmail.readonly` | `ports/mailbox.ts:125` (`MAILBOX_SCOPES.GOOGLE`), used by `api/src/platform/messages/mailbox/gmail.ts:108` | PF-19mc |
| G2 | Google (Gmail) | `https://www.googleapis.com/auth/gmail.send` | `ports/mailbox.ts:125`, `gmail.ts:108` | PF-19mc |
| G3 | Google (Calendar) | `https://www.googleapis.com/auth/calendar.freebusy` | `api/src/front-office/calendar/google.adapter.ts:27` (`GOOGLE_CALENDAR_SCOPES`) | FO-3s2 |
| G4 | Google (Calendar) | `https://www.googleapis.com/auth/calendar.calendarlist.readonly` | `google.adapter.ts:28` | FO-3s2 |
| G5 | Google (Calendar) | `https://www.googleapis.com/auth/calendar.events` | `google.adapter.ts:29` | FO-3s2 |
| G6 | Google (sign-in, accepted if Google adds them; not asked for) | `openid`, `email`, `profile`, `https://www.googleapis.com/auth/userinfo.email`, `https://www.googleapis.com/auth/userinfo.profile` | `gmail.ts:30` (`ALLOWED_GRANT`) | PF-19mc |
| M1 | Microsoft Graph (mail) | `offline_access` | `ports/mailbox.ts:126` (`MAILBOX_SCOPES.MICROSOFT`), used by `api/src/platform/messages/mailbox/graph.ts:115` | PF-19mc |
| M2 | Microsoft Graph (mail) | `https://graph.microsoft.com/User.Read` | `ports/mailbox.ts:126` | PF-19mc |
| M3 | Microsoft Graph (mail) | `https://graph.microsoft.com/Mail.Read` | `ports/mailbox.ts:126` | PF-19mc |
| M4 | Microsoft Graph (mail) | `https://graph.microsoft.com/Mail.Send` | `ports/mailbox.ts:126` | PF-19mc |
| M5 | Microsoft (sign-in, accepted if returned; not asked for) | `openid`, `profile`, `email` | `graph.ts:50` (`ALLOWED_GRANT`) | PF-19mc |
| — | Microsoft Graph (calendar) | **None in the code yet.** `api/src/front-office/calendar/microsoft.adapter.ts` does not exist; FO-3s3 is not built (deferred by P-621). The row asks for "the least scopes for reading schedules and writing calendar events, plus offline access" (BACKLOG FO-3s3). | — | FO-3s3 |

Guards already in the code: `ports/mailbox.ts:129` (`FORBIDDEN_SCOPE`) refuses and revokes any grant that holds `mail.google.com`, `gmail.modify`, `gmail.compose`, `gmail.insert`, `gmail.settings.basic|sharing`, `gmail.messages`, `Mail.ReadWrite`, `MailboxSettings.ReadWrite` or `Mail.Send.Shared`. The Gmail and Graph adapters also refuse any grant wider than their allow-list (`gmail.ts:121`, `graph.ts:127`). **gmail.modify is not requested anywhere.**

The Google API calls the code makes (each one checked against the scopes Google's Discovery document lists for that method, read 8 Dec 2026):

| Call (file) | Scopes Google accepts for it (Discovery `methods.*.scopes`) | Our scope that covers it |
|---|---|---|
| `users.getProfile` (gmail.ts) | `mail.google.com/`, gmail.compose, gmail.metadata, gmail.modify, gmail.readonly | gmail.readonly |
| `users.history.list` (gmail.ts) | `mail.google.com/`, gmail.messages, **gmail.messages.readonly**, gmail.metadata, gmail.modify, gmail.readonly | gmail.readonly |
| `users.messages.get` format=full (gmail.ts) | … **gmail.messages.readonly**, gmail.metadata, gmail.modify, gmail.readonly … | gmail.readonly |
| `users.messages.send` (gmail.ts:218) | `mail.google.com/`, gmail.addons.current.action.compose, gmail.compose, gmail.modify, gmail.send, gmail.send.self | gmail.send |
| `freebusy.query` (google.adapter.ts:124) | calendar, calendar.events.freebusy, calendar.freebusy, calendar.readonly | calendar.freebusy |
| `calendarList.list` (google.adapter.ts:102) | calendar, calendar.calendarlist, calendar.calendarlist.readonly, calendar.readonly | calendar.calendarlist.readonly |
| `events.insert/patch/delete` (google.adapter.ts:153-176) | calendar, calendar.app.created, calendar.events, **calendar.events.owned** | calendar.events |

### 1b. Class, feature and draft justification

Class sources: Google **[brief]** from https://developers.google.com/workspace/gmail/api/auth/scopes (read 8 Dec 2026 by the Lead: gmail.readonly and gmail.modify are Restricted; gmail.send is Sensitive). Google calendar classes: **Not re-opened** (https://developers.google.com/workspace/calendar/api/auth is unreachable from here; open point O-2). Microsoft: Graph permissions reference (below) and the default consent policy (section 4).

Google's own words for each scope come from the Discovery documents (read 8 Dec 2026). Microsoft's come from https://learn.microsoft.com/en-us/graph/permissions-reference (source `microsoftgraph/microsoft-graph-docs-contrib/concepts/permissions-reference.md`, read 8 Dec 2026).

| Scope | Google's or Microsoft's own description (quote) | Class | Feature that needs it | Draft justification (for Google's form or the admin) |
|---|---|---|---|---|
| **gmail.readonly** | "View your email messages and settings" | **Restricted** [brief] → CASA applies | Firm mailbox connection: emails to and from a client are filed on that client's case, so the whole team sees the case history in one place (PF-19mc; AG-10-4, AG-10-67). | Expat Ready reads new messages in the mailbox that a staff member connects, so that each client email is filed against that client's immigration case. We read the message body because the filing rules match the client's name and case reference, and the case worker needs the full text on the case. We never delete, label or change mail, and the app refuses any grant that would allow it. |
| **gmail.send** | "Send email on your behalf" | **Sensitive** [brief] | Replying to a client from the case screen, sent from the staff member's own address so the client sees the reply in the same thread (PF-19mc). | Staff reply to clients from inside the client's case, and the reply must come from the staff member's own Gmail address so the client recognises it and the thread continues. We send only messages the staff member writes and sends with a click. We cannot read drafts or change other mail with this scope. |
| **calendar.freebusy** | "View your availability in your calendars" | Not re-opened (O-2) | Public booking page: a slot is not offered when the host is busy in Google Calendar (FO-3s2, R1.43; AG-4-41). | When a client books a consultation, we must not offer a time the host is already busy. We read only busy and free times, never titles or details, over the calendars the host ticks. |
| **calendar.calendarlist.readonly** | "See the list of Google calendars you're subscribed to" | Not re-opened (O-2) | My account → Calendar: the host picks which calendars count as busy and which one receives bookings (FO-3s5). | The host chooses which of their calendars should block booking times and which one should receive new bookings. We need the list of calendar names to show that choice. We do not read events with this scope. |
| **calendar.events** | "View and edit events on all your calendars" | Not re-opened (O-2) | A booked, moved or cancelled consultation is created, updated or removed on the host's chosen booking calendar (FO-3s2; AG-4-42). | When a client books a consultation, we add it to the host's chosen calendar, and we update or remove it when it is moved or cancelled. We write only events we created, on the one calendar the host chose. **See flag F2: a narrower scope may do.** |
| openid, email, profile, userinfo.* | (sign-in scopes; not asked for) | Not stated here | Accepted only because Google may add them to a grant. | Not asked for, so no justification is needed. If Google lists them on the consent screen, they identify which account was connected. |
| **Mail.Read** (delegated) | DisplayText "Read user mail"; "Allows the app to read the signed-in user's mailbox."; AdminConsentRequired (delegated) "No" | **Admin consent under Microsoft's default tenant setting** (section 4) | Microsoft 365 mailbox connection, as for gmail.readonly (PF-19mc). | Same as gmail.readonly: we read new messages to file each client email on that client's case. We never delete or move mail. |
| **Mail.Send** (delegated) | "Send mail as a user"; "Allows the app to send mail as users in the organization."; AdminConsentRequired (delegated) "No" | User can consent (not in the default exception list) | Replying from the case screen, as for gmail.send. | Same as gmail.send. |
| **User.Read** | "Sign in and read user profile"; AdminConsentRequired "No" | User can consent | Records which mailbox address was connected (`GET /me`). | We read the signed-in person's email address so the connection shows which mailbox it is. |
| **offline_access** | "Maintain access to data you have given it access to"; "This does not give the app any additional permissions."; AdminConsentRequired "No" | User can consent | New mail is filed while the staff member is away (background sync). | Lets the connection keep working after the staff member signs out, until they disconnect it. It adds no new access. |
| *(FO-3s3, not built)* **Calendars.ReadBasic** | getSchedule's least privileged delegated permission: "Calendars.ReadBasic" (https://learn.microsoft.com/en-us/graph/api/calendar-getschedule, source `api-reference/v1.0/includes/permissions/calendar-getschedule-permissions.md`, read 8 Dec 2026) | **Admin consent under the default setting** (in the exception list) | Busy times for the booking page. | (Draft when FO-3s3 is built.) |
| *(FO-3s3, not built)* **Calendars.ReadWrite** | Creating an event: "Delegated (work or school account) \| Calendars.ReadWrite" (https://learn.microsoft.com/en-us/graph/api/user-post-events, source `api-reference/v1.0/api/user-post-events.md`, read 8 Dec 2026); DisplayText "Have full access to user calendars" | **Admin consent under the default setting** | Writing bookings to the host's calendar. | (Draft when FO-3s3 is built.) |

### 1c. Flags: scopes broader than the feature may need

- **F1. gmail.readonly → maybe gmail.messages.readonly.** Google's Discovery document lists `https://www.googleapis.com/auth/gmail.messages.readonly` ("Read your emails") for `users.history.list` and `users.messages.get`. gmail.readonly also covers "settings". **But** `users.getProfile` does not accept gmail.messages.readonly (its list: `mail.google.com/`, gmail.compose, gmail.metadata, gmail.modify, gmail.readonly). The adapter reads the mailbox address and starting history id from getProfile. Whether gmail.messages.readonly is Restricted too, and whether it would remove the need for CASA: **Not stated officially** on any page this lane could open (O-2). Question for the tech lead (Q1).
- **F2. calendar.events → maybe calendar.events.owned.** The Discovery document lists `https://www.googleapis.com/auth/calendar.events.owned` ("See, create, change, and delete events on Google calendars you own") for events.insert, patch and delete. calendar.events is "View and edit events on all your calendars". The FO-3s2 plan named `calendar.events.owned` first, "to be confirmed … else `calendar.events`" (PR body `qa/reviews/claude-wonderful-lamport-btsyyq.pr-body.md`). A booking calendar the host only has edit rights on (not owner) would fail with `.owned`. Question for the tech lead (Q2).
- **F3. Mail.Read (Microsoft)** reads the whole mailbox; `Mail.ReadBasic` has no body (noted in `ports/mailbox.ts:120-121`), so it cannot serve filing by content. No narrower option found. Not a flag, just recorded.
- Not broader: gmail.send, calendar.freebusy, calendar.calendarlist.readonly, Mail.Send, User.Read, offline_access.

---

## 2. Homepage text and privacy policy text (drafts)

**Google's requirements behind these drafts [brief]:** the homepage and the privacy policy must be on our verified domain, shown in Search Console (https://support.google.com/cloud/answer/13463073; https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification; read by the Lead 8 Dec 2026; quotes to be added, O-1). What the Google API Services User Data Policy (https://developers.google.com/terms/api-services-user-data-policy) asks a privacy policy to state was **not re-opened** (host unreachable, O-1). The drafts below cover the points that policy is commonly read to require. **Each point must be checked against the page before publishing.** The disclosure sentence in 2b (★) must match the policy page's own wording exactly.

**Domain:** our production domain is **Not stated** in the records this lane read (staging "has no domain", PR body above). Question for the tech lead (Q3).

### 2a. Homepage (draft)

> **Expat Ready: case management for immigration firms**
>
> Expat Ready helps immigration law firms and consultants in Canada run each client's application, from first enquiry to submission. Programs, document checklists and forms are set up once and reused for every client.
>
> **Email and calendar connections.** A firm's staff may connect their own Google or Microsoft 365 mailbox and calendar. Expat Ready then:
> - files emails to and from a client on that client's case, so the team sees the full history;
> - sends a staff member's replies from their own address, only when they press Send;
> - hides booking times when the host is busy, and adds booked consultations to the calendar the host chooses.
>
> We never delete, label or change your email. You can disconnect at any time from My account, and the connection's access tokens are deleted.
>
> [Privacy policy] · [Terms] · Contact: [privacy contact address, Not stated, Q4]

### 2b. Privacy policy section: "Google and Microsoft account data" (draft)

Every sentence in this section is **Unconfirmed: no counsel**.

1. **What we access.** When you connect a Google account, Expat Ready asks for: read access to your Gmail messages (gmail.readonly); permission to send email you write in Expat Ready (gmail.send); your calendar free/busy times (calendar.freebusy); the list of your calendars (calendar.calendarlist.readonly); and permission to add, change and remove the booking events we create (calendar.events). For Microsoft 365 we ask for Mail.Read, Mail.Send, User.Read and offline access. *Unconfirmed: no counsel.*
2. **How we use it.** We use this data only to provide the features you see in Expat Ready: filing client emails on cases, sending your replies, and keeping your booking calendar correct. *Unconfirmed: no counsel.*
3. **What we store.** We store the emails that are filed on a case (sender, recipients, date, subject and body), the address of the connected mailbox, and your access tokens, encrypted. We do not store free/busy details beyond the time needed to show available slots. Calendar event titles are not stored. *Unconfirmed: no counsel.* (Retention periods: **Not stated** here; Q5.)
4. **Who sees it.** Filed emails are visible to the staff of your firm who can open that case. We do not sell Google or Microsoft user data. We do not use it for advertising, including retargeting or interest-based ads. We do not transfer it to third parties, except as needed to run the service (our hosting provider), to comply with law, or as part of a merger or sale with notice to you. *Unconfirmed: no counsel.*
5. **Humans reading your mail.** Our staff do not read your email, except with your explicit permission for a specific message, for security (for example, investigating abuse), to comply with law, or where the data is aggregated and anonymised for internal operations. *Unconfirmed: no counsel.*
6. **AI.** We do not use Google user data to develop, improve or train general AI or machine-learning models. *Unconfirmed: no counsel.* (Whether any AI feature reads filed email at all: Q6.)
7. ★ **Limited Use disclosure.** "Expat Ready's use and transfer to any other app of information received from Google APIs will adhere to the [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy), including the Limited Use requirements." *Draft wording; check it word for word against the policy page (O-1). Unconfirmed: no counsel.*
8. **Security.** Tokens are encrypted at rest; data is sent only over HTTPS. *Unconfirmed: no counsel.*
9. **Your choices.** Disconnect at any time in My account → Email or Calendar; we then delete the tokens and stop reading. You can also revoke access in your Google Account (Security → Third-party access) or, for Microsoft, at My Apps. To ask for deletion of filed emails, contact [privacy contact]. *Unconfirmed: no counsel.*

---

## 3. Demo video script (shot list)

**What Google asks the video to show [brief]:** the OAuth consent screen with the app name, and each requested scope in use (https://support.google.com/cloud/answer/13463073; restricted-scope-verification page; read by the Lead 8 Dec 2026). Exact length, language and upload rules: O-1.

**Setup:** staging, live AI off, a test Google account holding **Sample** emails and calendar events only. A caption "Sample data" stays on screen for the whole recording. The address bar is visible in every shot (Google needs to see our domain and the client ID). No real client data.

| Shot | Screen | What is shown | Narration / caption |
|---|---|---|---|
| 1 | Our homepage on the verified domain | The domain in the address bar; the privacy policy link opened briefly at the "Google and Microsoft account data" section. | "Expat Ready, case management for immigration firms." |
| 2 | Staff sign-in → My account → Email | The "Connect Google" button. | "A staff member connects their own mailbox." |
| 3 | Google's consent screen | **Zoom on the app name "Expat Ready"**, then the URL bar showing `accounts.google.com/o/oauth2/v2/auth?client_id=…` with the **client ID visible**, then each scope line (gmail.readonly, gmail.send). Click Allow. | "The consent screen shows our app name and the two Gmail permissions." |
| 4 | My account → Email | "Connected", the mailbox address (from getProfile). | "The connection shows which mailbox is connected." |
| 5 | Test Gmail (second browser tab) → our case screen | A **Sample** client sends an email to the connected mailbox. Run sync; the email appears on Sample Client A's case, body visible. | "**gmail.readonly**: the client's email is filed on their case." |
| 6 | Case screen → Reply | Write a reply, press Send; then show it arriving in the client's Gmail in the same thread, from the staff member's address. | "**gmail.send**: replies go from the staff member's own address, only when they press Send." |
| 7 | Show what we do not do | The original email is still in Gmail, unchanged (no label, not deleted). | "We never delete or change email." |
| 8 | My account → Calendar → Connect Google | Consent screen again: app name, client ID, the three calendar scopes. Allow. | "Calendar connection." |
| 9 | Calendar choice | The list of calendars (calendarlist.readonly); tick two for busy, choose one for bookings. | "**calendar.calendarlist.readonly**: the host picks the calendars." |
| 10 | Public booking page | A **Sample** busy event in Google Calendar at 10:00; the 10:00 slot is not offered, 10:30 is. | "**calendar.freebusy**: busy times are not offered. We read busy times only, never titles." |
| 11 | Book, reschedule, cancel | A booking appears on the chosen Google calendar; it moves when rescheduled; it disappears when cancelled. | "**calendar.events**: bookings are added, moved and removed on the chosen calendar only." |
| 12 | Disconnect | My account → Email → Disconnect; Calendar → Disconnect; then Google Account → Third-party access shows the app removed (if the revoke succeeded). | "Disconnecting deletes our tokens." |

If F1 or F2 changes a scope, shots 3, 5, 8 and 11 name the new scope.

---

## 4. Admin-consent guide for a client firm's Microsoft 365 admin

**Why your admin is needed.** Under Microsoft's default setting for a new tenant, staff cannot approve Expat Ready's mail-reading permission themselves. Source: https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/manage-app-consent-policies (source `MicrosoftDocs/entra-docs/docs/identity/enterprise-apps/manage-app-consent-policies.md`, ms.date 01/22/2026, read 8 Dec 2026): "The setting labeled "Let Microsoft manage your consent settings," the Microsoft managed policy, will update with Microsoft's latest recommended default consent settings. This is also the default for a new tenant." Its exceptions for Microsoft Graph include "`Mail.Read`, `Mail.ReadWrite`, … `Calendars.Read`, `Calendars.ReadBasic`, `Calendars.ReadWrite`". `Mail.Send`, `User.Read` and `offline_access` are not in that list. A firm that has changed its consent settings may differ.

**Who can do it.** Source: https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/grant-admin-consent (source `…/grant-admin-consent.md`, ms.date 03/25/2025, read 8 Dec 2026): "Privileged Role Administrator, for granting consent for apps requesting any permission, for any API." and "Cloud Application Administrator, AI Administrator, or Application Administrator, for granting consent for apps requesting any permission for any API, *except* Microsoft Graph app roles (application permissions)." Expat Ready uses delegated permissions only, so a Cloud Application Administrator is enough.

**Steps (Microsoft Entra admin center),** from the same page:
1. "Sign in to the Microsoft Entra admin center as at least a Cloud Application Administrator."
2. Browse to Entra ID → Enterprise apps → All applications. (Expat Ready appears there after one person in the firm has tried to connect, or after the link below.)
3. Search for **Expat Ready** and select it. Check that the publisher shows the blue verified badge (section 5).
4. Select **Permissions** under Security.
5. "Carefully review the permissions that the application requires. If you agree with the permissions the application requires, select **Grant admin consent**." You should see only: Mail.Read, Mail.Send, User.Read, offline_access (and, once calendar sync for Microsoft ships, Calendars.ReadBasic and Calendars.ReadWrite).

**Or use the link.** The page gives the format: "https://login.microsoftonline.com/{organization}/adminconsent?client_id={client-id}". `{organization}` is the firm's tenant ID or verified domain; `{client-id}` is Expat Ready's application ID (**Not stated** here: the production app registration does not exist yet; Q7). The page warns: "Granting tenant-wide admin consent may revoke permissions that have already been granted tenant-wide for that application."

**After consent:** each staff member still connects their own mailbox from My account → Email.

---

## 5. The founder's sitting checklist (in order)

"founder only" = sign-in, 2-step codes, terms, attestations, ID documents, payment, submit. "prepared" = this pack or a lane has it ready.

**A. Before the sitting**
| # | Step | Who |
|---|---|---|
| A1 | Answer Q1-Q7 below (the Lead), and settle F1 and F2 in code first if a scope changes (a builder row). | prepared (questions in the PR body) |
| A2 | Production domain chosen and live; homepage (2a) and privacy policy (2b) published on it after a counsel check or an explicit founder decision to publish unconfirmed. | prepared (text); publishing: founder only |
| A3 | Demo video recorded on staging from the shot list (section 3) and uploaded unlisted to YouTube. | prepared (script); recording: a lane can drive it once staging has the domain and a test account |

**B. Google (Google Cloud console, the production project)**
| # | Step | Who |
|---|---|---|
| B1 | Sign in to Google Cloud console and Search Console with the firm's Google account; 2-step code. | founder only |
| B2 | Verify the production domain in Search Console (DNS record the console gives). | founder only (sign-in); the DNS record: prepared once the domain host is known |
| B3 | Branding page: app name "Expat Ready", logo, support email, homepage URL, privacy policy URL, terms URL, authorised domain. | prepared (values); entering: founder only |
| B4 | Data access page: add exactly the scopes in section 1a (G1-G5) and paste each justification from 1b. | prepared |
| B5 | Paste the demo video link. | prepared |
| B6 | Accept Google's terms and the Limited Use attestations; confirm the privacy policy. | founder only |
| B7 | Submit for verification. | founder only |
| B8 | When Google asks: choose an App Defense Alliance authorised lab for CASA, sign the lab's agreement, pay the lab's fee [brief: "lab sets the fee", https://appdefensealliance.org]. | founder only (terms, payment) |
| B9 | Lab assessment: answer questionnaire, fix findings. | prepared (a lane drafts answers from the code and STANDARDS) |

**C. Microsoft (Partner Center, then Entra)**
| # | Step | Who |
|---|---|---|
| C1 | Join the Microsoft AI Cloud Partner Program and complete its verification, with an email on our own domain. Source below: "The developer must have a Partner One ID for a valid Microsoft AI Cloud Partner Program account that has completed the verification process. The CPP account must be the partner global account (PGA) for the developer's organization." | founder only (account, ID/business documents, terms) |
| C2 | In Entra, set the app's publisher domain to our domain (DNS-verified). "the app's publisher domain can't be *.onmicrosoft.com to be publisher verified"; the CPP email domain "must either match the publisher domain that's set for the app or be a DNS-verified custom domain". | founder only (sign-in, MFA); values prepared |
| C3 | "Sign in using multifactor authentication" with an account that is "Application Administrator or Cloud Application Administrator" in Entra and an admin in Partner Center. | founder only |
| C4 | App registrations → the app → Branding & properties → "Ensure the app's publisher domain is set." → "Add Partner ID to verify publisher" → enter the Partner One ID (the PGA) → "Verify and save". | founder only |
| C5 | Check the "blue verified badge next to your verified Publisher display name"; test a sign-in. | prepared (a lane checks the consent prompt in a test tenant) |

Microsoft sources for C1-C5: https://learn.microsoft.com/en-us/entra/identity-platform/publisher-verification-overview (source `MicrosoftDocs/entra-docs/docs/identity-platform/publisher-verification-overview.md`, ms.date 08/13/2024) and https://learn.microsoft.com/en-us/entra/identity-platform/mark-app-as-publisher-verified (source `…/mark-app-as-publisher-verified.md`, ms.date 05/31/2024), both read 8 Dec 2026. Cost: "Microsoft doesn't charge developers for publisher verification. No license is required to become a verified publisher." Why it matters: "if risk-based step-up consent is enabled, users can't consent to most newly registered multitenant apps that *aren't* publisher verified."

**D. After**
| # | Step | Who |
|---|---|---|
| D1 | Record the submission date, Google's reference and the lab in the private records (P-557). | prepared |
| D2 | Until Google approves: keep Gmail connections inside the unverified-app limit [brief: 100 new users over the project's life, "cannot be reset", https://support.google.com/cloud/answer/7454865]. | prepared (a guard row for the Lead, Q8) |

---

## 6. Open points

| ID | Point | Status |
|---|---|---|
| O-1 | Quotes from Google's pages (Gmail scope classes; the 100-user cap; the verification requirements; the restricted-scope page: CASA, "6 weeks", "not guaranteed", video rules; the User Data Policy's privacy-policy and Limited Use wording) and from appdefensealliance.org. | **Not re-opened by this lane**: the hosts are refused from the cloud copy (tried curl and a web-fetch agent, 8 Dec 2026). Facts stand as the Lead read them [brief]. Re-open on the Mac and paste a short quote in each [brief] row before the sitting. |
| O-2 | Classes (Sensitive / Restricted / not sensitive) of calendar.freebusy, calendar.calendarlist.readonly, calendar.events, calendar.events.owned and gmail.messages.readonly. | **Not stated officially** on any page this lane could open. The Discovery documents give descriptions, not classes. |
| O-3 | Whether CASA is needed again each year, and its tier for our app. | **Not stated officially** on any page this lane could open. |
| O-4 | The CASA lab fee and the time a lab assessment takes. | **Not stated officially** [brief: "lab sets the fee"]. |
| O-5 | Whether Google's review clock starts at submission or after CASA. | **Not stated officially** on any page this lane could open. |
| O-6 | Whether Microsoft has a security assessment like CASA for Mail.Read. | **Not stated officially** in the pages read; publisher verification has no assessment step. |
| O-7 | Microsoft Graph calendar scopes for FO-3s3. | Not in the code (FO-3s3 not built). Least privileged per Microsoft: Calendars.ReadBasic (getSchedule), Calendars.ReadWrite (create event). |
| O-8 | All legal text in section 2. | **Unconfirmed: no counsel.** |
