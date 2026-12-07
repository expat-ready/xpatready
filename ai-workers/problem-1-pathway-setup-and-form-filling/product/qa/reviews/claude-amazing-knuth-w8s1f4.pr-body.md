Title: screens: FO-98c — a case for the won company: contacts on the client page, a program and a person as principal, the employer and contacts on the case (R1.98, QA-905)

**FO-98c (Lead 44's go, 7 Dec; Lead 43's brief; screens lane; R1.98 clause 2 as narrowed by P-916, "employer and contacts carry onto the case"; QA-905).** Built from the merged concept addendum `screens/fo-4-sales/addendum-fo-98c.md` r2 (#5525). The Lead wrote no answers to its Questions 1-3, so the build takes the recommended (a) of each: (1) programs not of a Corporate pathway only, (2) the hired worker is a company contact (role Other), (3) the case's Client line names the company "(employer)" with its contacts.

## Explainer
What changed: a won company can now get its case on screen. Its client page lists the company's contacts with their roles. "Open a case?" asks for a Program and a Principal applicant chosen from the contacts (none chosen first, never the company), and the server enforces the same rules. The case page's Client line names the company as employer with its contacts.
Why: QA-905. After j_98 W1-W5, the won company's client page showed no contact, its card could not open a case (a Corporate prospect names no program), and it pre-filled the company's name as principal applicant.
What could break: (1) the "Open a case?" card and `POST clients/:id/open-case` for a COMPANY client: new rules (422 refusals listed below); a PERSON client's card and opening are unchanged (C1 fail, C4 fail, C5 "person client" lines). (2) `Runtime.openable` now reads its list through `Programs.newestReleases` (the same query, moved, so the dialog and the offer agree). (3) The case header's Client line for a COMPANY client (a person client's line is unchanged). (4) `GET clients/:id`, the offer read and the case read gain fields (`contacts`, `prospect_id`, `company`, `client_record.contacts`); the offer's contract is strict, so the new field is declared there.

## What and why
* `api/src/case-clients/company-contacts.ts` (new): one firm-scoped read of a company's live contacts (`fo_company_contact`, read only), grouped by person (one row per role), the person with a live Primary row first. Used by the client read, the offer, the opening's check and the case read, so all four agree.
* `api/src/case-clients/prospect-won.ts` `openCaseFromOffer`: for a COMPANY client, `principalContactId` must be a live contact (BR-1, checked before and again inside the opening's transaction); a typed `principal` is refused (BR-2); a program is required and a Corporate pathway's is refused (BR-3, before the opening's own checks); `principalContactId` on a PERSON client is refused. The principal's name is the contact's (2 to 120 characters, as `principalNameOf`); the audit line names `principalContactId`.
* `api/src/clients.ts`: `GET clients/:id` adds `contacts` (COMPANY) and `prospect_id` (only with agent/prospect:show); the offer read gives a COMPANY client `principalName: null` and `company: { contacts, programs }` (programs only when the offer names none: startable, not Corporate).
* `api/src/programs.ts` `newestReleases` (challenge M2): the startable list taken out of `Runtime.openable` (its route takes the simulated person and refuses a staff token), used by both.
* `api/src/runtime.ts`: `openable` uses it; the case read's `client_record` adds `contacts` for a COMPANY client, staff only.
* `contracts/runtime.ts`: `CompanyContact`, `principalContactId` on `OpenCaseFromOffer`, `company` on `ClientOfferView`.
* `web/src/runtime/clients.tsx`: the Contacts section; the card's Program and Principal applicant selects for a company (field errors "Choose a program." and "Choose the principal applicant."; no contact: "Add a contact on the prospect page first." and the button off; no program released: the card says so).
* `web/src/runtime/cases.tsx` + `questionnaire.tsx` (type): the Client line "Client: <company> (employer) · Contacts: <name> (<roles>), …".
* `tests/journeys/j_98.ts` W6 (three checks) and `tests/check_fo98c_company_case_browser.ts` C1-C6 (38 checks); module-card rows; `qa/built/FO-98c.md`.

## Plan
1. Duplicate check. 2. API: contacts read, offer, opening rules. 3. Screens: client page, card, case header. 4. j_98 W6, browser check C1-C6, mutation. 5. Walk at 1440 px. 6. Reviewer and breaker on the exact head.

## Done when; stop after 3 tries on any check
* **j_98 12/12 twice** on fresh isolated copies (pass): `tests/journeys/j_98.ts` W6, win → open the case → the company as employer and its contacts on the case page.
* **The company is never the principal** (fail): "FO-98c C3 fail: the company's name is never offered as principal applicant" and "C5 fail: a typed principal name (the company's) is refused 422 PRINCIPAL_FROM_CONTACTS" in `tests/check_fo98c_company_case_browser.ts`.
* **"Open a case?" is not blocked for a corporate win** (pass): "C5 pass + C4 pass: a live contact (Ravi) opens one case".
* Each rule a pass and a fail in `check_fo98c_company_case_browser.ts` C1 to C6; reviewer Approve line on the head.

Mutation: clients.ts programsForCompany's Corporate filter removed (`=== "corporate"` → `=== "never"`) -> "FO-98c C2 fail: a startable program whose Pathway is Corporate is left out of the company's offer" fails (31/32 at a6c5f7ad8d, exit 1)

## Checks and results
* `tests/journeys/j_98.ts` on two fresh isolated copies at 65e04a4376 (scr98c1 :4565, scr98c2 :4566, live AI off): run 1 **12/12** exit 0, run 2 **12/12** exit 0 (W6's three checks new; W1-W5 as on main).
* `tests/check_fo98c_company_case_browser.ts` on a fresh isolated copy at 65e04a4376: **38/38**, exit 0 (C1-C6 plus the breaker's minors m1-m4; earlier runs 26/30 and 30/31 were test faults: a name built wrong, and a Sample with no released Corporate program; fixed in the test, no app change).
* Mutation on a fresh copy (fo98cm, :4563): the Corporate filter removed → 31/32, exit 1; restored.
* Nearby suites (`run-suites.sh --only`): check_fo8_prospect_won 50/50, check_fo8f3_offer_principal_browser 19/19, check_csk1s_clients_browser 33/33, check_csk1_client 65/65, check_a24_3_client_principal_browser 41/41, check_v3b1_openable 25/25, check_open_cases_at_once 11/11, check_fo4c_corporate_browser 24/24, check_c13_employer_link_browser 29/29 (all nine at 3a94ae34b8, whose code is 65e04a4376).
* eslint clean on every touched file (edit-lint); `tsc --noEmit` web and api clean; graph.mjs --check exit 0; count-any 413 = 413.
* Reviews: reviewer (Opus) round 1 on a6c5f7ad8d Changes (1 Important: a nameless contact became "(no name)" as principal; fixed in 3caab661a5), round 2 on 65e04a4376 **Approve**, 0 Important, 1 Nit (`screens/fo-4-sales/review-fo98c.md`). Breaker round 1: 0 Blocker, 0 Major, 5 Minor (`break-report-fo98c.md`); m1-m4 fixed in 65e04a4376, m5 (the offer read's per-program queries) Not built. The Nit (the words "(name too short to be a principal applicant)" also show for a name of only invisible characters) is left for a follow-up so the approved head stands.
* CI part 14 refused the check's usage line; fixed in 1fc5ad4537 (that comment line only), run-suites --only PASS 38/38, reviewer round 3 Approve.
* Every commit after 65e04a4376 changes records only, except 1fc5ad4537's one usage-comment line (`screens/fo-4-sales/`, `qa/reviews/`).

Duplicate check: searched open PRs first (38 open: none on FO-98c, QA-905 or a company case; expat-ready/xpatready#5518 touches `cases.tsx`'s case list only, no overlap), BACKLOG.md and history/BACKLOG-done-*.md (FO-98c only), main's code (`principalNameOf`, the offer card: no COMPANY path) and qa/BUGS.md (QA-905, the gap this fills); none.
Docs read: none (no new library API; Prisma, React Query and Playwright as used elsewhere in this app)
Card unchanged: api-cases and web-runtime cards' frozen lines untouched; the row's items are in `api/src/MODULE.cases.rows/FO-98c.md` and `web/src/runtime/MODULE.rows/FO-98c.md`.

On the demo: Sales › Pipeline › Corporate › a company › Add contact (role Other, the worker) › Convert to client › Clients › the company: its Contacts and "Open a case?" › choose a program and the worker › Open the case: the case's Client line names the company (employer) and its contacts.
Cost: US$0 (live AI off, no paid call). Context share: about 45%.

## Questions for the tech lead (also as 'Question for the tech lead' PR comments)
1. **Concept questions 1-3:** built on the recommended (a) of each (above), as no answer was written; say if any should change.
2. **qa's check** `check_qa905_corporate_case_carry.ts` (on main) opens with the card's button only; it now needs a program and a principal chosen (and the configured Sample loaded). A line for qa; not changed here (qa's file).
3. **Row touches (challenge m7):** the row names `front-office/**`; the build touches the case side's files listed above.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKov8Fbdv9LbUbxV5V9E
