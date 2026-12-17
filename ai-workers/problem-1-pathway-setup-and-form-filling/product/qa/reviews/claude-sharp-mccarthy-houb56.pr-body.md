Title: runtime: R1.80 LIVE-CONNECTIONS-DEMO step 0 + step 1: inventory of every outside service, and what staging needs for live calendar, Meet, Gmail and Stripe

**The founder's own steps (agents never sign into your Google or Stripe, P-551).** Do them in this order:
1. Create a dedicated demo Google account for Maple & Harbour Immigration (a new Gmail address, never your own).
2. Google Cloud console, the project that owns staging's OAuth client (`944392513043-…`), › OAuth consent screen: keep the publishing status **Testing**; add the demo account under **Test users**; add the scopes `calendar.freebusy`, `calendar.calendarlist.readonly`, `calendar.events`, `gmail.readonly`, `gmail.send` (the two gmail scopes are restricted: in Testing mode test users work without Google's verification, but Google expires their access after 7 days, so reconnect before each demo).
3. Same project › Credentials › the staging web client › Authorized redirect URIs: `https://<staging host>/api/public/calendar/callback` and `https://<staging host>/api/public/mailbox/callback`.
4. Signed in on staging as Maple & Harbour's Owner: connect the demo account in **My account › Calendar** and in **Settings › Connections** (firm mailbox) or **My account › Email**.
5. Stripe, only if the viewer should see payments: in the **test-mode** dashboard add a Connect webhook endpoint `https://<staging host>/api/hooks/stripe-connect` (connected-account events), and hand its `whsec_…` to the desk to store as `xr/staging/PLATFORM_STRIPE_CONNECT_WEBHOOK_SECRET`. To give the viewer access, invite them in Stripe › Team with the View only role (test mode).

No app code changed in this push: step 0 (the inventory) and step 1 (the report below) only. Step 2 waits on the tech lead's answer. Live AI off, US$0, test keys only.

## For the founder (three lines)
1. Calendar free/busy and the booking's Google Calendar event are built. They work on staging as soon as the demo Google account is connected (your steps 1-4).
2. Three gaps: a booking never asks Google for a **Meet link**; a **client's page shows no email** (mail shows on lead and prospect pages and in the Unmatched inbox only); **client card payments are off on staging** (one secret is missing).
3. There is no "all my mail" inbox screen. A connected Gmail is filed to records. Mail that matches no record goes to Settings › Unmatched.

