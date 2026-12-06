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

## Checks and results (on 3576dcfe6 unless said)
* `tests/journeys/j_98.ts` on fresh isolated copies, live AI off: run 1 (screens_fo4c, :4543) 9/9; run 2 (screens_fo4c_b, :4548, started and stopped in one command) 9/9. Before this PR, W1 to W3 on screen failed (stand-ins through FO-2b's routes).
* `tests/check_fo4c_corporate_browser.ts`: 24/24 on a fresh copy (screens_fo4c_d, :4550); 16/16 on 8fb1a69c9 and 20/20 on 1e07e94d5 before the review fixes.
* The touched suites (`run-suites.sh --only`, exit 0): check_fo4_sales_browser 47/47, check_fo4al_add_lead_browser 27/27, check_fo4as_assign_browser 27/27, check_fo4p2b_prospect_activity_browser 30/30, check_fo4sf_source_filter 34/34, check_fo9s_duplicates_browser 32/32, check_fo2pv_prospect_value 27/27, check_fo3st1_consult_browser 23/23, check_r130_prospect_source 32/32, check_pf22s_views_browser 49/49, check_fo13s_conflict_browser 41/41; after the views-menu fix again pf22s 49/49, fo4sf 34/34, r130 32/32.
* `run-suites.sh --changed origin/main..HEAD` selected everything (a shared file is read by many suites): per `/next` §4 only the suites of the touched screens ran here (above); pr-suites runs the rest on GitHub.
* Mutation run on a fresh copy (screens_fo4c_m, :4551): the section mounted for every prospect → "C3 fail" fails, 23/24, exit 1; restored.
* `node product/tools/graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 at base 413 (no rise). `tsc --noEmit` (web) clean.
* Walk at 1440 px (Owner, Sample): lead › Engage › Corporate › company › Engage as Corporate › prospect page (company and contacts) › Add contact › Pipeline › Corporate board › its card; screenshots on this copy for the reviewer (git-ignored).
* Size: 17 files, +698 −42 (with the review and break reports).

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (FO-4c, "Engage as Corporate", contacts), the open PRs (records PRs too: none on corporate or contacts), main's code (`engage/corporate`, `companies/:id/contacts` callers in web/: none) and qa/BUGS.md (QA-604, the gap this fills); none. Note: FO-4c has no row of its own on main's BACKLOG.md (`task-spec.py FO-4c`: no row); built from Lead 35's brief.
Docs read: none (no new library API; Playwright's `getByLabel` and React Query as used elsewhere in this app)
Card unchanged: web-shell card's frozen lines untouched; the row's tests are in `web/src/MODULE.rows/FO-4c.md`.
Reviewer and breaker: round 1 on 8fb1a69c9: reviewer Changes (1 Important: a Corporate saved view dropped `type=CORPORATE`; Nit 2 focus on an empty name; Nit 3 Back to the Corporate board; 1 Pre-existing: person words on a company page), all three fixed in 1e07e94d5 with tests (C5b, C1). Breaker (`screens/fo-4-sales/break-report-fo4c.md`): 0 Blocker, 1 Major (M1 focus lost after Add contact closes) fixed in 3576dcfe6 with tests; Minors m1 (= Nit 2), m2, m3, m5, m6, m8 fixed in 3576dcfe6; m4 and m7 are FO-2b's server behaviour (Questions 2, 3). Round 2 (diff since 8fb1a69c9): ROUND2

On the demo: at :4400 open a lead (Leads › any open lead) › Engage › Corporate › type a company › Engage as Corporate; on the prospect page see Company and contacts › Add contact (pick a role); then Pipeline › Corporate.
Cost: US$0 (live AI off, no priced button). Context share: about 30%.

## Questions (also as 'Question for the tech lead' PR comments)
1. **Row and R1.98:** FO-4c has no row of its own on main's BACKLOG.md; this PR does not carry `Completes: R1.98` (the employer case-side and LMIA parts are still open). Recommendation: the Lead adds the row and keeps R1.98 open.
2. **Break m4 (FO-2b, server):** the API saves a contact with no email and no phone, and takes phone "abc"; the screen asks for one of them. Recommendation: a small FO-2b follow-up that applies Add a lead's rule (an email or a phone, a readable phone) on `POST companies/:id/contacts`.
3. **Break m7 (FO-2b, server):** two Corporate Engages at the same moment with the same new name make two companies (the match is read before the insert, with no lock or unique key). Recommendation: a FO-2b follow-up: a unique (firm, normalised name) index or an advisory lock around the match and insert.
4. **Pre-existing words:** a company prospect's notes and signature sections say "<company> never sees them" and "for this person to sign". Recommendation: a small words row.
5. **Overlap:** expat-ready/xpatready#5263, #5282 and #5278 add 2 to 3 lines to the same sales pages; at most a small conflict, listed and not resolved without the tech lead.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPcqWrUbdiagAxv8w2
