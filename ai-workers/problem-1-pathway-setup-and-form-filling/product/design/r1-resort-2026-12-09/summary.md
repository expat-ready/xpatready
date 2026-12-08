# R1 re-sort by the founder's rule, 9 Dec 2026 (row R1-RESORT, P-967; scope addition P-969)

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
| R1 | 309 | 279 | 588 |
| Out-AI | 89 | 7 | 96 |
| Out-retired | 449 | 2 | 451 |
| Out-founder-row | 33 | 19 | 52 |
| **All** | **880** | **307** | **1187** |

* **588 ids move into R1.** Most of the triage's "depth" and "team says Release 2" calls fall away under the rule, because there is no later phase except AI.
* **Stays out, AI layer:** the AG-11 engine and its approval queue, the AI Writer, Sorter, translate-and-summarise, AI content drafting, and two things the AI readers replace (payment-notice matching from email, the hand-kept government-letter library).
* **Stays out, retired:** AG-8 retired ids: 51 — plus ids the team itself withdrew, merged, struck or turned into pointers. These are not features; nothing to build.
* **Stays out, founder rows:** WhatsApp (P-960 (1)), French (P-960 (5)), Quebec (P-568), SMS (P-574), ZIP upload unpacking (P-607 (8)), our own e-signer (P-561), the Chrome "Fill this screen" extension (P-960 (3)).
* **Who decided** (column `decided_by`): founder = his rule or his own row decides it with no reading needed; Lead on his behalf = P-960 rows (decided under his standing words); AI proposal = a judgement in this re-sort that he may overturn.

| Decided by | founder 602 | Lead on his behalf 47 | AI proposal 538 |
|---|---|---|---|

## 2. Per module: in and out

| Module | Re-checked | Into R1 | Out: AI layer | Out: retired | Out: founder row |
|---|---|---|---|---|---|
| AG-1 | 26 | 19 | 0 | 7 | 0 |
| AG-2 | 72 | 27 | 2 | 40 | 3 |
| AG-3 | 34 | 4 | 0 | 30 | 0 |
| AG-4 | 14 | 11 | 0 | 1 | 2 |
| AG-5 | 15 | 7 | 0 | 6 | 2 |
| AG-6 | 28 | 11 | 6 | 10 | 1 |
| AG-7 | 30 | 23 | 0 | 7 | 0 |
| AG-8 | 51 | 0 | 0 | 51 | 0 |
| AG-9 | 41 | 30 | 1 | 9 | 1 |
| AG-10 | 48 | 20 | 9 | 9 | 10 |
| AG-11 | 90 | 12 | 59 | 15 | 4 |
| AG-12 | 98 | 36 | 2 | 57 | 3 |
| AG-13 | 24 | 20 | 1 | 2 | 1 |
| AG-14 | 21 | 20 | 0 | 1 | 0 |
| AG-15 | 16 | 14 | 0 | 1 | 1 |
| AG-16 | 42 | 13 | 4 | 22 | 3 |
| AG-17 | 6 | 1 | 1 | 4 | 0 |
| AG-18 | 25 | 23 | 0 | 2 | 0 |
| AG-19 | 20 | 19 | 0 | 1 | 0 |
| CP-1 | 49 | 47 | 0 | 0 | 2 |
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

Why things stay out, by module: AG-11 is almost all AI layer by the rule (its 12 R1 ids are the C6.5 Reader, the C7.5 Checker and the safeguards those assists need). AG-8, AG-3, AG-12, SA-1, SA-1B and SA-9 are mostly retired or pointer ids. AG-10, SA-5 and SA-8 lose WhatsApp, French and SMS by founder rows. Everything else moves in almost whole.

## 3. Kind and AI overlap (P-969), for ids outside the 110 R1 rows and not built

Columns `kind` and `ai_overlap` are filled for every id that no R1.1–R1.110 row in `qa/CAPABILITIES.md` cites and that the triage does not mark built (`-` otherwise).
* **kind:** core (an M-sized piece of a main flow), complex (L-sized, or a third-party link, engine, import or PDF tooling), easy (S-sized refinement), formality (wording, policy or paperwork with nothing real to build; retired ids count here). Cut-list ids take their row's size (S easy, M core, L complex); triage ids are sorted by their words (a mechanical first pass, for planning, not a verdict).
* **ai_overlap**, read against the AI-worker principles (AIW-D84: the platform does every step that must always come out the same, AI only where reading, language or judgement is needed; AIW-D91: the AI layer sits on the deterministic platform):

| ai_overlap | Ids |
|---|---|
| AI worker handles it | 96 |
| build in R1, AI worker reuses it | 376 |
| no AI angle | 705 |

Of the 584 moved-in ids to build: AI worker reuses 376, no AI angle 208. "AI worker handles it" is the same set as Out-AI: those are not built in R1, so nothing is built twice (for example payment-notice matching and the letter library, which the AI readers replace). "Reuses" marks deterministic building blocks the AI workers will drive later (tasks, messages, templates, documents, cases, portal).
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
| core | 271 | 107.1 | 202.7 |
| complex | 103 | 62.1 | 58.8 |
| easy | 197 | 60.5 | 344.6 |
| formality | 13 | 0.0 | 0.0 |
| **Moved in, all** | **584** | **229.7** | **606.1** |

Moved into R1 but already built or cited by an R1 row (cite only, 0 lane-days): 4

Easy work is cheap in lane-days on the size model and dear on the Works model, because the Works model charges every small row like a whole capability.

