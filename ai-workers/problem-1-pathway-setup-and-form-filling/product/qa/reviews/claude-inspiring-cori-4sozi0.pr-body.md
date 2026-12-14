Title: evidence: C6.4, C7.3 — IRCC-FACTS-168-324: custody documents follow IMM 5484 p. 1 (QA-168); one name for where a Visitor visa filing goes (QA-324)

Two immigration facts settled from IRCC's own sources (P-1028, P-170, P-797), each cited with page, quote and date, and the product changed to follow them. Row IRCC-FACTS-168-324 (Item: R1.80), read word for word from `origin/claude/answers-bugs-records-1214:…/product/BACKLOG.md` (it reaches main with #6986).

## What and why
**Sources.** canada.ca is not reachable from a cloud lane (the proxy refuses it; a fetch attempt failed with "ENOTFOUND www.canada.ca"). So every quote below comes from the copies of IRCC's own pages and PDFs already saved in `official-sources/ircc/`. The manifest gives each copy's URL, download time and SHA-256. I read them on 14 Dec 2026.

**QA-168: does a child travelling with both parents need custody documents? No. The source settles it.**
* IMM 5484 (05-2026), *Document Checklist – For a Temporary Resident Visa*, page 1. Source: https://www.canada.ca/content/dam/ircc/documents/pdf/english/kits/forms/imm5484/01-05-2026/imm5484e.pdf, saved as `official-sources/ircc/checklists/imm5484e.pdf`. It was downloaded 2026-10-19T12:24:44Z; the server says it was last modified 8 May 2026; SHA-256 `e48deef4…`. The quote: "Minors travelling alone or with one parent must provide custody documents or a letter of authorization from the other non accompanying parent or a letter of authorization signed by both parents or legal guardians."
* **Change:** the "Custody documents" line used to apply to any child under 18 with sole or shared custody, whoever the child travelled with. Now it also needs the child to travel **alone or with one parent**. I changed it in both places the line is defined: `samples/conditional-documents.json` (the configured checkpoint, P-319) and `acceptance/lib/setup_vv_m3.ts` (the pack fixture; it keeps the same lines, P-230 (3)). The line's quote is unchanged: it was already this IMM 5484 sentence.
* **Not guessed:** a child travelling with another adult gets no custody line, because IMM 5484 names only "alone or with one parent". That child already gets the letter of authorization signed by both parents (IMM 5881, unchanged). The adoption or guardianship line is unchanged. It rests on canada.ca's minor-children page, whose saved quote is not limited by who the child travels with.

**QA-324: one filing, one name for where it goes. The product now uses one name; the official name for a paid representative's Visitor visa portal stays "Unconfirmed".**
* *Apply for a visitor visa* page (https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada/apply-visitor-visa.html), saved as `official-sources/ircc/canada/pages/visit-canada-apply-visitor-visa.html` (recorded 2026-10-27, `canada/index.json`; the saved copy carries no "Date modified"). Under "Submit your application": "You can use the IRCC Portal to apply for a visitor visa." The "IRCC Portal – New version" option is only for people who "are not using a representative (including family or friends applying for you)". The page also says "Sign in to your IRCC secure account".
* Guide 5289 (https://www.canada.ca/en/immigration-refugees-citizenship/services/application/application-forms-guides/guide-5289-sponsor-your-spouse-common-law-partner-conjugal-partner-dependent-child-complete-guide.html), saved as `official-sources/ircc/instructions/guide-5289.html`. It was downloaded 2026-10-27T05:42:33Z; the server says last modified 27 Oct 2026. The quote: "If a paid representative is submitting your application online on your behalf, they must sign in to their Representative Portal account to do so." This is the spousal sponsorship guide, not the Visitor visa one.
* **What this settles:** "the IRCC account" on our screens is not a second place. It is the product's generic word for whichever account the combination files through (P-137). On the Visitor visa that account is the combination's set-up value `APR_PORTAL`, which displays as "APR Portal". So it is one place with two names. **Change:** the filing now names that place the same way everywhere, using the case's pinned release's account (BK-21), so the same words appear beside "Filed through APR Portal":
  * Prepare (`GET /runtime/cases/:id/prepare`) gains `portal_name` ("the APR Portal"; null with no account or on paper). It is additive, and no contract file changes.
  * The answer sheet now reads "Type these answers into the APR Portal, section by section. Copy gives each answer as the APR Portal takes it.", and its 409 line reads "To type it into the APR Portal, …".
  * The case's Online line now reads "the case officer types it into the APR Portal from its answer sheet".
  * The lock refusal for an Online form's copy now reads "Type the answers into the APR Portal from the answer sheet." (`fill-case.ts`).
  * (Review round 1, Important 1) The Change channel dialog of the same filing now reads "Typed into the APR Portal's own screens from the answer sheet" and "The APR Portal asks these questions itself" (`channelMeans`). A release move's notes now read "Enter it in the APR Portal…" and "typed into the APR Portal from the answer sheet" (`engine/runtime/release-update.ts`, through `labels.place` from the release's own account).
  * One helper does all of it: `placeOf(account)` in `contracts/forms.ts`, built on the existing `accountSubject`. With no account or on paper it gives the generic "the IRCC account". Out of scope, because it is not a case's filing: the set-up preview's later-wave line (`engine/runtime/preview.ts` `LATER_WAVE_ONLINE`, Pathway Configurator).
  * The client's notice still says "the IRCC account": the client cannot read Prepare.
* **What the sources do not settle (so not guessed, row rule):** whether IRCC's own name for a paid representative's Visitor visa portal is "APR Portal", "Representative Portal" or "Authorized Paid Representatives Portal". No saved Visitor visa page names it; Guide 5289's "Representative Portal" is the spousal guide. The account name stays the combination's set-up value: Sample, **Unconfirmed: expert** (as `contracts/forms.ts` already says). Renaming it would touch every combination's account words and the C11.6 and B171 packs. That is outside this row's touch list, so it goes to Questions.

## Plan
1. Read the row, P-1028, P-170 and P-797, and the saved IRCC sources. 2. QA-168: the custody line's condition in both definitions, plus C6.4-8d. 3. QA-324: `portal_name` on Prepare, then the answer sheet, the Online line and the lock refusal. 4. The row's check, `tests/check_ircc_facts_168_324.ts`, plus a mutation. 5. The touched files' suites, typecheck, eslint, graph, any-ratchet. 6. Reviewer (Opus) on the head.

## Done when
* Each answer cited in this PR with page, quote and date read: above (QA-168: IMM 5484 p. 1; QA-324: the visitor-visa page and Guide 5289, with the remaining name marked Unconfirmed).
* A test per change that FAILS on main: `tests/check_ircc_facts_168_324.ts` (12 steps). On main these fail: R1-1 (both parents with shared custody gets the custody line), R2-1 (Prepare has no `portal_name`), R2-2 (the release-move note says "the IRCC account"), R2-4 (the lock refusal says "the IRCC account"), R3-1 (the sheet says "Type these answers into the IRCC account"), R3-2 (the case's Online line) and R3-3 (the Change channel dialog). The reviewer's run of round 1's version on main: 5/8, with R1-1, R2-1 and R3-1 failing. In the pack, `acceptance/C6.4.test.ts` C6.4-8d is now the QA-168 fail step. Its old form ("sole custody adds the custody documents" with both parents) is kept as C6.4-8d2, for a child travelling alone.
* If a source doesn't settle it, the line says "Unconfirmed" and nothing is guessed: the portal's official name, above and in Questions.
* Stop after 3 tries on the same test, then "Question for the tech lead" on this PR.

Mutation: `portalName` made to return null (`false && account …` in `api/src/case-prepare.ts`) on the isolated copy, restarted. The check went red: 5/7, with R2-1 and R3-1 failing. After restoring the code: 7/7.

## Checks and results
**Round 2, code head de4b561238** (the review fixes). Fresh isolated copies, never :4400:
* `tests/check_ircc_facts_168_324.ts` **12/12**, `acceptance/C6.4.test.ts` **31/31**, `tests/check_b171_account_words.ts` **13/13**, `acceptance/C9.5.test.ts` **49/49**, `tests/check_c95_release_update_browser.ts` **36/36**, each exit 0 (one copy, evidence_facts3 on :4476). `tests/check_forms_channels.ts` **107/107, exit 0**, on its own fresh copy: it starts from an empty copy, and on the shared one it stopped at its import job. `tests/check_c95_release_update.ts` (pure) **34/34**. typecheck: no new errors (15 known). eslint on the 10 changed TypeScript files: exit 0.

**Round 1, code head ab7176742f:**
* `tests/check_ircc_facts_168_324.ts`: **7/7, exit 0** (copy evidence_facts on :4471, configured checkpoint).
* `acceptance/C6.4.test.ts`: **31/31, exit 0** (same copy, after the mutation was restored).
* `tests/check_b171_account_words.ts`, `tests/check_bk13_zero_code_run.ts`, `acceptance/C7.3-screen.test.ts`, `tests/check_s5_slice2_browser.cjs` on one fresh copy (evidence_facts2, :4472): **14/14, 43/43, 15/15, 63/63, each exit 0**
* `npm run typecheck`: PASS, no new type errors (15 known, 0 new). eslint on the 7 changed TypeScript files: exit 0. `graph.mjs --check`: exit 0. `count-any.mjs`: 413 at base 413.
* `run-suites.sh --changed` selects ALL (`fill-case.ts` is shared), so I ran only the touched files' suites here; the PR's full check runs the rest.
* `module-cards.py pr`: 0 modules touched. Its one FAIL is `api/src/MODULE.cases.md: 41 lines, over 40`, which is on origin/main as it stands (last changed by QA1076-DOOR's head 3d5cc7758f), not on this branch.
* Walk at 1440 px (P-352), as the case officer on a Visitor visa family case: answer the child's "travels with" and custody, see the checklist change, open the IMM 5257 answer sheet. Screenshot: `product/screens/IRCC-FACTS-168-324/screenshots/01-sheet-one-name-1440.png` (git-ignored, on this copy).

Duplicate check: I searched BACKLOG*.md (this row only), open PRs (`QA-168`, `QA-324`, `IRCC-FACTS`: only #6986, the records PR that adds this row), `qa/BUGS.md` (QA-168 and QA-324, the sources) and main's code (`Custody documents`, `into the IRCC account`): none found.
Shared file: #6906 (MINOR-BATCH-R2, open) also edits `api/src/case-prepare.ts` (around line 647, `handOf`) and `api/src/fill-case.ts` (`plainWhy`, around lines 90 and 307). This PR changes case-prepare's `filedThrough` neighbourhood and its two return lines, and fill-case's import line and `lock`. No hunks overlap.

Docs read: none (no new library API).
Card unchanged: no module card's files changed, by `module-cards.py pr`.

On the demo: at :4400, open a Visitor visa case › a child's questionnaire › "Who the child travels with" = Both parents and custody = Shared: the Documents panel shows no "Custody documents" line. Change it to One parent and the line appears, quoting IMM 5484 page 1. Then open an IMM 5257 answer sheet: "Type these answers into the APR Portal", beside "Filed through APR Portal".
Cost: US$0 (live AI off, no model call). Breaker: not needed (no money, schema or permissions path).

## Reviews
* Round 1 on 668685d68c (Opus reviewer, `product/qa/reviews/claude-inspiring-cori-4sozi0.review.md`): **Changes**, with 3 Important, 2 Nit and 1 Pre-existing.
  * Important 1 (the channel dialog and the release notes still said "the IRCC account") is fixed in de4b561238, with checks R2-2, R2-3 and R3-3.
  * Important 2 (R3-2 passed before the page had loaded) is fixed in de4b561238: it now waits for the row and fails if the row is missing.
  * Important 3 (the lock refusal was untested) is fixed in de4b561238, with check R2-4.
  * Nit 4 (duplicated logic) is fixed: `placeOf` is built on `accountSubject`.
  * Nit 5 is fixed: C6.4-8e/8e2 and R1-3 now run with the child travelling alone.
  * Pre-existing: `/api/demo/status` answers 403 to the case officer. That is not this row's; it is listed for the tech lead.
  * The reviewer's question (does a child travelling with another adult need custody documents?) is in Questions.

## Questions
* Question for the tech lead (from the reviewer): `samples/sample-rules.json:13`, a Sample rule this row does not touch, reads the same IMM 5484 sentence as also covering a child travelling with another adult ("travels alone or with a person other than their parents"). The custody line now follows IMM 5484's literal "alone or with one parent". With another adult, the IMM 5881 letter signed by both parents stays. My recommendation: keep the literal reading, and mark the Sample rule's wider reading "Unconfirmed: expert" in its own row.
* Question for the tech lead: the official name of a paid representative's portal for a Visitor visa. The saved sources say "IRCC Portal" (applicants) and "Representative Portal" (Guide 5289, spousal). My recommendation: a sources row that saves canada.ca's "Authorized paid representatives portal" page from the Mac (canada.ca is blocked in the cloud) and then sets `ACCOUNT_WORDS.APR_PORTAL` to IRCC's own words. Until then, "APR Portal" stays the Sample, Unconfirmed: expert set-up value.
* Question for the tech lead: please close QA-168 and QA-324 in `qa/BUGS.md` at merge (builders do not edit records).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKouvhZucxbTkhqVd9ym
