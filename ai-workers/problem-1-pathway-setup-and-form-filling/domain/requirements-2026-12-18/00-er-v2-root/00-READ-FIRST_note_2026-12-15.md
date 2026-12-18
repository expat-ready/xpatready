# ExpatReady Release 1 — note for the team (12 to 15 Dec 2026)

15 Dec 2026 · guide v1.2.55 · build plan v1.8 · engine architecture v1.2. **Everything in this folder replaces the 12 Dec files.** You need only this note: section 5 repeats what still holds from the last one.

**Caution: the guide is older than the requirements.** It was built on 11 Dec, before every ruling in section 2. Where it differs, follow the epics, your packet and the task list. If a card and the decision log disagree, the newest decision in the log wins (`FINAL-SuperAdmin-FR/TEMPLATE-MAP-working_2026-10-10.md`).

## 1. Read first

- **Questionnaires, document reading or government forms:** read `ENGINE-ARCHITECTURE_v1.2_2026-12-15.md` (folder root) first. It shows the engine as ten modules and what each one owns (BUILD-61). Then open your packet.
- **Anything else:** open your packet. If your epic has no packet, build from the epic's cards.
- **Packets (mini-epics)** for AG-02, AG-07 and AG-09 are in `FINAL-Agent-FR/MINI-EPICS/`, one folder per epic. Those for SA-01B are in `FINAL-SuperAdmin-FR/MINI-EPICS/SA-01B-mini-epics/`. The ones for AG-09 (7) and SA-01B (10) are new. `INDEX.md` gives each packet's round, version and status; the `README.md` beside it still names old versions and folders.
- **Read your packet in full.** Its "What changed" block lists only the last change, and the AG-07, AG-09 and SA-01B packets changed several times on 14 and 15 Dec.
- **A point marked Open is not yours to decide.** Leave that part, build the rest, and ask the owner it names.

## 2. Rules that changed

These change the most screens. The log has every ruling, from its heading "Staff menu direction" to the end.

1. **A case prepares a file. It does not judge it.** It has no eligibility check and no score (AG07-D49; cards AG-7-127 and SA-1B-204 are withdrawn). It reads only two government figures: the fee amount, and how long a document type stays valid (SA1B-D228, AG17-D94). It shows no IRCC processing times (SA1B-D223).
2. **Readiness is a state, never a percentage:** Not ready, Attention or Ready, with what is blocking it (AG07-D51). The levels read Must fix, Should fix, Minor and Note (AG07-D54).
3. **Red lines replace most critical warnings.** A red line names the problem and is listed once at Record submission, where one recorded click on **Submit anyway** passes it, with no reason. Most of them also turn the filing to Attention. *Example:* "Client B: work history gap 4 Mar – 9 Aug 2021". Client C clicks **Ask client** or **Submit anyway**. AG-07 card AG-7-31, rule 4a, lists every red line; rule BR-30 says which ones count for Attention (SA1B-D218, SA1B-D219, SA1B-D230, SA1B-D231, AG07-D55, AG07-D56, AG07-D57, AG07-D59).
4. **Use newer rules is one Confirm, with no reason.** It moves the whole filing and its forms (SA1B-D205, SA1B-D211, AG07-D50). **Prepare anyway?** is one click too (AG07-D53). Of the version warnings, only the one about a version that ExpatReady withdrew still asks for a reason (SA-1B-257). Every other critical warning is passed with a reason, as before (AG-7-28, BR-19).
5. **The questions follow the forms.** Each fact that a filing's forms read is asked once per person in a case, in its one home section. A question about the household is asked once per household, and a question about a filing once per filing (SA1B-D186, SA1B-D187, SA1B-D189, SA1B-D212).
6. **A staff edit, or Confirm & use, keeps the client's All correct** (AG07-D46, AG07-D48). A form that read the old value can still show its own red line.
7. **AI opens a client's document only in Canada, or not at all** (SA1B-D240). An identity document goes to a specialised reader, never to a large language model, and staff confirm each value (SA1B-D197, SA1B-D216). Every other file goes to a model hosted in Canada; while none is in place, staff do the step by hand. Steps on text only, such as sorting an email, may run in the US. Task AE1: test and price a reader and a model, then bring the results to the product owner. The same task changes what a new AI provider does today: no firm's AI may stop (AG16-20 (4)).
8. **You build the form writer and the form viewer.** The XFA engine is a finished proof of concept; reuse its code where it suits you (BUILD-62, BUILD-63). Nothing waits for a hand-off, so AG07-ME4 is Ready. It starts once SA1B-ME3 is merged to `dev`, although both show round 4 (build plan §5, Stage 3). Its code will be at the tag `poc/xfa-engine-2026-10-20` in the backend repo, to read and never to merge; on 15 Dec the tag is not there yet (BUILD-64).
9. **Who builds what (BUILD-65).** SA1B-ME3 builds the server writer, the engine parts it needs and the barcode read-back. AG07-ME4 calls them and builds the viewer on the same engine (cards AG-7-109, AG-7-125, AG-7-126, SA-1B-171 and SA-1B-174). The SA1B-ME3 developer reviews every change to that engine; the backend lead decides how. Package CF4 is still sized M, a size set before this work was added: check it before you plan.
10. **The copy test is the launch test of every form edition.** It runs every test family that has a signed answer key, and a person opens each family's copy in Adobe Reader once. Firms get the edition only after it passes (SA1B-D195, SA1B-D210, SA1B-D235). A family added later is tested first, on its own (SA1B-D236). A form that has no box map at all may be published blank, with a warning: staff fill it by hand and upload it (task V15). Its first box map, and every new edition of a mapped form, needs the copy test (SA1B-D241, task AC24).
11. **The viewer is switched on per edition, by its own trial** (SA1B-D195, SA1B-D233). A form in the viewer has one PDF, the one its approval there makes; the server writer makes the PDF of every other form. A form with barcodes stays with Adobe Reader until our barcodes read back exactly as Adobe's: gate G1, task AC44 (SA1B-D229).
12. **After a code release** that changes the writer, the engine or the viewer, a machine checks every edition again before firms get the release. A person opens only a copy that changed (SA1B-D234).
13. **A form waiting for approval refreshes itself** when a value changes, and the approver sees what changed (AG07-D57, AG07-D58). An approved or signed viewer form keeps its approval and shows "Out of date · … · Update form"; the client is not asked to sign it while that line shows. A filed form never changes (AG07-D59).
14. **LMIA files:** the refusal-area and cap checks leave the file. Staff choose the stream and type the prevailing wage; an offered wage below it is a red line (SA1B-D228, AG17-D94). The ads are steps with their dates and proof. There is no advertising clock, no submission date worked out from the ads and no check of their length (AG17-D95; cards AG-17-24 and AG-17-38 are withdrawn). Bill to never offers a worker named on the file (AG17-D96, task AE3).
15. **Government rules are content, not code.** What a government body requires lives in the pack, so a change there needs no release (X-12). Nobody who edited a pack draft may approve it (SA1B-D184).
16. **Studio is a reference only.** Where Studio (`xpatready`) does something else than the epic, build what the epic says, and QA tests against the epic. Earlier build plans called Studio the test oracle; that no longer holds (BUILD-32, narrowed; BUILD-62).
17. **An old form edition with no last date from IRCC** is red from the day IRCC publishes the new one. The quiet grey line is only for an edition whose last date IRCC has given (SA1B-D237, task AC35). That one date may be added later, to an edition that is already published (SA1B-D241, task AF3).
18. **When a temporary status ends** and no extension was submitted in time, staff see a suggested "Restoration" date, 90 days on, to confirm, change or dismiss. Nothing about it goes to the client, before or after. With an extension in time, the status line reads "Maintained status since <date>". In time means submitted before midnight UTC on the day the status ends. The case officer gets one item in Needs you on the day the date is first suggested (AG07-D60, AG07-D61, task AE2).
19. **A box for the date of a signature stays empty** on every form, sheet and portal page; the person writes the date when signing (SA1B-D238, task AC9).
20. **Small points, answered as one list on 15 Dec** (task section AF; CP1-D33, AG03-D13, AG09-D24, AG07-D61, SA1B-D241, SA1B-D242, AG17-D97, AG01-34). Those that change a screen most: a client's Assessment tab shows the locked result and has no button (AF1) · an answer longer than its box leaves that one box empty with a warning, and is never cut (AF2) · an answer that hides a question takes with it what depended on that question (AF5) · **Use newer rules** also moves an approved or signed form that has a newer edition; it needs approval and signature again (AC25) · one warning comes first on every button that changes a signed form (AD6) · Review & sign goes out also when the portal is switched off for a case, and its link opens only that · the $230 employer fee is never billed to the worker (AF7).

