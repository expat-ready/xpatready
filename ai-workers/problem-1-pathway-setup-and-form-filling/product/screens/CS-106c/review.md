# CS-106c review, round 1 (R1.106: the case's scores and the lead's result on the case check page, C6.9)

Head `4a5747130bea01a3d9dd1d948b89bd87b04860e3` on `claude/runtime-cs106c`, against `origin/main`. Full review (REVIEW.md §6 round 1).
Line numbers are from the reviewed SHA (`git show 4a5747130b:<file>`); the shared checkout had uncommitted edits to four of these files during the review, which are not reviewed here.
Risky PR (schema column, migration, trigger): every Important must be fixed or resolved with a reason before Approve (REVIEW.md §5).

**3 Important, 3 Nit, 2 Pre-existing.** Verdict: **Changes** (Ship after fixes). Journey score 8/10 (`journey-test-reviewer-2026-12-05.md`; passes the journey bar, but the Important findings stand).

## Done-when lines, checked
| Line | Proof | Held? |
|---|---|---|
| Case run on the cited Express Entry release = AS-1c's worked profile | S lines on a Sample grid only (7 + 5 = 12 of 20) | Not provable on main: see Question 1 |
| Lead's result beside it after `prospect.won`, read-only (PUT → 405) | L lines; my probe: GET 200, HEAD 200, PUT/PATCH/POST/DELETE/OPTIONS 405 | Yes. `@All` after `@Get` does not hide GET or HEAD (Express takes the first matching route) |
| A case without a lead shows no "From the lead" | L fail line (API) and page fail line | Yes |
| A lead override shows as the lead's; the case run's outcome is the engine's own | L pass and fail lines | Yes |
| Every C6.9 suite passes, stand-in words changed in expectations only | Fresh copies (my runs): `check_c69_gates` 87/87 (:4436), `check_c69_page_browser` 55/55 (:4437), `check_c69_runs` 94/94, `check_b148_words` 13/13 | Yes. On the used :4478 copy, gates was 80/83 and page 49/54. That copy's release 4 carries the suite's Sample grid, so a below-pass-mark total turns the outcome into "Does not qualify" (AS-1s). This is copy state, not code |
| Migration test right after its own migration, never assumed newest | M lines | Yes |

## Findings
**I-1. Important: data shown for the wrong person (bug class: wrong record shown).** `api/src/assessments.ts:83-93` (`fromLead`) shows the client's kept value to the principal of *any* case on that client, for *any* program. It never checks that the principal is the lead's person, or that a result's `combination_id` is the case's combination. Seen on :4478: case C-2026-00013, principal "Someone Else Entirely", shows "From the lead (release 3, 5 Dec 2026) … Visitor visa: Qualifies" and the lead's override reason, which belong to the lead "Lena Sample". The breaker found it first (break-report #1). I reproduced it, with screenshot `lead-1024`. **Fix:** return `from_lead` only when the case's principal is the client's own person (the subject FO-8 made from the won prospect, via `foPersonId` or the prospect link), and keep only the results whose `combination_id` is the case's pinned combination. Add a fail line to the suite: a second case on the same client with another principal, and a case on another combination, both give `from_lead: null`.

**I-2. Important: a pass-mark grid labelled as a ranking (bug class: false statement from missing data).** `web/src/runtime/eligibility-scores.tsx:32-33, 53-54`. The lead's grids arrive as `{grid,total,lines}` only (`ports/events/sales.ts:120`, strict `WonAssessment`), with no `selectionModel`, `passMark`, `maximum` or `label`. So `fixed` is false for every lead grid. An FSW (Federal Skilled Worker) lead grid would show "Ranking total" and "A ranking total: no pass mark", which is false for a pass-mark grid, under a heading made from the key ("Fsw selection"). Today this is latent, because the door returns no scores until AS-1x (#4993). It becomes visible the day AS-1x merges. Breaker #2; I confirmed it from the schemas. **Fix:** in `fromLead`, add each grid's `label`, `selectionModel`, `passMark` and `maximum` from the release snapshot it names (`release_id`), on the server. If the model is unknown, show only "Total", with no ranking or pass-mark sentence. Add a page or API line with a forged FIXED_PASS_MARK lead grid.

**I-3. Important: a run not flagged out of date when the spouse's answer changes (bug class: stale result not flagged, BR-13).** `api/src/assessments.ts:112` now passes the spouse to `assess()`, so the principal's grids and outcome read the spouse's facts. But the run's `inputs` (`:125`, `inputsOf` at `engine/eligibility/assess.ts:104-108`) list only the principal's gate facts. `fresh()` (`:217-219`) therefore never compares the spouse's answers. My pure probe (`assess` and `outOfDate` from the head, Sample grid, spouse factor 3 points, pass mark 5): when the spouse's answer changes, the total goes from 7 to 4 and the outcome from LIKELY_ELIGIBLE to NOT_ELIGIBLE, yet `out_of_date` stays false. Staff would see the old result with no "out of date" mark. **Fix:** record the facts the grids read in `inputs`, each with its `about` subject: the spouse's factor facts plus the facts `withSpouse` reads (marital status, accompanying, Canadian status). Make `fresh()` read each input for its own `about`. Add a fail line: change the spouse's answer, and the principal's run reads out of date.

