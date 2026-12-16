# Technology gate note: WhatsApp for follow-ups and reminders: Meta's WhatsApp Cloud API direct vs a provider (STANDARDS §1; FO-11 part (a); P-574 (4))

Written by the runtime lane (row FO-11, part (a), runtime L-11a from Lead 47) for the tech lead. Builders never edit `ENVIRONMENT.md` (P-189), so this note waits here, as the other gate notes in this folder do. Once the PR is approved, the tech lead copies it into `ENVIRONMENT.md` as the next free entry or links to it from there.

**Recommendation: Meta's WhatsApp Cloud API, called directly, with no new library.** Each firm connects its own WhatsApp Business account through Meta's Embedded Signup; we are the tech provider, never the payer. The adapter is plain HTTPS through Node's own `fetch` (Node 24, already the runtime) and `node:crypto` for the webhook signature; the firm's token lives in `SecretBoxPort` (PF-24), never a column of its own in clear.

**No new package.** This entry gates an outside **service** (as the CloudFront note did), not a library: nothing is added to `package.json` or the lockfile.

## How this was checked, and what is not verified

* **7 Dec 2026, about 12:3x IST, runtime lane, cloud.** `developers.facebook.com`, `graph.facebook.com`, `www.whatsapp.com` and `www.twilio.com` are **refused by the cloud network's proxy** (HTTP 403 at connect, and DNS refusal through the page reader). No Meta or provider page could be opened.
* What follows about Meta's service was read **only from web-search result snippets** of Meta's own pages (the URLs are listed with each fact). A snippet is not a page read: **every fact marked (S) is "Not verified at source; to confirm on the Mac"** before PR 2's label, by opening the named page and pasting page, quote and date here. Nothing below is filled in from memory; where even a snippet was missing it says **not known**.
* **Licence and terms: Unconfirmed: no counsel.** Meta's WhatsApp Business Solution Terms could not be opened (`www.whatsapp.com` refused); **not known** here. The firm accepts them in Embedded Signup; we accept Meta's platform terms as the app owner. To read on the Mac with the founder.
* **CASL reading: Unconfirmed: no counsel** (P-574 (4)).

## Problem (evidenced gap)

* P-574 (4) (founder, 14 Nov): "email and WhatsApp as major form of communication and for all of those follow-ups or reminders"; each firm connects its own WhatsApp Business account; no SMS; the service "through STANDARDS §1 by the row".
* The message layer already expects the channel: `ports/consent.ts:12` `Channel = z.enum(["EMAIL", "WHATSAPP"])`; `api/src/platform/messages/send/channels.ts:1` "email here; WhatsApp is FO-11's one line below"; `consent-store.ts` already words a suppressed "WhatsApp number". There is no WhatsApp adapter: `appChannels` registers `EMAIL` only. A person who chose WhatsApp cannot be reached by it today.

## Options

