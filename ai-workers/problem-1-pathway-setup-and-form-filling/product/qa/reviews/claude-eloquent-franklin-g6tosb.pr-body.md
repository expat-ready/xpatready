screens: FO-4c — Corporate screens: Engage as Corporate, company contacts with roles, Corporate board (R1.98)

**FO-4c (Lead 35's brief, screens lane; QA-604 (the corporate prospect had no screen), R1.98's corporate prospect clause).** On a lead, the person can now **Engage as Corporate**: name the company, and if a company of that name is on file, pick it or choose New company. The Corporate prospect's page shows **Company and contacts**, with **Add contact** and a role. The Pipeline gets an **Individual / Corporate** switch, so the Corporate board lists the company. It uses FO-2b's corporate API on main. No server change, no schema, no migration, no shared contract (`sales/contract.ts` is the front-office web's own file).

## Explainer
What changed: the three Corporate parts of the sales screens that the fo-4-sales concept named but nobody had built: the Corporate choice in the Engage panel (with the company match), the company and its contacts on the prospect page, and the Pipeline's Individual / Corporate switch.
Why: R1.98 ("a corporate prospect with company and contacts is created and won") could only be done through the API. QA-604 logged it, and j_98 W1 to W3 failed on screen.
What could break: (1) the Engage panel now has an "Engage as" choice. Individual is the default and its button still reads "Engage as Individual", so the Individual path is unchanged (FO-4, FO-3st1's `?engage=1` and FO-9s suites rerun below). (2) The Pipeline's board and list query keys now carry the type, and `?type=CORPORATE` switches the pipeline. Individual stays the plain address. (3) "Move to…" now shows on a Corporate prospect too, with the Corporate board's stages (the server's move rules apply to both pipelines). (4) `problemOf` keeps a refusal's `offers` (one new optional field).

## What and why
* `sales/lead-page.tsx`: the Engage panel's **Engage as** radios (Individual, Corporate). Corporate adds **Company name** and calls `POST leads/:id/engage/corporate`. A 409 COMPANY_MATCH shows the company match. An empty name is refused at the field, and nothing is sent.
* `duplicates/duplicate-hint.tsx`: `CompanyMatch`, the box for AG-2-79 rules 7-9. Each company the person may see has **Use this company** with its open prospects. Another company is the server's nameless line. **New company** is always offered.
* `sales/company-contacts.tsx` (new): **Company and contacts** for a CORPORATE prospect (`GET companies/:id/contacts`). **Add contact** is a right panel: names, email or phone, **Role** (Primary is off while one exists). KNOWN_PERSON gives "Use this person" or "Add as new", as in Add a lead.
* `sales/prospect-page.tsx`: mounts that section only for a Corporate prospect. "Move to…" reads the board of the prospect's own type.
* `sales/pipeline-page.tsx`: the **Pipeline** switch (Individual, Corporate), kept in the address. Board, List, Source filter and saved views (`fo.pipeline.corporate`, already registered by the API) follow it.
* `sales/contract.ts`: `CompanyContacts`, `CompanyOffers`, the role words, and `offers` on a refusal.
* `product/screens/fo-4-sales/addendum-fo-4c.md`: the screens addendum to the concept (S1 to S3), written before the build (P-352; P-473 style).
* `tests/journeys/j_98.ts` (qa's journey): **one locator changed**. `getByLabel(/Company/i).first()` found the shell's search box ("Find a person, company or file") before the panel's field, so it is now `getByLabel(/^Company/i)`. The failing label's "(no BACKLOG row, QA-604)" is now "(QA-604)". No step, assertion or stand-in changed. qa may prefer another locator: say so and I will follow.

## Plan
1. Duplicate check. 2. Screens addendum. 3. Engage as Corporate. 4. Company and contacts. 5. Pipeline switch. 6. Browser check (pass and fail per rule), j_98. 7. Walk at 1440 px. 8. Reviewer and breaker (new screen) on the exact head.

## Done when; stop after 3 tries on any check
* **j_98 9/9 twice** on fresh isolated copies (pass): `tests/journeys/j_98.ts`, W1 to W3 on screen.
* **An Individual lead's prospect shows no Corporate contacts panel** (fail): check "C3 fail: an Individual prospect's page shows no company and contacts panel and no Add contact" in `tests/check_fo4c_corporate_browser.ts`.
* **Breaker runs** (new screen): screen-breaker on the head; its report under `screens/fo-4-sales/`.
* Each rule a pass and a fail in `check_fo4c_corporate_browser.ts` (C1 to C6).

Mutation: prospect-page.tsx the section mounted for every prospect (`p.type === "CORPORATE" &&` removed) -> "C3 fail: an Individual prospect's page shows no company and contacts panel" fails (exit 1)

## Checks and results (on HEAD_SHA)
CHECKS

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (FO-4c, "Engage as Corporate", contacts), the open PRs (records PRs too: none on corporate or contacts), main's code (`engage/corporate`, `companies/:id/contacts` callers in web/: none) and qa/BUGS.md (QA-604, the gap this fills); none. Note: FO-4c has no row of its own on main's BACKLOG.md (`task-spec.py FO-4c`: no row); built from Lead 35's brief.
Docs read: none (no new library API; Playwright's `getByLabel` and React Query as used elsewhere in this app)
Card unchanged: web-shell card's frozen lines untouched; the row's tests are in `web/src/MODULE.rows/FO-4c.md`.
Reviewer and breaker: REVIEW

On the demo: at :4400 open a lead (Leads › any open lead) › Engage › Corporate › type a company › Engage as Corporate; on the prospect page see Company and contacts › Add contact (pick a role); then Pipeline › Corporate.
Cost: US$0 (live AI off, no priced button). Context share: about 30%.

## Questions (also as 'Question for the tech lead' PR comments)
QUESTIONS

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPcqWrUbdiagAxv8w2
