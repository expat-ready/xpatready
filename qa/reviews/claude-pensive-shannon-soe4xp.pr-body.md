Title: runtime: CS-98r (R1.98) — the LMIA rule tables cited from ESDC's pages (thresholds, advertising per stream, validity, refusal-to-process, low-wage cap)

No migration; no shared contract changed (data file and its test only).

## Explainer
What changed: `samples/lmia-rules.json`, the LMIA rule file that CS-98r (#6003) built the tables and the release path for, held only Sample rows with every value empty. It now holds the official values the r198 evidence lane read from ESDC's pages on canada.ca on 6 Dec 2026 (`product/evidence/r198-lmia-values-2026-12-06.md`), each row with its page URL, section, a short quote and the day read: the hourly wage threshold for the 13 provinces and territories (both of the page's columns: LMIAs received 27 Jun 2025 to 16 Jul 2026, and from 17 Jul 2026), the advertising rules per stream (Job Bank plus 2 more methods; 4 weeks high-wage, 8 weeks low-wage; within 3 months before submission), the 6-month validity of a positive LMIA, the 30 refusal-to-process CMAs for 9 Oct 2026 to 7 Jan 2027, and the low-wage cap (10%, 20% for the named sectors). The test now checks each quote and each threshold against the evidence file.
Why: R1.98 (LMIA set-up and stream check; Must, P-992): CS-98b proposes the stream from this table and AG17-1…4 read it; with every value empty they could only show "not known".
What could break: nothing reads the file in code yet except the import and its test (no case uses it on `main`). A later import of this key replaces the stored set (a second person approves, as before).

## What and why
BACKLOG row CS-98r, item R1.98. The tables, write wall, import, release and `ruleAt` are on `main` since #6003; that PR left the data Sample because canada.ca did not resolve from its cloud session (8 Dec). The r198 evidence file of 6 Dec already holds the cited values, so this PR moves them in. Touch: `prototype/studio/samples/lmia-rules.json`, `prototype/studio/tests/check_cs98r_lmia_rules.ts`, this body file.

## Plan
1. Generate the file from the evidence file's tables, one row per line: 26 wage thresholds, 6 advertising rows, 1 validity row, 66 restrictions (6 cap, 60 refusal: each of the 30 CMAs before and from 6 Nov 2026, when NOC 42202's exemption starts), 19 list entries (13 regions kept Sample, 6 channel kinds cited).
2. Replace the test's two "every row Sample, no number" checks with: the file proposes whole with its Sample count; only the region list is Sample; every cited row names an ESDC page that is in the evidence file, a section, 2026-12-06 and a quote found word for word in the evidence file (fail: a planted quote); every threshold equals the evidence table, both columns (fail: one cent off); `ruleAt` reads the older column on 16 Jul 2026, the newer from 17 Jul 2026, none before 27 Jun 2025.

