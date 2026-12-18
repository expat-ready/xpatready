# ExpatReady questionnaire-to-forms engine: architecture v1.2

Version 1.2 · 15 Dec 2026. **What v1.2 changes** (engine audit; the product owner, 15 Dec: "A, all 194"; no new rule): the ten modules read as confirmed (§2.1, §8); answer keys move from step 7 to step 4, before the copy test that needs them (§6); §6 says that its order applies inside the engine only, and a new §6.1 links the ten modules to the build plan's packages; one figure for the forms the proof of concept is proven on (§5.2); Client D is 8; the live-data question stands in §9; the points fixed since 13 Dec are marked; references to the XFA spec name its sections; §0.1 says which cited files are not in the developers' folder. After its second reader (same day): forms fill from the recorded facts, not only the confirmed ones (SA1B-D89); Prepare for filing stands after the writer it calls (§6; BUILD-65); M4 has a step (§6); the fee amount is named as the one figure a case reads from M4 (SA1B-D228 (7)); gate G1 is named where a form with barcodes opens in the viewer. **v1.1** (14 Dec; v1.0 of 13 Dec and v1.1 are in `_archive/`) changed only the "Red line" term, the Record submission line in §3, and §4.3 and §4.4, to follow AG07-D57, SA1B-D230 and SA1B-D231, and one line in §9 to follow BUILD-63; after the check of BUILD-63, the build plan pointers (v1.7) and §9's list of out-of-line spec text (fixed in XFA spec v1.2); then the §0.1 `e:` row, to follow BUILD-64; then §2.3 M3, §6 steps 4 and 5 and one line of §9, to follow BUILD-65. · Questionnaire-to-forms workstream · **Status: v1.0 reviewed with the product owner, 13 Dec. A map, not a ruling: the rulings it carries are BUILD-61 (ten modules), BUILD-62 (the XFA engine is a proof of concept, read like Studio), BUILD-63 (the dev team builds the server writer; §9), BUILD-64 (the team reads the engine at a frozen tag; §0.1), BUILD-65 (the forms packet SA1B-ME3 builds the server writer, the engine parts it needs and the barcode read-back; §2.3 M3) and SA1B-D229 (IRCC accepts form-script barcodes).**

**Who reads this.** The product owner (product owner), the dev leads, and the developers who build SA-01B and AG-07. Many readers use AI agents. Every term is defined in §0.3. Every claim cites a file and line.

**What it is.** A product-level map of one machine: the engine that turns a programme's questions into filled government forms. It names the modules, what each owns, what data flows between them, the build order inside the engine, what is built today, and the open risks.

**What it is not.**
- It does not decide services, data stores, APIs or libraries. That is the dev team's call (§7).
- It does not replace the epics. SA-01B and AG-07 stay the spec (shape ruling, `CONTROL.md:112-117`).
- It does not cover the whole product. The whole-product build order stays in `PRODUCT-GUIDE/BUILD-PLAN_v1.8_2026-12-15.md`, whose §3.3 points here.

**Where it comes from.** It evolves `studio-and-forms/CORE-ENGINE-MAP_v0.1_2026-12-12.md` (approach A). The key code citations of that map were re-checked at the pinned commits below. What changed since 12 Dec is listed in §0.4.


**The two proofs of concept (BUILD-62).** Studio (the founder) and the XFA engine (the product owner) are both proofs of concept. Each shows one working way to do part of this engine. Neither is the spec: the requirements are (SA-01B, AG-07 and the XFA viewer spec v1.3, whose §5 is for reference only). Both were read card by card in the three-way table. The dev team builds from the requirements and may reuse either proof of concept's code where it suits them; how much is their call (§7).

---

## 0. Before you start

### 0.1 Code pins used in this document

| Short name | Repository | Commit | How it was read |
|---|---|---|---|
| `b:` | backend `~/Documents/ExpatReady-code/ERv2-sanitized`, `origin/dev` | `9f78c3e09` (12 Dec) | `git show "rev:path"`, `git grep` |
| `e:` | XFA engine proof of concept, `packages/xfa-engine/src/` in the backend repo, local branch `feat/xfa-viewer`; the team reads it at the frozen tag `poc/xfa-engine-2026-10-20` once Client G has pushed it (BUILD-64) | `a01197278` (20 Oct) | same |
| `f:` | frontend `~/Documents/ExpatReady-code/ERv2-frontend`, `origin/dev` | `4d211f37` (12 Dec) | same |
| `S:` | Studio `xpatready/`, path prefix `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/` | `fb0e6f5` (29 Nov, the newest commit of `main` in the local clone) | same, read-only |

Epics cited: SA-01B v2.14, AG-07 v3.25, AG-03 v2.6, AG-09 v2.9, CP-01 v1.2, all dated 13 Dec. Line numbers ("l.159") are those of these versions. In the newest file, find the card or the rule by its ID. The decision log is `FINAL-SuperAdmin-FR/TEMPLATE-MAP-working_2026-10-10.md` (called "the log" below).

**Cited files that are not in the developers' folder.** `CONTROL.md`, the files under `studio-and-forms/` (this document excepted), the code-status pass, the staffing sheet, the mini-epic tool (`_tools/`) and the skill file. They are sources for what this document says. You do not need them to build: every rule stands in the epics and the decision log, which are in the folder. Ask the product owner if you want to read one.

### 0.2 The motto

The product owner set the motto on 13 Dec (AG07-D49, log l.2171):
- **Help firms prepare the file.** Collect data and documents, fill the forms, and build in the government steps "so nothing gets missed".
- **Never duplicate government.** "I don't want to build a replacement of government process."
- **No screen filler.** "People get scared and stay away from seeing too much."

Every module below is tested against these three lines.

### 0.3 Key terms

| Term | Meaning | Example |
|---|---|---|
| **Pack** | All the content ExpatReady's content team publishes for one country: questions, documents, forms, rules, steps. One pack, and every item in it has its own version (SA1B-D225, log l.2179). | The Canada pack, version 4. |
| **Filing** | One application to one authority. A case holds one or more filings (SA-01B A2, l.159). | Client A's open work permit application. |
| **Pin** | The pack version a filing follows for its templates and forms. Set when the filing opens (SA-01B A2, l.161). | Client A's filing is pinned to version 3. |
| **Content kinds** | Three kinds, each with its own time rule (SA1B-D225, SA1B-D226, log l.2179-2180). **Template** (stages, steps, checklist, questions) and **form** (editions and their box maps) are pinned per filing. **Knowledge** (government figures, tables, lists, validity lengths) is never pinned. | A new checklist line is a template change. A new IMM 1295 edition is a form change. A new fee amount is knowledge. |
| **Canonical field** | One fact, defined once in the library, used everywhere (SA-01B A1 point 2, l.128). | `passport.expiryDate` |
| **Fact** | One value of a canonical field for one subject, with its source and status (SA-01B Ch 9, SA-1B-260). | Client A's passport expiry: 3 Jun 2031, read from her passport, confirmed by Client C. |
| **Resolver** | The part that turns a programme row's lines into each person's questions, checklist, forms and steps on a filing, each with its reason (SA-01B A2, l.158). | Client A applies from outside Canada, so IMM 1295 and a police certificate appear. |
| **Box map** | Content that says which fact fills which box of a form edition, whose fact, which row and how to format it (SA-1B-27, SA-1B-170). | Box "Date of birth" on IMM 1295 ← Client A's `person.dateOfBirth`, format YYYY-MM-DD. |
| **XFA form** | A PDF form type made with Adobe LiveCycle. IRCC uses it. The form carries its own scripts, its own Validate button and its own barcodes (XFA spec v1.3 §3.1). | IMM 1295. |
| **AcroForm** | The ordinary PDF form type. ERv2's built filler handles it (`b:apps/api/src/spine/pdf-form.adapter.ts`, SA-01B C6.1 l.6735). | A simple fillable PDF. |
| **SOM path** | The internal address of one box inside an XFA form. The engine writes values by this address (`e:runtime/options.ts:216`, `setValue(som, value)`). | `form1.Page1.PersonalDetails.DOB` (illustrative). |
| **Autofill** | Filling a form's boxes from the recorded facts by the box map, with rules only and no AI at fill time (SA-1B-35). A recorded answer fills at once, with no check first (SA-1B-261). | Client A's IMM 1295 opens with 84 boxes already filled. |
| **Validate** | The form's own Validate button. It checks the form with the form's own scripts. On pass, the form makes its barcodes (XFA spec v1.3 §3.1). | IRCC's "Validate" button at the top of IMM 1295. |
| **Barcode (PDF417)** | A 2D barcode printed on an IRCC form. It holds the box values joined by `\|` (XFA spec v1.3 §3.1). IMM 1295 has five. | The five black stripes at the foot of IMM 1295. |
| **Copy test** | The launch test for one form edition. The server writes a sample, it validates in Adobe Reader, every value matches the answer key, and barcodes read back match (SA1B-D195 (1), log l.2139). | The content publisher runs the copy test on the new IMM 1295 edition before firms see it. |
| **Viewer** | The screen that shows the real government form inside ExpatReady, so staff fill and validate without Adobe (AG-7-109). It switches on per edition after its viewer trial (SA1B-D195 (4)); a form with barcodes also waits for gate G1 (AG-7-109 rule 1). | Client C fixes a box on Client A's IMM 1295 inside ExpatReady. |
| **Prepare for filing** | One click that writes every PDF form of a filing that is not in the form viewer as frozen copies (AG-7-125; SA1B-D233). | Client C prepares Client B's six forms on 13 Nov. |
| **Red line** | A plain red line on a filing for something IRCC will not accept. It keeps the filing from Ready. At Record submission it is one click, with no reason box (SA1B-D218, SA1B-D219, AG07-D55, AG07-D56). The full list is AG-07 BR-19. | "Passport expires 20 Nov 2027 · before requested end of stay 14 Jan 2029 · Ask client to renew" (SA1B-D224). |
| **Readiness chip** | The state of a filing: Not ready, Attention or Ready. No percentage on any screen (AG07-D51, l.2202). A red line makes it Attention (AG07-D56, l.2208). | Client A's filing shows Attention. |
| **Record submission** | The action that records a filing was sent, with its numbers, and freezes what was filed (AG-7-31). | Client F records Client B's filing on 28 Nov. |
| **Reference and checker area** | An area inside ExpatReady, outside every case, where staff look up government figures "as at <date>" (SA1B-D228, l.2195; AG-03 Ch 4). | Client C checks the funds table there before he prepares a file. |
| **Ready-to-file package** | This document's short name for what a filing has at the end: the prepared copies, the validated copies of barcode forms, and the answer sheets of portal web forms (AG-7-125, AG-7-126, AG-7-108). The submission keeps one row per form; the rows for documents are not written yet (AG-07 C3.16; DEV-TASKS AG1). | Client B's six PDFs plus the IMM 0008 answer sheet. |