1. **Meta's WhatsApp Cloud API, direct (picked).** Meta hosts the API; we call the Graph API over HTTPS with the firm's business token.
   * Onboarding: Embedded Signup returns a short-lived code to our page's login callback, and our server exchanges it for a "business integration system user access token" scoped to that firm's WhatsApp Business account (S: "Use the Access Token API to exchange the token code returned by Embedded Signup for a business integration system user access token ("business token")"; developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/overview). An `account_update` webhook fires when a firm completes the flow (S, same page). Embedded Signup **v2 was to be deprecated on 15 Oct 2026, move to v4** (S, same page): PR 2 builds on v4 only.
   * Each firm owns its WhatsApp Business account; Meta bills that account, not us (P-574 (4); Meta's billing model by account: S, developers.facebook.com/docs/whatsapp/pricing).
   * **Our own onboarding with Meta (an outside clock on us, not the firm).** To offer Embedded Signup as a tech provider, our own Meta app and business normally need Meta business verification and app review for advanced access to the WhatsApp business-management and messaging permissions (reviewer's knowledge; **not verified at source**, to confirm on the Mac; how long it takes is **not known**). The repository already names it an outside clock (`BACKLOG.md`, R1.52-later: "Meta verification is an outside clock"). It goes into `design/outside-dependencies.md` as a row with its start date and fallback (P-618), raised to the tech lead below.
   * Integration and upkeep: one adapter folder (`api/src/front-office/whatsapp/`), about five Graph calls (code exchange, phone number and account read, template list, message send, webhook subscription) and one webhook route. We own following Meta's versioned Graph API (a version pinned in one constant; Meta retires versions on a published schedule, **not known** here which: to read on the Mac).
   * Cost to us: US$0 (no provider fee; Meta charges the firm). Cost to the firm: Meta's own rates only.
2. **A provider (a Business Solution Provider; for example Twilio, 360dialog, Infobip or Vonage, each of which publishes WhatsApp pages that appeared in the searches above; their provider status not verified at source).** The provider sits between us and Meta: its own API, its own account per firm or a sub-account under ours, its own console.
   * Licence: a second set of terms per firm (the provider's and Meta's), a second data processor in the chain (privacy-law term; Unconfirmed: no counsel).
   * Cost: the provider's own per-message or monthly fee on top of Meta's (amount **not known**: `www.twilio.com` refused; to read on the Mac if this option is ever reopened). Either the firm pays a second vendor or we do (P-574 (4) says no spend of ours).
   * Data: the message passes through the provider's servers as well as Meta's.
   * What it would give: a ready console, help with Meta's review (our own tech-provider review above would then be the provider's, which is the one real gain), sometimes an SDK. None of these is needed for the capability: each firm signs up in Meta's own flow (Embedded Signup), templates are managed in the firm's own WhatsApp Manager and synced by us, and the API we call is small.
   * Refused: more cost, another processor and another vendor's API for no capability the row needs.
3. **An official Meta Node.js SDK.** Whether a maintained one exists is **not known** (no snippet found; GitHub's pages not opened). Not needed: the calls are a handful of JSON requests; the team's adapters for SES and Stripe already use the same pattern of a typed client with an injected request handler. Refused unless a later row shows a gap.
4. **WhatsApp Business App (the phone app), no API.** No API, no automation, one phone. Refused: reminders are sent by the app's jobs.
5. **On-Premises API.** Self-hosted by Meta's earlier design; **not known** whether still offered. Refused: we would host and patch Meta's containers.

## How it is built (PRs 2 and 3 of runtime L-11a; parts (b), (c))

* **Connect (PR 2).** `api/src/front-office/whatsapp/` holds `WhatsAppPort`'s Meta adapter and its fake, passing the same contract test (P-606). Embedded Signup's code is exchanged server side; the business token is sealed by `SecretBoxPort` for owner `{ firmId, purpose: "whatsapp" }` and stored only as a sealed value (`sb1.v<n>.…`), its table added to `secret-box/stores.ts` `STORES` with the migration CHECK that store list requires (AG-16-18: encrypted at rest, never returned, masked hint only). Routes show connection status, the phone number's display form and the masked hint only. No token in a log (PF-23 redaction plus a test that greps logs, responses and columns).
* **Templates (PR 2).** The firm's approved templates are read from its WhatsApp Business account (S: Meta's template list per account with a status such as APPROVED, PENDING, REJECTED; developers.facebook.com/docs/whatsapp/business-management-api/message-templates — the exact endpoint and statuses to confirm on the Mac) and kept with their name, language, category, status and parameters. Only APPROVED ones can be sent.
* **Send and routing (PR 3).** One channel registration line in `send/channels.ts` (`["WHATSAPP", whatsapp]`, OK'd by Lead 41, 14 Nov); the consent gate stays the case side's. Per person: WhatsApp when opted in and not suppressed, email otherwise. **Inside the customer service window** a free-text message; **outside it, a template only** (S: "Non-template messages … can only be sent inside the 24-hour window, which opens and resets with each user message"; templates are the only type sendable outside it; developers.facebook.com/docs/whatsapp/pricing). The window start is the person's last inbound message time; with no inbound yet (part (d) is later), every WhatsApp send is a template.
* **Inbound and delivery states (part (d), a later PR).** Webhook verification: Meta's `hub.mode` / `hub.verify_token` / `hub.challenge` handshake, and each POST checked by `X-Hub-Signature-256`, an HMAC-SHA256 of the raw body keyed with the app secret, `sha256=<hex>` (S, secondary source only: hookdeck.com/webhooks/whatsapp/verify; Meta's own webhook page to confirm on the Mac). Signature first, then stored once by its id in `webhook_receipt` (as Stripe's hook does, `billing/webhook.ts`).
* **No network in CI.** Every Meta answer the tests use is a recorded fixture under `tests/fixtures/fo11-whatsapp/`, with a README naming the page each shape came from; the adapter takes an injected `fetch`, the seam the SES adapter's `requestHandler` already sets. The fixtures are **written from Meta's documentation, not captured from a live account** until the Mac check (the row's "one Mac check by Lead B on a Meta test number with the founder's test business, no live client").

## Data

* **Where Meta keeps the data (S).** Cloud API processes messages in Meta's data centres; with local storage off, data at rest is in the **United States** by default. Local storage can be chosen per phone number (`data_localization_region` at registration); a partner list names **Canada** among the regions (S: support.infobip.com/docs/whatsapp/compliance/data-privacy; Meta: developers.facebook.com/documentation/business-messaging/whatsapp/local-storage). Local storage covers data at rest only: "message content may be stored on Meta data centers internationally while being processed", and message content in "data in use" storage is deleted "after 60 minutes" (S, same pages).
  * **Recommendation for PR 2:** register each firm's number with Canada local storage when Meta offers it for the number (one parameter at registration), and still keep P-574 (4)'s privacy-notice line that Meta processes in the US. Confirm on the Mac that Canada is in Meta's own current list. A question for the tech lead below.
* **What leaves to Meta:** the person's WhatsApp number, the message text or the template's parameters (names, dates, amounts in a reminder), and our webhook's address. Nothing from documents or case files; no file attachments in this row.
* **What we keep:** the sealed token, the firm's account and phone number ids, the templates' metadata, each message's Meta id and delivery state, and the consent record (wording version, source, time) through the consent store.
* **Privacy notice line (P-574 (4); wording Sample, Unconfirmed: no counsel):** "If you choose WhatsApp, your number and our messages to you pass through WhatsApp (Meta), which processes them in the United States."

## Costs (P-574 (4): "no spend of ours")

* **To us:** US$0. No provider, no library, no model call.
* **To the firm (S):** Meta's own rates, billed to the firm's WhatsApp Business account. Meta's pricing is now **per message by template category** (marketing, utility, authentication); Meta's page as snippeted lists non-template messages inside the window as free, and also announces **pricing updates for service and utility messages on 1 Aug and 1 Oct 2026** (S: developers.facebook.com/docs/whatsapp/pricing). Two provider pages say that from 1 Oct 2026 messages inside the window are billable (S: help.zoho.com/portal/en/community/topic/whatsapp-message-pricing-changes-effective-october-1-2026; support.wati.io/en/articles/16954666-whatsapp-business-platform-api-pricing-changes-service-messages-and-click-to-message-ads). The two disagree, so **whether messages inside the window cost the firm today is not known; to confirm on the Mac**; present rates **not known**. The firm's settings panel says that Meta bills the firm directly and links to Meta's pricing page; we show no price of our own (Sample until read).

## When to reconsider

* Meta stops offering Embedded Signup to tech providers without becoming a provider ourselves, or requires a Business Solution Provider for our case.
* A firm needs a channel Meta's API cannot give (SMS was ruled out for now by P-574 (4)).
* The Graph API calls grow past a handful, or Meta publishes a maintained official Node.js SDK that would replace our own small client.
* Meta's data rules change so that Canada local storage is withdrawn, or counsel reads CASL or privacy law against US processing.

## Questions for the tech lead

1. **Canada local storage per number** (recommend yes, at registration, when Meta offers it; one parameter; the privacy-notice line stays). Changes PR 2's registration call only.
2. **The Mac confirmations** (our own Meta business verification and app review as tech provider, with its outside-dependencies row; every (S) line above, Meta's terms, the template endpoint, the webhook page, the Graph version) are done by Lead B in the row's one Mac check, before PR 2's merge, not after (recommend: before PR 2's label, since PR 2's fixtures are shaped on them).
