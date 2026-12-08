# AG-08 Smart Questionnaire — retired: where did it go?

> 2026-11-07 · Product owner: the product owner · Replaces `AG-08-smart-questionnaire_v1.15_2026-10-27.md`, now in `_archive/`. Nothing here is a build instruction. Build from the new homes below.

## Why AG-08 is retired

The product owner decided on 7 Nov 2026 to retire AG-08 as a separate epic (**QD-2**, "Retire AG-08"; decision log `FINAL-SuperAdmin-FR/TEMPLATE-MAP-working_2026-10-10.md`, section "Questionnaire and case data — decisions"). Its work now has four homes:

| Part | New home |
|---|---|
| The case officer's work: the Questionnaire tab, status per person per filing, "To review", sending and sending back, case data | **AG-07**, new Chapter 13 "Questionnaire tab and case data" (cards AG-7-113 – AG-7-123; Chapter 5 cards AG-7-124 – AG-7-126 for QD-4), in `AG-07-case-core-and-delivery_v3.13_2026-11-07.md` |
| The client's fill screens: family link, tabs, "Still true?", "Still needed", "Review & sign" | **CP-01** v0.13 (`FINAL-ClientPortal-FR/CP-01-client-portal-app_v0.13_2026-11-07.md`) |
| What is asked, each fact's scope, conditions, re-confirmation, document reading and "Confirm & use" | **SA-01B** v2.3 (`FINAL-SuperAdmin-FR/SA-01B-content-pack-configurator_v2.3_2026-11-05.md`), unchanged |
| Pre-case questionnaire (PQR) · employer questionnaire | **AG-02** (SA1B-D87) · **AG-17** (AG17-D67), unchanged |