### 0.4 What changed since the 12 Dec map

1. **Rule values left the case.** The 12 Dec map asked whether funds, points and LMIA tables stay pinned (v0.1 §6). The product owner ruled the split: they never show on a case (SA1B-D228, log l.2195). A case reads only the fee amount and validity lengths (AG17-D94 (3), log l.2219).
2. **No CRITICAL for these items.** Editions IRCC no longer accepts, documents too old, and out-of-date copies are red lines with one click (SA1B-D218, SA1B-D219, AG07-D55).
3. **No eligibility or score on a case** (AG07-D49). v0.1's "rules evaluator / qualifier" engine (F) now serves only AG-03.
4. **Forms-to-fields method adopted** (SA1B-D185, log l.2129). Identity documents are read in Canada by a specialised reader (SA1B-D216, log l.2167).
5. **Full XFA scope.** The product owner: "we need to build the entire scope including xfa.. and autofill etc." (E10, `studio-and-forms/QUESTIONS-FOR-EXPERT_2026-12-13.md:24`).
6. **Built status moved on.** A Filing record and a per-filing pin exist (`b:apps/api/prisma/models/case-delivery.prisma:31`; `b:apps/api/prisma/models/client-spine.prisma:609`; purpose `CASE_DELIVERY` at `client-spine.prisma:315`). SA-01B v2.14 still said both were missing (C6, A5 row 1); corrected in v2.16 of 15 Dec.
7. **One v0.1 claim is not re-verified.** v0.1 said Studio uses the XFA engine for "View form" only, at Studio `7688d17c`. That commit is not in the local clone. At `fb0e6f5`, every XFA switch is off, `viewForm` included (`S:studio/engine/xfa/index.ts:25-36`).

---

## 1. The engine in one page

**What it is.** One machine with two halves.
- **The content side.** ExpatReady's content team describes each programme once, as data: questions, documents, forms and their box maps, rules, steps and fees. AI drafts, people check, a second person publishes (SA-01B A1 point 3, l.129).
- **The case side.** When a firm opens a case, the resolver turns that content into each person's questions, checklist, forms and steps. Answers and documents become facts. Facts fill the government forms. The firm validates, prepares and records the submission.

**Why it is the USP.** Firms today retype the same facts into many forms and track expiry dates on paper (SA-01B A1, l.139). ExpatReady asks each fact once and fills every form that needs it (SA1B-D187, log l.2131). The moat is content that is "correct, sourced, current and improves with use" (SA-01B A1, l.139). The full XFA scope makes this real for IRCC's own forms, inside ExpatReady (E10).

**The one idea.** "Every piece of information is one canonical field, defined once" (SA-01B A1, l.128).

```mermaid
flowchart LR
  subgraph CONTENT["Content side (ExpatReady content team)"]
    M6["M6 Content making<br/>and publishing"]
    M1["M1 Library and<br/>forms-to-fields"]
    M2["M2 Document master"]
    M3C["M3 Form library<br/>(editions, box maps)"]
    M4["M4 Rules and<br/>reference figures"]
    M5C["M5 Catalogue<br/>(rows, lines, steps)"]
    M9["M9 Employer content"]
  end
  subgraph CASE["Case side (each firm, each filing)"]
    M7["M7 Versions, pins<br/>and time rule"]
    M5R["M5 Resolver"]
    M8["M8 Facts and<br/>document reading"]
    M3R["M3 Autofill, viewer,<br/>Validate, barcodes"]
    M10["M10 Firm layer"]
  end
  CHK["AG-03 Reference and<br/>checker area (outside cases)"]
  M6 --> M1 & M2 & M3C & M4 & M5C & M9
  M1 & M2 & M3C & M5C & M9 -->|"published versions"| M7
  M4 -->|"conditions"| M5R
  M4 -->|"figures, grids"| CHK
  M7 --> M5R
  M10 --> M5R
  M5R --> M8
  M8 --> M3R
  M3R -->|"fixes, failures"| M6
```

**Reading the diagram.** M3 and M5 appear twice because each owns a content part and a case part. The arrow from M4 to the checker area is the split (SA1B-D228): figures go there, never to a case. One exception: the fee amount, which the case's fee line reads live (SA1B-D228 (7)).

---

## 2. The modules

### 2.1 The module list — **Confirmed by the product owner, 13 Dec (BUILD-61)**

The shape ruling gives SA-01B one generated mini-epic per module (`CONTROL.md:112-117`). The draft had eight modules. There are ten now. Two changes from the draft, each with its reason:

1. **Split "versions, pins, time rule and publishing" into two.**
   - M6 "Content making and publishing" takes Chapter 1.
   - M7 "Versions, pins and the time rule" takes Chapter 8.
   - **Why.** Chapter 1 is the content team's console work: sources, AI drafting, review, approval, change watch. Chapter 8 is what a filing reads at run time. Different screens, different users, different build slots (§6). Joined, the module has 31 cards and two audiences.
2. **Add M10 "Firm layer and scale" for Chapter 10.**
   - **Why.** The draft gives Chapter 10 no home. Its cards are a firm's hide and rename (SA-1B-270 – 273) and the scale rules (SA-1B-274 – 278, load test as a release gate). Every card must sit in exactly one module.

The forms-to-fields card SA-1B-33 sits in Chapter 4 of SA-01B, but it goes to M1, as the draft's module name says. The mini-epic tool builds packets from card lists (`FINAL-Agent-FR/MINI-EPICS/_tools/make_miniepics.py:158-159`), so a card can leave its chapter.

### 2.2 Every SA-01B card in exactly one module

Card IDs are from SA-01B Part A, "Chapters and cards" (l.101-113). Total: 185 cards.

