Title: qa: milestone M3-UI round 5 — PL-22-K4 9.5 after QA1126-WHERE-USED (#6837), BIC-14 Met, QA-1126 closed; UI proven stays 22/28

**Count: UI proven 22/28** (once #7006 merges). Round 5 of milestone M3-UI (R1.80), on origin/main as each item lands. Isolated copies only, live AI off, US$0, never :4400.

| Item | Verdict | On main |
|---|---|---|
| PL-22-K4 re-score (BIC-14 tooltip rule) | **9.5** (was 9), no Must failed, counts (already one of the 22) | 2807c63cd4 (#6837) |
| ADOPT-04 | not scored | not on main: #6866 open |
| PL-6 | not scored | not on main: #7076 open (records only; film blocked on ffmpeg-1013) |
| PL-12 | not scored | not on main: #6661 merged, PL-12's own #7101 open |
| PL-4 | not scored | not on main: #7087 open; staging mail test not run |

**PL-22-K4:** builder's check `check_w1_structure_browser.cjs` 154/0 on two fresh copies. My walk `tests/qa/m3-ui-1214/walks-k4.cjs` ran twice with identical logs: each of the 3 greyed Deletes shows "See where used" with nothing hovered, its tooltip is the reason as text with 0 links (on hover and on focus), Tab reaches the link (focus ring visible), and Enter opens Where used. axe 0 at 1440, 1024 and 375 (and 720, and with the panel open). No sideways scroll. Type 12/14/16/24. Bugs: 0 new; **QA-1126 closed**.

Files: `qa/ui-proven-2026-12-14-m3-round5.md` (report), `qa/reports/2026-12-14-milestone-m3-r5/*.txt` (walk and check output), `qa/BUGS.md` → `qa/BUGS-CLOSED.md` (QA-1126), `studio/tests/qa/m3-ui-1214/walks-k4.cjs`.

Polling origin/main every 10 min for #6866, #7076, #7087, #7101. Each one scored is pushed to this branch, and the count is updated in a comment here.

Questions for the tech lead (in the report): PL-4's staging mail test (staging has no SES identity, P-977); PL-6 if #7076 merges without the film.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKGjzuATxw3hqLWrVnU
