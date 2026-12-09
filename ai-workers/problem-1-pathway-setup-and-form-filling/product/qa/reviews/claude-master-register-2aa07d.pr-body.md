Title: records: completion register CR-001..CR-842 — everything we said we will do, with IDs, status and evidence (founder ask 10 Dec)

Records only (design/ files: the register, its CSV and its build kit). No app code, no pipeline or gate file. US$0. The current Lead labels it after reading the diff (P-385).

## What and why
Founder, typed 10 Dec ~05:0x IST via Founder desk 22: "collate everything we said we will do and decided, give IDs, and start tracking; once these numbers are met I should not be worried about anything; I record the video, show it, and get the investment; and compare with my team's code".

* `product/design/completion-register.md` + `completion-register.csv`: **842 rows, CR-001 to CR-842**, each with business name, source IDs, track, owner, status, evidence (or the reason it is Dropped), Done when, ETA IST, depends on.
* `product/design/completion-register-build/`: `run.sh` rebuilds both files from origin/main and the GitHub open-PR list; ids stay fixed across re-runs (checked: a second run gives a byte-identical CSV).
* Measured from origin/main 9d8820c19a at 05:03 IST 10 Dec plus the open PRs read then; every count is by script.

## 1. Scoreboard (rows by track and status)

| Track | Done | In flight | Ready | Not shaped | Founder step | Dropped | All | Open (not Done, not Dropped) |
|---|---|---|---|---|---|---|---|---|
| Release 1 capability | 132 | 2 | 2 | 74 | 1 | 0 | 211 | **79** |
| Pathway Configurator studio | 104 | 0 | 2 | 15 | 0 | 12 | 133 | **17** |
| Production look (PL) | 4 | 1 | 1 | 13 | 0 | 1 | 20 | **15** |
| Additional requirements (triage, cut list, P-967 re-sort) | 6 | 0 | 28 | 260 | 0 | 54 | 348 | **288** |
| Production deploy & outside accounts | 1 | 2 | 2 | 6 | 13 | 0 | 24 | **23** |
| Lab clean-up (build pipeline) | 16 | 9 | 13 | 21 | 7 | 7 | 73 | **50** |
| Investor demo & team-code comparison | 12 | 3 | 1 | 16 | 1 | 0 | 33 | **21** |
| **All** | **275** | **17** | **49** | **405** | **22** | **74** | **842** | **493** |

* **Release 1 Works: 108/110** (qa/CAPABILITIES.md on main; R1.1 and R1.5 Partial).
* **114 of the Not shaped rows are stale**: BACKLOG rows from sections dated October–November with no pull request found. The Lead confirms or drops each at the Mon 14 Dec 11:00 IST re-forecast; they are listed, not silently dropped.
* Status words: **Done** (evidence named) · **In flight** (open PR, or a part merged and later parts not seen) · **Ready** (shaped row, no PR yet) · **Not shaped** (no shaped row yet) · **Founder step** (only the founder can do it) · **Dropped** (duplicate, rework, parked or out of Release 1, with the reason).
* "Done" for a BACKLOG row means a product PR whose title names the row merged to main; a row built in parts can show Done after an earlier part. A Release 1 capability is Done only at qa's Works.

## 2. The finish line

* **Investor demo ready when the 162 rows marked "Demo-ready set" are Done** (124 Done today, **38 open**): the 110 Release 1 capabilities, the production-look rows and the investor demo rows (demo script, rehearsal, recording, the team-code comparison).
* **Release 1 complete (28 Feb 2027) when all 768 live rows are Done** (275 Done today, **493 open**). The 74 Dropped rows each carry their reason.
* **Proposed demo date: Fri 18 Dec 2026** (Lead to confirm, row DEMO-DATE). Why: 110/110 is due today 14:00 IST; the demo seed rows (IR-2b, IR-12, IR-14) and PL-16 are in review; PL-2 (one-command golden reset) and PL-6 (the video) need about a week of lane time at the measured pace (approved → merged median 21 min, rolling-flow-plan v2), with a rehearsal on 17 Dec.
* This page does not judge whether the founder will raise money; it counts the work he and the team agreed. Legal points stay "Unconfirmed: no counsel"; immigration values come only from official sources (AGENTS.md rule 4).

## Rows per status
* Done: 275
* In flight: 17
* Ready: 49
* Not shaped: 405
* Founder step: 22
* Dropped: 74
* All: 842

## For the Lead to check
* A BACKLOG row's status comes from PR titles (product PRs only; records and qa PRs are ignored); a row built in parts shows In flight when only a part or step A is seen. 114 Not shaped rows are stale (October–November sections, no PR): confirm or drop them at the 14 Dec re-forecast.
* Proposed demo date Fri 18 Dec 2026 (row DEMO-DATE) is a proposal for the Lead to confirm or replace.
* STATE ticks owed (not done here, STATE is the Lead's): A611, A612, A613 done; A395 needs its seat-split DECISIONS row; A605 needs only the CodeQL switch.
* Team-code comparison: method only (§5). Every number in it is "not measured" today; the newest partner capture is 28 Oct (stale), so CMP-DATA starts with a read-only refresh.
* Checks run here: check-docs.sh "docs OK"; names-check on all new files clean.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
