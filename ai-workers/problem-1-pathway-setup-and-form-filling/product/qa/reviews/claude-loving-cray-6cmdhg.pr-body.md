Title: qa: explore retest-bulk-E — 8 rows bulk E fixed: 8 fixed · 0 still · 0 not-checked (main 16935cc55d)

Records only: one TSV of verdicts. No app code, no `qa/BUGS.md` or `qa/BUGS-CLOSED.md` edit (the tech lead's records batch or the qa after-merge round #7471 applies the verdicts). Item: none (qa). Live AI off, US$0.

Touches: ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reports/2026-12-17-retest-bulk-E.tsv ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reviews/claude-loving-cray-6cmdhg.pr-body.md

## Verdicts
**8 fixed · 0 still · 0 not-checked**, on main 16935cc55d (the brief read 74ef5a2c38, #7457's merge; main moved by records PRs only: `git diff --stat 74ef5a2c38 16935cc55d -- prototype/` is empty).

| Row | Verdict | How it was checked |
|---|---|---|
| QA-800 | fixed | walked on a golden copy: SAMPLE-VV-THIN-1 › Notes › Timeline reads "Case opened", no "Other change"; csnt1 timeline suites |
| QA-847 | fixed | `check_cp1_upload_state_browser.ts` 16/16 (U1 QA-847 line: status empty once the file is listed) |
| QA-353 | fixed | API probe on the golden copy: "Nothing to read here: Fee payment receipt and Passport information page copy are on file … Type the answers."; c65 74/74 |
| QA-436 | fixed | `check_c83_review_browser.cjs` walk 11r 26/26; filing order by `check_bulk_minor_e.ts` |
| QA-378 | fixed | qa's own `tests/qa/check_qa378_file_withdrawal_words.ts` 2/2 on a fresh copy |
| QA-435 | fixed (part) | walked: combination › Documents tab has no "(M3)". **Row stays open, narrowed:** "(CIC on the form)" is still in `samples/own-yes-no.json:53,118,142` (bulk E left it), "values: cicc" not re-checked |
| QA-1212 | fixed | `check_c614_providers.ts` 33/33 (QA-1212 line); not walked (no unknown-age principal in the golden data) |
| QA-368 | fixed | `check_c616_privacy_browser.cjs` 52/52 (QA-368 line: Resend says it ends the link and asks) |

Rows not retested, as #7457 says it did not fix them: QA-1130 (taken out in review round 1, I-2) and the "(CIC on the form)" part of QA-435; QA-1061 (in #7450). The rows #7457 lists as "already fixed on main" by lanes A and B (QA-523, QA-832, QA-357, QA-386, QA-509, QA-1064) are not bulk E's and belong to their own shards.

## How
* Golden copy: `isolated.sh qa_rbe 4478` + `tools/demo-golden.sh 4478`: PASS; restarted with PLATFORM_IDENTITY=local to sign in as the case officer; walked headless at 1440 px; stopped (database and files removed). Screenshots are git-ignored (`qa/**/*.png`) and stayed on the copy.
* `tests/check_bulk_minor_e.ts` (no server): 38/38.
* `run-suites.sh --only` (12 suites, each on its own isolated copy), exit 0: c614_providers 33/33 · c616_privacy 48/48 · c65_documents_api 74/74 · c75_form_review_engine 67/67 · cp1_upload_state_browser 16/16 · csd5_preview_browser 54/54 · csnt1_timeline 36/36 · csnt1t_person_timeline 33/33 · csw2_review 27/27 · c616_privacy_browser 52/52 · c83_review_browser 26/26 · csnt1d_panel_browser 56/56.
* `tests/qa/check_qa378_file_withdrawal_words.ts` on a fresh copy after `setup_visitor_visa.ts` (15/15): 2/2.

Duplicate check: no other lane retests these rows (bulk A, B and C have their own shards); origin/main 74ef5a2c38 read at 05:54 IST 17 Dec.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqxXQHwQbtU8g3AVQy
