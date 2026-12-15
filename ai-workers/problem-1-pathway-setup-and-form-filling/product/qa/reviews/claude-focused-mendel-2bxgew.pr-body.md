Title: runtime: C4.5 QA115-LMIA-SAMPLE — the With an LMIA sample shows one LMIA-required case

## Explainer
What changed: Demo › "Start With an LMIA from its reviewed release" no longer puts the LMIA-exempt document lines ("Employment contract (LMIA-exempt job)", the R204(c) nomination, the IMM 5802 offer) or the post-graduation line on "With an LMIA – inside Canada". The suites' fixture's With an LMIA and the configured checkpoint already left them out; now all three loads agree. The load's audit line says how many lines were left out.
Why: BACKLOG row QA115-LMIA-SAMPLE (Item R1.80; QA-115), decision P-1025 (founder, 14 Dec): the "With an LMIA" sample shows one LMIA-required case, with no exempt lines and no "not configured" header. Sample data, labelled Sample.
What could break: only the demo control `POST /api/demo/release-with-sources`: its draft has 4 fewer document lines (and so may hold fewer numbers for a source; C5.4 reads that count, it does not fix it). A drop name that matches no release line stops the load with a 500 in words, as the fixture's load already does.

## What and why
The row, word for word: "**The "With an LMIA" sample shows one LMIA-required case (P-1025, QA-115).** Drop the LMIA-exempt lines ("Employment contract (LMIA-exempt job)", the R204(c) nomination) and the header "Documents specific to an LMIA are not configured yet" from that sample. Sample data, labelled Sample."
Found on main b98370b0e (re-checked on main 27c9d4dad0 at the resume: main's `releaseWithSources` still imports c1-v3 whole, so the row is not fixed on main and stays in this PR): the header no longer exists anywhere in the code, and the suites' fixture (`POST /demo/load`, wp.family) and the configured checkpoint (`300-reviewed-release-documents.ts`) already drop the exempt lines by `samples/programs.json` wp.family's `drop_documents`. The one load that still put them on a With an LMIA combination was `releaseWithSources` (Demo › Start With an LMIA, on the six's wp.lmia_inside): it imported c1-v3's configuration whole. It now uses the same drop list (`lmiaDropDocuments()` in `api/src/demo.ts`, read from the same sample file, one source of truth).

## Plan
1. `api/src/demo.ts`: `lmiaDropDocuments()` reads wp.family's `drop_documents`; `releaseWithSources` filters c1-v3's document lines by it (a name matching no line stops the load) and names the count in its audit line.
2. `tests/check_qa115_lmia_sample.ts`: the row's test on both loaded samples (the fixture's With an LMIA; Reset to the six then Start With an LMIA).

## Done when (this row); stop after 3 tries
Done when: `tests/check_qa115_lmia_sample.ts` passes on a fresh isolated copy: on the loaded sample the LMIA lines (Copy of LMIA, Job offer letter) are present, the exempt lines and the not-configured header are absent; the demo and sample suites stay green.

Mutation: api/src/demo.ts releaseWithSources with its filter removed (the exempt lines put back) -> the two "no LMIA-exempt line" checks on Start With an LMIA FAIL (13 PASS, 2 FAIL, exit 1)
Mutation: samples/programs.json wp.family's drop_documents emptied -> both loads' exempt checks and the audit-count check FAIL (10 PASS, 5 FAIL, exit 1; re-run on the resume, 15 Dec: the round-1 audit-count check is the fifth)

