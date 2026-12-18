# ExpatReady Release 1 — Build plan for the development team

Version 1.8 · 15 Dec 2026 · Product owner: the product owner · Supersedes v1.7 (14 Dec 2026), v1.6 (30 Nov 2026), v1.5 (18 Nov 2026), v1.4 (17 Nov 2026), v1.3 (16 Nov 2026), v1.2 (15 Nov 2026), v1.1 (14 Nov 2026) and v1.0 (13 Nov 2026), which stay as history

This plan says **what is built, in which order, and what each piece waits on**. It does not change any product rule. Product rules live in the epics and the decision log (`FINAL-SuperAdmin-FR/TEMPLATE-MAP-working_2026-10-10.md`). Dates do not drive this plan.

**What changed from v1.7 (14 Dec):** engine audit (the product owner, 15 Dec: "A, all 194"); none of those fixes changed a plan rule. §3.3 links the six packages to the engine architecture's ten modules and says whose order decides; it also says that CF4's copy test reads a record CF6 builds later (SA-1B-296), and CF4 names the comparison it builds; §5 Stage 3 (AG07-ME4) names that comparison; the placement file's name is the current one. Later the same day (the product owner, 15 Dec: "Yes, all 8"), D-26 is narrowed: Studio is a reference only, not the test oracle. Where it differs from the epics, the epics are the rule (his ruling of 13 Dec, "Spec wins, Studio as is"; BUILD-62). Changed for it: §2, §3.3, §6, §7, §8 D-26 and §11 risk 4. His answers of 13 Dec, recorded as rulings the same day (the product owner: "Yes, all"), change one line: AG-06 question 2, under "Still open for the product owner".

