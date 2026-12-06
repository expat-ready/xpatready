# CS-106c fresh review (R1.106: the case's scores and the lead's result on the case check page, C6.9)

Head `984cc4608ca3588ffeacc96d2d832da3c48d597f` on `claude/runtime-cs106c`, whole change against `origin/main` (`git diff origin/main...984cc4608c`, 14 files). REVIEW.md §6: two rounds were used, and this is a fresh reviewer with no earlier round on this PR.
This PR is risky: it adds a schema column, a migration and a trigger. REVIEW.md §5 applies: every Important must be fixed or resolved.

**0 Important, 2 Nit, 0 Pre-existing.** Verdict: **Approve** (Ship). Journey score **9.5/10**, no criterion at 0 (`journey-test-fresh-reviewer-2026-12-06.md`).

I formed my own view before reading `review.md` and `break-report.md`. Not re-raised, because they are already with the tech lead:
- AS-1c's cited release is not on main;
- the lead side returns no scores until AS-1x (#4993);
- MODULE.configuration.md's wording;
- `case_client` has no row-level security;
- `openCaseFromOffer`'s body (R2-1 / N-4).

## Done-when lines, checked
| Line | Proof | Held? |
|---|---|---|
| A case run on the cited Express Entry release shows AS-1c's worked total | Proved on a Sample grid only (S lines: 7 + 5 = 12 of 20, pass mark 10) | Known open item (above), not a finding |
| The lead's result appears beside the case's after `prospect.won`; read-only (PUT → 405) | L lines. My curl on :4487: GET and HEAD 200; PUT, PATCH, POST and DELETE 405 `application/problem+json` with `Allow: GET, HEAD`; a client 403 | Yes |
| A case without a lead shows no "From the lead" | API and page fail lines; my walk of the direct case | Yes |
| A lead override shows as the lead's; the case run's outcome is the engine's own | L pass and fail lines (no `assessment_override` row; the run says "Qualifies"); seen on the page | Yes |
| Every C6.9 suite passes, stand-in words changed in expectations only | My runs at this head: `check_c69_gates` 87/87, `check_c69_runs` 98/98, `check_c69_page_browser` 55/55, `check_cs106c_case_scores` 45/45 | Yes |
| Amendment 6: the migration test measures right after its own migration and never assumes it is the newest | M lines: before the migration, no column; after it, column, check and trigger; it does not apply twice; `migrate diff` is empty | Yes |

## The risky parts, read line by line
- **Migration** (`prisma/migrations/20261205230000_cases__cs106c_lead_assessment/migration.sql`). It adds a nullable `jsonb` with no default, so there is no table rewrite and no data is lost. The object check runs on an empty column. The `BEFORE UPDATE OF lead_assessment` trigger refuses a change, or a set-to-null, once a value is held; null → value is allowed once. The function is not SECURITY DEFINER. Its stamp is later than main's newest migration (`…213000_shared__pf118_analytics`). `rollback.sql` drops the trigger, function, constraint and column. The header says to remove the `_prisma_migrations` row by hand.
- **Listener** (`api/src/case-clients/prospect-won.ts:93`). The kept value is filled only when it is null, a payload exists, and the client has no case yet. A client is keyed by `prospectId`, so one client holds one lead's result. The case count runs without the case-open lock. I checked the window this leaves: the payload is the newest `prospect.won` row, so it was made before any case opened, and nothing wrong can be shown.
- **Authorisation.** `lead()` and `list()` both `reach(…, "officer")` first. The `@All` 405 handler (`api/src/assessments.ts:312`) reads no data, so answering any caller leaks nothing.

## Earlier Important findings: each really fixed?
| # | What I checked at this head | Result |
|---|---|---|
| I-1: the lead's result shown on another person's case | `fromLead` (`api/src/assessments.ts:135-150`) returns a value only for the principal, and only when this case's own `case.opened` event names this case and the lead's `prospect_id`. On my copy, the second case on the same client ("Someone Else Sample") shows no block at 1440, 1024 or 400 px. `?person=<spouse>` → null (suite). | Fixed, root cause |
| I-2: the lead's grids shown as a ranking | `leadGrids` describes each grid from the lead's own `release_id` (same workspace, never the newest release). The page says "Ranking total" only for `DRAW_RANKING` and gives the gap only for `FIXED_PASS_MARK` (`web/src/runtime/eligibility-scores.tsx:33`). The P lines cover a described grid, an unknown grid and a grid still waiting for a fact. | Fixed, root cause |
| I-3: the spouse's facts missing from the run's inputs | `gridInputs` records the principal's factors, the spouse's factors (`for: spouse`), the "with spouse" inputs, and the inputs of derived facts. `staleOf` reads each fact again for its own person. `fresh()` uses it, and so do override and review. The out-of-date line names whose answer changed (R2-2). | Fixed, root cause |
| I-4: a spouse joining or leaving not making the run out of date | The run records `spouse` when the principal's grids have a spouse factor (`:186`). `fresh()` flags `spouse_changed` when the spouse now on the case differs (`:287`): joined, left, or changed role through `filing-changes.ts` (`spouseOf` reads the role now). The S lines show a recorded `null` against a spouse now on the case → out of date, and a run made before CS-106c → never compared. | Fixed, root cause (test depth: N-2) |

## Findings
**N-1. Nit: the same wording kept in two places (bug class: duplicated literal, drift risk).** `web/src/runtime/eligibility.tsx:37-38` repeats SI-1's words from `engine/eligibility/assess.ts:22`. The API already returns them as `stand_in_words` (`list()`), and no line checks that the two copies match. **Fix:** render `q.data.stand_in_words` where the list is loaded. Or add one page-suite line comparing the page's words with the API's.

**N-2. Nit: the I-4 test checks less than it says (bug class: test proves less than end to end).** `tests/check_cs106c_case_scores.ts:170` builds its two runs by inserting `spouse` into a copied `result_json` with SQL. `run()`'s own wiring, `spouseCounts(s, c, person) ? { spouse }` (`api/src/assessments.ts:186`), is covered only by the pure `spouseCounts` line, because the copy's Sample grid has no spouse factor. **Fix (when this suite is next touched):** release a Sample grid with a SPOUSE factor, run the check, add the spouse, then read the list and see `spouse_changed`.

## Scorecard
D1 Requirement fit 1 · D2 Data integrity 1 (kept once, trigger and check) · D3 Reuse 1 (one `ScoreTable` for both) · D4 Rule integrity 1 · D5 Stability 1 (405 problem+json; a stored value of the wrong shape → not shown) · D6 Freshness 1 (I-3, I-4) · D7 AI trust N/A (rules only) · D8 Orientation 1 · D9 Flow 1 · D10 Language 1 · D11 Feedback 1 · D12 Visual 1 (`lead-1440`) · D13 Accessibility 1 (axe 0 on 9 states) · D14 Team look 1 · D15 Speed 1 (about 0.3 s) · D16 Testability ½ (N-2) · D17 simulated only · D18 Provenance 1 · D19 Closure ½ (the lead's scores wait on AS-1x, already raised) · D20 simulated only.
BIC checks: 03 No stale answers **Met** · 04 Incomplete is normal Met ("—", "Total so far") · 11 One primary action Met · 13 Errors say what and how Met · 14 Help in place Met (C6.9 page suite) · 18 States drawn Met (no lead → no block; no grid → no table) · 19 Low load Met · 20 Keyboard Partly (page suite keyboard lines pass; no walk by hand) · 01, 02, 05-10, 12, 15-17 N/A.

## Questions (left-out work, P-582)
None new. The known items above are already with the tech lead.

Not checked: a visible-browser walk, 200 % zoom, a real screen reader, an intended user's walk.

Fresh reviewer: Approve 984cc4608ca3588ffeacc96d2d832da3c48d597f
