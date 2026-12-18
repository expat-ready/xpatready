# CP-01 Client Portal App

Version 1.4 · 15 Dec 2026 · Status: **Build source (25 Nov 2026); v1.4 (15 Dec, later): the small points answered as one list (the product owner, 15 Dec: "Yes, all"): CP1-D33, SA1B-D241 (1) and AG09-D24 (2)(4) applied; questions 43, 45, 47 and 48 closed; v1.4 (15 Dec): engine audit, the approved fix list applied (the product owner, 15 Dec: "A, all 194"), older text is brought in line with the rulings already made and no rule is new (every place is in D5); v1.3 (14 Dec): AG07-D59 applied, the signing step does not offer a form staff see as "Out of date" (CP-1-117 rule 5); SA1B-D230 applied, an adult's All correct at Review & sign also confirms their earlier answers listed under "From your last application: check these" (CP-1-117 rule 3a), and an unanswered "Still true?" is no longer a warning on forms (CP-1-106 rule 3); v1.2 (13 Dec): AG07-D46 and AG07-D48 applied, a staff correction or a staff Confirm & use after the client's All correct does not ask the client to review again unless staff send it (CP-1-117 rule 8; Review & sign states); SA1B-D187, SA1B-D188 and SA1B-D191 applied, the trip offers "Same as <name>" (CP-1-106 rule 1), a person's tab asks each fact once across all their filings (CP-1-103 rule 8, CP-1-106 rule 9), and a relative a form lists but who is on no filing is a card in the lister's tab (CP-1-103 rule 10); v1.1 (12 Dec): X-10 applied, one rule changed in CP-1-88 (target size 44 × 44 px).** X-1 rewrite of v0.16; the CP-01 review decisions CP1-D13 – CP1-D32 (the product owner, 24–25 Nov, including the answers to the open questions on 25 Nov) and about sixty other decided fixes are applied. Do not build from v0.16 or earlier.
Previous version: `_archive/CP-01-client-portal-app_v1.3_2026-12-14.md` (v1.2 is `_archive/CP-01-client-portal-app_v1.2_2026-12-13.md`; v1.1 is `_archive/CP-01-client-portal-app_v1.1_2026-12-12.md`; v1.0 is `_archive/CP-01-client-portal-app_v1.0_2026-11-25.md`; v0.16 is `_archive/CP-01-client-portal-app_v0.16_2026-11-18.md`)

What this version does: it rewrites CP-01 in X-1 form: Start here → build cards → rules and tests → appendix. It applies the decided fixes (notifications and quiet, sessions, language, case view, money states, links and doors) and CP1-D13 – CP1-D32. Every v0.16 requirement ID keeps its number, and D2 maps each one. New IDs are CP-1-123 – CP-1-137. CP-1-24 is withdrawn. CP-1-85 is Release 2. History and withdrawn text are in Part D only.

Code status follows BUILD-60 at backend `ERv2-sanitized@182a935a1` and frontend `ERv2-frontend@b22db39b` (C6). "Built" means merged at those commits.

---

# Part A — Start here

**Read Part A, then the chapter you build.** Part A gives the purpose, the words, the flow, one worked example and the build order.

## How this file is laid out

| Part | What it holds |
|---|---|
| **A. Start here** | Purpose, key terms, the main flow, the Client E example, build order. |
| **B. Build cards** | Eight chapters. One card per main requirement, with 14 fields. A card may carry several requirement IDs as numbered rules. |
| **C. Rules and tests** | Business rules, states and client words, data, permissions, non-functional rules, what is built today, tests that cross cards. |
| **D. Appendix** | Decisions that change this epic, the ID map from v0.16, open questions, knock-ons to other documents, history. Nothing in D is a build instruction. |

| Ch | Chapter | Cards (other IDs they carry) |
|---|---|---|
| 1 | Access and sign-in | CP-1-4, CP-1-5 (CP-1-11, CP-1-13, CP-1-17), CP-1-6, CP-1-14 (CP-1-76, CP-1-96), CP-1-15 (CP-1-133), CP-1-7 (CP-1-8, CP-1-9, CP-1-10, CP-1-91), CP-1-12, CP-1-94 (CP-1-134) |
| 2 | Home and getting around | CP-1-19 (CP-1-123), CP-1-20 (CP-1-22, CP-1-72), CP-1-124, CP-1-125, CP-1-126, CP-1-88, CP-1-128, CP-1-129 |
| 3 | The case | CP-1-23 (CP-1-100, CP-1-132), CP-1-25 (CP-1-26, CP-1-27, CP-1-137), CP-1-28, CP-1-29, CP-1-130 |
| 4 | To-dos and documents | CP-1-30 (CP-1-31, CP-1-35, CP-1-36), CP-1-32 (CP-1-3, CP-1-33, CP-1-34), CP-1-37 (CP-1-42, CP-1-43), CP-1-38 (CP-1-39, CP-1-40, CP-1-97), CP-1-41, CP-1-44 |
| 5 | Questionnaire, Still needed, Review & sign | CP-1-103 (CP-1-45, CP-1-50), CP-1-104 (CP-1-105), CP-1-110 (CP-1-131), CP-1-46 (CP-1-109, CP-1-111), CP-1-47 (CP-1-48), CP-1-106 (CP-1-107, CP-1-108), CP-1-112 (CP-1-113, CP-1-51, CP-1-49), CP-1-114 (CP-1-115, CP-1-116), CP-1-117 (CP-1-118, CP-1-119, CP-1-120, CP-1-121, CP-1-122) |
| 6 | Sign and pay | CP-1-53 (CP-1-54, CP-1-55, CP-1-56, CP-1-57, CP-1-58), CP-1-59 (CP-1-63, CP-1-64, CP-1-65, CP-1-99, CP-1-101), CP-1-60 (CP-1-61, CP-1-62, CP-1-66, CP-1-98, CP-1-102) |
| 7 | Messages, profile, employer | CP-1-67 (CP-1-68, CP-1-93), CP-1-73 (CP-1-74, CP-1-75, CP-1-136), CP-1-77 (CP-1-16, CP-1-21, CP-1-52, CP-1-78, CP-1-79, CP-1-80, CP-1-81, CP-1-82, CP-1-83, CP-1-84, CP-1-95, CP-1-135) |
| 8 | Brand, security and quality | CP-1-1 (CP-1-2, CP-1-90), CP-1-86 (CP-1-87), CP-1-89 (CP-1-18), CP-1-92, CP-1-127 |

Pointers (the rule lives in another document; no card here): CP-1-69 (client notifications; AG-10-56, AG-10-85), CP-1-70 (only transactional messages, with an unsubscribe link; AG-10-22), CP-1-71 (no Nudge after the action is done; AG-15-32). Withdrawn: CP-1-24 (client step names are written by ExpatReady, so no fallback is needed; CP-1-23). Release 2: CP-1-85 (the employer enters recruitment channels and candidates; staff do it in Release 1, CP1-D7).

**Single home (AG16-11).** CP-01 owns every **client screen**: sign-in, home, navigation, the case view, to-dos, the documents and upload screens, the questionnaire with the family link, Still needed, Review & sign, the sign hand-off, the pay screens, the messages screen, the profile, the employer portal screens and the ease-of-use standard. Other rules live elsewhere, and this file points to them in one line:

| Topic | Home |
|---|---|
| Invitations and portal access as the firm manages them, the portal switch, the three per-case switches, work items, the stall flag, the Nudge, the `agent/portal:*` permissions | AG-15 |
| Questionnaire records and statuses, the family link's data, the staff Still needed panel, the Review & sign records | AG-07 Chapter 13 (AG-7-113 – AG-7-121) |
| The document, its words (Needed, Received, Accepted, Needs replacing, Not needed), parts, scan, phone scan upload component | AG-09 (and AG-19 for PDF tools) |
| The send path, every no-login link (questionnaire, upload, signing, payment, booking, assessment), copy rules | AG-10 (AG-10-85) |
| Money: invoices, receipts, trust, refunds, payment processors | AG-06 |
| Signing: the signing page, certificate, agreement states | AG-05 |
| Automatic messages (invitation reminder, chases) | AG-12 |
| Branding: logo, colours, firm name, the firm's web address | AG-01 |
| LMIA files, positions, employer items | AG-17 |
| What each question asks; the client step name and "What happens next" line for each step; the client words for decision outcomes and close reasons | SA-01B |
| Where the firm's settings screens sit | AG-16 |

## How to read a card

Every card has 14 fields: 1 Outcome, 2 Why, 3 Where, 4 Engine, 5 Rules, 6 States, 7 Data, 8 Access, 9 Events, 10 Safety, 11 Tests, 12 Edge cases, 13 Non-goals, 14 Mode (`standards/BUILD-CARD-STANDARD_2026-10-17.md`). Field 5 starts with a Client E example. When a card carries another requirement ID, the rule says so, for example "(CP-1-11)". Code is cited as `path:line`. A card whose subject is not built says "Not built" and gives the evidence once.

---

## A1 — Purpose in five lines

1. **What it is.** CP-01 is the client's side of the portal: the app a firm's client opens to see their case and do their part. It covers an individual client (and their family) and an employer's contacts.
2. **Email first.** The portal is optional. Every action can be done from an email with no login (AG16-92; AG-10-85). The portal is one more door to the same records.
3. **Easy for clients who are not good with technology.** A client who gets lost calls the firm. So the portal answers three things at once: what do I need to do, where is my case, who do I ask (CP1-D23). One task per screen, plain words, "Need help?" on every screen.
4. **Safe.** The client sees only what the firm sent or chose to show. The server enforces it, never the screen alone. Codes are asked only where personal answers would show (CP1-D19). The client signs out of any device.
5. **What it is not.** It is not the firm's side (AG-15). It does not decide a rule that another document owns: it shows it and does the client's part. It never shows internal work, never signs for a client, never promises an outcome (CP-BR-9), and never measures a client by portal logins (AG16-92).

**The boundary test.** If a firm employee does it, it is AG-15 or AG-07. If the client does it, it is CP-01. The two share data (the same case, documents, answers, invoices) but never an identity, a session, a permission model or a screen (CP-BR-1).

**Who uses it.**

| Who | Main job in CP-01 |
|---|---|
| Main client (an individual client; Client B) | Sees the case, answers, uploads, signs, pays, messages the firm. |
| Another adult on the case (Client A) | Answers and signs on their own link. No login in Release 1 (CP1-D9). |
| Employer primary contact | Sees the employer's LMIA files and does the employer's items (CP-1-77). |
| Employer seat | Another named employer contact with their own login, as a plan extra (CP-1-77). |
| Worker on an LMIA position | Uses their own individual case, never the employer's portal (CP-1-94). |

A staff member never sees a CP-01 screen as themselves. They see AG-15 and AG-07.

## A2 — Key terms

One word per idea. Each term has one example from the Client E family (A4). The firm is Maple Immigration; Client C is the case officer; Client F is the Owner/Admin.

- **Portal** — the web app a client signs in to, on the firm's own address. *Example:* Client B opens `maple.expatready.com`. *Not the same as:* the no-login link, which opens one task without signing in.
- **Invitation** — the email that gives a client a portal login. It carries the activation link. *Example:* sent to Client B on Thu 5 Nov 2026.
- **Activation link** — the single-use link in the invitation; it works 7 days and lets the client set a password (AG15-D4). *Example:* Client B's link of 5 Nov works until Thu 12 Nov.
- **Family link** — the case's one no-login questionnaire link, sent to the main client, with one tab per person (CP-1-103). *Example:* one link for C-2026-00012 with tabs Client B, Client A and Client D.
- **Own link** — another adult's no-login link to their own tab only (CP-1-104). *Example:* Client A's own link, sent on WhatsApp.
- **Acting adult** — the parent or guardian who answers for a child on the child's tab (SA1B-D173). *Example:* Client B is Client D's acting adult.
- **Tab** — one person's questions inside the family link. *Example:* Client D's tab. *Not the same as:* a browser tab.
- **Still needed** — the one list of open asks on a questionnaire link: gaps, changes requested, documents, an unsubmitted tab, an unanswered Review & sign (CP-1-114; AG-7-120). *Example:* Client B's list shows his two gaps and Client D's school letter.
- **Review & sign** — the screen where the client confirms the details the firm holds and signs the approved forms (CP-1-117; AG-7-121). *Example:* Client B confirms his details, then signs.
- **To-do** — one thing the client still owes, shown in the To do section with one big button (CP-1-30). *Example:* "Upload Client D's school letter".
- **Recent activity** — a short list on Home of what the firm sent or what changed, read from the case's client-visible events. It sends nothing (CP-1-20). *Example:* "We received your passport · 19 Nov".
- **What happens next** — one plain line under the current step that says what comes after (CP-1-132). It has no dates, promises or regulator names. *Example:* "We are putting your forms together. We will ask you to review and sign them."
- **Last update** — the date the firm last told the client something about the case (AG-15-54). *Example:* "Last update: Fri 20 Nov 2026".
- **Your contact** — the case officer's name, the firm, and the firm's phone and email, shown on the case (CP-1-28). *Example:* "Your contact: Client C, Maple Immigration".
- **Past cases** — the read-only list of closed cases (CP-1-130). *Example:* Client B's work permit case after it closes on Wed 2 Dec.
- **No-login link** — a link in an email or WhatsApp that opens one task without signing in (AG-10-85). *Example:* the upload link in "Document needs replacing".
- **Code check** — the 6-digit code a questionnaire link asks for once per device. It goes to the email or WhatsApp the link went to and works 10 minutes (CP-1-110). *Example:* Client A's code arrives on WhatsApp.
- **Remembered device** — a device that passed the code check; it stays remembered for the link's life (CP-1-110). *Example:* Client B's tablet.
- **Home-screen app** — the portal installed on a phone's home screen from the browser, with the firm's name and icon (CP-1-128). *Not the same as:* an app from an app store, which does not exist in Release 1.
- **Five sections** — Home, To do, Documents, Messages, Payments: the only places in the portal (CP-1-19). *Example:* Client B taps To do.
- **Portal switch** (`clientItemsInPortal`) — a per-case setting: the client does their items in the portal, on or off (AG-15-47). *Example:* on for C-2026-00012.
- **Firm-produced documents** — documents the firm made for the case; the client sees them only when the case's "Show firm-produced documents" switch is on (CP-1-25). *Example:* a draft cover letter.
- **Client step name** — the plain name the client sees for a case step. ExpatReady writes it for each step; the firm may rename it (CP-1-23). *Example:* the staff step "Prepare filing" reads "We're preparing your application".
- **Main client** — the client who holds the portal login and receives the family link. *Example:* Client B. *Not the same as:* an adult family member, who uses their own link.
- **Employer primary contact** — the employer's main named contact, who gets the employer login (CP-1-77). *Example:* the owner of Client B's Kitchen.
- **Employer seat** — another named contact of the employer with their own login, a plan extra in Release 1 (CP-1-77). *Example:* the accountant at Client B's Kitchen.
- **Case officer** — the staff member who runs the case. *Example:* Client C.
- **Signed offline** — a paper signature the firm records; it is the only way the firm records a client signature (AG-15-44). *Example:* a retainer Client B signed on paper.

## A3 — The main flow

```mermaid
flowchart TD
    INV["Firm sends the invitation<br/>AG-15-1, valid 7 days"] --> ACT{"Link still works?"}
    ACT -->|yes| SET["Set password, consent screen<br/>CP-1-5"]
    ACT -->|no| NEW["Email me a new link<br/>CP-1-6"]
    NEW --> SET
    SET --> HOME["Home<br/>CP-1-20"]
    SI["Sign in later<br/>CP-1-4, CP-1-14, CP-1-15"] --> HOME
    HOME --> TODO["To do<br/>CP-1-30"]
    HOME --> DOCS["Documents<br/>CP-1-44"]
    HOME --> MSG["Messages<br/>CP-1-67"]
    HOME --> PAYS["Payments<br/>CP-1-59, CP-1-60"]
    TODO --> Q["Questionnaire, Still needed<br/>CP-1-103 – CP-1-116"]
    TODO --> UP["Upload, phone scan<br/>CP-1-38, CP-1-41"]
    TODO --> SIGN["Review & sign, sign<br/>CP-1-117, CP-1-53"]
    TODO --> PAY["Pay<br/>CP-1-60"]
    Q --> DONE["Done screen<br/>CP-1-124"]
    UP --> DONE
    SIGN --> DONE
    PAY --> DONE
    DONE --> HOME
    HOME --> CLOSE["Case closes<br/>CP-1-130"]
    CLOSE --> PAST["Past cases, read-only"]

    EM["Email or WhatsApp<br/>no-login link, AG-10-85"] --> DOOR["Code check once per device<br/>questionnaire links only, CP-1-110"]
    DOOR --> Q
    EM --> UP
    EM --> SIGN
    EM --> PAY
```

The client can do everything from the email (AG16-92). A client who is signed in to the portal skips the code check (CP-1-110). The portal shows the same records the links write (CP-1-32).

## A4 — Worked example: the Client E case

All values come from the cards cited. Case C-2026-00012, firm Maple Immigration. Client B is the main client; Client A answers on her own link; Client D (8) has a tab, and Client B is her acting adult.

| When | What happens | Cards |
|---|---|---|
| **Thu 5 Nov 2026** | Client C sends the Welcome, which carries the portal set-up line. Client B gets an invitation. The activation link works until Thu 12 Nov (Maple has set its invitation reminder row to Off). The same Welcome carries the family link. Nobody is told when Client B activates. | CP-1-5, CP-1-103 |
| **Fri 13 Nov** | Client B opens the invitation a day late. The page says the link has expired and offers "Email me a new link". He presses it and gets a fresh 7-day link at once. Client C's timeline reads "New invitation sent at the client's request". | CP-1-6 |
| **Fri 13 Nov** | Client B sets a password and accepts the consent screen. Home opens. One card offers "add Face ID or fingerprint"; he taps Not now, and it never shows again. | CP-1-5, CP-1-15, CP-1-20 |
| **Fri 13 Nov** | Home shows, in order: his to-dos, "We're preparing your application" with its "What happens next" line, Recent activity, what he owes, Last update, and "Your contact: Client C, Maple Immigration". "Need help?" is at the top of every screen. | CP-1-20, CP-1-23, CP-1-28, CP-1-125 |
| **Sat 14 Nov** | Client B taps "Add to Home Screen". The Maple icon appears on his phone. | CP-1-128 |
| **Mon 16 Nov** | Client B opens the family link from the Welcome email on his tablet. A 6-digit code goes to his email. He types it once; the tablet is remembered. The questionnaire asks one question per page: "Question 3 of 12". | CP-1-110, CP-1-124, CP-1-46 |
| **Mon 16 Nov** | Client B fills Client D's tab as her acting adult. The marriage date he gave shows read-only on Client A's tab. | CP-1-104, CP-1-106 |
| **Tue 17 Nov** | Client B presses "Send to Client A". Client C already holds Client A's WhatsApp number, so she gets her own link there, and the code comes on WhatsApp too. Her tab is now locked for Client B, who sees only her progress. | CP-1-104, CP-1-110, CP-1-50 |
| **Wed 18 Nov** | Client B submits his tab with two answers missing. The two gaps go onto Still needed. | CP-1-47, CP-1-114 |
| **Thu 19 Nov** | Client B photographs both passport pages with his phone. The pages become one document. The screen says "Uploaded ✓ — we're checking it", then "Done. We received your passport. Your firm will check it." | CP-1-41, CP-1-38, CP-1-124 |
| **Thu 19 Nov** | Client A's marriage certificate photo is blurred. Client C marks it Needs replacing with a reason. Client A opens the upload link in her email, with no login, and uploads a clear photo. | CP-1-38, CP-1-32 |
| **Fri 20 Nov** | Client C sends "Tell the client". Client B's Home shows "Last update: Fri 20 Nov 2026" and Recent activity "We received your passport · 19 Nov". Nothing is sent by this list. | CP-1-20 |
| **Mon 23 Nov** | Client B opens Review & sign, checks the summary of his facts, answers "All correct" and sees his approved government forms to sign. | CP-1-117 |
| **Mon 23 Nov** | Client B signs the retainer Maple sent through AG-05's signing page. His to-do reads "1 of 2 signed" until Client A signs from her own signing link. | CP-1-53 |
| **Mon 23 Nov** | Client B asks Client C a question in Messages. Client C's reply by email shows in the same conversation with an email badge. | CP-1-67 |
| **Tue 24 Nov** | Client B pays the invoice from Payments and gets a receipt. | CP-1-59, CP-1-60 |
| **Wed 25 Nov** | On My devices, Client B signs out his old laptop. | CP-1-7 |
| **Wed 2 Dec** | Client C closes the case as Completed. Client B sees "Closed", not how it closed. The case moves to Past cases. | CP-1-130 |
| **Mon 7 Dec** | Client B downloads his signed retainer and his receipts from Past cases. He has no to-dos on it. | CP-1-130, CP-1-44 |

Client A never signs in. She uses links only, which is the email-first rule (CP-1-104; AG16-92).

## A5 — Build order and dependencies

**Before CP-01 starts (build plan v1.8, §3.1):** F4 send path and no-login links (AG-10-85); F5 documents; F11 client portal shell, which includes the firm side of invitation, activation and access state (AG-15-1, AG-15-2, AG-15-4).

| Step | Chapter / cards | Depends on | Built today |
|---|---|---|---|
| 1 | Ch 8: CP-1-1, CP-1-86 | `firm_id` and RLS; AG-01 branding | Partly: `firm_id` and RLS exist (`apps/api/infra/02-rls-policies.sql`). Brand not built. |
| 2 | Ch 1: CP-1-4, CP-1-14, CP-1-15, CP-1-7 | Platform sign-in (portal pool) | Built or partly built: login, select-firm, refresh, logout, CSRF (`apps/api/src/auth/portal/portal-auth.controller.ts:145,175,234,308,433,469,483`); two-step and passkeys (`apps/api/src/auth/portal/portal-self-mfa.controller.ts`, `apps/api/src/auth/portal/portal-account.controller.ts:176`); password change (`apps/api/src/auth/self-password.controller.ts:56`); 28-day session (`apps/api/src/auth/authcore/pool-descriptor.ts:130`); httpOnly cookie. |
| 3 | Ch 1: CP-1-5, CP-1-6, CP-1-12, CP-1-94 | AG-15-1, AG-15-2, AG-15-4; AG-10 send path (F4) | Not built: invite, activation, reset, suspend and revoke (`apps/api/src/auth/lifecycle/lifecycle-shared.ts:140-142`). |
| 4 | Ch 2: CP-1-19, CP-1-20, CP-1-124 – CP-1-126, CP-1-88, CP-1-128, CP-1-129 | AG-15-14, AG-15-47, AG-15-54 | Fixtures only (`src/features/client-portal/**`). Real pages: login, select-firm, MFA, profile, security (`src/zones/portal/routes.tsx:124-139`). |
| 5 | Ch 3: CP-1-23, CP-1-25, CP-1-28, CP-1-29, CP-1-130 | Case steps (AG-07); these SA-01B engine modules (BUILD-61): M5 (the client step names) and M10 (the firm's own names for them); AG-15-14 | Not built. |
| 6 | Ch 4: CP-1-30 – CP-1-44 | AG-15-18, AG-09 (F5), AG-19 phone scan, and SA-01B engine module M2 (the document groups; BUILD-61) | Not built. |
| 7 | Ch 5: CP-1-103 – CP-1-117 | AG-07 Chapter 13, AG-10-85, and these SA-01B engine modules (BUILD-61): M1 (the fields and their sections), M4 (the conditions), M5 (which questions each person is asked), M8 (the recorded facts and the reading of documents) and M2 (which document fills which answers). Review & sign (CP-1-117) also waits for M3 (the forms) and AG-07's form approval. | Not built. |
| 8 | Ch 6: CP-1-53, CP-1-59, CP-1-60 | AG-05, AG-06 | Not built. |
| 9 | Ch 7: CP-1-67, CP-1-73, CP-1-77 | AG-10 conversation, AG-17; CP-1-73 also needs SA-01B engine module M8 (the recorded facts; BUILD-61) | Not built (profile edit and corporate portal). Language setting built (`apps/api/src/auth/self-locale.controller.ts:183-208`). |
| 10 | Ch 8: CP-1-89, CP-1-92, CP-1-127 | Every screen above | Failed-login throttle and data-subject export are built. The release gate needs every screen. |

---

# Part B — Build cards

## Chapter 1 — Access and sign-in

You build how a client gets in, stays in, and is paused or removed. The firm's side of the same lifecycle (the invite button, Resend, Suspend, Revoke) is AG-15-1, AG-15-2 and AG-15-4. The sign-in rules the firm cannot change are summarised in AG-15-42.

#### CP-1-4 — Firm address and branded sign-in page   Decision: CP1-D3, CP1-D11, CP1-D29(1), AG01-1   Status: Partly built (login and select-firm built, `apps/api/src/auth/portal/portal-auth.controller.ts:145,175`; the branded firm-address page is not in the built list)

- **1. Outcome.** A client who opens their firm's web address sees that firm's name and logo before signing in, then signs in with an email and password.
- **2. Why.** A client trusts a page that looks like their firm. One email can be a client of two firms (CP1-D11). Today only the shared login page and the firm picker exist.
- **3. Where.** The sign-in page at `https://<firm>.expatready.com` (AG-01 owns the address list and the branding record). Built: login `apps/api/src/auth/portal/portal-auth.controller.ts:145`, select-firm `:175`; frontend `src/zones/portal/routes.tsx:124-139` (login, select-firm). The brand rules are CP-1-86.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: on Fri 13 Nov 2026 Client B opens `maple.expatready.com` and sees the Maple Immigration logo and name above the sign-in form. Only Maple's accounts can sign in there.
  1. **Brand before sign-in (CP-1-4).** The page shows that firm's branding when the client opens the firm's address, before any sign-in.
  2. **Server finds the firm.** The server finds the firm from ExpatReady's own list of firm addresses. It never trusts a header the browser sends.
  3. **One firm per address.** On a firm's address only that firm's accounts sign in. There is no firm picker there.
  4. **Shared page.** The shared sign-in page keeps the firm picker, for a person who is a client of two firms (built, `apps/api/src/auth/portal/portal-auth.controller.ts:175`).
  5. **No role choice.** Sign-in never asks "Individual or Corporate". The identity decides which panels show (CP-1-19, CP-1-94).
  6. **Credentials.** The email and password are matched to the client's account in that firm, as built (`apps/api/src/auth/portal/portal-auth.controller.ts:145`). The page has "Forgot password?" (CP-1-14) and "Need help?" (CP-1-125). The password field has a show-password eye and accepts paste and password managers (CP-1-88).
  7. **Unknown address (CP1-D29).** A web address that matches no firm shows "We couldn't find this address. Please use the link in your firm's email." The page lists no firms and has no sales content. A firm's old address redirects to its new one for 90 days (SA2-D8); after that it shows this page.
- **6. States.** None.
- **7. Data.** Reads the firm address list and branding (AG-01). Stores nothing. Every account lookup is scoped by `firm_id`.
- **8. Access.** None needed to open the page. Sign-in uses the client's own credentials.
- **9. Events.** Audit of sign-in success and failure (CP-1-89).
- **10. Safety.** Person decides: the client chooses to sign in. The page never lists other firms' names on a firm address. A failed sign-in never says whether the email exists (CP-1-5 rule 6).
- **11. Tests.**
  - Given Maple's address, when Client B opens it, then Maple's logo and name show and no firm picker appears.
  - Given a request to Maple's address that carries a header naming another firm, then Maple's page still shows.
  - Failure: given Client B's credentials and another firm's address, then sign-in fails with the same message as a wrong password.
  - Given an address that matches no firm, when Client B opens it, then he sees "We couldn't find this address. Please use the link in your firm's email." with no firm list.
  - Given Maple changed its address 30 days ago, when Client B opens the old address, then he lands on the new one. Given 91 days have passed, then he sees the unknown-address page.
  - Given an email that is a client of Maple and of another firm, when it signs in on the shared page, then the firm picker lists both.
  - AI OFF: identical.
- **12. Edge cases.** A client of two firms opens each firm's address and signs in to each separately. Clicks: 0 added.
- **13. Non-goals.** No Individual/Corporate choice on sign-in. No firm picker on a firm's address. No firm list or sales content on the unknown-address page. No sign-in with a passkey alone (CP-1-15).
- **14. Mode.** HARDEN (auth, tenancy).

#### CP-1-5 — Activate from the invitation (also CP-1-11, CP-1-13, CP-1-17)   Decision: AG15-D4, AG07-D20(g), AG07-D6, CP1-D8, CP1-D18(8), AG18-D9, AG16-92   Status: Not built (portal lifecycle unwired, `apps/api/src/auth/lifecycle/lifecycle-shared.ts:140-142`)

- **1. Outcome.** A client opens the invitation, sets a password and accepts the consent screen, and lands on Home. A client who cannot sign in is told why in plain words.
- **2. Why.** Clients must get in fast. Nobody on the firm side is interrupted when they do. Today no invite or activation exists (`apps/api/src/auth/lifecycle/lifecycle-shared.ts:140-142`).
- **3. Where.** Screens: set password, consent screen, the three sign-in messages. The firm side (the invite button and the token) is AG-15-1. NEW.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client B's invitation of Thu 5 Nov works until Thu 12 Nov. He opens it on Fri 13 Nov, gets a new link (CP-1-6), sets a password and accepts the consent screen. Home opens. Client C is not notified.
  1. **Set a password (CP-1-5).** The client opens the single-use activation link and sets a password. The password check is the same as Change password (CP-1-14). The link works 7 days, fixed (AG15-D4).
  2. **Activation.** Activation sets `portalStatus` to `ACTIVE` and records the activation. It notifies nobody. No officer notification goes out for an activation, upload, to-do completion, profile edit or signing (AG07-D20(g), AG07-D6). The activation shows on the case.
  3. **Consent screen.** The first time a client enters, wherever they enter first (the portal or a family link), one consent screen shows before anything else, and before the questionnaire. It is on from day one. The firm edits its text or switches it off in Settings → Advanced → Legal settings (AG-16-66).
  4. **Landing.** After consent the client lands on Home (CP-1-20). The passkey card shows once (CP-1-15).
  5. **Not activated (CP-1-11).** A client who has not activated has no password yet. A sign-in attempt gets the same message as a wrong password: "That email and password don't match." The page always shows "First time here? Open the link in your invitation email." No message says whether an email has an account.
  6. **Paused or removed (CP-1-11).** These two messages show only after the right password. A client whose access is paused sees "Your access is paused. Please contact <firm>." A client whose access is removed sees "Your access has been removed. Please contact <firm>." Each shows the firm's public phone and email (AG-1-4). An email that is not an account, or a wrong password, gets "That email and password don't match." No message shows a code or says "error".
  7. **After a re-invite (CP-1-13).** When a firm re-invites a client, activation asks again for any consent the firm requires, before the client reaches Home.
  8. **Not started clients (CP-1-17).** No automated portal invitation and no automated portal email goes to a client or case that is "Not started" (AG18-D9). An active client's login and view do not change (CP1-D18(8)). Staff may send a manual invitation to a Not started client; it does not switch the client's automations on (CP1-D8).
  9. **Quiet.** Activation sends no email to the client except the invitation itself, and no staff notification (AG16-42).
- **6. States.** The client's access, as the client sees it: not activated → active; paused; removed; re-invited → active after consent (C2.6.A).
- **7. Data.** Reads and writes `portalStatus`, the password hash, the consent record (who, when, which text) on the client's account. `firm_id` on every row.
- **8. Access.** The activation link token only. No `agent/*` key.
- **9. Events.** Audit: activated (client, time). Timeline: activation. No notification (AG07-D20(g)).
- **10. Safety.** Person decides: the client chooses the password and whether to accept consent. Quiet by default. The message for an unknown email never reveals whether the account exists. No password in logs.
- **11. Tests.**
  - Given a valid link, when Client B sets a password, then `portalStatus` is `ACTIVE`, the activation is recorded, the consent screen shows once, and no notification is created.
  - Given Client B invited but not activated, when he tries to sign in, then he sees "That email and password don't match." and the "First time here?" line, the same as for an unknown email.
  - Given Client B's access is paused, when he signs in with the right password, then he sees "Your access is paused. Please contact <firm>." with the firm's public phone and email (AG-1-4).
  - Given an access that Client C paused, when Client B signs in, then he sees "Your access is paused" and the firm's contact.
  - Failure: given an unknown email, then the message matches a wrong password.
  - Given a re-invited client, when they activate, then consent shows again if the firm requires it.
  - Given a Not started client who is already active, then Client B signs in as normal and no automated portal email is sent.
  - AI OFF: identical.
- **12. Edge cases.** Client B opens the link twice → the second opening is a used link (CP-1-6). A consent screen switched off by the firm → Client B goes straight to Home. Clicks: 1 to set the password plus 1 for consent.
- **13. Non-goals.** No officer notification. No firm setting for the link's life. No automatic invitation for a Not started client.
- **14. Mode.** HARDEN (auth).

#### CP-1-6 — Expired or used invitation link: "Email me a new link"   Decision: CP1-D14, AG15-D4   Status: Not built

- **1. Outcome.** A client with an old invitation link presses one button and gets a fresh link by email, without calling the firm.
- **2. Why.** Links expire in 7 days (AG15-D4). A client who opens one late would otherwise phone the office. Clio for Clients lets the client resend the confirmation email.
- **3. Where.** The "link expired" screen. The send goes through AG-10's send path, the same as AG-15-2. NEW.
- **4. Engine.** Rules. Doer: **Mailer**, through AG-10's send path. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client C invites Client B on Thu 5 Nov. Client B opens the email on Fri 13 Nov, presses "Email me a new link", and signs in a minute later.
  1. **One button (CP1-D14(1)).** The expired screen shows one button, "Email me a new link".
  2. **No typing.** It sends a fresh 7-day invitation to the email already on the record. The client never types an address. After the press the screen reads the same whatever happens, except in rule 6.
  3. **Same as Resend.** It works as a staff Resend (AG-15-2 rule 1): the earlier link stops, and the send goes through AG-10's send path and consent gate.
  4. **Record.** It shows on the client record and timeline as "New invitation sent at the client's request". Nobody is notified (AG16-42).
  5. **Throttled.** The button is rate-limited like the other public pages (CP-1-89).
  6. **Paused or removed.** If staff paused or removed the access, the screen says "Please contact <firm>" and nothing is sent.
  7. **Used link.** A link that was already used points the client to sign in and Forgot password (CP-1-14).
  8. **Replaced link.** A link replaced by a later send (a staff Resend, the invitation reminder of AG-15-32 rule 9, or this button) shows the same expired screen with "Email me a new link".
- **6. States.** Link: valid → expired or used. After the button: new link valid 7 days.
- **7. Data.** Reads the invitation token and the client's email. Writes a new token and invalidates the old one. `firm_id` on the timeline entry.
- **8. Access.** The expired token only.
- **9. Events.** Audit and timeline: "New invitation sent at the client's request". No notification.
- **10. Safety.** Person decides: the client asks; the firm is not asked. The screen never confirms or denies an account. Rate-limited.
- **11. Tests.**
  - Given an invitation of 5 Nov opened on 13 Nov, when Client B presses the button, then a fresh 7-day link goes to the email on the record, the old link stops, and the timeline reads "New invitation sent at the client's request".
  - Given the consent gate refuses the send (AG-10-22), then no new link is made and the screen reads the same.
  - Failure: given Client C paused Client B's access, when Client B opens an old link, then the screen says "Please contact Maple Immigration" and nothing is sent.
  - Failure: given 20 presses in a minute from one address, then the throttle stops them.
  - Given a used link, then the screen points to sign in and Forgot password.
  - AI OFF: identical.
- **12. Edge cases.** The client presses twice → one active token, the later link wins. The email bounces → staff see the bounce. Clicks: 1.
- **13. Non-goals.** No address typing. No officer alert. No setting for the link's life.
- **14. Mode.** HARDEN (auth, public endpoint).

#### CP-1-14 — Forgot password and password change (also CP-1-76, CP-1-96)   Decision: AG1-D20, CP1-D23(7)   Status: Partly built (password change built, `apps/api/src/auth/self-password.controller.ts:56`; other sessions revoked, `apps/api/src/auth/self-password/self-password.service.ts:283`; forgot password not built, `apps/api/src/auth/lifecycle/lifecycle-shared.ts:140-142`)

- **1. Outcome.** A client who forgot their password gets back in by email. A signed-in client changes their password in one screen.
- **2. Why.** A locked-out client calls the firm. A forced password change annoys clients and adds no safety (CP1-D23(7)).
- **3. Where.** Screens: Forgot password, set a new password, Change password (in the account area). Built: `apps/api/src/auth/self-password.controller.ts:56`, `apps/api/src/auth/self-password/self-password.service.ts:283`. The forgot flow is NEW.
- **4. Engine.** Rules. Doer: **Mailer** for the reset email. No AI step. AI OFF: identical.
- **5. Rules.** Example: on Mon 7 Dec Client B forgets his password. He asks for a reset, opens the email within 10 minutes and sets a new one. His laptop and phone sign-ins end.
  1. **Same answer (CP-1-14).** Forgot password gives the same answer whether or not the account exists.
  2. **Single-use token.** The reset token is single-use and works 10 minutes.
  3. **Change password (CP-1-76).** A signed-in client changes their password. The current password is required (built, `apps/api/src/auth/self-password.controller.ts:56`).
  4. **Other sessions end (CP-1-96).** A password change or a second-step reset ends all of the client's other sessions at once (built, `apps/api/src/auth/self-password/self-password.service.ts:283`). The event is recorded in the audit log.
  5. **No forced changes.** The portal never forces a password change on a schedule (CP1-D23(7)).
  6. **Typing aids.** Paste and password managers work; the field has a show-password eye (CP-1-88).
- **6. States.** Reset token: issued → used or expired.
- **7. Data.** Reset token hash and its time on the client's account. Session rows. `firm_id`.
- **8. Access.** Forgot: none. Change: a signed-in client session.
- **9. Events.** Audit: reset requested, reset used, password changed, other sessions ended (CP-1-96).
- **10. Safety.** Person decides: the client chooses a new password. The reset email never says whether an account exists. The token is stored hashed.
- **11. Tests.**
  - Given Client B's email and an unknown email, when each asks for a reset, then the screen reads the same.
  - Given a token used once, when it is used again or after 10 minutes, then it fails with "This link has expired" and an offer to ask again.
  - Given Client B signed in on two devices, when he changes his password on one, then the other session ends and the audit shows it.
  - Failure: given a wrong current password, then the change is refused and nothing changes.
  - AI OFF: identical.
- **12. Edge cases.** The client has two-step on: a second-step reset also ends other sessions (CP-1-96). Clicks: 1 to ask, 1 to set.
- **13. Non-goals.** No forced password expiry. No security questions.
- **14. Mode.** HARDEN (auth).

#### CP-1-15 — Two-step sign-in and passkeys (also CP-1-133)   Decision: AG16-23, CP1-D22   Status: Built for the second step (`apps/api/src/auth/portal/portal-self-mfa.controller.ts`, passkey enrolment `apps/api/src/auth/portal/portal-account.controller.ts:176`); the one-time passkey card is not built

- **1. Outcome.** A client who wants more safety turns on two-step sign-in with an authenticator app or a passkey. Every other client is never forced.
- **2. Why.** The firm cannot require client two-step (AG16-23). A non-technical client stays in control. Passkeys are built but nobody would find them.
- **3. Where.** Built: the client's two-step endpoints (`apps/api/src/auth/portal/portal-self-mfa.controller.ts`; passkey sign-in options `:161`), passkey enrolment (`apps/api/src/auth/portal/portal-account.controller.ts:176`). The firm MFA policy for the portal pool is built but dormant (`apps/api/src/auth/mfa-policy/mfa-policy-admin.controller.ts:53-56`; checked at `apps/api/src/auth/portal/portal-auth.service.ts:439-445`). Frontend: MFA and security pages (`src/zones/portal/routes.tsx:124-139`). The card (CP-1-133) is NEW.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: on Fri 13 Nov Client B's first sign-in ends on Home. One card reads "Sign in faster and safer next time: add Face ID or fingerprint". He taps Not now. It never shows again.
  1. **The client's own choice (CP-1-15).** Sign-in asks for a second step only when the client turned it on in their own account (AG16-23). It is off unless they choose it.
  2. **No firm policy.** The firm never requires client two-step. The firm policy is built but dormant and is not shown to firms (`apps/api/src/auth/mfa-policy/mfa-policy-admin.controller.ts:53-56`; `apps/api/src/auth/portal/portal-auth.service.ts:439-445`). With no policy row, two-step is not required.
  3. **Methods built.** An authenticator app code (TOTP) and a passkey (WebAuthn) both work as the second step (`apps/api/src/auth/portal/portal-self-mfa.controller.ts`). Recovery codes work as built.
  4. **Passkey card (CP-1-133).** After the client's first sign-in, Home shows one card once: "Sign in faster and safer next time: add Face ID or fingerprint", with **Add** and **Not now**. Add opens the built passkey enrolment (`apps/api/src/auth/portal/portal-account.controller.ts:176`). Either choice ends the card; it never shows again.
  5. **Where it can be found again.** The same choice stays in the account's security page.
  6. **Not trapped.** A client who loses the second step uses a recovery code or asks the firm for help ("Need help?", CP-1-125).
- **6. States.** Two-step: off → on → off. Card: shown → answered.
- **7. Data.** Built: the client's second-step records. NEW: one "passkey card answered" flag on the client's account. `firm_id`.
- **8. Access.** The client's own session. No firm permission.
- **9. Events.** Audit: two-step turned on or off, passkey added.
- **10. Safety.** Person decides: the client turns two-step on or off. The card never repeats (AG16-42). No second-step secret in logs.
- **11. Tests.**
  - Given no client policy row, then Client B signs in without two-step.
  - Given Client B turned on an authenticator app, then sign-in asks for the code after the password.
  - Given Client B's first sign-in, then the card shows once; after Not now it never shows.
  - Given Client B taps Add, then passkey enrolment starts and the card never shows again.
  - Failure: given a wrong second-step code, then sign-in is refused with "That code didn't match. Try again."
  - AI OFF: identical.
- **12. Edge cases.** A device without a passkey option → the card waits and shows once at the first sign-in on a device that offers passkeys; once answered it never shows again. Clicks: 1 for the card.
- **13. Non-goals.** No firm-required two-step. Sign-in with a passkey alone is a wish-list item for Release 2.
- **14. Mode.** HARDEN (auth).

#### CP-1-7 — Sessions and devices (also CP-1-8, CP-1-9, CP-1-10, CP-1-91)   Decision: AG1-D20, AG01-29(1), AG1-D18, CP1-D29(2)   Status: Partly built (28-day session `apps/api/src/auth/authcore/pool-descriptor.ts:130`, `apps/api/infra/18-platform-setting-seed.sql:240`; httpOnly cookie, refresh and logout `apps/api/src/auth/portal/portal-auth.controller.ts:234,308,433,469,483`; the My devices list is not in the built list)

- **1. Outcome.** A client stays signed in on all their devices, is signed out only after 28 days unused, and can sign out of one or all devices.
- **2. Why.** Clients use a laptop and a phone and return after weeks. A short timeout would lose their work.
- **3. Where.** Built: `apps/api/src/auth/authcore/pool-descriptor.ts:130` (PORTAL_POOL), `apps/api/infra/18-platform-setting-seed.sql:240`; sign-in endpoints at `apps/api/src/auth/portal/portal-auth.controller.ts:145,175,234,308,433,469,483`. The My devices screen is NEW. The staff view of the same sessions is AG-15-9.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client B is signed in on his laptop and phone. On Wed 25 Nov he opens My devices and signs out the old laptop. His phone stays signed in.
  1. **Several devices (CP-1-7).** A client stays signed in on several devices. A new sign-in never ends another session.
  2. **28 days unused (CP-1-8).** A session ends only after 28 days unused: a rolling idle window, so any use restarts it (AG01-29(1)). There is no short idle timeout and no maximum length. A firm has no session setting.
  3. **Sign out (CP-1-9).** The client signs out of this device or of all devices. The sign-out button is always visible.
  4. **My devices (CP-1-10).** A list shows each device with its device type, its browser and "Last used". The current device is marked "This device". Each row has Sign out. The list shows no location (CP1-D29), so no IP-lookup provider is added.
  5. **Tokens are not readable by page script (CP-1-91).** The access token is in an httpOnly cookie (built). Page script can never read it.
  6. **No lost work.** A sign-out or a firm force log out keeps saved answers (CP-1-46).
  7. **Signed out.** After a sign-out the client sees the sign-in page and "Need help?".
- **6. States.** Session: active → ended (28 days unused, sign-out, force log out by staff, password change).
- **7. Data.** Built: the portal session store and `platform.session.remembered_idle_days` (seeded 28). NEW: `lastUsedAt`, device type and browser shown on My devices. No location is stored for display. `firm_id`.
- **8. Access.** The client's own session.
- **9. Events.** Audit: sign-in, sign-out, device signed out (CP-1-89).
- **10. Safety.** Person decides: the client signs out. No location and no IP address is shown to the client.
- **11. Tests.**
  - Given Client B signed in on a laptop, when he signs in on a phone, then both stay active.
  - Given 28 days with no use, then the next open asks for sign-in.
  - Given any use on day 20, then the 28 days start again.
  - Given Client B signs out the laptop from My devices, then the laptop's next request fails and the phone works.
  - Given Client B opens My devices on his phone, then each row shows device type, browser and "Last used", his phone's row is marked "This device", and no row shows a place or an IP address.
  - Failure: given page script reads `document.cookie`, then the access token is absent.
  - AI OFF: identical.
- **12. Edge cases.** Client B signs out of all devices while on one → this device signs out too. Clicks: 1.
- **13. Non-goals.** No firm session setting. No automatic sign-out for idleness.
- **14. Mode.** HARDEN (auth, sessions).

#### CP-1-12 — Paused and removed access   Decision: AG16-21, AG10-D4, AG10-D17(5), BR-6   Status: Not built (suspend and revoke are not built)

- **1. Outcome.** When the firm pauses or removes a client's access, the client is stopped at once and told who to contact. Their data stays, and the firm's own no-login links still work.
- **2. Why.** A payment dispute or a case on hold needs access cut fast. Access is removed; data is not (AG16-21).
- **3. Where.** The access-paused and access-removed screens. The firm's buttons are AG-15-4. NEW. Do not map `apps/api/src/auth/portal/portal-suspended-readonly.interceptor.ts` to client suspension: it is the firm-suspended block.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client C pauses Client B's access with the reason "case on hold". Client B's next click shows "Your access is paused. Please contact Maple Immigration." The upload link in his email still works.
  1. **Paused (CP-1-12).** On a suspension the client's next request returns the access-paused screen. The screen shows the firm's phone and email (CP-1-125). The words are in CP-1-5 rule 6.
  2. **Removed.** On a revocation every session ends at once, and cached tokens fail. The client sees the access-removed screen.
  3. **Data stays.** Nothing is deleted by pause or removal (CP-BR-7).
  4. **No-login links keep working.** Suspend and revoke stop sign-in only. Every no-login link the firm sent (questionnaire, upload, signing, pay, booking) keeps working until its own end (AG10-D4, AG10-D17(5); AG-10-85).
  5. **Restore or re-invite.** A restored client signs in as before. A re-invited client activates again (CP-1-5 rule 7).
- **6. States.** Paused → active; active or paused → removed → re-invited. C2.6.A holds the table.
- **7. Data.** Reads `portalStatus` (AG-15-4 adds `SUSPENDED` and `REVOKED`). Stores nothing.
- **8. Access.** None for the client. Staff set the state with `agent/portal:manage` (AG-15-4).
- **9. Events.** Audit on the firm side (AG-15-4). A client's blocked request is logged as a sign-in event (CP-1-89).
- **10. Safety.** Person decides: staff pause or remove; the client is told to contact the firm. Duplicate beats a miss: the no-login links stay open so a client is never cut off from a deadline.
- **11. Tests.**
  - Given Client C pauses Client B, when Client B's session makes a request, then he sees the access-paused screen.
  - Given Client C removes Client B, when Client B's old token refreshes, then the refresh fails.
  - Given Client B is paused, when he opens an upload link for a requested document, then it works.
  - Failure: given a paused client reads a case endpoint directly, then the server refuses.
  - AI OFF: identical.
- **12. Edge cases.** Client B is typing an answer when paused → saved answers are kept. Clicks: 0 for the client.
- **13. Non-goals.** No deleting of client data. No automatic pause.
- **14. Mode.** HARDEN (auth, sessions).

#### CP-1-94 — Who gets a login (also CP-1-134)   Decision: CP1-D9, CP1-D18(2), CP1-D17(3), AG07-D22 (Q49), AG07-D23(2), SA3-D20, AG17-D12   Status: Partly built (the client identity and sign-in are built, `apps/api/src/auth/portal/portal-auth.controller.ts:145`; the employer portal and the role switch are not built)

- **1. Outcome.** The right people get a login and nobody else does. A person who is both an individual client and an employer contact switches between two roles with one login.
- **2. Why.** Small firms and non-technical clients need few logins. Family members answer on links, so no extra accounts exist (CP1-D9).
- **3. Where.** Who may sign in; the role switch beside the client's name. The invitation is AG-15-1. The employer screens are CP-1-77.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client B, the main client, has a login. Client A and Client D do not; Client A uses her own link. Client B also runs Client B's Kitchen and is its employer contact, so on Home he switches between "Me" and "Client B's Kitchen".
  1. **Release 1 logins (CP-1-94).** Only the main client of an individual client gets a login, and the employer's primary contact. Employer seats are a Release 1 plan extra (AG07-D22 Q49, AG07-D23(2), SA3-D20).
  2. **Family members.** Adult family members have no login. They use their own link (CP1-D9; CP-1-104). The main client sees and completes the family's to-dos and document uploads on the case, except for an adult marked private (CP-1-103).
  3. **Children.** A child has no login and gets nothing sent. The child's tab is edited only on the acting adult's link (CP1-D17(3); CP-1-104).
  4. **Workers.** A foreign worker on an LMIA position uses their own individual case and never the employer's portal (AG17-D12).
  5. **One login, two roles (CP-1-134).** A person who is an individual client and an employer contact at one firm has one login. Home shows a switch between "Me" and the organisation (CP1-D18(2)).
  6. **Two firms.** A person who is a client of two firms uses one email at each firm; the shared page asks which firm (CP-1-4).
  7. **Adult family logins** are Release 2.
- **6. States.** None. The firm side tracks the access state (AG-15-9).
- **7. Data.** Reads the client's party kinds (person, organisation contact) and their seats. `firm_id`.
- **8. Access.** The client's own session. The seat extra is an entitlement (SA3-D20).
- **9. Events.** None of its own. Sign-in is audited (CP-1-89).
- **10. Safety.** Person decides: staff choose whom to invite. The switch never mixes the two roles' data: each role sees only its own scope (CP-1-1).
- **11. Tests.**
  - Given Client A is on the case, then no login can be made for her and her link works.
  - Given Client B is a client and an employer contact, when he signs in, then one login shows both and the switch changes the panels.
  - Failure: given Client B in the "Me" role requests an employer file, then the server refuses.
  - Given a worker's own case, then it never appears in the employer's list.
  - AI OFF: identical.
- **12. Edge cases.** A primary contact changes → the old contact's access ends, and the new contact is invited; the identity is never handed over (CP1-D18(4); CP-1-77). Clicks: 1 for the switch.
- **13. Non-goals.** No adult family logins in Release 1. No login for a child.
- **14. Mode.** HARDEN (auth, scope).

## Chapter 2 — Home and getting around

You build the "easy for every client" standard (CP1-D23): five places only, one task per screen, help on every screen, plain words, and a portal that works for everyone. A client who gets lost phones the firm, so each card in this chapter exists to prevent that call.

#### CP-1-19 — One app, five sections (also CP-1-123)   Decision: CP1-D3, CP1-D23(2), CP1-D15   Status: Not built (frontend `src/features/client-portal/**` is fixtures only; real pages are login, select-firm, MFA, profile, security, `src/zones/portal/routes.tsx:124-139`)

- **1. Outcome.** A client finds everything in five places: Home, To do, Documents, Messages, Payments. They never hunt through a menu.
- **2. Why.** Clients who are not good with technology get lost in menus and then call the firm.
- **3. Where.** The portal shell: a bottom bar on phones, the client's name with the account menu at the top, the case picker. NEW. The two old route trees become one shell (CP1-D3).
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client B opens the portal on his phone. At the bottom he sees Home, To do, Documents, Messages, Payments, each with a word under its icon. Under his name at the top is his account.
  1. **One shell (CP-1-19).** The portal is one app. Home panels follow the identity's party kind (an individual, or an organisation contact). The employer's panels are in CP-1-77 and use the same shell.
  2. **Five sections (CP-1-123).** The only places are Home, To do, Documents, Messages and Payments. There are no hidden menus.
  3. **Bottom bar.** On a phone the five sections are a bottom bar with a word under every icon. On a wider screen the same five stay in view.
  4. **Account.** Profile, My devices, security, language and Sign out sit under the client's name at the top (CP-1-73, CP-1-7). Sign out is always visible.
  5. **Case picker.** A case picker shows only when the client has more than one case.
  6. **Past cases.** Past cases (CP-1-130) are listed on Home, under the open cases.
  7. **Where things live.** Questionnaires, signing and uploads open from To do. Signed agreements and files live in Documents. Invoices, receipts and trust balance live in Payments (CP-1-59).
  8. **Same place every time.** "Need help?" is in the same place on every screen (CP-1-125).
- **6. States.** None.
- **7. Data.** Reads the identity, its cases and their switches (messaging follows the case's messaging switch, CP-1-67). Stores nothing.
- **8. Access.** The client's own session.
- **9. Events.** None.
- **10. Safety.** Person decides: the client chooses where to go. Messages follows the case's messaging switch (CP-1-67).
- **11. Tests.**
  - Given a phone, then the bar shows exactly five items with words under the icons.
  - Given a client with one case, then no case picker shows; given two cases, it shows.
  - Given Client B in the release gate task "find the status", then at least 4 of 5 testers reach it from Home (CP-1-127).
  - Failure: given a section's data fails to load, then the bar stays and the section shows what to do next (CP-1-126).
  - AI OFF: identical.
- **12. Edge cases.** A case with messaging off → what Messages shows is CP-1-67's rule. Clicks: 1 to any section.
- **13. Non-goals.** No hidden menu. No sixth section. No separate employer app.
- **14. Mode.** THIN SLICE (shell).

#### CP-1-20 — The individual home page (also CP-1-22, CP-1-72)   Decision: CP1-D23(1), CP1-D17(7), AG-15-54   Status: Not built (fixtures only, `src/features/client-portal/**`)

- **1. Outcome.** The client opens Home and sees, in order, what to do, where the case is, what we received, what they owe, the Last update date and who to contact.
- **2. Why.** The three questions a client has are what do I do, is my case moving, who do I ask (CP1-D23). MyCase and TaxDome show recent activity on the client home.
- **3. Where.** Home screen (individual). Reads the case, to-dos (CP-1-30), the rail (CP-1-23), invoices (CP-1-59), Last update (AG-15-54) and the contact (CP-1-28). NEW. The employer's Home is CP-1-77.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: on Fri 20 Nov Client B's Home shows his two to-dos; "We're preparing your application" with its "What happens next" line; "We received your passport · 19 Nov"; "You owe CAD 1,200" with Pay; "Last update: Fri 20 Nov 2026"; and "Your contact: Client C, Maple Immigration".
  1. **Order (CP-1-20).** Home shows six blocks in this order: what you need to do; where your case is; Recent activity; what you owe; Last update; Your contact.
  2. **What you need to do.** The open to-dos across the client's open cases, earliest due first, undated last, each with one big button (CP-1-30). With more than one case, each to-do names its case.
  3. **Where your case is.** The current step in the client's words, plus its "What happens next" line (CP-1-23, CP-1-132). With more than one case, the case picker chooses which case these blocks show.
  4. **Recent activity (CP-1-72).** A short list of what the firm sent or what changed, read from the case's client-visible events, for example "We received your passport · 19 Nov". It is read only. It sends nothing and creates no work.
  5. **What you owe.** The amount due across open invoices with a Pay button (CP-1-60). It shows nothing when nothing is owed.
  6. **Last update.** The date from AG-15-54, for example "Last update: Fri 20 Nov 2026". When the firm has never sent an update, the line does not show.
  7. **Your contact.** The block from CP-1-28.
  8. **Nothing shared (CP-1-22).** When the firm has shared nothing, Home shows "Your firm hasn't shared anything yet." with Your contact and "Need help?". It is never an error.
- **6. States.** Home content follows the case, to-do, invoice and step states (C2.6.B).
- **7. Data.** Reads only. The client-visible event list is the case's client-visible subset (CP-1-25). `firm_id` through the case.
- **8. Access.** The client's own session; scope from identity (CP-1-1).
- **9. Events.** None. Recent activity itself sends nothing (AG16-42).
- **10. Safety.** Person decides: the client acts or not. Quiet: Home sends no reminder. The server returns only visible items (CP-1-25).
- **11. Tests.**
  - Given the Client E case on 20 Nov, then the six blocks show in that order with those values.
  - Given a passport uploaded on 19 Nov and an internal staff note, then Recent activity shows the passport and never the note.
  - Given the firm shared nothing, then the empty message shows, not an error.
  - Given no update was ever sent, then no Last update line shows.
  - Failure: given the invoice list fails to load, then the other five blocks show and the owe block says "We couldn't load this. Try again" (CP-1-126).
  - AI OFF: identical.
- **12. Edge cases.** Two open cases → the picker chooses which case the lower blocks show; the to-do block lists both. Clicks: 0 to see; 1 per to-do.
- **13. Non-goals.** No "What's new" block. No notification from Recent activity. No dates or promises in "What happens next".
- **14. Mode.** THIN SLICE.

#### CP-1-124 — One task per screen and a clear "Done"   Decision: CP1-D23(3), CP1-D23(4), CP1-D23(8)   Status: Not built

- **1. Outcome.** Every screen asks the client to do one thing, and every action ends with a plain "Done" that says what happens next.
- **2. Why.** A client who cannot tell whether an upload worked uploads it again or phones the firm.
- **3. Where.** A shared page pattern used by every client flow: questionnaire, upload, sign, pay, message. NEW.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client B uploads his passport. The next screen reads "Done. We received your passport. Your firm will check it." and has one button, "Back to your to-dos".
  1. **One task (CP-1-124).** A screen asks for one thing, with one primary button.
  2. **Questionnaires.** A questionnaire page holds one question or one short group, and shows "Question 3 of 12". Back keeps the answers (CP-1-46).
  3. **Done after every action.** After an upload, a submit, a signing, a payment and a sent message, a "Done" screen says what the client did and what happens next, in plain words. Example: "Done. We received your passport. Your firm will check it."
  4. **No loss.** Typed answers are never lost: they save as typed, on a slow connection too (CP-1-46).
  5. **Always a way out.** Every screen has a visible Back or Home, and Sign out is visible (CP-1-19).
  6. **Done sends nothing.** The Done screen sends no email or notification.
- **6. States.** None.
- **7. Data.** None of its own.
- **8. Access.** As the flow it ends.
- **9. Events.** None.
- **10. Safety.** Person decides: the client chooses the next step. The Done line never promises a result or date (Rule 7).
- **11. Tests.**
  - Given each of upload, submit, sign, pay and message, then a Done screen shows with the next step.
  - Given Client B presses Back on question 4, then his answer to question 3 is kept.
  - Failure: given the connection drops after typing, then the typed answer is still there on return.
  - Given the 7 release-gate tasks, then no tester asks "did it work?" (CP-1-127).
  - AI OFF: identical.
- **12. Edge cases.** A flow with no next step → the Done screen says "Nothing else is needed from you right now." Clicks: 1 on Done.
- **13. Non-goals.** No multi-task screens. No pop-ups that hide the result.
- **14. Mode.** THIN SLICE.

#### CP-1-125 — "Need help?" on every screen   Decision: CP1-D23(5), CP1-D16   Status: Not built

- **1. Outcome.** On every screen the client can tap "Need help?" and see who to call or email, and short how-tos.
- **2. Why.** The point of the portal is that the client stops phoning for small things. When they do need a person, the name and number must be one tap away.
- **3. Where.** The same place on every CP-01 screen, including a questionnaire link and the sign-in page. Contact details come from CP-1-28; the firm's phone and email are the firm profile's public phone and email (AG-1-4). The how-tos are ExpatReady's platform content. NEW.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: on a blurred upload Client B taps "Need help?". He sees "Client C, Maple Immigration · 416 555 0100 · info@maple.example" and a how-to, "Taking a clear photo of a document".
  1. **Every screen (CP-1-125).** "Need help?" shows on every CP-01 screen, in the same place (WCAG 2.2 consistent help, CP-1-88).
  2. **Contact.** It shows the contact's name and the firm's phone and email (CP-1-28). With no case yet, such as sign-in, it shows the firm's phone and email.
  3. **How-tos.** A short list of how-tos, for example taking a clear photo and opening a PDF. ExpatReady writes them once for every firm. Firms do not edit them (Rule 9). They are in English (AG16-88).
  4. **Send a message.** When the case's messaging switch is on, "Send a message" opens Messages (CP-1-67).
  5. **Tappable.** The phone number and email are links that start a call or an email.
- **6. States.** None.
- **7. Data.** Reads the contact (CP-1-28) and the how-to content (platform). Stores nothing.
- **8. Access.** None beyond the page it is on.
- **9. Events.** None.
- **10. Safety.** Person decides: the client chooses to call. A staff member's personal phone or email never shows (CP1-D16).
- **11. Tests.**
  - Given any CP-01 screen, then "Need help?" is present in the same place.
  - Given a case officer, then the panel shows the officer's name and the firm's phone and email.
  - Failure: given the how-to list fails to load, then the contact's name, phone and email still show.
  - AI OFF: identical.
- **12. Edge cases.** Messaging off → no "Send a message" button. Clicks: 1.
- **13. Non-goals.** No chat bot. No firm-written how-tos.
- **14. Mode.** THIN SLICE.

#### CP-1-126 — Plain words and error messages   Decision: CP1-D23(6), CP1-D23(7), Rule 7, AG16-88   Status: Not built

- **1. Outcome.** Every client screen is written at grade 8 or lower, and every error says what to do next.
- **2. Why.** A client who reads "Error 403" phones the firm. Clients are often reading in a second language (AG16-88).
- **3. Where.** All client strings. One catalogue written by ExpatReady; the firm may rename only the words in CP-1-23 and CP-1-29. NEW.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: a failed upload reads "That didn't work. Check your connection and try again. Your answers are saved." It shows no code.
  1. **Grade 8 (CP-1-126).** Text on client screens reads at grade 8 or lower. A sentence has one idea.
  2. **Acronyms explained.** An acronym is written out the first time it appears on a screen, or avoided.
  3. **Errors say what to do next.** Every error message tells the client the next step. No error shows a code, a stack trace or a status number.
  4. **No regulator names.** Client text names no regulator or statute (Rule 7).
  5. **Sign-in never traps.** Links in emails work without a login. Forgot password and "Email me a new link" are self-service (CP-1-14, CP-1-6). No password change is forced (CP1-D23(7)).
  6. **One word per idea.** The same word is used for the same thing everywhere: for example "To do" and "Needs replacing" (A2; C2.6.B).
- **6. States.** None.
- **7. Data.** The string catalogue (ExpatReady content). `firm_id` is not needed.
- **8. Access.** None.
- **9. Events.** None.
- **10. Safety.** Person decides: the client acts on what the screen says. No outcome promises (CP-BR-9).
- **11. Tests.**
  - Given every client screen's text, then a reading-grade check scores 8 or lower in the release check.
  - Given a forced server error, then the screen shows plain words and no code.
  - Given a text search of client screens, then no regulator name appears.
  - AI OFF: identical.
- **12. Edge cases.** A firm's own step name is long or hard → the firm's choice stands; ExpatReady's default is grade 8. Clicks: 0.
- **13. Non-goals.** No translation in Release 1 (CP-1-129). No firm edit of error messages.
- **14. Mode.** THIN SLICE.

#### CP-1-88 — Accessibility: WCAG 2.2 AA, mobile-first   Decision: CP1-D17(9), CP1-D23(7)   Status: Not built (client screens are fixtures only, `src/features/client-portal/**`)

- **1. Outcome.** The portal meets WCAG 2.2 level AA and is built for a phone first.
- **2. Why.** Clients use phones and many have trouble with small buttons, typing or remembering passwords. WCAG 2.2 adds rules for exactly these.
- **3. Where.** Every client screen and the shared components. NEW.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client B uses his password manager to fill the sign-in form on his phone. The Pay button is large and nothing needs a drag.
  1. **Standard (CP-1-88).** The portal meets WCAG 2.2 AA and is designed for a phone first.
  2. **Target size (X-10).** Every button, link and icon control a client taps is at least 44 by 44 CSS pixels, on a phone and at every width on the client screens. This is higher than the WCAG 2.2 AA minimum (24 by 24 CSS pixels, success criterion 2.5.8) on purpose. Example: Client B's Pay button is at least 44 pixels tall.
  3. **No drag-only controls.** Every action that can be dragged also works by tapping (2.5.7).
  4. **Accessible authentication.** Sign-in does not need a memory or puzzle test. Paste and password managers work, and a show-password eye is offered (3.3.8).
  5. **Consistent help.** "Need help?" is in the same place on every screen (3.2.6, CP-1-125).
  6. **Do not ask twice.** A client is not asked for the same information twice in one flow (3.3.7; CP-1-106).
  7. **Focus not hidden.** A focused control is never covered by the bottom bar or a banner (2.4.11).
  8. **Reflow and zoom.** Pages work at 320 pixels wide and at 200% zoom without sideways scrolling.
  9. **Check.** The release check runs an automated scan plus a keyboard-only and a screen-reader pass of the seven release-gate tasks (CP-1-127).
- **6. States.** None.
- **7. Data.** None.
- **8. Access.** None.
- **9. Events.** None.
- **10. Safety.** Person decides: n/a. No accessibility feature sends data off the page.
- **11. Tests.**
  - Given the seven release tasks, then each can be done by keyboard alone and with a screen reader.
  - Given the sign-in form, then paste into the password field works.
  - Given a phone at 320 pixels wide, then no page scrolls sideways.
  - Given any client screen on a phone, then every button, link and icon control is at least 44 by 44 CSS pixels (X-10).
  - Failure: given a drag control with no tap alternative, then the scan fails the build.
  - AI OFF: identical.
- **12. Edge cases.** A third-party signing or pay page → its owner (AG-05, AG-06) holds it to the same standard. Clicks: 0.
- **13. Non-goals.** No WCAG AAA. No separate "accessible version".
- **14. Mode.** THIN SLICE (standard).

#### CP-1-128 — Install as a home-screen app   Decision: CP1-D20, CP1-D29(3)   Status: Not built

- **1. Outcome.** A client can add the portal to their phone's home screen, with the firm's name and icon, from the browser.
- **2. Why.** Clients return more easily to an icon than to a link in an old email. Clio for Clients and TaxDome have store apps; a web app avoids the store and the cost.
- **3. Where.** The portal's web app manifest and icons, served on the firm's address (CP-1-4). The name and icon come from AG-01 branding (CP-1-86). NEW.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: on Sat 14 Nov Client B taps "Add to Home Screen". The Maple icon and the name "Maple Immigration" appear on his phone.
  1. **Installable (CP-1-128).** The portal is an installable web app on the firm's own address.
  2. **Firm brand.** The installed name and icon are the firm's, from AG-01 branding. ExpatReady's name does not show.
  3. **No store.** There is no app store listing.
  4. **No push.** The app sends no push notifications. Messages still reach the client by email or WhatsApp (AG-10-56).
  5. **Nothing personal offline.** No personal data is stored on the device for offline use. With no connection the app shows a plain "You are offline. Try again when you have a connection."
  6. **Same rules.** The installed app signs in and expires exactly like the browser (CP-1-7).
  7. **One-time install tip (CP1-D29).** At the client's second sign-in on a phone, Home shows one tip: "Add <firm> to your home screen", with **Show me** and **Not now**. Show me opens the steps for that phone. Either choice ends the tip; it never shows again on that account. It never shows at the same time as the passkey card (CP-1-15): while the card is showing, the tip waits for the next sign-in. It does not show on a laptop or on a phone that already runs the installed app.
- **6. States.** Tip: not shown → shown once → answered.
- **7. Data.** The manifest and icon per firm address. NEW: one "install tip answered" flag on the client's account. `firm_id`. No personal data stored on the device.
- **8. Access.** None.
- **9. Events.** None.
- **10. Safety.** Person decides: the client installs. Nothing personal is cached (CP1-D20).
- **11. Tests.**
  - Given Maple's address, then the manifest names "Maple Immigration" and uses Maple's icon.
  - Given the app offline, then no case data shows.
  - Given Client B's second sign-in on his phone, when the passkey card is not showing, then the tip "Add Maple Immigration to your home screen" shows once; after Not now it never shows again.
  - Given the passkey card is showing at the second sign-in, then the tip does not show.
  - Failure: given a firm with no icon set, then ExpatReady's mark never shows (CP-1-86).
  - AI OFF: identical.
- **12. Edge cases.** An old installed icon after a rebrand → it updates at the next open. Clicks: 0 for the firm.
- **13. Non-goals.** No native iOS or Android app (wish-list, Release 2). No push. No offline use of personal data.
- **14. Mode.** THIN SLICE.

#### CP-1-129 — Browser translation and "Please answer in English."   Decision: CP1-D21, AG16-88   Status: Not built (the language setting is built and offers English, `apps/api/src/auth/self-locale.controller.ts:183-208`, column `ClientUser.locale`)

- **1. Outcome.** A client who does not read English can translate any page with the browser in one tap, and is told to answer questionnaires in English.
- **2. Why.** Many clients read English as a second language. The portal is English only in Release 1 (AG16-88), so the browser's translation is the client's tool.
- **3. Where.** Every client page; every questionnaire page. The built language setting stays (`apps/api/src/auth/self-locale.controller.ts:183-208`). NEW: page language and the questionnaire line.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client A opens her link on her phone and taps "Translate" in her browser. The page turns into Hindi, and still says "Please answer in English."
  1. **English only (CP-1-129).** The portal and its text are English in Release 1 (AG16-88). Strings are translation-ready.
  2. **Pages declare language.** Each page declares its language, so the browser offers translation.
  3. **Nothing blocks it.** No text is in an image, and no page marks its text "do not translate".
  4. **Questionnaire line.** Each questionnaire page says "Please answer in English."
  5. **Language setting.** The built language setting offers English only in Release 1 (`apps/api/src/auth/self-locale.controller.ts:183-208`). French is the first language added when AG16-88's "later" comes.
  6. **No firm locale list.** There is no firm setting for languages.
- **6. States.** None.
- **7. Data.** Built: `ClientUser.locale`. No new data.
- **8. Access.** The client's own session.
- **9. Events.** None.
- **10. Safety.** Person decides: the client chooses to translate. A translated page never changes what is saved (see Tests).
- **11. Tests.**
  - Given any client page, then it declares English.
  - Given each questionnaire page, then it shows "Please answer in English."
  - Given Client A translates a page to Hindi and picks the translated "yes", then the stored answer is Yes.
  - AI OFF: identical.
- **12. Edge cases.** Translation changes button words → the buttons keep the same position and order. Clicks: 0.
- **13. Non-goals.** No built-in translation. No second language in Release 1. No firm language choices.
- **14. Mode.** THIN SLICE.

## Chapter 3 — The case

You build what a client sees about their case: the progress steps, what the firm shows or hides, who to contact, how decisions read, and closed cases. The step names and their "What happens next" lines are SA-01B content. The case records are AG-07's.

#### CP-1-23 — Progress rail and "What happens next" (also CP-1-100, CP-1-132)   Decision: CP1-D23(1), CP1-D17(4), AG07-D8(a), MS-D16(6), SA1B-D167, AG13-D14(21)   Status: Not built

- **1. Outcome.** The client sees where their case is as a list of steps in plain words, with one line saying what happens next.
- **2. Why.** "Is my case moving?" is the second thing a client wants to know. Naming steps in the firm's internal words confuses them.
- **3. Where.** The case screen and the Home block "where your case is" (CP-1-20). The steps come from AG-07 (AG-7-9, AG-7-10); the client step names and "What happens next" lines are SA-01B content. NEW.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: on Fri 20 Nov Client B's rail shows "We're preparing your application" as the current step. Under it: "What happens next: We are putting your forms together. We will ask you to review and sign them."
  1. **Built from the case's steps (CP-1-23).** The rail uses the case's own steps: the delivery steps, the filing's government steps, then Decision, After decision and Closed. It never uses a hardcoded list or an internal step name.
  2. **Client step names.** Each step has a client name that ExpatReady writes for it, next to the staff name. The firm may rename it. No expert sign-off is needed (decision log 11 Oct item 16; AG13-D14(21); CP1-D18(10)). Because every step has a client name, there is no fallback.
  3. **Errors hidden.** A government step marked "Recorded in error" is hidden from the rail. A moved step shows under the right person (CP1-D17(4); SA1B-D167).
  4. **Several filings.** A case with several filings shows each filing's progress and its requests (AG07-D8(a); AG-15-59), under the person it belongs to.
  5. **Firm-service case (CP-1-100).** A case of kind Firm service has no rail. It shows **In progress** while open and **Done** once the firm marks it done (MS-D16(6)). Its to-dos, documents and payments work as on any case.
  6. **"What happens next" (CP-1-132).** Each delivery step and government step has one line, written by ExpatReady with the step's client name. The firm may rename it. It has no dates, no promises and no regulator names (Rule 7; CP-BR-9). Content: SA-01B.
  7. **Marks.** Done steps are ticked; the current step is marked; later steps are listed.
- **6. States.** Step: later → current → done. Case: open → closed.
- **7. Data.** Reads the case steps (AG-07), the client names and "What happens next" lines (SA-01B: SA-1B-45, SA-1B-46; the firm's renames are SA-01B's `FirmNameOverride`, SA-1B-272), and the filing list. Stores nothing.
- **8. Access.** The client's own session; server returns only allowed steps (CP-1-25).
- **9. Events.** None.
- **10. Safety.** Person decides: the firm sets the step. The line never promises an outcome or a date (Rule 7).
- **11. Tests.**
  - Given Client B's case on 20 Nov, then the rail shows client names only and one "What happens next" line under the current step.
  - Given a step marked Recorded in error, then it is not in the rail.
  - Given a case with two filings, then each filing shows its own progress.
  - Given a Firm-service case, then the client sees only In progress or Done.
  - Failure: given the rail response lists an internal step name, then the server filter removes it.
  - AI OFF: identical.
- **12. Edge cases.** A firm renames a step → the new name shows next load. A step with no client name cannot exist (ExpatReady writes every one). Clicks: 0.
- **13. Non-goals.** No hardcoded step list. No dates or promises. No fallback "last mapped step" (CP-1-24 is withdrawn).
- **14. Mode.** HARDEN (data exposure).

#### CP-1-25 — What the case shows and hides (also CP-1-26, CP-1-27, CP-1-137)   Decision: AG15-D9, R17, CP1-D17(6), AG-15-14, CP1-D31   Status: Not built (`PortalVisibilityConfig` is a table with no reader, `apps/api/prisma/models/identity-auth.prisma:663-672`)

- **1. Outcome.** The client sees what the firm sent or chose to show and nothing internal. The server enforces it.
- **2. Why.** The firm must trust the portal with its work. A hidden button is not a control.
- **3. Where.** The case screen, Documents, the timeline. The firm's switches are AG-15-14 and AG-15-47; the data rules for notes are AG-13. NEW.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client C writes an internal note about Client B's work history and sends a client-visible note "Thanks for the passport". Client B sees only the second. A draft cover letter shows only when "Show firm-produced documents" is on for C-2026-00012.
  1. **Never shown (CP-1-25).** The case view never shows readiness, deficiencies, warnings, waivers, internal notes, the case team's workflow, or another client's data.
  2. **Server filters.** The server returns only what the case's switches and the client's scope allow. Hiding in the screen is never the control (CP-1-1).
  3. **Notes and timeline (CP-1-26).** The client sees client-visible notes and the client-visible subset of the timeline, filtered on the server (AG-13-21, AG-13-33).
  4. **Firm-produced documents (CP-1-27).** Documents the firm made show only when the case's "Show firm-produced documents" switch is on (it starts off on a new case, CP1-D31; AG-15-14 rule 1). An agreement the firm sends shows like anything else the firm sends. There is no opt-in flag.
  5. **Other documents you sent (CP-1-137).** Files the client sent that staff kept as extra ("Keep as extra", SA1B-D175) show under "Other documents you sent". Extras the firm produced follow the switch in rule 4 (CP1-D17(6)).
  6. **Three switches.** A case has the portal switch, messaging and "Show firm-produced documents" (AG-15-14 rule 1). A new case starts with the portal switch on, messaging on and firm-produced documents off (CP1-D31). The firm changes the default; staff change any switch per case. What staff send is always visible.
  7. **Deleted.** A document the firm deletes leaves the portal on the next read (AG-15-14 rule 10).
- **6. States.** None.
- **7. Data.** Reads the three switches (a table exists, `apps/api/prisma/models/identity-auth.prisma:663-672`, with no reader today), the note visibility flag, the document list. Stores nothing.
- **8. Access.** The client's own session.
- **9. Events.** None.
- **10. Safety.** Person decides: staff choose what to send and the switches. Server-enforced allow-list (CP-BR-3). No internal field ever returns.
- **11. Tests.**
  - Given an internal note, then it is absent from the response, not only hidden.
  - Given the firm-produced switch off, then a draft cover letter is absent; on, it is present.
  - Given a file Client B sent and staff kept as extra, then it shows under "Other documents you sent".
  - Failure: given Client B requests a field the switches do not allow, then the server returns nothing.
  - AI OFF: identical.
- **12. Edge cases.** The switch changes while Client B is on the page → the next load follows it. Clicks: 0.
- **13. Non-goals.** No per-type visibility settings. No client-side filtering.
- **14. Mode.** HARDEN (data exposure).

#### CP-1-28 — "Your contact"   Decision: CP1-D16, AG-1-4   Status: Not built

- **1. Outcome.** The case shows the name of the person to contact, with the firm's phone and email.
- **2. Why.** Clients who do not know whom to ask phone the main number or the wrong person. Client emails already show the sender's name and signature (AG-10, reply rule 1).
- **3. Where.** The Home block and the case screen. Reads the case officer and the firm profile's public phone and email (AG-1-4). Also used by "Need help?" (CP-1-125). NEW.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: "Your contact: Client C, Maple Immigration · 416 555 0100 · info@maple.example".
  1. **Shown (CP-1-28).** The case shows "Your contact: <full name>, <firm>" with the firm's phone and email. They are the firm profile's public phone and email (AG-1-4); the portal has no phone or email field of its own.
  2. **Who.** The name is the case officer. When there is none, it is the lead representative.
  3. **Reassigned.** The name changes when the case is reassigned.
  4. **Personal details never.** A staff member's personal phone or email is never shown. There is no setting.
- **6. States.** None.
- **7. Data.** Reads the case officer, the lead representative and the firm profile's public phone and email (AG-1-4).
- **8. Access.** The client's own session.
- **9. Events.** None.
- **10. Safety.** Person decides: the client contacts the firm. Only the firm's public contact details show.
- **11. Tests.**
  - Given Client C is the case officer, then Home shows his name and the firm's phone and email.
  - Given the case is reassigned to Client F, then the name changes to Client F's.
  - Given a case with no officer, then the lead representative's name shows.
  - Failure: given Client C's personal mobile is on his staff profile, then it never appears.
  - AI OFF: identical.
- **12. Edge cases.** None beyond the above. Clicks: 0.
- **13. Non-goals.** No setting to show a staff member's personal details. No photo.
- **14. Mode.** THIN SLICE.

#### CP-1-29 — Decision and closure words for the client   Decision: CP1-D18(10), CP1-D17(1), CP1-D15, CP1-D27, Rule 7   Status: Not built

- **1. Outcome.** A recorded decision, withdrawal or closure reaches the client only as plain words that ExpatReady wrote.
- **2. Why.** A raw status like "Refused — insufficient funds" is hard on a client and may imply a promise or a legal view. Plain, calm words stop a panic call.
- **3. Where.** The rail's Decision step, the filing's outcome, the closed-case status. The words are in the pack: each decision outcome carries a client name written by ExpatReady (SA-01B, CP1-D27). The records are AG-07's. NEW.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client C records Client B's work permit as approved on Fri 27 Nov. Client B's rail shows the Decision step with its client words. It sends nothing; Client C's "Tell the client" message (AG-15-54) does the telling.
  1. **Client words only (CP-1-29).** A decision and a withdrawal reach the client only as the client words that ExpatReady wrote for them. A close reason never reaches the client: a closed case reads "Closed" (rule 5; CP1-D15). Each decision outcome, including Approved and Refused, carries its own client name in the pack, written by ExpatReady (CP1-D27). The firm may rename it through `FirmNameOverride` (SA-1B-272). Example: Refused reads "Decision: not approved. Your firm will contact you about next steps." No expert sign-off is needed (CP1-D18(10)).
  2. **Per filing.** Each filing shows its own decision (CP-1-23, CP-1-130).
  3. **No promise.** The words carry no promise and no regulator name (Rule 7; CP-BR-9).
  4. **Sends nothing.** Showing a decision sends no email or notification. The firm decides when to tell the client (AG16-42, AG16-76).
  5. **Closed reads "Closed".** However a case closed, the client sees "Closed" (CP1-D17(1); CP-1-130).
- **6. States.** Per filing: no decision → decided (words per outcome).
- **7. Data.** Reads `closeOutcome` and the decision per filing (AG-07), and each outcome's client name from the pack (SA-01B, CP1-D27) with the firm's renames (`FirmNameOverride`, SA-1B-272).
- **8. Access.** The client's own session.
- **9. Events.** None.
- **10. Safety.** Person decides: staff decide when and how to tell the client. Quiet by default.
- **11. Tests.**
  - Given a decision recorded as approved, then the rail shows ExpatReady's client words and the screen never shows an internal status name.
  - Given the firm renamed an outcome's words through `FirmNameOverride`, then the client sees the firm's words.
  - Given a decision recorded as Refused, then the client sees the pack's client name for Refused ("Decision: not approved. Your firm will contact you about next steps."), with no promise, no blame and no regulator name.
  - Given a decision is recorded, then no message is sent.
  - AI OFF: identical.
  - Failure: given a filing in an internal status with no client word, then the client sees the last client word shown, never the internal name.
- **12. Edge cases.** A filing withdrawn by the firm → its client words show; the case stays open if other filings are open. Clicks: 0.
- **13. Non-goals.** No automatic decision notification. No outcome prediction.
- **14. Mode.** HARDEN (data exposure, wording).

#### CP-1-130 — Past cases   Decision: CP1-D15, CP1-D17(1), CP1-D12, CP1-D6   Status: Not built

- **1. Outcome.** A closed case stays visible to the client, read-only, with its steps, documents, signed agreements, invoices and receipts.
- **2. Why.** A client needs their signed retainer and receipts months later. MyCase keeps a closed case's invoices visible and payable.
- **3. Where.** A "Past cases" list on Home (CP-1-19) and the closed case's screen. The case's `closeOutcome` is AG-07's. NEW.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client B's work permit case closes as Completed on Wed 2 Dec 2026. On Mon 7 Dec he opens Past cases and downloads his signed retainer and receipts.
  1. **Moves to Past cases (CP-1-130).** A closed case moves to Past cases with the status "Closed". It shows its steps, each filing's decision, its documents (following the client's visibility switches), signed agreements, invoices and receipts.
  2. **No to-dos.** A closed case has no to-dos. An unpaid invoice can still be paid (CP-1-60).
  3. **How it closed is never shown.** The client sees "Closed" (CP1-D15(3)). "Representation ended" shows as "Closed". A case closed as "Opened by mistake" is hidden from the portal. A deleted case is gone (CP1-D17(1)).
  4. **Change stream.** A case closed by Change stream shows "Closed", with the new case listed above it.
  5. **Reopen.** A reopened case goes back among the open cases.
  6. **Messages and links.** Messages are unaffected, because there is one conversation per client (CP1-D6; CP-1-67). Questionnaire links stop when the case closes (CP1-D12).
- **6. States.** Case: open → closed → reopened (open).
- **7. Data.** Reads `closeOutcome` and the case's documents, agreements and invoices.
- **8. Access.** The client's own session. Scope as an open case (CP-1-1).
- **9. Events.** None.
- **10. Safety.** Person decides: the firm closes and reopens. A hidden case is never listed, even by count.
- **11. Tests.**
  - Given a case closed as Completed on 2 Dec, then Client B finds it in Past cases as "Closed" with his signed retainer and receipts.
  - Given a case closed as Opened by mistake, then it is absent from Past cases.
  - Given a closed case with an unpaid invoice, then the invoice can be paid.
  - Given a case reopened, then it is back on Home among open cases.
  - Failure: given Client B opens a questionnaire link after the case closed, then the link is stopped.
  - AI OFF: identical.
- **12. Edge cases.** Several closed cases → listed newest first. Clicks: 1 from Home.
- **13. Non-goals.** No client delete. No showing of close reasons.
- **14. Mode.** HARDEN (data exposure).

## Chapter 4 — To-dos and documents

You build the client's To do list and the Documents section: what the client sees, how they upload, and what the words mean. The firm's side of the same items is AG-15 (work items, AG-15-18; document requests, AG-15-19; document words, AG-15-57) and AG-09 (documents). The upload page that needs no login is AG-09's (AG-9-7). Where a rule lives elsewhere, a card here points to it in one line.

#### CP-1-30 — The to-do list (also CP-1-31, CP-1-35, CP-1-36)   Decision: AG15-D3, AG15-D5, AG15-D6, AG15-D9, AG09-D16(5), AG07-D20(g), SA1B-D162, CP1-D17(5), CP1-D23(1), CP1-D31, AG16-92, AG16-76   Status: Not built (client to-dos are not built in ERv2; `src/features/client-portal/**` holds fixtures only)

- **1. Outcome.** On "To do" the client sees every open ask from the firm on a case. Each shows a title, a due date, a status word and one big button that opens the place to do it.
- **2. Why.** One list replaces the email thread "did you send the bank statement yet?". A client who opens the portal once should know what to do next without searching. The same items also reach the client by email with a no-login link (AG16-92), so the portal is one door, not the only one.
- **3. Where.** The "To do" section of the portal (CP-1-19) and the to-do block on the home page (CP-1-20). The firm's side is the work item (AG-15-18). Whether to-dos show at all is the case's portal switch (AG-15-47). NEW: the client screen. The status words come from AG-15-57 (documents), from C2.6.B (the questionnaire) and from CP-1-59, CP-1-53 and CP-1-67 (the other kinds).
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client B opens To do for C-2026-00012 on Tue 10 Nov. He sees "Bank statement — Needed — due 20 Nov" with an **Upload** button, "Work history — Changes requested" with an **Answer** button, and "Invoice INV-… — To pay" with a **Pay** button.
  1. **What can be a to-do (CP-1-30).** Each open ask is one firm work item (AG-15-18): a document request, a questionnaire, an invoice, a payment request (a deposit or a trust request), a document to sign, or a message ask. The Still needed items of CP-1-114 are also to-dos.
  2. **When it shows (CP-1-30).** A work item shows only when the case's portal switch is on and the item is in the client's scope (AG-15-47). A new case starts with the portal switch on (CP1-D31), so to-dos show unless staff switch it off. There is no setting per kind of item. A questionnaire to-do shows once its link is sent. With the switch off no link to the questionnaire is sent (AG15-D3); Review & sign still goes (rule 7).
  3. **What each to-do shows (CP-1-31).** A plain title in English (translation-ready, AG16-88), the due date, the status word and, when a document needs replacing, the firm's reason. A document to-do uses AG-15-57's words: Needed, Received, Accepted, Needs replacing, Not needed. A questionnaire to-do uses the words of C2.6.B. Invoices, agreements and message asks use the words of CP-1-59, CP-1-53 and CP-1-67. The portal never works a status out for itself. If a status is unclear, the item shows as "Needed" and is never hidden (AG-15-57 rule 10).
  4. **One big button each (CP1-D23(1)).** Each to-do opens its own flow: upload (CP-1-38), questionnaire (CP-1-103), pay (CP-1-60), sign (CP-1-53) or reply (CP-1-67).
  5. **A renewal request.** When staff press "Ask client to renew" (SA1B-D162), the document shows in To do and on Still needed as "Needs replacing", with a reason line and the upload link (CP1-D17(5)). It leaves when the client uploads a clean new file.
  6. **Payments are to-dos but not Still needed items (AG15-D5).** An invoice, deposit request or trust request shows in To do and never on the Still needed list.
  7. **Portal switch off (CP-1-35).** The case shows no to-dos. Staff record what the client sends (AG-15-44). The switch governs the portal only: document requests, signing links, invoices and the Nudge still go by email with their no-login links. Review & sign still goes too; its link then opens only the review and the signing (CP1-D33(1)). Only the questionnaire itself is held back (AG15-D6; AG-15-47 rule 2a). Switching on shows the open items after a normal refresh, with nothing else for the client to do.
  8. **Withdrawn items (CP-1-36).** Staff may withdraw an invoice, an e-sign item or a message ask. It then leaves the list (AG-15-18 rule 9). A document request has no withdraw: it leaves the list only when staff Accept the document or mark the line Not needed (AG09-D16(5)). In every case the client's earlier uploads stay in Documents (CP-1-44).
  9. **A done item leaves at once.** Nothing finished is listed.
  10. **Employer.** The employer's to-dos are its items per file in scope, grouped by step. The screen is CP-1-77; the rules are AG-17 (AG-17-21).
- **6. States.** A to-do follows its owner's states: the document (AG-9-26), the questionnaire (AG-7-115), the signature (AG-05), the payment (AG-06). The list adds none.
- **7. Data.** Reads `ClientWorkItem` (AG-15-18 field 7) and the owner's record for each kind. Writes nothing. Every row carries `firm_id`.
- **8. Access.** The signed-in client, for their own case and scope. Server-side scope (CP-1-1). A no-login link shows only its own item.
- **9. Events.** None of its own. Opening or completing a to-do raises no staff notification (AG07-D20(g)).
- **10. Safety.** Person decides: staff decide what to ask and when to end it; the portal changes nothing by itself (AG16-76). Duplicate beats a miss: an unclear status shows as "Needed" rather than hide the ask (AG16-60).
- **11. Tests.**
  - Given Client C requests Client B's bank statement and the portal switch is on, when Client B opens To do, then "Bank statement — Needed — due 20 Nov" shows with one **Upload** button.
  - Given Client C sends a document request and the switch is off, then Client B's To do is empty and he gets the request by email with a no-login link.
  - Given a document request, when Client C tries to withdraw it, then no withdraw action exists; when Client C marks the line Not needed, then the to-do leaves and Client B's earlier uploads stay in Documents.
  - Given Client C withdraws an invoice, then it leaves To do.
  - Given a renewal request for Client A's passport, then it shows "Needs replacing" with the reason and the upload link.
  - Failure: given an invoice and a form waiting in Review & sign, then only the form shows on Still needed (CP-1-114); the invoice shows under Payments.
  - AI OFF: identical.
- **12. Edge cases.** A client whose case is "Not started" keeps the same to-dos; only automatic messages pause (CP1-D18(8)). A closed case has no to-dos, except that an unpaid invoice can still be paid (CP-1-130). Clicks: 0 added to see what is open.
- **13. Non-goals.** No setting per kind of item. No reminder of its own (CP-1-116). No withdraw for a document request. No "delete" for the client.
- **14. Mode.** THIN SLICE.

#### CP-1-32 — One record whatever the door (also CP-1-3, CP-1-33, CP-1-34)   Decision: AG07-D20(g), AG07-D6, AG16-92, AG19-D18, AG19-D19, AG17-D66, AG05-D1(4)   Status: Not built (the work item and the doors are not built in ERv2)

- **1. Outcome.** When a client does an item, the firm's side updates at once, whichever door the client used. Nobody on the firm side is notified.
- **2. Why.** Staff should never have to reconcile "he did it by email" with "the portal still says Needed". One record also keeps the client from doing the same thing twice. The firm sees the result on the case without being interrupted (AG16-42).
- **3. Where.** Every client flow in this document and the link doors of AG-10-85. The work item is AG-15-18; "Done on behalf of client" is AG-15-44. NEW: the client-side rules.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client B uploads his passport from the email link on a Monday and never signs in. On Tuesday he opens the portal. To do shows "Passport — Received". Client C sees the document on the case and in the "Review document" task, with no notification.
  1. **One record (CP-1-3).** An item reached through the portal and the same item reached through a door link write and read the same record. The doors are the family link and an adult's own link (CP-1-103, CP-1-104), the no-login upload link (AG-9-7), the signing link (AG-5-19) and the pay link (AG-6-15). The list of doors is AG-10-85's.
  2. **Completing updates the firm side at once (CP-1-32).** Upload gives Received. Submit gives Submitted. Pay gives paid. Sign gives signed. The update is idempotent: a redelivered event changes a status once (AG-15-18 rule 7).
  3. **No officer notification (CP-1-32).** Activation, upload, completing a to-do, a profile edit and signing raise no notification to staff. The change shows on the case, its timeline and the "Review document" task (AG07-D20(g); AG07-D6). A payment raises only the AG-16 group 7 (Payments) notice to billing holders (AG-15-18 rule 8).
  4. **Done on behalf (CP-1-33).** When staff complete a document or questionnaire item for the client (AG-15-44), the client sees "Received by your case officer on <date> ✓" (C2.6.B). The client sees the same words for a document and for a questionnaire. A signature is never done on behalf. A paper signature is uploaded and marked signed offline (AG-15-44 rule 6). A payment is recorded offline through AG-06, not through this label.
  5. **A later client upload (CP-1-34).** If the client uploads against an item already done on their behalf, the file is added as a part of the same document. Both files are kept and marked (who, when, on behalf or not). The status does not change, and an Accepted document stays Accepted (AG19-D18, AG19-D19).
- **6. States.** Item: open → done by the client, or done on behalf. A done item stays done when a later file is added (rule 5).
- **7. Data.** Reads and writes `ClientWorkItem.completedByStaffId`, `completedOnBehalf` (AG-15-18 field 7). Files stay in AG-09.
- **8. Access.** The client acts through the portal or a door link; the link is the authority and no login is needed (AG-10-85). Staff on-behalf rights are AG-15-44's.
- **9. Events.** Consumes upload, `sqr.submitted`, `invoice-paid` and `envelope.signed` idempotently. No staff notification except the payment notice in rule 3.
- **10. Safety.** Quiet by default (AG16-42). Duplicate beats a miss: every file is kept, even one that repeats an on-behalf entry (AG16-60). The firm never signs for the client.
- **11. Tests.**
  - Given Client B uploads a passport from the email link, then the item reads Received in his portal and no staff notification is sent.
  - Given Client B submits his tab and the submit event arrives twice, then the status changes once.
  - Given Client C completes a document for Client B on behalf, then Client B sees "received by your case officer on <date> ✓".
  - Given the document is Accepted and Client B uploads another file, then it becomes a part and the document stays Accepted.
  - Failure: given a signature item, then "Done on behalf of client" is not offered.
  - AI OFF: identical.
- **12. Edge cases.** Two doors used at the same moment: both files are kept as parts. Clicks: 0.
- **13. Non-goals.** No staff notification for client work. No manual reconcile. No signing on behalf.
- **14. Mode.** HARDEN (events, idempotency).

#### CP-1-37 — Safe upload and download (also CP-1-42, CP-1-43)   Decision: AG09-D3, AG19-D18, CP1-D18(12), CP1-D28, AG16-92   Status: Not built (documents are not built in ERv2; the client screens are fixtures)

- **1. Outcome.** A client can send a file safely and open only their own files. Nobody can reach another person's file, and a wrong upload is fixed without deleting anything.
- **2. Why.** Client files hold passports and bank records. A public link, a guessed file name or a deleted upload would each be a serious failure. Keeping every upload also protects the firm if a client says "I sent that".
- **3. Where.** The shared client upload component and the Documents section (CP-1-44). The storage, scan and file rules are AG-09 (AG-9-1, AG-9-2, AG-9-5). The component's password prompt is AG-9-69.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client B picks `passport.pdf`. The server checks its type and size, then lets his browser send it straight to storage. A week later he sees he uploaded the wrong page. He uploads the right file with a note, "Page 2 of my passport". Both files stay.
  1. **Checked before it is accepted (CP-1-37).** The server validates the file type and size for an item in the client's scope, then issues a short-lived upload permission that is locked to that content type. The client cannot ask for a public object.
  2. **The storage limit never refuses a client (CP-1-37).** A client upload is never refused because of the firm's storage limit. The client never sees the firm's plan state (AG-9-2 rules 7 – 8; AG09-D3).
  3. **A wrong or large file** is refused at that check with a clear message in plain words (CP-1-126). Nothing is kept.
  4. **Reading a file (CP-1-42).** Opening or downloading a file uses a short-lived read permission, issued only for a document in the client's scope.
  5. **No client delete (CP-1-43; CP1-D18(12)).** The client cannot delete an upload. The client fixes a wrong upload by uploading the right file with a note in the optional "Add a note for your firm (optional)" field (CP-1-38 rule 9; CP1-D28). Staff remove files (AG-9-67).
  6. **A file the client uploaded twice** is kept; AG-09 labels it for staff (AG-9-31).
- **6. States.** A file: Checking → clean, or Quarantined (AG-9-55). The client words are in CP-1-38.
- **7. Data.** Reads and writes `DocumentPart` through AG-09. Every row carries `firm_id`.
- **8. Access.** The signed-in client, or the no-login link for that request (AG-9-7). Scope is checked on the server (CP-1-1).
- **9. Events.** Audit "uploaded (document, parts)" (AG-9-7 field 9). No staff notification.
- **10. Safety.** File names and notes are personal data and are never logged (AG-9-7 field 10). Duplicate beats a miss: every file is kept (AG16-60).
- **11. Tests.**
  - Given a 60 MB file over the limit, when Client B picks it, then it is refused with a plain message and nothing is stored.
  - Given the firm is over its storage limit, when Client B uploads a file, then it is accepted and Client B sees no plan message.
  - Given Client A is not in Client B's scope, when Client B tries to open her file by its address, then it is refused.
  - Given Client B uploaded a wrong file, then no delete button exists; he uploads the right file with the note "The first one was the wrong year, please use this one." and both files show to staff, the second with its note.
  - AI OFF: identical.
- **12. Edge cases.** The browser loses connection during upload: the client sees a clear retry message and the half-sent file is not kept. Clicks: 0.
- **13. Non-goals.** No client delete. No client replace (staff only, AG-9-67). No public file address.
- **14. Mode.** HARDEN (PII, files).

#### CP-1-38 — Upload against a request; Needs replacing; Can't send this? (also CP-1-39, CP-1-40, CP-1-97)   Decision: AG07-D1, AG07-D29, AG09-D6(7), AG09-D10, AG09-D13(5), AG09-D13(6), AG19-D18, AG19-D19, AG19-D49, AG19-D51, AG19-D58, SA1B-D162, CP1-D17(5), AG16-92, CP1-D28   Status: Not built (documents are not built in ERv2; `src/features/client-portal/**` holds fixtures only)

- **1. Outcome.** A client uploads against any request, sees at once that it arrived, and, when the firm asks for a replacement, sees why and what to do.
- **2. Why.** A client who is unsure whether the upload "worked" sends it again or phones. A client told "rejected" with no reason cannot fix it. One set of five words, the same words as the emails, keeps the portal and the inbox in step (AG-15-57).
- **3. Where.** The document to-do (CP-1-30), the Documents section (CP-1-44), the questionnaire's document-request card (CP-1-106) and the no-login upload page (AG-9-7). The firm's review is AG-15-19 and AG-09. The words are AG-15-57. NEW: the client screens.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client A's marriage certificate shows "Needs replacing — photo is blurred" with an **Upload** button. She re-scans it with her phone. She sees "Uploaded ✓ — we're checking it". A minute later it reads "Received". Client C accepts it later and it reads "Accepted".
  1. **Upload against a request (CP-1-38).** The client can upload against any requested line. The file becomes a part of that line's document. An upload never replaces a file (AG19-D18). An upload to an Accepted document leaves it Accepted (AG19-D19). An upload to a Needs replacing document turns it into Received (AG-15-19 rule 6).
  2. **The five words (AG-15-57).** The client sees Needed (with "Please upload" and the due date), Received, Accepted, Needs replacing (with the firm's reason and an upload button), and Not needed (greyed, no action). The client never sees "Superseded", "Quarantined" or the staff label "Sent back" (AG-15-57 rule 6; AG09-D6(7)).
  3. **While a file is checked (CP-1-39).** The client sees "Uploaded ✓ — we're checking it" at once, and the same line until the scan is clean (AG-9-55 rule 1; AG09-D13(6)). A file that is not clean is never served. An infected file keeps the "checking" line on screen and is never served; the client gets one email asking for a new upload (AG-9-55). The portal shows no other word for it (AG-15-57 rule 6). A file the scanner could not check stays on the "checking" line until the scan completes, and the client is not asked again.
  4. **Needs replacing (CP-1-40).** The to-do opens again with the firm's reason in English (translation-ready, AG16-88) and an upload button. A new file is added as a part. The earlier file stays until staff remove it (AG-9-67).
  5. **A renewal request.** "Ask client to renew" (SA1B-D162) shows the document as "Needs replacing" with a reason line and the upload link, on To do and Still needed (CP1-D17(5)).
  6. **One upload component (CP-1-97).** Every place the client uploads uses the shared client upload component, whose rules are AG-9-69. These places are the Documents section, the questionnaire's document-request card, and attachments to messages (CP-1-67). The component asks for the password of a locked PDF before upload: "This file is password protected. Enter the password so your advisor can open it." This card adds no control of its own.
  7. **"Can't send this?" (AG-9-73).** Each requested document offers it, on the portal line and on the no-login page. The three answers, the pause of the chase and **Send <alternative> instead** on an any-one line are AG-9-73's (AG09-D10; AG09-D13(5)). The line keeps its status and the answer shows on Still needed (CP-1-114). It needs no login (AG16-92).
  8. **A wrong upload.** The client uploads the right file with a note (CP-1-37 rule 5).
  9. **A note on every upload (CP1-D28).** The upload screen, in the portal and on the no-login upload page, shows "Add a note for your firm (optional)". It takes up to 300 characters. The note is saved on that file. Staff see it on the document and in the "Review document" task. Nobody is notified because of a note (AG07-D20(g)). The component and its rules are AG-9-69 (home AG-09); this card adds no control of its own. Example: "The first one was the wrong year, please use this one."
- **6. States.** Needed → Received → Accepted, or Received → Needs replacing → Received; any → Not needed by staff (AG-15-57). While a file is checked the line shows "Uploaded ✓ — we're checking it".
- **7. Data.** None new in CP-01. Reads the checklist line (AG-7-15) and the document (AG-9-26). Writes a part, and the note saved on that file, through AG-09 (AG-9-69).
- **8. Access.** The signed-in client for their scope, or the no-login link (AG-9-7).
- **9. Events.** None new. The "Document received" and "Document needs replacing" emails are AG-12 rows (AG-15-57 field 9).
- **10. Safety.** The word comes from the stored status and is never worked out by the portal (AG-15-57 field 10). Person decides: staff decide Accepted or Needs replacing (AG16-76). Duplicate beats a miss: an unclear status shows "Needed".
- **11. Tests.**
  - Given a Needed request, when Client B uploads, then he sees "Uploaded ✓ — we're checking it" and, after a clean scan, "Received".
  - Given Client C marks Client A's certificate Needs replacing with the reason "photo is blurred", then Client A sees "Needs replacing" and that reason, and an upload button.
  - Given an Accepted document, when Client B uploads another file, then it is added as a part and the word stays "Accepted".
  - Failure: given an infected file, then Client B sees the plain message to upload again and never the word "Quarantined".
  - Failure: given the scanner is down, then the line stays "Uploaded ✓ — we're checking it" and Client B is not asked to upload again.
  - Given a locked bank statement, then the component asks for the password before upload.
  - Given Client A uploads on the no-login page and types a note of 300 characters, then the note is saved on that file and Client C sees it in the "Review document" task; given 301 characters, then the extra character is refused with a plain message.
  - Given Client B uploads with a note, then no notification or email goes to staff.
  - AI OFF: identical.
- **12. Edge cases.** A request ends while the client is on the page: the line shows its last word and no upload. A hash-identical re-upload is kept and labelled for staff (AG-9-31). Clicks: 0 added.
- **13. Non-goals.** No new status. No renaming of the words per firm. No client replace or delete. No notification for a note.
- **14. Mode.** THIN SLICE.

#### CP-1-41 — Phone scan   Decision: AG19-D10, AG19-D49, AG16-92   Status: Not built (phone scan is not built)

- **1. Outcome.** On a phone the client photographs several pages and sends them as one clean PDF.
- **2. Why.** Many clients hold paper. Several loose photos of one document are hard for staff to use. A phone scan with automatic crop and straighten gives the firm one clear file.
- **3. Where.** The shared client upload component (AG-9-69 field 3), so it shows in every place the client uploads. The engine is AG-19 (AG-19-19). NEW here: where it shows.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client B opens his bank statement request on his phone. He taps **Scan with camera**, photographs four pages, retakes page 3, and taps Done. One PDF uploads.
  1. **What it does (CP-1-41).** The client captures pages with the camera, retakes any page and assembles several pages into one document. Several pages become one PDF, cropped and straightened automatically (AG19-D10). The specification is AG-19's.
  2. **Where it shows.** In the portal Documents section, the questionnaire's document-request card, the no-login upload link, attachments to messages (CP-1-67) and the signed copy of a form in Review & sign (CP-1-117). It is one control in the shared component, so no screen adds its own.
  3. **Nothing else changes.** The scan goes through the same checks and the same "Uploaded ✓ — we're checking it" line as any file (CP-1-38).
- **6. States.** None of its own.
- **7. Data.** None. The result is one `DocumentPart` (AG-09).
- **8. Access.** As the upload it sits in.
- **9. Events.** None of its own.
- **10. Safety.** Person decides: the client takes and sends each photo. Nothing is sent until the client confirms.
- **11. Tests.**
  - Given Client B scans three pages, then one PDF of three pages uploads as one part.
  - Given Client B is on the no-login upload page on a phone, then the scan button shows there too.
  - Given Client B is on a computer, then the file picker shows and the camera button does not.
  - AI OFF: identical.
- **12. Edge cases.** The phone camera is blocked: the file picker still works. Clicks: removes sending several photos one by one.
- **13. Non-goals.** No editing of the scan after upload (staff use PDF Studio, AG-19).
- **14. Mode.** THIN SLICE.

#### CP-1-44 — The Documents section   Decision: AG07-D1, AG07-D29, AG16-88, SA1B-D175, CP1-D17(6), AG16-92   Status: Not built (documents are not built in ERv2; `src/features/client-portal/**` holds fixtures only)

- **1. Outcome.** The client opens one place that lists every document on their case with its status word, grouped the way the firm groups them, and can open any file of their own.
- **2. Why.** Clients ask "did you get my passport?". The Documents section answers it without a phone call. Grouping by the same 11 categories as the firm lets both sides say "the police certificate" and mean the same line.
- **3. Where.** The "Documents" section (CP-1-19). The checklist line is AG-07's (AG-7-15); the document is AG-09's. The group order is SA-1B-150. What the case shows and hides is CP-1-25. NEW: the client screen.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client B opens Documents. He sees his checklist under its categories: "Passport — Accepted", "Bank statement — Received", "Police certificate — Needed". He taps Passport and sees the file.
  1. **Current version (CP-1-44).** Each line resolves to its document's current version.
  2. **Grouped (CP-1-44).** The checklist is grouped by the 11 fixed categories, in the order of SA-1B-150.
  3. **What each line shows.** The document name in English (translation-ready, AG16-88; AG-9-12 rule 8), the status word of AG-15-57 and, where it applies, the due date, the firm's reason, and an upload button (CP-1-38). Not needed shows greyed.
  4. **Opening a file** uses CP-1-37 rule 4. The viewer shows only files in the client's scope.
  5. **Whose documents.** The client sees their own documents and the documents of the people on the case that CP-1-50 lets them see. For an adult marked private, the main client sees no documents (CP-1-50). A minor's documents show to the acting adult and to the other parent on the case.
  6. **Other documents you sent.** Files the client sent that staff kept as extras show under "Other documents you sent" (SA1B-D175; CP1-D17(6); CP-1-25). Extras the firm produced follow the case's "Show firm-produced documents" switch (CP-1-25).
  7. **A deleted or moved document** leaves the portal on the next read (AG-9-58; AG-9-71).
  8. **Several filings.** On a case with several filings the lines show under the right filing (AG07-D8(a); CP-1-25).
- **6. States.** The five words of AG-15-57 plus "Uploaded ✓ — we're checking it".
- **7. Data.** Reads `CaseDocument` (AG-7-15, C3.12) and the AG-09 document. Writes nothing.
- **8. Access.** The signed-in client, scoped on the server (CP-1-1).
- **9. Events.** None.
- **10. Safety.** Names and files are personal data and are never logged. Duplicate beats a miss: a line with an unclear status shows "Needed".
- **11. Tests.**
  - Given Client C accepts Client B's passport, then Documents shows "Passport — Accepted" under its category.
  - Given Client A is marked private, then Client B's Documents shows none of her lines.
  - Given staff delete a document, then it is gone from Documents on the next read.
  - Failure: given Client B opens a file outside his scope by its address, then it is refused.
  - AI OFF: identical.
- **12. Edge cases.** A category with no lines does not show. Clicks: 0 added.
- **13. Non-goals.** No client delete or rename. No per-firm category list.
- **14. Mode.** THIN SLICE.

## Chapter 5 — Questionnaire, Still needed, Review & sign

You build the client's side of the questionnaire: the family link and its tabs, an adult's own link, the code check, the wizard, "Still needed", and "Review & sign". The firm's side is AG-07 Chapter 13: sending and statuses (AG-7-113 – AG-7-115), the staff tab (AG-7-116), sending back (AG-7-119), the staff Still needed panel (AG-7-120) and the Review & sign records (AG-7-121). What is asked and each field's rules are SA-01B (SA-1B-1, SA-1B-130, SA-1B-132). The no-login door is AG-10-85. The pre-case questionnaire stays in AG-02 (SA1B-D87). The employer's questionnaire is AG-17 (CP-1-77).

#### CP-1-103 — The family link and its tabs (also CP-1-45, CP-1-50)   Decision: QD-1, QD-2, QD-5, QD-9, SA1B-D65, SA1B-D83, SA1B-D155, SA1B-D171(1), AG07-D8(a), AG16-92, CP1-D19, CP1-D21, CP1-D23(3), CP1-D23(4), SA1B-D187, SA1B-D188, SA1B-D211, AG07-D50, AG15-D6, CP1-D33   Status: Not built (the family link and the questionnaire screens are not built in ERv2; `src/features/client-portal/**` holds fixtures only)

- **1. Outcome.** The main client opens one link and answers for the whole family, one tab per person, one question at a time, and sees how far each person has got.
- **2. Why.** Families are one case. Separate invitations per person confuse clients and flood their inbox. One link, one tab per person and a clear "where am I" make a long form feel short. Many clients never sign in (AG16-92), so the link needs no login.
- **3. Where.** The link from the Welcome or the **Send** button (AG-7-114). The portal case view opens the same tabs. The staff view of the same tabs is AG-7-116. The questions come from the filing's pinned pack (SA-1B-1). NEW: the client screens.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client B opens his family link for C-2026-00012. It first shows "Still needed: 9 items", then three tabs: Client B, Client A, Client D (8). On Client B's tab he sees "Question 3 of 12" and one question. Client A's tab shows "Client A is answering this — 4 of 6 sections done".
  1. **One family link per case (CP-1-103).** It goes to the main client and needs no login (AG-10-85). It opens the Still needed list (CP-1-114) and one tab per person on the case. Each tab holds that person's questions for each of their filings, worked out from the filing's pinned pack version. A filing added later adds its questions to the same link. New rules published by ExpatReady add no question by themselves: a filing's questions move to newer rules only when staff press **Use newer rules** on it (AG-7-56; SA1B-D211, AG07-D50). The portal case view opens the same tabs (CP-1-3). The link says: "Anyone with this link sees the whole family's answers."
  2. **First open.** The first open on a device asks for the code of CP-1-131. Before the first question, the client consent screen shows, on the family link as in the portal (the firm may edit it or switch it off).
  3. **The wizard (CP-1-45).** Each tab is a step-by-step wizard with sections, progress, autosave per answer, resume at the same question, conditional questions, inline validation, inline uploads, review before submit and submit. Saving is CP-1-46. Submitting is CP-1-47.
  4. **One task per screen (CP1-D23(3)).** The wizard shows one question or one short group on a page, with "Question 3 of 12". **Back** keeps every answer. Every questionnaire page says "Please answer in English." (CP1-D21; CP-1-129). After submit the client sees a clear "Done" (CP1-D23(4); CP-1-124), for example "Done. We received your answers. Your firm will check them."
  5. **Who sees what (CP-1-50).** The main client sees each person's progress. The main client also sees another adult's answers, documents and forms, unless that adult is marked private. Sending that adult their own link marks them private (SA1B-D83; CP-1-104), and staff may also tick it (AG-7-107). While an adult is private, the main client sees only that adult's progress (QD-9). A minor's answers show to both parents on the case. A minor has no privacy tick.
  6. **The family section asks base links (SA1B-D155).** Where the questionnaire records family, the client answers only the base links: parent of, legal guardian of, spouse or partner, and sibling (only when the parents are not on file). Each is Yes, No or Not recorded. The system works out every other relationship. The client never types one. For example "Who is Client D's other parent?" offers a person on file, someone else, or not on this application. A Not recorded answer is allowed and is never guessed.
  7. **A person added later (SA1B-D171(1)).** The person gets a tab. The family link is sent again by staff. Other tabs and their answers are untouched.
  8. **Several filings (SA1B-D187).** A person's tab shows the questions of all their filings together, each fact asked once (CP-1-106 rule 9). A question that belongs to one filing shows under that filing's name, e.g. "For your work permit: job offer number". The client sees each filing's progress (AG07-D8(a)).
  9. **Portal switch off.** With the case's portal switch off, no questionnaire link goes out, neither the family link nor an adult's own link (CP-1-104), and staff fill the tabs (AG15-D6; AG-15-47 rule 2a; AG-7-118). Document requests, signing links, pay links and the Nudge still go, by email or the client's preferred channel (AG15-D6). Review & sign still goes too; its link then opens only Review & sign and the signing, never the questions (CP1-D33(1)). The tab shows "Staff to fill" on the staff side only (SA1B-D171(3)).
  10. **Listed relatives (SA1B-D188).** A relative the forms must list but who is not applying (e.g. Client B's son Arjun, 22, not coming to Canada) has no tab. Their details are one card in the tab of the person who lists them: "Your children: Client D ✓ · Add a child". The card asks only what the forms need (e.g. date of birth, place of birth, address, "Coming to Canada?"). If another tab lists the same relative, it shows the card read-only, "answered by Client B". Home of the rule: SA-01B SA-1B-215 rule 13.
- **6. States.** Each filing's part of a tab has one of AG-7-115's seven statuses. The client words are in C2.6.B.
- **7. Data.** Reads `QuestionnaireAssignment` (AG-07 C3.20) per person per filing and the case's family link token (`Case.familyLinkTokenRef`, AG-07 C3.3). Writes answers through CP-1-46.
- **8. Access.** The link and its code check (CP-1-131). A signed-in portal client opens the same tabs in the portal and skips the code. No staff key.
- **9. Events.** `sqr.submitted` on submit (AG-7-115 field 9). No staff notification (AG07-D6).
- **10. Safety.** Person decides: the client answers; staff confirm (AG16-76). Duplicate beats a miss: a tab never loses an answer.
- **11. Tests.**
  - Given case C-2026-00012 with Client B, Client A and Client D, when Client B opens his family link, then he enters the code once, sees Still needed and three tabs, and the page asks "Please answer in English.".
  - Given Client A has been sent her own link, which marks her private, then Client B's link shows "Client A is answering this — 4 of 6 sections done" and none of her answers.
  - Given Client D is a minor, then both parents on the case see her answers.
  - Given Client C adds Arjun to the case after the link was sent, then Arjun has a tab after Client C sends the family link again, and Client B's answers are unchanged.
  - Given Client B presses Back, then every answer on the page he left is still there.
  - Given the client answers "Not recorded" for a sibling link, then the answer saves and no relationship is guessed.
  - AI OFF: identical.
  - Failure: given a wrong code, then the tab does not open and no answer is shown; given a stopped link, then "Please contact Maple Immigration" shows with no renewal button and no code is sent.
- **12. Edge cases.** Client B forwards the link: the other person's device is asked for a code that goes to Client B (CP-1-131). Client A has not been sent her own link yet: her tab is open to Client B. Clicks: removes one invitation per person.
- **13. Non-goals.** No login for family members in Release 1 (CP1-D9). No second language in Release 1 (AG16-88).
- **14. Mode.** HARDEN (PII, public link).

#### CP-1-104 — An adult's own link and a child's tab (also CP-1-105)   Decision: QD-20, QD-21, SA1B-D83, SA1B-D157, SA1B-D173, AG07-D23, CP1-D9, CP1-D13, CP1-D17(2), CP1-D17(3), CP1-D19, CP1-D24   Status: Not built (not built in ERv2)

- **1. Outcome.** Another adult on the case can answer their own part privately. A child's part is answered by the adult who acts for the child, and nothing is ever sent to a child.
- **2. Why.** Client A may not want Client B to read her answers. An eight-year-old has no email and cannot answer. Both need a clear rule so the right person sees and edits the right tab. A second parent still needs to see what was said for the child, with no second login (CP1-D9).
- **3. Where.** The **Send to <name>** button on another adult's tab, and the staff button of the same name (AG-7-114). The child rules are SA-1B-75 and SA1B-D173. NEW: the client screens.
- **4. Engine.** Rules. Doer: none (sending goes through AG-10 and AG-12). No AI step. AI OFF: identical.
- **5. Rules.** Example: Client B presses **Send to Client A** on her tab. Client C already holds Client A's email, so Client A gets her own link at that address. She enters the code, fills her tab and Client B now sees "Client A is answering this — 4 of 6 sections done" and no answers. Client B answers Client D's tab himself, as her acting adult. Client A, on her own link, sees Client D's tab read-only.
  1. **Filling another adult's tab (CP-1-104).** The main client may fill another adult's tab on the family link, until that adult is sent their own link.
  2. **Send to <name> (CP-1-104).** Staff, or the main client from the family link (already behind the code check, CP-1-131), may send an adult their own part. The send goes to the contact on file for that adult, by email or by WhatsApp through an approved template (SA1B-D157). Staff see that it was sent. The contact rules (CP1-D24):
     - **Contact on file.** When the adult has an email or WhatsApp number on file, the link goes there. The main client cannot change it.
     - **No contact on file.** The main client adds one in the dialog. It is saved on the adult's record as "Added by <main client> on <date>" (for example, "Added by Client B on 17 Nov 2026"), and staff see who added it.
     - **Never replaces.** A contact the main client types never replaces one that staff hold.
     - **Own address refused.** If the main client types their own email or number, the dialog says "That's your own email. Enter <name>'s." (for example, "Enter Client A's.") and sends nothing.
  3. **What the own link opens.** Only that adult's tab, the household questions read-only, and that adult's own Still needed items. It is not a portal login (CP1-D9).
  4. **The code check.** The own link asks for a code on first open, on the channel the link went on (CP-1-131; CP1-D17(2)).
  5. **Privacy and locking.** Sending marks the adult private (SA1B-D83). The tab is then locked for the main client, who sees only that adult's progress (CP-1-50). The private mark, not the sending, decides what the main client sees. Staff may take the tab back, or resend it. The main client may resend a reminder by hand.
  6. **Take back.** When staff press **Take back**, the own link stops and the tab returns to the family link (CP1-D13(3)).
  7. **Nothing is sent to a person under 18 (CP-1-105).** **Send to** is never offered for a person under 18. The child's tab is edited only on the link the acting adult holds: the family link when the acting adult is the main client, otherwise the acting adult's own link (SA1B-D173; SA1B-D174; CP1-D17(3)). The other parent on the case sees it read-only on their own link. There is no second parent login (CP1-D9).
  8. **A minor co-signs only where the form line says so** *(changed 25 Nov — SA1B-D173(3))*. Each form line in the pack states who signs for a minor and whether the minor co-signs from 14 (for example the citizenship forms). Where the line says the minor co-signs from 14, a minor aged 14 or older co-signs by hand on the paper form, through the acting adult. Where it does not, the acting adult signs alone. The portal does not ask the child to sign.
  9. **A child who turns 18.** When an age check finds it, staff decide whether to offer **Send to** (SA-1B-75 rule 6). The portal offers nothing by itself.
  10. **No email or WhatsApp.** If staff find a person with neither, **Send** is greyed with "No email or WhatsApp — add one to send the link", and **Copy link** stays available (SA1B-D157; AG-7-114). For the main client, the **Send to** dialog asks for one contact only when none is on file (rule 2).
- **6. States.** Own link: not sent → sent (adult private, tab locked for the main client) → taken back (tab on the family link). The tab's own statuses are AG-7-115's.
- **7. Data.** On `QuestionnaireAssignment` (AG-07 C3.20): `ownLink`, `ownLinkSentBy`, `ownLinkTokenRef`, the person's contact. When the main client adds a contact (rule 2), the record also keeps who added it and the date, shown to staff as "Added by <main client> on <date>". The privacy tick is AG-07's (AG-7-107).
- **8. Access.** Staff: `agent/sqr:assign`. The main client needs no key; the link and its code check are the authority.
- **9. Events.** Audit "sent to Client A" with who sent it (AG-7-114 field 9). No staff notification.
- **10. Safety.** Person decides: staff or the main client choose who gets their own link (AG16-76). A person under 18 never receives a message. Links and contacts are never logged. A typed contact never overwrites a staff-held one, so the main client cannot redirect another adult's link.
- **11. Tests.**
  - Given Client B sends Client A her part by email, then Client A enters a code on first open, sees only her tab, and Client B sees only "Client A is answering this — 4 of 6 sections done".
  - Given Client A has only a WhatsApp number, then the link goes by WhatsApp and the code goes by WhatsApp.
  - Given Client C holds priya.sharma@mail.example, when Client B presses **Send to Client A**, then the link goes to that address, the dialog has no field to change it, and nothing Client B types replaces it.
  - Given Client A has no email or WhatsApp on file, when Client B enters hers and sends, then the link goes there, Client A's record shows "Added by Client B on <date>", and Client C sees it.
  - Failure: given Client B types his own email in Client A's **Send to** dialog, then it shows "That's your own email. Enter Client A's." and nothing is sent.
  - Given Client C presses **Take back**, then Client A's own link stops and her tab is back on the family link.
  - Given Client D is 8, then **Send to** is not offered on her tab; Client B answers it and Client A sees it read-only on her own link.
  - Given Client D is 15 and the form line says the minor co-signs from 14, then the paper form carries her hand signature through Client B; the portal asks her for nothing. Given Client D is 15 and the form line does not say so, then Client B signs alone.
  - Failure: given a person with neither email nor WhatsApp, then **Send** is greyed and **Copy link** works.
  - AI OFF: identical.
- **12. Edge cases.** The main client enters a contact for an adult who has none, and staff later add a different one → the staff contact is used from then on; the earlier "Added by" note stays in the history. An adult never enters the code: the tab stays locked for the main client; staff may take it back or resend (CP1-D13). Clicks: adds 1 per adult who answers separately.
- **13. Non-goals.** No portal login for family members in Release 1 (CP1-D9). No message to a child.
- **14. Mode.** HARDEN (privacy, security).

#### CP-1-110 — Link life and the code check (also CP-1-131)   Decision: CP1-D12, CP1-D13, CP1-D19, CP1-D17(2), CP1-D25, AG16-92, AG16-76, Rule 9   Status: Not built (no no-login endpoint is built in ERv2)

- **1. Outcome.** A questionnaire link works for 30 days after the last send, cannot be guessed, and shows personal answers only after a code sent to the person it was meant for.
- **2. Why.** The link is a key to personal data and clients forward emails. A code once per device stops a forwarded link from opening anything, with no password and no setting (Rule 9). A 30-day life that every send extends keeps a questionnaire that runs for weeks open without work for the firm.
- **3. Where.** Every questionnaire link: the family link, an adult's own link and Review & sign (CP-1-117). The link record and the sending are AG-10-85 and AG-7-114. Upload, signing and pay links are not covered here. NEW: the client side.
- **4. Engine.** Rules. Doer: Mailer and Messenger send the code (AG-10). No AI step. AI OFF: identical.
- **5. Rules.** Example: Client C sends Client B's family link on 2 Nov. Client B's reminder on 20 Nov carries the same link, which now works until 20 Dec. Client B's 2 Nov email still works. Client B forwards the email to his cousin. The cousin's device asks for a code, which goes to Client B, so the cousin sees nothing.
  1. **One link per person per case (CP1-D13(1)).** There is one family link for the main client and one own link per adult. Each link is unguessable (CP-1-110).
  2. **Thirty days from each send (CP-1-110; CP1-D12; CP1-D13(2)).** A link works for 30 days from when it is sent. There is no firm setting. Every send sends the same link and moves its end to 30 days after that send. A send is a reminder, **Resend**, "Changes requested" or "Send for review & sign". Every answer is kept.
  3. **A new link only in two cases (CP1-D13(3)).** A new link is made, and the old one stops, only when staff change the person's email or phone, or press **Take back**.
  4. **Case close stops every link (CP1-D13(4)).**
  5. **An expired link can be renewed by the client (CP1-D25).** The expired page shows no case data and one button, "Email me a new link". It resends the same link, renewed for 30 days, to the contact on file that the link went to; the client never types an address. The send goes through AG-10's send path and its consent gate. The case timeline shows "Questionnaire link renewed at the client's request". Nobody is notified. The button is rate-limited, and the code check still applies on a new device (rule 6). Example: Client A's own link of 2 Nov has expired; on 5 Dec she presses the button and carries on a minute later. Nothing is sent, and the page shows "Please contact <firm>", when the case is closed, the link was taken back or the person's contact changed. A stopped link (Take back, changed contact, case close) never offers the button.
  6. **The code check (CP-1-131; CP1-D19).** The first open of a questionnaire link on a device sends a 6-digit code to the email or WhatsApp that the link went to. When the link went on both, the person picks which of the two gets the code. WhatsApp uses an approved authentication template. The code works for 10 minutes. The client can ask for a new code at any time, and a new code cancels the old one. Wrong codes are limited: after the limit the code stops and the person asks for a new one. The limit is a security constant set by the backend lead, with no firm setting (as AG15-D8).
  7. **The device is remembered** for the link's life. A client signed in to the portal skips the code.
  8. **Other links do not change.** Upload, signing and pay links show no stored answers and ask for no code (CP1-D19(4); AG-10-85).
  9. **Public endpoint protections.** The questionnaire link endpoints enforce per-address and per-link rate limits, size limits on what is sent, bot mitigation and server-side schema validation. They resolve link, then case, then `firm_id`, and nothing else. Nothing is saved on a failed check.
- **6. States.** Link: active (end date moves on each send) → stopped (Take back, a changed email or phone, or case close) or expired; expired → active again when the client renews it (rule 5). Device: not checked → remembered.
- **7. Data.** One link record per person per case, owned by AG-10-85. Its end date moves on every send. The code is a short-lived secret and is never stored in clear or logged.
- **8. Access.** The link and its code are the authority. No permission key.
- **9. Events.** Audit "link sent", "code sent", "link opened on a new device", with no code or answer value.
- **10. Safety.** The code and a renewed link go to the contact on file, never to an address typed on the link page. Rate limits cap code requests. Person decides: only staff end a link early (AG16-76).
- **11. Tests.**
  - Given the 2 Nov send and a 20 Nov reminder, then the link works until 20 Dec and the 2 Nov email opens the same link.
  - Given a cousin opens the forwarded link, then the code goes to Client B and the cousin sees no data.
  - Given Client B asks for a second code, then the first code stops working.
  - Given a code is 11 minutes old, then it is refused and Client B asks for a new one.
  - Given a WhatsApp link, then the code goes by WhatsApp.
  - Given Client C changes Client A's email, then her old link stops and a new link is made; nothing is sent until staff send it.
  - Given the case closes, then every link shows "Please contact Maple Immigration" and offers no renewal.
  - Given Client A's own link of 2 Nov has expired, when she presses "Email me a new link" on 5 Dec, then the same link is sent to her contact on file and works until 4 Jan, the timeline reads "Questionnaire link renewed at the client's request", and nobody is notified.
  - Failure: given an expired link whose person's contact was changed, or whose link was taken back, when the client opens it, then nothing is sent and the page shows "Please contact <firm>".
  - Given a client presses "Email me a new link" more often than the rate limit allows, then no further email is sent.
  - Failure: given a link opened with a changed token, then nothing is shown and nothing is saved.
  - AI OFF: identical.
- **12. Edge cases.** A signed-in portal client opens a link: the code is skipped and the matching tab opens in the portal. Clicks: 1 more at first open on each device.
- **13. Non-goals.** No firm setting for link life. No code for upload, signing or pay links. No address typed by the client on renewal. No notification to staff for a renewal.
- **14. Mode.** HARDEN (security).

#### CP-1-46 — Saving answers safely (also CP-1-109, CP-1-111)   Decision: QD-2, CP1-D23(8), SA1B-D92, AG16-92, SA1B-D241   Status: Not built (not built in ERv2)

- **1. Outcome.** Each answer saves as the client goes, is checked on the server, and is never lost or silently overwritten.
- **2. Why.** A long questionnaire is done in many sittings on many devices. A lost answer makes a client give up. A silent overwrite makes the firm file the wrong fact.
- **3. Where.** The wizard (CP-1-103). The rules for conditions are the pack's (SA-1B-111, SA-1B-194). The conflict rule is SA-1B-264. NEW: the client screens.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client B picks "married", then "single", then "married". The spouse answers come back. While he is "single" they are hidden and not used.
  1. **Autosave per answer.** An answer saves when the client leaves it. The client can close the page and resume at the same question.
  2. **Server check (CP-1-46).** Every answer is checked against its schema on the server. An invalid answer is not saved and the client sees what to fix in plain words (CP-1-126).
  3. **Conditions (CP-1-109).** Conditions from the pack are evaluated live in the wizard and again on the server at save and submit, in one pass in question order. The server result wins. A question hidden by a condition is not required and is not recorded as a fact. Its earlier answer is kept but fills nothing while the question is hidden: no form and no check uses it (SA-01B SA-1B-261 rule 1). It shows again if the question comes back. A question, a document line or a form line whose condition reads a hidden question is hidden too, unless another part of its condition still holds (SA1B-D241(1); SA-01B SA-1B-14 rule 4a).
  4. **Two devices or two people (CP-1-111).** A save that read an older revision of an answer is refused with "This answer changed — reload to see the latest". The conflict follows SA-1B-264. A sent tab is locked for the main client (CP-1-104), so two people never edit the same tab.
  5. **Typed answers are never lost (CP1-D23(8)).** A refused or failed save keeps the typed text on the screen.
- **6. States.** Answer: saved → replaced by a later save. The tab's status moves to IN_PROGRESS at the first saved answer (AG-7-115 rule 2).
- **7. Data.** Writes answers through AG-07 (facts recorded once per scope, SA-1B-130). Each carries a revision. `firm_id` on every row.
- **8. Access.** The link and its code check, or the portal session. Scope is the link's tab.
- **9. Events.** Audit on first save. No answer value is logged.
- **10. Safety.** Schema validation on the server for all input (CP-1-46). Duplicate beats a miss: a hidden answer is kept.
- **11. Tests.**
  - Given Client B types a date of birth in the future, then the server refuses it and he sees a plain message.
  - Given Client B's phone and laptop both open on one answer, when the laptop saves first, then the phone's save is refused with "This answer changed — reload to see the latest" and his typed text stays.
  - Given Client B changes "married" to "single", then the spouse answers are kept and fill no form; changing back brings them back.
  - Given Client B closes the page at Question 5, then reopening shows Question 5.
  - AI OFF: identical.
- **12. Edge cases.** A save with no connection: the page says it could not save and keeps the text. Clicks: 0 added.
- **13. Non-goals.** No staff-side editing here (AG-7-118).
- **14. Mode.** HARDEN (schema).

#### CP-1-47 — Submit with gaps and changes requested (also CP-1-48)   Decision: QD-9, QD-21, AG07-D6, CP1-D23(4), SA1B-D171(1), SA1B-D211, AG07-D50   Status: Not built (not built in ERv2)

- **1. Outcome.** A client can submit a tab even with answers missing, sees exactly what is left, and can answer a sent-back question without redoing the rest.
- **2. Why.** Clients often do not have every detail. A form that refuses to submit stops the whole case. Letting them submit and answer later keeps work moving, and staff still see every gap (QD-9).
- **3. Where.** The tab's review page and submit (CP-1-103). The status is AG-7-115. Sending back is AG-7-119. NEW: the client screens and words.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client B submits his tab on Sat 7 Nov with two answers missing. The page lists the two gaps. His answers lock and the two gaps go to Still needed. On Mon 9 Nov Client C sends back "work history". Client B opens it, sees only that question with Client C's note, answers and submits again.
  1. **Review and submit (CP-1-47).** Submit runs the completeness check over the live conditions and lists the gaps. It allows submit with gaps. There is no firm setting.
  2. **After submit.** The answered questions lock to a read-only view. Each missing answer goes straight onto Still needed (CP-1-114) and can be answered there without opening the rest. An answer added later keeps the status "Submitted" (AG-7-115 rule 3). Staff can still edit every answer.
  3. **A clear "Done" (CP1-D23(4)).** After submit the client sees "Done" and what happens next, for example "Done. We received your answers. Your firm will check them."
  4. **Changes requested (CP-1-48).** When staff send questions back, only those questions re-open, highlighted, each with the firm's note. Re-submit locks the tab again. A change after the officer confirmed the person is possible only through a send-back (AG-7-115 rule 7). New questions added after confirmation open the same way, with the note "New questions for your application" (AG-7-115 rule 10).
  5. **The client words.** What the client reads for each of AG-7-115's seven statuses, for a tab done by staff (CP-1-33), for a tab sent to another adult (CP-1-50) and for an expired link (CP-1-110) is in one list: C2.6.B, "Questionnaire" (CP-BR-17).
  6. **An unanswered "Still true?"** does not block submit (CP-1-106).
- **6. States.** AG-7-115's seven statuses (its rules 1 – 10). The client's words for them are in C2.6.B.
- **7. Data.** Reads and writes `QuestionnaireAssignment.status` and the answers through AG-07.
- **8. Access.** The link and its code check, or the portal session.
- **9. Events.** `sqr.submitted` (AG-7-115 field 9). No staff notification (AG07-D6).
- **10. Safety.** Person decides: the client submits; staff confirm (AG16-76). A status shows and never blocks (Rule 7).
- **11. Tests.**
  - Given Client B submits with two required answers missing, then his tab reads "Submitted", the two answers are on Still needed and nothing else can be edited.
  - Given Client C sends one question back, then only that question opens, with Client C's note; after Client B submits, the tab reads "Submitted again".
  - Given Client B's tab is confirmed and staff press **Use newer rules** on his filing (AG-7-56), when the newer rules hold new questions, then only those open, with "New questions for your application", and no message is sent by itself. Given newer rules are published and staff press nothing, then his tab does not change (SA1B-D211, AG07-D50).
  - Failure: given Client B opens a locked answer, then it is read-only.
  - AI OFF: identical.
- **12. Edge cases.** The client submits while staff edit another answer: both are kept (CP-1-46). Clicks: 0 added.
- **13. Non-goals.** No firm setting for submit with gaps. No staff notification on submit.
- **14. Mode.** HARDEN (schema, worker events).

#### CP-1-106 — Asked once, pre-filled, upload first (also CP-1-107, CP-1-108)   Decision: QD-1, QD-11, SA1B-D92, SA1B-D163, SA1B-D187, SA1B-D191, SA1B-D212, SA1B-D216, SA1B-D230, AG16-20, AG16-31, AG16-76, AG09-D24   Status: Not built (not built in ERv2)

- **1. Outcome.** A client is asked each thing once. Facts the firm already holds come pre-filled, and a document can fill in the answers for them.
- **2. Why.** Asking Client A for the marriage date Client B already gave, or re-typing a passport that is in the picture, wastes time and breeds typing mistakes. A returning client expects the firm to remember them.
- **3. Where.** The questionnaire wizard (CP-1-103). The scope of each field is SA-1B-130 and SA-1B-75. "Still true?" is SA-1B-132 and SA-1B-266. Reading documents is SA-1B-34 and SA-1B-153. NEW: the client screens.
- **4. Engine.** Rules, and the Reader on uploads. The Reader proposes; it never decides (AG16-31). AI OFF: the Reader is off and the fields are asked as normal.
- **5. Rules.** Example: Client B answers the marriage date once. Client A's tab shows it read-only, and her current address shows "Same as Client B". On Client B's second case, his date of birth is not asked and his address shows "14 Elm St, Toronto — Still true?".
  1. **Household facts are asked once (CP-1-106).** A question whose field has the Household scope is asked once on the family link and shows read-only on the other adult's tab. The current home address offers a live "Same as <main client>" until the person edits it. A past address offers a one-time "Copy from <name>". The trip also offers "Same as <name>", linked until edited: the visit's from and to dates, its purpose and the Canada contact (SA1B-D191; SA-01B SA-1B-10 rule 6). No other answer syncs.
  2. **Identity facts (CP-1-107).** For a person the firm already holds facts about, an Identity field is pre-filled and not asked. A person's facts never cross firms.
  3. **"Still true?" (CP-1-107).** A Changeable field shows pre-filled with "Still true? Add anything new" and two actions. **Yes, still true** records the confirmation date. **Change it** records a new value and the old one stays in history. A Filing-scope field is asked again on a new filing. The client words are "Still true?", "Confirmed" and "Changed". An unanswered "Still true?" does not block submit. It is listed again in the person's Review & sign under "From your last application: check these", where **All correct** confirms it (CP-1-117 rule 3a; SA-1B-266 rule 5; SA1B-D230).
  4. **Upload first (CP-1-108).** A tab starts with an upload prompt for each requested document type that supplies questionnaire fields, for example "Upload your passport — we'll fill these in for you". The upload uses the shared component (CP-1-38).
  5. **With reading on.** "Reading on" means the firm's Owner has the AI switch on (AG16-20). The Reader is on every plan (SA1B-D163). While a readable document exists, the fields it supplies are hidden. At upload the client confirms or types the document's issue and expiry dates, pre-filled by the Reader. The client is not asked to confirm any other value read from a document. Staff confirm every value, the two dates included (SA-1B-263; SA1B-D216(4)): the dates on the document's line or when they accept the document (SA-1B-153 rule 3; AG09-D24(4)).
  6. **With reading off.** If the Owner's AI switch is off, the provider is down, or the document is missing, unreadable or still being read, the fields are asked as normal, and the client types the issue and expiry dates. This holds for an identity document that no machine can read too, so nothing waits for staff (AG09-D24(2)). The words "we'll fill these in for you" show only while reading is on.
  7. **A field the officer already filled** shows pre-filled and is not asked.
  8. **A checked value stays (QD-11).** If the client types a value that differs from one the firm already checked against a document, the checked value stays in use. The typed value goes to the firm's To-review list and is never used silently (AG-7-117). The client never sees this.
  9. **Once across filings (SA1B-D187).** This holds within one case (SA1B-D212). A person on two filings of the case is asked each personal question once in their tab; the answer fills both filings. If the two filings sit on different versions, the newest wording is asked. A new case reuses the person's earlier answers as rules 2 and 3 say. A question about another person (e.g. the spouse's date of birth on Client B's form) is asked in that person's tab only, never in Client B's. Home of the rule: SA-01B SA-1B-215 rule 12.
- **6. States.** "Still true?": Carried → Confirmed (by **Yes, still true**, or by **All correct** at Review & sign), or Changed, or Unconfirmed (SA-1B-266).
- **7. Data.** Reads facts and scope from SA-01B and AG-07. Writes answers through CP-1-46. Facts are recorded once per scope (SA-1B-130).
- **8. Access.** As the tab (CP-1-103).
- **9. Events.** Audit on "Still true?" confirmation and on a changed value. No answer value is logged.
- **10. Safety.** AI reads, rules check, a person confirms (AG16-33). Facts never cross firms. Person decides: staff confirm every value read from a document, and the dates the client confirmed or typed are no exception (SA-1B-153 rule 3; SA1B-D216(4)).
- **11. Tests.**
  - Given Client B answers the marriage date, then Client A's tab shows it read-only.
  - Given a returning Client B, then his date of birth is not asked and his address shows "Still true?"; after **Yes, still true** the confirmation date is recorded.
  - Given reading is on and Client B uploads a readable passport, then name and number are hidden and he confirms the expiry date; staff still confirm that date after him (SA1B-D216(4)).
  - Given the Owner's AI switch is off, then the passport fields are asked as normal and Client B types the expiry date.
  - Given reading is on and Client B uploads a passport that no machine can read, then the passport fields are asked as normal. (AG09-D24(2))
  - Given Client B types a passport number that differs from the checked one, then the checked number stays and the typed one is on the To-review list.
  - AI OFF: fields asked as normal; same IDs.
- **12. Edge cases.** The reading is still running when Client B reaches the section: the questions show; a later proposal that differs is a conflict for staff, never for the client (SA-1B-264). Clicks: removes retyping passport fields.
- **13. Non-goals.** No client confirmation of values read from documents (other than the dates). No sync between people beyond the cases in rule 1.
- **14. Mode.** HARDEN (PII, AI proposals).

#### CP-1-112 — Copy list, family members, answers by staff, language (also CP-1-113, CP-1-51, CP-1-49)   Decision: QD-2, X-2, AG07-D20(h), AG16-44, AG16-88, CP1-D21, CC-7, CC-8, DUP-9   Status: Not built (not built in ERv2)

- **1. Outcome.** The main client can name people to copy on case emails, can add a family member without seeing anyone else's details, sees which answers the firm typed, and answers in English.
- **2. Why.** A client's cousin or employer often needs the same emails, and a family member may already be on file. The client must never learn who else is on file. Staff entries must be honest about who made them. Release 1 offers English only, so a language switch would offer one choice.
- **3. Where.** The main client's tab and the family-member step of the wizard (CP-1-103). The copy list rules are AG-07 (AG-7-97) and AG-10-89. The duplicate check is AG-7-107.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client B's tab asks "Anyone you'd like us to copy on emails about your case?" He adds Client F Shah, a friend, with her email. When he adds Client D, the step lists "Client A" by name and "Add a new person". He picks "Add a new person".
  1. **The copy question (CP-1-112).** "Anyone you'd like us to copy on emails about your case?" asks name, email and relationship. It shows only on the main client's tab, never on another person's tab and never to a minor. Skipping means nobody and does not count toward completeness. A returning client sees the entries from their last submitted answer. Nothing is copied before submit. What a submitted answer writes is AG-7-97's. The client never sees whether a typed email matched someone on file.
  2. **Adding a family member (CP-1-113).** The wizard lists the family members already linked to the main client by name only, plus "Add a new person". Picking a name links that person. "Add a new person" creates a new person. The client never sees a duplicate match or another person's details. The "Possible duplicate?" check and the staff decision are AG-07's (AG-7-107).
  3. **Answers entered by staff (CP-1-51).** An answer that staff entered on the client's behalf shows "Entered by your firm". In Review & sign it shows at the top (CP-1-117 rule 3).
  4. **Language (CP-1-49).** Release 1 offers English only, so the wizard has no language switch. Every page says "Please answer in English." (CP-1-129). Names are English and translation-ready (AG16-88). The profile setting stays and offers English (CP-1-73).
- **6. States.** None of its own.
- **7. Data.** Reads and writes through AG-07 (copy list, `CaseCopy`; person links).
- **8. Access.** The main client's tab only for rule 1.
- **9. Events.** None of its own. Audit as AG-07's.
- **10. Safety.** No duplicate or other person's data is ever shown to the client (X-2). Person decides: staff decide on a possible duplicate (AG16-44).
- **11. Tests.**
  - Given Client B adds Client F Shah to the copy question and submits, then she is on the case's copy list from submit and not before.
  - Given Client B skips the question, then nobody is copied and completeness is unchanged.
  - Given Client A is on file and Client B adds Client D, then Client A's name is offered and no match or detail is shown.
  - Given Client C typed an answer on the call, then Client B's tab shows "Entered by your firm".
  - Given Client A's tab, then the copy question does not show.
  - AI OFF: identical.
- **12. Edge cases.** A returning client changes a copy entry: the new list is used from the next submit. Clicks: 0 added.
- **13. Non-goals.** No language list in Release 1. No client view of matches.
- **14. Mode.** HARDEN (PII).

#### CP-1-114 — Still needed (also CP-1-115, CP-1-116)   Decision: QD-5, QD-9, SA1B-D83, SA1B-D173, SA1B-D174, AG15-D5, AG16-42, AG16-60, AG16-76, AG16-92, AG18-D9   Status: Not built (not built in ERv2)

- **1. Outcome.** The client opens one list of everything still open for them on the case. Done items leave it at once.
- **2. Why.** Clients get separate emails for answers, documents and signatures and lose track of what is left. One short list on one link is easier than a chain of "please also send…" emails.
- **3. Where.** The first screen of the family link, an own link and the portal case view. The staff view is AG-7-120. Each item is a work item (AG-15-18). NEW: the client screen.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client A's own link shows "Still needed: 3". They are "Language test result (upload)", "Work history: your adviser asks, please add the month you started" and "Sign IMM 5476". She uploads the result and the list shows 2. Client B's family link shows "Client A: 2 still needed".
  1. **What it lists (CP-1-114).** Missing answers (including those left after a submit with gaps), missing documents, sent-back questions, forms still to sign, a tab not yet submitted, and a Review & sign not yet answered. It lists only what is open.
  2. **Each item** shows the firm's note where staff wrote one, and opens the place to do it. A done item leaves at once. The list is worked out from existing statuses (AG-15-18; AG-07 Chapter 13) and is not stored. When nothing is open it reads "Nothing needed from you right now."
  3. **"Can't send this?"** A requested document the client answered with it shows that answer on its item as small muted text, and the item stays on the list (AG-9-73).
  4. **Payments are not Still needed items (AG15-D5).** They show in To do (CP-1-30).
  5. **Private adults (CP-1-115).** For an adult marked private (sending marks it, SA1B-D83, or staff tick it), the main client's list shows only a count for that adult, "Client A: 3 still needed". It never shows the items. An own link shows only that adult's items. A minor's items show to the parents on the case (SA1B-D173).
  6. **No reminder of its own (CP-1-116).** CP-01 sends nothing. Reminders come only from the firm's own rows on the Automatic messages page (AG-12; upload reminders from the Missing-document chase). Each reminder lists only what is still missing when it is sent and carries the no-login link (AG-10-85).
  7. **Who gets the reminder (SA1B-D174).** The reminder for a tab goes to whoever holds the link for that tab. An adult with their own link gets reminders with their own link. The main client's reminder covers only the tabs on the family link. A child's tab is reminded to the acting adult.
  8. **A "Not started" client gets no reminder (AG18-D9).** The manual Nudge (AG-15-32) also lists open payments, to the person billed.
- **6. States.** Each item follows its owner's states. The list adds none.
- **7. Data.** Reads `ClientWorkItem`, `CaseDocument`, `QuestionnaireAssignment` and `ReviewAndSign`. Writes nothing.
- **8. Access.** The link and its code check (CP-1-131) or the portal session.
- **9. Events.** None. Reminders are AG-12's.
- **10. Safety.** Quiet by default (AG16-42). A private adult's items are never shown to the main client. Duplicate beats a miss on the staff side: the staff panel shows every ask (AG16-60).
- **11. Tests.**
  - Given Client A has three open items, when she uploads the language test, then her list shows two.
  - Given Client A is private, then Client B's link shows "Client A: 2 still needed" and nothing else about them.
  - Given a firm reminder fires on day 7, then it lists only "Language test result" because Client A already signed IMM 5476, and it carries Client A's own link.
  - Given nothing is open, then the list reads "Nothing needed from you right now.".
  - Given Client A answered "Can't send this?" for the police certificate, then the item stays with the muted answer.
  - AI OFF: identical.
  - Failure: given Client A is marked private, when the family link asks the server for her items by id, then only the count comes back.
- **12. Edge cases.** A client who answers by replying with an attachment: the item leaves once filed (AG-09). Clicks: 0 added.
- **13. Non-goals.** No reminder from CP-01. No payments on this list. No reminder of done items.
- **14. Mode.** THIN SLICE.

#### CP-1-117 — Review & sign (also CP-1-118, CP-1-119, CP-1-120, CP-1-121, CP-1-122)   Decision: QD-5, QD-6, QD-7, QD-8, QD-21, SA1B-D125, SA1B-D168, SA1B-D173, SA1B-D90, AG05-D1, AG16-76, Rule 7, AG07-D46, AG07-D48, SA1B-D230, AG07-D59, AG15-D6, CP1-D33, SA1B-D207   Status: Not built (not built in ERv2)

- **1. Outcome.** Before filing, each adult reads a plain summary of their own facts, says "All correct" or "Something's wrong", and signs their forms in the same sitting.
- **2. Why.** A client should not sign a form whose values they never saw. A record of exactly what each person confirmed protects the firm. A phone-friendly sitting gets this done without a visit.
- **3. Where.** The link or the portal, after staff press **Send for review & sign** (AG-7-121). The signing page and evidence are AG-05's. The record is AG-7-121 (C3.21). NEW: the client screens.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client C sends Review & sign on Mon 16 Nov. Client B opens it on his phone and enters the code. At the top: "Entered or corrected by your firm: Ever refused a visa — Yes". He taps **All correct**, prints IMM 5257, signs it and uploads a photo of it from his phone. Client A taps **Something's wrong** and writes a note. She is not offered any signing.
  1. **Who and how (CP-1-117).** Each adult gets one Review & sign per case, covering their facts on all their filings. It opens from the no-login link (behind the code check, CP-1-131) or the portal, and is built for a phone (CP-1-88). For a minor, the acting adult gets it beside their own (SA1B-D173). With the case's portal switch off it still goes, like a signing link; its link then opens only Review & sign and the signing, never the questions (CP1-D33(1); AG15-D6).
  2. **The summary (CP-1-117).** A plain-language summary of the person's own facts and the shared household facts, grouped by topic ("About you", "Your family", "Your travel", "Your work"), with values in full and shared facts marked "shared with <name>" (QD-8). It is frozen when the adult opens it. Later changes do not alter what is on screen.
  3. **Corrections first (SA1B-D125).** At the top, one list of every value the firm entered or corrected, and every value another adult answered for them.
  3a. **From your last application (SA1B-D230).** Below the corrections, a group "From your last application: check these" lists every "Still true?" of this case for the person that is still open: not answered **Yes, still true** or **Change it**, and not ticked by the firm, e.g. "Address: 14 Elm St, Toronto". **All correct** confirms them all, with the date. **Something's wrong** confirms none. For a minor, the acting adult's **All correct** confirms the minor's group (rule 1). An empty group is not shown (AG-7-121 rule 3a; SA-1B-266 rule 5).
  4. **Two answers (CP-1-118).** **All correct**, or **Something's wrong**. Something's wrong asks for a note, "Tell your adviser what is wrong", and sends the flag and the note to the officer's To-review list. Neither answer changes a value by itself; **All correct** also records the confirmation of the earlier answers in rule 3a. After Something's wrong no signing is offered in that sitting (AG-7-121 rule 4).
  5. **Signing in the same sitting (CP-1-119).** After All correct the person sees only the forms that need their signature and are approved (AG-7-121 rules 3 – 5). A form not yet approved is not listed, nor is a form staff see as "Out of date" because a fact it read changed (AG-7-121 rule 5; AG07-D59). The exception is a form that the person was already asked to sign: rule 5a. A government form is printed, signed and uploaded: the person downloads the approved copy, prints it, signs and uploads it through the shared component (CP-1-38; phone scan, CP-1-41). The approved copy is the file staff approved, never a draft (AG-7-121 rule 5): the final PDF of a form approved in the form viewer (AG-7-109), the validated copy of any other barcode form (AG-7-126), the prepared copy of a form without barcodes (AG-7-125 rule 5), or the PDF staff filled by hand and uploaded for a form that has no map (AG-7-21 rule 14). It can be downloaded here whatever the case's "Show firm-produced documents" switch says, like any document sent for signature (AG-9-22 rule 7). A government form that does not open on a phone: Open — see Q46. A form that is filled in on a government website has no file, so it is never listed here and ExpatReady does not ask the client to sign it. In IRCC's permanent residence portal the principal applicant signs on the website (CP1-D33(3); SA1B-D207). Staff may also tick **Signed by client** (AG-7-21): the tick records a signed paper. It is not a declaration and not a signature made for the person (SA1B-D90). Only where the pack marks that form edition as accepting an electronic signature does the person sign on AG-05's page. Government forms never go through AG-05's signing button (AG-5-61 rule 6). The client words are "To sign", "Signed", "Signed copy received" (until the firm checks it) and then "Signed offline". Nobody signs or ticks a declaration for the person (SA1B-D90; CP-1-53).
  5a. **A form that changes after it was printed (CP1-D33(4)).** Staff may change a form that the person was already asked to sign, or correct a fact that it read. From the moment the form loses its approval or shows staff "Out of date", and until staff send the new one, the signing page shows at that form: "We are updating this form. Please don't use the copy you printed." The old copy can no longer be downloaded. When staff send the new form with **Send again** (rule 9), that email says that it replaces the old one. No extra email goes out.
  6. **Signer for a child (SA1B-D173).** The signer for a person under 18 is the acting adult. A child co-signs by hand on the paper form through the acting adult only where the pack's form line says the minor co-signs from 14 (CP-1-104; SA1B-D173(3)); otherwise the acting adult signs alone.
  7. **The record (CP-1-120).** Each answer is recorded with who, the time, the exact version of the facts shown, the channel and AG-05's consent evidence with the consent text version. The record is kept with the case and never edited. The channel values are AG-7-121 rule 6's. Its data home is AG-07.
  8. **Changes later (CP-1-121).** When a fact in a confirmed summary changes, other than by a staff entry, correction or Confirm & use, the confirmation becomes "confirmed an older version" (shown to staff). A change by the firm keeps "You confirmed on <date> ✓" (AG07-D46). A fact changed when staff press "Confirm & use" on a document is a change by the firm too (AG07-D48). The person sees "Your details changed since you confirmed. Please review again." when they next open it, with the changed facts marked. Nothing is re-sent by itself; staff decide (AG16-76). A correction is fixed once and reaches every form. No screen asks whether a change is for "this application only" or should "also update your record" (QD-10).
  9. **Send again (SA1B-D168).** When staff press **Send again**, the request opens on what is left. If the person's facts are unchanged and only a form was approved later, it opens on signing that form. If the facts changed, it opens on the review and then the signing.
  10. **The wording (CP-1-122).** The screen says: "This does not replace the government's own declaration; you will still sign that when your representative asks." It names no regulator (Rule 7). A lawyer or CICC adviser checks the wording before launch, the rule 3a group included (AG-7-121 rule 9). A missing confirmation is a warning for staff, never a block.
  11. **The client words (Review & sign).** "Review your details", "You confirmed on <date> ✓", "Sent to your adviser on <date>", the older-version line of rule 8, and the line of rule 5a.
- **6. States.** SENT → ALL_CORRECT or SOMETHING_WRONG; ALL_CORRECT + data changed other than by staff (a staff entry, correction or Confirm & use) → "confirmed an older version" (AG-7-121 field 6; AG07-D46, AG07-D48).
- **7. Data.** Writes `ReviewAndSign` (AG-07 C3.21) and its frozen `AnswerSnapshot`. Signing evidence is AG-05's.
- **8. Access.** The link and its code check, or the portal session. Staff: `agent/sqr:assign` (AG-7-121 field 8).
- **9. Events.** `review_and_sign.answered` (AG-7-121 field 9). No values and no note text in the event. No staff notification.
- **10. Safety.** ExpatReady never signs or ticks a declaration for a person (SA1B-D90). Person decides: the client confirms and signs; staff decide when to send again (AG16-76). Warn, never block (Rule 7).
- **11. Tests.**
  - Given Client B's forms are approved and one edition accepts e-signature, then after **All correct** Client B e-signs that form on AG-05's page, and downloads the approved copy of each of the others, prints, signs and uploads it.
  - Given Client A taps **Something's wrong** with a note, then no form is offered and the flag is on the To-review list.
  - Given Client C corrected Client B's "Ever refused a visa", then it is listed first, marked as entered by the firm.
  - Given Client B returns and his address is carried from his last case and not yet confirmed, then his summary shows it under "From your last application: check these"; after **All correct** it is confirmed with the date; after **Something's wrong** it is not. (SA1B-D230)
  - Given Client A changes her own address after her All correct, then she sees "Your details changed since you confirmed. Please review again." with the address marked. Given instead Client C corrects her address, then she still sees "You confirmed on <date> ✓" and nothing is sent unless Client C chooses Send again (AG07-D46). Given instead Client C presses Confirm & use on Client A's new passport and her passport expiry changes, then she still sees "You confirmed on <date> ✓" and nothing is sent (AG07-D48).
  - Given IMM 5476 is approved after Client B's All correct and his facts are unchanged, when Client C presses **Send again**, then it opens on signing IMM 5476 only.
  - Given a form is not approved, then it is not in the request.
  - Given the case's portal switch is off, when Client C sends Review & sign, then Client B gets the email, and its link opens his summary and the signing; no question can be opened from it. (CP1-D33(1))
  - Given Client B's approved IMM 5257 shows "Out of date" to staff after his employer was corrected, then his signing step does not offer it (AG07-D59); given Client B was already asked to sign it, then the page shows at that form "We are updating this form. Please don't use the copy you printed." (CP1-D33(4))
  - Given Client B printed his IMM 5257 and Client C then changes it, when Client B opens his link, then the signing page says "We are updating this form. Please don't use the copy you printed." and no email goes out; when Client C presses **Send again** after the new form is approved, then the email says that it replaces the old one. (CP1-D33(4))
  - Given a form that is filled in on a government website is on Client B's filing, then it is not on his signing list. (CP1-D33(3))
  - Given Client D is 15 and the form line says the minor co-signs from 14, then Client B, her acting adult, signs for her and the paper form carries her hand signature. Given the form line does not say so, then Client B signs alone.
  - AI OFF: identical.
  - Failure: given Client A's Review & sign link has stopped (case closed), then nothing is shown and no confirmation can be saved.
- **12. Edge cases.** An adult with no form to sign reviews only. A person on a firm device in the office still clicks and signs themselves. Clicks: adds 1 per family (the staff button).
- **13. Non-goals.** No signature by staff or ExpatReady. No replacement of the government declaration. No automatic resend.
- **14. Mode.** HARDEN (PII, consent evidence, signing).

## Chapter 6 — Sign and pay

You build the client's side of signing and paying: the to-dos, the hand-offs, the money screens and the words. The signing page is AG-05's. Money rules are AG-06's. Staff watch the same items in AG-15 (AG-15-23, AG-15-24).

#### CP-1-53 — Sign a document (also CP-1-54, CP-1-55, CP-1-56, CP-1-57, CP-1-58)   Decision: CP1-D4, AG05-D1, AG05-D2, AG05-D3, AG05-D4(4), CP1-D18(9), AG16-92   Status: Not built (no portal to-do and no signing screen exist; see C6)

- **1. Outcome.** A client signs any document the firm sends, from a to-do or from the email link, on AG-05's one signing page. Afterwards the client sees who has signed and what is still open.
- **2. Why.** One signing page serves every document (CP1-D4). A client who never signs in can still sign from the email (AG16-92). Staff never sign for a client (AG05-D1).
- **3. Where.**
  - The To do section (CP-1-30): one item per client signer.
  - A hand-off screen with one button, "Sign now", and a return screen.
  - The Documents section: the signed copy and certificate.
  - The signing page itself: AG-05 (AG-5-19).
  - Corporate: a status line for the primary contact.
  - NEW.
- **4. Engine.** Rules. Doer: none here; the Signer is AG-05's. No AI step. AI OFF: identical.
- **5. Rules.** Example: on Mon 2 Nov 2026 Client C sends the retainer for C-2026-00012 to Client B and Client A. Client B taps "Sign now", lands on AG-05's page, ticks consent and signs. He returns to his to-do, which reads "You signed. 1 of 2 signed."
  1. **One page (CP-1-53).** A to-do for an agreement, or for any document sent for signature, opens AG-05's signing page for the client's own signer token. The email link and the portal to-do open the same page. CP-01 builds no second signing flow. After signing, the client returns to the to-do, now shown done, with "Done. You signed <document>." (CP-1-124).
  2. **Any order (CP-1-54).** Client signers sign in any order, each from their own link. Each to-do shows "N of M signed". A client who has signed sees "You signed. 1 of 2 signed." Where only the firm still has to sign, the to-do says "Waiting for the firm" and offers no sign button.
  3. **The firm last (CP-1-55).** The firm signs after all clients. When the representative's stored signature was applied at send, there is no firm step: the to-do goes to "Signed" when the last client signs (AG05-D3). With no stored signature, it reads "Waiting for the firm" until the countersign. Once "Signed", the signed copy and certificate download from Documents.
  4. **Ended without a signature (CP-1-56).** An expired, withdrawn or declined agreement closes its to-do with that word (C2.6.B). A re-issue is a new to-do.
  5. **Never on behalf (CP-1-57).** No signature on any document shows as done by staff for the client. A paper signature shows "Signed offline" (AG05-D1(4); AG-5-39). A signed-offline item has no certificate.
  6. **Corporate (CP-1-58).** Only the recipient named on the envelope gets a sign button. That person gets no portal screen and signs through AG-05's no-login link. The primary contact, when not that recipient, sees the status only (CP1-D18(9); AG-5-50).
  7. **Works without a login.** The signing link works whatever the client's portal status (AG-10-85 rule 2).
- **6. States.** To sign → "1 of 2 signed" → "Waiting for the firm" → Signed. Also Signed offline, Declined, Withdrawn by your firm, Expired (C2.6.B).
- **7. Data.** Reads: the AG-15 work item `AGREEMENT_SEND`, one per client signer (AG-15-24), and AG-05's agreement and signers. Writes nothing here; signing writes AG-05's records.
- **8. Access.** Client guards. A signer sees their own to-do. The primary contact of an organisation sees status only. No `agent/*` key.
- **9. Events.** Consumes `envelope.signed` (AG-05); the to-do updates once per event. CP-01 raises no staff notification; the firm-side notice for a countersign is AG-05's (AG-5-27).
- **10. Safety.** A signature is never made for a client (AG17-D66). Person decides: each signer signs. The signing token is single-use (AG-5-19). Quiet: no staff notification from this card.
- **11. Tests.**
  - Given a retainer sent to Client B and Client A, when Client B signs, then his to-do reads "You signed. 1 of 2 signed." and Client A's still offers "Sign now".
  - Given Client A then signs and no stored signature was applied, then both to-dos read "Waiting for the firm" and offer no sign button. Given a stored signature was applied at send, then both read "Signed" at once.
  - Given Client C uploads Client A's paper copy and marks it signed offline, then her item reads "Signed offline" and no certificate shows.
  - Failure: given the agreement is withdrawn, when Client B opens the old link, then no signature is accepted and his to-do reads "Withdrawn by your firm".
  - Given a corporate retainer where Client AS is the named signatory and Client B is the primary contact, then Client B sees the status only and Client AS signs by the link.
  - AI OFF: identical.
- **12. Edge cases.** The portal is Suspended and the client opens the email link → it works. A signer signs on a phone while the portal is open on a laptop → the laptop to-do updates on the next load. Clicks: to-do, "Sign now", then AG-05's page.
- **13. Non-goals.** No second signing flow. No signing on behalf. No witness (AG05-D2(7)). No fixed order among clients.
- **14. Mode.** HARDEN (signatures, PII).

#### CP-1-59 — Invoices, receipts, statements, trust balance (also CP-1-63, CP-1-64, CP-1-65, CP-1-99, CP-1-101)   Decision: MS-D24(5), MS-D21(16), MS-D11(6), MS-D23(3), AG16-69, CP1-D15, AG15-D9   Status: Not built (no portal money screen exists; see C6)

- **1. Outcome.** The Payments section shows what the client owes, each invoice in full, the money the firm holds in trust per case, and every receipt and statement.
- **2. Why.** A client should never phone the firm to ask what is owed or whether a payment arrived. AG-06 owns the money; CP-01 owns what the client reads (AG16-11).
- **3. Where.**
  - The Payments section (CP1-D23(2)); the invoice screen; the Receipts and statements list.
  - The home page's "what you owe" line (CP1-D23(1)).
  - Money rules and wording: AG-06. Exposing an invoice: AG-15-23.
  - NEW.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client B opens Payments on Tue 3 Nov. He sees "You owe CAD 2,655.50", invoice INV-0003 with its lines and HST, the line "Held in trust for your work permit: CAD 1,500", and receipt R-0007.
  1. **The invoice (CP-1-59).** Each exposed invoice shows line items, tax, currency, due date and balance.
  2. **Only to its Bill to party (CP-1-64).** An invoice shows only to the person or organisation it is billed to (AG-6-41). A person on the case's copy list, such as Client B's brother Client Q, sees none of Client B's invoices.
  3. **How to pay offline (CP-1-63).** Each payable invoice shows the firm's offline payment instructions. Where the firm filled its Interac e-Transfer email, the invoice also shows "Interac message: INV-0003" with a Copy button (AG16-69; AG-6-71).
  4. **What you owe (CP-1-65).** The top of Payments shows the client's own totals across their cases: billed, paid and outstanding. Each currency is shown on its own line; amounts in different currencies are never added together.
  5. **Trust balance (CP-1-101).** For each case where the firm holds money for the client, one line in the case's currency: "Held in trust for your work permit: CAD 1,500". It always shows; there is no setting (MS-D24(5)). The same balance is on the statements the firm sends (rule home AG-06).
  6. **Receipts and statements (CP-1-99).** The list shows the client's receipts and the statements the firm sent, each downloadable. A statement is sent by a person; the portal never makes one. A credit note the firm sends is listed as a PDF. A refund reaches the client as the "Refund issued" email (MS-D11(6)). Whether a receipt reads "Cleared" is AG-06's (MS-D23(3)); CP-01 adds nothing.
  7. **Closed cases.** Invoices and receipts of a closed case stay in Payments and in Past cases (CP-1-130). An unpaid invoice stays payable (CP1-D15).
  8. **Not shown.** A draft invoice and a deleted draft are never shown.
- **6. States.** Invoice, trust and deposit request, and payment words: C2.6.B.
- **7. Data.** Reads: `Invoice`, `Payment`, receipts, credit notes and statements (AG-06), the trust balance per case, and the AG-15 work items `INVOICE_EXPOSE` and `PAYMENT_REQUEST`. Writes nothing.
- **8. Access.** Client guards. The Bill to party sees the invoice. For an organisation, the primary contact and each seat in scope (CP-1-135). Trust balance and receipts follow the same scope.
- **9. Events.** None sent. Consumes `invoice-paid` (AG-06) to update the list.
- **10. Safety.** The balance and the status are read from AG-06, never worked out in the portal. Person decides: the client chooses when to pay. Duplicate beats a miss (AG16-60): an unclear status shows the invoice as "To pay" rather than hiding it.
- **11. Tests.**
  - Given INV-0003 billed to Client B with Client Q on the copy list, then Client B sees it and Client Q, who has no login, gets no invoice link.
  - Given Maple has filled its Interac email, then INV-0003 shows "Interac message: INV-0003" with Copy.
  - Given the firm holds CAD 1,500 for the work-permit case, then the line shows in CAD with no setting turned on.
  - Given invoices in CAD and USD, then the totals show on two lines and are not added.
  - Failure: given Client A asks for Client B's invoice by its id, then the server returns nothing and audits the attempt.
  - AI OFF: identical.
- **12. Edge cases.** A client with no invoice → "Nothing to pay" with the receipts list. A statement the firm has not sent → not listed. A case closed with money in trust → the line shows until the balance is zero. Clicks: Payments is one tap.
- **13. Non-goals.** No payment plan schedule. No statement made by the portal. No money rules (AG-06). No setting to hide the trust balance.
- **14. Mode.** HARDEN (money, PII).

#### CP-1-60 — Pay (also CP-1-61, CP-1-62, CP-1-66, CP-1-98, CP-1-102)   Decision: MS-D6, MS-D10, MS-D20(2), MS-D22(1), AG10-D4, AG10-D17(5), AG12-D43(1), AG16-17, AG16-92, CP1-D15   Status: Not built (no pay screen or no-login pay endpoint exists; see C6)

- **1. Outcome.** A client pays an invoice, a deposit request or a trust request by card from the email link or from the portal, and gets a receipt.
- **2. Why.** Email-first (AG16-92): a client who never signs in can still pay. The money goes to the firm's own account and ExpatReady never holds it (AG-6-14).
- **3. Where.**
  - The no-login pay link in the email; a "Pay" button on the portal item that opens the same link.
  - The pay hand-off, the "confirming" screen and the receipt screen.
  - The processor's hosted page; the payment, webhook and receipt rules are AG-06's (AG-6-14 – AG-6-17).
  - NEW.
- **4. Engine.** Rules. Doer: none here; the Biller is AG-06's. No AI step. AI OFF: identical.
- **5. Rules.** Example: on Wed 4 Nov Client B gets "Deposit request DR-0012: CAD 1,130 incl. estimated HST" from Maple Immigration. He taps the link, pays by card without signing in, and sees "Done. We received your payment. Your receipt is on its way."
  1. **How (CP-1-60).** Pay is reachable by the no-login pay link and from the portal item, which opens the same link. It creates a payment on the firm's own connected account, in the invoice's currency, and hands the client to the processor, which checks the card. No saved card is ever charged (MS-D22(1)).
  2. **The link lasts.** The link works while the invoice is unpaid and when the client's portal is Suspended or Revoked. A paid invoice shows "This invoice is paid." A cancelled invoice shows "This invoice is no longer due. Contact Maple Immigration." (AG-6-15; AG10-D4; AG10-D17(5)).
  3. **Full amount only (CP-1-102).** Card payment is for the full amount due. A part payment by card is not offered. A client who wants to pay less pays offline, and staff record it (AG-06).
  4. **Paid after the webhook (CP-1-61).** The invoice shows Paid only after the processor's verified message arrives. Until then the return page says "We're confirming your payment."
  5. **A receipt for every payment (CP-1-62).** Every payment, paid online or recorded offline by staff, gives a numbered receipt that the client can download, and shows as received: a trust receipt for an advance payment (it names who paid, MS-D19(4)) and a payment receipt naming the invoice for an invoice payment. One number series serves both.
  6. **No processor (CP-1-66).** When the firm has no connected processor, there is no Pay button. The offline instructions stay.
  7. **Processor down (AG16-17).** The pay page shows "Online payment is temporarily unavailable" with the firm's offline payment instructions, or the firm's name, phone and email when none are filled in. Money never falls back to ExpatReady processing.
  8. **Deposit and trust requests (CP-1-98).** A deposit request or trust request reaches the client by email with a no-login pay link and appears in the to-dos. It offers "Pay by card" only when the firm connected a trust payment account; otherwise it shows only the firm's trust payment details. A deposit request whose trust details are empty waits with the firm and the client sees nothing (AG-6-61). A paid-consultation trust request never waits: its card link goes at once and the empty offline block is left out (AG12-D43(1)). A deposit request is not an invoice.
  9. **Closed case.** An unpaid invoice on a closed case stays payable (CP1-D15).
  10. **Quiet.** A payment raises only the AG-16 group 7 "Payment received" notice to billing holders. No case officer is notified (AG-15-18 rule 8).
  11. **Paid twice by accident.** A client who pays while staff record an offline payment for the same invoice: AG-06 places the extra in trust or credit and sends a receipt (MS-D20(14)); the client sees the outcome after the webhook.
- **6. States.** Payment: confirming → received, or did not go through. Request and invoice words: C2.6.B.
- **7. Data.** Reads: invoice, trust request, `Payment`, receipt (AG-06). Writes: none directly; the processor's verified message writes `Payment` (AG-6-16).
- **8. Access.** The pay link is the authority (AG-10-85). In the portal, client guards and Bill to scope (CP-1-59 rule 2).
- **9. Events.** `invoice-paid` and the receipt are AG-06's. Audit: payment view and payment (CP-1-89).
- **10. Safety.** No saved-card charge. Person decides: the client chooses when to pay. Card numbers never touch CP-01 or ExpatReady; the processor's page takes them. No client personal data in logs. Never "paid" before the webhook.
- **11. Tests.**
  - Given a CAD invoice and a connected account, when Client B pays by the email link without signing in, then the payment is on Maple's account in CAD, the return page says "We're confirming your payment", and the invoice shows Paid with a receipt only after the webhook.
  - Given Client F records Client B's e-transfer, then the invoice shows Paid and a receipt is listed.
  - Given Client B's portal is Revoked and the invoice is unpaid, when he opens the link, then Pay works. Given it is paid, then the link shows "This invoice is paid."
  - Given the processor is down, then the page shows "Online payment is temporarily unavailable" and the offline instructions, with no Pay button.
  - Given a paid-consultation trust request while Maple's trust details are empty, then Client B gets the card link at once.
  - Failure: given the firm has no connected processor, then no Pay button shows and the offline instructions do.
  - Given the payment succeeds, then only billing holders get the group 7 notice and the case officer gets none.
  - AI OFF: identical.
- **12. Edge cases.** The client closes the browser after paying → the webhook still marks it paid; the receipt is listed. A card is declined → "That payment didn't go through. Try another card." The same link opened on two devices → one payment per request (idempotency, AG-6-14). Clicks: from the email, 1 to reach the processor.
- **13. Non-goals.** No saved-card charging. No part payment by card. No payment plan. No money rules (AG-06).
- **14. Mode.** HARDEN (money, PII).

## Chapter 7 — Messages, profile, employer

You build the Messages section, the Profile screen, and the employer's portal. Message storage and delivery are AG-10's; LMIA rules are AG-17's.

#### CP-1-67 — Messages (also CP-1-68, CP-1-93)   Decision: CP1-D6, CP1-D18(7), CP1-D31, CP1-D32, AG10-D13(3), AG16-92, AG19-D58, AG19-D61   Status: Not built (no messages screen exists; see C6)

- **1. Outcome.** The client has one conversation with the firm, shows each message with its channel, and tags each message to a case or General.
- **2. Why.** Clients write by portal chat, WhatsApp and email. One thread keeps the firm's side simple and the client's too (CP1-D6).
- **3. Where.** The Messages section: the thread, a case filter, a composer with attachment, and an "About:" picker. Governance (on or off): AG-15-34. Staff send with `agent/communication:send-message` (CP1-D32). Store and delivery: AG-10. NEW.
- **4. Engine.** Rules. Doers: Mailer and Messenger (AG-10). No AI step. AI OFF: identical.
- **5. Rules.** Example: on Thu 5 Nov Client B writes from inside C-2026-00012: "Which photo size do you need?" It is tagged to that case. Client C answers; Client B reads it in the portal and by email.
  1. **One conversation (CP-1-67).** Where messaging is on (a new case starts with messaging on, CP1-D31), the client reads and sends messages with attachments in one conversation with the firm. The client can filter it by case.
  2. **Every channel, badged (CP1-D18(7)).** The thread shows portal chat, WhatsApp messages and email replies together. Each message carries a small badge: Portal, WhatsApp or Email.
  3. **Delivered by email (AG10-D13(3)).** A firm message that went in full by email because the client's WhatsApp window was closed shows "Delivered by email" (AG-10-56).
  4. **The case tag (CP-1-93).** Every message carries a tag: one of the client's cases, or General.
     - A message written from inside a case is tagged to that case.
     - From the inbox the client picks "About:", a case or General. It is preselected to the case when the client has exactly one open case.
     - All other tag rules are AG-10-59's: a reply keeps the tag of the message it answers; a new email or WhatsApp is tagged by AG-10-59; staff may re-tag, audited. The client cannot re-tag a firm message.
  5. **Attachments.** An attachment passes AG-09's scan before the firm can open it. A password-protected PDF gets the prompt of AG-9-69 before upload. The file also reaches the record's To file list (AG-9-68; AG19-D61).
  6. **When messaging is off (CP-1-68).** The conversation is hidden from the client and its history is kept. Messages are unaffected by a case closing (CP1-D15).
  7. **Quiet.** A client message raises no notification of its own; the "Waiting on us" alert is AG-10's (AG-15-34 rule 6).
  8. **Done.** After sending: "Done. Your message went to Maple Immigration." (CP-1-124).
- **6. States.** Conversation shown ↔ hidden. A message: sent, delivered by email.
- **7. Data.** Reads and writes AG-10's `Conversation`, `Communication` and `ChatMessage`, with the case tag. `PortalVisibilityConfig.enableMessaging` decides whether it shows.
- **8. Access.** Client guards. A client sees only their own conversation. An organisation's conversation belongs to the organisation (CP-1-77). Staff send a portal message with `agent/communication:send-message`, the same key as any client message (CP1-D32; SA-06); whether messaging is on for a case is AG-15-14's key.
- **9. Events.** AG-10's. Audit: message sent (CP-1-89).
- **10. Safety.** Every client communication is kept (CP-BR-7). No passport or financial number goes into the content of an email or WhatsApp copy. Person decides: the client chooses what to send.
- **11. Tests.**
  - Given Client B writes inside C-2026-00012, then the message is tagged to it. Given he writes from the inbox with one open case, then "About:" is preselected to it.
  - Given Client A's WhatsApp reply and an email reply, then both show in the thread with their badges.
  - Given Client C's portal message went by email because Client B's WhatsApp window closed, then it shows "Delivered by email".
  - Failure: given messaging is turned off, then the thread is hidden and its history is kept.
  - Failure: given an attachment fails the scan, then the firm cannot open it and the client is asked to send it again.
  - AI OFF: identical.
- **12. Edge cases.** A General message from a client with two cases → shows on no case. The client has no open case → "About:" shows General only. Clicks: Messages is one tap.
- **13. Non-goals.** No message store here (AG-10). No client re-tagging of firm messages. No separate chat per case.
- **14. Mode.** THIN SLICE.

#### CP-1-73 — Profile and contact preferences (also CP-1-74, CP-1-75, CP-1-136)   Decision: CP1-D5, CP1-D18(1)(5)(11), SA1B-D160, AG07-D20(g), AG7-D24, AG16-88, AG07-D46, AG07-D55, CP1-D33   Status: Partly built (the language setting is built: `apps/api/src/auth/self-locale.controller.ts:183-208`, `ClientUser.locale`; profile edit, family, channel not built)

- **1. Outcome.** A client keeps their phone, mailing address, language and preferred channel up to date without calling the firm.
- **2. Why.** A wrong phone number costs a missed message. The client can fix the simple things. Every other fact that goes to the government changes only through the questionnaire.
- **3. Where.** The Profile screen under the client's name. The email-change banner (AG-15-58). The sign-in and security page is CP-1-14 and CP-1-15. NEW, except the language setting.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: on Fri 6 Nov Client B changes his phone number. It applies at once. Client C's record shows "Phone changed by client, 6 Nov" and no one is notified.
  1. **What the client edits (CP-1-73).** Phone and mailing address; language is English only in Release 1 (rule 5). Each change applies at once and shows on the client's record as "Changed by client". No one is notified (AG07-D20(g); CP1-D18(1)). Where a submitted case watches that fact, the case shows "Changed after submission" (SA1B-D160). Each change is schema-checked (CP-1-90).
  1a. **A changed address or main phone is a changed answer (AG07-D46(3), AG07-D55, CP1-D33(2)).** The mailing address is the same recorded fact as the answer in the questionnaire: each person has one current value per field (SA-01B SA-1B-260 rule 1). So a change here has the same effects as a changed answer. A Review & sign the client has already confirmed becomes "confirmed an older version" (CP-1-117 rule 8). A form that read the old value is written again, or shows staff "Out of date" (AG-07 AG-7-125 rule 6, AG-7-109 rule 30). An address or a main phone that staff have already confirmed: Open — see Q44. The main phone is the same recorded fact as the phone in the questionnaire, like the address: a person has one main phone (CP1-D33(2)). A second phone or a fax number has its own question.
  2. **Every other immigration fact** is never edited here. It changes only through the questionnaire.
  3. **Email stays fixed (CP1-D5).** The email is shown but not editable. "Change my email" sends a request to the firm, which is a task for the file owner. When staff change the email, the login moves only after the client enters a 6-digit code sent to the new address (AG-15-58). Until then the portal shows: "Maple Immigration changed your email to r***@example.com. Enter the code we sent there to switch your sign-in." with "Enter code" and "Send a new code". A wrong code reads "That code did not match. Try again." An old code reads "That code has expired. Send a new code."
  4. **Family is read-only (CP-1-74).** The client sees the family list from the household record. Changes go through the questionnaire.
  5. **Language (CP-1-75).** The languages offered are the platform's languages. In Release 1 that is English only (AG16-88), so the Profile shows "Language: English" with no picker. The built setting stays (`ClientUser.locale`). Pages carry their language so the browser can translate them (CP-1-129).
  6. **Preferred channel (CP-1-136).** The client may choose email or WhatsApp for the firm's messages (CP1-D18(11); AG-10-56). Choosing WhatsApp records the client's own opt-in with the firm's name and the date. The screen says: "Maple Immigration will message you on WhatsApp. Reply STOP at any time." The client and staff can each change the channel later. The choice is offered only when the firm has a connected WhatsApp account; without one, messages go by email (AG-10-56 rule 5).
  7. **No separate consent panel (CP1-D18(5)).** The unsubscribe link in every email and STOP on WhatsApp work at once (AG-10-22).
- **6. States.** Email change: Pending → Confirmed, or Cancelled by staff (AG-15-58). Channel: Email ↔ WhatsApp.
- **7. Data.** The client's main phone, which is the person's phone answer (CP1-D33(2)), and language. The mailing address is saved as the person's address entry tagged "send post here" (SA-01B SA-1B-10 rule 1); the earlier entry is kept (SA-1B-10 field 6). The preferred channel with who set it (client or staff) and when; the WhatsApp opt-in record with firm name and date. Pending email and code hash (AG-15-58). Change marker "Changed by client" (C3).
- **8. Access.** Client guards; the client edits only their own record. Organisation contact: own phone and language only; the organisation's details are kept by staff and the onboarding questionnaire.
- **9. Events.** Audit on every change: before, after, actor "client" (CP-1-89). No staff notification.
- **10. Safety.** Person decides: the client. Quiet. No passport or financial number appears on this screen's emails. A WhatsApp opt-in is stored with the client's own action, never inferred.
- **11. Tests.**
  - Given Client B changes his phone, then it applies at once, the record shows "Changed by client", and no notification is sent.
  - Given staff have not yet confirmed Client B's address and Client B has confirmed his Review & sign, when he changes his mailing address here, then he sees "Your details changed since you confirmed. Please review again." when he next opens it, and a validated form that read the old address shows staff "Out of date". (AG07-D46, AG07-D55)
  - Given Client B changes his phone here, then his questionnaire shows the new number, and the forms that are still drafts use it; given his forms also ask for a fax number, then that number does not change. (CP1-D33(2))
  - Given Client B's submitted case watches phone changes, then the case shows "Changed after submission".
  - Given staff change Client B's email, then the old address still signs in until he enters the code; given a wrong code, the banner stays.
  - Given Client B chooses WhatsApp, then an opt-in record holds "Maple Immigration" and the date, and Client C can still change the channel.
  - Failure: given Client B types a phone number that fails the check, then nothing is saved and the message says what to fix.
  - AI OFF: identical.
- **12. Edge cases.** The family list is wrong → "Tell your case officer" opens a message to the firm; the client does not edit it. Client B chooses WhatsApp and has no phone saved → he is asked for the number first. Clicks: edit and save, 2.
- **13. Non-goals.** No edit of email, name, date of birth or any other immigration fact. No family editing. No separate consent screen. No language picker in Release 1.
- **14. Mode.** THIN SLICE.

#### CP-1-77 — The employer portal (also CP-1-16, CP-1-21, CP-1-52, CP-1-78, CP-1-79, CP-1-80, CP-1-81, CP-1-82, CP-1-83, CP-1-84, CP-1-95, CP-1-135)   Decision: AG17-D12, AG17-D18, AG17-D49, CP1-D7, CP1-D10, CP1-D17(8), CP1-D18(2)(3)(4), AG07-D22 (Q49), AG07-D23 (2), SA3-D20, CP1-D3, CP1-D26, AG17-D37, SA3-S2, AG16-92   Status: Not built (no employer sign-in or screen exists; see C6)

- **1. Outcome.** An employer's primary contact sees the LMIA files the firm chose, does the employer's own items, and pays the invoices billed to the company. Workers and candidates stay private.
- **2. Why.** The employer needs to see its files and do its part. Worker details are not the employer's to see (AG17-D49).
- **3. Where.**
  - The same five sections as an individual (CP-1-19): Home, To do, Documents, Messages, Payments.
  - The Home roster of LMIA files; the file view with items grouped by step.
  - Firm side: AG-15-10 (roster), AG-15-12 (seats). Rules for the file: AG-17.
  - NEW.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client B is the primary contact of Client B's Kitchen, which has four LMIA files. Maple places three in scope. On Mon 9 Nov Client B signs in, taps the organisation, and sees three files with step and status. On the file whose switch is on, he sees his own items by step.
  1. **Who signs in (CP-1-16).** The primary contact of the organisation signs in. The organisation is one party (AG-15-10); there is no second employer identity. A person who is both an individual client and an employer contact at one firm has one login and switches between "Me" and the organisation (CP1-D18(2)).
  2. **The roster (CP-1-77, CP-1-21).** Home lists only the LMIA files the firm placed in scope, each with its step and status. Where a file's switch is on, it also lists the employer's open items, grouped by file and then step.
  3. **Items by step (CP-1-78).** With a file's switch on, the employer's items show grouped by step. Items staff completed for the employer show as received by the firm. With the switch off, no items show.
  4. **Employer documents (CP-1-79).** The employer sees its own documents within the file's switches, with validity dates where set.
  5. **Questionnaires (CP-1-52).** The employer fills the organisation questionnaires (AG-17-69): the onboarding one once per employer and the pre-filing one per file. Stored onboarding answers show as "Still true?" to confirm or update on a later file.
  6. **Without a login (CP1-D17(8)).** Employer questionnaires and document requests also go by email with no-login links (AG16-92; AG-10-85), so the employer can act without the portal.
  7. **"Request outstanding items" (CP-1-80).** That message carries a link to the employer's open items. The link works without a login; a signed-in employer lands on the same items in the portal.
  8. **No worker data (CP-1-81).** The employer portal never shows worker names, milestones, consent, status updates or any worker case.
  9. **The worker (CP-1-82).** A worker uses the portal as an individual client, for their own case only, with their own login. The employer never sees that case.
  10. **No candidates (CP-1-83).** The portal shows nothing about recruitment channels or candidates: no list, no counts, no notes, and no way to enter them (CP1-D7). Staff enter them in Release 1.
  11. **Position counts (CP-1-95).** For each file on the roster, once a decision is recorded, the portal shows three counts: requested, approved, not approved (CP1-D10; AG-17-90). Before the decision it shows none. It never shows individual positions, worker names, milestones or permit status.
  12. **Invoices (CP-1-135).** Payments lists every invoice billed to the organisation, including one raised on a worker's case (CP1-D18(3)). It pays like any invoice (CP-1-60). The invoice gives no link to the worker's case.
  13. **Seats (CP-1-84).** Seats are in Release 1 as a plan extra (AG07-D22 Q49; AG07-D23(2); SA3-D20). Each seat is a named contact with their own sign-in and a firm-set scope, and sees only the in-scope files. Revoking the company ends every seat.
  14. **Changing the primary contact (CP1-D18(4)).** The old contact's access ends and the new contact is invited. The identity is never handed over.
  15. **Closed files.** A closed LMIA file moves to Past cases like any case (CP-1-130).
  16. **On every plan (SA-03 catalogue row #18; CP1-D3).** The employer portal is part of the client portal module, which is on every plan. A firm does not buy it separately. Only extra employer seats are a plan extra (SA3-D20; rule 13).
  17. **Corporate emergency switch-off (CP1-D26; AG17-D37).** When Super Admin switches corporate files off, it works like a firm suspension (SA3-S2), for corporate files only:
     - The employer can still sign in, see the LMIA files and download documents.
     - Uploading, answering a questionnaire, signing and messaging on a corporate file are refused with "This is paused for now. Please contact <firm>." The reason is never shown.
     - Employer no-login links (questionnaire, document request, upload) show the same message.
     - Automatic chases to the employer pause. Deadline reminders to staff keep running (AG17-D37).
     - A worker's own individual case is not affected (rule 9).
- **6. States.** The access states of C2.6.A, at company level; each seat has its own. Items: C2.6.B.
- **7. Data.** Reads: the organisation party and its contacts (AG-02), the roster and the file's `PortalVisibilityConfig`, `ClientWorkItem`, employer documents, questionnaires, invoices billed to the organisation. Seats: AG-15-12.
- **8. Access.** Client guards. Primary contact: the roster. Seat: its firm-set scope. Never a worker's case. No `agent/*` key.
- **9. Events.** Audit on sign-in and on every action (CP-1-89). No staff notification from the employer's actions.
- **10. Safety.** Scope is firm-set and enforced on the server (CP-BR-2). No worker personal data reaches the employer. Person decides: the firm chooses which files show.
- **11. Tests.**
  - Given four LMIA files and three in scope, when Client B signs in as the primary contact, then he sees three files with step and status, and no worker names, milestones, worker case or candidates.
  - Given a file's switch is on, then his items show by step; given it is off, then none show.
  - Given a decision is recorded, then the file shows three position counts and no individual position.
  - Given an invoice billed to Client B's Kitchen on a worker's case, then it is listed and payable and has no link to the worker's case.
  - Given the firm changes the primary contact, then the old contact's access ends and the new contact is invited.
  - Given the firm revokes the company, then the primary contact and every seat lose access.
  - Given a firm on any plan, then Client B's employer portal shows; given a firm without the seats extra, then only the primary contact signs in.
  - Given Super Admin has switched corporate files off, when Client B signs in, then he sees his LMIA files and downloads a document, and when he tries to upload, answer a questionnaire, sign or send a message on a corporate file, then each is refused with "This is paused for now. Please contact Maple Immigration." and no reason shows.
  - Given the switch-off, when Client B opens an employer no-login link, then it shows the same message; the automatic chase to him does not go out; and Client C's deadline reminder still arrives.
  - Given the switch-off and a worker who is also an individual client, then the worker's own case works as normal.
  - Failure: given an out-of-scope file, when Client B requests it by id, then the server returns nothing and audits it.
  - AI OFF: identical.
- **12. Edge cases.** The firm has not bought the seats extra → no seat sign-in exists. The employer is Suspended → the access states apply at company level (AG-15-10). Corporate files switched off → view and download only (rule 17). The employer's primary contact has no email on record → the firm cannot invite until an email is added (AG-15-1). Clicks: from sign-in to a file, 2.
- **13. Non-goals.** No worker view. No candidates in Release 1. No separate employer app. No plan that lacks the employer portal. No reason shown during the corporate switch-off.
- **14. Mode.** HARDEN (tenancy, scope).

## Chapter 8 — Brand, security and quality

You build the rules that hold every client screen together: who the client is, whose brand shows, what is recorded, how fast it is, and the test with real people.

#### CP-1-1 — Client identity and server-side scope (also CP-1-2, CP-1-90)   Decision: AG15-D9, CP1-D18(2), CP1-D9   Status: Partly built (client sign-in and guards built: `apps/api/src/auth/portal/portal-auth.controller.ts:145,175,234,308,433,469,483`; scope on case, document and money routes not built because those routes are not built; `PortalVisibilityConfig` has no reader, `apps/api/prisma/models/identity-auth.prisma:663-672`)

- **1. Outcome.** A client sees only their own records, and only what the firm allows. The server enforces it; the screen never carries the rule alone.
- **2. Why.** The client is an outside identity touching real case data. A guessed id must return nothing.
- **3. Where.** Every client endpoint, including the no-login doors. Firm side of visibility: AG-15-14, AG-15-47. NEW except the sign-in guards.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client B, signed in to the portal, asks for another client's document by its id. The server returns nothing and writes an audit entry.
  1. **Client token and guards (CP-1-1).** Every client endpoint authenticates with the client token and the client guards. Scope comes from the signed-in identity. No endpoint accepts or checks an `agent/*` key.
  2. **Scope.** An individual sees their own cases. An organisation's primary contact sees the firm-set roster. A seat sees its firm-set scope. An id sent by the client is checked against that scope, never trusted. A cross-client request returns nothing and is audited.
  3. **Only what the firm allows (CP-1-2).** Every client read returns only what the case's three switches (portal, messaging, firm-produced documents) and the client's scope allow, together with what always shows (CP-BR-3). Hiding a section on the screen is never the control.
  4. **Schema-checked input (CP-1-90).** Every client input, including on the no-login doors, is checked by a schema and rejected early with a plain message that says what to fix (CP-1-126). Nothing is saved on failure.
  5. **A link is its own authority.** A no-login link allows one action. It never opens the portal account (AG-10-85).
- **6. States.** None.
- **7. Data.** Reads `PortalVisibilityConfig`, the client identity and its scope. Writes `AuditLog` on refused requests.
- **8. Access.** Client guards only (C4).
- **9. Events.** Audit: refused cross-client request (actor, target id, time).
- **10. Safety.** Server-side scope; allow-list (CP-BR-3). Person decides: staff choose the switches. No client personal data in logs (C5).
- **11. Tests.**
  - Given Client B is signed in, when he requests another client's case or document by id, then the server returns nothing and the attempt is audited.
  - Given Client A's own questionnaire link, when it requests Client B's private items by id, then the server returns nothing.
  - Given a case's firm-produced documents switch is off, when the client requests one by id, then the server refuses it, unless it is a form that waits in that person's Review & sign (CP-1-117 rule 5).
  - Given a firm token, when it calls a client route, then it is refused; given a client token on an `agent/*` route, then it is refused.
  - Failure: given a typed phone number that fails the schema, then nothing is saved.
  - AI OFF: identical.
- **12. Edge cases.** A client with two firms → each firm's address shows that firm's records only. Clicks: none.
- **13. Non-goals.** No scope decided in the browser. No `agent/*` key on a client route.
- **14. Mode.** HARDEN (tenancy, PII, input).

#### CP-1-86 — The firm's brand everywhere (also CP-1-87)   Decision: AG01-1, AG01-14, AG01-19, CP1-D11, CP1-D20, CP1-D30   Status: Not built (no branded client screen exists; see C6)

- **1. Outcome.** Every client screen and message looks like the firm's: its logo, colours, display name and contact. The client never sees ExpatReady's mark.
- **2. Why.** The client trusts their firm, not a platform. Branding is AG-01's; CP-01 draws it.
- **3. Where.** Every client screen and message. Settings and live preview: AG-01. The portal address: `https://<firm>.expatready.com`, the one place the platform name appears in Release 1 (CP1-D30; AG-15 BR-9). NEW.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client B opens `https://maple.expatready.com` on Mon 2 Nov. Before he signs in he sees Maple Immigration's logo, colours and phone number.
  1. **Brand on everything (CP-1-86).** Every screen and every client message shows the firm's logo, colours, display name and support contact. The support contact is the firm profile's public phone and email (AG-1-4). No ExpatReady mark or name shows on any screen, email or message; the one exception is the web address `<firm>.expatready.com` (CP1-D30; AG-15 BR-9). Messages sent through AG-10 carry the same brand.
  2. **Before sign-in (CP1-D11).** The firm's address shows that firm's brand before sign-in. The server finds the firm from its own list of firm addresses, never from a header the browser sends. On a firm's address only that firm's accounts sign in. The shared sign-in page keeps a firm picker for a person who is a client of two firms (CP-1-4).
  3. **What is branded.** The fields are AG-01's (AG-1-6, AG01-19); the phone and email are the firm profile's (AG-1-4). The installable app takes the firm's name and icon (CP-1-128).
  4. **Readable with any colour.** A firm's colour never lowers contrast below WCAG 2.2 AA (CP-1-88).
  5. **Custom domain (CP-1-87).** There is no custom domain in Release 1. It is Release 2 and a plan extra (AG01-14). The portal address is the firm's ExpatReady address, read-only in Branding (AG01-1); it stays until the firm's own domain arrives in Release 2 (CP1-D30; AG01-14). The old address redirects for 90 days after a change (SA2-D8).
- **6. States.** None.
- **7. Data.** Reads `FirmBranding` (AG-01) and the firm address list. Writes nothing.
- **8. Access.** Anyone who opens the firm's address sees the brand; no data. Edit rights: AG-01.
- **9. Events.** None here.
- **10. Safety.** The brand loads before sign-in and carries no client data. Person decides: the firm.
- **11. Tests.**
  - Given Maple sets its logo and colours, then the sign-in page, the home page and a receipt email all show them and no ExpatReady mark.
  - Given a request with a forged firm header, then the server ignores it and uses its own address list.
  - Given the address of another firm, when Client B signs in with Maple's credentials, then he is refused.
  - Failure: given a pale firm colour, then button text stays readable at AA.
  - AI OFF: identical.
- **12. Edge cases.** No logo uploaded → the display name shows in plain text. A firm address that changes → the old one redirects for 90 days. Clicks: none.
- **13. Non-goals.** No custom domain in Release 1. No client-side brand editing.
- **14. Mode.** THIN SLICE.

#### CP-1-89 — Activity, audit and sign-in throttling (also CP-1-18)   Decision: AG15-D8, AG16-42   Status: Partly built (failed-login throttle built, see C6; activity events, audit of data events and the staff alert not built)

- **1. Outcome.** The firm can see what each client did in the portal. A run of failed sign-ins is slowed down and, when it looks like an attack, reported to the Owner and Admin.
- **2. Why.** The client is an outside identity. An audit makes isolation provable. Throttling stops guessing.
- **3. Where.** Behind the screens; shown to staff in AG-15's access log (AG-15-38). NEW, except the throttle.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: on Sat 7 Nov someone tries 30 wrong passwords on Client B's email. Sign-in slows, and the Owner and Admin get one security notice.
  1. **Activity events (CP-1-89).** The portal records a `PortalActivityEvent` for sign-in, view case, view document, questionnaire progress and submit, upload, payment and message. Every client data event (view, upload, submit, pay, sign) is audited with actor, target and action (AG-15 BR-15). The events send nothing to anyone.
  2. **Throttling (CP-1-18).** Failed sign-ins are throttled per account and per IP. The reply never says whether the account exists: "That email and password don't match. Please wait a minute and try again, or use Forgot password."
  3. **Alert.** A burst of failed sign-ins on one account raises one security notice to the Owner and Admin (AG-16 group 8; AG-15-38 rule 4). A sign-in from a new place raises nothing (AG16-42).
  4. **No personal data in logs.** Logs and traces carry no client personal data (C5).
- **6. States.** None.
- **7. Data.** `PortalActivityEvent` (C3); `AuditLog`; the throttle counters.
- **8. Access.** Written by the server. Read by staff with AG-15's access-log key; never by a client.
- **9. Events.** The events above. Audit entries are immutable.
- **10. Safety.** The throttle never reveals an account. Quiet: events notify no one, except the security burst notice. Person decides: staff choose to suspend or revoke after an alert (AG-15-4).
- **11. Tests.**
  - Given Client B uploads a passport and views a case, then the matching events and audit entries exist and no notification is sent.
  - Given repeated wrong passwords on one email, then sign-in is slowed and the reply is the same for a real and an unknown email.
  - Given a burst on Client B's account, then the Owner and Admin get one notice; given a sign-in from a new country, then none.
  - Failure: given the activity write fails, then the client's action still completes and the failure is logged without personal data.
  - AI OFF: identical.
- **12. Edge cases.** A client behind a shared office IP → the per-account limit applies first. Clicks: none.
- **13. Non-goals.** No client-visible activity log. No notice for a new location.
- **14. Mode.** HARDEN (audit, security).

#### CP-1-92 — Speed   Decision: None new (budgets carried over)   Status: Not built (targets only; no client route to measure)

- **1. Outcome.** Client screens answer quickly enough that a slow phone connection does not feel broken.
- **2. Why.** Many clients use a phone on a weak connection. A slow save loses answers and trust.
- **3. Where.** Every client read and write. NEW.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client B saves a questionnaire answer on his phone; the save returns within the budget.
  1. **Budgets (CP-1-92).** Client reads: p95 at most 300 ms. Client writes: p95 at most 600 ms. A questionnaire answer save: p95 at most 400 ms.
  2. **Lists.** Long lists are paginated with a stable cursor. File bytes never pass through the API: uploads go straight to storage with a short-lived link.
  3. **A slow moment.** When a save is slow, the screen shows "Saving…" and keeps the answer on screen (CP-1-46).
- **6. States.** None.
- **7. Data.** None.
- **8. Access.** Not applicable.
- **9. Events.** Latency is measured per route; no client data in the measurement.
- **10. Safety.** The budget never allows a skipped check: a fast wrong answer is a defect.
- **11. Tests.** Given a load run on seeded data, then client reads, writes and answer saves meet the three budgets at p95. Failure: given a route that misses its budget, then the run fails and names the route. AI OFF: identical.
- **12. Edge cases.** A very large family questionnaire → paginated by tab. Clicks: none.
- **13. Non-goals.** No offline mode (CP-1-128).
- **14. Mode.** THIN SLICE.

#### CP-1-127 — Release gate: tested with real people   Decision: CP1-D23 (9), CP1-D23, CP1-D29(4)   Status: Not built (no screens to test yet)

- **1. Outcome.** The portal is not released until ordinary clients can do its seven main jobs without help.
- **2. Why.** The product owner (25 Nov): clients are not tech friendly and will trouble the firm or case officer if the portal is hard. A written standard is not proof; real people are.
- **3. Where.** A test before each release, on the release build with test data. Owner: product owner, with the design lead. Not a screen. NEW.
- **4. Engine.** None. A manual test with people; no AI step.
- **5. Rules.** Example: on Mon 7 Dec 2026 five test people each try the seven tasks; four finish "pay an invoice", so it passes.
  1. **Who.** Five non-technical people, including people over 50 and people with English as a second language.
  2. **The seven tasks, unaided.** Sign in from the invitation. Upload a passport by phone. Answer the questionnaire. Sign. Pay. Find the status of the case. Message the firm.
  3. **Pass.** At least 4 of the 5 finish each task.
  4. **Fix and test again.** Anything two or more people get stuck on is fixed and tested again in a second round. The second round uses five new people with the same mix as round one (CP1-D29), so nobody has seen the fix before.
  5. **The gate.** A release with a task below the pass mark does not go out.
  6. **Record.** Each result keeps: the task, the person's group, finished or not, and where they got stuck.
- **6. States.** Per task: Pass, Fix and retest.
- **7. Data.** A short results sheet held with the release notes.
- **8. Access.** The product owner and the design lead.
- **9. Events.** None.
- **10. Safety.** Test people use a test firm and test data, never a real client's records.
- **11. Tests.** The gate is the test: five people, seven tasks, four of five per task. Failure: given three of five stuck on the upload task, then it is fixed and tested again before release.
- **12. Edge cases.** A person gives up on a task → counts as not finished. The second round uses five new people with the same mix (CP1-D29).
- **13. Non-goals.** Not an accessibility audit (CP-1-88). Not a speed test (CP-1-92).
- **14. Mode.** Release gate (not a build mode).

---

# Part C — Rules and tests

## C1 Business rules

- **CP-BR-1 Separate identity.** A client identity never reaches a firm endpoint, and a firm identity never acts as a client (AG-15 BR-1). One person who is both a client and a firm user has two identities. A person who is an individual client and an employer contact at one firm has one client login and switches between "Me" and the organisation (CP1-D18(2)).
- **CP-BR-2 Scope from identity.** Every client read or write is scoped from the signed-in identity. An individual sees their own cases. An organisation's primary contact sees the firm-set roster. A seat holder sees the seat's firm-set scope (Release 1, a plan extra). An id the client sends is checked against that scope, never trusted (AG-15 BR-2).
- **CP-BR-3 Allow-list rendering.** The portal shows only what the case's three switches allow (the portal switch, messaging and "Show firm-produced documents"), together with the sets that always show: progress, requested documents, invoices, agreements and the trust balance (AG-15-14 rules 1 and 6), and the forms in a person's Review & sign (CP-1-117 rule 5). An item with its own flag, such as a client-visible note (AG-13 BR-4), shows only when both allow it. There is no "updates" switch.
- **CP-BR-4 Owner modules decide.** Signing is AG-05's, money AG-06's, documents AG-09's, messaging and consent AG-10's, automatic messages AG-12's, branding AG-01's, LMIA AG-17's. What a questionnaire asks is SA-01B's; its records and statuses are AG-07 Chapter 13's. CP-01 owns the client screens and calls the others; it re-implements none (AG16-11).
- **CP-BR-5 Two sides, one wire.** A client's completion changes the firm-side status through the owning event, once. The portal never shows a state the server has not recorded; for example, it never shows "paid" before the verified payment message.
- **CP-BR-6 Never on behalf for signatures.** No portal state implies a staff signature for the client. A paper signature shows "Signed offline" (AG-15-44; AG05-D1(4)).
- **CP-BR-7 Retain, don't destroy.** No client action deletes a document, answer revision or message. A wrong upload is fixed by uploading the right file with a note (CP1-D18(12)). Suspending or removing access ends sign-in, not data (AG-15 BR-6).
- **CP-BR-8 Client language, firm brand.** Every client string shows in the client's language with the firm's brand. In Release 1 the language is English; the text is kept so other languages add without code change (AG16-88). No firm language list exists.
- **CP-BR-9 No promise of outcome.** Status, step, decision and close wording is written by ExpatReady, and the firm may rename it. CP-01 adds no outcome language of its own. Client text names no regulator or government body as the firm's authority (Rule 7).
- **CP-BR-10 Quiet means no automated outbound.** A "Not started" client or case pauses automatic messages only. Their sign-in and view do not change (CP1-D18(8)).
- **CP-BR-11 Sessions.** A client's session ends after 28 days unused (AG01-29(1)). Each device has its own session. No firm setting exists. A password change or a second-step reset ends every other session (CP-1-96). Two-step sign-in is the client's own choice (AG16-23).
- **CP-BR-12 Email-first.** Every action a client is asked to do is reachable without a login, by the link in the email or WhatsApp message (AG16-92; AG-10-85). Each link opens one action and never the account. It works whatever the portal status is: invited, active, suspended or removed. Each link ends by its own door's rule.
- **CP-BR-13 One record, whatever the door.** An upload, an answer, a signature or a payment writes the same record whether it came from the portal, an email link, a code link, or staff on the client's behalf (AG-10-85 rule 3). The firm sees no difference, except that staff-done items show as received by the firm and a signature is never staff-done.
- **CP-BR-14 The easy-use standard applies to every screen (CP1-D23).** Every client screen follows CP-1-124, CP-1-125 and CP-1-126: one task per screen, a clear "Done" after every action, "Need help?" on every screen, plain words and error messages that say what to do next. A client screen that breaks one of them is not built to this document.
- **CP-BR-15 No notification to staff from client actions.** Activation, upload, to-do completion, questionnaire submit, profile edit and signing notify no staff member (AG07-D20(g); AG07-D6). Three notices exist and are owned elsewhere: a payment (AG-16 group 7, to billing holders), the start of a chat (AG-10 "Waiting on us"), and a burst of failed sign-ins (AG-16 group 8, to Owner and Admin).
- **CP-BR-16 Closed cases are read-only.** A closed case shows in Past cases with its steps, documents, signed agreements, invoices and receipts. It has no to-dos, except that an unpaid invoice can still be paid. Messages and sign-in are unaffected, and questionnaire links stop (CP1-D15; CP1-D12).
- **CP-BR-17 A client word is written once.** Each state word the client reads comes from one list (C2.6.B). The client never sees a staff-only word, such as Quarantined, Superseded, "Sent back" or a status code.

## C2 States

### 6.A Portal access, as the client sees it

`portalStatus` is the target field that holds the state (AG-15 C2). Only `ACTIVE` signs in. A suspended or removed portal stops sign-in and nothing else: every no-login link still works (AG10-D4; AG10-D17(5)).

| State | What the client can do | What the client sees |
|---|---|---|
| No access | Nothing; no account | Sign-in fails with the same message for any email (no enumeration) |
| Invited (`PENDING_ACTIVATION`) | Set a password from the invitation link | The set-password screen. Sign-in gives the wrong-password message, "That email and password don't match.", with "First time here? Open the link in your invitation email." (CP-1-5 rule 5) |
| Invitation expired (7 days) | Press "Email me a new link" (CP-1-6) | "This link has expired." with one button, "Email me a new link". The screen reads the same whatever happens. |
| Invitation expired, access paused or removed by staff | Nothing is sent | "Please contact Maple Immigration." |
| Active (`ACTIVE`) | Everything in scope | Home |
| Paused (`SUSPENDED`) | Nothing in the portal; no-login links work | "Your access is paused. Please contact Maple Immigration." |
| Removed (`REVOKED`) | Nothing in the portal; all sessions end; no-login links work | "Your access has been removed. Please contact Maple Immigration." |
| Invited again after removal | Set a password, then see the consent screen | The set-password screen, then the consent screen |
| Staff changed the email | Keep signing in with the old email; enter the code to move the login | Banner and code screen (AG-15-58; CP-1-73) |
| Signed out by the firm, or one device removed | Sign in again | The sign-in screen; questionnaire work is kept (AG-15-43) |
| Client or case "Not started" | Sign in if active | The normal portal; no automatic emails (CP-BR-10) |
| Employer: corporate files switched off (Super Admin emergency, CP1-D26) | Sign in, see the LMIA files, download documents. Nothing else on a corporate file. A worker's own individual case is not affected. | "This is paused for now. Please contact Maple Immigration." when the employer tries to upload, answer, sign or message, and on employer no-login links. No reason is shown. |

### 6.B What the client reads for each record

The words are written by ExpatReady. The firm may rename step and decision wording (CP1-D18(10)).

**Case**

| Case state | What the client sees |
|---|---|
| Open | The step in plain words, "What happens next", "Last update: <date>" (CP-1-23) |
| Closed, any outcome except the two below, including "Representation ended" | In Past cases: "Closed". How it closed is never shown (CP1-D15; CP1-D17(1)). |
| Closed by Change stream | "Closed", with the new case listed above it |
| Closed as "Opened by mistake" | Hidden from the portal |
| Deleted | Gone |
| Reopened | Back among the open cases |
| Firm-service case, open or done (MS-D16(6)) | "In progress" or "Done" |

**Filing and government step**

| State | What the client sees |
|---|---|
| A filing | Its own progress and requests, one block per filing (AG07-D8(a)) |
| A government step | Its client name and "What happens next" |
| A step recorded in error | Hidden from the client's steps (CP1-D17(4)) |
| A step moved to another person | Shown under the right person |

**To-do**

| State | What the client sees |
|---|---|
| Open item | In To do, with one big button |
| A private adult's open items, on the main client's Still needed list (CP-1-114 rule 5) | "<name>: <n> still needed": the count, never the items |
| Done | Out of To do; "Done" shown once, then in Recent activity |

**Document (the words of AG-15-57)**

| State | What the client sees |
|---|---|
| Needed | "Needed", with "Please upload" and the due date |
| File being checked, or check not possible yet | "Uploaded ✓ — we're checking it" |
| Received | "Received" |
| Accepted | "Accepted" |
| Needs replacing | "Needs replacing", with the firm's reason and an upload button |
| Infected file | The line stays "Uploaded ✓ — we're checking it"; one email asks for a new upload (AG-9-55; AG-15-57 rule 6) |
| Done on behalf | "Received by your case officer on <date> ✓" |
| Not needed | "Not needed", greyed, no action |
| A file the client sent that is kept as an extra | Under "Other documents you sent" (CP1-D17(6)) |

**Questionnaire (one person's part for one filing; AG-7-115)**

| Status | What the client sees |
|---|---|
| `NOT_SENT` | Nothing; no link has gone |
| `SENT` | "To complete" |
| `IN_PROGRESS` | "In progress — <n> of <m> sections done" |
| `SUBMITTED` | "Submitted" |
| `CHANGES_REQUESTED` | "Changes requested", with the firm's note |
| `RESUBMITTED` | "Submitted again" |
| `CONFIRMED` | "Checked by your firm" |
| Done on behalf | "Received by your case officer on <date> ✓" |
| Tab sent to another adult | "<name> is answering this — <n> of <m> sections done" |
| Link expired (30 days since the last send) | "This link has expired." with one button, "Email me a new link" (CP-1-110 rule 5). No case data. The portal is unaffected. |
| Link stopped (taken back, the person's contact changed, or case closed) | "Please contact Maple Immigration." No button. No case data. The portal is unaffected. |

**Review & sign (states owned by AG-07 Chapter 13)**

| State | What the client sees |
|---|---|
| Sent | "Review your details" |
| Confirmed, all correct | "You confirmed on <date> ✓" |
| Flagged, something's wrong | "Sent to your adviser on <date>". No form is offered for signing (AG-7-121). |
| Confirmed an older version (a change not made by the firm) | "Your details changed since you confirmed. Please review again." |
| Corrected by the firm after the client confirmed, including a value staff confirmed from a document with Confirm & use (AG07-D48) | "You confirmed on <date> ✓" (unchanged). Nothing asks the client to review again. Only when staff click **Send again** does the client see the request, with "Corrected by your firm: <item>" at the top (AG07-D46; AG-07 AG-7-121 rule 7a). |
| Form waiting for signature (only approved forms) | "To sign" |
| Form changed by staff after the person was asked to sign it, and not sent again yet | "We are updating this form. Please don't use the copy you printed." (CP1-D33(4)) |
| Signed electronically | "Signed" |
| Signed copy uploaded, not yet checked | "Signed copy received" |
| Signed copy checked, or paper signature recorded | "Signed offline" |

**Agreement or document sent for signature (AG-05 C2)**

| State | What the client sees |
|---|---|
| `SENT`, `VIEWED` | "To sign" (a corporate primary contact who is not the signer: "Waiting for <name> to sign") |
| `PARTLY_SIGNED` | "1 of 2 signed"; the client who signed sees "You signed. 1 of 2 signed." |
| `CLIENT_SIGNED` | "Waiting for the firm" |
| `EXECUTED` | "Signed", with the signed copy and certificate |
| `SIGNED_OFFLINE` | "Signed offline" |
| `DECLINED` | "Declined" |
| `VOIDED` | "Withdrawn by your firm" |
| `EXPIRED` | "Expired" |

There is no countersign-pending state (AG05-D3). A draft is never shown.

**Invoice**

| State (AG-06 C2) | What the client sees |
|---|---|
| `ISSUED` | "To pay" |
| `PARTIALLY_PAID` | "Partly paid. <balance> due." |
| `OVERDUE` | "Overdue" |
| `PAID` | "Paid", with the receipt |
| `PARTIALLY_REFUNDED`, `REFUNDED` | "Paid. Part refunded." or "Paid. Refunded." The invoice is not due again. |
| `WRITTEN_OFF` | "Nothing more to pay" |
| `CANCELLED` | "Cancelled"; the pay page says "This invoice is no longer due. Contact Maple Immigration." |
| `DRAFT`, `VOID` | Never shown |

**Deposit request and trust request (AG-06 C2)**

| State | What the client sees |
|---|---|
| `PREPARED` | Nothing; not sent yet |
| `SENT` | "To pay" |
| `PART_PAID` | "Partly paid. <balance> due." |
| `PAID` | "Paid", with the trust receipt |
| `CANCELLED` | "Cancelled" |

**Payment, receipt, refund**

| State | What the client sees |
|---|---|
| Online payment pending | "We're confirming your payment." |
| Online payment succeeded, or offline payment recorded | "Received", with the numbered receipt |
| Online payment failed | "That payment didn't go through. Try another card." |
| Processor down | "Online payment is temporarily unavailable", with the offline instructions (AG16-17) |
| No connected processor | No Pay button; the offline instructions |
| Refund | The "Refund issued" email; no separate screen (CP-1-99) |
| Credit note | A PDF in the receipts and statements list |

**Message**

| State | What the client sees |
|---|---|
| Sent in portal chat | "Sent" |
| A firm message that went by email because WhatsApp could not be used | "Delivered by email" |
| A reply the client asked for | "Reply needed", then "Replied" |
| Messaging off | The conversation is hidden |

## C3 Data

Names are proposals; the backend lead confirms. Every row carries `firm_id` (built; row-level security in `apps/api/infra/02-rls-policies.sql`).

| Entity | Status | Fields and notes |
|---|---|---|
| Client login record | Built, partly | Built: the login record with `ClientUser.locale`; `ClientCustomerStatus` is only `ACTIVE` or `DISABLED`. Target adds `portalStatus` (`PENDING_ACTIVATION`, `ACTIVE`, `SUSPENDED`, `REVOKED`), the pending email and its code hash (AG-15-58). |
| Organisation party and seat | NEW | The employer is an organisation party. A seat is a `CORPORATE_SEAT` relationship with a firm-set scope (AG-15-12). |
| `ClientPortalSession` | Target (AG-15 C3) | One per device: the person, device, last used, valid. Ends after 28 days unused. Firm can end one or all. |
| `PortalVisibilityConfig` | Table built, no reader | Per case and one firm default: `clientItemsInPortal`, `enableMessaging`, `showFirmProducedDocs`. A new case starts with the first two on and the third off; the firm default starts on (CP1-D31). The old parked fields stay always on. No `PortalAccessPolicy`. |
| `ClientWorkItem` | NEW | One per open ask: `type`, `targetRef`, `status` (not for a document request), `dueAt?`, `completedOnBehalf` (AG-15-18). |
| `PortalActivityEvent` | NEW | `firm_id`, the person, `caseId?`, `eventType`, `occurredAt` (CP-1-89). |
| `FirmBranding` | NEW, owned by AG-01 | Logo, colours, tagline, banner (AG-1-6). No custom domain in Release 1. |
| Questionnaire link record | NEW (CP1-D13) | One per person per case: the family link of the main client, or an adult's own link. Token hash, the person, the case, the channel it went on, and an end date moved to 30 days after each send. A new link is made only when staff change the person's email or phone or press Take back; case close stops it. A client's "Email me a new link" on an expired page renews the same link for 30 days and adds a timeline line (CP1-D25). The record is AG-10-85's link record (field 7). |
| Remembered device for a questionnaire link | NEW (CP1-D19) | The link, a hash of the device token, created, and expires (equal to the link's end). The 6-digit code: its hash, the channel, and a 10-minute expiry. |
| Passkey card flag | NEW (CP1-D22) | On the client account: whether the "add Face ID or fingerprint" card was shown or dismissed. It never shows again after either. |
| Install tip flag | NEW (CP1-D29) | On the client account: whether the "Add <firm> to your home screen" tip was shown and answered. It never shows again after either choice (CP-1-128). |
| Client upload note | Owned by AG-09 (AG-9-69; CP1-D28) | The optional note of up to 300 characters, saved on the file the client uploaded. CP-01 only shows the field; staff see the note on the document and in the "Review document" task. |
| "Added by" marker on a contact | NEW (CP1-D24) | On the adult's contact on `QuestionnaireAssignment` / the person's record: who added it (the main client) and the date, shown to staff as "Added by <main client> on <date>". Set only when no contact was on file (CP-1-104). |
| Preferred channel | NEW fields on AG-10-56's `PartyProfile.preferredChannel` | Who set it (client or staff) and when (CP1-D18(11)). |
| WhatsApp opt-in record | NEW (CP1-D18(11)) | The person, the firm's name, the date, and "set by client in Profile". |
| "Changed by client" marker | NEW | On a profile fact the client edited: who and when; read by the case's "Changed after submission" line (SA1B-D160). |

**Read from other modules, never written here:** `Case`, its steps and `Case.clientLastUpdateAt` (AG-07); `QuestionnaireAssignment`, the review-and-sign record and the facts store (AG-07 Chapter 13; SA-01B); `Document` and its versions (AG-09); `Invoice`, `Payment`, receipts, credit notes, statements, the trust balance, deposit and trust requests (AG-06); agreements, signers and the signed-offline record (AG-05); `Conversation`, `Communication`, `ChatMessage`, `ConsentRecord` (AG-10); `Note.visibility` (AG-13); the person and household records (AG-02).

## C4 Access

No `agent/*` key is ever checked on a client route. Staff keys are AG-15's (AG-15 C4); a portal message is sent with `agent/communication:send-message` (CP1-D32; SA-06). The client side uses the client guards and the record scope below.

| Who | Sees and does | Login |
|---|---|---|
| Main client (individual) | Own cases; the family's to-dos and uploads on the case; own invoices as Bill to party; agreements as signer; own conversation; Profile | Yes (CP1-D9) |
| Adult family member | Only their own tab, Review & sign, and uploads, through their own link | No login in Release 1 |
| Child | Answered on the acting adult's link; the other parent sees it read-only on their own link (CP1-D17(3)) | None |
| Employer primary contact | The firm-set roster of LMIA files; employer items where a file's switch is on; position counts after a decision; invoices billed to the organisation; the organisation's conversation | Yes |
| Employer seat | The same, within its firm-set scope | Yes (Release 1, plan extra) |
| Worker | Their own individual case only | Yes, as an individual client |
| Corporate signer | The signing page only, by the signing link | No portal screen |
| Holder of a no-login link | That link's one action | None |

Enforcement: the client token and guards on every client route; scope from identity; the three per-case switches decide what renders; the server refuses everything else and audits the attempt (CP-1-1).

## C5 Non-functional rules

**Access and quality**
- WCAG 2.2 AA on every client screen, mobile-first (CP-1-88).
- Grade 8 or lower plain words; every acronym explained once (CP-1-126).
- Speed budgets of CP-1-92: reads p95 at most 300 ms, writes p95 at most 600 ms, answer save p95 at most 400 ms.
- Lists are paginated with a stable cursor. File bytes never pass through the API.

**Privacy**
- No client personal data in logs, traces or template-selection logs.
- Passport and financial numbers never go into the content of an email, WhatsApp message or notification.
- The client sees their own data in full and never another person's restricted fields. What the main client sees of another adult follows CP-1-50 and CP-1-104.
- The access token sits in an httpOnly cookie, never readable by page script.
- The installable app stores nothing personal on the device for offline use (CP1-D20; CP-1-128).

**Public surface**
- Sign-in, set-password, forgot-password, "Email me a new link", the code check and every link door are rate-limited per IP and per account or link, token-gated, payload-limited and enumeration-safe. Bot checks apply on public forms.
- Activation and reset tokens are single-use and short-lived. Refresh tokens are stored hashed.
- Upload slots are issued only after type and size checks, with the content type locked, tenant-prefixed keys and a short life. Reads are only for documents in scope.

**Tenants**
- Every client row carries `firm_id`, with row-level security (built). The client plane scales apart from the firm console.

## C6 What is built today

"Built" means merged at backend `ERv2-sanitized@182a935a1` and frontend `ERv2-frontend@b22db39b`.

| Area | Status | Evidence |
|---|---|---|
| Client sign-in, firm select, token refresh, sign-out, CSRF | Built | `apps/api/src/auth/portal/portal-auth.controller.ts:145,175,234,308,433,469,483` |
| The client's own two-step sign-in (authenticator app and passkey) | Built | `apps/api/src/auth/portal/portal-self-mfa.controller.ts` (passkey sign-in options `:161`); passkey enrolment `apps/api/src/auth/portal/portal-account.controller.ts:176` |
| Firm two-step policy for the client pool | Built, dormant and hidden (client two-step is the client's own choice) | `apps/api/src/auth/mfa-policy/mfa-policy-admin.controller.ts:53-56`; checked at `apps/api/src/auth/portal/portal-auth.service.ts:439-445` |
| Password change; other sessions ended on a password change | Built | `apps/api/src/auth/self-password.controller.ts:56`; `apps/api/src/auth/self-password/self-password.service.ts:283` |
| Language setting | Built | `apps/api/src/auth/self-locale.controller.ts:183-208`; column `ClientUser.locale` |
| Data-subject export; failed-sign-in throttle | Built | Backend list at `182a935a1` |
| 28-day idle session | Built | `apps/api/src/auth/authcore/pool-descriptor.ts:130` (`PORTAL_POOL`); `apps/api/infra/18-platform-setting-seed.sql:240` |
| Access token in an httpOnly cookie | Built | Backend list at `182a935a1` |
| `firm_id` and row-level security | Built | `apps/api/infra/02-rls-policies.sql` |
| Frontend: sign-in, firm select, two-step, profile and security pages | Built, real pages | `src/zones/portal/routes.tsx:124-139` |
| Invitation, activation, forgot-password reset | Not built | `apps/api/src/auth/lifecycle/lifecycle-shared.ts:140-142` ("portal lifecycle unwired") |
| Pause and remove access | Not built | No endpoint; `portalStatus` does not exist; `ClientCustomerStatus` is only `ACTIVE` or `DISABLED` |
| Case view, to-dos, documents, questionnaire and family link, Still needed, Review & sign | Not built | No route |
| Signing, pay, receipts, messages, profile edit, employer portal | Not built | No route |
| Every no-login endpoint (upload, questionnaire, signing, pay) | Not built | No route |
| `PortalVisibilityConfig` | Table exists, no reader | `apps/api/prisma/models/identity-auth.prisma:663-672` |
| Client screens beyond sign-in and profile | Fixtures only, no backend | `src/features/client-portal/**` |

`apps/api/src/auth/portal/portal-suspended-readonly.interceptor.ts` is the firm-suspended block. It is not client suspension.

## C7 Tests that cross cards

Each test names the cards it covers. Names and amounts are the Maple Immigration example.

- **US-1 Activate.** Given Client C invited Client B on Thu 5 Nov, when Client B sets a password within 7 days, then he lands on a Maple-branded home, is `ACTIVE`, and no staff member is notified. Given the link has expired, when Client B opens it, then he sees "This link has expired" with "Email me a new link", and nothing shows whether his email exists. *(CP-1-5, CP-1-6)*
- **US-2 Status, not workings.** Given the step "File preparation" is named "Preparing your application", when Client B opens his case, then he sees only that name with "What happens next", and no internal name, readiness, deficiency or internal note, in the screen or in the server's answer. *(CP-1-23, CP-1-25)*
- **US-3 Upload, replace, re-upload.** Given a requested bank statement, when Client B photographs two pages, then one new file shows "Uploaded ✓ — we're checking it", and, once checked, "Received", and no staff member is notified. When Client C marks it Needs replacing with "Photo is blurry", then Client B sees "Needs replacing" and that reason, and uploads again; the new file is added beside the first, which stays until staff remove it. *(CP-1-38, CP-1-39, CP-1-40, CP-1-41)*
- **US-4 Questionnaire on two devices.** Given Client B answers on a laptop while uploading his passport from his phone, then neither signs out and the laptop resumes at the same question. Given two required answers are empty, when he submits, then the tab reads "Submitted" and the two answers show on Still needed. Given Client C sends one answer back, then only that answer opens, with his note. *(CP-1-7, CP-1-46, CP-1-47)*
- **US-5 Pay.** Given a CAD invoice and a connected processor, when Client B pays, then the payment is on Maple's account in CAD, and the invoice shows Paid with a receipt only after the verified message. Given Client F records his e-transfer, then it shows Paid with a receipt. Then only billing holders get the Payments notice. *(CP-1-60, CP-1-61, CP-1-62)*
- **US-6 Sign.** Given an agreement for Client B and Client A, when Client B opens the to-do, then he reaches AG-05's signing page, consents, signs, and sees "You signed. 1 of 2 signed." When Client A has signed and no stored signature was applied, then his to-do reads "Waiting for the firm" until the countersign. Given a stored signature was applied at send, then it reads "Signed" at once. Given a paper signature, then it reads "Signed offline". *(CP-1-53, CP-1-54, CP-1-55, CP-1-57)*
- **US-7 Done on behalf.** Given Client C marked Client B's emailed birth certificate "Done on behalf of client", then Client B sees "Received by your case officer on 3 Nov ✓", and a later upload of it is kept for review. *(CP-1-32, CP-1-33, CP-1-34)*
- **US-8 Employer.** Given Client B's Kitchen has four LMIA files and Maple places three in scope, when Client B signs in as the primary contact, then three files show with step and status, and no workers, milestones or candidates. On a file whose switch is on, the employer's items show by step; on a file whose switch is off, none show. *(CP-1-21, CP-1-77, CP-1-78, CP-1-81, CP-1-83)*
- **US-9 Worker.** Given a worker with an individual case, when Maple invites them, then they see only their own case. *(CP-1-82)*
- **US-10 Paused, removed.** Given Client B is signed in on two devices, when Maple pauses his access, then the next action on either shows "Your access is paused. Please contact Maple Immigration." When Maple removes it, then both sessions end at once and his data stays. His emailed pay and upload links still work. *(CP-1-12)*
- **US-11 Isolation.** Given Client B is signed in, when he requests another client's case or document by id, then nothing is returned and the attempt is audited. *(CP-1-1, CP-1-2)*
- **US-12 Not started.** Given an imported client, then no automatic invitation or email is sent. After Maple switches them on and invites them, activation and automatic emails work. A "Not started" client who is already active signs in as normal. *(CP-1-5, CP-1-17)*
- **US-13 Family link and Still needed.** Given case C-2026-00012 with Client B, Client A and Client D (8), when Client B opens the family link and enters the code, then he sees "Still needed" and three tabs; the marriage date is asked once and shows read-only on Client A's tab. When he presses "Send to Client A", then her link works only after the code sent to her email, and Client B sees "Client A: 3 still needed", not her answers. Given Client B returns for a second case, then his date of birth is not asked and his address shows "Still true?". Given Client A uploads her language test, then it leaves her list at once. Failure: given an expired link, then "This link has expired." shows with "Email me a new link" and no case data. *(CP-1-103, CP-1-104, CP-1-106, CP-1-110, CP-1-114)*
- **US-14 Review & sign.** Given Client C sent Review & sign, when Client A opens it on her phone, then she sees a plain summary of her own facts and the household facts, taps "All correct" with the consent step, prints, signs and uploads IMM 5476, and the record keeps the time, facts version, channel and consent evidence. When Client B taps "Something's wrong" and writes "My middle name is Client N", then the note reaches Client C's To-review list, no fact changes, and no form is offered for signing. Given staff later correct Client A's address, then her link still reads "You confirmed on <date> ✓" and nothing is re-sent by itself (AG07-D46). Failure: given a government form that does not accept an electronic signature, then only "Print, sign and upload" is offered. *(CP-1-117, CP-1-118, CP-1-119, CP-1-120, CP-1-121, CP-1-122)*
- **US-15 Expired invitation, self-service.** Given Client C invited Client B on Thu 5 Nov and Client B opens the link on Fri 13 Nov, when he presses "Email me a new link", then a fresh 7-day invitation goes to the email on record, the earlier link stops, the record shows "New invitation sent at the client's request", nobody is notified, and the screen reads the same whether or not an email exists. Given Maple paused his access, then the screen says "Please contact Maple Immigration." and nothing is sent. *(CP-1-6)*
- **US-16 Past cases.** Given Client B's work-permit case closed as Completed on Wed 2 Dec, when he opens Past cases on Sun 10 Jan, then it shows "Closed", its steps, documents, signed agreements, invoices and receipts, no to-dos, and how it closed is not shown. An unpaid invoice on it can still be paid. Given a case closed as "Opened by mistake", then it is hidden. *(CP-1-130, CP-1-60)*
- **US-17 Code once per device.** Given Maple emailed Client B's family link, when his cousin opens a forwarded copy, then a 6-digit code goes to Client B's email, so the copy opens nothing. When Client B opens his own link and enters the code, then his device is remembered until the link ends, and a second visit asks for no code. Given Client B is signed in to the portal, then the code is skipped. Failure: given a code older than 10 minutes, then it is refused and a new one can be sent. *(CP-1-110)*
- **US-18 The release usability gate.** Given the release build and five test people, including people over 50 and people with English as a second language, when each does the seven tasks unaided, then every task passes only if at least 4 of the 5 finish it. Anything two or more get stuck on is fixed and tested in a second round before release. *(CP-1-127)*
- **US-19 Send to uses the contact on file.** Given Client C holds priya.sharma@mail.example, when Client B presses "Send to Client A", then her own link goes to that address and nothing Client B types replaces it. Given Client A has no contact on file, when Client B enters one and sends, then the link goes there, her record shows "Added by Client B on <date>", and Client C sees it. Failure: given Client B types his own email, then the dialog says "That's your own email. Enter Client A's." and nothing is sent. *(CP-1-104)*
- **US-20 Renewing an expired questionnaire link.** Given Client A's own link of 2 Nov expired, when she opens it on 5 Dec and presses "Email me a new link", then the same link is sent to her contact on file and works for 30 days, the code check still applies on a new device, the case timeline reads "Questionnaire link renewed at the client's request", and nobody is notified. Failure: given the case closed, Client C took the link back, or Client A's contact changed, then nothing is sent and the page shows "Please contact Maple Immigration." *(CP-1-110, CP-1-104)*

---

# Part D — Appendix

## D1 Decisions that change this epic

Product-wide rules (apply here as everywhere; home: Agent `00-Overview` → "Product rules every epic follows"): AG16-11, AG16-31, AG16-42, AG16-60, AG16-76, AG16-88, AG16-89, AG16-92, Rule 7, Rule 9, X-1, X-2. The "AG16" prefix is historical. Full text of every decision: `FINAL-SuperAdmin-FR/TEMPLATE-MAP-working_2026-10-10.md`.

Where a row says "Part C2", "Part C3" and so on, it means that section of this document's Part C. Card IDs are v1.0 cards.

**New in v1.4 (the product owner, 15 Dec: "Yes, all", the small points answered as one list):**

| Decision | What was decided | What it changes in CP-01 | Where (v1.4) |
|---|---|---|---|
| CP1-D33 (15 Dec) | (1) With the portal switched off for a case, Review & sign still goes out; its link opens only the review and the signing. (2) A person's main phone is kept once. (3) A form that is filled in on a government website is never offered to sign. (4) A form that staff change after the client printed it: the signing page says so, and the new email says that it replaces the old one. Home: CP-01. | Closes Q43, Q45 and Q48. A new line on the signing page. | CP-1-103 rule 9 · CP-1-117 rules 1, 5 and 5a, tests · CP-1-73 rule 1a · Review & sign states table |
| SA1B-D241 (1) (15 Dec) | What depended on a question that an answer has hidden disappears too, unless another part of its condition still holds (home SA-01B SA-1B-14 rule 4a). | Closes Q47. | CP-1-46 rule 3 |
| AG09-D24 (2)(4) (15 Dec) | The questions of an identity document that no machine can read are asked of the client too; staff who may edit documents confirm a document's dates (home AG-09). | An unreadable passport asks its questions as normal. How staff confirm the dates is said once. | CP-1-106 rules 5 and 6, a test |

**New in v1.3 (the product owner, 14 Dec):**

| Decision | What was decided | What it changes in CP-01 | Where (v1.3) |
|---|---|---|---|
| SA1B-D230 (14 Dec) | An unexplained history gap is a red line for staff; "Still true?" is confirmed by the adult's All correct at Review & sign, and what is left is one line per person for staff at Record submission (home SA-01B SA-1B-15, SA-1B-266). | Review & sign lists the person's earlier answers not yet confirmed under "From your last application: check these"; All correct confirms them. An unanswered "Still true?" is no longer a warning on forms. The client sees no red line and no Submit anyway: both are on staff screens. | CP-1-106 rule 3, states · CP-1-117 rules 3a, 4, 10, a test |
| AG07-D59 (14 Dec) | An approved or signed viewer form whose fact changed keeps its approval and shows the staff red line "Out of date" with Update form; a filed form never changes (home AG-07 AG-7-109). | The signing step does not offer a form staff see as "Out of date", prepared copies included. The client sees no red line. | CP-1-117 rule 5, a test |

**New in v1.2 (the product owner, 13 Dec):**

| Decision | What was decided | What it changes in CP-01 | Where (v1.2) |
|---|---|---|---|
| AG07-D48 (13 Dec) | "Confirm & use" keeps the client's All correct: a fact changed by staff confirming a document is a staff action (home AG-07 AG-7-121 rule 7b). | A value confirmed from a document after All correct does not ask the client to review again; Send again stays optional. | CP-1-117 rule 8, states, a test; Review & sign states table |
| AG07-D46 (13 Dec) | A staff edit after the client's All correct counts as checked; sending it back to the client is optional (home AG-07 AG-7-121 rule 7a). | A firm correction does not change what the client sees or ask them to review again; they see it only if staff click Send again. | Review & sign states table |
| SA1B-D191 (13 Dec) | Travel dates, purpose of visit and the Canada contact offer "Same as <name>", linked until edited (home SA-01B SA-1B-10 rule 6). | Another family member's tab offers "Same as Client B" (or the first family member who answered) on these four fields. | CP-1-106 rule 1 |
| SA1B-D188 (13 Dec) | A relative a form lists but who is on no filing is saved as a person and asked as a card in the tab of the person who lists them (home SA-01B SA-1B-215 rule 13). | No extra tab for such relatives; a card in the lister's tab, read-only on another tab that lists them. | CP-1-103 rule 10 |
| SA1B-D187 (13 Dec) | Each fact is asked once, in the tab of the person it is about, across all that person's open filings (home SA-01B SA-1B-215 rule 12). | A person's tab joins their filings' questions; Filing questions show under each filing's name; a question about another person is asked only in that person's tab. | CP-1-103 rule 8 · CP-1-106 rule 9 |

**New in v1.1 (X-10, the product owner, 12 Dec):**

| Decision | What was decided | What it changes in CP-01 | Where (v1.1) |
|---|---|---|---|
| X-10 (12 Dec) | Touch targets are 44 × 44 CSS px on phones and on client-facing screens; staff desktop keeps compact sizes. One rule in the shared button, no firm setting. | The target-size rule of CP-1-88 changes from 24 by 24 to 44 by 44 CSS pixels; one test added. Nothing else in CP-01 changes. | CP-1-88 rule 2 and the tests of CP-1-88 |

**New in v1.0: the CP-01 review (the product owner, 24–25 Nov; CP1-D24 – CP1-D29 are the 25 Nov answers to the open questions):**

| Decision | What was decided | What it changes in CP-01 | Where (v1.0) |
|---|---|---|---|
| CP1-D13 (24 Nov) | One questionnaire link per person per case. Every send (reminder, Resend, "Changes requested", "Send for review & sign") sends the same link and moves its end to 30 days after that send. A new link is made, and the old one stops, only when staff change the person's email or phone, or press Take back. Case close stops every link. Refines CP1-D12. | The link keeps one address for life; a resend extends it instead of replacing it. | CP-1-110 · CP-1-104 · CP-1-103 |
| CP1-D14 (24 Nov) | An expired portal invitation: the client presses "Email me a new link" and a fresh 7-day invitation goes to the email on the record. The screen reads the same whatever happens. If staff paused or removed the access, it says "Please contact <firm>" and sends nothing. Shows on the timeline as "New invitation sent at the client's request"; nobody is notified. | Closes v0.16 Q3. The expired screen has one self-service button. | CP-1-6 |
| CP1-D15 (24 Nov) | A closed case stays visible to the client, read-only, under "Past cases" with the status "Closed". It shows steps, decisions, documents (following the visibility switches), signed agreements, invoices and receipts. An unpaid invoice can still be paid. How the case closed is never shown. A reopen puts it back among open cases. | New card and ID CP-1-130. | CP-1-130 · CP-1-29 |
| CP1-D16 (24 Nov) | The case shows "Your contact: <full name>, <firm>" with the firm's phone and email. The name is the case officer; with none, the lead representative. A staff member's personal phone or email is never shown, and there is no setting. | Closes v0.16 Q1. CP-1-28 no longer says "unless the firm opted in". | CP-1-28 · CP-1-125 |
| CP1-D17 (24 Nov) | Client side of the 22–23 Nov rulings and two standards fixes: (1) close outcomes: "Representation ended" shows as "Closed", "Opened by mistake" is hidden, a deleted case is gone; (2) the code for an adult's own link goes on the channel the link went on; (3) a child's tab is edited only on the acting adult's link, and the other parent sees it read-only on their own link; (4) a government step marked "Recorded in error" is hidden from the rail; (5) "Ask client to renew" shows as a document marked "Needs replacing" with a reason line and the upload link; (6) files the client sent show under "Other documents you sent"; (7) "Recent activity" on the home page replaces "What's new"; (8) employer questionnaires and document requests also go by email with no-login links; (9) accessibility moves from WCAG 2.1 AA to 2.2 AA. | (1) CP-1-130, CP-1-29; (2) CP-1-110; (3) CP-1-104, CP-1-103; (4) CP-1-23; (5) CP-1-38, CP-1-114; (6) CP-1-137, CP-1-25; (7) CP-1-20 (CP-1-72); (8) CP-1-77; (9) CP-1-88. | As listed |
| CP1-D18 (24 Nov) | The old open questions are closed: (1) profile edits apply at once, shown as "Changed by client", no notification (closes Q17); (2) one person who is a client and an employer contact has one login and switches between "Me" and the organisation (Q18); (3) the employer portal lists every invoice billed to the organisation, including on a worker's case (Q19); (4) a primary contact change removes the old contact's access and invites the new one (Q21); (5) no separate consent panel; the unsubscribe link and STOP work (Q23); (6) no "paper only" flag; the invitation reminder row can be Off (Q24); (7) the conversation shows portal chat, WhatsApp and email replies, each with a channel badge (Q10); (8) "Not started" pauses automatic messages only (Q11); (9) a corporate signatory gets no portal screen and signs by AG-05's no-login link (Q14); (10) outcome and close words are written by ExpatReady and the firm may rename them; (11) the client may choose email or WhatsApp; WhatsApp records their opt-in (Q25); (12) no client delete (Q16). | Open questions of v0.16 §13 move to the "Closed" list in D3. New IDs CP-1-134, CP-1-135, CP-1-136. | (1) CP-1-73 · (2) CP-1-134 · (3) CP-1-135 · (4) CP-1-77, CP-1-94 · (5) CP-1-73, Part A pointer CP-1-70 · (6) CP-1-5 · (7) CP-1-67 · (8) CP-1-5, CP-1-12 · (9) CP-1-53, CP-1-77 · (10) CP-1-29, CP-1-23 · (11) CP-1-73, CP-1-136 · (12) CP-1-37, CP-1-38 |
| CP1-D19 (24 Nov) | A questionnaire link asks for a 6-digit code once per device. The code goes to the email or WhatsApp the link went to; it works 10 minutes; a new code cancels the old one. The device is then remembered for the link's life. A client signed in to the portal skips the code. Upload, signing and pay links do not change. | CP-1-104's code check becomes its own rule, CP-1-131. | CP-1-110 · CP-1-131 |
| CP1-D20 (24 Nov) | The portal can be installed as a firm-branded home-screen app. No app store, no push notifications, nothing personal stored for offline use. A native app is Release 2. | New card and ID CP-1-128. | CP-1-128 |
| CP1-D21 (24 Nov) | English only in Release 1, with browser translation supported on purpose. Pages carry their language so the browser can translate them in one tap. Each questionnaire page says "Please answer in English." French is the first language added later. | New card and ID CP-1-129. AG16-88 stands. | CP-1-129 · CP-1-112 |
| CP1-D22 (25 Nov) | Built passkeys are suggested once. After the first sign-in, one card: "Sign in faster and safer next time: add Face ID or fingerprint", with Add and Not now; it never shows again. Sign-in with a passkey alone is Release 2. | New ID CP-1-133. | CP-1-15 |
| CP1-D23 (25 Nov) | The portal is easy for every client. (1) The home page answers, in order: what to do, where the case is (step plus "What happens next"), what we received, what is owed, the Last update date, who to contact. (2) Five sections: Home, To do, Documents, Messages, Payments. (3) One task per screen. (4) A clear "Done" after every action. (5) "Need help?" on every screen. (6) Plain words at grade 8 or lower; error messages say what to do next. (7) Sign-in never traps. (8) Safe without being hard. (9) Release gate: 5 non-technical people do 7 tasks unaided; at least 4 of 5 finish each task. | A chapter of its own (Chapter 2) and new IDs CP-1-123 – CP-1-127, CP-1-132. SA-01B gains the "What happens next" line per step. | (1) CP-1-20, CP-1-132 · (2) CP-1-19, CP-1-123 · (3) and (4) CP-1-124 · (5) CP-1-125 · (6) CP-1-126 · (7) CP-1-14, CP-1-5, CP-1-6 · (8) CP-1-110, CP-1-7 · (9) CP-1-127 |
| CP1-D24 (25 Nov) | "Send to <name>" uses the contact on file: (1) when the adult has an email or WhatsApp number on file, the link goes there and the main client cannot change it; (2) when none exists, the main client adds one, saved as "Added by <main client> on <date>" and visible to staff; (3) a contact the main client types never replaces one staff hold; (4) if the main client types their own email or number, the dialog says "That's your own email. Enter <name>'s." and sends nothing. Closes Q41. | CP-1-104 rules 2 and 10, field 7, tests; Part C3 marker | CP-1-104 · AG-7-114 |
| CP1-D25 (25 Nov) | A client renews an expired questionnaire link: the expired page shows "Email me a new link"; it resends the same link, renewed for 30 days, to the contact on file the link went to; it uses AG-10's send path and consent gate; the timeline reads "Questionnaire link renewed at the client's request" and nobody is notified; it is rate-limited and the code check still applies; nothing is sent, and the page shows "Please contact <firm>", when the case is closed, the link was taken back or the contact changed. Closes Q42. | CP-1-110 rule 5, tests, non-goals; Part C2 link rows; US-20 | CP-1-110 · AG-10-85 rule 9 · AG-7-114 |
| CP1-D26 (25 Nov) | The employer during the corporate emergency switch-off, the same as a firm suspension (SA3-S2) for corporate files only: the employer signs in, sees LMIA files and downloads; upload, questionnaires, signing and messaging on a corporate file are refused with "This is paused for now. Please contact <firm>." with no reason; employer no-login links show the same; automatic chases to the employer pause; staff deadline reminders continue (AG17-D37); a worker's own individual case is not affected. Closes Q20 (b). | CP-1-77 rule 17, tests; Part C2 state row | CP-1-77 · AG-17 US-12 |
| SA-03 catalogue row #18; CP1-D3; SA3-D20 (25 Nov) | The client portal module, which includes the employer portal, is on every plan; only extra employer seats are a plan extra. AG17-D35's "if a plan lacks the employer portal" is a fallback, not a plan that exists. Closes Q20 (a). | CP-1-77 rule 16 | CP-1-77 · AG-17 US-12 |
| CP1-D27 (25 Nov) | The client words for decision outcomes live in the pack: each outcome, including Approved and Refused, carries a client name written by ExpatReady, renamed through `FirmNameOverride` (SA-1B-272). No promise, no blame, no regulator name. Closes Q40. | CP-1-29 rule 1, fields 3 and 7, tests | CP-1-29 · SA-01B · AG-07 Decision card |
| CP1-D28 (25 Nov) | Every client upload, in the portal and on the no-login upload page, shows an optional "Add a note for your firm (optional)" field of up to 300 characters, saved on that file and shown to staff on the document and in the "Review document" task; nobody is notified. The shared component is AG-9-69 (home AG-09). Closes Q39. | CP-1-38 rule 9, tests; CP-1-37 rule 5; Part C3 row | CP-1-37 · CP-1-38 · AG-9-69 |
| CP1-D29 (25 Nov) | Four small screen details: (1) an address that matches no firm shows "We couldn't find this address. Please use the link in your firm's email." with no firm list; an old address redirects for 90 days (SA2-D8), then shows this page; (2) "My devices" shows device type, browser, "Last used" and "This device", each with Sign out, and no location; (3) a one-time "Add <firm> to your home screen" tip at the second sign-in on a phone, never with the passkey card; (4) the second round of the release test uses five new people with the same mix. Closes Q35 – Q38. | CP-1-4 rule 7; CP-1-7 rule 4; CP-1-128 rule 7; CP-1-127 rule 4; Part C3 flag | CP-1-4 · CP-1-7 · CP-1-128 · CP-1-127 |
| CP1-D30 (25 Nov) | The address `<firm>.expatready.com` is accepted for Release 1. No screen, email or message shows "Expat Ready"; the one exception is that web address, until the firm's own domain arrives in Release 2 (AG01-14). Closes Q4. | CP-1-86 names the address as the one place the platform name appears | CP-1-86 |
| CP1-D31 (25 Nov) | A new case starts with the portal switch on (the firm default starts on), messaging on and firm-produced documents off. The firm changes the default; staff change any switch per case. Closes Q5. | The starting values are stated where the switches are used | CP-1-25 · CP-1-30 · CP-1-67 · Part C3 |
| CP1-D32 (25 Nov) | A portal message is sent with `agent/communication:send-message`, the same key as any client message; `agent/portal:message` is withdrawn (SA-06). Whether messaging is on for a case stays with AG-15-14's key. Closes Q31. | The staff key for a portal message is stated | CP-1-67 · Part C4 |
| AG-16-66 (25 Nov, settled by the documents) | The firm edits or switches off the client consent screen in Settings → Advanced → Legal settings. Closes Q33. | CP-1-5 rule 3 | CP-1-5 |
| AG-1-4 (25 Nov, settled by the documents) | The firm's phone and email shown to clients are the firm profile's public phone and email. Closes Q34. | CP-1-28, CP-1-125, CP-1-86, CP-1-5 | CP-1-28 · CP-1-125 · CP-1-86 |

**Held-items rulings that change CP-01 (the product owner, 22–23 Nov):**

| Decision | What was decided | What it changes in CP-01 | Where (v1.0) |
|---|---|---|---|
| SA1B-D155 (22 Nov) | One relationship model on the people. Staff or the client record only the base links (parent of, legal guardian of, spouse or partner, sibling), each Yes, No or Not recorded; the rest is worked out and never typed. | The questionnaire family section asks the base links; a link left Not recorded shows nothing. | CP-1-103 · CP-1-112 |
| SA1B-D157 (23 Nov) | The questionnaire link goes on any channel the person can receive; email is mandatory for a client; a person with neither email nor WhatsApp cannot be sent a link. | Send is greyed with "No email or WhatsApp — add one to send the link"; edge case for a person with neither; email asked at client creation. | CP-1-103 · CP-1-110 · CP-1-112 |
| SA1B-D159 (23 Nov) | "Representation ended" closes a case at any time and leaves each filing's true status. | The client sees "Closed" (CP1-D17(1)); no other word is shown. | CP-1-130 · CP-1-29 |
| SA1B-D160 (23 Nov) | "Tell IRCC if this changes": reporting duties after submission are shared sets of facts, watched from submission to the end of the after-decision steps. | A client's profile edit of a watched fact shows "Changed after submission" to staff (CP1-D18(1)); nothing new for the client to see. | CP-1-73 |
| SA1B-D162 (23 Nov) | A document that will fail its validity rule gets "Ask client to renew" and an Automatic messages row, default "Ask me first". | The client sees it as a document marked "Needs replacing" with a reason and the upload link (CP1-D17(5)). | CP-1-38 · CP-1-114 |
| SA1B-D163 (23 Nov) | The Reader reads documents on every plan; "AI on" means the Owner's AI switch. | The upload-first questionnaire step hides the supplied fields only when the Reader read the document and the Owner's AI switch is on. | CP-1-106 |
| SA1B-D167 (23 Nov) | A government step can be moved to the right person or marked "Recorded in error". | A step marked "Recorded in error" is hidden from the client's rail; a moved step shows under the right person (CP1-D17(4)). | CP-1-23 |
| SA1B-D168 (23 Nov) | "Send again" also covers a form approved after the person's Review & sign; the request opens on what is left. | The client sees only what is left: the signing of that form, or the review and the signing. | CP-1-117 · CP-1-114 |
| SA1B-D171(1) (23 Nov) | A person added after the family link was sent gets a tab; one click sends the family link again; other tabs are untouched. | A new person's tab appears on the family link; "Staff to fill" shows when the portal is off for the case. | CP-1-103 |
| SA1B-D172 (23 Nov) | Delete for a client or case with no history; "Opened by mistake" close for the rest. | A case closed as "Opened by mistake" is hidden from the portal; a deleted case is gone (CP1-D17(1)). | CP-1-130 |
| SA1B-D173 (23 Nov) | An adult acts for every child, in every kind of application. Everything for a child goes to the acting adult; where the pack's form line says the minor co-signs from 14, a minor aged 14 or older co-signs by hand on the paper form, through the acting adult. | The acting adult gets the child's links and answers on the child's tab; nothing is sent to a child. | CP-1-104 · CP-1-117 |
| SA1B-D174 (23 Nov) | A questionnaire reminder goes to whoever holds the link for that tab. | An adult's own link gets its own reminder; the main client's reminder covers the family link; a child's tab is reminded to the acting adult. | CP-1-114 · CP-1-104 |
| SA1B-D175 (23 Nov) | "Keep as extra" on the To file list: staff file a document under "Extra (not on the checklist)". | The client sees files they sent under "Other documents you sent" (CP1-D17(6)). | CP-1-137 · CP-1-44 |

**Already decided, applied in v1.0 without a new ID:**

| Decision | What was decided | What it changes in CP-01 | Where (v1.0) |
|---|---|---|---|
| AG07-D20(g) · AG07-D6 | Staff are notified only when someone is handed work. A client upload or first portal login raises no staff notification; it shows on the case. A payment raises only the AG-16 group 7 (Payments) notice to billing holders. | Every "notify the officer" removed from activation, completion, upload, profile edit and signing. | CP-1-5 · CP-1-32 · CP-1-38 · CP-1-73 · CP-1-53 |
| AG01-29(1) | Sign-out after 28 days unused stays (built: `apps/api/src/auth/authcore/pool-descriptor.ts:130`, PORTAL_POOL; `apps/api/infra/18-platform-setting-seed.sql:240`). | The client's session ends after 28 days unused, not "never". | CP-1-7 · Part C1 (CP-BR-11) |
| AG16-23 | Client two-step is the client's own choice; the firm has no "require" setting; the built firm policy stays dormant and hidden. | Login asks for the second factor only when the client turned it on. | CP-1-15 |
| AG15-D4 | The portal invitation lasts 7 days, fixed; a resend gives a fresh 7 days. | The invitation and expired screens say 7 days. | CP-1-5 · CP-1-6 |
| CP1-D11 (14 Nov) | The firm's web address `https://<firm>.expatready.com` shows its branding and scopes the sign-in. | Kept as the address rule (see the v0.16 row below). | CP-1-4 |
| AG7-D24 (AG07-D15) · AG-15-58 | A client email changed by staff moves the login only after the client confirms a 6-digit code sent to the new address. | The portal shows a banner and the code screen. | CP-1-73 |
| Decision log 11 Oct, "client consent screen"; Q20 consent loose ends | The client sees a consent screen at first entry, on from day one; the firm may edit it or switch it off; consent appears before the questionnaire, wherever the client enters first. | A consent screen at first entry, in the portal or on the family link. | CP-1-5 · CP-1-103 |
| AG07-D22 (Q49) · AG07-D23 (2) · SA3-D20 | Employer seats are Release 1 and a separate on/off plan extra the owner switches on. | Seats are Release 1, a plan extra; v0.16's Release 2 label removed. | CP-1-77 · CP-1-94 |
| CP1-D9 (see the v0.16 row below) | Only the main client logs in during Release 1. | Adult family members use their own link. | CP-1-94 · CP-1-104 |
| AG15-D9 (R17) | Three per-case switches only: portal (`clientItemsInPortal`, AG-15-47), messaging (`enableMessaging`), "Show firm-produced documents" (`showFirmProducedDocs`, default off). No per-type gate, no `PortalAccessPolicy`, no "updates" toggle; trust balance always shown; `PortalBranding` is `FirmBranding`. | See the v0.16 row below; the trust-balance and branding corrections are new in v1.0. | CP-1-25 · CP-1-30 · CP-1-59 · CP-1-86 · Part C3 |
| AG16-88 | Release 1 is English only, translation-ready; no firm locale list. | French (fr-CA) user stories and wording removed; the language setting stays and offers English; no language switch in the wizard. | CP-1-129 · CP-1-112 · CP-1-73 · CP-1-44 |
| Decision log 11 Oct item 16; AG13-D14(21) | Client step names are written by ExpatReady per step (staff name and plain client name); the firm may rename them; no expert sign-off. | `stageLabelMapJson` mapping language and the unmapped-step fallback (CP-1-24) removed. | CP-1-23 |
| AG07-D8(a) | One case with several filings in Release 1. | The client sees each filing's progress and requests. | CP-1-23 |
| AG-15-54 · AG16-42 | "Last update: <date>" on the case, set only by "Tell the client". | The date shows on the case and on the home page. | CP-1-23 · CP-1-20 |
| AG-15-57 · AG07-D1 · AG07-D29 | The client's five document words: Needed, Received, Accepted, Needs replacing, Not needed. | "To provide", "Please upload again" and "checking" replaced; while a file is checked: "Uploaded ✓ — we're checking it". | CP-1-38 · CP-1-30 · Part C2 |
| AG-7-115 | The seven questionnaire statuses: NOT_SENT, SENT, IN_PROGRESS, SUBMITTED, CHANGES_REQUESTED, RESUBMITTED, CONFIRMED. | Client words keyed to those seven. | Part C2 (C2.6.B) |
| AG05-D2 · AG05-D3 | PARTLY_SIGNED reads "1 of 2 signed"; CLIENT_SIGNED reads "Waiting for the firm"; there is no COUNTERSIGN_PENDING. | Agreement states corrected. | CP-1-53 · Part C2 |
| AG09-D16(5) | A document request ends only by Accept or Not needed; it has no withdraw. | CP-1-36's "withdrawn work item leaves the list" no longer applies to a document request; another kind of work item staff remove still leaves the list. | CP-1-30 |
| AG12-D43(1) | A paid-consultation request with empty trust payment details never waits. | The "waits with the firm" line of CP-1-98 removed. | CP-1-60 |
| AG-06 / AG-15-23 money states | WRITTEN_OFF, refunds and trust or deposit request states. | Missing money states added. | CP-1-59 · CP-1-60 · Part C2 |
| AG16-69 | Interac payment reference: evidence before build. | Pointer to the reference on the pay screen. | CP-1-60 |
| AG16-17 | Payment account down: money never falls back. | "Online payment is temporarily unavailable" plus the firm's offline instructions. | CP-1-60 |
| SA1B-D125 (4 Nov) | An officer's correction updates the person's record and the client sees it before signing. | "Corrections first" on Review & sign; no signing after "Something's wrong"; only approved (GENERATED) forms appear for signing (AG-7-121 rules 3–5). | CP-1-117 |
| AG-10-85 | The one list of no-login links: questionnaire, upload by code, signing, payment, booking, assessment. | CP-01's own door list becomes a pointer; CP-1-93 → AG-10-59, CP-1-97 → AG-9-69, reminders → AG-12 and AG-7-120, CP-1-120 channel list → AG-7-121 rule 6. | Part A pointers · CP-1-67 · CP-1-38 · CP-1-114 · CP-1-117 |
| BUILD-60 (20 Nov) | "Built" means merged at backend `ERv2-sanitized@182a935a1` and frontend `ERv2-frontend@b22db39b`. | Each card's Status line says Built, Partly built or Not built with one line of evidence; "mock screens, no backend" corrected for sign-in. | Every card · Part C6 |
| Clean-up | Q25 and Q16 answered by CP1-D18; CP-1-65 cited closed Q15; stale `AG-xx:n` line citations, AG-8 references (AG-08 is retired) and the AG-09 v2.1 pointer. | All replaced by card IDs; the v0.16 "Citation keys" paragraph is dropped. | Throughout |

**Carried from v0.16 ("Decisions that change this epic"; the "Where" column now names v1.0 cards):**

| Decision | What was decided | What it changes in CP-01 | Where (v1.0) |
|---|---|---|---|
| AG16-92 | Email-first: the portal is optional | Action links in client email and WhatsApp are no-login token links; no "behind login" | Part A pointer CP-1-69 · CP-1-32 · CP-1-110 |
| CP1-D11 (14 Nov) | The firm's web address shows its branding and scopes the sign-in; the built login stays; the shared page keeps the picker. | Address `https://<firm>.expatready.com`; the firm comes from ExpatReady's own list of firm addresses, never from a header the browser sends; only that firm's accounts sign in there, with no picker | CP-1-4 |
| X-2 | One person record per real person; a family member is not a login | The main client sees family members' answers on shared cases (a minor's always; an adult's unless staff tick "Keep private from the principal") | CP-1-103 · CP-1-104 · CP-1-112 |
| AG07-D1 | One document-status list | The client's five document words | CP-1-38 · Part C2 |
| AG07-D8(a) | Several filings in one case | Each filing with its own documents, forms and steps | CP-1-23 |
| AG19-D10 (22 Oct) | Phone scan for clients on the no-login upload link and in the portal | Pointer to AG-19's phone scan | CP-1-41 |
| AG19-D6 (22 Oct) | A document can hold several files (parts) | An added file is a part, not a new version | CP-1-38 |
| AG19-D18 (23 Oct) | Client uploads always add, never replace | Every client upload is a part; the client has no Replace or Remove | CP-1-32 · CP-1-38 |
| AG19-D19 (23 Oct) | An upload to an Accepted document attaches as a part; the status does not change | An upload after acceptance leaves it Accepted | CP-1-32 |
| AG19-D49 (23 Oct; narrowed by AG19-D50) | Password-protected uploads ask for the password and unlock on the client's device | The portal upload shows the password prompt | CP-1-38 |
| AG19-D50 (25 Oct; narrows AG19-D49) · AG19-D58 (widens it) | The prompt shows in every place a client uploads inside ExpatReady; it is one rule on the shared upload component | The portal uses that component everywhere, including message attachments | CP-1-38 · CP-1-67 |
| AG19-D51 (25 Oct) | If the browser cannot unlock, ExpatReady's own server unlocks the file; the password is sent once, used in memory, then discarded | A server fallback with the same screens | CP-1-38 |
| AG19-D61 (25 Oct) | A file attached to a portal message also reaches the record's To file list for staff | Pointer only | CP-1-67 |
| AG19-D64 (25 Oct) | An interactive government form or a signed PDF that forbids changes is never unlocked automatically | The automatic unlock skips these two kinds | CP-1-38 |
| AG19-D68 (25 Oct) | A password-to-open PDF that, once opened, is signed is unlocked anyway; a government form is not unlocked and uploads as is, labelled "Password protected" | One pointer sentence | CP-1-38 |
| AG19-D70 (25 Oct) | When the client's password opens a locked government form, the upload carries `isXfaForm` = yes and staff see no "Open in PDF Studio" | One pointer sentence | CP-1-38 |
| AG05-D1 · CP1-D4 (25 Oct) | One signing tool for every document; no-login signing link by email; the same signing page from the portal to-do | The signing to-do covers any document sent for signature; "Signed offline" for any signature item | CP-1-53 |
| AG05-D2 (25 Oct) | Several client signers sign in any order, each with their own link; "1 of 2 signed" | Each signer sees the count | CP-1-53 |
| AG05-D3 (25 Oct) | A stored representative signature is applied at send; nobody countersigns when one is stored | "Waiting for the firm" shows only when the firm still has to sign | CP-1-53 |
| MS-D6(3) · MS-D22(1) · AG16-92 | A deposit request has a no-login pay link and the firm's offline details; no saved-card charging | The client pays by the email link, or from the portal item that opens the same link | CP-1-60 |
| MS-D1 (22 Oct) | A simple trust ledger is Release 1 | A trust request reaches the client with a no-login pay link; the portal shows the trust balance per case | CP-1-60 · CP-1-59 |
| MS-D10 (25 Oct) | Card payment of a deposit request only when the firm connected a trust payment account | "Pay by card" or only the firm's trust payment details | CP-1-60 |
| MS-D6(5) · MS-D21(12) · MS-D21(16) | A numbered trust receipt and a payment receipt; "Send statement" at any time | Two kinds of receipt; the client opens the statements the firm sent | CP-1-60 · CP-1-59 |
| MS-D15 (25 Oct) | Paid consults: money at booking is trust money; "Attended" bills it | Nothing in this epic changes (booking is not a portal screen) | — |
| MS-D16(6) (25 Oct) | A firm-service case shows In progress or Done | No step rail for such a case | CP-1-23 |
| MS-D20(14) (25 Oct) | A payment for more than the balance is accepted; the extra goes to trust or credit | Edge case no longer says AG-06 rejects overpayment | CP-1-60 |
| MS-D24(5) (25 Oct) | The client sees the trust balance per case; online card payment is the full amount only | A trust balance line per case; no part card payment | CP-1-59 · CP-1-60 |
| MS-D11(6) (25 Oct) | A refund is told to the client by the "Refund issued" email; a credit note is a PDF the firm sends | The money list and statements show the credit note PDF | CP-1-59 |
| MS-D23 (25 Oct) | Scenario rules: receipts have "Cleared"; a payment in another currency is noted | Pointer only: whether "Cleared" shows is AG-06's | CP-1-59 |
| QD-1 (7 Nov) | The case drives collection; each fact is kept once; one family link per case with a tab per person; "Still true?" for reused facts | The family link, household questions asked once, "Still true?", dates confirmed at upload | CP-1-103 · CP-1-106 · CP-1-112 |
| QD-2 (7 Nov) | AG-08 is retired; the client's questionnaire screens live in CP-01 | "AG-08" citations replaced by this document, AG-7-113 – AG-7-121 or SA-01B | CP-1-103 – CP-1-112 · Part C1 |
| QD-3 (7 Nov) | The officer reviews from a "To review" list; must-verify values are confirmed from the document | Pointer only: "Something's wrong" notes and unanswered "Still true?" items reach that list | CP-1-106 · CP-1-117 |
| QD-5 (7 Nov) | (1) Every open ask is a to-do on the one case link, which shows only what is open; reminders list only what is missing. (2) "Review & sign" by each adult. | "Still needed" and "Review & sign" screens; a lawyer or CICC adviser checks the wording before launch | CP-1-114 · CP-1-117 |
| QD-6 (7 Nov) | Government forms in Review & sign are printed, signed and uploaded (or staff tick "Signed by client") unless the pack marks the edition as accepting e-signature | No government form goes through AG-05's signing button; "All correct" carries AG-05 consent evidence | CP-1-117 |
| QD-7 (7 Nov) | Review & sign names no regulator | The wording "This does not replace the government's own declaration…" | CP-1-117 |
| QD-8 (7 Nov) | Each adult's summary includes the shared household facts | Summary shows own facts and household facts | CP-1-117 |
| QD-9 (7 Nov) | The questionnaire can be submitted with gaps; gaps go onto Still needed; a private adult's open items show as a count only | Submit with gaps; count-only rule | CP-1-47 · CP-1-114 |
| QD-10 (7 Nov) | A correction is fixed once and reaches every form | No client screen asks "this application only" | CP-1-117 |
| QD-11 (7 Nov) | A verified value stays in use; a later different typed value is flagged | A typed value that differs from a checked one is flagged for the firm | CP-1-106 |
| QD-20 (7 Nov) | Staff, or the main client after a code check, can send another adult their own part; staff can take it back | "Send to" by staff or by the main client | CP-1-104 |
| QD-21 A6, A7, A8 (7 Nov) | Paper-signed forms create no e-sign request; count-only keyed to the private mark; summary frozen when opened | "Signed copy received" label; one Review & sign per adult per case | CP-1-104 · CP-1-114 · CP-1-117 |
| CP1-D12 (16 Nov) | Client questionnaire links last 30 days, refreshed by every send; stop when the case closes | The link period; refined by CP1-D13 | CP-1-110 |
| AG15-D3 (16 Nov) | The "show questionnaire" toggle is dropped; the questionnaire shows once its link is sent | One line on the to-do list | CP-1-30 |
| AG15-D5 (16 Nov) | The manual Nudge also lists open payments with their pay links | One pointer sentence; Still needed is unchanged | CP-1-114 |
| AG16-23 (14 Oct; confirmed 16 Nov) | Client two-step is the client's own choice | Login asks for the second factor when the client turned it on | CP-1-15 |
| AG15-D9 (16 Nov) | R17 applied: what staff send is visible; three switches per case | No agreement opt-in flag; no per-type gate; no `PortalAccessPolicy` | CP-1-25 · CP-1-30 |
| AG10-D4 (17 Nov) · AG10-D17(5) | Every no-login link keeps working when the portal is Suspended or Revoked | Suspend and revoke stop sign-in only; pay page texts | CP-1-12 · CP-1-60 |
| AG10-D5(3)(4) (17 Nov) · AG10-D13(3) | Portal chat follows the WhatsApp alert and "Waiting on us" rules; "Delivered by email" line | One pointer sentence | CP-1-67 |
| AG10-D1 (17 Nov) · AG10-D15(3)(6) | A General email is shown on each open case; the reply token is removed | CP-1-93(d) is a pointer to AG-10-59 | CP-1-67 |
| AG09-D3 (17 Nov) | The storage limit never refuses what comes from the client | One sentence on the upload rule | CP-1-37 |
| AG09-D10 (17 Nov) · AG09-D13(5) (18 Nov) | "Can't send this?" on each requested document; its answer shows on Still needed | Pointers only | CP-1-38 · CP-1-114 |
| AG-9-26 · AG09-D6(7) | One document status list; "Sent back" is never shown to the client; a document request ends only by Accept or Not needed | The client's labels read AG-15-57; no "Withdrawn" row | CP-1-38 · Part C2 |
| AG09-D13(6) (18 Nov) | After an upload the client sees "Uploaded ✓ — we're checking it" | One line for the client | CP-1-38 |
| AG-9-58 · AG-9-71 | A deleted or moved document leaves the portal on the next read | One sentence | CP-1-44 |
| SA1B-D92(15) · AG16-88 | The checklist is grouped by 11 fixed categories; document names are English in Release 1 | The Documents section groups by category | CP-1-44 |

**CP-01's own earlier decisions (5 Oct, from the v0.16 decision log):**

| Decision | What was decided | What it changes in CP-01 | Where (v1.0) |
|---|---|---|---|
| CP1-D1 (5 Oct) | The client-facing app has its own epic, separate from the Agent FR | The document exists | Whole document |
| CP1-D2 (5 Oct) | It covers individual clients (applicant and family) and corporate clients (the employer) | One epic, two kinds of client | CP-1-19 · CP-1-77 |
| CP1-D3 (5 Oct) | One portal shell with panels by client type, not two apps (follows AG17-D4) | One app; home panels follow the identity | CP-1-19 · CP-1-77 |
| CP1-D4 (5 Oct) | Signing hands off to the AG-05 signing page and returns the client to the portal | The portal never renders its own signing step | CP-1-53 |
| CP1-D5 (5 Oct) | The client edits only phone, mailing address and preferred language; email stays fixed and a change goes to the firm as a request | Profile; extended by CP1-D18(1) and (11) | CP-1-73 |
| CP1-D6 (5 Oct, revised same day) | One conversation per client, each message tagged to a case or General | One inbox with a case filter; tagging rules | CP-1-67 |
| CP1-D7 (5 Oct) | The employer portal shows nothing about recruitment candidates in Release 1 | No list, counts or notes; entry is Release 2 | CP-1-77 · CP-1-85 (Release 2) |
| CP1-D8 (5 Oct) | Staff may send a manual portal invitation to a Not started client; it does not switch automations on | Manual invite stays | CP-1-5 |
| CP1-D9 (5 Oct) | In Release 1 only the main client has a portal login; adult family logins are Release 2, if firms ask | One login per family; an adult uses their own link | CP-1-94 · CP-1-104 |
| CP1-D10 (5 Oct) | The employer sees position counts only, after the decision | "Positions: N requested · N approved · N not approved" | CP-1-77 |

**Inherited decisions (cited, not re-decided; from v0.16 §0):**

| Decision | What was decided | What it changes in CP-01 | Where (v1.0) |
|---|---|---|---|
| AG17-D38 | Release 1: only the employer's primary contact gets portal access; more seats later | Seats part replaced by AG07-D22 Q49: seats are Release 1, a plan extra | CP-1-77 |
| AG17-D51 | Release 2 includes employer portal entry and seats | Seats moved to Release 1 (AG07-D22 Q49); the employer's entry of candidates stays Release 2 | CP-1-77 · CP-1-85 (Release 2) |
| AG17-D12 | A worker's portal access is to their own individual case | A worker is an individual client | CP-1-77 |
| AG17-D18 | One portal switch per file; staff can always step in | The switch decides what the client sees | CP-1-30 · CP-1-77 |
| AG17-D66 | Done on behalf: uploads and questionnaires yes; payments via offline payment; signatures never | "Received by your case officer" line; "Signed offline" | CP-1-32 · CP-1-53 |
| AG17-D49 | Employer portal: LMIA files only, no worker data | No worker names, milestones or consent | CP-1-77 |
| AG1-D18 | Clients use several devices; a session ends after 28 days unused | Sessions | CP-1-7 |
| AG1-D20 | A firm has no session setting; a password change or second-step reset ends all other sessions; tokens not readable by page script | Sessions and password | CP-1-7 · CP-1-14 |
| AG18-D9 · AG18-D10 | Imported clients are quiet ("Not started"); quiet carries over | Automatic messages pause; login does not | CP-1-5 · CP-1-12 |
| AG11-D6 · AG11-D18 | WhatsApp inbound and in-window replies in Release 1; proactive outbound with approved templates and email fallback; preferred channel per client | Channels of the conversation | CP-1-67 · CP-1-136 |
| FD-68 | One agent, one account, one country | Pack-driven steps | CP-1-23 |
| AG7-D2 | The client's own portal screens are specified in CP-01 | Single home for client screens | Part A |

### Other decisions the cards rely on

| Decision | What was decided | What it changes in CP-01 | Where |
|---|---|---|---|
| AG05-D4 (4) (25 Oct) | A corporate retainer with no organisation signatory warns; never a block | The employer's signing status follows AG-05 | CP-1-53 |
| AG15-D6 (16 Nov) | The portal switch governs the portal only; email routes and no-login links still go out | With the switch off the client sees no to-dos, but emails with links still arrive: only the questionnaire links are held back. Review & sign still goes; its link opens only the review and the signing (CP1-D33(1)) | CP-1-30 · CP-1-103 rule 9 · CP-1-117 rule 1 |
| AG15-D8 (16 Nov) | Client-account alert: failed-login burst only; threshold set by the backend lead | Pattern for the wrong-code limit on questionnaire links | CP-1-110 |
| AG16-20 (14 Oct) | Only the Owner turns AI on | "AI on" for upload-first reading means the Owner's switch | CP-1-106 |
| AG16-21 (14 Oct) | Undoing deletes; a client with history is closed, not deleted | Paused and removed access keep the data | CP-1-12 |
| AG16-33 (15 Oct) | AI reads, rules check, a person confirms; core works without AI | Every AI step states the AI-off behaviour | CP-1-106 |
| AG16-44 (17 Oct) | ExpatReady never quietly judges for the firm | Family members are listed by name only; nothing is merged silently | CP-1-112 |
| MS-D19 (25 Oct) | Trust is held per case; money before a case is held on the person or company | The trust receipt names who paid | CP-1-60 |
| SA1B-D65 (18 Oct) | Family link with a tab per person and "Send to" | The family link and its tabs | CP-1-103 |
| SA1B-D83 (19 Oct) | One privacy setting per adult, switched on by "Send to" or by staff | A sent adult is private; the main client sees a count | CP-1-103, CP-1-104, CP-1-115 |
| SA1B-D87 (23 Oct) | Pre-case answers do not pre-fill the questionnaire; the pre-case questionnaire stays in AG-02 | Not part of the client questionnaire | CP-1-106 |
| SA1B-D90 (23 Oct) | Forms copy the recorded answer; a blank is never defaulted; ExpatReady never ticks a declaration or signs | Review & sign shows forms as filled; nothing is signed for the client; staff's **Signed by client** tick only records a signed paper | CP-1-117 rule 5 |
| SA1B-D211, AG07-D50 (13 Dec) | A filing moves to newer rules only when staff press **Use newer rules**; one Confirm, no reason | New rules add no question by themselves | CP-1-103 rule 1 · CP-1-47 test |
| SA1B-D212 (13 Dec) | "Each fact asked once" applies within one case; the newest wording is asked when two filings differ | Rule 9 says so | CP-1-106 rule 9 |
| SA1B-D216 (13 Dec) | Each value read from a document is a proposal until staff confirm it | The dates the client confirms are confirmed by staff too | CP-1-106 rule 5, field 10 |
| AG07-D55 (13 Dec) | A validated or signed copy whose facts changed shows staff a red line with **Prepare again** | An address changed in the profile has that effect | CP-1-73 rule 1a |
| BUILD-61 (13 Dec) | SA-01B is built as ten engine modules | The build order names the modules the client screens wait for | A5 |
| SA2-D8 | The firm's web address `<firm>.expatready.com`; the old address redirects after a change | The firm address of the sign-in page | CP-1-4 |

## D2 ID map from v0.16

Every v0.16 ID has a home and no ID is renumbered. **Kept**: meaning unchanged, text rewritten into a card. **Changed**: meaning changed by a decision or a decided fix. **Pointer**: the rule lives in another document and CP-01 keeps one line. **Withdrawn**: ID kept in this map, no rule. **Release 2**: moved out of Release 1 by a decision. A requirement is written on the card named in the second column; the card's rules carry its ID in brackets, for example "(CP-1-11)".

| v0.16 ID | Lives on (v1.0) | What changed |
|---|---|---|
| CP-1-1 | Card CP-1-1 | Kept; scope comes only from the signed-in identity; `agent/*` keys never checked |
| CP-1-2 | Card CP-1-1 | Kept; the server filters every read; per-case switches replace the old visibility table (AG15-D9) |
| CP-1-3 | Card CP-1-32 | Kept; one record whatever the door; the doors are listed in AG-10-85 |
| CP-1-4 | Card CP-1-4 | Kept; address `https://<firm>.expatready.com` (CP1-D11, AG01-1) |
| CP-1-5 | Card CP-1-5 | Changed; no officer notification (AG07-D20(g)); consent screen at first entry; no `portalStatus` field |
| CP-1-6 | Card CP-1-6 | Changed; one button, "Email me a new link" (CP1-D14); link lasts 7 days (AG15-D4) |
| CP-1-7 | Card CP-1-7 | Kept; several devices at once |
| CP-1-8 | Card CP-1-7 | Changed; a session ends after 28 days unused, not never (AG01-29(1)) |
| CP-1-9 | Card CP-1-7 | Kept; sign out of this device or all devices |
| CP-1-10 | Card CP-1-7 | Kept; My devices list (Not built) |
| CP-1-11 | Card CP-1-5 | Kept; clear messages for not activated, paused and removed |
| CP-1-12 | Card CP-1-12 | Kept; paused and removed screens; no-login links keep working (AG10-D4) |
| CP-1-13 | Card CP-1-5 | Changed; consent screen at first entry, on from day one, wherever the client enters first |
| CP-1-14 | Card CP-1-14 | Kept; same answer whether or not the account exists |
| CP-1-15 | Card CP-1-15 | Changed; the client's own choice, no firm policy (AG16-23); passkeys suggested once (CP-1-133) |
| CP-1-16 | Card CP-1-77 | Changed; employer seats are Release 1, a plan extra (AG07-D22 Q49, AG07-D23(2), SA3-D20) |
| CP-1-17 | Card CP-1-5 | Kept; manual invite to a Not started client; only automatic messages pause (CP1-D18(8)) |
| CP-1-18 | Card CP-1-89 | Kept; sign-in throttling built |
| CP-1-19 | Card CP-1-19 | Kept; one app, five sections (CP-1-123) |
| CP-1-20 | Card CP-1-20 | Changed; home answers six questions in a fixed order (CP1-D23(1)) |
| CP-1-21 | Card CP-1-77 | Changed; employer home; employer items also by no-login link (CP1-D17(8)) |
| CP-1-22 | Card CP-1-20 | Kept; empty-state words in plain English |
| CP-1-23 | Card CP-1-23 | Changed; client step names written by ExpatReady (AG13-D14(21)); several filings shown (AG07-D8(a)) |
| CP-1-24 | Withdrawn | Client step names always exist, so there is no unmapped-step fallback (AG13-D14(21), CP1-D18(10)) |
| CP-1-25 | Card CP-1-25 | Kept; what the case never shows |
| CP-1-26 | Card CP-1-25 | Kept; client-visible notes and timeline only |
| CP-1-27 | Card CP-1-25 | Changed; `showFirmProducedDocs` default off; no agreement opt-in flag (AG15-D9) |
| CP-1-28 | Card CP-1-28 | Changed; "Your contact" shows the case officer's name (CP1-D16) |
| CP-1-29 | Card CP-1-29 | Changed; outcome and close words written by ExpatReady (CP1-D18(10)); Representation ended reads Closed (CP1-D17(1)) |
| CP-1-30 | Card CP-1-30 | Changed; no per-type gate (AG15-D9); questionnaire shows once its link is sent (AG15-D3) |
| CP-1-31 | Card CP-1-30 | Kept; status words from AG-15-57 |
| CP-1-32 | Card CP-1-32 | Changed; completion raises no officer notification (AG07-D20(g), AG07-D6) |
| CP-1-33 | Card CP-1-32 | Kept; "received by your case officer" line |
| CP-1-34 | Card CP-1-32 | Kept; a later upload adds a part, status unchanged (AG19-D18, AG19-D19) |
| CP-1-35 | Card CP-1-30 | Kept; switch off shows no to-dos |
| CP-1-36 | Card CP-1-30 | Changed; a document request has no withdraw (AG09-D16(5)) |
| CP-1-37 | Card CP-1-37 | Kept; storage limit never refuses a client (AG09-D3) |
| CP-1-38 | Card CP-1-38 | Kept; "Can't send this?" (AG09-D10); words from AG-15-57 |
| CP-1-39 | Card CP-1-38 | Kept; "Uploaded ✓ — we're checking it" (AG09-D13(6)) |
| CP-1-40 | Card CP-1-38 | Changed; "Needs replacing" replaces "Please upload again"; a renewal request shows the same way (CP1-D17(5)) |
| CP-1-41 | Card CP-1-41 | Kept; phone scan |
| CP-1-42 | Card CP-1-37 | Kept; short-lived download links |
| CP-1-43 | Card CP-1-37 | Changed; no client delete; a wrong upload is fixed by uploading the right file with a note (CP1-D18(12)) |
| CP-1-44 | Card CP-1-44 | Changed; 11 categories; "Other documents you sent" (CP-1-137) |
| CP-1-45 | Card CP-1-103 | Changed; wizard is one question or short group per page (CP-1-124) |
| CP-1-46 | Card CP-1-46 | Kept; every answer checked on the server |
| CP-1-47 | Card CP-1-47 | Kept; submit with gaps; gaps go onto Still needed (QD-9) |
| CP-1-48 | Card CP-1-47 | Kept; changes requested re-open only the targeted questions |
| CP-1-49 | Card CP-1-112 | Changed; only English is offered in Release 1, so no language switch (AG16-88) |
| CP-1-50 | Card CP-1-103 | Kept; what the main client sees of another adult (X-2, AG07-D23) |
| CP-1-51 | Card CP-1-112 | Kept; answers entered by staff are shown as such |
| CP-1-52 | Card CP-1-77 | Kept; employer questionnaires; also by no-login link (CP1-D17(8)) |
| CP-1-53 | Card CP-1-53 | Kept; signing hands off to AG-05's page (CP1-D4) |
| CP-1-54 | Card CP-1-53 | Kept; any order; "1 of 2 signed" (AG05-D2) |
| CP-1-55 | Card CP-1-53 | Changed; "Waiting for the firm"; no COUNTERSIGN_PENDING state (AG05-D3) |
| CP-1-56 | Card CP-1-53 | Kept; expired, voided or declined agreement closes its to-do |
| CP-1-57 | Card CP-1-53 | Kept; never signed on the client's behalf; "Signed offline" |
| CP-1-58 | Card CP-1-53 | Kept; corporate signatory signs by AG-05's no-login link (CP1-D18(9)) |
| CP-1-59 | Card CP-1-59 | Kept; invoice lines, tax, currency, balance |
| CP-1-60 | Card CP-1-60 | Changed; no-login pay link; "Online payment temporarily unavailable" (AG16-17); Interac reference (AG16-69) |
| CP-1-61 | Card CP-1-60 | Kept; paid only after the processor confirms |
| CP-1-62 | Card CP-1-60 | Kept; receipts: trust receipt and payment receipt |
| CP-1-63 | Card CP-1-59 | Kept; the firm's offline payment instructions |
| CP-1-64 | Card CP-1-59 | Kept; an invoice shows only to its Bill to person |
| CP-1-65 | Card CP-1-59 | Changed; summary of billed, paid and outstanding; no open question behind it |
| CP-1-66 | Card CP-1-60 | Kept; no Pay button without a connected processor |
| CP-1-67 | Card CP-1-67 | Kept; one conversation, tagged by case; channel badges (CP1-D18(7)) |
| CP-1-68 | Card CP-1-67 | Kept; messaging switch off hides the conversation |
| CP-1-69 | Pointer → AG-10-56, AG-10-85 | Client notifications and their no-login links live in AG-10; one line in Part A |
| CP-1-70 | Pointer → AG-10-22 | Marketing and unsubscribe live in AG-10; one line in Part A |
| CP-1-71 | Pointer → AG-15-32 | No nudge after the action is done lives in AG-15; one line in Part A |
| CP-1-72 | Card CP-1-20 | Changed; "Recent activity" replaces "What's new" (CP1-D17(7)) |
| CP-1-73 | Card CP-1-73 | Changed; edits apply at once, shown as "Changed by client", no notification (CP1-D18(1)); email change by request |
| CP-1-74 | Card CP-1-73 | Kept; family shown read-only; changes through the questionnaire |
| CP-1-75 | Card CP-1-73 | Changed; the language setting offers English only (AG16-88) |
| CP-1-76 | Card CP-1-14 | Kept; password change needs the current password |
| CP-1-77 | Card CP-1-77 | Kept; employer sees only the files the firm placed in scope |
| CP-1-78 | Card CP-1-77 | Kept; employer items grouped by step |
| CP-1-79 | Card CP-1-77 | Kept; employer documents with validity dates |
| CP-1-80 | Card CP-1-77 | Kept; "Request outstanding items" opens the employer's open items |
| CP-1-81 | Card CP-1-77 | Kept; no worker data in the employer portal (AG17-D49) |
| CP-1-82 | Card CP-1-77 | Kept; a worker uses the portal as an individual client |
| CP-1-83 | Card CP-1-77 | Kept; no recruitment channels or candidates (CP1-D7) |
| CP-1-84 | Card CP-1-77 | Changed; seats move from Release 2 to Release 1 as a plan extra (AG07-D22 Q49, SA3-D20) |
| CP-1-85 | Release 2 | Employer enters recruitment channels and candidates: not in Release 1 (CP1-D7; AG-17 phasing row 3: staff do it) |
| CP-1-86 | Card CP-1-86 | Changed; firm brand from `FirmBranding` (AG-01) |
| CP-1-87 | Card CP-1-86 | Kept; custom domain stays Release 2 (AG01-14) |
| CP-1-88 | Card CP-1-88 | Changed; WCAG 2.2 AA, no longer 2.1 (CP1-D17(9)) |
| CP-1-89 | Card CP-1-89 | Kept; activity events and audit |
| CP-1-90 | Card CP-1-1 | Kept; every client input checked against a schema |
| CP-1-91 | Card CP-1-7 | Kept; session tokens not readable by page script; httpOnly cookie built |
| CP-1-92 | Card CP-1-92 | Kept; speed budgets |
| CP-1-93 | Card CP-1-67 | Changed; tagging rules kept; (d) points to AG-10-59 |
| CP-1-94 | Card CP-1-94 | Changed; only the main client logs in in Release 1 (CP1-D9); seats are Release 1 for the employer (AG07-D22 Q49) |
| CP-1-95 | Card CP-1-77 | Kept; position counts after the decision (CP1-D10) |
| CP-1-96 | Card CP-1-14 | Kept; a password change ends other sessions (built) |
| CP-1-97 | Card CP-1-38 | Kept; password prompt on the shared upload component |
| CP-1-98 | Card CP-1-60 | Changed; a paid-consultation trust request never waits (AG12-D43(1)) |
| CP-1-99 | Card CP-1-59 | Kept; receipts, statements and credit notes |
| CP-1-100 | Card CP-1-23 | Kept; a firm-service case shows In progress or Done |
| CP-1-101 | Card CP-1-59 | Changed; trust balance always shown, no visibility switch (AG15-D9, MS-D24(5)) |
| CP-1-102 | Card CP-1-60 | Kept; card payment is the full amount only |
| CP-1-103 | Card CP-1-103 | Changed; "Send again" and added-later person (SA1B-D168, SA1B-D171(1)); family section base links (SA1B-D155) |
| CP-1-104 | Card CP-1-104 | Changed; adult's own link; code check is now CP-1-110 (CP1-D19); acting adult for a child (SA1B-D173) |
| CP-1-105 | Card CP-1-104 | Changed; acting adult answers for a child; a minor co-signs by hand through the acting adult only where the pack's form line says so (from 14; SA1B-D173(3)) |
| CP-1-106 | Card CP-1-106 | Kept; household facts asked once |
| CP-1-107 | Card CP-1-106 | Kept; "Still true?" for facts already held |
| CP-1-108 | Card CP-1-106 | Kept; upload first; typed value that differs is flagged (QD-11) |
| CP-1-109 | Card CP-1-46 | Kept; conditions run live and on the server |
| CP-1-110 | Card CP-1-110 | Changed; one link per person per case, every send extends it (CP1-D13); code once per device (CP1-D19) |
| CP-1-111 | Card CP-1-46 | Kept; no silent overwrite between two devices |
| CP-1-112 | Card CP-1-112 | Kept; "Anyone you'd like us to copy?"; email mandatory for a client, any channel for the link (SA1B-D157) |
| CP-1-113 | Card CP-1-112 | Kept; family members listed by name only |
| CP-1-114 | Card CP-1-114 | Changed; also lists an unsubmitted tab and an unanswered Review & sign; "Ask client to renew" (CP1-D17(5)) |
| CP-1-115 | Card CP-1-114 | Kept; count only for a private adult |
| CP-1-116 | Card CP-1-114 | Kept; CP-01 sends no reminders; they come from AG-12 and AG-7-120 |
| CP-1-117 | Card CP-1-117 | Kept; one Review & sign per adult per case |
| CP-1-118 | Card CP-1-117 | Changed; "Corrections first" (SA1B-D125); no signing after "Something's wrong" |
| CP-1-119 | Card CP-1-117 | Changed; only approved (GENERATED) forms appear for signing (AG-7-121 rules 3–5) |
| CP-1-120 | Card CP-1-117 | Changed; channel list points to AG-7-121 rule 6 |
| CP-1-121 | Card CP-1-117 | Kept; "confirmed an older version" |
| CP-1-122 | Card CP-1-117 | Kept; wording names no regulator (Rule 7) |

**New in v1.0 (CP-1-123 – CP-1-137):**

| New ID | Lives on | Decision |
|---|---|---|
| CP-1-123 | Card CP-1-19 | NEW. Five sections: Home, To do, Documents, Messages, Payments (CP1-D23(2)) |
| CP-1-124 | Card CP-1-124 | NEW. One task per screen and a clear "Done" (CP1-D23(3), (4)) |
| CP-1-125 | Card CP-1-125 | NEW. "Need help?" on every screen (CP1-D23(5)) |
| CP-1-126 | Card CP-1-126 | NEW. Plain words and error messages (CP1-D23(6)) |
| CP-1-127 | Card CP-1-127 | NEW. Release gate: tested with real people (CP1-D23(9)) |
| CP-1-128 | Card CP-1-128 | NEW. Install as a firm-branded home-screen app (CP1-D20) |
| CP-1-129 | Card CP-1-129 | NEW. Browser translation and "Please answer in English" (CP1-D21) |
| CP-1-130 | Card CP-1-130 | NEW. Past cases: a closed case stays visible, read-only (CP1-D15, CP1-D17(1)) |
| CP-1-131 | Card CP-1-110 | NEW. Code once per device on a questionnaire link (CP1-D19) |
| CP-1-132 | Card CP-1-23 | NEW. A "What happens next" line for each step (CP1-D23(1)) |
| CP-1-133 | Card CP-1-15 | NEW. Passkey suggestion card, shown once (CP1-D22) |
| CP-1-134 | Card CP-1-94 | NEW. One login, two roles: Me and the organisation (CP1-D18(2)) |
| CP-1-135 | Card CP-1-77 | NEW. Employer invoice list: every invoice billed to the organisation (CP1-D18(3)) |
| CP-1-136 | Card CP-1-73 | NEW. Client chooses email or WhatsApp; WhatsApp records their opt-in (CP1-D18(11)) |
| CP-1-137 | Card CP-1-25 | NEW. "Other documents you sent" (CP1-D17(6); SA1B-D175) |

**Other v0.16 sections:**

| v0.16 item | v1.0 home | What changed |
|---|---|---|
| CP-BR-1 (Separate identity) | Part C1 | Kept; text rewritten |
| CP-BR-2 (Scope from identity) | Part C1 | Kept; seats follow AG07-D22 Q49 |
| CP-BR-3 (Allow-list rendering) | Part C1 | Kept; per-case switches replace the old visibility table (AG15-D9) |
| CP-BR-4 (Owner modules decide) | Part C1 | Kept; questionnaire records in AG-7-113 – AG-7-121 |
| CP-BR-5 (Two sides, one wire) | Part C1 | Kept; text rewritten |
| CP-BR-6 (Never on behalf for signatures) | Part C1 | Kept; text rewritten |
| CP-BR-7 (Retain, don't destroy) | Part C1 | Kept; text rewritten |
| CP-BR-8 (Client language, firm brand) | Part C1 | Kept; English only in Release 1 (AG16-88) |
| CP-BR-9 (No promise of outcome) | Part C1 | Kept; no regulator names (Rule 7) |
| CP-BR-10 (Quiet means no automated outbound) | Part C1 | Kept; login unaffected (CP1-D18(8)) |
| CP-BR-11 (Sessions) | Part C1 | Kept; ends after 28 days unused (AG01-29(1)) |
| §6.A Portal access states | Part C2 | Rewritten; `portalStatus` is not a field in ERv2 (client status is ACTIVE or DISABLED); the access words come from the firm's invite, pause and removal actions (AG-15) |
| §6.B Work items as the client sees them | Part C2 | Document words exactly as AG-15-57; agreement states "1 of 2 signed" and "Waiting for the firm", no COUNTERSIGN_PENDING; questionnaire statuses are AG-7-115's seven; missing money states added; the Firm-service case row moved to case states |
| §7 Key entities | Part C3 | `PortalAccessPolicy` and `PortalVisibilityConfig` dropped (AG15-D9); `PortalBranding` is `FirmBranding` (AG-01) |
| §8 US-1 (Activate) | Part C7 (user stories and tests) | Moved to Part C7; fr-CA wording removed where it appeared (AG16-88) |
| §8 US-2 (Status, not workings) | Part C7 (user stories and tests) | Moved to Part C7; fr-CA wording removed where it appeared (AG16-88) |
| §8 US-3 (Upload, reject, re-upload) | Part C7 (user stories and tests) | Moved to Part C7; fr-CA wording removed where it appeared (AG16-88) |
| §8 US-4 (Questionnaire on two devices) | Part C7 (user stories and tests) | Moved to Part C7; fr-CA wording removed where it appeared (AG16-88) |
| §8 US-5 (Pay) | Part C7 (user stories and tests) | Moved to Part C7; fr-CA wording removed where it appeared (AG16-88) |
| §8 US-6 (Sign) | Part C7 (user stories and tests) | Moved to Part C7; fr-CA wording removed where it appeared (AG16-88) |
| §8 US-7 (Done on behalf) | Part C7 (user stories and tests) | Moved to Part C7; fr-CA wording removed where it appeared (AG16-88) |
| §8 US-8 (Employer) | Part C7 (user stories and tests) | Moved to Part C7; fr-CA wording removed where it appeared (AG16-88) |
| §8 US-9 (Worker) | Part C7 (user stories and tests) | Moved to Part C7; fr-CA wording removed where it appeared (AG16-88) |
| §8 US-10 (Paused, removed) | Part C7 (user stories and tests) | Moved to Part C7; fr-CA wording removed where it appeared (AG16-88) |
| §8 US-11 (Isolation) | Part C7 (user stories and tests) | Moved to Part C7; fr-CA wording removed where it appeared (AG16-88) |
| §8 US-12 (Not started) | Part C7 (user stories and tests) | Moved to Part C7; fr-CA wording removed where it appeared (AG16-88) |
| §8 US-13 (Family link and Still needed) | Part C7 (user stories and tests) | Moved to Part C7; fr-CA wording removed where it appeared (AG16-88) |
| §8 US-14 (Review & sign) | Part C7 (user stories and tests) | Moved to Part C7; fr-CA wording removed where it appeared (AG16-88) |
| §9 Edge cases | Field 12 of the card each belongs to | One edge case per card where it applies; "Client with no email" follows SA1B-D157 |
| §10 Access model | Part C4 | Seats and the one-login-two-roles rule (CP1-D18(2)) added |
| §11 Scalability, security, performance | Part C5 | 28-day session; WCAG 2.2 AA; speed budgets in CP-1-92 |
| §12 Reference note (V1.5) | Part C6 | "Mock screens, no backend" corrected: sign-in is built (BUILD-60) |
| §13 Open questions | D3 below | Closed ones listed; three and the wording items stay open |
| §14 History moved out of the build path (v0.12) | Not carried | History belongs to D5 only |

## D3 Open questions for the product owner

**Still open after CP1-D13 – CP1-D32:**

- **Q32 — Review & sign wording check (carried from v0.16 CP-1-122; QD-5 Action).** A lawyer or CICC adviser checks the Review & sign wording and the client consent text before launch. A review pack is ready: `FINAL-ClientPortal-FR/COUNSEL-REVIEW-PACK_CP-01_2026-11-25.md`. Owner: product owner.
- **Immigration-SME wording (owner: the immigration expert; the product owner is final).**
  1. The client step names and the "What happens next" line for every delivery step and each pack's government steps (CP-1-23, CP-1-132; written by ExpatReady per CP1-D23(1); the firm may rename them).
  2. The client words for each decision outcome and close reason (CP-1-29; CP1-D18(10)).
  3. The help how-tos shown under "Need help?" (CP-1-125): taking a clear photo, opening a PDF, and the like.
  4. The plain-language help text for document types and questionnaire jargon.
  French wording is dropped for Release 1 (AG16-88); the old FR-CA wording item and v0.16 Q22 are gone.

- **Q43 — Review & sign when the portal switch is off** (CP-1-103 rule 9, CP-1-117 rule 1). Signing links still go and the questionnaire link is held back (AG15-D6), but Review & sign uses the questionnaire link (AG-07 AG-7-114 rule 3). Options: (a) it goes, and its link opens only Review & sign and the signing; (b) nothing goes, and the person reviews and signs in the office (AG-07 AG-7-121 rule 11). **Closed — CP1-D33 (1): (a).**
- **Q44 — A profile address or main phone that staff have already confirmed** (CP-1-73 rule 1a). CP1-D18(1) says a profile change applies at once. QD-11 says a value staff confirmed stays in use until staff pick. Options: (a) the new value applies at once; (b) it waits on the To review list, and forms keep the confirmed one until staff pick. Proposed: (b). Owner: product owner.
- **Q45 — The phone in the profile** (CP-1-73 rule 1a). The profile's phone is kept with the person's contact details (AG-02 AG-2-73 rule 1; X-2 (5)). The phone on the forms is a questionnaire answer. No rule says that changing one changes the other. Options: (a) one phone, as for the address; (b) two, each changed in its own place. **Closed — CP1-D33 (2): (a) for the main phone; a second number has its own question.**
- **Q46 — A form to sign that does not open on a phone** (CP-1-117 rule 5). IRCC says its forms may not open on a phone or tablet, and most need Adobe Reader on a computer (`studio-and-forms/IRCC form format/notes.md`, section 1). Options: (a) the screen tells the person to open the form on a computer, and the photo of the signed page still comes from the phone; (b) ExpatReady also offers a print copy that opens anywhere. No proposal yet. Owner: product owner.
- **Q47 — A question, a document line or a form line that depends on a hidden question** (CP-1-46 rule 3). A condition with no answer to read shows its question (SA-01B SA-1B-14 rule 4). A document or form line with such a condition stays on the staff list, marked "Waiting for: <question>" (SA-1B-218 rule 3). Example: Client B changes "married" to "single" and "Is your spouse coming with you?" hides. A later question asked only when that answer is yes would now show, and staff would see the spouse's passport waiting for a question nobody can answer. Options: (a) both hide too; (b) they show. **Closed — SA1B-D241 (1): (a), unless another part of the condition still holds.**
- **Q48 — Web forms of a government portal in Review & sign** (CP-1-117 rule 5). Such a form is approved without a file (AG-07 AG-7-21 rule 12), so there is nothing to print. The person signs in the government portal (SA1B-D207). Options: (a) the content team marks its form line "no signature" (`signedBy` = `NONE`, SA-01B SA-1B-102), so it is never offered; (b) it is offered with other words. **Closed — CP1-D33 (3): (a).**

**Closed in v1.0:**

| v0.16 question | Closed by |
|---|---|
| Q1 Officer name in the portal | CP1-D16: "Your contact" shows the case officer |
| Q2 Client MFA default | AG16-23: the client's own choice, no firm policy |
| Q3 Expired activation link | CP1-D14 ("Email me a new link") and AG15-D4 (7-day link) |
| Q6 Employer and candidates | CP1-D7: nothing in Release 1 |
| Q7 Positions on the employer view | CP1-D10: counts only, after the decision |
| Q8 Spouse privacy model | X-2 (4), AG07-D20(m), AG07-D23, SA1B-D65, SA1B-D83 (closed 7 Nov) |
| Q9 Adult family login | CP1-D9: main client only in Release 1 |
| Q10 Thread scope: WhatsApp and email in the conversation | CP1-D18(7): portal chat, WhatsApp and email replies with a channel badge |
| Q11 "Not started" and an active user | CP1-D18(8): pauses automatic messages only |
| Q12 Link doors after activation | AG16-92 (18 Oct): no-login links keep working |
| Q13 Signing inside the portal | CP1-D4: hand-off to AG-05's page |
| Q14 Corporate signatory | CP1-D18(9): no portal screen; AG-05's no-login link |
| Q15 Client money view | MS-D24 (25 Oct): statements, trust balance, full card payment only |
| Q16 Delete | CP1-D18(12): no client delete |
| Q17 Profile editing scope | CP1-D18(1): edits apply at once, no notification |
| Q18 One person, two identities | CP1-D18(2): one login, switch between "Me" and the organisation |
| Q19 Invoices billed to the employer | CP1-D18(3): the employer portal lists every invoice billed to the organisation |
| Q21 Primary contact change | CP1-D18(4): old access removed, new contact invited |
| Q22 Locale switching scope | Moot: English only in Release 1 (AG16-88; CP1-D21) |
| Q23 Client consent panel | CP1-D18(5): no separate panel; unsubscribe and STOP (AG-10-22) |
| Q24 Offline and paper paths | AG16-92 (first part); CP1-D18(6) (no "paper only" flag) |
| Q25 Client notification preferences | CP1-D18(11): the client may choose email or WhatsApp |
| Q26 Government forms through the signing page | QD-6 (7 Nov) |
| Q27 "IRCC" in the Review & sign wording | QD-7 (7 Nov) |
| Q28 What the Review & sign summary covers | QD-8 (7 Nov) |
| Q29 Partial submit | QD-9 (7 Nov) |
| Q30 Still needed for a private adult | QD-9 (7 Nov) |
| Q20 Employer portal on every plan; employer when the emergency switch is off | (a) SA-03 catalogue row #18 and CP1-D3: on every plan, only extra seats are a plan extra (SA3-D20). (b) CP1-D26: view and download only |
| Q33 Where the firm edits or switches off the consent screen | AG-16-66: Settings → Advanced → Legal settings |
| Q34 The firm's phone and email shown to clients | AG-1-4: the firm profile's public phone and email |
| Q35 A firm address that matches no firm | CP1-D29(1): the unknown-address page; 90-day redirect |
| Q36 "My devices" detail | CP1-D29(2): device type, browser, last used, this device; no location |
| Q37 An install hint for the home-screen app | CP1-D29(3): one-time tip at the second sign-in on a phone |
| Q38 Second round of the release test | CP1-D29(4): five new people, same mix |
| Q39 A note on a client upload | CP1-D28: optional 300-character note on every client upload (AG-9-69) |
| Q40 Where decision-outcome client words live | CP1-D27: in the pack, one client name per outcome (SA-01B) |
| Q41 The contact used by "Send to <name>" | CP1-D24: the contact on file; the main client adds one only when none exists |
| Q42 Renewal of an expired questionnaire link | CP1-D25: "Email me a new link" on the expired page |
| Q4 "ExpatReady" in the portal address | CP1-D30: accepted for Release 1; the one exception to "no Expat Ready" until the firm's own domain (AG-15 BR-9) |
| Q5 Default values of the three per-case switches | CP1-D31: portal on, messaging on, firm-produced documents off; the firm changes the default |
| Q31 Who may send a portal message | CP1-D32: `agent/communication:send-message`; `agent/portal:message` withdrawn |


## D4 Knock-ons to other documents (applied 25 Nov)

| Document | What changes | Decision | Status |
|---|---|---|---|
| AG-15 v2.3 | AG-15-2 rule 4 and BR-4: the "Email me a new link" path is defined and a test added | CP1-D14 | Applied 25 Nov |
| AG-15 v2.3 | The stage-to-client-label mapping (`stageLabelMapJson`) is replaced by client step names written by ExpatReady per step | Decision log 11 Oct item 16; AG13-D14(21) | Applied 25 Nov |
| AG-15 v2.3 | AG-15-14: one pointer line to Past cases | CP1-D15 | Applied 25 Nov |
| AG-15 v2.3 | BR-16 and AG-15-34 rule 5: "unless the firm chooses to show them" removed; D3 Q7 closed | CP1-D16 | Applied 25 Nov |
| AG-15 v2.3 | AG-15-57: a renewal request also reads "Needs replacing" | CP1-D17(5) | Applied 25 Nov |
| AG-15 v2.3 | D3 Q13 closed (the client's word for a file that failed the virus check is AG-9-55's) | AG-9-55 | Applied 25 Nov |
| AG-15 v2.3 | Part C6 code corrections: sign-in built, everything else Not built, checked at backend `182a935a1` | BUILD-60 | Applied 25 Nov |
| AG-10 v2.4 | AG-10-56 rule 1: the client may also set their preferred channel; choosing WhatsApp records their opt-in | CP1-D18(11) | Applied 25 Nov |
| AG-10 v2.4 | AG-10-85: the questionnaire-link record keeps one link per person per case and moves its end on every send | CP1-D13 | Applied 25 Nov |
| AG-10 v2.4 | AG-10-85: the code for the questionnaire link door, once per device | CP1-D19 | Applied 25 Nov |
| AG-10 v2.4 | AG-10-85: employer questionnaires and document requests also go by no-login link | CP1-D17(8) | Applied 25 Nov |
| AG-07 v3.18 | AG-7-114 rule 3: a resend keeps the same link and moves its end; the old token does not stop. Rule 2: the code goes on the link's channel (email, or WhatsApp through an approved authentication template) and points to CP-1-110. Rule 10 follows the same one-link rule | CP1-D13 (rule 3), CP1-D17(2) (rule 2), CP1-D19 (rules 2, 10) | Applied 25 Nov |
| AG-07 v3.18 | AG-7-114 rule 2: the code goes on the link's channel (email, or WhatsApp through an approved authentication template) | CP1-D17(2) | Applied 25 Nov |
| AG-09 v2.3 | The client's document words point to AG-15-57 | AG-15-57; AG07-D1 | Applied 25 Nov |
| AG-17 v0.18 | AG-17-21: employer questionnaires and document requests also go by no-login link | CP1-D17(8) | Applied 25 Nov |
| AG-17 v0.18 | AG-17-69: the employer's questionnaire by no-login link | CP1-D17(8) | Applied 25 Nov |
| SA-01B v2.10 | Each delivery and government step gains a client "What happens next" line, written by ExpatReady with the step's client name; the firm may rename it | CP1-D23(1) | Applied 25 Nov |
| SA-06 v3.21 | CP-01 path citations updated; the dormant `portal/*` keys are noted, including `portal-dependent-viewer`, which conflicts with CP1-D9 (only the main client logs in in Release 1) and stays unused | CP1-D9 | Applied 25 Nov |
| DEV-TASKS | CP-01 build tasks follow the v1.0 cards; the release gate is CP-1-127 | CP1-D23(9) | Applied 25 Nov |
| AG-07 v3.18 | AG-7-114: pointers for the contact on file (rule 2 of CP-1-104) and for the client's renewal of an expired questionnaire link. The Decision card takes the outcome's client words from the pack | CP1-D24, CP1-D25, CP1-D27 | Applied 25 Nov |
| AG-09 v2.3 | AG-9-69: the optional note on every client upload (300 characters, saved on the file, shown to staff on the document and in "Review document") | CP1-D28 | Applied 25 Nov |
| AG-10 v2.4 | AG-10-85 rule 9: the client's renewal of an expired questionnaire link goes through the send path and the consent gate | CP1-D25 | Applied 25 Nov |
| AG-17 v0.18 | US-12 aligned to SA-03 row #18 (employer portal on every plan); the employer's behaviour during the corporate emergency switch-off | CP1-D26 | Applied 25 Nov |
| SA-01B v2.10 | Each decision outcome, including Approved and Refused, gains a client name written by ExpatReady, renamed through `FirmNameOverride` (SA-1B-272) | CP1-D27 | Applied 25 Nov |
| AG-15 v2.3 | BR-9 reworded (the address `<firm>.expatready.com` is the one exception); AG-15-14 rules 1, 12 and a test state the starting values; AG-15-34 sends with `agent/communication:send-message`, `agent/portal:message` removed from C4; D3 Q5 and Q11 closed | CP1-D30, CP1-D31, CP1-D32 | Applied 25 Nov |
| AG-10 v2.4 | Part D7 item 71 closed; the access lines of AG-10-16, AG-10-33 and AG-10-46 name `agent/communication:send-message` | CP1-D32 | Applied 25 Nov |
| SA-06 v3.21 | `agent/portal:message` withdrawn; `agent/communication:send-message` covers portal chat; counts 221 (Owner 221, Admin 203, Case Manager 135, Case Officer 96) | CP1-D32 | Applied 25 Nov |


## D5 History

| Version | Date | Change | Decisions |
|---|---|---|---|
| 1.4 | 2026-12-15 | **The small points, answered as one list and applied (the product owner, 15 Dec: "Yes, all"); edited in place.** *CP1-D33:* CP-1-103 rule 9 and CP-1-117 rule 1 (the portal switch off: Review & sign still goes), CP-1-73 rule 1a (one main phone), CP-1-117 rule 5 (a form on a government website is never offered), rule 5a (new: a form that changes after it was printed), rule 11 and the Review & sign states table; CP-1-73 field 7; tests in CP-1-73 and CP-1-117. *SA1B-D241 (1):* CP-1-46 rule 3 (what depends on a hidden question hides too). *AG09-D24 (2)(4):* CP-1-106 rules 5 and 6, a test. Q43, Q45, Q47 and Q48 closed; D1 table "New in v1.4"; headings, status line. *After a check by independent readers the same day:* CP-1-30 rules 2 and 7 (the portal switch off: Review & sign still goes), CP-1-117 rules 5 and 5a and a test (the line "We are updating this form" starts when the form loses its approval or shows "Out of date"), a test that had the client sign a web form now uses IMM 5476, the pointer in CP-1-46 rule 3, and Q44 names the main phone too. | CP1-D33, SA1B-D241, AG09-D24 |
| 1.4 | 2026-12-15 | **Engine audit, the approved fix list applied (the product owner, 15 Dec: "A, all 194"; list: `studio-and-forms/ENGINE-FIX-LIST_2026-12-14.md`); v1.3 moved to `_archive/`. Older text is brought in line with the rulings already made; no rule is new.** (1) CP-1-106 rule 5, field 10 and a test: staff also confirm the dates the client confirmed (SA1B-D216(4)). (2) CP-1-103 rule 1 and a CP-1-47 test: only **Use newer rules** brings new questions to a filing (SA1B-D211, AG07-D50). (3) CP-1-117 rule 5 and a test: the client downloads the approved copy (AG-7-121, AG-7-125, AG-7-126); the **Signed by client** tick records a signed paper and is no declaration (SA1B-D90). (4) CP-1-73 rules 1a and 2, fields 2 and 13 and a test: an address changed in the profile is the same as a changed answer (AG07-D46(3), AG07-D55). (5) CP-1-106 rule 9: asked once within one case (SA1B-D212). (6) CP-1-103 rule 9: with the portal switch off the questionnaire links are held back and the other links still go (AG15-D6); Review & sign is an open question (Q43). (7) CP-1-46 rule 3 and a test: a hidden answer is kept but fills nothing. (8) One table of the questionnaire's client words, C2.6.B (CP-BR-17); CP-1-47 rule 5, CP-1-103 field 6 and CP-1-30 point to it, and "In progress" there now shows the sections done, as CP-1-47 said. (9) A5: the engine modules the client screens wait for (BUILD-61). (10) Client D is 8 everywhere (A4, CP-1-103, CP-1-104, US-13). (11) US-14: after a staff correction the client still reads "You confirmed on <date> ✓" (AG07-D46, already in CP-1-117 rule 8). D1: five rows added, three updated. **After its second reader, same day:** six open questions, Q43 to Q48, where the rulings do not say what happens (the first pass had settled Q43 to Q45 in the text: taken back); CP-1-117 rule 5 also names the PDF staff fill by hand and the "Show firm-produced documents" switch; CP-1-73 field 7 names the address entry; the remaining client words follow C2.6.B (CP-1-30, CP-1-32, CP-1-47, CP-1-103, CP-1-104, CP-1-117, US-14); a status belongs to one filing's part of a tab; A5 names M2, M4, M8 and M10 where their cards are read; old pointers to "Part C, B6" and to build plan v1.2. **After a last check, same day (no new rule):** CP-1-1 rule 3 and a test, and CP-BR-3: the forms in a person's Review & sign always show (as CP-1-117 rule 5 says); a CP-1-103 test: an own link was sent; CP-1-46 rule 3 and Q47 also cover a document line and a form line; C2.6.B lists the words for a private adult's count. **Changed requirement IDs:** CP-1-1, CP-1-30, CP-1-32, CP-1-46, CP-1-47, CP-1-73, CP-1-103, CP-1-104, CP-1-106, CP-1-117; none added or withdrawn. | SA1B-D216 · SA1B-D211 · AG07-D50 · SA1B-D90 · AG07-D46 · AG07-D55 · SA1B-D212 · AG15-D6 · BUILD-61 |
| 1.3 | 2026-12-14 | **AG07-D59 applied (the product owner, 14 Dec: "C, as recommended"; engine audit Q11; home AG-07 AG-7-109); edited in place.** CP-1-117 rule 5 and a test: the signing step does not offer a form staff see as "Out of date" (an approved viewer form or a prepared copy whose facts changed; AG-7-121 rule 5). Heading, D1 row and status line. | AG07-D59 |
| 1.3 | 2026-12-14 | **SA1B-D230 applied (the product owner, 14 Dec: "Yes, A"; engine audit Q2; home SA-01B); v1.2 moved to `_archive/`.** CP-1-106 rule 3 and states: an unanswered "Still true?" is listed again at Review & sign, no warning on forms; CP-1-117 rule 3a (new: "From your last application: check these"; All correct confirms), rules 4 and 10, a test; D1 row added. After the independent check: CP-1-117 rule 3a names the group exactly (this case's open "Still true?" questions; a minor's group confirmed by the acting adult); CP-1-106 states say Unconfirmed, as SA-1B-266. | SA1B-D230 |
| 1.2 | 2026-12-13 | **Later 13 Dec: AG07-D48 applied (the product owner: "Yes, it stays"; brief Q13; home AG-07); edited in place.** CP-1-117 rule 8, states and a test; Review & sign states table: Confirm & use by staff keeps "You confirmed on <date> ✓"; D1 row added. | AG07-D48 |
| 1.2 | 2026-12-13 | **AG07-D46 applied (the product owner, 13 Dec; home AG-07); edited in place.** Review & sign states: a firm correction after the client's All correct keeps "You confirmed on <date> ✓"; the client sees it only on Send again. | AG07-D46 |
| 1.2 | 2026-12-13 | **SA1B-D191 applied (the product owner, 13 Dec: "A: Linked"; home SA-01B); edited in place.** CP-1-106 rule 1: the trip offers "Same as <name>", linked until edited; D1 row added. | SA1B-D191 |
| 1.2 | 2026-12-13 | **SA1B-D188 applied (the product owner, 13 Dec: "E: Card in tab"; home SA-01B); edited in place.** CP-1-103 rule 10: listed relatives are a card in the lister's tab; D1 row added. | SA1B-D188 |
| 1.2 | 2026-12-13 | **SA1B-D187 applied (the product owner, 13 Dec: "Yes, B as one rule"; home SA-01B).** CP-1-103 rule 8 and CP-1-106 new rule 9: a person's tab asks each fact once across all their filings; Filing questions under each filing's name; D1 row added. Targeted edit; v1.1 moved to `_archive/`. | SA1B-D187 |
| 1.1 | 2026-12-12 | **X-10 applied (the product owner, 12 Dec): touch targets.** CP-1-88 rule 2 now asks for 44 by 44 CSS pixels instead of 24 by 24; one test added; the X-10 row added to D1. Targeted edit; v1.0 moved to `_archive/`. Added / changed / withdrawn requirement IDs: changed CP-1-88 (one rule and one test); none added or withdrawn. | X-10 |
| 1.0 (later) | 2026-11-25 | **Open questions answered (the product owner, 25 Nov): CP1-D24 – CP1-D29 applied; Q20, Q33 – Q42 closed.** CP-1-104: "Send to" uses the contact on file; the main client adds one only when none exists, and never replaces a staff contact or uses their own address. CP-1-110: a client renews an expired questionnaire link with "Email me a new link". CP-1-77: the employer portal is on every plan; during the corporate emergency switch-off the employer can view and download only. CP-1-29: decision-outcome client words come from the pack. CP-1-37 and CP-1-38: an optional 300-character note on every client upload. CP-1-4: unknown-address page; CP-1-7: My devices shows no location; CP-1-128: one-time install tip; CP-1-127: round two uses five new people. CP-1-5, CP-1-28, CP-1-125, CP-1-86: consent screen setting (AG-16-66) and the firm profile's public phone and email (AG-1-4). Part C: employer paused state, link expired and stopped rows, three data rows, US-19 and US-20. Part D: D1, D3 and D4 updated. Then CP1-D30 – CP1-D32: CP-1-86 names `<firm>.expatready.com` as the one place the platform name appears in Release 1 (CP1-D30); CP-1-25, CP-1-30 and CP-1-67 state the starting values of the three switches (portal on, messaging on, firm-produced documents off; CP1-D31); CP-1-67 and C4 name `agent/communication:send-message` for a portal message (CP1-D32); D3 Q4, Q5 and Q31 closed, Q32 reworded with a pointer to the counsel review pack; D1 and D4 updated. **Later 25 Nov, after review —** CP-1-104 rule 8, CP-1-117 rule 6 and their tests: a minor co-signs from 14 only where the pack's form line says so (SA1B-D173(3)), not every minor aged 14 or older; the base-link list in CP-1-103 rule 6 and the decisions row now includes "legal guardian of" (SA1B-D155; SA1B-D173). | CP1-D24 – CP1-D29 · CP1-D30 – CP1-D32 · AG-16-66 · AG-1-4 · SA-03 row #18 |
| 1.0 | 2026-11-25 | **X-1 rewrite, with CP1-D13 – CP1-D23 and the decided fixes applied (the product owner, 24–25 Nov).** The epic now has Parts A to D: eight chapters of build cards, each with the 14 fields. Every v0.16 ID keeps its number (CP-1-1 – CP-1-122); CP-1-24 is withdrawn (client step names are always written) and CP-1-85 is Release 2 (the employer does not enter candidates in Release 1). Fifteen new IDs: CP-1-123 – CP-1-137 (five sections, one task per screen, Need help, plain words, release gate, installable app, browser translation, Past cases, code once per device, "What happens next", passkey suggestion, one login for two roles, employer invoice list, preferred channel, "Other documents you sent"). Three pointers stay in Part A: CP-1-69, CP-1-70, CP-1-71. Decided fixes applied: no officer notification on client actions; 28-day session; the client's own two-step; 7-day invitation; employer seats in Release 1; English only; client step names; document words from AG-15-57; agreement states; no document-request withdraw; money states; "Corrections first"; code status checked at backend `182a935a1` and frontend `b22db39b` (BUILD-60). Part D lists every decision, the ID map and the knock-ons to other documents. | CP1-D13 – CP1-D23 · SA1B-D155 · SA1B-D157 · SA1B-D159 · SA1B-D162 · SA1B-D163 · SA1B-D167 · SA1B-D168 · SA1B-D171 · SA1B-D172 · SA1B-D173 · SA1B-D174 · SA1B-D175 |
| 0.16 | 2026-11-18 | **AG-09 knock-ons applied (the product owner, 17–18 Nov; knock-on rows K9, K35, K49, N21, N22, N23, N24, N39).** (1) **Storage (AG09-D3):** CP-1-37 and §3.5 say a client's upload is never refused by the firm's storage limit and the client never sees the firm's plan state. (2) **"Can't send this?" (AG09-D10, AG09-D13(5)):** CP-1-38 and CP-1-114 point to AG-9-73; the answer shows on the Still needed item. (3) **Status words (AG-9-26; AG09-D6(7)):** §6.B and CP-1-38, CP-1-40 read AG-9-26's list: Needed, Received, Accepted, Needs replacing, Not needed; the "Withdrawn" row is gone (a document request ends only by Accept or Not needed); the client never sees "Sent back". (4) **After an upload (AG09-D13(6)):** CP-1-39, §3.5, §6.B and US-3 read "Uploaded ✓ — we're checking it". (5) **Deleted or moved document (AG-9-58, AG-9-71):** CP-1-44 and §3.5. (6) **Categories and names (SA-1B-150; AG16-88):** CP-1-44 and §3.5. (7) **Citations:** six old AG-09 line numbers and the v1.26 file path replaced by v2.1 card IDs; the §3.5 data flow now uses AG-9-26's statuses. Rows added to the decisions table. No requirement ID changed or added. | AG09-D3 · AG09-D6 · AG09-D10 · AG09-D13 · SA1B-D92 |
| 0.15 | 2026-11-17 | **AG-10 v2.1 knock-ons applied (the product owner, 17 Nov; knock-on table of AG-10 v2.0 and AG10-D1, AG10-D4, AG10-D5, AG10-D13, AG10-D15, AG10-D17).** (1) **AG10-D4, AG10-D17(5):** every no-login link (questionnaire, signing, booking, upload, pay) keeps working when the portal is Suspended or Revoked; the access table and the doors paragraph say so. (2) **Pay page (AG10-D4; home AG-6-15):** CP-1-60 states the paid and cancelled texts; the upload page's "Thank you" text points to AG-9-7. (3) **Portal chat (AG10-D5(3)(4), AG10-D13(3)):** CP-1-67 points to the WhatsApp alert and "Waiting on us" rules and the "Delivered by email" line; the permission stays open (AG-10 Part D7 item 71). (4) **CP-1-93(d) (AG10-D1, AG10-D15(6)):** now a pointer to AG-10-59; (c) no longer names a reply token (AG10-D15(3)). Row added to the decisions table. No requirement ID changed or added. | AG10-D1 · AG10-D4 · AG10-D5 · AG10-D13 · AG10-D15 · AG10-D17 |
| 0.14 | 2026-11-16 | **CP1-D12 (the product owner, 16 Nov; decision log, "AG-03 review — decisions").** CP-1-110 gains the period: a client questionnaire link (the family link and each adult's own link) works for 30 days from when it is sent, with no firm setting; every send (reminder, Resend, "Changes requested", "Send for review & sign") gives a fresh 30 days to the same answers; a link stops when the case closes. Row added to "Decisions that change this epic". No requirement ID added or withdrawn. In place, later 16 Nov: pending rulings applied — CP1-D11 (the product owner, 14 Nov): CP-1-4 now says the firm's web address (`https://<firm>.expatready.com`) shows that firm's branding before login and scopes the sign-in to that firm's accounts; the firm is found from ExpatReady's own list of firm addresses, never from a header the browser sends; the built login stays, and the shared login page keeps the firm picker for a person who is a client of two firms. In place, later 16 Nov: decision citations audit — 2 rows added (1 A, 1 D); 0 changes applied: MS-D1 (already in the text, CP-1-98 and CP-1-101), MS-D15 (nothing in this epic changes; the portal has no booking or consult screen). In place, later 16 Nov: AG15-D3 pointer added to CP-1-30 (the questionnaire shows once its link is sent; with the portal switch off no link is sent) and a row added to "Decisions that change this epic"; no requirement ID added or withdrawn. In place, later 16 Nov: AG-15 review knock-ons (AG15-D1 – D8; decision log, "AG-15 review — decisions") — AG15-D5 pointer in CP-1-116; CP-1-114 and six other "AG-15 §" citations repointed to v2.0 card IDs (one historical §13 mention kept); decisions-table row. In place, later 16 Nov: AG16-23 applied to CP-1-15 (login asks for the second factor when the client turned two-step on; the firm never requires it); open question Q41 closed (the product owner, 16 Nov: "A"); row added to "Decisions that change this epic". In place, later 16 Nov: AG15-D9 (R17) — CP-1-27 drops the agreement opt-in flag, CP-1-30 drops the per-type gate, the diagram drops `PortalAccessPolicy`; row added. | CP1-D12 · CP1-D11 · MS-D1 · MS-D15 · AG15-D3 · AG16-23 · AG15-D9 |
| 0.13 | 2026-11-07 | **Questionnaire and case data decisions (the product owner, 7 Nov; decision log `TEMPLATE-MAP-working_2026-10-10.md`, "Questionnaire and case data — decisions").** **QD-2:** AG-08 is retired; the client's questionnaire screens now live in this document (§3.6), the case officer's side in AG-07 Chapter 13, what is asked in SA-01B. Where the old AG-08 rules went: `FINAL-Agent-FR/AG-08-RETIRED_where-did-it-go_2026-11-07.md`. **QD-1:** one family link per case with a tab per person, an adult's own link ("Send to"), household questions asked once, "Still true?" for reused facts, upload first and date confirmation at upload (new CP-1-103 – CP-1-113). **QD-5 (1):** one "Still needed" list on the case link, showing only what is still open, each item with the firm's note; reminders come only from the firm's own reminder rows (new §3.6a, CP-1-114 – CP-1-116). **QD-5 (2):** "Review & sign" for each adult (a parent for a minor) with the record kept, "please review again" after a change, and the "does not replace the government's declaration" wording (new §3.6b, CP-1-117 – CP-1-122). **QD-3:** the client's "Something's wrong" notes feed the officer's To-review list (pointer only). Changed for the new home, IDs kept: §3.0, §3.6, CP-1-3, CP-1-45, CP-1-49, CP-1-50, CP-BR-4, CP1-D9 "Where applied", §2 spouse row, §6.B, §7, §9 (one edge case re-pointed, five added), §10 spouse line, §11 PII line, §13 Q22 pointer; US-13 and US-14 added. Open question 8 closed (X-2 (4), AG07-D20(m), AG07-D23, SA1B-D65, SA1B-D83); new open questions 26 – 30. Rows QD-1, QD-2, QD-3, QD-5 added to "Decisions that change this epic". No requirement ID removed or renumbered. *Same day (the product owner's answers to Q26 – Q30):* **QD-6** government forms in Review & sign are printed, signed and uploaded (or ticked "Signed by client" by staff) unless the pack marks the edition as accepting e-signature, and "All correct" carries AG-05 consent evidence (§3.6b, CP-1-118 – CP-1-120); **QD-7** wording with no regulator name (CP-1-122); **QD-8** household facts in each adult's summary (CP-1-117); **QD-9** submit with gaps, gaps go onto Still needed, count-only for a private adult (§3.6, §3.6a, CP-1-47, CP-1-114, CP-1-115); US-14 aligned; Q26 – Q30 answered; rows QD-6 – QD-9 added. *Same day (QD-10, QD-11, QD-20, QD-21 A6 – A8):* a correction is fixed once, with no "this application only" wording (CP-1-121); a typed value differing from a checked one is flagged, not used (CP-1-108); staff or the main client after a code check send an adult their part, staff take it back (CP-1-104); "Signed copy received" until the firm checks an uploaded scan (CP-1-119, §6.B); count-only keyed to the private mark (CP-1-104, CP-1-115); one channel list matching AG-07 C3.21 (CP-1-120); one Review & sign per adult per case, summary frozen when opened (CP-1-117); rows added. | QD-1 · QD-2 · QD-3 · QD-5 · QD-6 · QD-7 · QD-8 · QD-9 · QD-10 · QD-11 · QD-20 · QD-21 |
| 0.12 | 2026-10-26 | **Final PDF Studio re-check fixes (the product owner, 26 Oct: approved; AG19-D73).** CP-1-39: only an infected (quarantined) file re-opens the to-do and asks the client to upload again; a file the scanner could not check stays "checking your file" until the scan completes, and the client is not asked again (AG-9-55). CP-1-41: "where the item allows" deleted. Struck text and version tags moved out of §3.5, CP-1-40 and CP-1-41 into §14 (X-1). The §3.5 pointer names AG-09 v1.26. No requirement ID added or withdrawn. | AG19-D73 |
| 0.11 | 2026-10-25 | **AG19-D70 (the product owner, 25 Oct: approved; home AG-19 v1.9, AG-19-5 rule 7; client-upload rule in AG-09 v1.25, AG-9-69 rule 5a).** CP-1-97 gains one pointer sentence: when the client's password opens a locked government form, the upload carries `isXfaForm` = yes, so staff see no **Open in PDF Studio**; the file itself still uploads as is. The §3.5 pointer names AG-09 v1.25 (was v1.24). Row added to "Decisions that change this epic". No requirement ID added or withdrawn; no CP-01 text removed. | AG19-D70 |
| 25 Oct (final check) | 2026-10-25 | **25 Oct (final check): verification fixes.** CP-1-99: how credit notes and refunds show to the client (MS-D11(6)); "Cleared" points to AG-06 (MS-D23(3)). CP-1-101 and §13 item 15: the trust balance line follows the "Money & documents to sign" visibility, no new setting (MS-D24(5)). Decision-table rows MS-D11 and MS-D23 added. | MS-D11(6), MS-D23, MS-D24(5) |
| 0.10 | 2026-10-25 | **AG19-D68 (the product owner, 25 Oct: approved; home AG-09 v1.24, AG-9-69 rule 5a).** CP-1-97 gains one pointer sentence: a password-to-open PDF that, once opened, is digitally signed is unlocked anyway (its signature is lost); an interactive government form is not unlocked and uploads as is with "Password protected" (consistent with AG19-D66). The §3.5 pointer names AG-09 v1.24. Row added to "Decisions that change this epic". No requirement ID added or withdrawn. CP-01 had no writer-default marks (AG19-D69: nothing to remove). | AG19-D68 |
| 0.9 | 2026-10-25 | **AG19-D64 and PDF Studio review fixes S17, S21, M1 (the product owner, 25 Oct: "yes"; home AG-09 v1.23, AG-9-69, AG-9-55; AG-19 v1.7, AG-19-19).** CP-1-97: a file that only forbids changes is still unlocked without asking, except an interactive government form or a digitally signed PDF, which uploads untouched (AG19-D64). §3.5 and §6.B: only an infected file asks the client to upload again; a file the scanner could not check stays "Checking your file" (AG-9-55; before: "an infected or unscannable file … the client is asked again" and a `SCAN_PENDING` failure showed "please upload again"). CP-1-41: phone scan is part of the shared client upload component, so it also shows on message attachments (AG-19-19). The §3.5 pointer names AG-09 v1.23. Row added to "Decisions that change this epic". No requirement ID added or withdrawn. | AG19-D64 |
| 25 Oct (later): MS-D24 and writer follow-ups | 2026-10-25 | **MS-D24(5) and triage item 14 applied (the product owner, 25 Oct); targeted edits only.** The client sees the trust balance per case in the portal (new CP-1-101, §3.8); online card payment is the full amount only (new CP-1-102, §3.8). Open question 15 closed. Two stale AG-07 version mentions in §1 replaced. Row added to "Decisions that change this epic". | MS-D24 |
| 25 Oct (money slice + AG-05 review) | 2026-10-25 | **Money-slice and AG-05 decisions that touch CP-01 applied (the product owner, 25 Oct); targeted edits only.** (1) **AG05-D1, AG05-D2, CP1-D4:** the signing to-do is not retainer-only; the emailed no-login link and the portal to-do open the same public signing page; several client signers sign in any order, each with their own link, and each sees "1 of 2 signed"; "signed on paper" for any signature item (§3.7, CP-1-53 – CP-1-58, §6.B, US-6). (2) **MS-D6, MS-D10, MS-D22(1):** the client pays a deposit request, a trust request or an invoice by the no-login pay link in the email (portal item opens the same link); a deposit request offers card only when the firm has a trust payment account; no saved-card charging (§3.8, CP-1-60, new CP-1-98). (3) **MS-D6(5), MS-D21(16):** receipts are of two kinds (trust receipt, payment receipt) and the portal lists statements the firm sent (CP-1-62, new CP-1-99). (4) **MS-D16(6):** a firm-service case shows "In progress" or "Done" (§3.3, new CP-1-100). (5) **MS-D20(14):** an extra amount is accepted, not rejected (§9). (6) Open question 15 rewritten: statements decided, payment plan withdrawn (MS-D21(19)), partial online card payment not offered and **Open — ask the product owner**, trust balance in the portal **Open — ask the product owner**. Rows added to "Decisions that change this epic". | AG05-D1 · AG05-D2 · MS-D6 · MS-D10 · MS-D16(6) · MS-D21(16) · MS-D22(1) |
| 0.8 | 2026-10-25 | **AG-19 decision D61 (the product owner, 25 Oct: "yes"; home AG-09 v1.22, AG-9-68, AG-9-69).** A file the client attaches to a portal message shows in the conversation and is also placed on the record's To file list for staff; locked and uploaded as is, it carries "Password protected" there, and staff unlock it in PDF Studio and file it. Pointer only: one sentence in §3.9 and one in CP-1-67. Nothing changes for the client. Row added to "Decisions that change this epic". | AG19-D61 |
| 0.7 | 2026-10-25 | **AG-19 decision D58 (the product owner, 25 Oct, later: "yes"; widens AG19-D50; home AG-09 v1.21, AG-9-69).** The password prompt is one rule of the shared client upload component, used in every place a client uploads inside ExpatReady. In the portal that is the Documents tab, including documents requested separately from the questionnaire (§3.5), the questionnaire's document-request card (§3.6) and attachments to portal messages (§3.9, new). CP-1-97 now names these places; CP-1-67 and §3.9 point to it. The §3.5 pointer to AG-09 names v1.21. Row added to "Decisions that change this epic"; the AG19-D50 row is marked widened. No requirement ID added or withdrawn. | AG19-D58 |
| 0.6 | 2026-10-25 | **AG-19 decisions D50 and D51 (the product owner, 25 Oct: "yes"; home AG-09 v1.20, AG-9-69).** CP-1-97 and the §3.5 line: the prompt shows on the portal Documents tab (§3.5), one of the three places where the client uploads inside ExpatReady (AG19-D50). Unlock runs on the client's device; if the build trial shows the browser cannot unlock, ExpatReady's own server unlocks the file: the password is sent once over the secure connection, used in memory, then discarded, never stored or logged; the client sees the same screens (AG19-D51). The words "the password SHALL never be sent" in CP-1-97 now hold for the device path only. Two rows added to "Decisions that change this epic"; the AG19-D49 row is marked narrowed. No requirement ID added or withdrawn. | AG19-D50 · AG19-D51 |
| 0.5 | 2026-10-23 | **AG-19 decision D49 (the product owner, 23 Oct: "yes"; home AG-09 v1.18, AG-9-69).** New CP-1-97 and a §3.5 line: before a portal upload, a password-protected PDF triggers the prompt "This file is password protected. Enter the password so your advisor can open it." with Unlock and Upload as is; the file is unlocked on the client's device, only the unlocked copy is uploaded, and the password is never sent, stored or logged; a file that only forbids changes is unlocked without asking. No other text changed. | AG19-D49 |
| 0.4 | 2026-10-23 | **AG-19 decisions D18 and D19 (the product owner, 23 Oct; home AG-09 v1.16).** §3.5, CP-1-34, CP-1-40 and US-3: a client upload is always added as a part of the document and never replaces a file; the earlier file stays until staff remove it (AG-9-67); an upload to an Accepted document leaves it Accepted, and nothing is re-checked (AG19-D19). Before: "replacement = new version". No other text changed. | AG19-D18 · AG19-D19 |
| 0.3 | 2026-10-22 | **AG-19 PDF Studio decisions, pointers only (the product owner, 22 Oct).** CP-1-41: multi-page camera capture is **phone scan** (several pages → one PDF, automatic crop and straighten), specified in AG-19 and offered in the portal and on the no-login upload link (AG19-D10). §3.5: an added file is a part of the document, not a new version, while the document is Needed or Received (AG19-D6; home AG-9-65). The "pending v0.3 refresh" notes now read "pending full refresh"; no other text changed. | AG19-D10 · AG19-D6 |
| 0.2 | 2026-10-08 | Sessions (AG1-D20, owned by AG-01 v1.16): a firm has no session setting, so the firm session policy (AG-16-23) no longer exists; clients still never expire. A password change or a second-step reset ends all of the client's other sessions at once (AG-1-67) — CP-1-96 added. Session tokens not readable by page script is now decided for Release 1 (CP-1-91). CP-1-76's "other sessions signed out" sentence merged into CP-1-96. Changed: §0, §3.1, CP-1-8, CP-1-76, CP-1-91, CP-1-96, CP-BR-11, §11. *Same-day fixes (18 Oct): AG16-92 — CP-1-69 now says a no-login token link for any action (no "behind login"); the same phrase in the notifications overview paragraph struck the same way; Q12 closed and Q24 closed in part (the "paper only" invite question stays open); refresh note added at the top. No other change.* *18 Oct: new section 'Decisions that change this epic' (index of AG16 decisions; no requirement changed).* *18 Oct (later): consistency fixes after expert review — X-2, AG07-D1, AG07-D8(a): three rows added to the decisions table, pointing to the top note and the pending v0.3 refresh. No other change.* *18 Oct (last): AG01-29(1) — client sessions end after 28 days unused (built); the AG1-D18 and AG1-D20 rows and §11 aligned.* | AG1-D20, AG16-92, AG01-29 |
| 0.1 | 2026-10-05 | First draft. Specifies the app the firm's **client** logs into — individual clients and the employer's primary contact — as the client-side counterpart of every AG-15 requirement and of the client-facing surfaces of AG-05, AG-06, AG-08, AG-09, AG-10, AG-13, AG-17 and AG-18. Requirements CP-1-1 – CP-1-95. Not verified against ERv2 `origin/dev`. **Same day (the product owner's answers):** CP1-D3 one portal shell **confirmed**; signing hands off to the AG-05 signing page (CP1-D4 — §13 Q13 closed); the client edits only phone, mailing address and language, email stays fixed and a change goes to the firm as a request (CP1-D5 — §13 Q17 narrowed); **one message thread per case** (CP1-D6 — §13 Q10 narrowed; conflicts with AG-10 BR-14, knock-on listed). **Same day (second round):** the employer sees **nothing** about recruitment candidates in Release 1 (CP1-D7 — §13 Q6 closed; AG-17-30 knock-on); staff may send a **manual** portal invite to a Not started client without switching their automations on (CP1-D8 — §13 Q11 narrowed; AG-18 knock-on). **Same day (third round):** CP1-D6 revised — one conversation per client, each message tagged to a case or General, tagging rules added as CP-1-93; AG-10 knock-on reduced to adding the case tag (BR-14 unchanged). All knock-ons applied the same day (table in §0). Family access: only the principal logs in during Release 1, adult family logins Release 2 (CP1-D9 — CP-1-94 added, §13 Q9 closed). Employer sees position counts only after the decision (CP1-D10 — CP-1-95 added, §13 Q7 closed). AG-07 citations re-pointed to AG-07 v2.3 after its §3 renumbering (Clients is now AG-07 §3.1). Changed: §0, §3.9, §3.10, CP-1-53, CP-1-67, CP-1-73, §9, §13. Same day (AG7-D10): masking wording removed from the PII paragraph — the portal shows the client their own data in full. | CP1-D1 – CP1-D10, AG7-D10 |