## Resume, 15 Dec (merge of origin/main 27c9d4dad0)
* Merged origin/main 27c9d4dad0 in e5410ccbc3: no conflicts; `api/src/demo.ts` auto-merged (main's front-office seed imports and QA1082 retainer wiring; this row's `releaseWithSources` filter), main's behaviour kept as is.
* Re-run on fresh isolated copies built from the merged branch (forms ports 4450-4457), each started and stopped in the same command: `tests/check_qa115_lmia_sample.ts` 15/15 (exit 0); `acceptance/C5.4.test.ts` 27/27 (exit 0); `acceptance/C3.16.test.ts` 59/59 (exit 0); `tests/check_g2_answer_key_gate_firm.ts` 27/27 (exit 0); `tests/check_s7_load.ts` 23/23 (exit 0); `tests/check_demo_off.ts` 12/12 (exit 0). Mutations: 13 PASS, 2 FAIL and 10 PASS, 5 FAIL (exit 1 each), restored.
* `node product/tools/graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 at base, 413 now (exit 0); eslint on the two files exit 0.
* Walk like a person at 1440 px (Playwright, isolated copy :4456), the screens this PR touches: Demo menu › Reset to the six (finishes), Demo menu › Start With an LMIA from its reviewed release (enabled, Load as a draft opens the combination's Review and release tab), With an LMIA – inside Canada › Documents (Copy of LMIA and Job offer letter listed; no LMIA-exempt, R204(c), IMM 5802 or post-graduation line; no "not configured yet" header; labelled Sample; no sideways scroll; no page errors): 9/9 (exit 0).
* Immigration values: the PR adds none. The dropped lines are named from `samples/programs.json` wp.family, whose note is labelled "Sample:" and whose kept lines keep their IRCC checklist sentence; the screen and the audit line say Sample.
* Review: a fresh reviewer (no earlier round on this PR, REVIEW.md §6) reviews the whole head after this commit; its line goes in the hand-over comment, with no commit after it.

## Checks
* `tests/check_qa115_lmia_sample.ts` (isolated copy :4436): 15 PASS, 0 FAIL (exit 0).
* Mutations above: 13 PASS, 2 FAIL and 10 PASS, 5 FAIL (exit 1 each); restored.
* `run-suites.sh --changed origin/main..HEAD` chose 623 suites (demo.ts is shared: every browser suite), so the suites of the touched paths ran by their usage lines, each on its own isolated copy: `acceptance/C5.4.test.ts` 27/27 (exit 0), `acceptance/C3.16.test.ts` 59/59 (exit 0), `tests/check_g2_answer_key_gate_firm.ts` 27/27 (exit 0) (the callers of Start With an LMIA), `tests/check_s7_load.ts` 23/0 (exit 0) (the sample loader), `tests/check_demo_off.ts` 12/12 (exit 0). The PR's check runs the rest.
* `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 at base, 413 now (exit 0).
* eslint on the two files: exit 0.

## Notes
Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md, open PRs (records PRs too), main's code, qa/BUGS.md; found #6878 (draft, runtime minor batch R1) closes QA-115 in `qa/BUGS.md` with no code change, judged on the suites' fixture only; it does not touch `demo.ts` or this test, and P-1025 (after it) routed QA-115 to this row. Not a duplicate of code; the Lead may want #6878's QA-115 closing line to name this PR.
Docs read: none (no new library API).
On the demo: :4400 › Demo › Reset to the six, then Demo › Start With an LMIA from its reviewed release; open With an LMIA – inside Canada › Documents: Copy of LMIA and Job offer letter are listed, no "Employment contract (LMIA-exempt job)", no R204(c) line.
Cost: US$0 (no model call; live AI off).
## Review round 1 (ca0bca334f39d07ef00853719e937f8cf246635e): reviewer Approve, 0 Important, 2 Nits
Report: `product/screens/QA115-LMIA-SAMPLE/review.md`.
* Nit 1 (mutation counts): fixed, each mutation with its own count (test header and this body).
* Nit 2 (the drop-list lookup in demo.ts duplicates `dropOf` in 300-reviewed-release-documents.ts): kept, so this PR touches only the sample loader the row names; a missed key there fails loudly in this path (the 4-line audit check and the exempt checks). A follow-up can share one helper.
* Question (audit count could be 0): fixed, the check expects 4.
* Question (imported rows keep the full c1-v3 hash): unchanged, as the suites' fixture has done since QA-115; not this row.

Questions: none.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowkK3WCSzuLFHRHKoA
