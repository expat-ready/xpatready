No database change: no migration folder, no new table. Changed shared contract: `ports/messages.ts` gains an optional `caseNumber` on a firm's `MessageSend`, the `CaseNumber` schema and `withCaseNumber` (new names only; every existing send is unchanged without it).

## Explainer
What changed: a firm's message templates now know a second record type, the **case**. A case message's fields are typed: a date is written in words in the firm's own time zone ("today" included), an amount with its currency ("CAD 1,234.50"), and a list such as the outstanding documents gives every item, one per line. One Sample case starter, "Documents needed", is in the Templates list under a new "Case messages" heading; its preview fills from the Sample case or from a real case the person may open. Separately, any email sent naming a case ends its subject with " – <case number>", once: a reply that already holds the number keeps one, and a lead's or prospect's email gets none.
Why: row SA5-CASE-FIELDS (CR-620). Requirements SA-5-12 (values formatted by type), SA-5-20 (dates such as "today" in the firm's time zone), SA-5-67 (list fields render every item) and SA-5-112 / AG12-D30 ("Every email sent from a case, automatic or staff-written, gets ' – <case number>' added to the end of the subject ... Leads and prospects get none").
What could break: (1) every email send: the suffix runs only when the caller passes `caseNumber`, so no send on main changes (`check_pf19b_sending.ts` 42/42 with MessagePort's contract on the real adapter and the fake; `check_pf19b_mail.ts` 29/29). (2) The Templates page: lead messages are now under their own heading; the browser test's T1 counts the lead group's rows (still three). (3) The lead preview: values now pass through the same formatter (text kind: unchanged strings).

## What and why
* **Typed fields** (`registry.ts`): `FieldKind` = text · date · money · list; `FIELDS.case`: client's first and full name, case number, today (date), outstanding documents (list), firm name. Unknown fields in a case template are refused at publish, named, by the existing rule (each record type offers only its own fields).
* **Formatting by kind** (`templates.ts` `formatValue`, `fillValues`): a date in words ("12 December 2026"), a moment read as its day in the firm's `platform.time_zone`, a calendar date never moved; money `CUR 1,234.50` (`en-CA` grouping, to the cent, never converted); a list every item, one per line; a wrong shape or an empty list is **missing** (marked in the preview, and the send path's existing rule never sends a blank).
* **The case side registers the case record type** (`api/src/case-template-records.ts`, bound in `features/platform-templates.ts` like the leads'): cases in the person's scope (`case-access.ts` `caseScope`, the one rule), the case number, the client's names (its front-office person) and every checklist line still asked of the client (requested or sent back: the client's own Still needed rule, `OPEN_LINE_STATES`); a family's lines name whose each is. Outside the scope, another firm or a bad id: 404. `GET /api/platform/templates/records/cases` lists them; `POST …/:key/preview` takes `caseId` for a case message (a `leadId` there is 422 on its field, and the other way round).
* **The subject suffix** (`ports/messages.ts` `withCaseNumber`, used by `Messages.send` and `fakeMessages` alike, EMAIL only): " – C-2026-00012" added at the end; a subject already holding the number is kept (a reply, a forward); a subject that would pass 200 characters is shortened before the number, so the number is always there. A send naming something that is not a case number is refused by the schema.
* **Screen** (`templates-page.tsx`, the existing PF-19s page, no new part): the list is grouped "Lead messages" / "Case messages"; the preview's picker reads "Preview with a real case" for a case message, and a line says the subject ends with " – <case number>" when sent from a case.
* Wording of the starter is **Sample** (P-170).

Not built here (named, not silent): no case-side sender passes `caseNumber` yet (see Question 2); no money field is registered on a case (see Question 3).

Duplicate check: searched `BACKLOG*.md` and `history/BACKLOG-done-*.md` for `SA5-CASE-FIELDS` (its own row only; AG12-STARTER adds record types for money kinds, not built, no open PR); open PRs (GitHub search `SA5-CASE-FIELDS`, open and closed: none; open PRs touching `platform/messages/` or `templates`: none); `main`'s code (`git grep SA5-CASE-FIELDS`: design records only; `registry.ts` has one record type; no subject suffix in `send/`); `qa/BUGS.md`: none. Result: none.

Plan: (1) typed fields and the `case` record type with one Sample starter; (2) `formatValue`/`fillValues`, the case source and `caseId` in the preview; (3) `case-template-records.ts` and its binding; (4) `caseNumber` and `withCaseNumber` in the port, the real send path and the fake; (5) the Templates page grouped and its picker per record type; (6) card rows, `qa/built/SA5-CASE-FIELDS.md`, the test.

Touch list: `api/src/platform/messages/templates/registry.ts`, `templates.ts`, `routes.ts`; new `api/src/case-template-records.ts`; `api/src/features/platform-templates.ts`; `api/src/platform/messages/send/messages.ts`; `ports/messages.ts`; `web/src/modules/platform/messages/templates/contract.ts`, `templates-page.tsx`; `tests/check_pf19s_templates_browser.ts` (T1 counts the lead group); new `tests/check_sa5_case_fields.ts`; new card rows `api/src/platform/MODULE.rows/SA5-CASE-FIELDS.md`, `api/src/MODULE.cases.rows/SA5-CASE-FIELDS.md`; new `product/qa/built/SA5-CASE-FIELDS.md`. The row's touch list names `registry.ts`, `templates.ts`, a case-side provider, `messages.ts` and the test; `ports/messages.ts`, `routes.ts`, the feature binding and the page are what those need (the send must carry the case; the preview with a real case needs its route and picker).

Docs read: none (no new library API; `Intl.DateTimeFormat`/`NumberFormat`, Nest, Prisma and zod as already used in these files).

## Checks and results
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_sa5_case_fields.ts`: **23/23 PASS, 0 FAIL, exit 0** (D1-D6, each a pass and a fail, and R2: the review round 1 findings, below; the real send path on a scratch database with every migration, and the fake). It fails on today's main (its imports do not exist there).
* Unchanged suites, still green: `check_pf19b_sending.ts` **42/42** (MessagePort's contract on Messages and fakeMessages), `check_pf19b_mail.ts` **29/29**, `check_pf120_templates.ts` **38/38**, `check_features_registry.ts` **27/27**, all exit 0.
* `npm run typecheck` (the project's check, `typecheck.mjs`): **no new type errors (15 known, 0 fixed)**, web 0. An earlier plain `tsc` run here had claimed exit 0; the project's check found 15 new errors in `formatValue`'s narrowing and the test's helper type, fixed type-only after round 2 (no behaviour change; the row's test 23/23 again). eslint on the touched files: clean.
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 = base. `module-cards.py`: exit 0.
* `run-suites.sh --changed origin/main..HEAD` selects ALL (`ports/messages.ts` is a shared contract): I ran the suites of the files I touched (above); the PR's GitHub check runs the rest.

Done when: `check_sa5_case_fields.ts` exits 0, with a pass and a fail each, for the row's lines:
* fixed clock, a firm in America/Vancouver: "today" renders the previous day's date in words (06:30 UTC; see Challenge);
* an amount 1234.5 CAD renders "CAD 1,234.50";
* a case with 7 outstanding documents renders 7 lines;
* a subject "Documents needed" from a case sends as "Documents needed – C-2026-00012", a reply keeps one number, a lead email gets none;
* an unknown field in a case template is refused at publish;
* plus the common conditions (fails on today's main, suites of touched files green, US$0).

Stop after 3 tries. Tries used on the row's test: 3 (try 1: fixture setup errors, no check ran; try 2: 14/15, D1 — the tz finding below; try 3: 15/15).

Mutation: three wrong builds were run against the check, each caught, then restored:
* the firm's zone ignored (UTC): D1 pass fails (14/15);
* the "already holds the number" test removed: D4 pass fails for Messages and fakeMessages and the rule's line (12/15);
* the open-states filter removed (every checklist line counted): D3 pass fails (14/15).

## Challenge (never deviate silently)
The row's test says "'today' at 07:30 UTC renders the previous day's date". This runtime's time-zone data (Node 22.23.5, IANA tz 2026e) has British Columbia on daylight time all year from November 2026: `new Date("2026-12-13T07:30:00Z").toLocaleString("en-US", { timeZone: "America/Vancouver", timeZoneName: "short" })` gives `12/13/2026, 12:30:00 AM PDT`, the same day. The test uses **06:30 UTC**, which is the previous day under either offset (22:30 PST, 23:30 PDT), so it holds whichever tz data a runner has; the rule it proves (the firm's zone moves the day) is the row's. Recommendation: the Lead corrects the row's "07:30" to "06:30".

## Review
* **Round 1** on `57e28ae8833c921d8fe5c4897b836b2c88b74875`: reviewer **Approve** (0 Important, 3 Nit, 1 Pre-existing; journey score 9.5/10; `screens/SA5-CASE-FIELDS/review.md`); breaker 1 Major, 7 Minor (`screens/SA5-CASE-FIELDS/break-report.md`). The worse of the two: **Changes**. Each answered, fixed in `52f27b3a855b2ae881e929471d256ab67bf4e561` with a line in the test (R2):
  * Breaker B1 (Major), a list field accepted in the subject, which the send path refuses (a line break): fixed, refused at publish, named; fail test R2 B1.
  * B2 the number matched as a substring: fixed, a whole token in any letter case (R2 B2). B3 a cut split one visible character: fixed, whole characters by `Intl.Segmenter` (R2 B3). B4 a case whose checklist cannot be read failed the whole preview: fixed, the documents read missing and the other values fill (R2 B4). B5 `%`/`_` as wildcards: fixed, escaped (R2 B5; the leads' search has the same pattern, Pre-existing, not touched). B6 duplicates: fixed, each item once (R2 B6). B7 "-0.00": fixed (R2 B7); "XYZ" stays accepted as a three-letter code (no currency list exists; Unconfirmed which to allow). B8 the browser test read every group's "whose": fixed, the lead group only.
  * B4's other half (opening a preview materialises `checklist_line` rows through `CaseChecklists.stored`): that is the existing read's behaviour on every checklist read, not this row's; left as is.
  * Reviewer Nit 1 (the real provider is stubbed in D3): the walk below runs the real provider and binding on a released case; R2 adds a check that the open states are checklist line states. Nit 2 (the case number parsed from the label, wrapping): fixed, the case list returns `number` and it is drawn `whitespace-nowrap`. Nit 3 (no fail test for email-only): fixed, R2 (WhatsApp unchanged; there is no SMS channel).
  * Pre-existing: the golden copy's client has the whole name in given names ("Dear Priya Raman"): the front office's `nameParts` keeps a display-name-only person that way (`ports/fo-person.ts:109`). Not this row's.
* **Round 2** on `52f27b3a855b2ae881e929471d256ab67bf4e561` (diff since round 1 only): reviewer **Approve**, 0 Important, 2 Nit: (1) `templates.ts:64` pre-rounding rounds half-cents up (only amounts with more than two decimals; no case money field yet): fix with `signDisplay: "negative"` in the follow-up that adds a money field (Question 3); (2) `case-template-records.ts:48` catches every error from the checklist read: narrow it to the release-pin and workspace refusals in the Question 2 row, which wires the case senders. Both left for those rows.
* **Round 3** (the tech lead allowed it, diff-only) on `cb2234654ed6487ee67be5d5623be24835ac084a`: the type-only fix `4e5d1130` after `npm run typecheck` found 15 new type errors: reviewer **Approve**, 0 Important, 1 Nit (this record's stale "no round 3", fixed here); no behaviour change; `check_sa5_case_fields.ts` 23/23; typecheck: no new errors (15 known).
* **Walk at 1440 px** on `57e28ae8` and again on `52f27b3a`, both passing (an isolated copy started and stopped in the same command, `demo-golden.sh` loaded): Owner → Templates → Case messages → Documents needed → the Sample case preview (today's date in words, two documents on two lines) → a real case, C-2026-00001, picked by number: its own outstanding document fills; no page error. `check_pf19s_templates_browser.ts` on the same copy: 30/30, exit 0 (both rounds). On `52f27b3a` also: `check_pf19b_sending.ts` 42/42, `check_pf120_templates.ts` 38/38, web typecheck 0.

Card: `api/src/platform/MODULE.rows/SA5-CASE-FIELDS.md` and `api/src/MODULE.cases.rows/SA5-CASE-FIELDS.md` (entry points, test).

On the demo: My account → Templates (Owner): a "Case messages" heading with "Documents needed"; open it, the preview shows the Sample case (today's date in words in the firm's zone, two outstanding documents on two lines); type a case number in "Preview with a real case" and pick it to see its own outstanding documents. Cost: US$0, live AI off.

## Questions
1. **Focus list:** R1.45 is not on `focus-list.md` (the batch PR's proposed line: `| R1.45 | SA5-SEND-GUARDS, SA5-CASE-FIELDS | <Lead> | message guards and case fields (S4 b3) |`). Recommendation: add it.
2. **Which case senders pass `caseNumber`:** the row's touch list names the send path only, so no caller passes it yet. Case-side senders found on main: `case-checklist.ts` (the document request email), `documents/chase.ts` (AG11-DOCCHASE), `person-link.ts` (link and code emails), `documents/reupload-ask.ts`, `features/case-upload-doors.ts`. Recommendation: one small runtime row, "every case sender passes its case number", with a source scan in its test like AG11-TPLMSG's.
3. **A money field on a case:** the money kind is built and proved, but no case amount is defined to fill it (an invoice balance? a deposit request?). Recommendation: AG12-MONEYMSG names its own money fields on the record types it needs; nothing is invented here.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKoxCjHKuNrRNJoBD1hP
