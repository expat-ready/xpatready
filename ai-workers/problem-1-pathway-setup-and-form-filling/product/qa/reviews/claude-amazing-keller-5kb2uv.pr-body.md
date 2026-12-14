Title: qa: TEST-FLAKES-17 records — PR body results and review round 1 after #6886 merged

Records only: this body file and `product/qa/reviews/test-flakes-17-review-r1.md`. The test change itself merged in #6886 (3bc0a01d70); these two commits were held while #6886 sat in the merge queue (B193). No app code, no tests. US$0, live AI off.

## Earlier body (#6886)

Test only: 9 files under `studio/tests/`. No app code, schema, contract or shared file. US$0, live AI off.

## Explainer
What changed: each check that passed only on a retry now waits for the state it judges before it reads it. Before, some checks read the page a moment too early, or they waited and then read again in a second call, so a slow CI machine failed them. Each wait is bounded. Its outcome is part of the step's result, so a real fault still fails the step, and it fails loudly. No wait is a fixed pause or a silent catch.
Why: the founder's ask (TEST-FLAKES-17): fix the retry-only flakes in `qa/BUGS.md`, each passing 5 runs in a row, in one PR, stopping after 3 tries. A check that passes only on a retry hides faults (B122 F5).
What could break: nothing in the app. A check could now fail where it used to pass only by luck. That would be a real fault, and it is reported.

## Plan
Read each open BUGS row whose text says retry or flaky and that is test-only. Read the check's failing step on main. Where main already waits on state, change nothing. Otherwise make the step wait on state. Then run all 14 suites, plus journey j_20, 5 times in a row on fresh isolated copies, with no retry.

