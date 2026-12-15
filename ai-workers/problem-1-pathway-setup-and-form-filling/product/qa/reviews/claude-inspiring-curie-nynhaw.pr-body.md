Title: qa: milestone M3-UI round 5 — PL-12 9.5 after #7101, counts (UI proven 24/28); PL-4 not on main (founder's merge)

**Count: UI proven 24/28.** That is the 22 already counted, plus ADOPT-04 (#7151), plus PL-12. Round 5 of milestone M3-UI (R1.80), scored on origin/main as each item lands. Isolated copies only, live AI off, US$0, never :4400.

| Item | Verdict | On main |
|---|---|---|
| PL-12 Bring your clients | **9.5**, no Must failed, **counts** | a046b32040 (#7101, 05:09 IST) |
| ADOPT-04 | 9.5, counts (merged in #7151) | yes |
| PL-22-K4 re-score | 9.5, counts (merged in #7113) | yes |
| PL-6 | not scorable here, try 3 of 3: no film (ffmpeg-1013 missing); on the founder's morning list | yes (#7076) |
| PL-4 | not scored | **not on main**: #7087 open, waiting on the founder's merge; the staging mail test has not run |

**PL-12 evidence:**
* Builder checks on fresh copies: `check_pl12_bring_clients` **24/24** (twice), `check_ir4_firm_ready_browser` 25/25, `check_pl3_pricing_claims` 9/9.
* My walk `tests/qa/m3-ui-1214/walks-pl12.cjs`, twice, identical logs, at 1440 and 390 px (plus 1024 and 375 for axe):
  * Pricing shows "Bring your clients: CSV import of clients and open matters." once, outside the plan cards, with no setup time.
  * For firm B's Owner, Home shows "Import your clients" not done, as a link. By keyboard, Tab reaches it with a visible focus ring, and Enter opens Import. Back returns to Home. A FAILED run does not tick the item.
  * For firm A's Owner the item reads "Done" in words and an icon.
  * axe 0 and no sideways scroll at every width.
* The half point off is for next step. A firm with nothing to import can never finish the checklist: the item has no dismiss. This is the reviewer's and breaker's Minor, still an open product question.

Files: `qa/ui-proven-2026-12-14-m3-round5.md` (the PL-12 section, the count, PL-4's row, question 3), `qa/reports/2026-12-14-milestone-m3-r5/pl12-builder-checks.txt`, `walk-pl12-run{1,2}.txt`, `studio/tests/qa/m3-ui-1214/walks-pl12.cjs`.

Question for the tech lead (report, question 3): should qa walk R1.35's "Open cases" import by screens, now that Pricing claims open matters?

Every item in this round is now scored or marked with its reason. PL-4 waits on the founder.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKGjzuATxw3hqLWrVnU
