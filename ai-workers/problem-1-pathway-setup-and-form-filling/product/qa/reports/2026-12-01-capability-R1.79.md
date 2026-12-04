# qa capability R1.79: re-walk on main ed969dc37, 1 Dec (cloud qa lane; for Lead 10; Opus 5.5 medium; live AI off; US$0)

**Item:** R1.79 "Firm dashboards and reports" (the Reports page). Done when: "Dashboards for the front office, cases and the firm read from the records, within the person's rights".
**Asked:** "merged in #3864 at 17:12 IST 30 Nov and has no qa proof yet (P-728)".

**Verdict: Works. Re-confirmed on main's head.** The row stays Works.

## The ask's premise: a proof already exists
- R1.79 was scored **Works on 30 Nov** at #3864's merge commit (0cd78157d) on GitHub's runners: walks [46411730058](https://github.com/expat-ready/xpatready/actions/runs/46411730058), job 141824238563, j_79 12/12. The record is `qa/reports/2026-11-30-capability-R1.35-R1.79.md` (commit ea6c06670), and the clause was confirmed there.
- **Likely reason it read as unproven:** `qa/built/R1.79.md` was never deleted after that re-score. The skill says to delete it in that round (§1 after-merge). This PR deletes it now. Any tool that reads `qa/built/` as "awaiting qa" (P-728's count?) would have flagged R1.79 because of that marker.

## Parts (MVP-CHECKLIST row 79): all merged
PF-R1 #3291, CS-R1 #3642, PF-R2fo #3734, PF-R2cm #3812, PF-R3 #3864. **No reports code changed between 0cd78157d and ed969dc37:** `git diff --stat` over `api/src/platform/reports/`, `api/src/client-money/reports/`, `api/src/features/*reports*` and `api/src/case-reports.ts` is empty.

## Walk: j_79 on fresh isolated copies of main ed969dc37 (qa_r179, port 4477; AI_LIVE=off, PLATFORM_IDENTITY=local, PLATFORM_SAMPLE_SEED=on; never :4400)
**12/12 on both runs, each on a fresh copy** (`2026-12-01-capability-R1.79/j79-run{1,2}.txt`; screenshots are not committed: qa PNGs are git-ignored).
| Step | Result (both runs) |
|---|---|
| W1 Owner follows Reports from Home, no address typed → Owner dashboard | PASS |
| W2 Fees billed per currency = this month's invoices in the DB (CAD 2,260.00 · USD 525.00); last month's do not match (the judge catches a fake) | PASS, PASS |
| W3 Leads added = the firm's leads this month in the DB (1) | PASS |
| W4 Open cases by stage = the API's answer, Whole firm | PASS |
| W6 Export Tax collected: file rows = API rows; one `report.exported` audit line | PASS |
| W5 Case Officer: "Your work", no picker, no Export, money "Not in your access" | PASS |
| W5 Case Manager: picker shown (Whole firm), no Export, money "Not in your access" | PASS |
| W7 375, 1024 and 1440 px: no sideways scroll, no serious axe finding | PASS ×3 |
| no page error | PASS |

Gate A: PASS. The read-only walk ends at the audited export, which is the hand-over.

**An earlier attempt that does not count (my error, not the product's):** my first start command had a broken output redirect, so it never ran. A later `status` call then started the copy with the default ttl and without `PLATFORM_IDENTITY=local`, and sign-in timed out at `j_79.ts:63`. The second run on that same copy refused its leftover rows. Both clean runs on correctly started copies passed 12/12.

## Bugs: 0 Blocker · 0 Critical · 0 Major · 0 Minor. No new rows

## What I could not test, and why
- **Headed walk:** this cloud copy has no display.
- **Read-only walk on the shared demo (:4400):** not reachable from this copy.
- **GitHub walks on ed969dc37:** not dispatched (a cloud lane asks the Lead). The row's GitHub run stays 46411730058 on 0cd78157d. The reports code is byte-identical since then.
- **Coverage (c8):** not run. No reports code changed since the 30 Nov verdict.
- **Whether the Case Officer's figures are their own cases only:** the walk checks only what the page shows. The 30 Nov report said the same.

## Questions for the tech lead
1. **P-728's "no qa proof" signal for R1.79:** does it read `qa/built/`? If so, this PR deleting the stale marker clears it. If it reads something else, tell me what, because the 30 Nov Works record with run 46411730058 is on main.
2. **A GitHub run on main's head:** do you want `walks.yml -f journeys="j_79"` on ed969dc37 for a head-of-main run id in the row? It would cost CI minutes and show nothing new, since the code is unchanged.

## Suggestions
- After-merge re-scores should fail CI when a `qa/built/<ID>.md` remains for a row already scored Works at or after the marker's commit. *Later · Scaffolding.*
- j_79 W5 should add a judge for the Case Officer's figures against their own cases (the 30 Nov caveat). *Later · Capability.*

## Addendum, 2 Dec (for Lead 18; decided by the lane within the written rules, founder A574)
- **Q1: does P-728 read `qa/built/`? No.** P-728 (DECISIONS-P-1-to-P-764.md:43), word for word, part (3): "**Automatic proof now** (brings P-722/P-724's step forward): when an item's last part merges, GitHub runs its pack and J-test and posts the verdict on the item; qa walks each journey once." It names no `qa/built/` file. That marker is P-219/P-221's "Built, awaiting qa" flag, which qa deletes when it re-scores. Deleting `qa/built/R1.79.md` in #4494 was right.
- **Applying P-728 to R1.79:** the automatic proof ran at the last part's merge. #3864 carried `Completes: R1.79`, and item-proof run [46411730270](https://github.com/expat-ready/xpatready/actions/runs/46411730270) on 0cd78157d passed detect, `prove (R1.79)` and report. qa walked the journey on 30 Nov (walks 46411730058) and again on 1 Dec (above). The 1 Dec premise, "no qa proof yet", was wrong on both counts.
- **Q2: walks.yml j_79 on ed969dc37: not dispatched. Reason:** Lead 11 already ran j_79 on a later main, 4bbebc2c4 (walks [46574080600](https://github.com/expat-ready/xpatready/actions/runs/46574080600)), and it was green. The reports code is unchanged from 0cd78157d through that commit. walks.yml takes a branch ref, not a SHA. A run on the older ed969dc37 would only repeat a proof that is already green on a newer commit (P-728: "qa walks each journey once").
