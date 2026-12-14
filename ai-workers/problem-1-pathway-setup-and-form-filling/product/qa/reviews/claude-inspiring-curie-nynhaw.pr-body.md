Title: qa: milestone M3-UI round 5 — ADOPT-04 9.5 after #6866, counts (UI proven 23/28); QA-1290, QA-1291 (Minor, older than ADOPT-04)

**Count: UI proven 23/28** (22 once #7006 merges, + ADOPT-04). Round 5 of milestone M3-UI (R1.80), scored on origin/main as each item lands. Isolated copies only, live AI off, US$0, never :4400. The PL-22-K4 re-score (9.5, QA-1126 closed) merged in #7113.

| Item | Verdict | On main |
|---|---|---|
| ADOPT-04 code split per route | **9.5**, no Must failed, **counts** | 66f35504f1 (#6866) |
| PL-22-K4 re-score | 9.5, counts (merged in #7113) | 2807c63cd4 (#6837) |
| PL-6 | **not scorable here**, try 3 of 3 (stop): no film; this container cannot record (ffmpeg-1013 missing) | on main (#7076, 21:05 UTC) |
| PL-12 | not scored | not on main: #7101 open |
| PL-4 | not scored | not on main: #7087 open; staging mail test not run |

**ADOPT-04 evidence:**
* Builder checks on fresh copies:
  * chunk check exit 0 (portal first load 719 kB vs the old 3.8 MB bundle)
  * `check_adopt04_split_browser` 61/61, run twice
  * `check_bk3_frame_browser` 431/431
  * `check_pf4ps_portal_home_browser` 52/0
  * `check_pf30s_find_box_browser` **95/98**: 3 placeholder steps fail. They fail the same way on main just before ADOPT-04, so this is not its regression (QA-1290).
* My walk `tests/qa/m3-ui-1214/walks-a4.cjs`, twice, identical logs:
  * A client on a slow phone gets the portal sign-in after 702 kB of script.
  * Staff menu, Back, Forward and reload each draw their own page.
  * While a page's code loads, the staff header stays and "Loading the page" shows.
  * When the code never arrives, the page reads "This page could not be shown" and offers Reload and Go to your home.
  * Signed out, a staff address asks to sign in.
  * axe 0 at 1440, 1024 and 375 on portal sign-in, Pricing, Home, Leads, the loading state and the error state.
* **QA-1291** (UX, Minor): a double click on Home's "Leads" opens a second page. It opens Tasks now and opened Pipeline before ADOPT-04. Recovery is ½ for it.

Files: `qa/ui-proven-2026-12-14-m3-round5.md` (report, ADOPT-04 section), `qa/BUGS.md` (QA-1290, QA-1291), `qa/reports/2026-12-14-milestone-m3-r5/*.txt` (check and walk output), `studio/tests/qa/m3-ui-1214/walks-a4.cjs` and two replays (`probe-a4-placeholder.cjs`, `probe-a4-dblclick.cjs`, each exits 1 today).

Check-ins every 30 minutes for #7087 and #7101.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKGjzuATxw3hqLWrVnU
