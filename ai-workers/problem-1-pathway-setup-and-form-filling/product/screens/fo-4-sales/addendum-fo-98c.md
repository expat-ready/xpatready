# FO-98c addendum to the fo-4-sales concept: a case for the won company

**Status:** draft for the tech lead's approval after an independent challenger (P-223 (4); no board). A short addendum, like `addendum-fo-4c.md`: it follows a won Corporate prospect from the case side's client page to an opened case. Written before the build (P-352). Style: P-473 (calm work app, one filled button per panel).
**Row:** BACKLOG FO-98c (Lead 43, 7 Dec; R1.98 clause 2 as narrowed by P-916, "employer and contacts carry onto the case"; QA-905; qa R1.98 report question 1 answered (b): any case opened for the won company now, LMIA casework after 7 Dec, CS-98a-f).
**What exists (main c35b402d):** FO-4c's Corporate prospect, contacts and board; FO-2 Convert; FO-8 makes a COMPANY `case_client` with its primary contact by id (`case-clients/prospect-won.ts`); CS-K1s's client page `/clients/:id` with its "Open a case?" card (`web/src/runtime/clients.tsx`).
**The gap (QA-905, read in the code):** (a) the client page shows no contact; (b) a Corporate prospect names no program, so the card says "The prospect named no program a case can open on" and has no button; (c) the card pre-fills the company's name as Principal applicant (`principalNameOf(client.displayName)`); (d) the case page names no employer.

## The journey by screens (1440 px)
Corporate prospect page › **Convert to client** (FO-2, on main) › FO-8 makes the COMPANY client › **Clients** › the company › its page: **Contacts** and **Open a case?** › choose **Program** and **Principal applicant** (one of the contacts) › **Open the case** › the case page: **Employer** line with the company and its contacts.

## S1 Contacts on a company client's page (`/clients/:id`, COMPANY only)
* A section **Contacts** under the client header, shown only when the client is a Company (a Person client shows none, as today). One line per live contact of the company (FO-2b's `fo_company_contact`, `valid_to` null): the person's name and their role as a pill, in the front office's words: Primary contact, Signatory, HR, Billing, Other. Primary contact first, then by when added.
* No contact on file: "No contact on file. Add one on the prospect page." with a link to the won prospect's page when the viewer may open it (agent/prospect:show), plain text otherwise.
* Read only. Adding, ending or changing a contact stays on the prospect page (FO-4c S2; AG-2-77).
* The read: `GET /api/runtime/clients/:id` gains `contacts: [{ personId, name, roles }] | null` (null for a Person client), a firm-scoped read of the company's live contacts by `case_client.fo_company_id`, the way the offer read already reads the prospect's number (`api/src/clients.ts` offer); the case side never writes front-office tables (case-side contract v0.1 §1 rule 4). If `graph.mjs --check` refuses the read, it goes through the front office's port (`ports/fo-person.ts`) instead.

## S2 "Open a case?" for a won company
The card keeps its look and its one button, **Open the case**. For a COMPANY client two rows change; a Person client's card is unchanged.
* **Program.** When the offer names none (a Corporate prospect never does), the row becomes a select, **Program**, "Choose a program" first, listing the programs a case can open on now (released, not retired, startable: the same list as the case dialog, `openable`). Hint: "The worker's or the employer's application this case is for." A program that is not startable is not listed (the case dialog already says why; here it would be a dead choice). Nothing chosen: "Choose a program." at the field, nothing sent. When the offer does name one, it shows read-only as today.
* **Which programs (Question 1):** programs whose principal applicant is a person. A Corporate pathway program whose principal is the employer itself (the Sample "Labour market impact assessment", principal "Employer (applicant)") is not offered here: it is the LMIA file, CS-98a-f, after 7 Dec. Recommended.
* **Principal applicant.** A select of the company's live contacts (S1's list), the primary contact chosen first; each option "<name> · <role>". Hint: "A person, never the company. The case is this person's application; the company stays the client." The company's name is never offered or pre-filled. No contact on file: the row reads "Add a contact on the prospect page first." and **Open the case** is off (its tooltip says why).
* **The server decides (BR-1 to BR-3 below).** `POST /api/runtime/clients/:id/open-case` takes `principalContactId` (a person id) for a COMPANY client; the principal's display name is that contact's name, cut to the opening's 2 to 120 characters (as `principalNameOf`). The offer read (`GET …/offer`) answers `principalName: null` for a COMPANY client and adds `contacts` and, when the offer names no program, `programs: [{ id, label }]`.
* **Done:** the toast "Case <number> opened for <company>." and the case page opens (as today).

