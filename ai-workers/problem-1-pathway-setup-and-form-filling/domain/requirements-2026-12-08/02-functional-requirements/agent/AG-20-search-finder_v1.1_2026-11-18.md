# AG-20 Search (Finder)

Version 1.1 · 18 Nov 2026 · Status: **AG-09 decisions applied as knock-ons (AG09-D12, AG-9-75; the product owner, 17–18 Nov): a document is found by its type label and its owner person's name as well as its file name; the live document events are `document.created` and `document.updated`.** Previously (v1.0): **Partly built. No open questions: Q1 closed by AG20-D2, Q2 closed by AG20-D3 (17 Nov).** New epic on the product owner's ruling AG20-D1 (16 Nov: "A"; end-to-end audit D12). It gives the built search module its single home.

What this version does: it writes down the global search that is already built (backend `ERv2-sanitized` `origin/dev` `dc1f0214d`, frontend `ERv2-frontend` `10310443`), the rules other epics already state about it, and the gaps the code check found. Every code citation was read on 17 Nov 2026 at those commits.

---

# Part A — Start here

**Read Part A, then the card you build.**

## How this file is laid out

| Part | What it holds |
|---|---|
| **A. Start here** | Purpose, key terms, the main flow, one worked example, build order. |
| **B. Build cards** | Five cards with 14 fields each. |
| **C. Rules and tests** | Business rules, data, permissions, non-functional rules, what is built today. |
| **D. Appendix** | Decisions, knock-ons, open questions, history. Nothing in D is a build instruction. |

| Card | Title | Status |
|---|---|---|
| AG-20-1 | The search box and the Finder page | Partly built |
| AG-20-2 | Who sees which results | Partly built |
| AG-20-3 | What search finds | Partly built (AG20-D3 adds kinds and fields) |
| AG-20-4 | The search index stays current | Partly built |
| AG-20-5 | Search text never reaches the logs | Not built |

**Single home (AG16-11).** AG-20 owns firm-wide search: the search box in the header, the Finder page, the `GET /search` route, the search index and the `agent/search:query` key. The code has the same boundary: search is its own module, "Search (the Finder)" (`Docs/03-Doc-1-Platform-Foundation.md:69`; `packages/contracts/src/schemas/capability.ts:307-308`, `owningModule: 'search'`).