| Module | SA-01B chapter | Cards | Count | Connects to |
|---|---|---|---|---|
| **M1** Library and forms-to-fields | Ch 2, plus SA-1B-33 from Ch 4 | SA-1B-1, 130, 131, 132, 133, 4, 6, 10, 134, 7, 11, 13, 14, 15, 107, 108, 109, 17; SA-1B-33 | 19 | Every module reads its fields. CP-01 shows its sections. |
| **M2** Document master | Ch 3 | SA-1B-150, 18, 151, 19, 20, 152, 153, 154, 21, 22, 105, 155, 156, 157, 158, 103, 106, 159, 23, 24, 25 | 21 | AG-07 Ch 4 (checklist), AG-09 (files, language flag AG-9-64) |
| **M3** Forms: library, autofill, XFA and barcodes | Ch 4 except SA-1B-33 | SA-1B-26, SA-1-28, 171, 27, 170, SA-1-29, SA-1-30, SA-1-31, 172, 28, 29, 35, 30, 102, 173, 174, 31, SA-1-32, 32, 175, 176, 177, 181, 178, 179, 180 | 26 | AG-07 Ch 5 (AG-7-21 – 24, 23a, 59, 60, 108, 109, 124 – 126); AG07-ME4 |
| **M4** Rules and reference figures | Ch 5 | SA-1B-190 – 205 | 16 | AG-03 (qualifier, Ch 4 checker area); M5 reads its conditions |
| **M5** Catalogue, resolver and steps | Ch 6 and Ch 7 | Ch 6: SA-1B-50, 51, 52, 53, 55, 57, 210, 211, 61, 90, 64, 66, 67, 212, 68, 69, 221, 72, 213, 73, 75, 214, 215, 216, 217, 218, 219, 220. Ch 7: SA-1B-45, 96, 46, 97, 230, 235, 231, 232, 233, 104, 234, 47, 100, SA-1-42 | 42 | AG-07 Ch 13 (AG-7-113 – 123), AG-07 stages, AG-11 (key dates), CP-01 Ch 5 |
| **M6** Content making and publishing | Ch 1 | SA-1B-290, 39, 291, 292, 293, 294, 295, 296, 38, 297, 298, 63, 110, 111, 112, 91, 92, 40, 299, 300, 301 | 21 | SA-01 (pack container), SA-07 (approvers) |
| **M7** Versions, pins and the time rule | Ch 8 | SA-1B-250, 251, 252, 256, 255, 253, 254, 257, 258, 259 | 10 | AG-07 AG-7-56, AG-7-23a, AG-7-27, AG-7-31 |
| **M8** Facts and document reading | Ch 9 | SA-1B-260, 261, 268, 34, 262, 263, 264, 265, 266, 267, 269 | 11 | AG-09 Reader (AG-9-42 – 46), AG-07 Ch 13 (To review), CP-01 Ch 5 |
| **M9** Employer content | Ch 11 | SA-1B-280 – 289 | 10 | AG-17 |
| **M10** Firm layer and scale | Ch 10 | SA-1B-270 – 278 | 9 | AG-16 (firm settings); applies to every module |

Withdrawn or pointer cards stay in their module so the mini-epic shows them as pointers: SA-1B-23, 231, 232 (withdrawn); SA-1B-24, 25, 69, 205, 234, 265 (pointers) (SA-01B l.115). SA-1B-204 is withdrawn by AG07-D49 (log l.2171).

**Where the other epics connect.**
- **AG-07 Chapter 13** (AG-7-113 – 123, the Questionnaire tab) uses M5's resolver output and M8's facts (AG-07 l.5326-5332). AG-7-124 – 126 belong to the same workstream but sit in AG-07 Chapter 5 (AG-07 l.3074-3178); they use M3.
- **AG-09** (document reading) feeds M8: the Reader suggests a type (AG-9-42) and reads values (AG-9-43); staff press "Confirm & use" (AG-9-45). Identity documents follow SA1B-D216.
- **CP-01** (client fill screens) shows M5's questions and writes M8's facts: the family link (CP-1-103), asked once and upload first (CP-1-106), Still needed (CP-1-114), Review & sign (CP-1-117), signing (CP-1-53).
- **AG-03** owns the consultation checker and the new reference and checker area (AG-03 Ch 4, l.461). It reads M4. Nothing from it is copied into a case (SA1B-D228 (2)).

### 2.3 Module by module

Each module lists: its job, what goes in and out, its home, what is built today, and what it never does. "Built" uses the 13 Dec code-status pass (`PRODUCT-GUIDE/CODE-STATUS-PASS_2026-12-13.md`) plus the lines opened for this document.

#### M1 — Library and forms-to-fields
- **Job.** Hold every canonical field once, with its scope, answer list and sections. Draft new fields from a government form by Studio's method.
- **In.** Form editions (from M3). **Out.** Fields and sections to every other module.
- **How forms-to-fields works** (SA1B-D185, log l.2129):
  1. Rules list the boxes of a form edition. No AI.
  2. AI drafts fields and a box map for new boxes, one form at a time. It never sees the library.
  3. Rules compare each drafted field with the library: reuse, conflict, close match for a person, or new.
  4. Rules draft a section from each printed part of the form. The content team edits it.
  5. A second person approves before any firm sees it.
- **Example.** The content publisher loads IMM 1295. Box "Passport number" matches `passport.number` and is reused. Box "Spouse's previous marriage end date" has no close match and becomes a new field, which the content publisher names.
- **Built.** The canonical field model exists (`b:apps/api/prisma/models/country-pack-questionnaire.prisma:6-10`). Scope has two values only, `CLIENT_LEVEL` and `CASE_LEVEL` (`b:apps/api/prisma/models/country-pack-core.prisma:23-26`); the spec has four (SA-1B-130). Section placement saves (code-status pass l.122). Forms-to-fields drafting: not built.
- **Never.** Never defaults a blank (SA-01B A1 point 5, l.131). Studio's similarity scores are not spec (SA1B-D185 (5)); Studio's version is at `S:studio/engine/normalize.ts:34-41`.

#### M2 — Document master
- **Job.** Hold every document type: category, who provides it, dates it captures, fields it supplies, validity, alternatives.
- **In.** Sources and the expert's numbers (via M6). **Out.** Checklist lines (via M5), validity red lines (to M7 and AG-07 readiness).
- **Example.** "Police certificate" is valid for 6 months. Client A's was issued 10 Apr 2026. For a 5 Dec filing it shows "Issued 10 Apr 2026 · too old for 5 Dec filing (6 months) · Ask client to renew" (SA1B-D219 (2)).
- **Built.** A thin document type: key, name and a free-text category (`b:apps/api/prisma/models/country-pack-documents.prisma:31-36`). The expiry check exists but measures against today and passes with a typed reason (`b:apps/api/src/cases/readiness/evaluators/document-evaluators.ts:71-81`); DEV-TASKS AC37 changes it.
- **Never.** A validity length is pinned with nothing: it is read live (SA1B-D226 (4)). No passport-specific wording in code (SA1B-D224).

#### M3 — Forms: library, autofill, XFA and barcodes
- **Job.** Content part: form editions, box maps (whose fact, which row, transform), answer and portal sheets, copy test, viewer trial, box notices, corrections. Case part: fill forms from facts, plus the server writer for XFA forms, the engine parts it needs and the barcode read-back (BUILD-65). AG07-ME4 uses them to show the forms, validate them, make barcodes and prepare frozen copies.
- **In.** Facts (M8), the filing's pinned editions (M7). **Out.** Filled forms, answer sheets, and the writer and the read-back that AG07-ME4 uses for prepared copies, validated copies and red lines for out-of-date copies.
- **Built.** See §5.2. In short: the AcroForm filler, the form set, the answer sheet service, form approval, re-bind and a viewer API are built. The XFA engine is not in `dev` and its port refuses every call.
- **Never.** No AI at fill time (SA-1B-35). Never signs or ticks a declaration (SA-1B-30). Never stops work except when a form's own Validate fails (SA-1B-31 rule 2).
- **Who builds it (BUILD-65).** SA1B-ME3 builds the content part, the server writer for XFA forms, the engine parts the writer needs and the barcode read-back. AG07-ME4 calls them, builds the Forms tab and Prepare for filing, and adds the form viewer to the same engine.

#### M4 — Rules and reference figures
- **Job.** Hold conditions ("only if"), reference tables, points grids and eligibility rule sets, each with a source and a date.
- **In.** Sources and the expert's numbers (via M6). **Out.** Conditions to the resolver (M5). Figures and grids to AG-03's qualifier and checker area only, except the fee amount, which the case's fee line reads live (SA1B-D228 (7)).
- **Example.** The funds table for a family of 3 shows in the checker area "as at 1 Dec". It never shows on the Client E case (SA1B-D228 (1)).
- **Built.** Eligibility evaluator and scoring kernel exist (SA-01B C6.1 l.6740-6741). Reference tables are read only from the pinned snapshot (`b:apps/api/src/spine/pack-reference-lookup.ts:8-14`); DEV-TASKS AC34 changes this.
- **Never.** No eligibility check and no score on a case (AG07-D49 (1), (2)). A changed grid is checked by a before-and-after view, not an answer key (SA1B-D220).

#### M5 — Catalogue, resolver and steps
- **Job.** Hold the programme tree and its rows. Each row has lines: section, document, form, government step, programme check. The resolver turns lines into each person's lists on each filing. Steps and key dates live here.
- **In.** Pinned content (M7), conditions (M4), facts (M8), the firm's hides and renames (M10). **Out.** Each person's questions, checklist, forms and steps, each with its reason.
- **Example.** Client B applies inside Canada, so he gets IMM 5710. Client A applies from outside, so she gets IMM 1295 and a police certificate (SA-01B A4 step 3, l.208).
- **Built.** The four-level programme tree (SA-01B C6.1 l.6751). A thin ask-list that calls itself a stand-in for the resolver (`b:apps/api/src/spine/capture-once-resolver.service.ts:1-12`); it has no non-test caller (code-status pass l.148). The questionnaire ports are absent (`b:apps/api/src/case-shared/absent/absent-providers.ts:80-81`). Start next stage works without pack route data (`b:apps/api/src/cases/core/filings/next-stage.ts:4-7`).
- **Never.** No ExpatReady to-do lists on a case (SA1B-D118). No processing times anywhere (SA1B-D223).

