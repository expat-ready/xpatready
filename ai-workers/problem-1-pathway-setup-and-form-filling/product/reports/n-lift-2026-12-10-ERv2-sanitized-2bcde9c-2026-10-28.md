# N-LIFT: how ready our engine is to be lifted into the team's code base (10 Dec 2026)

**Row:** N-LIFT (R1.80; P-249 (4)). **Done by:** an evidence builder on the Mac, read-only, US$0, no AI calls, no app run.
**Gates from:** the newest `code/` capture of the team's back end, `ERv2-sanitized@2bcde9c-2026-10-28` (taken 28 Oct 2026; the capture stays local, `code/` is never committed).
**Run against:** our main at `c9d33d85cf` (10 Dec, ~09:20 IST). The scanned folders are unchanged up to `1fb7ca287c` (main at 09:3x IST; `git log c9d33d85cf..1fb7ca287c` over them is empty).
**Public-repository rule (P-504):** this file carries only our own numbers and our own file:line hits. It names each gate by what it checks, not how the team built it. Their token lists, rule text and file paths are left out. The runner scripts and the raw JSON stay in the side-session notes folder (`n-lift-2026-12-10/`), for the founder's private home.

## In one paragraph
Two of the four gates already pass on our engine: it has **0 vendor-SDK imports** and **0 hard-coded cloud regions**. The other two fail. **Content neutrality** finds **46 hits** in engine and contracts: 43 are the regulator's name ("IRCC", plus one "LMIA" in each folder) inside words people read, and 3 are a currency or time zone used as a fixed rule. **Personal-data classification** finds **1 Restricted field** (the passport number, at 3 places) and **no classification tags anywhere** in the engine. Our shared-field table has no column to hold a tag. The team's sibling country-literal gate adds **12 locale literals** ("en-CA", "en-GB") and repeats the currency hit. Outside the four gates, P-249 also asks for "no database calls inside the engine". **5 engine files import the database client.** I propose four refactor rows, about 5 days in total (sized below, not added). The largest is moving the regulator's name out of the words and into pack data.

## Counts per gate and per folder
Headline scope is P-249 (1)'s engine and contracts. `ports/` is shown for context only, because P-249 does not list it as engine. Test files (`*.test.ts`, `*.spec.ts`, `__tests__/`) and `__fixtures__/` are excluded, as the team's gates exclude them.

| Gate (what it checks) | engine/ (103 files) | contracts/ (41 files) | **engine + contracts** | ports/ (121 files, context) |
|---|---|---|---|---|
| 1. Content neutrality: a regulator or program name, a fixed currency, or a fixed time zone inside a string value | 23 hits in 16 files | 23 hits in 6 files | **46** | 13 hits in 6 files |
| 2. Hard-coded cloud region: a cloud region code inside a string value, outside the one region config | 0 | 0 | **0** | 0 |
| 3. Vendor-SDK import ban: no direct import of a cloud, payment or messaging vendor SDK outside an adapter | 0 | 0 | **0** | 0 |
| 4. Personal-data classification: each Restricted personal-data field carries a classification tag | 3 sites, 1 field, 0 tags | 0 sites, 0 tags | **3 sites (1 field), 0 tags; schema has no tag column** | 0 sites, 0 tags |
| Extra: the team's country-literal gate, sibling of gates 1 and 2 (locale, currency, country, province lists in context) | 11 hits in 11 files | 1 | **12** | 25 hits in 8 files |
| Extra: P-249 "no database calls inside the engine" (not a team gate; a grep) | 5 files import the database client | 0 | **5 files** | n/a |

## Commands and exit codes
The team's gate functions were run unmodified from a scratch copy of the capture, outside the repository, with our files fed in where their tree would be. Before each run, the wiring was proven on the gate's own known-bad and known-good samples:

