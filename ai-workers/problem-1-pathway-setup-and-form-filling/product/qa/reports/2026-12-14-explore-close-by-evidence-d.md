# qa explore CLOSE-BY-EVIDENCE-D — 14 Dec 2026

From the tech lead (Lead 2), started by the Founder desk. Records only, no app code. Main **f383b08e10** (#7011).

## Scope
* `qa/BUGS.md`'s table runs from line 31 to line 382, so the middle is line 206. The scope was every open Minor row below line 206: **157 rows**. Sweep C takes the top half.
* **82 rows skipped** because an open PR names them (100 open PRs read at 13:0x UTC).
* That left **75 rows checked**. Three of them (QA-132, QA-133, QA-328) were closed on main by MINOR-BATCH-R2 while this sweep ran, so they are already in `BUGS-CLOSED.md`.

## Verdict
* **Closed with proof: 14.** Each is in `BUGS-CLOSED.md` with its proof.
* **Still failing or not closed: 49.** Each row gets a "Sweep D" note naming the file and line on f383b08e10.
* **Not decided by code: 9.** These are questions, ops work, or rows that need a run that was not done.

No row was closed by guess. Every close names a merged PR and that PR's recorded runs, and four of them were also observed here.

## Closed (14)
| Row | Proof |
|---|---|
| QA-529, QA-787, QA-788, QA-789, QA-865, QA-1079 | #6886 (TEST-FLAKES-17, 3bc0a01d70). Each check passed 5 runs in a row on its first try, each on a fresh copy. The fixed lines are on main: c83_review 25/25, s5_leadcheck 21/21, pf21rs 67/67, csd6_reads 16/16 (W3 keyboard 15/15), tk7 11/11, ag9_reject 17/17. QA-789's quarantine end stays with BACKLOG row CS-D6-W3K. |
| QA-818 | Fixed by QA-1085 (fc14683fc4, in main). j_20 passed 66/66 ×5 in #6886's runs. |
| QA-782, QA-745 | #6997 (TEST-FLAKES-B, e625dda21d). QA-782: under the mutation the old check went 34/35 and the fix 35/35. QA-745: 32/32 twice on one copy. |
| QA-799, QA-1117, QA-1118 | #7002 (TEST-FLAKES-C, d41a34d8c2). QA-799: j_35 21/21 twice on one copy. QA-1118: PL-14 32/32 on a copy holding a Structure and no release. QA-1117 was **observed here**: `capture-demo.ts name=qapl6cap port=4476 --print-args` printed `name=qapl6cap port=4476` and exited 0. |
| QA-347, QA-356 | #6921 (MINOR-BATCH-S3, 8bb2c752e3). **Observed here** on isolated copy `qa_sweepd` :4471: `check_minor_batch_s3.ts` passed 22/22, exit 0. The QA-347 lines (API and page) and the QA-356 lines all PASS, with the expected words on screen. |

## Still failing, or checked and not closed (49)
* **Code on main still does what the row says (47 rows):** QA-130, 310, 313, 319, 320, 326, 346, 351, 331, 333, 334, 353, 360, 368, 380, 509, 521, 603, 607, 618, 695, 656, 697, 759, 744, 800, 832, 840, 841, 845, 847, 869, 873, 874, 880, 912, 913, 914, 915, 923, 1061, 1083, 1084, 1114, 1130, 1128, 1141.
  * Each row's note names the file and line.
  * QA-847 was reworded by CP1-UPLOAD-STATE, but the status is still said twice.
  * QA-656: its BACKLOG part is answered (the PF-8rc row). The job itself waits for the account.
* **QA-864:** the fix is on main (QA-929's focus wait). This is the same step as QA-929, an open Major under row QA929-VIEWS-FOCUS, so it closes together with QA-929.
* **QA-1113:** likely fixed. The help button is `size-6` (24 × 24 px) since 5b04b5a55d. It stays open until audit.cjs "small" measures it.

## Not decided by code (9)
* **Questions:** QA-82 (needs content, not code), QA-369 (the founder), QA-381 (P-133 vs P-134, the founder), QA-696 (the tech lead), QA-1145 (reword C6.10 to P-242, the tech lead).
* **Ops:** QA-657 (needs a real cloud restore drill).
* **Tooling reach:** QA-775 (the code is unchanged).
* **Needs a run:**
  * QA-376 is intermittent; the run needed is the 40-Tab check.
  * QA-868: the code now drops submitted filings, but closing it needs a re-walk of a submitted case.

## What I could not do
* No walk by screens; this sweep was a records sweep.
* Code reading was done on `git show f383b08e10:<path>` by two fresh readers. I spot-checked the lines they cited for the closes.
* No suites were re-run, apart from `check_minor_batch_s3.ts` and capture-demo's `--print-args`.

## Questions for the tech lead
1. QA-864 and QA-929: QA-929's wait is on main (check_pf22s_views_browser.ts:323). Recommendation: QA929-VIEWS-FOCUS closes both, using its own 5-run evidence.
2. QA-1113 and QA-868 are likely fixed by code. Recommendation: the next after-merge round measures them (audit.cjs "small", and a submitted case's header) and closes them.

## Suggestions
* *Later · Scaffolding:* a builder's PR that fixes a row could move that row to `BUGS-CLOSED.md` with its proof once it merges, so that sweeps like this one are not needed. Today 14 rows sat open after their fixes had merged.