#### M6 — Content making and publishing
- **Job.** Sources, AI drafting, review of each new or changed item, the expert's number check, answer keys for form maps, approval by a second person, publish, change watch, withdraw.
- **In.** Government forms, guides and pages; officers' fixes as signals (from M3). **Out.** Published item versions.
- **Built.** Draft, submit, approve, publish with a frozen hash (SA-01B C6.1 l.6702). The approval refuses only the creator and the submitter (`b:apps/api/src/pack-authoring/pack-draft-review.service.ts:245-250`); SA1B-D184 and D221 want every editor refused (DEV-TASKS AB11). Answer keys, change watch and AI drafting: not built (code-status pass l.195-196).
- **Never.** Firms never author pack content (SA-01B l.137). Whoever edited a draft never approves it (SA1B-D221).

#### M7 — Versions, pins and the time rule
- **Job.** Decide what a filing reads, and when. Templates and forms are pinned. Knowledge is read live. Corrections reach open filings at once. A submitted filing keeps what was sent.
- **In.** Published versions (M6). **Out.** The filing's pinned content, the quiet "Newer edition available" line, red lines from IRCC's cut-off, the "Use newer rules" move.
- **Built.** Filing record (`b:apps/api/prisma/models/case-delivery.prisma:31`). Pin with `filingId` and purpose `CASE_DELIVERY` (`b:apps/api/prisma/models/client-spine.prisma:589-609`, `:312-316`). Re-bind of a form to the newest pin's edition (`b:apps/api/src/cases/forms/filler/edition/form-rebind.service.ts:35-36`). Per-item versions are built on the content side (`b:apps/api/src/pack-authoring/pack-version-draft-init.service.ts:27-34`; 17 content types at `b:packages/contracts/src/schemas/pack-domain-registry.ts:182-349`).
- **Never.** "Use newer rules" never asks a reason (AG07-D50, log l.2196). A government change never reaches a submitted filing (SA1B-D206 (3)).

#### M8 — Facts and document reading
- **Job.** Keep each fact once, under its scope, with its source, status and history. Turn documents into proposals. A person confirms with "Confirm & use". Conflicts show side by side.
- **In.** Client answers (CP-01), documents (AG-09), staff entries (AG-07 Ch 13). **Out.** Recorded facts to the resolver (M5) and the forms (M3). A client's or staff member's answer counts as soon as it is saved (SA1B-D89); a value read from a document, or imported, counts only once a person confirms it.
- **Built.** An answer store with history and supersede (SA-01B C6.1 l.6769). Status has two values only, `DECLARED` and `VERIFIED` (`b:apps/api/prisma/models/client-spine.prisma:301-304`). No reader or OCR code in the API or worker (`git grep -w` for textract, tesseract, ocr, mrz at `b:` finds only a font file).
- **Never.** An identity document is never sent to a large language model; it is read inside Canada (SA1B-D216, log l.2167). A correction is fixed once for the person (QD-10, log l.1374; DEV-TASKS AC42).

#### M9 — Employer content
- **Job.** The corporate row, job details, positions, linked files and shareable marks, for AG-17.
- **Built.** The employer is a party of kind organisation (SA-01B C6.1 l.6785). No LMIA code is built (AG17-D91 evidence, log l.2173).
- **Never.** No wage table (AG17-D94 (1), log l.2219). The stream threshold shows only in the checker area (AG17-D94 (2)).

#### M10 — Firm layer and scale
- **Job.** A firm may hide a standard item that has no deadline and rename a client-facing label (SA-1B-270 – 273). Published versions are cached; each filing is resolved on its own; heavy work runs as background jobs with a fair share per firm; a load test is a release gate (SA-1B-274 – 278).
- **Built.** A firm extension exists; `WORKFLOW_OVERRIDE` also reorders stages, which the spec forbids (SA-01B C6.2 row 1, l.6794). A read cache exists (code-status pass l.190).
- **Never.** A firm never edits pack content (SA-01B l.137). No setting where a fixed default works (Rule 9).

---

## 3. How a case runs end to end: the Client E family

**The cast** (SA-01B A4, l.203). Client B is the principal: work permit inside Canada on an exempt offer from Acme, IMM 5710. Client A is his spouse: open work permit from outside Canada, IMM 1295. Client D is 8: study permit. Client C is the case officer. Client F is the lead representative (RCIC). Client I is the reviewer. The target filing date is 5 Dec 2026. All values are examples pending the immigration expert.

```mermaid
sequenceDiagram
  participant Client C as Client C (officer)
  participant ER as ExpatReady
  participant Fam as Client E family
  participant Client F as Client F (RCIC)
  Raj->>ER: Thu 5 Nov - open case, 3 filings
  ER->>ER: pin each filing (M7), resolver builds lists (M5)
  Raj->>Fam: family link (one tab per person)
  Fam->>ER: 7-8 Nov - answers and passports
  ER->>ER: facts saved once (M8), passport read in Canada
  Raj->>ER: 9-10 Nov - To review, Confirm and use
  ER->>ER: forms filled from facts (M3)
  Raj->>ER: Fri 13 Nov - Prepare for filing
  Fam->>ER: 16-17 Nov - Review and sign, Client A fixes employer
  ER->>ER: unsigned copies refresh, barcode form validated
  Meera->>ER: approve forms, Record submission
  ER->>ER: forms FILED, government steps and key dates
```

### Step 1 — Questionnaire
- On Thu 5 Nov Client C opens case C-2026-00012 with three filings (AG-07 l.5307).
- Each filing is pinned to today's pack version (SA-01B A4 step 2, l.207). Module: M7.
- The resolver works out each person's questions from the filing's pin (AG-07 l.5326). Module: M5.
- Each person on each filing gets one questionnaire assignment (AG-7-113).
- Client C sends one family link with three tabs. Client A gets her own link for her tab (AG-07 l.5307).
- A fact is asked once across that person's open filings in the case (SA1B-D212, log l.2162). Example: the date of marriage is asked once for the household.

### Step 2 — Facts
- Each answer is written once as a fact under its scope: person, household, filing or organisation (AG-07 l.5327). Module: M8.
- Answers fill forms at once (SA-1B-261).
- On Mon 9 Nov the "To review" list shows four items: a name conflict, a work-history gap, an unverified passport number, a missing answer (AG-07 l.5309).
- Client C records "Yes, refused a US visa in 2019" as "said on call". He sends the gap back to Client B (AG-07 l.5311).

### Step 3 — Documents read
- Client B and Client A upload passports first (SA-01B A4 step 4, l.209).
- The passport is an identity document. A specialised reader inside Canada reads every printed field: names, number, country, dates. No large language model sees it (SA1B-D216 (2), (3)). Module: M8, with AG-09.
- Each value is a proposal until Client C presses **Confirm & use** (SA1B-D216 (4)).
- Client A typed "Client A". Her passport reads "Client A Client E". Client C picks the passport name (AG-07 l.5311). Nothing is merged silently (BR-7).
- The police certificate is checked against the target filing date, 5 Dec 2026. If too old, a red line shows (SA1B-D219). Module: M2.

### Step 4 — Forms filled (autofill)
- Every form reads the live, recorded facts (AG-07 l.5332; SA-1B-261). Module: M3.
- Client A's IMM 1295 is an XFA form with five barcodes (XFA spec v1.3 §3.1).
- If its edition passed the viewer trial, Client C opens it in the viewer, pre-filled (SA-01B A4 step 5, l.210). A form with barcodes, such as IMM 1295, also waits for gate G1 (AG-7-109 rule 1; §5.3).
- Otherwise it is written at Prepare for filing and validated in Adobe Reader (SA1B-D195 (6)).
- A portal web form, such as IMM 0008, gets an answer sheet with copy buttons (SA-01B A2, l.164).
- Client C fixes "Employer" once. It applies to every form that reads it (SA-01B A4 step 5; QD-10).
- On Fri 13 Nov Client C clicks **Prepare for filing**. One review item is open, so he clicks **Prepare anyway**, once, with no reason (AG-7-125 example, l.3110; AG07-D53).

### Step 5 — Validation and barcode
- Client B's passport ends before the permit he asks for. A plain red line shows (SA1B-D224).
- On Mon 16 Nov Client C sends **Review & sign**. Client A flags "My employer is Acme Technologies Ltd". Client C corrects it. Client A's unsigned copies refresh by themselves (AG-07 l.5313; AG-7-125 rule 6(a)).
- A validated or signed copy does not refresh. It shows a red line, "Out of date · employer changed 16 Nov · Prepare again" (AG07-D55).
- For Client A's IMM 1295 on the Adobe path: Client C downloads the copy, clicks Validate in Adobe Reader, saves and uploads it. ExpatReady reads the five barcodes back and compares every value with the frozen copy (AG-7-126 rules 2-4).
- A barcode form is approved only with a current validated copy (AG-7-126 rule 6). A failed Validate is the only hard stop in form work (SA-1B-31 rule 2).

