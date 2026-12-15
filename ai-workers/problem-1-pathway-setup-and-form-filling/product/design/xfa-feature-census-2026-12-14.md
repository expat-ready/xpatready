# XFA feature census of the 18 Paper editions (B170j-0, AG-7-109)

**Row:** B170j-0 XFA-FEATURE-CENSUS. Brief from Lead 9 via Founder desk 6, 14 Dec 2026. The founder's ask, 14 Dec: "analyse all the PDFs together and come up with one holistic rule engine, non-duplicative, canonical, which can render all of those forms". **Scope:** AG-7-109 (view and edit a filled form in the app) for all 18 Paper editions. P-470's "small fixes only" is lifted for this work. **Builds on:** the AG7109-0 spike (`design/ag7109-spike-2026-12-08.md` §4), which recorded only the **first** refusal per edition. **Read-only:** no engine or app code changed. The engine `packages/xfa-engine` was built unchanged from its own lockfile, and the census calls its own functions. **Cost:** US$0, no paid tools. **Parallel lane:** XFA-ENGINE-SURVEY compares engines and tools. This page says what any engine must cover.

## 1. In one paragraph

**Every XFA feature of the 18 editions is counted, and every script is parsed: 6,553 JavaScript scripts (4,951 that run in a viewer) and 37 FormCalc scripts.** The census asked the engine's own code about each instance. The engine has 6 hard gap classes, and each one stops at least one form. **Flowed layout** (`lr-tb`, with `colSpan` and `overflow`) is in **15 of 18** editions: every edition except IMM 5257, IMM 1295 and IMM 1294. The spike missed it on 13 of them, because the engine refuses earlier, at load, for another reason. **Repeating sections** (occur and the instance manager) are in 6 editions. **Pictures** the engine refuses are in 6. **JavaScript the engine's ES3 parser rejects** is in 7, but the cause is small: two `const` lines in one shared library (5 editions), a lookup table that starts with an XML comment (IMM 0008 DEP), and three placeholder stubs that are not code (IMM 5475). **FormCalc** is in 7 editions but a gap in only 2, and it is nearly nothing there: 5 of the 6 scripts are a comment followed by a bare reference the engine already runs. The sixth is a single `if … sum(…[*]) … endif`. **Binds** are a gap in 2 editions. Nothing else in the 18 editions is refused at load: no `proto` content, no `use`, no `subformSet`, no unknown script language, no non-English locale picture, no unsupported bindItems, no rotated container. **The one canonical engine is today's engine with these 6 classes closed, plus 3 soft and view gaps** (§4). It is not a second engine. In size order, closing them frees **IMM 1294 after pictures, 9 more after flowed layout, and the last 6 after repeating sections: 18 of 18.** The estimate is about **31.5 lane-days, range 28.5-34.5 by the per-class ranges, estimated and not measured** (§5). Flowed layout (about 9) and repeating sections (about 10) are two thirds of it.

## 2. How it was made, and how to re-run it

```bash
bash ai-workers/problem-1-pathway-setup-and-form-filling/product/design/xfa-feature-census-2026-12-14/run.sh --check
```

It prints one exit line per step, prints "editions censused: 18 of 18", and exits 1 when this page's generated block (§3) differs from a fresh run. `--write` rewrites that block. With no flag, it prints the tables. It takes a few seconds after the engine build (3.5 s on the reviewer's run). Its parts:

| Step | Script | What it does |
|---|---|---|
| 0 | `run.sh` | Builds `packages/xfa-engine` from its own lockfile if `dist/` is missing (`dist/` is git-ignored), the same way as the spike's `run.sh` step 0 |
| 1 | `census.py extract` | Reads each PDF with pypdf and writes every XFA packet (template, datasets, config, localeSet, connectionSet …). Also records PDF facts: `/Perms` (DocMDP, UR3) and the UR3 rights, the DocMDP P value, AcroForm signature fields and widgets, NeedsRendering (dynamic or static), SHA-256 |
| 2 | `probe.mjs` | The engine's **own** code on every instance. (a) The load gate `assertSupported` is run on a one-node model per node. The real gate stops at the first refusal; this lists all of them. (b) `compilePicture` on every `<picture>`. (c) Every JavaScript script is parsed the way the engine parses it (acorn, `ecmaVersion: 3`, as `runtime/free-names.ts` and `script/script-object.ts` do), and also with a modern parse. Its member chains (`xfa.host.messageBox`, `this.resolveNode`, `_Row1.addInstance` …) are listed. (d) Every FormCalc script gets `isBareSomReference`, and script objects get `looksLikeMarkup`. (e) The layout layer's own refusal rules (`layout/box/unsupported.ts`: `lr-tb`, `rl-tb`, `rl-row`, `colSpan` ≠ 1, `overflow`, `comb`; `layout/box/build.ts`: a rotated container with children) are checked on every container. (f) The merge's load checks: `assertSupportedLocales` (a num or date picture in a locale other than English), `assertBindItemsSupported`, and `parseSom` on every explicit bind ref (added after review round 1) |
| 3 | `census.py report` (+ `formcalc.py`) | Counts every feature family with lxml. Parses every FormCalc script with a FormCalc parser written for this census (grammar: XFA 3.3 chapter 25). Classifies the JavaScript API use against the engine's own member tables (`runtime/services.ts`, `runtime/pseudo.ts`, `model/form/members.ts`). Writes `census.json` and the tables. **Self-check:** it fails unless the spike's recorded first refusal for each of the 16 refused editions is among its own findings (16 of 16 found) |

"What our engine supports today" means: the engine at `04e9c149ab` (unchanged, PATCHES.md empty), asked through its own functions, and the spike's harness result (4 of 18 open, 2 for editing). Rule of reading: **hard** means the engine refuses the form at open, draws a flowed section as an empty placeholder, or stops the script run that meets it. **Soft** means the engine records the call as unsupported and the run continues (the worker runs non-strict, `runtime/runtime.ts` `strict ?? false`).

## 3. The forms × features tables (generated)

Table A is the forms × features table. Table B shows every hard gap per edition, with the spike's cross-check. Table C shows the forms each gap class unlocks. Table G shows the cumulative unlock order. Table D gives the detail per feature family. Table E lists every refused instance. Table F covers signatures and usage rights. All are generated by `census.py report`; do not edit them by hand.

<!-- census:generated:begin (census.py report; do not edit by hand) -->

### Table A. Forms x features (counts per edition; · = none)