| Topic | Home |
|---|---|
| Who may see a person, a document or a note at all (the view keys) | SA-06 and each record's epic (AG-02, AG-09, AG-13) |
| The Individual / Corporate view never filters search | AG-17 (AG-17-2, AG17-D6); stated here as rule BR-4 |
| Finder as a Doer the automation engine may call | AG-11 (00-Overview, AG-11 row) |
| Plan: search is on every plan | SA-03 (catalogue #11) |
| Feature flag `finder` and the kill switch | SA-12 |
| Personal data never in logs | SA-01B (SA1B-D145); applied here as AG-20-5 |

## How to read a card

Every card has 14 fields: 1 Outcome, 2 Why, 3 Where, 4 Engine, 5 Rules, 6 States, 7 Data, 8 Access, 9 Events, 10 Safety, 11 Tests, 12 Edge cases, 13 Non-goals, 14 Mode (`FINAL-SuperAdmin-FR/BUILD-CARD-STANDARD_2026-10-17.md`). Field 5 starts with a Client E example. "Built" lines cite `path:line` at the commits above; backend paths start `apps/` or `packages/`, frontend paths start `src/`.

---

## A1 — Purpose in five lines

1. **What it is.** One search box for staff. They type a name or a few words and find the matching people, companies, documents and notes of their firm.
2. **Who uses it.** Firm staff, from the header on every screen (Cmd/Ctrl+K) or the Finder page.
3. **What it never does.** It never shows a record the person may not see, never shows another firm's data, and never writes what was typed into a log.
4. **How it works.** Each change to a person, a note or a document is copied into one search index in the background. The search reads the index, filtered by the firm and by the person's view keys.
5. **Not in it.** No AI, no saved searches, no search for clients in the portal.

## A2 — Key terms

| Term | Meaning | Example |
|---|---|---|
| **Search box** | The dialog opened from the header or with Cmd/Ctrl+K. Shows up to 8 results, grouped by kind. | Client C presses Cmd+K and types "Client E". |
| **Finder page** | The full results page at `/app/finder`, with filters by kind and "Load more". | Client C clicks "See all results". |
| **Kind** | What a result is: a person or company (`PARTY`), a document (`DOCUMENT`) or a note (`NOTE`). | "Client B" is a person. |
| **Search index** | One table, `search_document`, that holds a short searchable copy of each person, document and note. | Client B's name is copied there when his record is saved. |
| **View key** | The permission that lets a person see a kind of record: `.all` (every record) or `.own` (their own). | `agent/party:view.all`. |

## A3 — The main flow

```mermaid
flowchart LR
  S[Staff saves a person or a note] --> O[Event in the outbox]
  O --> W[Search worker updates the index]
  Q[Staff types in the search box] --> R[GET /search]
  R --> F{Firm, view keys, record checks}
  W -.-> I[(search_document)]
  F --> I
  I --> L[Results: name, reference, status]
  L --> P[Open the record]
```

## A4 — Worked example: the Client E family

Maple Immigration has three staff: Client L (Owner), Client I (Case Manager) and Client C (Case Officer). Client B is a client; his note "Client B called about the biometrics letter" sits on his record; his passport scan `client-b-passport.pdf` is on case C-2026-00012.

1. Client I presses Cmd+K and types "Client E". After 300 ms the box shows "Client B" (person) and the note (AG-20-1).
2. She types "biometrics". The note matches; the box shows its first words (AG-20-3).
3. She clicks the note. Today the box opens the Finder page filtered to notes; it should open Client B's record (AG-20-1 rule 5, not built).
4. Client C, a Case Officer, presses Cmd+K and finds Client B too (AG20-D2; today's seed still lacks the key, DEV-TASKS O3).
5. Client I types "C-2026-00012", then "INV-0042", then "416 555 0182". Each finds the Client E case, Client B's invoice or Client B (AG20-D3). *Today nothing is found: case numbers, invoice numbers and phone numbers are not in the index (DEV-TASKS O4).*

## A5 — Build order and dependencies

1. AG-20-5 first: stop writing the search text into the API logs. Small and independent.
2. AG-20-4: live indexing for documents (today only an operator reindex fills them); turn the worker on in each environment.
3. AG-20-1 rule 5: open the record from a result (needs the record panel, build plan F9).
4. AG-20-2: seed the search key on Case Officer and Billing (DEV-TASKS O3) and switch to the shared visibility check. 
5. AG-20-3: index clients, cases, leads, prospects and invoices, and the email and phone of people (AG20-D3, DEV-TASKS O4). Case numbers and invoice numbers need AG-07's `caseCode` and AG-06's invoice numbering first.

Placement: the build plan's F9 package (shared screen parts) carries the open AG-20 work; AG-20-4's document indexing needs F5's document events.

---

# Part B — Build cards

#### AG-20-1 — The search box and the Finder page   Decision: AG20-D1, AG17-D6, AG20-D3   Status: Partly built (box, page, filters and paging wired; a result does not open its record)

- **1. Outcome.** Staff find a person, company, document or note in a few keystrokes, from any screen, and open it.
- **2. Why.** Staff answer client calls all day. They need the record in seconds, without knowing which list it sits in.
- **3. Where.** Header search button and Cmd/Ctrl+K dialog (`src/zones/firm/firm-shell.tsx:106`, `src/components/layout/firm-header.tsx:66`, `src/lib/global-search.ts:10-14`); Finder page `/app/finder` (`src/zones/firm/routes.tsx:297`; `src/features/finder/finder-page.tsx`). Route `GET /search` (`apps/api/src/search/search.controller.ts:55-67`).
- **4. Engine.** Rules. Doer: Finder (non-AI). No AI step. AI OFF: identical.
- **5. Rules.** Example: Client I presses Cmd+K, types "Client E", and sees "Client B" and his note within a second.
  1. **Search box.** Cmd/Ctrl+K or the header button opens it on every staff screen; it ignores the shortcut inside a text editor (`src/features/finder/components/global-search-dialog.tsx:175-190`). It searches after 2 characters and a 300 ms pause (`global-search-dialog.tsx:42,158`; `src/features/finder/components/hooks/use-finder-search.ts:10`), shows up to 8 results grouped by kind (`global-search-dialog.tsx:41`), and offers "See all results" (`:385`). It closes when the page changes (`:199-201`).
  2. **Finder page.** A search field, filters All / People and companies / Documents / Notes (`src/features/finder/components/finder-facets.tsx:41-52`); AG20-D3 adds Clients, Cases, Leads and prospects, and Invoices *(changed 17 Nov — AG20-D3; not built)*, 20 results per page with "Load more" (`finder-page.tsx:145-149`; `src/features/finder/components/hooks/use-finder-search.ts:15`). The page keeps the search in its address (`?q=`, `?entityType=`, `finder-page.tsx:66-71`) so it can be shared or reloaded.
  3. **A result shows** the name or first words (`displayText`), a reference when there is one (`refText`) and a status when there is one (`statusText`) (`packages/contracts/src/schemas/search-query.ts:57-66`). The rank number is not shown to staff *(today `src/features/finder/components/finder-result-row.tsx` shows it to 2 decimals; remove)*.
  4. **Order.** Newest change first (`apps/api/src/search/adapters/postgres-fts.adapter.ts:130`). Matching is by whole words in English, with word forms ("letters" finds "letter"); there is no part-word match (`postgres-fts.adapter.ts:102,128`).
  5. **Open the record.** Clicking a result opens that record: a person or company opens their record, a document opens it in its case or client file, a note opens the record it is on, a client, case, lead or prospect opens its record, an invoice opens the invoice *(changed 17 Nov — AG20-D3)*. *Not built: the page row has no link (`finder-result-row.tsx:22-46`) and the box only opens the Finder page filtered by kind (`global-search-dialog.tsx:236-241`).*
  6. **Views do not filter search (BR-4).** The Individual / Corporate view never narrows search (AG-17-2, AG17-D6). An employer is found in either view.
  7. **Placement.** The Finder page is reached from the header, not from Settings *(today the left menu lists it in the "settings" group, `src/zones/firm/firm-nav-config.tsx:336-340`; move it out)*.
- **6. States.** No query → prompt; searching; results; no results; error with Retry (`finder-page.tsx:101-136`; `global-search-dialog.tsx:319-352`).
- **7. Data.** Reads the search index (C3). Stores nothing.
- **8. Access.** `agent/search:query` (AG-20-2).
- **9. Events.** None. A search is not audited (C5).
- **10. Safety.** Nothing from another firm (BR-1). No search inside confirmation dialogs (repo check `src/features/finder/no-search-in-confirmations.ts`). Person decides: what to open.
- **11. Tests.**
  - Given Client B exists, when Client I types "Client E" in the box, then "Client B" appears under People within 1 second of the pause.
  - Given 25 matches, when Client I opens the Finder page, then she sees 20 and "Load more" shows the other 5.
  - Given a result for Client B's note, when Client I clicks it, then Client B's record opens at the note.
  - Given Client I is in the Corporate view, when she searches for Maple Foods, then the employer is found.
  - Failure: given the `finder` flag is off, when Client I opens the box, then she sees "Search is turned off" and no error page.
- **12. Edge cases.** One character → the box waits for the second. Search text over 256 characters → refused with a message (`apps/api/src/search/search.service.ts:48-59`). A 403 (flag off or no key) → a plain message; today the page shows a general error (`finder-page.tsx:117-128`). Clicks: 1 to open the box, 1 to open a result.
- **13. Non-goals.** No saved or recent searches, no search by AI, no search in the client portal, no search across firms.
- **14. Mode.** EXTEND (built route and screens; add record links, the 403 message and the menu move).

#### AG-20-2 — Who sees which results   Decision: AG20-D1, AG20-D2, SA6-D1, SA6-D6, AG7-D10   Status: Partly built (firm filter wired; documents and notes still use retired keys; `.own` returns nothing; key not yet seeded on Case Officer and Billing)

- **1. Outcome.** A person finds only what they may already see, and the result list never tells them that something hidden exists.
- **2. Why.** Search must not become a back door to records a role cannot open.
- **3. Where.** `apps/api/src/search/permission-resolution.ts`; `packages/contracts/src/schemas/finder-binding.ts:93-99`; `apps/api/src/search/adapters/postgres-fts.adapter.ts:73,81-98,125`.
- **4. Engine.** Rules. Doer: Finder. No AI step.
- **5. Rules.** Example: Client C may see Client B's client file; search shows him Client B, the notes on Client B and the documents on Client B's case. It shows him nothing from a client he cannot open.
  1. **Route key.** `agent/search:query` opens search (`search.controller.ts:64`). Every starter role holds it (AG20-D2); a firm may remove it from a copied role. *Code gap: the seed gives it to Owner, Admin, Case Manager and Read-only only (`apps/api/infra/09-role-matrix-seed.sql:503,754,891,1028`); add Case Officer and Billing / Finance (DEV-TASKS O3).*
  2. **Search shows what the person's lists show.** Every view key covers "list, counts, search, export" (SA-06 key table, e.g. `agent/client:view.own` line 1227). A person or company follows the client or prospect view keys; a document follows the visibility of the client, case or prospect it is attached to (SA6-D6, AG-9-53); a note follows its host record, a client or a case, or the person for a note about a lead or prospect, which carries a context tag and follows AG-7-90 *(changed 17 Nov — AG13-D12)* (AG-13-67 rule 2). One shared check decides both. See-all is seeded on every starter role (SA6-D1). *Code gap: the search uses `agent/party:view.*`, `agent/document:view.*` and `agent/note:view.all` (`packages/contracts/src/schemas/finder-binding.ts:93-99`); the document and note keys are retired, "code to remove" (SA-06 lines 1722-1724). Switch the search to the shared visibility check.*
  3. **A kind the person cannot see is left out of the search**, not filtered after: zero results of that kind (`permission-resolution.ts:18-26`).
  4. **Same answer for "nothing found" and "not allowed".** No 403 and no hint; an empty page either way (`apps/api/src/search/search.service.ts:61-64`; route contract `packages/contracts/src/api/routes/search.ts:135-137`).
  5. **Record checks.** A person with a client file must also pass the person-read check; a note must still exist, and a lead's note also passes the lead check (`postgres-fts.adapter.ts:81-98`).
  6. **Own-only visibility.** A person with own-only visibility finds the records their lists show: clients they own or whose case team they are on, prospects assigned to them (SA-06 lines 1113, 1220, 1227), and what is attached to those. *Code gap: no owner is stored on index rows, so an own-only person finds nothing today (`apps/api/src/tenancy/ADR-S8A-W2-finder-ownership.md:39-43,84`; `apps/api/src/search/search-index.port.ts:31-34`). How the check is stored is the backend lead's call (D-6).*
  7. **No masking (AG7-D10).** A result the person may see shows in full.
- **6. States.** None.
- **7. Data.** `search_document.owner_key` (always empty today; replaced or filled as the backend lead decides, rule 6).
- **8. Access.** As rules 1–2.
- **9. Events.** None.
- **10. Safety.** Server-enforced; the screen hides nothing as the control. Person decides: nothing here.
- **11. Tests.**
  - Given Client C may open Client B's client file, when he searches "biometrics", then he finds the note on Client B.
  - Given a firm sets a role to own-only and Client C is not on Client A's case team, when he searches "Client AQ", then he finds nothing about her and no sign that something matched.
  - Failure: given a forged `entityType=NOTE` for a note on a client Client C cannot open, then the answer is an empty page, not a 403.
- **12. Edge cases.** A person loses a key mid-session → the next search drops that kind. Clicks: none added.
- **13. Non-goals.** No search-only permissions per field; no admin "search as another user".
- **14. Mode.** HARDEN (permission filtering).

#### AG-20-3 — What search finds   Decision: AG20-D1, AG20-D3, AG09-D12   Status: Partly built (names, document file names and note text; clients and cases by number, leads, prospects, invoices, email and phone not indexed)

- **1. Outcome.** Staff find a record by the words they remember about it.
- **2. Why.** On a call, staff know a name, a file name, a phrase from a note, a client, case or invoice number the client quotes, or the caller's phone number or email.
- **3. Where.** `packages/contracts/src/schemas/entity-type.ts:364-392` (`finderProjectable`); index columns in migration `20260712140000_s8a_search_document`; projection `apps/worker/src/consumers/search-projection.consumer.ts:154-181`.
- **4. Engine.** Rules. No AI step.
- **5. Rules.** Example: Client I types "biometrics" and finds Client B's note; she types "client-b-passport" and finds the scan.
  1. **People and companies:** the display name, or the company name (`search-projection.consumer.ts:154-164`).
  2. **Documents:** the file name, the document type label and the owner person's name (AG09-D12); the status shown is the virus-scan state (`apps/worker/src/jobs/search-reindex.job.ts:41-45,65`). No document content, number or amount goes into the index. e.g. Client B's `scan0003.pdf`, typed Marriage certificate on Client A → "marriage Client A" finds it. *Not built: only the file name is indexed today; the type label and owner name arrive with `document.created` and `document.updated` (AG-20-4 rule 2; AG-9-75 rule 9).*
  3. **Notes:** the first 280 characters of the note (`search-projection.consumer.ts:171-181`).
  4. **Also found (AG20-D3, 17 Nov)** *(changed 17 Nov — AG20-D3)*. Example: Client B calls from +1 416 555 0182 about invoice INV-0042 on case C-2026-00012; each of the three finds him.
     - **Clients:** by client number (`clientCode`, e.g. CL-00001; AG-07) and by Old system number (`legacyClientRef`, AG18-D13).
     - **Cases:** by case number (`caseCode`, e.g. C-2026-00012; AG-07) and by Old system number (`legacyCaseRef`, AG18-D20(3)).
     - **Leads and prospects:** by name, including a Lost prospect and a closed lead (AG-02).
     - **Invoices:** by invoice number (e.g. INV-0042; AG-06).
     - **People and companies:** by email address and by phone number. A phone number matches on its digits: "416 555 0182" finds "+1 (416) 555-0182" (the stored digits-only `phoneIntlDigits`, `apps/api/prisma/models/client-spine.prisma:147`).
     - Every result follows the person's visibility (AG-20-2).
     *Not built: CLIENT, CASE, PROSPECT and LEAD are declared but switched off for search (`entity-type.ts:364,365,368,391`); invoices, email and phone are not indexed; `caseCode`, `legacyClientRef`, `legacyCaseRef` and the firm invoice number are not yet in code (DEV-TASKS O4).*
- **6. States.** None.
- **7. Data.** `search_document.display_text`, `ref_text`, `status_text` (C3).
- **8. Access.** AG-20-2.
- **9. Events.** Reads the events in AG-20-4.
- **10. Safety.** Only these short fields are copied into the index; no document content, no passport numbers, no amounts.
- **11. Tests.**
  - Given a note "Client B called about the biometrics letter", when Client I searches "biometric", then the note is found.
  - Given the file `client-b-passport.pdf`, when Client I searches "passport", then the document is found.
  - Given `scan0003.pdf` typed Marriage certificate on Client A, when Client I searches "marriage Client A", then the document is found (AG09-D12). Given a number or an amount that appears only inside the file, then searching it finds nothing.
  - Given a note longer than 280 characters, when Client I searches a word after character 280, then the note is not found (known limit).
  - Given case C-2026-00012, when Client I searches "C-2026-00012", then the case is found and opens (AG20-D3).
  - Given Client B's phone +1 (416) 555-0182, when Client I searches "416 555 0182", then Client B is found (AG20-D3).
  - Given invoice INV-0042 for Client B, when Client I searches "INV-0042", then the invoice is found (AG20-D3).
  - Given client CL-00001 imported with Old system number M-1043, when Client I searches "M-1043", then the client is found (AG18-D13).
  - Given case C-2026-00012 imported with Old system number F-7781, when Client I searches "F-7781", then the case is found (AG18-D20(3)).
  - Given a Lost prospect "Northwind Foods", when Client I searches "Northwind", then the prospect is found (AG-02).
- **12. Edge cases.** A word in French → matched without English word forms. Clicks: none.
- **13. Non-goals.** No search inside document content (no OCR text), no search of email bodies, no search of questionnaire answers.
- **14. Mode.** EXTEND (AG20-D3).

#### AG-20-4 — The search index stays current   Decision: AG20-D1, AG09-D12   Status: Partly built (people and notes live; documents only by operator reindex; worker off by default)

- **1. Outcome.** A record staff just saved can be found moments later, and a deleted record stops being found.
- **2. Why.** A search that misses today's new client is not trusted, and a deleted note that still shows is a privacy problem.
- **3. Where.** Worker consumer `apps/worker/src/consumers/search-projection.consumer.ts:292-304`; reindex job `apps/worker/src/jobs/search-reindex.job.ts`; runbook `apps/api/infra/RUNBOOK-search-reindex.md`; table `search_document` with a GIN index.
- **4. Engine.** Rules. No AI step.
- **5. Rules.** Example: Client I adds a note on Client B at 10:00; it is findable a few seconds later.
  1. **Live updates.** The worker reads seven events: `party.created`, `party.updated`, `note.created`, `note.updated`, `note.deleted`, `document.deleted`, `party.projection.deleted`. Live senders exist for new and changed people and notes (`apps/api/src/notes/note.service.ts:125,174`; `apps/api/src/crm/client-ports/party-record-write.adapter.ts:116`). The kinds added by AG20-D3 (clients, cases, leads, prospects, invoices) update live the same way: created, changed and deleted *(changed 17 Nov — AG20-D3; not built, DEV-TASKS O4)*.
  2. **Documents must also update live.** A new, renamed, retyped or moved document is findable without an operator reindex. The worker reads `document.created` (the document record is made) and `document.updated` (its file name, type or owner changes, or it is restored), which carry the file name, type label and owner person's name (AG-9-75 rule 9; AG09-D12). *Not built: neither event exists yet (ADR `apps/api/src/tenancy/ADR-S8A-W2-finder-ownership.md:61-83`); documents enter only through the reindex job.*
  3. **Removal.** A deleted note or document leaves the index (`search-projection.consumer.ts:195-203`); a document moved into Recently deleted leaves at `document.deleted`. A restore raises `document.updated` with `cause` = `restore`, and the index takes it as an upsert, so the document is found again. A Move to another owner raises `document.updated` with `cause` = `move`; the index keeps the document under its new owner (AG-9-75 rules 10 and 15). When a person is disposed of or merged, their row leaves (`apps/api/src/governance/disposal/disposal-executor.service.ts:553`; `apps/api/src/spine/merge-party.service.ts:352`). *Gap: their notes and documents stay in the index (`search-projection.consumer.ts:195-203`); they are hidden only by the record checks of AG-20-2 rule 5 for notes. Documents of a disposed person must leave the index too.*
  4. **The worker runs in every environment.** Today it runs only when `SEARCH_PROJECTION_ENABLED` is set (default off, `apps/worker/src/config/env.ts:142`). Off, writes still succeed and changes wait in the outbox (`search-projection.consumer.ts:22-25`).
  5. **Delay.** Updates are in the background; the Finder page says "Recently created items may take a moment to appear" (`finder-page.tsx:98`).
  6. **Reindex** is an ExpatReady operator task (runbook), never a firm action.
- **6. States.** None.
- **7. Data.** `search_document` (C3).
- **8. Access.** No firm key; the reindex is ExpatReady-only.
- **9. Events.** Consumes the events in rule 1.
- **10. Safety.** The worker takes the firm from the stored event, never from the job (`search-projection.consumer.ts:248`). Row-level security on `search_document` (`apps/api/infra/02-rls-policies.sql:1593-1600`).
- **11. Tests.**
  - Given Client I adds a note, when she searches its words 10 seconds later, then it is found.
  - Given Client I uploads `client-b-passport.pdf`, when she searches "passport" 10 seconds later, then it is found (not built today).
  - Given Client I deletes the note, when she searches its words, then it is not found.
  - Given Client B is disposed of, then his person row, notes and documents no longer appear.
- **12. Edge cases.** The same event delivered twice → one update (advisory lock and ordering key). Clicks: none.
- **13. Non-goals.** No firm-facing reindex button; no search history.
- **14. Mode.** HARDEN (indexing, removal).

#### AG-20-5 — Search text never reaches the logs   Decision: AG20-D1, SA1B-D145   Status: Not built (the API request log writes `?q=`)

- **1. Outcome.** What staff type into search never lands in a log, a trace or an error report.
- **2. Why.** Staff search by client names and note words; that is personal data (SA1B-D145: personal data never goes into logs or traces).
- **3. Where.** Request logger `apps/api/src/app.module.ts:100-110` (`autoLogging: true`); serializer `apps/api/src/logger/pino.config.ts:196-217`.
- **4. Engine.** Rules. No AI step.
- **5. Rules.** Example: Client I searches "Client B"; the API log shows `GET /search` with no query text.
  1. The request log drops the query string of `GET /search` (or redacts `q`), as it already does for the WhatsApp webhook (`pino.config.ts:196-217`).
  2. Error reports and traces for `/search` carry no `q`.
  3. The worker keeps logging ids only (`search-projection.consumer.ts:224-231`).
- **6. States.** None.
- **7. Data.** None.
- **8. Access.** None.
- **9. Events.** None.
- **10. Safety.** This card is the safety rule.
- **11. Tests.** Given Client I searches "Client B", then no API log line, trace or error report contains "Client B" or "Client E".
- **12. Edge cases.** A 400 for a too-long query → the error log carries the field name, never the text.
- **13. Non-goals.** No search analytics.
- **14. Mode.** HARDEN (data protection).

---

# Part C — Rules and tests

## C1 Business rules

- **BR-1 Firm only.** Search never returns another firm's records: row-level security plus an explicit firm filter (`apps/api/infra/02-rls-policies.sql:1593-1600`; `postgres-fts.adapter.ts:125`).
- **BR-2 Never more than the person may see.** Results follow the view keys and the record checks (AG-20-2).
- **BR-3 No hint of hidden records.** Not allowed and not found look the same (AG-20-2 rule 4).
- **BR-4 Views do not filter search** (AG-17-2, AG17-D6).
- **BR-5 Search text is never logged** (AG-20-5; SA1B-D145).
- **BR-6 On every plan** (SA-03 catalogue #11; entitlement `feature.search`, `apps/api/src/entitlements/derive-feature-keys.ts:55`).

## C2 States

None. Search holds no workflow.

## C3 Data

| Entity | Status | Fields |
|---|---|---|
| `search_document` | Exists | `firm_id`, `entity_type` (`PARTY`, `DOCUMENT`, `NOTE`; AG20-D3 adds `CLIENT`, `CASE`, `LEAD`, `PROSPECT` and an invoice kind, not built), `entity_id`, `owner_key` (always empty today), `display_text`, `ref_text`, `status_text`, generated `tsv` (English), `source_occurred_at`, `source_outbox_id`. Unique `(firm_id, entity_type, entity_id)`; GIN index on `tsv`. Migration `20260712140000_s8a_search_document`. AG20-D3: `ref_text` also carries the client number, Old system number, case number, invoice number, email and phone digits. |

## C4 Permissions

| Key | Grants | Owner | Admin | CaseMgr | CaseOff | Billing | ReadOnly |
|---|---|---|---|---|---|---|---|
| `agent/search:query` | Use search (the box and the Finder page) | Y | Y | Y | Y | Y | Y |

Which results each person sees follows the view keys and SA6-D6 (AG-20-2 rule 2). Every starter role holds the key (AG20-D2).

## C5 Non-functional rules

- **Limits.** Query up to 256 characters; 20 results per page by default, at most 50 (`apps/api/src/config/env/pagination.shape.ts:36-40`). Any unknown parameter → 400.
- **Errors.** 400 validation, 401, 403 (`FEATURE_DISABLED`, `FEATURE_NOT_ENTITLED`), 429 throttle (`packages/contracts/src/api/routes/search.ts:140-154`).
- **Flag.** `finder`: on by default, platform and firm scopes, kill-switch eligible, covers no client records (`packages/contracts/src/schemas/feature-flag.ts:299-308`). Off → 403 "This feature is currently disabled." (`apps/api/src/gating/flag.interceptor.ts:40-80`).
- **Audit.** A search is not audited; reading results opens nothing. Opening a record is audited where that record's epic says so.
- **Language.** English word forms; screen text in `src/locales/en/finder.json` (French file present for later, AG16-88).

## C6 What is built today

| Part | Status | Code |
|---|---|---|
| Route, permission and flag gates, paging, error answers | Built | `apps/api/src/search/` |
| Firm, view-key and record filtering | Built (`.own` returns nothing) | `permission-resolution.ts`, `postgres-fts.adapter.ts` |
| Index, live updates for people and notes, removal | Built (worker off by default) | `apps/worker/src/consumers/search-projection.consumer.ts` |
| Documents in the index | Partly (operator reindex only) | `apps/worker/src/jobs/search-reindex.job.ts` |
| Search box, Finder page, filters, Load more | Built | `src/features/finder/` |
| Open a record from a result | Not built | `finder-result-row.tsx`, `global-search-dialog.tsx:236-241` |
| Query text kept out of logs | Not built | `apps/api/src/logger/pino.config.ts` |

## C7 Tests that cross cards

1. Given Client B's note is added and Client I searches its words, then the note is found, opens Client B's record, and the API log has no query text (AG-20-1, AG-20-4, AG-20-5).
2. Given another firm has a client named Client B, then Maple's staff never see that record (BR-1).

---

# Part D — Appendix

## D1 Decisions that change this epic

| Decision | What was decided (one line) | What it changes in this epic | Where |
|---|---|---|---|
| AG20-D1 (16 Nov) | Global search gets its own epic, matching the code's `search` module | This document | All |
| AG20-D2 (17 Nov) | Every starter role may search; results follow the person's visibility | Key on all six starter roles | AG-20-2 rule 1; C4 |
| AG20-D3 (17 Nov) | Search also finds clients and cases by number and by Old system number, leads and prospects, invoices by number, and people by email and phone | New kinds and fields; new filters; live updates for the new kinds | AG-20-1 rules 2, 5; AG-20-3 rule 4; AG-20-4 rule 1; C3 |
| AG17-D6 | The Individual / Corporate view never filters global search | BR-4 | AG-20-1 rule 6 |
| AG7-D10 | No masking | Results show in full | AG-20-2 rule 7 |
| SA6-D1 | See-all is seeded on every starter role | Search shows every firm record to starter roles, as their lists do | AG-20-2 rule 2 |
| AG13-D12 (17 Nov) | Notes, reminders and time entries about a lead or prospect sit on the person with a context tag; there is no prospect host | A note in search follows its host record; a note about a lead or prospect follows the person (AG-7-90) | AG-20-2 rule 2 |
| SA6-D6 | Attached records follow their client's, case's or prospect's visibility; document and note view keys retired | Documents and notes in search follow the parent; code gap noted | AG-20-2 rules 2, 6 |
| SA1B-D145 | Personal data never in logs or traces | AG-20-5 | AG-20-5 |
| AG16-4 | Finder is one of the non-AI Doers | Naming only | A1 |
| AG09-D12 (17 Nov; K37) | Search finds a document by its file name, its type label and the owner person's name; no content in the index | Document search text; one test | AG-20-3 rule 2, tests |
| AG-9-75 rules 9, 10, 15 (N33) | AG-09 raises `document.created` and `document.updated` (`cause` = `restore` or `move`) and `document.deleted`; AG-20 reads them | Live document updates, removal and restore named by event | AG-20-4 rules 2, 3 (AG-9-75 cites "AG-20-1 rule 2"; the event rules sit on AG-20-4) |

## D2 Knock-ons to other documents (applied 17 Nov on the product owner's go-ahead)

- **00-Overview:** module table gains AG-20; the AG-11 row says Finder is a Doer AG-11 may call, with search specified in AG-20.
- **AG-17 v0.15:** AG-17-2 points to AG-20 for search.
- **AG-02 v2.8:** the Corporate-view test points to AG-20.
- **99-Phasing and Glossary v1.24:** the Finder entry names AG-20 as its home.
- **DEV-TASKS:** O2 (search text out of the API logs); O3 (search key on Case Officer and Billing; documents and notes in search follow the shared visibility check).
- **SA-06 v3.18:** `agent/search:query` on all six starter roles; counts (AG20-D2).

## D3 Open questions for the product owner

- ~~**Q1.**~~ *Closed 17 Nov: AG20-D2 — every starter role may search; results follow the person's visibility.* **Q1. Who can search?**
- ~~**Q2.**~~ *Closed 17 Nov: AG20-D3 — search also finds clients and cases by number, leads and prospects, invoices by number, and people by email and phone.* **Q2. What should search cover?**

## D4 History

| Version | Date | Change | Decisions |
|---|---|---|---|
| 1.1 | 2026-11-18 | **AG-09 knock-ons applied (the product owner, 17–18 Nov).** A document is found by its type label and owner person's name as well as its file name, with a test (AG09-D12; AG-20-3 rule 2). The live document events are named: `document.created`, `document.updated` (restore and move), `document.deleted` (AG-9-75; AG-20-4 rules 2, 3). | AG09-D12 |
| 1.0 | 2026-11-17 | **New epic (AG20-D1, the product owner, 16 Nov: "A").** Five cards for the built search module, from a read-only code check at backend `dc1f0214d` and frontend `10310443`; gaps marked on each card; two open questions. In place, 17 Nov: AG-20-2 follows SA6-D1 and SA6-D6 (search shows what lists show); AG20-D2 applied (search key on every starter role), Q1 closed. Later 17 Nov: AG20-D3 applied (AG-20-1, AG-20-3, AG-20-4, C3), Q2 closed. Later 17 Nov: AG13-D12 applied — AG-20-2 rule 2: a note follows its host record; a note about a lead or prospect is on the person and follows AG-7-90; D1 row added. | AG20-D1 · AG20-D2 · AG20-D3 · AG13-D12 |