## S3 The employer on the case page
* Under the case header's **Client:** line, a line for a case whose client is a Company: **Employer:** the company's name, a link to its client page, then **Contacts:** each contact's name with its role in brackets, comma-separated, e.g. "Employer: Pine Bakery Ltd · Contacts: Lena Sample (Primary contact), Omar Sample (HR)". A Person client's case shows no such line.
* Read live from the company's contacts (a contact added later shows; one ended is gone), never copied into the case (A44; AG-2-77 rule 7: linked by id).
* The read: the case read's `client_record` gains `employer: { name, contacts: [{ name, roles }] } | null`, staff only (as `team`).

## Business rules
* **BR-1** For a COMPANY client the principal applicant is a person who is a live contact of that company: any other person id, an ended contact or none is refused 422 `PRINCIPAL_NOT_A_CONTACT` "Choose the principal applicant from the company's contacts. Nothing was opened." Source: FO-98c row; P-916; QA-905 (c).
* **BR-2** For a COMPANY client a body `principal.displayName` is refused 422 (the principal comes from `principalContactId`), so the company's name can never be sent as one. Source: FO-98c row ("never the company").
* **BR-3** A program is required: the offer's, else the body's `combinationId`; a program whose Pathway is Corporate is refused 422 `PROGRAM_NOT_OFFERED` for an offer opening (until CS-98b), as Question 1. Source: FO-98c row; P-916 (LMIA after 7 Dec).
* **BR-4** Contacts are read firm-scoped, never written by the case side; another firm's client is 404, as today. Source: case-side contract v0.1 §1 rule 4.
* **BR-5** Nothing else changes: the offer's states (USED, WITHDRAWN, CHANGED), the opening lock, `case.opened`, the plan limit (counted by the chosen program's group), the representative pre-fill. The audit line of the opening adds `principalContactId`.

## Tests (each a pass and a fail)
* **j_98 W6** (Done when): after W5, on the won company's client page the Owner sees Lena and Omar with their roles, chooses a program and Lena as principal, opens the case, and the case page shows "Employer: <company>" and both contacts. Twice on fresh isolated copies.
* `tests/check_fo98c_company_case_browser.ts`: C1 contacts shown on a COMPANY client / none on a PERSON client; C2 program select lists startable person-principal programs / not the Corporate LMIA program, "Choose a program." with none; C3 principal select offers contacts with primary first / never the company's name, no contact → button off; C4 opened case shows Employer and contacts / a Person client's case shows no Employer line; C5 API: principalContactId of a non-contact, an ended contact, and a `principal.displayName` each 422 with nothing written / a contact opens 201; C6 axe clean on both pages, no sideways scroll at 375 px.
* qa's `check_qa905_corporate_case_carry.ts` (on #5513) passes 4/4.

## Not in this row
Typing a new person as principal (a worker not yet a contact), the LMIA case (CS-98a-f), the employer-specific link C1.3, Change role and End a contact on the case side.

## Questions for the tech lead (at most three, recommendation first)
1. **Programs for a corporate win:** (a, recommended) only programs whose principal is a person (Individual pathways, e.g. the employer-specific work permit); the Corporate LMIA program waits for CS-98b, because its principal is the employer, which BR-1 forbids. (b) Every startable program, LMIA included, with the contact as its principal (wrong for LMIA's own form). (c) Only Corporate pathway programs (none would open today).
2. **Principal who is not a contact yet** (the hired worker): (a, recommended) contacts only, as the row says; the worker is added on the prospect page as a contact (role Other) first; a follow-up row for typing a new person on the card. (b) Allow a typed name now (no front-office person, no link: it widens the row).
3. **Where the employer shows on the case:** (a, recommended) one Employer line in the case header, read live. (b) A panel lower on the page (more room, but out of sight on arrival).

## Definition of ready
Acceptance test: j_98 W6 and `check_fo98c_company_case_browser.ts` C1-C6 · Row: FO-98c on main · Decisions: P-916, question 1 of qa R1.98 answered (b); Questions 1-3 above answered by the tech lead.