| Edition | Kind | XFA | Nodes | Fields | Repeat occur | Layouts (pos/tb/lr-tb/row/table) | Bind match (once/none/global/dataRef; ref) | Pictures (refused) | JS scripts (not ES3) | FormCalc (not bare) | Script objects | Events (top 3) | Barcodes | Sig widgets | PDF perms | Spike today |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| IMM 5257 (`imm5257e.pdf`) | dynamic | 2.8 | 11729 | 284 | · | 156/5/0/7/3 | 33/24/0/0; 0 | 103 (0) | 810 (0) | 5 (0) | 9 | mouseEnter 126, mouseExit 126, enter 125 | pdf417 5 | 1 | DocMDP+UR3 | edits |
| IMM 1295 (`imm1295e.pdf`) | dynamic | 2.8 | 11986 | 284 | · | 157/9/0/7/3 | 33/25/0/0; 0 | 102 (0) | 829 (0) | 5 (0) | 10 | mouseEnter 131, mouseExit 131, enter 130 | pdf417 5 | 1 | DocMDP+UR3 | edits |
| IMM 5645 (`imm5645e.pdf`) | static | 3.3 | 3922 | 151 | · | 15/1/13/0/0 | 18/6/0/0; 0 | 72 (0) | 45 (0) | 0 (0) | 1 | click 38, ready @$layout 6 | · | · | UR3 | opens, 0 boxes |
| IRM 0002 (`irm0002e.pdf`) | static | 3.6 | 696 | 32 | · | 0/3/6/0/0 | 0/6/0/0; 0 | 1 (0) | 14 (0) | 0 (0) | 1 | click 7, ready @$layout 6 | · | · | UR3 | opens, 0 boxes |
| IMM 0008 (`imm0008e.pdf`) | dynamic | 2.8 | 18400 | 360 | 1 | 213/14/5/15/6 | 55/36/0/0; 0 | 168 (0) | 1555 (0) | 10 (0) | 10 | ready @$form 611, exit 163, mouseEnter 138 | pdf417 10 | 1 | DocMDP+UR3 | refused |
| IMM 0008 DEP (`imm0008depe.pdf`) | dynamic | 3.3 | 3695 | 82 | · | 57/6/2/5/2 | 17/5/0/0; 0 | 51 (0) | 118 (1) | 0 (0) | 1 | mouseEnter 32, mouseExit 32, enter 31 | · | · | UR3 | refused |
| IMM 1294 (`imm1294e.pdf`) | dynamic | 2.8 | 12875 | 287 | · | 154/7/0/7/3 | 35/23/0/0; 0 | 113 (1) | 1222 (0) | 5 (0) | 9 | ready @$form 440, mouseEnter 131, mouseExit 131 | pdf417 5 | 1 | DocMDP+UR3 | refused |
| IMM 1344 (`imm1344e.pdf`) | dynamic | 2.8 | 11251 | 300 | · | 174/21/5/0/0 | 33/32/0/0; 0 | 101 (0) | 355 (0) | 5 (5) | 9 | click 58, change 45, exit 27 | pdf417 5 | 1 | DocMDP+UR3 | refused |
| IMM 5257 SCH1 (`imm5257_1e.pdf`) | dynamic | 2.8 | 4615 | 115 | 5 | 59/8/1/15/7 | 0/129/0/62; 62 | 36 (0) | 156 (0) | 0 (0) | 8 | click 25, exit 21, initialize 15 | · | 10 | DocMDP+UR3 | refused |
| IMM 5409 (`imm5409e.pdf`) | static | 3.3 | 1740 | 58 | · | 18/1/3/0/0 | 0/18/0/0; 0 | 6 (0) | 19 (1) | 1 (1) | 2 | click 13, ready @$layout 3, initialize 1 | · | · | UR3 | refused |
| IMM 5475 (`imm5475e.pdf`) | dynamic | 3.3 | 1159 | 41 | · | 1/10/7/0/0 | 0/7/0/0; 0 | 12 (3) | 28 (3) | 0 (0) | 1 | click 7, initialize 7, ready @$layout 6 | · | · | UR3 | refused |
| IMM 5476 (`imm5476e.pdf`) | static | 3.6 | 1779 | 76 | · | 5/11/10/0/0 | 0/7/0/0; 0 | 16 (3) | 22 (0) | 0 (0) | 1 | click 15, ready @$layout 6 | · | · | UR3 | refused |
| IMM 5532 (`imm5532e.pdf`) | dynamic | 3.3 | 8346 | 347 | 11 | 19/1/21/59/11 | 48/5/2/0; 0 | 258 (0) | 57 (0) | 0 (0) | 1 | click 50, ready @$layout 6 | · | · | UR3 | refused |
| IMM 5562 (`imm5562e.pdf`) | dynamic | 3.3 | 1895 | 50 | 8 | 7/19/13/0/0 | 1/23/0/0; 0 | 22 (18) | 28 (1) | 0 (0) | 2 | click 18, ready @$layout 6, initialize 1 | · | · | UR3 | refused |
| IMM 5604 (`imm5604e.pdf`) | static | 3.3 | 870 | 37 | · | 5/2/1/0/0 | 0/18/0/0; 0 | 12 (0) | 17 (1) | 0 (0) | 2 | click 11, ready @$layout 3, initialize 1 | · | · | UR3 | refused |
| IMM 5646 (`imm5646e.pdf`) | dynamic | 3.6 | 4025 | 160 | 2 | 25/13/12/0/0 | 0/16/0/0; 0 | 31 (2) | 36 (1) | 0 (0) | 2 | click 10, exit 9, enter 9 | · | · | UR3 | refused |
| IMM 5707 (`imm5707e.pdf`) | dynamic | 3.3 | 2813 | 74 | 1 | 3/6/52/0/0 | 8/18/0/0; 0 | 32 (0) | 24 (1) | 0 (0) | 2 | click 15, ready @$layout 4, exit 2 | · | · | UR3 | refused |
| IMM 5710 (`imm5710e.pdf`) | dynamic | 2.8 | 12085 | 287 | · | 138/10/5/5/2 | 38/24/0/0; 0 | 116 (2) | 1218 (0) | 6 (0) | 9 | ready @$form 443, mouseEnter 131, mouseExit 131 | pdf417 6 | 1 | DocMDP+UR3 | refused |

### Table B. What stops each edition in the engine today (every instance, not only the first)

Hard gaps refuse the form at open, lay it out as an empty placeholder, or stop the script run that hits them. The soft gap (`host`) is recorded and the run continues: the worker runs non-strict (runtime/runtime.ts `strict ?? false`).

