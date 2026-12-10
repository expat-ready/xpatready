# Requirements register: one outcome verdict per team line (R1.REQ-REG, P-998)

**What this is.** Every requirement line of the partner team's four core modules, SA-1B (pathway set-up), AG-7 (case
core), AG-9 (documents) and CP-1 (client portal), with one verdict judged on the outcome a Canadian firm needs, on a
named main commit. Once this lands it is the single requirements register (P-998): a requirement's status is read here,
not in the citation-only triage of 8 Dec.

Files: `register.csv` (one row per line: id, module, team document, verdict, our capability or row, evidence, golden
journey or rule, size, reason, main sha) · `SA-1B.md`, `AG-7.md`, `AG-9.md`, `CP-1.md` (the same, readable, by
verdict) · `verdicts.py` (the judgements, the only file a person edits) · `evidence.py` (code path and check per
capability) · `runs.tsv` (this lane's check results) · `build.py` (writes the rest and the two tables below).

## One page for the founder and an investor

The partner team wrote about 2,560 requirement lines with AI help. The four modules that make up "a firm files a
family's application" hold **550** of them. We judged each one by asking: *can a licensed consultant's firm do this
today, on what we built?*, not "does our code cite the line".

* **284 of 550 (52%) are delivered.** 216 work on today's main as the line asks, with a screen, an API call or a named
  passing test as proof. 15 more are done by an AI step that a person approves, and 47 more reach the same outcome by
  a simpler design (for example, links expire and are re-sent by staff instead of a self-service "new link" page).
  6 of the 284 are held until qa re-scores two Partial capabilities (C6.6, R1.5).
* **153 (28%) are cut.** 83 are cuts a reviewer will not argue with. Most are lines the team itself withdrew, merged or
  turned into pointers to other lines. The rest are lines the founder already ruled out (French at launch, ZIP
  unpacking, the Chrome extension, the AI-workers layer). **70 are proposed cuts for the founder to decide**: lines the
  9 Dec re-sort kept in Release 1 that, on outcome, no firm needs to file a case (for example client counts, a
  board view, a "copy on emails" question, document undo).
* **113 (21%) are gaps.** They group into **35 pieces of work**: 6 large, 14 medium and 15 small. The large ones are
  * several applications in one case for a family on different programmes;
  * filling the real IRCC form inside the browser;
  * LMIA casework (already planned for 16 Dec);
  * the employer portal;
  * secure client messages;
  * each adult's "Review & sign" of their facts before filing.

  The rest are mostly client-portal comforts a firm will ask for in the first weeks: password reset, a to-do list,
  "still needed", and the upload state.

**What that means.** The content team can set up a Canadian programme end to end today:
* forms, field maps, documents, conditions, fees and score grids;
* every number cited to an official source;
* two people needed to release.

A firm can take a family from case opening through documents, forms, review, submission and decision. What is missing
is mostly on the client's side of the portal and for employers (LMIA). None of the gaps is hidden: each has a size, the
journey it blocks and a proposed backlog row.

## Verdicts per module

<!-- counts -->
| Module | Lines | Delivered | by AI | by design | Held (qa re-score) | Gap | Cut | Cut proposed (founder decides) |
|---|---|---|---|---|---|---|---|---|
| SA-1B Pathway set-up (content team) | 224 | 83 | 9 | 15 | 2 | 37 | 57 | 21 |
| AG-7 Case core | 127 | 70 | 0 | 6 | 4 | 25 | 8 | 14 |
| AG-9 Documents | 77 | 31 | 5 | 4 | 0 | 8 | 14 | 15 |
| CP-1 Client portal | 122 | 32 | 1 | 22 | 0 | 43 | 4 | 20 |
| **All four** | **550** | **216** | **15** | **47** | **6** | **113** | **83** | **70** |

Every line has one verdict on main `bdeedb446c` (550 lines; 278 delivered and 6 held, 113 gap lines in 35 proposed rows, 153 cut).
<!-- /counts -->

## Method

**No team wording (founder, 11 Dec):** this repository is public, so the register holds ids, the team document's name, our own outcome words, verdicts and evidence; no requirement text is quoted or paraphrased. Read a line's text in the team's document by its id.


1. **Lines.** The id list is `design/requirements-triage-2026-12-08/triage.csv` (2,563 ids; 550 in these four
   modules), used only for ids and the Charter rulings (its README §2 item 4). Its `built?` column was not
   read. The text of each line was read in the newest copy, `domain/requirements-2026-12-08/`:
   * SA-01B v2.8;
   * AG-07 v3.16;
   * AG-09 v2.1;
   * CP-01 v0.16, §4 (CP-1-1 to 122).

   No newer Drive refresh has landed since 8 Dec.
2. **Judge the outcome, not the line.** For SA-1B the test was whether the content team can set up every form, field
   map, document and rule a licensed consultant needs for a programme, approved by a second person. For AG-7, AG-9 and
   CP-1 the test was whether a firm can file a case and stay compliant.
3. **Verdicts.**
   * **Delivered**: the outcome works on main, with the capability, its code path and its check.
   * **Delivered by AI / by design**: names the capability and says in one sentence why the line is met or no longer
     needed. "By AI" means an AI step that a person confirms, which P-967 keeps in Release 1 (C3.1, C6.5, C7.5).
   * **Gap**: a firm needs it to file or stay compliant and it is not there. Each gap names the golden journey (Program
     Charter V2 Appendix C, 1 to 9) or the rule, and a size.
   * **Cut**: has a one-line reason. "Cut (proposed, founder decides)" marks a line the P-967 re-sort kept in Release 1
     that this register proposes to cut; it stays a proposal until the founder rules.
4. **Evidence.** Each Delivered line carries:
   * the board status and tested-on date of its capability (`qa/CAPABILITIES.md`);
   * the code path under `prototype/studio/`;
   * the check that proves it. This lane re-ran 60 of those checks on `4ab32055b0`, and `runs.tsv` gives each check's
     exit code. Main's head `bdeedb446c` differs from that commit only by one `DECISIONS.md` row, so the results stand
     for the head.

   Rows that are merged backlog rows, not board capabilities (CS-, PF-, FO-, IR-, B170d-1), show "merged row" and are
   proved by their check.
5. **Inputs used and named:**
   * the 11 Nov SA-1B trace (`design/master-plan-2026-11-11/03a-trace-SA01B-v2.1.md`);
   * the 10 Dec cut-list forecast (`design/cutlist-forecast-2026-12-10/rows.csv`), whose row names the gap groups reuse;
   * the P-967 re-sort (`design/r1-resort-2026-12-09/resort.csv`);
   * the completion register (`design/completion-register.csv`).

   Each verdict was checked again against the code on main.

### Held lines: Delivered on a Partial capability

The tech lead ruled (11 Dec, on #6395) that a line resting on a Partial capability reads "Delivered (held: qa
re-score)" until qa re-scores it:
* **C6.6** (declared and read values, must-verify): SA-1B-261 and 264, AG-7-60, 61 and 117.
* **R1.5** (staff sign-in, lock-out on leaving): AG-7-42.

When qa re-scores them Works, `HELD` in `build.py` loses the capability and the lines read Delivered; if Broken, they
move to Gap. Held lines are counted in their own column.

### Differences from the team's text, kept on purpose

* Family and own links expire after our own period (`LINK_RULES.linkDays`), which differs from CP-1-110.
* There is no custom domain in Release 1 (`api/src/platform/web-address/rules.ts`), so CP-1-87 is a proposed cut.
* Signature boxes stay empty for the applicant, as IRCC requires the person to sign, and the representative's stored
  one-click signature was dropped (C8.5, CR-299).

## Gaps, grouped into proposed backlog rows for the Lead to shape

Size: S about a day, M two to four days, L a week or more for one builder lane. Rows already shaped are named.

<!-- gaps -->
| Proposed row | What a firm gets | Size | Journey or rule | Lines | Row today |
|---|---|---|---|---|---|
| MESSAGES | Secure client messages in the portal: one conversation with the firm, each message tagged to a case or General, attachments scanned | L | J5; Charter CP-7 | CP-1-67, CP-1-68, CP-1-93 (3) | cut-list row CP1-MESSAGES (not shaped) |
| XFA | Fill and correct the real IRCC form in the browser, run its own Validate, approve, download (AG-7-109) | L | J5; P-955 | SA-1B-31, SA-1B-171, SA-1B-174, AG-7-109 (4) | AG7109-0 spike done (#6022), View form B170d-1 done; build rows not shaped |
| MULTIAPP | Several applications in one case: each family member on their own programme, release, forms, fee and decision | L | J5; P-956 | SA-1B-64, SA-1B-73, AG-7-45 (3) | RQ-01 (not shaped) |
| REVIEWSIGN | Client 'Review & sign': each adult confirms a plain summary of their facts before filing, recorded with version and channel | L | J5; client confirms facts before filing (regulator's code), Unconfirmed: no counsel | AG-7-121, CP-1-117, CP-1-118, CP-1-119, CP-1-120, CP-1-121, CP-1-122 (7) | cut-list row CP1-REVIEW-SIGN (not shaped) |
| EMPPORTAL | Employer portal: primary contact sign-in, LMIA roster, items by step, position counts after decision, no worker data | L | J7; P-954 | CP-1-16, CP-1-21, CP-1-77, CP-1-78, CP-1-79, CP-1-80, CP-1-81, CP-1-83, CP-1-95 (9) | CP9-2 to CP9-6 (ready) |
| LMIA | LMIA file casework: file shape, recruitment and the two clocks, fee per position, submission and decision, workers and Create work permit case, evidence bundle, employer steps and the shareable-document barrier | L | J7; P-954, P-992 | SA-1B-97, SA-1B-158, SA-1B-230, SA-1B-280, SA-1B-283, SA-1B-284, SA-1B-285, SA-1B-286, SA-1B-287, SA-1B-288, SA-1B-289, AG-7-54, AG-7-55, AG-7-57, AG-7-85, AG-7-86, AG-9-36 (17) | CS-98b to CS-98e, CS-98s1/s2/s3a-c, AG17-1 to AG17-12 (shaped, Must by 16 Dec) |
| IMPORT | Import a firm's open cases and their documents (manifest), bound to the current release, silent to the client, undo if unworked | M | J3 | AG-7-63, AG-7-64, AG-9-47, AG-9-49 (4) | cut-list row AG7-IMPORTCASE (not shaped) |
| CLIENTADD | Add an individual or company client directly (and inside the case wizard), edit details, invite to the portal in the same step | M | J3, J5 | AG-7-71, AG-7-72, AG-7-74, AG-7-87, AG-7-89 (5) | cut-list row AG7-CLIENTADD (not shaped) |
| ONECLIENT | One client number per person when won again or twice at once | M | J4 | AG-7-70 (1) | RQ-05 (not shaped) |
| RETAINER | Prepare and send a retainer from the case, with the signing representative filled in; the case shows when the retainer is unsigned | M | J4; regulator's code: written retainer before services | AG-7-105 (1) | RQ-08 (not shaped) |
| CASEOPEN | Open a case for an existing client from the client page (second case), with the conflict check and plan limit kept | M | J5 | AG-7-78 (1) | RQ-03 (not shaped) |
| QUESTBACK | Send chosen questions back to a person; the client submits with gaps; only the named questions reopen | M | J5 | AG-7-119, CP-1-47, CP-1-48 (3) | cut-list rows AG7-QUESTBACK, CP1-SUBMIT (not shaped) |
| STILLNEEDED | One 'Still needed' list on the family link and the portal: missing answers, documents, sent-back questions, forms to sign; done items leave at once | M | J5 | AG-7-120, CP-1-33, CP-1-36, CP-1-114, CP-1-115 (5) | cut-list row CP1-STILLNEEDED (not shaped) |
| PORTALTODO | Portal home lists the client's open to-dos per case (answer, upload, sign, pay) that open the same link doors, with amount due | M | J5, J4 | CP-1-20, CP-1-30, CP-1-31, CP-1-35 (4) | cut-list row CP1-PORTAL-TODO (not shaped) |
| CASELINK | Link two cases of the firm (badge both ways) and start a new case from a case | M | J5, J7 | AG-7-53 (1) | RQ-07 (not shaped) |
| DOCREUSE | Use one accepted, in-date document on several cases or applications of the same client without a new upload | M | J5; P-956 | AG-7-20, AG-9-30 (2) | cut-list row AG9-REUSE (not shaped) |
| PASSWORD | Client password reset and change; a change ends every other session; sign out of all devices | M | J5; account security | CP-1-9, CP-1-14, CP-1-76, CP-1-96 (4) | cut-list row CP1-PASSWORD (not shaped) |
| KEYDATES | Status key dates: an accepted permit's expiry becomes the person's watched status date and reminds the case team | M | J5; maintained status (client's permit expiry) | SA-1B-104, SA-1B-157, SA-1B-233 (3) | cut-list row SA1B-KEYDATES (not shaped) |
| OFFER | The employer's offer and signatory inside the worker's employer-specific work-permit filing | M | J7; IRCC employer-specific permits (offer number, compliance fee) | SA-1B-235, SA-1B-281, SA-1B-282 (3) | cut-list row SA1B-OFFER (not shaped) |
| DATED | Dated rules and corrections: values in force on a named date (fees, thresholds), corrections reach open filings without a move, an in-force change warns affected filings | M | J9; fees and rules by IRCC's effective date | SA-1B-192, SA-1B-251, SA-1B-252, SA-1B-253, SA-1B-255, SA-1B-297, SA-1B-298 (7) | cut-list row SA1B-DATED (not shaped) |
| PERFGATE | One load test at target scale against the agreed speed budgets, as a launch gate | S | Charter non-functional targets | SA-1B-278, CP-1-92 (2) | cut-list rows SA1B-PERF-GATE, CP1-PERF |
| FORMONLY | 'This form only' corrections survive a form re-render | S | J5 | AG-7-67 (1) | cut-list row AG7-FORMONLY (not shaped) |
| DOCREQ | Ask the client for one or all missing documents in one action, with a due date the missing-document chase reads | S | J5 | AG-9-6, AG-9-8, AG-9-9, AG-9-63 (4) | cut-list row AG9-REQUEST (not shaped) |
| UPLOADSTATE | After an upload the client sees that the file is being checked until the scan ends; an infected file reopens the item in plain words | S | J5 | CP-1-39 (1) | cut-list row CP1-UPLOAD-STATE (not shaped) |
| REMIND | Chase messages list only what is still missing, stop once done, and never go to a client not yet started | S | J5 | CP-1-71 (1) | cut-list row CP1-REMIND (not shaped) |
| LINKSAFE | Family and own links stop when the case closes; two devices never overwrite an answer silently | S | J5, J9 | CP-1-110, CP-1-111 (2) | cut-list row CP1-LINK-SAFE (not shaped) |
| AGEDATE | Age and date conditions read the case's filing date (age lock-in), not today, and say so on screen | S | J5; IRCC age of dependants on the lock-in date | SA-1B-194 (1) | S3 / cut-list row SA1B-CONDITIONS-DATE (not shaped) |
| VALIDITY | Document validity against the filing date: a document that ends before the filing date (or before the requested stay, for the passport) warns on the checklist | S | J5; IRCC document validity (passport must cover the stay) | SA-1B-22, SA-1B-155, SA-1B-156 (3) | cut-list row SA1B-VALIDITY (not shaped) |
| MONEYDOOR | Pay page shows the firm's offline instructions, hides Pay when the firm has no processor, and takes the full amount only | S | J6 | CP-1-63, CP-1-66, CP-1-102 (3) | cut-list row CP1-MONEY-DOOR (not shaped) |
| EMPQ | The employer contact answers the corporate case's questionnaire; answers re-offered on the next file | S | J7 | AG-7-122, CP-1-52 (2) | cut-list row AG7-EMPQ (not shaped) |
| ACTIVITY | Every client view, upload, submit and payment leaves an activity event and an audit line the firm can show | S | J8; privacy and audit | CP-1-89 (1) | cut-list row CP1-ACTIVITY (not shaped) |
| AIREGION | Each AI call logs the region that processed client data and refuses one outside the allowed list | S | J8; privacy law (PIPEDA), Unconfirmed: no counsel | SA-1B-268 (1) | cut-list row SA1B-AIREGION (not shaped) |
| COOKIE | Client session token in an HttpOnly, Secure cookie that page script cannot read | S | J8; security | CP-1-91 (1) | PF-4ps-ck (named in the PF-4ps PR) |
| WITHDRAW | Withdraw a wrong published release: new cases never use it, open cases on it are warned with one click to move | S | J9 | SA-1B-257, SA-1B-301 (2) | none |
| REPCHANGE | When the lead representative of a submitted case changes, a task to tell IRCC (new Use of a Representative form) | S | J9; IRCC Use of a Representative (IMM 5476) | AG-7-44 (1) | none |
<!-- /gaps -->

## The team's build-order documents (named, not followed)

* In the 8 Dec copy:
  * `02-functional-requirements/super-admin/DEV-HANDOVER_2026-10-18.md`: its section 2 and its AG-07 section taken from Part A, section A5;
  * `DEV-HANDOVER-AG07-AG16_2026-10-18.md`: section A5;
  * SA-01B v2.8 Part A, section A5, and the card order of each chapter;
  * one slide of the Program Charter V2.
* Named in the completion register §0 but not synced yet (Drive only): FINAL-Agent-FR / MINI-EPICS `INDEX.md` and 14
  mini-epics (AG02-ME1 to 7, AG07-ME1 to 7), dated 19 Nov.

## Keeping it true (P-998)

Change a verdict only in `verdicts.py`, with its reason, then run `python3 build.py`. It refuses a line with no verdict
or two, and rewrites `register.csv`, the module pages and the two tables above. When a gap row merges, move its lines
to Delivered with the new capability and check. When the founder rules on a proposed cut, change it to Cut or to Gap.
When the Lead lands a newer requirements copy, re-read the changed files, add new ids and record which lines changed.