## Done when; stop after 3 tries on any one failing check
Done when: `tsx studio/tests/check_cs98r_lmia_rules.ts` exits 0 with each of the row's lines passing and failing as below, and the PR's checks are green.
* Every row has a `source_ref` with URL, quote and date, or is labelled Sample: **DW1** (unchanged, fail on a row with neither) and **R1.98 pass/fail (sources)**, the shipped file's every cited row against the evidence file.
* The app role cannot write the tables: **write wall** checks (unchanged, from #6003).
* A released snapshot carries the tables and its hash changes when one value changes: **DW2** (unchanged).
* A case pinned to release 1 keeps release 1's wage threshold after release 2 changes it: **DW3** (unchanged); plus **R1.98 pass/fail (dates)** on the cited file's two columns.
* No immigration number in `api/src` or `engine` code: **DW6** (unchanged; this PR adds no code there).

Mutation: samples/lmia-rules.json Ontario's current threshold 3692 -> 3693 -> "R1.98 pass (thresholds)" and "R1.98 pass/fail (dates)" fail (exit 1)
Mutation: samples/lmia-rules.json validity quote "valid for up to 6 months" -> "valid for up to six months" -> "R1.98 pass (sources)" fails (exit 1)

## Review findings, each answered once
* Reviewer round 1 on a475cf09d5, Changes. I-1 NOC 42202 exempt from 9 Oct: fixed (each CMA split at 6 Nov 2026; fail test "R1.98 fail (values)"). I-2 the ongoing-until-decision rule not in the note: fixed (note with its quote). I-3 left-out cited values not named: fixed (Questions). Nit 4 (the 20% rows quote the 10% sentence; the national channel quotes the 2-methods sentence): kept, the evidence file holds no quote of its own for either (its rows say "list on S3"); the page field names the section. Nit 5 (only thresholds checked against the evidence): fixed, "R1.98 pass/fail (values)" checks the CMA rates, NOC 42202 dates, weeks, validity and the 10% cap.

* Breaker round 1 on a475cf09d5, Changes. M2 (NOC 42202) and M3 (ongoing rule): the same as reviewer I-1 and I-2, fixed in 0693054d5. M1 (the test stayed green on wrong data for 62 of 88 rows): fixed; every row's values are now checked against the evidence file: thresholds with their dates and currency, CMA rates and count, NOC 42202 dates, weeks, the 90-day window, validity and its unit, the 10% and 20% caps, the combination, and each quote on an evidence line naming its own page (fail tests "R1.98 fail (sources/thresholds/values)", breaker M1). Minors: the cap exemptions are on the 10% row (`low_wage.any`); the 20% rows quote the cap section (Nit 4 above); the in-home caregiver 20% is in Questions; rules starting on the page's date are said under Deviations; the locked key until a release and the note not carried by the snapshot are #6003's design (Pre-existing, for the tech lead).

* Round 2 on 7c9432a1e8: reviewer Approve (Nit 6: secondary values unchecked), breaker Changes (M1b: refusal dates, exemptions and whole rows unchecked; a quote tagged for S2 cited to S3 passed). Fixed: "R1.98 pass (shape)" pins each refused CMA's two rows and dates, the refusal and cap exemptions, the small-employer count, the 6 cap rows, the advertising kinds, requirement and dates, the channel list, the validity date, the region count; a quote tagged on its evidence line must carry its own page's tag. Fail test "R1.98 fail (shape)": the breaker's 17 round-2 wrong files, each caught. M3 (now Minor: the sign-off words and the snapshot do not carry the note) is #6003's design: Pre-existing, for the tech lead. Round 3 is a fresh reviewer's whole-head review (REVIEW.md §6).

* Fresh reviewer round 1 on d4f7ab43bb: Changes. I-1 (a refusal row's region code, occupation and page not pinned; a misspelt `cma.vancover` passed): fixed, each refused CMA's code is pinned by name, occupation null, page S4; fail test "R1.98 fail (shape)" with the 4 probes. Nit 2 (a one-word quote passed): fixed, a quote has at least 3 words. Nit 3 (the note did not say the in-home caregiver 20% has no row): fixed in the note. Nit 4: as Nit 4 above. Its question (after 8 Jan 2027 no refusal row is current, which a reader may take as "not refused"): for the tech lead; recommendation: a row to re-read S4 on 8 Jan 2027, and CS-98b reads "no current list" as "not known".

* After the Approve, on 69c8721a1: the `gates` check failed on this PR's test (eslint: 73 explicit `any` and 2 unused names in the R1.98 block). Fixed: the block is typed with the contract's `RuleFile` and `SourceRef`, no `any`; `npx eslint .` exits 0. Copilot's three comments: the quote check now needs the quote in quotation marks (every shipped quote is); the CMA row order and the session line are kept (answered on the PR). Copilot's own check failed on its runner timeout, not this PR. This push needs a new review: a fresh reviewer's whole-head review (REVIEW.md §6).

## Checks
* `zsh studio/tools/isolated.sh runtime_cs98r 4436 start --ttl 60 && tsx studio/tests/check_cs98r_lmia_rules.ts 4436 xr_studio_runtime_cs98r`: 75 passed, 0 failed (exit 0) after the eslint fix; 75 of 75 after the fresh reviewer's fixes; 75 of 75 after round 2's; 73 of 73 after round 1's breaker fixes; 71 of 71 after the reviewer's (69 of 69 at a475cf09d5), then stopped.
* Both mutations above: 66 passed, 3 failed (exit 1), file restored.
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.
* `run-suites.sh --changed` selects every suite (samples/ is read by start.sh); per `/next` §4 only the touched file's suite ran here; the PR's check runs the rest.
* No walk at 1440 px: no screen shows these tables yet (CS-98b and AG17-10 will).

## Deviations and interpretations (said, not silent)
* "Within the 3 months before submission" is held as `window_days: 90` (the table has no months unit for the window). Unconfirmed: no counsel.
* The table has no stream column: advertising rows are per stream by their `channel_kind` code (`high_wage.*`, `low_wage.*`), and refusal-to-process and cap rows carry `exemptions.stream = "low_wage"`. All rows name the one LMIA combination on `main`, `lm.high_wage` (the stream is the file's, CS-98a `stream`).
* "Ongoing until decision" applies to at least one method, not a named one: every row keeps `stays_active_until_decision: false` and the rule is in the file's note with its quote (S2, S3: "ongoing until the date a positive or negative LMIA has been issued").
* effective_from is the page's own date where the page gives no start (advertising 27/30 Nov 2026, cap 30 Nov 2026); explicit dates where it gives one (thresholds, validity 1 May 2024, NOC 42202 6 Nov 2026, CMAs 9 Oct 2026 to 8 Jan 2027).
* Still Sample, per Lead 37's ruling of 6 Dec: the Job Bank prevailing wages (no rows), the 42nd CMA (no row), and the 13 region names (geography). The per-position fee stays a line of `samples/fee-table.json` (CS-98r part 2), as #6003 decided.

## Questions
* Cited in the evidence file but not in these tables (no column for them; for the tech lead, recommendation: each joins the row that reads it): low-wage youth outreach (ages 15-30) and the provincial job board rule (CS-98c, recruitment); Job Bank Job Match stars (CS-98c); 6-year record keeping (AG17-EVm, compliance); the 20% cap for the named in-home caregiver NOCs (the evidence names no NOC codes: EV-98m); the high-wage transition plan and its 2-year exemption, and low-wage jobs up to 2 years (CS-98b, set-up); processing times (monthly figures, not a rule: CS-98d if wanted).
* For the tech lead: add a low-wage LMIA combination, or keep stream as a code in this one file? Recommendation: keep it in the file until CS-98b reads it, then decide with CS-98b.
* For the tech lead: a months unit for the advertising window (schema), or 90 days? Recommendation: 90 days until EV-98m's Mac read confirms the wording.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (CS-98r's tables merged in #6003, data left Sample; AG17-EVm and EV-98m cite other values on the Mac), open PRs at 10 Dec (none on CS-98r, R1.98 data or lmia-rules.json), main's code at c9d33d85c (`samples/lmia-rules.json` all Sample) and qa/BUGS.md (none); none.
Docs read: none (no new library API).
Cost: US$0 (no model call; live AI off). Context share: about 25% of this session.
On the demo: nothing to see yet; the file imports through the library's corporate rules door (`POST /api/library/corporate-rules`) as before.
Card unchanged: the row's items are in `api/src/MODULE.library.rows/CS-98r.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJsJxzDA2Bq4a44F7H3
