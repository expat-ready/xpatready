Title: runtime: R1.80 CORP-GOLDEN — the golden story's Sample employer: one LMIA file, two positions linked to two worker permit cases (P-1040)

## What and why
P-1040 (corporate slice in Release 1) and Film 2 (P-1108: Film 2 keeps the LMIA steps, GJ7). The finished story (Demo › Load the finished story, `tools/demo-golden.sh`) gains one Sample employer: a Company client with one LMIA file whose two positions are CASE_LINKED to two worker permit cases (case link WORKER_PERMIT). Names fictional (P-1019); Sample in the data. Film 1's story is unchanged (its cases, filings, residue and readiness lines read the same). FILM-2-FIRM (next PR) moves this employer to a second Sample firm on a corporate plan.

## What changed
* `samples/employer-cases.json` gains a `golden` block (the existing `employerCases` are untouched): the company **Halverson Ridge Foods Ltd.**, its contact lead, work location, the job (Sample wage, prevailing wage and workforce), and the two workers **SAMPLE-WP-1 Mateo Quispe** and **SAMPLE-WP-2 Ngozi Adeyemi**. Every value Sample; names fictional.
* `api/src/demo-employer-story.ts` (new) + `features/checkpoint/220-employer-story.ts` (new, finished story only, after SE-3's 210), the product's own paths as the people who act:
  1. `lm.high_wage` released through the configurator's routes (LMIA rule tables imported by the author, approved by a second person; EMP5626 online-only line, its Sample document line and section; Sample sources as step 110 seeds them; submit, expert sign-off, approval) — the steps of CS-98r-2's check and #7659's `lmia-release.ts`. Nothing released past the rules (P-322).
  2. As the Owner in the firm's scope (IR-2c's way): a lead (`Leads.add`), engaged as Corporate (FO-2b), a NO_CONFLICT conflict check (FO-13c; one per prospect), converted (FO-8); the won company's COMPANY client is made by the won-prospect catch-up (`ProspectWonPoll.tick`, run once rather than waiting 10 s).
  3. Work location and the LMIA file through CS-98b's `CorporateSetup` (2 positions; its idempotency key answers a second load).
  4. Two worker cases on `wp.lmia_inside` by the case officer through `POST /runtime/cases`.
  5. **Data hook (said here as the brief asks):** no route links a position to a worker's case yet (CORP-NAV's check seeds it in SQL), so the loader writes each position CASE_LINKED with its case and the worker's person, and one WORKER_PERMIT `corp_case_link` per worker, in the firm's own scope, with one audit line `lmia_file.position.linked` per link and `recomputeStep` (CS-98b's rule for every corporate write).
  Each part resumes on its own record, so a second load changes nothing; a refusal is logged, never thrown.
* **Reset data hook (`api/src/demo.ts` wipeCaseSide, 2 lines):** the reset now deletes the Sample firms' `corp_employer_location` rows before their clients (the key is ON DELETE RESTRICT; without this the second Load the finished story would fail). Not `finished-story.ts`, not the QA-1116/QA-1190 wording rows.
* The golden check (`demo-golden-check.ts` `employerOf`, `POST /api/demo/golden/finish`) reads the employer: exactly one client of that name, one LMIA file, and one linked worker case per worker (from both records, as the employer page counts them); PASS needs it. `tools/demo-golden.sh` prints one new line: `employer: Halverson Ridge Foods Ltd. in sample-firm: 1 client(s), 1 LMIA file(s), 2 of 2 linked worker cases (SAMPLE-WP-1, SAMPLE-WP-2)`.
* `tests/check_corp_golden.ts` (new), module card rows (`MODULE.demo.rows/CORP-GOLDEN.md`, `features/MODULE.rows/CORP-GOLDEN.md`), `qa/built/CORP-GOLDEN.md`.

Card unchanged: api-cases (`MODULE.cases.md` is 41 lines on main since 6c0d6b2c, over module-cards' 40; this PR does not touch it — Pre-existing).

## Done when, with evidence
* `demo-golden.sh` passes in **both validated-folder states** on a fresh copy: `tests/check_golden_validated_paper.ts 4432` → **8 passed, 0 failed, exit 0** — CI state (no validated file): "3 of 4 filings submitted", Paper filing waits for its validated copy and the representative's review, PASS; Mac state (validated copy kept): "3 of 4", waits only for the representative's review, PASS; both print the employer line "2 of 2 linked worker cases".
* The link check: `tests/check_corp_golden.ts` → **16/16 passed, exit 0** after review round 1 (copy loaded five times; before it, 14/14 on a fresh copy, which loads the story itself): the Owner's Employers list (1 filing, 2 workers' cases), the employer page (exactly SAMPLE-WP-1/2 under the LMIA file), each worker case names the employer, both positions CASE_LINKED with the worker's person, one WORKER_PERMIT link each, the release pins, Film 1's Visitor visa cases untouched (that line checks only the cases, not Film 1's client codes: see Film 1's client codes below), names fictional.
* Film 1's cases unchanged: every pre-existing `demo-golden.sh` line reads as before (values in 5 stages, 3 of 4 filings, readiness, residue none, thin case, each person once); `check_se3_four_cases.ts` 16 passed; `check_pl2_golden.ts` 45 passed, 0 failed.
* Related: `check_corp_nav_browser.ts` 44/44, `check_c13_employer_link_browser.cjs` 29/29 (employer-cases.json readers).
* `run-suites.sh --changed origin/main..HEAD` selects **every suite** (a new file in the checkpoint step folder, which the app lists); as `/next` §4 says, the touched files' suites ran by their usage lines (above) and the PR's own check runs the rest · typecheck: no new errors (15 known) · `graph.mjs --check` exit 0 · `count-any` 413 = base.
* Walk at 1440 px (Owner, `rt_corpg` copy): Home → Corporate › Employers ("Halverson Ridge Foods Ltd. CL-00003 1 2") → the employer page (Workers' cases C-2026-00006 Mateo Quispe, C-2026-00007 Ngozi Adeyemi, each under C-2026-00005; Employer filings C-2026-00005) → C-2026-00006 ("Employer: Halverson Ridge Foods Ltd."); no sideways scroll.
* CI green; a fresh reviewer's Approve on the head.
Stop after 3 tries on any step, then report to the Lead.

Mutation: in `check_corp_golden.ts`, one worker's link taken away (its WORKER_PERMIT row deleted, its position back to APPROVED) → Employers reads 1 worker case and the golden check's employer line reads "1 of 2", FAIL (`ok: false`); put back → PASS. Review round 1: one link pointed at a case that is not the story's worker (SAMPLE-VV-DOCS-1) → the golden check FAILS (it now requires the story's own SAMPLE-WP-1/2, not any two); put back → PASS. Both mutations are undone in `finally`.

Film 1's client codes (review round 1, Important 1; disclosed, not fixed here): the employer sits in Film 1's firm until FILM-2-FIRM. The front office keeps its rows through a reset (IR-2c), so on every load after the first, FO-8's catch-up makes the company's client at the start of the load. It takes CL-00003, and Film 1's SE-3 clients move from CL-00003/CL-00004 (fresh copy, as on main) to CL-00004/CL-00005. Film 1's cases and references do not change; its client codes do, until FILM-2-FIRM moves the employer to its own firm. The tech lead is asked below whether to accept that for the time between the two PRs.
Duplicate check: searched BACKLOG.md (CORP-GOLDEN, FILM-2-FIRM, IR-2e — IR-2e renames the two existing "(Sample)" employers after this row; not done here), open PRs (46: file lists and bodies for finished-story.json, employer-cases.json, demo-golden.sh, CORP-GOLDEN, FILM-2-FIRM, IR-2e), remote branches, qa/BUGS.md; found https://github.com/expat-ready/xpatready/pull/7371 (GOLDEN-BOTH-STATES, draft) touching `samples/finished-story.json`, which this PR does not edit (question posted on this PR).
Name check (P-1019, IR-2e's method): Corporations Canada's federal corporation search (ised-isde.canada.ca, `fdrlCrpSrch.html`), 18 Dec 2026 10:40 UTC, corporate name "Halverson Ridge Foods" → "0 results were found, 0 returned." (control search "Shopify" → "6 results were found", so the search works). Provincial registries were not searched (Unconfirmed).
Docs read: none (no new library API)
Explainer: after Load the finished story, the demo firm has one employer whose LMIA file has two positions, each tied to a worker's own work-permit case.

On the demo: after Demo › Load the finished story, Corporate › Employers lists Halverson Ridge Foods Ltd. with 1 filing and 2 workers' cases; its page lists the LMIA file and both worker cases; each worker case shows "Employer: Halverson Ridge Foods Ltd.".
Cost: US$0 (no model call; live AI off).

## Questions
* Question for the tech lead (review round 1, Important 1): accept Film 1's client codes moving (CL-00003/4 → CL-00004/5 after a first load) while only this PR is merged, with FILM-2-FIRM next moving the employer to its own Sample firm? Or should this PR do that move now? Recommendation: accept. The move needs a third firm in `samples/firms.json` (29 readers) and its staff, which is FILM-2-FIRM's row; doing it here would put two rows in one PR.
* Question for the tech lead: https://github.com/expat-ready/xpatready/pull/7371 (draft) touches `samples/finished-story.json`; this PR does not edit it. Recommendation: no baton needed.
* Question for the tech lead: the LMIA file is not submitted and has no decision, yet its positions are CASE_LINKED (the row asks for that state), so the file's step reads Set-up. If Film 2 should show a decided file (step "Workers & permits"), a submission record and an approval decision are CS-98d's path: a follow-up row. Recommendation: keep this row as is.
* Note for the tech lead: on main, Film 1's firm (`sample-firm`, plan `team`, ACTIVE_CORPORATE_CASES 30) already shows Corporate › Employers; FILM-2-FIRM (next) moves this employer to a second Sample firm and takes the menu off Film 1's firm.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJs1BAZDeqQN4v5g53T
