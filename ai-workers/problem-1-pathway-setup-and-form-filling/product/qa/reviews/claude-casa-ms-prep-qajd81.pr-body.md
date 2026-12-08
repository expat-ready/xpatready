Title: records: CASA and Microsoft publisher verification prep pack (SA-8-68, SA-8-70, AG-10)

**Records only** (P-385): one new file, `product/design/casa-ms-prep-2026-12-08.md`, and this body. No app code, no sign-in, no form submitted, no account created; live AI off.

**Why.** The founder, ~07:4x IST 8 Dec, word for word: "Yes, start today (Recommended)". We submit Google OAuth verification (with CASA) and Microsoft publisher verification by about 20 Dec 2026 for the 28 Feb 2027 launch (P-958).

**What the file holds (6 sections):**
1. Scope table. The exact scope strings found in the code, with file:line: Google `gmail.readonly`, `gmail.send` (`ports/mailbox.ts:125`), `calendar.freebusy`, `calendar.calendarlist.readonly`, `calendar.events` (`api/src/front-office/calendar/google.adapter.ts:27-29`); Microsoft `offline_access`, `User.Read`, `Mail.Read`, `Mail.Send` (`ports/mailbox.ts:126`). There are no Microsoft calendar scopes yet, because FO-3s3 is not built. `gmail.modify` is requested nowhere and is refused by `FORBIDDEN_SCOPE`. The file gives each scope's class, the feature that needs it and a draft justification.
2. Homepage and privacy-policy drafts (Limited Use points); every legal sentence is marked "Unconfirmed: no counsel".
3. Demo video shot list (staging, Sample data, consent screen with app name and client ID, each scope in use).
4. Admin-consent guide for a client firm's Microsoft 365 admin (cited steps, roles, consent URL).
5. The founder's sitting checklist, each step "founder only" or "prepared".
6. Open points ("Not stated officially").

**Two scopes may be broader than needed (flags F1, F2, from Google's own API Discovery documents, read 8 Dec):**
- F1: `gmail.messages.readonly` ("Read your emails") covers `history.list` and `messages.get`. It does not cover `users.getProfile`, which the adapter calls.
- F2: `calendar.events.owned` covers `events.insert/patch/delete` and is narrower than `calendar.events` ("all your calendars").

**Not fully done: a blocker on quotes (done-when "every external fact has URL + quote + date").** From this cloud copy, `developers.google.com`, `support.google.com`, `learn.microsoft.com` and `appdefensealliance.org` all fail DNS. I tried twice, with curl and a web-fetch agent.
- **Microsoft** facts are quoted from Microsoft's own documentation sources on GitHub (`MicrosoftDocs/entra-docs`, `microsoftgraph/microsoft-graph-docs-contrib`), with each file's ms.date.
- **Google** scope descriptions and per-call scopes are quoted from Google's Discovery documents.
- **Google policy/help pages and ADA:** the facts stand as the brief gave them and are marked **[brief]**, with no quote of mine (open point O-1). They need re-opening on the Mac, or adding those hosts to the cloud environment.

**Questions for the tech lead**
- Q1 (F1): Should we move from `gmail.readonly` to `gmail.messages.readonly`, and take the mailbox address another way? Whether that scope is Restricted is not stated on any page I could open. If it is not Restricted, CASA might not be needed.
- Q2 (F2): Should we move from `calendar.events` to `calendar.events.owned`? It fails for a booking calendar the host can edit but does not own.
- Q3: What is the production domain for the homepage, privacy policy and Search Console?
- Q4: What is the privacy contact address and the support email for the branding page?
- Q5: What retention period should the privacy policy give for filed emails?
- Q6: Does any AI feature read filed email? This changes privacy policy point 6.
- Q7: When is the production Entra app registration made? Its client ID goes in the admin-consent link.
- Q8: Should a guard row keep Gmail connections under Google's 100-user lifetime cap for unverified apps until approval?
- Q9: Can `developers.google.com`, `support.google.com`, `learn.microsoft.com` and `appdefensealliance.org` be added to the cloud environment, so lanes can quote them (P-170)?

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovNveNWTsQYrEL9ZmJ
