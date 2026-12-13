Migration: `20261213120000_shared__cs98b_lmia_setup` (area file `prisma/schema/case-corporate.prisma`, for the Lead's migration read, P-601, P-823): eight nullable columns on `corp_job` and one new walled table `corp_warning_pass`; additive only. `shared__` because `.mergify.yml` has no `mig-case-corporate` slot yet (migration-slots.py's own fix). Shared contract: new `contracts/case-corporate.ts`; `api/tsconfig.json` gains one include (`src/case-delivery/**/*.ts`, so the new folder's decorators compile).

**CS-98b part 1 (R1.98, GJ7 Employer and LMIA; lane tag W3-3), runtime lane.** Live AI off, US$0.

## Explainer
What changed: staff can now open an LMIA file through the API. They add the employer's work locations, ask for a stream proposal, and open the file on the confirmed stream with the job details and the number of positions. They can then change the job, add or remove positions before submission, and pass the set-up warnings: a CRITICAL is waived with a reason, any other warning is acknowledged. They can also place the file on a later step and take it back to automatic. Every write stores the file's step for the LMIA board, and a summary read lists the steps, their items and what comes next.
Why: GJ7 is the longest chain to the 15 golden journeys (QA-1072). CS-98b is its first link: CS-98c, CS-98d and CS-98e build on it, and then the screens.
What could break: (1) Opening goes through `Runtime.createCase` with its existing `inTx` step, so the plan limit, the case number, the client check and the release pin are unchanged, and `runtime.ts` is not edited. (2) The new columns are nullable and the new table is new, so no existing row changes. (3) No screen changes.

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
* "firm A's staff on firm B's file → 404;" → `CS-98b 8` (fail: 14 routes, all 404, firm B's row unchanged; pass: firm B opens its own)
* "each change writes one audit line in its transaction" → `CS-98b 9` (fail: a forced failure at commit leaves no line and no change, the opening included; pass: one line)
* Amendment DW16 → `CS-98b DW16`: the write routes are read from the controllers' own Nest metadata. Every route needs a recipe, and after each one every file's stored step equals a fresh computation. Fail: a mark set without a recompute is caught.
* Amendment DW17 → `CS-98b DW17`: steps with no items are absent; Set-up goes from in progress to done once its items are passed with a reason; What's next lists the viewer's items first, ordered by due date, then the employer's; another firm → 404.
* Amendment DW18 → `CS-98b DW18`: DELETE clears the mark with one audit line; after submission → 409; Read only → 403.

Mutation: api/src/case-delivery/corporate/setup.ts placeStep's `await recomputeStep(tx, caseId)` removed -> check_cs98b_lmia_setup.ts fails (AG-17-55 and CS-98b DW16 FAIL, 34/36, exit 1)

## Checks and results (on the head below)
* `tests/check_cs98b_lmia_setup.ts` on a fresh isolated copy (`rt_cs98b`, :4698): **36 passed, 0 failed (PASS 36 / FAIL 0), exit 0**.
* SUITES_PLACEHOLDER
* `npm run typecheck`: no new type errors (16 known, 0 new). `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0. `count-any.mjs --against origin/main`: 413, unchanged. `migration-slots.py check`: PASS. `migration-additive.py`: yes. `module-cards.py tree`: the new folder is claimed by api-cases (`MODULE.cases.md` paths line). The card was already 41 lines on main; this PR adds no line to it.
* Duplicate check: searched BACKLOG (CS-98*, CS-C1b, FO-8, AG-7-1), the open PRs (`CS-98b`, `corp_job`: only #6665 CS-98r-2, which touches forms and engine, no file here), `main`'s code (`stream-proposal`, `lmia-files`, `recomputeStep`, `corp_warning_pass`: none) and `qa/BUGS.md` (CS-98b, "LMIA file": none); none.
* Docs read: none (no new library API; Nest's `METHOD_METADATA` and `PATH_METADATA` are already read by check_csdl3_milestones.ts and check_pf5_signup_billing.ts).
* Card: `api/src/MODULE.cases.rows/CS-98b.md` (Entry points, Tables, Tests); the frozen lines are untouched.

## Deviations (said, not silent)
* **No `createCaseIn` hook in `runtime.ts`.** The brief asked for one, with the release Lead's OK, because `createCase` could not share a transaction. Since then FO-8 gave `createCase` an `inTx` step that runs last inside the opening's transaction, so the job, the positions and the audit line commit or roll back with the case (`CS-98b 9` proves an opening's rollback). `runtime.ts` is unchanged.
* **Warning passes are a new table, not `ReadinessPass`.** `ReadinessPass` needs a `filing_id`, and an LMIA file has no filing until Prepare. Opening a corporate combination writes none (brief Step 0). `corp_warning_pass` is walled like CS-98a's seven tables.
* **Size: about 850 changed lines of code plus a 316-line test (1,162 in all).** The brief says part 1 "stays under 800 lines or splits 1a/1b". Question 1 below.
* **The missing business number CRITICAL (brief DW9) is not built.** `fo_company` has no business-number column on `main`, and the brief's fallback (the port's fake) would raise the warning on every file. Question 2.
* **Step labels:** the default labels are used; no firm-renamed step labels are stored on `main` yet.

## Questions
1. Question for the tech lead: size. Part 1 is 1,162 changed lines (code ~850, test 316), above P-610's 800. Recommendation: keep it as one PR. Splitting into 1a/1b (open/positions/warnings, then step/summary/override) costs one more review round on the longest GJ7 chain, and DW16 walks every write route, so it reads best whole.
2. Question for the tech lead: AG-17-3's missing-business-number CRITICAL needs the front office's company read to carry a business number, which `fo_company` does not have. Recommendation: a small FO row adds the field to the company read; CS-98b part 2 then raises the CRITICAL at the first LMIA file. Until then nothing is shown, rather than a warning on every file.
3. Question for the tech lead: the cap formula (low-wage workers plus positions over the workforce, small employers counted at the threshold) is read from ESDC's page through the evidence file. Recommendation: accept it, labelled Unconfirmed: no counsel, until the immigration expert reads it.

## On the demo
API only: nothing changes at :4400 until CS-98s1 (the LMIA board) builds the screens.

## Cost
US$0: no model call, live AI off (P-175). Context share: one Opus 5.5 lane session, effort medium.

Lanes never open a PR themselves: this branch is pushed with this body, and the qa PR opener App opens the PR (Lead 26 rule).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKoti5mkpjSaBGFcUkSq