| Step | Command (scratch folder `nlift/`) | Exit | Red arm (known-bad must fail, known-good must pass) |
|---|---|---|---|
| Gates 1, 2, 4 and the country-literal extra | `node --import <studio>/node_modules/tsx/dist/loader.mjs run-gates.ts <this worktree>` | 0 | gate 1: bad sample 11 hits, good sample 0; gate 2: two bad samples 4 and 2 hits, good sample 0 |
| Gate 3 | `node run-eslint.mjs <this worktree>` (ESLint 10.15.0 core `no-restricted-imports` with the team's options as written, `@typescript-eslint/parser`) | 0 | a two-line sample importing two banned SDKs: 2 hits |
| Gate 4, schema half | `grep` of `prototype/studio/prisma/schema/*.prisma` for Restricted field names and a classification column | 0 (no match) | n/a |
| Extra, database client | `grep -rlnE "from ['\"](@prisma\|pg['\"])"` over engine and contracts | 0 | n/a |

**Tools (founder rule, 10 Dec ~09:2x IST, "Yes, install"):** ts-morph 28.0.0 was installed into the session's scratch folder only, from registry.npmjs.org. The lockfile integrity matches the team's pin (`sha512-Wp3tnZ2b…oG1g==`). The resolver brought @ts-morph/common 0.29.1, where the team's lock has 0.29.0 (a patch level apart). Zod 4.6.7 (ours) stood in for the team's 4.4.3, used only for argument parsing and schema loading. TypeScript is 6.0.3 on both sides. Nothing was installed in the repository.

**How gate 4 was applied:** the team's classification gate runs against a live database: every column of every registered table must resolve to a classification. Our tables are not in their register, so a live run would only say "everything unregistered". I used the gate's static half instead, the team's own list of Restricted field-name classes (passport or travel-document number, social insurance number, government id, financial account, biometric reference, licence number). It was matched against our property names and the last part of our dotted fact keys (`person.passport_number` → `passport_number`). I also checked whether any tag exists (`classification`, a restricted-data flag) in the scanned code and in our database schema.

## Evidence, file by file (paths under `prototype/studio/`)

### Gate 1, content neutrality: 46 in engine and contracts
**Regulator or program name in words people read (43):**
* engine (20): `engine/channels.ts:88`, `:94` · `engine/draft-qd.ts:16` · `engine/eligibility-gates.ts:18` · `engine/filing-modes.ts:46`, `:57` · `engine/runtime/client-words.ts:91`, `:125`, `:129` · `engine/runtime/employer.ts:95` (LMIA) · `engine/runtime/prepare.ts:26`, `:86`, `:93` · `engine/runtime/preview.ts:219` · `engine/runtime/readiness.ts:325` · `engine/runtime/release-update.ts:165` · `engine/runtime/sign-order.ts:8` · `engine/runtime/submission-record.ts:11`, `:12` · `engine/validate.ts:175`
* contracts (23): `contracts/form-library.ts:87`, `:88`, `:89`, `:90`, `:93`, `:95` · `contracts/forms.ts:13`, `:14`, `:15`, `:16`, `:40` (×2 IRCC, ×1 LMIA: the account labels), `:44`, `:45`, `:49` (×2), `:81` · `contracts/review-proposals.ts:13` · `contracts/runtime.ts:396` · `contracts/submission-record.ts:16` · `contracts/workspace.ts:38`, `:247`

Example: `engine/filing-modes.ts:46` "…choose how this person's application goes to IRCC…". Example: `contracts/forms.ts:13` "Typed into the IRCC account's own screens…".

**A fixed rule (3):**
* `engine/runtime/filings.ts:369` currency `"CAD"` fixed into the fee summary.
* `engine/runtime/out-of-date.ts:64` and `engine/xfa/index.ts:89` time zone `"America/Toronto"` fixed into the date used for "today".

**Known blind spot of gate 1 (named, not counted):** the gate matches the regulator's name in capitals only. `engine/canada.ts` (the official form finder's host list, `www.canada.ca` and `ircc.canada.ca`) passes, but it is Canada-only by design. It belongs in the Canada pack's data when lifted.

### Gate 2, hard-coded cloud region: 0
No cloud region code appears in a string value in engine, contracts or ports.

### Gate 3, vendor-SDK import ban: 0
No file in engine, contracts or ports imports a banned vendor SDK. ESLint reported no parse errors on the 265 files.

