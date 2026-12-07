# ExpatReady

ExpatReady is software for Canadian immigration firms. One product covers the firm's front office (enquiries, leads, contacts and bookings), its client money (invoices, trust and operating payments), its cases (applicants, documents, tasks and IRCC forms filled from one set of answers) and a pathway configurator, where each immigration program is set up with versioned releases and cited rules, and each case is pinned to the release it was opened on.

This repository holds the **reference application**. It runs on **sample and test data only** and holds no real client data. By rule ([`AGENTS.md`](AGENTS.md) rule 4), immigration values (programs, forms, fees, thresholds) come from official sources, cited with page, quote and date; anything else is labelled Sample.

## Release 1 capabilities

Release 1 is 110 capabilities. The independent qa lane alone decides each one's status, after testing it on a named commit; the list and the evidence for each row are in [`qa/CAPABILITIES.md`](ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/CAPABILITIES.md) (section "R1 · Release 1 capabilities"). That file wins over this page.

As recorded there on `main` at commit 8612127a8 (7 Dec 2026): **98 Works, 11 Partial, 1 Not built.** "Works" means qa's test of that capability passed on the commit in its "Tested on" column, on a test copy with sample data. It is not a claim about a running production service.

### Platform foundations

- R1.1 Hosting, data, backups and logs in Canada: **Partial**
- R1.2 Database: Works
- R1.3 Walls between firms: **Partial**
- R1.4 Each query runs inside its firm: Works
- R1.5 Staff sign-in with two-step, passkeys, lock-out on leaving: **Partial**
- R1.6 Permissions: deny by default, own versus all, money and licence apart: Works
- R1.8 Audit trail nobody can edit: Works
- R1.9 Background jobs, schedules, reminders: Works
- R1.10 Checking every input: Works
- R1.11 Server framework: Works
- R1.12 Screen framework, one UI kit: Works
- R1.13 Logs, metrics, error reports, alerts: Works
- R1.14 Backups with a tested restore: Works
- R1.15 Secrets in a managed store: Works
- R1.16 Automated testing: Works

### Firm accounts, plans and our billing

- R1.19 A firm is created once, with plan, trial and owner: Works
- R1.20 One entitlement check; seat and plan limits; downgrade check; invite many: Works
- R1.21 Our own invoices with sales tax: Works
- R1.22 Suspend, cancel, failed-payment hold, data download on exit: **Partial**
- R1.23 Firm logo, colour, sender name, favicon, banner: Works
- R1.24 Each firm's own web address: Works
- R1.89 Public pricing page: Works
- R1.90 Self-serve sign-up, email check, trial with no card, private links, trial banners: Works
- R1.91 Plans, change, cancel, invoices, card update, yearly plans, refunds, billing emails: **Partial**
- R1.92 Firm profile, offices and time zones, licence-number check: Works
- R1.93 Our team's console; health per firm; support button: Works
- R1.100 Recorded acceptance of our terms, privacy notice and data agreement: Works

### Front office: enquiries, leads and contacts

- R1.26 Public enquiry form, hardened against abuse: Works
- R1.27 Every lead carries a source: Works
- R1.28 Consent recorded per purpose: Works
- R1.29 One person record; duplicate warning; safe merge: Works
- R1.30 Lead lists, filters and board: Works
- R1.31 Stage kinds; won by signature; totals per currency: Works
- R1.32 Assign, take, reassign; Unassigned; assignment rules: Works
- R1.33 Phone numbers: Works
- R1.34 One person's data as an export, logged: Works
- R1.35 Contacts import from a spreadsheet: Works
- R1.36 Simple automation, message many with consent: Works
- R1.95 Custom fields and saved views: Works
- R1.98 Corporate clients, employers, LMIA: **Partial**
- R1.108 Conflict-of-interest check: Works
- R1.110 Client identity check: Works

### Bookings and consultations

- R1.37 Public booking page; no double booking: Works
- R1.38 Time zones from booking page to invite: Works
- R1.39 Staff calendar screen: Works
- R1.40 Calendar invite files: Works
- R1.41 Staff hours and time off: Works
- R1.42 Reschedule or cancel by link; outcomes; consult record: Works
- R1.43 Two-way Google calendar sync (Outlook R1.43-later, P-916): Works
- R1.104 Consultation agreement signed before the first consult: Works
- R1.112 Video meeting links on bookings: Works

### Templates, messages and notifications

- R1.45 Firm templates, field picker, preview with a real record: Works
- R1.46 Template text editor (a plain text box): Works
- R1.47 One email layout: Works
- R1.48 Sending, delivery state, bounces, the firm's sender name: Works
- R1.49 Consent gate before every send; unsubscribe: Works
- R1.50 In-app notifications; personal notification settings: Works
- R1.52 Connected mailbox; WhatsApp (no SMS): **Not built**

### Retainers and signatures

- R1.53 Retainer with the regulator's 26 items; versioned until sent: Works
- R1.54 E-signature with evidence; send any document for signature: **Partial**
- R1.55 Withdraw, re-issue, decline, signed offline: Works

### Client money

- R1.56 Client invoices, tax by province, government-fee line: Works
- R1.57 Card payment of invoiced fees into the firm's operating account: **Partial**
- R1.58 Trust or operating on every payment; per-client ledger; "to move" list: Works
- R1.59 Money arithmetic: Works
- R1.60 Deposit request prepared on signature: Works
- R1.96 Reversals, refunds, credit notes, payment plans, write-offs: Works
- R1.111 Client statement and period exports for the accountant: Works
- R1.61 Sign and pay by single-use link: Works

### Client portal, case side and pathway assessment

- R1.62 Client login portal; progress stream with "last update": Works
- R1.74 Government deadlines that remind; working days with holidays: Works
- R1.76 Notes; one timeline per record: Works
- R1.80 IRCC forms per applicant from one set of answers: Works
- R1.99 AI on top of the guardrails: proposed values, document reading: Works
- R1.106 Pathway assessment AS-1: Express Entry and FSW scores: **Partial**
- R1.107 Pathway assessment AS-2: five provincial streams, client copy: Works

### Audit, privacy and complaints

- R1.87 Our access to a firm's data, logged and shown to the firm: Works
- R1.88 The firm reads its own audit log: Works
- R1.97 Tamper-evident audit chain: **Partial**
- R1.105 Keep periods; a leaving firm is closed, not deleted: **Partial**
- R1.109 Complaints record: Works
- R1.85 Data-request register with legal hold: Works
- R1.86 Breach register with firm notices: Works

### Documents

- R1.63 Per-person checklist with status words; reject with reason: Works
- R1.64 Upload that resumes after a dropped connection: Works
- R1.65 Private storage in Canada: firm-prefixed keys, versions, encryption: Works
- R1.66 Virus scan; nothing served while scanning: Works
- R1.67 File-type check: Works
- R1.68 Preview for staff review: Works
- R1.69 Read log, fingerprint, keep-period reminder: Works
- R1.70 Expiry, translation and notarisation flags: Works

### Cases and the pathway configurator

- R1.72 Case with applicants, representative, pinned release: Works
- R1.73 Stages moved by events: Works
- R1.75 Tasks: My Tasks, Unassigned, handover: Works
- R1.77 Submission number and UCI; decision, close, reopen: Works
- R1.79 Firm dashboards and reports: Works
- R1.82 Readiness check; staff approval per form: Works
- R1.83 Conditional questions and fields: Works
- R1.84 Pathway set-up: hierarchy, versioned releases, cited rules: Works
- R1.101 Client answers and uploads through a secure link: Works
- R1.102 Find a person or case by name, email or file number: Works

### Our own team's platform administration

- R1.113 Platform-wide maintenance mode with a bilingual message: Works
- R1.114 One platform banner, EN/FR, with start and end: Works
- R1.115 Platform settings registry (security settings; offboarding policy): Works
- R1.116 Staff session timeout: auto sign-out for our staff (60 min idle / 12 h): Works
- R1.117 Our staff administration: invite (company domains), deactivate, reactivate, reset two-step, account-manager handover: Works
- R1.118 Platform analytics: one Business page with an audited CSV: Works
- R1.119 Read-only integrations status page: Works
- R1.120 Our global templates and system emails: catalogue, publish, 7-day notice, send test: Works
- R1.121 Firm capability switches: escalation and at-risk marks: Works

## Run the app

The app is in [`prototype/studio/`](ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/): NestJS, Prisma and PostgreSQL behind, React and Vite in front.

On a fresh Linux clone (a cloud session, for example), set up once: Node 24, the packages from the lockfile, PostgreSQL 18 with the app's databases, and the schema.

```bash
bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/cloud-setup.sh
```

Then start it. This starts the local database, applies the migrations, builds the web app and starts the API that serves it.

```bash
zsh ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/start.sh
```

Open http://localhost:4400. The local copy loads Sample firms and a local staff sign-in stand-in, which the app refuses outside a local environment. Stop it with:

```bash
zsh ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/stop.sh
```

Live AI is off: the server makes no paid AI call unless it was started with `STUDIO_AI_LIVE=approved`. Leave it unset: the project's rule is live AI off and US$0 in every lane (rule P-175 in [`product/RULES.md`](ai-workers/problem-1-pathway-setup-and-form-filling/product/RULES.md)). The code layout for builders is in [`DEVELOPING.md`](ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/DEVELOPING.md).

## Where things live

| Path | What it holds |
|---|---|
| [`ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/`](ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/) | The app: `api/`, `web/`, `engine/`, `ports/`, `contracts/`, `prisma/` and its tests |
| [`ai-workers/problem-1-pathway-setup-and-form-filling/product/`](ai-workers/problem-1-pathway-setup-and-form-filling/product/) | The living records: way of working, rules, backlog, product words, standards |
| [`…/product/qa/`](ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/) | qa's records: capabilities and their status, open bugs |
| [`ai-workers/problem-1-pathway-setup-and-form-filling/official-sources/`](ai-workers/problem-1-pathway-setup-and-form-filling/official-sources/) | Official files (IRCC, ESDC, provinces); `cloud-setup.sh` checks them against their manifest |
| [`packages/`](packages/) | Shared packages: the XFA PDF engine and the repository path helper |
| [`docs/PATHS-MOVED.md`](docs/PATHS-MOVED.md) | Where moved paths went |

## Contributing and security

* How to change this repository: [`CONTRIBUTING.md`](CONTRIBUTING.md); the rules for every contributor, person or agent: [`AGENTS.md`](AGENTS.md).
* Report a security problem privately, never in a public issue: [`SECURITY.md`](SECURITY.md).
* The code is proprietary: [`LICENSE`](LICENSE).