| Edition | occur | formcalc | picture | bind | es3 | flow | gate_other | host | Hard gaps | Spike's first refusal found here |
|---|---|---|---|---|---|---|---|---|---|---|
| IMM 5257 | · | · | · | · | · | · | · | · | **none** | n/a (spike opened it) |
| IMM 1295 | · | · | · | · | · | · | · | · | **none** | n/a (spike opened it) |
| IMM 5645 | · | · | · | · | · | 58 | · | 6 | flow | yes (flow) |
| IRM 0002 | · | · | · | · | · | 6 | · | 6 | flow | yes (flow) |
| IMM 0008 | 1 occur, 7 IM calls | · | · | · | · | 5 | · | 2 | occur, flow | yes (occur) |
| IMM 0008 DEP | · | · | · | · | 1 | 2 | · | · | es3, flow | yes (es3) |
| IMM 1294 | · | · | 1 | · | · | · | · | · | picture | yes (picture) |
| IMM 1344 | · | 5 | · | · | · | 5 | · | 3 | formcalc, flow | yes (formcalc) |
| IMM 5257 SCH1 | 5 occur, 65 IM calls | · | · | 62 | · | 32 | · | · | occur, bind, flow | yes (bind) |
| IMM 5409 | · | 1 | · | · | 1 | 3 | · | 6 | formcalc, es3, flow | yes (formcalc) |
| IMM 5475 | · | · | 3 | · | 3 | 7 | · | 6 | picture, es3, flow | yes (picture) |
| IMM 5476 | · | · | 3 | · | · | 10 | · | 6 | picture, flow | yes (picture) |
| IMM 5532 | 11 occur | · | · | 2 | · | 37 | · | · | occur, bind, flow | yes (bind) |
| IMM 5562 | 8 occur, 8 IM calls | · | 18 | · | 1 | 16 | · | 6 | occur, picture, es3, flow | yes (occur) |
| IMM 5604 | · | · | · | · | 1 | 1 | · | 6 | es3, flow | yes (es3) |
| IMM 5646 | 2 occur | · | 2 | · | 1 | 12 | · | 15 | occur, picture, es3, flow | yes (occur) |
| IMM 5707 | 1 occur, 2 IM calls | · | · | · | 1 | 52 | · | 6 | occur, es3, flow | yes (occur) |
| IMM 5710 | · | · | 2 | · | · | 5 | · | · | picture, flow | yes (picture) |

