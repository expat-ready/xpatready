Title: records: SEC-5 — security and scale brief final: every claim linked, SEC-3 NOT MEASURED

No migration; no shared contract changed (records only: one data-room page and this body).

## Explainer
What changed: `product/design/data-room-2026-12/security-and-scale-brief.md`, the one-page brief for an outside technical reviewer (DD-4 data room, CR-832), goes from "final draft" to **final, 15 Dec**:
1. Every claim line now ends in a clickable link: GitHub Actions runs and PRs as full URLs, files as relative links, capability rows (R1.n) to `qa/CAPABILITIES.md`, rows to `BACKLOG.md`.
2. SEC-3 (load, k6) reads **NOT MEASURED** (section 5 title, p95 line, misses line, status line, known gaps) instead of "Pending".
3. What moved since 14 Dec: IJ-4 (#6888) and IJ-5 (#7158) merged, so SEC-3 now waits only on STAGING-RESET-STREAMS (not started), a fresh reset, a deploy whose check 6b opens a Sample case, and the run. SEC-2c's `frame-src` fix merged (#6832, `security-headers.ts` line 56); its staging re-scan has not run. Identity gains one line for the Studio's API on staff sign-in (#6888, #7158).
4. A pre-existing mix-up fixed: the line "CI restore drill passed 21 Nov, restore 21 s" cited `qa/evidence/2026-11-21-R1.14-drill.txt`, which is in fact a staging point-in-time restore (845 s). Now two lines: the staging restore (845 s, that file) and the CI drill (21 s, read in nightly run 44893988642's `restore-drill` job log, job 136815605085: "restore time: 21 s", "every check passed"; the run itself is red for its suites job, said on the line).
5. Known gaps gain "restore checks on the restored copy are owed" (already in section 4).
Why: BACKLOG SEC-5's Done when ("every claim on the page links its evidence file or run id; merged as records by Tue 15 Dec") and the task: SEC-1 #6775, SEC-2 run 49089724668 + #6800, SEC-4 drill 12 Dec, SEC-3 NOT MEASURED until the k6 run.
What could break: nothing. No code, test or workflow changes.

## What and why
Row SEC-5 (BACKLOG; evidence lane; P-999 security pack). Evidence read on main 0772450056: every run id quoted was read from the Actions API today (name, conclusion, date): 44893988642 nightly, 48917211551 zap-baseline, 48917824945 / 48917925791 / 49073606147 load-sec3, 49071571691 / 49183901277 deploy, 49089724668 zap-baseline, 49291479733 / 49305975887 staging-reset. PR states read today: #6775, #6800, #6821, #6832, #6888, #7158, #7014, #6514 merged; #6529 open.

## Plan
1. Link every claim; SEC-3 to NOT MEASURED; refresh the lines that moved since 14 Dec. Done.
2. When the k6 run lands (#6529): replace section 5's NOT MEASURED lines with p95 per route and the run id (a follow-up records PR).

Duplicate check: searched BACKLOG SEC-5, open PRs touching `security-and-scale-brief.md` (none; #6809 and #7125 merged, earlier stages of this row), `qa/BUGS.md` (no SEC-5 entry); none.

## Done when; stop after 3 tries
Done when: every claim line on the page links its evidence file or run id. Test: `grep -E '^\* ' security-and-scale-brief.md | grep -vE '\)\.?$'` prints nothing (grep exit 1); every relative link resolves (a loop over `](…)` targets with `test -e` prints no BROKEN); `bash product/tools/check-docs.sh` exits 0. Stop after 3 tries on the same step, then "Question for the tech lead".

Mutation: none (records only; no code or test changed).

## Checks
* Evidence-line grep: no claim line without a link (grep exit 1).
* Relative links: 0 broken.
* Run ids: 10 of 10 resolve in the Actions API.
* `bash product/tools/check-docs.sh`: docs OK, exit 0.

On the demo: nothing (records).
Cost: US$0. Live AI off.
Docs read: none (no new library API)

## Review rounds
Round 1 on 5226744bf378bf544102c51dc0550060b42f4e77: Changes (2 Important, 0 Nit, 1 Pre-existing).
* Important 1, the 10055 cause stated as proven: fixed in the next commit. The hedge is back: the scan log does not name the directive, the code points to `frame-src … https:` (BACKLOG SEC-2c), and the scan confirms it only at SEC-2c's staging re-scan.
* Important 2, R1.5 shown as Partial 4 of 5 while `qa/CAPABILITIES.md` says Works 5 of 5: fixed in the next commit. It now reads Works, 5 of 5, qa 13 Dec on staging, linking `qa/reports/2026-12-13-capability-R1.5-c4.md`.
* Pre-existing: `prr.md` lines 10 and 14 still show R1.1 and R1.5 as Partial. Out of this row's touch list. Its refresh belongs to row PRR-REFRESH (BACKLOG, items 2 and 6), listed below as a question.

## Questions
Question for the tech lead: `prr.md` items 2 and 6 still show R1.1 and R1.5 as Partial, but CAPABILITIES says Works. My recommendation: PRR-REFRESH takes the status update now, without waiting for SEC-3, because those two statuses no longer depend on the load run.

---
🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKL1uCP1NWruXwh81Tv