**N-1. Nit: no Allow header on the 405 (bug class: protocol detail).** `api/src/assessments.ts:249` answers 405 without `Allow: GET, HEAD` (RFC 9110 §15.5.6). Fix: set the header. Breaker #6.

**N-2. Nit: a test label promises a check it does not run (bug class: test proves less than its name).** `tests/check_cs106c_case_scores.ts:222` is named "… and not on another person's", but it checks only the principal. Fix: add `?person=<spouse>` → `from_lead === null` on a case with a spouse, or rename the line. (The I-1 fix needs that case anyway.)

**N-3. Nit: the kept result can be filled after the case opened (bug class: missing guard).** `api/src/case-clients/prospect-won.ts:92` fills a null `lead_assessment` on a won-again delivery even when the client already has a case. Contract §3.2 makes overrides the case's from that point on. Fix: guard with the same `case.count` check as the rename step just above it. Breaker #5.

**P-1. Pre-existing: the principal's own grid facts are not in the run's inputs either** (AS-1s's `withScores` on case runs). The same class as I-3; I-3's fix covers it, so no separate row is needed if fixed together.
**P-2. Pre-existing, but this PR spreads it: `case_client` has no row-level security** (break-report #8). CS-106c copies front-office outcomes and override reasons, which sit under RLS in `fo_assessment`, into this table. The API's `reach` check holds (client 403, other firm 404, both tested). Log a row for RLS on `case_client`.

Checked and fine: the migration only adds a nullable column (no table rewrite) and a rollback; the set-once trigger fires on any SET of the column. The app's runtime role cannot set `session_replication_role` or disable a trigger (`20261116013000_pf12_firm_walls` header). No program key or number is written in engine or web code (P-319: grid model enum only). No raw code or ISO date is shown (outcomes through `outcomeWord`, dates as "5 Dec 2026"). The stand-in words match in engine and page. `graph.mjs --check` gives G1 0, G2 0, G4 0, G5 0.

## Scores (D1-D20; D17 and D20 simulated only)
D1 Requirement fit ½ (scores and lead block built; I-1, I-2) · D2 Data integrity ½ (I-1; set once holds) · D3 Reuse 1 (one `ScoreTable` for both) · D4 Rule integrity ½ (I-3) · D5 Stability 1 (405; parse failure → null) · D6 Freshness ½ (I-3) · D7 AI trust N/A (rules only, US$0) · D8 Orientation 1 · D9 Flow 1 ("run the case check for that") · D10 Language 1 · D11 Feedback 1 ("—" while waiting, gap words) · D12 Visual 1 (`direct-1024`) · D13 Accessibility 1 (axe 0 at 1440 and 400; no sideways scroll at 1440, 1024 and 640) · D14 Team look 1 · D15 Speed 1 (content visible in about 0.4 s) · D16 Testability ½ (N-2; I-1 and I-3 have no failing case) · D17 simulated, 1 · D18 Provenance ½ (I-1 attributes the lead's result to another person) · D19 Closure ½ (the lead's scores wait on AS-1x) · D20 simulated, 1.

## BIC (EXPERIENCE.md §6)
BIC-03 No stale answers: **Not met** (I-3). BIC-04 Incomplete is normal: Met ("—", "Total so far", gap worked out once every line is answered). BIC-11 One primary action: Met. BIC-13 Errors say what and how: Met (the 405 detail says what to do). BIC-14 Help in place: Met (C6.9 page suite). BIC-18 States drawn: Met (no lead → no block; no grid → no table). BIC-19 Low load: Met (`lead-1024`, `direct-1024`). BIC-20 Keyboard: Partly (the C6.9 suite's keyboard lines pass; the new block has no controls; no hand walk). BIC-01, 02, 05-10, 12, 15-17: N/A (no answers, documents, signing or filing on this page).

## Questions for the tech lead (left-out work, P-582)
1. Done-when line 1 (cited Express Entry release = AS-1c's worked profile) cannot be met on main, and AS-1c is not on this row's waits-on list. I accept the Sample-grid proof for the code path. Also nothing compares the case side's total with the lead side's total, because the lead's scores are empty until AS-1x. I agree with the builder: add that line to AS-1c's or AS-1x's suite (the X-row).
2. `api/src/MODULE.configuration.md:22` says "`assessments.ts` imports them directly until CS-106c", but this PR keeps and widens the direct imports (`FAIL_BEATS_MISSING`, `GridScore`). The row says it is "already on the port", which is not true on main. The port takes release ids, not the case's pinned snapshot. The Lead either drops "until CS-106c" or names a row that moves the case side onto the port.
3. "Each person's case assessment page" in row (2): the build shows the lead's block on the principal's page only, and on the spouse's page not at all, though the lead's result covers both. That is a reasonable reading; the Lead confirms it.

## Not checked
No visible-browser walk by hand, no keyboard-only walk by hand, and no 200 % zoom check on the new block (640 px width checked instead). No screen reader. Intended users (D17, D20) stay with the founder. No race test of two `prospect.won` deliveries on a held client.

Reviewer: Changes 4a5747130bea01a3d9dd1d948b89bd87b04860e3
