# Requirements diff: 19 Nov set → 15 Dec set (read 18 Dec 2026)

Brief SNAPSHOT-1218 (Lead 13; the founder's ask of 18 Dec via Desk 5: "are the requirements current?"). Answer: **they were not.** Our newest copy (`domain/requirements-2026-12-08/`, same content as the 11 Dec snapshot) held the team's 19 Nov files. On 16 Dec (~01:22 UTC) the partner team re-created the three requirement folders on Drive (FINAL-Agent-FR, FINAL-SuperAdmin-FR, FINAL-ClientPortal-FR) with new versions dated 12–15 Dec and moved the old sets to "Do not use-Old Version".

**Evidence (read-only; Drive listed and downloaded only):**

* Snapshot `sources/drive-snapshot-2026-12-18-0650/` on the Mac (80 files + `manifest.json` + `manifest.md`: Drive id, modifiedTime, size, SHA-256, "since 11 Dec" column). Not copied: the 13.2 MB Product Guide HTML (over the connector's 10 MB limit; the team's note says the guide is older than the requirements anyway).
* Name-free copy `domain/requirements-2026-12-18/` (81 files; push-guard name pattern: 0 hits), made by `tools/sync-requirements.sh`.
* `python3 product/tools/trace-requirements.py --refresh domain/requirements-2026-12-08 domain/requirements-2026-12-18`: **ids 2,390 → 2,395; 683 changed, 5 added (AG-1-79, AG-2-100, AG-7-127, AG-16-79, AG-16-80), 0 removed, 0 renumbered** (agent and super-admin ids only; the tool does not read CP ids). **With the client portal included (§6, by script): ids 2,512 → 2,532; 805 changed, 20 added, 0 removed, 0 renumbered.** Its full output (changed ids with old→new hashes, and the BACKLOG rows each hits) is reproduced by the same command.
* Sources quoted below: `00-er-v2-root/00-READ-FIRST_note_2026-12-15.md` (§ numbers "RF §n"), `00-er-v2-root/BUILD-PLAN_v1.8_2026-12-15.md` ("BP §n"), `agent/99-Phasing-and-Glossary_v1.32_2026-12-15.md` (Release 1 row), and each module's document-control line.

## 1. What is new in the set

| Item | What it is |
|---|---|
| **00-READ-FIRST note (15 Dec)** | The team's one-page instruction: what replaced what, the 20 rules that changed, the task list order, what is still open. |
| **BUILD-PLAN v1.8 (15 Dec)** | Build order by packages and stages (was v1.6 of 30 Nov, never in our copy). |
| **ENGINE-ARCHITECTURE v1.2 (15 Dec)** | The forms/questionnaire/document-reading engine as ten modules and what each owns (BUILD-61). New to us. |
| **MINI-EPICS** (34 packets + indexes) | Build packets: AG-02 (7), AG-07 (7), AG-09 (7, new), SA-01B (10, new). One packet = one PR on the team's side. Skipped in the 11 Dec snapshot; captured now. |
| **CP-01 v1.4** | Client portal grew from v0.16 (a draft) to a full card set (v1.0 of 25 Nov, then 1.1–1.4). |
| Dropped from the folders | SCOPE-TRIAGE (5 Oct), the October dev-handover notes, SA-01B v2.0 side notes, SA-06 change note, complexity register, writer brief, build-card standard (18 files; still in the 11 Dec snapshot). |

Unchanged in content since 19 Nov: AG-08 (retired pointer), SA-09, SA-10, SA-12 (same SHA-256). AG-04, AG-20 and SA-04 changed only in wording or citations.

## 2. What changed, per module, in plain words

**Cases and forms (AG-07 v3.16 → v3.27, 110 cards changed; SA-01B v2.8 → v2.16, 147 changed; SA-01 v2.11 → v2.17, 52 changed)**: the biggest change.
* A case **prepares** a file; it no longer **judges** it: no eligibility check, no score on a case (AG07-D49). Card AG-7-127 (new since our 8 Dec copy, already withdrawn; its number stays reserved) and SA-1B-204 are withdrawn. A case reads only two government figures: the fee and how long a document stays valid. No IRCC processing times anywhere (SA1B-D223).
* Readiness is a **state** (Not ready / Attention / Ready with what blocks it), **never a percentage** (AG07-D51). Levels read Must fix, Should fix, Minor, Note (AG07-D54).
* **Red lines** replace most CRITICAL warnings: listed once at Record submission, passed with one recorded "Submit anyway" click and **no reason** (SA1B-D218/219/230/231, AG07-D55–D59). Only a withdrawn-version warning still needs a reason.
* "Use newer rules" is one Confirm with no reason and moves the whole filing and its forms, including approved or signed ones (which then need approval and signature again) (SA1B-D205/D211, AG07-D50, AC25).
* Each fact is asked once per person in a case, in one home section; household facts once per household (SA1B-D186/187/189/212).
* Forms: the team builds its own server writer and form viewer; the XFA engine is a finished proof of concept to reuse (BUILD-62/63/65). Every form edition must pass a **copy test** against signed answer keys before firms get it; viewer switched on per edition by trial; barcode forms stay on Adobe Reader until read-back matches (gate G1); every code release re-checks all editions (SA1B-D195/D210/D229/D233–D236).
* A waiting form refreshes itself on a changed value; an approved/signed form shows "Out of date · Update form"; a filed form never changes (AG07-D57–D59).
* New: **restoration date** suggestion 90 days after a temporary status ends without a timely extension; "Maintained status since" otherwise (AG07-D60/D61).
* New: the date box of a signature always stays empty (SA1B-D238).
* An old edition with no IRCC last date turns red the day the new one is published (SA1B-D237).

**Pathway assessment (AG-03 v2.2 → v2.7)**: assessment stays before a case (prospect questionnaire, Assess), but a client's Assessment tab only shows the locked result, with no button (AF1, AG03-D13). New "reference and checker area" outside any case holds government figures (funds, wage thresholds) (SA1B-D228). "Calculate score" is removed from cases and from the every-plan list (SA-03 v2.35, AG-02 v2.18).

**Corporate / LMIA (AG-17 v0.17 → v0.25, 40 cards changed)**: refusal-area and cap checks leave the file; staff choose the stream and type the prevailing wage, and an offered wage below it is a red line (AG17-D94). Ads are steps with dates and proof: **no advertising clock, no worked-out submission date, no length check** (AG17-D95; AG-17-24 and AG-17-38 withdrawn). LMIA costs are never billed to the worker; the $230 employer fee never shows on the worker's estimate (AG17-D96/D97; AG-05 v2.11, AG-06 v2.11).

**Documents (AG-09 v2.1 → v2.10)**: an identity document never goes to an AI model, only to a specialised reader, and staff confirm each value (SA1B-D197/D216); a too-old document is a red line with "Ask client to renew" (SA1B-D219); a file's language is one tick "Not in English or French" (AG09-D23); a document's owner may be anyone on the case (AG09-D22); HEIC accepted and kept, Download only, no server conversion (BVA-Q3, pending counsel on HEVC licensing).

**AI everywhere (00-Overview v1.39, AG-10 v2.9, AG-16 v1.36, AG-18 v2.10, SA-08 v2.20, SA-11 v2.23)**: an AI step that opens a client's document runs **only in Canada, or not at all**; until a Canadian-hosted model is in place staff do the step by hand; text-only steps (sorting an email) may run in the US (SA1B-D240). A new AI-terms version no longer stops a firm's AI (AE1 (f)).

**Leads and sales (AG-02 v2.10 → v2.19, 57 cards changed)**: the 30 Nov mockup rulings (one Sales item with Leads | Pipeline | Reports tabs, person screen tabs by record type, a Temperature field AG-2-100), custom fields on lead forms, bot challenge, fr-CA-ready data. The AG-11 Notification Doer must land before or with AG02-ME2: **Release 1 does not go live without notices** (AG02-D31).

**Firm set-up and settings (AG-01 v1.35, AG-16 v1.36, SA-02 v2.29)**: firm and office street in three boxes (AG01-34); staff may switch their own screens to French, clients stay English (AG16-109); Google and Microsoft sign-in for staff (AG-1-79, AG-16-79/80 added).

**Retainer, billing (AG-05 v2.4 → v2.11, AG-06 v2.5 → v2.11; 34 + 30 cards changed)**: rule wording rewritten across most money cards, plus the LMIA billing rules above; whether a fee may be paid from trust before it is invoiced goes to counsel (AG17-D96). *Unconfirmed: no counsel.*

**Automation, templates, tasks (AG-11 v1.24 → v1.31, AG-12 v3.2 → v3.8, AG-13 v2.3 → v2.6)**: reminders pause while a case is On hold with "Also pause reminders" (AG07-D43); restoration and Express Entry reminders; documents watched until the PR landing step (SA1B-D239); an officer change moves their open tasks (AG07-D44).

**Client portal (CP-01 v0.16 → v1.4, AG-15 v2.2 → v2.4)**: full card set; Review & sign is sent even with the portal switched off (CP1-D33); "You confirmed on <date> ✓" survives a staff correction (AG07-D46/D48); 44 × 44 px touch targets (X-10).

**Super Admin (SA-05 v3.19, SA-06 v3.26, SA-07 v2.23, SA-03 v2.35)**: nobody who edited a pack draft may approve it (SA1B-D184); assessment-summary disclaimer drafted, counsel to check once before launch (SA11-D17, *Unconfirmed: no counsel*); one open role question (SA-06 OQ 35).

## 3. What the READ-FIRST note and BUILD-PLAN v1.8 say about phasing and Release 1

* **No dates.** BP header: "Dates do not drive this plan." The Stage 0 closing date is "not yet recorded". No Release 1 or go-live date appears in the set; the team plans by **stages and gates**, not dates.
* **Stages (BP §5):** Stage 0 prepare (cross-repo CI, AG07-ME1 merged to `dev` closes it) → Stage 1 walking skeleton (lead by hand, end to end) → Stage 2 finish the lead journey (AG02-ME2…ME7, AG-03) → Stage 3 two tracks: money (retainer → paid) and cases (AG07-ME1…ME7, forms J7) → Stage 4 automation, reports, AI Doers (J9) and **corporate/LMIA, PDF Studio breadth (J10) last**. Lanes C (content configuration, SA-01B) and L (launch readiness; L6 is the go-live gate) run alongside.
* **Release 1 scope (99-Phasing Release 1 row):** unchanged headline ("Individual journey and full LMIA, one country") with three additions since 19 Nov: **custom fields** (up to 50 per record type, field sets per programme, on forms, lists, exports, merge tags), **Google and Microsoft staff sign-in** (OIDC; SAML not in Release 1), and the **developer API screen stays** (no new public API, no SDK). HEIC: accepted and kept, not converted.
* **Go-live gates named:** no go-live without the Notification Doer (AG02-D31); AG-18 import Core before the first firm goes live (AG18-D45); every default-off switch on before launch (BUILD-57); each form edition passes its copy test before firms get it; **Google verification at least 10 weeks before launch, plus CASA**, Microsoft, Zoom, Stripe, Meta/WhatsApp and SES production access, started in Stage 0 (BP §5 Stage 0, risk 10).
* **Studio (our `xpatready` reference app) is a reference only, no longer the team's test oracle** (BUILD-62, D-26 narrowed 15 Dec): where Studio differs from the epics, the team builds the epic and QA tests against the epic (RF §2.16, BP §11 risk 4).
* **Team's built status (code read of 11 Dec, nothing run):** Built 472, Partial 343, Not built 1,231 of 2,485 cards (RF §6; their claim, not tested by us).
* **Still open on their side (RF §4):** 12 AG-07 technical questions, the reference/checker area design, the staff main menu, custom fields before F6, Google/Microsoft sign-in before L1, consent wording, AG-10 D7 build details.

## 4. Changes that move a Must, a cut or a date in `design/completion-register.md`

The register was built from the 8 Dec copy (its §0 says "no requirement module changed after the snapshot"; that is no longer true). Its rows cite capability ids (R1.x, C-) and BACKLOG ids, so the match below is by the BACKLOG rows the trace hits and by the 15 Dec rulings, read row by row. **Nothing in the register is changed by this page**: each line is a proposal for the Lead.

### 4a. Date movers

| Row | Today in the register | What changed | Effect |
|---|---|---|---|
| CR-735 (founder step), CR-1201 | Submit Google (CASA) and Microsoft verification; ETA "est. 14 Dec 11:00 IST" | Staff Google/Microsoft sign-in is now Release 1 scope, and BP says Google verification takes **at least 10 weeks before launch** | For the register's 28 Feb 2027 launch, submission is due by about **20 Dec 2026**; the 14 Dec ETA has passed. Date mover, red. |
| CR-636 (Dropped) | "Google and Microsoft app verification … long lead times" dropped | Same | Re-open or point it to CR-735. |
| §2 finish line, §3 burn-down | Release 1 complete 28 Feb 2027, RC freeze 15 Jan 2027 | The team's set carries **no date**; nothing moves our date by itself, but the forms copy-test gate, the notice gate and the external approvals are go-live gates | No date change forced; the 28 Feb date now depends on the outside clocks above. |
| §0 freshness line | "No requirement module changed after the snapshot" | 683 card texts changed, 5 added | Rebase the register on `requirements-2026-12-18` (DRIVE-SYNC row). |

### 4b. Must rows that move (the team's rule now differs from what we built or planned)

| Row(s) | Register today | Team's rule since 13–15 Dec | Proposal |
|---|---|---|---|
| CR-283 (Done) | Case check from confirmed facts: Qualifies · Can't tell yet · Does not qualify (P-236) | A case has **no eligibility check and no score** (AG07-D49; AG-7-127, SA-1B-204 withdrawn) | Founder decision (AGENTS rule 2: team requirement vs our P-236): keep as our product choice or retire. |
| CR-292 (Done), CR-1174 (Done), CR-095 (Done) | Readiness **figure** per filing; Film 1 checks "Not ready" followed by a **percentage** | Readiness is a state, never a percentage (AG07-D51, AC41) | Re-open as a change row; Film 1 check must change with it. |
| CR-291, CR-288 (Done) | CRITICAL warning on Ready to file, passable with a recorded **reason** | Red line, listed once at Record submission, one click "Submit anyway", **no reason** (SA1B-D218/D219/D230/D231, AG07-D55–D59) | Change row; founder decides if our reason box stays (audit value vs team rule). |
| CR-1244, CR-543 | LMIA file without a signed retainer carries a CRITICAL warning | Same red-line model | Align wording when shaped. |
| CR-1119, CR-1139, CR-192 (P-992 Must LMIA set; "0 of 23 Must employer rows built") | CS-98c (ads, AG-17-24) and CS-98d (AG-17-38) in the Must set | AG-17-24 and AG-17-38 **withdrawn**; no ad clock, no refusal-area/cap checks; prevailing wage typed, below it is a red line (AG17-D94/D95) | **The Must set shrinks**: recount the 23 rows against AG-17 v0.25 before R198-REOPEN is shaped. |
| CR-440 (Ready) | Quick LMIA check: location, occupation, hourly wage … | Cap and refusal-area checks leave the file; wage thresholds move to the reference/checker area (SA1B-D228) | Re-shape against AG-03 Chapter 4 before build. |
| CR-593 (Dropped) | "LMIA file shape, the two clocks …" | The ad clock no longer exists | Dropped stays right; update the reason. |
| CR-482 (Dropped) | Employer often pays for an LMIA file | LMIA costs are **never** billed to the worker; $230 fee never on the worker's estimate (AG17-D96/D97) | Becomes a Must rule for any LMIA billing row (CS-98, FO-7). |
| CR-846, CR-847 (founder steps) | Where client data may go to a model (Canada only, or Canada or US); launch model for document reading | Team ruled: a client document is opened by AI **only in Canada, or not at all**; identity documents never go to an LLM, only to a specialised reader (SA1B-D240, SA1B-D197/D216) | Founder still decides for our product; recommendation: align (Canada only; specialised reader for identity documents). |
| CR-286, CR-982, CR-1239 (Done); CR-585 (Dropped) | Adobe Validate + barcodes; viewer for 18 editions; edition trial dropped (P-955) | Copy test per edition before release, viewer per edition by trial, barcode read-back gate G1, re-check at each code release (SA1B-D195/D229/D233–D236) | CR-585's drop conflicts with the team's go-live gate; founder decision. |
| CR-090 (Done), CR-179 | Pinned release on the case; design: pin moves to the filing | "Use newer rules" moves the whole filing, one Confirm, no reason; no rules version in the case header (AC45, AC46) | CR-179 is confirmed by the team; shape it. |
| CR-039 (Done) | Custom fields and saved views | Custom fields are **Release 1** with a fuller spec (50 per type, field sets, merge tags, Restricted fields, one permission key) | Re-test CR-039 against FIELD-STANDARD v0.4 cards; may re-open. |
| CR-892, CR-370 (Not shaped, "after the demo, if kept") | Developer page, API keys, webhooks | Developer API screen **stays in Release 1** (BVA-Q18) | Moves from "if kept" to Release 1 Must. |
| CR-403 (Not shaped) | Previews of HEIC … by conversion | No server HEIC conversion until counsel clears HEVC licensing (BVA-Q3) | HEIC part cut; CR-643 (accept and keep) is the rule. |
| (no row) | — | Restoration date (AG07-D60/D61); empty signature-date box (SA1B-D238); one fact asked once per person (SA1B-D186–D212); identity documents to a specialised reader | New rows needed. |
| CR-840 – CR-842 (team-code comparison) | Studio measured as the reference | The team now treats Studio as a reference only, not its test oracle (BUILD-62) | Comparison method should say so. |

### 4c. BACKLOG rows whose source cards changed (re-check the Done when)

The trace names 111 BACKLOG rows whose cited cards changed text: FO-1a/2/3/4 (leads, AG-2-*), FO-5/6 (retainer, AG-5-*), FO-7* (billing, AG-6-*), FO-9 (AG-2-96), FO-12 (AG-2-31/39/56/90/91), FO-14/15 (AG-3-*, AG-15-54), CS-98* (LMIA, AG-17-*), PF-3/4/5/6/8/10/18/19/20/22/23/25/26/29 (settings, portal, messaging, import, tasks, audit), AUD-3b/5, J-36, AS-1m/2c. A changed hash means the wording moved, not that the rule moved: each row's owner re-reads its card at the new hash before its next build or qa run. Command to list them: `python3 product/tools/trace-requirements.py --refresh domain/requirements-2026-12-08 domain/requirements-2026-12-18`.

## 5. Not verified

* The Product Guide HTML (13.2 MB) was not downloaded (connector limit).
* "Changed" counts are text hashes; no card-by-card reading of all 683 (805 with the client portal) was done; §6 lists every one by script. Section 4 reads the rulings the team itself lists as the ones that change the most screens (RF §2).
* The team's sheet "Full Build in Two Sprints" changed on Drive on 17 Dec 23:00 UTC; it is outside this brief and was not captured.
* The completion register itself was not edited; its row mapping above is proposed for the Lead.
* §6 "proven" is capability-level: the id is linked to a capability qa scored Works, not tested rule by rule. A per-rule check (each card's rules against a qa check) is not done here; it needs its own lane.
* §6 links come from what our files already say (backlog Source lines, the 10 Dec cut list, the 9 Dec re-sort, the register). A wrong link in those files carries into the matrix; links were not re-judged by reading each card.

## 6. Every id, by script: list, diff against 19 Nov, traceability matrix and coverage

Added 18 Dec on the founder's ask (via Desk 5): every id extracted by script, nothing read by eye alone; unmatched ids listed, not dropped.

**How it was made.** `requirements-2026-12-18/matrix.py` (in this folder) runs our own parser `tools/trace-requirements.py` on every module file of `domain/requirements-2026-12-18/` and `domain/requirements-2026-12-08/` (the 19 Nov set), with the id pattern widened to the client portal (CP-1-n). It reads files only. Re-run from the problem-1 folder: `python3 -I product/evidence/requirements-2026-12-18/matrix.py . product/evidence/requirements-2026-12-18`.

**Files (all in `requirements-2026-12-18/`):**

* `ids.csv`: **2,532 ids** defined in the new set: id, module, file, line, kind (heading, bullet or table row), text hash, change since 19 Nov, and whether the card is marked withdrawn or retired (233 are).
* `diff-vs-19-nov.csv`: **20 added, 805 changed, 0 removed, 0 renumbered** (2,512 → 2,532). Added: AG-1-79, AG-2-100, AG-7-127, AG-16-79, AG-16-80 and CP-1-123 to CP-1-137. "Changed" means the card's text hash differs; each row gives the old and new hash.
* `ids-mentioned-not-defined.csv`: **78 ids** that the new files mention but no file defines (none was defined on 19 Nov either: cross-references to numbers the team never wrote as cards).
* `traceability-matrix.csv`: each id → our backlog rows, cut-list row, re-sort row, register rows, capabilities (R1.n, Cn.n) with qa's status → one status → the evidence file.
* `coverage-by-module.md`: the table below.

**Status rule (first that applies; corrected 18 Dec on Lead 14's review):**

1. **cut**: the 10 Dec cut list puts every row holding the id at Later (R2) or Won't; or, with no cut-list row, the 9 Dec re-sort puts it Out (retired, AI, founder row); or every register row naming it is Dropped. Where a capability already covers the Release 1 part, the evidence column says so.
2. **proven**: linked (by backlog row, a Keep row of the cut list or a register row) to a capability qa scored **Works** in `qa/CAPABILITIES.md`. Capability-level evidence, not a rule-by-rule test.
3. **partly built**: some of its linked backlog rows are merged and others are not, or a linked register row is In flight.
4. **built, not proven**: every linked backlog row is merged, or a linked register row is Done, and no linked capability is Works. A row counts as merged when a commit on main (since 20 Oct) starts its subject with the row id, the row sits in `history/BACKLOG-done-*.md`, or a register row naming it is Done; the evidence column names which (commit hash or file).
5. **not built**: linked, but no linked backlog row is merged (25), or linked only by a cut-list Keep row, the re-sort's R1 or register rows that are not Done (356: kept for Release 1 but no backlog row shaped yet).
6. **unmatched**: no backlog Source, cut-list, re-sort or register row names it.

**Coverage per module:**

| Module | ids | proven | built, not proven | partly built | not built | cut | unmatched |
|---|---|---|---|---|---|---|---|
| AG-1 | 80 | 50 | 3 | 0 | 9 | 17 | 1 |
| AG-2 | 115 | 44 | 1 | 0 | 12 | 53 | 5 |
| AG-3 | 43 | 10 | 0 | 0 | 2 | 31 | 0 |
| AG-4 | 67 | 53 | 0 | 0 | 8 | 6 | 0 |
| AG-5 | 69 | 54 | 0 | 0 | 3 | 12 | 0 |
| AG-6 | 84 | 49 | 2 | 0 | 10 | 21 | 2 |
| AG-7 | 128 | 75 | 0 | 0 | 28 | 17 | 8 |
| AG-9 | 77 | 35 | 0 | 0 | 19 | 22 | 1 |
| AG-10 | 90 | 38 | 0 | 0 | 10 | 39 | 3 |
| AG-11 | 128 | 35 | 0 | 0 | 12 | 78 | 3 |
| AG-12 | 129 | 31 | 0 | 0 | 25 | 73 | 0 |
| AG-13 | 49 | 19 | 0 | 0 | 20 | 8 | 2 |
| AG-14 | 39 | 17 | 0 | 0 | 18 | 4 | 0 |
| AG-15 | 59 | 38 | 0 | 0 | 10 | 11 | 0 |
| AG-16 | 80 | 34 | 0 | 0 | 13 | 31 | 2 |
| AG-17 | 96 | 42 | 13 | 0 | 35 | 6 | 0 |
| AG-18 | 103 | 78 | 0 | 0 | 11 | 14 | 0 |
| AG-19 | 20 | 0 | 0 | 0 | 0 | 20 | 0 |
| AG-20 | 5 | 5 | 0 | 0 | 0 | 0 | 0 |
| CP-1 | 137 | 58 | 0 | 0 | 17 | 46 | 16 |
| SA-1 | 76 | 17 | 0 | 0 | 8 | 48 | 3 |
| SA-1B | 224 | 84 | 0 | 0 | 49 | 70 | 21 |
| SA-2 | 48 | 36 | 2 | 0 | 1 | 9 | 0 |
| SA-3 | 70 | 25 | 0 | 0 | 3 | 40 | 2 |
| SA-4 | 91 | 63 | 0 | 0 | 10 | 18 | 0 |
| SA-5 | 104 | 39 | 14 | 0 | 3 | 45 | 3 |
| SA-6 | 57 | 31 | 3 | 0 | 7 | 16 | 0 |
| SA-7 | 50 | 21 | 7 | 0 | 11 | 11 | 0 |
| SA-8 | 76 | 27 | 3 | 0 | 16 | 30 | 0 |
| SA-9 | 33 | 0 | 14 | 0 | 0 | 19 | 0 |
| SA-10 | 30 | 9 | 0 | 0 | 0 | 19 | 2 |
| SA-11 | 41 | 31 | 2 | 0 | 1 | 7 | 0 |
| SA-12 | 34 | 0 | 5 | 4 | 10 | 15 | 0 |
| **All** | **2532** | **1148** | **69** | **4** | **381** | **856** | **74** |

In the founder's three words: **proven 1,148 · built 73** (69 built, not proven + 4 partly built) **· missing 455** (381 not built + 74 unmatched) **· cut 856.**

**Unmatched ids (74), listed in full:**

* AG-1 (1): AG-1-79
* AG-2 (5): AG-2-1, AG-2-37, AG-2-85, AG-2-86, AG-2-100
* AG-6 (2): AG-6-40, AG-6-50
* AG-7 (8): AG-7-22, AG-7-27, AG-7-29, AG-7-43, AG-7-45, AG-7-50, AG-7-75, AG-7-127
* AG-9 (1): AG-9-60
* AG-10 (3): AG-10-39, AG-10-71, AG-10-74
* AG-11 (3): AG-11-9, AG-11-12, AG-11-23
* AG-13 (2): AG-13-4, AG-13-30
* AG-16 (2): AG-16-79, AG-16-80
* CP-1 (16): CP-1-91, CP-1-123, CP-1-124, CP-1-125, CP-1-126, CP-1-127, CP-1-128, CP-1-129, CP-1-130, CP-1-131, CP-1-132, CP-1-133, CP-1-134, CP-1-135, CP-1-136, CP-1-137
* SA-1 (3): SA-1-28, SA-1-71, SA-1-72
* SA-1B (21): SA-1B-19, SA-1B-20, SA-1B-30, SA-1B-61, SA-1B-67, SA-1B-68, SA-1B-90, SA-1B-102, SA-1B-130, SA-1B-134, SA-1B-151, SA-1B-177, SA-1B-181, SA-1B-193, SA-1B-199, SA-1B-212, SA-1B-214, SA-1B-219, SA-1B-221, SA-1B-290, SA-1B-296
* SA-3 (2): SA-3-4, SA-3-62
* SA-5 (3): SA-5-94, SA-5-111, SA-5-114
* SA-10 (2): SA-10-6, SA-10-10

The 15 CP-1 ids 123 to 137 and AG-1-79, AG-2-100, AG-16-79, AG-16-80 are new since 19 Nov; AG-7-127 is new and already withdrawn. The others existed on 19 Nov and no row of ours names them.

## 7. For the founder, one at a time

Asked by Lead 14 under P-1092: each item is analysed first, then given one recommendation. Times are rough lane estimates, not measured. Cost is tokens and lane time only; no item needs a purchase. "Team" means the partner team's 15 Dec set. Files are cited by their name in `domain/requirements-2026-12-18/00-er-v2-root/`: `00-READ-FIRST_note_2026-12-15.md` (RF), `ENGINE-ARCHITECTURE_v1.2_2026-12-15.md` (EA), `BUILD-PLAN_v1.8_2026-12-15.md` (BP).

### 7.1 Case eligibility check (CR-283)

* **Team now says:** "No eligibility or score on a case (AG07-D49)." The old qualifier engine "now serves only AG-03" (EA v1.2, §2 point 3). AG-7-127 and SA-1B-204 are withdrawn.
* **We built:** CR-283 / capability C6.9 (P-236, P-229). It is a staff-only case check from confirmed facts, answering Qualifies · Can't tell yet · Does not qualify. qa scored it Works on 8 Nov.
* **Options:**
  * (a) **Align:** switch the check off on the case and keep its engine for the AG-03 qualifier. About half a day; small risk; matches the team.
  * (b) **Keep it as our product difference.** No work now. It conflicts with the team's rule each time we hand over, and an eligibility answer is closer to advice. Unconfirmed: no counsel.
  * (c) **Keep it behind a switch, off by default,** shown only in our own demos. About half a day. It keeps two products to explain.
* **Recommendation: (a).** The team removed it on purpose. Our engine is not wasted, because AG-03 still uses it. And a case screen that answers "qualifies" carries legal weight we cannot check without counsel.

### 7.2 Readiness shown as a percentage (CR-292, CR-1174)

* **Team now says:** "Readiness is a state, never a percentage: Not ready, Attention or Ready, with what is blocking it (AG07-D51)." (RF point 2). EA v1.2 adds: "No percentage on any screen."
* **We built:**
  * CR-292 / C7.10: a readiness figure per filing (Works, 9 Nov).
  * CR-1174: the Film 1 recorder checks that scene 10 shows "Not ready" followed by a percentage (merged #7499, 17 Dec).
* **Options:**
  * (a) **Align before the final Film 1 (Sun 20 Dec, P-1088):** the chip shows the three states plus what blocks the filing, and the film check is changed to match. About 1 day, plus a film re-record already planned.
  * (b) **Film with the percentage now, change after.** No delay to the film, but the film shows something the team has ruled out, and the work is done twice.
  * (c) **Show both,** state and percentage. Same effort as (a), and it still breaks "never a percentage".
* **Recommendation: (a).** It is a small change, and the film is the thing people will remember. It should not show a rule the team has just ruled out.

### 7.3 Warnings passed with a reason (CR-291, CR-288)

* **Team now says:** "A red line names the problem and is listed once at Record submission, where one recorded click on **Submit anyway** passes it, with no reason." (RF point 3; SA1B-D218/D219/D230/D231, AG07-D55/D56). EA v1.2 adds: "one click, with no reason box".
* **We built:**
  * CR-288 / C7.6 (P-237, P-238): CRITICAL warnings on Ready to file, passed with a recorded reason (Works, 14 Nov).
  * CR-291 / C7.9 (P-242): the same for fields the expert flags (Works, 9 Nov).
* **Options:**
  * (a) **Align:** red lines listed once at Record submission; one click on Submit anyway, which records who, when and which line; no reason box. About 1–2 days, plus re-proving C7.6 and C7.9.
  * (b) **Align, but keep an optional reason box.** Same effort, a little more audit detail. It breaks the team's "no reason box", and an optional box that is never filled adds nothing.
  * (c) **Keep the required reason.** No work. It conflicts with the team, adds friction on every filing, and every hand-over has to explain the difference.
* **Recommendation: (a).** The click itself is recorded (who, when, which red line), which keeps the audit trail without the extra step. Whether a regulator expects a written reason is a legal point. Unconfirmed: no counsel.

### 7.4 Form editions and barcode forms (CR-585)

* **Team now says:**
  * "The viewer is switched on per edition, by its own trial … A form with barcodes stays with Adobe Reader until our barcodes read back exactly as Adobe's: gate G1, task AC44 (SA1B-D229)." (RF point 11)
  * "After a code release that changes the writer, the engine or the viewer, a machine checks every edition again before firms get the release (SA1B-D234)." (RF point 12)
* **We have:**
  * CR-585 (edition trial and in-browser Validate with barcodes, P-955) was **Dropped** as a duplicate of the AG7109 rows.
  * Of those rows, CR-415 (feasibility) and CR-1239 (feature census of the 18 editions) are Done.
  * CR-452–458 (edit, Check form, Approve & download) are Ready, not built.
  * No row holds the team's G1 barcode read-back gate or the re-check at each release.
* **Options:**
  * (a) **Fold the team's three gates into the rows we already have.** The viewer goes on per edition only after its own trial, written into B170f / AG7109-AD; barcode forms stay with Adobe until G1 passes; and one new row re-checks every edition at each release. About 2–3 days on top of the AG7109 work.
  * (b) **Re-open CR-585 as its own row.** The same work, but counted twice next to AG7109, which is why it was dropped.
  * (c) **Leave it dropped.** No work, but a barcode form could reach IRCC from our writer before its barcodes are proven. That is the costliest failure on this list.
* **Recommendation: (a).** It keeps one home for the work and adds only the two safety gates the team made go-live conditions.

### 7.5 Where client documents may go to AI (CR-846, CR-847)

* **Team now says:** "AI opens a client's document only in Canada, or not at all (SA1B-D240). An identity document goes to a specialised reader, never to a large language model, and staff confirm each value (SA1B-D197, SA1B-D216). Every other file goes to a model hosted in Canada; while none is in place, staff do the step by hand." (RF point 7)
  * EA v1.2 §9 names the reader candidates: Microsoft's ID reader in Canada Central, a reader on our own Canadian servers, or Studio's local Tesseract reader (no AI, no network).
* **We have:**
  * CR-846 and CR-847 are founder steps still open (AIW-D255; launch condition C26 Not started).
  * Document reading (C6.5) and AI review (C7.5) are Works (R1.99). A model change means re-proving both.
* **Options:**
  * (a) **Align:** Canada only. Identity documents go to a specialised reader, and staff confirm each value. Other files go to a model hosted in Canada, done by hand until one is in place. About 2–4 days to choose and wire the reader (the team's task AE1 tests and prices one), plus re-proving C6.5 and C7.5.
  * (b) **Canada or US, with the firm's consent.** Faster, with more models to choose from. It conflicts with the team's ruling and carries privacy-law risk. Unconfirmed: no counsel.
  * (c) **No AI on client documents at launch.** No work, but we lose a feature that already Works.
* **Recommendation: (a).** It matches the team, is the safer privacy position, and keeps the feature; staff do it by hand until the Canadian model is ready.

### 7.6 Google app verification (CR-735; also CR-1201, CR-636)

* **Team now says:**
  * "Long external approvals: Google verification (at least 10 weeks before launch) and CASA, Microsoft publisher verification …" (BP v1.8, risks).
  * AG-10 v2.9 (card AG-10-67, rule 6): before approval, pilot firms may use "Continue with Google" "within Google's allowance of 100 users for an unverified app", and see Google's warning screen.
* **We have:**
  * CR-735 is a founder step: submit Google (CASA) and Microsoft verification. Its ETA of 14 Dec has passed; the preparation is merged (#5914, #5913), but there is no evidence of a submission.
  * CR-1201 is not shaped.
  * CR-636 was Dropped as a duplicate.
* **Options:**
  * (a) **Submit by about 20 Dec 2026.** That is 10 weeks before the register's 28 Feb 2027 launch. The founder's Google and Microsoft account steps are needed. No build cost; the review time is Google's.
  * (b) **Launch with the 100-user pilot allowance** and submit later. Fine for one or two design-partner firms, but every user sees Google's warning screen, and real firms are capped at 100 users.
  * (c) **Move Google sign-in and Gmail after launch.** Saves the deadline, but drops a Release 1 item the team just added.
* **Recommendation: (a), with (b) as the fallback if Google's review runs late.** This is the only item on this list with an outside clock: every day of delay comes straight off the launch margin. CR-636 should point to CR-735 rather than stay Dropped.