### Step 6 — Ready-to-file package and Record submission
- Client F approves the ready forms of a filing in one batch, one record per form (SA-1B-31 rule 5).
- At **Record submission**, each red line is listed once with its fix button (for example **Use newer rules**, **Replace document**, **Prepare again** or **Fix box**) or **Submit anyway**. The click is recorded. No reason box (AG-7-31 rule 4a, l.3952).
- The record keeps, per applicant, the rules version, the edition and map version of each form and the passed warnings. It stores no government figure (AG-7-31 rule 13, l.3961).
- Every form named becomes `FILED` (AG-7-31 rule 10).
- Client B's IMM 5710 is submitted on Sat 28 Nov (SA-01B A4 step 8, l.213).
- After submission, government steps carry deadlines. Client B's permit expiry, 14 Jan 2027, becomes his status date with fixed reminders (SA-01B A4 step 8; AG-11).

**Data that flows, in one line per hop.**

| From | To | What |
|---|---|---|
| M7 pin | M5 resolver | Templates and form editions of the filing's version |
| M5 resolver | CP-01, AG-07 Ch 13 | Each person's questions, checklist, forms, steps, with reasons |
| CP-01, AG-09, staff | M8 facts | Answers, document proposals, staff entries |
| M8 facts | M3 forms | Recorded values, per person, per row |
| M3 forms | AG-07 readiness | Form status, out-of-date copies |
| M2, M7, M3 | AG-07 readiness and submission | Red lines |
| AG-07 submission | M3, M7 | Forms `FILED`; the filing stops reading live values |

---

## 4. How a government change reaches a case

**The rule** (SA1B-D225 (2), log l.2179). Templates and forms are pinned to a filing. Knowledge is never pinned. Since the split, the only knowledge a case reads is the fee amount and a document type's validity length (AG17-D94 (3), log l.2219). Everything else goes to the checker area (SA1B-D228).

```mermaid
flowchart TB
  CH["IRCC changes something"] --> K{"What kind?"}
  K -->|"Form edition"| F1["New edition mapped<br/>copy test passes first (D210)"]
  F1 --> F2["Open filing: quiet grey line<br/>'Newer edition available'<br/>+ saved filter (AG07-D47)"]
  F2 -->|"the old edition's last date passes;<br/>no last date: at once (D237)"| F3["Red line: 'IRCC no longer<br/>accepts this edition'<br/>chip = Attention"]
  F3 --> F4["Use newer rules: one confirm,<br/>no reason (D211, AG07-D50)<br/>or Submit anyway at submission"]
  K -->|"Template: new document,<br/>step or question"| T1["Pinned; same grey line,<br/>red when in force by<br/>the target filing date (D218)"]
  K -->|"Fee amount"| FE["Live on unsubmitted filings:<br/>'CAD 600 · IRCC · as at 16 Nov'<br/>'From 30 Apr: CAD 650'"]
  K -->|"Validity length"| V1["Live; a document that now<br/>fails shows a red line (D219)"]
  K -->|"Funds, points, thresholds,<br/>LMIA tables"| R1["Checker area only (D228)<br/>never on a case"]
  K -->|"Our own mistake<br/>(wrong box, wording)"| C1["Correction: reaches open<br/>filings at once; unsigned<br/>forms re-fill (BR-14)"]
```

### 4.1 A new form edition (worked example)
1. IRCC publishes a new IMM 1295 edition.
2. Until ExpatReady's version is ready, an edition notice tells staff a newer edition is coming (SA1B-D210 (2)).
3. The content publisher maps it. The copy test must pass before firms see it (SA1B-D210 (1)).
4. Client A's filing is not yet submitted. IRCC accepts the old edition until a stated last date, so her filing shows the quiet grey line "Newer edition available · See what changes" (SA1B-D218 (1)). Nothing asks for a reason.
5. When that last date ("accepted until") passes, the line turns red (SA1B-D218 (2)). Where IRCC states no last date, there is no grey stage: the line is red from the day IRCC publishes the new edition (SA1B-D237). The chip becomes Attention (AG07-D56).
6. Client C clicks **Use newer rules**. He sees what changes, including each form moving edition and the values to re-enter. One confirm moves the filing and re-binds its forms (SA1B-D211). He types no reason (AG07-D50).
7. Client B's filing, already submitted, shows nothing (SA1B-D206 (3)).

### 4.2 A fee change (worked example)
On 16 Nov ExpatReady publishes a new fee from 30 Apr 2027. Client A's unsubmitted filing shows "CAD 600 · IRCC · as at 16 Nov" and "From 30 Apr: CAD 650". No warning and no "Use newer rules" prompt (SA-01B A4 step 7, l.212). Staff record what they paid (E14, `QUESTIONS-FOR-EXPERT_2026-12-13.md:28`).

### 4.3 A correction (worked example)
The spouse date-of-birth box on IMM 5257 is wired to Client B's date by mistake (SA1B-D203 example, log l.2149).
1. Before the fix, the content publisher posts "We found a mistake in this box". It is a red line (SA1B-D231). A value Client C types there is kept for that form only (SA1B-D203 (2)); where the box is already right, he clicks **Value is right** on that form instead.
2. The corrected map is copy-tested before it publishes (SA1B-D204).
3. Publishing the fix closes the notice (SA1B-D213). Unsigned forms re-fill. A signed form shows "We fixed a mistake in <form> (<what>). Update form" (SA-01B A2, l.163).

### 4.4 What red lines are, and what they are not
- **Are:** the one-click exceptions of AG-07 BR-19, the one home of the list (eleven on 14 Dec). For example: an edition IRCC no longer accepts or a template change in force by the target filing date (SA1B-D218); a document too old or expired (SA1B-D219); an out-of-date prepared copy (AG07-D55); the LMIA prevailing-wage line (AG17-D94); a barcode form with no validated copy, and the "Update form" line (AG07-D57); an unexplained history gap (SA1B-D230); the "We found a mistake in this box" notice (SA1B-D231).
- **Effect:** the chip is Attention, never Not ready (AG07-D56 (2)). One recorded click at Record submission. No reason box. No waive permission.
- **Not:** eligibility. A case never says "not eligible" (AG07-D49).
- **Still with a reason:** every CRITICAL warning (AG-7-28), for example passing a withdrawn version (SA-1B-257; AG07-D50 (3)) or the must-verify warning (SA1B-D107). Since 14 Dec the "mistake in this box" notice (SA1B-D231) and a barcode form with no validated copy (AG07-D57) are red lines instead.

---

## 5. Forms, XFA, autofill and barcode

### 5.1 The full scope

The product owner's ruling: XFA, autofill and barcodes are all built inside ExpatReady (E10). The forms part of the engine has five steps.

```mermaid
flowchart LR
  FACTS["Recorded facts (M8)"] --> MAP["Box map (M3 content)<br/>fact → box, whose fact,<br/>which row, transform"]
  MAP --> HAND["Hand-off: box → SOM path<br/>+ form descriptor<br/>(Validate button, barcode fields)"]
  HAND --> ENG["XFA engine<br/>open · set values · run form scripts<br/>· Validate · barcode text · save"]
  ENG --> DRAW["Draw PDF417<br/>(today: placeholder)"]
  ENG --> OUT["Filled PDF: original +<br/>one incremental update"]
  OUT --> VIEW["Viewer · prepared copy ·<br/>Adobe path · upload back"]
```

| Step | What happens | Spec |
|---|---|---|
| 1. Map | The content team maps each box to a fact, whose fact and which row | SA-1B-27, SA-1B-170, SA-1B-172 |
| 2. Fill (autofill) | Rules fill each box from the recorded facts; no AI | SA-1B-35, SA-1B-261, AG-7-22 |
| 3. Show | The viewer shows the real form; staff fix boxes | AG-7-109; XFA spec v1.3 §5.3 |
| 4. Validate and barcode | The form's own Validate runs; on pass it makes barcode text; the barcode is drawn | SA-1B-31; XFA spec v1.3 §3.1 |
| 5. Save and prove | The PDF is saved as the original plus one update; the copy test and the read-back prove it | SA-1B-174, AG-7-125, AG-7-126 |

### 5.2 What is built today

