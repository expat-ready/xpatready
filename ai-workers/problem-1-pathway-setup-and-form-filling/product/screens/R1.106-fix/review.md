# Review: R1.106 fix (QA-899 to QA-902, the FO-15s Assessment panel), round 1

Reviewer (did not build it) · commit `b36ee2e320222e5d15cd993fa137f0a76bcf1afd` · 6 Dec 2026 · diff `origin/main..b36ee2e320`.
**Risky PR** (REVIEW.md §5: a migration, `20261206190000_library-score-grids__r1106_grid_words`): each Important must be fixed before Approve.

**2 Important, 2 Nit, 1 Pre-existing.** Verdict: **Ship after fixes** (Changes).

## Findings

1. **Important: QA-900 (no source or quote on score lines) is only half fixed: score lines show no quote.** Bug class: citation dropped on the way.
   Fixes the symptom, not the root cause. QA-900 expects each score line to name "page, section, quote and date as stored (every line's
   `source_ref` holds them)"; P-170 (cite page, quote and date). The grid files hold a quote on every factor and band (`crs.age`: "Age | 100 | 110"),
   but `engine/eligibility/scores.ts:65` `sourceWords` writes only `url §section, date`, so the new "Sources of the points" fold-out
   (`assessment-panel.tsx:175-181`) shows e.g. "Age (Sample wording): https://www.canada.ca/…/crs-criteria.html §A. Core/human capital factors, 2026-12-05",
   with no quote (seen on rev106: `[data-score-source]` text). The quote is shown on rules only. The walk's check does not prove it either:
   `tests/qa/r1106_screens_walk.ts:489` tests `/canada\.ca|source|read \d/i` against the grid's text, and the closed fold-out's summary
   "Sources of the points (25)" matches `source` by itself. That check passes even when the fold-out is empty (test proves nothing).
   **Fix:** carry the quote on the line (`sourceWords` adds `: “quote”`, or a separate `quote` on the port's ScoreLine, max 2000 characters);
   make S2 read `[data-score-source]` and require `canada.ca`, a date and a quote. Add a pure check in `check_r1106_grid_words.ts` (W3)
   that a cited line's `source_ref` carries its quote.
2. **Important: the hand-edited grid files break AS-1c's generator check.** Bug class: generated file edited by hand.
   `samples/score-grids/express-entry-{fsw,crs}.json` gain `label` and `fact_words`, but `tools/express-entry-grids.py` (which writes those files)
   is unchanged. `tests/check_as1c_express_entry_cited.ts` C5 now FAILs ("DIFFERS samples/score-grids/express-entry-fsw.json … crs.json"):
   21/22 at b36ee2e320, 22/22 on origin/main. The next run of the generator would also erase the new wording.
   **Fix:** write the labels and fact_words in `express-entry-grids.py` and regenerate (`--check` then prints "same").
   *Note:* the branch already has `0948022127` ("the grid files' Sample wording written by tools/express-entry-grids.py (AS-1c C5)"). I did not review it. Round 2 checks it.
3. **Nit: a stored run from before this change reads "N so far" even when its score is complete.** Bug class: wrong fallback for legacy data.
   `web/.../assessment/contract.ts:61-66` `totalWords`: when `complete` is absent, any line with points `null` counts as waiting. But a spouse line
   that is not counted (single applicant) also has `points: null` (`engine/eligibility/scores.ts:189`, `state: "not_counted"`). So an
   older, fully answered CRS or FSW run reads "450 so far" where it used to read "450". This only affects runs stored before the change, and it
   understates rather than overclaims. **Fix:** when `complete` is absent, show `points(g.total)` (or "—" only when every line is null).
4. **Nit: every line's source is a full canada.ca address, repeated 25 times in a row** (rev106 screenshot `512.png`, fold-out open).
   It is readable and does not scroll sideways, but it is long. Consider grouping lines that share one page and section.
5. **Pre-existing: a not-counted spouse line shows "—", the same as a missing answer.** The port's line has no state (`ports/eligibility.port.ts:58`), so the
   panel cannot tell "not counted (no spouse)" from "waiting". The new `complete` keeps totals right, but the line-level ambiguity stays. This belongs in a later row.

## What held
* **Hash stability:** `gridSha` is canonical JSON (key order free). `gridOf` writes `label` and `fact_words` back only when they are set, so a grid stored before them reads back
  unchanged (`engine/score-grids.ts:31,35`). W1 proves a file without them parses without the keys. The changed sample files get a new hash
  (intended: the library marks the stored grid stale, so it is imported again). Releases made before keep their snapshots, so they show keys until re-released.
* **Migration vs zod:** `label` uses btrim 1-200 in the database and `said("label",200)` (trimmed, 1-200) in zod. `fact_words` keys use the same regex, values are trimmed 1-500, and both allow 1-200 entries.
  The change is additive, both columns are nullable, and there is a rollback file. The IMMUTABLE plpgsql check function is wrapped in an exception handler. gridProblems refuses words for a fact that no factor reads.
* **Old stored runs:** all new port and web fields are optional (`eligibility.port.ts:58-60`, `contract.ts:33`). An old-shape run I inserted on rev106
  renders with keys and "—" / "12 so far", with no page error. The fake port's `scores: []` passes the new contract line, which is vacuous for empty scores.
* **QA-899 and QA-901:** factors, grids and the 21 grid-only facts are now in words, each ending "(Sample wording)" as the tech lead ruled.
  The FACT_MISSING list and the requiredFacts list use one function, `factWords` (`eligibility.door.ts:11`).
* **QA-902:** the engine's `complete` reaches the port. A grid with nothing answered shows "—", and one partly answered shows "12 so far" (rev106, age 30 entered).
* **Fold-out accessibility:** it is a native `<details>`/`<summary>` (`components/fold-out.tsx:25`). Enter opens it, it shows a 2 px focus outline, and axe on the panel finds no serious or critical issues at 400, 1024 and 1440 px.
  There is no sideways scroll at 1024 px or at 512 px with 2x scaling (my stand-in for 200 % zoom).
* Tests: `check_r1106_grid_words` 25/25, `as1s` 34/34, `as1x` 18/18, `as1m` 52/52, qa's `r1106_screens_walk` 34/34 on rev106:4491.

## D1-D20 (only the ones this fix touches; the rest are unchanged from FO-15s's review)
D3 plain words: Met (factors in words; Sample labelled) · D5 trust/sources: Partly (no quote on score lines, #1) · D8 states: Met ("—", "so far")
· D10 accessibility: Met (axe clean, keyboard fold-out) · D12 data correctness: Met (DB rows: `complete`/`words` stored on new runs only)
· D17, D20: simulated only (no intended user walked it).

## BIC (EXPERIENCE §6) touched
BIC sources and origin shown: Partly (#1) · plain words: Met · missing never shown as zero: Met · screen sizes 400/1024/1440: Met (`5-prospect-*.png`).

## Journey score (reviewer, the one score for this check)
**8/10, pass** (no criterion at 0). See `journey-test-reviewer-2026-12-06.md` in this folder. Trust and sources ½ (#1), plain words ½, visual quality ½ (#4), error recovery ½.

## Questions (left-out work, P-582)
* Releases made before this change keep factor keys until the AS-1c grids are imported and released again. Who does that on the demo, and when?
* The spouse role's fact words read "The person's …" under the spouse heading. That is acceptable as Sample wording, but it could be made role-aware later.

## Not checked
A real screen reader; 200 % browser zoom (I used 512 px at 2x scaling instead); commit `0948022127`; the Codex and CI runs.

Reviewer: Changes b36ee2e320222e5d15cd993fa137f0a76bcf1afd

---

# Round 2 (diff only)

Reviewer (did not build it) · commit `1b48308d3ce98e625a62687f01434e9c69e0c4a5` · 6 Dec 2026 · diff `b36ee2e320..1b48308d3c` (R1.22 records and the main merge left out; the merge touches none of this PR's files).
**Risky PR** (a migration, REVIEW.md §5). Round 2 of 2: after this, Approve or Block (§6).

**1 Important, 1 Nit, 0 Pre-existing.** Verdict: **Block** (one Important open after round 2; the tech lead decides, REVIEW.md §6).

## Round 1 findings, checked once
* **#1 (no quote on score lines): fixed, root cause.** `ScoreLine.source` carries the grid row's whole source (the band met, else the factor's: `engine/eligibility/scores.ts:62,71,80`), the door maps it to the port's `RuleSource` (`api/src/configurator/eligibility.door.ts:75-77`), and the panel prints section, date read and the quote under each page (`assessment-panel.tsx:340-351`). On rev106b:4493 (my own probe, prospect page, fold-outs opened): 36 source lines, 36 `[data-score-quote]`, e.g. "Age (Sample wording): A. Core/human capital factors (read 2026-12-05) “Age | 100 | 110”". W3 now proves a waiting line carries its factor's source whole, an earned line its band's own quote, and a Sample factor says Sample (`tests/check_r1106_grid_words.ts:203-210`).
  The rest of my fix (tighten qa's walk S2, `tests/qa/r1106_screens_walk.ts:71`) is not in the diff: that check still passes on the word "Sources". Accepted, because W3 proves the port and the screen was checked by hand here. Under Questions for qa.
* **#2 (the generator): fixed, root cause.** `tools/express-entry-grids.py:231-300` writes the labels and fact_words. `--check` exits 0, and `check_as1c_express_entry_cited.ts` is 22/22 (C5 passes again). An unknown factor or fact raises KeyError instead of writing a file without words, so it fails loudly.
* **#3 (Nit, old-run fallback): fixed.** `contract.ts:78-83`: "—" only when no line has points, "so far" only when `complete === false`. The new W4 case covers it.
* **#4 (Nit, repeated addresses): fixed.** One "Source: <address>" heading per page (2 headings for 36 lines), with section, date and quote under it. No sideways scroll at 400 or 1440 px (`r2-sources-400.png`, `r2-sources-1440.png`).
* Breaker minor 2 (an unbroken grid name): `[overflow-wrap:anywhere]` on the grid name (`assessment-panel.tsx:330`). Breaker minor 4: see Nit 7.
* 82bb5dfef4: `prospect.won` keeps its strict four-field score line (`front-office/assessment/service.ts:141-144`; `ports/events/sales.ts:115`). This is right: the new `source` would otherwise break the strict event.

## New findings (in this diff)
6. **Important: a citation address the import accepts can make every assessment of its program fail.** Bug class: validator mismatch between layers.
   `eligibility.door.ts:77` `portSource` copies the grid's source into the port's `RuleSource`, which needs `z.string().url()` (`ports/eligibility.port.ts:95`). The grid import and the database only check `^https://[^\s/]+\.[^\s]+$` (`api/src/library-score-grids.ts:43`; the `score_source_ref_ok` migration). Run against `RuleSource`: `https://x.y:99999/` and `https://[x.y/` pass the grid check, but `RuleSource` refuses them (scratchpad probe). `EligibilityResult.parse` (`eligibility.door.ts:145`) then throws for every assessment against a release carrying that grid. Before this diff the line carried only the `source_ref` string, so a typo in a cited address could not stop assessments. The same narrowing cuts a section of 201 to 300 characters (the grid allows 300) to 200 without saying so (`:77`, `.slice(0, 200)`). No current file hits either case (longest section 154).
   **Fix:** in `portSource`, `RuleSource.safeParse` the mapped source and leave `source` off when it fails (the line keeps its `source_ref` words). Also, or instead, make the import's url check `new URL()`-valid, and let `section` in RuleSource reach 300. Add a W3 case with a grid url the port refuses: the assessment still answers.
7. **Nit: the new database word check misses characters the import refuses.** Bug class: copied list drifted.
   `migration.sql:19-21` `score_words_ok` accepts a lone combining mark (U+0301) and U+061C as a label (`select score_words_ok(U&'\0301',200)` → t; U+061C → t). The import's `HIDDEN` (`library-score-grids.ts:37`) refuses both, and the older `score_source_ref_ok` lists `̀-ͯ` and `؜`. Only the bypass role can write here, so this is defence in depth. **Fix:** add `̀-ͯ؜` to the bracket list.

## What held (round 2)
* The migration is still unmerged (not on main), so editing it is safe. `score_words_ok` is IMMUTABLE sql, used by both checks. The rollback drops the constraints first, then both functions. Zero-width, no-break and U+180E are refused (checked in Postgres).
* `totalWords` with `complete: true` still reads the total, and an all-"—" grid reads "—" (W4).
* Tests: `check_r1106_grid_words` 30/30; `check_as1c_express_entry_cited` 22/22; generator `--check` exit 0; qa's `r1106_screens_walk` 34/34 on rev106b:4493 (copy stopped, database removed).

## Journey score (reviewer, round 2)
**9/10, pass.** See `journey-test-reviewer-2026-12-06.md`, round 2. Trust 1 (quotes on score lines), recovery 1 (#3), visual 1 (#4); plain words stays ½ (Sample wording).

## Questions (left-out work, P-582)
* qa: tighten walk S2 (`r1106_screens_walk.ts:71`) to read `[data-score-source]` and require an address, a date and a quote.
* Breaker minor 5 (fact_words cannot word a worked-out fact's inputs) is not addressed in this diff. It needs a row.

## Not checked
A real screen reader; true 200 % zoom; an assessment against a grid with a bad address end to end (#6 is shown from the schemas and the parse call, not from a live run); the Codex and CI runs.

Reviewer: Block 1b48308d3ce98e625a62687f01434e9c69e0c4a5