**Capacity (P-970: full pace through the holidays, no slowdown 21 Dec – 1 Jan).** Pace A: 15.4 lanes x 77% = 11.86 lane-days of row work a day, 7 days a week, holidays included. That is the cut list's scenario A run every day to 15 Jan; the holiday-shaded scenario C is dropped.

| Plan | Size model | Works model |
|---|---|---|
| Cut-list Keep (already R1) | 131.0 | 317.7 |
| Moved in by this re-sort | 229.7 | 606.1 |
| **Wider R1, all** | **360.7** | **923.8** |
| Capacity to 15 Jan freeze, pace A every day (36 days) | 426.9 | 426.9 |
| Margin at 15 Jan | 66.2 | -496.9 |
| Capacity to 28 Feb, no freeze (80 days) | 948.6 | 948.6 |
| Margin at 28 Feb | 588.0 | 24.9 |

* Days of pace A the wider R1 needs: size model 30.4, Works model 77.9 (counted from 10 Dec).
* Old capacity range in the cut list: 285 to 427 lane-days (scenarios C to A).
* Cut list cite-only share: 466 of 1,106 = 42%. Sensitivity: if 42% of the 273 triage "No" ids moved in prove already built, the size model falls by 49.9 lane-days.

**What it means for 15 Jan and 28 Feb (P-958):**
* **Size model:** the wider R1 fits before the 15 Jan freeze with a small margin, which must also pay for the committed work neither list sizes: the AG-7-109 build, the CS-98 LMIA core, R1.5's open rows, the FORMS-80 phases, production go-live inputs (P-957), I18N-1 and qa fixes.
* **Works model:** the wider R1 does not fit by 15 Jan. It needs almost every day to 28 Feb with no freeze and no room for the unsized work above.
* **So a slip is forecast now, and P-958 opens the cut list now, not at the 7 Feb mark.** The founder chooses what gives way; this file cuts nothing. The weekly re-forecast (Monday IST) replaces these figures with measured ones as rows are shaped and sized.

**Extra pace an always-available founder can unlock.** A lane-day here is measured from first commit to merge, so it includes waiting: lanes waiting to be started, Approve lines waiting to be pasted (P-959 (b)), drafts waiting for Ready, founder questions waiting for an answer. A standing "go" list (start the next lane as soon as one ends; paste each exact-head Approve line on arrival; pre-approve the next ten rows' starts) removes founder-side waits. The share of lane time spent waiting on the founder was not measured for this sample, so no number is claimed; the Lead can measure it from PR timelines before counting on it.

## 5. Stay-out list for the founder's yes or no

Stay-out groups for a yes/no: 45; ids 148 (Out-AI and Out-founder-row; the retired ids are not features and need no answer). Grouped:

| # | What stays out | Modules and ids | Why |
|---|---|---|---|
| 1 | AG-11 automation engine, recipes, approval queue ("Needs you"), autonomy levels, AI Doer contracts | AG-11 (59), plus AG-2-31, -33, AG-10-31, -44, -45, -46, AG-13-11, AG-16-39, -50, -52, -53 | AI layer by the rule (P-967). R1 keeps reminders and chase as fixed rules |
| 2 | AI Writer, Sorter, translate and summarise, AI-edited template wording, AI content drafting, AI per plan | AG-10-15, -37, -38, -81, AG-12-94, -116, SA-5-75, -102, SA-1B-191, -291, -293, SA-3-70 | AI workers, not one of the three kept assists. Decided by: AI proposal |
| 3 | Payment-notice matching from email | AG-6-51..56 | The AI payment-notice reader (AG-6-50) does this job; no duplicate build. AI proposal |
| 4 | Government-letter recognition and the hand-kept letter library | AG-9-51, AG-10-70, AG-17-91, SA-1-68..70, SA-7-49, SA-11-38 | The AI letter reader replaces it (Replaced by AI: AG-9-60, AG-10-71, SA-1-71, -72). AI proposal |
| 5 | WhatsApp | AG-2, AG-10, AG-11, AG-12, AG-16, SA-5, SA-8 (28 ids), and AG-4-35 (WhatsApp and French reminders) | P-960 (1): Release 2; built code stays off (AG-4-35 also P-960 (5)) |
| 6 | French screens, templates, invoices | AG-4, -5, -6, -11, -12, -13, -15, CP-1, SA-1, SA-4, SA-5 (17 ids) | P-960 (5): English-only at launch, translation-ready text (I18N-1) |
| 7 | Quebec, SMS, ZIP unpacking, own e-signer, Chrome extension | SA-1-65; SA-8-17; AG-9-54, SA-8-49; SA-8-21; SA-1B-175 | P-568 and P-960 (5); P-574; P-607 (8); P-561; P-960 (3) |

**Moved in that he may want to look at again** (all are R1 now; marked AI proposal where judgement was used):
* **PDF Studio, AG-19 (19 ids):** the triage said Won't because firms have Adobe; no founder row keeps it out, so R1. Largest single block of complex work.
* **P-572's "out of the first build" items** (custom roles and role editor, developer API and webhooks, demo firms, the feature-flag catalogue): P-967's "no MVP split" brings them in.
* **Second-country and multi-office depth** (clone a country, multi-region routing, office time zones): no row keeps them out, though Canada is the only launch country.
* **Team-parked items** (percentage rollouts, per-firm rate limits, regulatory audit deletion, internal role editor): parked, not withdrawn, so R1.
* **Document reading on imports and past filed forms** (AG-18-33..35, -78, -101, SA-1B-267) counted as the C6.5 assist, so R1.