| Piece | Status | Evidence |
|---|---|---|
| XFA engine: parse, model, scripts, layout, incremental writer | Built on a local branch only; not in `dev` | 225 non-test source files under `e:` at `a01197278`; `git ls-tree 9f78c3e09 -- packages/` lists only `contracts`; branch `feat/xfa-viewer` has no remote |
| Engine runs the form's own Validate | Built (engine) | `e:runtime/options.ts:230-234`; descriptor names the Validate button and barcode fields as pack data (`e:runtime/pack.ts:6-26`) |
| Engine computes barcode text | Built (engine) | `encodeBarcodes` runs the form's own `preSave` and reads the barcode fields (`e:runtime/pack.ts:90-99`; type exported at `e:index.ts:8`) |
| Engine draws the PDF417 barcode | **Not built: placeholder** | "PDF417 drawing is Plan B" (`e:layout/graphics/box-graphics.ts:17`); a barcode widget paints a placeholder (`:40`) |
| Engine writes by SOM path | Built (engine) | `setValue(som, value)` (`e:runtime/options.ts:216`) |
| Engine lists boxes without the feature check | Built (engine) | `parseTemplate` vs `loadTemplate` (`e:model/template/index.ts:34-44`); used by SA1B-D195 (5) |
| Backend accepts XFA editions into the pack | Not built: refused | "PDF uses XFA, which this parser cannot read" (`b:apps/api/src/pack-authoring/pdf-acroform-inventory.ts:141-143`) |
| Backend XFA connection | Exists, refuses every call | Port `open / validate / render` with an opaque payload (`b:apps/api/src/case-shared/ports/external/xfa-engine.port.ts:16-20`); bound `absent-disabled` (`b:apps/api/src/case-shared/absent/absent-providers.ts:58`) |
| Box map entry | Built, without "whose fact" | `{canonicalFieldKey, formFieldId, transform}` (`b:packages/contracts/src/schemas/spine-masters.ts:169-175`) |
| Filler | Built, principal only | Every field resolves against the party's own principal subject (`b:apps/api/src/spine/pack-canonical-field-resolution.ts:24-25`) |
| Form set, fill, answer sheet, approval, re-bind, viewer API | Partial | `b:apps/api/src/cases/forms/` (filler, approval, render, viewer folders); code-status pass l.234-238, l.320-321 |
| Viewer trial record | Built (table) | `FormEditionViewerTrial` (`b:apps/api/prisma/models/country-pack-documents.prisma:221`), read at `b:apps/api/src/cases/forms/viewer/session/viewer-eligibility.adapter.ts:95` |
| Viewer screen | Partial: values edited in a table; no form drawn | "Only the embedded document frame has no engine yet" (`f:src/features/case-management/form-viewer-real.tsx:31`) |
| Approval on a retired edition | Refused today; the ruling says allow | `STALE_DRAFT` (`b:apps/api/src/cases/forms/approval/record/approve-sql.ts:65`); SA1B-D218 (4); DEV-TASKS AC35 |
| Correction fixed once for the person | Not built; code keeps it form-only | `FormFieldOverride` writer (`b:apps/api/src/cases/forms/filler/override/form-override-writer.ts:8-9`); QD-10; DEV-TASKS AC42 |
| Prepare for filing, copy test, barcode read-back | Not built | Code-status pass l.158, l.329-330 |
| Studio | All XFA features switched off at `fb0e6f5`; a Python writer fills PDFs | `S:studio/engine/xfa/index.ts:25-36`; Python writer per v0.1 §4 (reader notes, not re-read) |

**The missing link.** Nothing yet turns "Client A's passport number, row 1" into a SOM path and a value for the engine. The box map has no person (`spine-masters.ts:169-175`). The port's payload is opaque (`xfa-engine.port.ts:6-7`). The engine wants SOM paths (`options.ts:216`). This was v0.1's finding (§7) and it still holds. It is a build item for the dev team (§7), not a product decision.

**Coverage.** The proof of concept's own tests prove two forms: IMM 1295 and IMM 5257 (`e:__tests__/corpus/form-cases.ts:84`, `:117`). Any other count is Studio's own: its trial of 13 Nov found that the engine's script part refuses 14 of Studio's 18 paper forms (SA1B-D195 evidence, log l.2139). Nothing was run for this document. So SA1B-D195 lets such an edition in as "No viewer yet": it is written at Prepare for filing and validated in Adobe Reader. Nothing written or built is dropped (SA1B-D195 (5), (6)).

### 5.3 The three risks, and how each gets proved

#### Risk 1 — The barcode is a placeholder today
- **Fact.** The engine computes the barcode text (`e:runtime/pack.ts:90-99`). It does not draw the PDF417 image; it draws a placeholder (`e:layout/graphics/box-graphics.ts:17`, `:40`).
- **Why it matters.** In the viewer, staff would see a grey box where the barcode should be. A file saved by ExpatReady alone, never opened in Adobe, has no drawn barcode made by ExpatReady.
- **How it gets proved.**
  1. Build the PDF417 drawing from the form's own barcode parameters (XFA spec v1.3 §5.1, `barcode` module).
  2. Run gate G1, barcode parity: the decoded payload of all five barcodes is byte-identical to Acrobat's for the same data (XFA spec v1.3 §9, gate G1; home: SA-01B SA-1B-174 rule 7; task: DEV-TASKS AC44).
  3. The test needs a golden corpus of Acrobat-filled forms with made-up people (XFA spec v1.3 §11, O1). The proof of concept's tests use an Acrobat-validated copy of two forms, IMM 1295 and IMM 5257, kept outside git (`e:__tests__/corpus/acrobat-copies.ts:26-30`). Studio validated four forms with made-up people in Adobe and read their barcodes back (IMM 1295, 5257, 0008, 1344; `S:evidence-lane/E1/`). IMM 1294, 5708, 5709 and 5710 have no sample.
- **What is already known.** Studio compared the engine's barcode text with Adobe's on 11 Nov, on IMM 1295 and IMM 5257: three of the five barcodes were equal, and two differed in one month, written "03" by the engine and "3" by Adobe. The form also writes the name of the program that ran it into its last barcode, so that part is equal only if our engine writes Adobe's name there. What it writes, and whether the proof leaves that part out, is open (SA-01B Chapter 4 question 21). Both are in DEV-TASKS AC44.
- **Until proved.** Barcode forms use the Adobe path: Download for Adobe, Validate, upload back, read-back compare (AG-7-126; SA1B-D195 (6)). The firm's daily work does not wait for this risk.

#### Risk 2 — Does a non-Adobe save keep IRCC's Adobe rights?
- **What this means, plainly.** IRCC's PDF carries a hidden Adobe permission stamp (`UR3`, "Reader Extensions"; XFA spec v1.3 §3.1). It lets the free Adobe Reader save a filled form. If another tool breaks the stamp, Reader warns or will not save.
- **Evidence so far.** On 18 Oct the product owner opened an engine-written IMM 1295 in Adobe Reader: no usage-rights warning; edit, Validate, Save and reopen all worked (XFA spec v1.3 §11, O2; engine commit `002474052`, "write a replaced XFA packet as an encrypted incremental update"). That is one form, before the viewer saved anything.
- **How it gets proved.** Gate G3, Adobe round-trip, once per edition: the output opens in Adobe Reader with all data, Validate works, no usage-rights warning (XFA spec v1.3 §9, gate G3). Fold G3 into each edition's copy test (SA-1B-174), so no edition reaches firms without it (SA1B-D210).

#### Risk 3 — Does IRCC accept an engine-made barcode? *(closed by the product owner, 13 Dec)*
- **The product owner's answer (13 Dec):** "ircc is ok with xfa generated barcode". The barcode is made by the form's own scripts when Validate runs. The engine runs IRCC's own scripts, so the barcode content is the form's own, not something ExpatReady invents.
- **What still has to be proved** is that the engine's barcode is the same as Adobe's. That is gate G1 (risk 1): for the same data, every barcode decodes to exactly what Acrobat's does (one part is open: the name of the program, SA-01B Chapter 4 question 21). It needs no client file and no question to IRCC.
- **Until G1 passes,** barcode forms use the Adobe path (SA1B-D195 (6)).

---

## 6. Build order inside the engine — **Proposed**

**Where this order applies: inside the engine only.** It says what each part needs from the others. Which package starts when, across the whole product, is the build plan's (`PRODUCT-GUIDE/BUILD-PLAN_v1.8_2026-12-15.md` §3.3): CF1 comes first, because a case pins a version when it opens (BUILD-32 (4)). Where the two orders differ, the build plan decides. §6.1 links the modules to its packages.

**Principle.** Build what everything attaches to first. Start the two form proofs that are left (G1 and G3) at once, in parallel, because their answer can change the forms path (XFA spec v1.3 §10 step 1: "core risk first").

```mermaid
flowchart TB
  S0["Step 0 — done: Filing record,<br/>per-filing pin"] --> S1
  S1["Step 1: Facts with source and status (M8)<br/>+ whose fact and relationships (M5 SA-1B-213)"] --> S2
  S2["Step 2: Library scopes, document master,<br/>forms-to-fields (M1, M2);<br/>conditions and tables (M4)"] --> S3
  S3["Step 3: Rows, lines and the resolver (M5)<br/>→ AG-07 Ch 13, CP-01 Ch 5"] --> S4
  S4["Step 4: Box maps with whose fact; AcroForm fill;<br/>answer sheet; fix once (M3);<br/>answer keys (M3, M6)"] --> S5
  S5["Step 5: XFA in the pack; server writer, read-back,<br/>copy test (M3); then Prepare for filing,<br/>the Adobe path and the viewer (AG07-ME4)"]
  R["Risk track, from now:<br/>G1 barcode parity ·<br/>G3 Adobe rights"] --> S5
  S3 --> S6["Step 6: Time-rule rulings (M7)<br/>AC34, AC35, AC41, one confirm"]
  S6 --> S7["Step 7: Content making (M6)<br/>AI drafting, change watch"]
  S7 --> S8["Step 8: Employer content (M9),<br/>firm layer and load test (M10)"]
  CK["In parallel: AG-03 checker area<br/>design first (AC40)"]
```

