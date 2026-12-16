Title: qa: after-merge 16 Dec — 19 of 19 app merges pass, no new bug (main 0d4567bdf)

**What and why.** This is the scheduled after-merge qa round for `DUE 9ec2512f5 #7326 … (after qa 9a6fcb904 #7284)`. It tests main 0d4567bdf, over the range 9a6fcb904..0d4567bdf: 37 merges, 19 of them with app or check changes. **Verdict: PASS, 19 of 19. No new bug (0 Blocker · 0 Critical · 0 Major · 0 Minor).** Report: `product/qa/reports/after-merge-20261216-0808.md`. This PR holds records and one carried qa check only, no app code.

**Checks and results**
* Run 1 ran every check the range added or changed (64) plus the all-screens sweep, each on a fresh isolated copy: 62 of 65 passed.
* The 3 that failed came from this container, not the app. Each passes twice when run by its own usage line:
  * check_pf4_identity, 121/121: the runner adds the lane prefix to the copy's database name. CI adds none.
  * check_f10_film_words_browser, 24/0, and check_qa1309_film_console_browser, 29/0: studio's pinned Playwright browser is missing here. Both pass with `PW_CHROMIUM` set.
* Run 2 ran the main merges' server checks again: 20 of 20 passed. The no-server checks ran twice by hand: PL-22 guard 18/0, PL-22b 20/0, B148 13/13, QA-1309 words all pass.
* #7326 (the DUE merge): qa's own scan of `web/src/runtime` finds no hex, palette or rgb() colour.
* GitHub: main is green up to 0d4567bdf. demo-update was red once, on beb6ba653, and green on every later push. walks-stripe is green again from #7343.
* Graph: G3 went from 489 to 495. The new routes are API-only slices whose checks call them through template-literal paths, so they are not Gaps. `clauses.py`: 0 problems. decision-impact: no decision unmapped.

**Records:** R1.93 stays Works: SA7-AUTH-STG1 is re-scored, `qa/built/SA7-AUTH-STG1.md` is deleted and clause 1 is confirmed again. The PR also carries stale #7294's report and `tests/qa/check_qa_reset_case_client_stress.ts`, now indexed.

**Not tested:** a headed walk and the shared demo on :4400 (neither is available here), c8 coverage, the real staging Cognito pool, and `tests/runtime/check_c611_team.ts`.

**Cost:** US$0 (Live AI off). **Risk:** low: records and a qa test file. **Revert:** revert this PR.

**Questions for the tech lead:** in the PR comment, and in the report.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiT28pA4k9fHkrUwxFH