| Row | Check | On main (e57e8e959a) | This PR |
|---|---|---|---|
| QA-814 | check_fo7s5_statements_browser.ts K | already waits for focus (batch 5035) | none |
| QA-815 | check_w1_structure_browser.cjs QA-58 fail-guard | counted the Undo the moment the row came back | waits for the used Undo to detach (5 s); the result is counted |
| QA-752 | check_aud4s_activity_log_browser.ts m3, m6 | read the refusal and the status words at once (settled() could return before the read) | waits for the refusal to detach and the words to empty (10 s each) |
| QA-753 | check_fo8_prospect_won.ts DW4 | fixed by 843d2d3b5 (#3280) | none |
| QA-624, QA-529 | check_c83_review_browser.cjs walk 10 | waitFor, then a second innerText call (a 30 s hang when the tooltip re-renders) | one auto-waiting read: the tooltip with its words |
| QA-514 | check_c92_out_of_date_browser.ts S3 | already waits for focus, with a 40 ms timer guard | none |
| QA-503 | check_bk3_links_browser.cjs Cancel at 375 px | read the address the moment the dialog detached | waits for the dialog to detach and for the address to drop ?open (15 s each); both are counted |
| QA-420 | check_c613_filing_changes_browser.cjs 6a | already waits for focus (focusOn) | none |
| QA-787 | check_s5_leadcheck_browser.cjs api() | ECONNRESET on a reused keep-alive socket | `connection: close` on each call |
| QA-782 | check_s5_slice3_browser.cjs C11.15 | fixed in LR-110 | none |
| QA-788 | check_pf21rs_browser.ts A2 break M1 | read the first [data-done] words and the Root cause at once | waits for the stale-save words, and for Root cause to hold the latest words (10 s) |
| QA-789 | check_csd6_reads_browser.ts W3 keyboard | pressed arrows before focus was in the menu; the focus wait was a silent catch | waits for focus inside the menu; the focus-back wait is counted. The quarantine itself stays with row CS-D6-W3K (see Questions) |
| QA-818 | journeys/j_20.ts W9 | fixed today by QA-1085 (fc14683fc4) | none |
| QA-865 | check_tk7_record_tasks_browser.ts TK7-1 | waited with `.catch(() => undefined)` | the wait's outcome is counted |
| QA-1079 | check_ag9_reject.ts RJ5, RJ6 | waited for the scan for 60 s and carried on silently; NULL was written back as '' | the wait fails loudly with its own words (120 s); NULL is restored as null |

That is 16 rows. The 17th the brief counts is not taken here, because another row owns it: QA-864 is the same step as QA-929 (row QA929-VIEWS-FOCUS, screens); QA-515 and QA-519 are row QA314-JOIN-RACE (screens). The other rows that say retry are fixed on main or have their own rows: QA-754, 498, 931, 932, 1063 (Records lane, 13 Dec), QA-497 (QA497-LIST-STABLE), QA-928 (QA928-PF28-LEAK), QA-930 (open #6801). QA-876, 914 and 915 are app faults, not flakes.

## Done when; stop after 3 tries
Each of the 14 suites, and journey j_20, passes 5 runs in a row on its first try (local `run-suites.sh --only`, which does not retry; `walk.mjs j_20`), each on a fresh isolated copy.

## Checks and results
* **5 runs in a row, first try, no retry, each on a fresh isolated copy, at 211a5620be** (`run-suites.sh --only "<the 14>"` ×5, then `walk.mjs j_20` ×5): every run had **14 PASS, 0 FAIL**, and every j_20 walk had **66 PASS, 0 FAIL**. Per suite, 5 of 5 each time: ag9_reject 17/17 · aud4s 63/63 · bk3_links 56/56 · c613 14/14 · c83_review 25/25 · c92 19/19 · csd6_reads 16/16 · fo7s5 30/30 · fo8_prospect_won 50/50 · pf21rs 67/67 · s5_leadcheck 21/21 · s5_slice3 35/35 · tk7 11/11 · w1_structure 149/149.
* CS-D6 W3's three quarantined keyboard lines: **15 of 15 PASS** over the 5 runs (evidence for CS-D6-W3K).
* Mutation: `CSD6_FORCE_W3_FAIL=1` printed the two keyboard-path lines as FAIL with a note, and the walk went on (exit 0, because the lines are quarantined).
* Try 1 (6e6cb6ae1c): pf21rs failed at once with `ReferenceError: __name is not defined`. My page-side wait used a named function, and tsx wraps that in `__name`. Fixed in 211a5620be. That is 2 tries of the 3 allowed.
* `run-suites.sh --changed origin/main..HEAD`: **exit 0** at 97d5209d2d (21 chosen: the 9 changed, the suites that name them, the smoke set; 18 PASS, 0 FAIL; check_pf21rs_browser.ts is listed "quarantined" by run-suites' automatic list (P-205), and it passed 5 of 5 above with `--only`)
* `graph.mjs --check` **exit 0**; `count-any.mjs --against origin/main` **exit 0** (413 = 413).

Mutation: check_csd6_reads_browser.ts with CSD6_FORCE_W3_FAIL=1 (focus moved off the ⋯ before Enter) -> the W3 keyboard line prints FAIL, and the walk goes on
Duplicate check: searched BACKLOG.md (QA929-VIEWS-FOCUS, QA314-JOIN-RACE, QA928-PF28-LEAK, QA497-LIST-STABLE, CS-D6-W3K, RETRY-FIX), history/BACKLOG-done-*.md, open PRs (#6801 QA930-FOCUS-REST), main's tests, qa/BUGS.md; found QA929-VIEWS-FOCUS (QA-864), QA314-JOIN-RACE (QA-515, QA-519) and CS-D6-W3K (QA-789's quarantine): those are left to their rows
Docs read: none (no new library API; Playwright's waitFor, waitForURL and waitForFunction are used as elsewhere in these suites)

On the demo: nothing changes on :4400 (tests only).
Cost: US$0. Context share: medium.

## Questions
1. **The 17th flake.** The brief says 17. I count 16 open test-only retry rows that no other row or PR owns. Recommendation: QA-864/929 stay with QA929-VIEWS-FOCUS, and QA-515/519 with QA314-JOIN-RACE, as the backlog has them.
2. **CS-D6-W3K (QA-789).** Ending the keyboard path's quarantine changes `product/tools/known-failures.tsv` and its test, which are the Lead's files. Recommendation: the CS-D6-W3K row ends it using this PR's 5 runs as evidence (the KNOWN_LINE).
3. **qa retest and close.** Recommendation: qa closes QA-814, 514, 420, 753, 782 and 818 as fixed on main, and the rest of the table once this PR merges.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowC3prFqzfzFiAvbwm
