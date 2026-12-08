# R1 re-sort by the founder's rule, 9 Dec 2026 (row R1-RESORT, P-967; additions P-969, P-971, P-972)

**The rule (P-967, the founder's words "Yes, re-sort by my rule"):** Release 1 is the complete product, everything except the AI workers. The AI layer is AG-11 Automation, the 15 "Replaced by AI" items and client-facing autonomous AI (P-960 (2)). The internal assists that a person reviews stay in R1: field mapping C3.1, document reading C6.5 and independent form review C7.5.

**What was re-checked.** Every Later and Won't id of the 8 Dec triage, and every Later and Won't id of the cut list. Each id became R1 unless it is (a) AI layer, (b) retired, a duplicate or replaced elsewhere, or (c) kept out by a founder decision row, which is named. Files: `resort.csv` (one line per id), `count.py` (re-counts every figure below; exit 0 when they match). No immigration value is asserted. Legal points: Unconfirmed: no counsel. **Nothing leaves R1 without the founder's say (P-958).**

| Input | Ids |
|---|---|
| Triage, Later | 422 |
| Triage, Won't | 458 |
| Cut list, Later | 301 ids in 111 rows |
| Cut list, Won't | 6 ids in 5 rows |
| **All re-checked** | **1187** |

## 1. Headline

| Result | Triage | Cut list | All |
|---|---|---|---|
| R1 | 280 | 274 | 554 |
| Out-AI | 89 | 7 | 96 |
| Out-retired | 458 | 7 | 465 |
| Out-founder-row | 53 | 19 | 72 |
| **All** | **880** | **307** | **1187** |

* **554 ids move into R1.** Most of the triage's "depth" and "team says Release 2" calls fall away under the rule, because there is no later phase except AI.
* **Stays out, AI layer:** the AG-11 engine and its approval queue, the AI Writer, Sorter, translate-and-summarise, AI content drafting, and two things the AI readers replace (payment-notice matching from email, the hand-kept government-letter library).
* **Stays out, retired:** AG-8 retired ids: 51 — plus ids the team itself withdrew, merged, struck or turned into pointers. These are not features; nothing to build. The P-971 sweep adds 15 duplicates and anomalies found among the ids that would have moved in (§5b); the requirements guide, they are not built blindly.
* **Stays out, founder rows:** WhatsApp (P-960 (1)), French (P-960 (5)), Quebec (P-568), SMS (P-574), ZIP upload unpacking (P-607 (8)), our own e-signer (P-561), the Chrome "Fill this screen" extension (P-960 (3)), and PDF Studio (P-972, the founder: "firms have Adobe").
* **Who decided** (column `decided_by`): founder = his rule or his own row decides it with no reading needed; Lead on his behalf = P-960 rows (decided under his standing words); AI proposal = a judgement in this re-sort that he may overturn.

| Decided by | founder 588 | Lead on his behalf 47 | AI proposal 552 |
|---|---|---|---|

## 2. Per module: in and out

| Module | Re-checked | Into R1 | Out: AI layer | Out: retired | Out: founder row |
|---|---|---|---|---|---|
| AG-1 | 26 | 19 | 0 | 7 | 0 |
| AG-2 | 72 | 24 | 2 | 43 | 3 |
| AG-3 | 34 | 4 | 0 | 30 | 0 |
| AG-4 | 14 | 11 | 0 | 1 | 2 |
| AG-5 | 15 | 7 | 0 | 6 | 2 |
| AG-6 | 28 | 11 | 6 | 10 | 1 |
| AG-7 | 30 | 23 | 0 | 7 | 0 |
| AG-8 | 51 | 0 | 0 | 51 | 0 |
| AG-9 | 41 | 28 | 1 | 11 | 1 |
| AG-10 | 48 | 19 | 9 | 10 | 10 |
| AG-11 | 90 | 12 | 59 | 15 | 4 |
| AG-12 | 98 | 36 | 2 | 57 | 3 |
| AG-13 | 24 | 20 | 1 | 2 | 1 |
| AG-14 | 21 | 19 | 0 | 2 | 0 |
| AG-15 | 16 | 9 | 0 | 6 | 1 |
| AG-16 | 42 | 13 | 4 | 22 | 3 |
| AG-17 | 6 | 0 | 1 | 5 | 0 |
| AG-18 | 25 | 23 | 0 | 2 | 0 |
| AG-19 | 20 | 0 | 0 | 0 | 20 |
| CP-1 | 49 | 45 | 0 | 2 | 2 |
| SA-1 | 56 | 13 | 3 | 38 | 2 |
| SA-1B | 102 | 45 | 3 | 53 | 1 |
| SA-2 | 12 | 7 | 0 | 5 | 0 |
| SA-3 | 43 | 30 | 1 | 12 | 0 |
| SA-4 | 28 | 24 | 0 | 3 | 1 |
| SA-5 | 49 | 30 | 2 | 10 | 7 |
| SA-6 | 23 | 20 | 0 | 3 | 0 |
| SA-7 | 21 | 16 | 1 | 4 | 0 |
| SA-8 | 32 | 10 | 0 | 14 | 8 |
| SA-9 | 20 | 1 | 0 | 19 | 0 |
| SA-10 | 19 | 11 | 0 | 8 | 0 |
| SA-11 | 8 | 1 | 1 | 6 | 0 |
| SA-12 | 24 | 23 | 0 | 1 | 0 |

Why things stay out, by module: AG-11 is almost all AI layer by the rule (its 12 R1 ids are the C6.5 Reader, the C7.5 Checker and the safeguards those assists need). AG-8, AG-3, AG-12, SA-1, SA-1B and SA-9 are mostly retired or pointer ids. AG-10, SA-5 and SA-8 lose WhatsApp, French and SMS by founder rows, and AG-19 PDF Studio is out by P-972. AG-15 loses five cards that the CP-1 portal file now holds (§5b). Everything else moves in almost whole.

## 3. Kind and AI overlap (P-969), for ids outside the 110 R1 rows and not built

Columns `kind` and `ai_overlap` are filled for every id that no R1.1–R1.110 row in `qa/CAPABILITIES.md` cites and that the triage does not mark built (`-` otherwise).
* **kind:** core (an M-sized piece of a main flow), complex (L-sized, or a third-party link, engine, import or PDF tooling), easy (S-sized refinement), formality (wording, policy or paperwork with nothing real to build; retired ids count here). Cut-list ids take their row's size (S easy, M core, L complex); triage ids are sorted by their words (a mechanical first pass, for planning, not a verdict).
* **ai_overlap**, read against the AI-worker principles (AIW-D84: the platform does every step that must always come out the same, AI only where reading, language or judgement is needed; AIW-D91: the AI layer sits on the deterministic platform):

| ai_overlap | Ids |
|---|---|
| AI worker handles it | 96 |
| build in R1, AI worker reuses it | 362 |
| no AI angle | 719 |

Of the 550 moved-in ids to build: AI worker reuses 362, no AI angle 188. "AI worker handles it" is the same set as Out-AI: those are not built in R1, so nothing is built twice (for example payment-notice matching and the letter library, which the AI readers replace). "Reuses" marks deterministic building blocks the AI workers will drive later (tasks, messages, templates, documents, cases, portal).
* One consequence to know: the AG-11 engine itself is deterministic platform under the AI (AIW-D91), but P-967 puts it in the AI layer, so it is built with the AI workers after R1. R1's deadline reminders, escalation and the missing-document chase stay as fixed rules (P-925, P-960 (2); those ids were already Must and are not re-sorted here).

## 4. Sizing: the wider R1 against capacity

**Method (the cut list's own, README §1–§2):**
* **Size model:** S = 0.5, M = 1.5, L = 3 lane-days per PR-sized row. Cut-list rows keep their own size, shared across their ids. Triage ids are not grouped yet, so they are turned into rows at the cut list's own measured ids per row for that size, with the kind deciding the size (easy S, core M, complex L, formality 0):

| Size | Lane-days | Cut-list rows | Ids | Ids per row |
|---|---|---|---|---|
| S | 0.5 | 114 | 189 | 1.66 |
| M | 1.5 | 98 | 386 | 3.94 |
| L | 3.0 | 5 | 23 | 4.60 |

* **Works model (upper bound):** every row to build costs 2.84 lane-days, what one R1 capability cost to reach Works in the week measured. The given rows (AG-17/CP-9 26, AG-7-109 spike 2) are added as given.
* Ids already built, Partial ids and open-row ids: built (Yes) or cited by an R1 row = 0 lane-days; Partial is counted as work (conservative).

| Kind | Ids | Size model (lane-days) | Works model (lane-days) |
|---|---|---|---|
| core | 264 | 103.7 | 196.3 |
| complex | 82 | 48.4 | 45.8 |
| easy | 191 | 59.2 | 339.5 |
| formality | 13 | 0.0 | 0.0 |
| **Moved in, all** | **550** | **211.3** | **581.6** |

Moved into R1 but already built or cited by an R1 row (cite only, 0 lane-days): 4

Easy work is cheap in lane-days on the size model and dear on the Works model, because the Works model charges every small row like a whole capability.

**Capacity (P-969: full pace through the holidays, no slowdown 21 Dec – 1 Jan).** Pace A: 15.4 lanes x 77% = 11.86 lane-days of row work a day, 7 days a week, holidays included. That is the cut list's scenario A run every day to 15 Jan; the holiday-shaded scenario C is dropped.

| Plan | Size model | Works model |
|---|---|---|
| Cut-list Keep (already R1) | 131.0 | 317.7 |
| Moved in by this re-sort | 211.3 | 581.6 |
| **Wider R1, all** | **342.3** | **899.2** |
| Capacity to 15 Jan freeze, pace A every day (36 days) | 426.9 | 426.9 |
| Margin at 15 Jan | 84.6 | -472.3 |
| Capacity to 28 Feb, no freeze (80 days) | 948.6 | 948.6 |
| Margin at 28 Feb | 606.4 | 49.4 |

* Days of pace A the wider R1 needs: size model 28.9, Works model 75.8 (counted from 10 Dec).
* Old capacity range in the cut list: 285 to 427 lane-days (scenarios C to A).
* Cut list cite-only share: 466 of 1,106 = 42%. Sensitivity: if 42% of the 244 triage "No" ids moved in prove already built, the size model falls by 42.9 lane-days.

**What it means for 15 Jan and 28 Feb (P-958):**
* **Size model:** the wider R1 fits before the 15 Jan freeze with a small margin, which must also pay for the committed work neither list sizes: the AG-7-109 build, the CS-98 LMIA core, R1.5's open rows, the FORMS-80 phases, production go-live inputs (P-957), I18N-1 and qa fixes.
* **Works model:** the wider R1 does not fit by 15 Jan. It needs almost every day to 28 Feb with no freeze and no room for the unsized work above.
* **So a slip is forecast now, and P-958 opens the cut list now, not at the 7 Feb mark.** The founder chooses what gives way; this file cuts nothing. The weekly re-forecast (Monday IST) replaces these figures with measured ones as rows are shaped and sized.

**Extra pace an always-available founder can unlock.** A lane-day here is measured from first commit to merge, so it includes waiting: lanes waiting to be started, Approve lines waiting to be pasted (P-959 (b)), drafts waiting for Ready, founder questions waiting for an answer. A standing "go" list (start the next lane as soon as one ends; paste each exact-head Approve line on arrival; pre-approve the next ten rows' starts) removes founder-side waits. The share of lane time spent waiting on the founder was not measured for this sample, so no number is claimed; the Lead can measure it from PR timelines before counting on it.

## 5. Stay-out list (answered: P-972)

Stay-out groups for a yes/no: 46; ids 168 (Out-AI and Out-founder-row; the retired ids are not features and need no answer). Grouped:

| # | What stays out | Modules and ids | Why |
|---|---|---|---|
| 1 | AG-11 automation engine, recipes, approval queue ("Needs you"), autonomy levels, AI Doer contracts | AG-11 (59), plus AG-2-31, -33, AG-10-31, -44, -45, -46, AG-13-11, AG-16-39, -50, -52, -53 | AI layer by the rule (P-967). R1 keeps reminders and chase as fixed rules |
| 2 | AI Writer, Sorter, translate and summarise, AI-edited template wording, AI content drafting, AI per plan | AG-10-15, -37, -38, -81, AG-12-94, -116, SA-5-75, -102, SA-1B-191, -291, -293, SA-3-70 | AI workers, not one of the three kept assists. Decided by: AI proposal |
| 3 | Payment-notice matching from email | AG-6-51..56 | The AI payment-notice reader (AG-6-50) does this job; no duplicate build. AI proposal |
| 4 | Government-letter recognition and the hand-kept letter library | AG-9-51, AG-10-70, AG-17-91, SA-1-68..70, SA-7-49, SA-11-38 | The AI letter reader replaces it (Replaced by AI: AG-9-60, AG-10-71, SA-1-71, -72). AI proposal |
| 5 | WhatsApp | AG-2, AG-10, AG-11, AG-12, AG-16, SA-5, SA-8 (28 ids), and AG-4-35 (WhatsApp and French reminders) | P-960 (1): Release 2; built code stays off (AG-4-35 also P-960 (5)) |
| 6 | French screens, templates, invoices | AG-4, -5, -6, -11, -12, -13, -15, CP-1, SA-1, SA-4, SA-5 (17 ids) | P-960 (5): English-only at launch, translation-ready text (I18N-1) |
| 7 | Quebec, SMS, ZIP unpacking, own e-signer, Chrome extension | SA-1-65; SA-8-17; AG-9-54, SA-8-49; SA-8-21; SA-1B-175 | P-568 and P-960 (5); P-574; P-607 (8); P-561; P-960 (3) |
| 8 | PDF Studio | AG-19 (all 20 ids) | P-972: firms have Adobe (founder, 9 Dec) |

**The founder's answer (P-972, 9 Dec ~05:0x IST): groups 1 to 7 stay out as written; PDF Studio is out too.**

**Moved in that he may want to look at again** (all are R1 now; marked AI proposal where judgement was used):
* **P-572's "out of the first build" items** (custom roles and role editor, developer API and webhooks, demo firms, the feature-flag catalogue): P-967's "no MVP split" brings them in.
* **Second-country and multi-office depth** (clone a country, multi-region routing, office time zones): no row keeps them out, though Canada is the only launch country.
* **Team-parked items** (percentage rollouts, per-firm rate limits, regulatory audit deletion, internal role editor): parked, not withdrawn, so R1.
* **Document reading on imports and past filed forms** (AG-18-33..35, -78, -101, SA-1B-267) counted as the C6.5 assist, so R1.

## 5b. Duplicates and anomalies (P-971; all "AI proposal", each a departure with its reason)

| Id | Why it is not built as written |
|---|---|
| AG-2-95 | duplicate of AG-10-86 (same Who-is-this panel; this one is a pointer) |
| AG-2-88 | anomaly: pointer row with no rule of its own; Meta lead ads come in by AG-2-81 |
| AG-2-43a | duplicate of AG-14-8 (weighted forecast) |
| AG-10-79 | duplicate of AG-13-71 and AG-13-72 |
| AG-9-73 | duplicate of SA-1B-152 ('Can't send this?' with an alternative) |
| AG-9-4 | duplicate of CP-1-41 (phone camera capture, which cites it) |
| AG-14-18 | anomaly: a Release 2 note; the six role dashboards were replaced by one dashboard (R19) |
| AG-17-92 | anomaly: pointer; duplicate of AG-16-75 (office clocks and closed days) |
| CP-1-10 | duplicate of AG-15-39 (client access log and sessions) |
| CP-1-84 | duplicate of AG-15-12 and AG-15-13 (employer seats) |
| AG-15-42 | duplicate of CP-1-7, CP-1-8, CP-1-9 (portal sign-in rules that cite it) |
| AG-15-43 | duplicate of CP-1-8; its 28-day limit conflicts with CP-1-8 (no time sign-out); the portal rule wins |
| AG-15-52 | duplicate of CP-1-15 (client two-step is the client's choice) |
| AG-15-23 | duplicate of CP-1-59 and CP-1-99 (portal payments, receipts, trust line) |
| AG-15-24 | duplicate of CP-1-54 to CP-1-57 (portal signing to-dos) |

The sweep compared titles across modules and read every pointer, mirror and "also" row among the moved-in ids. The pattern: AG-15 cards restate rules whose home is now the CP-1 portal file, so the CP-1 id is built and the AG-15 card is not.

## 6. BUILD ORDER (plan of record, P-971, P-972)

**Gate first (P-968):** no new row starts until R1.1, R1.3, R1.5 and R1.52 are Works; free builders work those four and the open PRs. The dates below assume new rows start 10 Dec 2026; every day the gate holds after that moves every date by one day.

**Pace (P-970):** Pace A: 15.4 lanes x 77% = 11.86 lane-days of row work a day, 7 days a week, holidays included. All of 15.4 lanes run every day, holidays included. Scope: the cut list's Keep rows still to build plus everything moved in here; cite-only rows are 0.

**Three phases, run as one plan:**
1. **Core, by golden journey** (Charter V2 appendix C order, J1 to J9, then rows with no journey).
2. **Complex blocks on their own lanes from day one**, in parallel with phase 1. Their lane count is set so phases 1 and 2 finish on the same day.
3. **Easy rows fill idle lanes:** any lane that waits on review or a founder click takes the next easy row. In this plan they are counted after phases 1 and 2 on every lane, which is the latest they can end.

| Phase | What | Ids | Rows + triage ids | Size model | Works model | Lanes (size / Works) | Dates, size model (IST) | Dates, Works model (IST) |
| 1 | core, by golden journey | 457 | 93 + 91 | 174.2 | 329.7 | 10.5 / 12.4 | 10 Dec 2026 to 31 Dec 2026 | 10 Dec 2026 to 13 Jan 2027 |
| 2 | complex blocks, own lanes from day one | 128 | 9 + 65 | 82.4 | 79.5 | 4.9 / 3.0 | 10 Dec 2026 to 31 Dec 2026 | 10 Dec 2026 to 13 Jan 2027 |
| 3 | easy rows, fill idle lanes | 285 | 108 + 107 | 85.7 | 490.0 | 15.4 / 15.4 | 01 Jan 2027 to 07 Jan 2027 | 14 Jan 2027 to 23 Feb 2027 |
|---|---|---|---|---|---|---|---|---|

Build order total: 870 ids, size model 342.3, Works model 899.2.

**Phase 1, core, journey by journey** (on the core lanes only):

| Core step | Golden journey | Ids | Size model | Works model | Ends, size model | Ends, Works model |
|---|---|---|---|---|---|---|
| 1.1 | J1 Launch Canada | 64 | 24.1 | 45.7 | 12 Dec 2026 | 14 Dec 2026 |
| 1.2 | J2 Sell and bill a firm | 54 | 15.8 | 29.9 | 14 Dec 2026 | 17 Dec 2026 |
| 1.3 | J3 Firm ready to work | 99 | 39.1 | 74.0 | 19 Dec 2026 | 25 Dec 2026 |
| 1.4 | J4 Enquiry to paid engagement | 67 | 26.0 | 49.2 | 23 Dec 2026 | 30 Dec 2026 |
| 1.5 | J5 Family case to decision | 127 | 50.7 | 96.0 | 29 Dec 2026 | 09 Jan 2027 |
| 1.6 | J6 Money and trust | 7 | 2.6 | 5.0 | 29 Dec 2026 | 10 Jan 2027 |
| 1.7 | J7 Employer and LMIA | 23 | 10.5 | 19.9 | 30 Dec 2026 | 12 Jan 2027 |
| 1.8 | J8 Privacy and rights | 1 | 0.4 | 0.7 | 31 Dec 2026 | 12 Jan 2027 |
| 1.9 | J9 Change and recovery | 7 | 1.9 | 3.6 | 31 Dec 2026 | 12 Jan 2027 |
| 1.10 | J10 No golden journey (reports) | 8 | 3.0 | 5.8 | 31 Dec 2026 | 13 Jan 2027 |

**What is in each phase** (cut-list row codes and triage ids; each id's own line is in `resort.csv`):

- **Phase 1, J1:** SA-1-74 SA-1B-105 SA-1B-106 SA-1B-109 SA-1B-11 SA-1B-131 SA-1B-154 SA-1B-17 SA-1B-178 SA-1B-179 SA-1B-180 SA-1B-204 SA-1B-262 SA-1B-263 SA-1B-273 SA-1B-295 SA-1B-300 SA-1B-33 SA-5-60 SA-5-77 SA1-COUNTRY SA1-OVERLAY-HIDE SA1-SCHED-ROLLBACK SA1B-DATED SA1B-KEYDATES SA5-ADV-RENDER SA5-AUTO-CLASSES SA5-FIRM-LIBRARY SA5-NOTICE SA5-PURPOSE-RECORD SA7-AUTH
- **Phase 1, J2:** SA-2-20 SA-2-28 SA-3-59 SA-4-74 SA-12-24 SA-12-5 SA12-FLAGS SA12-OVERRIDE SA2-OPS-LATER SA3-LADDER SA3-PLAN-ADMIN SA4-CONSOLE-SUBS SA4-INVOICE-COPY SA4-PRICE-EDIT SA4-TAXNUM
- **Phase 1, J3:** AG-1-18 AG-1-20 AG-1-23 AG-16-32 AG-16-37 AG-16-51 AG-16-75 AG-18-71 AG-18-87 SA-6-19 SA-6-40 SA-6-45 SA-6-47 SA-7-36 SA-7-38 SA-7-41 AG1-RECOVER AG1-ROLEEDIT AG16-SETTINGS-L AG18-ASSIST AG18-CASE AG18-DATES AG18-DOCS AG18-MONEY AG18-QUIET AG18-START AG6-OPENBAL AG7-CLIENTADD AG7-IMPORTCASE SA10-EMAILS SA10-LIVE SA6-STARTER-DATA SA6-STARTER-EDITOR SA7-CONSOLE-POLISH SA7-SESSIONS SA8-ESIGN-CONSENT SA8-HEIC SA8-MAILBOX
- **Phase 1, J4:** AG-2-13a AG-2-13b AG-2-13d AG-2-14 AG-2-22 AG-2-29a AG-2-45 AG-2-67 AG-2-91 AG-3-29 AG-4-52 AG-4-55 AG-4-6 AG-4-60 AG-4-65 AG-5-45 AG-5-66 AG-12-125 AG-12-69 AG-12-74 AG-12-81 AG12-AREA AG12-AUTOPAGE AG12-GUARD AG3-PROSPECTQ AG4-PAIDBOOK AG5-CASERET AG7-ONECLIENT CP1-PORTAL-TODO SA5-AUTO-GUARDS SA8-APP-VERIFY SA8-MAIL-PROD SA8-ZOOM
- **Phase 1, J5:** AG-7-44 AG-7-61 AG-7-62 AG-7-68 AG-13-15 AG-13-22 AG-13-34 AG-13-51 AG-13-52 AG-13-6 AG-13-69 AG-15-12 AG-15-13 CP-1-85 CP-1-87 AG1-LICENCE AG10-CONVO AG10-EVENTS AG10-MAILBOX AG11-DOCCHASE AG11-ESC AG11-MINDER AG13-REMIND AG15-VIS AG7-CASEOPEN AG7-CLIENTPANELS AG7-DEFICIENCY AG7-FIRMSVC AG7-LINK AG7-QUESTBACK AG9-FILEOPS AG9-REUSE CP1-DOCS-TAB CP1-EMPLOYER-ACT CP1-LINK-SAFE CP1-MONEY-PAGE CP1-PASSWORD CP1-PROFILE CP1-RAIL CP1-SIGN-TODOS CP1-STILLNEEDED CP1-SUBMIT CP1-UPLOAD-EXTRAS CP1-WIZARD-EXTRAS SA5-CASE-FIELDS
- **Phase 1, J6:** AG-6-72 AG-6-80 AG-6-81 CP1-MONEY-DOOR
- **Phase 1, J7:** AG17-OFFER AG17-QNR AG17-TRAIL AG7-CORPPANEL AG7-WPCASE SA1B-CORP-CORE SA1B-OFFER
- **Phase 1, J8:** SA-11-17
- **Phase 1, J9:** AG-11-69 AG1-LEAVER
- **Phase 1, J10:** AG-14-10 AG-14-11 AG-14-16 AG-14-23 AG-14-24 AG-14-6 AG-14-7 AG-14-8
- **Phase 2, J1:** SA-1-46 SA-1-55 SA-1-56 SA-1-62 SA-1B-254 SA-1B-256 SA-1B-257 SA-1B-267 SA-1B-299 SA-1B-301 SA1B-AG7109
- **Phase 2, J2:** SA-4-36 SA-12-13 SA-12-14 SA-12-16 SA-12-3 SA-12-34 SA3-CATALOGUE
- **Phase 2, J3:** AG-1-28a AG-16-61 AG-16-62 AG-16-73 AG-18-101 AG-18-30 AG-18-33 AG-18-34 AG-18-35 AG-18-66 AG-18-78 AG-18-90 AG-18-91 SA-6-39 SA-7-33 SA-7-34 SA-8-32
- **Phase 2, J4:** AG-2-6 AG-2-81 AG-2-97 AG-2-98 AG-3-37 AG-4-28 AG-12-58
- **Phase 2, J5:** AG-7-64 AG-9-42 AG-9-43 AG-9-44 AG-9-45 AG-9-48 AG-9-49 AG-10-18 AG-10-53 AG-10-77 AG-10-78 AG-10-8 AG-10-82 AG-10-86 AG-10-88 AG-10-89 AG-13-50 AG-15-40 AG15-PORTALSW AG7-FORMEDIT CP1-MESSAGES CP1-REVIEW-SIGN SA1B-MULTI-APP
- **Phase 2, J6:** AG-6-67
- **Phase 2, J7:** AG17-CP9-SHAPED CP1-EMPLOYER
- **Phase 2, J9:** AG-11-66 AG-11-85
- **Phase 2, J10:** AG-14-2 AG-14-3 AG-14-33 AG-14-4
- **Phase 3, J1:** SA-1-5 SA-1-54 SA-1-73 SA-1B-103 SA-1B-107 SA-1B-108 SA-1B-110 SA-1B-253 SA-1B-272 SA-1B-40 SA-1B-92 SA-5-17 SA-5-97 AG12-STARTER AG17-PACK SA1-PACK-AUDIT SA1-PROFILE SA1B-CONDITIONS-DATE SA1B-COVERAGE SA1B-DOC-ALT SA1B-FAMILY-PRIVACY SA1B-LOCATION SA1B-PERF-GATE SA1B-PERF-SCALE SA5-PAGINATE-FILTERS SA5-RETENTION-SENDS SA5-RETIRE-URGENT SA7-GO-LIVE
- **Phase 3, J2:** SA-3-3 SA-4-42 SA-4-43 SA-4-83 SA-4-84 SA-4-85 SA-4-86 SA-4-87 SA-4-90 SA-9-23 SA-12-15 AG17-PLAN SA2-CANCEL-REASON SA4-INTERNAL SA4-PLANS-SIDE SA4-TERMS-YEARLY SA4-WRITEOFF SA8-STRIPE-LIVE
- **Phase 3, J3:** AG-1-24 AG-1-39 AG-1-43 AG-1-75 AG-1-76 AG-16-5 AG-16-72 AG-16-74 SA-6-38 SA-7-13 SA-7-21 SA-7-26 SA-7-37 SA-7-42 AG1-LEAVERX AG1-PACKREG AG1-SETUP AG16-NUMBERING AG18-CLOSED AG18-DUP AG18-PEOPLE AG18-PROV SA10-ASSIGN SA10-EMAILBLOCK SA10-HELP SA10-LIFECYCLE SA10-NOTES SA10-QUEUE SA10-SESSION SA11-IMPORT-PURGE SA2-OWNER-MFA SA6-COUNTRY SA6-HIDE-ITEMS SA8-MS-SHARED
- **Phase 3, J4:** AG-2-17 AG-2-38 AG-2-39 AG-2-49a AG-2-66 AG-2-90 AG-3-43 AG-4-51 AG-4-64 AG-5-67 AG-12-102 AG-12-103 AG-12-105 AG-12-106 AG-12-108 AG-12-111 AG-12-114 AG-12-117 AG-12-118 AG-12-120 AG-12-42 AG-12-46 AG-12-48 AG-12-51 AG-12-59 AG-12-60 AG-12-62 AG-12-67 AG-12-77 AG-12-86 AG11-TPLMSG AG12-INUSE AG12-MONEYMSG AG12-RETAINER AG12-TEST AG2-NOTDUP AG2-PROSPECT AG2-REFERRAL AG2-STAGES AG2-UNMATCHED AG4-PAIDREFUND AG4-PUBLIC AG5-PLACE AG5-PORTALSIGN AG5-SIGNLIST AG5-STOREDSIG SA1B-CARRY SA5-SEND-GUARDS
- **Phase 3, J5:** AG-7-106 AG-7-123 AG-7-30 AG-7-47 AG-7-48 AG-7-54 AG-7-76 AG-7-91 AG-9-29 AG-9-3 AG-9-31 AG-9-36 AG-9-39 AG-9-50 AG-9-61 AG-9-62 AG-9-64 AG-9-68 AG-9-69 AG-9-72 AG-13-12 AG-13-13 AG-13-14 AG-13-23 AG-13-3 AG-13-68 AG-13-71 AG-13-72 AG-15-16 AG-15-31 CP-1-72 AG10-ASSIGN AG10-INBOUND AG13-DATEDTASK AG13-HOME AG15-BEHALF AG15-EMBED AG15-FILINGS AG15-SECURITY AG15-WORK AG7-CASESHAPE AG7-DECFIX AG7-FORMONLY AG7-RELCONTACT AG7-WELCOME AG9-FIND AG9-MASTER AG9-REQUEST AG9-UNDO AG9-ZIP CP1-CASEVIEW-SAFE CP1-PERF CP1-REMIND CP1-SELFSERVE-AUTH CP1-SESSIONS CP1-UPLOAD-STATE SA1-REQUEST-DOC SA1B-VALIDITY SA6-ATTACHED
- **Phase 3, J6:** AG-6-13 AG-6-70 AG-6-77 AG6-ADDCOST AG6-CLOSEOUT AG6-NOTICES SA5-INTERAC
- **Phase 3, J7:** AG16-VIEW AG17-DECFIX AG17-LINK AG17-RETAINER AG6-BILLTO AG7-EMPQ
- **Phase 3, J8:** AG10-OPTOUT AG15-EMAIL AG18-FILES CP1-ACTIVITY SA11-DATALOC SA1B-AIREGION SA5-OPEN-ITEMS
- **Phase 3, J9:** AG11-DEACT
- **Phase 3, J10:** AG-14-12 AG-14-21 AG-14-22 AG-14-31 AG-14-38 AG14-DEADLINE PERF-BOUNDS

**What the plan says, in plain words:**
* **Size model:** phases 1 and 2 end 31 Dec 2026 and the easy rows 07 Jan 2027, before the 15 Jan freeze, with room left for the work neither list sizes (AG-7-109 build, CS-98 LMIA core, R1.5 rows, FORMS-80, go-live inputs, I18N-1, qa fixes).
* **Works model (upper bound):** phases 1 and 2 end 13 Jan 2027 and the easy rows 23 Feb 2027: after the freeze and only days before 28 Feb, with no room for the unsized work. Under this model the easy rows are where a cut would come from, and P-958 says the founder hears it now and decides.
* The weekly re-forecast (Monday IST) replaces both with measured pace as rows are shaped and sized.
