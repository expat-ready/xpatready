# qa capability retest — Majors B (QA-754, QA-498, QA-201, QA-932, QA-1063, QA-931, QA-427, QA-181), 13 Dec

Run: `/qa capability retest`, started by Founder desk 2 on the founder's typed ask (13 Dec 11:0x IST). Main **fd0a6e0bd7**
(#6756), cloud copy, branch `claude/qa-retest-majors-b-1213`. Live AI off, US$0. Each named check ran on its **own fresh
isolated copy** (`tools/isolated.sh qa_<x> 447n start --ttl 40`, stopped by trap in the same command), twice. Evidence
the records lane gave (#6735, "Records lane, 13 Dec") was read per row; nothing else was taken on its word.

## Verdict
**Major bugs in this batch: 8 → 1 open Major (QA-931, 1 first-try record owed) + 1 new Major (QA-1091) + QA-181 re-rated Minor.**
Six closed (QA-754, QA-498, QA-201, QA-932, QA-1063, QA-427) and moved to `qa/BUGS-CLOSED.md`.

| Bug | Check (command, on a fresh copy of fd0a6e0bd7) | Runs · exit | CI since the fix (retry-watch, 14 days of bot comments) | Verdict |
|---|---|---|---|---|
| QA-754 | `node tests/check_c69_page_browser.cjs 447n xr_studio_qa_c69{a,b}` | 55/55, 55/55 · exit 0, 0 | its line ("after Mark reviewed … focus is on the result's heading") never failed a 1st try after #3937 (27 Nov). **A sibling line did, twice** (below) | **closed**; new **QA-1091** |
| QA-498 | `COPY_PREFIX=screens node tests/check_bk5_start_browser.cjs 447n xr_studio_qa_bk5{a,b}` | 46/46, 46/46 · exit 0, 0 (BR-6 "Try again (double clicked) runs both calls once and lands on Immigration programs" PASS both) | no retry-only pass in 14 days; fix #2054 (17 Nov) | **closed** |
| QA-201 | `bash product/tools/check-typecheck.sh` (no server) | 19/19, 19/19 · exit 0, 0 (TS5058, TS18003, TS2688 each exit 2, never PASS) | n/a | **closed** |
| QA-932 | `tsx --tsconfig api/tsconfig.json tests/check_pf18ns_bell_browser.ts 447n xr_studio_qa_pf18{a,b}` (copy AI_LIVE=off PLATFORM_IDENTITY=local) (+ one plain `tsx` run) | 29/29, 29/29 · exit 0, 0 | last retry-only pass 9 Dec 01:33Z (batch #6133); fix #6127 merged 9 Dec 11:44Z; none after | **closed** |
| QA-1063 | `tsx --tsconfig api/tsconfig.json tests/check_pf121_switches_browser.ts 447n xr_studio_qa_pf121{b,c}` (copy AI_LIVE=off PLATFORM_IDENTITY=local) | 35/35, 35/35 · exit 0, 0 | last retry-only pass 12 Dec 07:46Z (batch #6577); fix #6543 merged 12 Dec 08:10Z; none after | **closed** |
| QA-427 | `tsx --tsconfig api/tsconfig.json tests/check_qa427_client_card.ts` + `node tests/check_qa427_client_card_browser.cjs 447n xr_studio_qa_q427{a,b}` | unit 15/15 ×2 · exit 0; browser 17/17 ×2 · exit 0 | n/a | **closed** on the unit check (+ the browser check's patched-status step); the real all-submitted screen walk **not retested** (needs Adobe Validate on the Mac) |
| QA-931 | `tsx --tsconfig api/tsconfig.json tests/check_forms_c212_progress.ts 447n xr_studio_qa_c212{a,b}` (+ one plain `tsx` run) | 55/55, 55/55 · exit 0, 0 | 6 retry-only passes 11–12 Dec, **all before** the fix (#6687 merged 12 Dec 20:37Z). After it: **4 first-try passes** in pr-suites (below), 0 retries, 0 fails | **open: 1 first-try record owed** |
| QA-181 | `lane.sh bind qa` on this fresh cloud clone; `tools/web-fresh.sh stamp` | bind continued `claude/qa-capability-r15-1213` (another qa session's unmerged branch, 2 commits, <24 h: by design); `web/dist/.source-stamp` = sources' stamp | n/a | **re-rated Minor**, stays open (below) |

The first plain-`tsx` run of PF-121 (`tsx tests/check_pf121_switches_browser.ts`, without `--tsconfig api/tsconfig.json`)
stopped at esbuild "Parameter decorators only work when experimental decorators are enabled": a wrong command on my side
(run-suites.sh uses `--tsconfig`), not counted. Every counted run uses CI's command.

### QA-931: first-try records after the fix (pr-suites job logs, `| check_forms_c212_progress.ts | PASS |`, no retry line)
1. run 49067275589 (13 Dec 04:34Z, PR head d7e53c3caf) job 150932777856: PASS 55/0
2. run 49067237340 (04:34Z, 97dd7b45ce) job 150932444657: PASS 55/0
3. run 49067052073 (04:31Z, c835ed542a) job 150931855832: PASS 55/0
4. run 49067570364 (04:38Z) job 150934638121: PASS 55/0
Every other pr-suites run since 20:37Z (24 green, 31 other) was scanned: none ran the suite to a FAIL. **Owed: 1 more
first-try record**; the next qa round that sees one (or the 5th green part) closes it.

### New: QA-1091 (Major, CI retry pass; B122 F5)
`check_c69_page_browser.cjs` line 77, "after Run case check, focus is on the result's heading (the button became Run
again)", failed its 1st try and passed on retry **twice after QA-754's fix**: batch #5862 (holds #5861), run
[47941704802](https://github.com/expat-ready/xpatready/actions/runs/47941704802), 7 Dec 23:38Z; batch #6082 (holds
#6024), run [48119366374](https://github.com/expat-ready/xpatready/actions/runs/48119366374), 8 Dec 18:38Z. Same shape as
QA-754: the step reads focus after `settle()`'s 300 ms, not after the focus move; #3937 held only the Mark-reviewed read.
Passes 2/2 here. Not reproduced on a cloud copy. Expected: the check waits for `document.activeElement` to be `#result`
(or the page moves focus only after the re-render). Lane: screens.

### QA-181 re-rated Minor
Not a Release 1 item, no wrong result for a user: today `lane.sh bind qa` checked out another qa session's unmerged branch
from this morning (as designed for a branch under 24 h), `lane.sh setup` built from it, and `isolated.sh`'s web-fresh
guard kept copies right (stamp `838f00fc…` equals main's sources). Still open: (1) a parallel session's live branch is
continued by a new session, so two sessions can push one branch; (2) `tools/web-fresh.sh` names its test
`product/tools/check-lane-bind.sh`, which is not in the tree.

## What could not be tested
* QA-427's "nothing after submission" on a real case whose filings are all submitted: needs the validated-PDF path
  (Adobe Validate on the Mac). The unit check and the browser check's one patched status field cover it here.
* Headed walks: none needed (every row is a test-timing or tooling fault); no shared-demo (:4400) step.

## Questions for the tech lead
1. QA-931: close on the 5th first-try record without another qa round (any lane may quote the job), or keep for qa?
2. QA-181 (2): should a fresh lane session ever continue another session's branch that is under 24 h old?

## Suggestions
* *Later · Scaffolding:* one `waitForFocus("#result")` helper in `check_c69_page_browser.cjs` for every focus read (fixes QA-1091's shape at once).
