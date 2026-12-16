# C4 level 1: system context, 8 Dec 2026

**Format:** the C4 model (c4model.com), level 1 "System Context", drawn in Mermaid's `C4Context` syntax (GitHub renders it). **Sources:** the outside-service list in `prototype/studio/api/src/platform/integrations/adapters.ts` (PF-119's checks, one per adapter chooser, on `main` 471857333), `front-office/signing/adapters/boldsign.ts`, `front-office/calendar/google.adapter.ts`, `front-office/whatsapp/meta.adapter.ts`, `platform/messages/mailbox/gmail.ts`, `front-office/booking/video/service.ts`, and the capability register `qa/CAPABILITIES.md` (state of each outside link). The partner team's product, into which these capabilities are built, is outside this pack (the repository is public).

```mermaid
C4Context
  title ExpatReady practice platform: system context (Release 1, 8 Dec 2026)
  Person(staff, "Firm staff", "Owner, admin, consultant, case officer of a Canadian immigration firm")
  Person(client, "Client and family", "Answers questions, uploads documents, signs, pays")
  Person(visitor, "Public visitor", "Sends an enquiry, books a consultation")
  Person(ours, "ExpatReady staff", "Run the platform; their access to a firm is logged and shown (R1.87)")
  System(xr, "ExpatReady platform", "Leads, bookings, retainers, client money, cases, IRCC forms, documents, audit")
  System_Ext(aws, "AWS ca-central-1", "Hosting, database, files, sign-in pools (Cognito), email (SES), logs, backups (copy in ca-west-1)")
  System_Ext(stripe, "Stripe", "Card payments, subscriptions")
  System_Ext(sign, "BoldSign", "E-signature (fake adapter bound on main)")
  System_Ext(gcal, "Google Calendar", "Two-way calendar sync (R1.43)")
  System_Ext(ai, "AI model provider", "Drafts form set-ups; live calls off by default, spend-capped")
  System_Ext(meta, "Meta WhatsApp, Gmail mailbox", "R1.52: not built for a person")
  System_Ext(ircc, "IRCC (Government of Canada)", "Official forms and checklists; the firm files, not the platform")
  Rel(staff, xr, "Works cases, money, messages", "HTTPS")
  Rel(client, xr, "Secure link and portal", "HTTPS")
  Rel(visitor, xr, "Enquiry form, booking page", "HTTPS")
  Rel(ours, xr, "Console, support", "HTTPS, own sign-in pool")
  Rel(xr, aws, "Runs on, stores in")
  Rel(xr, stripe, "Charges, webhooks")
  Rel(xr, sign, "Signature requests")
  Rel(xr, gcal, "Busy times, events")
  Rel(xr, ai, "Drafting prompts (Sample and official forms)")
  Rel(xr, meta, "Messages (later)")
  Rel(staff, ircc, "Files the application")
```

## Notes
* **What leaves Canada** (data map, `data-map.md`): Stripe, BoldSign, Google, the AI provider and Meta are not in `ca-central-1`; their data locations and contracts are PL-5's subprocessor list (trust page), not repeated here. *Unconfirmed: no counsel.*
* **Zoom:** a video source in the code, hidden until Zoom approves the app (`video/service.ts`, rule 1); not drawn.
* **Virus scan:** local EICAR-only scan on `main`; the AWS GuardDuty scan on staging is the founder's AWS step (R1.66 row). Not a separate outside system.