### Gate 4, personal-data classification: 1 Restricted field, 0 tags
* `engine/runtime/mrz.ts:32`, `:35`, `:164`: fact key `person.passport_number` (passport or travel-document number class), read from the passport's machine-readable zone. It has no classification tag and no retention class.
* Tags in engine, contracts or ports: **0** (`classification`, a restricted-data flag or a retention class: no match).
* Database schema: the shared-field table (`prisma/schema/library.prisma:32`, model `CanonicalField`) has no column for a restricted-personal-data flag or a retention class. So no personal-data field can carry a tag today. No column name in our schema matches a Restricted class. Person values are stored as answers keyed by the shared field, so the tag belongs on the shared field.
* Not counted: other personal data (names, date of birth, address) belongs to the lower "Confidential" level. The team's static gate does not enumerate those names, so they are not counted here. They need the same tag column.

### Extra: country literals, 12 in engine and contracts
* Locale `"en-CA"`: `engine/eligibility/assess.ts:23` · `engine/programs.ts:246` · `engine/runtime/cross-checks.ts:31` · `engine/runtime/out-of-date.ts:64` · `engine/runtime/submission-record.ts:50` · `engine/structure.ts:21` · `contracts/programs.ts:25`
* Locale `"en-GB"`: `engine/runtime/added-forms.ts:24` · `engine/runtime/earlier-facts.ts:34` · `engine/runtime/privacy.ts:86` · `engine/runtime/stages.ts:157`
* Currency: `engine/runtime/filings.ts:369` (also gate 1)

### Extra: database client in the engine, 5 files
`engine/snapshot.ts:8` (`PrismaClient`, types) · `engine/channels.ts:11` (`PrismaClient`) · `engine/import.ts:6` (`PrismaClient`) · `engine/corporate-rules.ts:6` (model types only) · `engine/score-grids.ts:3` (`Prisma` types only). Three take a live client, so they read or write the database. Two use model types only and need a plain shape in contracts instead.

### Context: ports (not engine, P-249)
Gate 1: 13 hits, all a fixed time zone or currency. 10 are in the port contract tests (`ports/contracts/*.contract.ts`, sample data that is not named as test files), plus `ports/contracts/metrics-port.contract.ts:43`, `:68` and `ports/offices.ts:38`. Country literal: 25, mostly the two-currency lists (`ports/client-money.ts:8`, `ports/events/client-money-trust.ts:26`, `:33`, `:39`, `:45` …) and one province list (`ports/client-money.ts:39`, `BILL_TO_PROVINCES`). These ports belong to the screens, API and database, which the team rebuilds (P-249 (2)). They are listed only so nobody is surprised.

## Refactor rows sized from these counts (proposed, not added; the Lead decides)
| Proposed row | What | Count it clears | Size |
|---|---|---|---|
| LIFT-WORDS | Move the regulator's and programs' names out of engine and contracts words into pack data (the authority's name and account labels on the program or pathway master), with the words built from it | 43 (gate 1) | **M (2.0 days)**: 22 files, mostly one-line word changes plus one pack field |
| LIFT-RULES | Currency and time zone from the workspace or pack, not fixed. Locale from the workspace setting: `filings.ts:369`, `out-of-date.ts:64`, `xfa/index.ts:89` and the 11 locale literals | 3 (gate 1) + 12 (country extra; filings.ts:369 is in both) | **S (0.5 day)** |
| LIFT-CLASS | A classification on the shared field (level plus retention class, the team's words), set by the library change flow, with `person.passport_number` tagged Restricted. The engine reads the tag instead of a fixed list | gate 4: 1 field, 0 → all tagged | **M (1.5 days)**: a migration and a library-flow change; needs the founder's OK on the levels |
| LIFT-NODB | The 5 engine files take plain data or a port instead of the database client | 5 files (P-249 extra) | **S–M (1.0 day)** |

Total about **5 days** of builder time. Gates 2 and 3 need no row. Milestone: P-249 (4) says the milestone (likely M3–M4) is decided after this count.

## Duplicate check
Searched origin/main `c9d33d85cf` and `1fb7ca287c`: `product/reports/` (no N-LIFT or lift report), `BACKLOG*.md` (the N-LIFT row only), open PRs (none for N-LIFT, Lead 90's check of 9 Dec 23:5x IST and the brief's of 10 Dec 09:19 IST). None.
