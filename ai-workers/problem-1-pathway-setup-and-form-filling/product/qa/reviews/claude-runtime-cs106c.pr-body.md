Migration: `20261205230000_cases__cs106c_lead_assessment` (one nullable column on `case_client`, area `cases`, after main's newest `20261205213000`).

**What and why.** R1.106 CS-106c (BACKLOG row, Lead 32's brief, 6 Dec): the case's assessment (C6.9) gains AS-1's scores and shows the lead's frozen result beside its own (contract v0.1 §3.2; AG-3-20, AG-3-36, AG-3-37; BR-12, BR-14; P-577). Built on `main` with Sample grids, not stacked on AS-1c: the suite imports its own Sample grid through the configurator, so AS-1c's cited grids are not needed for its tests.
* **(1) Scores on the case.** `api/src/assessments.ts` already stored each run's `scores` inside `results[]` once the release carries grids (AS-1s's `withScores`). Now each run's view also returns them top-level (`scores`), and the principal's run passes the case's spouse or partner to `assess()`, so "with spouse" grids read the spouse (AG-3-4). The C6.9 page shows a points table per grid: factor, points, maximum, "—" for a line still waiting for an answer, then the pass-mark grid's gap to pass or the ranking grid's total (FO-15s's columns; no number written in code, P-319).
* **(2) The lead's result kept with the client.** New `case_client.lead_assessment` (jsonb, nullable). FO-8's listener (`case-clients/prospect-won.ts`, one line at creation, one for a client made before the column) keeps `prospect.won`'s `assessment` (FO-15b's WonAssessment) once. A trigger refuses any change or removal of a kept value, and a check keeps it a json object. `GET /api/runtime/cases/:id/assessments` returns `from_lead` for the principal (null for a direct opening, a lead never assessed, another person, or a stored value that no longer parses). `GET …/lead-assessment` returns it alone; every write on that path is 405. The page shows "From the lead (release N, date)" under the principal's result, read-only.
* **(3) Overrides stay where they were made.** A lead override is shown as "The lead's override: <outcome in words>", with its reason and "the front office's, not copied onto this case". It is never copied onto a case run, whose outcome stays the engine's own.
* **(4) SI-1's words** (engine `STAND_IN` and the page's chip) now name the scores and the lead's result.

**Plan.** (1) Duplicate check. (2) Migration and schema line. (3) Listener line. (4) API: scores, spouse, from_lead, 405. (5) Screen. (6) `tests/check_cs106c_case_scores.ts`. (7) j_106 W5 on two fresh copies. (8) The suites the change touches. (9) Reviewer and breaker on the exact head. (10) Mutation.

Done when (each with its test; stop after 3 tries on any one step, then a "Question for the tech lead" comment):
1. A case run returns the scores, stored with the frozen run, with the hand-computed total: `check_cs106c_case_scores.ts` S lines (Sample grid 7 + 5 = 12 of 20, pass mark 10, gap 0; a missing answer reads "—" and adds nothing). The row's "same total as AS-1c's worked profile" waits on AS-1c's cited release (see Questions).
2. The lead's result appears beside it after `prospect.won` and is read-only, a PUT → 405: L lines (also PATCH, POST and DELETE 405; kept once; database refuses a change or a removal).
3. A case without a lead shows no "From the lead" block: L fail line (API) and page fail line.
4. A lead override shows as the lead's, and the case run's outcome is the engine's own: L pass and fail lines.
5. Every existing C6.9 suite passes, the stand-in words updated: check_c69_runs, check_c69_gates, check_c69_page_browser, check_b148_words.
6. The migration test measures right after its own migration and never assumes it is the newest (Amendment 6): M lines.
7. j_106 W5 passes on a fresh copy twice; pr-suites and ci green; gate line staged; pushed.

