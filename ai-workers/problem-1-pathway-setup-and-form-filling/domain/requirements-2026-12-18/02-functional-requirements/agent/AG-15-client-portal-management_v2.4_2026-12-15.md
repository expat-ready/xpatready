# AG-15 Client Portal Management

Version 2.4 · 15 Dec 2026 · Status: the owner's answers to the list of small points applied (the product owner, 15 Dec: "Yes, all"): with the case's portal switch off, the Review & sign email still goes and its link opens only the review and the signing (CP1-D33); targeted edit only; previously (v2.3): **Build source (25 Nov 2026).** CP-01 review knock-ons (CP1-D13 – CP1-D23; the product owner, 24–25 Nov): the client's "Email me a new link" on an expired invitation (CP1-D14); client step names written by ExpatReady, which the firm may rename; a closed case stays visible to the client (CP1-D15); "Your contact" with no firm setting (CP1-D16); "Needs replacing" also covers a renewal request (CP1-D17(5)); "Recent activity" on the client home (CP1-D17(7)); the built-code table corrected. Previously (v2.2, 18 Nov): AG-09 decisions applied as knock-ons (AG09-D3, AG09-D6(3), AG09-D10, AG09-D13(5), AG09-D16(3)(5)(6); the product owner, 17–18 Nov): a client's upload is never refused by the storage limit; a document request is one record with no stored status, first-asked and last-asked dates and a stored end; no withdraw on a document request; document requests and reviews use AG-09's keys; one-line pointers for "Request all missing", "Can't send this?" and a deleted or moved document; previously (v2.1, 17 Nov): the AG-10 v2.1 knock-ons are applied (AG10-D4, AG10-D5, AG10-D13, AG10-D15, AG10-D17; rows in D1; history row 2.1). Version 2.0 (16 Nov): rewritten on the product owner's instruction and approved after the AG-15 review (AG15-D1 – AG15-D8; all seven questions raised by v2.0 are settled). Questions carried from v1.16 stay open in D3 (AG02-P120 – P122, Q5 default visibility, Q15, immigration values). Replaces v2.2, which is frozen in `_archive/` (as are v2.1 and v1.16). Do not build from v2.2, v2.1, v1.16 or earlier.
Previous version: `_archive/AG-15-client-portal-management_v2.3_2026-11-25.md` (v2.2 is `_archive/AG-15-client-portal-management_v2.2_2026-11-18.md`; v2.1 is `_archive/AG-15-client-portal-management_v2.1_2026-11-17.md`; v2.0 is `_archive/AG-15-client-portal-management_v2.0_2026-11-16.md`; v1.16 is `_archive/AG-15-client-portal-management_v1.16_2026-11-16.md`)

What this version does: it rewrites AG-15 in X-1 form: Start here → build cards → rules and tests → appendix. It applies the eleven fixes decided before 16 Nov (questionnaire decisions QD-1 – QD-21, AG07-D29, AG19-D6, AG19-D19, AG16-92) and the eight rulings of the 16 Nov review, AG15-D1 – AG15-D8. Every v1.16 requirement ID keeps its number. D2 maps each one. No new requirement ID is added. History and withdrawn text are in Part D only.

Code citations are carried from v1.16. Two were re-checked read-only on 16 Nov 2026 at backend `ERv2-sanitized` `origin/dev` `eef976e41` (C6).

---

# Part A — Start here

**Read Part A, then the chapter you build.** Part A gives the purpose, the words, the flow, one worked example and the build order.

## How this file is laid out

| Part | What it holds |
|---|---|
| **A. Start here** | Purpose, key terms, the main flow, the Client E example, build order. |
| **B. Build cards** | Six chapters. One card per main requirement, with 14 fields. A card may carry several requirement IDs as numbered rules. |
| **C. Rules and tests** | Business rules, states, data, permissions, non-functional rules, what is built today, tests that cross cards. |
| **D. Appendix** | Decisions that change this epic, the ID map from v1.16, open questions, knock-ons to other documents, history. Nothing in D is a build instruction. |

| Ch | Chapter | Cards (other IDs they carry) |
|---|---|---|
| 1 | Access: invite, manage, sign in | AG-15-1 (AG-15-49, AG-15-50), AG-15-2 (AG-15-8), AG-15-4 (AG-15-5, AG-15-6, AG-15-7), AG-15-9 (AG-15-48), AG-15-42 (AG-15-43, AG-15-52), AG-15-58 |
| 2 | Employer access | AG-15-10 (AG-15-11, AG-15-46, AG-15-51), AG-15-12 (AG-15-13) |
| 3 | What the client sees | AG-15-14 (AG-15-15, AG-15-16, AG-15-17, AG-15-41, AG-15-53, AG-15-59), AG-15-47, AG-15-54 |
| 4 | Work items: what the client still owes | AG-15-18 (AG-15-25), AG-15-19 (AG-15-21), AG-15-57, AG-15-23, AG-15-24, AG-15-44 (AG-15-45) |
| 5 | Stall flag and Nudge | AG-15-29 (AG-15-30), AG-15-31, AG-15-32 |
| 6 | Messages, language, brand, audit | AG-15-34 (AG-15-35), AG-15-36 (AG-15-28, AG-15-37), AG-15-38 (AG-15-39, AG-15-40) |

Pointers (the rule lives in another document; no card here): AG-15-3, AG-15-20, AG-15-22, AG-15-26, AG-15-27, AG-15-55, AG-15-56. Retired: AG-15-33.

**Single home (AG16-11).** AG-15 owns the **firm side** of the client portal: invitations and access, the visibility settings, the portal switch, work items as the firm sees them, the stall flag, the Nudge, and the `agent/portal:*` permissions. Other rules live elsewhere, and this file points to them in one line:

| Topic | Home |
|---|---|
| Every client screen (sign-in, case view, questionnaire, Still needed, Review & sign, upload, pay, sign) | CP-01 |
| Questionnaires per person per filing, the family link, questionnaire statuses, the staff Still needed panel, Review & sign | AG-07 Chapter 13 (AG-7-113 – AG-7-121) |
| The document checklist line and its Needed / Not needed | AG-07 (AG-7-15) |
| The document and its Received / Accepted / Needs replacing; parts | AG-09 |
| The send path, no-login links, copy rules | AG-10 (AG-10-85, AG-10-89) |
| Branding | AG-01 |
| The firm's default for the portal switch (rule home AG-15, AG-15-14 rule 12; screen in Settings section 2) | AG-16 *(changed 16 Nov — AG15-D9)* |
| Automatic messages (invitation reminder, chases) | AG-12 |
| Payments, receipts, trust | AG-06 |
| Signing | AG-05 |
| LMIA files and positions | AG-17 |

## How to read a card

Every card has 14 fields: 1 Outcome, 2 Why, 3 Where, 4 Engine, 5 Rules, 6 States, 7 Data, 8 Access, 9 Events, 10 Safety, 11 Tests, 12 Edge cases, 13 Non-goals, 14 Mode (`standards/BUILD-CARD-STANDARD_2026-10-17.md`). Field 5 starts with a Client E example. When a card carries another requirement ID, the rule says so, for example "(AG-15-49)".

---

## A1 — Purpose in five lines

1. **What it is.** AG-15 is the firm's side of the client portal. Staff use it to give, manage and remove a client's portal access, choose what the client sees, track what the client still owes, and chase it.
2. **What it covers.** Invitations and the access lifecycle; employer access; the per-case visibility settings and the portal switch; work items as the firm sees them; the stall flag and the Nudge; messaging, language, brand and access audit where they touch the portal.
3. **The outcome.** The client is never the silent bottleneck. Every ask is a tracked work item. A client whose oldest open item is 7 or more days old is flagged. The firm controls what the client sees.
4. **How.** Email first: the portal is optional (AG16-92). Anything the client must do reaches them by email or their preferred channel, with a no-login link (AG-10-85). The portal is one more route to the same records.
5. **What it never does.** It never shows internal work to a client. It never pushes a stall alert (AG16-94). It never copies a system email (CC-8). It never signs for a client (AG17-D66). It never measures a client's engagement by portal logins (AG16-92).

**The boundary test.** If a firm employee does it, it is AG-15. If the client does it, it is CP-01. The two share data (the same case, the same documents) but never an identity, a session, a permission model or a screen (BR-1).

**Who uses it.**

| Role | Main job in AG-15 |
|---|---|
| Case Officer (main user) | Gets the client to do their part on time: invites, requests, watches the work items, nudges. |
| RCIC / Consultant | Chooses what the client sees; keeps internal work private. |
| Intake | Gets the client in fast: invite, resend. |
| Manager / Owner | Brand (in AG-01), firm defaults, the firm-wide stalled list. |
| Accounts / Billing | Sees what is payable and paid (AG-06 owns the money). |
| Corporate Account Manager | Runs an employer client: roster of LMIA files, seats. |

The client never sees an AG-15 screen. They see CP-01, with the firm's brand.

## A2 — Key terms

One word per idea. Each term has one example from the Client E family (A4). The firm is Maple; Client C is the case officer; Client F is the licensed user (AG-07 §A4).

- **Client portal** — the app the client signs in to. Specified in CP-01. *Example:* Client B signs in at `maple.expatready.com`.
- **Portal access status** (`portalStatus`) — No access, Invited (`PENDING_ACTIVATION`), Active (`ACTIVE`), Suspended, Revoked; an unused link expires. *Example:* Client B is Invited on Thu 5 Nov 2026.
- **Invitation** — the email that gives a client portal access, with an **activation link** valid 7 days, fixed (AG15-D4). *Example:* sent 5 Nov, it works until 12 Nov.
- **Portal set-up line** — the optional line in the Welcome that is the invitation on a client's first case (AG-7-103 rule 6). *Example:* Client B's Welcome of 5 Nov carries it.
- **Client-Portal panel** — the staff panel for one client: access, sessions, work items, activity, messages (AG-15-9). *Example:* Client C opens it on Client B's client screen.
- **Visibility settings** (`PortalVisibilityConfig`) — one set per case of what the client sees. *Example:* C-2026-00012 shows progress and documents.
- **Portal switch** (`clientItemsInPortal`) — "Client/employer does their items in the portal — on / off", one per case (AG-15-47). *Example:* on for C-2026-00012.
- **Work item** (`ClientWorkItem`) — one thing the client still owes, as the firm tracks it. *Example:* "Client D: School letter — needed".
- **Still needed** — the one list of open asks on the case's family link (AG-7-120; client screen CP-1-114). *Example:* on Tue 10 Nov the Client E list has three items.
- **Family link** — the case's one no-login questionnaire link, a tab per person (AG-7-114; CP-1-103). *Example:* one link for C-2026-00012 with tabs Client B, Client A, Client D.
- **Own link** — another adult's no-login link to their own tab, after "Send to" (CP-1-104). *Example:* Client A's own link.
- **Private adult** — an adult marked "Keep private from the principal"; the main client sees only a count of their items (CP-1-50, CP-1-115). *Example:* Client B sees "Client A: 2 items".
- **No-login link** — a link in an email or WhatsApp that lets the client act without signing in (AG-10-85). *Example:* the upload link in "Document needs replacing".
- **Done on behalf of client** — staff complete a client's upload or questionnaire for them (AG-15-44). *Example:* Client C fills Client B's questionnaire with him on a call.
- **Signed offline** — a paper signature uploaded by staff; the only way staff record a client signature (AG-15-44 rule 6). *Example:* a retainer Client B signed on paper.
- **Stall flag** — the mark on a client and case whose oldest open item is 7 or more calendar days old (AG-15-31). *Example:* Client B's case is flagged on 16 Nov.
- **Last heard from** — the client's latest action on any channel (AG-15-29). *Example:* "last heard from 3 days ago".
- **Nudge** — the one-click email "Things we still need from you", one per person who owes items (AG-15-32). *Example:* Client C nudges C-2026-00012; Client B and Client A each get one.
- **System email** — an email ExpatReady sends or prepares; it goes To its usual recipient with no Cc (CC-8). *Example:* the invitation and the Nudge.
- **Last update** — the date the firm last told the client something about the case (AG-15-54). *Example:* "Last update: Fri 13 Nov 2026".
- **Employer portal** — the portal of an employer client, showing its LMIA files (AG-15-10). **Seat** — another named contact of that employer with portal access (AG-15-12). *Example:* an employer with four LMIA files, three in scope (US-6).

## A3 — The main flow

```mermaid
flowchart LR
    subgraph FIRM["AG-15 · firm side (staff sign-in, agent/portal:*)"]
        I[Invite / manage access<br/>AG-15-1 – AG-15-9]
        V[Visibility settings<br/>and portal switch<br/>AG-15-14, AG-15-47]
        W[Work items<br/>AG-15-18]
        S[Stall flag<br/>AG-15-31]
        N[Nudge<br/>AG-15-32]
    end
    Q[AG-07 creates questionnaires<br/>sends the family link<br/>AG-7-113, AG-7-114] --> SN[Still needed<br/>AG-7-120]
    SN -->|each open ask is one| W
    I -->|invitation through AG-10<br/>link valid 7 days| C
    V -->|decides what is shown| C
    subgraph C["CP-01 · client side (client sign-in)"]
        E[Email or WhatsApp<br/>no-login link]
        P[Portal<br/>optional]
    end
    E -->|answer, upload, sign, pay| W
    P -->|answer, upload, sign, pay| W
    W -->|oldest open item 7+ days| S
    S -->|staff choose| N
    N -->|one per person owing| E
```

The client can do everything from the email (AG16-92). The portal shows the same items.

## A4 — Worked example: the Client E case

All values come from the cards cited. A value no epic gives is marked *(new example)*.

1. **Thu 5 Nov 2026.** Client C creates C-2026-00012 for Client B, Client A and Client D (AG-07 §A4). Client C holds `agent/portal:invite`, so the Welcome carries the portal set-up line. It goes To Client B only, with no Cc (AG-15-1 rules 6–8). The same Welcome carries the family link (AG-7-114). Client B's activation link works until Thu 12 Nov (AG15-D4).
2. **Client A's own link.** Client C sends Client A her own part with **Send to** (AG-7-114 rule 2). Client A is now a private adult; Client B sees only her progress (CP-1-104, CP-1-50).
3. **Mon 9 Nov.** Client B submits his tab with two answers missing. The two gaps go onto Still needed and become two work items (QD-9; AG15-D1 example; AG-15-18).
4. **Tue 10 Nov.** The work items read "Client B: 1 question sent back (work history)"; "Client A: Marriage certificate — needs replacing"; "Client D: School letter — needed" (AG-7-120 example). Client A sees "Marriage certificate — Needs replacing — photo is blurred" and gets the "Document needs replacing" email with a no-login upload link (AG-15-57; AG-15-19 rule 2).
5. **12 Nov.** Client B has not activated his portal. The link stops. Client C presses **Resend**; the new link works for a fresh 7 days (AG15-D4; AG-15-2) *(new example: Client B not activating, and the resend day)*.
6. **Fri 13 Nov.** Client C sends a "Tell the client" message. Client B's case shows "Last update: Fri 13 Nov 2026" (AG-15-54).
7. **Mon 16 Nov.** The oldest open item, Client B's gaps from 9 Nov, is 7 days old. The case and Client B show "Waiting on client: …· 7 days · last heard from N days ago". Nobody is notified (AG-15-31) *(new example: the flag date follows rule 2 from the 9 Nov submit)*.
8. **Same day.** Client C presses **Nudge** on C-2026-00012. Client B's email lists his and Client D's items and "Client A: 2 items". Client A gets her own email listing her 2 items, each with its no-login link (AG15-D2 example; AG-15-32) *(new example: the Nudge day)*.
9. **If the portal were off.** Had Maple turned the portal off, Client C would fill Client B's questionnaire with him on a call, and no family link for the questionnaire would go out (AG15-D3 example; AG-15-47).

**Known conflicts in the example.** AG-07 §A4 step 4a says Client B and Client A submitted by Sun 8 Nov. AG15-D1's example has Client B submit on 9 Nov with two answers missing. This file follows AG15-D1, because AG-15 is that rule's home.

## A5 — Build order and dependencies

**Before AG-15 starts (build plan v1.2 §3.1–§3.2):** F4 send path and no-login links (AG-10-85); F5 documents; F11 client portal shell, which includes AG-15's staff-side invite, activation and access state; the portal sign-in already on `dev`.

**Order inside AG-15:**

| Step | Cards | Why this order |
|---|---|---|
| 1 | AG-15-1, AG-15-2, AG-15-9, AG-15-4, AG-15-42 | Build plan F11: invite, activation and access state. Needs F4. |
| 2 | AG-15-14, AG-15-47 | Visibility settings and the portal switch decide what CP-01 renders. |
| 3 | AG-15-18, AG-15-19, AG-15-57, AG-15-44 | Journey J6 (questionnaire and portal, email-first). Needs AG-07 Chapter 13 (AG07-ME7) and F5. |
| 4 | AG-15-29, AG-15-31, AG-15-32 | Stall flag and Nudge read the work items of step 3. |
| 5 | AG-15-23, AG-15-24 | Journeys J4 (payments) and J3 (signing). |
| 6 | AG-15-54, AG-15-34, AG-15-36, AG-15-38, AG-15-58 | Last update, messaging, language and brand, audit, email change. |
| 7 | AG-15-10, AG-15-12 | Journey J10 (corporate). Needs AG-17. |

---

# Part B — Build cards

## Chapter 1 — Access: invite, manage, sign in

You build how a client gets portal access, how staff manage it, and the sign-in rules the firm cannot change. The client's own screens (activation, sign-in, reset) are CP-01 §3.1.

#### AG-15-1 — Invite a client to the portal (also AG-15-49, AG-15-50)   Decision: AG15-D4, CC-2, CC-8, CP1-D8, CP1-D9, QD-20, AG16-92, AG07-D20(g)   Status: Partly built (V1.5 `sendPortalInvitation`, no firm-side caller; none in ERv2)

- **1. Outcome.** A staff member with the invite key gives a client portal access in one click. The client gets one branded email with an activation link that works for 7 days.
- **2. Why.** Clients must get in fast, on the firm's brand. V1.5 has `sendPortalInvitation`, but nothing on the firm side calls it. It also queues the email directly, with no consent gate and no timeline entry (C6). AG15-D4 fixes the link at 7 days, with no firm setting.
- **3. Where.**
  - Buttons: the Client-Portal panel (AG-15-9) on the client screen and the case.
  - The Welcome at case opening carries the portal set-up line (AG-7-103).
  - Service: `sendPortalInvitation` keeps its name and hands the email to AG-10's single send path (AG-10 BR-1).
  - The client's activation screen: CP-01 §3.1 (AG-15-3, pointer).
  - NEW: the firm endpoint and screen.
- **4. Engine.** Rules. Doer: **Mailer**, through AG-10's send path. No AI step. AI OFF: identical.
- **5. Rules.** Example: on Thu 5 Nov 2026 Client C sends the Welcome for C-2026-00012. He holds `agent/portal:invite`, so it carries the portal set-up line. Client B's link works until Thu 12 Nov (AG15-D4).
  1. **Who and from where.** A user with `agent/portal:invite` invites from the client record or the case's Client-Portal panel. The client exists before this; how a client is created is AG-07's (AG-7-70).
  2. **Send path.** The invitation goes through AG-10's single send path: the consent gate as a transactional message (AG-10-22), then the Mailer, then a `Communication` on the timeline (AG-10-3). AG-15 sends nothing on its own (BR-18).
  3. **Status after acceptance.** `portalStatus` changes to `PENDING_ACTIVATION`, and the token is kept, only after the send path accepts the email. Today's code sets the status first; this changes (C6).
  4. **Refused send.** If the consent gate refuses (AG-10-22, for example no reachable address), the client stays No access. The panel shows "Invitation not sent: <reason>". The reason is read from the answer of the send path (AG-10-6 rule 3). The "Not started" value of that answer is open: AG-10 Part D7 item 7.
  5. **The link.** One single-use activation token, valid **7 days** from sending. The 7 days are fixed; there is no firm setting (AG15-D4; BR-4).
     e.g. sent 5 Nov → works until 12 Nov.
  6. **Never copied.** The invitation is a system email. It goes To the client only, with no Cc, even when sent from a case (AG-10-89 rule 2; CC-8).
  7. **With the Welcome.** The Welcome has no Cc (AG-7-103 rule 4). On a first case it carries the portal set-up line, and that line is this invitation (AG-7-103 rule 6). No separate invitation email goes with it. A returning client's Welcome has no set-up line (AG-7-103 rule 3).
  8. **Key for the Welcome line.** The set-up line goes only when the person sending the Welcome holds `agent/portal:invite`. Without the key, the Welcome goes without it, and a user with the key invites later (AG-7-103 field 8).
  9. **Brand and language.** The email carries the firm's brand (AG-15-36 rule 6) and is written in the client's language (AG-15-36). Staff can preview it before sending.
  10. **Activation (AG-15-3; screen CP-01 §3.1).** The client sets a password from the link. `portalStatus` becomes `ACTIVE` and the activation is recorded. No staff notification is sent; the activation shows on the case (AG07-D20(g)).
  11. **Not started client (AG-15-49; CP1-D8).** A user with the key may send a manual invitation to a Not started client, for example an imported client who asks for access. It is recorded as a deliberate staff action. It does not switch the client's automations on. Automated invitations stay blocked until the firm starts the client.
  12. **Who gets a login (AG-15-50).** Release 1: only the principal applicant has a portal login (CP1-D9). Another adult may answer and sign through their own no-login link (CP-1-104; AG-7-114, AG-7-121). A family member's person record gives no login and no emails by itself. Adult family logins are Release 2.
- **6. States.** No access → Invited (`PENDING_ACTIVATION`) → Active (`ACTIVE`). A refused send stays No access (C2).
- **7. Data.** On `ClientCustomer`: `portalStatus`, the token and its time (`forgotPasswordUniqueId?`, `forgotPasswordSendTime?`), `preferredLocale?`. The email is an AG-10 `Communication`. `AuditLog`. Every row carries `firm_id` (today `clientId`, C3).
- **8. Access.** `agent/portal:invite`. The client needs only the link token.
- **9. Events.** Audit: invitation sent (actor, client); invitation refused (reason). Timeline: the `Communication`. No staff notification on activation (AG07-D20(g)).
- **10. Safety.** Person decides: staff choose whom and when to invite; the client chooses to activate (AG16-76). Quiet: no notification. Never copied (CC-8). No client personal data in logs (BR-16).
- **11. Tests.**
  - Given Client B with No access and a test locale (French ships after Release 1, AG16-88), when Client C clicks Invite, then `portalStatus` is `PENDING_ACTIVATION`, one single-use 7-day token exists, a firm-branded email goes in that locale with English for any string without a translation, no "Expat Ready" shows, and the action is audited.
  - Given Client A is on the copy list of Client B's case, when Client C clicks Invite from the case's panel, then one email goes To Client B with no Cc and no "Copied on this case" footer; it is a `Communication` on the timeline that passed the consent gate as transactional; nothing is put on the mail queue outside AG-10's send path.
  - Given Client B's first case and Client A on its copy list, when Client C, who holds the key, sends the Welcome, then it goes To Client B only, carries the set-up line, and no separate invitation is sent.
  - Given Client C does not hold the key, when he sends the Welcome, then it has no set-up line and Client B stays No access.
  - Failure: given Client B's address is suppressed, when Client C clicks Invite, then the consent gate refuses, `portalStatus` stays No access, no token is kept, and the panel shows "Invitation not sent: <reason>".
  - Given an imported Not started client, when staff send a manual invitation, then it goes and the client's automations stay off.
  - AI OFF: identical.
- **12. Edge cases.**
  - The client has no email address → Invite is blocked with a clear message and a prompt to add an email first (the V1.5 service already guards this).
  - Two staff invite at once → idempotent: one active token wins, the other is invalidated, no duplicate identity.
  - The client tries to sign in while `PENDING_ACTIVATION` → the same message as a wrong password, with "First time here? Open the link in your invitation email."; no message reveals whether an email has an account (CP-01 CP-1-5 rules 5–6).
  - Clicks: Invite is 1 click; the Welcome line adds 0.
- **13. Non-goals.** No firm setting for the link period (AG15-D4). No Cc. No staff notification on activation. No adult family logins in Release 1.
- **14. Mode.** HARDEN (auth, PII, client email).

#### AG-15-2 — Resend the invitation; re-invite (also AG-15-8)   Decision: AG15-D4, AG15-D7, AG16-92, CC-8, CP1-D14   Status: Not built

- **1. Outcome.** Staff resend a lost or expired invitation, or re-invite a revoked client, in one click, without recreating anything.
- **2. Why.** Links expire and get lost. The firm must never be stuck (v1.16 §3.1). A resend gives a fresh 7 days (AG15-D4; AG16-92(6)).
- **3. Where.** Client-Portal panel (AG-15-9): **Resend**, **Re-invite**. Same send path as AG-15-1. NEW. The client's own button, "Email me a new link", is on the expired-link screen (CP-01 CP-1-6; rule 4).
- **4. Engine.** Rules. Doer: **Mailer**, through AG-10's send path. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client B's 5 Nov link stops on 12 Nov. Client C presses Resend. The new link works for 7 days; the old one no longer works (AG15-D4 example).
  1. **Resend.** It issues a fresh token valid 7 days and sends it. The prior token is invalidated. No record is recreated.
  2. **Same send path.** As AG-15-1 rules 2 and 6: consent gate (AG-10-22), timeline (AG-10-3), To the client only, never copied (AG-10-89 rule 2).
  3. **Refused resend.** If the consent gate refuses, nothing changes. No new token is issued. The earlier link keeps working until its own 7-day expiry. `portalStatus` is unchanged. The panel shows "Invitation not re-sent: <reason>". The prior token is invalidated only when the send path accepts the resend.
  4. **Expired or used link: the client asks for a new one (CP1-D14; client screen CP-1-6).** An expired link shows one button, "Email me a new link". Pressing it sends a fresh 7-day invitation (AG15-D4) to the email already on the record. The client never types an address, and the screen reads the same whatever happens. It works as a staff Resend (rule 1): the earlier link stops. It goes through AG-10's send path and consent gate (rule 2); a refusal changes nothing (rule 3). It shows on the client record and timeline as "New invitation sent at the client's request". Nobody is notified (AG16-42). It is rate-limited like the other public pages. If staff suspended or revoked the access, the screen says "Please contact <firm>" and nothing is sent. A used link points to sign in and Forgot password.
  5. **Re-invite (AG-15-8).** A revoked or expired client can be invited again with a fresh token. Any required consent is asked again.
