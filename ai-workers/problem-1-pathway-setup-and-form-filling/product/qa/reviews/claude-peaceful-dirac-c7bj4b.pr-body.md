Title: screens: R1.106, R1.107 — FO-15s Assessment panel on the lead and prospect, badge on the board and List

GET /api/front-office/prospects rows gain an additive field (`assessmentBadge`) and GET …/assessment/history gains `current`; no migration, no shared contract file changed.

**What and why.** FO-15s, the screen part of R1.106 (pathway assessment AS-1 on the lead) and R1.107 (AS-2, provincial streams), which qa's re-score on #5252 named as missing (Lead 31, 6 Dec). Built exactly to its BACKLOG row (`task-spec.py FO-15s`) on FO-15b's routes (#4932). Concept first: `product/screens/FO-15s/concept.md` (addendum to FO-4 r2), challenged by an independent Opus challenger (`challenge.md`: "Build after these changes", 1 Blocker and 5 Majors, each fixed and answered there, P-223 (4); no board, so no founder look).

**What a person can now do** (lead page and prospect page, section "Assessment", after Identity check):
* **Assess** (key `agent/assessment:run`) opens the right panel: tick the programs from `assessable` ("Assessment only" marked); one facts form for all chosen programs, grouped Principal / Spouse, prefilled from the stored answers, each question saying which program asks it; Yes/No, numbers and choices sent as their types; an answer emptied is cleared; text a number field cannot read is refused at the field; Run with no program says "Choose at least one program."; running a program again asks "Why run it again?" (the server's refusal shown at that field).
* **One card per program** (its current run): outcome word, reasons, missing answers as "Answer: …" links that reopen the form on that field, the rules met / not met with the official page and read date (or Sample), score grids (factor, points, maximum, "—" for a missing point, the total), "Release N · rules as of the run on <day>, by <name>", "Out of date" when a newer release exists.
* **The disclaimer** inside every card, labelled "Sample wording", with no close control (AG-3-27, AG-3-32).
* **Override** (key `:override`) with a required reason (refused at the field) and optional note: the card shows the consultant's word with "engine: <word>" beside it. **Mark reviewed** (key `:review`): "Reviewed by <name> on <day>". **History**, newest first, with each run's reason; Show older.
* **The badge** (AG-3-36): the word only, P-236's words (Qualifies / Can't tell yet / Does not qualify, Not assessed) on the panel, the board card and the pipeline List row; never a number. No view key: no badge and no request.

**API (outside the row's Touch list, said plainly):** `badgesOf` in `assessment/service.ts` (one DISTINCT ON read of the newest live run per person and program, over merge chains; the same roll-up as `GET badge`) feeds `assessmentBadge` on `GET prospects` rows, for a reader with `agent/assessment:view` only (challenge B1: STANDARDS §2 "one request per screen view, not per row"; breaker M2: no cap, 21,000 runs under 1 s). `GET history` adds `current` (each program's current run, whole, challenge M1). Both additive.

**Plan:** concept → challenge → contract and badge → run sheet → panel and cards → board and List line → browser check → reviewer and breaker → fixes with fail tests → round 2.

**Checks** (isolated copies, never :4400; live AI off; US$0):
* `tests/check_fo15s_assessment_browser.ts`: **56/56, exit 0** on f0a076cdf0 (the CI fix below), twice, each on a fresh isolated copy; before it **56/56, exit 0** on the approved head cea7705854, twice, each on a fresh isolated copy (`isolated.sh screens_fo15s 4561`, started fresh before each run); earlier heads 45/45 (round 1) and 55/55 (round 2) ( the first runs failed on test data only: an upper-case email, an ambiguous "Assess" locator).
* Related suites, `run-suites.sh --only` on 89970405a0, exit 0: `check_fo15b_assessment_api` 40/40, `check_as2c_client_copy` 39/39, `check_fo2p3_prospects` 44/44, `check_fo2b_corporate` 61/61, `check_fo2pv_prospect_value` 27/27, `check_fo4_sales_browser` 47/47, `check_fo4p2b_prospect_activity_browser` 30/30, `check_fo4sf_source_filter` 34/34, `check_pf28_inputs` 51/51, `check_qa779_person_email_browser` 15/15, `check_r130_prospect_source` 32/32. `--changed` selects ALL (509, a shared file), so per `/next` §4 only the touched files' suites ran here; the PR's check runs the rest.
* `typecheck.mjs`: PASS (no new errors, 15 known). eslint on the changed files: clean. `graph.mjs --check`: exit 0. `count-any.mjs`: 413 → 413.
* Journeys: `j_107` (isolated j107 :4477) **23/23, exit 0**: no step names FO-15s (W5 names FO-15a, FO-15b, AS-2c). `j_106` (isolated j106 :4476) **4/10, exit 1**, unchanged: W4 names FO-15s but fails on "Express Entry among them" (no Express Entry release until AS-1c); W1-W3 wait on AS-1c and AS-1s, W5 on CS-106c.

**Done when** (the row's lines, each a pass and a fail in `check_fo15s_assessment_browser.ts`):
* Fill facts, run two programs, see the breakdown and the disclaimer: J1 (two cards, cited rules, the disclaimer in each with no close) | fail: Run with no program, nothing run. Breakdown: J6 on a Sample grid at the browser edge (see deviation 2) | fail: a missing point is "—", never 0.
* Leave a fact empty and see it named and linked: J2 (link focuses its field) | fail: no link on the fully answered card.
* Override with no reason, refused at the field: J3 fail | pass: with a reason, the consultant's word and the engine's.
* A junior role sees no Override button: J4 fail (Case Officer: no Override, no Mark reviewed) | pass: the Owner sees both.
* The board card shows the badge and no number: J5 (board and List) | fail: no digit; a role without the view key gets no badge and no request; the Owner's board asks no assessment route (B1).
* Keyboard-only, axe-core, 375/1024/1440: keyboard-only and mouse walks at 1024 and 1440 (focus returns to Assess); axe-core (WCAG 2.2 AA) clean on every state incl. a 10-link card at 375; no sideways scroll at 375, 1024, 1440 with a 476-character word in a reason and a note.
* Also: M2 an emptied answer cleared; M3 a stored value the form cannot show is kept; J7 a run again needs a reason, History shows it.

Mutation: a missing point shown as "0" instead of "—" (`assessment/contract.ts` `points`) -> check_fo15s_assessment_browser fails J6 fail (55 passed, 1 failed, exit 1); restored -> 56/56. Also each round-1 and round-2 fix's new check fails on the code before it (the reviewers checked M1, M2, B1, the 20,000-run cap and the "7e" box against the earlier heads).

No "Completes:" line: R1.107 still needs AS-2cs (Share with client); R1.106 needs AS-1c, AS-1s and CS-106c.

Stop after 3 tries on the same test, then ask the tech lead.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("FO-15s", "Assessment panel"), open PRs (the desk's check 03:0x IST: none names FO-15s), main's `web/src` ("assessment" under modules/front-office: none), qa/BUGS.md; none.

Docs read: none (no new library API: React Query useInfiniteQuery/useQueries, Radix Panel, Playwright route and Prisma $queryRaw as already used in this app).

Card: `api/src/front-office/MODULE.rows/FO-15s.md`, `web/src/MODULE.rows/FO-15s.md` (P-712).

Checks changed: one new check (`check_fo15s_assessment_browser.ts`). No suite left the run.

On the demo: http://localhost:4400 › Front office › Leads › a lead › Assessment › Assess (needs a released assessable program: Demo › Reset to the six, then the provincial streams' loader); Pipeline shows the badge on an assessed person's card.

Cost: US$0 (live AI off). Context: about 55% of this session's window.

**Explainer**
What changed: staff can assess a lead or prospect against the released programs on screen, read each program's result with its cited rules and the disclaimer, override with a reason, mark it reviewed, see the history, and see the verdict word on the board.
Why: R1.106 and R1.107 had the assessment only as an API; AG-3-20/21/27/32/33/34/36 ask for it on screen.
What could break: `GET prospects` does one more read per call for readers with the view key (one query, measured under 1 s with 21,000 runs); the board's cards and the List rows gain one line.

**Deviations, said plainly:**
1. Files outside the Touch list: `api/src/front-office/assessment/service.ts` and `api/src/front-office/sales/prospects.ts` (the badge without a request per card, challenge B1; `current`, challenge M1), the pipeline List row (the row's "the list"), the prospect page (FO-4 r2's one record screen: lead and prospect).
2. "Journeys on the fake": the real run route refuses the fake's release ids, so the walk runs on the real routes with two cited provincial streams (stronger proof; the reviewer agreed). No released program has a score grid yet (AS-1c), so the score table is walked on a Sample grid put into the history answer at the browser's edge (scaffolding, P-33, until AS-1c).
3. FSW's gap to pass is not shown: the port's GridScore carries no pass mark; showing it would invent one. Question 1.
4. The badge word follows AG-3-36 (word only), not AG-02's "close - missing X".

**Questions for the tech lead** (recommendation first):
1. FSW gap to pass: add a cited `pass_mark` to the port's GridScore in AS-1s/AS-1c, then the card's gap line. Recommend: a follow-up row.
2. Follow-up rows to name: factor labels on score lines (AS-1c), the badge on the Leads list, the expert's disclaimer wording, "Show older" focus on the last page (minor).
3. The concept's Agreement line under P-223 (4) is yours to record.
4. AG-3-36's "version-stamped and disclaimer-bearing" badge: recommend reading it as satisfied by the card behind the badge (release, date, disclaimer one click away) and recording that reading; else a row for a tooltip with the release and the disclaimer.
5. Test follow-ups from the fresh reviewer: a run from the prospect page checks `fo_assessment.prospect_id`; record console errors (or JOURNEY_STRICT=1).

**CI fix (f0a076cdf0):** the full check on f17faf2b1a failed two sweeps with a code cause: `check_b148_words.ts` (P-236: the outcome words are Qualifies / Can't tell yet / Does not qualify, from `contracts/case-check-words.ts`; the first draft used the older words) and `check_bk2_fold_outs.ts` (the Rules and History fold-outs now use `components/fold-out.tsx`). Both pass after it; eslint and types clean. Reviewed on its diff: **Approve f0a076cdf0**, 0 Important, 1 Nit (fixed, records only) (`review-r3.md`).

**Review rounds**
* Challenge (concept): Build after these changes, 1 Blocker + 5 Major, all fixed (`challenge.md`).
* Round 1 on 89970405a0: reviewer **Changes** (1 Important: tests did not prove B1, M1, M2; 3 Nit), breaker 4 Major + 5 Minor; all answered in `answers-r1.md` (fixed in f104e65a24, each with a fail test; one minor left with a reason).
* Round 2 on f104e65a24 (diff only): **Block** (1 new Important: a "7e" number box, once emptied, stayed refused); fixed in cea7705854 with a fail test.
* Fresh reviewer, whole head cea7705854 (REVIEW.md §6, after round 2): **Approve**, 0 Important, 2 Nit (a run from the prospect page is not tested; the check records page errors, not console errors), journey score 9/10 (`review-fresh.md`). The Nits are left for a follow-up so the approved code head does not change; commits after cea7705854 are records only (this file, the comments file, `review-fresh.md`).
* Fresh reviewer's question: AG-3-36 says the board badge is "version-stamped and disclaimer-bearing"; the concept (BR-9) and the build show the word only. Needs a row or a recorded reading (Question 4).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTimp2FkpYBtMEem6B