Columns: `occur` = Repeating or optional sections (occur other than 1/1/1; instanceManager); `formcalc` = FormCalc beyond a bare SOM reference (a second script language); `picture` = Picture clauses the engine refuses (text A/X/0, locale, other); `bind` = Binds: explicit ref, match=global/dataRef; `es3` = JavaScript that does not parse as ES3 (the engine's parser); `flow` = Flowed layout lr-tb / rl-tb (and colSpan, overflow, comb, rotated containers); `gate_other` = Other load refusals (proto content, use/usehref, subformSet, variables child, locale picture, bindItems); `host` = Soft: host / object-model calls the engine records as unsupported and skips.

### Table C. Gap classes: the forms each unlocks

| Gap class | Editions using it | Count | Editions for which it is the only hard gap |
|---|---|---|---|
| Repeating or optional sections (occur other than 1/1/1; instanceManager) (`occur`) | IMM 0008, IMM 5257 SCH1, IMM 5532, IMM 5562, IMM 5646, IMM 5707 | 6 | · |
| FormCalc beyond a bare SOM reference (a second script language) (`formcalc`) | IMM 1344, IMM 5409 | 2 | · |
| Picture clauses the engine refuses (text A/X/0, locale, other) (`picture`) | IMM 1294, IMM 5475, IMM 5476, IMM 5562, IMM 5646, IMM 5710 | 6 | IMM 1294 |
| Binds: explicit ref, match=global/dataRef (`bind`) | IMM 5257 SCH1, IMM 5532 | 2 | · |
| JavaScript that does not parse as ES3 (the engine's parser) (`es3`) | IMM 0008 DEP, IMM 5409, IMM 5475, IMM 5562, IMM 5604, IMM 5646, IMM 5707 | 7 | · |
| Flowed layout lr-tb / rl-tb (and colSpan, overflow, comb, rotated containers) (`flow`) | IMM 5645, IRM 0002, IMM 0008, IMM 0008 DEP, IMM 1344, IMM 5257 SCH1, IMM 5409, IMM 5475, IMM 5476, IMM 5532, IMM 5562, IMM 5604, IMM 5646, IMM 5707, IMM 5710 | 15 | IMM 5645, IRM 0002 |
| Other load refusals (proto content, use/usehref, subformSet, variables child, locale picture, bindItems) (`gate_other`) | · | 0 | · |
| Soft: host / object-model calls the engine records as unsupported and skips (`host`) | IMM 5645, IRM 0002, IMM 0008, IMM 1344, IMM 5409, IMM 5475, IMM 5476, IMM 5562, IMM 5604, IMM 5646, IMM 5707 | 11 | · |

### Table G. Cumulative unlock: hard gap classes closed in order of size (smallest first)

| Step | Gap class closed | Editions newly free of hard gaps | Editions free so far |
|---|---|---|---|
| 0 | (today) | IMM 5257, IMM 1295 | 2 of 18 |
| 1 | `es3` | · | 2 of 18 |
| 2 | `picture` | IMM 1294 | 3 of 18 |
| 3 | `formcalc` | · | 3 of 18 |
| 4 | `bind` | · | 3 of 18 |
| 5 | `flow` | IMM 5645, IRM 0002, IMM 0008 DEP, IMM 1344, IMM 5409, IMM 5475, IMM 5476, IMM 5604, IMM 5710 | 12 of 18 |
| 6 | `occur` | IMM 0008, IMM 5257 SCH1, IMM 5532, IMM 5562, IMM 5646, IMM 5707 | 18 of 18 |
| 7 | `gate_other` | · | 18 of 18 |

### Table D. Detail per feature family (all 18 editions together)

| Family | Values (instances over all editions) |
|---|---|
| widget | textEdit 1666, checkButton 555, choiceList 293, dateTimeEdit 263, button 149, numericEdit 47, barcode 36, signature 16 |
| layout | position 1206, lr-tb 156, tb 147, row 120, table 37, position(area) 21 |
| bind_match | none 422, once 319, dataRef 62, global 2 |
| barcode | pdf417 36 |
| exData | text/html 589 |
| breakBefore | pageArea 31, contentArea 1 |
| keep | intact=contentArea 175, next=contentArea 12, previous=contentArea 1 |
| calculate_override | (absent: engine default disabled) 109, error 21, disabled 2 |
| validate_nullTest | error 323 |
| validate_scriptTest | warning 344 |
| presence | invisible 346, hidden 147 |
| access | open 2692, readOnly 222, protected 97, nonInteractive 14 |
| draw_value | text 1471, exData 516, line 325, image 102, rectangle 20 |
| subform_scope | name 1441 |
| locale | en_CA 1745, fr_CA 9, en_US 2 |
| picture category | date 1047, text 461, num 262, null 6, zero 1 |
| event activity | ready @$form 1592, mouseEnter 696, mouseExit 696, enter 687, exit 644, click 594, change 201, ready @$layout 105, initialize 99, docReady @$host 11, preSave @$host 10, prePrint @$host 6 |
| host API, engine answers | xfa.resolveNode 1911, xfa.host.messageBox 604, xfa.host.setFocus 501, console.show 255, console.println 250, xfa.event 188, xfa.form 58, xfa.datasets 46, xfa.layout.page 34, xfa.layout.pageCount 29, xfa.host.version 27, xfa.host.name 21, xfa.host.print 18, app.launchURL 18, xfa.resolveNodes 16, app.runtimeHighlight 8, xfa.log.message 7, xfa.host.language 7, xfa.host.platform 7, xfa.host.variation 7, xfa.host.appType 7, app.runtimeHighlightColor 7, xfa.data 6 |
| other | multiLine 680, bind_picture 332, bindItems 270, image_in_value 102, colSpan 74, bind_ref 62 |
| elements | exclGroup 225, imageEdit 90, manifest 55, pageArea 36, contentArea 36, overflow 21, proto 18, variables 18 |
| host/object API, engine does not | xfa.host.resetData 21, app.execMenuItem 18, xfa.host.numPages 18, util.scand 9, xfa.host.exportData 2 |
| instance manager | _Row1 28, instanceManager 19, addInstance 16, removeInstance 10, _bodypart 7, _dependants 2 |
| validate_formatTest | error 29 |
| FormCalc built-in | sum 1 |
| FormCalc construct | all-occurrences [*] 1, if 1 |

### Table E. Every refused instance, by edition

* **IMM 5257** (0): none
* **IMM 1295** (0): none
* **IMM 5645** (5): layout: layout="lr-tb" ×13 (first `IMM_5645.page1`) · layout: colSpan other than 1 ×45 (first `IMM_5645.page1.SectionA.Applicant.AppCOB`) · soft: `app.execMenuItem` ×2 · soft: `xfa.host.numPages` ×2 · soft: `xfa.host.resetData` ×2
* **IRM 0002** (4): layout: layout="lr-tb" ×6 (first `IRM_0002.Page1`) · soft: `app.execMenuItem` ×2 · soft: `xfa.host.numPages` ×2 · soft: `xfa.host.resetData` ×2
* **IMM 0008** (8): gate: repeating or optional occur (min="0") ×1 (first `form1.Page1.dependants.#occur`) · layout: layout="lr-tb" ×5 (first `form1.Page1.genDetails`) · instance manager: `_dependants` ×2 · instance manager: `addInstance` ×1 · instance manager: `instanceManager` ×4 · occur: subform dependants min 0 max 4 initial 1 · soft: `xfa.host.exportData` ×1 · soft: `xfa.host.resetData` ×1
* **IMM 0008 DEP** (2): layout: layout="lr-tb" ×2 (first `form1.Page1.AddDependant`) · JS not ES3 at `form1.#variables.LOV`: Unexpected token (2:0) (modern parse fails too)
* **IMM 1294** (1): picture: category "zero" is not supported (only date, num, text and null, without locale) ×1
* **IMM 1344** (5): gate: FormCalc script that is not a bare SOM reference ×5 (first `form1.barcodeValues.TextField1.#calculate.#script`) · layout: layout="lr-tb" ×5 (first `form1.Part1.SponsorDetails`) · FormCalc not bare: 5 scripts (364 chars; our parser reads 5/5); built-ins none; constructs none; at `form1.barcodeValues.TextField1.#calculate.#script`, `form1.barcodeValues.TextField1[1].#calculate.#script`, `form1.barcodeValues.TextField1[2].#calculate.#script`, `form1.barcodeValues.TextField1[3].#calculate.#script`, `form1.barcodeValues.TextField1[4].#calculate.#script` · soft: `xfa.host.exportData` ×1 · soft: `xfa.host.resetData` ×2
* **IMM 5257 SCH1** (12): gate: explicit bind ref ×62 (first `Schedule1.page1.ButtonsHeader.FormVersion.#bind`) · gate: bind ref SOM the resolver refuses: the $ shortcuts ($, $data, $form, $record, ...) are not supported ×62 (first `Schedule1.page1.ButtonsHeader.FormVersion.#bind`) · gate: repeating or optional occur (min="0") ×5 (first `Schedule1.page1.Table1.Row1.#occur`) · layout: overflow ×7 (first `Schedule1.page1`) · layout: layout="lr-tb" ×1 (first `Schedule1.page1.subNo1`) · layout: colSpan other than 1 ×24 (first `Schedule1.page1.Table1.Header.Subform2`) · instance manager: `_Row1` ×28 · instance manager: `_bodypart` ×7 · instance manager: `addInstance` ×10 · instance manager: `instanceManager` ×10 · instance manager: `removeInstance` ×10 · occur: subform Row1 min 0 max -1 initial 4; subform bodypart min 0 max -1 initial 3; subform Row1 min 0 max -1 initial 4; subform Row1 min 0 max -1 initial 4; subform Row1 min 0 max -1 initial 4
* **IMM 5409** (7): gate: FormCalc script that is not a bare SOM reference ×1 (first `IMM_5409.Page1.Section1.YesNoSum.#calculate.#script`) · layout: layout="lr-tb" ×3 (first `IMM_5409.Page1`) · JS not ES3 at `IMM_5409.#variables.validEntry`: Unexpected token (83:6) (modern parse ok) · FormCalc not bare: 1 scripts (63 chars; our parser reads 1/1); built-ins sum; constructs all-occurrences [*], if; at `IMM_5409.Page1.Section1.YesNoSum.#calculate.#script` · soft: `app.execMenuItem` ×2 · soft: `xfa.host.numPages` ×2 · soft: `xfa.host.resetData` ×2
* **IMM 5475** (9): layout: layout="lr-tb" ×7 (first `IMM_5475.Page1`) · picture: text pattern has an unsupported symbol "A" in "A9 9AA" ×1 · picture: text pattern has an unsupported symbol "'" in "'('999')' 999-9999" ×2 · JS not ES3 at `IMM_5475.Page1.Five.apt.event__exit.#script`: Unexpected token (1:22) (modern parse fails too) · JS not ES3 at `IMM_5475.Page1.Five.Number.event__exit.#script`: Unexpected token (1:22) (modern parse fails too) · JS not ES3 at `IMM_5475.Page1.Five.postalCode.event__exit.#script`: Unexpected token (1:22) (modern parse fails too) · soft: `app.execMenuItem` ×2 · soft: `xfa.host.numPages` ×2 · soft: `xfa.host.resetData` ×2
* **IMM 5476** (6): layout: layout="lr-tb" ×10 (first `IMM_5476.Page1`) · picture: text pattern has an unsupported symbol "A" in "A9A 9A9" ×1 · picture: text pattern has an unsupported symbol "'" in "'('999')' 999-9999" ×2 · soft: `app.execMenuItem` ×2 · soft: `xfa.host.numPages` ×2 · soft: `xfa.host.resetData` ×2
* **IMM 5532** (6): gate: bind match="global" ×2 (first `IMM_5532.master.frontPage.formNum.#bind`) · gate: repeating or optional occur (max="-1") ×11 (first `IMM_5532.page1.Table1.HeaderRow.#occur`) · layout: layout="lr-tb" ×21 (first `IMM_5532.page1`) · layout: overflow ×11 (first `IMM_5532.page1.Table1`) · layout: colSpan other than 1 ×5 (first `IMM_5532.page1.Table1.HeaderRow.Cell1`) · occur: subform HeaderRow min 1 max -1 initial 1; subform HeaderRow min 1 max -1 initial 1; subform HeaderRow min 1 max -1 initial 1; subform HeaderRow min 1 max -1 initial 1; subform HeaderRow min 1 max -1 initial 1; subform HeaderRow min 1 max -1 initial 1; subform HeaderRow min 1 max -1 initial 1; subform HeaderRow min 1 max -1 initial 1; subform HeaderRow min 1 max -1 initial 1; subform HeaderRow min 1 max -1 initial 1; subform HeaderRow min 1 max -1 initial 1
* **IMM 5562** (11): gate: repeating or optional occur (max="-1") ×8 (first `IMM_5562.Page1.Item2Info.List2.HeaderRow.#occur`) · layout: layout="lr-tb" ×13 (first `IMM_5562.Page1.Name`) · layout: overflow ×3 (first `IMM_5562.Page1.Item2A.PaddedList2A.List2A`) · picture: date pattern needs YYYY, MM and DD once each with no trailing literal: "YYYY-MM" ×18 · JS not ES3 at `IMM_5562.#variables.validEntry`: Unexpected token (92:6) (modern parse ok) · instance manager: `addInstance` ×4 · instance manager: `instanceManager` ×4 · occur: subform HeaderRow min 1 max -1 initial 1; subform HeaderRow min 1 max -1 initial 1; subform s1 min 1 max -1 initial 3; subform HeaderRow min 1 max -1 initial 1; subform s1 min 1 max -1 initial 3; subform HeaderRow min 1 max -1 initial 1; subform s1 min 1 max -1 initial 3; subform Item2X min 1 max -1 initial 1 · soft: `app.execMenuItem` ×2 · soft: `xfa.host.numPages` ×2 · soft: `xfa.host.resetData` ×2
* **IMM 5604** (5): layout: layout="lr-tb" ×1 (first `IMM_5604.Page1`) · JS not ES3 at `IMM_5604.#variables.validEntry`: Unexpected token (69:6) (modern parse ok) · soft: `app.execMenuItem` ×2 · soft: `xfa.host.numPages` ×2 · soft: `xfa.host.resetData` ×2
* **IMM 5646** (9): gate: repeating or optional occur (min="2") ×2 (first `IMM_5646.Page1.subParent.Parents.Parent.#occur`) · layout: layout="lr-tb" ×12 (first `IMM_5646.Page1.subStudentInfo`) · picture: text pattern has an unsupported symbol "'" in "'('999')' 999-9999" ×2 · JS not ES3 at `IMM_5646.#variables.validEntry`: Unexpected token (123:6) (modern parse ok) · occur: subform Parent min 2 max -1 initial 1; subform Parent min 2 max -1 initial 1 · soft: `app.execMenuItem` ×2 · soft: `util.scand` ×9 · soft: `xfa.host.numPages` ×2 · soft: `xfa.host.resetData` ×2
* **IMM 5707** (9): gate: repeating or optional occur (max="-1") ×1 (first `IMM_5707.page1.SectionB.Child.#occur`) · layout: layout="lr-tb" ×52 (first `IMM_5707.page1`) · JS not ES3 at `IMM_5707.#variables.validEntry`: Unexpected token (46:6) (modern parse ok) · instance manager: `addInstance` ×1 · instance manager: `instanceManager` ×1 · occur: subform Child min 1 max -1 initial 4 · soft: `app.execMenuItem` ×2 · soft: `xfa.host.numPages` ×2 · soft: `xfa.host.resetData` ×2
* **IMM 5710** (3): layout: layout="lr-tb" ×5 (first `form1.Page1.PersonalDetails`) · picture: text pattern has an unsupported symbol "X" in "X9X9X9" ×1 · picture: text pattern has an unsupported symbol "X" in "X9X 9X9" ×1

### Table F. Signatures and usage rights (PDF level)

| Edition | Pages (PDF) | Packets | Perms | DocMDP P | UR3 rights | AcroForm sig fields | XFA signature widgets | Encrypted |
|---|---|---|---|---|---|---|---|---|
| IMM 5257 | 1 | config, template, localeSet, datasets, xmpmeta, xfdf, PDFSecurity, form | DocMDP+UR3 | 2 | Document: FullSave; Form: FillIn,BarcodePlaintext | 1 | 1 | yes |
| IMM 1295 | 1 | config, template, localeSet, datasets, xmpmeta, xfdf, PDFSecurity, form | DocMDP+UR3 | 2 | Document: FullSave; Form: FillIn,BarcodePlaintext | 1 | 1 | yes |
| IMM 5645 | 2 | config, template, localeSet, xmpmeta, PDFSecurity, form, datasets | UR3 | · | Annots: Create,Delete,Modify,Copy,Import,Export; Document: FullSave; Form: FillIn,BarcodePlaintext; Signature: Modify | 0 | 0 | yes |
| IRM 0002 | 1 | config, template, localeSet, datasets, xmpmeta, xfdf, PDFSecurity, form | UR3 | · | Annots: Create,Delete,Modify,Copy,Import,Export; Document: FullSave; Form: FillIn,BarcodePlaintext; Signature: Modify | 0 | 0 | yes |
| IMM 0008 | 1 | config, template, localeSet, datasets, xmpmeta, xfdf, PDFSecurity, form | DocMDP+UR3 | 2 | Document: FullSave; Form: FillIn,Add,Delete,BarcodePlaintext | 1 | 1 | yes |
| IMM 0008 DEP | 1 | config, template, localeSet, datasets, xmpmeta, xfdf, PDFSecurity | UR3 | · | Document: FullSave; Form: FillIn | 0 | 0 | yes |
| IMM 1294 | 1 | config, template, localeSet, datasets, xmpmeta, xfdf, PDFSecurity, form | DocMDP+UR3 | 2 | Document: FullSave; Form: FillIn,BarcodePlaintext | 1 | 1 | yes |
| IMM 1344 | 1 | config, template, localeSet, datasets, xmpmeta, xfdf, PDFSecurity, form | DocMDP+UR3 | 2 | Document: FullSave; Form: FillIn,Import,Export,BarcodePlaintext | 1 | 1 | yes |
| IMM 5257 SCH1 | 1 | config, template, localeSet, datasets, connectionSet, schema, xmpmeta, xfdf, PDFSecurity, form | DocMDP+UR3 | 2 | Document: FullSave; Form: FillIn,BarcodePlaintext; Signature: Modify | 1 | 10 | yes |
| IMM 5409 | 1 | config, template, localeSet, xmpmeta, PDFSecurity, form, datasets | UR3 | · | Annots: Create,Delete,Modify,Copy,Import,Export; Document: FullSave; Form: FillIn,BarcodePlaintext; Signature: Modify | 0 | 0 | yes |
| IMM 5475 | 1 | config, template, localeSet, xmpmeta, PDFSecurity, form, datasets | UR3 | · | Annots: Create,Delete,Modify,Copy,Import,Export; Document: FullSave; Form: FillIn,BarcodePlaintext; Signature: Modify | 0 | 0 | yes |
| IMM 5476 | 4 | config, template, localeSet, datasets, xmpmeta, xfdf, PDFSecurity, form | UR3 | · | Annots: Create,Delete,Modify,Copy,Import,Export; Document: FullSave; Form: FillIn | 0 | 0 | yes |
| IMM 5532 | 1 | config, template, localeSet, datasets, xmpmeta, xfdf, PDFSecurity, form | UR3 | · | Annots: Create,Delete,Modify,Copy,Import,Export; Document: FullSave; Form: FillIn,BarcodePlaintext; Signature: Modify | 0 | 0 | yes |
| IMM 5562 | 1 | config, template, localeSet, xmpmeta, PDFSecurity, form, datasets | UR3 | · | Document: FullSave; Form: FillIn | 0 | 0 | yes |
| IMM 5604 | 1 | config, template, localeSet, xmpmeta, PDFSecurity, form, datasets | UR3 | · | Annots: Create,Delete,Modify,Copy,Import,Export; Document: FullSave; Form: FillIn | 0 | 0 | yes |
| IMM 5646 | 1 | config, template, localeSet, xmpmeta, PDFSecurity, form, datasets | UR3 | · | Annots: Create,Delete,Modify,Copy,Import,Export; Document: FullSave; Form: FillIn | 0 | 0 | yes |
| IMM 5707 | 1 | config, template, localeSet, xmpmeta, PDFSecurity, form, datasets | UR3 | · | Document: FullSave; Form: FillIn | 0 | 0 | yes |
| IMM 5710 | 1 | config, template, localeSet, datasets, xmpmeta, xfdf, PDFSecurity, form | DocMDP+UR3 | 2 | Document: FullSave; Form: FillIn,BarcodePlaintext | 1 | 1 | yes |

<!-- census:generated:end -->

## 4. The canonical feature set: what one engine must cover for all 18 editions

One list, without duplicates. Each feature appears once, whichever editions use it. The numbers are instances over all 18 editions (Table D). "Today" is the engine's answer (§2). **Bold** rows are the gaps.

| # | Feature family | What the 18 editions use | Today |
|---|---|---|---|
| 1 | Packets and container | XFA template 2.8 (7 editions), 3.3 (8), 3.6 (3); config, localeSet, datasets, xfdf, xmpmeta, PDFSecurity; connectionSet + schema (IMM 5257 SCH1 only); all 18 encrypted with an empty user password | yes (2.x and 3.x namespaces accepted; packets read and written back incrementally) |
| 2 | Containers | subform 1,441 (scope name), exclGroup 225, pageSet 18, pageArea 36, contentArea 36, area 21; `variables` 18 | yes |
| 3 | Positioned and top-to-bottom layout | position 1,206 (+ 21 areas), tb 147, row 120, table 37 | yes |
| **4** | **Flowed layout** | **lr-tb 156 containers in 15 editions; colSpan ≠ 1 on 74 cells (IMM 5645 45, IMM 5257 SCH1 24, IMM 5532 5); overflow 21 (IMM 5257 SCH1 7, IMM 5532 11, IMM 5562 3); no rl-tb, rl-row or comb** | **no**: an `lr-tb` section is drawn as an empty placeholder (spike: IMM 5645 and IRM 0002 open with 0 boxes) |
| 5 | Pagination | breakBefore pageArea 31 and contentArea 1; keep intact 175, next 12, previous 1 | yes for tb/table (paginate.ts); keep next/previous and `lr-tb` line attempts are listed as not ported in `paginate.ts` |
| **6** | **Repeating and optional sections** | **28 occur not 1/1/1 in 6 editions (min 0, min 2, max 4, max -1, initial 3 or 4); instance-manager calls in 4 editions: `instanceManager` 19, `addInstance` 16, `removeInstance` 10, the `_Name` shortcut 37** | **no**: refused at load (gate.ts `occurRefusal`) |
| 7 | Widgets | textEdit 1,666 (multiLine 680), checkButton 555, choiceList 293 (bindItems 270), dateTimeEdit 263, button 149, numericEdit 47, imageEdit 90, barcode 36, signature 16 | yes for editing text, choice, date, check and button (spike: 141 open boxes on IMM 5257). **View gaps:** a barcode is drawn as a placeholder (`box-graphics.ts`), though its payload is computed and decodes (spike step 3); an image in a field (imageEdit) is not drawn (`image/context.ts`) |
| 8 | Static content | draw text 1,471, rich text (exData text/html) 589, line 325, image 102, rectangle 20 | yes (rich text laid out; images decoded) |
| 9 | Binds | match none 422, once 319, **dataRef 62 (all with an explicit `ref`, IMM 5257 SCH1)**, **global 2 (IMM 5532)**; picture in a bind 332 | once and none: yes. **dataRef/explicit ref and global: no** (gate.ts `bindRefusal`) |
| **10** | **Pictures** | 1,252 pictures with 1,777 clauses: date 1,047, text 461, num 262, null 6, zero 1. **Refused: 29 pictures in 6 editions**: text with letters `A` or `X` (postal codes: "A9 9AA", "A9A 9A9", "X9X9X9", "X9X 9X9"; 4), text with quoted literals (`'('999')' 999-9999`, 6), date "YYYY-MM" without a day (18, IMM 5562), category `zero{}` (1, IMM 1294); no locale-qualified picture | date YYYY/MM/DD, num `9 z $ , .`, text `9` plus `- ()./`: yes. The rest: **no**, refused at load |
| 11 | Validation | nullTest error 323, scriptTest warning 344, formatTest error 29; `message` 1,469 | yes (the spike pressed IMM 5257's own Validate) |
| 12 | Calculation | calculate 132 (override not written 109, which the engine defaults to disabled; error 21; disabled 2) | yes for JavaScript and bare-SOM FormCalc |
| 13 | Events | ready @$form 1,592 (1,590 of them run at the server, row 14), mouseEnter 696, mouseExit 696, enter 687, exit 644, click 594, change 201, ready @$layout 105, initialize 99, docReady @$host 11, preSave @$host 10, prePrint @$host 6 | yes: the engine runs any activity the viewer dispatches; the load sequence runs initialize, calculate, ready, docReady |
| 14 | JavaScript | 6,553 scripts, about 3.2 MB, ES3 style. 1,602 of them are `runAt="server"` (1,590 `ready @$form` and 12 initialize scripts, in IMM 0008, 5710, 1294, 5257, 1295 and 5475): no viewer runs them, and the engine skips them (`runtime/engine.ts`), so 4,951 run in the viewer; script objects 1-10 per edition (shared libraries: `util`, `val`, `color`, `LOV`, `LOVUtils`, `messages`, `utilDates`, `validateForm`, `BC`; `utils`, `validEntry`). **ES3 refusals in 7 editions:** `const` (2 lines in `validEntry`, 5 editions; a modern parse accepts it); a `LOV` lookup table that starts with `<!-- … -->` before `<?xml` (IMM 0008 DEP; the engine's `looksLikeMarkup` sees `<!` and parses it as code); 3 exit "scripts" in IMM 5475 that are Designer placeholder text, not code (every parser fails them; Adobe is expected to log a syntax error and go on, not checked) | yes, apart from those 9 scripts |
| **15** | **FormCalc** | 37 scripts. 31 are a bare reference (runs today). **6 do not run:** IMM 1344 has 5 that are a `;` comment line followed by a bare reference (our parser reads all 5), and IMM 5409 has 1, `if (sum(Options.Sec[*].yesno) == 0) then "" else "1" endif`. Built-ins used over all 18 editions: **`sum` only** | bare reference only (decision D5): **no** for the 6 |
| 16 | Host and object model | engine answers: `xfa.resolveNode` 1,911, `xfa.host.messageBox` 604, `xfa.host.setFocus` 501, `console.*` 505, `xfa.event` 188, `xfa.layout.page/pageCount` 63, `xfa.host.print` 18, `app.launchURL` 18 … **Soft, not answered:** `xfa.host.resetData` 21, `app.execMenuItem` 18, `xfa.host.numPages` 18, `util.scand` 9 (IMM 5646, date parsing), `xfa.host.exportData` 2, node `.assignNode()` 2 | most: yes. The 6 soft calls: recorded and skipped |
| 17 | Signatures and rights | DocMDP (P=2) + UR3 on 7 editions, UR3 only on 11; UR3 rights FillIn on all 18, plus BarcodePlaintext (12), Form Add/Delete (IMM 0008 only), Import/Export (IMM 1344), Annots (all 5 static editions, plus IMM 5475, IMM 5532 and IMM 5646), Signature Modify (IMM 5645, IRM 0002, IMM 5409, IMM 5475, IMM 5532 and IMM 5257 SCH1); 1 AcroForm signature field on each of the 7 DocMDP editions; XFA signature widgets 16 (10 in IMM 5257 SCH1) | **kept**: the spike verified DocMDP and UR3 after a browser save (incremental update, earlier bytes kept, IMM 5257). Signing in the app is not offered and not asked (AG-7-109 is view and edit). Whether Reader still honours UR3 on a copy whose instances were added by another engine: **Unconfirmed: no counsel**; it needs an Adobe check per repeating form (§7) |
| 18 | Static (non-dynamic) editions | IMM 5645, IRM 0002, IMM 5409, IMM 5476, IMM 5604 (NeedsRendering absent). Each also carries AcroForm widgets (145, 23, 49, 76, 29) | handled as XFA by the engine (the same layout path), so they wait on row 4. B189 sizes their writer gap separately (page fields for readers other than Adobe) |

**What is not in any of the 18 editions** (so the canonical engine does not need it): `subformSet`, `proto` with content, `use` or `usehref`, `rl-tb` or `rl-row` layout, `comb`, locale-qualified pictures, script languages other than JavaScript and FormCalc, `submit` or `execute` events, and every FormCalc built-in except `sum`.

## 5. Gap classes: forms unlocked and size

Sizes are in lane-days (one builder lane's working day, including its tests, reviewer and verify), **estimated, not measured**. Each gap class is one or more rows of engine patches under `packages/xfa-engine/PATCHES.md`. Every fix is fail-closed: a form that needs more than the fix still says why, never shows a wrong value.

| Gap class (Table B key) | Editions using it | Frees on its own (Table C) | What the fix is | Lane-days (estimated) |
|---|---|---|---|---|
| ES3 dialect (`es3`) | 7: IMM 0008 DEP, IMM 5409, IMM 5475, IMM 5562, IMM 5604, IMM 5646, IMM 5707 | none (each also needs flow) | accept `const` as `var` (or parse with a later `ecmaVersion` and keep the ES3 checks); `looksLikeMarkup` skips a leading XML comment; an event script that does not parse is a run-time error on that event only (a note, the form still opens), as Adobe is expected to log it | **1.5** |
| Pictures (`picture`) | 6: IMM 1294, IMM 5475, IMM 5476, IMM 5562, IMM 5646, IMM 5710 | **IMM 1294** | text clauses with `A`, `X` and quoted literals; date clause without a day (`YYYY-MM`); `zero{}` category; each with format-and-parse round-trip tests | **2** |
| FormCalc (`formcalc`) | 2: IMM 1344, IMM 5409 | none | strip FormCalc comments before the bare-reference check (IMM 1344, 5 scripts); a small FormCalc expression evaluator covering what the 18 editions use: `if/then/else/endif`, `==`, string and number literals, `[*]`, and `sum` (IMM 5409); every other construct is refused by name. A full FormCalc engine (about 70 built-ins) is **not** needed for these 18 | **2.5** |
| Binds (`bind`) | 2: IMM 5257 SCH1 (dataRef with explicit `ref` ×62, all written with the `$.` shortcut, which the SOM resolver also refuses), IMM 5532 (global ×2) | none (both also need occur) | merge by explicit data reference and global match; relative SOM (`$.`) in the resolver; tests on both editions' data | **3** |
| Flowed layout (`flow`) | **15** (all but IMM 5257, IMM 1295, IMM 1294) | IMM 5645, IRM 0002 | `lr-tb` line filling with wrapping (156 containers); `colSpan` in tables (74); `overflow` leader and trailer (21); keep next/previous with pagination; checked against Adobe's own rendering of each edition | **9** (8-10) |
| Repeating sections (`occur`) | 6: IMM 0008, IMM 5257 SCH1, IMM 5532, IMM 5562, IMM 5646, IMM 5707 | none (all also need flow; SCH1 and 5532 need binds) | occur min, max and initial in the merge, with data of 0..n instances; the instance manager (`instanceManager`, `addInstance`, `removeInstance`, `_Name`, `count`); repeated rows across pages; Add row and Remove row in the viewer, and the op log replaying them; the barcode payload with repeated data | **10** (8-12) |
| Soft host calls (`host`) | 11 | (soft, not blocking) | `xfa.host.resetData`, `xfa.host.numPages`, `xfa.host.exportData` (record as a request), `app.execMenuItem` (record), `util.scand` (date parsing the IMM 5646 checks rely on), node `assignNode` | **1.5** |
| View gaps (in no Table B column) | PDF417 barcodes on 6 editions (36); imageEdit on all 18 (90) | (view only) | draw PDF417 from the computed payload; draw images in fields | **2** |
| **Total** | | | | **about 31.5 (28.5-34.5 by the class ranges), estimated** |

**Order (Table G):** step 0 frees IMM 5257 and IMM 1295 (today). Steps 1-4 (ES3, pictures, FormCalc, binds; about 9 lane-days) free only IMM 1294, because flowed layout sits under 15 editions. Step 5, flowed layout, frees 9 more (12 of 18). Step 6, repeating sections, frees the last 6 (18 of 18). The small classes are worth doing first anyway: each is safe and testable, and without them flowed layout frees nothing on its own except IMM 5645 and IRM 0002.

**What the numbers mean for 28 Feb 2027:** the spike's 13 lane-days for the two editable forms (spike §5) plus about 31 here is about 44 lane-days. From 15 Dec there are 75 days. That fits two or three lanes in parallel only if flowed layout and repeating sections run side by side (they touch different layers: layout and merge). On one lane it does not fit. This is the Lead's call with the founder; §8 asks it.

## 6. One engine, not two: the answer to "holistic, non-duplicative, canonical"

* **The 18 editions are 2 families, not 18 shapes.** Family A is the 2.8 dynamic forms with the shared libraries (`util`, `val`, `LOV`, `BC` …): IMM 5257, 1295, 0008, 1294, 1344, 5710 and 5257 SCH1. They use the same events, scripts and barcodes, and 2 of them open today. Family B is the 3.3/3.6 forms with `utils` and `validEntry`: the other 11. They have small scripts, heavy `lr-tb`, and tables with repeated rows. One engine covers both. Each feature in §4 is implemented once, and each gap closes for every edition that uses it.
* **The canonical feature set is §4.** The engine's own fail-closed gate stays the guard. A new edition that uses anything outside §4 is refused with the engine's reason, never shown wrong.
* **No second script language beyond what is used:** the FormCalc in these 18 editions is one `sum`. A general FormCalc interpreter would be rebuilding (P-470's warning). The census shows it is not needed.
* **The tool and engine choice is XFA-ENGINE-SURVEY's.** This census is the yardstick for it: any candidate (open-source, Adobe APIs or other) must cover §4 rows 4, 6, 9, 10, 14 and 15 on these 18 editions, keep row 17, and work in the browser. Running the same `run.sh` gives the survey the per-edition list to test against.

## 7. Not measured here (and limits of the census)

* **Run-time behaviour beyond the load gate and parsing.** The census asks the engine's gate, picture compiler, parser and layout rules per instance. It does not run each form's scripts end to end. A script that parses can still call something the engine does not model; the soft list in §4 row 16 comes from the scripts' text, not from running them. Node property names (as opposed to methods) are not classified. A gap that only shows at run time will appear when each form is opened after its classes are closed. That is each row's Done when.
* **Adobe's own rendering** of the flowed and repeating editions, to compare layouts against. No Mac is attached to this lane, and the Adobe download host is refused (spike §3.3).
* **UR3 after instances are added** by another engine (§4 row 17): Unconfirmed: no counsel; it needs the Adobe check on a Mac.
* **French editions and other programmes' forms**: not in the 18; the same script runs on any folder of XFA PDFs (change `EDITIONS` in `census.py`).
* **Sizes** (§5) are estimates from the counts and the engine's structure. None was measured by building.

## 8. Questions for the tech lead

1. **Order and lanes:** close ES3, pictures, FormCalc and binds first (about 9 lane-days, one lane; frees IMM 1294 and removes every small refusal). Then run flowed layout and repeating sections in two lanes in parallel. Recommended: yes. Without parallel lanes, 18 of 18 by 28 Feb does not fit (§5).
2. **FormCalc scope:** build only the evaluator the 18 editions need (comments, `if`, `==`, `[*]`, `sum`), and refuse the rest by name. Recommended: yes (§6).
3. **The census as the survey's yardstick:** XFA-ENGINE-SURVEY tests candidates against §4 and Table E. Recommended: yes; the branch name is posted on the PR.
