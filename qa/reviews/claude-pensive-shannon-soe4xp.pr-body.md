Title: runtime: CS-98r (R1.98) — the LMIA rule tables cited from ESDC's pages (thresholds, advertising per stream, validity, refusal-to-process, low-wage cap)

No migration; no shared contract changed (data file and its test only).

## Explainer
What changed: `samples/lmia-rules.json`, the LMIA rule file that CS-98r (#6003) built the tables and the release path for, held only Sample rows with every value empty. It now holds the official values the r198 evidence lane read from ESDC's pages on canada.ca on 6 Dec 2026 (`product/evidence/r198-lmia-values-2026-12-06.md`), each row with its page URL, section, a short quote and the day read: the hourly wage threshold for the 13 provinces and territories (both of the page's columns: LMIAs received 27 Jun 2025 to 16 Jul 2026, and from 17 Jul 2026), the advertising rules per stream (Job Bank plus 2 more methods; 4 weeks high-wage, 8 weeks low-wage; within 3 months before submission), the 6-month validity of a positive LMIA, the 30 refusal-to-process CMAs for 9 Oct 2026 to 7 Jan 2027, and the low-wage cap (10%, 20% for the named sectors). The test now checks each quote and each threshold against the evidence file.
Why: R1.98 (LMIA set-up and stream check; Must, P-992): CS-98b proposes the stream from this table and AG17-1…4 read it; with every value empty they could only show "not known".
What could break: nothing reads the file in code yet except the import and its test (no case uses it on `main`). A later import of this key replaces the stored set (a second person approves, as before).

## What and why
BACKLOG row CS-98r, item R1.98. The tables, write wall, import, release and `ruleAt` are on `main` since #6003; that PR left the data Sample because canada.ca did not resolve from its cloud session (8 Dec). The r198 evidence file of 6 Dec already holds the cited values, so this PR moves them in. Touch: `prototype/studio/samples/lmia-rules.json`, `prototype/studio/tests/check_cs98r_lmia_rules.ts`, this body file.

## Plan
1. Generate the file from the evidence file's tables, one row per line: 26 wage thresholds, 6 advertising rows, 1 validity row, 36 restrictions (6 cap, 30 refusal), 19 list entries (13 regions kept Sample, 6 channel kinds cited).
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

## Checks
* `zsh studio/tools/isolated.sh runtime_cs98r 4436 start --ttl 60 && tsx studio/tests/check_cs98r_lmia_rules.ts 4436 xr_studio_runtime_cs98r`: 69 passed, 0 failed (exit 0), then stopped.
* Both mutations above: 66 passed, 3 failed (exit 1), file restored.
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.
* `run-suites.sh --changed` selects every suite (samples/ is read by start.sh); per `/next` §4 only the touched file's suite ran here; the PR's check runs the rest.
* No walk at 1440 px: no screen shows these tables yet (CS-98b and AG17-10 will).

## Deviations and interpretations (said, not silent)
* "Within the 3 months before submission" is held as `window_days: 90` (the table has no months unit for the window). Unconfirmed: no counsel.
* The table has no stream column: advertising rows are per stream by their `channel_kind` code (`high_wage.*`, `low_wage.*`), and refusal-to-process and cap rows carry `exemptions.stream = "low_wage"`. All rows name the one LMIA combination on `main`, `lm.high_wage` (the stream is the file's, CS-98a `stream`).
* "Ongoing until decision" applies to at least one method, not a named one: every row keeps `stays_active_until_decision: false` and the rule is in the note.
* effective_from is the page's own date where the page gives no start (advertising 27/30 Nov 2026, cap 30 Nov 2026); explicit dates where it gives one (thresholds, validity 1 May 2024, NOC 42202 6 Nov 2026, CMAs 9 Oct 2026 to 8 Jan 2027).
* Still Sample, per Lead 37's ruling of 6 Dec: the Job Bank prevailing wages (no rows), the 42nd CMA (no row), and the 13 region names (geography). The per-position fee stays a line of `samples/fee-table.json` (CS-98r part 2), as #6003 decided.

## Questions
* For the tech lead: add a low-wage LMIA combination, or keep stream as a code in this one file? Recommendation: keep it in the file until CS-98b reads it, then decide with CS-98b.
* For the tech lead: a months unit for the advertising window (schema), or 90 days? Recommendation: 90 days until EV-98m's Mac read confirms the wording.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (CS-98r's tables merged in #6003, data left Sample; AG17-EVm and EV-98m cite other values on the Mac), open PRs at 10 Dec (none on CS-98r, R1.98 data or lmia-rules.json), main's code at c9d33d85c (`samples/lmia-rules.json` all Sample) and qa/BUGS.md (none); none.
Docs read: none (no new library API).
Cost: US$0 (no model call; live AI off). Context share: about 25% of this session.
On the demo: nothing to see yet; the file imports through the library's corporate rules door (`POST /api/library/corporate-rules`) as before.
Card unchanged: the row's items are in `api/src/MODULE.library.rows/CS-98r.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJsJxzDA2Bq4a44F7H3
