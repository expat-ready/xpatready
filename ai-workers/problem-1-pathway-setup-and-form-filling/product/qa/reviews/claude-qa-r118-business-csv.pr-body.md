Title: qa: capability R1.118 — Works (2/2 clauses): the Business page, its audited CSV and the roles walked on main ba0cc0e36; QA-877 closed, QA-890 UX Minor

`/qa capability R1.118` for Lead 38, after #5279 merged. Tested on main 4021e1d77 and again on ba0cc0e36 (#5338 and #5372 merged meanwhile; neither touches analytics or the console). Isolated copies only. Live AI off, US$0. Report: `product/qa/reports/2026-12-06-capability-R1.118-part3.md`.

* **R1.118: Partial → Works, clauses 2/2 confirmed.** All of PF-118 is on main (part 1 #4954, part 2 #5200, part 3 #5228 and #5279).
* **GitHub, main's head ba0cc0e36:**
  * item-proof for #5279: [47632005706](https://github.com/expat-ready/xpatready/actions/runs/47632005706), green (j_118 16/16).
  * Recorded walk: [47632319328](https://github.com/expat-ready/xpatready/actions/runs/47632319328), j_118 16 PASS 0 FAIL.
  * The item-proof plan lists no suites, so the four named suites ran locally only. The PR's own `ci` ran fast and types; its regression job was skipped.
* **Suites** (`run-suites.sh --only`, fresh copies, twice on each head, all green each time): check_pf118_snapshot 45/45, check_pf118_demo_marker 26/26, check_bypass_uses 52/52, check_pf16_billing_rules 58/58. Also check_pf118_business_browser 20/20 and check_qa877_feature_usage 15/15.
* **The walk** (new `prototype/studio/tests/qa/qa_r118_business_walk.ts`): 42/42 twice on ba0cc0e36, and 41/41 three times on 4021e1d77 (once headed under xvfb).
  * It runs the product's own nightly job on the copy's own data, never snapshot rows written by hand.
  * The Owner reaches Analytics from the menu. The page equals the snapshot cell for cell: Active 2 of 3 firms with the demo firm left out, New 2, monthly active users = today's sign-ins.
  * No filters: query words are ignored. Usage is ranked.
  * The CSV holds the page's numbers, counts only. Each file writes one audit line (who, when, `detail.file`). HEAD gets 405 and no line. A double click and two downloads at once each give one line per file.
  * Support, Admin, Billing operations and Auditor see no link, get the no-key words and 403 in words, and write no line. No token gets 401. A firm's token is refused.
  * Keyboard only, 400/1024/1440 px and 200 % zoom: axe clean.
* **Bugs:** 0 Blocker · 0 Critical · 0 Major · 1 Minor.
  * New **QA-890** (UX · Minor, screens): the Usage table shows feature codes (`staff_invite` …) on the page and in the CSV. It fails no clause.
  * **QA-877** closed (moved to BUGS-CLOSED).

Changes: the CAPABILITIES row R1.118; clauses.tsv R1.118 1-2; BUGS.md (QA-877 out, QA-890 in); BUGS-CLOSED.md (QA-877); the report; the walk script (tests only). Screenshots under `product/qa` are git-ignored, so the screen evidence is the walks artifact.

Not tested: the read-only walk on the shared demo :4400 (QA-13). The push run of `demo-update` on 4021e1d failed restarting :4400 ([47630714477](https://github.com/expat-ready/xpatready/actions/runs/47630714477)); that failure is not R1.118's. c8 coverage and graph.mjs were not run either.

Question for the tech lead: QA-890: should Usage name each feature in words on the page and in the CSV, as the Business rows already do? Recommendation: yes, as a small screens item; it does not hold Works.

Done when: `python3 product/tools/clauses.py check` exits 0 (it does locally: 303 clauses, 0 problems), and `ci` and `pr-rules` are green on the head. Records and tests only.

Duplicate check: the earlier R1.118 rounds (#5200's re-score, 5 Dec part 1) scored it Partial with parts missing. No open PR changes the R1.118 row. QA-890 is the next number after QA-889, the highest on main and in open PRs.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRZCnitEqsFDP7iRTT