## Explainer
What changed: one new file, `product/screens/LIVE-CONNECTIONS-DEMO/inventory.md`. It has one table row for each of the 15 outside services the product uses (from the ports and adapters, the staging CDK stack and the Trust page's sub-processors). Each row says what it does on screen, whether it is built, whether it is configured on staging, whether it is connected for Maple & Harbour, which screen shows the result, which check proves it, the founder's step and the gap.
Why: the founder (17 Dec 09:31 IST, with go) wants the $1M-deal viewer to see Maple & Harbour's calendar, email, video and Stripe actually connected, on accounts the viewer can open.
What could break: nothing. This change is a records file only.

## Question for the tech lead (step 1 report, P-502: each claim checked in code at 5aebbcb22b)
**Your findings, confirmed or corrected:**
* Google OAuth on staging: **confirmed**. `deploy/cdk/lib/service.ts:94` `GOOGLE_CLIENT_ID.staging`, and `:70` `STAGE_SECRETS.staging = ["PLATFORM_GOOGLE_CLIENT_SECRET"]` (imported by name). The calendar binding also needs the key ring, the sign-in key and an https DNS `STUDIO_PUBLIC_URL`, otherwise it is off (`front-office/calendar/adapter.ts` `makeCalendarBinding`).
* Calendar scopes `calendar.events`, `calendar.freebusy`, `calendar.calendarlist.readonly`: **confirmed** (`google.adapter.ts:26-30`).
* "No gmail.* scope": **corrected**. The Gmail mailbox adapter exists (`api/src/platform/messages/mailbox/gmail.ts`, PF-19mc/ms/mi) with `gmail.readonly` + `gmail.send` (`ports/mailbox.ts:126-127`). It asks for them in its own consent, separate from the calendar's. It is bound on any server with the Google pair and a secret box (`features/platform-mailbox.ts:40-44`), so it is live on staging today.
* Meet in `google.adapter.ts`: **confirmed**, `conferenceData` with `hangoutsMeet` (lines 152-166). But see (a).
* No Microsoft client in staging CDK: **confirmed**. `graph.ts` exists but is not bound.

**(a) Booking: free/busy and the event with Meet.** Free/busy: yes, at slot listing and at commit (`booking/service.ts:757, 766, 858`). Event: yes, `CalendarSync` writes it. **Meet: no.** `calendar/sync.job.ts:92` sends `meet: false` always and drops the returned `join_url`. `booking/video/service.ts:72` `sourcesOf` never offers CALENDAR (Meet), and `linkFor` has no Meet branch ("map row 43, not shaped"). Smallest change: offer "Google Meet" as a video source when the host has a usable Google connection; in the sync job send `meet: true` for a Video booking whose source is CALENDAR, and save the `join_url` on the booking so the client's confirmation or update carries it ("Your join link will follow" until then, AG-4-29 rule 7). Files: `sync.job.ts`, `video/service.ts`, the booking's describe/link, `google.adapter.ts` unchanged. Size M.
**(b) Email to the client record.** Today a synced email is filed by address to a **lead or prospect** only (`front-office/mail-match/matcher.ts:24`). It shows in that page's Email section, and unmatched mail goes to `/platform/unmatched`. The client page (`web/src/runtime/clients.tsx`) and the case page show none. What Gmail needs: only the founder's steps 1-4 (Testing mode, test user, the two gmail scopes, the mailbox redirect URI). Smallest change for "the client's emails on the client's page": either (i) **no code**: the demo walks a lead or prospect page, where the email already shows; or (ii) add the client's person record as a matcher kind and the same `EmailSection` on the client page (size M, a screen change, so P-1052 look-OK).
**(c) Microsoft 365:** not configured (no client id or secret in settings or CDK; `graph.ts` unbound). **Out of the demo.**
**(d) Stripe test mode.** Billing: staging has `PLATFORM_STRIPE_SECRET_KEY` and `_WEBHOOK_SECRET`. A live key is refused off production (`platform/config/settings.ts:219`), so if staging starts, its key is test mode. Whether the value is set is not known from code; the desk can check with `describe-secret` (name only). BILLING-NO-CUSTOMER (#7530) owns the customer fix. **Client payments: off on staging.** `features/client-money-card.ts:45` binds the real Stripe rail only with `PLATFORM_STRIPE_CONNECT_WEBHOOK_SECRET`, and the staging stack does not supply it. Every Connect call is still "NOT PROVEN ON STRIPE YET" (`client-money/card/stripe-rail.ts:7`). Smallest change: add the name to `STAGE_SECRETS.staging` in `service.ts`. That is a pipeline file, so **the founder merges** it. Then the founder's step 5, test onboarding of Maple & Harbour's connected account, and one test-mode run of `tests/journeys/stripe-proof.ts`. Then a test card payment shows in Money › Payments and in the test dashboard's Connected accounts.

**My recommendation for step 2:** one PR for Meet ((a)), built and proven by `tests/check_live_connections.ts` with recorded Google answers. For email, take (b)(i) for the demo now and make (b)(ii) a follow-up row. Make Stripe Connect its own PR (the CDK line is the founder's merge). Please answer yes, or name the split you want.

## Duplicate check
Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md for "LIVE-CONNECTIONS", "meet: true", "hangoutsMeet", "Meet link", "CONNECT_WEBHOOK"; open PRs (#7530 BILLING-NO-CUSTOMER, #7533 PF-5cog are named in the brief and not touched); `git log origin/main --grep "Meet"`; qa/BUGS.md. Found none.

## Done when
* Step 0/1 (this push): `screens/LIVE-CONNECTIONS-DEMO/inventory.md` is on the branch, and this report is on the PR as "Question for the tech lead".
* Step 2 (after the Lead's yes): `tests/check_live_connections.ts` (recorded Google answers) fails on main and exits 0 on the head. The desk's staging walk with the demo account shows the booking in Google Calendar with a Meet link, and the client's emails on the page the Lead picks.
* Stop after 3 tries on the same failing step, then "Question for the tech lead". A refused step is quoted to the Lead word for word (P-892).

## Mutation
Not applicable yet: no code in this push. Step 2's mutation: put `meet: false` back in `sync.job.ts` → `check_live_connections.ts` fails, naming the Meet case.

## Checks
Records only: no suite selected. `pr-body-check.py` exit 0.

Docs read: none (no new library API)

Completes: nothing yet (step 0 and 1 of R1.80 LIVE-CONNECTIONS-DEMO).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJsQPBSFG2oz7Xoeo6z