| Step | What | Why here | Built today |
|---|---|---|---|
| 0 | Filing record; pin per filing | Everything per filing attaches to it | Done: `case-delivery.prisma:31`; `client-spine.prisma:609`, `:315` |
| 1 | Facts: four scopes, three sources, proposals, conflicts; whose fact | Forms and the resolver read facts per person | Answer store built; two statuses only (`client-spine.prisma:301-304`); two scopes only (`country-pack-core.prisma:23-26`); filler principal only (`pack-canonical-field-resolution.ts:24-25`) |
| 2 | Library scopes and lists; document master; forms-to-fields; conditions and reference tables (M4) | Content the resolver reads: its lines carry conditions (§2.3 M5) | Partial (code-status pass l.120-129; conditions: SA-1B-194, SA-1B-195) |
| 3 | Rows, lines, the resolver | Each person's questions, checklist, forms, steps; unblocks AG-07 Ch 13 and CP-01 | Thin stand-in with no caller (`capture-once-resolver.service.ts:1-12`); questionnaire ports absent (`absent-providers.ts:80-81`) |
| 4 | Box maps with whose fact; fill; answer sheet; fix once (AC42); answer keys (the test SA-1B-181, its record and publish gate SA-1B-296) | Firms' daily form work starts here: each value shows in the form's boxes or on the answer sheet; the copy test of step 5 needs the answer keys (SA1B-D195 (1)) | Filler, form set, answer sheet partial (§5.2); answer keys not built |
| 5 | XFA editions accepted; box → SOM hand-off; server writer; barcode read-back; copy test. Then, in AG07-ME4: Prepare for filing, the Adobe path, the viewer frame | Full XFA scope (E10). Prepare for filing calls the writer, and the upload of a validated copy calls the read-back (BUILD-65 (2)) | Engine local only; XFA refused at pack upload; port refuses |
| Risk | G1 barcode parity; G3 Adobe rights | Their answers shape step 5 | Proof of concept done (BUILD-62); barcode drawn as a placeholder |
| 6 | Time-rule rulings: figures live (AC34), red lines (AC35, AC37), Attention (AC41), one confirm (SA1B-D211) | Code built to older rules | 7 ruling conflicts listed (code-status pass l.96-108) |
| 7 | Content making: AI drafting, change watch | Safe change at scale | Publish and approval built; the rest not |
| 8 | Employer content; firm layer; load test | Corporate files; release gate | Partly (AG-17 parts) |

**What runs in parallel.** The AG-03 reference and checker area is designed with the product owner first, then built (DEV-TASKS AC40; AG-03 Ch 4). It reads M4 and never writes to a case.

**Why steps 1 to 3 come before XFA.** A filled XFA form is only as good as its facts. Today the filler reads the principal's facts only, so Client A's and Client D's forms cannot fill correctly yet (`pack-canonical-field-resolution.ts:24-25`; SA-01B C6.2 row 6, l.6799).

### 6.1 The ten modules and the build plan's packages

Two lists name the same work. The **modules** M1 to M10 are the parts of the engine, and each has one mini-epic, SA1B-ME1 to SA1B-ME10, with the same number (BUILD-61). The **packages** CF1 to CF6 and J10 are the build plan's work packages, cut by SA-01B chapter (BUILD-32 (4); build plan §3.2, §3.3). This table links them.

| Build plan package | SA-01B chapters | Modules | Mini-epics |
|---|---|---|---|
| **CF1** | 6, 8, 9, 10 | M5 (its Chapter 6 cards), M7, M8, M10 | SA1B-ME5 (its Chapter 6 cards), SA1B-ME7, SA1B-ME8, SA1B-ME10 |
| **CF2** | 2, 3 | M1, M2 | SA1B-ME1, SA1B-ME2 |
| **CF3** | 5 | M4 | SA1B-ME4 |
| **CF4** | 4 | M3 | SA1B-ME3 |
| **CF5** | 7 | M5 (its Chapter 7 cards) | SA1B-ME5 (its Chapter 7 cards) |
| **CF6** | 1 (and SA-1-51 of SA-01) | M6 | SA1B-ME6 |
| **J10** | 11 (with AG-17 and AG-19) | M9 | SA1B-ME9 |

Four places where the lists do not line up:
- **SA1B-ME5 serves two packages.** Its Chapter 6 cards are CF1 work, and its Chapter 7 cards are CF5 work.
- **SA-1B-33** (forms-to-fields) is a Chapter 4 card, and CF4 is Chapter 4. Its mini-epic is SA1B-ME1, which is CF2 work; the guide's Card index shows it under CF6. It is one of nine cards placed in another package than their chapter's (build plan §3.3 lists them). Each is built with the mini-epic that holds it.
- **SA-1B-296** (the answer-key record and its publish gate) is a Chapter 1 card, so it sits in CF6 and SA1B-ME6. Step 4 needs it, because the copy test reads the answer keys.
- **The mini-epics' round numbers** (`FINAL-SuperAdmin-FR/MINI-EPICS/INDEX.md`) follow the order of §6, inside the engine. SA1B-ME7 and SA1B-ME10 stand in rounds 4 and 6, and both are part of CF1, which comes first. Between packages, go by the build plan.

Which chapter sits in which package is the planner's call (BUILD-32 (4)).

---

## 7. What the dev team decides

"How the code is structured" belongs to the dev team (workspace `CLAUDE.md`, "Not this folder's job"). This document never decides:
- **Services and boundaries.** Whether the engine runs as a library, a worker or a separate service; browser Web Worker or server or both (XFA spec v1.3 §5 proposes both; the team confirms).
- **Data stores and tables.** How facts, per-item pins, prepared copies and validated copies are stored. One open question already names the backend lead: a prepared copy as a new row or a child row (AG-7-125 field 7, D9 Q146). The rows of a submission are built (AG-07 C3.16).
- **APIs and ports.** The shape of the XFA port. Today its payload is opaque and it takes one stateless call (`xfa-engine.port.ts:6-20`); the engine works in a session by SOM path (`e:runtime/options.ts:216`). How the box map becomes SOM paths and values.
- **Reusing the proofs of concept.** Whether to take, reshape or rewrite code from the XFA engine or Studio (BUILD-62). The XFA engine branch is 3,652 commits behind `dev` and touches 532 files (13 Dec), so reuse means bringing it up to date first.
- **Libraries.** The PDF417 drawing library, the barcode decoder for read-back, the PDF parser fork (XFA spec v1.3 §11, O6).
- **The identity document reader.** Which specialised reader, and whether it runs in a Canadian region. If none does, the team brings it back to the product owner (SA1B-D216 (5)). Two candidates: Microsoft's ID reader in Canada Central, or a reader on our own Canadian servers; Amazon's is out (SA1B-D240 (1)). Studio's local Tesseract reader is a candidate: no AI, no network (`S:p5/reader/local.ts:1-3`, `:16`; log l.2218).
- **Queues, caching, scale.** Within M10's budgets and the load-test gate (SA-1B-276 – 278).

**What the dev team does not decide.** Product rules in the epics and the log: what shows on a case, what is pinned, what is a red line, what may block. When code and a ruling disagree, the ruling wins and a DEV-TASKS row records the change (workspace `CLAUDE.md`, change handshake step 4).


### 7.1 Calls made after the builder check (13 Dec; author's calls, the product owner may overrule)

A fresh reviewer read this document as the lead who must plan the build. These answers settle its questions that are not the product owner's:
- **Forms the engine cannot run yet.** For an edition marked "No viewer yet" (SA1B-D195 (4)), the server must still write the form for Prepare for filing and pass the copy test. Which writer does that (the engine with its scripts off, or a data-only XFA writer) is a dev-team decision. It sits on the launch path, so the team decides it in step 5 and proves it on the first copy test.
- **Answer keys come before the copy test.** The copy test needs each edition's answer key, so answer keys come ahead of step 5 (in step 4: SA-1B-181 and SA-1B-296). AI drafting of forms-to-fields (SA1B-D185) stays later; until then the content team maps by hand.
- **Read-back means decoding the drawn barcode image.** IRCC scans the printed or embedded image, not the box text, so the copy test and AG-7-126 both decode the image. The copy test compares it with the answer key; AG-7-126 compares it with the frozen values of the client's copy. This adds a decoder to the risk track (library choice: dev team).
- **Where this plan stops.** It covers the engine. The screens that use it (AG-07 Ch 13, CP-01, AG-09 upload, the AG-03 checker area) are built from their own epics and placed in the whole-product build plan.
- **Dates and people.** No dates drive this order (`PRODUCT-GUIDE/BUILD-PLAN_v1.8_2026-12-15.md`, l.5). Who takes which part is in `PRODUCT-GUIDE/STAFFING_2026-11-14.md`. The risk track (barcode, Adobe rights) needs a named owner there.
- **Live data.** Whether any firm data sits on ERv2 today decides whether the changes to facts, scopes and box maps need migrations. Not verified; Client G answers (§9).

