Title: records: completion register — founder decisions 10 Dec: "AI worker" tag (18 rows), demo 13/14 Dec without AI workers, AI-Q1 and AI-Q5 answered

Records only (design/ files: the register, its CSV and its build kit). No app code, no pipeline or gate file. US$0. The current Lead labels it after reading the diff (P-385). Follows #6216.

## What and why
The founder's decisions, typed 10 Dec ~05:5x IST via Founder desk 22:
* **(a) "AI worker" category.** Every open row that an AI worker will cover is tagged "AI worker" in the Essential column ("AI" in the ID cell). These rows are not built from the requirement documents now; they are covered after the demo. **18 rows**: 11 in the AI-workers track (the AIW-* workers including the new set-up co-pilot, AI-SWITCH, AI-QUEUE), 4 older Release 1 AI rows (X7, L3, L5, L-SA11), 2 requirement rows (X-6 reading scans, SA1B-AIREGION) and ADOPT-20. Built AI assists (C3.1, C6.5, C7.5 and others) are Works and are not tagged.
* **(b) Demo date Sun 13 or Mon 14 Dec 2026** ("in 3 to 4 days"), with no AI workers. DEMO-DATE now asks the Lead to fix the day; script 11 Dec, rehearsal 12 Dec; the burn-down points move to match.
* **(c) AI-Q1 answered (Done):** the guardrail is shown live, AI only as a concept. **AI-Q5 answered (Done):** the first AI worker is the **set-up co-pilot**, new row AIW-SETUP (CR-903): it asks for the items a combination needs and fills the right set-up screens as proposals. **AI-Q2 and AI-Q4 not answered:** their recommendations stand as defaults; the rows stay Founder step. AI-Q3 stays open.
* Ids CR-001..CR-902 unchanged; new rows CR-903 (AIW-SETUP) and CR-904..CR-906 (BACKLOG rows added on main since #6216). Counts by script from origin/main and the open PRs at build time.

## 1. Scoreboard (rows by track and status)

| Track | Done | In flight | Ready | Not shaped | Founder step | Dropped | All | Open (not Done, not Dropped) |
|---|---|---|---|---|---|---|---|---|
| Release 1 capability | 132 | 3 | 4 | 74 | 1 | 0 | 214 | **82** |
| Pathway Configurator studio | 104 | 0 | 2 | 15 | 0 | 12 | 133 | **17** |
| Production look (PL) | 5 | 0 | 1 | 13 | 0 | 1 | 20 | **14** |
| Additional requirements (triage, cut list, P-967 re-sort) | 6 | 0 | 29 | 261 | 0 | 54 | 350 | **290** |
| AI workers (guardrailed automation) | 2 | 0 | 0 | 17 | 3 | 0 | 22 | **20** |
| Best of the team: adopt from the partner build | 0 | 0 | 0 | 37 | 0 | 0 | 37 | **37** |
| Production deploy & outside accounts | 1 | 2 | 2 | 6 | 13 | 0 | 24 | **23** |
| Lab clean-up (build pipeline) | 16 | 9 | 13 | 21 | 7 | 7 | 73 | **50** |
| Investor demo & team-code comparison | 12 | 3 | 1 | 16 | 1 | 0 | 33 | **21** |
| **All** | **278** | **17** | **52** | **460** | **25** | **74** | **906** | **554** |

* **Release 1 Works: 108/110** (qa/CAPABILITIES.md on main; R1.1 and R1.5 Partial).
* **114 of the Not shaped rows are stale**: BACKLOG rows from sections dated October–November with no pull request found. The Lead confirms or drops each at the Mon 14 Dec 11:00 IST re-forecast; they are listed, not silently dropped.
* Status words: **Done** (evidence named) · **In flight** (open PR, or a part merged and later parts not seen) · **Ready** (shaped row, no PR yet) · **Not shaped** (no shaped row yet) · **Founder step** (only the founder can do it) · **Dropped** (duplicate, rework, parked or out of Release 1, with the reason).
* "Done" for a BACKLOG row means a product PR whose title names the row merged to main; a row built in parts can show Done after an earlier part. A Release 1 capability is Done only at qa's Works.

## 2. The finish line

* **Investor demo ready when the 162 rows marked "Demo-ready set" are Done** (125 Done today, **37 open**): the 110 Release 1 capabilities, the production-look rows and the investor demo rows (demo script, rehearsal, recording, the team-code comparison).
* **Release 1 complete (28 Feb 2027) when all 832 live rows are Done** (278 Done today, **554 open**). The 74 Dropped rows each carry their reason.
* **Demo date: Sun 13 or Mon 14 Dec 2026** (founder, 10 Dec ~05:5x IST: "in 3 to 4 days"; the Lead fixes the day, row DEMO-DATE). The demo has **no AI workers**: the guardrail is shown live and AI only as a concept (AI-Q1). Script by 11 Dec, rehearsal 12 Dec. What it needs: 110/110 Works, the demo seed rows (IR-2b, IR-12, IR-14), PL-16, PL-2 (one-command golden reset) and PL-6 (the video). At the measured pace (approved → merged median 21 min, rolling-flow-plan v2) this is tight: any demo-ready row still open on 12 Dec 20:00 IST is cut from the script or the day moves; the Lead says which.
* This page does not judge whether the founder will raise money; it counts the work the founder and the team agreed. Legal points stay "Unconfirmed: no counsel"; immigration values come only from official sources (AGENTS.md rule 4).

* **Essential set (founder, 10 Dec: "keep only essential requirements"): 505 rows, 262 Done, 243 open.** Essential = the 110 capabilities, studio, production look, production deploy, the investor demo, the AI-worker track, the adopt rows, the founder-scoped requirement rows (P-954/P-955/P-956) and cut-list rows that serve a golden journey. Proposed NOT essential (the founder decides, question E1 in §7): 242 rows, which are the P-967 move-ins, cut-list rows with no journey and stale rows. Pipeline rows are "support".
* **AI worker (founder, 10 Dec): 18 rows** are covered by AI workers after the demo, not built from documents now. They are tagged "AI worker" in the Essential column and "AI" in the ID cell (§7 lists them). They are not in the demo-ready set.

## Rows per status
* Done: 278
* In flight: 17
* Ready: 52
* Not shaped: 460
* Founder step: 25
* Dropped: 74
* All: 906
* AI worker (Essential column): 18

## For the Lead to check
* The exact demo day (13 or 14 Dec) is yours to fix in DEMO-DATE; §2 says any demo-ready row still open on 12 Dec 20:00 IST is cut from the script or the day moves.
* The AI-worker set is a judgement over row text (list in §7 and `build.py`, `AIW_SRC`); add or remove a source id there and re-run.
* Checks run here: check-docs.sh "docs OK"; names-check on all changed files clean.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
