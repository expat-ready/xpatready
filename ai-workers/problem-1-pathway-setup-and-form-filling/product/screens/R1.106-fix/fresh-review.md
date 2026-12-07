# Fresh review: PR #5514, R1.106 fix (QA-899..QA-902, the FO-15s Assessment panel)

Fresh reviewer (REVIEW.md §6, chosen by Lead 43 after round 2 ended in Block), 6 Dec 2026. Whole head
`16171e4f584e13c9d4030326301de2c86b5da0bd` against merge-base `38e696f279`. Formed without reading the earlier
review records (`review.md`, `break-report.md`, `journey-test-reviewer-*.md`). Risky PR: migration + EligibilityPort
shared contract (REVIEW.md §5).

**0 Important, 2 Nit, 0 Pre-existing**

**Verdict: Approve** (Ship). No open Important, so nothing on the risky paths is left to resolve.

## What I ran (all on this head, live AI off, US$0, never :4400)
* `tests/check_r1106_grid_words.ts`: 31/31 pass. `tools/express-entry-grids.py --check`: exit 0. `tests/check_as1c_express_entry_cited.ts` (pure): 22/22. `tests/check_as1m_eligibility_move.ts` (port contract, fake + adapter): 52/52.
* qa's Done-when walk `tests/qa/r1106_screens_walk.ts` on isolated `fresh106` :4495: **34/34 pass** (lead and prospect; S1 words + "—" totals, S2 factor/grid words, S3 rule page + date + quote, S5 400/1024/1440 no sideways scroll, axe serious/critical none, no page error). The migration applied on the fresh database.
* My own walk (scratchpad `js/walk2.mts`, isolated `fresh106b` :4496, 1024 px): the Assess sheet's 40 questions are all in words (0 data keys); age 30 answered, Run took 638 ms; totals read `—` (CRS, every line waiting) and `12 so far` (FSW); keyboard focus on "Sources of the points (25)" + Enter opens it: one page heading (canada.ca crs-criteria) and 25 lines, each with section, date read and the quote in quotes; axe on the open panel: none; no sideways scroll at 1024 or 512 px (200 % zoom of 1024); no console or page error.

## Code read (root cause or symptom)
* **QA-899, root cause.** The grid file gains `factors[].label` (stored `score_factor.label`, in the import hash: W1) and the port's `ScoreLine.words` / `GridScore.words` (`eligibility.door.ts:75`); the panel shows `l.words ?? l.factor`, `g.words ?? g.grid` (`assessment-panel.tsx:166,177`). Labels end "(Sample wording)", per Lead 43's ruling; no citation is claimed.
* **QA-900, root cause.** Engine lines carry the band's (else the factor's) `SourceRef` whole (`scores.ts:115,147,191`); the adapter passes it through `RuleSource.safeParse`, dropping a citation the port would refuse instead of failing the run (`eligibility.door.ts:80-83`, W3). Rules now show section and quote (`assessment-panel.tsx:152`).
* **QA-901, root cause.** `factWords` (`eligibility.door.ts:20`): library meaning, then the grid's `fact_words`, then the key, used for required facts and FACT_MISSING alike. The import refuses a `fact_words` key no factor reads (`library-score-grids.ts:165-176`).
* **QA-902, root cause.** The port carries the engine's `complete` (`eligibility.door.ts:75`); `totalWords` (`contract.ts:64-67`) reads `—` / `N so far` / total; old runs without `complete` keep their stored total unless every line is missing (documented, W4).
* **Migration** (`20261206190000_…/migration.sql`): additive nullable columns, CHECKs that hold for every existing (null) row, no data rewritten, hashes of old grids unchanged (`gridOf` writes the keys only when set, W1); `rollback.sql` drops constraints, columns, functions and the migration row. Keeps data. **Port contract**: new fields optional, so stored results still parse; the won event strips them to its strict four fields (`service.ts:141-144`, `ports/events/sales.ts:115`).
* No new per-row requests; no authorisation change (the panel reads the same routes).

## Findings
1. **Nit, test proves nothing (partly), `ports/contracts/eligibility-port.contract.ts:54`.** The new "each grid says whether its total is complete" clause is `r.scores.every(...)`; the fake adapter returns `scores: []` (`tests/check_as1m_eligibility_move.ts:200`), so for it the clause holds over an empty list. Fix: give the contract harness one profile with a grid (or assert `r.scores.length > 0` where the harness has grids). The behaviour itself is proved by W3/W4 and qa's walk.
2. **Nit, weak assertion, `tests/qa/r1106_screens_walk.ts:71`.** The S2 "source on screen" check is `/canada\.ca|source|read \d/i` on the closed grid; it passes on the summary text "Sources of the points", never opening it, so the walk does not prove a score line's quote is on screen. Fix: open `[data-score-sources] summary` and assert one `[data-score-quote]` is visible. (My walk opened it: 25 lines, every one with a quote.)

## D1–D20 (this fix's scope)
D1 fit: met, the four rows' Expected all seen on screen · D2 data: met, import refuses unread fact_words, empty/hidden labels (W1) and the DB CHECKs back it · D3 reuse: met, one wording source per fact (library first) · D4 rules: n/a, no rule change · D5 stability: met, refused citation leaves the run working (W3) · D6 governance: met, words travel with the grid's import hash and second-person approval · D7 AI: n/a · D8 orientation: unchanged · D9 flow: met, missing answers link to the sheet · D10 language: met, 0 data keys on sheet, table, missing list · D11 feedback: met, "so far" and "—" · D12 visual: met, team components (FoldOut, Pill, Table) · D13 a11y: met, axe clean, keyboard opens sources, 400/512/1024/1440 · D14 team look: met · D15 speed: met, run 638–793 ms · D16 tests: met with Nits 1–2 · D17, D20: simulated only · D18 provenance: met, page, section, date, quote per line · D19: n/a (one screen).

## BIC-01–BIC-20 (EXPERIENCE.md §6)
N/A: FO-15s is a front-office (sales) screen, and §6 is scoped to case-side screens.

## Journey score (reviewer, journey-test skill)
**8.5 / 10, pass** (no criterion at 0): `journey-test-fresh-reviewer-2026-12-06.md` beside this file.

## Questions (left-out work, P-582; not findings)
* The demo shows the words only after both grid files are imported again (the label is in the hash, W1) and Express Entry is released again: who does that on the demo, and when?
* Runs stored before this change with some lines missing still show their stored total without "so far" (`contract.ts:62-63`): accepted as history, or a backfill row?
* The case-side score table (`web/src/runtime/eligibility-scores.tsx`) is not touched; whether it needs the same words is for the Lead to decide.

## Could not check
The graph step (P-86): `graph.mjs` rewrites `qa/GRAPH.md`, which I may not write. A real screen reader. An intended user's unaided walk (D17, D20 stay with the founder).

Fresh reviewer: Approve 16171e4f584e13c9d4030326301de2c86b5da0bd