---

## 8. Open points for the product owner

None is open in this document. The open questions of the engine stand in the epics and go to the product owner one at a time.

1. *(Closed 13 Dec, BUILD-61: the product owner, "A: Ten modules"; §2.1.)*
2. *(Closed 13 Dec: the product owner, "ircc is ok with xfa generated barcode"; risk 3 becomes the G1 parity proof, §5.3.)*
3. *(Closed 13 Dec, BUILD-62: the XFA engine is a finished proof of concept, read like Studio. The requirements are the spec; the dev team may reuse its code. Nothing needs to move.)*

---

## 9. Not verified

- **Studio `7688d17c`.** v0.1's Studio claims came from readers at that commit. It is not in the local clone. Only `fb0e6f5` was read here.
- **How IRCC reads barcodes.** Whether IRCC's intake reads the drawn PDF417 image, or what it does with a file whose barcode was not drawn by Adobe. No source was found.
- **What "read the barcodes" means in AG-7-126.** It may mean reading the barcode fields' text in the uploaded file, or decoding the drawn image. BUILD-46 (2) said "read-back uses the engine's reader" (log l.1420); BUILD-63 (14 Dec) replaced BUILD-46, so which reader is the dev team's choice; SA1B-ME3 builds it, and the copy test and AG-7-126 both use it (BUILD-65). The engine has no PDF417 decoder at `a01197278` (`git grep -i pdf417` finds only the comment at `box-graphics.ts:17`).
- **Engine coverage form by form.** Only IMM 1295 and IMM 5257 are proven, by the engine's own tests (§5.2). The other counts are Studio's. Nothing was run for this document.
- **How long a copy test takes.** Still unmeasured (SA1B-D204, SA1B-D210 (4)).
- **Which Canadian-region identity reader exists** (SA1B-D216 (5), SA1B-D240 (1)), and which general model hosted in Canada reads the other documents well, at what price (SA1B-D240 (5); DEV-TASKS AE1).
- **Front-end wiring.** Only the viewer page's header comment was read (`form-viewer-real.tsx:28-31`). Screen statuses come from the code-status pass.
- **AG-09 and CP-01 cards** were read by heading only, for the connections in §2.2.
- **The engine's layout code** was not read line by line.
- **Live data.** Whether any firm data sits on ERv2 today (§7.1). It decides whether the changes to facts, scopes and box maps need migrations. Client G answers.

**Spec text found out of line (for the workstream, not decisions).**
1. XFA spec v1.1 §2 D2 (l.20) and §6 step 4 (l.90) send officer edits to "this case by default", with an "Also update client profile" tick. QD-10 (log l.1374) and DEV-TASKS AC42 say a correction is fixed once for the person. *(Fixed 14 Dec in XFA spec v1.2.)*
2. XFA spec v1.1 §4 non-goals (l.56) still says unsupported editions are rejected at pack upload. Its own §5.2 (l.75) and SA1B-D195 (5) say they are accepted as "No viewer yet". *(Fixed 14 Dec in XFA spec v1.2.)*
3. XFA spec v1.1 D4 (l.22) names two first forms. SA1B-D113 says all Release 1 forms at launch. *(Fixed 14 Dec in XFA spec v1.2.)*
4. SA-01B A5 row 1 (l.228) and C6.1 (l.6755, l.6765) still say there is no Filing record and no per-filing pin. *(Fixed 15 Dec in SA-01B v2.16.)*
5. The workspace `CLAUDE.md` lists AG-07 Chapter 13 as AG-7-113 – 126. In AG-07 v3.25, AG-7-124 – 126 sit in Chapter 5 (l.3074-3178); C5.6 (l.6887) calls them Chapter 13.
6. AG-7-125 field 3 (l.3108) cites `FormInstance` at `client-spine.prisma:668-720`. At `9f78c3e09` it starts at `:794`.
7. AG-7-31's example records all three Client E filings on Fri 20 Nov (l.3944). SA-01B A4 says Client B's was submitted Sat 28 Nov (l.213).

---

## 10. Sources

**Workspace documents opened**
- `CONTROL.md:95-117` (In flight, Hub inbox, the shape ruling)
- `studio-and-forms/CORE-ENGINE-MAP_v0.1_2026-12-12.md` (all 328 lines)
- `studio-and-forms/QUESTIONS-FOR-EXPERT_2026-12-13.md:24-36`, `:61-73`
- `studio-and-forms/QUESTIONS-FOR-RANJAN_2026-12-13.md:11-16`, `:25-30`
- `studio-and-forms/XFA-Gov-Form-Viewer-Spec_v1.1_2026-12-13.md` (all 146 lines; today's version is v1.3, 15 Dec)
- `FINAL-SuperAdmin-FR/TEMPLATE-MAP-working_2026-10-10.md:2153-2219` (morning-brief rulings to the end); also l.969 (AG07-D2), l.1277 (SA1B-D113), l.1374 (QD-10), l.1418-1420 (BUILD-44, BUILD-46), l.1807 (SA1B-D166), l.2129-2151 (SA1B-D185, D187, D195, D197, D202 – D205)
- `FINAL-SuperAdmin-FR/SA-01B-content-pack-configurator_v2.14_2026-12-13.md:84-239` (Part A), `:2619-2639` (SA-1B-31), `:6693-6813` (C6), card headings
- `FINAL-SuperAdmin-FR/DEV-TASKS_2026-10-12.md`, rows AB11 and AC34 to AC43
- `FINAL-Agent-FR/AG-07-case-core-and-delivery_v3.25_2026-12-13.md:3104-3178` (AG-7-125, AG-7-126), `:3938-3965` (AG-7-31), `:5295-5349` (Chapter 13 overview), card headings
- `FINAL-Agent-FR/AG-03-pathway-assessment_v2.6_2026-12-13.md:3`, `:32`, `:461` (Chapter 4)
- `FINAL-Agent-FR/AG-09-document-management_v2.9_2026-12-13.md` (card headings)
- `FINAL-ClientPortal-FR/CP-01-client-portal-app_v1.2_2026-12-13.md` (card headings)
- `PRODUCT-GUIDE/CODE-STATUS-PASS_2026-12-13.md` (summary, SA-01B and AG-07 tables, ruling conflicts)
- `FINAL-Agent-FR/MINI-EPICS/_tools/make_miniepics.py:158-191`
- `.claude/skills/expatready-requirements/SKILL.md`

**Code opened (pins in §0.1)**
- `b:apps/api/prisma/models/case-delivery.prisma:31-40`
- `b:apps/api/prisma/models/client-spine.prisma:301-316`, `:589-615`
- `b:apps/api/prisma/models/country-pack-questionnaire.prisma:6-10`; `country-pack-core.prisma:23-26`; `country-pack-documents.prisma:31-36`, `:219-224`
- `b:apps/api/src/case-shared/ports/external/xfa-engine.port.ts:1-20`; `b:apps/api/src/case-shared/absent/absent-providers.ts:53-85`
- `b:apps/api/src/cases/forms/` file list; `filler/edition/form-rebind.service.ts:33-40`; `filler/override/form-override-writer.ts:1-20`; `approval/record/approve-sql.ts:62-67`; `viewer/session/viewer-eligibility.adapter.ts:90-97`
- `b:apps/api/src/cases/readiness/score/readiness-state.ts:27-35`; `evaluators/evaluators-registrar.ts:15-18`, `:34-37`; `evaluators/document-evaluators.ts:70-82`
- `b:apps/api/src/cases/review/submit-check/submit-check-gates.ts:13-17`, `:50-55`
- `b:apps/api/src/cases/core/filings/next-stage.ts:4-8`
- `b:apps/api/src/spine/capture-once-resolver.service.ts:1-12`; `pack-canonical-field-resolution.ts:20-26`; `pack-reference-lookup.ts:8-14`
- `b:apps/api/src/pack-authoring/pdf-acroform-inventory.ts:140-144`; `pack-version-draft-init.service.ts:25-35`; `pack-draft-review.service.ts:245-251`
- `b:packages/contracts/src/schemas/spine-masters.ts:167-176`; `pack-domain-registry.ts:182-349`
- `e:index.ts:1-34`; `e:layout/graphics/box-graphics.ts:1-60`; `e:runtime/options.ts:160-245`; `e:runtime/pack.ts:1-30`, `:85-99`; `e:model/template/index.ts:30-46`; `e:pdf/incremental-writer.ts:1-25`; `packages/xfa-engine/package.json:1-12`
- `f:src/features/case-management/form-viewer-real.tsx:1-40`
- `S:p5/reader/local.ts:1-18`; `S:studio/engine/normalize.ts:30-45`; `S:studio/engine/xfa/index.ts:20-40`