**Checks and results** (Linux cloud lane, isolated copies only, never :4400; US$0, live AI off).
* check_cs106c_case_scores: 45/45 through `run-suites.sh --only` on a fresh copy, exit 0 (migration, pure, scores, lead, page, plus setup lines).
* j_106 on two fresh copies (`j106f1` :4476, `j106f2` :4477): W5 PASS both times; 5/10, exit 1 (baseline 4/10). W1-W4 wait on AS-1c's cited Express Entry release (and FO-15s for W4's panel).
* Suites of the touched files (`run-suites.sh --only`; `--changed` selects ALL because of the migration), at 622c3f12a8, all PASS: check_c69_runs 98/98, check_c69_gates 87/87, check_c69_page_browser 55/55, check_b148_words 13/13, check_as1m_eligibility_move 52/52, check_as1s_scores 34/34, check_as1c_express_entry_cited 14/14, check_fo8_prospect_won 44/44, check_csk1_client 64/64, check_csk1s_clients_browser 33/33, check_css1_index 55/55, check_csv1_inputs 100/100, check_sh3_resolver 85/85, check_prisma_schema 8/8, check_qa621_persona_door_production 16/16, check_pf23m_log_calls 15/15. At 9c04eb8e65 again: check_cs106c 42/42, check_c69_runs 98/98, check_csv1_inputs 100/100.
* `node product/tools/graph.mjs --check`: G1 0 · G2 0 · G4 0 · G5 0. `count-any.mjs --against origin/main`: 413 → 413.
* `typecheck.mjs` (api at CI's 12 GB heap, web): no new type errors (api's 15 known, web 0).
* Walk at 1440 px (Case officer, the copy :4478): case page → Case check from confirmed facts → the principal's result, the Points table (12 of 20, "Pass mark 10: at or above it") and "From the lead (release 3, 5 Dec 2026): Qualifies", "The lead's override: Does not qualify — Sample: …". Two fixes came from it (a raw code in the override line, the heading's release and date). A directly opened case shows no lead block. No page errors.

**Mutation** (each on check_cs106c_case_scores only, each reverted, then 31/0 again on the same copy :4479):
* the listener keeps nothing at creation → 5 FAIL (L kept, kept once, trigger, shown, 405 with the value unchanged);
* `assess()` ignores the spouse → 1 FAIL (P spouse line);
* the set-once trigger made permissive on the copy → 5 FAIL (L trigger, then the forged value shows up in the lead block);
* the `@All` 405 handler removed (server restarted) → 1 FAIL (405: the writes answer 404).

**Review and break round 1** (reviewer: Changes 4a5747130b; breaker: Changes 4a5747130b), answers:
* Reviewer I-1 = breaker I1 (the lead's result on any case of the client), fixed in 622c3f12a8: shown only on the case whose `case.opened` names it and the lead's prospect (the case opened from the offer); a second case on the same client shows none (new L fail line). Not filtered by combination, reason: that case is the lead's own person, and contract §3.2 has the case show the lead's result; each result carries its program name and release.
* Reviewer I-2 = breaker I2 (every lead grid shown as a ranking grid), fixed in 622c3f12a8: each lead grid is described from the lead's own release (label, model, pass mark, maximum, gap); an unknown model claims neither (P lines).
* Reviewer I-3 (a changed spouse answer never marked the run out of date), fixed in 9c04eb8e65: the run records its grids' facts, the spouse's with `for`, and reads each back for that person (P pass and fail lines). Covers P-1.
* N-1 (Allow header), N-2 (spouse page untested), N-3 = breaker N5 (fill after a case opened), breaker N3 (Invalid Date, raw label) and N4 (wrapping): fixed. Breaker N7 (the app role may insert a client with any value): noted, the app role is trusted to insert.
* P-2 = breaker 8 (no row-level security on `case_client`, now holding a copy of an RLS-protected result) and breaker 9 (an upper-case `?person=` id → 400): pre-existing, raised below.

**Round 2** (reviewer: Block 9c04eb8e65 on I-4; breaker: Approve 9c04eb8e65), answers:
* Reviewer I-4 (a spouse joining or leaving never marked the principal's run out of date), fixed in 46309b8c05: the principal's run on a grid with a spouse's factor records the spouse it read; a different spouse on the case now marks it out of date, "the spouse or partner on the case changed". Suite lines on the real list route (a run that read no spouse, on a case that now has one → out of date; one that read the current spouse → not) and a pure line.
* Breaker R2-3 (405 lost the problem format), R2-2 (an out-of-date line did not say whose answer changed): fixed in 984cc4608c.
* Reviewer N-4 = breaker R2-1 (the open-case route's body may name another principal, and that case would show the lead's result): FO-8's route, outside this row's touch list; the page never sends a principal. Raised below.
* The two-round limit reached: a fresh reviewer read the whole head 984cc4608c (REVIEW.md §6): Approve, 0 Important (`screens/CS-106c/fresh-review.md`). Its two Nits, left for when these files are next touched, with reason (no round left under the brief): N-1, the stand-in words kept in both `engine/eligibility/assess.ts` and `eligibility.tsx` (the API already returns `stand_in_words`; a page line could compare them); N-2, the I-4 suite lines build the spouse runs by copying `result_json` in SQL, so `run()`'s own spouse wiring is proved only by the pure `spouseCounts` line (needs a Sample grid with a spouse factor).

**Explainer.** On a case's eligibility page, staff now see the points behind the result (each factor, the total and how far it is from the pass mark) when the application's rules carry a points grid. When the client came from a won lead, the page also shows what the front office's assessment said at the time, with any override the consultant made there. That earlier result is kept exactly as it was and cannot be edited, and it never changes the case's own result.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (CS-106c only in its own row), open PRs (34, records PRs included; none names CS-106c; #5263 is FO-15s on the lead side, #4993 AS-1x on the engine), remote branches (no cs106c branch), main's code (`lead_assessment`, `From the lead`, `from_lead`: none) and qa/BUGS.md; none.

Docs read: none (no new library API: NestJS `@All` and `HttpException` as used elsewhere in api/src; Prisma Json fields as on `case_client.contact`; Playwright as the other browser suites).

Card: `MODULE.cases.rows/CS-106c.md` and `web/src/runtime/MODULE.rows/CS-106c.md` (row files, P-712).

**Questions**
* Question for the tech lead: the row's first Done-when line wants a case run "on the cited Express Entry release" equal to "AS-1c's worked profile". AS-1c's cited release is not on main (AS-1x #4993 is open, AS-1c's data part after it), so the suite proves the same path on its own Sample grid. Recommendation: accept the Sample-grid proof here and add one line to AS-1c's suite (a case run on its release equals its worked profile) when AS-1c merges. That keeps this PR off AS-1c's chain.
* Question for the tech lead: on main the lead side's door (`ConfiguratorEligibility.assess`) returns no scores. AS-1x #4993 makes it call `withScores` (Lead 18's Q4). Until then `prospect.won` carries an empty `scores` and "From the lead" shows no points table. The suite checks the case side shows exactly what the payload carried. Recommendation: nothing to do here; AS-1x fills it.
* Question for the tech lead: `case_client` (and `runtime_case`, `case_participant`) have no row-level security; the API's reach checks hold, but this PR copies the lead's result (from `fo_assessment`, which has RLS) into `case_client`. Recommendation: a CS-W follow-up row adding the firm policy to `case_client`; not in this PR's touch list.
* Question for the tech lead: `POST /api/runtime/clients/:id/open-case` (FO-8, `openCaseFromOffer`) accepts a `principal` and a `combinationId` in its body that replace the offer's. A hand-made call by staff with `agent/case:create` could open the offer's case for another named person, whose page would then show the lead's result (the page sends only `clientActor`). Recommendation: a small FO-8 follow-up that drops `principal` from that body, or checks it is the person made from the prospect.
* Question for the tech lead: `api/src/MODULE.configuration.md` says "`assessments.ts` imports them directly until CS-106c", but the row says assessments.ts is "already on the port after AS-1m". The case side assesses the case's pinned snapshot, and `EligibilityPort` takes release ids and facts. So this PR keeps the direct import. Recommendation: the Lead drops "until CS-106c" from that card line, or names a row to move the case side onto the port.

On the demo: open any case on a release with a score grid → Case check from confirmed facts → Run: the Points table under the rules; a case opened from a won lead that was assessed shows "From the lead (release N, date)" under the principal's result. Cost: US$0. Context share: medium.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQ9qaVMTmUSdXB8xQ7
