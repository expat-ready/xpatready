# FO-98c, a case for the won company: review round 1

Reviewer agent, 7 Dec 2026. Branch `claude/amazing-knuth-w8s1f4`, head `a6c5f7ad8dd1df9e6fe901d9f99478bba401767f`, diff `origin/main...HEAD` (base 1c84dd007d). I did not build this screen. I followed root `REVIEW.md`, `rules/review-judgement-rules.md`, and the `screen-review` and `journey-test` skills. The bar is the concept `addendum-fo-98c.md` r2, its challenge `challenge-fo98c.md`, and the PR body's "Done when" lines. Everything ran on my own isolated copies (rv98ca :4571, rv98cb :4572, rv98cc :4573, rv98cd :4574), never :4400 and never 4561-4569. All copies are stopped. Live AI was off and the cost was US$0. The journey report is kept in this file (§ Journey test) because the brief allowed only this one file.

**Summary: 1 Important, 2 Nit, 0 Pre-existing.**
**Verdict: Changes** (Ship after fixes on the screen skill's scale). One Important finding is open, and its fix is clear. The PR is not risky under §5: it has no money code, no schema or migration, no CI change and no new permission. It only reads an existing key.

## Done when: re-run on this head
| Check | Result |
|---|---|
| `tests/journeys/j_98.ts` twice, each on a fresh copy (rv98cb :4572, rv98cd :4574) | **12/12** and **12/12**. W6 opens Ravi's case, the header reads "Client: Pine Bakery … Ltd (employer) · Contacts: … (Primary contact), … (HR), … (Other)", and the audit line names his person id |
| `tests/check_fo98c_company_case_browser.ts` C1-C6, twice (rv98ca :4571, rv98cc :4573) | **32/32** and **32/32** |
| "The company is never the principal" (C3 fail, C5 fail PRINCIPAL_FROM_CONTACTS) | Proven. Removing BR-2 at `prospect-won.ts:236` would turn that check's 422 into PRINCIPAL_NOT_A_CONTACT, so C5 would fail |
| `graph.mjs --check` | G1 0, G2 0 |

## Concept fit, from my own walk at 1440, 1024 and 1024 at 200 % (512 CSS px)
* **S1 Contacts.** Shown only for a Company client. There is one line per person, and roles are pills in the front office's words. The person with the Primary role comes first, and a person with two roles (Signatory, HR) gets one line. Ended contacts are left out. With no contact, the page shows "No contact on file. Add one on the prospect page.", linked when the viewer may see the prospect. The read is firm-scoped: from another firm (user-S), both `GET clients/:id` and `/offer` answer 404.
* **S2 Card.** The Program select starts at "Choose a program". It lists startable programs that are not Corporate, and never "High-wage position". The hint matches m1. The Principal applicant select starts empty (M5), and the company's name is never offered. The field errors match the server's words, and focus goes to the first wrong field. With no contact, the card shows the line, the button is off and its tooltip says why. With no program released, the card shows the no-program line. A Person client's card is unchanged. Double-clicking Open the case opened 1 case. The toast reads "Case C-2026-00005 opened for Cedar Works … Ltd."
* **S3 Case header.** A Company client's case shows "Client: <company> (employer) · Contacts: …", linked to `/clients/:id`. The principal stays in People. A Person client's case shows no employer line (C4 fail). Contacts are sent to staff only: for the client login (user-P), `client_record` has no `contacts`. Another firm's case answers 404.
* **BR-1 to BR-5.** Each refusal answers 422 and opens nothing (C5): a non-contact, an ended contact, no contact, a typed name, a Corporate program, no program, and a contact sent for a Person client. A `principalContactId` that is not a UUID gets 400 from the contract. BR-1's name rule has a gap: see finding 1.
* **Code.** No migration. No per-row requests from the browser. The program list is built only for an OPEN Company offer that names no program (`clients.ts:153,162`), as M2 asks. `Runtime.openable` keeps its list through the shared `Programs.newestReleases`.

## Findings
1. **Important: a contact with no name opens a case whose principal applicant is named "(no name)".**
   * Bug class: placeholder written as data. This breaks BR-1 ("a contact name under 2 characters after the cut: 422 …").
   * Cause: `companyContactsOf` turns a person with no given or family name into the display text "(no name)" (`api/src/case-clients/company-contacts.ts:12`). The opening then takes that text as the principal's name (`prospect-won.ts:249`). It is 9 characters long, so the 2-character check never fires.
   * Seen on :4573: I added a nameless `fo_person` as an Other contact of Birch Tools. That can happen through `import-targets/person.ts:148`, which stores `givenNames ?? null`, and then adding that person by id. The offer listed "(no name)", and `POST open-case` answered 201 with principal label `(no name)`. The audit line named that person.
   * No test covers PRINCIPAL_NAME_TOO_SHORT at all.
   * Fix:
     * Keep the raw name (an empty string) in `CompanyContact.name`, so `principalNameOf` refuses it with PRINCIPAL_NAME_TOO_SHORT. Show "(no name)" only in the web layer, and turn that option off on the card.
     * Add a C5 fail for a nameless contact, and one for a one-letter contact: 422, nothing opened.
2. **Nit: the in-transaction recheck is untested, and its comment overclaims.**
   * Bug class: test proves nothing / stale comment.
   * The comment at `prospect-won.ts:231-232` says "the contact and the program are checked again inside the opening's transaction". Only the contact is checked again (`:262`).
   * No test ends a contact between the pre-check (`:248`) and the transaction. Read from the tests, not run as a mutation: every path in j_98 and C1-C6 is refused or passed by the pre-check, so deleting `:262` would leave them green.
   * Fix: correct the comment. If cheap, add a C5 line that ends the contact inside the window, as the opening-lock tests do.
3. **Nit: j_98 adds the worker through the API, while the concept says "on the prospect page".**
   * Bug class: journey step off-screen.
   * `tests/journeys/j_98.ts:146` adds Ravi with `POST /companies/:id/contacts` and labels it "stand-in". The concept's W6 has the Owner add him on the prospect page. That screen is already proven by W2 (Omar), so this is safe to leave.
   * Fix: add Ravi through W2's Add contact panel, or say "API stand-in, screen proven in W2" in the W6 label.

## D1-D20 (one line each)
D1 concept fit: met except finding 1 · D2 words (PRODUCT §3-§4): met; "Primary contact, Signatory, HR, Billing, Other" come from `ROLE_WORDS` · D3 team look: Select, Field, Pill and Notice are reused; one filled button on the card · D4 states: empty, no-program, no-contact, error and done all drawn · D5 errors at the field, with focus moved: met · D6 keyboard: 8 Tabs reach Program, then Principal, then the button; Enter works; visible focus · D7 widths: no sideways scroll at 1440, 1024 or 512 CSS px · D8 axe: clean on the client page and the case header (C6) · D9 data: met except finding 1 · D10 server rules: BR-1 to BR-5 enforced on the server · D11 firm walls: 404 across firms · D12 concurrency: double click gives 1 case; the transaction recheck is present but untested (Nit 2) · D13 no duplicates: offer USED after opening · D14 speed: card under 0.6 s warm (1.1 s on the first load at 1024); Open to the case page 0.5 s · D15 audit: `principalContactId` is on `case.opened` · D16 no AI: N/A · D17 **simulated only** · D18 trust: Sample rows only · D19 module rows recorded (`MODULE.cases.rows/FO-98c.md`, `MODULE.rows/FO-98c.md`) · D20 **simulated only**.

## BIC scorecard (EXPERIENCE §6, case-side scope)
* **Met:**
  * BIC-04: refused at the field.
  * BIC-11: one filled button, "Open the case".
  * BIC-13: what is wrong and how to fix it, at the field, with focus moved.
  * BIC-14: hints are visible, and the off button has a tooltip.
  * BIC-18: skeleton while loading; empty and no-program states drawn.
  * BIC-19: 1440 and 1024 screenshots: one heading per panel, red only for errors.
  * BIC-20: keyboard walk and 200 % zoom pass.
* **Partly:** BIC-01 (ask once). The worker must already be a contact, by design (Q2 (a)). A principal's name with no person behind it is finding 1.
* **N/A:** BIC-02, 03, 05-10, 12, 15-17. The screen asks no questionnaire facts, has no documents, AI, filing or review step, and does not change roles.

## Journey test (reviewer role; the one score for this check)
Journeys, all walked as the Owner or Representative:
* J1, main path: a won company, its client page, choose a program and the worker, open, the case header. Passed.
* J2, empty: a company with no live contact. The card says to add one and the button is off. Passed.
* J3, empty: no program released. The card says so. Passed.
* J4, error: open with nothing chosen gives field errors and focus moves. Passed.
* J5, wrong role or firm: another firm's staff get 404 on the client and the case. Passed.
* J6, recovery: double click opens 1 case. Passed.
* J7, break: a nameless contact as principal is accepted. **Failed** (finding 1).
* J8, across the screen boundary: the toast, the case page, and the employer link back to the client page. Passed.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, and j_98 W6 run twice |
| Next step obvious | 1 | The hints say where to add a missing contact |
| Plain words | ½ | Program options are combination names only ("Outside Canada"). Challenge m8 is listed Not built, so this is not a finding |
| Feedback and state | 1 | The toast names the company; the states are drawn |
| Correct data | ½ | A "(no name)" principal (finding 1); everything else is exact in the database |
| Error recovery | 1 | Field errors, focus moved, the refusal re-reads the offer |
| Accessibility and screen sizes | 1 | axe clean; 1440, 1024 and 200 % pass; keyboard path works |
| Speed | 1 | 0.5-0.6 s warm |
| Visual quality | 1 | Calm card with one filled button |
| Trust and sources | 1 | Sample only, no AI |

**Journey score: 9/10, pass** (no criterion at 0).

## Questions (left-out work, REVIEW.md §1)
1. qa's `check_qa905_corporate_case_carry.ts` (on #5513, not on main) needs the configured Sample loaded and a principal chosen. This is a qa row; the PR names it.
2. The concept's Questions 1-3 were built on recommendation (a). Each one needs the Lead's written answer.
3. `graph.mjs` lists `GET /runtime/clients/:id/offer` as a route no test or page reaches (G3). The page calls it through `staffApi` and C5 calls it directly, so the graph tool misses it. That is a graph-tool row, not this PR.

## Could not check
A real screen reader. An intended user's unaided walk (D17 and D20 stay with the founder).

Reviewer: Changes a6c5f7ad8dd1df9e6fe901d9f99478bba401767f

## Round 2 (diff only: `a6c5f7ad8dd1df9e6fe901d9f99478bba401767f..65e04a43768db069761a07749edd871fd398b475`)
Reviewer agent, 7 Dec 2026. I read only `git diff a6c5f7ad8d..65e04a4376`, which has three commits: 3caab661a5, 51be7a9511 (the break report) and 65e04a4376. I ran it on my own fresh copy, rv98ce on :4575. The copy is stopped. Live AI was off and the cost was US$0.

**Summary: 0 Important, 1 Nit, 0 Pre-existing.**

| Round 1 finding | Status |
|---|---|
| **I1**, a nameless contact becoming the principal | **Fixed, at the root cause.** `company-contacts.ts:12-14` now keeps the stored name, `""` when there is none. The opening's own 2-character check therefore refuses it (`prospect-won.ts:250`, 422 PRINCIPAL_NAME_TOO_SHORT). "(no name)" is now only text on screen (`clients.tsx` `contactName`, and the `cases.tsx` header). New C5 refusals cover a one-letter name, no name, one emoji and a zero-width space. The C3 fail line shows "(no name)" listed but not choosable. Putting the placeholder back would make "a contact with no name on file" answer 201, so the test proves the rule. |
| Nit 1, the in-transaction recheck and its comment | The comment is corrected (`prospect-won.ts:232-233`). No test was added, and the builder's reason is accepted. |
| Nit 2, j_98 adding the worker through the API | Kept with a reason, which is accepted. |

The breaker's minors are all in the diff and none adds a problem:
* m1: the header's contacts wrap.
* m2: the header shows three contacts, then an "and N more" link. It has a C4 line.
* m3: the card works out the `chosen` contact from the current list, so a stale contact is never sent.
* m4: the server checks the contact's name with `NewCase.shape.principal`, and the card turns such options off.

Re-run on 65e04a4376: `tests/check_fo98c_company_case_browser.ts` **38/38** on a fresh copy (rv98ce :4575).

**Nit (round 2): a disabled option's words say "too short" for every name the opening refuses.** Bug class: imprecise wording.
* `clients.tsx` option suffix: "(name too short to be a principal applicant)" also appears for a name with a zero-width or control character, which may be long.
* The server's code is likewise PRINCIPAL_NAME_TOO_SHORT for those names. Its words, however, are already right ("too short, or holds control or invisible characters").
* Fix if cheap: "(name cannot be used as a principal applicant's)".

**Journey score after round 2: 9.5/10, pass.** "Correct data" is back to 1. "Plain words" stays at ½ (challenge m8, Not built).

Reviewer: Approve 65e04a43768db069761a07749edd871fd398b475

## Round 3 (diff only: `65e04a43768db069761a07749edd871fd398b475..1fc5ad45371b14e1d35889aa62d8c183aa3a7382`)
Fresh reviewer agent, 7 Dec 2026. Scope: the one new code-tree commit after the round 2 Approve. The other commits in the range (3a94ae34b8, 9357f12971) touch records only.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

* `git diff 65e04a4376 1fc5ad4537 -- prototype/` shows one file and one line: the usage comment at `studio/tests/check_fo98c_company_case_browser.ts:19`. No code changed.
* The new line is `isolated.sh fo98c 4562 start PLATFORM_IDENTITY=local PROSPECT_WON_POLL_MS=500 && tsx studio/tests/check_fo98c_company_case_browser.ts 4562 xr_studio_fo98c`. It matches the parser in `product/tools/run-suites.sh:407`, so the name is fo98c, the port is 4562, the two settings pass as KEY=VALUE, the tool is tsx and the arguments are `4562 xr_studio_fo98c`. It is also the first line that `grep -m1` finds (`run-suites.sh:394`). The old line held `--ttl 30`, which is not KEY=VALUE, and `npx tsx --tsconfig`, which is not `&& tsx`. That form is the one `run-suites.sh:418-421` refuses (LR-110).
* Dropping `--ttl 30` and the `trap … stop` costs nothing in CI, because the runner stops its own copy (`run-suites.sh:417`). Someone who pastes the line by hand now has to stop the copy themselves. Every other suite's usage line has the same limit, and the parser allows nothing else, so this is not a finding.
* I re-ran `bash product/tools/run-suites.sh --only "check_fo98c_company_case_browser.ts"` on 1fc5ad4537 and it passed **38/38** in 123 s, on a runner copy (screens_*, port +11000).

The journey score stays at 9.5/10 (unchanged: no behaviour changed).

Reviewer: Approve 1fc5ad45371b14e1d35889aa62d8c183aa3a7382
