# qa capability R1.58 — 5 Dec 2026 (re-score after FO-7m)

**Run.** Mode `capability R1.58`. Started by the Founder desk for Lead 29 (5 Dec 17:5x IST); `current-lead.sh` at session start named Lead 28. Cloud qa, Opus 5.5 medium (P-788). Live AI off, US$0, no priced or vendor call. Main tested: **2b1e76269**, the merge of #4888 (FO-7m, the monthly trust check, 12:28Z). Fresh isolated copies only (qa58r1 :4471, qa58r2 :4472, qa58p :4473, qa58h :4474, qa58q :4475), each started and stopped in one command with `AI_LIVE=off PLATFORM_IDENTITY=local`. Dup check: no open qa PR for R1.58 (open qa PRs: #5176 R1.15, #5160 nightly, #5044 after-merge, #5038 R1.112/R1.54, #4987 R1.107).

## Verdict
**R1.58 Trust or operating on every payment; per-client ledger; "to move" list: Works (was Partial).** Every part on the checklist row is on main (FO-7a, FO-7t, FO-7s3a, FO-7s3b parts 1a-1d, 2, 3, FO-7m). All four clauses confirmed on 2b1e76269; the row's pack is green on main's head on GitHub's runners: walks [47519803486](https://github.com/expat-ready/xpatready/actions/runs/47519803486), job 145673452046 "walk j_58", 25 PASS, 0 FAIL (push run on 2b1e76269, the configured checkpoint loaded, P-322). One new UX Minor (QA-872), not holding.

## Clauses
| # | Clause | Evidence | Result |
|---|---|---|---|
| 1 | Every payment is trust or operating (the database refuses neither) | j_58 W1 (API and underneath) | confirmed |
| 2 | Never below zero through a payment out, a transfer or a move (fail case) | j_58 W2, W3, W4 fail; `check_fo7mv_move_list` 45/45; `check_fo7t_to_move` 49/49 | confirmed |
| 3 | A reversal of a hand-recorded payment is accepted below zero; the party shows red on the shortfall list | j_58 W5 (API, database, Money › Trust in red) | confirmed |
| 4 | Earned trust money is on "to move" until moved | j_58 W4 (To move page: "I moved these", Undo with a reason, recorded again); `check_fo7s3b_tomove_browser` 32/32 | confirmed |
| part | FO-7m: the monthly trust check (AG-6-74) | `check_fo7m_monthly_check` 35/35, its browser check 16/16, qa probes 9/9, qa person walk | works; QA-872 at 400 px |

## Evidence (all in `2026-12-05-qa58/`)
| What | Files | Result |
|---|---|---|
| j_58 on GitHub's runners, main 2b1e76269 | walks 47519803486, job 145673452046 | **25/25** |
| j_58, fresh copies | `j58_run{1,2}.txt` | **25/25 twice** |
| `check_fo7m_monthly_check` (scratch database) | `check_fo7m_monthly_check_run{1,2}.txt` | 35/35 twice |
| `check_fo7m_monthly_check_browser` | `fo7m_browser_run{1,2}.txt` | 16/16 twice: journey, a difference asks a note, figures changing while open refused in words, keyboard only, axe 0 serious, no sideways scroll at 375/1024/1440, firm's "today", trust off |
| `check_fo7s3b_tomove_browser` | `fo7s3b_tomove_run{1,2}.txt` | 32/32 twice |
| `check_fo7mv_move_list`, `check_fo7t_to_move` | `…_run{1,2}.txt` | 45/45, 49/49 twice |
| qa probes (new) `tests/qa/check_r158_fo7m_probes.ts` | `probes_run{1,2}.txt` | **9/9 twice** |
| qa person walk (new) `tests/qa/check_r158_fo7m_person.ts`, 400 and 1024 px | `person_run{1,2}.txt` | 6/8 twice: the two 400 px steps fail on QA-872 only |

## Like a person (headless Playwright, the Owner, only what the page shows)
* Money's menu offers **Monthly check** at both widths (side column at 1024 px; a row at the top below 768 px). The page says what it does: "Once a month, type the bank's trust balance. ExpatReady shows what it should be, part by part, and saves the result. Each currency is checked on its own."
* Statement date 30 Nov: Case balances CAD 250.00 with "Where it comes from" in words (hidden below 768 px). Bank 270.00 → difference CAD 20.00, the note field appears; Save without it saves nothing and the page asks for the note.
* With a note: "Check saved: 30 Nov 2026: bank CAD 270.00, expected CAD 250.00, difference CAD 20.00." and the check in **Saved checks (CAD)** in red with its note and who saved it (1024 px). A double click on Save writes one check; reload keeps it; Back then Forward writes nothing; no sideways scroll.
* **At 400 px (QA-872):** Saved checks shows only Statement date, Bank and Difference. The red CAD 20.00 has no note and no way to open it on a phone; the note is only in the CSV.

## Underneath (API probes, `check_r158_fo7m_probes.ts`)
* Roles: no session 401; the Case Officer 403 "Your roles do not include the permission this needs (agent/payment:record)."; a trust-off firm 404.
* Ten wrong inputs (missing or unknown currency, "31-11-2026", 2026-02-30, an amount as text, a fraction of a cent, an unknown field, negative in transit, a 501-character note, an over-large amount): each 422 Problem Details naming the field in words, never 500, nothing written. A future statement date: 422 "Choose a statement date before today: the day must have ended, so every entry of it is counted."
* A difference with no note: 422 "Add a short note about the difference. The bank figure differs from the expected balance by CAD 20.00. Nothing was saved." A French/Chinese/Arabic-digit note is stored exactly as typed, with one audit line `money_monthly_check.saved`.
* Two saves at once: both 201, two rows (a check is a dated record; repeats are allowed by design, no 500).
* Insert-only: the database refuses UPDATE and DELETE ("rows are never changed or removed … a mistake is a new row").
* History: pages of 2 with a cursor; `pageSize=abc` 422 "pageSize must be a whole number from 1 to 200."; a bad cursor 422 "after is not a cursor this list gave."; the CSV (text/csv) carries the note.

## Bugs: 0 Blocker · 0 Critical · 0 Major · 1 Minor (new QA-872, UX)
QA-872: below 768 px Saved checks hides the Note (and Expected below 640 px, Saved by below 1024 px). Not holding Works: the clause is met at every width; the note is readable at 1024 px and in the CSV. Owning lane: screens.

## Not tested
* No headed walk and no shared-demo (:4400) read-only walk: a cloud lane has neither (as earlier cloud qa rounds).
* No c8 coverage, no graph rerun, no full `run-suites.sh`: capability mode, one row; its suites run per part. CI on #4888 and the walks push run on 2b1e76269 are green.
* 200% zoom not walked separately; 400 px stands in for it (the same breakpoint).
* Legal reading of the three-way reconciliation: Unconfirmed: no counsel.

## Questions for the tech lead
1. Two monthly checks for the same currency and statement date both save (no "already checked" prompt). I scored it as by design (a check is a dated record; a correction is a new row). Is that the ruling, or should a second save for the same date ask first?

## Suggestions
* QA-872: show the note (and who saved it) stacked under each row below 768 px. *Later* · *Capability*.
* A j_58 step for the monthly check (W7: parts at a date, a difference needs a note), so the row's walk covers every part. *Later* · *Scaffolding*.

## Done when
R1.58 scored Works in `qa/CAPABILITIES.md` with the run id (P-339); its four clauses confirmed in `qa/clauses.tsv`; `python3 tools/clauses.py check` exits 0; QA-872 in `qa/BUGS.md`; records and qa checks only.
