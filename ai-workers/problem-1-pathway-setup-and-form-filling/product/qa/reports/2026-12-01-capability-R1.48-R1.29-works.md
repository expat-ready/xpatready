# qa capability R1.48 and R1.29 — Works (1 Dec 2026, main 964b14c27)

**Run:** cloud qa (Opus 5.5 medium), for Lead 12, after QA-808's fix #4529 ("the Messages box follows a merge", A543) merged as 964b14c27. US$0, live AI off, local email adapter, isolated copies; GitHub's runners for the verdict.

## Verdict: R1.48 Works, R1.29 Works (P-339)
* **GitHub's runners, main 964b14c27:** walks run [46648712341](https://github.com/expat-ready/xpatready/actions/runs/46648712341) (Lead 12's dispatch): job `walk j_48` (142646924828) **41/41, exit 0**; job `walk j_29` (142646924768) **27/27, exit 0**. Read from the job logs (the artifact host is not reachable from this cloud copy).
* **QA-808's own case, `tests/qa/check_qa808_survivor_box.ts` (new):** two bookings on `/book/sample-firm` with `bounce.sample@example.com`; the first confirmation BOUNCED and the address suppressed once, the second SUPPRESSED (HARD_BOUNCE), its person merged into the first at arrival (FO-9b part 2b).
  * **Before the fix**, main 54a12e279: **3/5**. Q2 (the survivor's messages through the API list both emails) and Q3 (every lead page shows both) FAIL: the box showed only the old bounce.
  * **After the fix**, main 964b14c27: **5/5 twice**. The survivor's Messages API lists both emails with BOUNCED and SUPPRESSED; every lead page for that email (both sit on the survivor) shows "Bounced" and "Not sent: an earlier email to this address bounced" in its Messages box.
  * The front office has no person page: the lead page is where a person's Messages box is shown ("Every email to this person, from any of their leads"), so "person and lead pages" is checked as the person's Messages API plus every lead page.
* Local walks through walk.mjs on 964b14c27: j_48 41/41, j_29 27/27, exit 0.

## Clauses
* R1.48 clause 1 ("Each message shows Sent, Delivered, Bounced or Failed"): **confirmed** — the stopped message now shows, in words, on the record staff work from (QA-808's cause). Clauses 2-3 stay confirmed (20 Nov).
* R1.29 clause 2 ("merge keeps both histories"): **confirmed** — after the automatic merge at arrival the kept record's Messages box carries the merged-away person's email. Clauses 1 and 3 stay confirmed (26 Nov).

## Findings
* **QA-808 (Major) closed:** fixed by #4529, retested above. The row is marked Closed in `qa/BUGS.md`; its move to `history/` is left for the next records commit outside this PR (this PR stays within `product/qa/` and `prototype/studio/tests/` so the qa PR opener can open it).
* Still open, all Minor, none blocks Works: QA-809 (the visitor told "We have sent the details" when nothing can be sent), QA-811 (Failed raises no staff alert), QA-810 (web-form repeat merged by itself; R1.26, R1.29), QA-600, QA-602, QA-603, QA-745.
* `tests/qa/check_qa_r148_bounce_seen.ts` keeps its B1 data step red by design: the fix follows the merge when reading and leaves the stopped message on the merged-away person (`columns.ts:36`, "a reader follows merged_into_id"). Its B1 by-screens step is the one that counts; the new check replaces both for QA-808.
