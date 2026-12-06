# FO-98c addendum (a case for the won company): fresh challenge

Challenger: a fresh agent that did not draft `addendum-fo-98c.md` (screen-concept skill, section B). Read: the addendum, BACKLOG row FO-98c (line 960), P-916, `addendum-fo-4c.md` (style), the case-side contract v0.1 §1, the code named below at 862b6c0758, and qa's `check_qa905_corporate_case_carry.ts` (commit 6d81da6f69, on #5513, not on main). `ai-workers/tools/freshness.sh`: not run (the brief says skip it if absent; no team source is cited by the addendum). Not checked: the team's own screen in `code/` (side 6). Paths below are under `prototype/studio/` unless they start with `product/`.

## Verdict: Build after these changes
The gap is real and read correctly in the code. QA-905 (a) to (d) all hold: the client page shows no contact, the card has no button for a Corporate win (`web/src/runtime/clients.tsx:247`), the company's name is pre-filled as principal (`api/src/case-clients/prospect-won.ts:225-232`), and the case shows no employer. The shape is right: a contact as principal, a program chosen on the card, the employer read live. Four Majors must be fixed in the addendum before a builder starts. None needs a new table or a decision from the founder beyond the two questions below.

## Objections

### Blocker
None.

### Major
**M1. j_98 W6 cannot pass as written: its copy has no released program to open a case on.** *Needed for the proof.*
* What breaks: W6 and qa's QA-905 C3 need a released, startable program with a person as principal. j_98 seeds only the Sample firms and their front office (`tests/journeys/j_98.ts:55-56`). `tools/isolated.sh:76-113` runs the migrations, the firm seed and FO-1a's seed, and releases nothing. So the new Program select is empty and the card cannot open a case.
* Evidence: the client-page suite loads the configured checkpoint for this very reason (`tests/check_csk1s_clients_browser.ts:51-52`: `POST /demo/load {sample:"configured"}` when `vv.single` has no release). The configured checkpoint releases Visitor visa and With an LMIA – inside Canada (CAPABILITIES C6.1, 4 Nov). The second one is a person-principal program, principal "Worker" (`samples/wave1.json`, work_permits.employer_specific.lmia_inside).
* Also missing: the card's state when no person-principal program is startable. The addendum defines "nothing chosen" but not "nothing to choose".
* Fix:
  * Add a W6 setup step (Sample) that loads the configured checkpoint when no release exists, as csk1s does.
  * Name the program W6 chooses: With an LMIA – inside Canada, the worker's work permit.
  * Add the empty state to S2. Suggested copy: "No program is ready for new cases yet. The people who set up programs can release one." The button is off and its tooltip gives the same words.
  * Say that qa's `check_qa905_corporate_case_carry.ts` needs the same setup to pass 4/4.

**M2. "The same list as the case dialog, `openable`" cannot be reached from the staff client page, and the mechanism is not specified.** *Needed for the proof.*
* What breaks:
  * `GET /api/runtime/openable` is an `x-actor` route (`api/src/runtime.ts:1158`). The client page calls through `staffApi`, which sends a Bearer token (`web/src/modules/platform/session.ts:89`). Bearer is refused 403 "Not for a link session" on every `/api/runtime/*` route that declares no permission keys (`api/src/core.ts:100-101`).
  * `Runtime.openable(actor)` itself needs a simulated person with the `case` duty and a firm (`runtime.ts:467-470`). `Clients.offer(ctx)` has only a `StaffContext` (`api/src/clients.ts:139`).
* The addendum puts `programs` in the offer read, which is right. But a builder who takes "openable" literally will either call the route from the card (a 403) or bend the persona door.
* Fix:
  * S2 should say: pull the per-release startable check out of `Runtime.openable` into one function (newest release per combination, not retired, `Programs.startableMissing` empty), used by both the dialog and `Clients.offer`. Filter out Pathway CORPORATE there, by the same read as `groupOfCombination` (`api/src/case-count.ts:59`).
  * Compute the list only when the offer is OPEN, the client is a COMPANY and the offer names no program. Otherwise every client page pays one startable check per combination (STANDARDS §9).

**M3. The boundary rule the addendum leans on is misquoted, and its fallback test never fires.** *Needed for the proof.*
* Facts:
  * Case-side contract v0.1 §1 rule 4 (`product/design/case-side-contract-v0.1-2026-11-14.md:51`) is an import rule: case-side files never import `api/src/front-office/`. Writing front-office tables is covered by the FoPersonPort header (`ports/fo-person.ts:2`). Nothing on main forbids a firm-scoped read of a front-office table from the case side. Precedents: `clients.ts:150` reads `fo_prospect.number`; `client-money/trust/service.ts:93` and `client-money/invoices/money.ts:332` read `fo_company_contact`.
  * `product/tools/graph.mjs --check` fails only on G1 (a web call to a missing route) and G2 (a capability citing a missing decision) (`graph.mjs:87-91`, `:115`). It has no module or table rule, so "if `graph.mjs --check` refuses the read" can never happen. The real gates for a new query in `clients.ts` or `runtime.ts` are CS-W3's census and walls (`tests/check_csw3_firm_scope.ts`, PROVEN and SETS_FIRM lists) and PF-12's walls on `fo_company_contact` (`prisma/migrations/20261116013000_pf12_firm_walls/migration.sql:198`).
* What breaks: the build path is left open between a direct read and a port read. A port read is roughly twice the work: a new port method, its contract file and a contract test for each adapter (`tools/check-port-contracts.mjs`).
* Fix:
  * Decide now: a direct firm-scoped read (`firmScope(firmId, { companyId: client.foCompanyId, validTo: null })`), as the precedents do.
  * Cite rule 4 correctly.
  * Replace the graph.mjs sentence with "`check_csw3_firm_scope.ts` and `check_pf12_walls.ts` stay green".
  * For the case read (S3): CS-W3's case door already runs `get()` as the staff member's firm (`api/src/features/case-firm-door.ts:7-9`), so the walled read works there too. The S3 test should prove another firm's case shows no employer.

**M4. On the case page the company is the Employer while "Client:" names the worker.** *Needed for the proof (the row's "the case shows the employer").*
* Fact: the header's Client line prints `clientOf(c.people)?.label`, the principal person's name, not the client record (`web/src/runtime/cases.tsx:425`). After FO-98c that is the chosen contact. The header would read "Client: Lena Sample · …" then "Employer: Pine Bakery Ltd · Contacts: Lena Sample (Primary contact) …". That breaks the addendum's own words ("the company stays the client") and EXPERIENCE's one name for one thing.
* A second "employer" also sits two lines below on the same header: "Relies on an employer case" (`cases.tsx:428`, C11.5/C1.3). It is offered on With an LMIA – inside Canada, the very program W6 should use.
* Fix: for a COMPANY client, the Client line names the company and links to its client page, with its contacts. For example: "Client: Pine Bakery Ltd (employer) · Contacts: …". The principal stays in People on this case. A Person client's line is unchanged. W6 and C4 assert this line.

**M5. The card pre-selects the primary contact as principal applicant, and W6 proves the wrong person.** *Needed for the proof.*
* What breaks: a corporate prospect's primary contact is the employer's own person, usually HR or the owner (FO-2b: the lead's person becomes the primary contact). The principal of an employer-side work permit is the foreign worker (`samples/wave1.json`: "Worker"). With the primary chosen by default, one click on **Open the case** opens the HR contact's work permit. W6 as written does exactly that ("chooses … Lena as principal", Lena being the lead's person, `j_98.ts:157`). The demo would show an employer's contact as the applicant.
* This contradicts BIC "errors caught where they happen" and the Q2 recommendation's own story (the worker is added as a contact, role Other).
* Fix:
  * No default. The select starts at "Choose the principal applicant"; nothing chosen gives "Choose the principal applicant." at the field, and nothing is sent.
  * W6 adds the worker on the prospect page as a contact (role Other) and chooses them.
  * C3's pass becomes "no contact pre-chosen; the chosen contact is sent".

### Minor
* **m1. The hint contradicts BR-3.** "The worker's or the employer's application this case is for." The employer's own application (Corporate Pathway) is not offered. Fix: "The worker's application this case is for. The employer's own LMIA file comes later." *Needed for the proof (copy).*
* **m2. `principalName: null` already means "type a name".** On the card, `askName = !offer.principalName && canOpen && !blocked` (`clients.tsx:248`). A COMPANY offer answering null would show the free-text name field. Fix: the card branches on the client's kind (or the view adds `principal: "CONTACT"`), and the contract comment on `principalName` (`contracts/runtime.ts:62`) says what null means for each kind. *Needed for the proof.*
* **m3. One contact row per role.** `fo_company_contact.role` is a single value (`prisma/schema/front-office-sales.prisma:356-373`), so a person with two roles is two rows. `contacts[].roles` must group live rows by `person_id`. "Live" means the person has at least one row with `valid_to` null. Order: a person with a live PRIMARY row first, then by the earliest `valid_from`. *Needed for the proof.*
* **m4. Where BR-1 is checked, and the edges it leaves open.**
  * Check it inside the opening's transaction, in the existing `inTx` step (`prospect-won.ts:233-236`), so a contact ended meanwhile is refused and nothing is written.
  * Say what happens to `principalContactId` sent for a PERSON client: refused 422, nothing opened.
  * Say what happens to a contact name under 2 characters after `principalNameOf`'s cut: refused 422 with the field words, never the company's name.
  *Needed for the proof.*
* **m5. The principal is a copied name.** `createCase` makes a new `party` from `principal.displayName` with no link to the contact's `fo_person` (`runtime.ts:395`), the same as for a Person client today. After opening, only BR-5's audit line records which contact is the principal. Contrast S3's "linked by id, never copied". Fix: say so in the addendum (the case keeps the principal's name; the contact id is in the opening's audit line). Linking the case's principal to the front-office person is its own row. *Not built.*
* **m6. The client read returns no prospect id.** S1's "link to the won prospect's page" needs one: add `prospect_id` (staff with `agent/prospect:show` only) to `GET /api/runtime/clients/:id` (`clients.ts:133`). *Needed for the proof.*
* **m7. The row's touch list is wrong.** It names `web/src/modules/front-office/**` and `api/src/front-office/** convert`. The addendum changes `api/src/clients.ts`, `api/src/runtime.ts`, `api/src/case-clients/prospect-won.ts`, `contracts/runtime.ts`, `web/src/runtime/clients.tsx`, `web/src/runtime/cases.tsx` and `tests/journeys/j_98.ts`. Fix: correct the row's touches so the lane and its merge scope match. *Needed for the proof.*
* **m8. Combination labels alone are ambiguous in the select** ("Outside Canada", "With an LMIA – inside Canada" beside a Corporate "Labour market impact assessment"). The case dialog has the same gap. Fix only if cheap: "<program> › <combination>". *Not built.*
* **m9. A merged company.** If FO-9b merged the client's company into another (`mergedIntoId`), its contacts sit on the survivor. The read should follow `mergedIntoId` once, as `client-money/reports/common.ts:27` does, or the addendum should say it does not. *Not built.*

## What is sound
* **The plan limit.** The group comes from the chosen program's Pathway (`runtime.ts:375-377`, `groupOfCombination`), as BR-5 says. It agrees with contract F1 (count by combination, not by client kind): a company's worker case on an Individual program counts as individual, and `case.opened` carries `client_type` INDIVIDUAL by the same read (`runtime.ts:296`).
* **The company really is the prospect's company.** FO-8's `ensureCompanyForClient` returns the won prospect's own `fo_company` (`api/src/front-office/people/fo-person-port.ts:34-37`, `party()`). So `case_client.fo_company_id` reaches the same contacts FO-4c edits.
* **The case read can reach the company.** It goes `runtime_case.client_id` → `case_client.fo_company_id` → `fo_company_contact`, inside the firm the case door sets. Staff-only, as `team`, is right.
* **Read live, never copied** for the contact list, and the case side writes nothing in the front office.
* **Q1 (a), person-principal programs only.** It holds on the Sample data: the only Corporate program, Labour market impact assessment › High-wage position, has principal "Employer (applicant)", and LMIA casework is after 7 Dec (P-916).
* **No new table or migration.** Only reads, a contract field and the card. BR-5 keeps the offer states, the opening lock and `case.opened`.
* **BR-2** closes the exact QA-905 (c) hole: today a company client's name is pre-filled as principal (`principalNameOf`).

## Back-end plan (element → record → API → rule → test)
| Element | Record | API | Rule | Test |
|---|---|---|---|---|
| S1 Contacts on a company client | `case_client.fo_company_id` → `fo_company_contact` (live rows, grouped by person) → `fo_person` names | `GET /api/runtime/clients/:id` + `contacts`, `prospect_id` | BR-4; m3 grouping; firmScope | C1 pass/fail; another firm's client 404 |
| S2 Program select | `config_release` newest per combination, not retired, startable, Pathway not CORPORATE (one shared function, M2) | `GET …/clients/:id/offer` + `programs` (COMPANY, OPEN, no program only) | BR-3 | C2 pass (the worker's work permit listed) / fail (the Corporate LMIA not listed; empty state, M1) |
| S2 Principal select | same contacts as S1 | `GET …/offer` + `contacts`, `principalName: null` for COMPANY (m2) | BR-1, BR-2; no default (M5) | C3 pass/fail |
| S2 Opening | `runtime_case`, `party` (name only, m5), `audit_event` (+ `principalContactId`), `module_event` `case.opened` | `POST …/clients/:id/open-case` + `principalContactId`, `combinationId` | BR-1 (inside `inTx`, m4), BR-2, BR-3, BR-5 | C5: non-contact, ended contact, `principal.displayName`, Corporate program, PERSON client with `principalContactId` → 422, nothing written; a contact → 201 |
| S3 Employer on the case | same read, by `runtime_case.client_id` | `GET /api/runtime/cases/:id` `client_record.employer` (staff only) | M4 wording; read live | C4 pass (company client) / fail (person client: no line); another firm's case shows none |
| Journey | configured checkpoint (Sample) + j_98's company + a worker contact (role Other) | screens only | — | j_98 W6 twice on fresh copies; QA-905 4/4 |

## Questions for the founder (at most three, recommendation first)
1. **Where the hired worker lives before their case opens.** (a, recommended, for 7 Dec) As the row says: the worker is added on the prospect page as a company contact with role Other, then chosen as principal. A follow-up row then lets a worker be named on the card without becoming a company contact. (b) Allow typing a new person on the card now: this widens the row and creates a front-office person with no link. Consequence of (a): until the follow-up, the worker shows among the company's contacts (on its prospect page and in its contact list).
2. **What "Client:" says on a company's case.** (a, recommended) The company, marked as the employer, with its contacts; the principal stays under People on this case. (b) Keep "Client:" as the principal and add a separate "Employer:" line, as drafted: two names for the client on one header.

## Lead response

## Agreement

## Build discoveries
