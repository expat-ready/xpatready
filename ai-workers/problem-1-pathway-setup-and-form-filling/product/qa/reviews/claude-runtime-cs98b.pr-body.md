Migration: `20261214000800_shared__cs98b_lmia_setup` (area file `prisma/schema/case-corporate.prisma`, for the Lead's migration read, P-601, P-823): eight nullable columns on `corp_job` and one new walled table `corp_warning_pass`; additive only. `shared__` because `.mergify.yml` has no `mig-case-corporate` slot yet (migration-slots.py's own fix). Shared contract: new `contracts/case-corporate.ts`; `api/tsconfig.json` gains one include (`src/case-delivery/**/*.ts`, so the new folder's decorators compile).

**CS-98b part 1 (R1.98, GJ7 Employer and LMIA; lane tag W3-3), runtime lane.** Live AI off, US$0.

## Explainer
What changed: staff can now open an LMIA file through the API. They add the employer's work locations, ask for a stream proposal, and open the file on the confirmed stream with the job details and the number of positions. They can then change the job, add or remove positions before submission, and pass the set-up warnings: a CRITICAL is waived with a reason, any other warning is acknowledged. They can also place the file on a later step and take it back to automatic. Every write stores the file's step for the LMIA board, and a summary read lists the steps, their items and what comes next.
Why: GJ7 is the longest chain to the 15 golden journeys (QA-1072). CS-98b is its first link: CS-98c, CS-98d and CS-98e build on it, and then the screens.
What could break: (1) Opening goes through `Runtime.createCase` with its existing `inTx` step, so the plan limit, the case number, the client check and the release pin are unchanged, and `runtime.ts` is not edited. It also runs the other staff doors' gate: the company's conflict check (FO-13c) or its won prospect's open offer, and it writes `case.opened`. (2) The new columns are nullable and the new table is new, so no existing row changes. (3) No screen changes.

## What and why
Row **CS-98b** (BACKLOG; brief `design/briefs/CS-98b.md` with Lead 4's amendment, 22 Nov). Requirements: AG-17-3@ac1819d0, AG-17-4@4f74551e, AG-17-5@b7a5e093, AG-17-7@daa79f73, AG-17-8@dc3f480a, AG-17-9@c14292cb, AG-17-10@a606b70d, AG-17-11@7b6313c8, AG-17-18@3031b202, AG-17-55@59dca6e7, AG-17-87@f7e7aeb5; BR-6, BR-16; AG17-D28 (no new key). This PR is **part 1** of the brief's two. Part 2 (Change stream, Copy from a previous LMIA, the AG-17-95 file check) is the next PR.
* **Routes** (`api/src/case-delivery/corporate/routes.ts`): all are behind PF-4's keys and run in the session's firm. Another firm's client or file gets 404.
  * `GET|POST /api/runtime/clients/:id/corporate/locations` (show, edit). A matching address (case, spacing and punctuation ignored) gets the offer "This employer already has this location. Use it?" and writes nothing. `addAsNew` adds it anyway, so the offer never blocks (AG-17-3).
  * `POST …/stream-proposal` (create): a read. It returns `high_wage` (at or above the threshold) or `low_wage` (below it), plus the threshold value, currency, effective date, and its source or `"Sample"` (AG-17-8). When two different thresholds are current, it says it cannot propose, and never answers 500.
  * `POST …/lmia-files` (create): one transaction through `createCase(…, inTx)` writes the case, `corp_job`, N positions `REQUESTED`, the threshold as read, one audit line and the stored step.
    * A combination whose Pathway is not CORPORATE → 400 "This is not a corporate combination.".
    * A stream other than the proposal → reason required (400 `REASON_REQUIRED`); the reason is kept on the job (AG-17-9).
    * No prevailing wage in the release's table → `prevailingWageMinor` and its source are required (400 `REQUIRED_FIELD`), not a warning (AG-17-10).
    * A client without a company record → 409 `NO_COMPANY_RECORD`.
    * The staff doors' gate (review r1 I1, as `case-clients/open-for-client.ts`): a won prospect's OPEN "Open a case?" offer is used by the file (the offer door refuses a Corporate program and points here); a WITHDRAWN or CHANGED offer → 409; with no offer, the company's latest conflict check must clear it, unchanged (409 `CONFLICT_CHECK_REQUIRED`, `…_STALE`, …), and a potential conflict → 409 `CONFLICT_CONSENT_NEEDED` (Unconfirmed: no counsel). Checked before the opening and again inside it under the party's lock; `case.opened` and one front-office audit line in the opening's transaction.
  * A location's province and region codes must be on the releases' REGION list, or be a region the releases' own current rows name, such as a refusal-to-process city area. Otherwise → 400 on that field (review r1 M3; fresh review I1). The checks match these codes exactly.
  * `GET cases/:id/corporate`, `GET …/summary`, `GET …/warnings` (show).
  * `PATCH …/job`, `POST …/positions`, `DELETE …/positions/:positionId` (edit): before submission only, else 409 `SUBMITTED` (AG-17-87). Each change re-runs the checks and writes one timeline (audit) line.
  * `POST …/warnings/:code/waive` (waive-deficiency, with a reason) and `…/acknowledge` (edit). A CRITICAL is never acknowledged (409 `WAIVE_NEEDED`). A pass is held against the warning's fingerprint, so a changed fact raises the warning again (BR-6).
  * `PUT …/step-override` (forward only, before submission; 409 `NOT_FORWARD`) and `DELETE …/step-override`, Back to automatic (409 after submission) (AG-17-55, BR-16).
* **Checks** (`checks.ts`, pure): they read only the pinned release's `corporate_rules` (CS-98r's `corporateRulesOf` and `ruleAt`) and hold no immigration value.
  * Refusal-to-process and low-wage cap rows apply when their `exemptions.stream` is the wage's band.
  * The cap formula follows ESDC's page as read in `evidence/r198-lmia-values-2026-12-06.md` §5: a firm under the small-employer figure is counted at it; the share is (low-wage workers + positions) over the workforce.
  * The workforce figures are **Sample** until the questionnaire exists (Lead 61 on #1882). Unconfirmed: no counsel.
* **The stored step** (`step.ts`, amendment (1)): every corporate write calls `recomputeStep(tx, caseId)` in its own transaction.
  * Before submission: the furthest started step up to Preparation & quality check. After it: submission, decision, worker and start-date events. A closed file reads Closed.
  * The override shows only while it is ahead and the file is not submitted; it clears itself otherwise.
* **The summary** (`summary.ts`, amendment (2)): the items per step are data (`ITEMS`: step, label, owner, the record read). A step is listed only with items. What's next lists the viewer's items, then the employer's, then the rest, ordered by due date.

## Plan
1. Duplicate check (below). 2. Migration and schema (done). 3. Checks, step, summary, service, routes (done). 4. Test: a pass and a fail per Done-when line, plus a mutation (done). 5. Opus reviewer, plus the breaker (schema, permissions). 6. Stage the Approve line and push this body; the qa PR opener App opens the PR.

## Done when (BACKLOG CS-98b, word for word); stop after 3 tries on any failing step
Tested with a pass and a fail each, in `tests/check_cs98b_lmia_setup.ts`:
* "an LMIA file on an Individual combination → refused;" → `CS-98b 1` (fail: 400 NOT_CORPORATE, no case; pass: Corporate → 201, one job, 2 positions REQUESTED)
* "a wage under the table's threshold proposes low-wage and staff can confirm the other with a reason recorded;" → `CS-98b 2` (pass: low_wage proposed, confirmed with the reason stored on the job and in the audit line; fail: no reason → 400 REASON_REQUIRED)
* "a Sample threshold shows "Sample" in the response;" → `CS-98b 3` (pass: "Sample"; fail: a cited row shows its URL and date, never Sample)
* "removing a position after submission → refused;" → `CS-98b 4` (fail: 409 SUBMITTED, nothing changed; pass: before submission the count drops and the cap check re-runs)
* "a second file for the same employer, occupation and location → warning, and it opens on confirm;" → **part 2** (the AG-17-95 file check), not in this PR
* "Change stream after submission → refused, and before submission → a new linked file and the old one closed "stream changed";" → **part 2**, not in this PR
* "a waive without a reason → refused;" → `CS-98b 7` (fail: 400 REASON_REQUIRED; fail: Read only → 403; pass: with a reason by a key holder → passed and audited)
* review r1 additions: `review r1 I1` fail (no conflict check → 409, a potential conflict → 409, no case) and pass (`case.opened` and the company line); `review r1 M3` fail (a province or region code not on the list → 400); `review r1 I2` pass (a PATCH without `wageCurrency` keeps USD) and fail (`{}` → 400, nothing written); `review r1 M2` fail (waive or acknowledge on a closed file → 409 CLOSED, nothing written); `review r2 I1` fail (a WITHDRAWN offer → 409, no case), pass (an OPEN offer opens with no conflict check; `case.opened` carries the prospect; one `fo_prospect` line) and fail (the offer is used once: a second file → 409 `CONFLICT_CHECK_REQUIRED`).
* "firm A's staff on firm B's file → 404;" → `CS-98b 8` (fail: 14 routes, all 404, firm B's row unchanged; pass: firm B opens its own)
* "each change writes one audit line in its transaction" → `CS-98b 9` (fail: a forced failure at commit leaves no line and no change, the opening included; pass: one line)
* Amendment DW16 → `CS-98b DW16`: the write routes are read from the controllers' own Nest metadata. Every route needs a recipe, and after each one every file's stored step equals a fresh computation. Fail: a mark set without a recompute is caught.
* Amendment DW17 → `CS-98b DW17`: steps with no items are absent; Set-up goes from in progress to done once its items are passed with a reason; What's next lists the viewer's items first, ordered by due date, then the employer's; another firm → 404.
* Brief DW14 → `AG-17-55` (forward placed; backwards 409) and `CS-98b DW14 pass` (the computed step reaching the placed step clears the mark at the next write).
* Brief DW8 (C9.5's adopt offer on an LMIA file): **not tested here**, Question 4.
* Amendment DW18 → `CS-98b DW18`: DELETE clears the mark with one audit line; after submission → 409; Read only → 403.

Mutation: api/src/case-delivery/corporate/setup.ts placeStep's `await recomputeStep(tx, caseId)` removed -> check_cs98b_lmia_setup.ts fails (AG-17-55 and CS-98b DW16 FAIL, 34/36, exit 1)
Mutation: api/src/case-delivery/corporate/setup.ts addLocation's accepted codes cut back to the REGION list alone -> check_cs98b_lmia_setup.ts fails (setup, fresh review I1 pass and CS-98b 7 FAIL, exit 1)
Mutation: api/src/case-delivery/corporate/setup.ts gate's `if (offer?.state === "OPEN") return …` removed -> check_cs98b_lmia_setup.ts fails (review r2 I1 pass and the second fail FAIL, exit 1)
Mutation: api/src/case-delivery/corporate/setup.ts openFile's two `this.gate(…)` calls removed -> check_cs98b_lmia_setup.ts fails (review r1 I1 fail and pass FAIL, exit 1)

## Checks and results (on the head below)
* `tests/check_cs98b_lmia_setup.ts` through `run-suites.sh --only` (fresh isolated copy): **47 passed, 0 failed (PASS 47 / FAIL 0), exit 0** after the fresh review (46/46 on a4fe967a31, 43/43 on 61a302e5b4).
* `run-suites.sh --only` on ed843c64e9: check_c10_1_configured 48/0, check_cs98r_lmia_rules 75/0, check_csc1_close 55/0, check_csc1_count 40/40, check_csk1_client 65/65, check_pf12_walls 111/0, check_s7_load 23/0, all PASS; check_b164_no_engine_keys and check_cs98a_corporate_schema FAILED there and are fixed on 61a302e5b4: check_b164_no_engine_keys 68/0 PASS (the audit actions were `corporate.*`, a pathway key's head; now `lmia_file.*`), check_cs98a_corporate_schema 33/0 PASS (review r1 I3).
* `npm run typecheck`: no new type errors (16 known, 0 new). `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0. `count-any.mjs --against origin/main`: 413, unchanged. `migration-slots.py check`: PASS. `migration-additive.py`: yes. `module-cards.py tree`: the new folder is claimed by api-cases (`MODULE.cases.md` paths line). The card was already 41 lines on main; this PR adds no line to it.
* Duplicate check: searched BACKLOG (CS-98*, CS-C1b, FO-8, AG-7-1), the open PRs (`CS-98b`, `corp_job`: only #6665 CS-98r-2, which touches forms and engine, no file here), `main`'s code (`stream-proposal`, `lmia-files`, `recomputeStep`, `corp_warning_pass`: none) and `qa/BUGS.md` (CS-98b, "LMIA file": none); none.
* Docs read: none (no new library API; Nest's `METHOD_METADATA` and `PATH_METADATA` are already read by check_csdl3_milestones.ts and check_pf5_signup_billing.ts).
* Card: `api/src/MODULE.cases.rows/CS-98b.md` (Entry points, Tables, Tests); the frozen lines are untouched.

## Deviations (said, not silent)
* **No `createCaseIn` hook in `runtime.ts`.** The brief asked for one, with the release Lead's OK, because `createCase` could not share a transaction. Since then FO-8 gave `createCase` an `inTx` step that runs last inside the opening's transaction, so the job, the positions and the audit line commit or roll back with the case (`CS-98b 9` proves an opening's rollback). `runtime.ts` is unchanged.
* **Warning passes are a new table, not `ReadinessPass`.** `ReadinessPass` needs a `filing_id`, and an LMIA file has no filing until Prepare. Opening a corporate combination writes none (brief Step 0). `corp_warning_pass` is walled like CS-98a's seven tables.
* **Size: about 900 changed lines of code plus the tests (366 lines; about 1,300 changed lines in all after review round 2).** The brief says part 1 "stays under 800 lines or splits 1a/1b". Question 1 below.
* **The missing business number CRITICAL (brief DW9) is not built.** `fo_company` has no business-number column on `main`, and the brief's fallback (the port's fake) would raise the warning on every file. Question 2.
* **Step labels:** the default labels are used; no firm-renamed step labels are stored on `main` yet.

## Review round 1 (reviewer and breaker on ed843c64e9; answered on 61a302e5b4)
Reports: `qa/reviews/cs98b-review-r1.md`, `qa/reviews/cs98b-break-r1.md`.
* I1 (the opening skipped the conflict check, the offer and `case.opened`): fixed in 61a302e5b4, with a fail and a pass test and a mutation.
* I2 / breaker M1 (PATCH reset the currency to CAD; `{}` wrote): fixed in 61a302e5b4 (no default in the patch shape), with tests.
* I3 (CS-98a's DW6 re-stamp ran this PR's ALTER before corp_job existed): fixed in 61a302e5b4 in `tests/check_cs98a_corporate_schema.ts`. A later migration that builds on corp_ tables is left out of CS-98a's re-stamp, which compares CS-98a's own shape. Its failure now prints the differing lines. This file is outside the brief's touch list: Question 5.
* I4: DW14's auto-clear is tested (`CS-98b DW14 pass`) in 61a302e5b4. DW8 is not tested: Question 4.
* Breaker M2 (a warning passed on a closed file): fixed in 61a302e5b4, with a test. A pass after submission stays allowed (the brief is silent): Question 6.
* Breaker M3 (a free-text province switched off the proposal and the CRITICAL checks): fixed in 61a302e5b4 (the REGION list), with a test.
* Breaker minors: `hoursPerWeek` takes at most two decimals (a 500 before), and adding a position stops at 500 (409 `POSITIONS_LIMIT`), both fixed in 61a302e5b4. The rest are for part 2 or later, as the break report lists: a far expected start, a dropped matching reason, the low-wage reason wording, the punctuation-only address match, idempotency-key body drift (createCase's own replay rule), stale concurrent PATCH, proposal reads per combination, and a lowered wage giving no stream signal (part 2's Change stream).
* Nits N1 (the wage check read outside the opening) fixed: it is read from the pinned release inside the opening. N2 and N3 left as they are: the wall is proven by check_pf12_walls (111/0) and by the breaker's direct SQL.

## Review round 2 (reviewer on 9f6043ca44: Block, one Important)
Report: `qa/reviews/cs98b-review-r2.md`. Every round-1 finding was accepted as fixed or resolved.
* R2-I1 (the gate's offer half had no test): the three tests it asked for are added (`review r2 I1`, a fail, a pass and a fail), plus a mutation. Test only; no code changed.
* Nit 1 (a client renamed during an offer opening is not refused): left as it is. The file's principal is the company's own name, read again in the transaction; the offer door's check protects a pre-filled person's name, which this door does not use.
* Nit 2 (a REGION code from any corporate release's list is accepted): left as it is. Locations belong to the client, before a stream is chosen; the stream's own rows decide the checks.
* The reviewer's added question 7 is below.
* Round 3, which the Lead allowed on the PR ("Lead allows round 3: CS-98b, a diff-only read of 9f6043ca44..a4fe967a31"), read the code diff 9f6043ca44..05fa9f8919 and returned **Approve**: no finding, 47/47, and each R2-I1 test traced to the code line it guards. The report is in `qa/reviews/cs98b-review-r2.md`, "Round 3".

## Fresh reviewer (whole head a4fe967a31: Changes, one Important)
Report: `qa/reviews/cs98b-review-fresh.md`.
* I1: round 1's region-list check refused the city-area codes that the refusal-to-process rows use. The real REGION list (`samples/lmia-rules.json`) holds provinces only, so the CRITICAL could never fire. Fixed at the root: a location may use the REGION codes plus every region the release's current rows name. The fixture's REGION list now holds provinces only, as the real file does. `fresh review I1 pass` checks that a city-area location is added and the CRITICAL is raised there. A mutation is caught.
* N1 (DW16 compares only `current_step`), N2 (a low-wage proposal names no combination), N3 (Compliance on any start date): left for CS-98c/d/e, which write those records. N2 is already listed under part 2. The pre-existing finding (createCase's own "opened" line is written after commit) is `runtime.ts`'s and is unchanged here.
* The NAICS-sector caps that cannot match (no employer sector on the job): this belongs with Question 3.
* The fresh reviewer's re-check of 05fa9f8919 (diff only, 47/47): **Approve**, with no Important open. New Nit N4: a city-area code is accepted as a province, because the province is checked against the widened list. It will be fixed in the next code push, so the province is checked against the REGION codes only. It is not pushed alone, so that the approved head stands.

## CI fix (276eb0abaa; diff-only review: Approve)
The four `parts` failures on 8de020db0e came from census and list checks that did not yet know the new files or table. They are fixed in 276eb0abaa:
* The three `case-delivery/corporate/*` files are on CS-W3's PROVEN list (census 74 files, 62 PROVEN).
* `CorpWarningPass` is in the firm export.
* QA-621's `createCase` sweep names the LMIA opening, and asserts its staff word and its two gate calls.

Results: check_csw3_firm_scope 165/165, check_csw4_walls 65/0, check_pf11x_p2_export_schema 16/0, check_pf11x_case_firm_export 18/0, check_qa621_persona_door_production 21/0.

The review is in `qa/reviews/cs98b-review-ci.md`: Approve, no Important. Its Nit, the wording of setup's PROVEN reason, goes into part 2's first code push.

`fast` waits on #6786, which adds the Mergify `case-side` line.

## Questions
1. Question for the tech lead: size. Part 1 is about 1,300 changed lines (code ~900, tests ~400), above P-610's 800. Recommendation: keep it as one PR. Splitting into 1a/1b (open/positions/warnings, then step/summary/override) costs one more review round on the longest GJ7 chain, and DW16 walks every write route, so it reads best whole.
2. Question for the tech lead: AG-17-3's missing-business-number CRITICAL needs the front office's company read to carry a business number, which `fo_company` does not have. Recommendation: a small FO row adds the field to the company read; CS-98b part 2 then raises the CRITICAL at the first LMIA file. Until then nothing is shown, rather than a warning on every file.
3. Question for the tech lead: the cap formula (low-wage workers plus positions over the workforce, small employers counted at the threshold) is read from ESDC's page through the evidence file. Recommendation: accept it, labelled Unconfirmed: no counsel, until the immigration expert reads it.

4. Question for the tech lead: DW8 (C9.5's "Adopt the newer rules" on an LMIA file, refused after submission). The brief says C9.5 is already built for every case. Proving it on an LMIA file needs the release-update controller and its persona auth in this test's app. Recommendation: CS-98b part 2 adds the DW8 pass and fail, since part 2 already touches the file's release (Change stream).
5. Question for the tech lead: `tests/check_cs98a_corporate_schema.ts` is outside the touch list. Without the change, its DW6 re-stamp fails for this PR and for every later corp_ migration (CS-98c, d, e). Recommendation: keep the change in this PR.
6. Question for the tech lead: may a warning be waived or acknowledged after submission? It is refused only on a closed file. Recommendation: allow it, as a record; BR-6 says warnings never lock.

7. Question for the tech lead (reviewer r2): should a won company's first LMIA file use up its "Open a case?" offer? Recommendation: yes. The offer door refuses a Corporate program and points to the LMIA file, so the file is that offer's case.

## On the demo
API only: nothing changes at :4400 until CS-98s1 (the LMIA board) builds the screens.

## Cost
US$0: no model call, live AI off (P-175). Context share: one Opus 5.5 lane session, effort medium.

Lanes never open a PR themselves: this branch is pushed with this body, and the qa PR opener App opens the PR (Lead 26 rule).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKoti5mkpjSaBGFcUkSq