## 3. Do now: the task list

All code work is in `FINAL-SuperAdmin-FR/DEV-TASKS_2026-10-12.md`; each row names its decision, its card and the file. **New:** row AA0, and sections AB (rulings of 12 Dec), AC (13 Dec), AD (14 Dec), AE (the product owner's answers of 13 Dec), AF (the small points of 15 Dec) and AG (what the case tables still miss). **Changed:** H2, H13, M3, M5, O1, V1, V8, V9, V14, V15, V16, V19, V20, W60, AA1, AA2, AA6, AA9. H1, R2 and R9 only say now that the case tables are built. **Closed:** H6, P15, Q14. Sections T to Z are unchanged, except V1, V8, V9, V14, V15, V16, V19, V20 and W60. Throw away older copies of the file.

**Start where today's code does the opposite of the card:**

| Row | Today | It must be |
|---|---|---|
| AA0 (first of all) | An answer is saved without a check against its field | Checked before it is saved. Custom fields and forms build on this. Its smaller checks are in §7.2 and §7.3 of the field standard: ask the product owner for them |
| AB11 | Only the creator and the submitter of a pack draft are refused as its approver | Everyone who edited it is refused |
| AC35, AC37, AC41 | An old form edition or an expired document raises a critical warning | A red line, and the filing shows Attention |
| AC36 | A readiness check still tests programme eligibility | Switched off |
| AC42 | A staff correction stays on one form | It becomes the person's answer; "This form only" is the exception |
| AC43 | The client portal refuses a HEIC photo dragged in on a Mac | Accepted |
| AC25 | **Use newer rules** fails when a form of the filing is approved or signed | A form that has a newer edition moves; its approval and signature are cleared and its old copy is kept. The others stay as they are |
| AD1 | A form waiting for approval goes back to review when a value changes | It refreshes itself and keeps waiting |
| AD7 | One unchecked answer leaves its box blank and the form unfinished | A typed answer fills its box at once. Read AC42 and AC4 (a) first, and build its conflict rule with it: a later client answer never replaces a Verified value |
| AE1 (f) | A new version of the AI terms stops AI in every firm until its Owner accepts it | The Owner is emailed before the change; AI keeps running, and nothing is accepted again |
| AF1 | On a client's Assessment tab, staff pick a programme, capture answers and run an assessment | It shows the locked result and has no button. Do it after M1 and M2 |
| AF2 | One answer that is longer than its box makes the whole form fail | That box stays empty with a warning; the rest of the form is written |
| AF5 | A question that an answer hides still counts in later conditions, with its old answer or as "missing" | It counts as "does not hold", also behind a "not" |
| AG1 | Record submission saves which forms were filed, but not which documents | One row per document too. Until then a document that went into a submission can be deleted like any other. Which documents count as sent: wait for the product owner's answer |
| AG4 | The authority and the channel of a submission are free text | They come from the application's programme row |

- **Small screen changes, not built yet (rulings of 13 Dec):** no percentage (AC41) · no reason box on **Use newer rules** (AC45) · no rules version in the case header (AC46) · plain level words (AC47) · one tick "Not in English or French" instead of a language (AC48) · *(15 Dec)* the street of the firm and of each office in three boxes (AA2 (e)).
- **Frontend:** in the mock, verifying a fact marks every form that reads it stale, and a stale form cannot be sent or approved (`src/features/case-management/case-store-forms.ts:223`, `:290`; `case-store-approval.ts:128`, at `4d211f37`). Replace both. A waiting form refreshes itself and can be approved (AD1); an approved form shows the backend's red line (AD6). "Changed after sending" names who and when for each box, not once for the whole list (AG07-D58).
- **Before you add any database check, count the rows that would fail.** Tell the product owner if there are any.

## 4. Open: do not build yet

- **From the engine review:** a form that validates only after its signers type their names, such as IMM 1344 (SA-01B Chapter 4, question 20) · the name of the program in the last barcode (question 21) · restoration: where the pack holds the 90 days, which filing and stage the date belongs to, and the person's other cases (AG-07 section D9, questions 158 (b) and 161; backend lead) · where a typed value of a document is kept (question 162) · what closes an approved LMIA file (AG-17 section 13, item 12) · the screen where the content team starts a viewer trial (AG-7-109 rule 27) · a client who changes an address after staff confirmed the old one (CP-01 Q44) · government forms that do not open on a phone (CP-01 Q46) · the download link of a long assessment (AG-03 section D3, question 6) · who in a firm may see the client's answers inside the form viewer (AG-7-109, Access) · where the end date of an approved LMIA comes from: typed from ESDC's letter, or worked out from a table (AG-17-40, SA-1B-286) · what a confirmed value shows when its document is deleted · whether the viewer marks an answer that the client says is wrong · what **Clear Form** erases in the viewer (AG-07 section D9, question 130) · whether the worker's trust money may pay the employer's $230 fee (AG-17 section 13, item 13) · which address goes on IMM 5476 when the firm has a second office (SA-01B Chapter 6, question 13) · a lead that staff type by hand with a phone number that cannot be read (tasks AA0 and Y1 differ) · which documents count as sent when a submission is recorded (task AG1).
- **AG-07's technical questions (section D9).** Thirty-one were closed on 15 Dec: twenty-five because your code already answers them (each names the file or the commit), five by a ruling and one by its card (task AG4). Twelve are open: 69, 82, 89, 92, 130, 132, 146, 149, 150, 158, 161 and 162. Ten belong to the backend lead and 82 to the immigration expert; 130 (what **Clear Form** erases) waits for the product owner. Get the answer before you build the cards that a question names.
- **Design first:** the reference and checker area for government figures (AC40) and the new staff main menu (X-11).
- **Custom fields, before F6 starts** (AG-16 §13 item 35). **Google and Microsoft sign-in, before L1 builds it** (item 36).
- **Not ruled:** SA-04 question 13 (does a discount use basis points) · the package of AG-2-100 (Temperature) · where money held on a plain person shows · whether an Admin may give the Case Officer role, which holds one permission that the Admin lacks, `agent/sqr:verify` (SA-06, Open Question 35) · the pattern of lead and prospect codes (task AA10).
- **Held items:** two wait for content from the immigration expert and ten rare cases are parked. If a card says it is held, do not build it.
- **Wording not written:** the client consent screen, the default e-sign consent and the marketing consent. Read the text from a setting; do not invent it.
- **AG-10 Part D7:** 21 build details are the backend lead's (the open items of D7.1, and item 87). Settle each one before you build its card. You settle items 65 to 70 yourself.

## 5. Still true from the 12 Dec note

- **Sales screens:** build them to AG-02 and its mockup, not to the mock Prospects screens. Ask the product owner for the mockup.
- **Web form questions:** do not extend `WebFormConfig.fieldsJson`. Those questions become custom fields.
- **Notices:** the AG-11 Notification Doer lands before or with AG02-ME2. Release 1 does not go live without notices (AG02-D31).
- **Roles:** no code change (SA6-D22, SA6-D23). **Program mapping** (AG-18-10) is built in F8, before the case target (AG18-D57).

## 6. Status, and where things are

- **Folder root:** this note, the guide (one HTML file: open it in a browser), the build plan and the engine architecture. The three `FINAL-*` folders hold the requirements, one current version per epic.
- **Same files as on 12 Dec:** AG-04, AG-20, SA-04, SA-09, SA-10 and SA-12. Every other epic, both overviews, the task list, the log and the packets changed.
- **Not in this folder:** the field standard, the build-or-adopt standard, the XFA viewer spec, the mockups, the scoring reference (`configuration/scoring-reference/`, which task AC38 and card SA-1B-200 name), and the working files that the architecture cites as sources. The rules you need from them are in the epics, the log and the task list. Ask the product owner if you want to read one.
- **Built status is of 11 Dec:** Built 472, Partial 343, Not built 1,231; 2,485 cards in all. Four of the cards not built are now withdrawn. It was a code read at backend `8557d1a9b` and frontend `e850adbd`; nothing was run.
- **In the guide:** Start here → Developer → Package cards shows what each package waits on. Card index is the tracker. "Retired / pointer" means: do not build from it.