**What changed from v1.6 (30 Nov):** BUILD-63 (the product owner, 14 Dec: "B, as recommended"), after BUILD-62 (13 Dec). The XFA engine is a finished proof of concept, read like Studio. The dev team builds the server writer and the form viewer from the cards and may reuse the engine's code (which packet builds the shared writer: BUILD-65, below); nothing waits on an engine hand-off, and no "form writer" port for a later hand-off is required. D-15 and D-17 are replaced. Changed: §2 branch row, §3.2 J7, §3.3 CF4, §5 Stage 0 and Stage 3 (AG07-ME4), §8 D-15 and D-17, §9 mechanical fixes (the AG07-ME4 line 23 item is withdrawn), §11 risk 5. After the check of BUILD-63 the same day, §3.2 J7, §3.3 CF4 and §11 risk 5 no longer place the writer in AG07-ME4. Then BUILD-64 (the product owner, 14 Dec: "A, as recommended"): the team reads the proof of concept at a frozen tag in the backend repo, which Client G sets up (or the product owner, with Client G's OK); changed §2 branch row, §5 Stage 0 (XFA engine) and §11 risk 5. Then BUILD-65 (the product owner, 14 Dec: "A, as recommended"): CF4 (SA-01B chapter 4, packet SA1B-ME3) builds the server writer, the engine parts it needs and the barcode read-back; AG07-ME4 calls them and builds the form viewer on the same engine; changed §3.2 J7, §3.3 CF4, §5 Stage 3 (AG07-ME4) and §11 risk 5; after its check, §3.3 CF4 and §11 risk 5 also say that the CF4 developer owns the shared engine, and §11 risk 5 that how the review is enforced is Client G's call. Then SA1B-D234 (the product owner, 14 Dec: "A, as recommended"): after a code release that changes the server writer, the XFA engine or the form viewer, a machine re-checks every form edition before firms get it; changed L6 (a release gate), §5 Stage 0 (the frontend's CI, which this plan still called missing), §10 rule 18 (new) and §11 risk 5; after its check, §3.3 CF4 (the re-check is CF4's) and §10 rule 18 (a failed check on a changed copy holds the release; settled before CF4 builds it). Then SA1B-D235 (the product owner, 14 Dec: "A, as recommended"): an edition's answer-key sample is every family with a signed answer key, and each family's copy is compared with its own reference copy; changed §10 rule 18. No other line changed.

**What changed from v1.5 (30 Nov):** AG02-D31 (the product owner, 30 Nov: "Yes, Doer before go-live"). The AG-11 Notification Doer (in-app bell and email) must land before or with J1 / AG02-ME2, and Release 1 does not go live without notices. BUILD-27 is a build-order note only: AG-02, AG-07 and AG-13 may raise their events before the Doer exists, but "until the Doer is built" is never a go-live state. No package is added, removed or renumbered. The note is carried in the F3-tasks and F4 rows (the Doer is part of F4) and the J1 row. No other plan rule changed.

**AG-18 knock-ons applied 18 Nov (in place; AG18-D14 – AG18-D47):** F8, J8, J9, L6, AG07-ME6, the generate-AG18-ME1 line and the L6 go-live line now follow AG-18 v2.3. AG-18 is built in two steps (AG18-D45): Core before the first firm goes live (placed in J8 with AG07-ME6, or just before go-live, the backend lead's choice); the Add when needed items stay in L6, each with its trigger, and L6 is no longer the go-live gate for them. The case and key-date targets are J8 (AG18-D38); adapters ship when their sample is checked (AG18-D39); Start is J9, Pause is Add when needed.

**AG-12 knock-ons applied 18 Nov (in place; AG12-D31 – AG12-D43; the product owner, 17–18 Nov):** F10 is now "thin automation core + thin Needs you list" in stage 2 (AG12-D38): the list holds the waiting "Ask me first" items with Send, Edit and Don't send (AG-11-55 – -62; AG-12-49; AG-11-56 and -58 added by AG12-D43(3)), so J9 keeps only the home-screen sections, Done for you, due-time reminders and recipe counts (AG-11-63, -64, -65, -115). The backend lead confirms the size; the approved fallback is in the note under §3.1 (AG12-D42(9), BUILD-50). F7 now names the Automatic messages page cards that other packages finish (AG-12-114 in F6; -115 and -127 in J4; -117 to -120 in J9; -123 in J8). L5 no longer pairs AG-12-128 with SA-5-103: the two client open-item starters (SA-5-103) are a go-live item, not F7 / J3. BUILD-15 (the thank-you to a new enquiry is a service message) is closed (AG12-D42(8)). No other plan rule changed.

**What changed from v1.4 (18 Nov):** AG-09 v2.1 knock-ons (AG09-D1 – AG09-D18; the product owner, 17–18 Nov; knock-on rows K53, N53 and Q14). §3.1 F5 now carries the client upload component (AG-9-3 bulk upload, AG-9-4 camera capture, AG-9-69 password-protected uploads; CP-1-97 reads it, F9 supplies the shared screen part), the return reasons (AG-9-72), "Can't send this?" (AG-9-73), Move (AG-9-71), ZIP download (AG-9-74) and the document events (AG-9-75); AG-9-3, AG-9-4 and AG-9-69 were J5 in the placement file and are now F5 (Q14 supersedes the J5/F5 part of N53). The due date on a request (AG-9-6, AG-9-7) is built with F5 and the reminders (AG-9-8) are J9. Delete, Undo and restore (AG-9-56 – AG-9-58) stay J5 and are built on the delete marker that F5 holds, so the Recently deleted screen (AG-16-65, F5) lands first. §3.2 J5 and J6 name the AG-09 cards they read. Six new cards, AG-9-71 – AG-9-76 (AG-9-76 is a pointer to AG-03), and the pointers AG-9-23, AG-9-25, AG-9-37, AG-9-38 and AG-9-59 are placed in `COVERAGE_v1.8_2026-11-18.md`; AG-09 built status follows AG-09 v2.1 C6.4 (3 Built, 15 Partial, 50 Not built, 9 pointers). The placement file is now `COVERAGE_v1.8_2026-11-18.md`; v1.7 stays as history. No other plan rule changed.

*Updated in place 19 Nov (stale facts only; no plan rule changed):* §2 starting point and built shares at the 18 Nov fetch; the AG-07 branch size (§2, §11 risk 3); F4 names AG-10 v2.2; §5 Stage 0 spec status; §7 step 3 notes AG-07 v3.16; §9 AG-1-42 closed (built); §12 Built baseline. The placement file was `COVERAGE_v1.9_2026-11-19.md` (now `PRODUCT-GUIDE/COVERAGE_v1.17_2026-12-11.md`; v1.10 was the 20 Nov built-status refresh, v1.11 the 21 Nov rebuild, v1.12 the 22 Nov rebuild after the conflict-check rulings, v1.13 the 25 Nov rebuild after CP-01 v1.0 and the held-items rulings, v1.14 the 29 Nov built-status refresh, v1.15 the 30 Nov rebuild after the AG-02 mockup rulings, v1.16 the 6 Dec rebuild placing AG-1-79 (L1), AG-16-79 (F6, needed by J1) and AG-16-80 (pointer to AG-1-79), v1.17 the 11 Dec built-status refresh). *Later 19 Nov:* BUILD-58 — AG07-ME1's port gate is met by the client ports already on `dev`, so F1 no longer gates ME1 and Stage 0 closes on the ME1 merge alone (§3.1 F1, §5 Track B, §7 steps 2 and 5, §11 risk 3). AG18-D57 — program mapping (AG-18-10) is built in F8, used by the lead import and read by the J8 case target (§3.1 F8, §3.2 J8). BUILD-59 — F6 also requires the CF1 programme-list contract (frozen); placement fixes for SA-1B-106 (needed by J10), SA-1B-49 and -100 (F7 waits for nothing), SA-1B-94 and -95 (pointers to SA-1B-270) (§3.1 F6).

**What changed from v1.3 (17 Nov):** every AG-13 reference now points at an AG-13 v2.2 card ID (`FINAL-Agent-FR/AG-13-tasks-reminders-notes-and-activity-audit_v2.2_2026-11-17.md`), not at the v1.11 and v1.20 section numbers (§3.0, §13 items, Q6, Q12–Q14): §2 lead-note row, §3.1 F3-core, F3-tasks and F4 rows, §7 AG-13 Tasks corrections, §9 backend-lead and closed-question rows. Four AG-13 items the plan missed are added: (1) until the Notification Doer is built, no notice is sent for the four AG-13 notices, and the work shows in My Tasks, the reminders lane and Needs you (BUILD-27, AG13-D14(16); AG-13-61 rule 5); (2) My Tasks has a reminders lane beside the tasks (AG13-D10(3); AG-13-5); (3) notes, reminders and time entries about a lead or prospect carry the same context tag as tasks (AG13-D12(1); AG-13-20, AG-13-10, AG-13-50); (4) AG-13 locked items 1, 2, 3 and 5 are the backend lead's implementation choices under BUILD-38, and the product behaviour is fixed (AG13-D14(18); AG-13 D7.2). AG-10 references now name AG-10 v2.1 card IDs (`FINAL-Agent-FR/AG-10-communication-hub_v2.1_2026-11-17.md`). No other plan rule changed; AG13-D5 – AG13-D15 are AG-13's own rulings and are not restated here. *Updated in place 17 Nov: the placement file is now `COVERAGE_v1.7_2026-11-17.md`, generated from `placement.json` with AG-10 v2.1 line numbers, SA-1-76 withdrawn and new cards AG-11-128 and SA-10-30; v1.6 stays as history; no plan rule changed.*

**The plan names no people.** Work is cut into packages with inputs, outputs, skills and size. Who picks up which package lives in `PRODUCT-GUIDE/STAFFING_2026-11-14.md`. When someone joins or leaves, only that sheet changes. Card-by-card placement of every requirement ID is in `COVERAGE_v1.17_2026-12-11.md`, generated from `PRODUCT-GUIDE/placement.json`; it is not in the developers' folder, and the guide's Card index shows the same placement; `_archive/COVERAGE_v1.1_2026-11-14.md` keeps the history of what moved in v1.1; earlier plan and coverage versions are in `_archive/`.

**Inputs used, and nothing else** (owner's rule): code wired both backend and frontend in `ERv2-sanitized` and `ERv2-frontend`, plus the AG and SA epics, CP-01 and the mini-epics. Screens that run on mock data count as not built. Built status is counted by BUILD-53 and BUILD-54 (coverage header).

**What changed from v1.2 (16 Nov):** the AG-07 branch lands before Stage 0 closes, with no new scope on it until AG07-ME1 is merged (BUILD-55): §2 branch row, §5 Stage 0, §7 branch notes, §10 rule 15 and §11 risk 3. The placement file is `COVERAGE_v1.5_2026-11-16.md` (counting rules BUILD-53 and BUILD-54). Nothing else changed. *Updated in place later 16 Nov: frontend wires built backend before new mock screens, and case-management screens wait for AG07-ME1's contract (BUILD-56): §5 Stage 0 and Stage 1, §10 rule 16.* *Updated in place 17 Nov: the placement file is now `COVERAGE_v1.6_2026-11-17.md` (new card SA-10-29, SA10-D12); no plan rule changed.* *Later 17 Nov: BUILD-57 — §10 rule 17 and lane L6: background jobs behind default-off switches count as Built, and every switch must be on before launch.*

**What changed from v1.1 (15 Nov):** §10 gains rules 11 – 14, the development lifecycle's process rules (BUILD-48 – BUILD-51): ready to start, product-owner acceptance, what "released" means, and the done checklist.

**What changed from v1.0:**
1. Team-agnostic: owners removed from the plan; people, allocation and the hire moved to the staffing sheet (D-19).
2. `dev` moved: AG02-ME1 is merged, including the Ruling 1 violation. §2 and §7 updated.
3. F3 split into F3-core and F3-tasks (D-20 to D-24).
4. New packages: F11 portal shell and invites, F12 connections screens, CF1–CF6 SA-01B inside ERv2 (D-26), L1–L6 launch readiness (D-25).
5. Ordering fixes: Fees panel into J3, Automatic messages page into F7, F8 staged in Stage 2, go-live data migration out of J10, history kept for reports from the first write, the SA-01B lead-question gate removed.
6. Rulings queue closed (14 Nov, later): every §9 product item is ruled or closed under an existing decision, recorded in the decision log ("Rulings queue of build plan v1.1 — decisions"). Gates in §3 and §5, the §7 `CaseDocument` note, §8 and §9 updated.

---

## 1. The build model

**Neither pure epic-by-epic nor pure feature-by-feature.**

- **Epic-by-epic fails** because every epic waits on others. AG-02 needs import (AG-18), booking (AG-04), signing (AG-05) and the send path (AG-10). Developers stub the missing piece, then rework it.
- **Pure feature teams fail** because each team builds its own task list, timeline, send path and links. The specs contradicted each other exactly where these are shared.

**The model:**
1. **A thin shared foundation**, built once. Each block is kept to what the next journey needs, behind a contract.
2. **Proven by a walking skeleton:** the first, thin version of the lead journey runs end to end on `dev`.
3. **Then customer-journey slices**, in the order a firm works. A slice pulls cards from several epics.
4. **Two lanes run alongside:** content configuration (SA-01B, lane C) and launch readiness (Super Admin, lane L). Each lane package has a "needed by" gate.
5. **Every slice is cut into mini-epics.** One mini-epic = one PR = one review.

**Package card.** Every package below carries: *Scope* · *Requires* (contracts it reads) · *Produces* (contracts it freezes for others) · *Skill* (backend, frontend, full stack) · *Size* (S, M, L; a relative guide, not an estimate) · *Stage* · *Needed by*. The **contract owner** role approves every contract a package freezes (§6).

---

## 2. Starting point (evidence)

| Area | State on `dev` (backend `6c01a067d`, frontend `ae27d3ad`, fetched 18 Nov). Re-checked 19 Nov: "Merged since v1.0", "Built share by epic", the AG-07 branch and the two defects below. The other rows are from 13 Nov (backend `eef976e41`, frontend `79791bd7`) |
|---|---|
| Merged since v1.0 | AG02-ME1 (`origin/feature/ag02-me1` is an ancestor of `origin/dev`) |
| Firm side, wired front and back | AG-01 settings, the firm's own SaaS billing, audit-log view, CSV import, search, developer API |
| Client portal, wired | Sign-in only |
| Built share by epic (coverage file; pointers, cross-cutting rules and Release 2 cards not counted) | SA-02, SA-04, SA-07 90% or more built; SA-03, SA-06, SA-12 about three-quarters; AG-01 45 of 65; SA-01 about two-thirds; SA-05, SA-08, SA-11 about a third; AG-16 about a fifth; SA-09, SA-10, SA-01B, the other AG epics and CP-01 essentially not built. All cards: 434 Built, 209 Partial, 1,424 Not built |
| Shared platform to reuse | Sign-in and permissions, firm data separation (RLS), audit, event outbox, job queues, file storage with virus scan, import engine with pluggable targets, search, feature flags |
| Existing tables the foundation builds on | `ClientDocument` (`firm-records.prisma:8`), polymorphic `Note` (`firm-records.prisma:77`), `Office` (`firm-setup.prisma:145`), `ClientMailOutbox` (`sa8-messaging.prisma:66`), `ClientChannelOptOut` (`sa8-messaging.prisma:102`), `FirmConsentTextVersion` (`sa8-esign.prisma:88`), `StaffNotificationPreference` (SA-8) |
| Country pack container (SA-01) | `CountryPackVersion`, `CountryPackDraft`, `CanonicalField`, `FormEdition`, `PackWorkPin`, `PackTransferJob` (import, export, clone), pack-authoring jobs and review services |
| Built import writes to | `party`, `document`, `note` targets (`apps/api/src/import/targets/`); re-keying those tables must not break import |

**Defects that landed on `dev` with AG02-ME1 (fix in Stage 0):**
- **Ruling 1 violation.** Migration `20261111120014_ag02_k11_firm_config_unset_defaults` is on `dev`. `firm-config.service.ts` states "NO DEFAULT ZONE, NO DEFAULT CURRENCY" (comment block above `FirmConfigService`). Ruling 1 (D-3) requires both filled at firm creation. Fix forward: a new migration and a fill at firm provisioning (SA-02), not an edit of the merged migration.
- **Lead-note host.** `crm/intake/lead-arrival.service.ts:239` saves the first note with `LEAD_ENTITY_TYPE`. AG02-D10(11), BUILD-40 and AG-13 Chapter 1 (attach model, rule 3) put it on the person (`PARTY`) with a `LEAD` context tag; AG-13-20 rule 6 and AG13-D12(1) give notes, reminders and time entries the same tag as tasks.

**Branches and work outside `dev`:**

| Item | State | Decision |
|---|---|---|
| `origin/feat/AG07-ME1-clients` | Not merged; 1,184 commits not on `dev`, 4,866 files, about +832,000 lines at the 18 Nov fetch (1,099 on 16 Nov, 608 at v1.0); last commit 17 Nov; holds the schema for AG07-ME1–ME6 | ME1 merged before Stage 0 closes, no new scope until then (BUILD-55); then one PR per mini-epic. Notes in §7 |
| AG-13 Tasks plan on `dev` (`Docs/build-planning/AG-13-Tasks/`, commit `eef976e41`) | Plan only, no code; branch base `feat/AG07-ME1-clients` | The F3-tasks work plan, after four corrections (§7) |
| `xpatready` Studio (`ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio`) | Prototype, about 100 tables including its own case, person and filing tables; "no automatic production-merge" (AIW-D285) | A reference for CF1–CF6, not the spec: where it differs from the epics, the epics are the rule (D-26, narrowed; BUILD-62). Never merged |
| Local `feat/xfa-engine`, `feat/xfa-viewer` | XFA engine, not pushed; a finished proof of concept (BUILD-62) | The dev team builds the server writer and the form viewer from the cards and may reuse its code (BUILD-63). Client G, or the product owner with Client G's OK, pushes `a01197278` as the frozen, annotated tag `poc/xfa-engine-2026-10-20`: reference only, never merged (BUILD-64) |

---

## 3. Packages

Scope rule for every package: **build only what the next consumer needs, behind a stable contract.** A package grows when a consumer needs more. ID counts per package, and how many are still to build, are in the coverage file §2.

### 3.1 Foundation

| # | Scope | Requires | Produces | Skill | Size | Stage | Needed by |
|---|---|---|---|---|---|---|---|
| F1 | Person, client file, case core; non-Owner prospect and client permission keys. The client ports AG-07 needs are already on `dev` (`crm-client-ports.module.ts`, 13 tokens, delivered with AG02-ME1; BUILD-58) | Party spine and client ports on `dev` | Person / client / case read and write contracts | Backend | L | 1 | S1 |
| F2 | Attach-to-anything model `(entityType, entityId)` + `firm_id`; one visibility rule (AG-7-90, SA6-D6); the person-level parent kind; the context tag (`contextType`, `contextId`) on tasks, notes, reminders and time entries (AG-02 C3.7, AG13-D12(1); field names are the contract owner's); the note client-visible flag and share key; where case and client documents attach (open part of AG02-P22) | F1 | Attach contract; visibility check | Backend | M | 1 | F3-core, F3-tasks, F5, AG07-ME3, any portal read |
| F3-core | One reminder type with two creators (BUILD-30; AG-13-10 a person creates, AG-13-11 the Conductor creates, AG-13-12 – AG-13-16; AG-13-72 "Remind me if no reply" is J9); notes upgrade (AG-13-20 – AG-13-25: rich text, visibility, mentions, pin, firm-scoped edit and delete, Undo and Recently deleted); one read-time timeline with a source registry (AG-13-30 – AG-13-34); audit hook-up (AG-13-40 – AG-13-45, with the before-and-after values of AG13-D9 and the CSV export of AG13-D14(5)); time entries with the live start/stop timer and manual entry (AG-13-50 – AG-13-52, AG13-D3); the context tag on notes, reminders and time entries (AG13-D12(1)) | F1, F2 | Timeline source contract; reminder contract; note contract. Backend lead's choice under BUILD-38 (AG13-D14(18)): the attach model, the four activity modules, the read-time timeline and the single reminder table; the product behaviour is fixed (BUILD-39, BUILD-30, BUILD-40) | Backend + frontend part via F9 | L | 1 thin → 2 | S1 (thin), F3-tasks (interfaces), AG07-ME3, J3/J4 hourly fees |
| F3-tasks | AG-13 Tasks: 16 IDs (AG-13-1–6, 8, 60–64, 67–70; AG-13-68 is the task half only, the Waiting-on-us half is J9); AG-13-5 My Tasks has a reminders lane beside the tasks (AG13-D10(3)); until the Notification Doer is built, AG-13-61 raises its four events and sends no notice, and the work shows in My Tasks, the reminders lane and Needs you (BUILD-27, AG13-D14(16); AG-13-61 rule 5; the Doer must land before or with J1 / AG02-ME2 and before go-live, AG02-D31); work plan on `dev` with the §7 corrections | F2 contract incl. person parent kind; F3-core timeline and reminder interfaces (stubs allowed); AG07-ME1 on `dev` | `agent/task:*` keys, `task.*` events, real `TASK_PORT` / `TASK_CREATE_PORT` | Backend (+ task screens) | M | 1–2 | AG-07, lead flow (`LeadRepChangedService`), staff handover (AG1-D5) |
| F4 | Send path with consent and the SA-05 send record from the first send; no-login links (AG-10-85); notifications through the AG-11 Notification Doer (BUILD-27; AG-13-61 sends no notice until it is built; the Doer lands before or with J1 / AG02-ME2, and Release 1 does not go live without notices, AG02-D31); conversations. AG-10 v2.2 chapters 1, 2, 3, 5, 6, 8 and 10 are F4 (chapter 4 rules, filing, dedupe and the notice event too; chapter 6 AG-10-79 also J1); the Connections screens (chapter 4, AG-10-43, AG-10-84) are F12; chapter 7 is J8; chapter 9 is J9 | SA-8 tables (`ClientMailOutbox`, `ClientChannelOptOut`, `FirmConsentTextVersion`); F7 for templates | Send contract; no-login link service; notification events | Backend (mostly built) + frontend | L | 2 (thin first) | AG02-ME2 thanks email, ME4 composer, ME5, ME7, J3, J6 |
| F5 | Documents: upload, status, Request a document, no-login upload; one Document model; Recently deleted screen (AG-16-65); the client upload component with bulk drop, camera capture and the password prompt (AG-9-3, AG-9-4, AG-9-69; CP-1-97 reads it); return reasons (AG-9-72); "Can't send this?" (AG-9-73); Move (AG-9-71), ZIP download (AG-9-74) and the document events (AG-9-75) | F2 document host | Document contract | Full stack | L | 2 (thin first) | J3, AG07-ME3, J6 |
| F6 | Settings plumbing: Services list and stored defaults (MS-D18), timings (X-5), offices, time zone, business hours and closed days (AG16-6), suggested holidays (needs L5 holiday list) | F1; the CF1 programme-list contract (frozen), so pack-programme Services follow SA-1B-270 (BUILD-59). The firm's own services may be built first | Services read; open-day calendar (replaces the `[]` stand-in) | Full stack | M | 2 | AG02-ME3, AG07-ME2, F3-tasks working-day dates (AG-13-69) |
| F7 | Firm templates layer and merge fields (AG-12 on SA-05); template picker incl. approved WhatsApp templates; the **Automatic messages page** (AG-12-52, -56, -112, -113; the usable page also needs AG-12-114 (F6), -115 and -127 (J4), -117 to -120 (J9) and -123 (J8), each built in its own package) | `AutomaticMessageSetting`, `TemplateGuardNote` on `dev`; SA-05 content (L5) | Template render contract; Automatic messages settings | Full stack | L | 2 | AG02-ME2 (thanks email), AG02-ME5 (recipes, Message many), J3 retainer template |
| F8 | Import engine core (AG18-ME1) **and its screens** (upload, mapping with program mapping AG-18-10, trial run, review list; program mapping serves the lead import's "Interested in" and the J8 case target, AG18-D57); undo of a whole batch, 14 days fixed (AG-18-38 – AG-18-40, AG18-D17; chained undo is Add when needed, L6); the Owner's once-per-firm data-transfer statement (AG-18-49, AG18-D18); the same-file check (AG-18-98); saved mappings and the country check (AG-18-11, AG-18-14); the batch list and the "N clients not started" count (AG-18-56, AG18-D15); the per-record quiet state (AG-18-59, AG-18-67, AG-18-68); `agent/import:*` keys replacing `agent/firm:import` (AG-18-82); remove the mock wizard beside the real page. Start is J9 (AG-18-62, AG-18-63, AG-18-72, AG-18-73); Pause is Add when needed (L6) | Import engine and target registry on `dev` | Import target contract | Backend (mostly built) + frontend | M | 2 | AG02-ME2 lead import, AG07-ME6 (J8: AG-18 Core targets), L6 (AG-18 Add when needed items) |
| F9 | Shared screen parts: data table, record panel, one timeline (merge the three frontend variants), upload | — | Screen parts library | Frontend | M | 1 | Every screen |
| F10 | Thin automation core (AG-11 engine that runs follow-up) **and a thin Needs you list**: approval items with Send, Edit and Don't send, never run by themselves, audited (AG-11-55 – -62); "Ask me first" on the Automatic messages page waits here (AG-12-49; AG12-D38). Fallback if the backend lead finds the list delays the walking skeleton or F4: see the note under this table | Job queues, outbox, F4 | Rule run contract; approval item contract | Backend | M | 2 | AG02-ME5; J4 Deposit request; "Ask me first" on any row |
| F11 | Client portal shell: sign-in, activation, devices, home, profile, language (CP-01); staff-side invite, activation and access state (AG-15) | Portal sign-in on `dev`; F4 for invite email; the firm's web address shows its branding and scopes sign-in within the built login (CP1-D11); client two-step optional (AG16-23; DEV-TASKS C6) | Portal shell; invite contract | Frontend (backend for invite) | L | 2 | AG07-ME1 invite button (or behind a port), J3 signing page, J4 pay page, J6 |
| F12 | Connections screens: mailboxes, calendar, Zoom, WhatsApp (direct to Meta, with coexistence onboarding, SA8-D51), payment account (AG-16, SA-08); team list connection column (AG-1-76) | SA-8 connection backend on `dev` | — | Frontend | S–M | 2 | AG02-ME4 composer, ME7, J2 booking, J4 payments |

**F10 fallback (AG12-D38, AG12-D42(9); approved by the product owner).** The backend lead confirms that the thin Needs you list fits F10. If it delays the walking skeleton or F4, the waiting item shows on the case money tab with Send, Edit amount and Don't send until J9 builds the list; this has no user-facing effect, and Release 1 goes live once (BUILD-50).

**Hard gate:** the contract owner freezes the F2 attach contract, including where case and client documents attach, **before** anyone builds F5, AG07-ME3 or F3-tasks.

### 3.2 Journeys

| # | Journey (end to end, demoable) | Main cards |
|---|---|---|
| J1 | Lead arrives → worked → Engage → follow-up | AG-02 (ME1–ME5, ME7), AG-18 lead target, AG-10, AG-13, AG-03 assessment at the end; needs the AG-11 Notification Doer (F4 notification sender) before or with AG02-ME2 (AG02-D31) |
| J2 | Book a consult, free then paid | AG-04, AG-06 paid consult, public booking page |
| J3 | Retainer → signed → becomes a client | AG-05 incl. the Fees panel (AG-5-64), AG02-ME6, AG-01 licence and signature, CP-01 signing page |
| J4 | Get paid: deposit, invoice, trust, pay link | AG-06, CP-01 pay page |
| J5 | Open a case: team, stages, checklist, documents | AG07-ME1, ME2, ME3, AG-09 (checklist seam AG-9-35, Replace and Remove AG-9-67, bulk request AG-9-9, To file list AG-9-68, translation and age AG-9-64, reuse AG-9-30, delete and restore AG-9-56 – AG-9-58) |
| J6 | Questionnaire and client portal, email-first (AG16-92) | AG07-ME7, AG-15, CP-01 wizard and case view; AG-09 F5 cards the portal needs (request and no-login upload AG-9-6, AG-9-7; client upload component AG-9-3, AG-9-4, AG-9-69; return reasons AG-9-72; AG-9-73) |
| J7 | Forms → readiness → submission | AG07-ME4 with the form viewer, ME5, the server writer and the barcode read-back from CF4 (BUILD-63, BUILD-65), AG-19 parts |
| J8 | Government steps → decision → close | AG07-ME5, ME6, AG-11 Minder (AG-13-65, -66); AG-18 Core import (AG18-D38, AG18-D45): the case and key-date targets (AG-18-23, -25, -27, -28, -95, -100, -102), which read the saved program maps of AG-18-10 (built in F8, AG18-D57), and the people and client targets (AG-18-85, never after the case target), and the rest of Core as AG-18 v2.3 Part A "Build in two steps" lists, built once on the F8 engine by the developer who builds the case rules they call, so the J8 tests of AG-7-63 and AG-7-64 run on real code; no stub. The backend lead may place Core just before go-live instead of in J8 (AG18-D45(3)) |
| J9 | Automation recipes, home screen (Needs you sections), reports, AI Doers | AG-11 (the Needs you list itself is built in F10; J9 adds the home-screen sections, Done for you, due-time reminders and recipe counts, AG-11-63, -64, -65, -115), AG-14; AG-18 Start (AG-18-62, -63, -72, -73; they need the AG-11-95 simulation and the AG-10-55 send check) and the Owner's two import items in Needs you (AG-11-60 (c)); Pause is Add when needed (L6) |
| J10 | Corporate / LMIA, PDF Studio breadth | AG-17, AG-19, SA-01B Chapter 11 |

### 3.3 Lane C — content configuration (SA-01B inside ERv2)

SA-01B is built inside ERv2 on SA-01's container (D-26). Studio is the reference build: its engine logic (resolver, conditions on ERv2's 11-operator contract per AIW-D264, scoring, answer-key tests, form field maps, AI drafting) is ported where it fits ERv2's contracts; its sample content is loaded through `PackTransferJob` import. Studio's case-side tables are not ported. **Studio is a reference only.** Where it differs from the epics, the epics are the rule: whoever carries Studio code over follows the epic, and QA tests against the epic (D-26, narrowed 13 Dec: "Spec wins, Studio as is"; BUILD-62).

**Packages and engine modules.** The engine architecture (`ENGINE-ARCHITECTURE_v1.2_2026-12-15.md`, `studio-and-forms/` in this workspace, at the root of the developers' folder) cuts the same work into ten modules, M1 to M10, each with one mini-epic, SA1B-ME1 to SA1B-ME10 (BUILD-61). Its §6.1 links them: CF1 = M7, M8, M10 and the Chapter 6 cards of M5; CF2 = M1, M2; CF3 = M4; CF4 = M3; CF5 = the Chapter 7 cards of M5; CF6 = M6; J10 = M9. Nine cards are placed in another package than their chapter's: SA-1B-33, SA-1B-34, SA-1B-90 and SA-1B-130 in CF6; SA-1B-97 in CF1; SA-1B-104 and SA-1B-214 in CF2; SA-1B-219 and SA-1B-285 in CF3. The guide's Card index shows each card's package; each card is built with the mini-epic that holds it. The build order in its §6 applies inside the engine only. Between packages, the order in this plan decides (BUILD-32 (4)). One need runs the other way: the copy test in CF4 reads the answer-key record of SA-1B-296, which CF6 builds later; until then CF4 uses a placeholder.

| # | Scope (SA-01B chapters) | Requires | Produces | Size | Needed by |
|---|---|---|---|---|---|
| CF1 | Resolver core: programme structure and resolver (Ch6), facts and sources (Ch9), versions, pinning, adoption, time rule (Ch8), what firms may change and scale rules (Ch10). **Starts with a mapping spike:** Studio tables against ERv2 tables for the resolver and the pin | SA-01 container; F1 | Resolver contract; per-filing pack pin | L | AG07-ME2 (pin at case open), AG07-ME7 |
| CF2 | Library (Ch2) and document master (Ch3) | CF1 | Field and document-type reads | L | AG07-ME3 checklists, AG07-ME7 questionnaire |
| CF3 | Rules, scoring, reference tables, assessment (Ch5) | CF1 | Scoring tables | M | AG-03 (end of J1), AG07-ME7 |
| CF4 | Forms and portal screens (Ch4), incl. SA-1B-32 and SA-1B-175 (Chrome extension: Release 1, a beta after the portal sheet, design-partner firm first, SA1B-D69, SA1B-D94(8); counsel checks IRCC's account terms before the build) | CF1, CF2 | Form lines and editions; the server writer for XFA forms, the engine parts it needs, the comparison with the answer key and the barcode read-back (BUILD-65, SA1B-D233); the release re-check of every form edition, whose viewer part AG07-ME4 adds (SA1B-D234) | M | AG07-ME4 (Prepare for filing and the validated-copy upload call the writer and the read-back, and the form viewer adds to the same engine; the CF4 developer owns the shared engine and reviews those additions, enforced as §11 risk 5 says; BUILD-63, BUILD-65) |
| CF5 | Steps, deadlines, key dates (Ch7) | CF1 | Step and key-date reads; decision terms | M | AG07-ME5, AG-11 Minder (J8) |
| CF6 | Authoring workflow: sources, AI drafting, review, publishing, change watch (Ch1); SA-01 validation report (SA-1-51) | SA-01 container | — | M | Before the real content load |

### 3.4 Lane L — launch readiness (Super Admin)

| # | Scope | Size | Needed by |
|---|---|---|---|
| L1 | Platform safety and support: maintenance mode and platform banner (SA-12-20, -22, -23), Owner MFA reset (SA-2-43), the firm's own two-step reset for staff (AG-1-78, AG01-32), support-session banner (SA-2-17), SA-10 support tickets incl. the firm-side ticket and the "Allow support to make changes" toggle (AG-16-63, -64) | M | Go-live |
| L2 | Compliance console: SA-11 screens on the built backend — audit search and export, per-firm access report, data requests, legal hold, breach register, data-location statement (SA-11-32, SA-8-31), erasure kill switch (SA-12-33); IP addresses in the activity log kept up to 2 years, as built, and the IP-key sweep pauses for a firm under legal hold (SA11-D16) | M | Go-live (AG16-21(7) promises delete-my-data and legal hold) |
| L3 | Platform health and analytics: integrations status page and alerts (SA-8-26, -27, -63, -65) first, then SA-09 Business and Usage pages | M | Health before the load test; analytics before go-live |
| L4 | Commercial launch: launch plans and prices (SA-3-67), feature keys per module (SA-3-52), tax on invoices (SA-4-51), terms (SA-4-65, -73), plan offer (SA-4-88) | S | Go-live (first paying firm) |
| L5 | Content libraries, each with its reader: holiday list (SA-1-73) with F6; letter library, government domains, letter patterns (SA-1-68–72) with J8; deficiency library (SA-1-74) with J7; starter templates (AG-12-128) with F7 / J3; the two client open-item starters (SA-5-103) at go-live | M | The journey that reads each one |
| L6 | Go-live: first Owners (SA-7-39); go-live data migration: only the AG-18 Add when needed items, each built when its trigger happens (AG18-D45): adapters AG-18-90, -91 (the framework ships in Release 1; Officio and CaseEasy each ship when its export sample is checked, AG18-D39; trigger: the first firm on that system signs and sends a sample; go-live does not wait for an adapter sample); documents, zip and the Reader AG-18-31 – -36, -78, -101 (trigger: the first firm that brings its files); old emails AG-18-30 and opening balances AG-18-99 (trigger: the first firm that asks); assisted migration AG-18-79, -46 – -48, -50, -89 (trigger: the first firm that asks support to import for it; runs inside the support session the Owner allows, SA-2-28; no new platform key (AG18-D16); needs the support-session scope change, DEV-TASKS section Q row Q1, and the "What should support do?" line on SA-2-28's grant screen, which is built (AG18-D36, AG18-D51); AG-18-49 is in F8); Pause client automations AG-18-71, -87 (trigger: the first firm that needs to pause a started client); chained undo (trigger: the first firm that asks to undo a chain in one step) and the two WhatsApp consent columns (trigger: the first firm that brings WhatsApp consent from its old system). The Core import is in J8, not here; release gates — every background switch on in staging and production with the startup check (BUILD-57, §10 rule 17), test to live switch (SA-8-13), Google and Microsoft app registrations (SA-8-23), SES production (SA-8-45), Google CASA (SA-8-68), load test, every form edition re-checked on the launch build (SA1B-D234, §10 rule 18) | L | Last; **CASA and SES production start in Stage 0** |

---

## 4. Rules for consumers of the foundation

1. **Consume through contracts and ports.** No second copy of the timeline (AG-13, D-7), documents (AG-09, one Document model), tasks (F3-tasks), reminders (F3-core) or notifications (AG-11, BUILD-27).
2. **Store history from the first write.** AG-14 reports need stage-move history, the owner at close, `ClientFile.originProspectId` at conversion, and invoice facts (Service tag, disputed, write-off, tax name per line). J1, J3 and J4 packages store them from day one.
3. **Every send carries the SA-05 send record** from the first thanks email (AG-12-92, -93).
4. **Every package declares its `agent/*` permission keys** in the catalogue seed and passes the capability-map load check. About 150 keys named in the epics are not on `dev`; each package adds the keys its cards name.
5. **Events before notices.** A package may emit an event with no consumer yet (for example `task.assigned` waiting on the Notification Doer); it states this in its acceptance.

---

## 5. Stages

### Stage 0 — Prepare (everything in parallel; nobody waits)

- **Cross-repo CI:** one job that builds both repos and runs the Playwright journey suite on every PR (`playwright.config.ts` needs both repos plus Docker; the frontend's CI runs nothing on `dev`: it checks each push to `staging`, deploys it to QA and tests `staging` nightly, frontend `.github/workflows/ci.yml:1-20` at `4d211f37`).
- **Forward fixes on `dev`:** Ruling 1 (new migration plus fill at firm provisioning); lead-note host to `PARTY` + `LEAD` context. Verify the other v1.0 §7 items on `dev` (§12).
- **AG-07 branch (BUILD-55):** land AG07-ME1 on `dev` (§7). Until it is merged, the branch takes only work needed to land ME1; no new scope.

**Stage 0 closes only when the AG07-ME1 PR is merged to `dev` (BUILD-55).** The AG-07 package lead proposes the merge date; the contract owner records it here: *date not yet recorded*.
- **Frontend: wire before mock (BUILD-56).** Frontend work first wires built backend whose card asks for a screen: F12 (connections, WhatsApp, payment account), L1 (platform banner, maintenance mode), L2 (SA-11 compliance screens on the built governance routes), F5 thin (documents). On 16 Nov, 107 of 545 backend routes had no frontend caller. Never wire the personal-data reveal routes (AG7-D10) or `fx` (DEV-TASKS J20). A new mock-only screen needs the contract owner's sign-off naming the contract it will meet. No new case-management screens until AG07-ME1's contract is on `dev`.
- **F2 contract freeze**, incl. the document host and the person parent kind.
- **F9 start:** data table and record panel, then the one timeline, then upload.
- **CF1 mapping spike** (Studio vs ERv2 tables, resolver and pin).
- **XFA engine:** a finished proof of concept (BUILD-62); the dev team may reuse it (BUILD-63). Client G, or the product owner with Client G's OK, pushes it as the frozen, annotated tag `poc/xfa-engine-2026-10-20` in the backend repo (BUILD-64); once pushed, the tag is also the code's off-machine backup. The engine's plan notes (`plans/xfa*`) are not in git; what happens to them is open (product owner).
- **Long external approvals:** Google verification (at least 10 weeks before launch) and **CASA**, Microsoft publisher verification, Zoom Marketplace, Stripe onboarding type, Meta business verification, Tech Provider onboarding and app review for WhatsApp (SA8-D51), **SES production access**.
- **Spec (on the product owner's instruction):** mechanical fixes (§9); AG-13 Q10/Q11 closures and the AG13-D1/D2 text; foundation sections of AG-09, AG-10, AG-11, AG-12, AG-13, AG-16 into build cards in journey order; the AG-11 Notification Doer card (BUILD-27); `make_miniepics.py` to pull cards from several epics and accept SA and CP IDs; generate AG18-ME1 (it pulls AG-18-92 and AG-18-94 as AG02-ME2 does, AG-18-85 as AG07-ME6 does, and the new AG-18-101, AG-18-102, AG-18-103); apply the 10–14 Nov rulings (now in the decision log) to the epic texts, each epic's "Decisions that change this epic", and the AG-13 Tasks plan corrections. *Status 19 Nov:* done: the AG-13 Q10 and Q11 closures (§9) and the Notification Doer card (AG-11-128). Still open: `make_miniepics.py` takes only AG-02 and AG-07 cards plus SA-06 parts, so no foundation package has a mini-epic yet; AG18-ME1 is not generated. Not re-checked: the mechanical fixes, the foundation build cards and the 10–14 Nov rulings in the epic texts.

### Stage 1 — Walking skeleton (AG02-ME1 end to end on `dev`)

- **The path at the end:** add a lead **by hand** → owner, Unassigned, Take it → the person and lead screen with a task and a note on one timeline → the shared client file.
- **Named items (BUILD-56):** (a) the pipeline screen calls `/crm/leads`, `/crm/people` and `/crm/companies`; delete the `/prospects` client (`src/features/pipeline/components/pipeline-api.ts`) and the `MOCK_BOARD` fallback (`use-pipeline-board.ts:65`); (b) backend routes for owner, Unassigned and Take it, filling the empty `crm-assignment` contract (`packages/contracts/src/api/routes/crm-assignment.ts`).
- **What it forces into existence:** F1, F2, thin F3-core, first F9 parts. F3-tasks joins when its gates are met; until then the skeleton task uses the existing port stand-in.
- **Left out on purpose:** the website form (needs F4's thanks email), email sending, documents, templates, import.
- **Done when:** the journey test for this path runs in CI and passes on `dev`.

### Stage 2 — Finish the lead journey while the foundation thickens

| Mini-epic | Waits on |
|---|---|
| AG02-ME2 Leads arrive from every door | Thin F4 (thanks email) and F7 (its template, with person and firm fields, AG02-D20); F8 incl. `agent/import:*` keys (AG-18-82). **No SA-01B gate:** SA1B-D108 removed the automatic questionnaire link from leads |
| AG02-ME3 Engage and pipelines | F6 Services list; AG02-P12 merge route design (backend lead) for AG-2-16 only |
| AG02-ME4 Working a prospect | F4 messaging, F12 mailbox connection (build the rest behind a port). The questionnaire and "Engage and assess" buttons point to the AG-03 card behind a port (AG03-D3) |
| AG02-ME5 Follow-up, Message many, sales numbers | F4, F10, F7 Automatic messages page and template picker (AG-12-125) |
| AG02-ME7 Leads from messages | F4 conversations, F12 firm mailbox and WhatsApp |
| AG-03 Pathway assessment and prospect questionnaire | CF3 scoring tables; AG02-ME3 (Engage); AG-03 rewritten to SA-1B-203 with AG03-D1, D2 and its new prospect-questionnaire card (AG03-D3) |

Foundation and lanes in this stage: F3-core to full, F3-tasks, F4, F5 thin, F6, F7 with the Automatic messages page, F8 engine and screens, F10, F11, F12. Lane C: CF1 first, then CF2 and CF3. Lane L: L3 health part, L5 holiday list with F6.

### Stage 3 — Two tracks

**Track A — money.** Starts when thin F5 and thin F7 exist.

| Step | Mini-epics (to be cut) | Waits on |
|---|---|---|
| J3 Retainer → signed → client | AG-05 chapters **incl. the Fees panel** (a must-fill fee blocks Send, AG-5-9), AG02-ME6, CP-01 signing page | F4, F5 thin, F7 retainer template, F11; AG-05 event names (backend lead). **Publish the retainer read contract first** — AG07-ME2 reads it |
| J4 Get paid | AG-06, CP-01 pay page | J3; F12 payment account; Stripe onboarding approval; AG-06 Q1 (payment provider fact, product owner asks) and Q11 (account type, backend lead) (BUILD-47) |

**Track B — cases.** Starts as soon as AG02-ME1 is on `dev` (done), alongside Stages 1–3. Each mini-epic starts only when its gate is met.

| Mini-epic | Gate |
|---|---|
| AG07-ME1 Clients | The client ports on `dev` (met; BUILD-58); F11 invite (or behind a port until F11 lands) |
| AG07-ME2 Open a case and team | Retainer read contract (J3); F6 Services list; AG02-ME6; **CF1 resolver and pin** |
| AG07-ME3 Stages, checklist, case timeline | F3-core timeline contract; F5 Document contract; CF2 (no own case timeline, no own document table). The checklist line holds Needed and Not needed; the document holds Received, Accepted and Needs replacing (AG07-D29) |
| AG07-ME7 Questionnaire tab and case data (J6) | CF1 facts; CF2 fields; F11 |
| AG07-ME4 Government forms (J7) | CF4 form lines and editions, the server writer, the engine parts it needs, the comparison with the answer key and the barcode read-back (BUILD-65; the viewer trial runs both checks on the viewer's final PDF, SA1B-D233); backend lead: D9 Q146; L5 deficiency library |
| AG07-ME5 Readiness to submission and government steps (J7, J8) | AG07-ME7, AG07-ME4; CF5 steps and key dates; CF1 filing pin |
| AG07-ME6 Decision, close, fees, linked cases, import (the case and key-date targets, AG18-D38; AG-18 Core, AG18-D45), offices (J8) | J4 (trust panel); F8; CF5 decision terms; L5 letter library; AG-11 Minder |

J6's client fill wizard (CP-01) belongs to Track B.

**J2 Booking** runs in Stage 3 once F12 exists. **Free booking is built without waiting for the external approvals**: the approvals gate launch, not the build (developers use test accounts). Paid booking after J4; a new paid type starts with "When booking" if the firm's trust card account is connected, else "After the consult" (AG04-D23). Includes the public booking page.

### Stage 4 — After the two tracks

- **J9:** AG-11 recipes, the home-screen Needs you sections, Done for you, due-time reminders and recipe counts (the Needs you list itself is F10), AG-14 reports (on history kept since J1, §4 rule 2), AI Doers. AG-14 follows R19 with AG14-D1 – D3 (one dashboard with sections, the report key for firm-wide figures, measures on existing dates); the unassigned badge counts each lead or prospect once (AG02-D21); the visual automation builder is Release 2 (AG11-D19).
- **J10:** AG-17 corporate / LMIA, AG-19 PDF Studio breadth, SA-01B Chapter 11.

### Lanes C and L

Run alongside Stages 1–4. Each package starts when its inputs exist and must finish by its "needed by" gate (§3.3, §3.4). L6 finishes last and is the go-live gate for its release gates. Core import must finish before the first firm goes live; the Add when needed items follow their triggers (AG18-D45). The go-live gate does not wait for an adapter sample (AG18-D39).

---

## 6. Roles and safeguards

**Roles** (who holds each role is in the staffing sheet):

| Role | Responsibility |
|---|---|
| Product owner | Product rules and rulings; spec fixes; subject expert |
| Contract owner (backend lead) | Approves every contract a package freezes; owns the contracts package; storage and implementation calls (D-6) |
| Package lead | One per open package; delivers it to its acceptance |
| Reviewer | Every PR has a reviewer other than its author; backend PRs touching tenancy, auth or money get a second backend reviewer |
| Content lead (lane C) | Runs Studio as the reference; owns the CF mapping |

**Safeguards:**
1. **Cross-review** as in the Reviewer role. A frontend developer's first PRs are reviewed by the most senior frontend developer.
2. **Junior work is cut smaller,** and each card names its screen states (empty, loading, error).
3. **Screens compose F9 parts** instead of inventing patterns.
4. **Work-in-progress limit:** backend at most one slice ahead of its frontend.
5. **Concurrency limit:** at most one package writes migrations in a contract area at a time; at most two packages open per contract area. Generated files are regenerated, never merged by hand.
6. **No single holder:** every package with only one person on it has its PRs reviewed by someone who could take it over.

---

## 7. Notes for branches and in-flight work

### `dev` — forward fixes
1. Ruling 1: new migration giving firm time zone and currency a value at firm creation (province, else the pack default; currency CAD); fill at SA-02 provisioning. Do not edit the merged migration.
2. Lead-note host: `PARTY` with a `LEAD` context tag (`lead-arrival.service.ts:239`).
3. Verify on `dev` the remaining v1.0 §7 AG-02 items (phone defect `person-create.ts:91`, free-email domain `firm_id`, `engageRequestId` rename) — see §12. The 11 ports landed (BUILD-58).

### `origin/feat/AG07-ME1-clients` — landed as mini-epic PRs
BUILD-55: ME1 is merged before Stage 0 closes; until then the branch takes only the steps below and fixes found in review, no new scope. Step 5 comes first. ME2 – ME6 then land in order, one PR each, each from a fresh branch off `dev`.

1. Re-stamp its migrations after AG02-ME1; regenerate generated files.
2. Bind dev's client ports in place of the AG-02 stand-ins. Done on the branch at the 18 Nov fetch, except two documented stand-ins that stay: the handover client-file count (`case-handover.service.ts:147`) and the employer-contact read (`case-people-sql.ts:18`) (BUILD-58).
3. Apply AG-07 v3.13 deltas: drop the old questionnaire columns, add `familyLinkTokenRef`. (AG-07 is now v3.16. The v3.14 – v3.16 changes are card rules; under BUILD-55 they land in the mini-epic PRs after ME1, except BUILD-36, which is step 4.)
4. Change `client.events.ts:107` to `CASE` plus the pack's case type (Ruling 2, D-4).
5. Remove `Docs/build-planning` from the branch (918 log files on 16 Nov, 1,981 at the 18 Nov fetch) before any other step.
6. Replace the branch's own case timeline with F3-core's, and point its `CaseDocument` checklist line at F5's Document when those contracts exist; the line keeps Needed and Not needed (AG07-D29).

### AG-13 Tasks plan (`Docs/build-planning/AG-13-Tasks/` on `dev`) — four corrections before its T0 freeze
1. Drop the new `agent/task:restore` key: restoring uses the delete key; the deleter, Owner and Admin restore (AG16-104, `TEMPLATE-MAP…:957`).
2. Visibility per SA6-D6: a task on a client or case follows that record's visibility; a task on a person follows AG-7-90; `view.own` / `view.all` cover unattached tasks only; unassigned tasks are visible to `view.all` and `assign` holders; the assignee of a task on a restricted record sees and completes it (AG-13-67, AG-13-5, AG-13-62; SA6-D6; the assignee's right to complete is AG13-D10(1), AG-13-8).
3. C1: template due dates in calendar days (AG13-D1; AG-13-4, BR-6), not working days. Template offsets are zero or more; a negative value is refused on save (AG13-D10(4)).
4. T7: reopen leaves subtasks as they were (AG13-D2; AG-13-8, AG-13-3).
Plus the F3-tasks gates (§3.1): F2 contract sign-off incl. the person parent kind made inside F2; F3-core interfaces; AG07-ME1 on `dev`.

### `xpatready` Studio
Reference only (D-26, narrowed; AIW-D285). Report integration gaps to the CF1 mapping; never merge.

### Everyone
- Generated files (08/09 seeds, openapi, route inventory) are never merged by hand. Merge one PR at a time and regenerate.

---

## 8. Rulings and decisions behind this plan

**Recorded in the decision log on 14 Nov:** D-1 – D-17 as BUILD-33 – BUILD-46 (D-6 and D-10 together as BUILD-38; D-12 – D-14 as BUILD-43), D-18 – D-20 as BUILD-28 – BUILD-30, D-22 and D-23 as AG13-D1 and AG13-D2, D-25 and D-26 as BUILD-31 and BUILD-32. D-21 and D-24 apply earlier decisions and carry no new ID.

**Recorded in the decision log on 15 Nov:** the four process rules of §10 rules 11 – 14 as BUILD-48 – BUILD-51 (section "Product Guide — process decisions").

**From v1.0 (10–13 Nov), with status:**

| ID | Decision | Status in v1.1 |
|---|---|---|
| D-1 | Thin foundation, walking skeleton, journey slices cut into mini-epics | Kept; lanes C and L added |
| D-2 | One AG-02 line; the other branch closed (tests kept as reference) | Done (merged) |
| D-3 (Ruling 1) | Firm time zone filled at creation from province, else the pack default; currency CAD; never empty | Kept; violated on `dev`, fix forward (§7) |
| D-4 (Ruling 2) | New client's route = `CASE` plus the pack's case type | Kept |
| D-5 (Ruling 3) | Free-email list storage and `website_domain` are the backend lead's call | Kept |
| D-6 | Spec = behaviour (product owner); storage and implementation = backend lead | Kept |
| D-7 (Ruling 4) | One timeline per record, home AG-13; AG-10 history is a filtered view | Kept |
| D-8 (Ruling 5) | AG02-P57: items on a not-yet-client person follow the lead or prospect they are tagged to | Kept |
| D-9 | New notes staff-only by default | Kept |
| D-10 | A product rule exists only in the decision log or an epic | Kept |
| D-11 | After the lead journey, Track A money and Track B cases | Kept |
| D-12 | No new hire | **Superseded by D-18** |
| D-13, D-14 | Allocation and safeguards by person | **Moved to the staffing sheet** (D-19); safeguards rewritten by role (§6) |
| D-15 | XFA engine stays local until finished | Replaced by BUILD-62 (13 Dec): a finished proof of concept |
| D-16 | Independent-review changes | Kept, except owner assignments (staffing sheet) |
| D-17 | The XFA engine is the one server writer; AG07-ME4 behind a "form writer" port | Replaced by BUILD-63 (14 Dec): the dev team builds the writer and may reuse the engine |

**Taken on 14 Nov 2026:**

| ID | Decision |
|---|---|
| D-18 | Hire one mid-level frontend developer (staffing sheet) |
| D-19 | The plan is team-agnostic; a separate staffing sheet assigns people |
| D-20 | F3 splits into F3-core and F3-tasks; F3-tasks starts early behind the gates in §3.1 |
| D-21 | F3-tasks follows AG16-104 (restore = delete key) and SA6-D6 (visibility); no new restore key — *applies earlier decisions; not a new ruling* |
| D-22 = **AG13-D1** | Task-template due dates count calendar days. A date on a closed day moves to the last open day before it, but never before the anchor day; if it would, it moves to the next open day. AG-13-69 and AG16-61 (working days for government dates, letters, email tasks) are unchanged |
| D-23 = **AG13-D2** | Subtasks never change on their own, on reopen or on complete; the person unticks what needs redoing; optional subtasks left open stay open |
| D-24 | Bulk "soft-archive" (AG-13-6) is the same mechanism as delete to Recently deleted (BR-14, AG16-21); wording fix only — *applies earlier decisions; not a new ruling* |
| D-25 | Launch-readiness lane L1–L6 alongside Stages 2–4, each with a "needed by" gate; CASA and SES production start in Stage 0; go-live data migration out of J10 |
| D-26 | SA-01B is built inside ERv2 on SA-01's container; Studio is the reference build and test oracle *(narrowed 13 Dec: a reference only; where it differs from the epics, the epics are the rule; BUILD-62)*; CF1–CF6 by chapter; the "SA-01B lead questions" gate on AG02-ME2 is removed (SA1B-D108) |

**Planner's calls under these rulings (overrule if wrong):** F11 and F12 as packages (the hire's lane, expressed without names); Fees panel in J3; Automatic messages page in F7; F8 in Stage 2 with its screens; free booking not gated by approvals; SA-01B Ch9 and Ch10 in CF1, Ch11 in J10; the placements in coverage file §3.

**Already decided earlier (not re-asked):** notifications through the AG-11 Notification Doer, preferences in AG-16 (BUILD-27); time-zone rules (AG01-9, AG01-24, AG16-45, AG16-49, AG16-55, AG16-56, AG16-72); every client action works without a login (AG16-92(2), AG-10-85); Services list owned by AG-02 (MS-D18); forms flow (QD-4, QD-12, QD-15, QD-21 A3).

---

## 9. Open items — settle before the named work starts

**Backend lead:**

| Item | Before |
|---|---|
| Case and client document host (open part of AG02-P22) | F2 freeze |
| AG-13 locked items 1, 2, 3 and 5 (attach pattern, four activity modules, read-time timeline, one reminder type; AG-13 D7.2) are the backend lead's implementation choices under BUILD-38; the product behaviour is fixed (one timeline per record BUILD-39 and AG-13-30, one reminder type BUILD-30, items attach to the person BUILD-40; AG13-D14(18)). Settle the implementation; timeline source registry (AG-13-34) | F2, F3-core |
| AG02-P12 merge route design | AG02-ME3 (AG-2-16) |
| AG-05 event names | J3 |
| AG-07 D9 questions incl. Q146 (where prepared copies are stored) | The AG-07 mini-epic that uses each; Q146 before AG07-ME4 |
| Per-filing pack pin (with the content lead) | CF1 |
| Portal two-step not mandatory (DEV-TASKS C6, AG16-23) | F11 |
| Firm-address lookup and scoped sign-in within the built login (CP1-D11) | F11 |
| WhatsApp coexistence onboarding; confirm the Embedded Signup version (SA8-D51) | F12 WhatsApp, AG02-ME7 |
| Template type or field source for lead fields (AG02-D20) | F7 |
| AG-06 Q11 connected-account type, with SA-08 (BUILD-47) | J4 |
| Pause the audit IP-key sweep for a firm under legal hold (SA11-D16) | L2 |
| Ignore automatic replies (`Auto-Submitted`) in "Remind me if no reply" (AG13-D4) | The AG-13 card AG-13-72 (home of "Remind me if no reply", AG13-D14(22); AG-10-79 keeps the button on the email) |

**Product owner — rulings queue: closed 14 Nov.** Each item is in the decision log, section "Rulings queue of build plan v1.1 — decisions":

| # | Item | Outcome |
|---|---|---|
| 1 | AG-03 v1.5 vs SA-1B-203 | AG-03 is rewritten to SA-1B-203 and the existing decisions; open parts ruled: no outcome override (AG03-D1); "Rules changed since this check" notice (AG03-D2) |
| 2 | Prospect questionnaire screens | One AG-03 card; AG-02 keeps the buttons (AG03-D3) |
| 3 | AG02-P67 lead template fields | Person and firm fields (AG02-D20) |
| 4 | D8.26 required lead-form fields | Moot (SA1B-D108) |
| 5 | WhatsApp provider | Direct to Meta as a Tech Provider; firms pay Meta (SA8-D51, closes AG02-P3) |
| 6 | Paid-consult default | Follows the firm's trust setup (AG04-D23) |
| 7 | AG-06 gate on J4 | Q1 and Q11, not Q2(a) (BUILD-47) |
| 8 | Timer | Live timer and manual entry in Release 1 (AG13-D3) |
| 9 | `CaseDocument` vs AG-9-35 | Needed and Not needed on the line; the rest on the document (AG07-D29) |
| 10 | CP-01 sign-in | Firm address shows branding and scopes sign-in (CP1-D11); client two-step optional (AG16-23) |
| 11 | Employer seats | Release 1, plan extra (AG07-D23(2)) |
| 12 | AG-11-23 visual builder | Release 2 (AG11-D19) |
| 13 | AG-14 vs R19, AG02-P99, SLA | Parked items Release 2 (AG14-D1); report key (AG14-D2); existing dates, no "SLA" (AG14-D3) |
| 14 | AG02-P95 badge | Each lead or prospect once (AG02-D21) |
| 15 | AG-12 Q9, Q11, Q13–16 | Six answers (AG12-D30) |
| 16 | Audit IP vs 7 years | IP up to 2 years, as built; log 7 years (SA11-D16) |
| 17 | AG-1-78 | Already decided (AG01-32); placed in L1 |
| 18 | SA-5-17 second country | Waits until a second country is planned |
| 19 | SA-1B-175 Chrome extension | Release 1 beta after the portal sheet (SA1B-D69, SA1B-D94(8)) |
| 20 | XFA viewer correction store | Spec fix (QD-4, QD-10, SA1B-D125) |
| 21 | AG-13 §13 Q6, Q12–Q14 (closed in AG-13 v2.2) | Q6 built plus SA-11-14 (AG-13-42, AG-13-45); Q12 AG-13-70 rule 3, Q13 AG-13-71, Q14 AG-13-72 (AG13-D4) |

**Still open for the product owner:** AG-06 Q1, asked of the payment provider, before J4; AG-06 Q2(a), with counsel, and Q2(b), with the immigration expert, blocking nothing. Q2(c) was answered on 15 Dec (AG17-D96): unused money goes back to whoever paid it, and no LMIA cost is recovered from the worker.

**Closed since v1.0:** AG-13 Q10 (AG16-104), AG-13 Q11 (AG13-D1), the Tasks reopen question (AG13-D2), the SA-01B lead-question gate (SA1B-D108), AG-1-42 placement (built: the step-up check is live, `role-assignment.controller.ts:89`, `payment-account.controller.ts:56` at `dc1f0214d`; coverage file).

**Mechanical spec fixes (on the product owner's instruction):** about 85 lines — stale AG-08 references (recount first), time-zone wording in AG-11 and AG-13, Services wording in AG-16, old record-type names in AG-10 and AG-15, AG-10's notification and timeline claims, Ruling 2 in AG-07 and AG-02, AG-13 §13 Q10 and Q11 closed, AG-13-6 "soft-archive" wording (D-24), AG-13-4 calendar-day rule (AG13-D1).

---

## 10. Team rules

1. Push daily.
2. One mini-epic per PR, with review (§6).
3. The mini-epic's plan is approved before code.
4. Product rules come only from the decision log or an epic (D-10). A rule marked "owner ratified" anywhere else is not a rule; a planner default on an owner or product question is not a ruling.
5. Design documents live in the repository, not on a laptop.
6. The end-to-end journey suite grows with every slice and runs on every PR (Stage 0 CI job).
7. Spec = behaviour (product owner); storage = backend lead (D-6).
8. Backend at most one slice ahead of its frontend.
9. Consume shared blocks through contracts; never build a second copy (§4).
10. Every package declares its permission keys and passes the capability-map load check (§4 rule 4).
11. **Ready to start (BUILD-48).** A package lead starts work only when every package in its *Requires* column is merged to `dev`, every §9 open item and open question named for the package has a decision ID, and the contract owner has frozen every contract the package reads. The package lead checks; the contract owner confirms. Until then the package may be planned, but no code is written.
12. **Product-owner acceptance (BUILD-49).** After QA passes, the product owner walks the package's worked example from its story on `dev` and says "this is what I meant" or names the gap. A code gap goes back to Build; a spec gap is raised as a question naming the card ID and gets a decision ID (rule 4). If the product owner cannot, the stand-in named in the staffing sheet accepts.
13. **Released (BUILD-50).** A package is released when all its mini-epics are merged to `dev`, its end-to-end journey test passes and the product owner has accepted it. The contract owner records the release. Released does not mean shipped to firms: Release 1 goes live once, through lane L6 (§3.4).
14. **Done checklist for every mini-epic PR (BUILD-51; the backend lead may propose amendments).** (1) Every input is checked by a schema. (2) Tests pass, including the end-to-end journey job (rule 6). (3) The audit entries the cards name are written. (4) Permission keys are declared and the capability-map load check passes (rule 10). (5) Every screen names its empty, loading and error states. (6) Anything the client must do can be done from the email, without a login (AG16-92). (7) The product warns and never blocks; its text names no regulator (Rule 7). (8) History is stored from the first write (§4 rule 2); every send carries the send record (§4 rule 3).
15. **The AG-07 branch lands first (BUILD-55).** Stage 0 closes only when the AG07-ME1 PR is merged to `dev`. Until then the branch takes no new scope; `Docs/build-planning` leaves it first; ME2 – ME6 follow in order, one PR each, from fresh branches off `dev`. The AG-07 package lead proposes the ME1 merge date and the contract owner records it in §5.
16. **Wire before mock (BUILD-56).** Until Stage 2 starts, frontend work first wires built backend whose card asks for a screen. A new screen on mock data only needs the contract owner's sign-off naming the contract it will meet. Case-management screens wait for AG07-ME1's contract on `dev`. Routes a decision withdrew are never wired.
17. **Background switches on before launch (BUILD-57).** A background job behind a switch that is off by default counts as Built when its code is reachable; the card note names the switch. Every such switch is on in staging and production, and a startup check fails the deployment when a required switch is off (DEV-TASKS O8). Switches today: `WORKER_RUNTIME_BOOTSTRAP_ENABLED`, `SEARCH_PROJECTION_ENABLED`, `IMPORT_RUN_ENABLED`, `WEBHOOK_DISPATCH_ENABLED`, `PACK_TRANSFER_ENABLED`, `FIRM_DELETION_SWEEP_ENABLED`, `TEMPLATE_NOTICE_EMAIL_ENABLED`, `AUTH_AUDIT_OUTBOX_DRAIN_ENABLED` (`apps/worker/src/config/env.ts`; nothing under `infra/` sets them).
18. **Release re-check of the forms (SA1B-D234).** A code release that changes the server writer, the XFA engine or the form viewer reaches firms only after a machine re-check of every form edition. Every family of each edition's answer-key sample is written again, and made through Approve & download where its viewer is on, then compared with its answer key and, exactly, with that family's reference copy (the copy that passed last time; SA1B-D235). A person checks in Adobe Reader only a copy that changed. A wrong value, or a failed check on a changed copy, holds the release. The person shipping the release confirms the result list with one checklist line. The owner of CI and releases decides where and when it runs (for example on every release candidate on staging) and makes it required before production; this is settled before CF4 (SA1B-ME3) builds the re-check. The launch build is re-checked the same way (L6). Spec: SA-01B SA-1B-174 rule 8; AG-07 AG-7-109 rule 28; DEV-TASKS AC10 (g).

---

## 11. Risks (most serious first)

1. **Backend capacity during the foundation.** F1–F8, F10 and Track A backend compete. *Mitigation:* scope rule in §3; F4, F8 and F12 extend built backend; F3-tasks taken as its own package.
2. **Freezes before gates.** F3-tasks or AG-07 freezing tables before the F2 contract, the F3-core interfaces or the product owner's rulings causes rework. *Mitigation:* §3.1 gates; §7 corrections.
3. **Merging the AG-07 branch is Stage 0's critical path.** The AG-07 branch is far from `dev` and was still growing on 17 Nov (1,184 commits not on `dev` at the 18 Nov fetch). *Mitigation:* BUILD-55 (ME1 merged before Stage 0 closes, no new scope until then, logs off first); §7 order; one PR at a time; regenerate generated files.
4. **The Studio port.** How much of Studio's code ports cleanly is unknown. *Mitigation:* the CF1 mapping spike first; where Studio differs from the epics, the epics decide.
5. **The XFA engine proof of concept is not on `dev`** (local branches; Studio holds a copy, BUILD-62). J7 no longer waits on it (BUILD-63). The team reads it at the frozen tag `poc/xfa-engine-2026-10-20` in the backend repo once Client G, or the product owner with Client G's OK, has pushed it (BUILD-64); until then, the commit is only on the product owner's Mac, and either way the cards are the spec. CF4 (SA1B-ME3) builds the server writer that Prepare for filing (AG07-ME4) and the copy test share (BUILD-63 (3)). It also builds the engine parts the writer needs and the barcode read-back. AG07-ME4 calls them and builds the form viewer on the same engine, so the work runs one way, as §5 gates AG07-ME4 on CF4 (BUILD-65). *Mitigation:* once pushed, the tag is also the off-machine backup of the code (the engine's plan notes are not in git; what happens to them is open, product owner); the CF4 (SA1B-ME3) developer owns the shared engine and reviews the AG07-ME4 developer's changes to it, and how that review is enforced is Client G's call (BUILD-65); who builds CF4 is not named yet (staffing sheet). After launch, a code release that changes the writer, the engine or the viewer is re-checked on every edition before firms get it (SA1B-D234, §10 rule 18).
6. **Junior or new frontend on the lead journey, Track A and the portal.** *Mitigation:* §6 safeguards 1–3; review after the first two PRs.
7. **Single-person packages.** *Mitigation:* §6 safeguard 6.
8. **The foundation grows into a platform project.** *Mitigation:* build a block only to what the next consumer needs.
9. **Product-owner decision time.** *Mitigation:* every question is checked against the decision log, epics and code first; §9 queue, one at a time.
10. **External approvals take weeks.** *Mitigation:* start in Stage 0; they gate launch, not the build.

---

## 12. Not verified

- The v1.0 §7 AG-02 items other than Ruling 1 and the lead-note host, after AG02-ME1 merged: the phone defect (`person-create.ts:91`), the free-email domain `firm_id`, and the `engageRequestId` rename. (The 11 ports are verified on `dev`, BUILD-58.)
- "Built" in the coverage file is the code read of 11 Dec (Built 472, Partial 343, Not built 1,231; backend `8557d1a9b`, frontend `e850adbd`); nothing was run, so it is not a test. Studio's newer commits are not re-checked.
- How much Studio code ports to ERv2 (CF1 spike answers it).
- The state of the external approvals.
- Package sizes are relative guides; confirm when each mini-epic is cut.