Related decisions of the same review: **QD-1** (each fact kept once, in its right place; one family link per case), **QD-3** (officer's "To review" list), **QD-4** (forms: live values, safe path to the real PDF), **QD-5** ("Still needed" and "Review & sign").

## Every AG-08 requirement and card → new home

AG-07 card IDs refer to AG-07 v3.13; its own map of AG-08 is Part D, section D7 2.10. A requirement marked "(+ card)" had a build card; the card moves with it.

| AG-08 ID | What it said (short) | New home | Reason / decision |
|---|---|---|---|
| AG-8-1 | Firm builds a questionnaire as config | Dropped | Withdrawn 25 Oct (W-17). Authoring is ExpatReady pack content: SA-01B SA-1B-1, SA-1B-7, SA-1B-13; SA-01 pack versions |
| AG-8-2 | Builder field types and validation | Dropped | Withdrawn (W-17). Field types and validation: SA-01B SA-1B-1; no upload field type |
| AG-8-3 | Draft, publish, freeze versions | Dropped | Withdrawn (W-17). Pack versions: SA-01 SA-1-45 – SA-1-50; SA-01B SA-1B-274 |
| AG-8-4 | Builder live preview | Dropped | Withdrawn (W-17). Preview: SA-01B SA-1B-62 |
| AG-8-5 | Condition rules; earlier questions only; one-pass engine | SA-01B SA-1B-111, SA-1B-194 (pack rule) · CP-01 CP-1-109 (run-time) | QD-2: what is asked stays SA-01B; the client wizard is CP-01 |
| AG-8-6 | Conditions live in the wizard and re-checked on the server | CP-01 CP-1-109 | QD-2 (client fill screens) |
| AG-8-7 | Rule-graph check at publish | Dropped | Withdrawn (W-17). Publish check: SA-01B SA-1B-111 |
| AG-8-8 | Hidden question not required, not used, answer kept | CP-01 CP-1-109 | QD-2 |
| AG-8-9 | Inherit and clone pack defaults | Dropped | Withdrawn 24 Oct (F4; W-17, SA1B-X3) |
| AG-8-10 | Pick firm override else pack default | Dropped | Withdrawn (F4; W-17) |
| AG-8-11 | Notify when a forked default changes | Dropped | Withdrawn (F4; W-17): nothing is forked |
| AG-8-12 | Assign a questionnaire, pin version, create the link | AG-07 AG-7-113 · CP-01 CP-1-103 (the family link) | QD-1: the case opening (or an added filing) works out each person's questions and sends one family link per case; QD-2 |
| AG-8-13 | Localised invitation; no notification; no Cc | AG-07 AG-7-114 · sending rules AG-12 (Automatic messages) and AG-10 (AG-10-89, no Cc) | QD-2; CC-8 unchanged |
| AG-8-14 | Resend, extend, regenerate; reminder carries a refreshed link | AG-07 AG-7-114 for the staff actions · CP-01 CP-1-110 for the refreshed link | QD-2; AG16-92 |
| AG-8-15 | Client wizard: steps, progress, autosave, review, submit | CP-01 CP-1-45 | QD-2 |
| AG-8-16 | Per-locale, switchable, WCAG 2.1 AA, mobile-first | CP-01 CP-1-49, CP-1-88 | QD-2 |
| AG-8-17 | Server validates every answer | CP-01 CP-1-46, CP-1-110 | QD-2 |
| AG-8-18 | Document items in the questionnaire; inline upload; password prompt; phone scan | CP-01 CP-1-45, CP-1-108 · SA-01B SA-1B-57, SA-1B-58 (see AG-09 AG-9-69, AG-19 AG-19-19; CP-1-97, CP-1-41) | QD-2; corrected 7 Nov (QD-21 A5) |
| AG-8-19 | Document item status; reject with reason; per-case extra request | AG-09 (document statuses, AG07-D1; reject AG-9-10) · CP-01 CP-1-40 · per-case request SA1B-X18 | Single home (AG16-11): document status was already AG-09's |
| AG-8-20 | Reuse an existing valid document | AG-07 AG-7-20 | Single home (AG16-11); confirmed 7 Nov (QD-21 A5) |
| AG-8-21 | Each question bound; answers written to the profile | AG-07 AG-7-116 rule 3 · SA-01B SA-1B-130, SA-1B-260 | QD-1: answers are kept once per scope (Person, Household, Filing, Organisation); no case-level copies, no sync jobs |
| AG-8-22 | Qualifier and forms read the profile, not the response | AG-07 AG-7-22 rule 2, AG-7-124 · SA-01B SA-1B-261 | QD-1, QD-4. Dropping the automatic re-score rests on SA1B-D140(e); corrected 7 Nov (QD-21 A5) |
| AG-8-23 | Never overwrite a verified value silently; raise a conflict | SA-01B SA-1B-264 | Conflicts never resolve silently. AG-08's "verified beats unverified by default" is replaced by SA-1B-261 field 12 and not carried; corrected 7 Nov (QD-21 A5) |
| AG-8-24 | Field-level provenance on every fact | SA-01B SA-1B-260 | QD-1 |
| AG-8-25 | Source values incl. "entered by staff on the client's behalf", Reader, import | SA-01B SA-1B-260, SA-1B-261 · CP-01 CP-1-51 (client view) · AG-07 AG-7-118 for the staff view | QD-1, QD-2 |
| AG-8-26 | Mark a fact verified against a document | SA-01B SA-1B-263 ("Confirm & use") · AG-07 AG-7-117 | QD-3 (one click per document; SA1B-D107) |
| AG-8-27 | Must-verify facts in filing readiness; CRITICAL, passable with a reason | AG-07 AG-7-26 rule 3 · SA-01B SA-1B-261 rule 7 (see AG-7-60 rule 4, AG-7-117) | SA1B-D107; corrected 7 Nov (QD-21 A5) |
| AG-8-28 *(+ card)* | Family members become person records; client picks by name; "Possible duplicate?" | AG-07 AG-7-116 rule 6 for record creation and the staff decision (checks run by AG-07 AG-7-107 rule 14) · CP-01 CP-1-113 for the client's pick | QD-2; X-2, AG07-D20(h), DUP-9 unchanged |
| AG-8-29 | Shared family facts declared once | SA-01B SA-1B-130 (Household scope), SA-1B-75 rule 1 · CP-01 CP-1-106 | QD-1 |
| AG-8-30 | Flag cross-applicant contradictions | AG-07 AG-7-117 "To review" | QD-3 |
| AG-8-31 | Response stamped with the pinned version | AG-07 AG-7-113 rules 2, 6 · AG-07 AG-7-56 · SA-01B Chapter 8 | QD-2 |
| AG-8-32 | Lock on submit; request full or targeted changes | AG-07 AG-7-115, AG-7-119 for sending back · CP-01 CP-1-47, CP-1-48 | QD-2 |
| AG-8-33 | `sqr.submitted`; completeness over live conditions; person-keyed "answers updated" event | AG-07 AG-7-115 rule 9 and field 9 · CP-01 CP-1-47 (completeness) | QD-2. Re-score on submit dropped (SA1B-D87). Event shape still open (AG02-P63; AG-07 D9 Q150) |
| AG-8-34 | AG-08 raises no staff notifications | AG-07 AG-7-115 rule 9 (see AG-7-39) | AG07-D6; corrected 7 Nov (QD-21 A5) |
| AG-8-35 | Audit assign, verify, lock, unlock, export | AG-07 AG-7-113 – AG-7-123 (fields 9 and 10 of each card), C5.3 · SA-11 | QD-2 |
| AG-8-36 | Public endpoint hardening: rate limits, caps, bot mitigation, valid link | CP-01 CP-1-110 | QD-2 |
| AG-8-37 | Personal data never masked; never logged; not in message content | AG-07 AG-7-113 – AG-7-123 (fields 9 and 10), C5.3, C5.6 rule 6 · CP-01 §11 PII line · rule AG7-D10 | QD-2; AG7-D10 unchanged |
| AG-8-38 | Questionnaire saves to a person or an organisation | AG-07 AG-7-122 rules 1, 3 (see SA-01B SA-1B-112, SA-1B-130) | QD-2, AG17-D67; corrected 7 Nov (QD-21 A5) |
| AG-8-39 | Organisation answers persist; confirm or update on the next file | AG-07 AG-7-122 rule 4 (see CP-01 CP-1-52) | QD-2, AG17-D67; corrected 7 Nov (QD-21 A5) |
| AG-8-40 | Case-bound questionnaire uses the case's pinned pack version | AG-07 AG-7-56 (existing) | Single home (AG16-11) |
| AG-8-41 | Reader proposes values from identity documents | SA-01B SA-1B-34, SA-1B-263 · AG-09 (AG-9-42 – AG-9-46) | Single home; SA1B-D89 |
| AG-8-42 | Checker flags typed-vs-document mismatches as warnings | AG-07 AG-7-61 (see SA-01B SA-1B-264, AG-7-117) | Corrected 7 Nov (QD-21 A5) |
| AG-8-43 | Imported answers unverified; quiet ("Not started") records get no automation | AG-07 AG-7-63 rule 3 · SA-01B SA-1B-267 | AG-18 owns the quiet state (AG18-D9, AG18-D10); corrected 7 Nov (QD-21 A5) |
| AG-8-44 | Approving a Reader value is the verification | SA-01B SA-1B-263 · AG-09 | QD-3; SA1B-D107 |
| AG-8-45 | Manual equivalent for every Reader and Checker path | SA-01B SA-1B-263 (AI-off path), SA-1B-262 (AI off) | SA1B-D107 |
| AG-8-46 | "Verify imported values" per client | AG-07 AG-7-117 | "Verify imported values" belongs to AG-07's To-review list (QD-21 A5; QD-3, SA1B-D107) |
| AG-8-47 | Invitation and reminders on the preferred channel; WhatsApp template; email fallback | AG-07 AG-7-114 rule 5 (see AG-10, AG-12) | Corrected 7 Nov (QD-21 A5) |
| AG-8-48 | Pointer: forms read the UCI from the person's answer | AG-07 AG-7-95 (existing) | Was already a pointer |
| AG-8-49 *(+ card)* | Questionnaire per filing, on that filing's rules version | AG-07 AG-7-113 · AG-07 AG-7-45, AG-7-56 | QD-1 (questions worked out per filing), QD-2 |
| AG-8-50 | Pointer: who sees family members' answers; "Keep private" tick | AG-07 AG-7-107 (tick on the applicant list) · CP-01 CP-1-50, CP-1-104 (what the client sees) | X-2 (4), AG07-D20(m), AG07-D23, SA1B-D83 |
| AG-8-51 *(+ card)* | "Anyone you'd like us to copy?" question writes `CaseCopy` rows | AG-07 AG-7-123 for writing the rows (`CaseCopy` home AG-7-97) · CP-01 CP-1-112 (client screen) · field SA-01B SA-1B-107, SA-1B-108 | QD-2; CC-7, CC-8 unchanged |

**Count:** 51 IDs, each listed once. By first home (the first entry in the "New home" column): AG-07 Chapter 13 cards (AG-7-113 – AG-7-123): 18 · other AG-07 cards: 8 · SA-01B: 9 · CP-01: 7 · AG-09: 1 · dropped: 8 (all withdrawn before QD-2, by W-17 or F4). Counting every home named in a row: AG-07 in 28 rows, CP-01 in 20, SA-01B in 18. Homes corrected 7 Nov after the independent audit (QD-21 A5).

## Business rules (BR-1 – BR-23)

| AG-08 rule | New home | Reason |
|---|---|---|
| BR-1 Single source | SA-01B SA-1B-260 · AG-07 Ch 13 | QD-1 |
| BR-2 Every question bound | SA-01B SA-1B-1, SA-1B-130 rule 7 | QD-1 |
| BR-3 Pack-driven, country-scoped | SA-01 · SA-01B | W-17 |
| BR-4 Version immutability and pinning | SA-01B SA-1B-274 · AG-07 AG-7-56 | Single home |
| BR-5 Conditions both sides | CP-01 CP-1-109 · SA-01B SA-1B-111 | QD-2 |
| BR-6 Server validation | CP-01 CP-1-46 | QD-2 |
| BR-7 Provenance always | SA-01B SA-1B-260 | QD-1 |
| BR-8 Verified beats unverified | SA-01B SA-1B-264 | QD-3 |
| BR-9 Filing gate (CRITICAL) | SA-01B BR-39 · AG-07 AG-7-26 rule 3 | SA1B-D107 |
| BR-10 Shared family facts once | SA-01B SA-1B-130, SA-1B-75 · CP-01 CP-1-106 | QD-1 |
| BR-11 Cross-applicant consistency | AG-07 AG-7-117 | QD-3 |
| BR-12 Locale and English fallback | CP-01 CP-1-49 | QD-2 |
| BR-13 Link security and expiry | CP-01 CP-1-110 | QD-2 |
| BR-14 Lock and targeted re-open | AG-07 AG-7-115, AG-7-119 · CP-01 CP-1-47, CP-1-48 | QD-2 |
| BR-15 No-guarantee posture | CP-01 CP-BR-9 · SA-01B (SA1B-D126, assessment wording) | Single home |
| BR-16 Tenant isolation | AG-07 C5.6 rule 5 · CP-01 CP-1-110 | QD-2 |
| BR-17 Personal data handling | AG-07 C5.3, C5.6 rule 6 · AG7-D10 | QD-2 |
| BR-18 Submission completeness; partial submit | CP-01 CP-1-47 (submit with gaps, QD-9) | QD-2, QD-9 |
| BR-19 Profile target per questionnaire | SA-01B SA-1B-112 | QD-2 |
| BR-20 Organisation answers confirmed, not re-asked | AG-17 (AG17-D67) · CP-01 CP-1-52 | QD-2 |
| BR-21 Pinning per case | AG-07 AG-7-56 | Single home |
| BR-22 Imported unverified; approved Reader value verified | SA-01B SA-1B-263, SA-1B-267, BR-39 | SA1B-D107 |
| BR-23 Checker findings are warnings | SA-01B SA-1B-264 · AG-07 AG-7-117 | QD-3 |

## Other sections of AG-08

| AG-08 section | New home |
|---|---|
| §3.0 – §3.12 functional design | Follows the requirements above: client screens CP-01 §3.6; officer side AG-07 Ch 13; content SA-01B |
| §6 assignment / response states | AG-07 AG-7-115; client labels CP-01 §6.B |
| §7 entities (`QuestionnaireAssignment`, `QuestionnaireResponse`, `Answer`, `AnswerProvenance`) | AG-07 AG-7-113 (assignment), AG-7-115 (response status), AG-7-121 (review-and-sign record); SA-01B SA-1B-260 and `FactProposal` (SA-1B-263) for facts and sources; definitions are read from the pack (SA-01B) |
| §8 user stories US-1 – US-12 | Move with their requirements; US-1 was withdrawn (W-17) |
| §9 edge cases | Move with their requirements; client ones are in CP-01 §9 |
| §10 permissions (`agent/sqr:assign`, `view`, `verify`, `request-changes`, `document-manage`, `export`) | AG-07 C4.3, C4.4 (key names unchanged; catalogue SA-06). `build`, `publish`, `template-customise`, `reveal-pii`, `pii:export-unmasked` stay withdrawn |
| §11 scalability, security, performance | AG-07 C5.3, C5.4, C5.6; client budgets and link hardening CP-01 CP-1-92, CP-1-110 |
| §12 reference note (code today) | AG-07 C6 "What is built today" (controller to check). Not found in AG-07 v3.13, must not be lost: the PII-logging defect (`getDocumentsRequired` runs `console.log(JSON.stringify(caseData))`), the save endpoint that accepts `Record<string, any>`, no rate limiting on the public endpoints, firm-side endpoints with no permission guard |

## AG-08 open questions (§13): where each now sits

| AG-08 question | Status now | Where |
|---|---|---|
| AG02-P63 — shape of the person-keyed "answers updated" event | Open | AG-07 D9 Q150; owner backend lead; AG-02 consumes it |
| AG02-P64 — pre-retainer questionnaire: person or lead; Release 1 | Answered in part | AG-02 (SA1B-D87, SA1B-D108): staff send the PQR to a prospect after vetting, never a link to a lead; its answers do not pre-fill the questionnaire |
| 1 Single-source mapping ships in Release 1 ("proposed: locked") | Superseded | QD-1 (facts kept once per scope) |
| 2 One pathway fully wired for the demo ("proposed: locked") | Open, never confirmed | Not carried by AG-07 v3.13 (controller to place); owner the product owner. A build-order note, not a requirement |
| 3 Bilingual EN/FR at demo time | Closed 25 Oct | AG16-88, SA1-D2; CP-01 CP-1-49 |
| 4 Targeted re-open over full unlock ("proposed: locked") | Specified: targeted send-back is the default | AG-07 AG-7-119; CP-01 CP-1-48 |
| 5 Versioning and pinning in Release 1 | Closed | W-17; SA-01 pack versions; AG-07 AG-7-56 |
| 6 Filing-gate strictness | Closed (AG17-D17, D25) | AG-07 AG-7-26, AG-7-28 |
| 7 Prospect-stage questionnaire scope | Closed | SA1B-D87, SA1B-D108; AG-02, SA-01B SA-1B-201, SA-1B-202 |
| 8 Spouse privacy model | Closed 18 Oct (X-2) | AG-07 AG-7-107; CP-01 CP-1-50, CP-1-104 |
| 9 Partial submit default | Closed 7 Nov (QD-9): submit with gaps, no firm setting | CP-01 CP-1-47, CP-1-114 |
| 10 Document verification depth | Closed (AG11-D4, AG11-D10) | SA-01B SA-1B-263; SA1B-D107 |
| 11 Reader and Checker tuning; provider and region | Open | SA-01B Chapter 9 open questions 2 and 6 (SA-1B-34, SA-1B-268); corrected 7 Nov (QD-21 A5) |
| 12 Already-answered questions on a second filing | Closed by QD-1 | Person facts reused with "Still true?" (SA-01B SA-1B-132, SA-1B-266); Filing facts asked again (SA-1B-130 rule 3); CP-01 CP-1-107 |
| 13 Who sets "Keep private" | Closed (AG07-D20(m)) | AG-07 AG-7-107 |
| 14 Family on different programmes: shared facts asked once | Closed by QD-1 | Household scope (SA-01B SA-1B-130, SA-1B-75 rule 1); CP-01 CP-1-106 |
| 15 "Possible duplicate?" test | Closed (DUP-8, DUP-9) | AG-02 AG-2-14; AG-07 AG-7-107 |
| 16 A child's answers and the tick | Closed (AG07-D23) | AG-07 AG-7-107; CP-01 CP-1-50 |
| 17 Status dates each person holds (expiry watch) | Answered in part | SA-01B SA-1B-104 (see SA-1B-157, AG-11 Minder); the document list is confirmed by the Immigration-SME; corrected 7 Nov (QD-21 A5) |
| 18 Where the copy question lives | Closed 24 Oct (option A) | SA-01B SA-1B-107, SA-1B-108, SA-1B-110 |
| 19 Copy entry matching several people | Closed 24 Oct (F2) | AG-07 AG-7-123 |
| 20 Removing someone in a re-submitted answer | Closed 24 Oct (F3, G6) | AG-07 AG-7-123; AG-07 AG-7-97 |
| 21 Question-order check for conditions | Closed 25 Oct | SA-01B SA-1B-111 |
| 22 Unbound questions and coverage indicator | Closed 25 Oct | SA-01B SA-1B-1 |
| 23 Where the must-verify flag lives | Closed 25 Oct (option B) | SA-01B SA-1B-1, SA1B-D42 |
| 24 Stored shape of a resolved definition | Closed 25 Oct | SA1B-D25 ("no clones"); SA-01B SA-1B-112 |
| 25 Missing-translation fallback | Closed 25 Oct | CP-01 CP-1-49 |
| Named deferral: SMS invitations and reminders | Stays Release 2 | AG-10 / AG-12 |
| Named deferral: packs for countries beyond Canada | Stays Release 2 | SA-01 |
| Immigration-SME items (question set per pathway, bindings, must-verify facts, FR-CA consent and disclaimer wording, dependant rules) | Open with the SME | SA-01B pack content (Immigration-SME; founder final) |