- **6. States.** Invited → Expired (link period passed) → Invited (resend, or the client's "Email me a new link"). Revoked → Invited (re-invite) (C2).
- **7. Data.** As AG-15-1. A new token replaces the old one.
- **8. Access.** Resend, also from Expired: `agent/portal:invite`. Re-invite a revoked client: `agent/portal:manage`, the key that revokes (AG15-D7). The client's own "Email me a new link" needs no key and works only for an Invited client whose link expired (rule 4).
- **9. Events.** Audit: resent, re-invited, resend refused (reason), resent at the client's request.
- **10. Safety.** Person decides: staff choose to resend. No automatic resend here: the client's "Email me a new link" (rule 4) is the client's own request, not automation, and the automatic invitation reminder is an AG-12 row (AG-15-32 rule 9).
- **11. Tests.**
  - Given the link has expired, when Client C clicks Resend, then the prior token is invalidated, a fresh token valid 7 days is sent, and no record is recreated.
  - Given Client A is on the copy list, when Client C clicks Resend, then the email goes To Client B only, with no Cc.
  - Failure: given the consent gate refuses the resend, then no new token exists, the earlier link still works until its own expiry, the status is unchanged and the panel shows "Invitation not re-sent: <reason>".
  - Failure: given an Admin revoked Client B, when a Case Officer (holds `agent/portal:invite`, not `agent/portal:manage`) presses Re-invite, then the server refuses; when the same Case Officer resends Client A's expired link, then it is sent (AG15-D7).
  - Given a revoked client, when staff re-invite, then a fresh token is issued.
  - Given Client B was invited on 5 Nov and his link expired on 12 Nov, when Client B presses "Email me a new link" on 13 Nov, then a fresh 7-day link goes to the email on his record, the 5 Nov link stops, the timeline shows "New invitation sent at the client's request", no staff notification is raised, and the screen reads the same as for any other result.
  - Failure: given staff suspended or revoked Client B's access, when he presses "Email me a new link", then the screen says "Please contact Maple Immigration" and nothing is sent.
  - AI OFF: identical.
- **12. Edge cases.** Two resends at once → one active token wins (AG-15-1 field 12). Clicks: 1.
- **13. Non-goals.** No firm setting for the period. No automatic resend; the client's own request (rule 4) is not one.
- **14. Mode.** HARDEN (auth).

#### AG-15-4 — Suspend, restore, revoke, force log out (also AG-15-5, AG-15-6, AG-15-7)   Decision: AG16-21, BR-6   Status: Not built (V1.5 session store and `logoutAllSessions` exist)

- **1. Outcome.** Staff pause, restore or remove a client's portal access, or end their sessions, without deleting any client data.
- **2. Why.** A payment dispute, a case on hold or a compromised device needs access cut fast. Access is removed; data is not destroyed (BR-6; AG16-21). V1.5 has no revoke or suspend at all (C6).
- **3. Where.** Client-Portal panel (AG-15-9): **Suspend**, **Restore**, **Revoke**, **Force log out**, and revoke on each session row. A modal asks for the reason. NEW firm endpoints; the V1.5 session store `ClientPortalSession` and `logoutAllSessions` exist.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client C suspends Client B's access with the reason "case on hold"; later he restores it *(new example)*.
  1. **Suspend (AG-15-4).** A reversible pause. A reason is required. Sign-in is blocked while suspended. Sessions may also be ended. Data is kept. Suspend stops sign-in only: every no-login link the firm sent keeps working (rule 7).
  2. **Restore (AG-15-5).** A suspended client becomes Active again.
  3. **Revoke (AG-15-6).** Every `ClientPortalSession.isValid` becomes false and sign-in is blocked. The record is kept; nothing is deleted. A revoked client can be re-invited (AG-15-2 rule 5). Revoke stops sign-in only (rule 7).
  4. **Force log out (AG-15-7).** Staff end all of a client's sessions, or one session. The client must sign in again. The firm-initiated path is NEW.
  5. **Sign-in messages.** A suspended client sees "access paused"; a revoked client sees "access removed". Never a generic failure.
  6. **Deletion is never a side effect.** A client with any history is closed, not deleted. The rule's owners are AG-05 and AG-07 (BR-6).
  7. **No-login links keep working** (AG10-D4, AG10-D17(5)). Suspend and revoke stop sign-in, not the firm's own requests. Every no-login link in an email or WhatsApp (questionnaire, signing, booking, upload, pay) keeps working when the client's portal is Suspended or Revoked, and each ends by its own rule: upload (AG-9-7), pay (AG-6-15), questionnaire (CP-1-110), signing (AG-5-32) and booking (AG-4-38). The assessment download link is settled with AG-03. e.g. Client B's portal is Suspended; he opens the upload link of a document still requested → it works.
  8. **"Portal access paused" is a library starter.** After a Suspend, staff may send the client the library starter "Portal access paused" (Templates → Library, AG-12-128). It never sends by itself. The sign-in screen text of rule 5 stays (CP-01).
- **6. States.** Active → Suspended → Active; Active or Suspended → Revoked → Invited (re-invite) (C2).
- **7. Data.** NEW on `ClientCustomer`: `suspendedReason?`, `suspendedAt?`, `suspendedBy?`; `portalStatus` gains `SUSPENDED` and `REVOKED` (today only `PENDING_ACTIVATION | ACTIVE`). `ClientPortalSession.isValid`. `firm_id`.
- **8. Access.** `agent/portal:manage`.
- **9. Events.** Audit on every action (actor, client, action, reason) (BR-15).
- **10. Safety.** Person decides: staff choose and give the reason. Access goes; data stays (BR-6).
- **11. Tests.**
  - Given an `ACTIVE` client, when Client C suspends with a reason, then sign-in is blocked, the reason is audited and no data is deleted; when he restores, sign-in works again.
  - Given Client C revokes a client, then all their sessions are invalid, sign-in is blocked, the record is kept and re-invite issues a fresh token.
  - Failure: given a revoked client with a cached token, when they refresh, then the refresh fails and access is denied.
  - Given Client B's portal is Suspended or Revoked, when he opens the upload link of a document still requested or the pay link of an unpaid invoice, then each works (AG10-D4).
  - AI OFF: identical.
- **12. Edge cases.** Suspend without a reason → refused. Clicks: 1 plus the reason.
- **13. Non-goals.** No deletion of client data. No automatic suspension.
- **14. Mode.** HARDEN (auth, sessions).

#### AG-15-9 — The Client-Portal panel (also AG-15-48)   Decision: AG7-D1, AG-7-82   Status: Not built

- **1. Outcome.** Staff see one panel per client with the portal status, sessions, invitation history and every portal action, on the client screen and on the case.
- **2. Why.** The firm must never wonder "did we even invite them?" (v1.16 §3.1). The panel is the case officer's home in AG-15.
- **3. Where.** Embedded in the AG-07 client screen (AG-7-82) and shown on the case record (AG-15-48). For an employer, the panel also holds the roster and seats (AG-15-10, AG-15-12). NEW.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client C opens Client B's client screen on 13 Nov. The chip reads Invited. The history shows "sent 5 Nov, expired 12 Nov, resent 12 Nov".
  1. **Status chip:** No access, Invited, Active, Suspended or Revoked.
  2. **Actions:** Invite, Resend, Suspend, Restore, Revoke, Force log out (AG-15-1, AG-15-2, AG-15-4). Each action needs its key (C4).
  3. **Last seen** (`lastPortalLogin`) and the **active sessions** list: device, IP, last used. Each session can be revoked (AG-15-4 rule 4).
  4. **Invitation history:** sent, resent, activated, revoked, with dates.
  5. The panel also holds the client's work items (AG-15-18), activity strip (AG-15-29) and messages (AG-15-34).
  6. **Embedding (AG-15-48).** Every portal action stays AG-15's, under `agent/portal:*`, wherever the panel is shown.
- **6. States.** Shows the access states of C2.
- **7. Data.** Reads `ClientCustomer`, `ClientPortalSession`, `AuditLog`. Stores nothing.
- **8. Access.** Open the panel: `agent/portal:show`. The portal status list: `agent/portal:list`.
- **9. Events.** None of its own.
- **10. Safety.** Staff only. Session IPs are personal data; never logged beyond the audit.
- **11. Tests.** Given Client B was invited and the link expired and was resent, then the panel shows Invited and the three history entries. Failure: given a person without `agent/portal:manage`, when they try Suspend or Revoke, then the server refuses. AI OFF: identical.
- **12. Edge cases.** A client with no portal access → chip No access and only Invite. Clicks: 0.
- **13. Non-goals.** No separate portal settings screen.
- **14. Mode.** THIN SLICE (display).

#### AG-15-42 — Sign-in rules the firm cannot change (also AG-15-43, AG-15-52)   Decision: AG1-D16, AG1-D18, AG1-D20, AG01-29(1), AG16-23, AG01-3   Status: Partly built (remembered idle window and client two-step built in ERv2)

- **1. Outcome.** A client stays signed in on several devices, is signed out only after 28 days unused, and decides for themselves whether to use two-step sign-in.
- **2. Why.** Clients use a laptop and a phone at once and come back after weeks. Session rules are set by the platform only; a firm has no session setting (AG1-D20). The firm cannot force client two-step (AG16-23).
- **3. Where.** Platform sign-in (portal pool). Built (backend `182a935a1`): the portal pool uses the remembered idle window (`apps/api/src/auth/authcore/pool-descriptor.ts:130`; `:107` is the firm pool); platform setting `platform.session.remembered_idle_days`, seeded 28 (`apps/api/infra/18-platform-setting-seed.sql:240`); client two-step (`apps/api/src/auth/portal/portal-self-mfa.controller.ts`); a firm policy endpoint for the client pool exists but stays dormant and hidden (`apps/api/src/auth/mfa-policy/mfa-policy-admin.controller.ts:53-56`; checked at `portal-auth.service.ts:439-445`). Rows: C6.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client B fills his questionnaire on his laptop while he uploads a passport photo from his phone. Both sessions stay active.
  1. **Several devices (AG-15-42).** A client can stay signed in on more than one device at the same time. Signing in on a second device does not end the first session. The one-session rule (AG1-D16, AG-1-55) is for firm staff only. Each session stays listed and can be revoked (AG-15-38 rule 3).
  2. **No short idle timeout (AG-15-43).** The platform does not sign a client out for a short idle time or after a maximum session length. A client who has not used the portal for **28 days** signs in again. The platform setting is editable from 1 to 365 days. A firm has no session setting.
  3. **No lost work.** Questionnaire answers save as they are typed, and the questionnaire reopens at the same question (CP-1-45). Two devices never overwrite each other silently (CP-1-111). So a sign-out or a firm force log out (AG-15-4 rule 4) never loses work.
  4. **Password change.** A password change or a second-step reset ends the client's other sessions (AG-1-67, CP-1-96).
  5. **Client two-step is the client's choice (AG-15-52).** A client may turn two-step sign-in on in their own portal account. It is off unless they choose it. Recovery codes work as built.
  6. **No firm "require" setting.** The firm policy for the client pool (`mfa-policy-admin.controller.ts:56-63`) is not shown to firms and stays dormant. With no policy row, two-step is not required, so a client is never forced.
- **6. States.** Session: active → ended (28 days unused, sign-out, force log out, password change).
- **7. Data.** Built: the portal session store and `platform.session.remembered_idle_days`. `ClientCustomer.mfaEnabled?` (the client's own choice). NEW: `ClientPortalSession.lastUsedAt?`.
- **8. Access.** None for firms; these are platform rules.
- **9. Events.** Audit of client sign-in events (AG-15-38).
- **10. Safety.** Several sessions stay visible and revocable to the firm. Two-step is never forced.
- **11. Tests.**
  - Given Client B signed in on a laptop, when he signs in on a phone, then both sessions stay active and the firm sees both.
  - Given a client unused for 28 days, when they open the portal, then they sign in again.
  - Failure: given a firm asks for a client session timeout, then no such setting exists.
  - Given no client-pool policy row, then a client can sign in without two-step.
  - AI OFF: identical.
- **12. Edge cases.** A force log out while the client types an answer → the answer saved so far is kept (CP-1-45). Clicks: 0.
- **13. Non-goals.** No firm session setting. No firm two-step requirement.
- **14. Mode.** HARDEN (auth).

#### AG-15-58 — Staff-changed client email: the login follows after a code   Decision: AG07-D15 (AG7-D24)   Status: Not built

- **1. Outcome.** When staff correct a client's email, the client keeps signing in with the old address until they prove they own the new one.
- **2. Why.** Moving a login on a staff edit alone could lock the client out or hand the account to a wrong address (AG7-D24). AG-07 asked AG-15 to confirm the wording.
- **3. Where.** AG-07 AG-7-87 (the edit); this card (the client side); CP-01 (the client's screen). The email template wording is held in SA-05 by pointer. Nothing in code.
- **4. Engine.** Rules. Doer: **Mailer**. No AI step. AI OFF: identical.
- **5. Rules.** Example: staff change Client B's email. Client B keeps signing in with the old one. He enters the code from the new address, and only the new one works.
  1. Only for a client with portal access. A client with no portal access: the new email applies at once, with no code.
  2. On save, the new address is stored as "pending". The old address keeps working for sign-in and for the portal login.
  3. A 6-digit code is emailed to the new address. It works for 10 minutes (the same window as the password reset, BR-4). A new code can be sent at any time and cancels the old one.
  4. When the client enters the right code, the login moves to the new address and the old address stops working.
  5. Wording of the email to the new address. Subject: "Confirm your new email address". Body: "Hi [first name], [Firm name] changed the email on your file to this address. To use it to sign in to your portal, enter this code: [123456]. The code works for 10 minutes. Until you enter it, keep signing in with your old email. If you did not expect this, ignore this email or contact [Firm name] on [firm phone]."
  6. Portal banner while a change is pending: "[Firm name] changed your email to j***@example.com. Enter the code we sent there to switch your sign-in." Buttons: "Enter code", "Send a new code". Wrong code: "That code did not match. Try again." Expired: "That code has expired. Send a new code."
  7. The pending change stays until the code is entered or staff cancel or replace it. It does not expire by itself (D3 Q14).
- **6. States.** The change is Pending → Confirmed, or Pending → Cancelled by staff.
- **7. Data.** The pending email, the code hash, its expiry and the number of wrong tries, stored on the client's portal identity (`ClientCustomer`). Which record holds the pending address is also open in AG-07 D9 Q69 (backend lead).
- **8. Access.** Staff need `agent/client:edit` (AG-7-87). The client needs only the code. No new permission.
- **9. Events.** Audit: "email change requested", "confirmed", "cancelled" (before and after).
- **10. Safety.** The code is single-use and stored hashed. Five wrong tries lock the code until a new one is sent (D3 Q14). Duplicate beats a miss: if it is unclear whether a change is pending, show the banner. Person decides: the client decides by entering the code; staff decide to edit or cancel the change.
- **11. Tests.**
  - Given a client with portal access and staff change the email, then the old address still signs in; after the client enters the code, only the new address does.
  - Failure: given a wrong or expired code, then the login does not move and the banner stays.
  - Given a client who was never invited, then the new email applies at once.
  - AI OFF: identical.
- **12. Edge cases.** Staff change the email again before the code is entered → the first code stops working. The new address is already another client's login → refused with the duplicate message from AG-7-73. The email bounces → staff see the bounce and the change stays pending. Clicks: none added for staff; the client adds one step (enter a code).
- **13. Non-goals.** No change of a client's own email from the portal (CP1-D5: a task for the file owner). No code to the old address (D3 Q14).
- **14. Mode.** THIN SLICE.

**Pointer (no card here).** *AG-15-3 Client activation* — the client sets a password from the invitation link on CP-01's screen (CP-1-5). Its effect on `portalStatus` is AG-15-1 rule 10.

---

## Chapter 2 — Employer access

You build the firm side of the employer's portal: which LMIA files it shows, its seats, and how a worker gets their own access. The employer's screens are CP-01 §3.11.

#### AG-15-10 — The employer's portal and the worker's own case (also AG-15-11, AG-15-46, AG-15-51)   Decision: AG17-D12, AG17-D18, AG17-D49, AG17-D38, CP1-D7, CP1-D10, AG07-D22 (Q49)   Status: Partly built (V1.5 `ClientCorporateCustomer` login, V1-era; target not built)

- **1. Outcome.** An employer's primary contact sees the employer's LMIA files chosen by the firm, with each file's step and status. A worker sees only their own individual case, in their own portal.
- **2. Why.** The employer needs to see its files; the worker's details are not the employer's to see (AG17-D49). V1.5 keeps a separate `ClientCorporateCustomer` login keyed on the primary contact's email; the employer is now one organisation party shared with AG-02 and AG-17 (C6).
- **3. Where.** The corporate Client-Portal panel (AG-15-9) on the AG-07 client screen: employer status, the roster of LMIA files (add or remove from scope), the access actions. The portal switch per file is in the visibility settings (AG-15-47). The employer's screens: CP-01 §3.11. NEW.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: an employer client has four LMIA files. The firm places three in scope. The primary contact sees those three, with step and status, and position counts once a decision is recorded (US-6).
  1. **The employer is an organisation party (AG-15-10).** `PartyKind` ORGANISATION, on the platform's client spine. Its primary contact signs in on the same sign-in and session model. The V1-era `ClientCorporateCustomer` identity is replaced.
  2. **Scope is set by the firm (AG-15-11).** The firm chooses which of the employer's LMIA files appear on its roster (BR-13).
  3. **What the roster shows (AG-15-51).** Each file's step and status. After the decision, its position counts: requested, approved, not approved (CP1-D10). No position rows, worker names, milestones or permit status.
  4. **No worker view.** No worker milestone view, no worker consent tick and no worker status-update feature (AG17-D49). Staff keep the employer informed about workers their own way (AG-17).
  5. **No recruitment candidates.** In Release 1 the employer's portal shows nothing about recruitment candidates: no list, no counts, no notes (CP1-D7).
  6. **Items on a file** appear in the employer's portal only when that file's portal switch is on (AG-15-47).
  7. **The worker's own case (AG-15-46).** A worker gets portal access to their own individual case as an ordinary individual client (AG-15-1), never through the employer's portal (AG17-D12). A worker with no individual case has no portal. The employer's portal never shows the worker's case.
  8. **Same access actions.** Invite, resend, suspend, restore and revoke work for the employer as for an individual (AG-15-1 – AG-15-4).
- **6. States.** The access states of C2, at company level.
- **7. Data.** `Party` of kind ORGANISATION (AG-02). Today's `ClientCorporateCustomer` (V1-era): `clientCorporateCustomerId`, `companyLegalName`, `companyBusinessName?`, `primaryContact{FirstName,LastName,Email,Phone}`, `portalStatus`, `lastPortalLogin?` (C3). Roster scope: NEW. `firm_id`.
- **8. Access.** `agent/portal:configure-corporate`.
- **9. Events.** Audit on every scope or access change (BR-15).
- **10. Safety.** Scope is firm-set and server-enforced (BR-2, BR-13). No worker personal data reaches the employer.
- **11. Tests.**
  - Given an employer with four LMIA files, when the firm places three in scope, then the primary contact sees those three with step and status and, after a decision, position counts, and no worker milestones, names, worker case or recruitment candidates.
  - Given a worker with an individual case, when staff invite them, then they sign in as an individual client and see only their own case.
  - Failure: given an out-of-scope file, when the employer requests it by id, then the server refuses.
  - AI OFF: identical.
- **12. Edge cases.** The employer asks to see a worker's status → not offered (AG17-D49). Clicks: add or remove a file from scope, 1 each.
- **13. Non-goals.** No worker milestone view. No recruitment candidates in Release 1. No second identity for the same employer.
- **14. Mode.** HARDEN (tenancy, scope).

#### AG-15-12 — Employer seats (also AG-15-13)   Decision: AG07-D22 (Q49), AG07-D23 (2), SA3-D20, AG17-D38   Status: Not built

- **1. Outcome.** The firm gives more named contacts at an employer their own portal access, each with a firm-set scope.
- **2. Why.** An employer often has more than one person dealing with the firm. Seats are Release 1 (AG07-D22 Q49), as a separate plan extra (AG07-D23 (2); SA3-D20).
- **3. Where.** The corporate Client-Portal panel (AG-15-10): the seat list and per-seat scope. NEW: `CorporatePortalSeat`, expressed as a `CORPORATE_SEAT` party relationship from the organisation to the person (`client-spine.prisma`).
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: the firm adds a second named contact at the employer as a seat, with two of the three in-scope files. The seat signs in and sees those two (US-6).
  1. **Seats (AG-15-12).** The firm grants, suspends and revokes additional named contacts under the organisation party, each with a firm-set visibility scope.
  2. **Each seat has its own access lifecycle** (AG-15-1 – AG-15-4).
  3. **Plan extra.** Seats are a separate on/off plan extra the owner switches on (SA3-D20). Without it, the seat controls show locked with an upgrade prompt (SA3-D16; BR-17).
  4. **Cascade (AG-15-13).** Revoking the company revokes all its seats.
- **6. States.** Each seat: the access states of C2.
- **7. Data.** `CorporatePortalSeat`: `id`, `firm_id`, `organisationPartyId` (today's code: `clientCorporateCustomerId`), `contactName`, `contactEmail`, `portalStatus`, `scopeJson`, token fields, `createdAt`.
- **8. Access.** `agent/portal:configure-corporate`. Plan: the seats extra.
- **9. Events.** Audit on every seat or scope change.
- **10. Safety.** A seat sees only its in-scope files, enforced on the server (BR-2).
- **11. Tests.** Given a seat with a firm-set scope, then it sees only the in-scope files. When the firm revokes the company, then the primary contact and every seat lose access. Failure: given the extra is off, then seat controls show locked with an upgrade prompt and the server refuses a seat. AI OFF: identical.
- **12. Edge cases.** An employer or seat asks for an out-of-scope file → impossible: scope is firm-set and server-enforced (BR-13). Clicks: 1 per seat.
- **13. Non-goals.** Seats are not a counted limit (SA3-D20).
- **14. Mode.** HARDEN (tenancy, auth).

---

## Chapter 3 — What the client sees

You build the per-case settings that decide what CP-01 shows, the portal switch, and the "Last update" date.

#### AG-15-14 — The visibility settings (also AG-15-15, AG-15-16, AG-15-17, AG-15-41, AG-15-53, AG-15-59)   Decision: AG15-D3, AG15-D4, AG15-D9, R17, AG16-21, MS-D24(5), MS-D16(6), AG07-D8(a), SA1B-D124, QD-1, AG16-23, AG13-D14(21), CP1-D15, CP1-D31   Status: Not built

- **1. Outcome.** What staff send to the client is visible in the portal; per case, staff set only the portal switch, messaging and firm-produced documents, and see a live preview. Internal work never shows. *(changed 16 Nov — AG15-D9, R17)*
- **2. Why.** The client gets reassuring progress without seeing staff workflow or notes. The settings are the contract between AG-15 and CP-01.
- **3. Where.** Visibility panel per case, in the Client-Portal panel. The firm's one default (rule 12) sits in Settings section 2 "How clients see you" (AG-16 places the screen; this card is the rule home) *(changed 16 Nov — AG15-D9)*. CP-01 reads the settings to decide what to render (CP-1-30). NEW: `PortalVisibilityConfig`.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: the platform step "Biometrics instruction letter (BIL)" has the client name "Give your fingerprints and photo", written by ExpatReady. Client B sees that name on C-2026-00012 and never the internal name (US-3).
  1. *(changed 16 Nov — AG15-D9, R17)* **What staff send is visible.** Case progress with each step's plain client name, requested documents, invoices and payment requests, and agreements always show; there is no switch for them. **Three switches per case:** the portal switch (`clientItemsInPortal`, AG-15-47, starting from the firm default in rule 12), messaging (`enableMessaging`) and "Show firm-produced documents" (`showFirmProducedDocs`). **Starting values (CP1-D31):** the portal switch starts on, messaging starts on, firm-produced documents start off. The parked fields `showProgress`, `showDocuments`, `showInvoices` and `showAgreements` stay in the data, always on; no screen changes them.
  2. **Questionnaire: no setting (AG15-D3).** The questionnaire shows in the client's portal once its link is sent (AG-7-114). With the portal switch off, staff fill on behalf (AG-7-118) and no questionnaire link is sent, except with Review & sign, where it opens only the review and the signing (AG-15-47 rule 2a; CP1-D33 (1)). `showSqr` is removed.
  3. **Allow-list.** Nothing internal ever shows. Internal notes, staff workflow, case strategy and other clients never reach the client (BR-3). The default is conservative.
  4. **Client step names (AG-15-15).** Each step has a plain client name written by ExpatReady (decision log 11 Oct item 16; AG13-D14(21)). The firm may rename it in its copy (SA-01B). Staff map nothing here and there is no unmapped-step fallback. Only allowed steps show, each with its client name.
  5. **Firm-service case.** A case of kind Firm service shows **In progress** while open and **Done** once staff mark it done; client step names do not apply. Its to-dos, documents and payments work as on any case (MS-D16(6)).
  6. **Trust balance** always shows per case, with the invoices; there is no setting (MS-D24(5); AG-15-23 rule 5) *(changed 16 Nov — AG15-D9)*.
  7. **Last update.** With the case progress, the client also sees the "Last update" date (AG-15-54). There is no automatic "update received from IRCC" line.
  8. **Preview (AG-15-16).** A live "what the client sees" preview shows the client's view before it goes live, in a chosen language.
  9. **Server-enforced (AG-15-17).** The client-facing endpoints return only what the settings and the client's record scope allow. Hiding a section in the client screen is never the control (BR-3).
  10. **Deleted documents (AG-15-53; AG16-21 rule 3).** When staff delete a document, the client stops seeing it at once. "Recently deleted" is staff-only. A restored document reappears only if its visibility still allows it.
  11. **Several filings (AG-15-59).** Progress and document requests show per filing. The questionnaire is one tab per person across their filings (CP-1-103). The settings stay one set per case, not one per filing (D3 Q15).
  12. *(changed 16 Nov — AG15-D9)* **One firm default (AG-15-41).** The firm sets one default: "New cases: client does their items in the portal — on / off" (AG15-D3), in Settings section 2 "How clients see you", stored as the firm-default row of `PortalVisibilityConfig`. There is no firm portal policy screen (R17): the invitation link is 7 days (AG15-D4), client two-step is the client's own choice (AG16-23), and the portal offers the languages the platform supports (English in Release 1, AG16-88). The firm default starts on (CP1-D31): a new case starts with the portal switch on, messaging on and firm-produced documents off. The firm changes the default; staff change any switch per case (rule 13).
  13. **Per-case change.** Staff with the key change a case's three switches, for example turn messaging off on a file run by phone *(changed 16 Nov — AG15-D9)*.
  14. **Closed case (CP1-D15).** A closed case stays visible to the client, read-only, under Past cases (CP-01 CP-1-130). The portal reads `closeOutcome`; AG-15 adds no setting.
- **6. States.** None (settings).
- **7. Data.** `PortalVisibilityConfig`: `id`, `firm_id`, `caseId` (plus one firm-default row), `showFirmProducedDocs`, `enableMessaging`, `clientItemsInPortal`, `updatedBy`, `updatedAt`; parked and always on: `showProgress`, `showDocuments`, `showInvoices`, `showAgreements` (R17). No `PortalAccessPolicy` (AG15-D9). The step's client name and the firm's renamed copy of it belong to the step (SA-01B), not to this table.
- **8. Access.** A case's three switches, and renaming client step names in the firm's copy: `agent/portal:configure-visibility`. The firm default: `agent/portal:configure-policy` (Owner, Admin) *(changed 16 Nov — AG15-D9)*.
- **9. Events.** Audit on every change (BR-15).
- **10. Safety.** Allow-list, server-enforced (BR-3). Person decides: staff choose what shows.
- **11. Tests.**
  - Given the step above, then the client sees "Give your fingerprints and photo" (or the firm's own rename of it) and never the internal step name, staff workflow or notes; the preview and the server response agree.
  - Given a family link sent for C-2026-00012, then the questionnaire shows in Client B's portal; given no link was sent, then it does not.
  - Given staff delete a document, then the client no longer sees it.
  - Given a firm that has not changed its default, when a new case is created, then the portal switch is on, messaging is on and "Show firm-produced documents" is off (CP1-D31); given the firm turns its default off, then the next new case starts with the portal switch off and messaging and firm-produced documents unchanged; given staff change one switch on a case, then the firm default and other cases do not change.
  - Failure: given a client requests a field the settings do not allow, then the server does not return it.
  - AI OFF: identical.
- **12. Edge cases.**
  - The settings show nothing → the client sees "your firm hasn't shared anything yet", never an error (CP-01).
  - Two staff edit one case's settings at once → the last save wins, with an audit trail; the preview shows the saved state.
  - Clicks: one per setting.
- **13. Non-goals.** No questionnaire setting (AG15-D3). No invitation-link setting (AG15-D4). No settings per filing.
- **14. Mode.** HARDEN (data exposure).

#### AG-15-47 — The portal switch   Decision: AG15-D3, AG15-D6, AG17-D18, CP1-D33   Status: Not built

- **1. Outcome.** Per case, staff decide whether the client (or employer) does their items in the portal, or staff do them.
- **2. Why.** Real clients email, phone or hand over paper. The switch lets staff run a case without asking the client to use the portal (AG17-D18). AG15-D3 adds the questionnaire rule.
- **3. Where.** A field of the per-case visibility settings (AG-15-14). No new settings screen and no new permission. NEW.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Maple turns the portal off. Client C fills Client B's questionnaire with him on a call. No family link for the questionnaire goes out (AG15-D3 example). Review & sign still goes (rule 2a).
  1. **One field per case:** "Client/employer does their items in the portal — on / off" (`clientItemsInPortal`).
  2. **Off:** no to-dos appear in the portal, and staff record what the client sends (AG-15-44). No questionnaire link is sent; staff fill the questionnaire on behalf (AG15-D3; AG-7-118).
  2a. **The switch governs the portal only (AG15-D6).** With it off, document requests, signing links, invoices with their pay links and the Nudge still go by email or the client's preferred channel, each with its no-login link (AG16-92(2)). The client may also reply with attachments. Review & sign goes out too, like a signing link: its link then opens only the review and the signing, never the questions (CP1-D33(1); CP-1-117 rule 1). The questionnaire is the only thing held back (AG15-D3).
  3. **On:** the client's or employer's items appear in the portal, subject to the settings and scope (CP-1-30). Staff can still complete any item on their behalf (AG-15-44).
  4. **Switching on later** shows the open items in the portal.
  5. AG15-D3's switch is this per-case field, with its firm default (D3 N4). What it does to the email routes is rule 2a (AG15-D6).
- **6. States.** Off ↔ On.
- **7. Data.** `PortalVisibilityConfig.clientItemsInPortal`.
- **8. Access.** `agent/portal:configure-visibility`.
- **9. Events.** Audit on change.
- **10. Safety.** Person decides: staff choose. Signatures are never done on behalf, even with the switch off (AG-15-44 rule 6).
- **11. Tests.**
  - Given the switch is off, when the client opens the case, then no to-dos appear and no questionnaire link has been sent; staff complete the items.
  - Given the switch is off for Client B's case, when Client C sends a document request, the retainer for signing and an invoice, then Client B gets each by email with its no-login link, and no questionnaire link is sent (AG15-D6).
  - Given the switch is off for Client B's case, when Client C sends Review & sign, then Client B gets the email, and its link opens his summary and the signing; no question can be opened from it (CP1-D33(1)).
  - Given it is switched on, then the open items appear and staff can still complete any of them.
  - AI OFF: identical.
- **12. Edge cases.** An employer file with the switch off → staff do the employer's items (AG-15-10 rule 6). Clicks: 1.
- **13. Non-goals.** No new screen or permission. No questionnaire setting.
- **14. Mode.** THIN SLICE.

#### AG-15-54 — "Last update" date on the client's case   Decision: AG16-42, CP1-D17(7) (AG16-44, AG16-31, AG16-55, AG16-92)   Status: Not built

- **1. Outcome.** A client sees "Last update: Fri 13 Nov 2026" on their case, so they know the firm is on it, without being told about every government letter.
- **2. Why.** Clients are often abroad and wonder whether anything is happening. An automatic "update received from IRCC" line could create chasing before the firm has looked (AG16-42). 58% of a sample firm's incoming mail was government mail, and only some of it needs the client (`inbox_mix_snapshot.md`, via AG16-27).
- **3. Where.** What the client sees: AG-15-14 rule 7. Drawn by CP-01. Written by the "Tell the client" send (AG-10-73). NEW `Case.clientLastUpdateAt` (the case entity is AG-07's; AG-07 lists the field). Nothing in code.
- **4. Engine.** Rules. Doers: **Mailer**, **Messenger** (a successful send on the client's channel is the trigger). AI OFF: identical; the optional "Rewrite (AI)" on the message (Writer) does not change this rule.
- **5. Rules.** Example: Client C sends a "Tell the client" message on Fri 13 Nov 2026 at 14:05. Client B's case shows "Last update: Fri 13 Nov 2026".
  1. When a staff member clicks Send on a "Tell the client" message for the case, and the send succeeds on any channel (email, WhatsApp or portal chat), whatever the client's portal status, set `clientLastUpdateAt` to now.
  2. Never set by: a government email or letter arriving or being filed, a task or deadline being created, suggested or confirmed, or any automatic message.
     e.g. a biometrics letter is filed on 14 Nov → the date still reads 13 Nov.
  3. A message tagged "General" and not to a case sets nothing (CP1-D6).
  4. The date is shown without a time, in the case's office time zone (AG16-45).
     e.g. sent 23:30 Toronto time → the Toronto date.
  5. If the firm has never sent an update, the line is not shown.
  6. It is shown with the case progress, which always shows (AG-15-14 rule 1); there is no switch *(changed 16 Nov — AG15-D9)*.
  7. Sharing a letter to the portal, or a staff change to the client-visible progress label, does not set it. "Tell the client" is the one trigger (AG16-55).
  8. The client's home also shows "Recent activity", a short list read from the case's client-visible events (CP1-D17(7); CP-01 CP-1-20). It sends nothing and does not set this date. The earlier "What's new" proposal is gone.
- **6. States.** None. One timestamp, overwritten by a later send; earlier sends stay in the case timeline.
- **7. Data.** `Case.clientLastUpdateAt` (timestamp, nullable; `firm_id`-scoped through the case).
- **8. Access.** The client sees it through the portal (AG-15-14). Setting it is a side effect of the send, which needs the sending permission (AG-10).
- **9. Events.** Audit: "client last-update date set (message id)". No other event.
- **10. Safety.** Quiet by default (AG16-42): no alert and no client message comes from the date itself. Nothing about a letter's content is shown by this line. Only a person's send changes it (AG16-31, AG16-44). Person decides: whether to send a "Tell the client" message, and what it says; the date moves only when they send (AG16-76).
- **11. Tests.**
  - Given a case with progress shown and no earlier update, when the officer sends a "Tell the client" message on 2026-11-13, then the client's case shows "Last update: Fri 13 Nov 2026".
  - Given a client whose portal was never activated and who prefers email, when the officer sends a "Tell the client" message and the email send succeeds, then the case shows the new date.
  - Failure: given a government email is filed to the case on 2026-11-14, then the client's date is unchanged and no message is sent.
  - AI OFF: same as the happy path.
- **12. Edge cases.** The send fails → the date is not set. Two sends the same day → one date. Case reassigned → unchanged. Client with two cases → each case has its own date. Clicks: none added; the date is a side effect of the existing Send click (AG16-63(4)).
- **13. Non-goals.** No automatic "update received" line. No automatic message on a decision or refusal. No list of every update for the client. No "last checked" date. No time of day.
- **14. Mode.** THIN SLICE.

**Pointers (no card here).**
- *AG-15-55 "Tell the client"* — the message pre-filled from the letter library, with the client's name, the deadline and the letter attached, is specified in AG-10-73; its wording per letter type and language is SA-05. It goes on the client's preferred channel and in the portal conversation (AG-10-16) and sets the "Last update" date (AG-15-54). AG-15 adds no control.
- *AG-15-56 Family members' answers* — who sees which person's answers, documents, forms and Still needed items is CP-01's (CP-1-50, CP-1-105, CP-1-115).

---

## Chapter 4 — Work items: what the client still owes

You build the firm's tracker of everything the client still owes on a case, document requests as the firm sees them, the client's document words, payments, signatures and "Done on behalf of client".

#### AG-15-18 — Work items: every open ask, as the firm sees it (also AG-15-25)   Decision: QD-5, QD-1, QD-2, QD-9, QD-17, QD-21 (A6, A10), AG15-D1, AG15-D3, AG05-D1, AG05-D2, MS-D6, AG16-92, AG07-D20(g), AG07-D6, AG09-D6(3), AG09-D16(3)(5)(6)   Status: Not built

- **1. Outcome.** Staff see, per case, one tracker of everything the client still owes, with each item's type, status, due date and age. Completing an item on the client's side updates it at once.
- **2. Why.** One panel replaces the email thread "did you send the bank statement yet?". QD-5 (1): every open ask is a to-do on the one case link. AG-7-120 rule 2: each open ask is one AG-15 work item.
- **3. Where.**
  - The client work tracker in the Client-Portal panel (AG-15-9), on the case.
  - The staff Still needed panel is AG-07's (AG-7-120). The client's list is CP-01's (CP-1-114).
  - Questionnaires: AG-07 AG-7-113 – AG-7-115; client screens CP-01 §3.6.
  - NEW: `ClientWorkItem`.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: on Tue 10 Nov the tracker for C-2026-00012 shows "Client B: 1 question sent back (work history)"; "Client A: Marriage certificate — needs replacing"; "Client D: School letter — needed" (AG-7-120 example).
  1. **Every item on Still needed is a work item** (AG-7-120 rule 1): a questionnaire assignment not yet submitted; a required answer still missing on a submitted tab; a question sent back; a checklist document Needed or Needs replacing; a form waiting for a person's signature; a Review & sign not yet answered.
     e.g. Client B submits on 9 Nov with two answers missing → two work items (QD-9; AG15-D1 example).
  2. **Also work items:** a payment to make — an invoice, deposit request or trust request (AG-15-23; MS-D6); a document sent for signature, one item per client signer (AG-15-24); a message ask (AG-15-34).
  3. **Type names.** `type` keeps the working names `DOCUMENT_REQUEST`, `SQR_ASSIGN`, `INVOICE_EXPOSE`, `PAYMENT_REQUEST`, `AGREEMENT_SEND`, `MESSAGE_ASK`. The names for a missing answer, a sent-back question and a Review & sign are the backend lead's call (AG-07 D9 Q149; QD-21 A10).
  4. **Questionnaire (AG-15-22, pointer).** Questionnaires are created per person per filing and sent as one family link (AG-07 AG-7-113 – AG-7-115). The client screens are CP-01 Chapter 5 (CP-1-103 – CP-1-122). AG-15 holds only the work item that mirrors it: one item per assignment, created when its link is sent (AG15-D3). Its status mirrors AG-07's seven questionnaire statuses (C2.12; AG-7-115). "Send for review & sign" uses AG-07's key `agent/sqr:assign` (QD-17; AG-7-121).
  5. **Paper-signed forms.** A government form signed on paper creates no e-sign request (QD-21 A6). An uploaded signed scan reads "Signed copy received" until staff check it (CP-1-119).
  6. **Shown to the client** only when its kind is enabled in the case's settings, the portal switch is on, and it is in the client's scope (CP-1-30; AG-15-14, AG-15-47).
  7. **Two sides, one wire (AG-15-25).** Completing the client side updates the status at once: upload → Received; submit → submitted; pay → paid; sign → signed. There is no manual reconciliation.
  8. **No case notification (AG-15-25).** A payment fires the AG-16 §3.3 group 7 (Payments) notice `invoice-paid` ("Payment received", in-app, to billing holders). `agreement-signed` is governed by AG-16 / AG-02; which group holds "Retainer signed" is open there (AG-16 §13 AG02-P101). An upload raises no staff notification; it shows on the case and in the "Review document" task (AG07-D20(g)). A questionnaire submit raises no staff notification; it shows on the case, its timeline and the queue colour (AG07-D6; AG-7-39 rules 1 and 5). AG-07 emits `sqr.submitted` (AG-7-115 field 9).
  9. **Staff actions are review verbs:** accept, needs replacing, remind (BR-7). A document request has no withdraw verb: it ends only when staff Accept the document or mark the line Not needed (AG09-D16(5); AG-9-6). An invoice, e-sign or message item can be withdrawn. Completion comes from the client's action, except "Done on behalf of client" (AG-15-44).
  10. **Age.** Each item shows the date it was asked and how long it has been open (AG-7-120 rule 3).
  11. **Email-first.** Everything on the list can be done from the email without a login: answer by the family link, upload by link or by reply with attachments, sign by the signing link (AG-7-120 rule 5; AG-10-85).
  12. **Tracker actions:** **Request documents** (AG-15-19), **Expose invoice** (AG-15-23), **Send for e-sign** (AG-15-24), and on each item review or remind (an invoice, e-sign or message item can also be withdrawn, rule 9). There is no "Assign questionnaire" action (rule 4).
- **6. States.** Each item follows its owner's states: the questionnaire (AG-07 C2.12), the document (AG-09; AG-15-57), the signature (AG-05), the payment (AG-06) (C2).
- **7. Data.** `ClientWorkItem`: `id`, `firm_id`, `caseId`, `clientCustomerId?` / `organisationPartyId?` / `seatId?`, `type` (rule 3), `targetRef` (documentDefId / the `QuestionnaireAssignment` id, AG-07 C3.20 / invoiceId / paymentRequestId / envelopeId), `status` (every type except `DOCUMENT_REQUEST`), `dueAt?`, `requestedBy`, `completedAt?`, `completedByStaffId?`, `completedOnBehalf`, `createdAt`. A `DOCUMENT_REQUEST` item stores no status and no reject reason: it reads the checklist line and the document (AG-9-26), and the Needs replacing reason stays on the document (AG09-D6(3)). It stores `firstAskedAt` (set once) and `lastAskedAt` (set again on every Ask again, also from Request all missing; AG09-D16(3)). It stores its end as `endedAt?` and `endedBy?` (`accept` | `not_needed`), both empty while it is open and set once; open means `endedAt` is empty (AG09-D16(5); AG-09 lead's ruling L29). A request with no checklist line (a lead or prospect) holds `documentTypeId?` or `typedName?` in place of `targetRef` (AG09-D16(6)). Files stay in AG-09; AG-15 stores the request, not the bytes.
- **8. Access.** Request documents: `agent/document:request` (AG-9-6; AG09-D6(3)). Expose an invoice or send for e-sign: `agent/portal:request-work`. See the tracker: `agent/portal:show`.
- **9. Events.** Consumes `envelope.signed`, `invoice-paid`, upload and `sqr.submitted` idempotently: a redelivered event updates a status once (C5). Audit on create, on the end of a document request, on withdraw (other item types) and on-behalf completion.
- **10. Safety.** Quiet: no notification for an upload or a submit. Person decides: staff choose what to ask and review the result (AG16-76). Never signs for the client (AG-15-44 rule 6).
- **11. Tests.**
  - Given Client B submits his tab on 9 Nov with two answers missing, then two work items exist and the tracker shows them with "asked 9 Nov".
  - Given a requested document, when the client uploads it, then the item reads Received, no staff notification is sent, and the document shows on the case and in the "Review document" task (US-2).
  - Given an invoice item and a document sent for signature to Client B and Client A, when Client B pays by the no-login link and each signs, then the invoice item reads paid, each signer's item reads signed as they sign, the case shows "1 of 2 signed" in between, and no case notification is sent (US-9).
  - Failure: given the portal switch is off, then no item shows in the portal.
  - AI OFF: identical.
- **12. Edge cases.** The firm withdraws an invoice, e-sign or message item → it leaves the list. A document request cannot be withdrawn: it leaves the list when it ends (Accept or Not needed). An answer added after submit → the item leaves Still needed; the tab stays `SUBMITTED` (QD-21 A8). Clicks: 0 added to see items.
- **13. Non-goals.** No "assign questionnaire" action. No staff notification on upload or submit. No reminder chain of AG-15's own (AG16-76).
- **14. Mode.** HARDEN (schema, PII).

#### AG-15-19 — Document requests as the firm sees them (also AG-15-21)   Decision: AG07-D1, AG07-D29, AG16-92, AG19-D6, AG19-D18, AG19-D19, AG19-D10, AG19-D50, AG09-D3, AG09-D6(3), AG09-D10, AG09-D13(5), AG09-D16(3)(5)(6)   Status: Not built (V1.5 client upload endpoints exist)

- **1. Outcome.** Staff request documents from the case checklist, the client sends them by link, reply or portal, and staff accept them or ask for a replacement with a reason.
- **2. Why.** The firm asks for "the usual package" in a few clicks, from the checklist, instead of typing each item. One status list lives in AG-09 and AG-07 (AG07-D1; AG07-D29).
- **3. Where.** Client work tracker (AG-15-18): **Request documents**, and on each item **Accept** or **Needs replacing**. The checklist line is AG-07's (AG-7-15); a one-off request is "Request a document" (AG-9-63, via AG-7-16). The upload routes: AG-7-18. The client's upload screen: CP-01 (AG-15-20, pointer). NEW: the firm-side request and status handling.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client C marks Client A's marriage certificate Needs replacing with the reason "photo is blurred". Client A gets the "Document needs replacing" email with a no-login link. She uploads a new scan; the document reads Received (AG-07 §A4 step 5).
  1. **From the checklist or the library.** Staff request named documents from the case's checklist (AG-7-15) or the firm's document library. Each is a work item (AG-15-18).
  2. **Email-first.** Each request also goes by email with a no-login upload link, or the client replies with attachments (AG-10-85; AG-07 request routes, AG-7-18 rule 1). The portal is one route.
  3. **Where each status comes from.** Needed and Not needed come from AG-07's checklist line (AG-7-15). Received, Accepted and Needs replacing come from the AG-09 document. The client's words are AG-15-57, unchanged.
  4. **Review (AG-15-21).** Staff accept, or mark Needs replacing with a reason. The reason is required. A fresh to-do opens for the client, in the client's language.
  5. **Several files are parts of one document** (AG19-D6). A client upload always adds a file and never replaces one (AG19-D18). The earlier upload stays until staff remove it (AG-9-67).
  6. **An upload leaves Accepted unchanged** and nothing is re-checked (AG19-D19). An upload to a Needs replacing document turns it into Received.
  7. **No staff notification** on upload; it shows on the case and in the "Review document" task (AG07-D20(g)).
  8. **Large or wrong-type file** → refused at the existing presigned-upload check; nothing is kept; the client sees a clear message. The firm's storage limit never refuses a client's upload, and the client never sees the firm's plan state (AG09-D3; AG-9-2 rules 7–8).
  9. **Request all missing** (AG-9-9). One email lists the lines asked. A line already asked counts as Ask again: its request keeps `firstAskedAt` and gains `lastAskedAt` (AG09-D16(3)).
  10. **"Can't send this?"** (AG-9-73). Each requested document offers it, on the no-login upload page and on the portal line. The client's answer shows on the Still needed list as small muted text; the status never changes. On an any-one line with pack alternatives (SA-1B-152) the same button also offers "Send <alternative> instead" (AG09-D10; AG09-D13(5)). It works from the email link, with no login (AG16-92).
  11. **A request with no checklist line.** A lead's or prospect's request shows its document type or typed name on the no-login link page (AG-9-7; AG09-D16(6); AG-09 lead's ruling L31).
  12. **A deleted or moved document leaves the portal** on the next read (AG-9-58; AG-9-71).
- **6. States.** Needed → Received → Accepted, or Received → Needs replacing → Received; any → Not needed by staff (AG-7-15 rule 3). The request is open until staff Accept the document or mark the line Not needed; then it stays ended (AG-9-26 rule 3).
- **7. Data.** `ClientWorkItem` of type `DOCUMENT_REQUEST` (AG-15-18 field 7: no stored status; first-asked, last-asked and end). The checklist line `CaseDocument` (AG-07 C3.12). The document and its parts (AG-09).
- **8. Access.** Request: `agent/document:request`. Review (accept, Needs replacing): `agent/document:change-status` (AG09-D6(3)).
- **9. Events.** Audit: requested, accepted, needs replacing (with the reason). The "Document received" and "Document needs replacing" emails are AG-12 / SA-05 rows.
- **10. Safety.** Person decides: staff accept or ask for a replacement; ExpatReady never decides the status (AG16-76). Uploads go through presigned S3 (existing).
- **11. Tests.**
  - Given a case, when Client C requests three documents from the checklist, then three work items read Needed and the client gets the request by email with a no-login link, in their language.
  - Given a Received document, when Client C marks it Needs replacing without a reason, then it is refused; with the reason "photo is blurred", then the client gets a fresh to-do with that reason.
  - Given an Accepted document, when the client uploads another file, then it is added as a part and the document stays Accepted.
  - Given Client C accepts the document, then the request stores `endedAt` and `endedBy` = `accept`; given he then clicks Back to Received, the request stays ended (AG-09 lead's ruling L29).
  - Failure: given an oversized file, then it is refused and nothing is kept.
  - AI OFF: identical.
- **12. Edge cases.** Staff complete an item on behalf, then the client uploads the same item → the second upload is added as a part; both are kept and marked (who, when, on behalf or not); the status does not change, and an Accepted document stays Accepted (AG19-D18, AG19-D19). Clicks: request from the checklist, 1 per batch; Needs replacing adds 1 (the reason).
- **13. Non-goals.** No client upload screen here (CP-01). No automatic acceptance.
- **14. Mode.** HARDEN (PII, files).

#### AG-15-57 — Document status words for the client   Decision: AG07-D1, AG07-D29, AG09-D6(7), CP1-D17(5) (AG16-11, AG19-D6, AG19-D19)   Status: Not built

- **1. Outcome.** A client sees "Bank statement — Received" or "Passport — Needs replacing" in the same words the emails use, and never sees staff-only states.
- **2. Why.** Two status lists confused the product (AG-7-15 had 7 values, AG-9-26 had 10). One list now holds (AG07-D1), split between the checklist line and the document (AG07-D29). The client needs short words that match "Document received" and "Document needs replacing" in SA-05.
- **3. Where.** What the client sees (AG-15-14). Drawn by CP-01. Needed and Not needed come from AG-07's checklist line (AG-7-15); Received, Accepted and Needs replacing from the AG-09 document (AG-9-26). Replaces the `ClientWorkItem` document statuses `requested/uploaded/under-review/accepted/rejected`. Nothing in code.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client A sees "Marriage certificate — Needs replacing — photo is blurred".
  1. Needed → "Needed" with "Please upload" and the due date. e.g. "Bank statement — Needed — due 20 Nov".
  2. Received → "Received". The client sees it once the file has passed its check, or when staff mark it received for them; then the client reads "received by your case officer on <date> ✓", the same words as "Done on behalf of client" (AG-15-44 rule 3). While the file is still being checked, the client sees "Uploaded ✓ — we're checking it" (AG09-D13(6); AG-9-55; CP-1-39). "Under review" is Received not yet checked, so it shows as "Received".
  3. Accepted → "Accepted".
  4. Needs replacing → "Needs replacing", with the firm's reason and an upload button. e.g. "Passport — Needs replacing — photo blurry, please re-scan". A renewal request from "Ask client to renew" (SA1B-D162) shows the same way: "Needs replacing" with its reason (CP1-D17(5)).
  5. Not needed → "Not needed", greyed, no action (the open part of D3 Q13).
  6. "Superseded" and "Quarantined" are states of a file, not request statuses (AG07-D1). The client never sees those two words. The staff label "Sent back: <reason>" on a file is never shown to the client either (AG09-D6(7); AG-9-26). Every word the client reads comes from AG-9-26's one list.
- **6. States.** Needed → Received → Accepted or Needs replacing; Needs replacing → Received again on a new upload; any → Not needed by staff.
- **7. Data.** None new. Reads the AG-07 checklist line's status and the AG-09 document's status.
- **8. Access.** Who sees which person's requests is CP-01's (CP-1-50, CP-1-105, CP-1-115); record scope is BR-2. No new permission.
- **9. Events.** None new. The emails "Document received" and "Document needs replacing" are sent by AG-12 / SA-05 as today.
- **10. Safety.** The word comes from the stored status, never worked out by the portal. Duplicate beats a miss: if the status is unclear, show the request as "Needed" rather than hide it. Person decides: staff decide Accepted or Needs replacing and write the reason; the portal changes nothing by itself.
- **11. Tests.**
  - Given a Needed request, when the client uploads, then it reads "Received".
  - Given staff mark it Needs replacing with the reason "photo blurry", then the client sees "Needs replacing" and that reason.
  - Given Client C uses "Ask client to renew" on Client B's passport with the reason "expires in May", then Client B sees "Passport — Needs replacing — expires in May" with an upload button.
  - Given Client C marks a document received for Client B ("Done on behalf of client"), then Client B reads "received by your case officer on <date> ✓".
  - Failure: given a file that failed the virus check, then the client never sees "Quarantined"; the request reads "Uploaded ✓ — we're checking it" and, once the file is found infected, the client is asked to upload again (rule 6; AG-9-55).
  - AI OFF: same as the happy path.
- **12. Edge cases.** Several uploads are parts of one document; the word is the document's status, set by staff. An upload leaves Accepted unchanged and turns Needs replacing into Received (AG19-D6, AG19-D19). A request removed → it leaves the list. Clicks: none added.
- **13. Non-goals.** No new status. No per-firm renaming of the words. No staff-side list (AG-09).
- **14. Mode.** THIN SLICE.

#### AG-15-23 — Payments to make, receipts and the trust balance   Decision: MS-D6, MS-D21(16), MS-D22(1), MS-D24(5), MS-D11(6), MS-D23, MS-D1, AG16-92, AG16-17   Status: Not built

- **1. Outcome.** The client sees each payment the firm asks for and pays it by the no-login link in the email, or from the portal. The portal lists receipts, statements and the trust balance per case. Staff watch each payment's status.
- **2. Why.** The firm needs to see paid and unpaid without phoning the client. AG-06 owns the money; AG-15 governs what the client sees and watches the status.
- **3. Where.** Client work tracker (AG-15-18): **Expose invoice**. The client's pay page and money list: CP-01 (CP-1-98, CP-1-101, CP-1-102). Money rules and wording: AG-06. NEW.
- **4. Engine.** Rules. Doer: none (AG-06 sends). No AI step. AI OFF: identical.
- **5. Rules.** Example: Client B's deposit request DR-… reaches him by email with a pay link. He pays by card. The item reads paid. His portal shows "Held in trust for your work permit: CAD 1,500" *(the amount is MS-D24(5)'s example)*.
  1. **What to pay.** An invoice, a deposit request or a trust request (AG-06). Each is a work item that moves `issued → viewed → paid`.
  2. **How the client pays.** By the no-login pay link in the email (AG16-92; MS-D6(3)), or from the portal item, which opens the same link. The client is never charged by saved card (MS-D22(1)).
  3. **Full amount only online.** Online card payment is for the full amount only. A part payment is made offline and recorded by staff (CP-1-102).
  4. **Receipts and statements.** The portal lists the client's receipts — a trust receipt for an advance payment, a payment receipt for an invoice payment — and the statements the firm sent. AG-06 owns what each says (MS-D6(5), MS-D21(16)).
  5. **Trust balance.** The portal shows the trust balance per case, for example "Held in trust for your work permit: CAD 1,500" (MS-D24(5); rule home AG-06; screen CP-1-101). It always shows, with no setting (AG15-D9, R17).
  6. **Refund and credit note.** A refund reaches the client as the "Refund issued" email. A credit note is a PDF in the portal's money list and on statements (MS-D11(6); AG-06 owns the wording).
  7. **"Cleared".** Whether a receipt shows "Cleared" to the client is AG-06's (MS-D23(3)). This card adds nothing.
  8. **Payment account down.** The client's pay page shows "Online payment is temporarily unavailable" with the firm's offline payment instructions, or the firm's name, phone and email if none are filled in. Money never falls back to ExpatReady processing. Behaviour: AG-06 (AG16-17).
  9. **Paid outside the platform** → staff record it through AG-06's offline payment, not through "Done on behalf of client" (AG-15-44 rule 5).
- **6. States.** Work item: issued → viewed → paid.
- **7. Data.** `ClientWorkItem` of type `INVOICE_EXPOSE` or `PAYMENT_REQUEST` with `targetRef` invoiceId or paymentRequestId. Money records: AG-06.
- **8. Access.** Expose: `agent/portal:request-work`.
- **9. Events.** Consumes `invoice-paid` (AG-06) to update the status. The notice is AG-16's group 7 (AG-15-18 rule 8).
- **10. Safety.** No saved-card charge. Person decides: staff choose what to send; the client chooses when to pay.
- **11. Tests.**
  - Given an exposed invoice, when the client pays by the email link, then the item reads paid.
  - Failure: given the payment account is down, then the pay page shows "Online payment is temporarily unavailable" and the offline instructions.
  - AI OFF: identical.
- **12. Edge cases.** A client wants to pay part by card → not offered; they pay offline and staff record it. Clicks: Expose, 1.
- **13. Non-goals.** No saved-card charging. No part payment by card. No money rules here (AG-06).
- **14. Mode.** HARDEN (money, PII).

#### AG-15-24 — Documents to sign   Decision: AG05-D1, AG05-D2, CP1-D4   Status: Not built

- **1. Outcome.** Staff send any document for signature. Each client signer gets their own item, signs on one public signing page, and the case shows "N of M signed".
- **2. Why.** One signing tool for every document (AG05-D1). Several client signers sign in any order (AG05-D2).
- **3. Where.** Client work tracker (AG-15-18): **Send for e-sign**. The signing page: AG-05 (CP1-D4). NEW.
- **4. Engine.** Rules. Doer: none here (the Signer is AG-05's). No AI step. AI OFF: identical.
- **5. Rules.** Example: a document goes to Client B and Client A for signature. Client B signs first. The case shows "1 of 2 signed" (US-9).
  1. **Any document** can be sent for signature: a retainer, a generated letter, or any PDF in the client's Documents (AG05-D1).
  2. **One work item per client signer** (AG05-D2). Each moves `sent → viewed → signed`.
  3. **One signing page.** The client opens the one public signing page by the no-login email link or from the portal to-do (CP1-D4).
  4. **"N of M signed"** shows on the case while signers remain.
  5. **Keys.** A retainer follows the `agent/retainer:*` keys (AG-05). Any other document needs `agent/portal:request-work` to send and to mark signed offline (AG05-D1(4)).
  6. **Never on behalf.** A paper signature is uploaded and marked "signed offline" (AG-15-44 rule 6).
- **6. States.** Per signer: sent → viewed → signed.
- **7. Data.** `ClientWorkItem` of type `AGREEMENT_SEND`, one per client signer, `targetRef` envelopeId.
- **8. Access.** Rule 5.
- **9. Events.** Consumes `envelope.signed` (AG-05/Signer). `agreement-signed` notice: AG-15-18 rule 8.
- **10. Safety.** A signature is never made by staff (AG17-D66). Person decides: each signer signs.
- **11. Tests.** Given a document sent to Client B and Client A, when Client B signs, then his item reads signed, Client A's reads sent or viewed, and the case shows "1 of 2 signed". Failure: given a non-retainer document, when a person without `agent/portal:request-work` tries to send it, then it is refused. AI OFF: identical.
- **12. Edge cases.** A signer signs on paper → staff upload it and mark it "signed offline". Clicks: Send for e-sign, 1.
- **13. Non-goals.** No signing on behalf. No signing page here (AG-05).
- **14. Mode.** HARDEN (signatures, PII).

#### AG-15-44 — Done on behalf of client (also AG-15-45)   Decision: AG17-D66, AG17-D40, AG17-D18, AG17-D74, AG05-D1(4)   Status: Not built

- **1. Outcome.** Staff record what a client emailed, phoned in or handed over, so the file moves without the client redoing it.
- **2. Why.** Real clients email, phone or hand over paper (AG17-D66). The portal switch may be off (AG-15-47).
- **3. Where.** Each upload or questionnaire item in the client work tracker (AG-15-18): **Done on behalf of client**. Staff questionnaire entry: AG-7-118. NEW.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client B emails Client C a document. Client C clicks "Done on behalf of client" and attaches it. Client B's portal shows "received by your case officer on <date> ✓".
  1. **What.** Staff can complete a client's **upload** or **questionnaire** item for the client with one action, "Done on behalf of client".
  2. **For whom.** Individual and corporate clients, whatever the file's portal switch.
  3. **What the client sees.** "received by your case officer on <date> ✓".
  4. **Record.** The work item records the staff member and "on behalf of the client" (`completedByStaffId`, `completedOnBehalf`). The audit log records who and "on behalf of".
  5. **Payments** are recorded by staff through AG-06's offline payment, not through this action.
  6. **Signatures never on behalf (AG-15-45).** "Done on behalf of client" is never offered for a signature. A paper signature is uploaded and marked "signed offline", the audited manual path in AG-05, for any document sent for signature (AG05-D1(4)).
- **6. States.** The item moves to its done state; a questionnaire assignment moves to `SUBMITTED` (AG-7-115 rule 3).
- **7. Data.** `ClientWorkItem.completedByStaffId`, `completedOnBehalf`.
- **8. Access.** No new permission (AG17-D74). Whoever may do the item on the case may do it on the client's behalf: document upload rights for uploads, case edit rights for questionnaires.
- **9. Events.** Audit: completed on behalf (who, item).
- **10. Safety.** A signature made by the firm would be false and worthless, so it is never offered. Person decides: staff choose to record it.
- **11. Tests.**
  - Given a requested document the client emailed, when Client C clicks "Done on behalf of client" and attaches it, then the item completes, the portal shows "received by your case officer on <date> ✓", and the audit records Client C and "on behalf of".
  - Given a questionnaire the client answered by phone, when Client C completes it for them, then the same marking and audit apply.
  - Failure: given a signature item, then "Done on behalf of client" is not offered.
  - Given an invoice paid by cheque, then staff use AG-06's offline payment, not this action.
  - AI OFF: identical.
- **12. Edge cases.** Staff try it on a signature or a payment → refused, with the right path named. Clicks: 1 plus the attachment.
- **13. Non-goals.** No signature on behalf. No payment through this action. No new permission.
- **14. Mode.** HARDEN (audit, PII).

**Pointers (no card here).**
- *AG-15-20 Client upload* — the client's upload screen is CP-01's shared upload component (CP-1-97). It offers **Scan with camera** (AG-19-19; AG19-D10) and asks for the password of a locked PDF before upload (AG-9-69; AG19-D50).
- *AG-15-22 Client questionnaire* — questionnaires are created per person per filing and sent as one family link (AG-07 AG-7-113 – AG-7-115); the client screens are CP-01 Chapter 5 (CP-1-103 – CP-1-122); AG-15 holds only the work item that mirrors it (AG-15-18 rule 4).

---

## Chapter 5 — Stall flag and Nudge

You build the client activity signal, the stall flag with its firm-wide list, and the one-click Nudge.

#### AG-15-29 — Client activity and "last heard from" (also AG-15-30)   Decision: AG16-94, AG16-93, AG16-92   Status: Not built

- **1. Outcome.** Staff see what a client did and when, and the client's last action on any channel, on one strip per client.
- **2. Why.** Many clients never log in (AG16-92), so logins alone mislead. "Last heard from" reads every channel (AG16-94).
- **3. Where.** The engagement strip in the Client-Portal panel (AG-15-9). NEW: `PortalActivityEvent`; the derived "last heard from" value.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client B replied by email 3 days ago and has not logged in. His strip shows "last heard from 3 days ago".
  1. **Portal activity (AG-15-29).** `PortalActivityEvent` records the portal touches the firm cares about: `LOGIN`, `VIEW_CASE`, `VIEW_DOCUMENT`, `SQR_PROGRESS`, `SQR_SUBMIT`, `UPLOAD`, `PAYMENT`, `MESSAGE`.
  2. **Last heard from** is derived: the latest of that stream and the client's activity filed by other modules — inbound email or WhatsApp filed to the client (AG-10), uploads (AG-09), questionnaire progress or submit (AG-07 Chapter 13), signing (AG-05), payment (AG-06). Email counts only when the firm's mailbox is connected (AG16-93).
  3. **No new table** for "last heard from". If the dashboard needs a stored value, a field `lastHeardFromAt` (working name, not decided) is added to the rollup, not to the client record.
  4. **The strip (AG-15-30)** shows last seen, the activity timeline, the open items with their age, and the **Nudge** action (AG-15-32).
  5. A login is one signal only; engagement is never measured by logins (AG16-92).
- **6. States.** None.
- **7. Data.** `PortalActivityEvent`: `id`, `firm_id`, `clientCustomerId?` / `organisationPartyId?` / `seatId?`, `caseId?`, `eventType`, `meta?`, `occurredAt`. Index `(firm_id, clientCustomerId, occurredAt)`.
- **8. Access.** `agent/portal:show`.
- **9. Events.** Emits portal activity rows from the client touches above.
- **10. Safety.** No client personal data in `meta` logs (BR-16). Quiet: shown, never pushed.
- **11. Tests.** Given an email-only client who replied by email yesterday (mailbox connected), then "last heard from 1 day ago" shows. Given the mailbox is not connected, then the email does not count. AI OFF: identical.
- **12. Edge cases.** No client action on record → "no reply yet" (AG-15-31 rule 4). Clicks: 0.
- **13. Non-goals.** No engagement score. No login-based flag.
- **14. Mode.** THIN SLICE.

#### AG-15-31 — Stall flag and firm-wide list   Decision: AG15-D1, AG16-94 (AG16-92, AG16-93, AG16-86, AG16-42, AG16-76)   Status: Not built

- **1. Outcome.** A case officer or manager sees which clients have an item open 7 or more days, and for how long, on the client, the case and one firm-wide list, without anyone being notified.
- **2. Why.** Files stall on the client's side. Many clients work only by email and never log in, so "no login for N days" flagged the wrong people (AG16-94). AG15-D1: every open item counts, not a fixed list of types.
- **3. Where.** The engagement dashboard and the per-client strip (AG-15-29); the flag on the client and the case. NEW derived query over the open work items (AG-15-18) and "last heard from" (AG-15-29). Nothing in code.
- **4. Engine.** Rules. Doer: **Minder**. No AI step; nothing to switch off.
- **5. Rules.** Example: Client B submits on Mon 9 Nov with two answers missing. Those gaps are open items. On Mon 16 Nov they are 7 days old, and the case and Client B show the flag (AG15-D1 example).
  1. **Open item (AG15-D1).** Every item on the case's Still needed list (AG-7-120: missing answers, missing documents, sent-back questions, unsigned forms, Review & sign), plus open payment requests (MS-D6): each payment to make that the firm sent and the client has not paid (AG-15-23) (D3 N2).
  2. **Stall.** The client's **oldest** open item is **7 or more calendar days** old. Fixed; no setting (AG16-94). Weekends and closed days count. The days are counted in the office's time zone, from the date the item was asked (AG-7-120 rule 3).
     e.g. oldest item 6 days old → no flag; 7 days → flag.
  3. **Text:** "Waiting on client: [item] · N days · last heard from N days ago".
     e.g. "Waiting on client: Bank statement · 12 days · last heard from 3 days ago".
  4. **Last heard from** as AG-15-29 rule 2. With no client action on record, show "no reply yet".
  5. **The firm-wide list** shows only flagged clients, oldest open item first. Filters: status, pending work, case officer, office.
  6. **"Invited, not activated"** is an information label next to the portal status. It never raises the flag by itself.
  7. **No push.** The flag creates no notification, email or task (AG16-42, AG16-76).
- **6. States.** Derived, not stored: Not stalled ↔ Stalled, re-evaluated when an item opens or completes and once a day.
- **7. Data.** No new table. Reads `ClientWorkItem` and the other modules' client activity (AG-15-29). `firm_id`-scoped. No settings.
- **8. Access.** `agent/portal:view-engagement` for the firm-wide list. The flag on the client and case follows `agent/portal:show`. Every plan (AG16-86).
- **9. Events.** None. No audit entry for a derived read.
- **10. Safety.** Quiet by default (AG16-42): no notification. The flag is a view; nothing goes to the client because of it (AG16-76); the automatic chases are AG-12 rows (AG16-12). It blocks nothing (Rule 7). Person decides: whether to nudge, call or leave the client alone. Duplicate beats a miss (AG16-60): a client with two stalled cases shows on both.
- **11. Tests.**
  - Given Client B's two gaps from 9 Nov are still open, when Client C opens the client on 16 Nov, then it shows "Waiting on client: … · 7 days" and Client B is in the firm-wide list; no notification exists.
  - Given a client whose oldest open item is a document asked 12 days ago, then "Waiting on client: Bank statement · 12 days" shows.
  - Failure: given an email-only client who has never logged in and has nothing open, then the client is not flagged.
  - Ordering: given clients with oldest items of 9, 20 and 7 days, then the list order is 20, 9, 7.
  - Label: given a client invited 10 days ago, never activated, with nothing open, then "Invited, not activated" shows and there is no flag.
  - AI OFF: same result.
- **12. Edge cases.** An item completes → the flag clears at once. Two cases, one stalled → the flag on that case and on the client. Mailbox not connected → email replies are not seen, and the open item still shows. A document request that has ended (Accept or Not needed), or an item the firm withdrew → not open. Clicks: added 0; removes the manual scan for silent clients (AG16-63(4)).
- **13. Non-goals.** No pushed notification. No threshold or business-hours setting. No risk score. No automatic message from the flag.
- **14. Mode.** THIN SLICE.

#### AG-15-32 — The Nudge   Decision: AG15-D2, AG15-D5, QD-5, QD-9, QD-20, AG16-92(7), AG16-86, AG16-11, AG16-12, CC-8   Status: Not built

- **1. Outcome.** A staff member sends, in one click, a "Things we still need from you" message to each person who owes items, listing every open item with its no-login link, and, to the person billed, every open payment with its pay link (AG15-D5).
- **2. Why.** No copy-pasting reminder emails. AG16-92(7): the manual Nudge lists each item with its no-login link. QD-5 (1): reminders list only what is missing. AG15-D2: one Nudge per person who owes items.
- **3. Where.** **Nudge** on the Client-Portal panel, the engagement strip and the firm-wide list; a composer with a preview. Sending: AG-10's send path. Wording: SA-05 (A.11 #3). NEW.
- **4. Engine.** Rules. Doers: **Mailer**, **Messenger**, through AG-10's send path. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client C presses Nudge on C-2026-00012. Client B's email lists his and Client D's items and "Client A: 2 items". Client A gets her own email listing her 2 items (AG15-D2 example).
  1. **One click**, on every plan (AG16-86). Key `agent/portal:nudge`.
  2. **What it lists.** Every item open on Still needed when it is sent, each with its no-login link (AG16-92(7); AG-7-120 rules 4–5; CP-1-116). Title: "Things we still need from you".
  2a. **Payments (AG15-D5).** The Nudge also lists open payment requests and unpaid invoices, each with its no-login pay link, under a separate "Payments" heading. They go only in the Nudge of the person the invoice or request is billed to. A Nudge may list payments only, for example when every document is in. The automatic invoice reminders do not change (MS-D21(13)).
  3. **One Nudge per person who owes items (AG15-D2).** The main client gets the family-link items, for example their own and a minor's. A private adult's items show to the main client as a count only, for example "Client A: 2 items" (QD-9; CP-1-115). Each adult with their own link gets their own items, with their own link (CP-1-116). Nothing is sent to a person under 18 (CP-1-105).
  4. **Several cases, or none.** A Nudge covering open items on more than one case sends one Nudge per case. A Nudge with no case goes To the client only.
  5. **Send path.** Through AG-10's single send path (AG-10 BR-1): the consent gate as a transactional message (AG-10-22; BR-11), logged as a `Communication` on the timeline (AG-10-3). It goes by email or WhatsApp, on the person's preferred channel.
  6. **Never copied.** The Nudge is a system email: staff click it, but ExpatReady prepares it. It goes To the person only, with no Cc and no footer (AG-10-89 rule 2; CC-8). AG-15 adds no copy logic (AG-10 BR-35).
  7. **Only what is open.** An item done before the send is not listed (auto-exit). Nothing follows the Nudge: no chain (AG16-76).
  8. **Consent.** Hard opt-outs and channel preferences are honoured. An opted-out channel is skipped. No marketing content (BR-11).
  9. **Automatic reminders are AG-12 rows.** The invitation reminder ("You haven't activated your portal yet", AG-12-103) and the missing-document chase and the Questionnaire reminder (AG-12-114) run from the Automatic messages page. The invitation reminder is sent **once**, **3 days** after the invitation, only if the client has not activated, and carries a fresh 7-day link (AG12-D32(1)). The Questionnaire reminder goes 5 days after the questionnaire is sent, then every 7 days, up to 4 times, and every reminder renews the 30-day family link (CP1-D12). The days are set on the Timings screen (AG-16 §3.13) and show read-only on the row; Send automatically / Ask me first / Off is set on the Automatic messages page (AG16-11, AG16-12). The invitation reminder is a system email and is never copied.
- **6. States.** None. Each Nudge is one `Communication`.
- **7. Data.** AG-10 `Communication` per person per case. Reads the work items (AG-15-18).
- **8. Access.** `agent/portal:nudge` (no stall configuration, AG16-94).
- **9. Events.** Audit and timeline: Nudge sent (who, to whom, case). The send path's own events (AG-10).
- **10. Safety.** Person decides: staff choose to nudge; nothing sends by itself from AG-15 (AG16-76). A private adult's item content never reaches the main client (QD-9).
- **11. Tests.**
  - Given the Client E items above, when Client C presses Nudge, then Client B gets one message listing his and Client D's items and "Client A: 2 items", and Client A gets one listing her 2 items, each item with its no-login link.
  - Given Client A is also on the copy list of the case and owes nothing, when Client C nudges, then Client B's Nudge goes To Client B only, with no Cc and no footer, and Client A gets nothing.
  - Given Client B's preferred channel is WhatsApp, then Client B gets it by WhatsApp and is not also emailed.
  - Given Client B has open items on case A and case B, then two Nudges go to Client B, one per case, each with no Cc.
  - Given Client B has sent every document and his CAD 2,000 invoice INV-0042 is 9 days overdue, when Client C presses Nudge, then Client B's message has a "Payments" heading listing INV-0042 with its pay link, and Client A's Nudge lists no payment (AG15-D5).
  - Failure: given an item completes before the send, then it is not listed.
  - Given Client B was invited and has not activated, when the Invitation reminder row runs, then it goes To Client B only, with no Cc.
  - AI OFF: identical.
- **12. Edge cases.** The person's channel is opted out → that channel is skipped (BR-11). A minor owes items → they appear in the main client's Nudge. Clicks: 1 (Nudge), plus an optional preview.
- **13. Non-goals.** No Cc. No reminder chain. No separate playbook engine (AG16-86). No Nudge to a person under 18.
- **14. Mode.** HARDEN (client messages, PII).

**Retired.** *AG-15-33* `client-stalled` notification — withdrawn by AG16-94; the stall is a flag and a list only (AG-15-31). The ID is kept.

---

## Chapter 6 — Messages, language, brand, audit

You build how AG-15 governs the client conversation, renders every client surface in the client's language and the firm's brand, and records client access.

#### AG-15-34 — The client conversation, as the firm governs it (also AG-15-35)   Decision: CP1-D6, AG16-92, CP1-D16, CP1-D32   Status: Not built

- **1. Outcome.** Staff turn the client conversation on or off per client and case, and see the messages tagged to a case inside that case.
- **2. Why.** AG-10 owns messaging; AG-15 decides whether it is on and where it shows, so no rule is built twice.
- **3. Where.** The conversation in the case's Client-Portal panel; the on/off in the visibility settings (`enableMessaging`, AG-15-14). Store and delivery: AG-10. The client's inbox: CP-01. NEW.
- **4. Engine.** Rules. Doers: **Mailer**, **Messenger** (AG-10). No AI step. AI OFF: identical.
- **5. Rules.** Example: Client C writes to Client B from C-2026-00012. The message is tagged to that case and shows there. Client B also gets it in full by email; his reply is matched by AG-10-10 (the email's reply headers and the case number in the subject).
  1. **One conversation per client**, each message tagged to one of the client's cases or to General (CP1-D6; CP-1-93; AG-10 BR-14).
  2. **Governance (AG-15-34).** Turn the conversation on or off per client and case (`enableMessaging`, with AG-15-14's key `agent/portal:configure-visibility`). Who may send follows AG-10's send key (rule 7).
  3. **Surfacing (AG-15-35).** The case shows only the messages tagged to it. The client sees one inbox with a case filter (CP-01). Attachments tie to work items (AG-15-18).
  4. **Email-first.** A staff message, or a message ask, is also delivered in full (text and attachments) on the client's preferred channel. One staff send is one client message (AG-10-16; AG16-92). When the client prefers WhatsApp and the 24-hour window is closed, a staff portal chat message goes in full by email and the message shows "Delivered by email" (AG10-D13(3); AG-10-56).
  5. **Attribution.** A staff send is attributed to the staff member. The client sees "Your contact: <full name>, <firm>" with the firm's phone and email, never a staff member's personal contact details; there is no setting (CP1-D16; BR-16; CP-01 CP-1-28).
  6. **Portal chat follows the WhatsApp rules** (AG10-D5(3), AG10-D5(4); home AG-10, AG-10-16 and AG-11-115). "Waiting on us" applies to portal chat as to every client conversation. One alert goes to staff when a chat starts and none for later messages in it. An automatic reply from the client does not start "Waiting on us"; an automatic message from the firm does not clear it; only a person's reply or "No reply needed" clears it. AG-15 adds no rule of its own.
  7. **Sending (CP1-D32).** A portal chat message is sent with `agent/communication:send-message` (SA-06), the same key as any other client message; AG-15 has no key of its own for it. The role grant is unchanged (Owner, Admin, Case Manager, Case Officer).
- **6. States.** Conversation enabled ↔ disabled.
- **7. Data.** AG-10's `Communication`. `PortalVisibilityConfig.enableMessaging`.
- **8. Access.** `agent/communication:send-message` to send (CP1-D32); `agent/portal:configure-visibility` to turn messaging on or off for a case (AG-15-14).
- **9. Events.** AG-10's. Audit on enable or disable.
- **10. Safety.** A client sees only their own conversation (BR-2). Every client communication is kept (BR-14).
- **11. Tests.** Given messaging is on, when Client C sends a message tagged to C-2026-00012, then it shows in that case, in Client B's inbox, and by email. Given messaging is turned off and an old conversation exists, then the conversation is hidden and its history is kept. AI OFF: identical.
- **12. Edge cases.** A message tagged General → shows on no case (CP1-D6). Clicks: 0 added.
- **13. Non-goals.** No message store here (AG-10).
- **14. Mode.** THIN SLICE.

#### AG-15-36 — Language and brand on every client surface (also AG-15-28, AG-15-37)   Decision: AG16-88, AG01-1, AG01-14, AG01-19, SA1-D2   Status: Not built

- **1. Outcome.** Every client-facing screen and message renders in the client's language and the firm's brand.
- **2. Why.** A client may read French while staff work in English. Clients never see "Expat Ready"; the portal is the firm's (BR-9).
- **3. Where.** Language picker at invitation (AG-15-1); the client changes it in CP-01. Branding settings: AG-01 (AG-15-26, pointer). Every Doer (Mailer, Messenger) and CP-01 read both at send or render time. NEW: `preferredLocale`.
- **4. Engine.** Rules. Doers: **Mailer**, **Messenger**. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client B's invitation, his Nudge and his document request all show Maple's logo and sender, in his language.
  1. **Capture (AG-15-36).** The client's preferred language is set at invitation, defaulting from the contact's `language` carried from AG-02 (D3 AG02-P122). The client can change it in CP-01.
  2. **Render (AG-15-37).** Every client-facing string, the invitation, every nudge, every notification and the document-request labels render in the client's language, independent of the staff's language.
  3. **Missing translation.** Pack content (questionnaire text, pack document names, government step names; SA-1-44, SA1-D2) falls back to English. Firm-written content (templates, firm text) falls back to the firm's default language. Never an empty string (BR-10).
  4. **Release 1 is English only**, with all screen text kept in one place so French switches on later without code changes (AG16-88).
  5. **Languages offered** are the languages the platform supports; there is no firm setting (AG15-D9, R17).
  6. **Brand everywhere (AG-15-28).** The portal UI, the invitation, nudges and notifications carry the firm's logo, colours, display name and sender, in the client's language, with a live preview.
  7. **Portal address.** The firm's ExpatReady web address, for example `maple.expatready.com`, shown read-only (AG01-1). A custom domain is Release 2 (AG-15-27, pointer).
- **6. States.** None.
- **7. Data.** `ClientCustomer.preferredLocale?`; `ClientCorporateCustomer.preferredLocale?`. `FirmBranding` (AG-01): `firm_id`, `logoMediaId`, `accentColor`, `displayName`, `supportContact`, `emailSenderName`, `emailReplyTo`, `customDomain?`, `domainVerifiedAt?` (Release 2), `updatedBy/At`.
- **8. Access.** Branding: `agent/portal:configure-branding` (shared with AG-01).
- **9. Events.** Audit on branding change (AG-01).
- **10. Safety.** No client personal data in template-selection logs (BR-16). For Quebec, French availability is a compliance expectation; exact wording goes to the immigration expert (BR-10; D3).
- **11. Tests.** Given a client sets a test locale (French ships after Release 1, AG16-88), when they next receive a document request, a nudge and a notification, then all three render in that locale; a string with no translation falls back to English for pack content and to the firm default for firm-written content. Given an owner sets logo, colour, display name and sender, then every client surface shows them and no "Expat Ready". AI OFF: identical.
- **12. Edge cases.** A firm with one offered language → every client gets that language; one language and one brand is the plain case, with no code change (v1.16 §1). Clicks: 0.
- **13. Non-goals.** No custom domain in Release 1. No French text in Release 1.
- **14. Mode.** THIN SLICE.

#### AG-15-38 — Access audit and security (also AG-15-39, AG-15-40)   Decision: BR-15, AG1-D18, AG15-D8   Status: Partly built (V1.5 audits client sign-in events)

- **1. Outcome.** The firm can see and prove what each client accessed, and which sessions are open, and can cut off one device.
- **2. Why.** The client is an outside identity touching real case data. The audit makes isolation provable (BR-2, BR-15).
- **3. Where.** Client access log and session list in the Client-Portal panel (AG-15-9). Built: client sign-in events are audited by the sign-in module (`AuthAuditEvent`, `apps/api/src/auth/portal/portal-auth.service.ts`); other audit entries are written by each service through the chain writer (AG-13-40 rule 3) *(changed 16 Nov — D8)*. NEW: the rest.
- **4. Engine.** Rules. Doer: none. No AI step. AI OFF: identical.
- **5. Rules.** Example: Client C opens Client B's access log. He sees logins, uploads and submits, and three sessions. He revokes the old phone's session.
  1. **Audit (AG-15-38).** Client sign-in events (login, refresh, logout, activation) are audited today; extend this to portal data events (view, upload, submit, pay, sign) and to firm access actions (invite, resend, suspend, restore, revoke, force log out, visibility, scope and seat changes).
  2. **Access log (AG-15-39).** A filterable timeline of those events, firm-visible.
  3. **Sessions.** The active sessions (device, IP, last used), each revocable (AG-15-4 rule 4).
  4. **Anomaly (AG-15-40; AG15-D8).** A burst of failed logins on a client's portal account raises one staff `Notification` in AG-16 group 8 "Firm and connections", to the Owner and Admin; in-app and email on by default. It links to the client's access log, where staff can suspend or revoke (AG-15-4). A login from a new location raises nothing: clients live abroad and travel (AG16-42). The burst threshold is a security constant set by the backend lead; there is no firm setting.
- **6. States.** None.
- **7. Data.** `AuditLog` (immutable: actor, target, action, reason where needed); `PortalActivityEvent` (AG-15-29); `ClientPortalSession`.
- **8. Access.** `agent/portal:view-access-log`.
- **9. Events.** The audit entries above.
- **10. Safety.** No client personal data in logs or traces (BR-16). Isolation is enforced on the server and audited (BR-2).
- **11. Tests.** Given a client with three active sessions, when Client C opens the access log, then he sees logins, uploads and submits and the three sessions, and can revoke one. Given a burst of failed logins on Client B's account, then the Owner and Admin get one group 8 notification linking to his access log, and a Case Officer gets none (AG15-D8). Given Client B signs in from a new country, then no notification is raised. Given Client A requests Client B's case by guessing an id, then the server denies it, returns nothing and the attempt is audited (US-7). AI OFF: identical.
- **12. Edge cases.** Access log at scale → paginated, firm-scoped. Clicks: 1 per session revoke.
- **13. Non-goals.** No masking or reveal of client data (AG7-D10).
- **14. Mode.** HARDEN (audit, security).

**Pointers (no card here).**
- *AG-15-26 Portal branding* — logo, colours, display name, support contact and email sender are specified in AG-01 only (AG01-19); the portal address is read-only (AG01-1).
- *AG-15-27 Custom domain* — Release 2 and a plan extra (AG01-14; SA-03 #23). Home: AG-01.

---

# Part C — Rules and tests

## C1 Business rules

- **BR-1 Separate identities, never mixed.** Firm staff and clients are two identity pools. A client token can never reach an `agent/*` endpoint. A firm token can never act as a client. Client endpoints check the client guards and record scope; firm endpoints check `agent/portal:*` and `firm_id`.
- **BR-2 Record-level isolation.** A client reads and writes only rows of their own `clientCustomerId` or `organisationPartyId`. A seat holder is scoped by the `CORPORATE_SEAT` relationship id and sees only in-scope cases. Scope comes from the signed-in client identity, never from an id the client sends. A cross-client request is refused on the server and audited. Today's code scopes corporate rows by `clientCorporateCustomerId` (C6).
- **BR-3 Firm-governed visibility, as an allow-list.** A client sees only what the case's `PortalVisibilityConfig` turns on (AG-15-14). Internal notes, staff workflow, case strategy and other clients are never shown. The default is conservative. The server enforces it on every client read.
- **BR-4 Link integrity.** Activation and reset tokens are single-use. The activation link is valid **7 days**, fixed, with no firm setting (AG15-D4), and can be resent (the Portal invitation template, SA-05). The reset window stays **10 minutes** (existing). A resend invalidates the earlier token only when AG-10's send path accepts it; a refused resend leaves the earlier link valid until its own expiry (AG-15-2). An expired token is refused with one button, "Email me a new link", which sends a fresh 7-day invitation to the email on record and works as a staff Resend (AG-15-2 rule 4; CP1-D14; CP-01 CP-1-6). A used token points to sign in and Forgot password.
- **BR-5 Access lifecycle.** `portalStatus` governs sign-in and nothing else (AG10-D4, AG10-D17(5)): a Suspended or Revoked portal does not stop the no-login links the firm sent (AG-15-4 rule 7). Only `ACTIVE` may sign in. `PENDING_ACTIVATION` cannot sign in until a password is set. Suspended and Revoked cannot sign in. Revoke ends all sessions at once.
- **BR-6 Remove access, keep data.** Suspend and revoke remove access, not data. The client record, documents and history are kept. Deletion is never a side effect of revoke. A client with any history is closed, not deleted (reopenable, searchable); delete is offered only for an empty client or lead (duplicate, spam). A client's data is removed only through an approved "delete my data" request (its own 7-day grace, G-Q1), and never while on legal hold (G-Q5). The rule's owners are AG-05 and AG-07 (AG16-21).
- **BR-7 A work item is completed by the client's action, with one exception.** Completion (uploaded, submitted, paid, signed) comes from the client's action, not from a staff toggle. Staff actions are review verbs: accept, needs replacing, remind. A document request has no withdraw verb; it ends only by Accept or Not needed (AG09-D16(5)). Other items can be withdrawn. Exception: staff may complete an upload or a questionnaire on the client's behalf (AG-15-44). Payments are recorded through AG-06's offline payment. Signatures are never done on behalf; a paper signature is uploaded and marked "signed offline".
- **BR-8 Document replacement.** Marking a document Needs replacing requires a reason and opens a fresh to-do in the client's language. The earlier upload is kept. The client's new upload is added as a part; the earlier upload stays until staff remove it (AG-9-67; AG19-D18).
- **BR-9 The firm's brand everywhere (CP1-D30).** Every client surface — portal, invitation, nudges, notifications — shows the firm's brand in the client's language. No screen, email or message shows "Expat Ready". The one exception is the web address `<firm>.expatready.com` (read-only), until the firm's own domain arrives in Release 2 (AG01-14).
- **BR-10 Client language.** The client's language is independent of the staff's. On a missing translation, pack content (questionnaire text, pack document names, government step names; SA-1-44, SA1-D2) falls back to English, and firm-written content (templates, firm text) falls back to the firm's default language. Never an empty string. For Quebec, French availability is a compliance expectation; exact wording goes to the immigration expert.
- **BR-11 Nudge consent and class.** Nudges about the client's own active retained file are transactional service messages. Hard opt-outs and channel preferences are still honoured. No marketing content goes under the transactional banner. A Nudge lists only items still open (auto-exit).
- **BR-12 Calendar-day stall.** A client is stalled when their oldest open item — every Still needed item plus open payment requests (AG15-D1) — is **7 or more calendar days** old. The 7 is fixed, with no setting (AG16-94; matches AG-02 going-cold). Weekends and closed days count. There is no business-hours awareness. Days are counted in the office's time zone.
- **BR-13 Employer scope is firm-set.** Which of the employer's LMIA files the employer and each seat see is set by the firm. The employer sees no worker milestones. Revoking the company revokes every seat.
- **BR-14 Messaging governance.** One conversation per client, each message tagged to a case or General (CP-1-93; AG-10 BR-14). It exists only when turned on in `PortalVisibilityConfig`. AG-10 owns store and delivery; AG-15 owns enablement and surfacing. A client sees only their own conversation.
- **BR-15 Access audit.** Every firm access action (invite, resend, suspend, restore, revoke, force log out, visibility, scope and seat changes) and every client portal data event (view, upload, submit, pay, sign) writes an immutable `AuditLog` entry: actor, target, action, and reason where needed.
- **BR-16 No personal data in operations.** No client personal data in logs, traces or template-selection logs. Presigned URLs are short-lived. The client sees "Your contact: <full name>, <firm>" with the firm's contact details; a staff member's personal contact details are never shown, and there is no setting (CP1-D16; CP-01 CP-1-28).
- **BR-17 Plan gating.** Advanced portal branding and the custom portal domain (Release 2, AG01-14) are named extras in SA-03's catalogue. Portal nudging (invitation reminder, chases, manual Nudge, stall flag) is on every plan, not an extra (AG16-86). Employer seats are Release 1 and a separate on/off plan extra the owner switches on (AG07-D22 Q49; AG07-D23 (2); SA3-D20). The server enforces the gate. A missing extra shows locked with an upgrade prompt, never a hard error mid-flow (SA3-D16).
- **BR-18 Portal emails use AG-10's one send path.** The invitation, its resend, the invitation reminder and the Nudge go through AG-10's single send path (AG-10 BR-1): consent gate (AG-10-22), Mailer or Messenger, timeline (AG-10-3). AG-15 has no code path that sends on its own and never adds or removes a Cc. All four are system emails: To the person only, never copied (AG-10-89 rule 2; CC-8). The Welcome's portal set-up line is the invitation and needs `agent/portal:invite` (AG-15-1; AG-7-103 field 8). A Nudge over several cases goes as one Nudge per case. An invitation refused by the consent gate leaves the client not invited, with the reason shown.

## C2 States

**Portal access (per client identity).** `portalStatus` is the source of truth for sign-in.

```mermaid
stateDiagram-v2
    [*] --> NoAccess : client exists (AG-7-70), no portal yet
    NoAccess --> Invited : invitation accepted by AG-10's send path (link valid 7 days)
    NoAccess --> NoAccess : send refused by the consent gate
    Invited --> Active : client sets a password (CP-01)
    Invited --> Expired : 7 days passed
    Expired --> Invited : resend
    Active --> Suspended : staff pause (reason)
    Suspended --> Active : staff restore
    Active --> Revoked : staff revoke (all sessions ended)
    Suspended --> Revoked
    Revoked --> Invited : re-invite (new token, consent again)
```

| From | To | Guard / trigger | Side effect |
|---|---|---|---|
| No access | Invited | `agent/portal:invite`; AG-10's send path accepts the email | token and branded email in the client's language; `portalStatus=PENDING_ACTIVATION`; audit. Refused → stays No access, "Invitation not sent: <reason>" |
| Invited | Active | client sets a password (CP-01) | `portalStatus=ACTIVE`; activation recorded; no staff notification, shown on the case (AG07-D20(g)) |
| Invited | Expired | 7 days passed (AG15-D4) | sign-in blocked; the client may press "Email me a new link" (AG-15-2 rule 4; CP1-D14) |
| Expired | Invited | resend: `agent/portal:invite` (AG15-D7), or the client's "Email me a new link" (CP1-D14) | fresh token; earlier one invalidated |
| Revoked | Invited | re-invite: `agent/portal:manage` (AG15-D7) | fresh token; consent asked again |
| Active | Suspended | `agent/portal:manage` (reason) | sign-in blocked; sessions may be ended; data kept; audit |
| Suspended | Active | `agent/portal:manage` | sign-in restored |
| Active / Suspended | Revoked | `agent/portal:manage` | all sessions `isValid=false`; sign-in blocked; record kept; audit |
| (any) | force log out | `agent/portal:manage` | sessions ended; client signs in again |

**Work item.** Each item follows its owner's states: questionnaire — AG-07's seven statuses (C2.12; AG-7-115); document — Needed → Received → Accepted or Needs replacing, plus Not needed (AG-15-57); the document request itself is open until staff Accept the document or mark the line Not needed, and stores only that end (AG-15-18 field 7); signature — sent → viewed → signed, per signer (AG-15-24); payment — issued → viewed → paid (AG-15-23). Completion comes from the client (BR-7), except an upload or questionnaire done on behalf (AG-15-44). Accept and Needs replacing are staff actions (BR-8).

**Employer.** The same access lifecycle at company level, for the primary contact and each seat. Each seat follows it on its own. Revoking the company revokes all seats (BR-13).

**Stall flag.** Derived, not stored: Not stalled ↔ Stalled (AG-15-31).

## C3 Data

Names follow the rebuild's conventions: tenant key `firm_id` (target; today `clientId`). `Note`, `Task`, `Reminder`, `Communication` (AG-10), `Document` (AG-09), `AuditLog`, `Notification` and `NotificationPreference` attach through `(entityType, entityId)` with `entityType` `CLIENT_CUSTOMER`, `CASE` or `CLIENT_WORK_ITEM`; they are not redefined here.

| Entity | Status | Fields and change |
|---|---|---|
| `ClientCustomer` (individual portal identity) | Exists (V1.5) | `clientCustomerId`, `clientId` (→ firm; target `firm_id`), `firstName`, `lastName`, `email`, `phone`, `passwordHash?`, `portalStatus` (`PENDING_ACTIVATION | ACTIVE` today; add `SUSPENDED`, `REVOKED`), `lastPortalLogin?`, `forgotPasswordUniqueId?` / `forgotPasswordSendTime?` (token and time), `officeId?`, `createdAt`. NEW: `preferredLocale?`, `suspendedReason?`, `suspendedAt?`, `suspendedBy?`. `mfaEnabled?` is the client's own choice (AG-15-42). |
| `ClientCorporateCustomer` | Exists (V1-era); replaced by the organisation party (`PartyKind` ORGANISATION) | `clientCorporateCustomerId`, `clientId`, `companyLegalName`, `companyBusinessName?`, `primaryContact{FirstName,LastName,Email,Phone}`, `passwordHash?`, `portalStatus`, `lastPortalLogin?`, token fields, `officeId?`, `createdAt`. NEW while it lives: `preferredLocale?`, suspend fields. |
| `CorporatePortalSeat` | NEW (Release 1); a `CORPORATE_SEAT` party relationship | `id`, `firm_id`, `organisationPartyId` (today: `clientCorporateCustomerId`), `contactName`, `contactEmail`, `portalStatus`, `scopeJson`, token fields, `createdAt` (AG-15-12). |
| `ClientPortalSession` | Exists | `sessionId`, `clientCustomerId?` / `organisationPartyId?` (today: `clientCorporateCustomerId?`), `clientType`, `refreshTokenHash`, `ipAddress`, `userAgent`, `isValid`, `createdAt`. NEW: `lastUsedAt?`. Firm can list and revoke each session. |
| `PortalVisibilityConfig` | NEW | `id`, `firm_id`, `caseId` (plus one firm-default row), `showFirmProducedDocs`, `enableMessaging`, `clientItemsInPortal`, `updatedBy`, `updatedAt`; parked and always on: `showProgress`, `showDocuments`, `showInvoices`, `showAgreements` (R17, AG15-D9). `showSqr` is removed (AG15-D3). Client step names belong to the step (SA-01B), not to this table. The firm-default row holds the firm's default for the portal switch (AG-15-14 rule 12). |
| `ClientWorkItem` | NEW | `id`, `firm_id`, `caseId`, `clientCustomerId?` / `organisationPartyId?` / `seatId?`, `type` (AG-15-18 rule 3), `targetRef` (documentDefId / `QuestionnaireAssignment` id / invoiceId / paymentRequestId / envelopeId), `status` (every type except `DOCUMENT_REQUEST`), `dueAt?`, `requestedBy`, `completedAt?`, `completedByStaffId?`, `completedOnBehalf`, `createdAt`. A `DOCUMENT_REQUEST` item has no status: it adds `firstAskedAt`, `lastAskedAt`, `endedAt?`, `endedBy?` (`accept` \| `not_needed`), and, with no checklist line, `documentTypeId?` or `typedName?` (AG-15-18 field 7). |
| `PortalActivityEvent` | NEW | `id`, `firm_id`, `clientCustomerId?` / `organisationPartyId?` / `seatId?`, `caseId?`, `eventType` (`LOGIN | VIEW_CASE | VIEW_DOCUMENT | SQR_PROGRESS | SQR_SUBMIT | UPLOAD | PAYMENT | MESSAGE`), `meta?`, `occurredAt`. Index `(firm_id, clientCustomerId, occurredAt)`. The portal stream only; "last heard from" is derived (AG-15-29). |
| `FirmBranding` | NEW, owned by AG-01 | `firm_id` (plus optional `officeId` or brand scope), `logoMediaId`, `accentColor`, `displayName`, `supportContact`, `emailSenderName`, `emailReplyTo`, `customDomain?`, `domainVerifiedAt?` (Release 2), `updatedBy/At`. |
| `Case.clientLastUpdateAt` | NEW, on AG-07's case | Timestamp, nullable (AG-15-54). |

**Read from other modules (never written here):** `Case` and its stages and status (AG-07); `QuestionnaireAssignment` (AG-07 C3.20) and the facts store (SA-01B, SA-1B-260); the checklist line `CaseDocument` (AG-07 C3.12) and the document (AG-09); `Invoice`, deposit and trust requests (AG-06); `RetainerAgreement` and `envelope.signed` (AG-05 / Signer); the firm's `language`, `timezone` and branding (AG-01).

## C4 Permissions

There are no `agent/portal:*` keys in code today; all are NEW. Default holders are SA-06's (v3.18:1360–1373). Portal chat is sent with `agent/communication:send-message` (SA-06; CP1-D32); `agent/portal:message` is withdrawn. Default-deny, additive, always inside the caller's `firm_id`.

| Key | Grants | Owner | Admin | CaseMgr | CaseOff | Billing | ReadOnly |
|---|---|---|---|---|---|---|---|
| `agent/portal:list` | See clients' portal status and the engagement list | Y | Y | Y | Y | - | Y |
| `agent/portal:show` | Open a client's Client-Portal panel (access, activity, work items); see the stall flag on a client or case | Y | Y | Y | Y | - | Y |
| `agent/portal:invite` | Invite and resend; also needed for the Welcome's portal set-up line (AG-15-1; AG-7-103 field 8) | Y | Y | Y | Y | - | - |
| `agent/portal:manage` | Suspend, restore, revoke, force log out, revoke one session; re-invite a revoked client (AG15-D7) | Y | Y | Y | - | - | - |
| `agent/portal:configure-visibility` | Edit a case's three switches (portal, messaging, firm-produced documents) and rename client step names in the firm's copy | Y | Y | Y | - | - | - |
| `agent/portal:request-work` | Expose an invoice or payment request; send a non-retainer document for signature and mark it signed offline (AG05-D1(4)). A retainer follows `agent/retainer:*` (AG-05). Document requests use `agent/document:request` (AG09-D6(3)) | Y | Y | Y | Y | - | - |
| `agent/portal:nudge` | Send the Nudge (no stall configuration, AG16-94) | Y | Y | Y | Y | - | - |
| `agent/portal:view-engagement` | The firm-wide stalled list | Y | Y | Y | - | - | - |
| `agent/portal:configure-branding` | Edit branding (shared with AG-01) | Y | Y | - | - | - | - |
| `agent/portal:configure-corporate` | Manage employer scope and seats | Y | Y | - | - | - | - |
| `agent/portal:view-access-log` | See the client access log and active sessions | Y | Y | - | - | - | - |
| `agent/portal:configure-policy` | Set the firm's default for the portal switch on new cases (AG15-D9) | Y | Y | - | - | - | - |

**Enforcement.** Route level (`@RequirePermissions('agent/portal:...')`) and object level (`firm_id` ownership of the client or case). The client side is not governed by these keys; it uses the client guards and record scope (BR-1, BR-2). Plan gating sits on top (BR-17). Keys used from other epics: `agent/document:request` (request documents, AG-9-6) and `agent/document:change-status` (accept, Needs replacing, AG-9-26) (AG09-D6(3)), `agent/retainer:*` (AG-05), `agent/client:edit` (AG-7-87), `agent/sqr:assign` (AG-7-121; QD-17). "Done on behalf of client" needs no new key (AG17-D74).

## C5 Non-functional rules

**Scalability.**
- Settings, client step names, work-item types and branding are data. A firm reshapes the client experience without a deploy.
- One language and one brand is the plain case; more need no code change.
- The client side (sign-in pool, sessions, client endpoints) scales on its own. Nudges and automatic messages run on the queue (Bull). Target: a large firm with thousands of active clients and a fast engagement list.

**Security.**
- Two identity pools, already separate today (C6). Target: rename the tenant key `clientId → firm_id` and add PostgreSQL row-level security, enabled and forced. Until then, app-side scoping and the client guards are the backstop — a known gap.
- Record-level isolation from the signed-in identity, server-side and audited (BR-2). Allow-list visibility (BR-3).
- Client personal data is confidential. Target: field-level encryption on the firm side. Client data is never masked and has no reveal action; every export is audited (AG7-D10). Passport and financial numbers are never put in the content of emails, WhatsApp messages or notifications. No personal data in logs or traces (BR-16). Consent and language are captured and honoured.
- Sign-in hardening: bcrypt password hashes, single-use expiring tokens and hashed session storage exist (V1.5). Client two-step is the client's choice (AG-15-42). NEW: failed-login throttling, anomaly detection (AG-15-38 rule 4), per-session revoke.
- Public endpoints (invitation, activation, reset) are rate-limited and token-gated. No account enumeration: forgot-password returns success whether or not the account exists (keep this).
- Every input on every firm action and client endpoint is checked by schema (class-validator or Zod), never by hand-written if/else chains. Reject early with a clear message in the client's language; never save on failure.

**Performance.**
- The engagement list is computed in the database: grouped, indexed queries and periodically refreshed rollups off the read replica, never per row in app memory (the AG-02 `salesPerformance` anti-pattern).
- Cache in Redis, keyed `(firm_id, filter-hash)`: engagement counts, per-firm portal status totals, stall lists. Evicted by: `client-activated`, `client-login`, `client-uploaded`, `sqr.submitted` (AG-7-115 field 9; replaces v1.16's `client-submitted-sqr`), `invoice-paid`, `agreement-signed`, suspend and revoke, visibility change. Targeted eviction, not a global flush. The list may lag up to 60 seconds; the per-client panel and the access log are always live.
- Indexes: `(firm_id, portalStatus)`, `(firm_id, lastPortalLogin)`, `(firm_id, caseId)` on work items, `(firm_id, clientCustomerId, occurredAt)` on `PortalActivityEvent`, `(entityType, entityId, occurredAt)` on cross-cutting rows. No unbounded fetch: lists, activity logs, work items and access logs are keyset-paginated.
- Nudges, automatic messages and any bulk invite run on the queue, never blocking the request.
- Events are delivered at least once and consumed idempotently: a redelivered `envelope.signed`, `invoice-paid`, upload or submit updates a status once.
- Budgets: read p95 ≤ 300 ms; write p95 ≤ 600 ms.

## C6 What is built today

From v1.16 §12 (audited read-only from V1.5 `client-portal-auth`, `individual-client-portal`, `corporate-client-portal`). ERv2 rows re-checked at backend `182a935a1` on 25 Nov 2026 (BUILD-60).

| Item | Status | Evidence |
|---|---|---|
| Separate client identity and sign-in (service, client token `{id, clientType, clientId}`, guards `ClientJwtAuthGuard`, `ClientJwtRefreshGuard`, `IndividualClientGuard`, `CorporateClientGuard`, `ClientTypeGuard`, session store, bcrypt) | Built (V1.5) | `ClientPortalAuthService`; `ClientPortalSession` |
| Activation and reset tokens | Built (V1.5): activation window five minutes today, 7 days in BR-4; reset 10 minutes | V1.5 client-portal-auth |
| `logout`, `logout-all`, `who-am-i`; enumeration-safe forgot-password; audit of client sign-in events (`AuthAuditEvent`; changed 16 Nov — D8) | Built (V1.5) | V1.5 client-portal-auth |
| Two client types: `ClientCustomer` (login by `email`) and `ClientCorporateCustomer` (login by `primaryContactEmail`); `portalStatus` `PENDING_ACTIVATION`, `ACTIVE` | Built (V1.5); `SUSPENDED`, `REVOKED` NEW | V1.5 models |
| `sendPortalInvitation(id, clientType)` | Built (V1.5), no firm-side caller. Sends by calling `messageService.sendClientPortalSetPasswordMail` directly: no consent gate, no `Communication`, no timeline entry. Writes `portalStatus` and the token before it sends | `Expat V1.5/DevAPI-main/src/client-portal-auth/client-portal-auth.service.ts:642`; send `:668` (individual), `:693` (corporate); status and token `:658–665`; queue `Expat V1.5/DevAPI-main/src/message/message.service.ts:236–251`. Not in ERv2 (searched 25 Oct; none at `eef976e41`, 16 Nov) |
| Client-facing endpoints: profile, cases, case documents, upload (presigned S3, media linking), invoices, retainer agreements, questionnaire save/submit/lock, dependents, employees | Built (V1.5); `@Public()` with client guards and record scope (service-side `user.id` lookups) — app discipline, not database-enforced | V1.5 portal controllers |
| Portal pool remembered idle window (28 days unused) | Built (ERv2) | `apps/api/src/auth/authcore/pool-descriptor.ts:130` is the portal pool (`:107` is the firm pool); the key `platform.session.remembered_idle_days` is seeded 28 at `apps/api/infra/18-platform-setting-seed.sql:240` |
| Client's own two-step (authenticator app and passkey), the client's choice | Built (ERv2) | `apps/api/src/auth/portal/portal-self-mfa.controller.ts` (passkey sign-in options `:161`); passkey enrolment `apps/api/src/auth/portal/portal-account.controller.ts:176` |
| Firm MFA policy for the portal pool | Built but dormant and hidden (AG16-23) | `apps/api/src/auth/mfa-policy/mfa-policy-admin.controller.ts:53-56`; checked at `apps/api/src/auth/portal/portal-auth.service.ts:439-445` |
| Portal login, select-firm, refresh, logout, CSRF | Built (ERv2) | `apps/api/src/auth/portal/portal-auth.controller.ts:145, 175, 234, 308, 433, 469, 483` |
| Password change; other sessions end on a change | Built (ERv2) | `apps/api/src/auth/self-password.controller.ts:56`; `apps/api/src/auth/self-password/self-password.service.ts:283` |
| Language setting (column `ClientUser.locale`) | Built (ERv2) | `apps/api/src/auth/self-locale.controller.ts:183-208` |
| Access token in an httpOnly cookie | Built (ERv2) | `apps/api/src/auth/portal/portal-auth.controller.ts` (login and refresh) |
| `PartyKind` PERSON / ORGANISATION; `CORPORATE_SEAT` relationship | Built (ERv2 model) | `ERv2-sanitized/apps/api/prisma/models/client-spine.prisma` (read from the local copy for v1.3) |
| Firm-side plane: invite, resend, suspend, restore, revoke, force log out endpoints; visibility settings; work items; branding; engagement and Nudge; messaging governance; access log; per-client language | **Absent** | — |
| `agent/portal:*` keys | **Absent** | — |
| Tenant key `firm_id` and row-level security | Built (ERv2) | `firm_id` columns; policies in `apps/api/infra/02-rls-policies.sql`. The V1.5 portal code above used `clientId` app filtering |
| Field-level encryption | **Absent** | — |
| Firm-side screens (mock only) | Frontend fixtures, no backend | `ERv2-frontend` `src/features/portal-management` |
| `portalStatus` | **Absent in ERv2** (V1.5 only); no field of that name exists. `ClientCustomerStatus` is ACTIVE or DISABLED | — |

## C7 Tests that cross cards

1. **The Client E case end to end (A4).** Given C-2026-00012, when Client C sends the Welcome, Client B submits with two gaps on 9 Nov, Client A gets her own link, and Client C nudges on 16 Nov, then: the Welcome carried the set-up line and went To Client B only; two work items exist for the gaps; the flag shows on 16 Nov with no notification; Client B's Nudge lists his and Client D's items and "Client A: 2 items"; Client A's lists her 2 items.
2. **Email-first.** Given a client who never logs in, then every item on Still needed can be completed from the email (link or reply), each completion updates its work item, and the client is not flagged once nothing is open (AG16-92).
3. **Quiet.** Over the whole flow, no staff notification is raised by an activation, an upload, a questionnaire submit or a stall (AG07-D20(g), AG16-94).
4. **Never copied.** Given a case with a copy list, then the invitation, the resend, the invitation reminder and the Nudge each go To the person only (BR-18).
5. **Isolation.** Given Client A signed in, when A requests Client B's case or document by guessing an id, then the server denies it, returns nothing of B's and audits the attempt (US-7).
6. **Plan gate.** Given a firm without the custom-domain extra (Release 2), then the field shows disabled with an upgrade prompt and the server refuses it (US-4).

**User stories of v1.16 and where their tests now live:** US-1 → AG-15-1, AG-15-2 · US-2 → AG-15-18, AG-15-19 · US-3 → AG-15-14 · US-4 → AG-15-36, C7 test 6 · US-5 → AG-15-31, AG-15-32 · US-6 → AG-15-10, AG-15-12 · US-7 → C7 test 5, AG-15-38 · US-8 → AG-15-4 · US-9 → AG-15-18, AG-15-23, AG-15-24 · US-10 → AG-15-36 · US-11 → AG-15-38 · US-12 → AG-15-44.

---

# Part D — Appendix

## D1 Decisions that change this epic

Product-wide rules (apply here as everywhere; home: Agent `00-Overview` → "Product rules every epic follows"): AG16-11, AG16-31, AG16-42, AG16-44, AG16-60, AG16-63, AG16-76, AG16-92. The "AG16" prefix is historical. Full text: `FINAL-SuperAdmin-FR/TEMPLATE-MAP-working_2026-10-10.md`.

**New in v2.4 (the product owner, 15 Dec: "Yes, all"):**

| Decision | What was decided | What it changes here | Where in v2.4 |
|---|---|---|---|
| CP1-D33 (1) (15 Dec; home CP-01, CP-1-103, CP-1-117) | With the portal switched off for a case, the client still gets the Review & sign email. Its link opens only the review and the signing, never the questionnaire. Completes AG15-D6. | Review & sign joins the emails that still go; a test | AG-15-47 rule 2a, test; D3 N5 |

**New in v2.0 (16 Nov):**

| Decision | What was decided | What it changes here | Where in v2.0 |
|---|---|---|---|
| AG15-D1 (16 Nov) | Every open item counts toward the stall flag: every Still needed item (AG-7-120) plus open payment requests (MS-D6); the flag still reads the oldest open item | The stall flag no longer reads a fixed list of work-item types | AG-15-31 rule 1; BR-12; D3 N1, N2 |
| AG15-D2 (16 Nov) | A manual Nudge goes to each person who owes items; a private adult's items show to the main client as a count only | One "Things we still need from you" per person owing | AG-15-32 rule 3; C7 test 1 |
| AG15-D3 (16 Nov) | The "show questionnaire" toggle is dropped; the questionnaire shows once its link is sent; with the portal switch off, staff fill on behalf and no link is sent | `showSqr` removed; one exposure rule | AG-15-14 rule 2; AG-15-47 rule 2; AG-15-18 rule 4; C3; CP-01 CP-1-30 pointer; D3 N4, N5 |
| AG15-D4 (16 Nov) | The portal invitation link lasts 7 days, fixed; no firm setting; a resend gives a fresh 7 days | `inviteTokenTtl` removed | AG-15-1 rule 5; AG-15-2 rule 1; AG-15-14 rule 12; BR-4; C3; C4 (`configure-policy`) |
| AG15-D5 (16 Nov) | The Nudge also lists open payment requests and unpaid invoices, each with its pay link, under "Payments", to the person billed | Payments added to the Nudge; the automatic invoice reminders are unchanged | AG-15-32 rule 2a; D3 N3 closed |
| AG15-D6 (16 Nov) | The portal switch governs the portal only; document requests, signing links, invoices with pay links and the Nudge still go by email with their no-login links; only the questionnaire link is held back | Rule 2 reworded; rule 2a added; the open line in rule 5 closed | AG-15-47 rules 2, 2a, 5; D3 N5 closed |
| AG15-D7 (16 Nov) | Resend, also from Expired, needs `agent/portal:invite`; re-invite from Revoked needs `agent/portal:manage` | Key lines settled; lifecycle row split | AG-15-2 field 8, test; C2; D3 N6 closed |
| AG15-D8 (16 Nov) | Client-account alert: a failed-login burst only, in AG-16 group 8, to the Owner and Admin; "unusual location" dropped; threshold set by the backend lead | Anomaly rule settled | AG-15-38 rule 4, test; D3 N7 closed |
| QD-1 (7 Nov) | The case drives collection; questionnaires per person per filing; one family link per case; each fact kept once | The questionnaire is not "assigned by the firm"; AG-15 holds only the work item that mirrors it; several filings show one tab per person | AG-15-18 rule 4; AG-15-14 rule 11 (AG-15-59); pointer AG-15-22 |
| QD-2 (7 Nov) | AG-08 is retired; the questionnaire's homes are AG-07 Chapter 13 and CP-01 | Every AG-08 reference repointed (AG-8-15 → CP-1-45; concurrent edits → CP-1-111; AG-8-33 → AG-7-115 field 9; `SqrResponse` → SA-01B facts and `QuestionnaireAssignment`; checklist → AG-7-15) | AG-15-18, AG-15-29, AG-15-42 rule 3, C3, C5 |
| QD-5 (7 Nov) | Still needed: every open ask is a to-do on the one case link; reminders list only what is missing; Review & sign by each adult | Every Still needed item is a work item; the Nudge lists every open item | AG-15-18 rule 1; AG-15-32 rule 2 |
| QD-9 (7 Nov) | The questionnaire can be submitted with gaps; a private adult's open items show to the main client as a count only | Gaps are work items; the Nudge shows a private adult as a count | AG-15-18 rule 1; AG-15-31 example; AG-15-32 rule 3 |
| QD-17 (7 Nov) | "Send for review & sign" uses `agent/sqr:assign` | AG-15 adds no questionnaire key; "assign SQR" removed from `agent/portal:request-work` | AG-15-18 rule 4; C4 |
| QD-20 (7 Nov) | Staff, or the main client after a code check, can send another adult their own part; staff can take it back | Another adult answers and signs by their own no-login link; their Nudge goes to that link | AG-15-1 rule 12 (AG-15-50); AG-15-32 rule 3 |
| QD-21 (7 Nov; A6, A7, A10) | A6: a paper-signed form creates no e-sign request; A7: count-only applies to a private adult; A10: AG-15 work-item types are the backend lead's call | Paper-signed forms; type names left to the backend lead | AG-15-18 rules 3, 5 |
| AG07-D29 (14 Nov) | Needed and Not needed belong to the checklist line; Received, Accepted and Needs replacing belong to the document | Where each document word comes from | AG-15-19 rule 3; AG-15-57 fields 3, 7 |
| CP1-D12 (16 Nov) | Client questionnaire links last 30 days, refreshed by every send | Listed for checking; nothing in this epic changes (AG-15 states no questionnaire-link period) | — |
| D8 (E2E audit, 16 Nov) | Audit entries are written by each service through the chain writer; no `@AuditLog` decorator (built stays). | AG-15-38 "Where" and the built-features table name the sign-in module's audit events. | AG-15-38 |
| AG15-D9 (16 Nov) | R17 applied: what staff send is visible; three switches per case; one firm default for the portal switch; no portal policy screen or `PortalAccessPolicy` | Parked fields always on; firm default in Settings section 2; languages are the platform's | AG-15-14 rules 1, 3, 6, 7, 12, 13, Data, Access, Tests; AG-15-23 rule 5; AG-15-54 rule 6; AG-15-36 rule 5; C3; C4 key table; module table |

**New in v2.1 (17 Nov):**

| Decision | What was decided | What it changes here | Where in v2.1 |
|---|---|---|---|
| AG10-D4 (17 Nov; home AG-10-85) | An upload link or pay link works while the firm still wants the thing; a Suspended or Revoked portal does not stop it | BR-5 and AG-15-4 say suspend and revoke stop sign-in only; one test added. The link pages and their texts stay with their homes (AG-9-7, AG-6-15) | AG-15-4 rule 7 and test; BR-5 |
| AG10-D17(5) (17 Nov; extends AG10-D4) | Every no-login link (questionnaire, signing, booking, upload, pay) keeps working when the portal is Suspended or Revoked, each ending by its own rule | Same as above; the list of the five links and their homes is in AG-15-4 rule 7 | AG-15-4 rule 7 |
| AG10-D5(3), AG10-D5(4) (17 Nov; home AG-10) | Portal chat follows the WhatsApp alert and "Waiting on us" rules; what starts and clears "Waiting on us" | One pointer rule in AG-15-34; the permission for a portal message stays open (AG-10 Part D7 item 71) | AG-15-34 rules 6 and 7 |
| AG10-D13(3) (17 Nov; home AG-10-56) | A portal chat message to a client who prefers WhatsApp, window closed, goes in full by email and shows "Delivered by email" | Pointer sentence in AG-15-34 rule 4 | AG-15-34 rule 4 |
| AG10-D15(3) (17 Nov; AG16-93) | The reply token is removed everywhere; a reply is matched by its headers and the case number in the subject | The three "reply token" phrases of AG-15-34 removed | AG-15-34 example, rule 4, test |
| Table B row "… not sent: <reason>" (AG-10 v2.0 knock-ons) | The caller's "not sent" line reads the answer of AG-10-6 rule 3 | AG-15-2 rule 4 points to it; the "Not started" value stays open (AG-10 Part D7 item 7) | AG-15-2 rule 4 |

**New in v2.2 (18 Nov):**

| Decision | What was decided | What it changes here | Where in v2.2 |
|---|---|---|---|
| AG09-D3 (17 Nov; home SA-3-40, AG-9-2) | The storage limit never refuses what comes from the client; the client never sees the firm's plan state | One sentence on the client upload check | AG-15-19 rule 8 |
| AG09-D6(3) (17 Nov; home AG-9-6, AG-9-26) | A document request is one record; its status is derived from the line and the document, never stored; the reject reason stays on the document; request key `agent/document:request`, review key `agent/document:change-status`; `agent/portal:review-upload` withdrawn; `agent/portal:request-work` keeps invoice exposure and e-sign | `ClientWorkItem` drops `rejectReason?` and the stored status for a document request; the two keys replace the two portal keys | AG-15-18 fields 7–8; AG-15-19 fields 7–8; C3; C4 |
| AG09-D16(3) (18 Nov) | "Request all missing" sends one email; a request keeps its first-asked date and gains a last-asked date | `requestedAt` becomes `firstAskedAt`, plus `lastAskedAt`; one pointer rule | AG-15-18 field 7; AG-15-19 rule 9 |
| AG09-D16(5) (18 Nov; lead's ruling L29) | A request ends only by Accept or Not needed; the end is stored (`endedAt?`, `endedBy?`), set once | No withdraw verb on a document request; the end is stored; open means `endedAt` is empty | AG-15-18 rules 9, 12, fields 7, 9, 12; AG-15-19 field 6 and test; AG-15-31 field 12; BR-7; C2; C3 |
| AG09-D16(6) (18 Nov; lead's ruling L31) | A request with no checklist line names a document type or a typed name; the link page shows it | `documentTypeId?` or `typedName?` on the request; one pointer rule | AG-15-18 field 7; AG-15-19 rule 11 |
| AG09-D10 (17 Nov; home AG-9-73) · AG09-D13(5) (18 Nov) | "Can't send this?" on each requested document; its answer shows on the Still needed list; on an any-one line it also offers "Send <alternative> instead" (SA-1B-152) | One pointer rule; the status never changes; no login needed | AG-15-19 rule 10 |
| AG09-D6(7) (17 Nov; home AG-9-26) | The "Sent back" label is for staff; the client's words come from AG-9-26's one list | The client never sees "Sent back" | AG-15-57 rule 6 |
| AG-9-58, AG-9-71 (AG16-21; AG09-D2) | A deleted or moved document leaves the portal on the next read | One pointer rule | AG-15-19 rule 12 |
| AG12-D32(1) (17 Nov; home AG-12-114) | The Invitation reminder goes once, 3 days after the invitation, if the client has not activated, with a fresh 7-day link. The days are set on the Timings screen; the count is fixed at one. | AG-15-32 rule 9 states the number and the link. | AG-15-32 rule 9 |
| AG12-D33; CP1-D12 (17 Nov; home AG-12-114) | The questionnaire chase is the Questionnaire reminder on the Timings screen (5 days, then every 7, up to 4); every reminder renews the 30-day family link. | AG-15-32 rule 9 names the Questionnaire reminder, not AG-12-114, as the chase. | AG-15-32 rule 9 |
| AG12-D34(6) (17 Nov; home SA-05 A.11 #4) | "Portal access paused" is a library starter staff may send; it never sends by itself. | AG-15-4 gains rule 8. | AG-15-4 rule 8 |

**New in v2.3 (25 Nov):**

| Decision | What was decided | What it changes here | Where in v2.3 |
|---|---|---|---|
| CP1-D14 (24 Nov) | An expired invitation shows "Email me a new link"; it sends a fresh 7-day invitation to the email on record, works as a staff Resend, shows as "New invitation sent at the client's request", notifies nobody, is rate-limited; suspended or revoked shows "Please contact <firm>" and sends nothing | The "request a new link" path is defined; one test and one failure test added | AG-15-2 rule 4, fields 3, 6, 8, 9, 10, 11, 13; BR-4; C2 |
| CP1-D15 (24 Nov; completed by CP1-D17(1)) | A closed case stays visible to the client, read-only, under Past cases | One pointer rule | AG-15-14 rule 14 |
| CP1-D16 (24 Nov) | The case shows "Your contact: <full name>, <firm>" with the firm's contact details; staff personal contact details never shown; no setting | "Unless the firm chooses to show them" removed; D3 Q7 closed | AG-15-34 rule 5; BR-16; D3 Q7 |
| CP1-D17(5) (24 Nov; SA1B-D162) | "Ask client to renew" shows as a document marked "Needs replacing" with its reason | One sentence and one test | AG-15-57 rule 4 |
| CP1-D17(7) (24 Nov) | The client home shows "Recent activity" (CP-1-20); "What's new" is gone | One rule | AG-15-54 rule 8 |
| AG13-D14(21) · decision log 11 Oct item 16 (read with CP1-D18(10)) | Each step has a plain client name written by ExpatReady; the firm may rename it in its copy; no expert sign-off | Staff map nothing; `stageLabelMapJson` leaves the data; the key now covers renaming client step names | AG-15-14 rules 1, 4, 5, field 7, 8, tests; C3; C4 |
| AG-9-55 (AG-09 v2.2) | A file that fails the virus check shows the client "Uploaded ✓ — we're checking it", then one email to upload again | The quarantine half of D3 Q13 closes | AG-15-57 rule 6 and test; D3 Q13 |
| BUILD-60 (backend `182a935a1`) | Built-code table re-checked | `pool-descriptor.ts:130` is the portal pool; `portalStatus` is not in ERv2; `firm_id` and RLS exist; built portal pieces listed | AG-15-42 field 3; C6 |

| CP1-D30 (25 Nov; home AG-15 BR-9) | The address `<firm>.expatready.com` is accepted for Release 1; no screen, email or message shows "Expat Ready" except that address, until the firm's own domain (Release 2, AG01-14) | BR-9 reworded; D3 Q11 closed | BR-9; D3 Q11 |
| CP1-D31 (25 Nov; home AG-15-14) | A new case starts with the portal switch on (firm default starts on), messaging on and firm-produced documents off; the firm changes the default, staff change any switch per case | Starting values stated; "default values are open" removed; one test; D3 Q5 closed | AG-15-14 rules 1, 12, tests; D3 Q5 |
| CP1-D32 (25 Nov; home SA-06) | Portal messages are sent with `agent/communication:send-message`; `agent/portal:message` is withdrawn; whether messaging is on for a case stays with `agent/portal:configure-visibility` | AG-15-34 access and rule 7 changed; C4 row removed; AG10-D5(3)(4) row above no longer open (AG-10 Part D7 item 71 closed) | AG-15-34 rules 2, 7, field 8; C4 |

**Carried from v1.16** (every row of v1.16's "Decisions that change this epic" table and its "Applied from" tables; the "Where" column now names v2.0 locations):

| Decision | What was decided | What it changes here | Where in v2.0 |
|---|---|---|---|
| AG16-6 | Business hours and closed days | Superseded here by AG16-94: the stall counts calendar days, with no business-hours setting (v1.16 Q10 closed) | AG-15-31 rule 2; BR-12 |
| AG16-11 | One Automatic messages page, documented in one place only | Automatic nudges, their timing and Send automatically / Ask me first / Off are AG-12 rows | AG-15-32 rule 9 |
| AG16-12 | Where timings live | Nudge timing moves to the AG-12 rows (invitation reminder, document and questionnaire chases) | AG-15-32 rule 9 |
| AG16-17 | Payment account down: money never falls back | Pay page shows "Online payment is temporarily unavailable" plus the firm's offline instructions; owner AG-06 | AG-15-23 rule 8 |
| AG16-19 | No shared ExpatReady WhatsApp number | WhatsApp only through the firm's own connected account, with email fallback | D3 Q8 |
| AG16-21 | Undoing deletes | A deleted document leaves the portal at once; a client with any history is closed, not deleted | AG-15-14 rule 10 (AG-15-53); BR-6 |
| AG16-23 · AG01-3 | Client two-step: no firm "require" switch; the client may turn it on | No firm two-step policy; the client's own choice | AG-15-42 rules 5–6 (AG-15-52); AG-15-14 rule 12 |
| AG16-27 | Government mail: recognise, match, identify, sort, deadline | Referenced only: the reason there is no automatic "update received" line | AG-15-54 field 2 |
| AG16-42 | Quiet by default, plus telling the client | "Last update" date set only by "Tell the client"; no automatic "update received" line | AG-15-14 rule 7; AG-15-54; pointer AG-15-55 |
| AG16-45 | Office time zones | The "Last update" date shows without a time, in the case's office time zone | AG-15-54 rule 4 |
| AG16-55 | Writers' recommended defaults accepted | One trigger for "Last update" (v1.16 Q12 closed) | AG-15-54 rule 7 |
| AG16-56 | When automatic messages send, by what their timer counts | Referenced only (named in the v1.10 change-log range) | D5 |
| AG16-75 | "Remind [client] until they confirm" dropped | The tick is withdrawn from the "Tell the client" pointer | pointer AG-15-55 |
| AG16-82 | One rule for every broken connection | Referenced only (named in the v1.10 change-log range) | D5 |
| AG16-83 | 26 follow-through fixes after the second pass | Carried the AG16-86 and AG16-88 fixes | D5 |
| AG16-86 | Portal nudging is a feature on every plan | Nudging on every plan; separate playbook withdrawn; stall part superseded by AG16-94 | AG-15-32 rules 1, 9; BR-17 |
| AG16-88 | Release 1 is English-first | Portal screens English only, text in one place | AG-15-36 rule 4; tests in AG-15-1, AG-15-36 |
| AG16-90 | Consistency fixes from the 17 Oct audit | Test locale instead of a French email; AG-15-54 gains "Person decides" and "Clicks" | AG-15-1 test; AG-15-36 test; AG-15-54 fields 10, 12 |
| AG16-92 | Email-first: the portal is optional | Portal optional; chat and message asks delivered in full; activation link 7 days and resendable; "Last update" on any channel; "Remind" tick removed. 16 Nov: document requests also go by email with a no-login link (fix 9); the Nudge lists each item with its no-login link (fix 3) | A1; AG-15-19 rule 2; AG-15-32 rule 2; AG-15-34 rule 4; AG-15-54; BR-4 |
| AG16-93 | Client replies without a connected mailbox | Email counts toward "last heard from" only with the mailbox connected | AG-15-29 rule 2; AG-15-31 field 12 |
| AG07-D27 (7) | The firm's open hours drive only the listed internal clocks; case target dates are not a business-hours clock | The stall flag counts calendar days, not business hours (`businessHoursMode` withdrawn) | AG-15-31 |
| AG16-94 | Client stall = oldest open request, any channel; flag only | Fixed 7 calendar days; no settings (`stallThresholdDays`, `businessHoursMode` withdrawn); no pushed notification (`client-stalled` withdrawn); "Invited, not activated" a label; office time zone; "no reply yet". Its list of request types is widened by AG15-D1 | AG-15-29; AG-15-31; BR-12; retired AG-15-33 |
| X-2 | One person record per real person; answers live under the person | A family member's record gives no login by itself. Visibility of family answers now points to CP-01 (fix 5) | AG-15-1 rule 12; pointer AG-15-56 |
| AG07-D1 | One document status list | Client words for the five statuses (AG-15-57); 16 Nov: split by AG07-D29 | AG-15-19 rule 3; AG-15-57 |
| AG07-D8(a) | Several filings in one case | Each filing's progress and requests; one setting set per case. 16 Nov: the questionnaire is one tab per person (fix 6) | AG-15-14 rule 11 (AG-15-59); D3 Q15 |
| AG07-D15 (AG7-D24) | A staff-changed client email moves the login only after a code; AG-15 confirms the wording | Wording written here | AG-15-58; D3 Q14 |
| AG07-D20(g) | A client upload or first portal login raises no staff notification | No notification for upload or activation | AG-15-1 rule 10; AG-15-18 rule 8; AG-15-19 rule 7; C2 |
| AG07-D20(m) | "Keep private from the principal": one tick per adult on the applicant list | Now a CP-01 rule (fix 5) | pointer AG-15-56 |
| AG07-D22 (Q49) | Employer portal seats: Release 1 | Primary contact and seats in Release 1; replaces AG17-D38 for seats | AG-15-12; BR-17 |
| AG07-D22 (Q43, Q79) | The case's principal is the case's client | Now a CP-01 rule (fix 5) | pointer AG-15-56 |
| AG07-D23 (1) | A minor's answers show to both parents on the case; no tick for a minor | Now a CP-01 rule (CP-1-50, CP-1-105) (fix 5) | pointer AG-15-56 |
| AG07-D23 (2) | Employer seats are Release 1 and a separate plan extra | Seats a plan extra | AG-15-12 rule 3; BR-17 |
| AG01-29(1) | Sign-out after 28 days unused stays (built) | Clients sign in again after 28 days unused | AG-15-42 rule 2 (AG-15-43) |
| CC-2, CC-4, CC-5 (25 Oct; narrowed by CC-8) | Every client email of a case goes through the one send path | Invitation, resend and Nudge go through AG-10's send path | AG-15-1 rule 2; AG-15-2 rule 2; AG-15-32 rule 5; BR-18 |
| CC-8 (26 Oct) | Only emails a person writes are copied; system emails have no Cc | Invitation, resend, invitation reminder and Nudge are never copied; the Welcome carries the set-up line | AG-15-1 rules 6–8; AG-15-32 rule 6; BR-18; C7 test 4 |
| AG19-D18 (23 Oct) | Client uploads always add, never replace | A new upload is a part; the earlier one stays until staff remove it | AG-15-19 rule 5; BR-8 |
| AG19-D19 (23 Oct) | An upload to an Accepted document attaches as a part; status unchanged | An upload leaves Accepted unchanged (fix 8) | AG-15-19 rule 6; AG-15-57 field 12 |
| AG19-D10 (22 Oct) | Phone scan on every client upload route | Pointer: Scan with camera | pointer AG-15-20 |
| AG19-D50 (25 Oct; narrows AG19-D49) | The password prompt shows where the client uploads inside ExpatReady | Pointer: the password prompt | pointer AG-15-20 |
| AG05-D1 (25 Oct) | One signing tool for every document; keys | Signing not retainer-only; keys; "signed offline" for any signature item | AG-15-24; AG-15-44 rule 6; C4 |
| AG05-D2 (25 Oct) | Several client signers; "1 of 2 signed" | One work item per signer | AG-15-24 rules 2, 4 |
| MS-D6(3) · MS-D22(1) (25 Oct) | Deposit request with a no-login pay link; no saved-card charging | Pay by the email link; no saved-card charge. 16 Nov: open payment requests count toward the stall flag (AG15-D1) | AG-15-23 rule 2; AG-15-31 rule 1 |
| MS-D6(5) · MS-D21(16) (25 Oct) | Trust receipt and payment receipt; "Send statement" | The portal lists receipts and statements | AG-15-23 rule 4 |
| MS-D24(5) (25 Oct) | The client sees the trust balance per case; full amount only by card | Trust balance line; no part card payment | AG-15-14 rule 6; AG-15-23 rules 3, 5 |
| MS-D11(6) (25 Oct) | Refund by email; credit note as a PDF | Money list and statements show the credit note | AG-15-23 rule 6 |
| MS-D23 (25 Oct) | Receipts have "Cleared" | Pointer only | AG-15-23 rule 7 |
| MS-D16(6) (25 Oct) | A firm-service case shows In progress / Done | No client step names for such a case | AG-15-14 rule 5 |
| AG19-D6 (22 Oct) | A document can hold several files (parts) | A client upload is a part, never a replacement (fix 8) | AG-15-19 rule 5; AG-15-57 field 12 |
| MS-D1 (22 Oct) | A simple trust ledger is Release 1 | Trust request, trust receipts, trust balance; ledger rules AG-06's | AG-15-23 |
| MS-D10 (25 Oct) | A second payment account for "Pay by card" | Nothing in this epic changes (checked 16 Nov) | — |
| MS-D12 (25 Oct) | Close-out when a case ends | Nothing in this epic changes (checked 16 Nov) | — |
| SA1B-D124 (4 Nov; home AG-07, AG-7-45) | One family case, each person on their own programme | One visibility set per case; the questionnaire is one tab per person (fix 6) | AG-15-14 rule 11 |
| AG1-D18 | Clients on several devices; no short idle timeout | Several sessions; 28 days | AG-15-42 rules 1–2 |
| AG1-D16 | One session at a time is for firm staff only | Not for clients | AG-15-42 rule 1 |
| AG1-D17 | *(superseded v1.6 by AG1-D20)* A firm's session policy applied to staff only | History only | D5 |
| AG1-D20 | Session rules are platform-only; a firm has no session setting | No firm session setting; a password change ends other sessions | AG-15-42 rules 2, 4 |
| AG17-D66 (refines AG17-D40) | "Done on behalf of client", individual and corporate, signatures excluded | The on-behalf action and its marking | AG-15-44; BR-7 |
| AG17-D18 | One portal switch per file | The portal switch | AG-15-47; AG-15-10 rule 6 |
| AG17-D49 (withdraws AG17-D21) | The employer's portal shows its LMIA files only | No worker view | AG-15-10 rule 4 |
| AG17-D12 | The worker's portal access is to their own individual case | Worker access | AG-15-10 rule 7 (AG-15-46) |
| AG17-D38 | Release 1: primary contact only *(seats part replaced by AG07-D22 Q49)* | History for seats | AG-15-12 |
| AG17-D74 | "Done on behalf of client" needs no new permission | No new key | AG-15-44 field 8; C4 |
| AG7-D1 · AG-7-70 · AG-7-82 | How a client is created; the panel is embedded in the AG-07 client screen | Panel embedding; client creation pointed to AG-7-70 | AG-15-1 rule 1; AG-15-9 (AG-15-48) |
| AG7-D2 | The client's own screens are in CP-01 | Boundary | Part A single-home table |
| CP1-D6 | One conversation per client, each message tagged to a case or General | Messaging | AG-15-34 rule 1; AG-15-54 rule 3; BR-14 |
| CP1-D7 | No recruitment candidates in the employer portal in Release 1 | No candidates | AG-15-10 rule 5 |
| CP1-D8 | A manual invitation to a Not started client is allowed | Manual invite | AG-15-1 rule 11 (AG-15-49) |
| CP1-D9 | Release 1: only the principal applicant has a portal login | Kept; another adult acts by their own no-login link (fix 4) | AG-15-1 rule 12 (AG-15-50) |
| CP1-D10 | The employer roster shows position counts only after the decision | Counts | AG-15-10 rule 3 (AG-15-51) |
| AG17-D60 | Release 1 / Release 2 wording | Wording | D3 |
| SA3-D10 | Plans switch features; portal nudging on every plan | Plan gating | BR-17 |
| SA3-D16 | A missing feature shows locked with an upgrade prompt | Locked, not hidden | BR-17; AG-15-12 rule 3 |
| SA3-D20 | Employer seats one on/off extra, Release 1 | Seats extra | AG-15-12 rule 3; BR-17 |
| AG01-1 · AG01-14 · AG01-19 | Portal address read-only; custom domain Release 2; branding home AG-01 | Branding pointers | AG-15-36 rule 7; pointers AG-15-26, AG-15-27; BR-9 |

## D2 ID map from v1.16

Every v1.16 ID keeps a home; no ID is renumbered or lost. **Kept**: meaning unchanged, text rewritten. **Changed**: meaning changed by a decision or a decided fix. **Pointer**: the rule lives in another document; AG-15 keeps one line. **Retired**: withdrawn, ID kept. **Merged**: none in this version.

| v1.16 ID | v1.16 subject | Now | Status |
|---|---|---|---|
| AG-15-1 | Invite a client | Card AG-15-1 | Kept |
| AG-15-2 | Resend invitation | Card AG-15-2 | Kept |
| AG-15-3 | Client activates (client app) | Pointer to CP-01 §3.1; effect in AG-15-1 rule 10 | Pointer |
| AG-15-4 | Suspend access | Card AG-15-4 rule 1 | Kept |
| AG-15-5 | Restore | Card AG-15-4 rule 2 | Kept |
| AG-15-6 | Revoke | Card AG-15-4 rule 3 | Kept |
| AG-15-7 | Force log out / revoke a session | Card AG-15-4 rule 4 | Kept |
| AG-15-8 | Re-invite | Card AG-15-2 rule 5 | Kept |
| AG-15-9 | Show access state | Card AG-15-9 | Kept |
| AG-15-10 | Corporate client is an organisation party | Card AG-15-10 rule 1 | Kept |
| AG-15-11 | Corporate scope: LMIA files | Card AG-15-10 rule 2 | Kept |
| AG-15-12 | Corporate seats | Card AG-15-12 | Kept |
| AG-15-13 | Revoking the company revokes seats | Card AG-15-12 rule 4 | Kept |
| AG-15-14 | Per-case visibility settings | Card AG-15-14 (questionnaire toggle dropped) | Changed (AG15-D3) |
| AG-15-15 | Stage → client label | Card AG-15-14 rule 4 | Changed (client step names written by ExpatReady, AG13-D14(21)) |
| AG-15-16 | Live preview | Card AG-15-14 rule 8 | Kept |
| AG-15-17 | Server-enforced visibility | Card AG-15-14 rule 9 | Kept |
| AG-15-18 | Work-item types | Card AG-15-18 (every Still needed item is a work item; no "assign questionnaire") | Changed (fixes 1, 2; QD-5) |
| AG-15-19 | Document request and its statuses | Card AG-15-19 (status sources; email route) | Changed (fixes 7, 9; AG07-D29) |
| AG-15-20 | Client uploads (client app) | Pointer to CP-01 CP-1-97; AG-19-19; AG-9-69 | Pointer |
| AG-15-21 | Review an upload | Card AG-15-19 rule 4 | Kept |
| AG-15-22 | Client fills the questionnaire (client app) | Pointer to AG-07 AG-7-113 – AG-7-115 and CP-01 Chapter 5 (CP-1-103 – CP-1-122); work item in AG-15-18 rule 4 | Pointer (fix 1) |
| AG-15-23 | Payments to make | Card AG-15-23 | Kept |
| AG-15-24 | Documents to sign | Card AG-15-24 | Kept |
| AG-15-25 | Completion updates the work item | Card AG-15-18 rules 7–8 | Kept |
| AG-15-26 | Portal branding | Pointer to AG-01 | Pointer |
| AG-15-27 | Custom domain (Release 2) | Pointer to AG-01 (AG01-14) | Pointer |
| AG-15-28 | Branding on every surface | Card AG-15-36 rule 6 | Kept |
| AG-15-29 | Portal activity stream | Card AG-15-29 | Kept |
| AG-15-30 | Per-client engagement strip | Card AG-15-29 rule 4 | Kept |
| AG-15-31 | Stall flag and firm-wide list | Card AG-15-31 (every open item counts) | Changed (AG15-D1) |
| AG-15-32 | Nudge | Card AG-15-32 (lists every open item; one per person owing) | Changed (fix 3; AG15-D2) |
| AG-15-33 | `client-stalled` notification | Withdrawn 18 Oct (AG16-94) | Retired |
| AG-15-34 | Messaging governance | Card AG-15-34 rule 2 | Kept |
| AG-15-35 | Surface the conversation | Card AG-15-34 rule 3 | Kept |
| AG-15-36 | Capture the client's language | Card AG-15-36 rule 1 | Kept |
| AG-15-37 | Render in the client's language | Card AG-15-36 rules 2–4 | Kept |
| AG-15-38 | Audit client events | Card AG-15-38 rule 1 | Kept |
| AG-15-39 | Access log and sessions | Card AG-15-38 rules 2–3 | Kept |
| AG-15-40 | Anomaly detection | Card AG-15-38 rule 4 | Kept |
| AG-15-41 | Firm portal policy | Card AG-15-14 rule 12: one firm default for the portal switch, no policy screen | Changed (AG15-D4, AG15-D9) |
| AG-15-42 | Several devices | Card AG-15-42 rule 1 | Kept |
| AG-15-43 | No short idle timeout; 28 days | Card AG-15-42 rules 2–3 (AG-8-15 → CP-1-45) | Kept |
| AG-15-44 | Done on behalf of client | Card AG-15-44 | Kept |
| AG-15-45 | Signatures never on behalf | Card AG-15-44 rule 6 | Kept |
| AG-15-46 | Worker portal access | Card AG-15-10 rule 7 | Kept |
| AG-15-47 | Portal switch | Card AG-15-47 (switch off: no questionnaire link) | Changed (AG15-D3) |
| AG-15-48 | Panel embedding | Card AG-15-9 rule 6 | Kept |
| AG-15-49 | Manual invite to a Not started client | Card AG-15-1 rule 11 | Kept |
| AG-15-50 | Principal applicant only (Release 1) | Card AG-15-1 rule 12 (other adults by own link) | Changed (fix 4) |
| AG-15-51 | Employer position counts; no candidates | Card AG-15-10 rules 3, 5 | Kept |
| AG-15-52 | Client two-step is the client's choice | Card AG-15-42 rules 5–6 | Kept |
| AG-15-53 | Deleted documents leave the portal | Card AG-15-14 rule 10 | Kept |
| AG-15-54 | "Last update" date | Card AG-15-54 (rule 7 states the AG16-55 closure) | Kept |
| AG-15-55 | "Tell the client" | Pointer to AG-10-73 | Pointer |
| AG-15-56 | Family members' answers | Pointer to CP-01 CP-1-50, CP-1-105, CP-1-115 | Pointer (fix 5) |
| AG-15-57 | Document status words | Card AG-15-57 (status sources; parts) | Changed (fixes 7, 8; AG07-D29) |
| AG-15-58 | Staff-changed client email | Card AG-15-58 | Kept |
| AG-15-59 | Several filings in one case | Card AG-15-14 rule 11 (questionnaire one tab per person) | Changed (fix 6) |

Totals: 41 Kept · 10 Changed · 0 Merged · 7 Pointer · 1 Retired = 59.

Other v1.16 items: BR-1 – BR-18 keep their numbers (C1; BR-4 and BR-12 changed by AG15-D4 and AG15-D1). US-1 – US-12 map to cards in C7. §9 edge cases are in the cards' field 12. §3.0 boundary is in A1. §11 is C5; §12 is C6. US-9's "the case officer is notified" now reads as AG-15-25 (25 Oct final audit): no case notification (AG-15-18 rule 8). Removed fields: `showSqr` (AG15-D3), `inviteTokenTtl` (AG15-D4); withdrawn earlier: `clientMfaRequired` (v1.8), `stallThresholdDays`, `businessHoursMode` (AG16-94).

## D3 Open questions for the product owner

**Carried from v1.16 §13 (still open):**

- **AG02-P120 — "Created by AG-02 convert" wording (AG02-D2).** v1.16 said a client is "created by AG-02 convert". AG-02 asked to change it to "becomes a client in AG-02". v2.0 points to AG-07's list instead (AG-7-70), so the wording is not restated. Owner: product owner, to confirm the pointer settles it.
- **AG02-P121 — Portal access for a client made by "Convert to client" before signing.** Convert to client can make a client before the retainer is signed (AG02-D2(1)). May such a client be invited before signing? Owner: product owner.
- **AG02-P122 — Portal language and returning inquiries.** AG-02 says the portal takes the client's language from `PartyProfile`, and a returning client's new inquiry (a new lead) never shows in the portal. AG-15-36 rule 1 still says "the contact's language carried from AG-02". Owner: product owner.
- **Q5 — Default visibility.** *Closed 25 Nov — CP1-D31: a new case starts with the portal switch on (the firm default starts on), messaging on and firm-produced documents off; the firm changes the default and staff change any switch per case (AG-15-14 rules 1, 12, 13).*
- **Q7 — Staff identity shown to the client.** *Closed 25 Nov — CP1-D16: the case shows "Your contact: <full name>, <firm>" with the firm's phone and email; the name is the case officer, else the lead representative; a staff member's personal contact details are never shown; no setting (AG-15-34 rule 5; BR-16; CP-01 CP-1-28).*
- **Q8 — Channels for nudges and notifications.** Partly answered: messages go on the client's preferred channel, email or WhatsApp, and WhatsApp works only through the firm's own connected account, else email (AG16-19, AG16-92). SMS is not answered. Owner: product owner.
- **Q11 — "ExpatReady" in the portal address.** *Closed 25 Nov — CP1-D30: the address `<firm>.expatready.com` is accepted for Release 1; BR-9 is reworded to name it as the one exception, until the firm's own domain arrives in Release 2 (AG01-14).*
- **Q13 — Client word for "Not needed".** *Part closed 25 Nov: a file that failed the virus check shows the client "Uploaded ✓ — we're checking it", then one email asking for a new upload; the client never sees "Quarantined" (AG-9-55 rules 1, 3).* Still open: hide "Not needed" requests from the client, or show them greyed as AG-15-57 rule 5 writes? Owner: product owner.
- **Q14 — Staff-changed email details.** AG-15-58 uses 10 minutes, five wrong tries, no automatic expiry of a pending change, and no notice to the old address. Should the old address get a "your sign-in email is being changed" notice? Where do firm messages go while a change is pending? Related: AG-07 D9 Q69 (which record holds the pending address; backend lead). Owner: product owner.
- **Q15 — Several filings: one visibility set per case, or per filing?** May a firm hide one filing from the client (for example a sensitive family member's)? Owner: product owner.
- **Immigration values.** The plain client step names (written by ExpatReady, AG13-D14(21)); the French (Canada) wording of invitation, nudge and consent copy; the no-guarantee posture in client progress text; the default document requests per pathway; whether any progress text implies an outcome. Owner: the immigration expert; the product owner is final.

**New in v2.0 (raised while applying the 16 Nov rulings):**

- **N1 — AG15-D1 says "the firm's stall limit".** AG16-94 fixes the limit at 7 calendar days with no setting. v2.0 applies the fixed 7. Confirm, and correct the log wording if so. Owner: product owner.
- **N2 — Does an unpaid invoice count toward the stall flag?** AG15-D1 says "open payment requests (MS-D6)". v1.16 and AG16-94 counted every payment, including an invoice. v2.0 counts every unpaid payment to make (invoice, deposit request, trust request). Confirm. Owner: product owner.
- **N3 — Does the Nudge list open payments?** *Closed 16 Nov — AG15-D5: yes, under a "Payments" heading, each with its pay link, to the person billed (AG-15-32 rule 2a).* The Nudge lists Still needed items (AG16-92(7); AG15-D2), and Still needed has no payments (AG-7-120). The stall flag counts payments (AG15-D1). So a client stalled only on a payment gets a Nudge with nothing listed. Include payments with their pay links, or not? Owner: product owner.
- **N4 — "The firm's portal switch" in AG15-D3.** AG-15-47 is one switch per case, with a firm default. AG15-D3's example says "Maple turns the portal off". Is this the per-case switch (and its firm default), or a new firm-wide switch? v2.0 applies it to the per-case switch. Owner: product owner.
- **N5 — Portal switch off and the email routes.** *Closed 16 Nov — AG15-D6: the switch governs the portal only; every email with its no-login link still goes, except the questionnaire link (AG-15-47 rule 2a). Review & sign goes too (CP1-D33(1), 15 Dec).* With the switch off, no questionnaire link is sent (AG15-D3). Do document requests, signing links and pay links still go to the client by email (AG16-92), or do staff do every item with nothing sent? Owner: product owner.
- **N6 — Which key resends and re-invites.** *Closed 16 Nov — AG15-D7: resend (also from Expired) `agent/portal:invite`; re-invite from Revoked `agent/portal:manage` (AG-15-2 field 8; C2).* v1.16 §10 gives `agent/portal:invite` "invite / resend"; v1.16's lifecycle table guards resend and re-invite from Expired or Revoked with `agent/portal:manage`. Which one? Owner: product owner / backend lead.
- **N7 — Where the anomaly alert goes.** *Closed 16 Nov — AG15-D8: failed-login burst only; AG-16 group 8, to the Owner and Admin; threshold set by the backend lead (AG-15-38 rule 4).* AG-15-40 raises a `Notification` on a failed-login burst or an unusual location. Which AG-16 notification group holds it, and who receives it, is not stated. Owner: product owner.

**New in v2.2 (raised while applying the AG-09 knock-ons, 18 Nov):**

- **N8 — A lead's document request has no case.** `ClientWorkItem` holds `caseId` for every item (C3). A request for a lead or prospect with no checklist line holds `documentTypeId?` or `typedName?` (AG09-D16(6)) and has no case. Is `caseId` optional for a `DOCUMENT_REQUEST`, or does the request sit on the person only? Owner: backend lead (AG-09 BUILD-38).

**Dependency (owned elsewhere):** work-item type names for a missing answer, a sent-back question and a Review & sign — AG-07 D9 Q149 (backend lead).

**Closed questions from v1.16 §13:**

| v1.16 item | Closed by |
|---|---|
| Q1 Corporate seats in Release 1 | AG17-D38, then AG07-D22 Q49: seats are Release 1 |
| Q2 Custom domain in Release 1 | AG01-14: Release 2; address read-only (AG01-1) |
| Q3 Client two-step | AG01-3, AG16-23: optional, off by default, never forced |
| Q4 Auto-nudge playbooks | AG16-86: Release 1 on every plan, as AG-12 rows; manual Nudge ships |
| Q6 Stall threshold defaults | AG16-94: fixed 7 calendar days |
| Q9 Who may use "Done on behalf of client" | AG17-D74: no new permission |
| Q10 Business hours for the stall flag | AG16-94: calendar days; `businessHoursMode` dropped |
| Q12 What sets "Last update" | AG16-55: "Tell the client" only |
| Q16 Who may tick "Keep private" | AG07-D20(m); now CP-01's and AG-07's |
| Q17 Employer seats a plan extra | AG07-D23 (2): yes |
| Q18 A child's answers and the tick | AG07-D23 (1): both parents; no tick for a minor |
| Q19 Nudge over two cases or none | Resolved 25 Oct: one per case; never copied (CC-8) |
| Q20 Invitation reminder copied | Resolved 25 Oct: never copied |
| Q21 Invitation refused by the send path | Resolved 25 Oct: stays not invited, reason shown |
| Q22 Who may send the Welcome's invitation | Resolved 25 Oct: needs `agent/portal:invite` |
| Q23 Trust balance and the Money tick | Closed 25 Oct (MS-D24(5)): follows the tick |

## D4 Knock-ons to other documents (applied 16 Nov on the product owner's go-ahead, except where marked)

- **CP-01 v0.14.** *Applied in place 16 Nov:* CP-1-30 pointer for AG15-D3, a decisions-table row and a change-log sentence. *Applied later 16 Nov:* CP-1-114 → AG-15-18; the other "AG-15 §" citations → v2.0 card IDs; CP-1-116 pointer for AG15-D5.
- **AG-07 v3.14.** The knock-on row for AG-15 (`ClientWorkItem` per assignment; the lifecycle line reads C2.12; status `Pending`, about line 7413) is applied in AG-15 v2.0 (AG-15-18 rule 4; C2) → *applied later 16 Nov: marked Applied.* AG15-D3: with the portal switch off, no family link is sent, so the Welcome (AG-7-103 rule 6) and **Send** (AG-7-114 rule 1) must not carry or send it; AG-7-114 should say so. *Applied later 16 Nov* (AG-7-103 rule 6, AG-7-114 rule 1; AG15-D5 pointer in AG-7-120 rule 4; eleven citations repointed).
- **AG07-ME1 mini-epic.** Five "AG-15 §3.x" citations → card IDs. *Cleared by regenerating the mini-epics from AG-07.*
- **AG-17 v0.15.** One "AG-15 §3.x" citation → card ID. *Applied later 16 Nov.* AG-01 v1.29: one "AG-15 §9" citation removed.
- **SA-06 v3.18** (lines 1362, 1369, 1370). `agent/portal:configure-policy` "(TTL, MFA, locales, defaults)" → "(offered languages, default visibility)" (AG15-D4, AG16-23). `agent/portal:request-work` drops "assign SQR" (QD-17, fix 1). `agent/portal:review-upload` "reject-with-reason" → "Needs replacing with a reason" (AG07-D1). *Applied later 16 Nov, with `agent/portal:manage` gaining "re-invite a revoked client" (AG15-D7).*
- **SA-05.** A.11 #3 "Things we still need from you": one message per person who owes items; a private adult as a count only (AG15-D2). *Applied later 16 Nov, with the Payments section (AG15-D5).*
- **AG-16 v1.26.** §3.3 group 8 gains "client portal: repeated failed logins" (AG15-D8). *Applied later 16 Nov.* **AG-10 v2.1:** decisions-table row for AG15-D5 (nothing changes); AG-10 v2.1 keeps the same card IDs as v2.0. *Applied later 16 Nov to v1.28; v2.1 cited from 17 Nov.*
- **Decision log.** AG15-D1 wording "the firm's stall limit" (D3 N1). *Corrected 16 Nov.*
- **COMPLEXITY-REGISTER (12 Oct), line 1523.** Lists six per-case toggles including the questionnaire; now five plus the portal switch (AG15-D3). Historical register; note only (not changed).
- **Product Guide.** `placement.json`: AG-15 rows with the statuses of D2 (7 pointers, 1 retired).

## D5 History

| Version | Date | Change | Decisions |
|---|---|---|---|
| 2.4 | 2026-12-15 | **CP1-D33 (1) applied (the product owner, 15 Dec: "Yes, all", the small points answered as one list; home CP-01); targeted edit only; v2.3 moved to `_archive/`.** AG-15-47 rule 2a and a test: with the portal switch off, Review & sign still goes, and its link opens only the review and the signing. Heading, D1 row, a note on the closed D3 N5. No card added or withdrawn. AG-15-14 rule 2 points to that exception. | CP1-D33 |
| 2.3 | 2026-11-25 | **CP-01 review knock-ons (CP1-D13 – CP1-D23; the product owner, 24–25 Nov).** (1) **CP1-D14:** AG-15-2 rule 4 and BR-4 define the client's "Email me a new link" (screen CP-1-6); tests added; "No automatic resend" stays true because this is the client's own request. (2) **Client step names:** AG-15-14 rules 1, 4, 5 and fields 7, 8 now say each step has a plain client name written by ExpatReady (AG13-D14(21)) that the firm may rename; `stageLabelMapJson` is removed from the data (C3). (3) **CP1-D15:** AG-15-14 rule 14 points to Past cases (CP-1-130). (4) **CP1-D16:** BR-16 and AG-15-34 rule 5 lose "unless the firm chooses"; D3 Q7 closed. (5) **CP1-D17(5):** AG-15-57 rule 4 covers "Ask client to renew". (6) **CP1-D17(7):** AG-15-54 rule 8 adds "Recent activity". (7) **AG-15-57 rule 2 aligned to AG-15-44 rule 3:** a document staff mark received for the client reads "received by your case officer on <date> ✓" (it was "Received"). (8) **D3 Q13:** the quarantine half closed by AG-9-55; "Not needed" visibility stays open. (9) **C6 and AG-15-42:** `pool-descriptor.ts:130` is the portal pool (`:107` the firm pool); no `portalStatus` in ERv2; `firm_id` and RLS exist; the frontend mock `src/features/portal-management`; rows for the built login, select-firm, refresh, logout, CSRF, the client's own two-step with passkeys, dormant firm MFA policy, password change, language and httpOnly cookie. Same day, after the CP-01 review: AG-15-1 edge case — a not-activated client gets the wrong-password message (CP-1-5 rules 5–6), so no message reveals whether an email has an account. Later 25 Nov: CP1-D30 – CP1-D32 — BR-9 names `<firm>.expatready.com` as the one place "Expat Ready" appears until the firm's own domain (Release 2); AG-15-14 states the starting values of the three switches (portal on, messaging on, firm-produced documents off); AG-15-34 sends with `agent/communication:send-message` and `agent/portal:message` is withdrawn from C4; D3 Q5 and Q11 closed. | CP1-D14 · CP1-D15 · CP1-D16 · CP1-D17(5)(7) · AG13-D14(21) · BUILD-60 |
| 2.2 (second pass) | 2026-11-18 | **AG-12 knock-ons applied (AG12-D31 – AG12-D42; the product owner, 17–18 Nov).** (1) **AG-15-32 rule 9 (AG12-D32(1), AG12-D33, CP1-D12):** the Invitation reminder is sent once, 3 days after the invitation, with a fresh 7-day link; the questionnaire chase is the Questionnaire reminder on the Timings screen. (2) **AG-15-4 rule 8 (AG12-D34(6)):** "Portal access paused" is a library starter staff may send. | AG12-D32 · AG12-D33 · AG12-D34(6) |
| 2.2 | 2026-11-18 | **AG-09 knock-ons applied (the product owner, 17–18 Nov; knock-on rows K9, K15, K35, N21, N22, N24, Q4, Q21, Q25, Q26).** (1) **Client upload (AG09-D3):** one sentence in AG-15-19 rule 8: the storage limit never refuses a client's upload. (2) **One request record (AG09-D6(3), AG09-D16(3)(5)(6)):** a `DOCUMENT_REQUEST` item stores no status and no reject reason; it stores `firstAskedAt`, `lastAskedAt`, and its end (`endedAt?`, `endedBy?`); with no checklist line it holds `documentTypeId?` or `typedName?`. No withdraw verb on a document request (AG-15-18 rules 9, 12; BR-7; AG-15-31). (3) **Keys:** `agent/document:request` and `agent/document:change-status` replace `agent/portal:review-upload` (row removed from C4) and the document part of `agent/portal:request-work`. (4) **Pointers in AG-15-19:** Request all missing, "Can't send this?" (with "Send <alternative> instead"), a request with no line, a deleted or moved document. (5) **AG-15-57:** the client never sees "Sent back". New open question N8. Rows added to D1. No requirement ID changed or added. | AG09-D2 · AG09-D3 · AG09-D6 · AG09-D10 · AG09-D13 · AG09-D16 |
| 2.1 | 2026-11-17 | **AG-10 v2.1 knock-ons applied (the product owner, 17 Nov).** (1) **AG10-D4, AG10-D17(5):** BR-5 and a new rule 7 in AG-15-4 say suspend and revoke stop sign-in only; every no-login link keeps working; one test added. (2) **Portal chat (AG10-D5(3)(4), AG10-D13(3)):** AG-15-34 gains a pointer rule that portal chat follows the WhatsApp alert and "Waiting on us" rules, the "Delivered by email" line, and a pointer to the open permission (AG-10 Part D7 item 71). (3) **Reply token (AG10-D15(3)):** removed from AG-15-34. (4) **"Invitation not sent: <reason>"** (AG-15-2 rule 4) reads the answer of AG-10-6 rule 3 (AG-10 Part D7 item 7 open). (5) The D4 citation of AG-10 now names v2.1. Rows added to D1. No requirement ID changed or added. | AG10-D4 · AG10-D5 · AG10-D13 · AG10-D15 · AG10-D17 |
| 2.0 | 2026-11-16 | **Rewritten in X-1 form (product owner's instruction, 16 Nov).** Start here, 23 build cards, rules and tests, appendix. Applied: the eleven decided fixes of the 16 Nov check (questionnaire per person per filing, mirrored by a work item; every Still needed item is a work item; the Nudge lists every open item; another adult acts by their own link; family visibility is CP-01's; one questionnaire tab per person across filings; status sources per AG07-D29; parts per AG19-D6 / AG19-D19; document requests by email; AG-08 references repointed; decision rows added) and AG15-D1 – AG15-D4. `showSqr` and `inviteTokenTtl` removed. D2: 41 Kept, 10 Changed, 0 Merged, 7 Pointer, 1 Retired. No ID renumbered; no ID added. v1.16 archived. CP-01 v0.14 edited in place (CP-1-30 pointer). Seven new open questions (D3 N1 – N7). In place, later 16 Nov: AG15-D5 applied — the Nudge also lists open payments with their pay links, to the person billed (AG-15-32 rule 2a, test, D1 row); D3 N3 closed. AG15-D6 applied — the portal switch governs the portal only; emails with no-login links still go, except the questionnaire link (AG-15-47 rules 2, 2a, 5, test, D1 row); D3 N5 closed. AG15-D7 applied — resend needs `agent/portal:invite`, re-invite from Revoked needs `agent/portal:manage` (AG-15-2 field 8, test; C2 lifecycle rows; D1 row); D3 N6 closed. AG15-D8 applied — the client-account alert is a failed-login burst only, in AG-16 group 8 to the Owner and Admin (AG-15-38 rule 4, test, D1 row); D3 N7 closed. Knock-ons of D4 applied in AG-07, CP-01, SA-06, SA-05, AG-16, AG-10, AG-17 and AG-01 (all in place); D4 marked. In place, later 16 Nov: header marks v2.0 as the build source (approved by the product owner); the D3 questions carried from v1.16 stay open. In place, later 16 Nov: D8 (E2E audit; the product owner: "A") applied — AG-15-38 "Where" and the built-features table name `AuthAuditEvent` in place of the `@AuditLog` decorator; row added to D1. In place, later 16 Nov: AG15-D9 (the product owner: "A") applied — R17 with AG15-D3: what staff send is visible; three switches per case (portal, messaging, firm-produced documents); one firm default for the portal switch in Settings section 2; no portal policy screen and no `PortalAccessPolicy`; AG-15-14, AG-15-23, AG-15-54, AG-15-36, data and key tables; row added to D1. | AG15-D1 · AG15-D2 · AG15-D3 · AG15-D4 · AG15-D5 · AG15-D6 · AG15-D7 · AG15-D8 · QD-1 · QD-2 · QD-5 · QD-9 · QD-17 · QD-20 · QD-21 · AG07-D29 · AG19-D6 · AG19-D19 · AG16-92 · CP1-D12 · D8 · AG15-D9 · R17 |

**v1.x history, carried as written in v1.16** (struck text kept; not a build instruction):

| Version | Date | Change | Decisions |
|---|---|---|---|
| 1.16 | 2026-11-16 | **Decision citations audit (16 Nov; product owner's instruction).** Rows added to "Decisions that change this epic" for decisions the log lists for AG-15 that the text did not cite: three already in the text (AG19-D6, MS-D1, SA1B-D124) and two that change nothing here (MS-D10, MS-D12). 5 rows added (3 A, 2 D); 0 changes applied. No requirement ID, rule or value changed. | AG19-D6 · MS-D1 · MS-D10 · MS-D12 · SA1B-D124 |
| 1.15 | 2026-10-27 | **CC-8 applied (the product owner, 26 Oct; homes AG-10 v1.26 AG-10-89, AG-07 v3.11 AG-7-103): only emails a person writes are copied.** The portal invitation, its resend and the invitation reminder stay never copied. **Withdrawn (struck, text kept):** the rule "when the Welcome has Cc recipients, the set-up line is left out and the portal invitation goes as its own email" (§3.1, AG-15-1, BR-18, US-1, §10); the Welcome never has Cc, so its portal set-up line returns on every first-case Welcome and still needs `agent/portal:invite` (AG-7-103 field 8). The Nudge "is copied when it chases a document, questionnaire or payment request of a case" is withdrawn: the Nudge is a system email, To the client only, whatever it chases (§3.6, AG-15-32, BR-18, US-5 tests, §9; the bouncing-Cc edge case withdrawn). Notes added to §13 Q19 and Q22. Row added to "Decisions that change this epic". No requirement ID changed. | CC-8 |
| 25 Oct (final check) | 2026-10-25 | **25 Oct (final check): verification fixes.** Open question 23 settled: the trust balance line follows the "Money & documents to sign" tick, no new setting (MS-D24(5); §3.3, AG-15-23). AG-15-23: how refunds and credit notes show to the client (MS-D11(6)); "Cleared" points to AG-06 (MS-D23(3)). Decision-table rows MS-D11 and MS-D23 added. | MS-D11(6), MS-D23, MS-D24(5) |
| 25 Oct (later): MS-D24 and writer follow-ups | 2026-10-25 | **MS-D24(5) and triage item 14 applied (the product owner, 25 Oct); targeted edits only.** AG-15-23 and §3.3: the client sees the trust balance per case (screen CP-1-101, rule home AG-06); online card payment is the full amount only (CP-1-102). The earlier "Open: trust balance in the portal" is settled. New §13 item 23 asks whether the Money tick controls the trust balance line. Row added to "Decisions that change this epic". | MS-D24 |
| 25 Oct (money slice + AG-05 review) | 2026-10-25 | **Money-slice and AG-05 decisions that touch AG-15 applied (the product owner, 25 Oct); targeted edits only.** (1) **MS-D6(3), MS-D22(1), AG16-92:** the client pays a deposit request, a trust request or an invoice by the no-login pay link in the email (or from the same portal item, which opens the same link); no saved-card charging; AG-15-23, §3.4. (2) **MS-D6(5), MS-D21(16):** the portal lists the client's receipts (two kinds) and the statements the firm sent (AG-15-23). (3) **AG05-D1, AG05-D2:** any document can be sent for signature; the signing item is one work item per client signer, "N of M signed" shows on the case; one public signing page for the email link and the portal to-do (CP1-D4); keys follow AG05-D1(4); "signed offline" for any signature item (AG-15-18, AG-15-24, AG-15-45, §10, §7 `ClientWorkItem`, US-9). (4) **MS-D16(6):** a firm-service case shows the client "In progress" or "Done" (§3.3). Open: whether the client sees a trust balance in the portal (CP-01 open question 15). Rows added to "Decisions that change this epic". | AG05-D1 · AG05-D2 · MS-D6 · MS-D16(6) · MS-D21(16) · MS-D22(1) |
| 1.14 | 2026-10-25 | **AG-19 pointers added (the product owner, 25 Oct: "yes"; homes AG-19 AG-19-19 and AG-09 AG-9-69).** AG-15 does not describe the client's upload screen; that screen is CP-01's (§3.5, CP-1-97). So the two one-line pointers go where AG-15 mentions the client's upload: §3.4 "Document request" and AG-15-20. (1) Phone scan: the client's upload offers **Scan with camera** (AG19-D10; AG-19-19). (2) Password prompt: before upload, a password-protected PDF triggers the prompt (AG19-D50; AG-9-69). Two rows added to "Decisions that change this epic". No requirement ID changed. | AG19-D10 · AG19-D50 |
| 1.13 | 2026-10-25 | **Knock-ons from the duplicates / copy-on-emails work (the product owner, 25 Oct; homes AG-10 v1.22, AG-07 v3.8).** **Changed:** AG-15-1, AG-15-2 and §3.1 (how it works, data flow): the portal invitation and its resend go through AG-10's single send path (BR-1: consent gate AG-10-22, logged on the timeline AG-10-3) and are never copied to the case's copy list (AG-10-89 rule 2); the built `sendPortalInvitation` stays the service name and hands the email to that path instead of queuing it directly (§12, file:line). AG-15-1 and §3.1: the Welcome carries the portal set-up line only when it has no Cc; with Cc the invitation goes as its own email, To the client only (AG-7-103 rule 6). AG-15-32 and §3.6: the one-click Nudge goes through the same path; a Nudge about a document, questionnaire or payment request on a case is copied (AG-10-89 rule 1), a Nudge about a signature is a signing reminder and is not (rule 2). **Added:** BR-18; tests in US-1, US-5 and §9. **Open questions added:** 19 – 22. 25 Oct mop-up: open questions 19 – 22 closed "Resolved (25 Oct)" and applied — (Q19) a Nudge over requests on several cases sends one Nudge per case, each copied by that case's list; a Nudge with no case goes To the client only (AG-15-32, §3.6, BR-18, US-5); (Q20) the Invitation reminder is never copied (AG-10-89 rule 2; AG-15-32, §3.6, BR-18, US-5); (Q21) a send refused by the consent gate leaves the client not invited, with the reason shown (AG-15-1, §3.1, BR-18, lifecycle table, US-1, §9, §12); (Q22) the Welcome's portal set-up line or separate invitation needs `agent/portal:invite` (AG-15-1, §3.1, §10, US-1~~; AG-7-103 field 8 does not yet say so~~). Pre-existing conflicts fixed: §3.1 data flow (`client-activated-portal`), §3.4 data flow and US-2 (`client-uploaded-document`) struck under AG07-D20(g) / AG-7-39; "short TTL" in §3.1, AG-15-1 and US-1 replaced by BR-4's 7 days. 25 Oct: Resolved (25 Oct) — follows AG07-D6 / AG-7-39 — `client-submitted-sqr` struck from the §3.4 data flow and AG-15-25 excepts a questionnaire submit (shown on the case, timeline and queue colour, not notified). 25 Oct: refused resend — AG-15-2, BR-4 and §9: if the consent gate refuses a resend, the earlier link works until its own 7-day expiry, the status is unchanged and staff see the reason. 25 Oct final audit: §3.4 data flow and AG-15-25 — `invoice-paid` is the AG-16 §3.3 group 7 (Payments) notice and `agreement-signed` is governed by AG-16 / AG-02 (group still open, AG-16 §13 AG02-P101); neither is a case notification (AG-7-39 rule 1). Stale "knock-on for AG-07" removed from AG-15-1 and §13 Q22 (AG-07 v3.8 AG-7-103 field 8 already requires `agent/portal:invite`). Missing-translation carve-out in §3.8, AG-15-37, BR-10, US, §9 and §12 (pack content → English, firm-written → firm default; AG-08 v1.13 BR-12). Source pins updated to AG-10 v1.22, AG-07 v3.8. | CC-2 · CC-4 · CC-5 · AG-7-103 rule 6 (fix pass G1) |
| 1.12 | 2026-10-23 | **AG-19 decisions D18 and D19 (the product owner, 23 Oct; home AG-09 v1.16), wording only.** BR-8, US (review upload), §9 edge cases "Needs replacing" and "on behalf, then the client uploads": a client upload is added as a part of the document and never replaces a file; the earlier upload stays until staff remove it (AG-9-67); an upload to an Accepted document leaves it Accepted and nothing is re-checked (AG19-D19). Before: "retained (versioned)", "held for review like any re-upload". The "Scan with camera" pointer (AG19-D10) is still pending. | AG19-D18 · AG19-D19 |
| 1.11 | 2026-10-18 | *18 Oct (later): AG01-29(1) applied — client portal sessions end after 28 days unused, not never: AG1-D18, AG1-D20, AG-15-43, §9 edge case.* AG-07 review and the people model (the product owner, 18 Oct). **Added:** AG-15-56 (pointer, X-2: the principal sees family members' answers on shared cases; minors always; an adult can be kept private; a family member's record gives no login by itself) · AG-15-57 (client-facing words for the five document statuses; AG-09 owns the list) with build card · AG-15-58 (a staff-changed client email moves the portal login only after the client confirms a code; wording written here) with build card · AG-15-59 (one case with several filings: the client sees each filing's progress and requests). **Changed:** AG-15-19, AG-15-21, §3.4 document request line, "Re-request with reason", BR-7, BR-8, lifecycle line, US test, edge case and permission text now use the five AG-09 statuses (Needed, Received, Accepted, Needs replacing, Not needed) instead of requested / under-review / rejected · AG-15-50 and §3.1 (a family member's record gives no login by itself). **Open questions added:** 13 – 16. *18 Oct (later): consistency fixes after expert review — AG07-D12, SA6-D5: persona "Case Officer / Paralegal" renamed "Case Officer".* *18 Oct (final): AG07-D17 – D21 applied — AG07-D20(g) (a client upload or first portal login raises no staff notification; it shows on the case and in the "Review document" task: AG-15-25, §3.4 two-sides-one-wire text, lifecycle table), AG07-D20(m) (keep-private tick, one per adult on the applicant list; open question 16 closed). AG-15-58 code values checked: the 10-minute window already matches BR-4, so nothing changed.* *18 Oct (final): AG07-D22 applied — Q49 (employer portal seats are Release 1: §3.2, AG-15-12, BR-13, BR-17, §11, lifecycle line, `CorporatePortalSeat`, US-6 test, §13 Q1; open question 17 added), Q43 and Q79 (AG-15-56; open question 18 added).* *18 Oct (final): AG07-D23 applied — (1) a minor's answers show to both parents on the case, in each parent's portal (AG-15-56; open question 18 closed); (2) employer seats are Release 1 and a separate plan extra (AG-15-12, BR-17, §11; open question 17 closed; "when built" dropped).* *18 Oct (later): check fix — `pool-descriptor.ts` lines corrected to `:103, 125` (AG1-D20, AG-15-43).* | X-2, AG07-D1, AG07-D8(a), AG07-D15 (AG7-D24), AG07-D20(g), AG07-D20(m), AG07-D22, AG07-D23 |
| 1.10 | 2026-10-17 | *Same-day fixes (17 Oct): AG16-83 – AG16-88 — portal nudging on every plan, not a sold extra (AG16-86: AG-15-32, SA3-D10 row, BR-17, §11, Q4 closed); Release 1 portal screens English only, translation-ready (AG16-88: AG-15-37, test); legal French left as written and listed for the product owner.* Second pass (the product owner, 17 Oct). **Open question 12 closed** with the writer's recommended default: "Last update" has one trigger, a "Tell the client" send; sharing a letter to the portal or changing the progress label does not set it. No requirement text changes (AG-15-54 already says this). No other decision AG16-56 – AG16-82 names this file. *Same-day fixes (18 Oct): AG16-90 — activation-email test uses a test locale instead of a French email (AG16-88); card AG-15-54 gains "Person decides:" and "Clicks:".* *Same-day fixes (18 Oct): AG16-92 — email-first, the portal is optional. **Purpose line** (§2) states that the portal is optional and email reaches every client; **§3.7 and AG-15-18:** pointer to AG-10-16 (a staff chat message or message ask is delivered in full on the client's preferred channel); **BR-4 and the lifecycle diagram:** activation link valid 7 days, re-sendable, as the Portal invitation template (S8; reset window unchanged); **AG-15-55:** the "Remind [client]" tick removed (AG16-75, M2); **AG-15-54 and its card:** "Last update" is set on a successful "Tell the client" send on any channel, whatever the client's portal status, and a failed send sets nothing (M3). The stall flag (§3.6) is not changed here. Decision row added; no version bump.* *Same-day fixes (18 Oct): AG16-94 — a client is stalled when their oldest open request is 7 or more calendar days old, on any channel; flag only, no pushed notification, no settings. **§3.6** (how it works, anti-stall instrument, business-hours bullet withdrawn, key screens, data flow), **AG-15-29, AG-15-31** (new build card), **AG-15-33 withdrawn** (`client-stalled`), **BR-12** (calendar days, fixed 7), **`PortalActivityEvent`** (portal stream kept; "last heard from" is derived from other modules), **`PortalAccessPolicy`** (`stallThresholdDays` and `businessHoursMode` struck), `agent/portal:nudge` description, **US-5** tests, edge case, §12 summary lines, purpose and persona lines; **Q6 and Q10 closed**. Supersedes the stall part of AG16-86(4).* *18 Oct: new section 'Decisions that change this epic' (index of AG16 decisions; no requirement changed).* *18 Oct: AG-15-31 — the 7 calendar days are counted in the office's time zone; with no client action on record the card shows "no reply yet" (AG16-94).* | AG16-55, AG16-90, AG16-92, AG16-94 |
| 1.9 | 2026-10-17 | AG-16 review round 2 (AG16-42, the product owner, 17 Oct). **Added:** AG-15-54 — the client sees a **"Last update" date** on their case; it is set when the firm sends a "Tell the client" message and by nothing that arrives from the government; with a build card (new section "Build cards" at the end of §4). AG-15-55 — pointer: "Tell the client" (pre-filled from the letter library, optional "Remind [client] until they confirm") is specified in AG-10-73 and its wording in SA-05; this module adds no control for it. **Stated:** the portal shows **no automatic "update received from IRCC" line** and sends no automatic message on a decision or refusal (it could create chasing before the firm has looked). §3.3 gets one bullet. New: §13 Q12. **Open questions closed:** none. | AG16-42 (AG16-44, AG16-31) |
| 1.8 | 2026-10-14 | AG-16 review decisions (the product owner, 14 Oct) and the AG-01 review (13 Oct) applied to AG-15. **Client two-step:** the firm "require" policy is removed (`clientMfaRequired`, AG-15-41, §2, §13 Q3 settled); the client may turn it on for themselves (new AG-15-52). **Deleted documents** leave the portal at once (new AG-15-53); **BR-6** and the deletion edge case: a client with any history is closed, not deleted. **Payment page** when the firm's payment account is down: pointer to AG-06 (§3.4). **Automatic nudges:** which ones run, their timing and Send automatically / Ask me first / Off live on the Automatic messages page (AG-12) — pointers in §3.6, AG-15-32, US-5, §13 Q4. **WhatsApp:** only through the firm's own connected account, falls back to email (§13 Q8). **Branding:** single home is AG-01 (`FirmBranding`, was `PortalBranding`); portal address is the firm's ExpatReady web address, read-only; **custom portal domain moved to Release 2** (AG-15-27, §3.5, BR-9, BR-17, §9, US-4, §13 Q2). Two open points added (§13 Q10, Q11). Requirement IDs unchanged; AG-15-52 and AG-15-53 added. *Same-day audit corrections (14 Oct): `reportingCurrency` removed (AG01-9).* | AG16-11, AG16-12, AG16-17, AG16-19, AG16-21, AG16-23 · AG01-1, AG01-3, AG01-14, AG01-19 |
| 1.7 | 2026-10-10 | Applied from SA-03 v2.16 (SA3-X8; the product owner, 10 Oct): plans now switch **features** from SA-3's feature catalogue. The client portal is one module feature (every plan, intended); **Custom portal domain**, **Advanced portal branding** and **Portal auto-nudge playbooks** are named sellable extras. **Extra corporate seats** are not in Release 1 (AG17-D38) and, when built, become one on/off extra — not a counted limit. Excluded extras are always shown locked with an upgrade prompt (SA3-D16). BR-17 and the §11 feature-gating bullet changed. | SA3-D10, SA3-D16, SA3-D20 |
| 1.6 | 2026-10-08 | Session knock-on from AG-01 v1.16 (the product owner, 8 Oct): a firm has no session setting — the firm session policy (AG-16-23) is withdrawn in AG-16 v1.12. Client rules unchanged: several devices, never auto-logged out. References to the firm policy removed from the AG1-D17 and AG1-D18 rows, AG-15-43 and §9; AG1-D20 added. A password change or second-step reset ending other sessions is specified in AG-1-67 and CP-1-96. Requirement IDs unchanged. | AG1-D20 |
| 1.5 | 2026-10-05 | Knock-on changes from AG-07 v2.3 and the new client-portal document CP-01 v0.1 (5 Oct). **Changed:** lifecycle diagram (§3.1, §6) — a client is created by AG-02 convert, AG-07 Add client, AG-18 import or "Create work permit case" (AG-7-55), per AG-7-70 · §3.1 and §3.2 key screens — the Client-Portal panel is embedded in the AG-07 client screen (AG-7-82) · every "separate console document" reference now names `FINAL-ClientPortal-FR/CP-01-client-portal-app` (header A, scope boundary, §3.0) · **AG-15-34, AG-15-35, BR-14** and the "client/case thread" wording in §3.3, §3.7, §7 and §9 — one conversation per client, each message tagged to a case or General (CP-1-93; AG-10 BR-14) · §3.2 employer roster and US-6 — position counts after the decision (requested, approved, not approved), no worker details, and no recruitment candidates in Release 1 · §3.1 invites — manual invite to a Not started client allowed and does not switch the client on; automated invites stay blocked; Release 1 portal login for the principal applicant only · §13 Q2–Q4 and Q8 restated in Release 1 / Release 2 vocabulary (AG17-D60). **Added:** AG-15-48 (panel embedding), AG-15-49 (manual invite to a Not started client), AG-15-50 (principal applicant only, Release 1), AG-15-51 (employer position counts; no recruitment candidates). Other requirement IDs unchanged. Same day (final check): §11 and §12 PII wording aligned to AG7-D7. Same day (AG7-D10): masking and reveal removed — the §11 and §12 PII lines now say client personal data is never masked and has no reveal action, exports are audited, and the unmasked-export key is withdrawn; no-PII-in-logs and encryption at rest kept. | AG7-D1, AG7-D2, AG7-D10, AG-7-70, AG-7-82 · CP1-D6, CP1-D7, CP1-D8, CP1-D9, CP1-D10 · AG17-D60 |
| 1.4 | 2026-10-03 | Consistency review fixes (3 Oct). Corporate record scoping moved from today's `clientCorporateCustomerId` to the organisation party: **BR-2** now scopes a client by `clientCustomerId` or `organisationPartyId` (a seat is scoped by its `CORPORATE_SEAT` relationship id), and the `CorporatePortalSeat`, `ClientPortalSession`, `ClientWorkItem` and `PortalActivityEvent` entries follow; today's field names stay only in the descriptions of today's code. AG17-D74 (done on behalf needs no new permission) added to the Applied-from table and AG-15-44. AG-15-25 added to the v1.3 "Changed" list (it points to AG-15-44). "Corporate seats in Phase-1?" restated as Release 1 (AG17-D60). Requirement IDs unchanged. | AG17-D38, AG17-D74 · AG17-D60 |
| 1.3 | 2026-10-02 | Decisions from the corporate-cases (AG-17) review, 2 Oct: staff may complete a client's portal upload or questionnaire on the client's behalf, individual and corporate (BR-7 exception; payments through billing's offline payment; signatures never done on behalf). Corporate access (§3.2, US-6) rewritten: the employer roster shows the employer's LMIA files only (no worker milestone view); the worker gets portal access to their own individual case; employer and client items appear when the file's portal switch is on, a field of the existing per-case `PortalVisibilityConfig`; the corporate client is an organisation party with seats, not the V1-era `ClientCorporateCustomer`; Release 1 gives the employer's primary contact access, more seats later. Changed: AG-15-10, AG-15-11, AG-15-12, AG-15-25, BR-7, BR-13, US-6, US-9, §6 lifecycle, §7, §12, §13 Q1. New: AG-15-44 to AG-15-47, US-12. | AG17-D12, AG17-D18, AG17-D21, AG17-D38, AG17-D40, AG17-D49, AG17-D66, AG17-D74 |
| 1.2 | 2026-10-02 | Session decisions (the product owner, 2 Oct): clients may be signed in on several devices with no platform auto-logout, and a firm's session policy never applies to clients (AG1-D18; AG1-D16 and AG1-D17 apply to firm staff only). New AG-15-42 and AG-15-43; §9 edge cases added. | AG1-D16, AG1-D17, AG1-D18 |
| 1.1 | 2026-08-28 | Baseline — complete document v1.1 | — |

*Note carried from v1.16:*
*21 Oct 2026 (final hand-over check of AG-02): lead response time removed from the open-hours clocks list in §13 item 10 (AG02-D7); §13 gains the block "Pending from the AG-02 review" (AG02-P120 to P122). Not re-versioned.*

*v1.16 document-control status line (as written):* **Document control** · Version **1.16** · **2026-11-16** · Status: **Decision citations audit (16 Nov): five older decisions cited; no requirement changed**; earlier: **CC-8 applied: only emails a person writes are copied; system emails go to their usual recipient with no Cc (the product owner, 26 Oct)**; earlier: **AG-19 pointers added (the product owner, 25 Oct: "yes"): the client's portal upload offers phone scan (AG19-D10) and asks for the password of a locked PDF (AG19-D50)**; earlier: **Knock-ons from the duplicates / copy-on-emails work closed (the product owner, 25 Oct): the portal invitation, its resend and the Nudge go through AG-10's single send path; earlier: AG19-D18 / D19 applied (the product owner, 23 Oct: a client upload always adds a file and never replaces; an upload to an Accepted document leaves it Accepted); earlier: AG-07 review and the people model applied (X-2, AG07-D1, AG07-D8(a), AG7-D24 under AG07-D15); earlier: second pass (AG16-55): open question 12 closed; earlier: AG-16 review round 2 applied (AG16-42, with AG16-44): the client sees a "Last update" date; "Tell the client" is pointed to AG-10; no automatic "update received" line; earlier: AG-16 review decisions applied (see 1.8 row); SA-03 v2.16 applied — portal plan features named in the feature catalogue; extra corporate seats deferred (SA3-X8);** Session knock-on applied (AG1-D20, from AG-01 v1.16); knock-on changes applied (from AG-07 v2.3 and CP-01 v0.1)**
