Title: qa: golden-journeys re-score 13 Dec (2), W3-2 — GJ 5/15 on main 1ddfa8c57; RQ-03, CP1-PORTAL-SWITCH, AG11-DEACT and AG9-REQUEST green, none completes a journey

Records only (R1.GJ, qa milestone, lane tag W3-2). A new scorecard, `product/qa/golden-journeys-2026-12-13b.md`, plus one row edit in `product/qa/BUGS.md` (QA-326). Nothing in the app or its tests was changed. Live AI off, US$0.

* All 15 journeys were re-run by the same method (P-606) on main **1ddfa8c57** (isolated copies, never :4400). Main has since moved to c3c1ea62d, records and pipeline tools only, so the verdicts hold there. The push run of pr-suites on 1ddfa8c57 is green ([49064522048](https://github.com/expat-ready/xpatready/actions/runs/49064522048), 4/4).
* **5 pass · 3 part · 2 fail · 5 parts missing.** Pass: GJ1, GJ4 (221/0), GJ5, GJ6 (265/0), GJ15 (24/0). Part: GJ2, GJ3, GJ8. Fail: GJ7, GJ11 (82/1, QA-1076 again in C8.3-14). Parts missing: GJ9, GJ10, GJ12, GJ13, GJ14.
* **Moved since:** GJ10, GJ12, GJ13 and GJ14 each have one part fewer missing (#6649, #6571, #6643, #6635; their checks: 34/0, 23/23 + 21/21, 13/0, 38/38). GJ9 is now recorded as parts missing (its fix, IJ-3 #6564, is unmerged). j_20 was green 3/3 here, but QA-1085's fix has no PR yet.
* **Bugs:** none new. QA-326 is re-typed Bug · Minor with its two failing lines (S2w, S7a), as the tech lead asked on #6717.
* For each journey not passing, the table names the missing rows or bugs, and whether each has an open PR.

Questions for the tech lead: three, at the end of the scorecard (GJ2 and QA-1085's fix; GJ8 and HUMAN-REVIEW-1 "never a blocker"; GJ9 wording).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowzzbTwynkpoGCXGLY
